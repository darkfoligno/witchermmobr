import { db } from "../db/client.js";
import { PersistenceManager } from "../db/persistence.js";

export class LootSystem {
  constructor(gameEngine) {
    this.engine = gameEngine;
    this.lootTables = new Map(); // monsterId -> Array of loot rows
    this.itemsCache = new Map(); // itemId -> item row
    this.isLoaded = false;
  }

  /**
   * Carrega tabelas de loot e itens diretamente do Turso.
   */
  async init() {
    return this.reload();
  }

  /**
   * Recarrega tabelas de loot e itens atomicamente do Turso (limpando mapas antigos apenas após leitura).
   */
  async reload() {
    try {
      const itemsRes = await db.execute("SELECT * FROM items");
      const nextItems = new Map();
      for (const it of itemsRes.rows) {
        nextItems.set(it.id, it);
      }

      const lootRes = await db.execute("SELECT * FROM loot_tables");
      const nextLoot = new Map();
      const seenKeys = new Set();
      for (const row of lootRes.rows) {
        const dedupKey = `${row.monster_id}::${row.item_id}`;
        if (seenKeys.has(dedupKey)) continue;
        seenKeys.add(dedupKey);
        if (!nextLoot.has(row.monster_id)) {
          nextLoot.set(row.monster_id, []);
        }
        nextLoot.get(row.monster_id).push(row);
      }

      this.itemsCache = nextItems;
      this.lootTables = nextLoot;
      this.isLoaded = true;
      console.log(`[LootSystem] Carregadas ${lootRes.rows.length} regras de loot e ${itemsRes.rows.length} itens do Turso.`);
    } catch (err) {
      console.error("[LootSystem] Erro ao carregar tabelas de loot do Turso:", err.message);
    }
  }

  /**
   * Processa os drops de um monstro abatido diretamente para o inventário do jogador.
   * Aplica bônus de Sorte de Taberna (Zoltan) e validação autoritativa.
   */
  async processMonsterDrop(monster, killerPlayer) {
    const rules = this.lootTables.get(monster.template.id) || [];
    if (rules.length === 0) return [];

    // Bônus da Sorte de Taberna de Zoltan (+80% na chance de drop de itens raros)
    const hasZoltanLuck = killerPlayer.buffs && killerPlayer.buffs.has("tavern_luck");
    const luckMultiplier = hasZoltanLuck ? 1.8 : 1.0;

    const awardedDrops = [];

    for (const rule of rules) {
      const roll = Math.random() * 100;
      const effectiveChance = rule.drop_chance_percent * luckMultiplier;

      if (roll <= effectiveChance) {
        const item = this.itemsCache.get(rule.item_id);
        if (!item || item.status === "unimplemented") continue;

        // Quantidade sorteada no intervalo [min, max]
        const minQty = Math.max(1, Number(rule.min_quantity || 1));
        const maxQty = Math.max(minQty, Number(rule.max_quantity || minQty));
        const qty = Math.max(1, Math.floor(Math.random() * (maxQty - minQty + 1)) + minQty);

        const itemIdLower = String(item.id || "").toLowerCase();
        if (itemIdLower === "item_florins" || itemIdLower === "florins") {
          const flRes = await PersistenceManager.earnFlorins(killerPlayer, qty, "monster_drop");
          awardedDrops.push({ itemId: "item_florins", quantity: qty, florinsPaid: Boolean(flRes?.ok) });
          continue;
        }
        if (itemIdLower === "item_gold" || itemIdLower.startsWith("coroa") || String(item.type || "").toLowerCase() === "currency") {
          await PersistenceManager.earnGold(killerPlayer, qty, "monster_drop");
          awardedDrops.push({ itemId: "item_gold", quantity: qty, goldPaid: true });
          continue;
        }

        // Persistência direta no Turso com validação de slots
        const res = await PersistenceManager.addItemToInventory(
          killerPlayer.id,
          item.id,
          qty,
          killerPlayer.maxInventorySlots || 60
        );

        if (res.success) {
          awardedDrops.push({
            itemId: item.id,
            name: item.name,
            code: item.code,
            type: item.type,
            icon: item.icon,
            quantity: qty,
            slotIndex: res.slotIndex
          });
        } else if (res.reason === "FULL") {
          // Fase 5 (5.7): Mochila cheia -> envia o espólio para o correio e grava audit_transactions
          const mailId = `mail_loot_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
          await db.execute({
            sql: `INSERT INTO mail (id, to_character_id, from_name, subject, body, gold, items, expires_at)
                  VALUES (?, ?, 'Espólio de Caça', ?, ?, 0, ?, datetime('now', '+30 days'))`,
            args: [
              mailId,
              killerPlayer.id,
              `Mochila Cheia: ${item.name}`,
              `Sua mochila estava cheia ao derrotar o monstro. O item ${qty}x ${item.name} foi enviado ao seu correio.`,
              JSON.stringify([{ itemId: item.id, qty }])
            ]
          }).catch((err) => console.error("[LootSystem] Erro ao enviar loot ao correio:", err.message));
          await db.execute({
            sql: `INSERT INTO audit_transactions (id, character_id, user_id, type, gold_delta, item_id, qty_delta, ref)
                  VALUES (?, ?, ?, 'loot_to_mail', 0, ?, ?, ?)`,
            args: [
              `tx_ltm_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
              killerPlayer.id,
              killerPlayer.userId || null,
              item.id,
              qty,
              mailId
            ]
          }).catch(() => {});
          awardedDrops.push({
            itemId: item.id,
            name: item.name,
            code: item.code,
            type: item.type,
            icon: item.icon,
            quantity: qty,
            sentToMail: true,
            mailId
          });
        }
      }
    }

    return awardedDrops;
  }
}
