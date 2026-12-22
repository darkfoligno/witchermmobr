import { HEROES_DATA } from "./data/heroes.js";
import { CONFIG } from "../config/config.js";
import { PersistenceManager } from "../db/persistence.js";
import { gameData, STATUS_ALIASES } from "./GameData.js";
import { rpgMakerNextLevelExp, calculateHeroBaseStats, HERO_EXP_PROFILES } from "./rpgMakerCurves.js";

const ENERGY_ROLE_MAP = {
  tank: {
    heroes: new Set(["eskel", "letho", "zoltan", "cerys", "saskia"]),
    combatRegenPct: 0.04,
    onHitTakenPct: 0.015,
    onHitTakenCapPctPerSec: 0.04,
    onBasicHitPct: 0,
    costMult: 1.0,
    healShieldCostMult: 1.0
  },
  dps_melee: {
    heroes: new Set(["geralt", "olgierd", "hjalmar", "ciri", "dettlaff", "syanna", "morkvarg", "lambert", "vlodimir", "dijkstra", "iorveth"]),
    combatRegenPct: 0.03,
    onHitTakenPct: 0,
    onHitTakenCapPctPerSec: 0,
    onBasicHitPct: 0.025,
    costMult: 1.0,
    healShieldCostMult: 1.0
  },
  mage: {
    heroes: new Set(["filippa", "fringilla", "yennefer", "keira", "triss", "vivienne"]),
    combatRegenPct: 0.05,
    onHitTakenPct: 0,
    onHitTakenCapPctPerSec: 0,
    onBasicHitPct: 0.015,
    costMult: 1.1,
    healShieldCostMult: 1.1
  },
  support: {
    heroes: new Set(["shani", "priscilla", "dandelion", "regis"]),
    combatRegenPct: 0.04,
    onHitTakenPct: 0,
    onHitTakenCapPctPerSec: 0,
    onBasicHitPct: 0.02,
    costMult: 1.0,
    healShieldCostMult: 0.9
  }
};

export function getHeroEnergyRole(heroId) {
  const hid = String(heroId || "").toLowerCase();
  for (const cfg of Object.values(ENERGY_ROLE_MAP)) {
    if (cfg.heroes.has(hid)) return cfg;
  }
  return ENERGY_ROLE_MAP.dps_melee;
}
import { getHeroStanceConfig } from "./data/HeroStances.js";

export const HERO_BASE_DODGE = {
  ciri: 18, syanna: 16, vlodimir: 14, dettlaff: 12,
  dandelion: 10, priscilla: 10, regis: 10,
  geralt: 8, lambert: 8, olgierd: 8, morkvarg: 7, cerys: 6, shani: 6,
  keira: 5, triss: 5, fringilla: 5, filippa: 4, yennefer: 4, dijkstra: 4,
  eskel: 3, hjalmar: 3, zoltan: 2, letho: 0,
  saskia: 6, vivienne: 18, iorveth: 20
};

const PLAYER_DEBUFF_KEYS = new Set([
  "slow", "bleed", "deep_bleed", "poison", "acid_poison", "corrosion", "burn", "weaken", "vulnerability",
  "armor_shred", "magic_shred", "def_down", "atk_down", "weakness", "curse", "exhaustion",
  "blind", "fear", "silence", "root", "stun", "freeze", "knockdown",
  "antiheal", "necro_antiheal", "sleep", "paralyze", "confusion", "confusion_slow", "disorientation",
  "hypnosis", "slippery", "cursed_pact", "fracture", "manticore_poison", "time_stop", "perchta_mark", "incurable_cut",
  "charm_ally_attack"
]);

const PERSISTENT_SWITCH_DEBUFFS = new Set([
  "poison", "bleed", "burn", "antiheal", "necro_antiheal"
]);

export class Player {
  constructor({ id, socketId, userId, username, name, heroId, x, y, mapId, hp, energy, level, exp, gold, flags, inventory, preloadedInventory, gameEngine }) {
    this.id = id;
    this.socketId = socketId;
    this.userId = userId;
    this.username = username || name;
    this.name = name;
    this.heroId = heroId;
    this.hero = HEROES_DATA[heroId] || HEROES_DATA.geralt;
    this.gameEngine = gameEngine || null;

    this.mapId = mapId || "pomarbranco";
    this.mapEpoch = 1;
    this.isLoadingMap = false;
    this.mapLoadStartedAt = 0;
    this.x = Number(x) || 680;
    this.y = Number(y) || 400;
    this.facing = "down";
    this.isMoving = false;

    // Atributos de Combate Autoritativos
    this.level = level || 1;
    this.exp = exp || 0;
    this.gold = Number.isFinite(Number(gold)) ? Number(gold) : 50;
    this.flags = typeof flags === "string" ? JSON.parse(flags || "{}") : (flags || {});
    this.florins = 0;
    this.vipActive = false;
    this.vipDaysRemaining = 0;
    this.expBoosterExpiresAt = 0;
    this.goldBoosterExpiresAt = 0;
    this.activeSkinId = null;
    this.activeSkinSprite = null;
    this.activeSkinSource = null;

    this.maxHp = this.hero.hp;
    this.hp = hp !== undefined && hp !== null ? Number(hp) : this.maxHp;
    this.maxEnergy = this.hero.energy;
    this.energy = energy !== undefined && energy !== null ? Number(energy) : this.maxEnergy;

    this.attack = this.hero.attack || 50;
    this.defense = this.hero.defense || 22;
    this.physAtk = this.attack;
    this.magicAtk = this.hero.magicAtk || 35;
    this.physDef = this.defense;
    this.magicDef = this.hero.magicDef || 18;
    this.moveSpeed = this.hero.moveSpeed || 125;
    this.attackSpeedMs = this.hero.attackSpeedMs || 800;
    this.debuffResistance = this.hero.debuffResistance || 15;
    this.critResistance = this.hero.critResistance || 15;

    // Fonte única de velocidade (game_settings.base_speed_scale -> CONFIG.MOVEMENT.BASE_SPEED_SCALE)
    const configuredScale = Number(gameData.settings?.get("base_speed_scale"));
    this.speedScale = Number.isFinite(configuredScale) && configuredScale > 0
      ? configuredScale
      : (CONFIG.MOVEMENT?.BASE_SPEED_SCALE || 1.1);
    this.baseSpeed = this.moveSpeed * this.speedScale; // ~135 px/s com 1.1

    // Rastreamento de Habilidades, Cooldowns e Efeitos
    this.heroCooldowns = new Map(); // heroId -> Map<slotId, timestamp>
    this.cooldowns = new Map();     // slotId -> timestamp que termina
    this.heroCooldowns.set(this.heroId, this.cooldowns);
    this.buffs = new Map();     // buffName -> { expiresAt, amount, modifier }
    this._ccImmunity = new Map(); // effectType -> expiresAt (2.5s pós-CC)
    this.isMeditating = false;
    this.meditateEndTime = 0;
    this.lastCombatTime = 0;

    // Transformação Temporária em Combate (ex.: Morkvarg Lobisomem, Dettlaff Bestial)
    this.transformedSprite = null;
    this.transformationExpiry = 0;
    this.transformationBonuses = null;

    // Postura / Mecânica Exclusiva do Herói ([Z] - "mode_a" | "mode_b")
    this.activeStance = "mode_a";
    this.lastStanceToggle = 0;

    // Social
    this.partyId = null;
    this.spawnProtectionUntil = 0;
    this.isDead = false;
    this.deathTime = 0;
    this.respawnAt = 0;

    // Inventário em Memória (sincronizado com Turso)
    this.inventory = Array.isArray(preloadedInventory)
      ? preloadedInventory
      : (Array.isArray(inventory) ? inventory : []);
    this._flagsDirty = true;
    this._lastSelfFlagsJson = null;

    // Proteção Anti-Cheat: Rate Limiting e Token Bucket de Distância (Fase 2 - Item 2.5)
    this.lastMoveTime = Date.now();
    this.lastBudgetRefill = Date.now();
    this.moveBudget = this.baseSpeed * 1.2 + 96; // orçamento inicial para absorver rajadas pós-lag
    this.movePacketCount = 0;
    this.skillPacketCount = 0;
    this.rateLimitResetTime = Date.now() + 1000;
    this.lastHeroSwitch = 0;
    this.isCombatLogging = false;
    this.lastActivityAt = Date.now();
    this.timers = new Set();
    this._floorEventCooldowns = new Map();
    this.combatLogTimer = null;

    if (!this.flags || typeof this.flags !== "object") {
      try {
        this.flags = typeof flags === "string" ? JSON.parse(flags || "{}") : (flags || {});
      } catch { this.flags = {}; }
    }
    const maxUnlocked = Number(this.flags.max_unlocked_level || 1);
    if (this.level < maxUnlocked) {
      this.level = maxUnlocked;
    }

    this.recalculateStats();
    if (!Number.isFinite(this.hp) || this.hp <= 0) {
      this.hp = Math.max(1, Math.round(this.maxHp * 0.25));
      this.isDead = false;
    }

    // Fase 2 (Itens 2.1 e 2.3): Dirty-flag e rastreamento de ouro persistido atomicamente
    this._goldPersistedValue = this.gold;
    this._lastSaved = this.getSaveSnapshot();
  }

  getSaveSnapshot() {
    return {
      x: Math.round(this.x),
      y: Math.round(this.y),
      hp: Math.round(this.hp),
      maxHp: Math.round(this.maxHp),
      energy: Math.round(this.energy),
      maxEnergy: Math.round(this.maxEnergy),
      level: this.level,
      exp: this.exp,
      gold: this.gold,
      mapId: this.mapId,
      flags: typeof this.flags === "object" ? JSON.stringify(this.flags) : (this.flags || "{}")
    };
  }

  getDirtyFields(snap = this.getSaveSnapshot()) {
    if (!this._lastSaved) return Object.keys(snap);
    const dirty = [];
    for (const k of Object.keys(snap)) {
      if (snap[k] !== this._lastSaved[k]) {
        dirty.push(k);
      }
    }
    return dirty;
  }

  markDirty(field) {
    if (!this._lastSaved || !field) return;
    const key = field === "experience" ? "exp" : field;
    if (Object.prototype.hasOwnProperty.call(this._lastSaved, key)) {
      this._lastSaved[key] = Symbol("dirty");
    }
  }

  isDirty() {
    return this.getDirtyFields().length > 0;
  }

  markSaved(snap = this.getSaveSnapshot(), savedGold = false, fields = null) {
    if (Array.isArray(fields) && this._lastSaved) {
      for (const f of fields) {
        if (Object.prototype.hasOwnProperty.call(snap, f)) {
          this._lastSaved[f] = snap[f];
        }
      }
    } else {
      this._lastSaved = { ...snap };
    }
    if (savedGold) {
      this._goldPersistedValue = snap.gold;
    }
  }

  /**
   * Atualiza ouro em memória e registra que o SQL atômico já persistiu este saldo (Item 2.1).
   */
  applyGoldAtomic(delta) {
    this.gold = Math.max(0, Number(this.gold || 0) + Number(delta || 0));
    this._goldPersistedValue = this.gold;
    if (this._lastSaved) {
      this._lastSaved.gold = this.gold;
    }
  }

  resetMovementBudget() {
    const now = Date.now();
    this.lastMoveTime = now;
    this.lastBudgetRefill = now;
    this.moveBudget = this.baseSpeed * 1.2 + 96;
    this.movePacketCount = 0;
  }

  switchHero(heroId, charRow) {
    if (this.heroId && this.cooldowns) {
      this.heroCooldowns.set(this.heroId, this.cooldowns);
    }
    this.heroId = heroId;
    this.hero = HEROES_DATA[heroId] || HEROES_DATA.geralt;
    let parsedFlags = {};
    try {
      parsedFlags = typeof charRow.flags === "string" ? JSON.parse(charRow.flags || "{}") : (charRow.flags || {});
    } catch { parsedFlags = {}; }
    this.flags = parsedFlags;
    this._flagsDirty = true;
    const maxUnlocked = Number(this.flags.max_unlocked_level || 1);
    this.level = Math.max(Number(charRow.level || 1), maxUnlocked);
    this.exp = Math.max(0, Number(charRow.experience || 0));
    this.gold = charRow.gold !== undefined && charRow.gold !== null ? Number(charRow.gold) : this.gold;
    this.activeStance = "mode_a";
    if (!this.heroCooldowns.has(heroId)) {
      this.heroCooldowns.set(heroId, new Map());
    }
    this.cooldowns = this.heroCooldowns.get(heroId);
    const now = Date.now();
    for (const [bKey, bVal] of Array.from(this.buffs.entries())) {
      if (!PERSISTENT_SWITCH_DEBUFFS.has(bKey) || (bVal?.expiresAt && bVal.expiresAt <= now)) {
        this.buffs.delete(bKey);
      }
    }
    this.revertTransformation();
    this.invalidatePassivesCache();
    this.recalculateStats();
    const rawHp = charRow.current_hp !== undefined && charRow.current_hp !== null ? Number(charRow.current_hp) : this.maxHp;
    this.hp = (!Number.isFinite(rawHp) || rawHp <= 0)
      ? Math.max(1, Math.round(this.maxHp * 0.25))
      : Math.min(this.maxHp, rawHp);
    this.isDead = false;
    this.energy = charRow.current_energy !== undefined && charRow.current_energy !== null ? Number(charRow.current_energy) : this.maxEnergy;

    this.attackSpeedMs = this.hero.attackSpeedMs || 800;

    this.lastHeroSwitch = now;
    this.spawnProtectionUntil = now + 5000;
    this._goldPersistedValue = this.gold;
    this._lastSaved = this.getSaveSnapshot();
  }

  setStance(stanceKey) {
    this.activeStance = (stanceKey === "mode_b" || stanceKey === "silver" || stanceKey === "strong") ? "mode_b" : "mode_a";
    this.lastStanceToggle = Date.now();
    this.recalculateStats();
  }

  getStanceMods() {
    return getHeroStanceConfig(this.heroId, this.activeStance)?.mods || {};
  }

  cleanseDebuffs() {
    for (const k of PLAYER_DEBUFF_KEYS) {
      this.buffs.delete(k);
    }
  }

  hasAnyDebuff() {
    for (const k of PLAYER_DEBUFF_KEYS) {
      if (this.buffs.has(k)) return true;
    }
    return false;
  }

  increaseSkillCooldowns(seconds = 3, doubleOneSkill = false) {
    const now = Date.now();
    const MAX_CD_MS = 45000;
    if (doubleOneSkill) {
      const slots = [2, 3, 4, 5, 6, 7, 8];
      const pick = String(slots[Math.floor(Math.random() * slots.length)]);
      const curEnd = this.cooldowns.get(pick) || now;
      const rem = Math.max(4000, curEnd - now);
      this.cooldowns.set(pick, now + Math.min(MAX_CD_MS, rem * 2));
      return;
    }
    const addMs = Math.max(1000, Math.round(seconds * 1000));
    for (let s = 2; s <= 8; s++) {
      const key = String(s);
      const curRem = Math.max(0, (this.cooldowns.get(key) || now) - now);
      this.cooldowns.set(key, now + Math.min(MAX_CD_MS, curRem + addMs));
    }
  }

  applyCC(effectType, durationMs = null, extra = {}) {
    const resolved = gameData?.resolveStatusEffect?.(effectType) || { id: effectType, def: null };
    const canonId = resolved.id || effectType;
    const seDef = resolved.def;
    const stanceMods = this.getStanceMods();
    if (stanceMods.ccImmuneLight && ["slow", "root", "knockback"].includes(canonId)) {
      return false;
    }
    if (stanceMods.below35CcImmune && this.maxHp > 0 && (this.hp / this.maxHp) < 0.35 && ["stun", "slow"].includes(canonId)) {
      return false;
    }
    if (canonId === "cleanse") {
      this.manticorePoisonStacks = 0;
      this.manticorePoisonExpiresAt = 0;
      this.cleanseDebuffs();
      return true;
    }
    if (canonId === "dispel") {
      for (const k of Array.from(this.buffs.keys())) {
        const rk = gameData?.resolveStatusEffect?.(k)?.id || k;
        if (!PLAYER_DEBUFF_KEYS.has(k) && !PLAYER_DEBUFF_KEYS.has(rk)) this.buffs.delete(k);
      }
      this.recalculateStats();
      return true;
    }
    if (canonId === "revealed" || canonId === "mark") {
      this.buffs.delete("invisibility");
      this.buffs.delete("stealth");
    }
    if (canonId === "mana_drain") {
      const pct = Math.min(80, Math.max(5, Number(seDef?.potency_pct || 15)));
      this.energy = Math.max(0, Math.round(this.energy - this.maxEnergy * (pct / 100)));
    }
    if (this.buffs.has("cc_immune") || this.buffs.has("invulnerable") || this.buffs.has("aura_imunidade")) {
      const cat = String(seDef?.category || seDef?.type || "").toLowerCase();
      if (PLAYER_DEBUFF_KEYS.has(canonId) || ["debuff", "cc", "dot"].includes(cat)) return false;
    }
    // Retorno Decrescente (DR) em CC forte numa janela de 15s (100% -> 50% -> 25% -> imune)
    const DR_CC_TYPES = new Set(["stun", "sleep", "paralyze", "fear", "freeze", "petrify"]);
    let drMult = 1.0;
    if (DR_CC_TYPES.has(canonId)) {
      const nowDr = Date.now();
      if (!this._ccDrHistory) this._ccDrHistory = new Map();
      const prevDr = this._ccDrHistory.get(canonId);
      const count = (prevDr && nowDr < prevDr.resetAt) ? prevDr.count + 1 : 1;
      if (count >= 4) return false;
      drMult = count === 1 ? 1.0 : (count === 2 ? 0.5 : 0.25);
      this._ccDrHistory.set(canonId, { count, resetAt: nowDr + 15000 });
      if (durationMs !== null) durationMs = Math.max(250, Math.round(Number(durationMs) * drMult));
    }
    const mods = this.getStanceMods();
    if ((canonId === "bleed" || canonId === "poison") && mods.bleedPoisonImmune) return false;
    if (canonId === "knockback" && mods.knockbackImmune) return false;
    const now = Date.now();
    const existing = this.buffs.get(canonId);
    if (extra?.extendMs > 0 && existing?.expiresAt > now) {
      const maxTotalMs = Number(extra.maxTotalMs) || 25000;
      const extendedExp = Math.min(now + maxTotalMs, existing.expiresAt + Number(extra.extendMs));
      const newDurMs = Math.max(Number(existing.durationMs || 0), extendedExp - now);
      this.buffs.set(canonId, { ...existing, expiresAt: extendedExp, durationMs: newDurMs });
      if (this._ccImmunity) this._ccImmunity.set(canonId, extendedExp + 2500);
      this.recalculateStats();
      return true;
    }
    const immuneUntil = this._ccImmunity?.get(canonId) || 0;
    if (now < immuneUntil) return false;
    const baseDur = Number(durationMs || seDef?.default_duration_ms || seDef?.duration_ms || 3500);
    const resPct = Math.min(90, Math.max(0, Number(this.debuffResistance || 0)));
    const isDeb = PLAYER_DEBUFF_KEYS.has(canonId) || ["debuff", "cc", "dot"].includes(String(seDef?.category || seDef?.type || "").toLowerCase());
    const effectiveMs = Math.max(250, Math.round(isDeb ? baseDur * (1 - resPct / 100) : baseDur));
    const newExpiresAt = now + effectiveMs;
    const finalExpiresAt = existing?.expiresAt ? Math.max(existing.expiresAt, newExpiresAt) : newExpiresAt;
    this.buffs.set(canonId, { ...(existing || {}), expiresAt: finalExpiresAt, durationMs: effectiveMs });
    if (isDeb) this._ccImmunity?.set(canonId, finalExpiresAt + 2500);
    this.recalculateStats();

    const chatMsg = (seDef?.chat_message && String(seDef.chat_message).trim()) || null;
    if (chatMsg && this.socketId && this.gameEngine?.io) {
      this._debuffChatAt = this._debuffChatAt || new Map();
      const lastSent = this._debuffChatAt.get(canonId) || 0;
      if (now - lastSent >= 2500) {
        this._debuffChatAt.set(canonId, now);
        this.gameEngine.io.to(this.socketId).emit("system_event", { category: "combat", text: chatMsg });
      }
    }
    return true;
  }

  applyTransformation(spriteKey, durationMs = 15000, bonuses = {}) {
    this.transformedSprite = spriteKey;
    this.transformationExpiry = Date.now() + durationMs;
    this.transformationBonuses = bonuses;
    this.buffs.set("transformation", {
      expiresAt: this.transformationExpiry,
      sprite: spriteKey,
      ...bonuses
    });
  }

  revertTransformation() {
    this.transformedSprite = null;
    this.transformationExpiry = 0;
    this.transformationBonuses = null;
    this.buffs.delete("transformation");
  }

  invalidatePassivesCache() {
    this._equippedPassivesCache = null;
  }

  getEquippedPassives() {
    if (this._equippedPassivesCache) {
      return this._equippedPassivesCache;
    }
    const ids = new Set((this.inventory || []).filter((i) => Number(i.equipped) === 1).map((i) => String(i.item_id || "").toLowerCase()));
    this._equippedPassivesCache = {
      shareExpDjinns: ids.has("amu_djinns"),
      dmgTakenMinus10: ids.has("amu_melitele"),
      cdMinus1s: ids.has("amu_freya"),
      critPlus10: ids.has("amu_grande_sol"),
      expPlus10: ids.has("amu_lebioda"),
      goldPlus10: ids.has("amu_kreve"),
      critTakenMinus10: ids.has("amu_coram_agh_tera"),
      critDmgPlus20NoHeal: ids.has("amu_moiras"),
      blocksHealItems: ids.has("amu_moiras"),
      dagonHitkill1Pct: ids.has("amu_dagon"),
      foxStealth: ids.has("amu_raposa"),
      ursullaCharm: ids.has("amu_ursulla"),
      meliteleSword: ids.has("sw_prata_melitele"),
      tlareg2PctHp: ids.has("sw_silver_tlareg"),
      pvpBonus: ids.has("sw_silver_moonblade") || ids.has("dag_florete_blaviken"),
      bossBonus: ids.has("sw_silver_ami") || ids.has("dag_florete_big_four"),
      fullHpBonus: ids.has("sw_silver_lamina_lunar") || ids.has("dag_adaga_salamandra"),
      aerondight: ids.has("sw_silver_aerondight"),
      bloodsword: ids.has("sw_steel_bloodsword"),
      iris: ids.has("sw_steel_iris"),
      solMaiorReflect: ids.has("arm_sol_maior"),
      ofieriZeroDmg5Pct: ids.has("arm_ofieri"),
      teshamDodgeHeal: ids.has("arm_tesham_mutna"),
      teshamCritHeal: ids.has("bot_tesham_mutna"),
      hasGauntlet: [...ids].some((id) => id.startsWith("gau_"))
    };
    return this._equippedPassivesCache;
  }

  getNaturalBaseStats() {
    const heroClass = gameData?.getHeroClass ? (gameData.getHeroClass(this.heroId) || this.hero) : this.hero;
    return calculateHeroBaseStats(this.level, heroClass);
  }

  recalculateStats() {
    this.invalidatePassivesCache();
    const baseStats = this.getNaturalBaseStats();
    const ofieriOffsets = this.flags?.runa_ofieri_offsets;
    if (ofieriOffsets && typeof ofieriOffsets === "object") {
      const clampOff = (nat, val) => {
        const cap = Math.floor(Math.max(0, Number(nat || 0)) * 0.20);
        return Math.max(-cap, Math.min(cap, Math.trunc(Number(val || 0))));
      };
      baseStats.hp = Math.max(10, baseStats.hp + clampOff(baseStats.hp, ofieriOffsets.hp));
      baseStats.energy = Math.max(10, baseStats.energy + clampOff(baseStats.energy, ofieriOffsets.energy));
      baseStats.physAtk = Math.max(1, baseStats.physAtk + clampOff(baseStats.physAtk, ofieriOffsets.attack));
      baseStats.magicAtk = Math.max(1, baseStats.magicAtk + clampOff(baseStats.magicAtk, ofieriOffsets.magicAtk));
      baseStats.physDef = Math.max(0, baseStats.physDef + clampOff(baseStats.physDef, ofieriOffsets.defense));
      baseStats.magicDef = Math.max(0, baseStats.magicDef + clampOff(baseStats.magicDef, ofieriOffsets.magicDef));
    }

    let bonusAtk = 0;
    let bonusMagicAtk = 0;
    let bonusDef = 0;
    let bonusMagicDef = 0;
    let bonusHp = 0;
    let bonusEnergy = 0;
    let bonusSpeed = 0;
    let bonusResDebuff = 0;
    let bonusResCrit = 0;
    let bonusCritChance = 0;
    let bonusCritDamage = 0;
    let bonusEvasion = 0;
    let bonusHpRegen = 0;
    let bonusEnergyRegen = 0;
    let bonusPhysRes = 0;
    let bonusElemRes = 0;
    let bonusExpPct = 0;
    let bonusInvSlots = 0;

    const isWeaponItem = (it) => {
      const slot = String(it?.equip_slot || "").toLowerCase();
      const t = String(it?.type || "").toLowerCase();
      return t === "weapon" || slot.includes("weapon") || slot.includes("arma") || slot.includes("sword") || slot.includes("espada");
    };

    const seenEquipSlots = new Set();
    let equippedAccCount = 0;
    const resolveSlotGroup = (it) => {
      const raw = String(it?.equipped_slot || it?.equip_slot || "").trim().toLowerCase();
      const t = String(it?.type || "").trim().toLowerCase();
      if (["acessorio", "acessorio_1", "acessorio_2", "acessorio_3", "accessory", "helm", "medallion", "amulet", "trophy", "ring"].includes(raw) || t === "accessory") return "accessory";
      if (["arma_primaria", "mainhand", "weapon", "steel_sword"].includes(raw)) return "weapon_main";
      if (["arma_secundaria", "offhand", "silver_sword"].includes(raw)) return "weapon_off";
      if (["arma_alcance", "ranged", "crossbow"].includes(raw)) return "weapon_ranged";
      if (["vestimenta", "armor"].includes(raw) || t === "armor") return "armor";
      if (["luvas", "gloves"].includes(raw) || t === "gloves") return "gloves";
      if (["botas", "boots"].includes(raw) || t === "boots") return "boots";
      if (raw === "weapon_any" || t === "weapon") return seenEquipSlots.has("weapon_main") ? "weapon_off" : "weapon_main";
      return raw || "misc";
    };

    const parseStatBonus = (it) => {
      const tpl = gameData?.items?.get?.(it?.item_id);
      let v = tpl?.stat_bonus ?? tpl?.stats_bonus ?? it?.stat_bonus ?? it?.stats_bonus;
      if (!v) return null;
      try {
        for (let i = 0; i < 2 && typeof v === "string"; i++) {
          const trimmed = v.trim();
          if (!trimmed || trimmed === "{}") return null;
          v = JSON.parse(trimmed);
        }
      } catch {
        return null;
      }
      return v && typeof v === "object" && !Array.isArray(v) ? v : null;
    };

    for (const item of (this.inventory || [])) {
      if (Number(item.equipped) !== 1) continue;
      const stats = parseStatBonus(item);
      if (!stats) continue;

      const slotGrp = resolveSlotGroup(item);
      if (slotGrp === "accessory") {
        if (equippedAccCount >= 2) continue;
        equippedAccCount++;
      } else {
        if (seenEquipSlots.has(slotGrp)) continue;
        seenEquipSlots.add(slotGrp);
      }

      const isWeapon = isWeaponItem(item);
      const dur = Number(item.durability ?? 100);
      const brokenWeapon = isWeapon && dur <= 0;
      const upgLvl = Math.max(0, Math.min(10, Number(item.upgrade_level || 0)));
      const isDirgon = (item.item_id || item.id) === "arm_dirgon_en_gowdie";
      const upgMult = 1 + upgLvl * (isDirgon ? 0.05 : 0.12);

      if (!brokenWeapon) {
        if ((item.item_id || item.id) === "sw_prata_melitele") {
          const melKills = Math.max(0, Number(this.flags?.melitele_kills || 0));
          if (melKills > 0) bonusAtk += Math.round(baseStats.attack * (melKills * 0.01));
        }
        const rawAtk = Number(stats.attack || stats.atk || stats.physAtk || stats.phys_atk || 0);
        const rawMag = Number(stats.magic_atk || stats.magicAtk || stats.matk || 0);
        if (rawAtk) bonusAtk += Math.round(rawAtk * upgMult);
        if (rawMag) bonusMagicAtk += Math.round(rawMag * upgMult);
      }
      const rawDef = Number(stats.defense || stats.def || stats.armor || stats.phys_def || 0);
      if (rawDef) bonusDef += Math.round(rawDef * upgMult);
      const rawMdef = Number(stats.magic_def || stats.magicDef || stats.mdef || 0);
      if (rawMdef) bonusMagicDef += Math.round(rawMdef * upgMult);
      const rawHp = Number(stats.hp || stats.max_hp || stats.maxHp || 0);
      if (rawHp) bonusHp += Math.round(rawHp * upgMult);
      const rawEn = Number(stats.energy || stats.max_energy || stats.maxEnergy || 0);
      if (rawEn) bonusEnergy += Math.round(rawEn * upgMult);
      if (stats.speed) bonusSpeed += Number(stats.speed);
      if (stats.res_debuff || stats.debuff_resistance) bonusResDebuff += Number(stats.res_debuff || stats.debuff_resistance);
      if (stats.res_crit || stats.crit_resistance) bonusResCrit += Number(stats.res_crit || stats.crit_resistance);
      if (stats.crit_chance) bonusCritChance += Number(stats.crit_chance);
      if (stats.crit_damage) bonusCritDamage += Number(stats.crit_damage);
      if (stats.evasion) bonusEvasion += Number(stats.evasion);
      if (stats.hp_regen) bonusHpRegen += Number(stats.hp_regen);
      if (stats.energy_regen) bonusEnergyRegen += Number(stats.energy_regen);
      if (stats.phys_resistance) bonusPhysRes += Number(stats.phys_resistance);
      if (stats.elem_resistance) bonusElemRes += Number(stats.elem_resistance);
      if (stats.exp_boost) bonusExpPct += Number(stats.exp_boost);
      if (stats.inventory_slots) bonusInvSlots += Number(stats.inventory_slots);

      // Bônus herdados via Sintetização de Equipamentos (Hattori)
      let synth = item.synth_bonuses;
      if (typeof synth === "string") {
        try { synth = JSON.parse(synth); } catch { synth = null; }
      }
      if (synth && typeof synth === "object" && !Array.isArray(synth)) {
        if (!brokenWeapon) {
          const sAtk = Number(synth.attack || synth.atk || 0);
          const sMag = Number(synth.magic_atk || synth.magicAtk || synth.matk || 0);
          if (sAtk) bonusAtk += sAtk;
          if (sMag) bonusMagicAtk += sMag;
        }
        const sDef = Number(synth.defense || synth.def || 0);
        if (sDef) bonusDef += sDef;
        const sMdef = Number(synth.magic_def || synth.magicDef || synth.mdef || 0);
        if (sMdef) bonusMagicDef += sMdef;
        const sHp = Number(synth.hp || synth.max_hp || synth.maxHp || 0);
        if (sHp) bonusHp += sHp;
        const sEn = Number(synth.energy || synth.max_energy || 0);
        if (sEn) bonusEnergy += sEn;
        if (synth.speed || synth.spd) bonusSpeed += Number(synth.speed || synth.spd);
        if (synth.res_debuff) bonusResDebuff += Number(synth.res_debuff);
        if (synth.res_crit) bonusResCrit += Number(synth.res_crit);
        if (synth.crit_chance || synth.crit) bonusCritChance += Number(synth.crit_chance || synth.crit);
        if (synth.crit_damage) bonusCritDamage += Number(synth.crit_damage);
        if (synth.evasion) bonusEvasion += Number(synth.evasion);
        if (synth.hp_regen) bonusHpRegen += Number(synth.hp_regen);
        if (synth.energy_regen) bonusEnergyRegen += Number(synth.energy_regen);
        if (synth.phys_resistance) bonusPhysRes += Number(synth.phys_resistance);
        if (synth.elem_resistance) bonusElemRes += Number(synth.elem_resistance);
      }
    }
    const passives = this.getEquippedPassives();
    if (passives.critPlus10) bonusCritChance += 10;
    if (passives.critDmgPlus20NoHeal) bonusCritDamage += 20;
    if (passives.critTakenMinus10) bonusResCrit += 10;
    if (passives.expPlus10) bonusExpPct += 10;
    const energyAscensions = Math.max(0, Number(this.flags?.energy_ascensions || 0));
    if (energyAscensions > 0) bonusAtk += energyAscensions * 2;
    const lodgeBuff = this.buffs.get("lodge_defense");
    const lodgeDefMult = lodgeBuff ? (1 + (Number(lodgeBuff.defPct || 25) / 100)) : 1;
    const nwBuff = this.buffs.get("nightwraith_kill_hp");
    const nwHpMult = nwBuff && nwBuff.stacks > 0 ? (1 + nwBuff.stacks * 0.10) : 1;
    const auraHpMult = this.buffs.has("aura_vitalidade") ? 1.50 : 1.0;
    const auraEnMult = this.buffs.has("aura_mana") ? 1.50 : 1.0;

    this.expBoostPct = Math.min(100, Math.max(0, bonusExpPct));
    this.maxInventorySlots = 60 + Math.min(40, Math.max(0, bonusInvSlots));

    const stanceMods = this.getStanceMods();
    const defMult = (Number(stanceMods.defMult) || 1) * lodgeDefMult;
    const magicDefMult = (Number(stanceMods.magicDefMult) || 1) * defMult;
    const speedMult = Number(stanceMods.speedMult) || 1;
    const hpMult = Number(stanceMods.hpMult) || 1;
    const physAtkMult = Number(stanceMods.physAtkMult) || 1;
    const magicAtkMult = Number(stanceMods.magicAtkMult) || 1;
    const stanceCritBonus = Math.round((Number(stanceMods.critBonus) || 0) * 100);
    const stanceCritDmgAdd = Math.round((Number(stanceMods.critDmgAdd) || 0) * 100);
    const stanceDodgeBonus = Math.round((Number(stanceMods.dodgeChance) || 0) * 100);
    const stanceDebuffRes = Number(stanceMods.debuffResBonus) || 0;
    const stanceElemRes = Number(stanceMods.elemResBonus) || 0;
    const stanceHpRegenMult = Number(stanceMods.hpRegenMult) || 1;
    const stanceEnRegenMult = Number(stanceMods.energyRegenMult) || 1;

    const incurableMult = this._incurableCutPct > 0 ? Math.max(0.75, 1 - Math.min(25, this._incurableCutPct) / 100) : 1;
    this.maxHp = Math.round((baseStats.hp + bonusHp) * nwHpMult * auraHpMult * hpMult * incurableMult);
    this.hp = Math.min(Number.isFinite(this.hp) ? this.hp : this.maxHp, this.maxHp);
    this.maxEnergy = Math.round((baseStats.energy + bonusEnergy) * auraEnMult);
    this.energy = Math.min(Number.isFinite(this.energy) ? this.energy : this.maxEnergy, this.maxEnergy);
    this.attack = Math.round((baseStats.physAtk + bonusAtk) * physAtkMult);
    this.defense = Math.round((baseStats.physDef + bonusDef) * defMult);
    this.physAtk = this.attack;
    this.magicAtk = Math.round((baseStats.magicAtk + bonusMagicAtk) * magicAtkMult);
    this.physDef = this.defense;
    this.magicDef = Math.round((baseStats.magicDef + bonusMagicDef) * magicDefMult);
    this.debuffResistance = Math.min(90, Math.max(0, (baseStats.debuffResistance ?? 0) + bonusResDebuff + stanceDebuffRes));
    this.critDamageResistance = Math.min(90, Math.max(0, (baseStats.critDamageResistance ?? 0) + bonusResCrit));
    this.critResistance = this.critDamageResistance;
    this.critChance = stanceMods.noCrit ? 0 : Math.min(95, Math.max(1, (baseStats.critChance ?? 15) + bonusCritChance + stanceCritBonus));
    this.critDamage = Math.min(350, Math.max(125, (baseStats.critDamage ?? 165) + bonusCritDamage + stanceCritDmgAdd));
    if (this._trissOverheatUntil && this._trissOverheatUntil > Date.now()) {
      this.defense = Math.round(this.defense * 0.80);
      this.physDef = this.defense;
      this.magicDef = Math.round(this.magicDef * 0.80);
    }
    this.evasion = Math.min(65, Math.max(0, (baseStats.evasion ?? 8) + bonusEvasion + stanceDodgeBonus + (lodgeBuff ? Number(lodgeBuff.evasionBonus || 15) : 0)));
    this.hpRegen = Math.max(1, Math.round(((baseStats.hpRegen ?? 6) + bonusHpRegen) * stanceHpRegenMult));
    this.energyRegen = Math.max(2, Math.round(((baseStats.energyRegen ?? 8) + bonusEnergyRegen) * stanceEnRegenMult));
    this.physResistance = Math.min(75, Math.max(0, (baseStats.physResistance ?? 10) + bonusPhysRes));
    this.elemResistance = Math.min(75, Math.max(0, (baseStats.elemResistance ?? 10) + bonusElemRes + stanceElemRes));
    this.moveSpeed = Math.round((baseStats.speed + bonusSpeed) * speedMult);
    this.baseSpeed = this.moveSpeed * this.speedScale;
    const baseAtkSpeedMs = this.hero?.attackSpeedMs || 800;
    this.attackSpeedMs = stanceMods.atkSpeedMult ? Math.max(350, Math.round(baseAtkSpeedMs / Number(stanceMods.atkSpeedMult))) : baseAtkSpeedMs;

    // Maestria Pós-Última Skill: recompensa progressão contínua do Lv 50 ao Lv 150 (+50% no Lv 150 para todos os 26 heróis)
    const maxSkillUnlockLv = 50;
    if (this.level > maxSkillUnlockLv) {
      const lvDiff = this.level - maxSkillUnlockLv;
      let milestoneBonus = 0;
      for (const m of [60, 80, 100, 120, 140, 150]) {
        if (this.level >= m) milestoneBonus += 2.5;
      }
      this.skillMasteryPct = Number((lvDiff * 0.35 + milestoneBonus).toFixed(2));
    } else {
      this.skillMasteryPct = 0;
    }

    // Aplica cartas da Arena 3v3 de forma idempotente dentro do recálculo
    const arenaBuffs = Array.isArray(this.arenaBuffs) ? this.arenaBuffs : [];
    if (arenaBuffs.length > 0) {
      let atkPct = 0, hpPct = 0, spdPct = 0, defPct = 0, matPct = 0, cdPct = 0, critPct = 0, lsPct = 0;
      for (const c of arenaBuffs) {
        if (c.stat === "atkPct") atkPct += Number(c.value || 0);
        if (c.stat === "hpPct") hpPct += Number(c.value || 0);
        if (c.stat === "speedPct") spdPct += Number(c.value || 0);
        if (c.stat === "defPct") defPct += Number(c.value || 0);
        if (c.stat === "matPct") matPct += Number(c.value || 0);
        if (c.stat === "cdPct") cdPct += Number(c.value || 0);
        if (c.stat === "critPct") critPct += Number(c.value || 0);
        if (c.stat === "lifestealPct") lsPct += Number(c.value || 0);
      }
      const cAtk = Math.min(100, atkPct);
      const cMat = Math.min(100, matPct);
      const cHp = Math.min(100, hpPct);
      const cDef = Math.min(100, defPct);
      const cSpd = Math.min(60, spdPct);
      const cCd = Math.min(60, cdPct);
      const cCrit = Math.min(50, critPct);
      const cLs = Math.min(35, lsPct);
      if (cAtk > 0) {
        this.attack = Math.round(this.attack * (1 + cAtk / 100));
        this.physAtk = this.attack;
      }
      if (cMat > 0) this.magicAtk = Math.round(this.magicAtk * (1 + cMat / 100));
      if (cHp > 0) {
        this.maxHp = Math.round(this.maxHp * (1 + cHp / 100));
        this.hp = Math.min(this.maxHp, this.hp);
      }
      if (cDef > 0) {
        this.defense = Math.round(this.defense * (1 + cDef / 100));
        this.physDef = this.defense;
        this.magicDef = Math.round(this.magicDef * (1 + cDef / 100));
      }
      if (cSpd > 0) {
        this.moveSpeed = Math.round(this.moveSpeed * (1 + cSpd / 100));
        this.baseSpeed = this.moveSpeed * this.speedScale;
      }
      if (cCrit > 0) {
        this.critChance = Math.min(95, this.critChance + cCrit);
      }
      this._arenaMods = { cdPct: cCd, critPct: cCrit, lifestealPct: cLs };
    } else {
      this._arenaMods = { cdPct: 0, critPct: 0, lifestealPct: 0 };
    }

    // Aplicação simétrica de potency_pct dos 45 status_effects
    const nowStat = Date.now();
    for (const [bKey, bVal] of this.buffs.entries()) {
      if (bVal?.expiresAt && bVal.expiresAt <= nowStat) continue;
      const { id: cid, def: se } = gameData?.resolveStatusEffect?.(bKey) || { id: bKey, def: null };
      const pot = Number(se?.potency_pct || 0);
      if (pot <= 0) continue;
      if (cid === "slow") {
        this.moveSpeed = Math.max(40, Math.round(this.moveSpeed * (1 - Math.min(80, pot) / 100)));
        this.baseSpeed = this.moveSpeed * this.speedScale;
      } else if (cid === "speed_up") {
        this.moveSpeed = Math.round(this.moveSpeed * (1 + pot / 100));
        this.baseSpeed = this.moveSpeed * this.speedScale;
      } else if (cid === "atk_up" || cid === "fury") {
        this.attack = Math.round(this.attack * (1 + pot / 100));
        this.physAtk = this.attack;
      } else if (cid === "dwarf_frenzy") {
        this.attack = Math.round(this.attack * (1 + pot / 100));
        this.physAtk = this.attack;
        this.attackSpeedMs = Math.max(350, Math.round(this.attackSpeedMs * 0.85));
      } else if (cid === "int_up") {
        this.magicAtk = Math.round(this.magicAtk * (1 + pot / 100));
      } else if (cid === "def_up") {
        this.defense = Math.round(this.defense * (1 + pot / 100));
        this.physDef = this.defense;
        this.magicDef = Math.round(this.magicDef * (1 + pot / 100));
      } else if (cid === "atk_speed_up") {
        this.attackSpeedMs = Math.max(350, Math.round(this.attackSpeedMs * (1 - Math.min(60, pot) / 100)));
      } else if (cid === "crit_chance_up") {
        this.critChance = Math.min(95, (this.critChance || 15) + pot);
      } else if (cid === "crit_dmg_up") {
        this.critDamage = (this.critDamage || 165) + pot;
      } else if (cid === "evasion_up") {
        this.evasion = Math.min(75, (this.evasion || 8) + pot);
      } else if (cid === "elem_res") {
        this.elemResistance = Math.min(85, (this.elemResistance || 10) + pot);
      } else if (cid === "def_down" || cid === "corrosion" || cid === "acid_poison" || cid === "fracture") {
        const effPot = pot || (cid === "fracture" ? 40 : (cid === "corrosion" ? 25 : 20));
        this.defense = Math.max(0, Math.round(this.defense * (1 - Math.min(75, effPot) / 100)));
        this.physDef = this.defense;
        this.magicDef = Math.max(0, Math.round(this.magicDef * (1 - Math.min(75, effPot) / 100)));
      } else if (cid === "atk_down" || cid === "weakness") {
        this.attack = Math.max(1, Math.round(this.attack * (1 - Math.min(70, pot) / 100)));
        this.physAtk = this.attack;
        this.magicAtk = Math.max(1, Math.round(this.magicAtk * (1 - Math.min(70, pot) / 100)));
      } else if (cid === "curse") {
        const m = 1 - Math.min(50, pot) / 100;
        this.attack = Math.max(1, Math.round(this.attack * m));
        this.physAtk = this.attack;
        this.magicAtk = Math.max(1, Math.round(this.magicAtk * m));
        this.defense = Math.max(0, Math.round(this.defense * m));
        this.physDef = this.defense;
        this.magicDef = Math.max(0, Math.round(this.magicDef * m));
      } else if (cid === "exhaustion") {
        const rMult = Math.max(0.1, 1 - Math.min(90, pot) / 100);
        this.hpRegen = Math.max(0, Math.round((this.hpRegen || 6) * rMult));
        this.energyRegen = Math.max(0, Math.round((this.energyRegen || 8) * rMult));
      }
    }

    if (this.buffs.has("transformation") || (this.transformedSprite && this.transformationExpiry > nowStat)) {
      if (this.heroId === "morkvarg") {
        this.attack = Math.round(this.attack * 1.30);
        this.physAtk = this.attack;
        this.attackSpeedMs = Math.max(350, Math.round(this.attackSpeedMs * 0.75));
        this.moveSpeed = Math.round(this.moveSpeed * 1.20);
        this.baseSpeed = this.moveSpeed * this.speedScale;
      } else if (this.heroId === "dettlaff") {
        this.attack = Math.round(this.attack * 1.25);
        this.physAtk = this.attack;
        this.magicAtk = Math.round(this.magicAtk * 1.25);
        this.critChance = Math.min(95, (this.critChance || 15) + 20);
      }
    }
  }

  update(dt) {
    const now = Date.now();

    // 1.0 Timeout de segurança (15s) para estado de carregamento de mapa
    if (this.isLoadingMap && this.mapLoadStartedAt > 0 && (now - this.mapLoadStartedAt) > 15000) {
      this.isLoadingMap = false;
    }

    // 1. Reset de Rate Limiting por segundo
    if (now >= this.rateLimitResetTime) {
      this.movePacketCount = 0;
      this.skillPacketCount = 0;
      this.rateLimitResetTime = now + 1000;
    }

    // 1.1 Reseta estado de movimento se não receber pacotes recentes
    if (this.isMoving && now - this.lastMoveTime > 250) {
      this.isMoving = false;
    }

    // 2. Processamento da Habilidade Meditar (Geralt) - permite DoTs e buffs continuarem rodando
    if (this.isMeditating && now >= this.meditateEndTime) {
      this.heal(this.maxHp);
      this.energy = this.maxEnergy;
      this.isMeditating = false;
      PersistenceManager.savePlayer(this);
    }

    // 3. Expiração de Buffs e Debuffs + Dano real ao longo do tempo (DoT: poison, bleed, burn)
    let statsDirty = false;
    const STAT_BUFF_KEYS = new Set([
      "lodge_defense", "aura_vitalidade", "aura_mana", "nightwraith_kill_hp",
      "transformation", "atk_buff", "speed_boost", "dwarf_fury", "iron_skin", "party_def_buff"
    ]);
    for (const [key, buff] of this.buffs.entries()) {
      if (now >= buff.expiresAt) {
        if (key === "transformation" || key.startsWith("transform_")) {
          this.revertTransformation();
          statsDirty = true;
        } else if (STAT_BUFF_KEYS.has(key) || key.startsWith("gaunter_")) {
          statsDirty = true;
        }
        this.buffs.delete(key);
        continue;
      }
      if (!this.isDead && this.hp > 0 && (key === "poison" || key === "acid_poison" || key === "corrosion" || key === "bleed" || key === "deep_bleed" || key === "burn")) {
        if (!buff.nextTickAt) buff.nextTickAt = now + 1000;
        if (now >= buff.nextTickAt) {
          buff.nextTickAt = now + 1000;
          const resPct = Math.min(60, Math.max(0, Number(this.debuffResistance || 0)));
          const basePct = key === "deep_bleed" ? 0.032 : (key === "acid_poison" || key === "corrosion") ? 0.026 : (key === "burn" ? 0.025 : (key === "bleed" ? 0.022 : 0.02));
          const rawDmg = Math.max(4, Math.round(this.maxHp * basePct * (1 - resPct / 100)));
          const dotDmg = Math.min(Math.max(5, Math.round(this.maxHp * 0.08)), rawDmg);
          if (this.gameEngine?.damagePlayer) {
            this.gameEngine.damagePlayer(this, dotDmg, { ignoreArmor: true, ignoreDodge: true }, key);
          } else {
            this.hp = Math.max(1, this.hp - dotDmg);
          }
          this.lastCombatTime = now;
          if (this.gameEngine?.io) {
            this.gameEngine.io.to(this.mapId).emit("combat_event", {
              type: "player_dot",
              playerId: this.id,
              effect: key,
              damage: dotDmg,
              x: this.x,
              y: this.y
            });
            this.gameEngine.io.to(this.socketId).emit("self_stats", this.toSelfStats());
          }
        }
      }
    }
    if (statsDirty) {
      this.recalculateStats();
    }

    // 4. Regeneração Natural de Energia e Vida fora de combate + Cura ao longo do tempo (HoT)
    const dtSec = dt / 1000;
    const stanceMods = this.getStanceMods();
    if (stanceMods.combatRegenPctPerSec && this.hp > 0 && this.hp < this.maxHp && !this.isDead) {
      this.heal(this.maxHp * stanceMods.combatRegenPctPerSec * dtSec);
    }
    if (stanceMods.combatRegenBelow50Pct && this.hp > 0 && this.hp < this.maxHp * 0.50 && !this.isDead) {
      this.heal(this.maxHp * Number(stanceMods.combatRegenBelow50Pct) * dtSec);
    }
    if (stanceMods.idleCombatDecayPct && !this.isDead && (now - this.lastCombatTime) < 6000) {
      const idleAfter = Number(stanceMods.idleCombatDecayAfterMs || 3000);
      if (now - (this._lastAttackAt || this.lastCombatTime || 0) > idleAfter) {
        this.hp = Math.max(1, Math.round(this.hp - this.maxHp * Number(stanceMods.idleCombatDecayPct) * dtSec));
      }
    }
    if (stanceMods.periodicCleanseMs && !this.isDead && (now - (this._lastPeriodicCleanseAt || 0)) >= Number(stanceMods.periodicCleanseMs)) {
      this._lastPeriodicCleanseAt = now;
      this.cleanseDebuffs();
      if (this.gameEngine?.players) {
        for (const p of this.gameEngine.players.values()) {
          if (p && p.id !== this.id && !p.isDead && p.mapId === this.mapId && Math.hypot(p.x - this.x, p.y - this.y) <= 220) {
            p.cleanseDebuffs();
          }
        }
      }
    }
    if (stanceMods.fableVeilInvis && !this.isDead && this.hp > 0 && (this.hp / Math.max(1, this.maxHp)) < 0.40 && (now - (this._fableVeilCdUntil || 0)) > 0) {
      this._fableVeilCdUntil = now + 12000;
      this.buffs.set("invisibility", { expiresAt: now + 2000 });
    }
    if (this.heroId === "dettlaff" && this.buffs.has("transformation") && this.hp > 0 && this.hp < this.maxHp && !this.isDead) {
      this.heal(this.maxHp * 0.03 * dtSec);
    }
    const hotBuff = this.buffs.get("regen") || this.buffs.get("heal_over_time");
    if (hotBuff && this.hp > 0 && this.hp < this.maxHp && !this.isDead) {
      const hotSt = gameData.getStatusEffect?.("regen") || gameData.getStatusEffect?.("heal_over_time");
      const hpPerSec = Number(hotBuff.hpPerSec) || Number(hotSt?.hot_heal) || 18;
      this.heal(hpPerSec * dtSec);
    }
    if (this.energy < this.maxEnergy && !this.isDead) {
      const roleCfg = getHeroEnergyRole(this.heroId);
      const inCombatEn = (now - (this.lastCombatTime || 0)) <= 5000;
      const baseRegenPct = inCombatEn ? roleCfg.combatRegenPct : 0.10; // 10%/s fora de combate
      const mpRegenPct = this.buffs.has("mp_regen") ? 0.02 : 0; // teto +2%/s sem acúmulo
      const potHotBuff = this.buffs.get("energy_pot_hot");
      const potHotPct = (potHotBuff && potHotBuff.expiresAt > now) ? (0.35 / 6) : 0; // 35% ao longo de 6s
      const enMult = Number(this.buffs.get("energy_regen_mult")?.mult || 1);
      const enRate = Math.max(1, (this.maxEnergy || 100) * (baseRegenPct + mpRegenPct + potHotPct) * enMult);
      this.energy = Math.min(this.maxEnergy, this.energy + enRate * dtSec);
    }

    if (!this.isMeditating && !stanceMods.noCombatHpRegen && this.hp > 0 && this.hp < this.maxHp && !this.isDead) {
      const hpMult = Number(this.buffs.get("hp_regen_mult")?.mult || 1);
      const aretuzaPen = this.buffs.has("aretuza_glass") ? 0.5 : 1.0;
      const hpRate = Math.max(1, Number(this.hpRegen || 6) * hpMult * aretuzaPen);
      const inCombat = (now - this.lastCombatTime) <= 5000;
      const effectiveHpRate = inCombat ? (hpRate * 0.35) : hpRate;
      this.heal(effectiveHpRate * dtSec);
    }
  }

  canPhaseThroughCollisions() {
    const key = String(this.heroId || this.sprite || this.hero?.id || "").toLowerCase();
    return key === "vlodimir";
  }

  getEffectiveSpeedMult() {
    let speedMult = 1.0;
    if (this.buffs?.has("speed_boost") || this.buffs?.has("speed_buff")) {
      const spdSt = gameData.getStatusEffect?.("speed_boost");
      speedMult += spdSt?.speed_mult ? (Number(spdSt.speed_mult) - 1.0) : 0.38;
    }
    if (this.buffs?.has("stealth")) {
      speedMult += 0.20;
    }
    if (this.buffs?.has("slow") || this.buffs?.has("confusion_slow") || this.buffs?.has("disorientation")) {
      const slowSt = gameData.getStatusEffect?.("slow");
      speedMult -= slowSt?.speed_mult ? (1.0 - Number(slowSt.speed_mult)) : 0.45;
    }
    return Math.max(0.25, speedMult);
  }

  validateAndMove(newX, newY) {
    if (!Number.isFinite(Number(newX)) || !Number.isFinite(Number(newY))) {
      this.isMoving = false;
      return { valid: false, reason: "Coordenadas inválidas." };
    }
    if (this.isDead) {
      this.isMoving = false;
      return { valid: false, reason: "Jogador derrotado não pode se mover." };
    }

    const now = Date.now();
    if (this.isLoadingMap && this.mapLoadStartedAt > 0 && (now - this.mapLoadStartedAt) <= 15000) {
      this.isMoving = false;
      return { valid: false, loading: true, reason: "Mapa carregando." };
    }
    if (this.spawnProtectionUntil) {
      this.spawnProtectionUntil = 0;
    }

    this.movePacketCount++;
    if (this.movePacketCount > CONFIG.ANTI_CHEAT.MAX_MOVE_PACKETS_PER_SEC) {
      return { valid: false, rateLimited: true, reason: "Taxa de movimento excedida." };
    }

    if (this.isMeditating) {
      this.isMeditating = false;
    }
    if (this._gatheringActive && typeof this._onGatheringDamage === "function") {
      this._onGatheringDamage();
    }

    if (
      this.buffs.has("sleep") ||
      this.buffs.has("paralyze") ||
      this.buffs.has("stun") ||
      this.buffs.has("freeze") ||
      this.buffs.has("root") ||
      this.buffs.has("fear") ||
      this.buffs.has("time_stop") ||
      this.buffs.has("charm_ally_attack")
    ) {
      this.isMoving = false;
      return { valid: false, reason: "Paralisado ou imobilizado." };
    }

    const speedMult = this.getEffectiveSpeedMult();
    const liveScale = Number(gameData.settings?.get("base_speed_scale"));
    if (Number.isFinite(liveScale) && liveScale > 0 && liveScale !== this.speedScale) {
      this.speedScale = liveScale;
      this.baseSpeed = this.moveSpeed * this.speedScale;
    }
    const effectiveSpeed = this.baseSpeed * speedMult;

    // Fase 2 (Item 2.5): Token Bucket de distância acumulada por segundo (tolera rajadas após lag 150-250ms)
    const elapsedSec = Math.max(0, Math.min(2.0, (now - (this.lastBudgetRefill || now)) / 1000));
    this.lastBudgetRefill = now;
    this.lastMoveTime = now;

    const maxBudget = effectiveSpeed * 1.65 + 110;
    const refillRate = effectiveSpeed * 1.38;
    this.moveBudget = Math.min(maxBudget, (this.moveBudget ?? maxBudget) + refillRate * elapsedSec);

    let dx = newX - this.x;
    let dy = newY - this.y;
    let dist = Math.hypot(dx, dy);

    if (dist < 0.1) {
      this.isMoving = false;
      return { valid: true };
    }

    const teleportLimit = Math.max(320, Number(CONFIG.ANTI_CHEAT.TELEPORT_THRESHOLD || 320));
    if (dist > teleportLimit) {
      return {
        valid: false,
        speedViolation: true,
        extremeTeleport: true,
        attemptedDist: dist,
        maxAllowed: this.moveBudget
      };
    }

    // Clamping progressivo: em picos de ping/jitter, avança até o orçamento máximo em vez de congelar em cascata
    if (dist > this.moveBudget) {
      const clampedDist = Math.max(0, this.moveBudget);
      if (clampedDist < 0.5) {
        return { valid: true, clamped: true };
      }
      const ratio = clampedDist / dist;
      dx *= ratio;
      dy *= ratio;
      dist = clampedDist;
    }

    if (Math.abs(dx) > Math.abs(dy)) {
      this.facing = dx > 0 ? "right" : "left";
    } else {
      this.facing = dy > 0 ? "down" : "up";
    }

    // Fase 2 (Item 2.6) + Sliding X/Y sincronizado com cliente:
    // Varre o trajeto em passos <= 8px tentando primeiro o deslocamento completo e, se bloqueado,
    // deslizando independentemente nos eixos X e Y (evita travar em parede e causar rubberband).
    let finalX = this.x + dx;
    let finalY = this.y + dy;
    let blockedCompletely = false;

    const canPhase = this.canPhaseThroughCollisions();
    if (this.gameEngine && this.gameEngine.mapManager && !canPhase) {
      const mm = this.gameEngine.mapManager;
      const curMap = mm.getMap(this.mapId);
      const maxW = (curMap && curMap.width && curMap.width > 200) ? curMap.width : ((curMap?.data?.width || 32) * 32);
      const maxH = (curMap && curMap.height && curMap.height > 200) ? curMap.height : ((curMap?.data?.height || 24) * 32);
      const clampX = (v) => Math.max(16, Math.min(maxW - 16, v));
      const clampY = (v) => Math.max(32, Math.min(maxH - 16, v));

      const MAX_STEP = 8;
      const steps = Math.max(1, Math.ceil(dist / MAX_STEP));
      const stepX = dx / steps;
      const stepY = dy / steps;
      let curX = this.x;
      let curY = this.y;
      let movedAny = false;

      const isFootprintBlocked = (px, py) => (
        mm.isBlocked(this.mapId, px - 9, py) ||
        mm.isBlocked(this.mapId, px + 9, py) ||
        mm.isBlocked(this.mapId, px, py - 6) ||
        mm.isBlocked(this.mapId, px, py + 6)
      );

      for (let s = 0; s < steps; s++) {
        const tryX = clampX(curX + stepX);
        const tryY = clampY(curY + stepY);
        if (!isFootprintBlocked(tryX, tryY)) {
          curX = tryX;
          curY = tryY;
          movedAny = true;
          continue;
        }
        // Tenta deslizar eixo X independente (idêntico ao cliente)
        let slidThisStep = false;
        if (Math.abs(stepX) > 0.001 && !isFootprintBlocked(tryX, curY)) {
          curX = tryX;
          movedAny = true;
          slidThisStep = true;
        }
        // Tenta deslizar eixo Y independente (idêntico ao cliente)
        if (Math.abs(stepY) > 0.001 && !isFootprintBlocked(curX, tryY)) {
          curY = tryY;
          movedAny = true;
          slidThisStep = true;
        }
        if (!slidThisStep) break;
      }

      if (!movedAny) {
        blockedCompletely = true;
      } else {
        finalX = curX;
        finalY = curY;
      }
    }

    if (blockedCompletely) {
      this.isMoving = false;
      return { valid: false, collision: true, reason: "Obstáculo bloqueando o trajeto." };
    }

    const actualDist = Math.hypot(finalX - this.x, finalY - this.y);
    // Consome apenas a distância efetivamente percorrida do token bucket
    this.moveBudget = Math.max(0, this.moveBudget - actualDist);

    // Limites dinâmicos baseados no mapa ativo
    let maxW = 2000;
    let maxH = 2000;
    if (this.gameEngine && this.gameEngine.mapManager) {
      const curMap = this.gameEngine.mapManager.getMap(this.mapId);
      if (curMap) {
        maxW = (curMap.width && curMap.width > 200) ? curMap.width : ((curMap.data?.width || 32) * 32);
        maxH = (curMap.height && curMap.height > 200) ? curMap.height : ((curMap.data?.height || 24) * 32);
      }
    }
    this.x = Math.max(16, Math.min(maxW - 16, finalX));
    this.y = Math.max(32, Math.min(maxH - 16, finalY));
    this.isMoving = true;

    return { valid: true };
  }

  canCastSkill(skill) {
    if (this.isDead) {
      return { canCast: false, reason: "Você foi derrotado e não pode usar habilidades!" };
    }

    const now = Date.now();
    if (this.isMeditating) {
      this.isMeditating = false;
    }
    if (this._gatheringActive && typeof this._onGatheringDamage === "function") {
      this._onGatheringDamage();
    }
    if (this.spawnProtectionUntil) {
      this.spawnProtectionUntil = 0;
    }

    this.skillPacketCount++;
    if (this.skillPacketCount > CONFIG.ANTI_CHEAT.MAX_SKILL_PACKETS_PER_SEC) {
      return { canCast: false, reason: "Spam de habilidades bloqueado." };
    }

    const reqLevel = skill.required_level || 1;
    if (this.level < reqLevel) {
      return { canCast: false, reason: `Habilidade bloqueada! Requer nível ${reqLevel}.` };
    }

    const slotKey = String(skill.slot || skill.key_slot || "1");
    if (this.buffs.has("silence") && slotKey !== "1") {
      return { canCast: false, reason: "Você está silenciado!" };
    }
    if ((this.buffs.has("stun") || this.buffs.has("freeze") || this.buffs.has("sleep") || this.buffs.has("paralyze") || this.buffs.has("time_stop")) && skill.effect_type !== "cleanse_and_atk_buff" && skill.effect_type !== "cleanse_and_energy") {
      return { canCast: false, reason: "Você está incapacitado!" };
    }
    const cdEnd = this.cooldowns.get(slotKey) || 0;

    if (now < cdEnd) {
      const remainingSec = ((cdEnd - now) / 1000).toFixed(1);
      return { canCast: false, reason: `Em tempo de recarga (${remainingSec}s)!` };
    }

    const isBasicAttack = (slotKey === "1" || Number(skill.slot) === 1);
    const cost = isBasicAttack ? 0 : (skill.energy_cost !== undefined ? skill.energy_cost : (skill.cost || 0));
    if (!isBasicAttack && this.energy < cost) {
      return { canCast: false, reason: "Energia insuficiente!" };
    }

    return { canCast: true };
  }

  triggerCooldown(slotKey, cooldownMs) {
    let finalCd = Number(cooldownMs || 0);
    const passives = this.getEquippedPassives();
    if (passives.cdMinus1s) finalCd = Math.max(400, finalCd - 1000);
    const cdRed = this.buffs.get("cd_reduction");
    if (cdRed && cdRed.pct > 0) finalCd = Math.max(300, Math.round(finalCd * (1 - cdRed.pct / 100)));
    const arenaCdPct = Number(this._arenaMods?.cdPct || 0);
    if (arenaCdPct > 0) finalCd = Math.max(300, Math.round(finalCd * (1 - arenaCdPct / 100)));
    this.cooldowns.set(String(slotKey), Date.now() + finalCd);
  }

  takeDamage(amount, isMagic = false, options = {}) {
    const damageType = options?.damageType || (isMagic ? "magic" : "physical");
    if (!Number.isFinite(Number(amount)) || Number(amount) <= 0) {
      return { damageTaken: 0, absorbed: true, isDead: false };
    }
    if (this.isDead) {
      return { damageTaken: 0, absorbed: true, isDead: true };
    }
    if (this.gmGodMode) {
      return { damageTaken: 0, absorbed: true, isDead: false, protected: true };
    }

    const now = Date.now();
    if (this.isLoadingMap && this.mapLoadStartedAt > 0 && (now - this.mapLoadStartedAt) <= 15000) {
      return { damageTaken: 0, absorbed: true, isDead: false, protected: true };
    }
    if (this.spawnProtectionUntil && now < this.spawnProtectionUntil) {
      return { damageTaken: 0, absorbed: true, isDead: false, protected: true };
    }
    this.lastCombatTime = now;
    let reflectedDamage = 0;
    let counterDamage = 0;

    if (this.isMeditating) {
      this.isMeditating = false;
    }
    if (this._gatheringActive && typeof this._onGatheringDamage === "function") {
      this._onGatheringDamage();
    }

    if (this.buffs.has("invulnerable")) {
      return { damageTaken: 0, absorbed: true, invulnerable: true, isDead: false };
    }

    const bunippBuff = this.buffs.get("bunipp_evasion");
    if (bunippBuff && bunippBuff.expiresAt > now && Math.random() < (bunippBuff.missChance || 0.5)) {
      return { damageTaken: 0, absorbed: true, dodged: true, isDead: false };
    }

    const stanceMods = this.getStanceMods();
    const passives = this.getEquippedPassives();
    if (passives.ofieriZeroDmg5Pct && Math.random() < 0.05) {
      return { damageTaken: 0, absorbed: true, dodged: true, isDead: false };
    }
    const baseDodgePct = Math.max(0, Number(this.evasion ?? this.hero?.evasion ?? HERO_BASE_DODGE[String(this.heroId || "").toLowerCase()] ?? 0)) / 100;
    const postSkillDodge = (this._postSkillDodgeUntil && now < this._postSkillDodgeUntil) ? 0.25 : 0;
    const dodgeChance = options.ignoreDodge
      ? 0
      : Math.min(0.65, Math.max(0, baseDodgePct + (Number(stanceMods.dodgeChance) || 0) + postSkillDodge + (this.buffs.has("stealth") ? 0.35 : 0)));
    if (dodgeChance > 0 && Math.random() < dodgeChance) {
      if (passives.teshamDodgeHeal) this.heal(Math.round(this.maxHp * 0.06));
      if (stanceMods.ciriBlinkStrike) {
        for (const sl of ["2", "4", "7"]) {
          const curCd = this.cooldowns.get(sl);
          if (curCd && curCd > now) this.cooldowns.set(sl, Math.max(now, curCd - 1500));
        }
      }
      if (stanceMods.dodgeCounterFlee) {
        counterDamage = Math.max(8, Math.round(this.attack * 0.80));
        this.buffs.set("speed_boost", { expiresAt: now + 3000 });
      }
      if (stanceMods.mistIntangibleDrain) {
        this.buffs.set("invulnerable", { expiresAt: now + 700 });
        this.heal(Math.round(this.maxHp * 0.04));
        this.energy = Math.min(this.maxEnergy, this.energy + 8);
      }
      return { damageTaken: 0, absorbed: true, dodged: true, counterDamage, isDead: false };
    }

    let effectiveDefense = isMagic ? (this.magicDef || this.defense) : (this.physDef || this.defense);
    if (this.buffs.has("dwarf_fury")) {
      const dfDef = gameData.getStatusEffect?.("dwarf_fury");
      const mult = dfDef && Number.isFinite(Number(dfDef.defense_mult)) ? Number(dfDef.defense_mult) : 0;
      effectiveDefense = Math.round(effectiveDefense * mult);
    }
    if (this.buffs.has("iron_skin") || this.buffs.has("party_def_buff")) {
      const isDef = gameData.getStatusEffect?.("iron_skin");
      const bonus = isDef && Number.isFinite(Number(isDef.defense_flat)) ? Number(isDef.defense_flat) : 30;
      effectiveDefense = Math.round(effectiveDefense * 1.30) + bonus;
    }

    if (options?.armorPenPct > 0) {
      effectiveDefense = Math.max(0, Math.round(effectiveDefense * (1 - Math.min(1, Number(options.armorPenPct) / 100))));
    }

    const defScaleConst = 100 + Math.max(0, Number(this.level || 1) - 1) * 1.2;
    const reduction = effectiveDefense / (effectiveDefense + defScaleConst);
    let netDamage = Math.max(1, Math.round(amount * (1 - reduction)));

    // Redução percentual real por Resistência Física ou Elemental (16 atributos)
    let dmgTypeRes = Math.min(75, Math.max(0, Number(isMagic ? (this.elemResistance || 0) : (this.physResistance || 0))));
    if (String(this.heroId || "").toLowerCase() === "saskia" && !isMagic) {
      const missingPct = Math.max(0, (1 - (this.hp / Math.max(1, this.maxHp))) * 100);
      const stacks = Math.min(5, Math.floor(missingPct / 10));
      dmgTypeRes = Math.min(75, dmgTypeRes + stacks * 2);
    }
    if (dmgTypeRes > 0) {
      netDamage = Math.max(1, Math.round(netDamage * (1 - dmgTypeRes / 100)));
    }
    // Redução do dano extra de golpes críticos recebidos via critDamageResistance
    if (options.isCrit) {
      const critResPct = Math.min(80, Math.max(0, Number(this.critDamageResistance ?? this.critResistance ?? 0)));
      if (critResPct > 0) {
        netDamage = Math.max(1, Math.round(netDamage * (1 - (critResPct / 100) * 0.45)));
      }
      if (passives.teshamCritHeal) this.heal(Math.round(this.maxHp * 0.08));
    }
    if (passives.dmgTakenMinus10) {
      netDamage = Math.max(1, Math.round(netDamage * 0.90));
    }
    if (passives.solMaiorReflect) {
      reflectedDamage += Math.max(3, Math.round(netDamage * 0.05));
    }

    if (stanceMods.damageTakenMult) {
      netDamage = Math.max(1, Math.round(netDamage * Number(stanceMods.damageTakenMult)));
    }
    if (damageType === "magic" && stanceMods.magicDamageTakenMult) {
      netDamage = Math.max(1, Math.round(netDamage * Number(stanceMods.magicDamageTakenMult)));
    }
    if (damageType !== "magic" && stanceMods.physDamageTakenMult) {
      netDamage = Math.max(1, Math.round(netDamage * Number(stanceMods.physDamageTakenMult)));
    }
    if (stanceMods.secondaryDamageTakenMult && options?.attackerId && this._duelMarkedTargetId && String(options.attackerId) !== String(this._duelMarkedTargetId)) {
      netDamage = Math.max(1, Math.round(netDamage * Number(stanceMods.secondaryDamageTakenMult)));
    }
    if (stanceMods.surroundedDamageTakenMult && this.gameEngine?.monsters) {
      let nearCnt = 0;
      for (const m of this.gameEngine.monsters.values()) {
        if (m && m.mapId === this.mapId && m.state !== "DEAD" && !m.isAlliedSummon && Math.hypot(m.x - this.x, m.y - this.y) <= 150) {
          nearCnt++;
          if (nearCnt >= 2) break;
        }
      }
      if (nearCnt >= 2) netDamage = Math.max(1, Math.round(netDamage * Number(stanceMods.surroundedDamageTakenMult)));
    }
    if (stanceMods.soloDamageTakenMult && this.gameEngine?.players) {
      let allyNear = false;
      for (const p of this.gameEngine.players.values()) {
        if (p && p.id !== this.id && !p.isDead && p.mapId === this.mapId && Math.hypot(p.x - this.x, p.y - this.y) <= 240) {
          allyNear = true;
          break;
        }
      }
      if (!allyNear) netDamage = Math.max(1, Math.round(netDamage * Number(stanceMods.soloDamageTakenMult)));
    }
    if (options?.isAoe && (stanceMods.illusionDecoyShield || stanceMods.fableVeilInvis)) {
      this.buffs.delete("invisibility");
      this.buffs.delete("stealth");
    }
    if (stanceMods.parryEvery4Hits) {
      this._parryHitCounter = (this._parryHitCounter || 0) + 1;
      if (this._parryHitCounter >= 4) {
        this._parryHitCounter = 0;
        netDamage = Math.max(1, Math.round(netDamage * 0.20));
        counterDamage = Math.max(10, Math.round(this.attack * 1.1));
      }
    }
    if (stanceMods.ironPostureTank) {
      this._ironPostureStacks = (this._ironPostureStacks || 0) + 1;
      if (this._ironPostureStacks >= 5) {
        this._ironPostureStacks = 0;
        const shAmt = Math.max(30, Math.round(this.maxHp * 0.14));
        this.buffs.set("shield", { amount: shAmt, expiresAt: now + 6000 });
        if (this.gameEngine?.monsters) {
          for (const m of this.gameEngine.monsters.values()) {
            if (m && m.mapId === this.mapId && m.state !== "DEAD" && !m.isAlliedSummon && Math.hypot(m.x - this.x, m.y - this.y) <= 180) {
              m.applyCC?.("taunt", 3500, { tauntedByPlayerId: this.id });
            }
          }
        }
      }
    }
    if (stanceMods.stoneShieldEvery3Hits) {
      this._stoneHitCounter = (this._stoneHitCounter || 0) + 1;
      if (this._stoneHitCounter >= 3) {
        this._stoneHitCounter = 0;
        const shAmt = Math.max(25, Math.round(this.maxHp * 0.10));
        this.buffs.set("shield", { amount: shAmt, expiresAt: now + 5000 });
      }
    }
    if (stanceMods.owlPolyEscape && netDamage > this.maxHp * 0.15 && (now - (this._owlPolyCdUntil || 0)) > 0) {
      this._owlPolyCdUntil = now + 15000;
      this.buffs.set("speed_boost", { expiresAt: now + 1500 });
      this.buffs.set("invulnerable", { expiresAt: now + 1500 });
    }
    if (this.buffs.has("sleep")) this.buffs.delete("sleep");
    if (this.buffs.has("vulnerability")) {
      const vPct = Number(gameData?.getStatusEffect?.("vulnerability")?.potency_pct || 20);
      netDamage = Math.max(1, Math.round(netDamage * (1 + vPct / 100)));
    }
    if (this.buffs.has("mark")) {
      const mPct = Number(gameData?.getStatusEffect?.("mark")?.potency_pct || 15);
      netDamage = Math.max(1, Math.round(netDamage * (1 + mPct / 100)));
    }
    if (this.buffs.has("damage_reduction")) {
      const drMult = Number(this.buffs.get("damage_reduction")?.drMult || 0.60);
      netDamage = Math.max(1, Math.round(netDamage * drMult));
    }

    if (this.buffs.has("parry")) {
      const pBuff = this.buffs.get("parry");
      if (pBuff?.oneHitNegate) {
        counterDamage = Math.max(15, Math.round(Math.max(this.attack, this.magicAttack || 0) * 1.45));
        netDamage = 0;
        if (pBuff.vampHealRatio > 0) {
          this.heal(Math.max(1, Math.round(counterDamage * Number(pBuff.vampHealRatio))));
        }
        this.buffs.delete("parry");
        return { damageTaken: 0, absorbed: true, isDead: false, reflectedDamage, counterDamage };
      }
      counterDamage = Math.max(10, Math.round(this.attack * 1.35));
      netDamage = Math.max(1, Math.round(netDamage * 0.20));
    } else if (stanceMods.counterHitPct) {
      counterDamage = Math.max(5, Math.round(this.attack * Number(stanceMods.counterHitPct)));
    }

    if (this.buffs.has("reflect")) {
      this._cerysLastBlockAt = now;
      reflectedDamage += Math.max(5, Math.round(netDamage * 0.60));
      netDamage = Math.max(1, Math.round(netDamage * 0.55));
    }

    // Quen Geralt: Reflete 35% do dano de volta (lido de status_effects)
    if (this.buffs.has("quen_reflect")) {
      this._cerysLastBlockAt = now;
      const quenSt = gameData.getStatusEffect?.("quen_reflect");
      const reflectRatio = Number(quenSt?.shield_reflect ?? 0.35);
      reflectedDamage += Math.max(2, Math.round(netDamage * reflectRatio));
      netDamage = Math.round(netDamage * (1 - reflectRatio));
    }

    let shieldBroken = null;
    if (this.buffs.has("shield") && !stanceMods.noShieldMitigation) {
      this._cerysLastBlockAt = now;
      const shield = this.buffs.get("shield");
      if (shield.amount >= netDamage) {
        shield.amount -= netDamage;
        return { damageTaken: 0, absorbed: true, isDead: false, reflectedDamage, counterDamage, shieldBroken: null };
      } else {
        netDamage -= shield.amount;
        if (shield.explodeOnBreak) {
          shieldBroken = { radius: shield.explodeRadius || 95, damage: shield.explodeDmg || 60 };
        }
        this.buffs.delete("shield");
      }
    }
    this._lastShieldBroken = shieldBroken;

    // Yennefer / Morkvarg: Impede morte enquanto durar o efeito (mínimo 1 de HP)
    if (this.buffs.has("death_prevention") || this.buffs.has("undying")) {
      if (!options?.bypassShield) {
        this.hp = Math.max(1, this.hp - netDamage);
        return {
          damageTaken: netDamage,
          absorbed: false,
          isDead: false,
          reflectedDamage,
          counterDamage
        };
      }
    }

    this.hp = Math.max(0, this.hp - netDamage);
    if (!Number.isFinite(this.hp)) {
      this.hp = 1;
    }
    if (this.hp <= 0) {
      if (this.heroId === "olgierd" && (this._olgierdPassiveCdUntil || 0) <= now) {
        this._olgierdPassiveCdUntil = now + 120000;
        this.hp = 1;
        this.isDead = false;
        this.buffs.set("death_prevention", { expiresAt: now + 2000 });
        return { damageTaken: netDamage, absorbed: false, isDead: false, immortalSaved: true, reflectedDamage, counterDamage };
      }
      if (stanceMods.immortalSave && (this._immortalCdUntil || 0) <= now) {
        this._immortalCdUntil = now + 45000;
        this.hp = 1;
        this.isDead = false;
        this.buffs.set("invulnerable", { expiresAt: now + 2000 });
        return { damageTaken: netDamage, absorbed: false, isDead: false, immortalSaved: true, reflectedDamage, counterDamage };
      }
      this.hp = 0;
      this.isDead = true;
      this.isMoving = false;
    }

    if (this.hp > 0 && !this.isDead && netDamage > 0) {
      const roleCfg = getHeroEnergyRole(this.heroId);
      if (roleCfg.onHitTakenPct > 0) {
        if (!this._tankHitEnergyWindowEnd || now >= this._tankHitEnergyWindowEnd) {
          this._tankHitEnergyWindowEnd = now + 1000;
          this._tankHitEnergyPctGained = 0;
        }
        const remainingCap = Math.max(0, roleCfg.onHitTakenCapPctPerSec - (this._tankHitEnergyPctGained || 0));
        const grantPct = Math.min(remainingCap, roleCfg.onHitTakenPct);
        if (grantPct > 0) {
          this._tankHitEnergyPctGained = (this._tankHitEnergyPctGained || 0) + grantPct;
          this.energy = Math.min(this.maxEnergy, this.energy + Math.max(1, Math.round(this.maxEnergy * grantPct)));
        }
      }
    }

    return {
      damageTaken: netDamage,
      absorbed: false,
      isDead: this.isDead,
      reflectedDamage,
      counterDamage
    };
  }

  applyDeathPenalty() {
    this.isDead = true;
    this.isMoving = false;
    const noExpBuff = this.buffs?.get("no_exp_loss");
    if (noExpBuff && (!noExpBuff.expiresAt || noExpBuff.expiresAt > Date.now())) {
      return 0;
    }
    const currentExp = Number(this.exp) || 0;
    // Deduz apenas 2% da barra de EXP do nível atual (nunca regride de nível nem fica negativo)
    const expBarTotal = this.getExpRequired(this.level);
    const lostExp = Math.min(currentExp, Math.floor(expBarTotal * 0.02));
    this.exp = Math.max(0, currentExp - lostExp);
    return lostExp;
  }

  respawn(spawnX, spawnY) {
    this.isDead = false;
    this.hp = this.maxHp;
    this.energy = this.maxEnergy;
    this.x = spawnX;
    this.y = spawnY;
    this.spawnProtectionUntil = Date.now() + 2000; // 2s de invulnerabilidade de respawn
    this.buffs.clear();
    this.revertTransformation();
    this.isMoving = false;
  }

  canHeal(isItem = false) {
    if (this.isDead) return false;
    if (this._gaunterNoHealUntil && Date.now() < this._gaunterNoHealUntil) return false;
    if (this._noHealDecreeUntil && Date.now() < this._noHealDecreeUntil) return false;
    if (this.buffs.has("necro_antiheal")) return false;
    if (isItem && this.getEquippedPassives()?.blocksHealItems) return false;
    return true;
  }

  heal(amount, options = {}) {
    if (!Number.isFinite(Number(amount)) || Number(amount) <= 0) return { healed: 0, blocked: true };
    if (this.buffs.has("cursed_pact")) {
      const dmgAmt = Math.max(1, Math.round(Number(amount)));
      this.takeDamage(dmgAmt, true, { ignoreArmor: true });
      return { healed: 0, blocked: true, convertedToDamage: dmgAmt };
    }
    if (!this.canHeal(!!options.isItem)) return { healed: 0, blocked: true };
    const effAmt = this.buffs.has("antiheal") ? Number(amount) * 0.35 : Number(amount);
    const prevHp = Number.isFinite(this.hp) ? this.hp : 0;
    this.hp = Math.min(this.maxHp, prevHp + effAmt);
    if (!Number.isFinite(this.hp)) this.hp = 1;
    return { healed: Math.max(0, this.hp - prevHp), blocked: false };
  }

  getExpRequired(level) {
    const heroClass = gameData?.getHeroClass ? gameData.getHeroClass(this.heroId) : null;
    const defProf = HERO_EXP_PROFILES[String(this.heroId || "").toLowerCase()] || { base: 30, extra: 20, accA: 30, accB: 30 };
    let expParams = { ...defProf };
    try {
      if (typeof heroClass?.exp_curve === "string") {
        expParams = JSON.parse(heroClass.exp_curve);
      } else if (heroClass?.exp_curve) {
        expParams = heroClass.exp_curve;
      }
    } catch (e) {}
    const lvl = level || this.level || 1;
    return rpgMakerNextLevelExp(lvl, expParams);
  }

  addExp(amount, { skipImmediateSave = false } = {}) {
    const expMult = 1 + (Math.max(0, Number(this.expBoostPct || 0)) / 100);
    const gain = Math.max(0, Math.round((Number(amount) || 0) * expMult));
    if (gain <= 0) return { leveledUp: false, newLevel: this.level };
    this.exp += gain;
    let leveledUp = false;
    let expNeeded = this.getExpRequired(this.level);

    while (this.exp >= expNeeded && this.level < 150) {
      this.exp -= expNeeded;
      this.level += 1;
      this.recalculateStats();
      this.hp = this.maxHp;
      this.energy = this.maxEnergy;
      leveledUp = true;
      expNeeded = this.getExpRequired(this.level);
    }

    this.flags = this.flags || {};
    const prevMaxLvl = Number(this.flags.max_unlocked_level || 1);
    if (this.level > prevMaxLvl) {
      this.flags.max_unlocked_level = this.level;
      this._flagsDirty = true;
      this.markDirty?.("flags");
    }

    if (leveledUp && this.gameEngine?.io && this.socketId) {
      const skills = gameData.getSkillsForHero?.(this.heroId) || [];
      this.gameEngine.io.to(this.socketId).emit("skills_updated", {
        heroId: this.heroId,
        level: this.level,
        skills
      });
    }

    // Sempre marca dirty e persiste EXP/Level imediatamente (exceto quando o chamador já persiste na sequência)
    this.markDirty?.("experience");
    this.markDirty?.("level");
    if (!skipImmediateSave) {
      PersistenceManager.savePlayer(this).catch?.(() => {});
    }

    return { leveledUp, newLevel: this.level };
  }

  getActiveAura() {
    const now = Date.now();
    const defs = [
      ["aura_vitalidade", "#22c55e"],
      ["aura_imunidade", "#3b82f6"],
      ["aura_mana", "#a855f7"],
      ["aura_necromancia", "#111111"]
    ];
    for (const [key, color] of defs) {
      const b = this.buffs.get(key);
      if (b && b.expiresAt > now) {
        return { type: key, color: b.color || color, expiresAt: b.expiresAt };
      }
    }
    return null;
  }

  getActiveEffects() {
    const now = Date.now();
    const buffsArr = [];
    for (const [key, b] of this.buffs.entries()) {
      const remMs = Math.max(0, (b.expiresAt || 0) - now);
      if (b.expiresAt && remMs <= 0) continue;
      const { id: cid, def: se } = gameData?.resolveStatusEffect?.(key) || { id: key, def: null };
      const cat = String(se?.category || se?.type || "").toLowerCase();
      const isDebuff = PLAYER_DEBUFF_KEYS.has(key) || PLAYER_DEBUFF_KEYS.has(cid) || ["debuff", "cc", "dot"].includes(cat);
      const iconUrl = (se?.icon_url && String(se.icon_url).trim()) || `/assets/icons/status/${cid || key}.svg`;
      const tintColor = (se?.tint_color && String(se.tint_color).trim()) || (isDebuff ? "#e53e3e" : "#f6e05e");
      const label = se?.name || key;
      buffsArr.push({
        key: cid || key,
        name: label,
        label,
        iconUrl,
        tintColor,
        isDebuff,
        remainingMs: remMs,
        durationMs: Number(b.durationMs || se?.default_duration_ms || se?.duration_ms || remMs || 5000)
      });
    }
    return buffsArr;
  }

  getActiveDebuffCount() {
    const now = Date.now();
    let count = 0;
    for (const [k, b] of this.buffs.entries()) {
      if (b?.expiresAt && b.expiresAt <= now) continue;
      if (PLAYER_DEBUFF_KEYS.has(k)) count++;
    }
    return count;
  }

  toPublicSnapshot() {
    const snap = {
      id: this.id,
      name: this.username || this.name,
      username: this.username || this.name,
      heroId: this.heroId,
      sprite: this.transformedSprite || this.hero?.sprite_key || this.hero?.sprite || "geralt",
      transformSpriteKey: this.transformedSprite || null,
      x: Math.round(this.x),
      y: Math.round(this.y),
      hp: Math.round(this.hp),
      maxHp: this.maxHp,
      level: this.level,
      facing: this.facing,
      activeAura: this.getActiveAura()
    };
    const active = this.getActiveEffects();
    if (active.length > 0) {
      snap.effects = active.map((e) => ({ k: e.key, iconUrl: e.iconUrl, tint: e.tintColor, debuff: Boolean(e.isDebuff) }));
    }
    return snap;
  }

  toSnapshot() {
    return {
      id: this.id,
      userId: this.userId,
      socketId: this.socketId,
      isAdmin: !!this.isAdmin,
      gmGodMode: !!this.gmGodMode,
      gmInvisible: !!this.gmInvisible,
      name: this.username || this.name,
      username: this.username || this.name,
      heroName: this.hero?.name || this.name,
      heroId: this.heroId,
      mapId: this.mapId,
      mapEpoch: Number(this.mapEpoch || 1),
      title: this.hero?.title || "",
      archetype: this.hero?.archetype || "Herói de Teméria",
      description: this.hero?.description || "Personagem explorando os reinos do Continente.",
      sprite: this.transformedSprite || this.activeSkinSprite || this.hero?.sprite_key || this.hero?.sprite || "geralt",
      isTransformed: !!this.transformedSprite,
      transformedSprite: this.transformedSprite,
      x: Math.round(this.x),
      y: Math.round(this.y),
      lastMoveSeq: Number(this.lastMoveSeq || 0),
      facing: this.facing,
      isMoving: this.isMoving,
      hp: Math.round(this.hp),
      maxHp: this.maxHp,
      isDead: !!this.isDead,
      energy: Math.round(this.energy),
      maxEnergy: this.maxEnergy,
      level: this.level,
      exp: this.exp || 0,
      expToNext: this.getExpRequired(this.level),
      gold: this.gold,
      attack: this.attack,
      defense: this.defense,
      physAtk: this.physAtk,
      magicAtk: this.magicAtk,
      physDef: this.physDef,
      magicDef: this.magicDef,
      moveSpeed: this.moveSpeed,
      attackSpeedMs: this.attackSpeedMs,
      debuffResistance: this.debuffResistance,
      critResistance: this.critResistance,
      critDamageResistance: this.critDamageResistance ?? this.critResistance,
      critChance: this.critChance ?? 15,
      critDamage: this.critDamage ?? 165,
      evasion: this.evasion ?? 8,
      hpRegen: this.hpRegen ?? 6,
      energyRegen: this.energyRegen ?? 8,
      physResistance: this.physResistance ?? 10,
      elemResistance: this.elemResistance ?? 10,
      skillMasteryPct: Number(this.skillMasteryPct || 0),
      speed: Math.round(this.baseSpeed * this.getEffectiveSpeedMult()),
      partyId: this.partyId,
      activeStance: this.activeStance || "mode_a",
      isStealthed: this.buffs.has("stealth"),
      isMeditating: this.isMeditating,
      activeAura: this.getActiveAura(),
      spawnProtectionUntil: this.spawnProtectionUntil || 0
    };
  }

  toSelfStats() {
    const cooldownsObj = {};
    for (const [slot, time] of this.cooldowns.entries()) {
      cooldownsObj[slot] = Math.max(0, time - Date.now());
    }

    const buffsArr = this.getActiveEffects();

    const now = Date.now();
    const fakeRich = this._gaunterFakeRichUntil && now < this._gaunterFakeRichUntil;
    const flagsJson = JSON.stringify(this.flags || {});
    const sendFlags = this._flagsDirty || flagsJson !== this._lastSelfFlagsJson;
    if (sendFlags) {
      this._flagsDirty = false;
      this._lastSelfFlagsJson = flagsJson;
    }

    const payload = {
      hp: Math.round(this.hp),
      maxHp: this.maxHp,
      isDead: !!this.isDead,
      energy: Math.round(this.energy),
      maxEnergy: this.maxEnergy,
      level: this.level,
      exp: this.exp,
      expToNext: this.getExpRequired(this.level),
      gold: fakeRich ? 99999999 : this.gold,
      gaunterFakeRichUntil: fakeRich ? this._gaunterFakeRichUntil : 0,
      attack: this.attack,
      defense: this.defense,
      physAtk: this.physAtk,
      magicAtk: this.magicAtk,
      physDef: this.physDef,
      magicDef: this.magicDef,
      moveSpeed: this.moveSpeed,
      attackSpeedMs: this.attackSpeedMs,
      debuffResistance: this.debuffResistance,
      critResistance: this.critResistance,
      critDamageResistance: this.critDamageResistance ?? this.critResistance,
      critChance: this.critChance ?? 15,
      critDamage: this.critDamage ?? 165,
      evasion: this.evasion ?? 8,
      hpRegen: this.hpRegen ?? 6,
      energyRegen: this.energyRegen ?? 8,
      physResistance: this.physResistance ?? 10,
      elemResistance: this.elemResistance ?? 10,
      skillMasteryPct: Number(this.skillMasteryPct || 0),
      speed: Math.round(this.baseSpeed * this.getEffectiveSpeedMult()),
      activeStance: this.activeStance || "mode_a",
      isTransformed: !!this.transformedSprite,
      transformSpriteKey: this.transformedSprite || null,
      sprite: this.transformedSprite || this.activeSkinSprite || this.hero?.sprite_key || this.hero?.sprite || "geralt",
      activeSkinId: this.activeSkinId || null,
      activeSkinSprite: this.activeSkinSprite || null,
      florins: Number(this.florins || 0),
      vipActive: Boolean(this.vipActive),
      vipDaysRemaining: Number(this.vipDaysRemaining || 0),
      expBoosterExpiresAt: Number(this.expBoosterExpiresAt || 0),
      goldBoosterExpiresAt: Number(this.goldBoosterExpiresAt || 0),
      buffs: buffsArr,
      activeEffects: buffsArr,
      activeDebuffs: buffsArr.filter((b) => b.isDebuff),
      cooldowns: cooldownsObj,
      hasUrsullaCharm: Boolean(this.getEquippedPassives()?.ursullaCharm),
      ursullaCharmCdMs: Math.max(0, Number(this.ursullaCharmCooldownUntil || 0) - Date.now()),
      isAdmin: Boolean(this.isAdmin)
    };
    if (sendFlags) {
      payload.flags = this.flags || {};
    }
    return payload;
  }
}
