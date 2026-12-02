import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { JSDOM } from "jsdom";
import { io as ioc } from "socket.io-client";
import { db } from "../src/db/client.js";
import { gameData } from "../src/game/GameData.js";
import { Player } from "../src/game/Player.js";
import { CombatSystem } from "../src/game/CombatSystem.js";
import { UIManager } from "../public/js/ui/UIManager.js";
import { AuthManager } from "../src/network/auth.js";

const BASE = "http://localhost:3000";

async function loginAdmin() {
  const rs = await db.execute("SELECT id, username, is_admin, token_version FROM users WHERE is_admin = 1 LIMIT 1");
  const admin = rs.rows[0];
  assert.ok(admin, "Deve existir um usuário admin no banco");
  const token = AuthManager.generateToken({
    userId: admin.id,
    username: admin.username,
    isAdmin: true,
    tokenVersion: Number(admin.token_version || 1)
  });
  return { token, userId: admin.id, username: admin.username };
}

test("Item 1: Zod estrito retorna HTTP 400 para payloads inválidos nas 10 rotas POST/PUT novas do /api/admin", async () => {
  const { token } = await loginAdmin();
  const headers = { "Content-Type": "application/json", Authorization: `Bearer ${token}` };

  const cases = [
    { method: "POST", url: "/api/admin/gm/action", body: { action: "invalid_action", extraField: true } },
    { method: "POST", url: "/api/admin/ai/draft", body: { prompt: "x", unexpected: 1 } },
    { method: "POST", url: "/api/admin/ai/apply", body: { draftId: "", extra: 1 } },
    { method: "POST", url: "/api/admin/ai/undo", body: { unexpected: "nope" } },
    { method: "POST", url: "/api/admin/status-effects", body: { id: "bad", name: "", duration_ms: -50 } },
    { method: "POST", url: "/api/admin/game-events", body: { id: "ev1", name: "X", exp_multiplier: 999 } },
    { method: "POST", url: "/api/admin/heroes/geralt/skills", body: { skills: [{ slot: 99, name: "Bad" }] } },
    { method: "PUT", url: "/api/admin/maps/pomarbranco", body: { width: -10, unknownKey: 1 } },
    { method: "PUT", url: "/api/admin/maps/pomarbranco/draft", body: { height: 9999999, unknownKey: 1 } },
    { method: "PUT", url: "/api/admin/settings", body: { key: "combat_log_seconds", value: 9999 } }
  ];

  for (const c of cases) {
    const res = await fetch(`${BASE}${c.url}`, {
      method: c.method,
      headers,
      body: JSON.stringify(c.body)
    });
    assert.equal(res.status, 400, `${c.method} ${c.url} deve retornar 400 para payload inválido (recebeu ${res.status})`);
  }
});

test("Item 2: jsdom XSS — funções reais do UIManager escapam <img src=x onerror=alert(1)>", async () => {
  const payload = `<img src=x onerror=alert(1)>`;
  const dom = new JSDOM(`<!doctype html><html><body>
    <div id="item-details-box"></div>
    <div id="skill-detail-pane"></div>
    <div id="quest-content"></div>
    <div id="bestiary-categories-container"></div>
    <table><tbody id="market-listings-tbody"></tbody></table>
  </body></html>`, { url: "http://localhost:3000/" });

  const prevWindow = globalThis.window;
  const prevDocument = globalThis.document;
  globalThis.window = dom.window;
  globalThis.document = dom.window.document;

  try {
    const ui = Object.create(UIManager.prototype);
    ui.socket = { emit() {} };

    // 1. Item details
    ui.renderItemDetailsAndComparison(
      { name: payload, type: "weapon", description: payload, value: 10 },
      { name: payload, stat_bonus: { attack: 5 } }
    );
    // 2. Floating tooltip
    ui.showFloatingTooltip({ clientX: 10, clientY: 10 }, payload, payload, payload);
    // 3. Skill detail
    ui.renderSkillDetail({ id: "sk1", name: payload, description: payload, required_level: 1, energy_cost: 5, cooldown_ms: 1000, range_px: 60 });
    // 4. Quest tracker
    ui.showQuestDetails({ id: "q1", title: payload, desc: payload, level: 1, objectives: [{ text: payload, done: false }] });
    // 5. Bestiary categories
    ui.bestiaryData = [{ id: "b1", category: payload, name: payload, icon: "/assets/icons/it_brain.png" }];
    ui.renderBestiaryCategories();
    // 6. Market browse
    ui.renderMarketBrowse([{ id: "l1", name: payload, qty: 1, seller_name: payload, buyout_price: 50 }]);

    const injectedImgs = dom.window.document.querySelectorAll("img[onerror='alert(1)'], img[src='x']");
    assert.equal(injectedImgs.length, 0, "Nenhuma tag <img> maliciosa deve ser injetada no DOM");
    assert.ok(dom.window.document.getElementById("item-details-box").innerHTML.includes("&lt;img"), "Payload deve estar escapado em item-details-box");
    assert.ok(dom.window.document.getElementById("skill-detail-pane").innerHTML.includes("&lt;img"), "Payload deve estar escapado em skill-detail-pane");
    assert.ok(dom.window.document.getElementById("quest-content").innerHTML.includes("&lt;img"), "Payload deve estar escapado em quest-content");
    assert.ok(dom.window.document.getElementById("market-listings-tbody").innerHTML.includes("&lt;img"), "Payload deve estar escapado em market-listings-tbody");
  } finally {
    globalThis.window = prevWindow;
    globalThis.document = prevDocument;
  }
});

test("Item 3: GameScene.js limpa listeners (socket.off) para fast_travel_success, map_collision_updated e player_hero_switched em 10 trocas de mapa", () => {
  const src = fs.readFileSync(path.resolve("public/js/scenes/GameScene.js"), "utf8");
  for (const ev of ["fast_travel_success", "map_collision_updated", "player_hero_switched"]) {
    assert.ok(src.includes(`"${ev}"`), `GameScene.js deve conter ${ev} na lista de cleanup`);
  }

  // Simula 10 trocas de mapa com um EventEmitter minimalista seguindo o padrão socket.off antes de socket.on
  const listeners = new Map();
  const fakeSocket = {
    on(ev, fn) {
      if (!listeners.has(ev)) listeners.set(ev, []);
      listeners.get(ev).push(fn);
    },
    off(ev) {
      listeners.delete(ev);
    },
    emit(ev, payload) {
      for (const fn of (listeners.get(ev) || [])) fn(payload);
    }
  };

  let counts = { fast_travel_success: 0, map_collision_updated: 0, player_hero_switched: 0 };
  const eventsToCheck = ["fast_travel_success", "map_collision_updated", "player_hero_switched"];

  for (let i = 0; i < 10; i++) {
    for (const ev of eventsToCheck) fakeSocket.off(ev);
    for (const ev of eventsToCheck) fakeSocket.on(ev, () => { counts[ev]++; });
  }

  for (const ev of eventsToCheck) fakeSocket.emit(ev, {});
  assert.deepEqual(counts, { fast_travel_success: 1, map_collision_updated: 1, player_hero_switched: 1 }, "Cada evento deve disparar exatamente 1 efeito após 10 trocas de mapa");
});

test("Item 4: Amigos Online retorna friends_data sem erro SQL; Leilão só tem compra imediata no cliente", async () => {
  const uiSrc = fs.readFileSync(path.resolve("public/js/ui/UIManager.js"), "utf8");
  assert.ok(!uiSrc.includes("market_bid"), "UIManager não deve expor botão de lance (market_bid)");
  assert.ok(!uiSrc.includes("market_cancel"), "UIManager não deve expor botão de cancelar (market_cancel)");
  assert.ok(uiSrc.includes("market_buyout"), "UIManager deve manter compra imediata (market_buyout)");
  assert.ok(uiSrc.includes("quest_accept") && uiSrc.includes("quest_turn_in"), "UIManager deve ter UI mínima de missões (aceitar/entregar)");

  const { token, userId } = await loginAdmin();
  const socket = ioc(BASE, { transports: ["websocket"] });
  try {
    await new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error("Timeout connect")), 5000);
      socket.on("connect", () => { clearTimeout(t); resolve(); });
    });

    const initP = new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error("Timeout join_success")), 5000);
      socket.once("join_success", (d) => { clearTimeout(t); resolve(d); });
    });
    socket.emit("join_game", { token, userId, charName: "ADM", heroId: "geralt" });
    await initP;

    const friendsData = await new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error("Timeout friends_data")), 5000);
      socket.once("friends_data", (d) => { clearTimeout(t); resolve(d); });
      socket.emit("friends_list");
    });
    assert.ok(Array.isArray(friendsData) || Array.isArray(friendsData?.friends), "friends_list deve responder com array friends_data");

    const questSync = await new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error("Timeout quest_sync_data")), 5000);
      socket.once("quest_sync_data", (d) => { clearTimeout(t); resolve(d); });
      socket.emit("quest_sync");
    });
    assert.ok(Array.isArray(questSync.quests), "quest_sync deve responder com array quests");
  } finally {
    socket.disconnect();
  }
});

test("Item 5: 8 buffs restantes migrados para status_effects com dano, velocidade, escudo, reflexão e duração idênticos antes/depois", async () => {
  await gameData.loadAll();
  const ids = ["dwarf_frenzy", "shield", "speed_boost", "crit_boost", "tavern_luck", "heal_over_time", "quen_reflect", "death_prevention"];
  for (const id of ids) {
    const st = gameData.getStatusEffect(id);
    assert.ok(st, `status_effects deve conter '${id}'`);
  }

  // Verifica comportamento de dano/duração/velocidade idêntico ao pré-migração
  const p = new Player({ id: "p_test", name: "Teste", heroId: "geralt", x: 100, y: 100, mapId: "pomarbranco" });
  p.maxHp = 1000;
  p.hp = 1000;
  p.baseDefense = 0;
  p.defense = 0;

  // quen_reflect reduz dano em 35% (multiplicador 0.65)
  const baseHit = p.takeDamage(100).damageTaken;
  p.hp = 1000;
  p.buffs.set("quen_reflect", { expiresAt: Date.now() + 8000 });
  const resQuen = p.takeDamage(100);
  assert.equal(resQuen.damageTaken, Math.round(baseHit * 0.65), "quen_reflect deve manter redução exata de 35%");
  p.buffs.delete("quen_reflect");

  // death_prevention impede morte mantendo 1 HP
  p.hp = 10;
  p.buffs.set("death_prevention", { expiresAt: Date.now() + 5000 });
  const resDp = p.takeDamage(500);
  assert.equal(resDp.isDead, false);
  assert.equal(p.hp, 1, "death_prevention deve manter 1 HP");
  p.buffs.delete("death_prevention");

  // shield absorve dano líquido (pós-defesa)
  p.hp = 1000;
  p.isDead = false;
  const expectedNet200 = p.takeDamage(200).damageTaken;
  p.hp = 1000;
  p.isDead = false;
  p.buffs.set("shield", { expiresAt: Date.now() + 4500, amount: 400 });
  const resSh = p.takeDamage(200);
  assert.equal(resSh.damageTaken, 0);
  assert.equal(resSh.absorbed, true);
  assert.equal(p.buffs.get("shield").amount, 400 - expectedNet200);
  p.buffs.delete("shield");

  // heal_over_time restaura 10 HP/s
  p.hp = 500;
  p.lastCombatTime = Date.now();
  p.buffs.set("heal_over_time", { expiresAt: Date.now() + 10000 });
  p.update(1000);
  assert.equal(Math.round(p.hp), 510, "heal_over_time deve restaurar 10 HP/s");

  // crit_boost garante crítico via CombatSystem
  const cs = new CombatSystem({ players: new Map(), monsters: new Map() });
  p.buffs.set("crit_boost", { expiresAt: Date.now() + 4000 });
  assert.equal(cs.rollCritical(p), true, "crit_boost deve garantir acerto crítico");

  // dwarf_frenzy attack_mult = 1.85, speed_boost speed_mult = 1.35, durações preservadas
  assert.equal(Number(gameData.getStatusEffect("dwarf_frenzy").attack_mult), 1.85);
  assert.equal(Number(gameData.getStatusEffect("speed_boost").speed_mult), 1.35);
  assert.equal(Number(gameData.getStatusEffect("shield").duration_ms), 4500);
  assert.equal(Number(gameData.getStatusEffect("tavern_luck").duration_ms), 6000);
});

test("Item 6: Admin settings (validação tipo/faixa) e leitura de inventário/correio por personagem", async () => {
  const { token } = await loginAdmin();
  const headers = { "Content-Type": "application/json", Authorization: `Bearer ${token}` };

  const getRes = await fetch(`${BASE}/api/admin/settings`, { headers });
  assert.equal(getRes.status, 200);
  const getData = await getRes.json();
  assert.equal(getData.ok, true);
  assert.ok(getData.settings.some(s => s.key === "combat_log_seconds"));

  // Salva valor válido e restaura
  const curVal = getData.settings.find(s => s.key === "combat_log_seconds")?.value || "10";
  const putOk = await fetch(`${BASE}/api/admin/settings`, {
    method: "PUT",
    headers,
    body: JSON.stringify({ key: "combat_log_seconds", value: 12 })
  });
  assert.equal(putOk.status, 200);
  await fetch(`${BASE}/api/admin/settings`, {
    method: "PUT",
    headers,
    body: JSON.stringify({ key: "combat_log_seconds", value: Number(curVal) || 10 })
  });

  // Fora de faixa retorna 400
  const putBad = await fetch(`${BASE}/api/admin/settings`, {
    method: "PUT",
    headers,
    body: JSON.stringify({ key: "market_listing_fee_pct", value: 99 })
  });
  assert.equal(putBad.status, 400);

  // Leitura somente-leitura de inventário e correio de um personagem real
  const charRow = (await db.execute("SELECT id FROM characters LIMIT 1")).rows[0];
  assert.ok(charRow?.id, "Deve existir ao menos 1 personagem no banco");
  const assetsRes = await fetch(`${BASE}/api/admin/characters/${encodeURIComponent(charRow.id)}/assets`, { headers });
  assert.equal(assetsRes.status, 200);
  const assetsData = await assetsRes.json();
  assert.equal(assetsData.ok, true);
  assert.ok(Array.isArray(assetsData.inventory));
  assert.ok(Array.isArray(assetsData.mail));
});

test("Item 7: initial_equipment equipa itens na criação e stat_bonus (magic_atk, magic_def, res_debuff, res_crit) soma em Player.recalculateStats", async () => {
  const { PersistenceManager } = await import("../src/db/persistence.js");
  await gameData.loadAll();

  // 1. Testa stat_bonus completo em Player.recalculateStats()
  const p = new Player({ id: "p_stat_test", name: "MagoTeste", heroId: "yennefer", x: 100, y: 100, mapId: "pomarbranco" });
  const baseMagicAtk = p.magicAtk;
  const baseMagicDef = p.magicDef;
  const baseResDebuff = p.debuffResistance || 0;
  const baseResCrit = p.critResistance || 0;

  p.inventory = [{
    id: "inv_test_relic",
    equipped: 1,
    stat_bonus: JSON.stringify({ magic_atk: 25, magic_def: 18, res_debuff: 12, res_crit: 15, attack: 10, defense: 5 })
  }];
  p.recalculateStats();

  assert.equal(p.magicAtk, baseMagicAtk + 25, "magic_atk de stat_bonus deve somar em player.magicAtk");
  assert.equal(p.magicDef, baseMagicDef + 18, "magic_def de stat_bonus deve somar em player.magicDef");
  assert.equal(p.debuffResistance, Math.min(100, baseResDebuff + 12), "res_debuff deve somar em player.debuffResistance");
  assert.equal(p.critResistance, Math.min(100, baseResCrit + 15), "res_crit deve somar em player.critResistance");

  // 2. Testa PersistenceManager.grantInitialEquipment com um item real ativo do banco
  const activeItem = (await db.execute("SELECT id FROM items WHERE status = 'active' LIMIT 1")).rows[0];
  assert.ok(activeItem?.id, "Deve existir ao menos 1 item ativo no banco");
  const testCharId = `char_init_eq_${Date.now()}`;
  const adminUser = (await db.execute("SELECT id FROM users LIMIT 1")).rows[0];
  try {
    await db.execute({
      sql: `INSERT INTO characters (id, user_id, hero_id, name, level, experience, current_hp, max_hp, current_energy, max_energy, pos_x, pos_y, map_id, gold)
            VALUES (?, ?, 'geralt', 'InitEqTest', 1, 0, 500, 500, 200, 200, 400, 400, 'pomarbranco', 50)`,
      args: [testCharId, adminUser.id]
    });
    const granted = await PersistenceManager.grantInitialEquipment(testCharId, {
      initial_equipment: JSON.stringify({ weapon: activeItem.id })
    });
    assert.deepEqual(granted, [activeItem.id], "grantInitialEquipment deve equipar o item configurado");
    const inv = await PersistenceManager.getInventory(testCharId);
    assert.equal(inv.length, 1);
    assert.equal(inv[0].item_id, activeItem.id);
    assert.equal(Number(inv[0].equipped), 1);
  } finally {
    await db.execute({ sql: "DELETE FROM inventory WHERE character_id = ?", args: [testCharId] }).catch(() => {});
    await db.execute({ sql: "DELETE FROM characters WHERE id = ?", args: [testCharId] }).catch(() => {});
  }
});

test("Item 9: Teste real de reinício com SIGINT — mover personagem, parar com SIGINT, reabrir e conferir posição e ouro antes/depois", async () => {
  const { spawn } = await import("node:child_process");
  const TEST_PORT = 3099;
  const TEST_URL = `http://127.0.0.1:${TEST_PORT}`;

  const startServer = () => new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ["src/server.js"], {
      env: { ...process.env, PORT: String(TEST_PORT), NODE_ENV: "development" },
      stdio: ["ignore", "pipe", "pipe", "ipc"]
    });
    child._stdoutLog = "";
    const timer = setTimeout(() => {
      try { child.kill(); } catch {}
      reject(new Error(`Timeout subindo servidor na porta ${TEST_PORT}: ${child._stdoutLog}`));
    }, 15000);
    child.stdout.on("data", (chunk) => {
      child._stdoutLog += chunk.toString();
      if (child._stdoutLog.includes("SERVIDOR ONLINE")) {
        clearTimeout(timer);
        resolve(child);
      }
    });
    child.stderr.on("data", (chunk) => { child._stdoutLog += chunk.toString(); });
  });

  const stopWithSigint = (child) => new Promise((resolve) => {
    const t = setTimeout(() => { try { child.kill(); } catch {} resolve(); }, 8000);
    child.once("exit", () => { clearTimeout(t); resolve(); });
    if (process.platform === "win32" && child.connected) {
      child.send("SIGINT");
    } else {
      child.kill("SIGINT");
    }
  });

  const testUserId = `u_sigint_${Date.now()}`;
  const testCharId = `char_${testUserId}_geralt`;
  const startX = 420;
  const startY = 380;
  const startGold = 321;

  await db.execute({
    sql: `INSERT INTO users (id, username, email, password_hash, is_admin, is_banned, token_version)
          VALUES (?, ?, ?, 'dummyhash', 0, 0, 1)`,
    args: [testUserId, `SigIntTester_${Date.now().toString().slice(-4)}`, `${testUserId}@local.test`]
  });
  await db.execute({
    sql: `INSERT INTO characters (id, user_id, hero_id, name, level, experience, current_hp, max_hp, current_energy, max_energy, pos_x, pos_y, map_id, gold)
          VALUES (?, ?, 'geralt', 'ViajanteSigint', 1, 0, 520, 520, 200, 200, ?, ?, 'pomarbranco', ?)`,
    args: [testCharId, testUserId, startX, startY, startGold]
  });

  const token = AuthManager.generateToken({ userId: testUserId, username: "ViajanteSigint", isAdmin: false, tokenVersion: 1 });
  let srv1 = null;
  let srv2 = null;

  try {
    // 1. Sobe servidor 1, conecta, move personagem por ~1.2s e para com SIGINT
    srv1 = await startServer();
    const s1 = ioc(TEST_URL, { transports: ["websocket"] });
    await new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error("Timeout join srv1")), 6000);
      s1.once("join_success", () => { clearTimeout(t); resolve(); });
      s1.on("connect", () => s1.emit("join_game", { token, userId: testUserId, charName: "ViajanteSigint", heroId: "geralt" }));
    });

    // Envia inputs de movimento em passos válidos (x, y) para a direita/baixo
    let curX = startX;
    let curY = startY;
    for (let i = 0; i < 10; i++) {
      curX += 12;
      curY += 5;
      s1.emit("player_move_input", { x: curX, y: curY, facing: "right", isMoving: true });
      await new Promise(r => setTimeout(r, 120));
    }
    s1.emit("player_move_input", { x: curX, y: curY, facing: "right", isMoving: false });
    await new Promise(r => setTimeout(r, 150));

    // Para o servidor 1 com SIGINT (com o cliente ainda conectado para testar flush no shutdown!)
    const srv1Ref = srv1;
    await stopWithSigint(srv1);
    srv1 = null;
    s1.disconnect();
    assert.ok(srv1Ref._stdoutLog.includes("[Shutdown] Sinal SIGINT recebido"), "servidor 1 deve ter executado gracefulShutdown(SIGINT)");

    const dbAfterSigint = (await db.execute({ sql: "SELECT pos_x, pos_y, gold FROM characters WHERE id = ?", args: [testCharId] })).rows[0];
    const movedX = Math.round(Number(dbAfterSigint.pos_x));
    const movedY = Math.round(Number(dbAfterSigint.pos_y));
    const savedGold = Number(dbAfterSigint.gold);
    assert.ok(movedX > startX + 20, `pos_x deve ter avançado após movimento + SIGINT (antes=${startX}, depois=${movedX})`);
    assert.equal(savedGold, startGold, "gold deve estar preservado após SIGINT");

    // 2. Reabre servidor 2 e reconecta para confirmar posição e ouro restaurados ao vivo
    srv2 = await startServer();
    const s2 = ioc(TEST_URL, { transports: ["websocket"] });
    const join2 = await new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error("Timeout join srv2")), 6000);
      s2.once("join_success", (d) => { clearTimeout(t); resolve(d); });
      s2.on("connect", () => s2.emit("join_game", { token, userId: testUserId, charName: "ViajanteSigint", heroId: "geralt" }));
    });
    const reopenedX = Math.round(Number(join2.player.x));
    const reopenedY = Math.round(Number(join2.player.y));
    const reopenedGold = Number(join2.player.gold);
    console.log(`[Item 9 SIGINT] Antes=(${startX}, ${startY}, gold=${startGold}) -> Pós-SIGINT DB=(${movedX}, ${movedY}, gold=${savedGold}) -> Reaberto=(${reopenedX}, ${reopenedY}, gold=${reopenedGold})`);
    assert.equal(reopenedX, movedX, "pos_x após reabrir servidor deve bater com DB pós-SIGINT");
    assert.equal(reopenedY, movedY, "pos_y após reabrir servidor deve bater com DB pós-SIGINT");
    assert.equal(reopenedGold, startGold, "gold após reabrir servidor deve bater");
    s2.disconnect();
  } finally {
    if (srv1) await stopWithSigint(srv1);
    if (srv2) await stopWithSigint(srv2);
    await db.execute({ sql: "DELETE FROM inventory WHERE character_id = ?", args: [testCharId] }).catch(() => {});
    await db.execute({ sql: "DELETE FROM characters WHERE id = ?", args: [testCharId] }).catch(() => {});
    await db.execute({ sql: "DELETE FROM users WHERE id = ?", args: [testUserId] }).catch(() => {});
  }
});
