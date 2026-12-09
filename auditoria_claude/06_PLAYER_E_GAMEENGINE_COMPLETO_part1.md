## src/game/Player.js
```js
import { HEROES_DATA } from "./data/heroes.js";
import { CONFIG } from "../config/config.js";
import { PersistenceManager } from "../db/persistence.js";
import { gameData } from "./GameData.js";
import { rpgMakerNextLevelExp, calculateHeroBaseStats } from "./rpgMakerCurves.js";
import { getHeroStanceConfig } from "./data/HeroStances.js";
export const HERO_BASE_DODGE = {
 ciri: 18, syanna: 16, vlodimir: 14, dettlaff: 12,
 dandelion: 10, priscilla: 10, regis: 10,
 geralt: 8, lambert: 8, olgierd: 8, morkvarg: 7, cerys: 6, shani: 6,
 keira: 5, triss: 5, fringilla: 5, filippa: 4, yennefer: 4, dijkstra: 4,
 eskel: 3, hjalmar: 3, zoltan: 2, letho: 0
};
export class Player {
 constructor({ id, socketId, userId, name, heroId, x, y, mapId, hp, energy, level, exp, gold, flags, gameEngine }) {
 this.id = id;
 this.socketId = socketId;
 this.userId = userId;
 this.name = name;
 this.heroId = heroId;
 this.hero = HEROES_DATA[heroId] || HEROES_DATA.geralt;
 this.gameEngine = gameEngine || null;
 this.mapId = mapId || "pomarbranco";
 this.x = Number(x) || 680;
 this.y = Number(y) || 400;
 this.facing = "down";
 this.isMoving = false;
 this.level = level || 1;
 this.exp = exp || 0;
 this.gold = Number.isFinite(Number(gold)) ? Number(gold) : 50;
 this.flags = typeof flags === "string" ? JSON.parse(flags || "{}") : (flags || {});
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
 const configuredScale = Number(gameData.settings?.get("base_speed_scale"));
 this.speedScale = Number.isFinite(configuredScale) && configuredScale > 0
 ? configuredScale
 : (CONFIG.MOVEMENT?.BASE_SPEED_SCALE || 1.1);
 this.baseSpeed = this.moveSpeed * this.speedScale;
 this.cooldowns = new Map();
 this.buffs = new Map();
 this.isMeditating = false;
 this.meditateEndTime = 0;
 this.lastCombatTime = 0;
 this.transformedSprite = null;
 this.transformationExpiry = 0;
 this.transformationBonuses = null;
 this.activeStance = "mode_a";
 this.lastStanceToggle = 0;
 this.partyId = null;
 this.spawnProtectionUntil = 0;
 this.isDead = false;
 this.deathTime = 0;
 this.respawnAt = 0;
 this.inventory = [];
 this.lastMoveTime = Date.now();
 this.lastBudgetRefill = Date.now();
 this.moveBudget = this.baseSpeed * 1.2 + 96;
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
 isDirty() {
 return this.getDirtyFields().length > 0;
 }
 markSaved(snap = this.getSaveSnapshot(), savedGold = false) {
 this._lastSaved = { ...snap };
 if (savedGold) {
 this._goldPersistedValue = snap.gold;
 }
 }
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
 this.heroId = heroId;
 this.hero = HEROES_DATA[heroId] || HEROES_DATA.geralt;
 let parsedFlags = {};
 try {
 parsedFlags = typeof charRow.flags === "string" ? JSON.parse(charRow.flags || "{}") : (charRow.flags || {});
 } catch { parsedFlags = {}; }
 this.flags = parsedFlags;
 const maxUnlocked = Number(this.flags.max_unlocked_level || 1);
 this.level = Math.max(Number(charRow.level || 1), maxUnlocked);
 this.exp = charRow.experience || 0;
 this.gold = charRow.gold !== undefined && charRow.gold !== null ? Number(charRow.gold) : this.gold;
 this.activeStance = "mode_a";
 this.cooldowns.clear();
 this.buffs.clear();
 this.revertTransformation();
 this.invalidatePassivesCache();
 this.recalculateStats();
 this.hp = charRow.current_hp !== undefined && charRow.current_hp !== null ? Number(charRow.current_hp) : this.maxHp;
 this.energy = charRow.current_energy !== undefined && charRow.current_energy !== null ? Number(charRow.current_energy) : this.maxEnergy;
 this.attackSpeedMs = this.hero.attackSpeedMs || 800;
 this.debuffResistance = this.hero.debuffResistance || 15;
 this.critResistance = this.hero.critResistance || 15;
 this.lastHeroSwitch = Date.now();
 this.spawnProtectionUntil = Date.now() + 5000;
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
 const DEBUFF_KEYS = [
 "slow", "bleed", "poison", "burn", "weaken", "vulnerability",
 "armor_shred", "magic_shred", "blind", "fear", "silence",
 "root", "stun", "freeze", "antiheal", "sleep", "paralyze", "confusion_slow"
 ];
 for (const k of DEBUFF_KEYS) {
 this.buffs.delete(k);
 }
 }
 hasAnyDebuff() {
 const DEBUFF_KEYS = [
 "slow", "bleed", "poison", "burn", "weaken", "vulnerability",
 "armor_shred", "magic_shred", "blind", "fear", "silence",
 "root", "stun", "freeze", "antiheal", "sleep", "paralyze", "confusion_slow", "necro_antiheal"
 ];
 return DEBUFF_KEYS.some((k) => this.buffs.has(k));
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
 applyCC(effectType, durationMs = 2500) {
 if (this.buffs.has("cc_immune") || this.buffs.has("invulnerable") || this.buffs.has("aura_imunidade")) return false;
 const mods = this.getStanceMods();
 if ((effectType === "bleed" || effectType === "poison") && mods.bleedPoisonImmune) return false;
 if (effectType === "knockback" && mods.knockbackImmune) return false;
 this.buffs.set(effectType, { expiresAt: Date.now() + durationMs });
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
 recalculateStats() {
 this.invalidatePassivesCache();
 const heroClass = gameData?.getHeroClass ? (gameData.getHeroClass(this.heroId) || this.hero) : this.hero;
 const baseStats = calculateHeroBaseStats(this.level, heroClass);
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
 for (const item of (this.inventory || [])) {
 if (item.equipped === 1 && item.stat_bonus) {
 try {
 const stats = typeof item.stat_bonus === "string" ? JSON.parse(item.stat_bonus) : item.stat_bonus;
 const isWeapon = isWeaponItem(item);
 const dur = Number(item.durability ?? 100);
 const brokenWeapon = isWeapon && dur <= 0;
 const upgLvl = Math.max(0, Math.min(10, Number(item.upgrade_level || 0)));
 const upgMult = 1 + upgLvl * 0.12;
 if (!brokenWeapon) {
 const rawAtk = Number(stats.attack || stats.atk || stats.physAtk || 0);
 const rawMag = Number(stats.magic_atk || stats.magicAtk || stats.matk || 0);
 if (rawAtk) bonusAtk += Math.round(rawAtk * upgMult);
 if (rawMag) bonusMagicAtk += Math.round(rawMag * upgMult);
 }
 if (stats.defense || stats.def) bonusDef += Math.round(Number(stats.defense || stats.def) * upgMult);
 if (stats.magic_def || stats.magicDef || stats.mdef) bonusMagicDef += Math.round(Number(stats.magic_def || stats.magicDef || stats.mdef) * upgMult);
 if (stats.hp) bonusHp += Math.round(Number(stats.hp) * upgMult);
 if (stats.energy) bonusEnergy += Math.round(Number(stats.energy) * upgMult);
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
 } catch (e) {}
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
 const speedMult = Number(stanceMods.speedMult) || 1;
 this.maxHp = Math.round((baseStats.hp + bonusHp) * nwHpMult * auraHpMult);
 this.hp = Math.min(Number.isFinite(this.hp) ? this.hp : this.maxHp, this.maxHp);
 this.maxEnergy = Math.round((baseStats.energy + bonusEnergy) * auraEnMult);
 this.energy = Math.min(Number.isFinite(this.energy) ? this.energy : this.maxEnergy, this.maxEnergy);
 this.attack = baseStats.physAtk + bonusAtk;
 this.defense = Math.round((baseStats.physDef + bonusDef) * defMult);
 this.physAtk = this.attack;
 this.magicAtk = baseStats.magicAtk + bonusMagicAtk;
 this.physDef = this.defense;
 this.magicDef = Math.round((baseStats.magicDef + bonusMagicDef) * defMult);
 this.debuffResistance = Math.min(90, Math.max(0, (baseStats.debuffResistance || 0) + bonusResDebuff));
 this.critDamageResistance = Math.min(90, Math.max(0, (baseStats.critDamageResistance || 0) + bonusResCrit));
 this.critResistance = this.critDamageResistance;
 this.critChance = Math.min(95, Math.max(1, (baseStats.critChance || 15) + bonusCritChance));
 this.critDamage = Math.min(350, Math.max(125, (baseStats.critDamage || 165) + bonusCritDamage));
 this.evasion = Math.min(65, Math.max(0, (baseStats.evasion || 8) + bonusEvasion + (lodgeBuff ? Number(lodgeBuff.evasionBonus || 15) : 0)));
 this.hpRegen = Math.max(1, (baseStats.hpRegen || 6) + bonusHpRegen);
 this.energyRegen = Math.max(2, (baseStats.energyRegen || 8) + bonusEnergyRegen);
 this.physResistance = Math.min(75, Math.max(0, (baseStats.physResistance || 10) + bonusPhysRes));
 this.elemResistance = Math.min(75, Math.max(0, (baseStats.elemResistance || 10) + bonusElemRes));
 this.moveSpeed = Math.round((baseStats.speed + bonusSpeed) * speedMult);
 this.baseSpeed = this.moveSpeed * this.speedScale;
 }
 update(dt) {
 const now = Date.now();
 if (now >= this.rateLimitResetTime) {
 this.movePacketCount = 0;
 this.skillPacketCount = 0;
 this.rateLimitResetTime = now + 1000;
 }
 if (this.isMoving && now - this.lastMoveTime > 250) {
 this.isMoving = false;
 }
 if (this.isMeditating) {
 if (now >= this.meditateEndTime) {
 this.hp = this.maxHp;
 this.energy = this.maxEnergy;
 this.isMeditating = false;
 PersistenceManager.savePlayer(this);
 }
 return;
 }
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
 if (!this.isDead && this.hp > 0 && (key === "poison" || key === "bleed" || key === "burn")) {
 if (!buff.nextTickAt) buff.nextTickAt = now + 1000;
 if (now >= buff.nextTickAt) {
 buff.nextTickAt = now + 1000;
 const resPct = Math.min(60, Math.max(0, Number(this.debuffResistance || 0)));
 const basePct = key === "burn" ? 0.025 : (key === "bleed" ? 0.022 : 0.02);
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
 const dtSec = dt / 1000;
 const stanceMods = this.getStanceMods();
 if (stanceMods.combatRegenPctPerSec && this.hp > 0 && this.hp < this.maxHp && !this.isDead) {
 this.heal(this.maxHp * stanceMods.combatRegenPctPerSec * dtSec);
 }
 const hotBuff = this.buffs.get("heal_over_time");
 if (hotBuff && this.hp > 0 && this.hp < this.maxHp && !this.isDead) {
 const hotSt = gameData.getStatusEffect?.("heal_over_time");
 const hpPerSec = Number(hotBuff.hpPerSec) || Number(hotSt?.hot_heal) || 18;
 this.heal(hpPerSec * dtSec);
 }
 if (this.energy < this.maxEnergy && !this.isDead) {
 const enMult = Number(this.buffs.get("energy_regen_mult")?.mult || 1);
 const enRate = Math.max(2, Number(this.energyRegen || 8) * enMult);
 this.energy = Math.min(this.maxEnergy, this.energy + enRate * dtSec);
 }
 if (this.hp > 0 && this.hp < this.maxHp && !this.isDead) {
 const hpMult = Number(this.buffs.get("hp_regen_mult")?.mult || 1);
 const aretuzaPen = this.buffs.has("aretuza_glass") ? 0.5 : 1.0;
 const hpRate = Math.max(1, Number(this.hpRegen || 6) * hpMult * aretuzaPen);
 const inCombat = (now - this.lastCombatTime) <= 5000;
 const effectiveHpRate = inCombat ? (hpRate * 0.35) : hpRate;
 this.hp = Math.min(this.maxHp, this.hp + effectiveHpRate * dtSec);
 }
 }
 validateAndMove(newX, newY) {
 if (this.isDead) {
 this.isMoving = false;
 return { valid: false, reason: "Jogador derrotado não pode se mover." };
 }
 const now = Date.now();
 this.movePacketCount++;
 if (this.movePacketCount > CONFIG.ANTI_CHEAT.MAX_MOVE_PACKETS_PER_SEC) {
 return { valid: false, rateLimited: true, reason: "Taxa de movimento excedida." };
 }
 if (this.isMeditating) {
 this.isMeditating = false;
 }
 if (this.buffs.has("sleep") || this.buffs.has("paralyze") || this.buffs.has("stun") || this.buffs.has("freeze")) {
 this.isMoving = false;
 return { valid: false, reason: "Paralisado ou adormecido." };
 }
 let speedMult = 1.0;
 if (this.buffs.has("speed_boost") || this.buffs.has("speed_buff")) {
 const spdSt = gameData.getStatusEffect?.("speed_boost");
 speedMult += spdSt?.speed_mult ? (Number(spdSt.speed_mult) - 1.0) : 0.38;
 }
 if (this.buffs.has("stealth")) {
 speedMult += 0.20;
 }
 if (this.buffs.has("slow") || this.buffs.has("confusion_slow")) {
 const slowSt = gameData.getStatusEffect?.("slow");
 speedMult -= slowSt?.speed_mult ? (1.0 - Number(slowSt.speed_mult)) : 0.45;
 }
 const liveScale = Number(gameData.settings?.get("base_speed_scale"));
 if (Number.isFinite(liveScale) && liveScale > 0 && liveScale !== this.speedScale) {
 this.speedScale = liveScale;
 this.baseSpeed = this.moveSpeed * this.speedScale;
 }
 const effectiveSpeed = this.baseSpeed * speedMult;
 const elapsedSec = Math.max(0, Math.min(2.0, (now - (this.lastBudgetRefill || now)) / 1000));
 this.lastBudgetRefill = now;
 this.lastMoveTime = now;
 const maxBudget = effectiveSpeed * 1.5 + 110;
 const refillRate = effectiveSpeed * 1.35;
 this.moveBudget = Math.min(maxBudget, (this.moveBudget ?? maxBudget) + refillRate * elapsedSec);
 const dx = newX - this.x;
 const dy = newY - this.y;
 const dist = Math.hypot(dx, dy);
 if (dist < 0.1) {
 this.isMoving = false;
 return { valid: true };
 }
 if (dist > this.moveBudget) {
 if (this.spawnProtectionUntil && now < this.spawnProtectionUntil && Number.isFinite(newX) && Number.isFinite(newY) && dist <= 1200) {
 const mmProt = this.gameEngine?.mapManager;
 let clampedX = newX;
 let clampedY = newY;
 if (mmProt) {
 const curMapProt = mmProt.getMap(this.mapId);
 const maxWProt = (curMapProt && curMapProt.width && curMapProt.width > 200) ? curMapProt.width : ((curMapProt?.data?.width || 32) * 32);
 const maxHProt = (curMapProt && curMapProt.height && curMapProt.height > 200) ? curMapProt.height : ((curMapProt?.data?.height || 24) * 32);
 clampedX = Math.max(16, Math.min(maxWProt - 16, newX));
 clampedY = Math.max(16, Math.min(maxHProt - 16, newY));
 if (mmProt.isBlocked(this.mapId, clampedX, clampedY)) {
 return { valid: false, blocked: true, x: this.x, y: this.y };
 }
 }
 this.x = clampedX;
 this.y = clampedY;
 this.resetMovementBudget();
 return { valid: true };
 }
 return {
 valid: false,
 speedViolation: true,
 attemptedDist: dist,
 maxAllowed: this.moveBudget
 };
 }
 if (Math.abs(dx) > Math.abs(dy)) {
 this.facing = dx > 0 ? "right" : "left";
 } else {
 this.facing = dy > 0 ? "down" : "up";
 }
 let finalX = newX;
 let finalY = newY;
 let blockedCompletely = false;
 if (this.gameEngine && this.gameEngine.mapManager) {
 const mm = this.gameEngine.mapManager;
 const curMap = mm.getMap(this.mapId);
 const maxW = (curMap && curMap.width && curMap.width > 200) ? curMap.width : ((curMap?.data?.width || 32) * 32);
 const maxH = (curMap && curMap.height && curMap.height > 200) ? curMap.height : ((curMap?.data?.height || 24) * 32);
 const clampX = (v) => Math.max(16, Math.min(maxW - 16, v));
 const clampY = (v) => Math.max(16, Math.min(maxH - 16, v));
 const MAX_STEP = 8;
 const steps = Math.max(1, Math.ceil(dist / MAX_STEP));
 const stepX = dx / steps;
 const stepY = dy / steps;
 let curX = this.x;
 let curY = this.y;
 let movedAny = false;
 for (let s = 0; s < steps; s++) {
 const tryX = clampX(curX + stepX);
 const tryY = clampY(curY + stepY);
 if (!mm.isBlocked(this.mapId, tryX, tryY)) {
 curX = tryX;
 curY = tryY;
 movedAny = true;
 continue;
 }
 let slidThisStep = false;
 if (Math.abs(stepX) > 0.001 && !mm.isBlocked(this.mapId, tryX, curY)) {
 curX = tryX;
 movedAny = true;
 slidThisStep = true;
 }
 if (Math.abs(stepY) > 0.001 && !mm.isBlocked(this.mapId, curX, tryY)) {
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
 this.moveBudget = Math.max(0, this.moveBudget - actualDist);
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
 this.y = Math.max(16, Math.min(maxH - 16, finalY));
 this.isMoving = true;
 return { valid: true };
 }
 canCastSkill(skill) {
 if (this.isDead) {
 return { canCast: false, reason: "Você foi derrotado e não pode usar habilidades!" };
 }
 const now = Date.now();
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
 if ((this.buffs.has("stun") || this.buffs.has("freeze") || this.buffs.has("sleep") || this.buffs.has("paralyze")) && skill.effect_type !== "cleanse_and_atk_buff" && skill.effect_type !== "cleanse_and_energy") {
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
 this.cooldowns.set(String(slotKey), Date.now() + finalCd);
 }
 takeDamage(amount, isMagic = false, options = {}) {
 if (this.isDead) {
 return { damageTaken: 0, absorbed: true, isDead: true };
 }
 if (this.gmGodMode) {
 return { damageTaken: 0, absorbed: true, isDead: false, protected: true };
 }
 const now = Date.now();
 if (this.spawnProtectionUntil && now < this.spawnProtectionUntil) {
 return { damageTaken: 0, absorbed: true, isDead: false, protected: true };
 }
 if (Number(amount) <= 0) {
 return { damageTaken: 0, absorbed: true, isDead: false };
 }
 this.lastCombatTime = now;
 let reflectedDamage = 0;
 let counterDamage = 0;
 if (this.isMeditating) {
 this.isMeditating = false;
 }
 if (this.buffs.has("invulnerable")) {
 return { damageTaken: 0, absorbed: true, invulnerable: true, isDead: false };
 }
 const stanceMods = this.getStanceMods();
 const passives = this.getEquippedPassives();
 if (passives.ofieriZeroDmg5Pct && Math.random() < 0.05) {
 return { damageTaken: 0, absorbed: true, dodged: true, isDead: false };
 }
 const baseDodgePct = Math.max(0, Number(this.evasion ?? this.hero?.evasion ?? HERO_BASE_DODGE[String(this.heroId || "").toLowerCase()] ?? 0)) / 100;
 const dodgeChance = options.ignoreDodge
 ? 0
 : Math.min(0.65, baseDodgePct + (Number(stanceMods.dodgeChance) || 0) + (this.buffs.has("stealth") ? 0.35 : 0));
 if (dodgeChance > 0 && Math.random() < dodgeChance) {
 if (passives.teshamDodgeHeal) this.heal(Math.round(this.maxHp * 0.06));
 return { damageTaken: 0, absorbed: true, dodged: true, isDead: false };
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
 const reduction = effectiveDefense / (effectiveDefense + 100);
 let netDamage = Math.max(1, Math.round(amount * (1 - reduction)));
 const dmgTypeRes = Math.min(75, Math.max(0, Number(isMagic ? (this.elemResistance || 0) : (this.physResistance || 0))));
 if (dmgTypeRes > 0) {
 netDamage = Math.max(1, Math.round(netDamage * (1 - dmgTypeRes / 100)));
 }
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
 if (this.buffs.has("damage_reduction")) {
 netDamage = Math.max(1, Math.round(netDamage * 0.60));
 }
 if (this.buffs.has("parry")) {
 counterDamage = Math.max(10, Math.round(this.attack * 1.35));
 netDamage = Math.max(1, Math.round(netDamage * 0.20));
 } else if (stanceMods.counterHitPct) {
 counterDamage = Math.max(5, Math.round(this.attack * Number(stanceMods.counterHitPct)));
 }
 if (this.buffs.has("reflect")) {
 reflectedDamage += Math.max(5, Math.round(netDamage * 0.60));
 netDamage = Math.max(1, Math.round(netDamage * 0.55));
 }
 if (this.buffs.has("quen_reflect")) {
 const quenSt = gameData.getStatusEffect?.("quen_reflect");
 const reflectRatio = Number(quenSt?.shield_reflect ?? 0.35);
 reflectedDamage += Math.max(2, Math.round(netDamage * reflectRatio));
 netDamage = Math.round(netDamage * (1 - reflectRatio));
 }
 if (this.buffs.has("shield")) {
 const shield = this.buffs.get("shield");
 if (shield.amount >= netDamage) {
 shield.amount -= netDamage;
 return { damageTaken: 0, absorbed: true, isDead: false, reflectedDamage, counterDamage };
 } else {
 netDamage -= shield.amount;
 this.buffs.delete("shield");
 }
 }
 if (this.buffs.has("death_prevention") || this.buffs.has("undying")) {
 this.hp = Math.max(1, this.hp - netDamage);
 return {
 damageTaken: netDamage,
 absorbed: false,
 isDead: false,
 reflectedDamage,
 counterDamage
 };
 }
 this.hp = Math.max(0, this.hp - netDamage);
 if (this.hp <= 0) {
 this.hp = 0;
 this.isDead = true;
 this.isMoving = false;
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
 this.spawnProtectionUntil = Date.now() + 2000;
 this.buffs.clear();
 this.revertTransformation();
 this.isMoving = false;
 }
 heal(amount) {
 if (this._gaunterNoHealUntil && Date.now() < this._gaunterNoHealUntil) return;
 if (this.buffs.has("necro_antiheal")) return;
 const effAmt = this.buffs.has("antiheal") ? amount * 0.35 : amount;
 this.hp = Math.min(this.maxHp, this.hp + effAmt);
 }
 getExpRequired(level) {
 const heroClass = gameData?.getHeroClass ? gameData.getHeroClass(this.heroId) : null;
 let expParams = { base: 30, extra: 20, accA: 30, accB: 30 };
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
 while (this.exp >= expNeeded && this.level < 99) {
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
 this.markDirty?.("flags");
 }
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
 toSnapshot() {
 return {
 id: this.id,
 userId: this.userId,
 socketId: this.socketId,
 isAdmin: !!this.isAdmin,
 gmGodMode: !!this.gmGodMode,
 gmInvisible: !!this.gmInvisible,
 name: this.name,
 heroName: this.hero?.name || this.name,
 heroId: this.heroId,
 mapId: this.mapId,
 title: this.hero?.title || "",
 archetype: this.hero?.archetype || "Herói de Teméria",
 description: this.hero?.description || "Personagem explorando os reinos do Continente.",
 sprite: this.transformedSprite || this.hero?.sprite_key || this.hero?.sprite || "geralt",
 isTransformed: !!this.transformedSprite,
 transformedSprite: this.transformedSprite,
 x: Math.round(this.x),
 y: Math.round(this.y),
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
 speed: Math.round(this.baseSpeed),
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
 const DEBUFF_KEYS = new Set(["poison", "bleed", "burn", "stun", "slow", "root", "silence", "antiheal", "necro_antiheal", "charm_ally_attack"]);
 const BUFF_LABELS = {
 poison: { label: "Veneno", icon: "☠️" },
 bleed: { label: "Sangramento", icon: "🩸" },
 burn: { label: "Queimadura", icon: "🔥" },
 stun: { label: "Atordoado", icon: "💫" },
 slow: { label: "Lentidão", icon: "❄️" },
 shield: { label: "Escudo", icon: "🛡️" },
 cc_immune: { label: "Imune CC", icon: "⚡" },
 heal_over_time: { label: "Regeneração", icon: "💚" },
 stealth: { label: "Furtivo", icon: "👤" },
 reflect: { label: "Reflexão", icon: "🪞" },
 parry: { label: "Aparar", icon: "⚔️" }
 };
 const buffsArr = [];
 for (const [key, b] of this.buffs.entries()) {
 const meta = BUFF_LABELS[key] || { label: key, icon: DEBUFF_KEYS.has(key) ? "⚠️" : "✨" };
 buffsArr.push({
 key,
 name: meta.label,
 icon: meta.icon,
 isDebuff: DEBUFF_KEYS.has(key),
 icon_url: `/assets/icons/sk_meditate.png`,
 remainingMs: Math.max(0, b.expiresAt - Date.now())
 });
 }
 const now = Date.now();
 const fakeRich = this._gaunterFakeRichUntil && now < this._gaunterFakeRichUntil;
 return {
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
 speed: Math.round(this.baseSpeed),
 activeStance: this.activeStance || "mode_a",
 flags: this.flags || {},
 buffs: buffsArr,
 activeDebuffs: buffsArr.filter((b) => b.isDebuff),
 cooldowns: cooldownsObj
 };
 }
}
```
