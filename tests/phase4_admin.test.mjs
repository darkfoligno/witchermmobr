import test from "node:test";
import assert from "node:assert/strict";
import { db } from "../src/db/client.js";
import { runMigrations } from "../src/db/migrations.js";
import { gameData } from "../src/game/GameData.js";
import { GameEngine } from "../src/game/GameEngine.js";
import { Player } from "../src/game/Player.js";
import { generateAiDraft, applyAiDraft, undoAiApply } from "../src/services/aiAssistant.js";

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

test("Fase 4C: Migração 012 status_effects preserva dano/duração dos buffs (iron_skin, dwarf_fury) e suporta CRUD ao vivo", async () => {
  // 1. Mede dano ANTES da migração (fallback hardcoded quando statusEffects vazio)
  gameData.statusEffects.clear();
  const makePlayer = () => new Player({
    id: "char_4c_test", socketId: "sock_4c", userId: "u_4c", name: "Teste4C",
    heroId: "geralt", x: 100, y: 100, mapId: "pomarbranco", hp: 500, energy: 200, level: 1, exp: 0, gold: 0
  });

  const pBeforeIron = makePlayer();
  pBeforeIron.physDef = 20; pBeforeIron.defense = 20; pBeforeIron.spawnProtectionUntil = 0;
  pBeforeIron.buffs.set("iron_skin", { expiresAt: Date.now() + 8000 });
  const dmgBeforeIron = pBeforeIron.takeDamage(100, false).damageTaken;

  const pBeforeFury = makePlayer();
  pBeforeFury.physDef = 20; pBeforeFury.defense = 20; pBeforeFury.spawnProtectionUntil = 0;
  pBeforeFury.buffs.set("dwarf_fury", { expiresAt: Date.now() + 6000 });
  const dmgBeforeFury = pBeforeFury.takeDamage(100, false).damageTaken;

  // 2. Aplica migração 012 e recarrega GameData
  await runMigrations();
  await gameData.loadAll();
  assert.ok(gameData.statusEffects.size >= 10, "Esperado >= 10 estados semeados na tabela status_effects");

  const ironDef = gameData.getStatusEffect("iron_skin");
  const furyDef = gameData.getStatusEffect("dwarf_fury");
  assert.equal(Number(ironDef.duration_ms), 8000);
  assert.equal(Number(furyDef.duration_ms), 6000);

  // 3. Mede dano DEPOIS da migração — deve ser IDENTICO ao baseline
  const pAfterIron = makePlayer();
  pAfterIron.physDef = 20; pAfterIron.defense = 20; pAfterIron.spawnProtectionUntil = 0;
  pAfterIron.buffs.set("iron_skin", { expiresAt: Date.now() + Number(ironDef.duration_ms) });
  const dmgAfterIron = pAfterIron.takeDamage(100, false).damageTaken;

  const pAfterFury = makePlayer();
  pAfterFury.physDef = 20; pAfterFury.defense = 20; pAfterFury.spawnProtectionUntil = 0;
  pAfterFury.buffs.set("dwarf_fury", { expiresAt: Date.now() + Number(furyDef.duration_ms) });
  const dmgAfterFury = pAfterFury.takeDamage(100, false).damageTaken;

  assert.equal(dmgAfterIron, dmgBeforeIron, "Dano com iron_skin mudou após migração 012!");
  assert.equal(dmgAfterFury, dmgBeforeFury, "Dano com dwarf_fury mudou após migração 012!");
});

test("Fase 4E: Assistente IA respeita AI_ENABLED=false por padrão e executa rascunho -> validação -> Aplicar -> Desfazer", async () => {
  const prevEnv = process.env.AI_ENABLED;
  try {
    delete process.env.AI_ENABLED;
    const blocked = await generateAiDraft({ targetType: "status_effect", prompt: "Aura de Prata" });
    assert.equal(blocked.ok, false);
    assert.equal(blocked.status, 503);

    process.env.AI_ENABLED = "true";
    const draftRes = await generateAiDraft({ targetType: "status_effect", prompt: "Aura Prata Teste 4E" });
    assert.equal(draftRes.ok, true);
    assert.ok(draftRes.draft.draftId);
    assert.equal(draftRes.draft.validation.ok, true);

    const applyRes = await applyAiDraft({ draftId: draftRes.draft.draftId, adminUserId: "ADM_4E" });
    assert.equal(applyRes.ok, true);
    assert.ok(applyRes.undoId);

    const rowAfterApply = await db.execute({ sql: "SELECT id FROM status_effects WHERE id = ?", args: [applyRes.id] });
    assert.equal(rowAfterApply.rows.length, 1);

    const undoRes = await undoAiApply({ undoId: applyRes.undoId, adminUserId: "ADM_4E" });
    assert.equal(undoRes.ok, true);

    const rowAfterUndo = await db.execute({ sql: "SELECT id FROM status_effects WHERE id = ?", args: [applyRes.id] });
    assert.equal(rowAfterUndo.rows.length, 0);

    await db.execute({ sql: "DELETE FROM admin_audit_log WHERE admin_user_id = 'ADM_4E'", args: [] });
  } finally {
    if (prevEnv === undefined) delete process.env.AI_ENABLED;
    else process.env.AI_ENABLED = prevEnv;
  }
});

test("Fase 4D: Teste de alcançabilidade (BFS) valida todos os mapas (spawn -> NPCs -> eventos)", async () => {
  await gameData.loadAll();
  const engine = new GameEngine(null);
  await engine.mapManager.loadAllMaps();
  await engine.mapManager.loadNpcsFromDB();

  const mapIds = Array.from(engine.mapManager.maps.keys());
  assert.ok(mapIds.length >= 3, "Esperado >= 3 mapas carregados");

  for (const mapId of mapIds) {
    const rep = engine.mapManager.checkMapReachability(mapId);
    assert.equal(rep.ok, true, `Reachability falhou em ${mapId}`);
    assert.ok(rep.reachableTiles > 0, `Mapa ${mapId} sem tiles alcançáveis`);
    assert.equal(rep.unreachableNpcs.length, 0, `NPCs inalcançáveis em ${mapId}: ${JSON.stringify(rep.unreachableNpcs)}`);
    assert.equal(rep.unreachableEvents.length, 0, `Eventos inalcançáveis em ${mapId}: ${JSON.stringify(rep.unreachableEvents)}`);
  }
});
