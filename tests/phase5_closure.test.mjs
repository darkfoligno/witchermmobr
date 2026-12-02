import test from "node:test";
import assert from "node:assert/strict";
import { db } from "../src/db/client.js";
import { runMigrations } from "../src/db/migrations.js";
import { gameData } from "../src/game/GameData.js";
import { GameEngine } from "../src/game/GameEngine.js";
import { Player } from "../src/game/Player.js";
import { Monster } from "../src/game/Monster.js";
import { PersistenceManager } from "../src/db/persistence.js";
import { generateAiDraft, applyAiDraft, undoAiApply, buildLiveDbContext } from "../src/services/aiAssistant.js";

test("Fechamento (1): IA Gemini com contexto vivo do banco gera evento (teleporte ilhatarrafa + 1 poção), aplica, funciona no jogo e desfaz", async () => {
  await runMigrations();
  await gameData.loadAll();
  const fakeIo = {
    to() { return { emit: () => {} }; },
    emit() {},
    sockets: { sockets: new Map() }
  };
  const engine = new GameEngine(fakeIo);
  await engine.mapManager.loadAllMaps();

  const ctx = await buildLiveDbContext();
  assert.ok(ctx.maps.length >= 3 && ctx.items.length > 0 && ctx.statusEffects.length >= 10);
  const targetMap = ctx.maps.find(m => /tarrafa/i.test(m.id) || /tarrafa/i.test(m.name)) || ctx.maps[1] || ctx.maps[0];
  const potion = ctx.items.find(i => /pot_swallow|pocao|pot/i.test(i.id)) || ctx.items[0];

  const origFetch = global.fetch;
  const prevEnabled = process.env.AI_ENABLED;
  const prevKey = process.env.GEMINI_API_KEY;
  let capturedPromptBody = null;

  global.fetch = async (url, opts) => {
    if (String(url).includes("generativelanguage.googleapis.com")) {
      capturedPromptBody = opts?.body || "";
      const mockEvent = {
        id: "ev_ai_tarrafa_pocao",
        mapId: "pomarbranco",
        x: 15,
        y: 15,
        name: "Portal Ilha Tarrafa + Poção",
        trigger: "PLAYER_INTERACT_E",
        conditions: [],
        thenActions: [
          { type: "give_item", itemId: potion.id, qty: 1 },
          { type: "teleport", mapId: targetMap.id, x: 400, y: 400 }
        ],
        elseActions: []
      };
      return {
        ok: true,
        status: 200,
        json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(mockEvent) }] } }] })
      };
    }
    return origFetch(url, opts);
  };

  const uid = `u_ai_ev_${Date.now()}`;
  const cid = `char_${uid}_geralt`;
  try {
    process.env.AI_ENABLED = "true";
    process.env.GEMINI_API_KEY = "mock_key_for_test";

    const draftRes = await generateAiDraft({
      targetType: "event",
      prompt: "crie um evento que teleporta para ilhatarrafa e dá 1 poção"
    });
    assert.equal(draftRes.ok, true);
    assert.equal(draftRes.draft.source, "gemini_api");
    assert.ok(capturedPromptBody.includes(targetMap.id) && capturedPromptBody.includes(potion.id), "Prompt enviado ao Gemini deve conter contexto vivo do banco");

    // Aplica no mapa ao vivo
    const applyRes = await applyAiDraft({ draftId: draftRes.draft.draftId, adminUserId: "ADM_FECH", gameEngine: engine });
    assert.equal(applyRes.ok, true);
    assert.ok(applyRes.undoId);

    const liveMap = engine.mapManager.getMap("pomarbranco");
    const liveEv = (liveMap.data.events || []).find(e => e.id === "ev_ai_tarrafa_pocao");
    assert.ok(liveEv, "Evento aplicado deve existir ao vivo no mapa");

    // Executa o evento no jogo com um jogador real
    await db.execute({ sql: "INSERT INTO users (id, username, email, password_hash, is_admin, is_banned) VALUES (?, ?, ?, 'x', 0, 0)", args: [uid, uid, `${uid}@local.test`] });
    await db.execute({ sql: "INSERT INTO characters (id, user_id, hero_id, name, level, experience, current_hp, max_hp, current_energy, max_energy, pos_x, pos_y, map_id, is_online, gold) VALUES (?, ?, 'geralt', 'EvPlayer', 5, 0, 450, 450, 200, 200, 400, 400, 'pomarbranco', 1, 100)", args: [cid, uid] });

    const player = new Player({
      id: cid, socketId: "sock_ev_ai", userId: uid, name: "EvPlayer",
      heroId: "geralt", x: 400, y: 400, mapId: "pomarbranco", hp: 450, energy: 200, level: 5, exp: 0, gold: 100, gameEngine: engine
    });
    engine.players.set(player.socketId, player);

    const execRes = await engine.executeEventActionsServerSide(liveEv, player, "pomarbranco");
    assert.equal(execRes.ok, true);
    assert.equal(player.mapId, targetMap.id, "Jogador deve ter sido teleportado para o mapa alvo");
    const inv = await PersistenceManager.getInventory(cid);
    assert.ok(inv.some(i => i.item_id === potion.id), "Jogador deve ter recebido 1 poção");

    // Desfaz e confirma restauração do mapa anterior
    const undoRes = await undoAiApply({ undoId: applyRes.undoId, adminUserId: "ADM_FECH", gameEngine: engine });
    assert.equal(undoRes.ok, true);
    const liveMapAfterUndo = engine.mapManager.getMap("pomarbranco");
    assert.equal((liveMapAfterUndo.data.events || []).some(e => e.id === "ev_ai_tarrafa_pocao"), false, "Evento deve ser removido após Desfazer");
  } finally {
    global.fetch = origFetch;
    if (prevEnabled === undefined) delete process.env.AI_ENABLED; else process.env.AI_ENABLED = prevEnabled;
    if (prevKey === undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY = prevKey;
    await db.execute({ sql: "DELETE FROM inventory WHERE character_id = ?", args: [cid] }).catch(() => {});
    await db.execute({ sql: "DELETE FROM audit_transactions WHERE character_id = ?", args: [cid] }).catch(() => {});
    await db.execute({ sql: "DELETE FROM admin_audit_log WHERE admin_user_id = 'ADM_FECH'", args: [] }).catch(() => {});
    await db.execute({ sql: "DELETE FROM characters WHERE id = ?", args: [cid] }).catch(() => {});
    await db.execute({ sql: "DELETE FROM users WHERE id = ?", args: [uid] }).catch(() => {});
  }
});

test("Fechamento (2): Save de posição marca pos_x/pos_y como sujo e persiste após reinício", async () => {
  const uid = `u_pos_${Date.now()}`;
  const cid = `char_${uid}_geralt`;
  await db.execute({ sql: "INSERT INTO users (id, username, email, password_hash, is_admin, is_banned) VALUES (?, ?, ?, 'x', 0, 0)", args: [uid, uid, `${uid}@local.test`] });
  await db.execute({ sql: "INSERT INTO characters (id, user_id, hero_id, name, level, experience, current_hp, max_hp, current_energy, max_energy, pos_x, pos_y, map_id, is_online, gold) VALUES (?, ?, 'geralt', 'PosTester', 5, 0, 450, 450, 200, 200, 400, 400, 'pomarbranco', 1, 100)", args: [cid, uid] });

  try {
    const engine = new GameEngine(null);
    await engine.mapManager.loadAllMaps();
    const p = new Player({
      id: cid, socketId: "sock_pos", userId: uid, name: "PosTester",
      heroId: "geralt", x: 400, y: 400, mapId: "pomarbranco", hp: 450, energy: 200, level: 5, exp: 0, gold: 100, gameEngine: engine
    });
    // Marca baseline salvo em (400, 400)
    await PersistenceManager.savePlayer(p, { force: true });

    // Move o personagem em passos válidos
    p.lastMoveCheckTime = Date.now() - 500;
    const mv = p.validateAndMove(440, 430);
    assert.equal(mv.valid, true);
    assert.equal(Math.round(p.x), 440);
    assert.equal(Math.round(p.y), 430);

    // Simula janela de throttle vencida -> _buildPlayerSaveStatement deve detectar pos_x/pos_y sujos!
    p._lastPosSavedAt = 0;
    const saved = await PersistenceManager.savePlayer(p, { force: false });
    assert.equal(saved, true, "Posição alterada deve marcar jogador como sujo e gravar no banco");

    // Simula reinício do servidor: recarrega direto do SQLite
    const row = (await db.execute({ sql: "SELECT pos_x, pos_y FROM characters WHERE id = ?", args: [cid] })).rows[0];
    assert.equal(Math.round(row.pos_x), 440);
    assert.equal(Math.round(row.pos_y), 430);
  } finally {
    await db.execute({ sql: "DELETE FROM characters WHERE id = ?", args: [cid] }).catch(() => {});
    await db.execute({ sql: "DELETE FROM users WHERE id = ?", args: [uid] }).catch(() => {});
  }
});

test("Fechamento (3): Alcançabilidade BFS acusa NPC colocado dentro de parede e reporta tamanho exato das grades", async () => {
  await gameData.loadAll();
  const engine = new GameEngine(null);
  await engine.mapManager.loadAllMaps();
  await engine.mapManager.loadNpcsFromDB();

  const gridSizes = {};
  for (const [mid] of engine.mapManager.maps.entries()) {
    const r = engine.mapManager.checkMapReachability(mid);
    gridSizes[mid] = `${r.width}x${r.height}`;
  }
  console.log("[Fechamento 3] Tamanhos das grades BFS:", gridSizes);

  // Cria bloco sólido 5x5 HD no canto superior esquerdo de pomarbranco e coloca um NPC no centro (2,2)
  const map = engine.mapManager.getMap("pomarbranco");
  const prevCollisions = Array.isArray(map.data.collisions) ? [...map.data.collisions] : [];
  map.data.collisions = [...prevCollisions, { x: 0, y: 0, w: 5 * 32, h: 5 * 32, type: "test_wall" }];
  const w = map.collisionGridWidth || 43;
  const savedGrid = [...map.collisionGrid];
  for (let ty = 0; ty <= 4; ty++) {
    for (let tx = 0; tx <= 4; tx++) {
      map.collisionGrid[ty * w + tx] = 1;
    }
  }
  engine.mapManager.npcs.set("npc_wall_test", { id: "npc_wall_test", name: "NPC Preso na Parede", mapId: "pomarbranco", x: 2 * 32 + 16, y: 2 * 32 + 16 });
  try {
    const rep = engine.mapManager.checkMapReachability("pomarbranco");
    assert.equal(rep.unreachableNpcs.some(n => n.id === "npc_wall_test"), true, "BFS deve acusar NPC dentro de parede!");
  } finally {
    engine.mapManager.npcs.delete("npc_wall_test");
    map.data.collisions = prevCollisions;
    map.collisionGrid = savedGrid;
  }
});

test("Fechamento (4): Migração 014 (bard_damage_boost, chaos_channeling, transformation) preserva dano e state_id funciona sem código", async () => {
  await runMigrations();
  await gameData.loadAll();

  const engine = new GameEngine(null);
  const tpl = Array.from(gameData.monsters.values())[0];

  const runHitWithBuff = (buffKey, isTransform = false) => {
    const p = new Player({
      id: "p_st4", socketId: "s_st4", userId: "u_st4", name: "StateTester",
      heroId: "geralt", x: 300, y: 300, mapId: "pomarbranco", hp: 500, energy: 200, level: 5, exp: 0, gold: 0, gameEngine: engine
    });
    if (isTransform) p.transformedSprite = "werewolf";
    else if (buffKey) p.buffs.set(buffKey, { expiresAt: Date.now() + 10000 });

    const m = new Monster("m_st4", tpl.id, 320, 300, "pomarbranco", tpl, null);
    m.x = 320; m.y = 300; m.hp = 5000; m.maxHp = 5000;
    engine.monsters.clear();
    engine.monsters.set(m.instanceId, m);

    const origRand = Math.random;
    Math.random = () => 0.99; // sem crítico para determinismo
    try {
      const res = engine.combat.handlePlayerSkillCast(p, 1, { targetX: 320, targetY: 300, targetId: m.instanceId });
      const hit = res.events.find(e => e.type === "combat_hit");
      return hit ? hit.damage : 0;
    } finally {
      Math.random = origRand;
    }
  };

  // Antes (sem statusEffects carregados -> fallback hardcoded)
  gameData.statusEffects.clear();
  const beforeBard = runHitWithBuff("bard_damage_boost");
  const beforeChaos = runHitWithBuff("chaos_channeling");
  const beforeTrans = runHitWithBuff(null, true);

  // Depois (carregado da tabela status_effects pós-migração 014)
  await gameData.loadAll();
  assert.ok(gameData.getStatusEffect("bard_damage_boost"));
  assert.ok(gameData.getStatusEffect("chaos_channeling"));
  assert.ok(gameData.getStatusEffect("transformation"));

  const afterBard = runHitWithBuff("bard_damage_boost");
  const afterChaos = runHitWithBuff("chaos_channeling");
  const afterTrans = runHitWithBuff(null, true);

  assert.equal(afterBard, beforeBard, "Dano com bard_damage_boost mudou!");
  assert.equal(afterChaos, beforeChaos, "Dano com chaos_channeling mudou!");
  assert.equal(afterTrans, beforeTrans, "Dano com transformation mudou!");

  // Cria um estado NOVO na tabela status_effects e usa em uma skill via state_id sem tocar no código
  const customId = "furia_fechamento_test";
  await db.execute({
    sql: `INSERT OR REPLACE INTO status_effects (id, name, type, icon, duration_ms, attack_mult, description)
          VALUES (?, 'Fúria do Fechamento', 'buff', '🔥', 7000, 2.0, 'Estado criado só no banco')`,
    args: [customId]
  });
  await gameData.loadAll();

  const baseSkill = gameData.getSkill("geralt", 1);
  const origStateId = baseSkill.state_id;
  baseSkill.state_id = customId;
  try {
    const p = new Player({
      id: "p_st4_new", socketId: "s_st4_new", userId: "u_st4_new", name: "NewState",
      heroId: "geralt", x: 300, y: 300, mapId: "pomarbranco", hp: 500, energy: 200, level: 5, exp: 0, gold: 0, gameEngine: engine
    });
    const m = new Monster("m_st4_new", tpl.id, 320, 300, "pomarbranco", tpl, null);
    m.x = 320; m.y = 300; m.hp = 5000; m.maxHp = 5000;
    engine.monsters.clear();
    engine.monsters.set(m.instanceId, m);

    const res1 = engine.combat.handlePlayerSkillCast(p, 1, { targetX: 320, targetY: 300, targetId: m.instanceId });
    assert.equal(res1.success, true);
    assert.equal(p.buffs.has(customId), true, "Skill com state_id deve aplicar o estado criado no banco sem tocar no código!");
    assert.ok(res1.events.some(e => e.type === "status_applied" && e.stateId === customId));
  } finally {
    baseSkill.state_id = origStateId;
    await db.execute({ sql: "DELETE FROM status_effects WHERE id = ?", args: [customId] });
    await gameData.loadAll();
  }
});
