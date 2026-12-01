import test from "node:test";
import assert from "node:assert/strict";
import fs from "fs";
import path from "path";
import { createClient } from "@libsql/client";
import { io as ioc } from "socket.io-client";

const BASE_URL = process.env.TEST_BASE_URL || "http://localhost:3000";
const ADMIN_KEY = process.env.ADMIN_KEY || "bruxo123";

// ============================================================================
// Item B: Backup JSON sem segredos + restore em banco vazio temporário
// ============================================================================
test("Fase 3.5 (B): Backup JSON omite password_hash/reset_token/token_version e restore funciona em banco vazio", async () => {
  const { runScheduledBackupToDisk } = await import("../scripts/backup_json.mjs");
  const { restoreBackupJson } = await import("../scripts/restore_backup.mjs");

  const res = await fetch(`${BASE_URL}/api/admin/backup/export`, {
    headers: { "x-admin-key": ADMIN_KEY }
  });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.ok(Array.isArray(data.tables.users) && data.tables.users.length >= 4);
  for (const u of data.tables.users) {
    assert.equal("password_hash" in u, false, "password_hash nunca pode estar no backup JSON");
    assert.equal("reset_token" in u, false, "reset_token nunca pode estar no backup JSON");
    assert.equal("reset_token_expires_at" in u, false, "reset_token_expires_at nunca pode estar no backup JSON");
    assert.equal("token_version" in u, false, "token_version nunca pode estar no backup JSON");
  }

  // Gera backup em disco (com VACUUM INTO) e restaura num banco vazio temporário
  const bk = await runScheduledBackupToDisk(7);
  assert.ok(fs.existsSync(bk.filePath));
  const tempDb = path.resolve("database/backups/temp_restore_verify.db");
  try {
    const rest = await restoreBackupJson({ inputPath: bk.filePath, targetDbPath: tempDb });
    assert.ok(rest.restoredRows > 400, `Deve restaurar > 400 linhas (restaurou ${rest.restoredRows})`);

    const c = createClient({ url: `file:${tempDb}` });
    const itemsCnt = Number((await c.execute("SELECT COUNT(*) as n FROM items")).rows[0].n);
    const monsCnt = Number((await c.execute("SELECT COUNT(*) as n FROM monsters")).rows[0].n);
    const npcsCnt = Number((await c.execute("SELECT COUNT(*) as n FROM npcs")).rows[0].n);
    if (typeof c.close === "function") c.close();
    assert.equal(itemsCnt, 217);
    assert.equal(monsCnt, 12);
    assert.equal(npcsCnt, 8);
  } finally {
    try { if (fs.existsSync(tempDb)) fs.unlinkSync(tempDb); } catch {}
  }
});

// ============================================================================
// Item C: admin_audit_log redige senhas/tokens e limita details <= 2 KB (hash+bytes para mapas)
// ============================================================================
test("Fase 3.5 (C): admin_audit_log redige new_password no reset-password e grava hash+bytes (<=2KB) em save de mapa", async () => {
  const { db } = await import("../src/db/client.js");
  const { AuthManager } = await import("../src/network/auth.js");

  const tempUser = `AudTmp${Date.now() % 100000}`;
  const reg = await AuthManager.register(tempUser, "origPass123", `aud_${Date.now()}@test.mmo`);
  assert.equal(reg.success, true);
  const secretPass = "SuperSecretPwd987654";

  try {
    const resetRes = await fetch(`${BASE_URL}/api/admin/users/${reg.userId}/reset-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-admin-key": ADMIN_KEY },
      body: JSON.stringify({ new_password: secretPass })
    });
    assert.equal(resetRes.status, 200);
    await new Promise((r) => setTimeout(r, 120));

    const audRows = (await db.execute({
      sql: "SELECT action, details FROM admin_audit_log WHERE action LIKE '%reset-password%' ORDER BY created_at DESC LIMIT 5",
      args: []
    })).rows;
    assert.ok(audRows.length >= 1);
    const latest = audRows[0];
    assert.equal(String(latest.details).includes(secretPass), false, "A senha NUNCA pode aparecer no admin_audit_log");
    assert.ok(String(latest.details).includes("[REDACTED]"), "Campo de senha deve aparecer como [REDACTED]");

    // Save de mapa (via publish) deve gravar sha256 + bytes e <= 2048 bytes
    const pubRes = await fetch(`${BASE_URL}/api/admin/maps/pomarbranco/publish`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-admin-key": ADMIN_KEY }
    });
    assert.equal(pubRes.status, 200);
    await new Promise((r) => setTimeout(r, 120));

    const mapAud = (await db.execute({
      sql: "SELECT details FROM admin_audit_log WHERE action LIKE '%/maps/pomarbranco/publish%' ORDER BY created_at DESC LIMIT 1",
      args: []
    })).rows[0];
    assert.ok(mapAud && Buffer.byteLength(mapAud.details, "utf8") <= 2048, "details de mapa deve ter <= 2048 bytes");
    const parsed = JSON.parse(mapAud.details);
    assert.ok(typeof parsed.sha256 === "string" && parsed.sha256.length === 64, "details de mapa deve registrar sha256");
  } finally {
    await db.execute({ sql: "DELETE FROM characters WHERE user_id = ?", args: [reg.userId] });
    await db.execute({ sql: "DELETE FROM users WHERE id = ?", args: [reg.userId] });
  }
});

// ============================================================================
// Item D: Rollback para snapshot pré-005 (sem NPCs) preserva os NPCs no mapa ao vivo
// ============================================================================
test("Fase 3.5 (D): Rollback para snapshot pré-005 (sem NPCs) preserva os NPCs no mapa ao vivo", async () => {
  const { db } = await import("../src/db/client.js");

  const curMap = (await db.execute("SELECT published_data FROM maps WHERE id = 'pomarbranco'")).rows[0];
  const curObj = JSON.parse(curMap.published_data);
  const pre005Obj = { ...curObj, spawns: (curObj.spawns || []).filter((s) => !(s.type === "npc" || s.npcId)) };
  const fakeVerId = `mv_pre005_test_${Date.now()}`;

  try {
    await db.execute({
      sql: "INSERT INTO map_versions (id, map_id, version, data, created_by) VALUES (?, 'pomarbranco', 1, ?, 'test_pre005')",
      args: [fakeVerId, JSON.stringify(pre005Obj)]
    });

    const rbRes = await fetch(`${BASE_URL}/api/admin/maps/pomarbranco/rollback`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-admin-key": ADMIN_KEY },
      body: JSON.stringify({ versionId: fakeVerId })
    });
    assert.equal(rbRes.status, 200);

    // Confirma que os NPCs de pomarbranco continuam vivos em /api/public/npcs/pomarbranco
    const pubNpcs = await (await fetch(`${BASE_URL}/api/public/npcs/pomarbranco`)).json();
    assert.equal(pubNpcs.ok, true);
    assert.ok(pubNpcs.npcs.length >= 1, "NPCs de pomarbranco devem ser preservados após rollback pré-005");
  } finally {
    await db.execute({ sql: "DELETE FROM map_versions WHERE id = ?", args: [fakeVerId] });
  }
});

// ============================================================================
// Item E: Hotbar de 3 heróis mapeia teclas 1 a 8 para a skill correta
// ============================================================================
test("Fase 3.5 (E): Hotbar de 3 heróis (geralt, ciri, yennefer) mapeia slots 1..6/8 corretamente", async () => {
  const { gameData } = await import("../src/game/GameData.js");
  await gameData.loadAll();

  for (const heroId of ["geralt", "ciri", "yennefer"]) {
    const skills = gameData.getSkillsForHero(heroId);
    assert.ok(skills.length >= 6, `${heroId} deve ter >= 6 skills`);
    for (const sk of skills) {
      assert.ok(Number.isInteger(sk.slot) && sk.slot >= 1 && sk.slot <= 8, `${heroId} skill ${sk.id} slot inválido: ${sk.slot}`);
      const resolved = gameData.getSkill(heroId, sk.slot);
      assert.equal(resolved?.id, sk.id, `${heroId} tecla ${sk.slot} deve mapear para ${sk.id}`);
    }
  }
});

// ============================================================================
// Item F: 30s andando em linha reta na velocidade do servidor = 0 correct_position
// ============================================================================
test("Fase 3.5 (F): 30s andando em linha reta na velocidade do servidor gera ZERO correct_position", async () => {
  const { Player } = await import("../src/game/Player.js");
  const { CONFIG } = await import("../src/config/config.js");

  const mockEngine = {
    mapManager: {
      isBlocked: () => false,
      getMap: () => ({ width: 20000, height: 20000 })
    }
  };

  const p = new Player({
    id: "char_walk30s",
    socketId: "sock_walk30s",
    userId: "u_walk30s",
    heroId: "geralt",
    name: "WalkTest",
    x: 100,
    y: 500,
    mapId: "pomarbranco",
    gameEngine: mockEngine
  });

  // Simula 30 segundos a 20 Hz (600 ticks de 50ms) na velocidade exata do servidor
  const speed = p.baseSpeed;
  assert.equal(p.speedScale, CONFIG.MOVEMENT.BASE_SPEED_SCALE);
  let corrections = 0;
  for (let tick = 0; tick < 600; tick++) {
    p.lastBudgetRefill = Date.now() - 50;
    p.movePacketCount = 0;
    const step = speed * 0.05;
    const res = p.validateAndMove(p.x + step, p.y);
    if (!res.valid && res.speedViolation) corrections++;
  }
  assert.equal(corrections, 0, "30s andando em linha reta na velocidade do servidor deve gerar 0 correct_position");
});

// ============================================================================
// Item G: Personagem existente 'Dettlaff van der Eretein' (>20 chars) entra no join_game
// ============================================================================
test("Fase 3.5 (G): Personagem existente 'Dettlaff van der Eretein' (24 chars) entra no join_game sem bloqueio", async () => {
  const { db } = await import("../src/db/client.js");
  const { AuthManager } = await import("../src/network/auth.js");

  const ch = (await db.execute("SELECT id, user_id, hero_id, name FROM characters WHERE id = 'char_usr_geralt_demo_dettlaff'")).rows[0];
  assert.ok(ch, "Personagem char_usr_geralt_demo_dettlaff deve existir");
  assert.equal(ch.name, "Dettlaff van der Eretein");

  // Cria token válido para o user dono desse personagem (ou gera JWT com userId real se usuário existir)
  const uRow = (await db.execute({ sql: "SELECT id, username, is_admin, token_version FROM users WHERE id = ? LIMIT 1", args: [ch.user_id] })).rows[0];
  let tempUserCreated = false;
  let targetUserId = ch.user_id;
  if (!uRow) {
    await db.execute({
      sql: "INSERT INTO users (id, username, email, password_hash, is_admin, is_banned, token_version) VALUES (?, 'dettlaff_test_u', 'dett_t@mmo.local', 'hash', 0, 0, 1)",
      args: [ch.user_id]
    });
    tempUserCreated = true;
  }

  try {
    const tok = AuthManager.generateToken({
      userId: targetUserId,
      username: uRow?.username || "dettlaff_test_u",
      isAdmin: false,
      tv: Number(uRow?.token_version || 1)
    });

    const sock = ioc(BASE_URL, { auth: { token: tok }, transports: ["websocket"], reconnection: false });
    try {
      await new Promise((resolve, reject) => {
        sock.on("connect", resolve);
        sock.on("connect_error", reject);
        setTimeout(() => reject(new Error("connect timeout")), 4000);
      });

      const joinOutcome = await new Promise((resolve, reject) => {
        sock.once("join_success", (d) => resolve({ ok: true, player: d.player }));
        sock.once("join_error", (err) => resolve({ ok: false, error: err }));
        sock.emit("join_game", { token: tok, heroId: ch.hero_id, charName: ch.name });
        setTimeout(() => reject(new Error("join timeout")), 4000);
      });

      assert.equal(joinOutcome.ok, true, `Dettlaff van der Eretein deve entrar no jogo: ${joinOutcome.error || ""}`);
      assert.equal(joinOutcome.player.name, "Dettlaff van der Eretein");
    } finally {
      sock.disconnect();
    }
  } finally {
    if (tempUserCreated) {
      await db.execute({ sql: "DELETE FROM users WHERE id = ?", args: [ch.user_id] });
    }
  }
});

// ============================================================================
// Item I: reconcileMediaManifest marca como 'missing' (NUNCA apaga) e /missing lista
// ============================================================================
test("Fase 3.5 (I): reconcileMediaManifest marca entradas sem arquivo como status='missing' sem apagar", async () => {
  const { db } = await import("../src/db/client.js");
  const { reconcileMediaManifest, upsertMediaManifest } = await import("../src/storage/mediaStorage.js");

  const ghostKey = `missing_keep_${Date.now()}`;
  try {
    await upsertMediaManifest({
      key: ghostKey,
      category: "spritesheet",
      url: `/assets/sprites/${ghostKey}.png`,
      storage: "local"
    });
    await reconcileMediaManifest();

    const row = (await db.execute({ sql: "SELECT key, status FROM media_manifest WHERE key = ?", args: [ghostKey] })).rows[0];
    assert.ok(row, "Entrada ausente NÃO deve ser apagada");
    assert.equal(row.status, "missing", "Entrada ausente deve ser marcada como status='missing'");

    const apiRes = await fetch(`${BASE_URL}/api/admin/media-manifest/missing`, { headers: { "x-admin-key": ADMIN_KEY } });
    assert.equal(apiRes.status, 200);
    const apiData = await apiRes.json();
    assert.ok(apiData.missing.some((m) => m.key === ghostKey), "Endpoint /media-manifest/missing deve listar o ausente");
  } finally {
    await db.execute({ sql: "DELETE FROM media_manifest WHERE key = ?", args: [ghostKey] });
  }
});

// ============================================================================
// Item J: Executa CADA ação do modal-event-editor no servidor e reporta cobertura
// ============================================================================
test("Fase 3.5 (J): Execução de todas as ações do modal-event-editor em executeEventActionsServerSide", async () => {
  const { GameEngine } = await import("../src/game/GameEngine.js");
  const { Player } = await import("../src/game/Player.js");
  const { db } = await import("../src/db/client.js");

  const emitted = [];
  const dummyIo = {
    to: (room) => ({ emit: (ev, data) => emitted.push({ room, ev, data }) }),
    emit: (ev, data) => emitted.push({ room: "*", ev, data }),
    sockets: { sockets: new Map() }
  };
  const engine = new GameEngine(dummyIo);
  await engine.init();

  const charRow = (await db.execute("SELECT id, user_id, hero_id, name, gold, experience FROM characters LIMIT 1")).rows[0];
  const origGold = Number(charRow.gold);
  const origExp = Number(charRow.experience);

  const p = new Player({
    id: charRow.id,
    socketId: "sock_ev_test",
    userId: charRow.user_id,
    heroId: charRow.hero_id,
    name: charRow.name,
    x: 400,
    y: 400,
    mapId: "pomarbranco",
    gold: origGold,
    exp: origExp,
    gameEngine: engine
  });
  engine.addPlayer(p.socketId, p);

  try {
    const actionsToTest = [
      { label: "show_dialog", act: { type: "show_dialog", speaker: "Arauto", text: "Teste mensagem" } },
      { label: "teleport", act: { type: "teleport", mapId: "encruzilhadadopomar", x: 15, y: 12, forced: true } },
      { label: "give_item", act: { type: "give_item", itemId: "item_swallow", qty: 1 } },
      { label: "give_reward", act: { type: "give_reward", gold: 10, exp: 5 } },
      { label: "open_shop", act: { type: "open_shop", npcId: "gaunter" } },
      { label: "spawn_monster", act: { type: "spawn_monster", monsterId: "afogador", count: 1 } },
      { label: "toggle_switch", act: { type: "toggle_switch", switchId: 100, state: "ON", scope: "player" } },
      { label: "set_variable", act: { type: "set_variable", variableId: 100, operation: "set", value: 42, scope: "player" } },
      { label: "play_fx", act: { type: "play_fx", fx: "anim_slash" } }
    ];

    const monstersBefore = engine.monsters.size;
    const execRes = await engine.executeEventActionsServerSide(
      { id: "ev_test_all_9", name: "EvTestAll9", x: 12, y: 12, thenActions: actionsToTest.map((a) => a.act) },
      p,
      "pomarbranco"
    );

    assert.equal(execRes.ok, true);
    assert.equal(execRes.executed.length, 9, `Todas as 9 ações do modal devem executar (executou: ${execRes.executed.join(", ")})`);
    assert.ok(emitted.some((e) => e.ev === "system_event" && String(e.data?.text).includes("Teste mensagem")), "show_dialog");
    assert.equal(p.mapId, "encruzilhadadopomar", "teleport deve mover jogador para o mapa destino");
    assert.ok(emitted.some((e) => e.ev === "change_map" && e.data?.mapId === "encruzilhadadopomar"), "teleport emite change_map");
    assert.ok(emitted.some((e) => e.ev === "open_shop_ui"), "open_shop emite open_shop_ui");
    assert.ok(emitted.some((e) => e.ev === "play_vfx"), "play_fx emite play_vfx");
    assert.ok(engine.monsters.size > monstersBefore, "spawn_monster deve instanciar monstro");
    const sw = (await db.execute({ sql: "SELECT is_active FROM character_switches WHERE character_id = ? AND switch_id = 100", args: [p.id] })).rows[0];
    assert.equal(Number(sw?.is_active), 1, "toggle_switch deve persistir em character_switches");
    const cv = (await db.execute({ sql: "SELECT value FROM character_variables WHERE character_id = ? AND variable_id = 100", args: [p.id] })).rows[0];
    assert.equal(Number(cv?.value), 42, "set_variable deve persistir em character_variables");
    const tx = (await db.execute({ sql: "SELECT id FROM audit_transactions WHERE type = 'event_give_item' AND ref = 'ev_test_all_9' LIMIT 1", args: [] })).rows;
    assert.equal(tx.length, 1, "give_item deve gravar em audit_transactions");
  } finally {
    await db.execute({ sql: "UPDATE characters SET gold = ?, experience = ? WHERE id = ?", args: [origGold, origExp, charRow.id] });
    await db.execute({ sql: "DELETE FROM character_switches WHERE character_id = ? AND switch_id = 100", args: [charRow.id] });
    await db.execute({ sql: "DELETE FROM character_variables WHERE character_id = ? AND variable_id = 100", args: [charRow.id] });
    await db.execute({ sql: "DELETE FROM audit_transactions WHERE ref = 'ev_test_all_9'", args: [] });
  }
});

// ============================================================================
// Item L: Chama executeGracefulShutdown diretamente com 20 jogadores simulados
// ============================================================================
test("Fase 3.5 (L): executeGracefulShutdown chamado diretamente com 20 jogadores salva todos em < 5s", async () => {
  const { executeGracefulShutdown } = await import("../src/game/shutdown.js");
  const { Player } = await import("../src/game/Player.js");
  const { db } = await import("../src/db/client.js");

  const prefix = `gs_direct_${Date.now()}`;
  const realUserId = (await db.execute("SELECT id FROM users LIMIT 1")).rows[0].id;
  const players = new Map();
  const stmts = [];

  try {
    for (let i = 0; i < 20; i++) {
      const cid = `${prefix}_${i}`;
      stmts.push({
        sql: `INSERT INTO characters (id, user_id, hero_id, name, level, experience, current_hp, max_hp, current_energy, max_energy, pos_x, pos_y, map_id, gold, is_online)
              VALUES (?, ?, 'geralt', ?, 3, 50, 300, 500, 100, 100, 100, 100, 'pomarbranco', 100, 1)`,
        args: [cid, realUserId, `Shut${i}`]
      });
      const p = new Player({ id: cid, socketId: `s_${cid}`, userId: realUserId, heroId: "geralt", name: `Shut${i}`, level: 3, exp: 50, hp: 300, energy: 100, x: 100, y: 100, mapId: "pomarbranco", gold: 100 });
      p.x = 700 + i;
      p.exp = 777;
      players.set(p.socketId, p);
    }
    await db.batch(stmts, "write");

    let exitedWith = null;
    const mockEngine = { players, stopCalled: false, stop() { this.stopCalled = true; } };
    const res = await executeGracefulShutdown({
      signal: "SIGTERM",
      exitCode: 0,
      gameEngine: mockEngine,
      skipCloseDb: true,
      exitFn: (c) => { exitedWith = c; }
    });

    console.log(`[Fase 3.5L Medição Direta] executeGracefulShutdown (20 jogadores): ${res.elapsedMs} ms, writes=${res.saveResult.writes}, exitCode=${exitedWith}`);
    assert.equal(mockEngine.stopCalled, true);
    assert.equal(exitedWith, 0);
    assert.equal(res.saveResult.writes, 20);
    assert.ok(res.elapsedMs < 5000);
  } finally {
    await db.execute({ sql: "DELETE FROM characters WHERE id LIKE ?", args: [`${prefix}_%`] });
  }
});
