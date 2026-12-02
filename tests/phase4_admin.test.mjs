import test from "node:test";
import assert from "node:assert/strict";
import { db } from "../src/db/client.js";
import { gameData } from "../src/game/GameData.js";
import { GameEngine } from "../src/game/GameEngine.js";
import { Player } from "../src/game/Player.js";

test("Fase 4B: Ferramentas GM bloqueiam não-admin (403 + security_logs) e auditam ações de admin", async () => {
  await gameData.loadAll();
  const fakeIo = {
    emitted: [],
    emit(ev, data) { this.emitted.push({ ev, data }); },
    to() { return { emit: () => {} }; },
    sockets: { sockets: new Map() }
  };
  const engine = new GameEngine(fakeIo);
  await engine.mapManager.loadAllMaps();

  const hero = gameData.heroes.get("geralt") || Array.from(gameData.heroes.values())[0];
  const p = new Player("sock_gm_test", {
    id: "char_gm_test_4b",
    user_id: "user_gm_test_4b",
    name: "BruxoGMTest",
    hero_id: hero.id,
    map_id: "pomarbranco",
    pos_x: 400,
    pos_y: 400,
    hp: 10,
    max_hp: 200,
    gold: 500
  }, hero);
  if (!p.id) p.id = "char_gm_test_4b";
  p.isAdmin = false;
  engine.players.set(p.socketId, p);

  // 1. Não-admin deve ser rejeitado com 403
  const denied = await engine.executeGmAction({
    actor: { isAdmin: false, userId: "user_gm_test_4b", username: "NormalPlayer", characterId: p.id },
    command: "heal",
    params: { target: p.id }
  });
  assert.equal(denied.ok, false);
  assert.equal(denied.status, 403);

  const secRes = await db.execute({
    sql: "SELECT event_type FROM security_logs WHERE event_type = 'GM_UNAUTHORIZED' AND character_id = ? ORDER BY created_at DESC LIMIT 1",
    args: [p.id]
  });
  assert.equal(secRes.rows.length, 1);

  // 2. Admin GM executa heal, god, announce e grava admin_audit_log
  const adminActor = { isAdmin: true, userId: "adm_4b", username: "ADM_4B", characterId: null };
  const healRes = await engine.executeGmAction({ actor: adminActor, command: "heal", params: { target: p.id } });
  assert.equal(healRes.ok, true);
  assert.equal(p.hp, p.maxHp);

  const godRes = await engine.executeGmAction({ actor: adminActor, command: "god", params: { target: p.id, enabled: true } });
  assert.equal(godRes.ok, true);
  assert.equal(p.gmGodMode, true);
  const dmgWhileGod = p.takeDamage(500);
  assert.equal(dmgWhileGod.damageTaken, 0);
  assert.equal(dmgWhileGod.protected, true);

  const annRes = await engine.executeGmAction({ actor: adminActor, command: "announce", params: { message: "Teste GM 4B" } });
  assert.equal(annRes.ok, true);
  assert.ok(fakeIo.emitted.some(e => e.ev === "chat_message" && e.data.sender === "[GM ANÚNCIO]"));

  const audRes = await db.execute({
    sql: "SELECT action, target FROM admin_audit_log WHERE admin_user_id = 'ADM_4B' AND action LIKE 'GM:%' ORDER BY created_at DESC LIMIT 5",
    args: []
  });
  assert.ok(audRes.rows.length >= 3, "Esperado >= 3 registros GM em admin_audit_log");

  // Cleanup test logs
  await db.execute({ sql: "DELETE FROM security_logs WHERE character_id = ?", args: [p.id] });
  await db.execute({ sql: "DELETE FROM admin_audit_log WHERE admin_user_id = 'ADM_4B'", args: [] });
});
