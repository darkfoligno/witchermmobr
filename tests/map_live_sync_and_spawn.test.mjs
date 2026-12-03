import test from "node:test";
import assert from "node:assert/strict";
import { io as ioClient } from "socket.io-client";
import jwt from "jsonwebtoken";
import { db } from "../src/db/client.js";
import { CONFIG } from "../src/config/config.js";

const BASE = "http://localhost:3000";

function makeToken(userId, username, isAdmin = false) {
  return jwt.sign({ userId, username, isAdmin }, CONFIG.JWT_SECRET, { expiresIn: "1h" });
}

function waitForEvent(socket, eventName, timeoutMs = 5000) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`Timeout aguardando evento '${eventName}'`)), timeoutMs);
    socket.once(eventName, (data) => {
      clearTimeout(t);
      resolve(data);
    });
  });
}

test("Spawn unificado (/admin -> DB -> contas existentes + novas) e map_live_updated em tempo real + Cache-Control", async () => {
  const adminRes = await db.execute("SELECT id, username FROM users WHERE is_admin = 1 LIMIT 1");
  assert.ok(adminRes.rows.length > 0, "Deve existir ao menos 1 usuario admin no banco");
  const adminRow = adminRes.rows[0];
  const ADMIN_HEADERS = {
    "Content-Type": "application/json",
    "Authorization": `Bearer ${makeToken(adminRow.id, adminRow.username, true)}`
  };
  // 1. Verifica headers anti-cache em /api/maps/* e /assets/maps/*
  const apiRes = await fetch(`${BASE}/api/maps/pomarbranco`);
  assert.equal(apiRes.status, 200);
  const apiCC = (apiRes.headers.get("cache-control") || "").toLowerCase();
  assert.ok(apiCC.includes("no-store") && apiCC.includes("no-cache"), `Cache-Control esperado no-store/no-cache em /api/maps, veio: ${apiCC}`);

  const imgRes = await fetch(`${BASE}/assets/maps/pomarbranco.png`);
  assert.equal(imgRes.status, 200);
  const imgCC = (imgRes.headers.get("cache-control") || "").toLowerCase();
  assert.ok(imgCC.includes("no-store") && imgCC.includes("no-cache"), `Cache-Control esperado no-store/no-cache em /assets/maps, veio: ${imgCC}`);

  // Salva estado original de pomarbranco para restaurar 100% no final
  const origRowRes = await db.execute({
    sql: "SELECT draft_data, published_data, spawn_x, spawn_y, version, map_scale FROM maps WHERE id = 'pomarbranco' LIMIT 1",
    args: []
  });
  assert.equal(origRowRes.rows.length, 1);
  const origRow = origRowRes.rows[0];
  const origDraft = JSON.parse(origRow.draft_data);
  const mapScale = Number(origRow.map_scale) || 1.35;

  // Cria 2 usuarios de teste temporarios (_qa_sync_existing e _qa_sync_new)
  const ts = Date.now();
  const uExisting = `_qa_sync_ex_${ts}`;
  const uNew = `_qa_sync_nw_${ts}`;
  const cExisting = `_qa_char_ex_${ts}`;
  const cNew = `_qa_char_nw_${ts}`;

  let sockEx = null;
  let sockNew = null;

  try {
    await db.execute({
      sql: "INSERT INTO users (id, username, password_hash, email, is_admin) VALUES (?, ?, 'hash', ?, 0)",
      args: [uExisting, uExisting, `${uExisting}@test.local`]
    });
    await db.execute({
      sql: "INSERT INTO users (id, username, password_hash, email, is_admin) VALUES (?, ?, 'hash', ?, 0)",
      args: [uNew, uNew, `${uNew}@test.local`]
    });
    await db.execute({
      sql: "INSERT INTO characters (id, user_id, hero_id, name, level, experience, current_hp, max_hp, current_energy, max_energy, pos_x, pos_y, map_id, gold) VALUES (?, ?, 'geralt', 'ExistenteQA', 1, 0, 150, 150, 100, 100, 300, 300, 'pomarbranco', 50)",
      args: [cExisting, uExisting]
    });

    // Conecta conta JA EXISTENTE em pomarbranco
    sockEx = ioClient(BASE, { transports: ["websocket"], forceNew: true });
    await waitForEvent(sockEx, "connect");
    const joinExPromise = waitForEvent(sockEx, "join_success");
    sockEx.emit("join_game", {
      token: makeToken(uExisting, uExisting, false),
      heroId: "geralt",
      characterId: cExisting
    });
    const joinEx = await joinExPromise;
    assert.equal(joinEx.map.id, "pomarbranco");

    // Prepara listeners para map_live_updated e correct_position ANTES de publicar no /admin
    const liveUpdatedPromise = waitForEvent(sockEx, "map_live_updated", 5000);
    const correctPosPromise = waitForEvent(sockEx, "correct_position", 5000);

    // Altera spawn para tile (14, 12) + adiciona 1 Safe Zone + 1 Colisao temporaria
    const newNativeSpawnX = 14 * 32 + 16; // 464
    const newNativeSpawnY = 12 * 32 + 16; // 400
    const expectedWorldX = Math.round(newNativeSpawnX * mapScale); // 626
    const expectedWorldY = Math.round(newNativeSpawnY * mapScale); // 540

    const nextDraft = JSON.parse(JSON.stringify(origDraft));
    nextDraft.playerSpawn = { x: newNativeSpawnX, y: newNativeSpawnY, tileX: 14, tileY: 12 };
    nextDraft.spawn = { x: newNativeSpawnX, y: newNativeSpawnY, tileX: 14, tileY: 12 };
    nextDraft.safeZones = [{ id: "sz_live_test", name: "Safe Live", x: 100, y: 100, width: 200, height: 200 }];

    const draftRes = await fetch(`${BASE}/api/admin/maps/pomarbranco/draft`, {
      method: "PUT",
      headers: ADMIN_HEADERS,
      body: JSON.stringify({ draft_data: nextDraft })
    });
    const draftJson = await draftRes.json().catch(() => ({}));
    assert.equal(draftRes.status, 200, `draft failed: ${JSON.stringify(draftJson)}`);

    const pubRes = await fetch(`${BASE}/api/admin/maps/pomarbranco/publish`, {
      method: "POST",
      headers: ADMIN_HEADERS
    });
    const pubJson = await pubRes.json().catch(() => ({}));
    assert.equal(pubRes.status, 200, `publish failed: ${JSON.stringify(pubJson)}`);
    assert.equal(pubJson.ok, true);
    assert.equal(pubJson.spawnChanged, true);
    assert.ok(pubJson.imageVersion > 0);
    assert.equal(pubJson.spawnX, expectedWorldX);
    assert.equal(pubJson.spawnY, expectedWorldY);

    // 2. Valida que a conta JA EXISTENTE conectada recebeu correct_position E map_live_updated ao vivo!
    const [livePayload, correctedPos] = await Promise.all([liveUpdatedPromise, correctPosPromise]);
    assert.equal(livePayload.mapId, "pomarbranco");
    assert.equal(livePayload.imageVersion, pubJson.imageVersion);
    assert.equal(livePayload.safeZones.length, 1);
    assert.equal(livePayload.spawnX, expectedWorldX);
    assert.equal(livePayload.spawnY, expectedWorldY);
    assert.equal(correctedPos.x, expectedWorldX);
    assert.equal(correctedPos.y, expectedWorldY);

    // Valida que characters.pos_x / pos_y da conta existente foi atualizado no DB
    const dbCharEx = await db.execute({ sql: "SELECT pos_x, pos_y FROM characters WHERE id = ?", args: [cExisting] });
    assert.equal(Number(dbCharEx.rows[0].pos_x), expectedWorldX);
    assert.equal(Number(dbCharEx.rows[0].pos_y), expectedWorldY);

    // 3. Valida que uma CONTA NOVA criada agora nasce exatamente no novo spawn (626, 540)!
    sockNew = ioClient(BASE, { transports: ["websocket"], forceNew: true });
    await waitForEvent(sockNew, "connect");
    const joinNewPromise = waitForEvent(sockNew, "join_success");
    sockNew.emit("join_game", {
      token: makeToken(uNew, uNew, false),
      heroId: "geralt",
      characterId: cNew,
      charName: "NovoQA"
    });
    const joinNew = await joinNewPromise;
    assert.equal(joinNew.player.x, expectedWorldX);
    assert.equal(joinNew.player.y, expectedWorldY);
    assert.equal(joinNew.map.imageVersion, pubJson.imageVersion);
  } finally {
    try { sockEx?.disconnect(); } catch {}
    try { sockNew?.disconnect(); } catch {}

    // Restaura pomarbranco intacto (spawn, draft_data, published_data, version) e limpa contas temporarias
    await db.execute({
      sql: "UPDATE maps SET draft_data = ?, published_data = ?, spawn_x = ?, spawn_y = ?, version = ? WHERE id = 'pomarbranco'",
      args: [origRow.draft_data, origRow.published_data, origRow.spawn_x, origRow.spawn_y, origRow.version]
    });
    await db.execute({ sql: "DELETE FROM inventory WHERE character_id IN (?, ?)", args: [cExisting, cNew] }).catch(() => {});
    await db.execute({ sql: "DELETE FROM characters WHERE id IN (?, ?) OR user_id IN (?, ?)", args: [cExisting, cNew, uExisting, uNew] });
    await db.execute({ sql: "DELETE FROM users WHERE id IN (?, ?)", args: [uExisting, uNew] });
    // Sincroniza MapManager em memoria de volta ao estado original
    await fetch(`${BASE}/api/admin/maps/pomarbranco/draft`, {
      method: "PUT",
      headers: ADMIN_HEADERS,
      body: JSON.stringify({ draft_data: origDraft })
    }).catch(() => {});
  }
});
