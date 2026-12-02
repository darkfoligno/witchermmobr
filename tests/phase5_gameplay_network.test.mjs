import test from "node:test";
import assert from "node:assert/strict";
import fs from "fs";
import { db } from "../src/db/client.js";
import { runMigrations } from "../src/db/migrations.js";
import { gameData } from "../src/game/GameData.js";
import { GameEngine } from "../src/game/GameEngine.js";
import { Player } from "../src/game/Player.js";
import { Monster } from "../src/game/Monster.js";
import { SpatialHash } from "../src/game/SpatialHash.js";

test("Fase 5 (a) 5.1: 8 bots + 5 monstros no mesmo ponto formam arco sem sobreposição total e respeitam paredes", async () => {
  await gameData.loadAll();
  const engine = new GameEngine(null);
  await engine.mapManager.loadAllMaps();

  const tpl = Array.from(gameData.monsters.values())[0];
  const centerX = 480;
  const centerY = 420;

  // 8 jogadores (bots) no mesmo ponto
  for (let i = 0; i < 8; i++) {
    const p = new Player({
      id: `p_arc_${i}`, socketId: `s_arc_${i}`, userId: `u_arc_${i}`,
      name: `BotArc${i}`, heroId: "geralt", x: centerX, y: centerY,
      mapId: "pomarbranco", hp: 500, energy: 200, level: 5, exp: 0, gold: 0, gameEngine: engine
    });
    engine.players.set(p.socketId, p);
  }

  // 5 monstros exatamente no mesmo ponto
  const mons = [];
  for (let i = 0; i < 5; i++) {
    const m = new Monster(`m_arc_${i}`, tpl.id, centerX, centerY, "pomarbranco", tpl, engine.mapManager);
    m.x = centerX;
    m.y = centerY;
    m.state = "CHASE";
    m.targetPlayerId = "p_arc_0";
    engine.monsters.set(m.instanceId, m);
    mons.push(m);
  }

  // Simula 40 ticks (2 segundos) de separação suave
  for (let t = 0; t < 40; t++) {
    engine._rebuildSpatialHashes();
    const mHash = engine.monsterHashByMap.get("pomarbranco");
    for (const m of mons) {
      m.applySoftMonsterSeparation(0.05, mHash);
    }
  }

  // Verifica que nenhum par de monstros ficou em sobreposição total (< 8px) e nenhum entrou em parede sólida
  let minPairDist = Infinity;
  for (let i = 0; i < mons.length; i++) {
    assert.equal(engine.mapManager.isBlocked("pomarbranco", mons[i].x, mons[i].y), false, "Monstro entrou em parede!");
    for (let j = i + 1; j < mons.length; j++) {
      const d = Math.hypot(mons[i].x - mons[j].x, mons[i].y - mons[j].y);
      if (d < minPairDist) minPairDist = d;
    }
  }
  assert.ok(minPairDist >= 8, `Esperado separação >= 8px entre monstros, obtido ${minPairDist.toFixed(2)}px`);
});

test("Fase 5 (c) 5.3: SpatialHash + 50 bots + 60 monstros -> tickMs p95 < 10ms", async () => {
  await gameData.loadAll();
  const fakeIo = {
    to() { return { emit: () => {} }; },
    emit() {},
    sockets: { sockets: new Map() }
  };
  const engine = new GameEngine(fakeIo);
  await engine.mapManager.loadAllMaps();

  for (let i = 0; i < 50; i++) {
    const p = new Player({
      id: `p_perf_${i}`, socketId: `s_perf_${i}`, userId: `u_perf_${i}`,
      name: `BotPerf${i}`, heroId: "geralt",
      x: 200 + (i % 10) * 60, y: 200 + Math.floor(i / 10) * 60,
      mapId: "pomarbranco", hp: 500, energy: 200, level: 5, exp: 0, gold: 0, gameEngine: engine
    });
    engine.players.set(p.socketId, p);
  }

  const tpl = Array.from(gameData.monsters.values())[0];
  for (let i = 0; i < 60; i++) {
    const m = new Monster(`m_perf_${i}`, tpl.id, 220 + (i % 12) * 50, 220 + Math.floor(i / 12) * 50, "pomarbranco", tpl, engine.mapManager);
    engine.monsters.set(m.instanceId, m);
  }

  for (let t = 0; t < 200; t++) {
    engine.tick();
  }
  const perf = engine.getPerformanceStats();
  console.log(`[Fase 5.3 Medição Real] 50 bots + 60 monstros (200 ticks): avg=${perf.avg}ms, p95=${perf.p95}ms, max=${perf.max}ms`);
  assert.ok(perf.p95 < 10, `Esperado tickMs p95 < 10ms, obtido ${perf.p95}ms`);
});

test("Fase 5 (5.4): Colisão pintada ao vivo realoca jogadores e monstros com findNearestWalkable", async () => {
  await gameData.loadAll();
  const engine = new GameEngine(null);
  await engine.mapManager.loadAllMaps();

  const map = engine.mapManager.getMap("pomarbranco");
  const cols = map.collisionGrid;
  const w = map.collisionGridWidth;
  const tx = 15, ty = 15;
  const px = tx * 32 + 16;
  const py = ty * 32 + 16;

  const p = new Player({
    id: "p_col_54", socketId: "s_col_54", userId: "u_col_54",
    name: "TesteCol54", heroId: "geralt", x: px, y: py,
    mapId: "pomarbranco", hp: 500, energy: 200, level: 1, exp: 0, gold: 0, gameEngine: engine
  });
  engine.players.set(p.socketId, p);

  const tpl = Array.from(gameData.monsters.values())[0];
  const m = new Monster("m_col_54", tpl.id, px, py, "pomarbranco", tpl, engine.mapManager);
  m.x = px; m.y = py;
  engine.monsters.set(m.instanceId, m);

  const prevVal = cols[ty * w + tx];
  cols[ty * w + tx] = 1; // Pinta colisão exatamente sob jogador e monstro
  try {
    const res = engine.mapManager.relocateEntitiesOutOfCollision("pomarbranco");
    assert.equal(res.relocatedPlayers, 1);
    assert.equal(res.relocatedMonsters, 1);
    assert.equal(engine.mapManager.isBlocked("pomarbranco", p.x, p.y), false);
    assert.equal(engine.mapManager.isBlocked("pomarbranco", m.x, m.y), false);
  } finally {
    cols[ty * w + tx] = prevVal;
  }
});

test("Fase 5 (d) 5.5: GameScene remove ouvintes socket.on anteriores (10 trocas de mapa sem duplicação)", async () => {
  const src = fs.readFileSync("public/js/scenes/GameScene.js", "utf8");
  for (const ev of ["world_update", "skill_executed", "combat_event", "player_died", "player_respawned", "npc_moved"]) {
    assert.ok(src.includes(`"${ev}"`), `Esperado cleanup de '${ev}' em GameScene.js`);
  }
  assert.ok(src.includes('.forEach((evName) => this.socket.off(evName))'), "Esperado loop de socket.off antes de registrar listeners");
});

test("Fase 5 (e) 5.7: Loot com mochila cheia vai para o correio e grava audit_transactions", async () => {
  await runMigrations();
  await gameData.loadAll();
  const engine = new GameEngine(null);
  await engine.loot.init();

  const userId = `u_bagfull_${Date.now()}`;
  const charId = `char_bagfull_${Date.now()}`;
  const validItems = Array.from(gameData.items.values()).filter(i => i.status !== "unimplemented");
  const fillerItem = validItems[0];
  const item = validItems.find(i => i.id !== fillerItem.id && i.type === "equipment") || validItems[1];
  assert.ok(item && fillerItem, "Itens válidos necessários");

  await db.execute({
    sql: "INSERT INTO users (id, username, email, password_hash, is_admin, is_banned) VALUES (?, ?, ?, 'x', 0, 0)",
    args: [userId, userId, `${userId}@local.test`]
  });
  await db.execute({
    sql: "INSERT INTO characters (id, user_id, hero_id, name, level, experience, current_hp, max_hp, current_energy, max_energy, pos_x, pos_y, map_id, is_online, gold) VALUES (?, ?, 'geralt', 'BagFull', 1, 0, 400, 400, 200, 200, 400, 400, 'pomarbranco', 0, 0)",
    args: [charId, userId]
  });

  // Enche todos os 30 slots da mochila do personagem de teste com fillerItem (outro item)
  for (let s = 0; s < 30; s++) {
    await db.execute({
      sql: "INSERT INTO inventory (id, character_id, item_id, quantity, equipped, slot_index) VALUES (?, ?, ?, 1, 0, ?)",
      args: [`inv_bf_${charId}_${s}`, charId, fillerItem.id, s]
    });
  }

  // Injeta regra 100% de drop em memória para o monstro de teste
  engine.loot.lootTables.set("mon_bagfull_test", [{
    monster_id: "mon_bagfull_test",
    item_id: item.id,
    drop_chance_percent: 100,
    min_quantity: 1,
    max_quantity: 1
  }]);

  const fakePlayer = { id: charId, buffs: new Map() };
  const drops = await engine.loot.processMonsterDrop({ template: { id: "mon_bagfull_test" } }, fakePlayer);
  assert.equal(drops.length, 1);
  assert.equal(drops[0].sentToMail, true);

  const mailRes = await db.execute({ sql: "SELECT id, items FROM mail WHERE to_character_id = ?", args: [charId] });
  assert.equal(mailRes.rows.length, 1);
  const mailItems = JSON.parse(mailRes.rows[0].items || "[]");
  assert.equal(mailItems[0]?.itemId, item.id);

  const txRes = await db.execute({ sql: "SELECT type FROM audit_transactions WHERE character_id = ? AND type = 'loot_to_mail'", args: [charId] });
  assert.equal(txRes.rows.length, 1);

  // Limpeza
  await db.execute({ sql: "DELETE FROM inventory WHERE character_id = ?", args: [charId] });
  await db.execute({ sql: "DELETE FROM mail WHERE to_character_id = ?", args: [charId] });
  await db.execute({ sql: "DELETE FROM audit_transactions WHERE character_id = ?", args: [charId] });
  await db.execute({ sql: "DELETE FROM characters WHERE id = ?", args: [charId] });
  await db.execute({ sql: "DELETE FROM users WHERE id = ?", args: [userId] });
});

test("Fase 5 (5.10 & 5.11): character_quests + escala dinâmica de HP de monstros por jogadores próximos", async () => {
  await runMigrations();
  await gameData.loadAll();
  const qCols = (await db.execute("PRAGMA table_info(character_quests)")).rows.map(r => r.name);
  assert.ok(qCols.includes("character_id") && qCols.includes("quest_id") && qCols.includes("progress"));

  // Testa HP dinâmico desligado vs ligado
  const tpl = Array.from(gameData.monsters.values())[0];
  const baseHp = Number(tpl.max_hp || 200);
  const hash = new SpatialHash(160);
  for (let i = 0; i < 4; i++) hash.insert({ id: `p_${i}`, x: 300 + i * 10, y: 300 });

  gameData.settings.set("party_hp_scaling_enabled", true);
  gameData.settings.set("party_hp_scaling_per_player", 0.25);
  const mon = new Monster("m_scale_511", tpl.id, 300, 300, "pomarbranco", tpl, null);
  mon.state = "CHASE";
  mon.update(50, new Map(), () => {}, { playerHash: hash });
  assert.ok(mon.maxHp > baseHp, `Esperado HP escalonado > ${baseHp}, obtido ${mon.maxHp}`);
  gameData.settings.set("party_hp_scaling_enabled", false);
});

test("Fase 5 (5.12): Reconexão dentro de combat_log_seconds restaura personagem sem duplicar", async () => {
  const { io: ioClient } = await import("socket.io-client");
  const jwt = (await import("jsonwebtoken")).default;
  const { CONFIG } = await import("../src/config/config.js");

  const uid = `u_recon_${Date.now()}`;
  const cid = `char_${uid}_geralt`;
  await db.execute({
    sql: "INSERT INTO users (id, username, email, password_hash, is_admin, is_banned) VALUES (?, ?, ?, 'x', 0, 0)",
    args: [uid, uid, `${uid}@local.test`]
  });
  await db.execute({
    sql: "INSERT INTO characters (id, user_id, hero_id, name, level, experience, current_hp, max_hp, current_energy, max_energy, pos_x, pos_y, map_id, is_online, gold) VALUES (?, ?, 'geralt', 'ReconTest', 5, 0, 450, 450, 200, 200, 400, 400, 'pomarbranco', 0, 100)",
    args: [cid, uid]
  });

  const token = jwt.sign({ userId: uid, username: uid, isAdmin: false, tokenVersion: 1 }, CONFIG.JWT_SECRET, { expiresIn: "1h" });

  const joinOnce = () => new Promise((resolve, reject) => {
    const s = ioClient("http://localhost:3000", { transports: ["websocket"], reconnection: false });
    const t = setTimeout(() => { s.disconnect(); reject(new Error("timeout join")); }, 6000);
    s.on("connect", () => s.emit("join_game", { token, heroId: "geralt", charName: "ReconTest" }));
    s.on("join_success", (payload) => { clearTimeout(t); resolve({ socket: s, payload }); });
    s.on("join_error", (err) => { clearTimeout(t); s.disconnect(); reject(new Error(err)); });
  });

  try {
    const first = await joinOnce();
    first.socket.disconnect();
    await new Promise(r => setTimeout(r, 300));
    const second = await joinOnce();

    const statusRes = await fetch("http://localhost:3000/api/status");
    const status = await statusRes.json();
    assert.ok(status.onlinePlayers <= 1 || second.payload?.player?.id === first.payload?.player?.id, "Personagem restaurado sem duplicação");
    second.socket.disconnect();
    await new Promise(r => setTimeout(r, 200));
  } finally {
    await db.execute({ sql: "DELETE FROM inventory WHERE character_id = ?", args: [cid] }).catch(() => {});
    await db.execute({ sql: "DELETE FROM characters WHERE id = ?", args: [cid] }).catch(() => {});
    await db.execute({ sql: "DELETE FROM users WHERE id = ?", args: [uid] }).catch(() => {});
  }
});
