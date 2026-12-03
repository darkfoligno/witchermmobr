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
    const t = setTimeout(() => reject(new Error(`Timeout aguardando '${eventName}'`)), timeoutMs);
    socket.once(eventName, (data) => {
      clearTimeout(t);
      resolve(data);
    });
  });
}

test("Pomar Branco: Regra Global de Missoes, Loja 20 slots + Venda 50%, e Portais/Nithral do Avallac'h", async () => {
  // 1. Confirma 11 missoes no banco (10 Vesemir + 1 Avallac'h) e 20 slots da Tomira
  const qRes = await db.execute("SELECT id, npc_id FROM game_quests WHERE id LIKE 'q_vesemir_%' OR id = 'q_avallach_wild_hunt'");
  assert.equal(qRes.rows.length, 11, "Devem existir 10 missoes do Vesemir + 1 do Avallac'h");

  const tomiraRes = await db.execute("SELECT shop_items, dialogue_data FROM npcs WHERE id = 'tomira'");
  const tomiraShop = JSON.parse(tomiraRes.rows[0].shop_items || "[]");
  assert.equal(tomiraShop.length, 20, "Tomira deve ter exatamente 20 slots configurados");

  const ts = Date.now();
  const uid = `_qa_npc_${ts}`;
  const cid = `char_${uid}_geralt`;
  let sock = null;

  try {
    await db.execute({
      sql: "INSERT INTO users (id, username, password_hash, email, is_admin) VALUES (?, ?, 'hash', ?, 0)",
      args: [uid, uid, `${uid}@test.local`]
    });
    await db.execute({
      sql: "INSERT INTO characters (id, user_id, hero_id, name, level, experience, current_hp, max_hp, current_energy, max_energy, pos_x, pos_y, map_id, gold, flags) VALUES (?, ?, 'geralt', 'BruxoQA', 60, 0, 550, 550, 180, 180, 688, 384, 'pomarbranco', 1000, ?)",
      args: [cid, uid, JSON.stringify({ kills_fetulho: 5 })]
    });

    // Descobre posicao da Tomira e Vesemir em pomarbranco
    const mapRes = await db.execute("SELECT published_data FROM maps WHERE id = 'pomarbranco'");
    const pub = JSON.parse(mapRes.rows[0].published_data || "{}");
    const tomiraSp = (pub.spawns || []).find((s) => (s.npcId || s.id) === "tomira");
    const vesemirSp = (pub.spawns || []).find((s) => (s.npcId || s.id) === "vesemir");
    assert.ok(tomiraSp && vesemirSp, "Tomira e Vesemir devem estar posicionados em pomarbranco");

    const toWorld = (sp) => ({
      x: Math.round((sp.tileX !== undefined ? sp.tileX * 32 + 16 : (Number(sp.x) > 100 ? Number(sp.x) : Number(sp.x) * 32 + 16)) * 1.35),
      y: Math.round((sp.tileY !== undefined ? sp.tileY * 32 + 16 : (Number(sp.y) > 100 ? Number(sp.y) : Number(sp.y) * 32 + 16)) * 1.35)
    });
    const vPos = toWorld(vesemirSp);
    const tPos = toWorld(tomiraSp);

    // Posiciona proximo de Vesemir ja no DB antes do login
    await db.execute({ sql: "UPDATE characters SET pos_x = ?, pos_y = ? WHERE id = ?", args: [vPos.x, vPos.y, cid] });

    sock = ioClient(BASE, { transports: ["websocket"], forceNew: true });
    await waitForEvent(sock, "connect");
    const joinP = waitForEvent(sock, "join_success");
    sock.emit("join_game", { token: makeToken(uid, uid, false), heroId: "geralt", characterId: cid });
    await joinP;

    // 2. Testa Regra Global de Missoes: aceitar q_vesemir_10, tentar entregar sem npcId -> bloqueado; entregar com npcId='vesemir' -> concluido
    const accP = waitForEvent(sock, "quest_accepted");
    sock.emit("quest_accept", { questId: "q_vesemir_10" });
    await accP;
    await db.execute({ sql: "UPDATE character_quests SET progress = 1 WHERE character_id = ? AND quest_id = 'q_vesemir_10'", args: [cid] });

    const sysErrP = waitForEvent(sock, "system_event");
    sock.emit("quest_turn_in", { questId: "q_vesemir_10" });
    const sysErr = await sysErrP;
    assert.ok(sysErr.text.includes("vesemir") || sysErr.text.includes("Volte"), "Entrega sem NPC deve exigir falar com Vesemir");

    const compP = waitForEvent(sock, "quest_completed");
    sock.emit("quest_turn_in", { questId: "q_vesemir_10", npcId: "vesemir" });
    const comp = await compP;
    assert.equal(comp.questId, "q_vesemir_10");
    assert.equal(comp.rewardGold, 6000);

    // 3. Testa Avallac'h bloqueando Undvik quando falta Fetulho (5/10) e Fragmento Elfico (0/200)
    const whFailP = waitForEvent(sock, "avallach_wild_hunt_result");
    sock.emit("avallach_wild_hunt_boss");
    const whFail = await whFailP;
    assert.equal(whFail.ok, false);
    assert.equal(whFail.killsFetulho, 5);
    assert.equal(whFail.fragQty, 1);
    assert.ok(whFail.message.includes("Fetulho") && whFail.message.includes("Fragmento Élfico"));

    // 4. Testa Tomira: venda de 1 Fragmento Elfico (valor 25 -> 50% = 12 Coroas) com segundo personagem posicionado na Tomira
    const uid2 = `_qa_npc2_${ts}`;
    const cid2 = `char_${uid2}_geralt`;
    let sock2 = null;
    try {
      await db.execute({
        sql: "INSERT INTO users (id, username, password_hash, email, is_admin) VALUES (?, ?, 'hash', ?, 0)",
        args: [uid2, uid2, `${uid2}@test.local`]
      });
      await db.execute({
        sql: "INSERT INTO characters (id, user_id, hero_id, name, level, experience, current_hp, max_hp, current_energy, max_energy, pos_x, pos_y, map_id, gold, flags) VALUES (?, ?, 'geralt', 'BruxoQA2', 60, 0, 550, 550, 180, 180, ?, ?, 'pomarbranco', 1000, '{}')",
        args: [cid2, uid2, tPos.x, tPos.y]
      });
      await db.execute({
        sql: "INSERT INTO inventory (id, character_id, item_id, quantity, equipped, slot_index) VALUES (?, ?, 'item_fragmento_elfico', 201, 0, 1)",
        args: [`inv_qa_${ts}`, cid2]
      });
      sock2 = ioClient(BASE, { transports: ["websocket"], forceNew: true });
      await waitForEvent(sock2, "connect");
      const join2P = waitForEvent(sock2, "join_success");
      sock2.emit("join_game", { token: makeToken(uid2, uid2, false), heroId: "geralt", characterId: cid2 });
      await join2P;

      const goldP = waitForEvent(sock2, "gold_gained");
      sock2.emit("shop_sell", { npcId: "tomira", inventoryId: `inv_qa_${ts}`, qty: 1 });
      const sold = await goldP;
      assert.equal(sold.amount, 12, "Tomira deve pagar exatamente 50% de 25 = 12 Coroas");
    } finally {
      try { sock2?.disconnect(); } catch {}
      await db.execute({ sql: "DELETE FROM inventory WHERE character_id = ?", args: [cid2] });
      await db.execute({ sql: "DELETE FROM audit_transactions WHERE character_id = ?", args: [cid2] });
      await db.execute({ sql: "DELETE FROM characters WHERE id = ? OR user_id = ?", args: [cid2, uid2] });
      await db.execute({ sql: "DELETE FROM users WHERE id = ?", args: [uid2] });
    }
  } finally {
    try { sock?.disconnect(); } catch {}
    await db.execute({ sql: "DELETE FROM character_quests WHERE character_id = ?", args: [cid] });
    await db.execute({ sql: "DELETE FROM inventory WHERE character_id = ?", args: [cid] });
    await db.execute({ sql: "DELETE FROM audit_transactions WHERE character_id = ?", args: [cid] });
    await db.execute({ sql: "DELETE FROM characters WHERE id = ? OR user_id = ?", args: [cid, uid] });
    await db.execute({ sql: "DELETE FROM users WHERE id = ?", args: [uid] });
  }
});
