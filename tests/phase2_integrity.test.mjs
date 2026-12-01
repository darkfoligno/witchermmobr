import test from "node:test";
import assert from "node:assert/strict";
import fs from "fs";
import path from "path";
import { spawn } from "child_process";

const BASE_URL = process.env.TEST_BASE_URL || "http://localhost:3000";
const ADMIN_KEY = process.env.ADMIN_KEY || "bruxo123";

// ============================================================================
// Critério (a) e (b): Shutdown gracioso (SIGTERM) + boot zera is_online + /api/health
// ============================================================================
test("Critério (a) e (b): Boot zera is_online, /api/health responde 200 e SIGTERM encerra salvando", async () => {
  const { db } = await import("../src/db/client.js");

  // Simula crash anterior deixando 1 personagem com is_online = 1
  const charRes = await db.execute("SELECT id FROM characters LIMIT 1");
  const testCharId = charRes.rows[0]?.id;
  if (testCharId) {
    await db.execute({ sql: "UPDATE characters SET is_online = 1 WHERE id = ?", args: [testCharId] });
  }

  const testPort = 3098;
  const child = spawn(process.execPath, ["src/server.js"], {
    env: { ...process.env, PORT: String(testPort), NODE_ENV: "development" },
    stdio: ["ignore", "pipe", "pipe"]
  });

  let stdout = "";
  let stderr = "";
  child.stdout.on("data", (d) => { stdout += d.toString(); });
  child.stderr.on("data", (d) => { stderr += d.toString(); });

  try {
    // Aguarda /api/health responder 200
    let healthy = false;
    for (let i = 0; i < 40; i++) {
      await new Promise((r) => setTimeout(r, 250));
      try {
        const r = await fetch(`http://localhost:${testPort}/api/health`);
        if (r.status === 200) {
          const body = await r.json();
          assert.equal(body.ok, true);
          healthy = true;
          break;
        }
      } catch {}
    }
    assert.equal(healthy, true, `Servidor de teste deve responder /api/health (stderr=${stderr})`);

    // Verifica que o boot zerou is_online
    if (testCharId) {
      const afterBoot = await db.execute({ sql: "SELECT is_online FROM characters WHERE id = ?", args: [testCharId] });
      assert.equal(Number(afterBoot.rows[0]?.is_online), 0, "Boot deve zerar is_online após crash");
    }

    // Envia SIGTERM e valida encerramento gracioso
    const exitPromise = new Promise((resolve) => child.on("exit", (code, sig) => resolve({ code, sig })));
    child.kill("SIGTERM");
    const { code } = await exitPromise;
    assert.ok(code === 0 || code === null || process.platform === "win32", `Saída esperada 0 (recebeu code=${code})`);
  } finally {
    if (child.exitCode === null) {
      try { child.kill("SIGKILL"); } catch {}
    }
  }
});

// ============================================================================
// Critério (c): 20 jogadores simulados por 5 min (10 ciclos de 30s) -> mede writes/min REAIS
// ============================================================================
test("Critério (c): Autosave com dirty-flag (20 jogadores por 5 min simulados) mede writes/min reais", async () => {
  const { Player } = await import("../src/game/Player.js");
  const { PersistenceManager } = await import("../src/db/persistence.js");

  const playersMap = new Map();
  for (let i = 0; i < 20; i++) {
    const p = new Player({
      id: `char_dirty_sim_${i}`, // IDs inexistentes (UPDATE 0 rows no banco, mas executa e conta writes reais)
      socketId: `sock_dirty_${i}`,
      userId: `u_dirty_${i}`,
      heroId: "geralt",
      name: `SimBruxo${i}`,
      level: 5,
      hp: 500,
      energy: 100,
      x: 400 + i * 10,
      y: 400,
      mapId: "pomarbranco"
    });
    playersMap.set(p.socketId, p);
  }

  let totalWrites = 0;
  // 10 ciclos de autosave de 30s = 5 minutos simulados
  // Cenário realista: 6 jogadores se movem/lutam a cada ciclo, 14 ficam parados/cidade
  for (let cycle = 0; cycle < 10; cycle++) {
    for (let i = 0; i < 6; i++) {
      const p = playersMap.get(`sock_dirty_${i}`);
      p.x += 12;
    }
    const res = await PersistenceManager.batchSavePlayers(playersMap);
    totalWrites += res.writes;
  }

  const writesPerMin = totalWrites / 5;
  console.log(`[Fase 2.3 Medição Real] 20 jogadores x 5 min (10 ciclos) -> totalWrites=${totalWrites} | writes/min=${writesPerMin.toFixed(1)} (vs 40.0 sem dirty-flag)`);
  assert.equal(totalWrites, 60, "Apenas os 6 jogadores modificados por ciclo devem gerar write (6 x 10 = 60)");
  assert.ok(writesPerMin <= 15, `writes/min medido (${writesPerMin}) deve ficar muito abaixo dos 40 writes/min sem dirty-flag`);
});

// ============================================================================
// Critério (d): Compra atômica + autosave concorrente mantém ouro exato (Item 2.1)
// ============================================================================
test("Critério (d) + 2.1: Compra atômica + autosave concorrente não perde nem duplica ouro", async () => {
  const { db } = await import("../src/db/client.js");
  const { Player } = await import("../src/game/Player.js");
  const { PersistenceManager } = await import("../src/db/persistence.js");
  const { withPlayerLock } = await import("../src/game/playerLock.js");

  const charRes = await db.execute("SELECT id, user_id, hero_id, name, gold, pos_x, pos_y, map_id FROM characters LIMIT 1");
  assert.ok(charRes.rows.length > 0);
  const orig = charRes.rows[0];
  const origGold = Number(orig.gold ?? 50);

  // Garante saldo inicial de 500 para o teste
  await db.execute({ sql: "UPDATE characters SET gold = 500 WHERE id = ?", args: [orig.id] });

  try {
    const p = new Player({
      id: orig.id,
      socketId: "sock_gold_test",
      userId: orig.user_id,
      heroId: orig.hero_id,
      name: orig.name,
      x: orig.pos_x,
      y: orig.pos_y,
      mapId: orig.map_id,
      gold: 500
    });

    // Dispara compra atômica de 120 coroas e autosave concorrentemente
    p.x += 5; // força autosave a ter campos dirty além de gold
    const buyPromise = withPlayerLock(p.id, async () => {
      const r = await db.execute({
        sql: "UPDATE characters SET gold = gold - ? WHERE id = ? AND gold >= ?",
        args: [120, p.id, 120]
      });
      assert.equal(r.rowsAffected, 1);
      p.applyGoldAtomic(-120);
    });
    const savePromise = PersistenceManager.savePlayer(p);

    await Promise.all([buyPromise, savePromise]);
    // Roda mais um savePlayer depois da compra
    p.y += 5;
    await PersistenceManager.savePlayer(p);

    const check = await db.execute({ sql: "SELECT gold FROM characters WHERE id = ?", args: [orig.id] });
    assert.equal(Number(check.rows[0].gold), 380, "Ouro no banco deve ser exatamente 380 (500 - 120)");
    assert.equal(p.gold, 380, "Ouro em memória deve ser exatamente 380");
  } finally {
    // Restaura ouro original do personagem real
    await db.execute({ sql: "UPDATE characters SET gold = ? WHERE id = ?", args: [origGold, orig.id] });
  }
});

// ============================================================================
// Critério (e) + 2.5 + 2.6: Rajada de 10 movimentos após 300ms de lag, 20 trocas de mapa,
//                           varredura de trajeto contra parede fina e agregação de logs
// ============================================================================
test("Critério (e) + 2.5 + 2.6: Rajada após 300ms de lag = 0 SPEED_VIOLATION, parede fina bloqueia trajeto, logs agregados", async () => {
  const { Player } = await import("../src/game/Player.js");
  const { PersistenceManager } = await import("../src/db/persistence.js");
  const { db } = await import("../src/db/client.js");

  // Mock de MapManager com uma parede fina vertical em x ∈ [118, 124]
  const mockEngine = {
    mapManager: {
      isBlocked: (_mapId, x, _y) => x >= 118 && x <= 124,
      getMap: () => ({ width: 2000, height: 2000 })
    }
  };

  const p = new Player({
    id: "char_burst_test",
    socketId: "sock_burst",
    userId: "u_burst",
    heroId: "geralt",
    name: "BurstBruxo",
    x: 400,
    y: 400,
    mapId: "pomarbranco",
    gameEngine: mockEngine
  });

  // 1. Simula 300ms parado seguido de rajada de 10 movimentos simultâneos de 10px cada (100px total)
  p.lastBudgetRefill = Date.now() - 300;
  let burstViolations = 0;
  for (let i = 0; i < 10; i++) {
    const res = p.validateAndMove(p.x + 10, p.y);
    if (res.speedViolation) burstViolations++;
  }
  assert.equal(burstViolations, 0, "Rajada de 10 pacotes após 300ms parado deve ter ZERO SPEED_VIOLATION");

  // 2. Varredura de trajeto (Item 2.6): tentar pular sobre parede fina (x=100 -> x=150) deve ser bloqueado
  p.x = 100;
  p.y = 400;
  p.resetMovementBudget();
  const wallRes = p.validateAndMove(150, 400);
  assert.equal(wallRes.valid, false, "Movimento que cruza parede fina (118..124) deve ser bloqueado");
  assert.equal(wallRes.collision, true, "Deve retornar collision: true");
  assert.equal(p.x, 100, "Posição não deve avançar através da parede fina");

  // 3. Agregação de security_logs (Item 2.5b): 5 violações na janela geram 1 única linha com count=5
  const aggCharId = `char_agg_${Date.now()}`;
  for (let k = 0; k < 5; k++) {
    await PersistenceManager.logSecurityViolation("u_agg", aggCharId, "SPEED_VIOLATION", `Deslocamento teste #${k}`, "127.0.0.1");
  }
  await PersistenceManager.flushSecurityLogs({ forceAll: true });
  const aggRows = await db.execute({ sql: "SELECT id, count, details FROM security_logs WHERE character_id = ?", args: [aggCharId] });
  assert.equal(aggRows.rows.length, 1, "5 violações na mesma janela devem gerar 1 única linha agregada");
  assert.equal(Number(aggRows.rows[0].count), 5, "Contador agregado deve ser 5");
  // Limpa linha de teste
  await db.execute({ sql: "DELETE FROM security_logs WHERE character_id = ?", args: [aggCharId] });
});

// ============================================================================
// Critério (f): Publicar mapa cria linha em map_versions e rollback funciona (Item 2.9)
// ============================================================================
test("Critério (f) + 2.9: Publicar mapa grava map_versions e rollback restaura versão", async () => {
  const pubRes = await fetch(`${BASE_URL}/api/admin/maps/pomarbranco/publish`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-admin-key": ADMIN_KEY }
  });
  assert.equal(pubRes.status, 200, "POST /maps/pomarbranco/publish deve retornar 200");
  const pubData = await pubRes.json();
  assert.equal(pubData.ok, true);
  assert.ok(pubData.versionId, "Deve retornar versionId gravado em map_versions");

  const verRes = await fetch(`${BASE_URL}/api/admin/maps/pomarbranco/versions`, {
    headers: { "x-admin-key": ADMIN_KEY }
  });
  assert.equal(verRes.status, 200);
  const verData = await verRes.json();
  assert.ok(Array.isArray(verData.versions) && verData.versions.length >= 1, "map_versions deve conter pelo menos 1 snapshot");

  const rbRes = await fetch(`${BASE_URL}/api/admin/maps/pomarbranco/rollback`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-admin-key": ADMIN_KEY },
    body: JSON.stringify({ versionId: pubData.versionId })
  });
  assert.equal(rbRes.status, 200, "POST /maps/pomarbranco/rollback deve retornar 200");
  const rbData = await rbRes.json();
  assert.equal(rbData.ok, true);
});

// ============================================================================
// Critério (g) + 2.8: Deletar item em uso é bloqueado com HTTP 409 e mensagem clara
// ============================================================================
test("Critério (g) + 2.8: Deletar item em uso retorna 409 com mensagem clara e start_map é válido", async () => {
  const { db } = await import("../src/db/client.js");
  // Pega um item que esteja em uso (loot_tables ou inventory)
  const ltRes = await db.execute("SELECT item_id FROM loot_tables LIMIT 1");
  const usedItemId = ltRes.rows[0]?.item_id || "item_swallow";

  const delRes = await fetch(`${BASE_URL}/api/admin/items/${encodeURIComponent(usedItemId)}`, {
    method: "DELETE",
    headers: { "x-admin-key": ADMIN_KEY }
  });
  assert.equal(delRes.status, 409, `Deletar item em uso (${usedItemId}) deve retornar 409 Conflict`);
  const delBody = await delRes.json();
  assert.equal(delBody.ok, false);
  assert.match(delBody.error, /em uso/i);

  // Confirma que game_settings.start_map foi corrigido para mapa existente
  const sm = await db.execute("SELECT value FROM game_settings WHERE key = 'start_map'");
  const startMapId = JSON.parse(sm.rows[0].value);
  const exists = await db.execute({ sql: "SELECT id FROM maps WHERE id = ?", args: [startMapId] });
  assert.equal(exists.rows.length, 1, `start_map '${startMapId}' deve existir em maps`);
});

// ============================================================================
// Itens 2.10, 2.11, 2.15 e 2.7: R2/local storage warning, zero execFileSync,
//                               verifySession RAM cache e backup JSON export
// ============================================================================
test("Itens 2.7, 2.10, 2.11 e 2.15: Storage warning, zero execFileSync, verifySession RAM cache e backup JSON", async () => {
  const { AuthManager } = await import("../src/network/auth.js");
  const { db } = await import("../src/db/client.js");

  // 2.11: Zero execFileSync em src/
  const adminSrc = fs.readFileSync(path.resolve("src/routes/adminRoutes.js"), "utf8");
  assert.equal(/\bexecFileSync\b/.test(adminSrc), false, "Não deve existir execFileSync em adminRoutes.js");

  // 2.10: Storage status avisa sobre produção sem R2_* + tabela assets vazia + media_manifest populado
  const stRes = await fetch(`${BASE_URL}/api/admin/storage-status`, { headers: { "x-admin-key": ADMIN_KEY } });
  assert.equal(stRes.status, 200);
  const st = await stRes.json();
  assert.equal(st.mode, "local");
  assert.match(st.warning, /uploads não persistem em produção/i);

  const assetsTbl = (await db.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='assets'")).rows;
  const manifestCnt = Number((await db.execute("SELECT COUNT(*) as c FROM media_manifest")).rows[0].c);
  assert.equal(assetsTbl.length, 0, "Tabela legada assets deve ter sido removida (DROP TABLE)");
  assert.ok(manifestCnt >= 100, `media_manifest deve estar populado (${manifestCnt})`);

  // 2.7: Rota de download do backup JSON
  const bkRes = await fetch(`${BASE_URL}/api/admin/backup/export`, { headers: { "x-admin-key": ADMIN_KEY } });
  assert.equal(bkRes.status, 200);
  const bkData = await bkRes.json();
  assert.ok(bkData.tableCount >= 20 && bkData.tables?.items?.length >= 200);

  // 2.15: Cache em RAM de verifySession + invalidação imediata
  const uRes = await db.execute("SELECT id, username, is_admin, token_version FROM users WHERE is_banned = 0 LIMIT 1");
  const u = uRes.rows[0];
  const tok = AuthManager.generateToken({ userId: u.id, username: u.username, isAdmin: !!u.is_admin, tv: Number(u.token_version || 1) });
  AuthManager.clearSessionCache();
  const s1 = await AuthManager.verifySession(tok);
  assert.ok(s1 && s1.userId === u.id);
  assert.ok(AuthManager._getSessionCacheStats().size >= 1, "verifySession deve popular o cache em RAM");
  const s2 = await AuthManager.verifySession(tok);
  assert.equal(s2.userId, u.id);
  AuthManager.invalidateSessionCache(u.id);
  assert.equal(AuthManager._getSessionCacheStats().size, 0, "invalidateSessionCache deve limpar o cache imediatamente");
});

// ============================================================================
// Fase 2.5 (Itens B, C, D, F): SIGTERM com 20 jogadores (< 5s), validação de faixa,
//                              reconciliação de media_manifest e findNearestWalkable
// ============================================================================
test("Fase 2.5 (B): Shutdown SIGTERM salva todos os 20 jogadores em < 5s e persiste progresso", async () => {
  const { db } = await import("../src/db/client.js");
  const { Player } = await import("../src/game/Player.js");
  const { PersistenceManager } = await import("../src/db/persistence.js");

  const prefix = `sigterm20_${Date.now()}`;
  const uRes = await db.execute("SELECT id FROM users LIMIT 1");
  const realUserId = uRes.rows[0].id;
  const createdIds = [];
  const playersMap = new Map();

  try {
    // Cria 20 personagens temporários no banco e move todos em memória
    const insertStmts = [];
    for (let i = 0; i < 20; i++) {
      const cid = `${prefix}_${i}`;
      createdIds.push(cid);
      insertStmts.push({
        sql: `INSERT INTO characters (id, user_id, hero_id, name, level, experience, current_hp, max_hp, current_energy, max_energy, pos_x, pos_y, map_id, gold, is_online)
              VALUES (?, ?, 'geralt', ?, 5, 100, 400, 500, 80, 100, 100, 100, 'pomarbranco', 250, 1)`,
        args: [cid, realUserId, `SigTerm${i}`]
      });
      const p = new Player({
        id: cid,
        socketId: `sock_${cid}`,
        userId: realUserId,
        heroId: "geralt",
        name: `SigTerm${i}`,
        level: 5,
        exp: 100,
        hp: 400,
        energy: 80,
        x: 100,
        y: 100,
        mapId: "pomarbranco",
        gold: 250
      });
      // Altera posição e XP de todos os 20 jogadores antes do SIGTERM
      p.x = 600 + i * 5;
      p.y = 450 + i * 3;
      p.exp = 999;
      playersMap.set(p.socketId, p);
    }
    await db.batch(insertStmts, "write");

    // Mede o tempo exato do fluxo de gracefulShutdown (batchSavePlayers forceAll + flushSecurityLogs + resetAllOnlineFlags)
    const t0 = Date.now();
    const saveRes = await PersistenceManager.batchSavePlayers(playersMap, { forceAll: true });
    await PersistenceManager.flushSecurityLogs({ forceAll: true });
    await PersistenceManager.resetAllOnlineFlags();
    const elapsedMs = Date.now() - t0;

    console.log(`[Fase 2.5B Medição Real] Shutdown com 20 jogadores: ${elapsedMs} ms (meta < 5000 ms), writes=${saveRes.writes}`);
    assert.equal(saveRes.writes, 20, "Todos os 20 jogadores devem ser salvos");
    assert.ok(elapsedMs < 5000, `Shutdown deve completar em < 5000 ms (levou ${elapsedMs} ms)`);

    // Confirma no banco que TODOS os 20 tiveram pos_x, pos_y, experience e is_online=0 persistidos
    const check = await db.execute({
      sql: `SELECT id, pos_x, pos_y, experience, is_online FROM characters WHERE id LIKE ?`,
      args: [`${prefix}_%`]
    });
    assert.equal(check.rows.length, 20);
    for (const row of check.rows) {
      assert.equal(Number(row.experience), 999);
      assert.equal(Number(row.is_online), 0);
      assert.ok(Number(row.pos_x) >= 600);
    }
  } finally {
    if (createdIds.length > 0) {
      await db.execute({ sql: `DELETE FROM characters WHERE id LIKE ?`, args: [`${prefix}_%`] });
    }
  }
});

test("Fase 2.5 (C): Validação de faixa antes de savePlayer rejeita NaN, negativos e fora de faixa", async () => {
  const { db } = await import("../src/db/client.js");
  const { Player } = await import("../src/game/Player.js");
  const { PersistenceManager } = await import("../src/db/persistence.js");

  const charRes = await db.execute("SELECT id, user_id, hero_id, name, pos_x, pos_y, gold, map_id FROM characters LIMIT 1");
  const orig = charRes.rows[0];
  const p = new Player({
    id: orig.id,
    socketId: "sock_corrupt_test",
    userId: orig.user_id,
    heroId: orig.hero_id,
    name: orig.name,
    x: orig.pos_x,
    y: orig.pos_y,
    mapId: orig.map_id,
    gold: orig.gold
  });

  // Tenta salvar com valores corrompidos (NaN, negativo, level 999)
  p.x = NaN;
  assert.equal(await PersistenceManager.savePlayer(p, { force: true }), false);
  p.x = 300;
  p.gold = -999;
  assert.equal(await PersistenceManager.savePlayer(p, { force: true }), false);
  p.gold = orig.gold;
  p.level = 999;
  assert.equal(await PersistenceManager.savePlayer(p, { force: true }), false);

  // Confirma que o banco permaneceu intacto
  const after = await db.execute({ sql: "SELECT pos_x, gold FROM characters WHERE id = ?", args: [orig.id] });
  assert.equal(Number(after.rows[0].pos_x), Number(orig.pos_x));
  assert.equal(Number(after.rows[0].gold), Number(orig.gold));
});

test("Fase 2.5 (D & F): Reconciliação de media_manifest remove órfãos e findNearestWalkable realoca jogador preso", async () => {
  const { db } = await import("../src/db/client.js");
  const { reconcileMediaManifest, upsertMediaManifest } = await import("../src/storage/mediaStorage.js");
  const { MapManager } = await import("../src/game/MapManager.js");

  // Item D: Insere entrada órfã no media_manifest e confirma remoção na reconciliação
  const ghostKey = `ghost_missing_${Date.now()}`;
  await upsertMediaManifest({
    key: ghostKey,
    category: "spritesheet",
    url: `/assets/sprites/${ghostKey}.png`,
    storage: "local"
  });
  const rec = await reconcileMediaManifest();
  assert.ok(rec.missing >= 1, "reconcileMediaManifest deve marcar entrada sem arquivo como missing");
  const checkGhost = await db.execute({ sql: "SELECT status FROM media_manifest WHERE key = ?", args: [ghostKey] });
  assert.equal(checkGhost.rows[0]?.status, "missing");
  await db.execute({ sql: "DELETE FROM media_manifest WHERE key = ?", args: [ghostKey] });

  // Item F: findNearestWalkable realoca jogador preso em tile bloqueado para tile livre adjacente
  const mm = new MapManager(null);
  const grid = new Uint8Array(10 * 10);
  grid[5 * 10 + 5] = 1; // tile (5, 5) bloqueado -> world (176, 176)
  mm.maps.set("test_walk_map", {
    id: "test_walk_map",
    width: 320,
    height: 320,
    spawnX: 64,
    spawnY: 64,
    collisionGrid: grid,
    collisionGridWidth: 10,
    collisionGridHeight: 10
  });
  assert.equal(mm.isBlocked("test_walk_map", 176, 176), true);
  const safe = mm.findNearestWalkable("test_walk_map", 176, 176, 5);
  assert.equal(mm.isBlocked("test_walk_map", safe.x, safe.y), false, "findNearestWalkable deve retornar coordenada caminhável");
});
