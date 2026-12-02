import { db } from "./client.js";
import { withPlayerLock } from "../game/playerLock.js";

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

  /**
   * Fase 2.5 (Item C): Validação estrita de faixa antes de qualquer savePlayer.
   * Impede sobrescrever campos no banco com NaN, valores negativos ou fora de faixa.
   */
  static validatePlayerForSave(player, snap) {
    if (!player || !player.id || player._corrupted) return { ok: false, reason: "jogador marcado como inconsistente" };
    if (!Number.isFinite(snap.x) || snap.x < 0 || snap.x > 50000) return { ok: false, reason: `x fora de faixa (${snap.x})` };
    if (!Number.isFinite(snap.y) || snap.y < 0 || snap.y > 50000) return { ok: false, reason: `y fora de faixa (${snap.y})` };
    if (!Number.isFinite(snap.maxHp) || snap.maxHp < 1 || snap.maxHp > 1000000) return { ok: false, reason: `maxHp inválido (${snap.maxHp})` };
    if (!Number.isFinite(snap.hp) || snap.hp < 0 || snap.hp > Math.max(100000, snap.maxHp * 2)) return { ok: false, reason: `hp fora de faixa (${snap.hp})` };
    if (!Number.isFinite(snap.maxEnergy) || snap.maxEnergy < 1 || snap.maxEnergy > 1000000) return { ok: false, reason: `maxEnergy inválido (${snap.maxEnergy})` };
    if (!Number.isFinite(snap.energy) || snap.energy < 0 || snap.energy > Math.max(100000, snap.maxEnergy * 2)) return { ok: false, reason: `energy fora de faixa (${snap.energy})` };
    if (!Number.isInteger(snap.level) || snap.level < 1 || snap.level > 200) return { ok: false, reason: `level fora de faixa (${snap.level})` };
    if (!Number.isFinite(snap.exp) || snap.exp < 0 || snap.exp > 1e12) return { ok: false, reason: `exp fora de faixa (${snap.exp})` };
    if (!Number.isFinite(snap.gold) || snap.gold < 0 || snap.gold > 1e9) return { ok: false, reason: `gold fora de faixa (${snap.gold})` };
    if (!snap.mapId || typeof snap.mapId !== "string" || snap.mapId.length > 100) return { ok: false, reason: `mapId inválido (${snap.mapId})` };
    return { ok: true };
  }

  /**
   * Monta o statement UPDATE de um jogador respeitando dirty flags e fonte única da verdade do ouro (2.1 & 2.3).
   * Regra 2.1: Se `player.gold === player._goldPersistedValue` (operações atômicas já persistiram o saldo sob lock),
   * o UPDATE NÃO toca na coluna `gold` (zero sobrescrita).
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

    const rangeCheck = this.validatePlayerForSave(player, snap);
    if (!rangeCheck.ok) {
      console.warn(`[Persistência] Save abortado para ${player.name || player.id}: ${rangeCheck.reason}`);
      return null;
    }

    const dirtyFields = typeof player.getDirtyFields === "function"
      ? player.getDirtyFields(snap)
      : null;

    if (!force && dirtyFields && dirtyFields.length === 0) {
      return null;
    }

    // Só grava `gold` se realmente divergir do último valor persistido atomicamente
    const includeGold = player._goldPersistedValue === undefined
      ? force
      : Number(snap.gold) !== Number(player._goldPersistedValue);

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
      snap.flags
    ];

    if (includeGold) {
      setClauses.splice(8, 0, "gold = ?");
      args.splice(8, 0, snap.gold);
    }

    args.push(player.id);

    return {
      stmt: {
        sql: `UPDATE characters SET ${setClauses.join(", ")} WHERE id = ?`,
        args
      },
      snap,
      includeGold
    };
  }

  /**
   * Salva o estado atual de um jogador no Turso sob withPlayerLock (evita corrida com shop_buy/mail_claim/market_buyout).
   */
  static async savePlayer(player, { force = false } = {}) {
    if (!player || !player.id) return false;

    return withPlayerLock(player.id, async () => {
      try {
        const built = this._buildPlayerSaveStatement(player, { force });
        if (!built) return false;

        await db.execute(built.stmt);
        if (typeof player.markSaved === "function") {
          player.markSaved(built.snap, built.includeGold);
        }
        this.metrics.totalWrites += 1;
        return true;
      } catch (err) {
        console.error(`[Persistência] Erro ao salvar jogador ${player.name} (${player.id}):`, err.message);
        return false;
      }
    });
  }

  /**
   * Salva em lote (single transaction via db.batch) apenas jogadores com campos alterados (dirty flag).
   * Mede e loga a quantidade exata de writes por ciclo (Item 2.3).
   */
  static async batchSavePlayers(playersMap, { forceAll = false } = {}) {
    if (!playersMap || playersMap.size === 0) {
      this.metrics.cycles += 1;
      this.metrics.lastCycleWrites = 0;
      return { writes: 0, totalPlayers: 0 };
    }

    const candidates = Array.from(playersMap.values());
    const prepared = [];

    // Coleta snapshots sob lock individual para garantir que nenhuma operação atômica esteja no meio
    for (const player of candidates) {
      await withPlayerLock(player.id, async () => {
        const built = this._buildPlayerSaveStatement(player, { force: forceAll });
        if (built) {
          prepared.push({ player, ...built });
        }
      });
    }

    this.metrics.cycles += 1;
    if (prepared.length === 0) {
      this.metrics.lastCycleWrites = 0;
      return { writes: 0, totalPlayers: candidates.length };
    }

    try {
      await db.batch(prepared.map((p) => p.stmt), "write");
      for (const item of prepared) {
        if (typeof item.player.markSaved === "function") {
          item.player.markSaved(item.snap, item.includeGold);
        }
      }
      this.metrics.totalWrites += prepared.length;
      this.metrics.lastCycleWrites = prepared.length;
      console.log(`[Persistência] Autosave batch: ${prepared.length} write(s) (${prepared.length}/${candidates.length} jogadores modificados).`);
      return { writes: prepared.length, totalPlayers: candidates.length };
    } catch (err) {
      console.error("[Persistência] Erro no salvamento em lote:", err.message);
      return { writes: 0, totalPlayers: candidates.length, error: err.message };
    }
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
   * Adiciona um item dropado diretamente ao inventário do jogador no Turso.
   */
  static async addItemToInventory(characterId, itemId, quantity = 1) {
    try {
      const existing = await db.execute({
        sql: `SELECT id, slot_index, quantity FROM inventory WHERE character_id = ? AND item_id = ? LIMIT 1`,
        args: [characterId, itemId]
      });

      if (existing.rows.length > 0) {
        const row = existing.rows[0];
        const newQty = (row.quantity || 1) + quantity;
        await db.execute({
          sql: `UPDATE inventory SET quantity = ? WHERE id = ?`,
          args: [newQty, row.id]
        });
        return { success: true, slotIndex: row.slot_index, newQty };
      }

      const usedSlotsRes = await db.execute({
        sql: `SELECT slot_index FROM inventory WHERE character_id = ? ORDER BY slot_index ASC`,
        args: [characterId]
      });

      const usedSlots = new Set(usedSlotsRes.rows.map((r) => r.slot_index));
      let freeSlot = -1;
      for (let i = 0; i < 20; i++) {
        if (!usedSlots.has(i)) {
          freeSlot = i;
          break;
        }
      }

      if (freeSlot === -1) {
        return { success: false, reason: "Inventário cheio!" };
      }

      const invId = `inv_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
      await db.execute({
        sql: `INSERT INTO inventory (id, character_id, item_id, slot_index, quantity) VALUES (?, ?, ?, ?, ?)`,
        args: [invId, characterId, itemId, freeSlot, quantity]
      });

      return { success: true, slotIndex: freeSlot, newQty: quantity };
    } catch (err) {
      console.error(`[Inventário] Erro ao adicionar item ${itemId} ao char ${characterId}:`, err.message);
      return { success: false, reason: err.message };
    }
  }

  /**
   * Carrega o inventário completo de um personagem do Turso.
   */
  static async getInventory(characterId) {
    try {
      const res = await db.execute({
        sql: `SELECT inv.id, inv.slot_index, inv.quantity, COALESCE(inv.equipped, 0) as equipped,
                     it.id as item_id, it.code, it.name, it.type, it.description, it.icon, it.value,
                     it.stat_bonus, it.equip_slot, it.icon_url, it.rarity, it.use_effect, it.status
              FROM inventory inv
              JOIN items it ON inv.item_id = it.id
              WHERE inv.character_id = ?
              ORDER BY inv.slot_index ASC`,
        args: [characterId]
      });
      return res.rows;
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
          sql: "SELECT id, status FROM items WHERE id = ? LIMIT 1",
          args: [String(itemId)]
        });
        if (itRes.rows.length === 0 || itRes.rows[0].status === "unimplemented") continue;
        const invId = `inv_init_${characterId}_${slotIdx}_${Date.now()}`;
        await db.execute({
          sql: `INSERT OR IGNORE INTO inventory (id, character_id, item_id, slot_index, quantity, equipped)
                VALUES (?, ?, ?, ?, 1, 1)`,
          args: [invId, characterId, String(itemId), slotIdx]
        });
        granted.push(String(itemId));
        slotIdx++;
      } catch (err) {
        console.warn(`[InitialEquip] Aviso ao equipar ${itemId} em ${characterId}:`, err.message);
      }
    }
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
      const txId = `tx_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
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
