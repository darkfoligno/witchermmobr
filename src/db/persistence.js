import { db } from "./client.js";

export class PersistenceManager {
  /**
   * Salva o estado atual de um jogador no Turso (Posição, Vida, Energia, Nível, EXP).
   * Chamado periodicamente (auto-save), no logout/disconnect e ao meditar.
   */
  static async savePlayer(player) {
    if (!player || !player.id) return;

    try {
      const flagsStr = typeof player.flags === "object" ? JSON.stringify(player.flags) : (player.flags || "{}");
      await db.execute({
        sql: `UPDATE characters 
              SET pos_x = ?, pos_y = ?, current_hp = ?, max_hp = ?, 
                  current_energy = ?, max_energy = ?, level = ?, experience = ?, 
                  gold = COALESCE(?, gold), flags = ?,
                  updated_at = CURRENT_TIMESTAMP
              WHERE id = ?`,
        args: [
          Math.round(player.x),
          Math.round(player.y),
          Math.round(player.hp),
          player.maxHp,
          Math.round(player.energy),
          player.maxEnergy,
          player.level,
          player.exp,
          player.gold !== undefined ? player.gold : null,
          flagsStr,
          player.id
        ]
      });
    } catch (err) {
      console.error(`[Persistência] Erro ao salvar jogador ${player.name} (${player.id}):`, err.message);
    }
  }

  /**
   * Salva em lote todos os jogadores ativos conectados (chamado a cada AUTO_SAVE_INTERVAL_MS).
   */
  static async batchSavePlayers(playersMap) {
    if (!playersMap || playersMap.size === 0) return;

    const promises = [];
    for (const player of playersMap.values()) {
      promises.push(this.savePlayer(player));
    }

    try {
      await Promise.all(promises);
      // console.log(`[Persistência] Salvo estado de ${promises.length} jogador(es) no Turso.`);
    } catch (err) {
      console.error("[Persistência] Erro no salvamento em lote:", err.message);
    }
  }

  /**
   * Adiciona um item dropado diretamente ao inventário do jogador no Turso.
   */
  static async addItemToInventory(characterId, itemId, quantity = 1) {
    try {
      // 1. Verifica se o item já existe no inventário para empilhar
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

      // 2. Encontra o próximo slot vago (0 a 19)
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
                     it.stat_bonus, it.equip_slot, it.icon_url, it.rarity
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
   * Registra violações anti-cheat e eventos suspeitos em security_logs no Turso.
   */
  static async logSecurityViolation(userId, characterId, eventType, details, ipAddress = "127.0.0.1") {
    try {
      const logId = `sec_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
      await db.execute({
        sql: `INSERT INTO security_logs (id, user_id, character_id, event_type, details, ip_address)
              VALUES (?, ?, ?, ?, ?, ?)`,
        args: [logId, userId || null, characterId || null, eventType, details, ipAddress]
      });
      console.warn(`[Anti-Cheat] Violação registrada: [${eventType}] Char: ${characterId} | ${details}`);
    } catch (err) {
      console.error("[Segurança] Falha ao registrar log de auditoria:", err.message);
    }
  }
}
