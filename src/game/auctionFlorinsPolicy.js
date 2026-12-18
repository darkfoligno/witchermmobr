import { z } from "zod";

export const MINING_ORE_ITEM_IDS = new Set([
  "mat_prata_meteorica",
  "mat_rubedo",
  "mat_vitriol",
  "mat_lingote_aco_negro",
  "mat_lingote_meteorito",
  "mat_eter",
  "mat_vermillion",
  "mat_lingote_dimeritio",
  "item_fragmento_elfico"
]);

const EQUIP_TYPES = new Set([
  "weapon",
  "armor",
  "boots",
  "accessory",
  "gloves",
  "helm",
  "amulet",
  "ring",
  "equipment"
]);

export const MarketListingInputSchema = z.object({
  inventoryId: z.string().min(1).max(120),
  currency: z.enum(["gold", "florins"]).default("gold"),
  qty: z.number().int().min(1).max(999),
  minPrice: z.number().int().min(1).max(10000000),
  buyoutPrice: z.number().int().min(1).max(10000000).nullable().optional(),
  durationHours: z.number().int().min(1).max(72).default(24)
}).superRefine((val, ctx) => {
  if (val.currency === "florins" && val.minPrice > 1000000) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Preço em Florins excede o limite máximo (1.000.000)." });
  }
  if (val.buyoutPrice !== null && val.buyoutPrice !== undefined && val.buyoutPrice < val.minPrice) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "O preço de compra imediata deve ser maior ou igual ao lance inicial." });
  }
});

/**
 * Regra única autoritativa: verifica se um item pode ser anunciado em Florins (Cash).
 * Critérios permitidos (pelo menos 1):
 * 1. Cartas de Gwent
 * 2. Armas/Equipamentos melhorados (+1 ou superior)
 * 3. Pergaminho de Conjunção de Esferas (invocar boss)
 * 4. Minérios e lingotes de Mineração
 * 5. Raridade Lendária
 */
export function canSellItemForFlorins(itemRow, inventoryInstance = null) {
  if (!itemRow) return false;
  const id = String(itemRow.item_id || itemRow.id || "").trim().toLowerCase();
  const code = String(itemRow.code || "").trim().toLowerCase();
  const name = String(itemRow.name || "").trim().toLowerCase();
  const type = String(itemRow.type || "").trim().toLowerCase();
  const rarity = String(itemRow.rarity || "").trim().toLowerCase();
  const upgradeLevel = Number(inventoryInstance?.upgrade_level ?? itemRow.upgrade_level ?? 0);

  // 1. Cartas de Gwent
  if (
    id.startsWith("gwent_")
    || id.startsWith("card_")
    || code.startsWith("gwent_")
    || type === "gwent_card"
    || type === "card"
    || type === "gwent"
    || name.includes("carta de gwent")
  ) {
    return true;
  }

  // 2. Equipamentos melhorados (+1 ou superior)
  if (EQUIP_TYPES.has(type) && Number.isFinite(upgradeLevel) && upgradeLevel >= 1) {
    return true;
  }

  // 3. Pergaminho de Invocar Boss
  if (id === "pergaminho_conjuncao_esferas") {
    return true;
  }

  // 4. Minérios & lingotes (todos)
  if (
    MINING_ORE_ITEM_IDS.has(id)
    || id.startsWith("mat_lingote_")
    || id.startsWith("minerio_")
    || id.includes("minerio")
    || id.includes("lingote")
    || type === "ore"
    || type === "minerio"
  ) {
    return true;
  }

  // 5. Raridade Lendária (qualquer item)
  if (rarity === "legendary") {
    return true;
  }

  return false;
}
