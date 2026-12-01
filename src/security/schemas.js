import { z } from "zod";

const MAX_JSON_DEPTH = 10;

export function checkJsonDepth(val, maxDepth = MAX_JSON_DEPTH, current = 0) {
  if (current > maxDepth) return false;
  if (val && typeof val === "object") {
    if (Array.isArray(val)) {
      for (const item of val) {
        if (!checkJsonDepth(item, maxDepth, current + 1)) return false;
      }
    } else {
      for (const k of Object.keys(val)) {
        if (k === "__proto__" || k === "constructor" || k === "prototype") return false;
        if (!checkJsonDepth(val[k], maxDepth, current + 1)) return false;
      }
    }
  }
  return true;
}

export function parseJsonSafe(raw, maxBytes = 256 * 1024) {
  if (raw === null || raw === undefined || raw === "") return { ok: true, value: null };
  if (typeof raw === "string") {
    if (Buffer.byteLength(raw, "utf8") > maxBytes) {
      return { ok: false, error: `JSON excede o limite de ${Math.round(maxBytes / 1024)}KB.` };
    }
    try {
      const parsed = JSON.parse(raw);
      if (!checkJsonDepth(parsed)) {
        return { ok: false, error: "JSON excede profundidade máxima ou contém chaves proibidas." };
      }
      return { ok: true, value: parsed };
    } catch {
      return { ok: false, error: "JSON malformado." };
    }
  }
  if (typeof raw === "object") {
    const serialized = JSON.stringify(raw);
    if (Buffer.byteLength(serialized, "utf8") > maxBytes) {
      return { ok: false, error: `JSON excede o limite de ${Math.round(maxBytes / 1024)}KB.` };
    }
    if (!checkJsonDepth(raw)) {
      return { ok: false, error: "JSON excede profundidade máxima ou contém chaves proibidas." };
    }
    return { ok: true, value: raw };
  }
  return { ok: false, error: "Tipo de payload JSON inválido." };
}

// 1.1: Schema estrito para items.use_effect (substitui script livre por ações predefinidas)
export const UseEffectActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("healHp"),
    amount: z.number().finite().min(1).max(100000)
  }).strict(),
  z.object({
    action: z.literal("healEnergy"),
    amount: z.number().finite().min(1).max(100000)
  }).strict(),
  z.object({
    action: z.literal("applyBuff"),
    buff: z.enum(["thunderbolt", "speed_boost", "iron_skin", "crit_boost", "bard_damage_boost", "chaos_channeling", "shield"]),
    durationMs: z.number().int().min(1000).max(600000),
    amount: z.number().finite().min(0).max(10000).optional()
  }).strict(),
  z.object({
    action: z.literal("setSwitch"),
    switchId: z.number().int().min(1).max(100),
    value: z.boolean(),
    scope: z.enum(["player", "global"]).default("player")
  }).strict(),
  z.object({
    action: z.literal("addVar"),
    variableId: z.number().int().min(1).max(100),
    delta: z.number().finite().min(-100000).max(100000),
    scope: z.enum(["player", "global"]).default("player")
  }).strict()
]);

export const UseEffectSchema = z.array(UseEffectActionSchema).min(1).max(8);

// 1.2: Schema para special_behaviors de monstros (IA/Gemini + Admin)
const MonsterActionSchema = z.object({
  type: z.enum(["teleport", "invisibility", "flee", "healPercent", "shout", "applyEffect", "explode"]),
  durationMs: z.number().finite().min(0).max(120000).optional(),
  amount: z.number().finite().min(0).max(100).optional(),
  text: z.string().max(160).optional(),
  effect: z.enum(["slow", "stun", "root", "freeze", "burn", "poison", "bleed"]).optional(),
  radius: z.number().finite().min(10).max(600).optional(),
  damage: z.number().finite().min(0).max(50000).optional()
}).strict();

const MonsterRuleSchema = z.object({
  trigger: z.enum(["onTimer", "onHpBelow", "onHit", "onAttack", "onTargetDistance", "onDeath"]),
  once: z.boolean().optional(),
  threshold: z.number().finite().min(1).max(100).optional(),
  intervalMs: z.number().finite().min(500).max(300000).optional(),
  chance: z.number().finite().min(0).max(1).optional(),
  condition: z.object({
    hpPercentBelow: z.number().finite().min(1).max(100).optional(),
    intervalMs: z.number().finite().min(500).max(300000).optional(),
    chance: z.number().finite().min(0).max(1).optional(),
    distanceAbove: z.number().finite().min(0).max(2000).optional(),
    distanceBelow: z.number().finite().min(0).max(2000).optional()
  }).strict().optional(),
  actions: z.array(MonsterActionSchema).min(1).max(6)
}).strict();

export const SpecialBehaviorsSchema = z.object({
  regenPerSec: z.number().finite().min(0).max(5000).optional(),
  invisibilityDurationMs: z.number().finite().min(0).max(60000).optional(),
  invisibilityCooldownMs: z.number().finite().min(0).max(300000).optional(),
  fleeBelowHpPercent: z.number().finite().min(0).max(100).optional(),
  teleportCooldownMs: z.number().finite().min(0).max(300000).optional(),
  lifestealPercent: z.number().finite().min(0).max(100).optional(),
  reflectDamagePercent: z.number().finite().min(0).max(100).optional(),
  immunities: z.array(z.enum(["magic", "physical", "fire", "ice", "water", "silver", "steel"])).max(7).optional(),
  rules: z.array(MonsterRuleSchema).max(15).optional()
}).passthrough();

// 1.2: Schema para shop_items de NPCs
export const ShopItemsSchema = z.array(z.object({
  item_id: z.string().min(1).max(80).optional(),
  itemId: z.string().min(1).max(80).optional(),
  id: z.string().min(1).max(80).optional(),
  name: z.string().max(120).optional(),
  price: z.number().finite().min(0).max(10000000),
  required_level: z.number().int().min(1).max(99).optional(),
  stock: z.number().int().min(-1).max(99999).optional()
}).refine((o) => Boolean(o.item_id || o.itemId || o.id), {
  message: "Cada item da loja precisa de item_id."
})).max(80);

// 1.2: Schema para dialogue_data de NPCs
const DialogueOptionSchema = z.object({
  label: z.string().max(140).optional(),
  text: z.string().max(140).optional(),
  action: z.enum(["next", "goto_page", "page", "close", "shop", "open_shop", "quest", "accept_quest", "teleport", "heal", "set_switch", "open_market", "open_mail"]).optional(),
  nextPage: z.union([z.number().int().min(0).max(50), z.string().max(80)]).optional(),
  switchId: z.number().int().min(1).max(100).optional(),
  switchValue: z.boolean().optional(),
  questId: z.string().max(80).optional(),
  mapId: z.string().max(80).optional()
}).passthrough();

const DialoguePageSchema = z.object({
  text: z.string().max(1500).optional(),
  greeting: z.string().max(1500).optional(),
  speaker: z.string().max(100).optional(),
  conditions: z.record(z.any()).optional(),
  options: z.array(DialogueOptionSchema).max(8).optional()
}).passthrough();

export const DialogueDataSchema = z.union([
  z.array(DialoguePageSchema).max(30),
  z.object({
    greeting: z.string().max(1500).optional(),
    pages: z.array(DialoguePageSchema).max(30).optional(),
    options: z.array(DialogueOptionSchema).max(8).optional()
  }).passthrough()
]);

// 1.2: Schema para eventos No-Code (whitelisted actions)
const ALLOWED_EVENT_ACTION_CODES = new Set([
  "SHOW_TEXT", "show_text",
  "CONTROL_SWITCHES", "set_switch", "CONTROL_VARIABLES", "set_variable",
  "CHANGE_GOLD", "give_gold", "take_gold",
  "CHANGE_ITEMS", "give_item", "take_item",
  "TRANSFER_PLAYER", "teleport",
  "RECOVER_ALL", "heal_player",
  "PLAY_ANIM", "play_anim",
  "OPEN_SHOP", "open_shop",
  "OPEN_MARKET", "open_market",
  "OPEN_MAIL", "open_mail",
  "SPAWN_MONSTER", "spawn_monster",
  "GLOBAL_ANNOUNCE", "announce",
  "GIVE_EXP", "give_exp"
]);

const EventActionSchema = z.object({
  code: z.string().max(60).optional(),
  type: z.string().max(60).optional()
}).passthrough().refine((a) => {
  const k = a.code || a.type;
  return !k || ALLOWED_EVENT_ACTION_CODES.has(k);
}, { message: "Ação de evento não permitida na whitelist." });

export const MapEventSchema = z.object({
  id: z.string().max(80).optional(),
  name: z.string().max(120).optional(),
  x: z.number().finite().min(0).max(10000).optional(),
  y: z.number().finite().min(0).max(10000).optional(),
  width: z.number().finite().min(1).max(200).optional(),
  height: z.number().finite().min(1).max(200).optional(),
  trigger: z.union([z.number().int().min(0).max(10), z.string().max(40)]).optional(),
  scheduleTime: z.string().regex(/^\d{2}:\d{2}$/).optional().or(z.literal("")),
  conditions: z.array(z.record(z.any())).max(15).optional(),
  thenActions: z.array(EventActionSchema).max(25).optional(),
  elseActions: z.array(EventActionSchema).max(25).optional(),
  actions: z.array(EventActionSchema).max(25).optional(),
  pages: z.array(z.object({
    commands: z.array(EventActionSchema).max(30).optional()
  }).passthrough()).max(15).optional()
}).passthrough();

// 1.2: Schema para dados de mapa (draft_data / published_data)
export const MapDataSchema = z.object({
  width: z.number().finite().min(1).max(10000).optional(),
  height: z.number().finite().min(1).max(10000).optional(),
  tileSize: z.number().int().min(16).max(128).optional(),
  map_scale: z.number().finite().min(0.25).max(4).optional(),
  bgImage: z.string().max(300).nullable().optional(),
  backgroundImage: z.string().max(300).nullable().optional(),
  overlayImage: z.string().max(300).nullable().optional(),
  bgm: z.string().max(300).nullable().optional(),
  events: z.array(MapEventSchema).max(200).optional(),
  spawns: z.array(z.record(z.any())).max(300).optional(),
  collisions: z.array(z.record(z.any())).max(1000).optional(),
  layers: z.record(z.any()).optional()
}).passthrough();

export function validateWithSchema(schema, raw, maxBytes = 256 * 1024) {
  const parsed = parseJsonSafe(raw, maxBytes);
  if (!parsed.ok) return parsed;
  if (parsed.value === null) return { ok: true, value: null };

  const res = schema.safeParse(parsed.value);
  if (!res.success) {
    const first = res.error.issues[0];
    const pathStr = first?.path?.length ? ` (${first.path.join(".")})` : "";
    return { ok: false, error: `Schema inválido${pathStr}: ${first?.message || "formato incorreto"}` };
  }
  return { ok: true, value: res.data };
}

// ============================================================================
// Fase 1.5 (Item F): Schemas Zod com limites numéricos para TODAS as rotas /api/admin
// ============================================================================
const numPos = (max = 10000000) => z.coerce.number().finite().gt(0).max(max);
const numNonNeg = (max = 10000000) => z.coerce.number().finite().min(0).max(max);
const intRange = (min, max) => z.coerce.number().int().min(min).max(max);

export const SafeIdParamSchema = z.string().trim().min(1).max(120).regex(/^[a-zA-Z0-9_.:-]+$/, "ID contém caracteres não permitidos.");

export const MonsterPayloadSchema = z.object({
  id: z.string().max(100).optional(),
  code: z.string().min(1).max(80),
  name: z.string().min(1).max(120),
  type: z.string().min(1).max(60).optional(),
  max_hp: numPos(5000000),
  attack_power: numNonNeg(500000),
  defense: numNonNeg(500000),
  move_speed: numNonNeg(1000),
  aggro_radius: numNonNeg(2000).optional(),
  attack_range: numPos(1000).optional(),
  attack_cooldown_ms: numPos(60000).optional(),
  exp_reward: numNonNeg(5000000).optional(),
  scale: z.coerce.number().finite().gt(0).max(10).optional(),
  level: intRange(1, 99).optional(),
  respawn_sec: numPos(86400).optional()
}).passthrough();

export const NpcPayloadSchema = z.object({
  id: z.string().max(100).optional(),
  name: z.string().min(1).max(120),
  sprite: z.string().min(1).max(100),
  scale: z.coerce.number().finite().gt(0).max(10).optional(),
  x: z.coerce.number().finite().min(0).max(20000).optional(),
  y: z.coerce.number().finite().min(0).max(20000).optional(),
  interaction_radius: numPos(1000).optional()
}).passthrough();

export const ItemPayloadSchema = z.object({
  id: z.string().max(100).optional(),
  code: z.string().min(1).max(80),
  name: z.string().min(1).max(120),
  type: z.string().min(1).max(60),
  value: numNonNeg(10000000).optional(),
  max_stack: intRange(1, 999).optional()
}).passthrough();

export const SkillPayloadSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  energy_cost: numNonNeg(10000).optional(),
  cooldown_ms: numNonNeg(300000).optional(),
  damage_multiplier: numNonNeg(100).optional(),
  required_level: intRange(1, 99).optional(),
  range: numNonNeg(2000).optional(),
  duration_ms: numNonNeg(600000).optional()
}).passthrough();

export const LootTablePayloadSchema = z.object({
  monster_id: z.string().min(1).max(100),
  item_id: z.string().min(1).max(100),
  drop_chance_percent: z.coerce.number().finite().min(0).max(100),
  min_quantity: intRange(1, 999).optional(),
  max_quantity: intRange(1, 999).optional()
}).passthrough();

export const WorldBossPayloadSchema = z.object({
  monster_id: z.string().min(1).max(100),
  map_id: z.string().min(1).max(100),
  x: z.coerce.number().finite().min(0).max(20000),
  y: z.coerce.number().finite().min(0).max(20000),
  interval_min: intRange(1, 10080).optional(),
  duration_min: intRange(1, 1440).optional(),
  reward_gold: numNonNeg(10000000).optional()
}).passthrough();

export const HeroPayloadSchema = z.object({
  id: z.string().max(100).optional(),
  name: z.string().min(1).max(120),
  base_hp: numPos(1000000).optional(),
  base_energy: numNonNeg(1000000).optional(),
  base_attack: numNonNeg(100000).optional(),
  base_defense: numNonNeg(100000).optional(),
  base_speed: numPos(1000).optional(),
  move_speed: numPos(1000).optional(),
  attack_speed_ms: numPos(10000).optional()
}).passthrough();

export const AnimationPayloadSchema = z.object({
  id: z.string().max(100).optional(),
  name: z.string().min(1).max(120).optional(),
  cell_w: intRange(8, 1024).optional(),
  cell_h: intRange(8, 1024).optional(),
  columns: intRange(1, 64).optional(),
  frame_count: intRange(1, 256).optional(),
  fps: intRange(1, 120).optional(),
  scale: z.coerce.number().finite().gt(0).max(10).optional()
}).passthrough();

export const QuestPayloadSchema = z.object({
  id: z.string().max(100).optional(),
  title: z.string().min(1).max(160),
  description: z.string().min(1).max(2000),
  target_count: intRange(1, 10000).optional(),
  reward_gold: numNonNeg(10000000).optional(),
  reward_exp: numNonNeg(10000000).optional()
}).passthrough();

export const BestiaryPayloadSchema = z.object({
  id: z.string().max(100).optional(),
  name: z.string().min(1).max(120),
  category: z.string().min(1).max(80)
}).passthrough();

export const PatchNotePayloadSchema = z.object({
  version: z.string().min(1).max(40),
  title: z.string().min(1).max(160),
  body: z.string().min(1).max(10000)
}).passthrough();

export const SwitchPayloadSchema = z.object({
  name: z.string().max(120).optional(),
  value: z.union([z.boolean(), z.coerce.number().int().min(0).max(1)]).optional()
}).passthrough();

export const VariablePayloadSchema = z.object({
  name: z.string().max(120).optional(),
  value: z.coerce.number().finite().min(-1e9).max(1e9).optional()
}).passthrough();

export const MapCreatePayloadSchema = z.object({
  id: z.string().max(100).optional(),
  name: z.string().min(1).max(120),
  width: numPos(20000).optional(),
  height: numPos(20000).optional(),
  map_scale: z.coerce.number().finite().gt(0).max(4).optional()
}).passthrough();

export const MapBgmPayloadSchema = z.object({
  bgm_url: z.string().max(300).nullable().optional()
}).passthrough();

export const ResetPasswordAdminSchema = z.object({
  new_password: z.string().trim().min(4).max(128)
}).strict();

export const AiPromptPayloadSchema = z.object({
  prompt: z.string().max(2000).optional(),
  description: z.string().max(2000).optional(),
  name: z.string().max(120).optional()
}).passthrough();

export const TilesetFlagsPayloadSchema = z.object({
  flags: z.union([z.array(z.any()), z.record(z.any()), z.string().max(256 * 1024)]).optional(),
  passability: z.any().optional(),
  overhead: z.any().optional()
}).passthrough();

export const AiPresetApplySchema = z.object({
  monsterId: z.string().min(1).max(100).optional(),
  monster_id: z.string().min(1).max(100).optional(),
  presetId: z.string().min(1).max(100).optional(),
  preset_id: z.string().min(1).max(100).optional()
}).passthrough();

export const AnimationCloneSchema = z.object({
  sourceId: z.string().min(1).max(100).optional(),
  id: z.string().min(1).max(100).optional(),
  newName: z.string().max(120).optional()
}).passthrough();

