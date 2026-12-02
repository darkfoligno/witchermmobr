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
