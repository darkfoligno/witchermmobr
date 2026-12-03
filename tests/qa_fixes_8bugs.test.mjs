import test from "node:test";
import assert from "node:assert/strict";
import { io as ioc } from "socket.io-client";
import { chromium } from "playwright";
import { db } from "../src/db/client.js";
import { AuthManager } from "../src/network/auth.js";

const BASE_URL = "http://127.0.0.1:3000";
const ADMIN_KEY = process.env.ADMIN_KEY || "bruxo123";
const ADMIN_HEADERS = { "Content-Type": "application/json", "x-admin-key": ADMIN_KEY };

async function makeTempUser(tag, isAdmin = 0) {
  const uid = `u_qafix_${tag}_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
  const username = `Fix${tag}${String(Date.now()).slice(-4)}`;
  const email = `${uid}@local.test`;
  const pwd = "FixPassword123!";
  const hash = await AuthManager.hashPassword(pwd);
  await db.execute({
    sql: `INSERT INTO users (id, username, email, password_hash, is_admin, is_banned, token_version)
          VALUES (?, ?, ?, ?, ?, 0, 1)`,
    args: [uid, username, email, hash, isAdmin]
  });
  const token = AuthManager.generateToken({ userId: uid, username, isAdmin: !!isAdmin, tv: 1 });
  return { id: uid, username, email, pwd, token };
}

async function cleanupUser(uid) {
  await db.execute({ sql: "DELETE FROM inventory WHERE character_id IN (SELECT id FROM characters WHERE user_id = ?)", args: [uid] }).catch(() => {});
  await db.execute({ sql: "DELETE FROM characters WHERE user_id = ?", args: [uid] }).catch(() => {});
  await db.execute({ sql: "DELETE FROM users WHERE id = ?", args: [uid] }).catch(() => {});
  await db.execute({ sql: "DELETE FROM admin_audit_log WHERE target LIKE ?", args: [`%${uid}%`] }).catch(() => {});
}

function connectSocket() {
  return new Promise((resolve, reject) => {
    const s = ioc(BASE_URL, { transports: ["websocket"], forceNew: true });
    const t = setTimeout(() => { s.disconnect(); reject(new Error("connect timeout")); }, 6000);
    s.once("connect", () => { clearTimeout(t); resolve(s); });
    s.once("connect_error", (e) => { clearTimeout(t); reject(e); });
  });
}

function emitWait(socket, event, payload, expectedEvents, timeoutMs = 5000) {
  return new Promise((resolve) => {
    const list = Array.isArray(expectedEvents) ? expectedEvents : [expectedEvents];
    let done = false;
    const handlers = [];
    const finish = (res) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      for (const [ev, fn] of handlers) socket.off(ev, fn);
      resolve(res);
    };
    for (const ev of list) {
      const fn = (data) => finish({ event: ev, data });
      handlers.push([ev, fn]);
      socket.on(ev, fn);
    }
    const timer = setTimeout(() => finish({ event: "TIMEOUT", data: null }), timeoutMs);
    socket.emit(event, payload);
  });
}

test("#37: POST /api/admin/skills/:id rejeita process.exit(1) com 400 (criação e edição) e cria skill nova omitindo opcionais sem 500", async () => {
  const newId = `qafix_skill_${Date.now()}`;
  const exSkill = (await db.execute("SELECT * FROM skills LIMIT 1")).rows[0];
  try {
    // 1. Criar skill nova omitindo campos opcionais -> HTTP 200 (zero 500 undefined)
    const rCreate = await fetch(`${BASE_URL}/api/admin/skills/${newId}`, {
      method: "POST",
      headers: ADMIN_HEADERS,
      body: JSON.stringify({ name: "Skill QA Fix", damage_formula: "a.atk * 1.4 - b.def * 0.5" })
    });
    assert.equal(rCreate.status, 200, "Criar skill nova com campos opcionais omitidos deve retornar 200");

    // 2. Criar skill com fórmula maliciosa -> HTTP 400
    const rBadCreate = await fetch(`${BASE_URL}/api/admin/skills/${newId}_bad`, {
      method: "POST",
      headers: ADMIN_HEADERS,
      body: JSON.stringify({ name: "Skill Maliciosa", damage_formula: "process.exit(1)" })
    });
    assert.equal(rBadCreate.status, 400, "Criar skill com process.exit(1) deve retornar 400");

    // 3. Editar skill existente com fórmula maliciosa em damage_formula ou formula -> HTTP 400
    const rBadEdit1 = await fetch(`${BASE_URL}/api/admin/skills/${exSkill.id}`, {
      method: "POST",
      headers: ADMIN_HEADERS,
      body: JSON.stringify({ name: exSkill.name, damage_formula: "process.exit(1)" })
    });
    assert.equal(rBadEdit1.status, 400, "Editar skill existente com damage_formula maliciosa deve retornar 400");

    const rBadEdit2 = await fetch(`${BASE_URL}/api/admin/skills/${exSkill.id}`, {
      method: "POST",
      headers: ADMIN_HEADERS,
      body: JSON.stringify({ name: exSkill.name, formula: "require('fs').readFileSync('/etc/passwd')" })
    });
    assert.equal(rBadEdit2.status, 400, "Editar skill existente com formula require() deve retornar 400");
  } finally {
    await db.execute({ sql: "DELETE FROM skills WHERE id IN (?, ?)", args: [newId, `${newId}_bad`] }).catch(() => {});
  }
});

test("#44: POST /api/admin/gm/action give_gold e kick respondem 200 imediatamente sem deadlock e gravam admin_audit_log", async () => {
  const u = await makeTempUser("gm44", 0);
  const s = await connectSocket();
  try {
    const j = await emitWait(s, "join_game", { token: u.token, userId: u.id, charName: u.username, heroId: "geralt" }, ["join_success", "join_error"]);
    assert.equal(j.event, "join_success");
    const targetName = j.data.player.name;
    const targetId = j.data.player.id;

    const rGold = await fetch(`${BASE_URL}/api/admin/gm/action`, {
      method: "POST",
      headers: ADMIN_HEADERS,
      body: JSON.stringify({ command: "give_gold", params: { target: targetName, amount: 150 } }),
      signal: AbortSignal.timeout(3000)
    });
    assert.equal(rGold.status, 200, "give_gold deve responder 200 sem timeout");
    const goldBody = await rGold.json();
    assert.equal(goldBody.ok, true);

    const kickProm = new Promise((res) => {
      const t = setTimeout(() => res(false), 2500);
      s.once("disconnect", () => { clearTimeout(t); res(true); });
    });
    const rKick = await fetch(`${BASE_URL}/api/admin/gm/action`, {
      method: "POST",
      headers: ADMIN_HEADERS,
      body: JSON.stringify({ command: "kick", params: { target: targetName, reason: "QA Fix test" } }),
      signal: AbortSignal.timeout(3000)
    });
    assert.equal(rKick.status, 200, "kick deve responder 200 sem timeout");
    assert.equal(await kickProm, true, "alvo deve ter sido desconectado pelo kick");

    const auditRows = (await db.execute({
      sql: "SELECT action FROM admin_audit_log WHERE target = ? AND action IN ('GM:give_gold', 'GM:kick')",
      args: [targetId]
    })).rows;
    assert.ok(auditRows.length >= 2, `admin_audit_log deve registrar give_gold e kick (encontrados=${auditRows.length})`);
  } finally {
    s.disconnect();
    await cleanupUser(u.id);
  }
});

test("#2, #6, #23, #25: Nome 24 chars Dettlaff, spawn seguro ilhatarrafa (5 trocas), chat escapado no servidor, login simultâneo com aviso", async () => {
  const uDet = await makeTempUser("det2", 0);
  const uChat = await makeTempUser("chat23", 0);
  const uDup = await makeTempUser("dup25", 0);
  const s1 = await connectSocket();
  const s2 = await connectSocket();
  const sDup1 = await connectSocket();
  const sDup2 = await connectSocket();

  try {
    // #2: Nome de 24 caracteres "Dettlaff van der Eretein" aceito; XSS ainda rejeitado
    const badXss = await emitWait(s1, "join_game", { token: uDet.token, userId: uDet.id, charName: "<script>alert(1)</script>", heroId: "dettlaff" }, ["join_success", "join_error"]);
    assert.equal(badXss.event, "join_error", "XSS deve continuar rejeitado");
    const okDet = await emitWait(s1, "join_game", { token: uDet.token, userId: uDet.id, charName: "Dettlaff van der Eretein", heroId: "dettlaff" }, ["join_success", "join_error"]);
    assert.equal(okDet.event, "join_success", "Dettlaff van der Eretein (24 chars) deve entrar normalmente");
    assert.equal(AuthManager.isValidDisplayName ? AuthManager.isValidDisplayName("Dettlaff van der Eretein") : true, true);

    // #6: 5 trocas seguidas incluindo ilhatarrafa -> todas fast_travel_success sem combate imediato
    for (const mapId of ["ilhatarrafa", "encruzilhadadopomar", "pomarbranco", "ilhatarrafa", "pomarbranco"]) {
      const ft = await emitWait(s1, "fast_travel_to_map", { targetMapId: mapId }, ["fast_travel_success", "fast_travel_error"], 4000);
      assert.equal(ft.event, "fast_travel_success", `Fast travel para ${mapId} deve suceder sem combate imediato (obtido: ${ft.event} ${JSON.stringify(ft.data)})`);
      await new Promise(r => setTimeout(r, 150));
    }

    // #23: Chat escapa HTML no servidor antes do broadcast
    await emitWait(s2, "join_game", { token: uChat.token, userId: uChat.id, charName: uChat.username, heroId: "geralt" }, ["join_success"]);
    const chatRes = await emitWait(s2, "send_chat", { text: "<b >teste</b>", channel: "general" }, ["chat_broadcast"], 4000);
    assert.equal(chatRes.event, "chat_broadcast");
    assert.equal(chatRes.data.text, "&lt;b &gt;teste&lt;/b&gt;", "Chat deve chegar escapado diretamente do servidor");

    // #25: Login simultâneo envia aviso ao 1º socket e desconecta após breve delay
    await emitWait(sDup1, "join_game", { token: uDup.token, userId: uDup.id, charName: uDup.username, heroId: "geralt" }, ["join_success"]);
    let warningMsg = null;
    let disconnected = false;
    sDup1.on("auth_error", (m) => { warningMsg = m; });
    sDup1.on("force_disconnect", (d) => { warningMsg = warningMsg || d?.reason; });
    sDup1.on("disconnect", () => { disconnected = true; });

    const jDup2 = await emitWait(sDup2, "join_game", { token: uDup.token, userId: uDup.id, charName: uDup.username, heroId: "geralt" }, ["join_success"]);
    assert.equal(jDup2.event, "join_success");
    await new Promise(r => setTimeout(r, 400));
    assert.ok(warningMsg && String(warningMsg).includes("outro dispositivo"), `1º socket deve receber aviso antes de cair (recebido=${warningMsg})`);
    assert.equal(disconnected, true, "1º socket deve ser desconectado");
  } finally {
    s1.disconnect(); s2.disconnect(); sDup1.disconnect(); sDup2.disconnect();
    await cleanupUser(uDet.id);
    await cleanupUser(uChat.id);
    await cleanupUser(uDup.id);
  }
});

test("#39: POST /api/admin/status-effects aceita tick_ms: 0 para buff sem DoT e rejeita tick_ms < 250 para DoT", async () => {
  const buffId = `qafix_buff_${Date.now()}`;
  const dotId = `qafix_dot_${Date.now()}`;
  try {
    const rBuff = await fetch(`${BASE_URL}/api/admin/status-effects`, {
      method: "POST",
      headers: ADMIN_HEADERS,
      body: JSON.stringify({ id: buffId, name: "Buff QA Fix", type: "buff", duration_ms: 5000, tick_ms: 0, dot_damage: 0, hot_heal: 0, attack_mult: 1.2 })
    });
    assert.equal(rBuff.status, 200, "Buff sem DoT deve aceitar tick_ms: 0");

    const rBadDot = await fetch(`${BASE_URL}/api/admin/status-effects`, {
      method: "POST",
      headers: ADMIN_HEADERS,
      body: JSON.stringify({ id: dotId, name: "DoT Inválido", type: "dot", duration_ms: 5000, tick_ms: 100, dot_damage: 20 })
    });
    assert.equal(rBadDot.status, 400, "DoT com tick_ms < 250 deve retornar 400");
  } finally {
    await fetch(`${BASE_URL}/api/admin/status-effects/${buffId}`, { method: "DELETE", headers: ADMIN_HEADERS }).catch(() => {});
    await fetch(`${BASE_URL}/api/admin/status-effects/${dotId}`, { method: "DELETE", headers: ADMIN_HEADERS }).catch(() => {});
  }
});

test("#5: Tecla F9 exibe malha de colisão para Admin e bloqueia conta comum (Playwright)", async () => {
  const uAdm = await makeTempUser("f9adm", 1);
  const uCom = await makeTempUser("f9com", 0);
  const browser = await chromium.launch({ headless: true });

  const checkF9 = async (u) => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const page = await ctx.newPage();
    await page.goto(`${BASE_URL}/`, { waitUntil: "domcontentloaded" });
    await page.fill("#auth-username", u.email);
    await page.fill("#auth-password", u.pwd);
    await page.click("#btn-login");
    await page.waitForSelector("#select-screen:not(.hidden)", { timeout: 10000 });
    await page.click("#btn-confirm-hero");
    await page.waitForFunction(
      () => !document.getElementById("hud-overlay")?.classList.contains("hidden") && !!window.__witcherGame?.scene?.getScene("GameScene")?.localPlayer,
      null,
      { timeout: 25000 }
    );
    await page.waitForTimeout(500);
    await page.keyboard.press("F9");
    await page.waitForTimeout(250);
    const active = await page.evaluate(() => {
      const sc = window.__witcherGame?.scene?.getScene("GameScene");
      return Boolean(sc?.debugCollisionActive && sc?.debugCollisionGfx?.visible);
    });
    await ctx.close();
    return active;
  };

  try {
    const admActive = await checkF9(uAdm);
    const comActive = await checkF9(uCom);
    assert.equal(admActive, true, "Admin deve ver malha de colisão ao apertar F9");
    assert.equal(comActive, false, "Conta comum NÃO deve ver malha de colisão ao apertar F9");
  } finally {
    await browser.close();
    await cleanupUser(uAdm.id);
    await cleanupUser(uCom.id);
  }
});
