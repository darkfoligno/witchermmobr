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

// Primitivos e helpers limitados (sem tipos livres ou permissivos)
const JsonScalar = z.union([z.string().max(1000), z.number().finite(), z.boolean(), z.null()]);
const BoundedRecord = z.record(z.string().max(80), JsonScalar);
export const LegacyUseEffectSchema = BoundedRecord;
const numPos = (max = 10000000) => z.coerce.number().finite().gt(0).max(max);
const numNonNeg = (max = 10000000) => z.coerce.number().finite().min(0).max(max);
const intRange = (min, max) => z.coerce.number().int().min(min).max(max);

// 1.1: Schema estrito para items.use_effect (ações predefinidas com handler real no servidor)
export const UseEffectActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("healHp"),
    amount: z.number().finite().min(1).max(100000)
  }).strict(),
  z.object({
    action: z.literal("healHpPct"),
    pct: z.number().finite().min(1).max(100)
  }).strict(),
  z.object({
    action: z.literal("healEnergy"),
    amount: z.number().finite().min(1).max(100000)
  }).strict(),
  z.object({
    action: z.literal("healEnergyPct"),
    pct: z.number().finite().min(1).max(100)
  }).strict(),
  z.object({
    action: z.literal("healOverTime"),
    hpPerSec: z.number().finite().min(1).max(10000),
    durationMs: z.number().int().min(1000).max(120000)
  }).strict(),
  z.object({
    action: z.literal("applyBuff"),
    buff: z.enum([
      "thunderbolt", "speed_boost", "iron_skin", "crit_boost", "bard_damage_boost", "chaos_channeling", "shield",
      "stun_aoe", "atk_buff", "night_vision", "energy_regen_boost", "sign_intensity_buff",
      "retaliation_damage", "stealth", "lifesteal_buff", "full_hp_buff", "vigor_heal",
      "max_hp_buff", "freeze_aoe", "burn_aoe", "silence_aoe", "random_dmg_boost", "bunipp_evasion"
    ]),
    durationMs: z.number().int().min(1000).max(600000),
    amount: z.number().finite().min(0).max(10000).optional(),
    minPct: z.number().finite().min(0).max(1000).optional(),
    maxPct: z.number().finite().min(0).max(1000).optional(),
    missChance: z.number().finite().min(0).max(1).optional()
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
  }).strict(),
  z.object({
    action: z.literal("crystal_ball_daily")
  }).strict(),
  z.object({
    action: z.literal("expBooster"),
    pct: z.number().finite().min(1).max(500).optional(),
    durationMs: z.number().int().min(1000).max(86400000).optional()
  }).strict(),
  z.object({
    action: z.literal("goldBooster"),
    pct: z.number().finite().min(1).max(500).optional(),
    durationMs: z.number().int().min(1000).max(86400000).optional()
  }).strict()
]);

export const UseEffectSchema = z.union([
  z.array(UseEffectActionSchema).min(0).max(8),
  z.object({
    openModal: z.string().min(1).max(80)
  }).strict()
]);

// 1.2: Schema para special_behaviors de monstros (apenas ações e imunidades com handler real em Monster.js)
const MonsterActionSchema = z.object({
  type: z.enum([
    "teleport", "teleport_center", "invisibility", "intangible", "retreat_grids", "flee", "healPercent", "shout", "applyEffect",
    "apply_status", "apply_random_debuff", "applyEffectArea", "force_field",
    "explode", "buff_speed", "buff_defense", "damage_shield", "deflect_projectiles",
    "increase_cooldown", "force_hero_switch", "charm_ally_attack",
    "necro_antiheal", "pull", "knockback", "lifesteal_rng", "summon", "clone",
    "drain_energy", "mana_drain", "slippery_floor", "stack_atk", "heal_sisters",
    "submerge", "cataclysm_breath", "sweeping_cone", "manticore_poison",
    "time_stop", "cursed_pact", "reverse_clock", "royal_decree",
    "incurable_cut", "clairvoyance_window"
  ]),
  durationMs: z.number().finite().min(0).max(120000).optional(),
  durationSec: z.number().finite().min(0).max(300).optional(),
  seconds: z.number().finite().min(0).max(120).optional(),
  grids: z.number().finite().min(1).max(10).optional(),
  healOnKillPct: z.number().finite().min(0).max(100).optional(),
  doubleOneSkill: z.boolean().optional(),
  amount: z.number().finite().min(0).max(100).optional(),
  minPct: z.number().finite().min(0).max(100).optional(),
  maxPct: z.number().finite().min(0).max(100).optional(),
  text: z.string().max(160).optional(),
  effect: z.enum([
    "slow", "stun", "root", "freeze", "burn", "poison", "acid_poison", "bleed", "deep_bleed",
    "blind", "sleep", "paralyze", "confusion_slow", "confusion", "disorientation",
    "necro_antiheal", "antiheal", "fear", "silence", "knockdown", "corrosion",
    "weaken", "vulnerability", "armor_break", "armor_shred", "magic_shred", "def_down", "atk_down",
    "weakness", "curse", "exhaustion", "hypnosis", "slippery", "cursed_pact",
    "fracture", "manticore_poison", "time_stop", "perchta_mark", "incurable_cut",
    "mana_drain", "mark", "petrify"
  ]).optional(),
  radius: z.number().finite().min(10).max(600).optional(),
  damage: z.number().finite().min(0).max(50000).optional(),
  templateId: z.string().max(80).optional(),
  bossPool: z.array(z.string().max(80)).max(20).optional(),
  count: z.number().int().min(1).max(10).optional(),
  maxActive: z.number().int().min(1).max(10).optional(),
  splitHp: z.boolean().optional(),
  wrongCloneHeals: z.boolean().optional()
}).passthrough();

const MonsterRuleSchema = z.object({
  trigger: z.enum(["onTimer", "onHpBelow", "onHit", "onAttack", "onAggro", "onTargetDistance", "onDeath"]),
  once: z.boolean().optional(),
  phaseBar: z.number().int().min(1).max(3).optional(),
  threshold: z.number().finite().min(1).max(100).optional(),
  cooldownMs: z.number().finite().min(0).max(300000).optional(),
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
  description: z.string().max(500).optional(),
  regenPerSec: z.number().finite().min(0).max(5000).optional(),
  invisibilityDurationMs: z.number().finite().min(0).max(60000).optional(),
  invisibilityCooldownMs: z.number().finite().min(0).max(300000).optional(),
  fleeBelowHpPercent: z.number().finite().min(0).max(100).optional(),
  teleportCooldownMs: z.number().finite().min(0).max(300000).optional(),
  lifestealPercent: z.number().finite().min(0).max(100).optional(),
  reflectDamagePercent: z.number().finite().min(0).max(100).optional(),
  // Apenas imunidades efetivamente tratadas em Monster.js:443-453 (magic, physical, weaponType)
  immunities: z.array(z.string().max(40)).max(8).optional(),
  enrageBelowHpPercent: z.number().finite().min(0).max(100).optional(),
  enrageAtkMult: z.number().finite().min(0.5).max(10).optional(),
  explodeBelowHpPercent: z.number().finite().min(0).max(100).optional(),
  teleportOnHit: z.boolean().optional(),
  physBlockChance: z.number().finite().min(0).max(100).optional(),
  physDodgeChance: z.number().finite().min(0).max(100).optional(),
  magicDmgReductionPct: z.number().finite().min(0).max(100).optional(),
  nonCritDmgMult: z.number().finite().min(0).max(5).optional(),
  waterTerrainDmgMult: z.number().finite().min(0.1).max(10).optional(),
  bleedBonusDmgPct: z.number().finite().min(0).max(500).optional(),
  fullHpBonusDmgPct: z.number().finite().min(0).max(500).optional(),
  defenseScaling: z.number().finite().min(0).max(10).optional(),
  speedScaling: z.number().finite().min(0).max(10).optional(),
  debuffBonus: z.number().finite().min(0).max(500).optional(),
  magicHitStackAtkPct: z.number().finite().min(0).max(100).optional(),
  lowHpDoubleCrit: z.boolean().optional(),
  fireInstantKillExplode: z.boolean().optional(),
  deathExplodeTargetHpPct: z.number().finite().min(0).max(100).optional(),
  assistNearbyOnAggro: z.boolean().optional(),
  assistNearbyOnDeath: z.boolean().optional(),
  regenIfNotKilledSec: z.number().finite().min(5).max(3600).optional(),
  critCheckRegenBar: z.object({
    intervalSec: z.number().finite().min(5).max(600),
    windowSec: z.number().finite().min(5).max(300)
  }).optional(),
  pullFleeingTarget: z.boolean().optional(),
  counterPoisonChance: z.number().finite().min(0).max(100).optional(),
  rushParalyzedTarget: z.boolean().optional(),
  poisonCombustion: z.object({
    hpBelowPct: z.number().finite().min(1).max(100),
    durationMs: z.number().finite().min(1000).max(120000),
    mult: z.number().finite().min(1).max(10)
  }).optional(),
  multiTargetDeathDoubleDmg: z.boolean().optional(),
  cloneMechanic: z.object({
    splitHp: z.boolean().optional(),
    wrongCloneHeals: z.boolean().optional()
  }).optional(),
  phaseBars: z.number().int().min(1).max(3).optional(),
  secretSkipToLastBarIfMapCleared: z.boolean().optional(),
  ignoreDodge: z.boolean().optional(),
  sequentialCycle: z.object({
    intervalMs: z.number().finite().min(1000).max(60000),
    steps: z.array(z.object({
      chance: z.number().finite().min(0).max(1).optional(),
      actions: z.array(MonsterActionSchema).min(1).max(6)
    })).min(1).max(10)
  }).optional(),
  rules: z.array(MonsterRuleSchema).max(15).optional()
}).passthrough();

// 1.2: Schema para shop_items de NPCs
export const ShopItemsSchema = z.array(z.object({
  item_id: z.string().min(1).max(80).optional(),
  itemId: z.string().min(1).max(80).optional(),
  id: z.string().min(1).max(80).optional(),
  name: z.string().max(120).optional(),
  desc: z.string().max(500).optional(),
  price: z.number().finite().min(0).max(10000000),
  required_level: z.number().int().min(1).max(99).optional(),
  stock: z.number().int().min(-1).max(99999).optional()
}).refine((o) => Boolean(o.item_id || o.itemId || o.id), {
  message: "Cada item da loja precisa de item_id."
})).max(80);

// 1.2: Schema para dialogue_data de NPCs (suporta diálogos, missões, loja, leilão, portais e empréstimos)
const DialogueOptionSchema = z.object({
  label: z.string().max(140).optional(),
  text: z.string().max(140).optional(),
  action: z.enum([
    "next", "goto_page", "page", "close", "shop", "open_shop", "open_npc_shop",
    "quest", "accept_quest", "turn_in_quest", "teleport", "portal_hub", "wild_hunt_boss",
    "heal", "set_switch", "open_market", "open_mail", "loan_request",
    "roche_daily", "ves_daily", "ves_coliseum",
    "gaunter_meta", "gaunter_riddle", "gaunter_cards", "gaunter_quest",
    "barao_world_boss",
    "arminho_heal", "arminho_collect",
    "crach_train", "crach_claim", "crach_drakkar", "open_drakkar_lobby"
  ]).optional(),
  target: z.string().max(80).optional(),
  targetPage: z.string().max(80).optional(),
  nextPage: z.union([z.number().int().min(0).max(80), z.string().max(80)]).optional(),
  switchId: z.number().int().min(1).max(100).optional(),
  switchValue: z.boolean().optional(),
  questId: z.string().max(80).optional(),
  mapId: z.string().max(80).optional(),
  minLevel: z.number().int().min(1).max(99).optional(),
  maxLevel: z.number().int().min(1).max(99).optional(),
  loanEnabled: z.boolean().optional(),
  loanMaxAmount: z.number().finite().min(0).max(1000000).optional()
}).passthrough();

const DialoguePageSchema = z.object({
  id: z.string().max(80).optional(),
  title: z.string().max(120).optional(),
  avatar: z.string().max(300).optional(),
  text: z.string().max(2500).optional(),
  greeting: z.string().max(2500).optional(),
  speaker: z.string().max(100).optional(),
  conditions: BoundedRecord.optional(),
  options: z.array(DialogueOptionSchema).max(20).optional()
});

export const DialogueDataSchema = z.union([
  z.array(DialoguePageSchema).max(60),
  z.object({
    greeting: z.string().max(2500).optional(),
    pages: z.array(DialoguePageSchema).max(60).optional(),
    options: z.array(DialogueOptionSchema).max(20).optional(),
    loanConfig: BoundedRecord.optional()
  }).passthrough()
]);

// 1.2: Schema para eventos No-Code (whitelisted actions)
const ALLOWED_EVENT_ACTION_CODES = new Set([
  "SHOW_TEXT", "show_text", "show_dialog",
  "CONTROL_SWITCHES", "set_switch", "CONTROL_VARIABLES", "set_variable",
  "CHANGE_GOLD", "give_gold", "take_gold", "give_reward",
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
  type: z.string().max(60).optional(),
  name: z.string().max(120).optional(),
  speaker: z.string().max(120).optional(),
  text: z.string().max(1500).optional(),
  switchId: z.coerce.number().int().min(1).max(100).optional(),
  variableId: z.coerce.number().int().min(1).max(100).optional(),
  scope: z.enum(["player", "global"]).optional(),
  value: JsonScalar.optional(),
  amount: z.coerce.number().finite().min(-1000000).max(1000000).optional(),
  gold: z.coerce.number().finite().min(0).max(1000000).optional(),
  exp: z.coerce.number().finite().min(0).max(1000000).optional(),
  itemId: z.string().max(80).optional(),
  qty: z.coerce.number().int().min(1).max(999).optional(),
  mapId: z.string().max(80).optional(),
  x: z.coerce.number().finite().optional(),
  y: z.coerce.number().finite().optional(),
  monsterId: z.string().max(80).optional(),
  animKey: z.string().max(80).optional()
}).refine((a) => {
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
  graphic: z.string().max(120).nullable().optional(),
  trigger: z.union([z.number().int().min(0).max(10), z.string().max(40)]).optional(),
  triggerTypeNum: z.number().int().min(0).max(10).optional(),
  confirmText: z.string().max(240).optional(),
  confirmTitle: z.string().max(120).optional(),
  scheduleTime: z.string().regex(/^\d{2}:\d{2}$/).optional().or(z.literal("")),
  conditions: z.array(BoundedRecord).max(15).optional(),
  thenActions: z.array(EventActionSchema).max(25).optional(),
  elseActions: z.array(EventActionSchema).max(25).optional(),
  actions: z.array(EventActionSchema).max(25).optional(),
  pages: z.array(z.object({
    conditions: BoundedRecord.optional(),
    trigger: z.union([z.number().int().min(0).max(10), z.string().max(40)]).optional(),
    graphic: z.string().max(120).nullable().optional(),
    commands: z.array(EventActionSchema).max(30).optional()
  })).max(15).optional()
});

const MapLayerArraySchema = z.array(z.number().int().min(-1).max(100000)).max(250000);

// 1.2: Schema para dados de mapa (draft_data / published_data) totalmente tipado
export const MapDataSchema = z.object({
  id: z.string().max(100).optional(),
  name: z.string().max(120).optional(),
  width: z.number().finite().min(1).max(10000).optional(),
  height: z.number().finite().min(1).max(10000).optional(),
  pixelWidth: z.number().finite().min(1).max(20000).optional(),
  pixelHeight: z.number().finite().min(1).max(20000).optional(),
  tileSize: z.number().int().min(16).max(128).optional(),
  map_scale: z.number().finite().min(0.25).max(4).optional(),
  filter: z.string().max(80).nullable().optional(),
  ambient: z.string().max(80).nullable().optional(),
  version: z.number().int().min(1).max(100000).optional(),
  bgImage: z.string().max(300).nullable().optional(),
  backgroundImage: z.string().max(300).nullable().optional(),
  overlayImage: z.string().max(300).nullable().optional(),
  image_version: z.union([z.number().finite(), z.string().max(40)]).optional(),
  bgm: z.string().max(300).nullable().optional(),
  playerSpawn: z.object({
    x: z.number().finite().min(0).max(20000),
    y: z.number().finite().min(0).max(20000),
    tileX: z.number().finite().optional(),
    tileY: z.number().finite().optional()
  }).optional(),
  spawn: z.object({
    x: z.number().finite().min(0).max(20000),
    y: z.number().finite().min(0).max(20000),
    tileX: z.number().finite().optional(),
    tileY: z.number().finite().optional()
  }).optional(),
  events: z.array(MapEventSchema).max(200).optional(),
  spawns: z.array(BoundedRecord).max(300).optional(),
  collisions: z.array(BoundedRecord).max(1000).optional(),
  safeZones: z.array(z.object({
    id: z.string().max(80).optional(),
    name: z.string().max(80).optional(),
    x: z.number().finite().min(0).max(20000),
    y: z.number().finite().min(0).max(20000),
    width: z.number().finite().gt(0).max(20000),
    height: z.number().finite().gt(0).max(20000)
  }).passthrough()).max(2000).optional(),
  respawnZones: z.array(BoundedRecord).max(2000).optional(),
  chestZones: z.array(BoundedRecord).max(2000).optional(),
  huntSpawnTiles: z.array(z.object({ x: z.number().int().min(0).max(500), y: z.number().int().min(0).max(500) }).passthrough()).max(5000).optional(),
  isHuntEventMap: z.boolean().optional(),
  isInstanceTemplate: z.boolean().optional(),
  bossSpawnPoint: z.object({
    x: z.number().finite().min(0).max(20000),
    y: z.number().finite().min(0).max(20000),
    tileX: z.number().int().min(0).max(500).optional(),
    tileY: z.number().int().min(0).max(500).optional()
  }).passthrough().optional().nullable(),
  fishingSpots: z.array(BoundedRecord).max(300).optional(),
  miningNodes: z.array(BoundedRecord).max(300).optional(),
  layers: z.object({
    ground: MapLayerArraySchema.optional(),
    decor: MapLayerArraySchema.optional(),
    over: MapLayerArraySchema.optional(),
    collision: MapLayerArraySchema.optional()
  }).optional()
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
// Fase 1.5/1.6 (Itens D & F): Schemas Zod estritos com limites numéricos (sem tipos livres)
// ============================================================================
export const SafeIdParamSchema = z.string().trim().min(1).max(120).regex(/^[a-zA-Z0-9_.:-]+$/, "ID contém caracteres não permitidos.");

export const MonsterPayloadSchema = z.object({
  id: z.string().max(100).optional(),
  code: z.string().max(80).optional(),
  name: z.string().min(1).max(120),
  type: z.string().max(60).nullable().optional(),
  max_hp: numPos(5000000),
  attack_power: numNonNeg(500000),
  defense: numNonNeg(500000),
  magic_attack: numNonNeg(500000).optional(),
  magic_defense: numNonNeg(500000).optional(),
  crit_resistance: numNonNeg(100).optional(),
  debuff_resistance: numNonNeg(100).optional(),
  move_speed: numNonNeg(1000),
  aggro_radius: numNonNeg(2000).optional(),
  attack_range: numNonNeg(1000).optional(),
  attack_cooldown_ms: numNonNeg(60000).optional(),
  exp_reward: numNonNeg(5000000).optional(),
  sprite_key: z.string().max(100).nullable().optional(),
  behavior: z.string().max(40).nullable().optional(),
  scale: z.coerce.number().finite().min(0.05).max(10).optional(),
  is_boss: z.union([z.boolean(), z.coerce.number().int().min(0).max(1)]).optional(),
  icon_url: z.string().max(300).nullable().optional(),
  skills: z.union([z.string().max(4000), z.array(z.string().max(80)).max(20), z.record(z.string(), z.any())]).nullable().optional(),
  level: intRange(1, 300).optional(),
  respawn_sec: numNonNeg(86400).optional(),
  debuff_type: z.string().max(60).nullable().optional(),
  debuff_chance: numNonNeg(100).optional(),
  debuff_duration: numNonNeg(3600).optional(),
  special_behaviors: z.union([z.string().max(64 * 1024), SpecialBehaviorsSchema]).nullable().optional()
});

export const NpcPayloadSchema = z.object({
  id: z.string().max(100).optional(),
  name: z.string().min(1).max(120),
  title: z.string().max(120).nullable().optional(),
  sprite: z.string().min(1).max(100),
  scale: z.coerce.number().finite().gt(0).max(10).optional(),
  facing: z.enum(["up", "down", "left", "right"]).optional(),
  avatar_url: z.string().max(300).nullable().optional(),
  map_id: z.string().max(100).optional(),
  x: z.coerce.number().finite().min(0).max(20000).optional(),
  y: z.coerce.number().finite().min(0).max(20000).optional(),
  interaction_radius: numPos(1000).optional(),
  is_active: z.union([z.boolean(), z.coerce.number().int().min(0).max(1)]).optional(),
  has_collision: z.union([z.boolean(), z.coerce.number().int().min(0).max(1)]).optional(),
  role_type: z.string().max(40).optional(),
  behavior: z.string().max(40).optional(),
  dialogue_data: z.union([z.string().max(128 * 1024), DialogueDataSchema]).nullable().optional(),
  shop_items: z.union([z.string().max(64 * 1024), ShopItemsSchema]).nullable().optional(),
  quest_ids: z.union([z.string().max(4000), z.array(z.string().max(80)).max(50)]).nullable().optional()
});

export const ItemPayloadSchema = z.object({
  id: z.string().max(100).optional(),
  code: z.string().min(1).max(80),
  name: z.string().min(1).max(120),
  type: z.string().min(1).max(60),
  description: z.string().max(1500).nullable().optional(),
  value: numNonNeg(10000000).optional(),
  stat_bonus: z.union([z.string().max(4000), BoundedRecord]).nullable().optional(),
  icon: z.string().max(120).nullable().optional(),
  rarity: z.string().max(40).optional(),
  equip_slot: z.string().max(40).nullable().optional(),
  status: z.enum(["active", "unimplemented"]).optional(),
  use_effect: z.union([z.string().max(16384), UseEffectSchema]).nullable().optional(),
  max_stack: intRange(1, 10000000).optional(),
  tradeable: z.union([z.boolean(), z.coerce.number().int().min(0).max(1)]).optional(),
  icon_url: z.string().max(300).nullable().optional(),
  allowed_heroes: z.string().max(500).nullable().optional()
});

export const SkillPayloadSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  description: z.string().max(1500).nullable().optional(),
  hero_id: z.string().max(60).nullable().optional(),
  key_slot: intRange(1, 12).optional(),
  type: z.string().max(40).nullable().optional(),
  energy_cost: numNonNeg(10000).optional(),
  cooldown_ms: numNonNeg(300000).optional(),
  damage_base: numNonNeg(100000).optional(),
  damage_multiplier: numNonNeg(100).optional(),
  animation_id: z.string().max(100).nullable().optional(),
  animation_key: z.string().max(100).nullable().optional(),
  icon_url: z.string().max(300).nullable().optional(),
  required_level: intRange(1, 300).optional(),
  range: numNonNeg(2000).optional(),
  range_px: numNonNeg(2000).optional(),
  aoe_radius: numNonNeg(2000).optional(),
  formula: z.string().max(200).nullable().optional(),
  damage_formula: z.string().max(200).nullable().optional(),
  scaling_stat: z.string().max(40).nullable().optional(),
  effect_type: z.string().max(60).nullable().optional(),
  effect_chance: numNonNeg(100).optional(),
  effect_duration_ms: numNonNeg(600000).optional(),
  duration_ms: numNonNeg(600000).optional(),
  state_id: z.string().max(80).nullable().optional(),
  vfx_config: z.union([z.string().max(4000), z.record(z.string(), z.any())]).nullable().optional()
}).passthrough();

export const LootTablePayloadSchema = z.object({
  id: z.string().max(100).optional(),
  monster_id: z.string().min(1).max(100),
  item_id: z.string().min(1).max(100),
  drop_chance_percent: z.coerce.number().finite().min(0).max(100),
  min_quantity: intRange(1, 1000000).optional(),
  max_quantity: intRange(1, 1000000).optional()
});

export const WorldBossPayloadSchema = z.object({
  id: z.string().max(100).optional(),
  monster_id: z.string().min(1).max(100),
  map_id: z.string().min(1).max(100),
  x: z.coerce.number().finite().min(0).max(20000),
  y: z.coerce.number().finite().min(0).max(20000),
  interval_min: intRange(1, 10080).optional(),
  duration_min: intRange(1, 1440).optional(),
  announce_text: z.string().max(300).nullable().optional(),
  reward_gold: numNonNeg(10000000).optional(),
  reward_item_id: z.string().max(100).nullable().optional(),
  enabled: z.union([z.boolean(), z.coerce.number().int().min(0).max(1)]).optional()
});

export const HuntEventConfigSchema = z.object({
  enabled: z.union([z.boolean(), z.coerce.number().int().min(0).max(1)]),
  schedule_hours: z.string().max(120).refine(
    (val) => {
      const clean = String(val || "").trim();
      if (!clean) return true;
      return clean.split(",").every((t) => /^\d{2}:\d{2}$/.test(t.trim()));
    },
    { message: "schedule_hours deve conter horários HH:MM separados por vírgula (ex: 12:00,21:00)." }
  ),
  min_level: intRange(1, 150),
  normal_count: intRange(1, 40),
  miniboss_count: intRange(0, 12),
  lobby_seconds: intRange(0, 180),
  duration_seconds: intRange(30, 600).optional()
});

export const HeroPayloadSchema = z.object({
  id: z.string().max(100).optional(),
  name: z.string().min(1).max(120),
  title: z.string().max(120).optional(),
  archetype: z.string().max(120).optional(),
  description: z.string().max(1500).optional(),
  sprite_key: z.string().max(100).optional(),
  portrait_url: z.string().max(300).nullable().optional(),
  sprite_url: z.string().max(300).nullable().optional(),
  base_hp: numPos(1000000).optional(),
  base_energy: numNonNeg(1000000).optional(),
  base_attack: numNonNeg(100000).optional(),
  base_defense: numNonNeg(100000).optional(),
  base_speed: numPos(1000).optional(),
  move_speed: numPos(1000).optional(),
  attack_speed_ms: numPos(10000).optional(),
  magic_attack: numNonNeg(100000).optional(),
  magic_defense: numNonNeg(100000).optional(),
  debuff_resistance: numNonNeg(100).optional(),
  crit_resistance: numNonNeg(100).optional(),
  subclass: z.string().max(100).optional(),
  exp_curve: z.union([z.string().max(4000), BoundedRecord]).nullable().optional(),
  stat_curves: z.union([z.string().max(32000), z.record(z.string().max(60), BoundedRecord)]).nullable().optional(),
  initial_equipment: z.union([z.string().max(4000), BoundedRecord]).nullable().optional(),
  equip_restrictions: z.string().max(500).nullable().optional()
});

export const AnimationPayloadSchema = z.object({
  id: z.string().max(100).optional(),
  name: z.string().min(1).max(120).optional(),
  sheet_url: z.string().max(300).optional(),
  cell_w: intRange(8, 1024).optional(),
  cell_h: intRange(8, 1024).optional(),
  columns: intRange(1, 64).optional(),
  frame_count: intRange(1, 256).optional(),
  fps: intRange(1, 120).optional(),
  blend: z.string().max(40).optional(),
  anchor: z.string().max(40).optional(),
  tint: z.string().max(20).optional(),
  scale: z.coerce.number().finite().gt(0).max(10).optional(),
  range_px: numNonNeg(2000).optional(),
  origin: z.string().max(40).optional(),
  offset_x: z.coerce.number().finite().min(-1000).max(1000).optional(),
  offset_y: z.coerce.number().finite().min(-1000).max(1000).optional(),
  weapon_style: z.string().max(40).optional(),
  rotation: z.coerce.number().finite().min(-360).max(360).optional(),
  auto_rotate_to_target: z.union([z.boolean(), z.coerce.number().int().min(0).max(1)]).optional()
});

export const QuestPayloadSchema = z.object({
  id: z.string().max(100).optional(),
  category: z.string().max(40).optional(),
  title: z.string().min(1).max(160),
  level_req: z.string().max(40).optional(),
  description: z.string().min(1).max(2000),
  lore: z.string().max(4000).nullable().optional(),
  target_type: z.string().max(80).nullable().optional(),
  target_count: intRange(1, 10000).optional(),
  reward_gold: numNonNeg(10000000).optional(),
  reward_exp: numNonNeg(10000000).optional(),
  reward_item_id: z.string().max(100).nullable().optional(),
  map_id: z.string().max(100).optional(),
  status: z.string().max(40).optional()
});

export const BestiaryPayloadSchema = z.object({
  id: z.string().max(100).optional(),
  name: z.string().min(1).max(120),
  category: z.string().min(1).max(80),
  danger: z.string().max(60).nullable().optional(),
  icon: z.string().max(300).nullable().optional(),
  sprite: z.string().max(120).nullable().optional(),
  quote: z.string().max(500).nullable().optional(),
  lore: z.string().max(4000).nullable().optional(),
  weaknesses: z.union([
    z.string().max(4000),
    z.array(z.union([
      z.string().max(120),
      z.object({ name: z.string().max(120), icon: z.string().max(300).optional() })
    ])).max(15)
  ]).nullable().optional()
});

export const PatchNotePayloadSchema = z.object({
  id: z.string().max(100).optional(),
  version: z.string().min(1).max(40),
  title: z.string().min(1).max(160),
  body: z.string().min(1).max(10000),
  published: z.union([z.boolean(), z.coerce.number().int().min(0).max(1)]).optional()
});

export const SwitchPayloadSchema = z.object({
  name: z.string().max(120).optional(),
  value: z.union([z.boolean(), z.coerce.number().int().min(0).max(1)]).optional()
});

export const VariablePayloadSchema = z.object({
  name: z.string().max(120).optional(),
  value: z.coerce.number().finite().min(-1e9).max(1e9).optional()
});

export const MapCreatePayloadSchema = z.object({
  id: z.string().max(100).optional(),
  name: z.string().min(1).max(120),
  width: numPos(20000).optional(),
  height: numPos(20000).optional(),
  ambient_theme: z.string().max(80).optional(),
  map_scale: z.coerce.number().finite().gt(0).max(4).optional(),
  draft_data: z.union([z.string().max(4 * 1024 * 1024), MapDataSchema]).optional(),
  data: z.union([z.string().max(4 * 1024 * 1024), MapDataSchema]).optional()
});

export const MapBgmPayloadSchema = z.object({
  bgm_url: z.string().max(300).nullable().optional()
});

export const ResetPasswordAdminSchema = z.object({
  new_password: z.string().trim().min(4).max(128)
}).strict();

export const AiPromptPayloadSchema = z.object({
  prompt: z.string().max(2000).optional(),
  description: z.string().max(2000).optional(),
  name: z.string().max(120).optional(),
  role_type: z.string().max(60).optional(),
  theme: z.string().max(80).optional(),
  width: intRange(10, 200).optional(),
  height: intRange(10, 200).optional(),
  mapId: z.string().max(100).optional(),
  monsterName: z.string().max(120).optional(),
  itemName: z.string().max(120).optional()
});

export const TilesetFlagsPayloadSchema = z.object({
  flags: z.union([z.array(z.number().int()).max(20000), BoundedRecord, z.string().max(256 * 1024)]).optional(),
  passability: z.union([z.array(z.number().int()).max(20000), z.string().max(256 * 1024)]).optional(),
  overhead: z.union([z.array(z.number().int()).max(20000), z.string().max(256 * 1024)]).optional()
});

export const AiPresetApplySchema = z.object({
  monsterId: z.string().min(1).max(100).optional(),
  monster_id: z.string().min(1).max(100).optional(),
  presetId: z.string().min(1).max(100).optional(),
  preset_id: z.string().min(1).max(100).optional()
});

export const AnimationCloneSchema = z.object({
  sourceId: z.string().min(1).max(100).optional(),
  id: z.string().min(1).max(100).optional(),
  newName: z.string().max(120).optional()
});

// Correção Final (Item 1): Schemas estritos (0 passthrough, 0 z.any) para as 7+ rotas POST/PUT novas do /api/admin
export const GmActionPayloadSchema = z.object({
  command: z.enum(["teleport", "heal", "give_gold", "give_item", "spawn_monster", "god", "invis", "kick", "announce"]),
  params: z.object({
    target: z.string().max(120).optional(),
    mapId: z.string().max(100).optional(),
    x: z.coerce.number().finite().min(0).max(20000).optional(),
    y: z.coerce.number().finite().min(0).max(20000).optional(),
    amount: z.coerce.number().finite().min(-1000000).max(1000000).optional(),
    itemId: z.string().max(100).optional(),
    qty: intRange(1, 999).optional(),
    monsterId: z.string().max(100).optional(),
    enabled: z.boolean().optional(),
    reason: z.string().max(200).optional(),
    message: z.string().max(300).optional()
  }).strict().optional()
}).strict();

export const AiDraftPayloadSchema = z.object({
  targetType: z.enum(["monster", "npc", "item", "status_effect", "event"]),
  prompt: z.string().trim().min(3).max(2000)
}).strict();

export const AiApplyPayloadSchema = z.object({
  draftId: z.string().trim().min(1).max(120)
}).strict();

export const AiUndoPayloadSchema = z.object({
  undoId: z.string().trim().min(1).max(120)
}).strict();

export const StatusEffectPayloadSchema = z.object({
  id: z.string().trim().min(1).max(80).regex(/^[a-z0-9_]+$/i, "ID deve conter apenas letras, números e _"),
  name: z.string().trim().min(1).max(80),
  type: z.enum(["buff", "debuff", "dot", "cc"]).optional(),
  icon: z.string().max(16).optional(),
  duration_ms: intRange(500, 600000).optional(),
  tick_ms: intRange(0, 60000).nullable().optional(),
  dot_damage: numNonNeg(10000).optional(),
  hot_heal: numNonNeg(10000).optional(),
  defense_flat: z.coerce.number().finite().min(-500).max(500).optional(),
  defense_mult: z.coerce.number().finite().min(0).max(5).optional(),
  attack_mult: z.coerce.number().finite().min(0).max(5).optional(),
  speed_mult: z.coerce.number().finite().min(0).max(3).optional(),
  shield_reflect: z.coerce.number().finite().min(0).max(2).optional(),
  blocks_action: z.union([z.boolean(), intRange(0, 1)]).optional(),
  blocks_move: z.union([z.boolean(), intRange(0, 1)]).optional(),
  blocks_attack: z.union([z.boolean(), intRange(0, 1)]).optional(),
  blocks_skill: z.union([z.boolean(), intRange(0, 1)]).optional(),
  stackable: z.union([z.boolean(), intRange(0, 1)]).optional(),
  category: z.enum(["buff", "debuff", "dot", "cc"]).optional(),
  default_duration_ms: intRange(500, 600000).optional(),
  tick_interval_ms: intRange(0, 60000).nullable().optional(),
  potency_pct: z.coerce.number().finite().min(0).max(500).optional(),
  icon_url: z.string().max(200).optional(),
  tint_color: z.string().max(24).optional(),
  chat_message: z.string().max(200).optional(),
  description: z.string().max(400).optional()
}).strict().superRefine((val, ctx) => {
  const isPeriodic = val.type === "dot" || Number(val.dot_damage || 0) > 0 || Number(val.hot_heal || 0) > 0;
  if (isPeriodic && val.tick_ms !== undefined && val.tick_ms !== null && Number(val.tick_ms) < 250) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["tick_ms"],
      message: "Estados periódicos (DoT/HoT) exigem tick_ms >= 250."
    });
  }
});

export const GameEventPayloadSchema = z.object({
  id: z.string().trim().max(100).optional(),
  name: z.string().trim().min(1).max(120),
  type: z.enum(["exp_boost", "drop_boost", "gold_boost", "invasion", "custom"]).optional(),
  multiplier: z.coerce.number().finite().min(0.1).max(20).optional(),
  starts_at: z.string().max(60).nullable().optional(),
  ends_at: z.string().max(60).nullable().optional(),
  message: z.string().max(300).optional(),
  enabled: z.union([z.boolean(), intRange(0, 1)]).optional()
}).strict();

export const HeroSkillsBatchSchema = z.object({
  skills: z.array(SkillPayloadSchema.extend({
    id: z.string().max(120).optional(),
    slot: intRange(1, 12).optional()
  })).min(1).max(20)
}).strict();

export const MapUpdatePayloadSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  width: numPos(20000).optional(),
  height: numPos(20000).optional(),
  spawn_x: numNonNeg(20000).optional(),
  spawn_y: numNonNeg(20000).optional(),
  ambient_theme: z.string().max(80).optional(),
  map_scale: z.coerce.number().finite().gt(0).max(4).optional(),
  tileset: z.string().max(120).optional(),
  bgm_url: z.string().max(300).nullable().optional(),
  is_test_only: z.union([z.boolean(), intRange(0, 1)]).optional(),
  draft_data: z.union([z.string().max(4 * 1024 * 1024), MapDataSchema]).optional(),
  data: z.union([z.string().max(4 * 1024 * 1024), MapDataSchema]).optional()
}).strict();

export const GameSettingPayloadSchema = z.object({
  key: z.enum([
    "combat_log_seconds",
    "start_map",
    "market_listing_fee_pct",
    "party_hp_scaling_enabled",
    "party_hp_scaling_per_player",
    "base_speed_scale",
    "monster_max_leash_px"
  ]),
  value: z.union([z.string().max(120), z.number().finite(), z.boolean()])
}).strict().refine((data) => {
  const v = Number(data.value);
  if (data.key === "market_listing_fee_pct") return Number.isFinite(v) && v >= 0 && v <= 100;
  if (data.key === "combat_log_seconds") return Number.isFinite(v) && v >= 0 && v <= 120;
  if (data.key === "party_hp_scaling_per_player") return Number.isFinite(v) && v >= 0 && v <= 2;
  if (data.key === "base_speed_scale") return Number.isFinite(v) && v >= 0.1 && v <= 5;
  if (data.key === "monster_max_leash_px") return Number.isFinite(v) && v >= 64 && v <= 5000;
  return true;
}, { message: "Valor de configuração fora da faixa permitida." });

export const MapUploadHdSchema = z.object({
  filename: z.string().trim().min(1).max(200),
  base64Data: z.string().min(32).max(22_000_000),
  mapId: z.string().trim().min(1).max(64).optional(),
  mapName: z.string().trim().min(1).max(80).optional()
}).strict();

export const MapPatchImageSchema = z.object({
  base64Data: z.string().min(32).max(28_000_000)
}).strict();

export const VipPicpayReviewSchema = z.object({
  requestId: z.string().trim().min(1).max(120),
  action: z.enum(["approve", "reject"]),
  days: z.coerce.number().int().min(1).max(365).optional()
}).passthrough();

export const VipAccountAdjustSchema = z.object({
  accountId: z.string().trim().min(1).max(120),
  addVipDays: z.coerce.number().int().min(0).max(3650).optional(),
  removeVipDays: z.coerce.number().int().min(0).max(3650).optional(),
  clearVip: z.boolean().optional(),
  addFlorins: z.coerce.number().int().min(0).max(1_000_000).optional(),
  removeFlorins: z.coerce.number().int().min(0).max(1_000_000).optional()
}).passthrough();

export const VipVoucherCreateSchema = z.object({
  days: z.coerce.number().int().min(1).max(365).optional()
}).passthrough();
