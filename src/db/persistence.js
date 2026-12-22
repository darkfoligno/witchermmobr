import crypto from "node:crypto";
import { db } from "./client.js";
import { withPlayerLock } from "../game/playerLock.js";
import { pickRandomConjunctionBossMetadata, parseItemMetadata, formatConjunctionScrollDisplayName } from "../game/conjunctionScrollUtils.js";

/**
 * Buffer de agregação de security_logs (Fase 2 - Item 2.5b):
 * Agrupa violações por (userId/characterId + eventType) em janelas de 60s
 * para gravar 1 única linha por janela com contador (`count`), nunca 1 linha por pacote.
 */
const securityLogBuffer = new Map();
const SECURITY_WINDOW_MS = 60_000;

export class PersistenceManager {
  static metrics = {
    totalWrites: 0,
    cycles: 0,
    lastCycleWrites: 0,
    startedAt: Date.now()
  };

  static pendingSaves = new Map();

  static _equipSchemaPromise = null;

  static normalizeEquipSlot(rawSlot, itemType, usedSlots = null) {
    const s = String(rawSlot || "").trim().toLowerCase();
    const t = String(itemType || "").trim().toLowerCase();
    if (["acessorio", "acessorio_1", "acessorio_2", "acessorio_3", "accessory", "helm", "medallion", "amulet", "trophy", "ring"].includes(s) || t === "accessory") {
      if (usedSlots && usedSlots.has("acessorio_1")) return "acessorio_2";
      return "acessorio_1";
    }
    if (["arma_primaria", "mainhand", "weapon", "steel_sword"].includes(s)) return "arma_primaria";
    if (["arma_secundaria", "offhand", "silver_sword"].includes(s)) return "arma_secundaria";
    if (["arma_alcance", "ranged", "crossbow"].includes(s)) return "arma_alcance";
    if (s === "weapon_any" || t === "weapon") {
      if (usedSlots && usedSlots.has("arma_primaria") && !usedSlots.has("arma_secundaria")) return "arma_secundaria";
      return "arma_primaria";
    }
    if (["vestimenta", "armor"].includes(s) || t === "armor") return "vestimenta";
    if (["luvas", "gloves"].includes(s) || t === "gloves") return "luvas";
    if (["botas", "boots"].includes(s) || t === "boots") return "botas";
    return s || "arma_primaria";
  }

  static ensureInventoryEquipSlotSchema() {
    if (this._equipSchemaPromise) return this._equipSchemaPromise;
    this._equipSchemaPromise = (async () => {
      try {
        const info = await db.execute("PRAGMA table_info(inventory)");
        const cols = new Set((info.rows || []).map((r) => String(r.name)));
        if (!cols.has("equipped_slot")) {
          await db.execute("ALTER TABLE inventory ADD COLUMN equipped_slot TEXT");
        }
        if (!cols.has("metadata")) {
          await db.execute("ALTER TABLE inventory ADD COLUMN metadata TEXT DEFAULT NULL");
        }
        if (!cols.has("synth_bonuses")) {
          await db.execute("ALTER TABLE inventory ADD COLUMN synth_bonuses TEXT DEFAULT NULL");
        }
        if (!cols.has("synth_count")) {
          await db.execute("ALTER TABLE inventory ADD COLUMN synth_count INTEGER DEFAULT 0");
        }

        // Preenche equipped_slot em itens já equipados e desduplica conflitos antes de criar o índice único
        const eqRows = await db.execute(
          `SELECT inv.id, inv.character_id, inv.equipped_slot, it.equip_slot as item_slot, it.type as item_type
           FROM inventory inv
           LEFT JOIN items it ON inv.item_id = it.id
           WHERE COALESCE(inv.equipped, 0) = 1
           ORDER BY inv.character_id ASC, inv.slot_index ASC`
        );
        const usedByChar = new Map();
        for (const r of eqRows.rows || []) {
          const cid = r.character_id;
          if (!usedByChar.has(cid)) usedByChar.set(cid, new Set());
          const used = usedByChar.get(cid);
          const resolved = this.normalizeEquipSlot(r.equipped_slot || r.item_slot, r.item_type, used);
          if (used.has(resolved)) {
            await db.execute({ sql: "UPDATE inventory SET equipped = 0, equipped_slot = NULL WHERE id = ?", args: [r.id] });
          } else {
            used.add(resolved);
            if (r.equipped_slot !== resolved) {
              await db.execute({ sql: "UPDATE inventory SET equipped_slot = ? WHERE id = ?", args: [resolved, r.id] });
            }
          }
        }

        await db.execute("CREATE UNIQUE INDEX IF NOT EXISTS uq_equip_slot ON inventory(character_id, equipped_slot) WHERE equipped = 1");
      } catch (err) {
        console.warn("[Persistence] Aviso ao garantir schema equipped_slot:", err.message);
      }
    })();
    return this._equipSchemaPromise;
  }

  /**
   * Fase 2.5 (Item C): Validação estrita de faixa antes de qualquer savePlayer.
   * Impede sobrescrever campos no banco com NaN, valores negativos ou fora de faixa.
   */
  static validatePlayerForSave(player, snap) {
    if (!player || !player.id || player._corrupted) {
      console.error(`[Persistência][CRÍTICO] Jogador inválido ou inconsistente ao validar save (${player?.id || "sem_id"}).`);
      return { ok: false, reason: "jogador marcado como inconsistente" };
    }
    if (!Number.isFinite(snap.x) || snap.x < 0 || snap.x > 50000) {
      console.error(`[Persistência][CRÍTICO] Clamp em pos_x fora de faixa para ${player.id}: ${snap.x}`);
      snap.x = Math.max(0, Math.min(50000, Number(player.x) || 680));
    }
    if (!Number.isFinite(snap.y) || snap.y < 0 || snap.y > 50000) {
      console.error(`[Persistência][CRÍTICO] Clamp em pos_y fora de faixa para ${player.id}: ${snap.y}`);
      snap.y = Math.max(0, Math.min(50000, Number(player.y) || 400));
    }
    if (!Number.isFinite(snap.maxHp) || snap.maxHp < 1 || snap.maxHp > 1000000) {
      console.error(`[Persistência][CRÍTICO] Clamp em maxHp fora de faixa para ${player.id}: ${snap.maxHp}`);
      snap.maxHp = Math.max(1, Math.min(1000000, Math.round(Number(player.maxHp) || 100)));
    }
    if (!Number.isFinite(snap.hp)) {
      console.error(`[Persistência][CRÍTICO] HP NaN normalizado para 1 (${player.id})`);
      snap.hp = 1;
    }
    snap.hp = Math.max(0, Math.min(Math.max(100000, snap.maxHp * 2), snap.hp));
    if (!Number.isFinite(snap.maxEnergy) || snap.maxEnergy < 1 || snap.maxEnergy > 1000000) {
      snap.maxEnergy = Math.max(1, Math.min(1000000, Math.round(Number(player.maxEnergy) || 100)));
    }
    if (!Number.isFinite(snap.energy)) snap.energy = 0;
    snap.energy = Math.max(0, Math.min(Math.max(100000, snap.maxEnergy * 2), snap.energy));
    const rawLvl = Number(snap.level);
    if (!Number.isFinite(rawLvl) || rawLvl < 1 || rawLvl > 99) {
      console.error(`[Persistência][CRÍTICO] Clamp em level fora de faixa para ${player.id}: ${snap.level}`);
    }
    snap.level = Math.max(1, Math.min(99, Math.floor(rawLvl || 1)));
    if (!Number.isFinite(snap.exp) || snap.exp < 0 || snap.exp > 1e12) snap.exp = Math.max(0, Math.min(1e12, Number(snap.exp) || 0));
    const rawGold = Number(snap.gold);
    if (!Number.isFinite(rawGold) || rawGold < 0 || rawGold > 1e9) {
      console.error(`[Persistência][CRÍTICO] Clamp em gold fora de faixa para ${player.id}: ${snap.gold}`);
    }
    snap.gold = Math.min(1e9, Math.max(0, Math.floor(rawGold || 0)));
    if (!snap.mapId || typeof snap.mapId !== "string" || snap.mapId.length > 100) {
      console.error(`[Persistência][CRÍTICO] mapId inválido normalizado para ${player.id}: ${snap.mapId}`);
      snap.mapId = "pomarbranco";
    }
    return { ok: true };
  }

  /**
   * Monta o statement UPDATE de um jogador respeitando dirty flags, controle otimista save_ts e fonte única do ouro.
   */
  static _buildPlayerSaveStatement(player, { force = false } = {}) {
    if (!player || !player.id) return null;
    const snap = typeof player.getSaveSnapshot === "function" ? player.getSaveSnapshot() : {
      x: Math.round(player.x || 0),
      y: Math.round(player.y || 0),
      hp: Math.round(player.hp || 0),
      maxHp: player.maxHp || 100,
      energy: Math.round(player.energy || 0),
      maxEnergy: player.maxEnergy || 100,
      level: player.level || 1,
      exp: player.exp || 0,
      gold: player.gold ?? 0,
      mapId: player.mapId || "pomarbranco",
      flags: typeof player.flags === "object" ? JSON.stringify(player.flags) : (player.flags || "{}")
    };

    // Garante que o nível nunca regrida abaixo do max_unlocked_level salvo em flags
    const maxUnlockedLvl = Number(player.flags?.max_unlocked_level || 1);
    if (Number(snap.level || 1) < maxUnlockedLvl) {
      snap.level = maxUnlockedLvl;
      player.level = maxUnlockedLvl;
    }

    const rangeCheck = this.validatePlayerForSave(player, snap);
    if (!rangeCheck.ok) {
      console.warn(`[Persistência] Save abortado para ${player.name || player.id}: ${rangeCheck.reason}`);
      return { rejected: true, reason: rangeCheck.reason };
    }

    if (player._goldPersistedValue !== undefined && Number(player.gold) !== Number(player._goldPersistedValue)) {
      console.warn(`[Persistência][GOLD DRIFT] ${player.name || player.id}: memória=${player.gold} vs persistido=${player._goldPersistedValue}`);
    }

    const dirtyFields = typeof player.getDirtyFields === "function"
      ? player.getDirtyFields(snap)
      : null;

    if (!force && dirtyFields && dirtyFields.length === 0) {
      return null;
    }

    this._lastTs = Math.max(Date.now(), (this._lastTs || 0) + 1);
    const ts = this._lastTs;

    // Fonte única de verdade: gold NUNCA é sobrescrito por savePlayer / batchSavePlayers (apenas por earnGold / spendGold)
    const setClauses = [
      "pos_x = ?",
      "pos_y = ?",
      "current_hp = ?",
      "max_hp = ?",
      "current_energy = ?",
      "max_energy = ?",
      "level = ?",
      "experience = ?",
      "map_id = ?",
      "flags = ?",
      "save_ts = ?",
      "updated_at = CURRENT_TIMESTAMP"
    ];
    const args = [
      snap.x,
      snap.y,
      snap.hp,
      snap.maxHp,
      snap.energy,
      snap.maxEnergy,
      snap.level,
      snap.exp,
      snap.mapId,
      snap.flags,
      ts
    ];

    if (force) {
      return {
        stmt: {
          sql: `UPDATE characters SET ${setClauses.join(", ")} WHERE id = ?`,
          args: [...args, player.id]
        },
        snap,
        ts,
        dirtyFields,
        includeGold: false
      };
    }

    args.push(player.id, ts);

    return {
      stmt: {
        sql: `UPDATE characters SET ${setClauses.join(", ")} WHERE id = ? AND COALESCE(save_ts, 0) <= ?`,
        args
      },
      snap,
      ts,
      dirtyFields,
      includeGold: false
    };
  }

  static async flushPendingSave(charId) {
    if (!charId) return { ok: true, skipped: true };
    const pending = this.pendingSaves.get(charId);
    if (!pending) return { ok: true, skipped: true };

    const backoffs = [100, 250, 500];
    for (let attempt = 0; attempt <= backoffs.length; attempt++) {
      try {
        await db.execute(pending.stmt);
        this.pendingSaves.delete(charId);
        this.metrics.totalWrites += 1;
        return { ok: true };
      } catch (err) {
        const isBusy = String(err?.code || err?.message || "").includes("SQLITE_BUSY");
        if (isBusy && attempt < backoffs.length) {
          await new Promise((r) => setTimeout(r, backoffs[attempt]));
          continue;
        }
        console.error(`[Persistência][CRÍTICO] Falha ao escoar pendingSave de ${charId}:`, err.message);
        return { ok: false, error: err.message };
      }
    }
    return { ok: false };
  }

  /**
   * Salva o estado atual de um jogador no Turso (com retorno explícito e fila pendingSaves em caso de falha).
   */
  static async savePlayer(player, { force = false, skipLock = false } = {}) {
    if (!player || !player.id) return { ok: false, skipped: true };

    const run = async () => {
      const built = this._buildPlayerSaveStatement(player, { force });
      if (!built) return { ok: true, skipped: true };
      if (built.rejected) return { ok: false, error: built.reason };

      const backoffs = [100, 250, 500];
      for (let attempt = 0; attempt <= backoffs.length; attempt++) {
        try {
          const rs = await db.execute(built.stmt);
          if (!rs || !rs.rowsAffected) {
            this.pendingSaves.set(player.id, { stmt: built.stmt, snap: built.snap, ts: built.ts });
            console.warn(`[Persistência] savePlayer ${player.id}: NO_ROWS_AFFECTED (save_ts=${built.ts}); enfileirado em pendingSaves.`);
            return { ok: false, error: "NO_ROWS_AFFECTED" };
          }
          this.pendingSaves.delete(player.id);
          if (typeof player.markSaved === "function") {
            player.markSaved(built.snap, built.includeGold, built.dirtyFields);
          }
          this.metrics.totalWrites += 1;
          return { ok: true };
        } catch (err) {
          const isBusy = String(err?.code || err?.message || "").includes("SQLITE_BUSY");
          if (isBusy && attempt < backoffs.length) {
            await new Promise((r) => setTimeout(r, backoffs[attempt]));
            continue;
          }
          this.pendingSaves.set(player.id, { stmt: built.stmt, snap: built.snap, ts: built.ts });
          console.error(`[Persistência][ALERTA CRÍTICO] Falha ao salvar jogador ${player.name} (${player.id}) após ${attempt + 1} tentativa(s); enfileirado em pendingSaves:`, err.message);
          return { ok: false, error: err.message };
        }
      }
      return { ok: false };
    };

    return skipLock ? run() : withPlayerLock(player.id, run);
  }

  /**
   * Salva em lote em chunks de 50 (sem locks sequenciais, com fallback individual por chunk).
   */
  static async batchSavePlayers(playersMap, { forceAll = false } = {}) {
    if (!playersMap || playersMap.size === 0) {
      this.metrics.cycles += 1;
      this.metrics.lastCycleWrites = 0;
      return { writes: 0, totalPlayers: 0 };
    }

    const candidates = Array.from(playersMap.values());
    const prepared = [];

    for (const player of candidates) {
      const built = this._buildPlayerSaveStatement(player, { force: forceAll });
      if (built && !built.rejected) {
        prepared.push({ player, ...built });
      }
    }

    this.metrics.cycles += 1;
    if (prepared.length === 0) {
      this.metrics.lastCycleWrites = 0;
      return { writes: 0, totalPlayers: candidates.length };
    }

    const CHUNK_SIZE = 50;
    let totalWrites = 0;
    let lastError = null;

    for (let i = 0; i < prepared.length; i += CHUNK_SIZE) {
      const chunk = prepared.slice(i, i + CHUNK_SIZE);
      try {
        const results = await db.batch(chunk.map((c) => c.stmt), "write");
        const missed = [];
        for (let j = 0; j < chunk.length; j++) {
          const item = chunk[j];
          const aff = Number(results?.[j]?.rowsAffected || 0);
          if (aff > 0) {
            this.pendingSaves.delete(item.player.id);
            if (typeof item.player.markSaved === "function") {
              item.player.markSaved(item.snap, item.includeGold, item.dirtyFields);
            }
            totalWrites += 1;
          } else {
            missed.push(item);
          }
        }
        for (const c of missed) {
          const singleRes = await this.savePlayer(c.player, { force: true });
          if (singleRes?.ok && !singleRes?.skipped) {
            totalWrites += 1;
          }
        }
      } catch (err) {
        lastError = err.message;
        console.warn(`[Persistência] Falha no chunk de autosave (${chunk.length} jogadores), executando fallback individual:`, err.message);
        for (const c of chunk) {
          const singleRes = await this.savePlayer(c.player, { force: true });
          if (singleRes?.ok && !singleRes?.skipped) {
            totalWrites += 1;
          }
        }
      }
    }

    this.metrics.totalWrites += totalWrites;
    this.metrics.lastCycleWrites = totalWrites;
    if (totalWrites > 0) {
      console.log(`[Persistência] Autosave batch: ${totalWrites} write(s) (${totalWrites}/${candidates.length} jogadores modificados).`);
    }
    return lastError ? { writes: totalWrites, totalPlayers: candidates.length, error: lastError } : { writes: totalWrites, totalPlayers: candidates.length };
  }

  static async resetAllOnlineFlags() {
    try {
      await db.execute("UPDATE characters SET is_online = 0");
    } catch (err) {
      console.error("[Persistência] Erro ao zerar is_online:", err.message);
    }
  }

  static async setCharacterOnline(characterId, isOnline) {
    if (!characterId) return;
    try {
      await db.execute({
        sql: "UPDATE characters SET is_online = ? WHERE id = ?",
        args: [isOnline ? 1 : 0, characterId]
      });
    } catch (err) {
      console.error(`[Persistência] Erro ao atualizar is_online (${characterId}):`, err.message);
    }
  }

  /**
   * Credita Florins atomicamente na conta (users.florins) usando RETURNING florins.
   */
  static async earnFlorins(player, amount, reason = "monster_drop") {
    if (!player || !player.userId) return { ok: false, florins: Number(player?.florins || 0) };
    const amt = Math.floor(Number(amount));
    if (!Number.isFinite(amt) || amt <= 0) return { ok: false, florins: Number(player.florins || 0) };
    const res = await db.execute({
      sql: "UPDATE users SET florins = COALESCE(florins, 0) + ? WHERE id = ? RETURNING florins",
      args: [amt, player.userId]
    });
    if (!res.rows || res.rows.length === 0) {
      return { ok: false, florins: Number(player.florins || 0) };
    }
    const nextFlorins = Number(res.rows[0].florins || 0);
    player.florins = nextFlorins;
    await db.execute({
      sql: "INSERT INTO audit_transactions (id, character_id, user_id, type, gold_delta, balance_after, ref) VALUES (?, ?, ?, ?, ?, ?, ?)",
      args: [`tx_florins_${crypto.randomUUID()}`, player.id || null, player.userId, String(reason || "florins_earn"), amt, nextFlorins, `florins:${reason}`]
    }).catch(() => {});
    return { ok: true, florins: nextFlorins, delta: amt, reason };
  }

  /**
   * Credita ouro atomicamente no banco usando RETURNING gold (Fonte Única de Verdade).
   */
  static async earnGold(player, amount, reason = "earn", { skipLock = false } = {}) {
    if (!player || !player.id) return { ok: false, gold: 0 };
    const amt = Math.floor(Number(amount));
    if (!Number.isFinite(amt) || amt <= 0) return { ok: false, gold: Number(player.gold || 0) };
    const run = async () => {
      const res = await db.execute({
        sql: "UPDATE characters SET gold = MIN(1000000000, gold + ?) WHERE id = ? RETURNING gold",
        args: [amt, player.id]
      });
      if (!res.rows || res.rows.length === 0) {
        return { ok: false, gold: Number(player.gold || 0) };
      }
      const nextGold = Number(res.rows[0].gold);
      player.gold = nextGold;
      player._goldPersistedValue = nextGold;
      await db.execute({
        sql: "INSERT INTO audit_transactions (id, character_id, user_id, type, gold_delta, balance_after, ref) VALUES (?, ?, ?, ?, ?, ?, ?)",
        args: [`tx_earn_${crypto.randomUUID()}`, player.id, player.userId || null, String(reason || "earn"), amt, nextGold, String(reason || "earn")]
      }).catch(() => {});
      return { ok: true, gold: nextGold, delta: amt, reason };
    };
    return skipLock ? run() : withPlayerLock(player.id, run);
  }

  /**
   * Debita ouro atomicamente no banco usando WHERE gold >= ? RETURNING gold (Fonte Única de Verdade).
   */
  static async spendGold(player, amount, reason = "spend", { skipLock = false } = {}) {
    if (!player || !player.id) return { ok: false, reason: "INVALID_PLAYER", gold: 0 };
    const amt = Math.floor(Number(amount));
    if (!Number.isFinite(amt) || amt <= 0) return { ok: false, reason: "INVALID_AMOUNT", gold: Number(player.gold || 0) };
    const run = async () => {
      const res = await db.execute({
        sql: "UPDATE characters SET gold = gold - ? WHERE id = ? AND gold >= ? RETURNING gold",
        args: [amt, player.id, amt]
      });
      if (!res.rows || res.rows.length === 0) {
        return { ok: false, reason: "INSUFFICIENT_GOLD", gold: Number(player.gold || 0) };
      }
      const nextGold = Number(res.rows[0].gold);
      player.gold = nextGold;
      player._goldPersistedValue = nextGold;
      await db.execute({
        sql: "INSERT INTO audit_transactions (id, character_id, user_id, type, gold_delta, balance_after, ref) VALUES (?, ?, ?, ?, ?, ?, ?)",
        args: [`tx_spend_${crypto.randomUUID()}`, player.id, player.userId || null, String(reason || "spend"), -amt, nextGold, String(reason || "spend")]
      }).catch(() => {});
      return { ok: true, gold: nextGold, delta: -amt, reason };
    };
    return skipLock ? run() : withPlayerLock(player.id, run);
  }

  /**
   * Adiciona um item dropado diretamente ao inventário do jogador no Turso (tudo-ou-nada).
   */
  static async addItemToInventory(characterId, itemId, quantity = 1, maxSlots = 60, { skipLock = false, meta = null } = {}) {
    const qtyToAdd = Math.max(1, Math.floor(Number(quantity) || 1));
    const normItemId = String(itemId || "").trim().toLowerCase();
    const run = async () => {
      try {
        if (normItemId === "item_gold" || normItemId.startsWith("coroa") || normItemId === "gold") {
          await db.execute({ sql: "UPDATE characters SET gold = COALESCE(gold, 0) + ? WHERE id = ?", args: [qtyToAdd, characterId] });
          return { success: true, currencyConverted: true, goldAdded: qtyToAdd };
        }
        const capSlots = Math.max(60, Math.min(120, Number(maxSlots || 60)));
        const itemDefRes = await db.execute({
          sql: "SELECT id, type, status, COALESCE(max_stack, 99) as max_stack FROM items WHERE id = ? LIMIT 1",
          args: [itemId]
        });
        if (!itemDefRes.rows?.length) {
          return { success: false, reason: "INVALID_ITEM" };
        }
        if (itemDefRes.rows[0].status === "unimplemented") {
          return { success: false, reason: "UNIMPLEMENTED" };
        }
        const itemType = String(itemDefRes.rows[0].type || "").toLowerCase();
        if (itemType === "currency") {
          await db.execute({ sql: "UPDATE characters SET gold = COALESCE(gold, 0) + ? WHERE id = ?", args: [qtyToAdd, characterId] });
          return { success: true, currencyConverted: true, goldAdded: qtyToAdd };
        }
        const isEquip = ["weapon", "armor", "boots", "accessory", "gloves", "helm", "amulet", "ring", "equipment"].includes(itemType);
        const maxStack = isEquip ? 1 : Math.max(1, Number(itemDefRes.rows?.[0]?.max_stack || 99));

        let resolvedMeta = parseItemMetadata(meta?.metadata || (meta?.target_boss_code ? meta : null));
        if (normItemId === "pergaminho_conjuncao_esferas" && !resolvedMeta?.target_boss_code) {
          resolvedMeta = pickRandomConjunctionBossMetadata();
        }
        const metaJson = resolvedMeta ? JSON.stringify(resolvedMeta) : null;

        const stackUpdates = [];
        let stackRoom = 0;

        if (!isEquip && maxStack > 1) {
          const existingRes = await db.execute({
            sql: `SELECT id, slot_index, quantity, COALESCE(upgrade_level, 0) as upgrade_level,
                         COALESCE(durability, 100) as durability, COALESCE(max_durability, 100) as max_durability,
                         metadata
                  FROM inventory WHERE character_id = ? AND item_id = ? ORDER BY slot_index ASC`,
            args: [characterId, itemId]
          });
          for (const row of existingRes.rows) {
            if (stackRoom >= qtyToAdd) break;
            if (Number(row.upgrade_level || 0) > 0 || Number(row.durability) < Number(row.max_durability)) continue;
            if (normItemId === "pergaminho_conjuncao_esferas") {
              const rowMeta = parseItemMetadata(row.metadata);
              if (!rowMeta?.target_boss_code || rowMeta.target_boss_code !== resolvedMeta?.target_boss_code) continue;
            }
            const curQty = Number(row.quantity || 1);
            const room = maxStack - curQty;
            if (room <= 0) continue;
            const addNow = Math.min(qtyToAdd - stackRoom, room);
            stackUpdates.push({ id: row.id, slotIndex: row.slot_index, addNow, newQty: curQty + addNow });
            stackRoom += addNow;
          }
        }

        const remainingForNewSlots = qtyToAdd - stackRoom;
        const neededNewSlots = remainingForNewSlots > 0 ? Math.ceil(remainingForNewSlots / maxStack) : 0;

        const usedSlotsRes = await db.execute({
          sql: "SELECT slot_index FROM inventory WHERE character_id = ? ORDER BY slot_index ASC",
          args: [characterId]
        });
        const usedSlots = new Set(usedSlotsRes.rows.map((r) => Number(r.slot_index)));
        const freeSlots = [];
        for (let i = 0; i < capSlots; i++) {
          if (!usedSlots.has(i)) {
            freeSlots.push(i);
            if (freeSlots.length >= neededNewSlots) break;
          }
        }

        if (freeSlots.length < neededNewSlots) {
          return { success: false, reason: "FULL" };
        }

        const ops = [];
        let lastSlot = -1;
        let lastQty = qtyToAdd;

        for (const upd of stackUpdates) {
          ops.push({
            sql: "UPDATE inventory SET quantity = quantity + ? WHERE id = ?",
            args: [upd.addNow, upd.id]
          });
          lastSlot = upd.slotIndex;
          lastQty = upd.newQty;
        }

        let rem = remainingForNewSlots;
        let slotCursor = 0;
        const dur = meta?.durability !== undefined ? Number(meta.durability) : 100;
        const maxDur = meta?.max_durability !== undefined ? Number(meta.max_durability) : 100;
        const upgLvl = meta?.upgrade_level !== undefined ? Number(meta.upgrade_level) : 0;

        while (rem > 0) {
          const freeSlot = freeSlots[slotCursor++];
          const addNow = Math.min(rem, maxStack);
          const invId = `inv_${crypto.randomUUID()}`;
          ops.push({
            sql: "INSERT INTO inventory (id, character_id, item_id, slot_index, quantity, durability, max_durability, upgrade_level, metadata) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
            args: [invId, characterId, itemId, freeSlot, addNow, dur, maxDur, upgLvl, metaJson]
          });
          rem -= addNow;
          lastSlot = freeSlot;
          lastQty = addNow;
        }

        if (ops.length > 0) {
          await db.batch(ops, "write");
        }

        return { success: true, slotIndex: lastSlot, newQty: lastQty, metadata: resolvedMeta };
      } catch (err) {
        console.error(`[Inventário] Erro ao adicionar item ${itemId} ao char ${characterId}:`, err.message);
        return { success: false, reason: err.message };
      }
    };
    return skipLock ? run() : withPlayerLock(characterId, run);
  }

  /**
   * Carrega o inventário completo de um personagem do Turso.
   */
  static async getInventory(characterId) {
    try {
      await this.ensureInventoryEquipSlotSchema();
      const res = await db.execute({
        sql: `SELECT inv.id, inv.slot_index, inv.quantity, COALESCE(inv.equipped, 0) as equipped,
                     inv.equipped_slot,
                     COALESCE(inv.durability, 100) as durability,
                     COALESCE(inv.max_durability, 100) as max_durability,
                     COALESCE(inv.upgrade_level, 0) as upgrade_level,
                     inv.synth_bonuses,
                     COALESCE(inv.synth_count, 0) as synth_count,
                     inv.metadata,
                     it.id as item_id, it.code, it.name, it.type, it.description, it.icon, it.value,
                     it.stat_bonus, COALESCE(inv.equipped_slot, it.equip_slot) as equip_slot, it.icon_url, it.rarity, it.use_effect, it.status,
                     it.allowed_heroes, 1 as required_level, COALESCE(it.tradeable, 1) as tradeable
              FROM inventory inv
              JOIN items it ON inv.item_id = it.id
              WHERE inv.character_id = ?
              ORDER BY inv.slot_index ASC`,
        args: [characterId]
      });
      return (res.rows || []).map((row) => {
        const parsedMeta = parseItemMetadata(row.metadata);
        let parsedSynth = null;
        if (row.synth_bonuses) {
          try {
            const s = typeof row.synth_bonuses === "string" ? JSON.parse(row.synth_bonuses) : row.synth_bonuses;
            if (s && typeof s === "object" && !Array.isArray(s)) parsedSynth = s;
          } catch {}
        }
        const enriched = {
          ...row,
          synth_bonuses: parsedSynth,
          synth_count: Number(row.synth_count || 0)
        };
        if (row.item_id === "pergaminho_conjuncao_esferas" && parsedMeta?.target_boss_name) {
          return {
            ...enriched,
            metadata: parsedMeta,
            base_name: row.name,
            name: formatConjunctionScrollDisplayName(parsedMeta)
          };
        }
        return parsedMeta ? { ...enriched, metadata: parsedMeta } : enriched;
      });
    } catch (err) {
      console.error(`[Inventário] Erro ao carregar inventário de ${characterId}:`, err.message);
      return [];
    }
  }

  /**
   * Concede e equipa automaticamente os itens definidos em hero_classes.initial_equipment na criação do personagem.
   */
  static async grantInitialEquipment(characterId, heroClass) {
    if (!characterId || !heroClass?.initial_equipment) return [];
    await this.ensureInventoryEquipSlotSchema();
    let raw = heroClass.initial_equipment;
    if (typeof raw === "string") {
      try { raw = JSON.parse(raw); } catch { return []; }
    }
    const itemIds = Array.isArray(raw)
      ? raw.filter(Boolean)
      : (raw && typeof raw === "object" ? Object.values(raw).filter(Boolean) : []);
    if (itemIds.length === 0) return [];

    const granted = [];
    let slotIdx = 0;
    for (const itemId of itemIds) {
      try {
        const itRes = await db.execute({
          sql: "SELECT id, status, equip_slot, type FROM items WHERE id = ? LIMIT 1",
          args: [String(itemId)]
        });
        if (itRes.rows.length === 0 || itRes.rows[0].status === "unimplemented") continue;
        const itRow = itRes.rows[0];
        const existsRes = await db.execute({
          sql: "SELECT id FROM inventory WHERE character_id = ? AND item_id = ? LIMIT 1",
          args: [characterId, String(itemId)]
        });
        if (existsRes.rows.length > 0) continue;

        const eqRes = await db.execute({
          sql: "SELECT equipped_slot FROM inventory WHERE character_id = ? AND equipped = 1 AND equipped_slot IS NOT NULL",
          args: [characterId]
        });
        const usedEquipSlots = new Set((eqRes.rows || []).map((r) => String(r.equipped_slot)));
        const resolvedSlot = this.normalizeEquipSlot(itRow.equip_slot, itRow.type, usedEquipSlots);

        const usedRes = await db.execute({
          sql: "SELECT slot_index FROM inventory WHERE character_id = ?",
          args: [characterId]
        });
        const usedSet = new Set(usedRes.rows.map((r) => Number(r.slot_index)));
        while (usedSet.has(slotIdx)) slotIdx++;
        const invId = `inv_init_${crypto.randomUUID()}`;

        const tx = await db.transaction("write");
        try {
          await tx.execute({
            sql: "UPDATE inventory SET equipped = 0, equipped_slot = NULL WHERE character_id = ? AND equipped = 1 AND equipped_slot = ?",
            args: [characterId, resolvedSlot]
          });
          await tx.execute({
            sql: `INSERT INTO inventory (id, character_id, item_id, slot_index, quantity, equipped, equipped_slot)
                  VALUES (?, ?, ?, ?, 1, 1, ?)`,
            args: [invId, characterId, String(itemId), slotIdx, resolvedSlot]
          });
          await tx.commit();
        } catch (txErr) {
          await tx.rollback().catch(() => {});
          throw txErr;
        }
        granted.push(String(itemId));
        slotIdx++;
      } catch (err) {
        console.warn(`[InitialEquip] Aviso ao equipar ${itemId} em ${characterId}:`, err.message);
      }
    }

    // Garante que todo personagem novo possua ao menos 1 arma +0 (evita soft-lock no Tutorial Missão 2)
    try {
      const hasWeaponRes = await db.execute({
        sql: `SELECT 1 FROM inventory inv JOIN items it ON it.id = inv.item_id
              WHERE inv.character_id = ? AND (it.type = 'weapon' OR LOWER(COALESCE(it.equip_slot, '')) LIKE '%weapon%' OR LOWER(COALESCE(it.equip_slot, '')) LIKE '%arma%') LIMIT 1`,
        args: [characterId]
      });
      if (!hasWeaponRes.rows?.length) {
        const wRes = await db.execute("SELECT id FROM items WHERE type = 'weapon' AND COALESCE(status, 'active') != 'unimplemented' ORDER BY value ASC LIMIT 1");
        const fallbackWepId = wRes.rows?.[0]?.id;
        if (fallbackWepId) {
          await this.addItemToInventory(characterId, fallbackWepId, 1, 60, { skipLock: true });
          granted.push(fallbackWepId);
        }
      }
    } catch {}

    return granted;
  }

  /**
   * Registra violações anti-cheat com agregação por janela de 60s (1 linha por jogador/evento/janela com contador).
   * Nunca grava 1 linha por pacote (Fase 2 - Item 2.5b).
   */
  static async logSecurityViolation(userId, characterId, eventType, details, ipAddress = "127.0.0.1") {
    const now = Date.now();
    const key = `${characterId || userId || ipAddress}:${eventType}`;
    const existing = securityLogBuffer.get(key);

    if (existing && (now - existing.windowStart) < SECURITY_WINDOW_MS) {
      existing.count += 1;
      existing.lastDetails = details;
      existing.lastSeenAt = new Date(now).toISOString();
      return;
    }

    if (existing) {
      await this._flushSingleSecurityEntry(key, existing);
    }

    securityLogBuffer.set(key, {
      userId: userId || null,
      characterId: characterId || null,
      eventType,
      lastDetails: details,
      ipAddress,
      count: 1,
      windowStart: now,
      lastSeenAt: new Date(now).toISOString()
    });
  }

  static async _flushSingleSecurityEntry(key, entry) {
    securityLogBuffer.delete(key);
    try {
      const logId = `sec_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
      const summaryDetails = entry.count > 1
        ? `[x${entry.count} em 60s] ${entry.lastDetails}`
        : entry.lastDetails;
      await db.execute({
        sql: `INSERT INTO security_logs (id, user_id, character_id, event_type, details, ip_address, count, last_seen_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [logId, entry.userId, entry.characterId, entry.eventType, summaryDetails, entry.ipAddress, entry.count, entry.lastSeenAt]
      });
      console.warn(`[Anti-Cheat] Violação agregada: [${entry.eventType}] Char: ${entry.characterId} | x${entry.count} | ${entry.lastDetails}`);
    } catch (err) {
      console.error("[Segurança] Falha ao gravar log agregado:", err.message);
    }
  }

  static async flushSecurityLogs({ forceAll = false } = {}) {
    const now = Date.now();
    const toFlush = [];
    for (const [key, entry] of securityLogBuffer.entries()) {
      if (forceAll || (now - entry.windowStart) >= SECURITY_WINDOW_MS) {
        toFlush.push([key, entry]);
      }
    }
    for (const [key, entry] of toFlush) {
      await this._flushSingleSecurityEntry(key, entry);
    }
    return toFlush.length;
  }

  /**
   * Rotina de retenção de security_logs (Fase 2 - Item 2.5c):
   * Remove registros com mais de 14 dias e limita o total a 5.000 linhas.
   */
  static async pruneSecurityLogs(retentionDays = 14, maxRows = 5000) {
    try {
      await db.execute({
        sql: `DELETE FROM security_logs WHERE created_at < datetime('now', '-' || ? || ' days')`,
        args: [Math.max(1, Math.floor(retentionDays))]
      });
      const cntRes = await db.execute("SELECT COUNT(*) as cnt FROM security_logs");
      const total = Number(cntRes.rows[0]?.cnt || 0);
      if (total > maxRows) {
        const excess = total - maxRows;
        await db.execute({
          sql: `DELETE FROM security_logs WHERE id IN (SELECT id FROM security_logs ORDER BY created_at ASC LIMIT ?)`,
          args: [excess]
        });
      }
    } catch (err) {
      console.error("[Segurança] Erro na retenção de security_logs:", err.message);
    }
  }

  /**
   * Fase 3 (Item 3.6): Auditoria de transações econômicas (ouro/itens) em `audit_transactions`.
   */
  static async logAuditTransaction({ characterId, userId = null, type, goldDelta = 0, itemId = null, qtyDelta = 0, balanceAfter = null, ref = null, ip = "127.0.0.1" }) {
    try {
      const txId = `tx_${crypto.randomUUID()}`;
      await db.execute({
        sql: `INSERT INTO audit_transactions (id, character_id, user_id, type, gold_delta, item_id, qty_delta, balance_after, ref, ip)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [txId, characterId || null, userId || null, String(type || "unknown"), Number(goldDelta) || 0, itemId || null, Number(qtyDelta) || 0, balanceAfter !== null ? Number(balanceAfter) : null, ref ? String(ref).slice(0, 120) : null, ip || "127.0.0.1"]
      });
    } catch (err) {
      console.error("[Auditoria] Erro ao gravar audit_transactions:", err.message);
    }
  }
}

PersistenceManager.ensureInventoryEquipSlotSchema().catch(() => {});
