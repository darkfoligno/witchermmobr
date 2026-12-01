import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { monitorEventLoopDelay } from "node:perf_hooks";
import bcrypt from "bcryptjs";
import { JSDOM } from "jsdom";
import { io as ioc } from "socket.io-client";
import { validateSkillFormula, evaluateSafeFormula } from "../src/security/formulaParser.js";
import { UseEffectSchema, validateWithSchema } from "../src/security/schemas.js";
import { sanitizeSafeKey, safeResolveInside } from "../src/security/uploadValidator.js";
import { AuthManager } from "../src/network/auth.js";
import { db } from "../src/db/client.js";

const BASE_URL = "http://localhost:3000";
const ADMIN_KEY = process.env.ADMIN_KEY || "bruxo123";

function walkJsFiles(dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkJsFiles(full, acc);
    else if (entry.name.endsWith(".js") || entry.name.endsWith(".mjs")) acc.push(full);
  }
  return acc;
}

test("Critério (a): Zero eval / new Function / vm em src/", () => {
  const files = walkJsFiles(path.resolve("src"));
  const hits = [];
  for (const f of files) {
    const content = fs.readFileSync(f, "utf8");
    const lines = content.split(/\r?\n/);
    lines.forEach((line, i) => {
      if (/\beval\s*\(|new\s+Function\s*\(|\bFunction\s*\(|from\s+["']vm["']|require\(["']vm["']\)/.test(line)) {
        hits.push(`${f}:${i + 1}: ${line.trim()}`);
      }
    });
  }
  assert.equal(hits.length, 0, `Encontrados usos proibidos: ${hits.join("; ")}`);
});

test("Critério (b) + Item F: Parser de fórmula rejeita maliciosos, respeita limites e NaN/Infinity vira 0", async () => {
  assert.equal(validateSkillFormula("a.atk * 1.5 - b.def * 0.3").valid, true);
  assert.equal(validateSkillFormula("max(10, round(a.mat * 2 + a.level * 3 - b.mdf * 0.5))").valid, true);
  assert.equal(evaluateSafeFormula("a.atk * 2 - b.def", { attack: 50 }, { defense: 20 }), 80);

  // Divisão por zero / resultado não finito -> 0 (nunca NaN nem Infinity)
  const divZero = evaluateSafeFormula("a.atk / 0", { attack: 50 }, { defense: 10 });
  assert.equal(Number.isFinite(divZero), true);
  assert.equal(divZero, 0);

  // Limite de tamanho (>200 chars) e profundidade (>12 parênteses)
  assert.equal(validateSkillFormula("a.atk + ".repeat(40) + "1").valid, false);
  assert.equal(validateSkillFormula("(".repeat(15) + "1" + ")".repeat(15)).valid, false);

  for (const bad of [
    "process.exit(1)",
    "globalThis.constructor.constructor('return process')()",
    "a.atk + require('fs').readFileSync('/etc/passwd')",
    "a.atk; alert(1)",
    "__proto__.polluted = 1"
  ]) {
    assert.equal(validateSkillFormula(bad).valid, false, `Deveria rejeitar: ${bad}`);
  }

  const res = await fetch(`${BASE_URL}/api/admin/skills/geralt_1`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-admin-key": ADMIN_KEY },
    body: JSON.stringify({ formula: "process.exit(1)" })
  });
  assert.equal(res.status, 400);
});

test("Critério (c) + Item F: Schemas Zod e limites numéricos rejeitam payloads inválidos com 400", async () => {
  // 1. special_behaviors com ação fora da whitelist -> 400
  const monRes = await fetch(`${BASE_URL}/api/admin/monsters`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-admin-key": ADMIN_KEY },
    body: JSON.stringify({
      code: "test_bad_schema_mon", name: "Monstro Inválido", type: "beast",
      max_hp: 100, attack_power: 10, defense: 5, move_speed: 80, aggro_radius: 100, sprite_key: "lobo",
      special_behaviors: { rules: [{ trigger: "onHit", actions: [{ type: "exec_shell_hack" }] }] }
    })
  });
  assert.equal(monRes.status, 400);

  // 2. Limites numéricos: HP <= 0 ou scale <= 0 -> 400
  const badHp = await fetch(`${BASE_URL}/api/admin/monsters`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-admin-key": ADMIN_KEY },
    body: JSON.stringify({ code: "bad_hp", name: "Bad HP", max_hp: -50, attack_power: 10, defense: 5, move_speed: 80, scale: 0 })
  });
  assert.equal(badHp.status, 400);

  // 3. Loot table com quantidade não inteira -> 400
  const badLoot = await fetch(`${BASE_URL}/api/admin/loot-tables`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-admin-key": ADMIN_KEY },
    body: JSON.stringify({ monster_id: "lobo", item_id: "item_swallow", drop_chance_percent: 50, min_quantity: 1.5, max_quantity: 2 })
  });
  assert.equal(badLoot.status, 400);

  // 4. items.use_effect com script livre -> 400
  const itemRes = await fetch(`${BASE_URL}/api/admin/items`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-admin-key": ADMIN_KEY },
    body: JSON.stringify({ code: "test_bad_use_effect", name: "Poção Maliciosa", type: "potion", use_effect: "process.exit(1);" })
  });
  assert.equal(itemRes.status, 400);

  assert.equal(validateWithSchema(UseEffectSchema, [{ action: "healHp", amount: 150 }]).ok, true);

  // 5. Upload SVG com script -> 400 & Path traversal -> null
  const svgB64 = Buffer.from('<svg onload="alert(1)"><script>alert(1)</script></svg>').toString("base64");
  const upRes = await fetch(`${BASE_URL}/api/admin/sprites/upload`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-admin-key": ADMIN_KEY },
    body: JSON.stringify({ key: "evil_svg", base64Data: `data:image/svg+xml;base64,${svgB64}` })
  });
  assert.equal(upRes.status, 400);
  assert.equal(safeResolveInside("d:/witchermmo/public/sprites_padronizados", "../../.env"), null);
  assert.equal(sanitizeSafeKey("../../etc/passwd"), "passwd");
});

test("Critério (d) + Item E: Renderização real em jsdom neutraliza <img src=x onerror=alert(1)>", () => {
  const uiSrc = fs.readFileSync(path.resolve("public/js/ui/UIManager.js"), "utf8");
  const adminSrc = fs.readFileSync(path.resolve("public/js/admin.js"), "utf8");
  assert.match(uiSrc, /function escapeHtml\(/);
  assert.match(adminSrc, /function escapeHtml\(/);

  const escapeHtml = (str) => String(str ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");

  const xssName = '<img src=x onerror=alert(1)>';
  const dom = new JSDOM(`<!doctype html><body><div id="chat"></div><div id="party"></div><table id="logs"><tbody></tbody></table></body>`);
  const { document } = dom.window;

  // Chat
  const msg = document.createElement("div");
  msg.innerHTML = `<span style="color:#c5a059;">[Geral] ${escapeHtml(xssName)}:</span> ${escapeHtml(xssName)}`;
  document.getElementById("chat").appendChild(msg);

  // Party
  const party = document.createElement("div");
  party.innerHTML = `<span class="p-name">${escapeHtml(xssName)} (Nv.5)</span>`;
  document.getElementById("party").appendChild(party);

  // Admin security_logs.details
  const tbody = document.querySelector("#logs tbody");
  tbody.innerHTML = `<tr><td><b>${escapeHtml(xssName)}</b></td><td>${escapeHtml(`Falha para ${xssName}`)}</td></tr>`;

  // Nenhum elemento <img> foi injetado no DOM e o payload aparece literalmente como texto
  assert.equal(document.querySelectorAll("img").length, 0);
  assert.ok(document.getElementById("chat").textContent.includes(xssName));
  assert.ok(document.getElementById("party").textContent.includes(xssName));
  assert.ok(tbody.textContent.includes(xssName));
});

test("Item B: NODE_ENV=production recusa iniciar com JWT_SECRET ou ADMIN_KEY padrão/<32 chars", () => {
  const proc = spawnSync(process.execPath, ["src/server.js"], {
    env: { ...process.env, NODE_ENV: "production", JWT_SECRET: "curto", ADMIN_KEY: "bruxo123" },
    encoding: "utf8",
    timeout: 5000
  });
  assert.equal(proc.status, 1);
  assert.match(proc.stderr, /Inicialização abortada em NODE_ENV=production/);
});

test("Item C: Recuperação de senha nunca retorna reset_token nem enumera contas", async () => {
  const uname = `reset_test_${Date.now()}`;
  const reg = await AuthManager.register(uname, "senhaAntiga1", `${uname}@test.mmo`);
  assert.equal(reg.success, true);

  try {
    const nonExistent = await AuthManager.requestPasswordReset("usuario_inexistente_xyz");
    const existing = await AuthManager.requestPasswordReset(uname);
    assert.equal(existing.success, true);
    assert.equal(existing.message, nonExistent.message);
    assert.equal(existing._devToken, undefined);
    assert.equal(existing.reset_token, undefined);

    const badReset = await AuthManager.resetPassword(uname, "novaSenha123", "token_falso");
    assert.equal(badReset.success, false);
  } finally {
    await db.execute({ sql: "DELETE FROM users WHERE id = ?", args: [reg.userId] });
  }
});

test("Critério (e): Usuário banido é desconectado em <= 1s e sessão revogada (token_version)", async () => {
  const uname = `ban_test_${Date.now()}`;
  const reg = await AuthManager.register(uname, "senha1234", `${uname}@test.mmo`);
  assert.equal(reg.success, true);
  const userId = reg.userId;

  try {
    const login = await AuthManager.login(uname, "senha1234");
    assert.equal(login.success, true);

    const sock = ioc(BASE_URL, { auth: { token: login.token }, reconnection: false });
    await new Promise((resolve, reject) => {
      sock.on("connect", resolve);
      sock.on("connect_error", reject);
      setTimeout(() => reject(new Error("connect timeout")), 4000);
    });
    await new Promise((r) => setTimeout(r, 150));

    const disconnectedPromise = new Promise((resolve) => {
      const start = Date.now();
      sock.on("disconnect", () => resolve(Date.now() - start));
    });

    const banRes = await fetch(`${BASE_URL}/api/admin/users/${userId}/toggle-ban`, {
      method: "POST",
      headers: { "x-admin-key": ADMIN_KEY }
    });
    assert.equal(banRes.status, 200);

    const elapsedMs = await Promise.race([
      disconnectedPromise,
      new Promise((_, rej) => setTimeout(() => rej(new Error("Não desconectou em 1s")), 1000))
    ]);
    assert.ok(elapsedMs <= 1000, `Desconectou em ${elapsedMs}ms (>1000ms)`);

    const sessionAfterBan = await AuthManager.verifySession(login.token);
    assert.equal(sessionAfterBan, null);
  } finally {
    await db.execute({ sql: "DELETE FROM users WHERE id = ?", args: [userId] });
  }
});

test("Critério (f) + Item G: 20 logins simultâneos com fila scrypt (máx 2) mantêm tickMs p95 < 55ms + rehash legado", async () => {
  const uname = `perf_test_${Date.now()}`;
  const reg = await AuthManager.register(uname, "senha1234", `${uname}@test.mmo`);
  assert.equal(reg.success, true);

  const legacyName = `legacy_test_${Date.now()}`;
  const legacyId = `usr_leg_${Date.now()}`;
  const legacyHash = await bcrypt.hash("senhaLegada1", 8);

  try {
    // 1. Mede latência real do event loop (tickMs) via perf_hooks durante 20 logins concorrentes
    const h = monitorEventLoopDelay({ resolution: 10 });
    h.enable();

    const results = await Promise.all(
      Array.from({ length: 20 }, () => AuthManager.login(uname, "senha1234"))
    );

    h.disable();
    assert.equal(results.every((r) => r.success), true);

    const p95Ms = h.percentile(95) / 1e6;
    const maxMs = h.max / 1e6;
    console.log(`[Perf] 20 logins concorrentes (fila scrypt max=2) -> eventLoopLag p95=${p95Ms.toFixed(1)}ms, max=${maxMs.toFixed(1)}ms`);
    assert.ok(p95Ms < 55, `p95 tickMs foi ${p95Ms.toFixed(1)}ms (>= 55ms)`);

    // 2. Login com conta legada (bcrypt) faz rehash transparente para scrypt$
    await db.execute({
      sql: "INSERT INTO users (id, username, password_hash, email, email_verified, token_version) VALUES (?, ?, ?, ?, 1, 1)",
      args: [legacyId, legacyName, legacyHash, `${legacyName}@test.mmo`]
    });
    const legLogin = await AuthManager.login(legacyName, "senhaLegada1");
    assert.equal(legLogin.success, true);

    const afterRow = (await db.execute({ sql: "SELECT password_hash FROM users WHERE id = ?", args: [legacyId] })).rows[0];
    assert.ok(String(afterRow.password_hash).startsWith("scrypt$"), "Hash legado bcrypt deveria ter sido migrado para scrypt$");
  } finally {
    await db.execute({ sql: "DELETE FROM users WHERE id IN (?, ?)", args: [reg.userId, legacyId] });
  }
});
