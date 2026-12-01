import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import bcrypt from "bcryptjs";
import { JSDOM } from "jsdom";
import { io as ioc } from "socket.io-client";
import { validateSkillFormula, evaluateSafeFormula } from "../src/security/formulaParser.js";
import { UseEffectSchema, validateWithSchema } from "../src/security/schemas.js";
import { sanitizeSafeKey, safeResolveInside } from "../src/security/uploadValidator.js";
import { AuthManager, isValidDisplayName } from "../src/network/auth.js";
import { GameEngine } from "../src/game/GameEngine.js";
import { Player } from "../src/game/Player.js";
import { db } from "../src/db/client.js";
import {
  renderChatMessageHtml,
  renderPartyMemberRowHtml,
  renderSecurityLogRowHtml,
  renderAdminUserIdentityHtml
} from "../public/js/ui/safeRender.js";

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

  const divZero = evaluateSafeFormula("a.atk / 0", { attack: 50 }, { defense: 10 });
  assert.equal(Number.isFinite(divZero), true);
  assert.equal(divZero, 0);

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

test("Critério (c) + Item D/F: Schemas Zod (0 passthrough, 0 z.any) e limites numéricos rejeitam com 400", async () => {
  const schemaSrc = fs.readFileSync(path.resolve("src/security/schemas.js"), "utf8");
  assert.equal((schemaSrc.match(/\.passthrough\(\)/g) || []).length, 0);
  assert.equal((schemaSrc.match(/z\.any\(\)/g) || []).length, 0);
  assert.equal((schemaSrc.match(/z\.unknown\(\)/g) || []).length, 0);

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

  const badHp = await fetch(`${BASE_URL}/api/admin/monsters`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-admin-key": ADMIN_KEY },
    body: JSON.stringify({ code: "bad_hp", name: "Bad HP", max_hp: -50, attack_power: 10, defense: 5, move_speed: 80, scale: 0 })
  });
  assert.equal(badHp.status, 400);

  const badLoot = await fetch(`${BASE_URL}/api/admin/loot-tables`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-admin-key": ADMIN_KEY },
    body: JSON.stringify({ monster_id: "lobo", item_id: "item_swallow", drop_chance_percent: 50, min_quantity: 1.5, max_quantity: 2 })
  });
  assert.equal(badLoot.status, 400);

  const itemRes = await fetch(`${BASE_URL}/api/admin/items`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-admin-key": ADMIN_KEY },
    body: JSON.stringify({ code: "test_bad_use_effect", name: "Poção Maliciosa", type: "potion", use_effect: "process.exit(1);" })
  });
  assert.equal(itemRes.status, 400);

  assert.equal(validateWithSchema(UseEffectSchema, [{ action: "healHp", amount: 150 }]).ok, true);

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

test("Critério (d) + Item E: Funções REAIS de render (safeRender.js) em jsdom + validação de nome + CSP report-only", async () => {
  const xssName = '<img src=x onerror=alert(1)>';
  // Validação de nome no servidor rejeita XSS e aceita acentos/espaços
  assert.equal(isValidDisplayName(xssName), false);
  assert.equal(isValidDisplayName("Geralt de Rívia"), true);
  assert.equal(isValidDisplayName("ab"), false);

  const regBad = await AuthManager.register(xssName, "senha1234", "xss@test.mmo");
  assert.equal(regBad.success, false);

  // Renderiza usando as funções REAIS exportadas de public/js/ui/safeRender.js dentro do jsdom
  const dom = new JSDOM(`<!doctype html><body><div id="chat"></div><div id="party"></div><div id="user"></div><table id="logs"><tbody></tbody></table></body>`);
  const { document } = dom.window;

  document.getElementById("chat").innerHTML = renderChatMessageHtml({ channel: "general", heroTitle: "Bruxo", sender: xssName, text: xssName });
  document.getElementById("party").innerHTML = renderPartyMemberRowHtml({ name: xssName, level: 5, hp: 100, maxHp: 100 });
  document.getElementById("user").innerHTML = renderAdminUserIdentityHtml({ username: xssName, email: `${xssName}@x.com` });
  document.querySelector("#logs tbody").innerHTML = renderSecurityLogRowHtml({ event_type: "LOGIN_FAILED", player_name: xssName, ip_address: "127.0.0.1", details: `Falha para ${xssName}` });

  assert.equal(document.querySelectorAll("img").length, 0);
  assert.ok(document.getElementById("chat").textContent.includes(xssName));
  assert.ok(document.getElementById("party").textContent.includes(xssName));
  assert.ok(document.getElementById("user").textContent.includes(xssName));
  assert.ok(document.querySelector("#logs tbody").textContent.includes(xssName));

  // Helmet CSP report-only header presente
  const homeRes = await fetch(`${BASE_URL}/`);
  const cspHeader = homeRes.headers.get("content-security-policy-report-only");
  assert.ok(cspHeader && cspHeader.includes("report-uri /api/csp-report"), "Header CSP report-only ausente");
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
  const uname = `Reset Test ${Date.now() % 100000}`;
  const reg = await AuthManager.register(uname, "senhaAntiga1", `reset_${Date.now()}@test.mmo`);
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
  const uname = `Ban Test ${Date.now() % 100000}`;
  const reg = await AuthManager.register(uname, "senha1234", `ban_${Date.now()}@test.mmo`);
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

test("Critério (f) + Item F: tickMs REAL do GameEngine (20 players + monstros) durante 20 logins + bcrypt em worker", async () => {
  const uname = `Perf Test ${Date.now() % 100000}`;
  const reg = await AuthManager.register(uname, "senha1234", `perf_${Date.now()}@test.mmo`);
  assert.equal(reg.success, true);

  const legacyName = `Legacy ${Date.now() % 100000}`;
  const legacyId = `usr_leg_${Date.now()}`;
  const legacyHash = await bcrypt.hash("senhaLegada1", 8);

  const mockIo = { to: () => ({ emit: () => {} }), emit: () => {}, sockets: { sockets: new Map() } };
  const engine = new GameEngine(mockIo);
  await engine.init();
  for (let i = 0; i < 20; i++) {
    engine.players.set(`sim_sock_${i}`, new Player({
      id: `sim_p_${i}`, socketId: `sim_sock_${i}`, userId: `sim_u_${i}`,
      name: `SimPlayer ${i}`, heroId: "geralt", x: 400 + i * 10, y: 350, mapId: "pomarbranco", gameEngine: engine
    }));
  }

  try {
    // Mede tempo real de execução de engine.tick() durante 20 logins simultâneos
    const tickWorkMs = [];
    const timer = setInterval(() => {
      const t0 = performance.now();
      engine.tick();
      tickWorkMs.push(performance.now() - t0);
    }, 50);

    const results = await Promise.all(
      Array.from({ length: 20 }, () => AuthManager.login(uname, "senha1234"))
    );
    clearInterval(timer);

    assert.equal(results.every((r) => r.success), true);
    tickWorkMs.sort((a, b) => a - b);
    const p95Ms = tickWorkMs[Math.min(tickWorkMs.length - 1, Math.floor(tickWorkMs.length * 0.95))] || 0;
    const maxMs = tickWorkMs[tickWorkMs.length - 1] || 0;
    console.log(`[RealGameEngine] 20 players + ${engine.monsters.size} monsters + 20 logins -> ticks=${tickWorkMs.length}, tickMs p95=${p95Ms.toFixed(2)}ms, max=${maxMs.toFixed(2)}ms`);
    assert.ok(p95Ms < 55, `Real GameEngine tickMs p95 foi ${p95Ms.toFixed(2)}ms (>= 55ms)`);

    // Login com conta legada (bcrypt rodando em Worker Thread) -> rehash automático para scrypt$
    await db.execute({
      sql: "INSERT INTO users (id, username, password_hash, email, email_verified, token_version) VALUES (?, ?, ?, ?, 1, 1)",
      args: [legacyId, legacyName, legacyHash, `leg_${Date.now()}@test.mmo`]
    });
    const legLogin = await AuthManager.login(legacyName, "senhaLegada1");
    assert.equal(legLogin.success, true);

    const afterRow = (await db.execute({ sql: "SELECT password_hash FROM users WHERE id = ?", args: [legacyId] })).rows[0];
    assert.ok(String(afterRow.password_hash).startsWith("scrypt$"), "Hash legado bcrypt deveria ter sido migrado para scrypt$");
  } finally {
    engine.stop();
    await db.execute({ sql: "DELETE FROM users WHERE id IN (?, ?)", args: [reg.userId, legacyId] });
  }
});

test("Item G: Upload, listagem e delete de sprite e BGM com espaço, acento e maiúsculas", async () => {
  // PNG 1x1 válido (magic bytes reais)
  const validPngB64 = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
  const spriteKeyInput = "Espada Mágica HD";

  const upSp = await fetch(`${BASE_URL}/api/admin/sprites/upload`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-admin-key": ADMIN_KEY },
    body: JSON.stringify({ key: spriteKeyInput, base64Data: validPngB64, cols: 1, rows: 1, pattern: "1x1" })
  });
  assert.equal(upSp.status, 200);
  const spData = await upSp.json();
  assert.equal(spData.ok, true);
  const sanitizedKey = spData.metadata?.key || spData.key;

  // Verifica que o arquivo está acessível via HTTP estático e listado em GET /sprites
  const staticRes = await fetch(`${BASE_URL}/sprites_padronizados/${sanitizedKey}.png`);
  assert.equal(staticRes.status, 200);

  const listSp = await (await fetch(`${BASE_URL}/api/admin/sprites`, { headers: { "x-admin-key": ADMIN_KEY } })).json();
  assert.ok(Array.isArray(listSp) && listSp.some((s) => s.key === sanitizedKey), "Sprite enviado deve aparecer na listagem");

  // Delete limpa o arquivo
  const delSp = await fetch(`${BASE_URL}/api/admin/sprites/${encodeURIComponent(sanitizedKey)}`, {
    method: "DELETE",
    headers: { "x-admin-key": ADMIN_KEY }
  });
  assert.equal(delSp.status, 200);

  // BGM MP3 mínimo com header ID3 válido + nome com espaço, acento e maiúsculas
  const mp3Buf = Buffer.concat([Buffer.from("ID3\x03\x00\x00\x00\x00\x00\x00"), Buffer.alloc(32, 0)]);
  const upBgm = await fetch(`${BASE_URL}/api/admin/bgm/upload`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-admin-key": ADMIN_KEY },
    body: JSON.stringify({ filename: "Tema Pomar Áureo.mp3", base64Data: `data:audio/mpeg;base64,${mp3Buf.toString("base64")}` })
  });
  assert.equal(upBgm.status, 200);
  const bgmData = await upBgm.json();
  assert.equal(bgmData.ok, true);

  const listBgm = await (await fetch(`${BASE_URL}/api/admin/bgm/list`, { headers: { "x-admin-key": ADMIN_KEY } })).json();
  assert.ok(listBgm.files.some((f) => f.filename === bgmData.filename), "BGM enviado deve aparecer na listagem");

  // Cleanup BGM de teste
  const bgmFile = path.resolve("public/assets/audio/bgm", bgmData.filename);
  if (fs.existsSync(bgmFile)) fs.unlinkSync(bgmFile);
});
