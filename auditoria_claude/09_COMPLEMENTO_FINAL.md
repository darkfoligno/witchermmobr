# 09 - Complemento Final

// FILE: src/game/CombatSystem.js (L793-L1589)
```js
 }
 if (eff === "lifesteal_aoe") {
 lifestealRatio = Math.max(lifestealRatio, 0.35);
 player.buffs.set("lifesteal_buff", { expiresAt: Date.now() + buffDur });
 }
 if (eff === "lifesteal_party_aoe") {
 lifestealRatio = Math.max(lifestealRatio, 0.25);
 const allyVampHeal = Math.max(15, Math.round(totalDamageDealt * 0.25));
 this.healAlliesInRadius(player, 180, allyVampHeal, false, events);
 }
 if (lifestealRatio > 0) {
 const vampHeal = Math.max(1, Math.round(totalDamageDealt * lifestealRatio));
 player.heal(vampHeal);
 this.engine?.onGaunterPlayerHeal?.(player);
 events.push({ type: "heal", playerId: player.id, amount: vampHeal });
 }
 }
 if (eff === "retreat_slow" || eff === "retreat_cleanse" || eff === "knockback_and_retreat") {
 if (eff === "retreat_cleanse") {
 player.cleanseDebuffs();
 player.buffs.set("speed_buff", { expiresAt: Date.now() + buffDur });
 }
 if (Number(skill.range || 0) > 0) {
 const backAngle = aimAngle + Math.PI;
 const destX = fromX + Math.cos(backAngle) * 115;
 const destY = fromY + Math.sin(backAngle) * 115;
 movedPlayer = this.movePlayerSafely(player, destX, destY, events) || movedPlayer;
 }
 }
 this.applyCustomStateIfAny(skill, player, events);
 return this.buildSkillResult(skill, effectiveCd, impactX, impactY, aimAngle, player, resolvedTargetId, events, fromX, fromY, movedPlayer);
 }
 dealSkillDamageToMonster(player, mon, skill, stanceMods, events, opts = {}) {
 const eff = skill.effect_type || "damage";
 const hitScale = opts.hitScale ?? 1.0;
 const applySecondary = opts.applySecondary !== false;
 const targetCount = opts.targetCount || 1;
 if (stanceMods.revealStealth || eff === "reveal_and_shred") {
 mon.isInvisible = false;
 }
 let extraCrit = (Number(skill.crit_bonus) || 0) + (Number(stanceMods.critBonus) || 0);
 if (eff === "pierce_crit") extraCrit += 0.35;
 let forceCrit = false;
 if (eff === "multi_blink_crit") forceCrit = true;
 if (eff === "crit_if_debuffed" && mon.ccEffects.size > 0) forceCrit = true;
 if (eff === "crit_if_marked" && (mon.ccEffects.has("vulnerability") || mon.ccEffects.has("armor_shred") || mon.ccEffects.size > 0)) {
 forceCrit = true;
 }
 if (eff === "crit_bonus_poisoned" && (mon.ccEffects.has("poison") || mon.ccEffects.has("bleed"))) {
 forceCrit = true;
 }
 if (player.buffs.has("crit_boost")) {
 forceCrit = true;
 player.buffs.delete("crit_boost");
 }
 const arenaCritAdd = Math.min(0.50, Number(player._arenaMods?.critPct || 0) / 100);
 const monCritResPct = Number(mon.critResistance || mon.template?.crit_resistance || 0);
 const monCritImmune = monCritResPct >= 100 || (Array.isArray(mon.specialBehaviors?.immunities) && mon.specialBehaviors.immunities.includes("crit"));
 const isCrit = !monCritImmune && (forceCrit || this.rollCritical(player, extraCrit + arenaCritAdd, mon));
 if (player.buffs.has("blind") && Math.random() < 0.50) {
 events.push({
 type: "combat_hit",
 targetId: mon.instanceId,
 damage: 0,
 isCrit: false,
 isDead: false,
 missed: true,
 x: mon.x,
 y: mon.y,
 effect: "blind_miss"
 });
 return 0;
 }
 let rawDmg;
 if (skill.formula && skill.formula.trim() && skill.formula.trim() !== "0") {
 const fStr = skill.formula;
 const isHeavyHybrid = /a\.atk\s*\*\s*(?:[2-9]|1\.[89])/.test(fStr) && /a\.mat\s*\*\s*(?:[2-9]|1\.[89])/.test(fStr);
 if (isHeavyHybrid) {
 const pAtk = Number(player.physAtk || player.attack || 10);
 const mAtk = Number(player.magicAtk || 10);
 const weightedAttacker = {
 ...player,
 physAtk: pAtk >= mAtk ? pAtk : Math.round(pAtk * 0.55),
 attack: pAtk >= mAtk ? pAtk : Math.round(pAtk * 0.55),
 magicAtk: mAtk > pAtk ? mAtk : Math.round(mAtk * 0.55)
 };
 rawDmg = this.evaluateFormula(fStr, weightedAttacker, mon);
 } else {
 rawDmg = this.evaluateFormula(fStr, player, mon);
 }
 } else {
 rawDmg = Math.round(player.attack * (Number(skill.damage_multiplier) || 1.2));
 }
 if (!rawDmg || rawDmg <= 0) {
 rawDmg = Math.max(14, Math.round((player.attack || 25) * 1.15 + (player.magicAtk || 0) * 0.35));
 }
 const baseSkillDmg = Math.max(1, rawDmg);
 rawDmg *= hitScale;
 const monLvl = Number(mon.level || mon.template?.level || 1);
 const plyLvl = Number(player.level || 1);
 const lvlMult = monLvl > plyLvl
 ? (1 - Math.min(10, monLvl - plyLvl) * 0.04)
 : Math.min(2.5, 1 + (plyLvl - monLvl) * 0.05);
 rawDmg *= lvlMult;
 const isMagic = MAGIC_HEROES.has(player.heroId) ||
 ["Fire", "Thunder", "Ice", "Holy", "Magic", "Laser", "Meteor", "Darkness", "Curse", "Sonic", "song", "arcane", "lightning"].some(k => String(skill.animation_id || "").includes(k));
 if (stanceMods.dmgMult) rawDmg *= Number(stanceMods.dmgMult);
 if (isMagic && stanceMods.magicDmgMult) rawDmg *= Number(stanceMods.magicDmgMult);
 if (["aoe_enemies", "area_target"].includes(skill.target_mode) && stanceMods.aoeDmgMult) {
 rawDmg *= Number(stanceMods.aoeDmgMult);
 }
 if (targetCount === 1 && stanceMods.singleTargetDmgMult) {
 rawDmg *= Number(stanceMods.singleTargetDmgMult);
 }
 if ((mon.isBoss || mon.template?.is_boss) && stanceMods.bossDmgMult) {
 rawDmg *= Number(stanceMods.bossDmgMult);
 }
 if (stanceMods.missingHpScaleMax) {
 const missingPct = Math.max(0, 1 - (player.hp / Math.max(1, player.maxHp)));
 rawDmg *= (1 + missingPct * Number(stanceMods.missingHpScaleMax));
 }
 if (eff === "decoy_explosion" && stanceMods.cloneDmgMult) {
 rawDmg *= Number(stanceMods.cloneDmgMult);
 }
 if ((eff === "summon_minions" || skill.id === "dijkstra_5") && stanceMods.trapMinionDmgMult) {
 rawDmg *= Number(stanceMods.trapMinionDmgMult);
 }
 const isBossTarget = Boolean(mon.isBoss || mon.template?.is_boss);
 if (eff === "giant_slayer" && isBossTarget) rawDmg *= 1.50;
 if (eff === "execute" && (mon.hp / Math.max(1, mon.maxHp)) <= 0.35) rawDmg *= 1.60;
 if (eff === "bleed_amp" && (mon.ccEffects.has("bleed") || player.hp < player.maxHp * 0.50)) rawDmg *= 1.50;
 if (eff === "crit_bonus_poisoned") {
 const debCnt = Math.min(3, mon.ccEffects.size);
 if (debCnt > 0) rawDmg *= (1 + debCnt * 0.15);
 }
 if (eff === "detonate_traps" && (mon.ccEffects.has("root") || mon.ccEffects.has("slow") || mon.ccEffects.has("burn") || mon.ccEffects.has("poison"))) {
 rawDmg *= 1.45;
 }
 if (eff === "blood_transfusion" && (mon.ccEffects.has("bleed") || !isBossTarget)) rawDmg *= 1.45;
 if (skill.id === "cerys_7" && isBossTarget) rawDmg *= 1.35;
 if (skill.id === "ciri_3" && player.moveSpeed > Number(mon.moveSpeed || mon.template?.move_speed || 100)) rawDmg *= 1.25;
 if (skill.id === "ciri_7" && player.hp < player.maxHp * 0.40) rawDmg *= 2.0;
 if (skill.id === "dettlaff_7" && mon.ccEffects.has("bleed")) rawDmg *= 1.40;
 if (skill.id === "dijkstra_7" && (mon.ccEffects.has("vulnerability") || monLvl < plyLvl)) rawDmg *= 1.50;
 if (skill.id === "fringilla_7" && (player.buffs.has("stealth") || mon.hp > mon.maxHp * 0.70)) rawDmg *= 1.35;
 if (skill.id === "hjalmar_7" && player.hp < player.maxHp * 0.35) rawDmg *= 1.60;
 if (skill.id === "priscilla_7" && ((mon.template?.magic_attack || 0) >= 30 || isBossTarget)) rawDmg *= 1.40;
 if (skill.id === "zoltan_7" && Number(mon.moveSpeed || mon.template?.move_speed || 100) > player.moveSpeed) rawDmg *= 1.35;
 if (skill.id === "zoltan_2" && (mon.shield > 0 || mon.buffs?.has?.("shield"))) {
 mon.shield = 0;
 mon.buffs?.delete?.("shield");
 }
 if (player.buffs.has("atk_buff")) rawDmg *= 1.25;
 if (player.buffs.has("magic_weapon_buff")) rawDmg *= 1.30;
 if (player.buffs.has("bard_damage_boost")) rawDmg *= 1.40;
 if (player.buffs.has("chaos_channeling")) rawDmg *= 1.50;
 if (player.transformedSprite || player.buffs.has("transformation")) {
 const atkBonus = player.transformationBonuses?.atkBonus || 1.5;
 rawDmg *= atkBonus;
 }
 for (const buffKey of player.buffs.keys()) {
 if (["bard_damage_boost", "chaos_channeling", "transformation", "atk_buff", "magic_weapon_buff"].includes(buffKey)) continue;
 const customSt = gameData.getStatusEffect?.(buffKey);
 if (customSt && Number(customSt.attack_mult) && Number(customSt.attack_mult) !== 1) {
 rawDmg *= Number(customSt.attack_mult);
 }
 }
 if (isCrit) {
 let targetCritRes = (mon.critResistance || mon.template?.crit_resistance || 0) / 100;
 if (eff === "multi_blink_crit") targetCritRes *= 0.70;
 const heroCritDmgMult = Math.max(1.25, Number(player.critDamage || 165) / 100);
 const ekhBonus = (isMagic && player.buffs.has("ekhidna_magic_crit")) ? Number(player.buffs.get("ekhidna_magic_crit").critDmgBonus || 0.35) : 0;
 const syannaBonus = (skill.id === "syanna_7" && (player.buffs.has("stealth") || mon.ccEffects.has("poison") || mon.ccEffects.has("bleed"))) ? 0.30 : 0;
 const baseCritMult = heroCritDmgMult + (Number(stanceMods.critDmgAdd) || 0) + ekhBonus + syannaBonus;
 const critMult = Math.max(1.25, baseCritMult * (1 - targetCritRes * 0.5));
 rawDmg *= critMult;
 }
 const eqPassives = player.getEquippedPassives ? player.getEquippedPassives() : {};
 if (player.buffs.has("random_dmg_boost")) {
 const rb = player.buffs.get("random_dmg_boost");
 const pct = (rb.minPct || 10) + Math.random() * ((rb.maxPct || 100) - (rb.minPct || 10));
 rawDmg *= (1 + pct / 100);
 }
 if (player.buffs.has("aretuza_glass")) rawDmg *= 2.0;
 if (player.buffs.has("full_hp_buff") && player.hp >= player.maxHp * 0.99) rawDmg *= 1.35;
 if (eqPassives.fullHpBonus && player.hp >= player.maxHp * 0.99) rawDmg *= 1.20;
 if (eqPassives.bossBonus && (mon.isBoss || mon.template?.is_boss)) rawDmg *= 1.20;
 if (eqPassives.aerondight && Number(player.aerondightStacks || 0) > 0) {
 rawDmg *= (1 + Math.min(0.40, Number(player.aerondightStacks) * 0.02));
 }
 if (eqPassives.tlareg2PctHp) rawDmg += Math.round((mon.maxHp || 200) * 0.02);
 if (eqPassives.dagonHitkill1Pct && !(mon.isBoss || mon.template?.is_boss) && Math.random() < 0.01) {
 rawDmg = Math.max(rawDmg, (mon.hp || 9999) + 999);
 }
 if (eqPassives.bloodsword && Math.random() < 0.20) {
 mon.applyCC?.("bleed", 4000, { dps: Math.max(6, Math.round(rawDmg * 0.12)), attacker: player });
 player.heal(Math.max(2, Math.round(rawDmg * 0.05)));
 }
 if (player.buffs.has("ekimmu_hit_cd")) {
 const ek = player.buffs.get("ekimmu_hit_cd");
 player.energy = Math.min(player.maxEnergy, player.energy + (ek.energyOnHit || 12));
 for (const [sl, exp] of player.cooldowns.entries()) {
 player.cooldowns.set(sl, Math.max(Date.now(), exp - (ek.cdReduceMs || 2000)));
 }
 }
 const isLambertRanged = player.heroId === "lambert" && (Number(skill.range || 0) >= 140 || Number(skill.slot) === 1 || ["line", "nearest", "area_target"].includes(skill.target_mode));
 if (isLambertRanged) {
 rawDmg *= 0.62;
 }
 const distToMon = Math.hypot(mon.x - player.x, mon.y - player.y);
 const isRangedShot = isLambertRanged || Number(skill.range || 0) >= 170;
 if (isRangedShot && distToMon > 200) {
 const longRangeMissChance = Math.min(0.45, ((distToMon - 200) / 260) * 0.45);
 if (Math.random() < longRangeMissChance) {
 events.push({
 type: "combat_hit",
 targetId: mon.instanceId,
 damage: 0,
 isCrit: false,
 isDead: false,
 dodged: true,
 missed: true,
 x: mon.x,
 y: mon.y,
 effect: "range_miss"
 });
 return 0;
 }
 }
 const maxCombinedDmg = Math.max(10, Math.round(baseSkillDmg * 4.5));
 rawDmg = Math.min(maxCombinedDmg, Math.max(1, Math.round(rawDmg)));
 const boostedDmg = WitcherItemEffects.onDealDamage(player, mon, rawDmg, skill);
 const ignoreDef = eff === "pierce_crit" || skill.formula?.includes("+ 40") || skill.formula?.includes("+ 85");
 const armorPenPct = Number(stanceMods.armorPenPct) || (skill.id === "olgierd_8" ? 50 : (skill.id === "geralt_8" ? 40 : 0));
 const isFire = eff === "burn" || /igni|fire|meteor|chama|fogo|brasa|incendi|sodden|inferno/i.test(`${skill.name || ""} ${skill.animation_id || ""}`);
 const res = mon.takeDamage(boostedDmg, player, isMagic, isMagic ? "magic" : "physical", {
 ignoreDef,
 armorPenPct,
 isCrit,
 isFire,
 levelScaled: true
 });
 const diedNow = Boolean(res.isDead || (mon.hp <= 0 && mon.state === "DEAD"));
 if (applySecondary && !res.immune && !diedNow && mon.state !== "DEAD") {
 this.applySecondarySkillEffectsToMonster(player, mon, skill, stanceMods, res.damageTaken, events, opts);
 }
 if (res.immune || res.blocked || res.dodged || res.intangible) {
 events.push({
 type: "combat_hit",
 targetId: mon.instanceId,
 damage: 0,
 isCrit: false,
 isDead: false,
 immune: Boolean(res.immune),
 blocked: Boolean(res.blocked),
 dodged: Boolean(res.dodged),
 intangible: Boolean(res.intangible),
 x: mon.x,
 y: mon.y
 });
 } else {
 events.push({
 type: "combat_hit",
 targetId: mon.instanceId,
 damage: res.damageTaken,
 isCrit,
 isDead: diedNow,
 x: mon.x,
 y: mon.y,
 effect: eff
 });
 }
 if (res.reflected && res.reflected > 0) {
 events.push({
 type: "combat_hit",
 targetId: player.id,
 damage: res.reflected,
 isReflected: true,
 x: player.x,
 y: player.y
 });
 }
 if (diedNow) {
 if (skill.id === "letho_8") {
 const cd8 = player.cooldowns.get("8");
 if (cd8) player.cooldowns.set("8", Math.max(Date.now(), cd8 - 10000));
 }
 this.engine.handleMonsterDeath(mon, player).catch((err) => console.error("[DEATH ERR]", err));
 }
 return res.damageTaken || 0;
 }
 applySecondarySkillEffectsToMonster(player, mon, skill, stanceMods, damageDealt, events, opts = {}) {
 const eff = skill.effect_type || "damage";
 const debuffRes = mon.debuffResistance || mon.template?.debuff_resistance || 0;
 if (debuffRes >= 100) return;
 const debuffMult = (Number(stanceMods.debuffDurationMult) || 1.0) * Math.max(0.35, 1 - debuffRes / 160);
 let dur = Math.max(600, Math.round((Number(skill.duration_ms) || 3000) * debuffMult));
 if ((eff === "stun" || eff === "shield_and_stun") && stanceMods.stunDurationMult) {
 dur = Math.round(dur * Number(stanceMods.stunDurationMult));
 }
 const baseDotDps = Math.max(8, Math.round(damageDealt * 0.22));
 const HARD_CC_SET = new Set(["stun", "freeze", "root", "fear", "silence", "blind", "sleep", "paralyze"]);
 const applyMonCC = (ccName, customDur = dur, extra = {}) => {
 if ((Math.random() * 100) < debuffRes * 0.65 && !["taunt", "armor_shred", "magic_shred", "vulnerability"].includes(ccName)) {
 return;
 }
 let finalDur = customDur;
 if (HARD_CC_SET.has(ccName)) {
 const nowCc = Date.now();
 if (!mon._ccDrHistory) mon._ccDrHistory = new Map();
 const rec = mon._ccDrHistory.get(ccName);
 if (!rec || nowCc - rec.windowStart > 10000) {
 mon._ccDrHistory.set(ccName, { count: 1, windowStart: nowCc });
 } else {
 rec.count += 1;
 if (rec.count === 2) finalDur = Math.max(400, Math.round(customDur * 0.70));
 else if (rec.count === 3) finalDur = Math.max(300, Math.round(customDur * 0.50));
 else return;
 }
 }
 mon.applyCC(ccName, finalDur, { ...extra, attacker: player });
 };
 switch (eff) {
 case "stun":
 case "dash_stun":
 case "giant_slayer":
 case "shield_and_stun": {
 const isNonBoss = !(mon.isBoss || mon.template?.is_boss);
 const stunDur = (skill.id === "dijkstra_4" && isNonBoss) ? 3000 : ((skill.id === "geralt_7" && isNonBoss) ? 2500 : dur);
 applyMonCC("stun", stunDur);
 if (skill.id === "geralt_7") {
 applyMonCC("slow", 3000);
 applyMonCC("weaken", 4000);
 }
 break;
 }
 case "freeze":
 applyMonCC("freeze");
 break;
 case "root":
 applyMonCC("root");
 break;
 case "slow":
 case "leap_slow":
 case "retreat_slow":
 applyMonCC("slow");
 if (skill.id === "zoltan_7" && Number(mon.moveSpeed || mon.template?.move_speed || 100) > player.moveSpeed) {
 applyMonCC("root", 1500);
 }
 break;
 case "blind":
 applyMonCC("blind");
 break;
 case "silence":
 applyMonCC("silence");
 break;
 case "fear":
 applyMonCC("fear");
 break;
 case "taunt":
 applyMonCC("taunt", dur, { tauntedByPlayerId: player.id });
 break;
 case "weaken":
 applyMonCC("weaken");
 break;
 case "armor_shred":
 case "reveal_and_shred":
 applyMonCC("armor_shred");
 break;
 case "magic_shred":
 applyMonCC("magic_shred");
 break;
 case "vulnerability":
 applyMonCC("vulnerability");
 break;
 case "pierce_crit":
 if (skill.id === "olgierd_8") {
 applyMonCC("bleed", 4000, { dps: baseDotDps });
 }
 break;
 case "crit_bonus_poisoned":
 if (skill.id === "syanna_8") {
 applyMonCC("poison", 5000, { dps: baseDotDps });
 }
 break;
 case "burn": {
 const dps = Math.round(baseDotDps * (Number(stanceMods.burnDmgMult) || 1.0));
 applyMonCC("burn", dur, { dps });
 break;
 }
 case "bleed":
 case "bleed_amp": {
 const dps = Math.round(baseDotDps * (Number(stanceMods.bleedDmgMult) || 1.0));
 applyMonCC("bleed", dur, { dps });
 break;
 }
 case "poison": {
 const dps = Math.round(baseDotDps * (Number(stanceMods.poisonDmgMult) || 1.0));
 applyMonCC("poison", dur, { dps });
 break;
 }
 case "poison_and_slow": {
 const dps = Math.round(baseDotDps * (Number(stanceMods.poisonDmgMult) || 1.0));
 applyMonCC("poison", dur, { dps });
 applyMonCC("slow", dur);
 break;
 }
 case "poison_and_antiheal": {
 const dps = Math.round(baseDotDps * (Number(stanceMods.poisonDmgMult) || 1.0));
 applyMonCC("poison", dur, { dps });
 applyMonCC("antiheal", dur);
 break;
 }
 case "knockback":
 case "knockback_and_retreat":
 case "knockback_and_party_def": {
 const angle = Math.atan2(mon.y - player.y, mon.x - player.x);
 mon.moveWithSliding(Math.cos(angle), Math.sin(angle), 52);
 break;
 }
 case "pull": {
 const cx = opts.pullCenterX ?? player.x;
 const cy = opts.pullCenterY ?? player.y;
 const dx = cx - mon.x;
 const dy = cy - mon.y;
 const d = Math.hypot(dx, dy);
 if (d > 14) {
 mon.moveWithSliding(dx, dy, Math.min(72, d - 10));
 }
 applyMonCC("slow", 2000);
 break;
 }
 }
 if (player.buffs.has("poison_weapon_buff") || (stanceMods.onHitPoisonChance && Math.random() < Number(stanceMods.onHitPoisonChance))) {
 const dps = Math.round(baseDotDps * 0.85 * (Number(stanceMods.poisonDmgMult) || 1.0));
 applyMonCC("poison", 3500, { dps });
 }
 if (stanceMods.onHitBleedChance && Math.random() < Number(stanceMods.onHitBleedChance)) {
 const dps = Math.round(baseDotDps * 0.85 * (Number(stanceMods.bleedDmgMult) || 1.0));
 applyMonCC("bleed", 3000, { dps });
 }
 if (stanceMods.onHitSlowMs) {
 applyMonCC("slow", Number(stanceMods.onHitSlowMs));
 }
 if (stanceMods.onHitWeakenMs) {
 applyMonCC("weaken", Number(stanceMods.onHitWeakenMs));
 }
 if (stanceMods.onHitArmorShredMs) {
 applyMonCC("armor_shred", Number(stanceMods.onHitArmorShredMs));
 }
 }
 resolveTargetsForSkill(player, skill, lockedTarget, impactX, impactY, baseRange) {
 const mode = skill.target_mode || "nearest";
 const effectiveRange = Math.max(baseRange, 75);
 if (mode === "aoe_self" || mode === "aoe_enemies") {
 const aoeR = mode === "aoe_self"
 ? Math.min(180, Math.max(95, Number(skill.radius) || effectiveRange))
 : Math.min(240, effectiveRange);
 const list = this.findMonstersInRange(player, aoeR);
 if (lockedTarget && !list.includes(lockedTarget)) {
 const d = Math.hypot(lockedTarget.x - player.x, lockedTarget.y - player.y);
 if (d <= aoeR + 35) list.unshift(lockedTarget);
 }
 return list;
 }
 if (mode === "area_target") {
 const aoeRadius = Math.min(175, Math.max(95, Number(skill.radius) || 120));
 const list = this.findMonstersInRange(player, aoeRadius, impactX, impactY);
 if (lockedTarget && !list.includes(lockedTarget)) {
 const d = Math.hypot(lockedTarget.x - impactX, lockedTarget.y - impactY);
 if (d <= aoeRadius + 40) list.unshift(lockedTarget);
 }
 return list;
 }
 if (mode === "line") {
 const lineTargets = this.findMonstersInLineAll(player, impactX, impactY, effectiveRange, 52);
 if (lockedTarget && !lineTargets.includes(lockedTarget)) {
 const d = Math.hypot(lockedTarget.x - player.x, lockedTarget.y - player.y);
 if (d <= effectiveRange + 55) lineTargets.unshift(lockedTarget);
 }
 return lineTargets;
 }
 if (lockedTarget) {
 const dist = Math.hypot(lockedTarget.x - player.x, lockedTarget.y - player.y);
 if (dist <= effectiveRange + 40) {
 return [lockedTarget];
 }
 }
 if (effectiveRange >= 150) {
 const inLine = this.findMonstersInLine(player, impactX, impactY, effectiveRange);
 if (inLine.length > 0) return inLine;
 }
 const nearby = this.findMonstersInRange(player, effectiveRange);
 nearby.sort((a, b) => Math.hypot(a.x - player.x, a.y - player.y) - Math.hypot(b.x - player.x, b.y - player.y));
 return nearby.length > 0 ? [nearby[0]] : [];
 }
 movePlayerSafely(player, destX, destY, events) {
 if (!Number.isFinite(destX) || !Number.isFinite(destY)) return false;
 const dx = destX - player.x;
 const dy = destY - player.y;
 const dist = Math.hypot(dx, dy);
 if (!Number.isFinite(dist) || dist < 4) return false;
 let finalX = destX;
 let finalY = destY;
 const mm = this.engine?.mapManager;
 if (mm) {
 const curMap = mm.getMap(player.mapId);
 const maxW = (curMap && curMap.width && curMap.width > 200) ? curMap.width : ((curMap?.data?.width || 32) * 32);
 const maxH = (curMap && curMap.height && curMap.height > 200) ? curMap.height : ((curMap?.data?.height || 24) * 32);
 const clampX = (v) => Math.max(20, Math.min(maxW - 20, v));
 const clampY = (v) => Math.max(20, Math.min(maxH - 20, v));
 const steps = Math.min(64, Math.max(1, Math.ceil(dist / 8)));
 const stepX = dx / steps;
 const stepY = dy / steps;
 let curX = player.x;
 let curY = player.y;
 let moved = false;
 for (let i = 0; i < steps; i++) {
 const tryX = clampX(curX + stepX);
 const tryY = clampY(curY + stepY);
 if (!mm.isBlocked(player.mapId, tryX, tryY)) {
 curX = tryX;
 curY = tryY;
 moved = true;
 } else if (!mm.isBlocked(player.mapId, tryX, curY)) {
 curX = tryX;
 moved = true;
 } else if (!mm.isBlocked(player.mapId, curX, tryY)) {
 curY = tryY;
 moved = true;
 } else {
 break;
 }
 }
 if (!moved) return false;
 finalX = Math.round(curX);
 finalY = Math.round(curY);
 } else {
 finalX = Math.round(destX);
 finalY = Math.round(destY);
 }
 player.x = finalX;
 player.y = finalY;
 events.push({
 type: "teleport",
 playerId: player.id,
 x: finalX,
 y: finalY
 });
 return true;
 }
 computeSupportPower(skill, player, stanceMods) {
 let val = 0;
 if (skill.formula && skill.formula.trim()) {
 const evaluated = this.evaluateFormula(skill.formula, player, player);
 val = Number.isFinite(Number(evaluated)) ? Number(evaluated) : 0;
 }
 if (!Number.isFinite(val) || val <= 0) {
 val = Math.round((Number(player.maxHp) || 100) * 0.32);
 }
 if (stanceMods?.healMult && Number.isFinite(Number(stanceMods.healMult))) {
 val = Math.round(val * Number(stanceMods.healMult));
 }
 return Math.max(30, Math.round(Number.isFinite(val) ? val : 30));
 }
 healAlliesInRadius(player, radius, amount, includeSelf = false, events = [], extra = {}) {
 if (includeSelf) {
 player.heal(amount);
 this.engine?.onGaunterPlayerHeal?.(player);
 events.push({ type: "heal", playerId: player.id, amount });
 }
 for (const ally of this.engine.players.values()) {
 if (ally.id !== player.id && ally.mapId === player.mapId && ally.hp > 0 && !ally.isDead) {
 if (player.partyId && ally.partyId !== player.partyId) continue;
 if (Math.hypot(ally.x - player.x, ally.y - player.y) <= radius) {
 if (extra.cleanse && typeof ally.cleanseDebuffs === "function") {
 ally.cleanseDebuffs();
 }
 if (extra.ccImmuneMs > 0) {
 ally.buffs.set("cc_immune", { expiresAt: Date.now() + extra.ccImmuneMs });
 }
 ally.heal(amount);
 events.push({ type: "heal", playerId: ally.id, amount });
 }
 }
 }
 }
 shieldAlliesInRadius(player, radius, shieldAmt, durationMs, cleanse = false, events = []) {
 for (const ally of this.engine.players.values()) {
 if (ally.id !== player.id && ally.mapId === player.mapId && ally.hp > 0 && !ally.isDead) {
 if (player.partyId && ally.partyId !== player.partyId) continue;
 if (Math.hypot(ally.x - player.x, ally.y - player.y) <= radius) {
 if (cleanse && typeof ally.cleanseDebuffs === "function") {
 ally.cleanseDebuffs();
 }
 ally.buffs.set("shield", { expiresAt: Date.now() + durationMs, amount: shieldAmt });
 events.push({ type: "buff_applied", playerId: ally.id, buffName: "shield", amount: shieldAmt });
 }
 }
 }
 }
 applyCustomStateIfAny(skill, player, events) {
 if (!skill.state_id) return;
 const stDef = gameData.getStatusEffect?.(skill.state_id);
 if (stDef && stDef.type === "buff") {
 const durMs = Math.max(500, Number(stDef.duration_ms || 5000));
 player.buffs.set(stDef.id, {
 expiresAt: Date.now() + durMs,
 statusEffect: stDef
 });
 events.push({
 type: "status_applied",
 targetId: player.id,
 stateId: stDef.id,
 name: stDef.name,
 durationMs: durMs
 });
 }
 }
 buildSkillResult(skill, cooldownMs, impactX, impactY, aimAngle, player, resolvedTargetId, events, fromX, fromY, movedPlayer) {
 return {
 success: true,
 skillName: skill.name,
 skillId: skill.id,
 vfx_key: skill.animation_id || "anim_slash",
 animationId: skill.animation_id || "anim_slash",
 castAnim: skill.cast_anim || "lunge",
 cooldownMs,
 fromX,
 fromY,
 movedPlayer,
 targetX: Math.round(impactX),
 targetY: Math.round(impactY),
 angle: aimAngle,
 facing: player.facing,
 targetId: resolvedTargetId,
 events
 };
 }
 facingToAngle(facing) {
 if (facing === "down") return Math.PI / 2;
 if (facing === "up") return -Math.PI / 2;
 if (facing === "left") return Math.PI;
 return 0;
 }
 rollCritical(player, extraBonus = 0, target = null) {
 if (player.buffs.has("crit_boost") || player.buffs.has("dwarf_fury")) return true;
 let critChance = Math.max(0.01, Math.min(0.95, Number(player.critChance || 15) / 100));
 if (player.buffs.has("crit_chance_buff")) {
 critChance += Number(player.buffs.get("crit_chance_buff").bonusPct || 15) / 100;
 }
 const streakBuff = player.buffs.get("streak_buff");
 if (streakBuff && streakBuff.expiresAt > Date.now() && streakBuff.stacks > 0) {
 critChance += (Number(streakBuff.stacks) * Number(streakBuff.critPerStack || 5)) / 100;
 }
 critChance += extraBonus;
 if (player.buffs.has("tavern_luck")) critChance *= 2.0;
 const targetCritRes = (target && (target.critResistance || (target.template && target.template.crit_resistance)))
 ? Number(target.critResistance || target.template.crit_resistance)
 : 0;
 if (targetCritRes >= 100) return false;
 critChance = Math.max(0.02, critChance * (1 - (targetCritRes / 100) * 0.7));
 return Math.random() < critChance;
 }
 findMonstersInLineAll(player, targetX, targetY, maxRange, width = 50) {
 const dx = targetX - player.x;
 const dy = targetY - player.y;
 const dist = Math.hypot(dx, dy) || 1;
 const dirX = dx / dist;
 const dirY = dy / dist;
 const inLine = [];
 for (const mon of this.engine.monsters.values()) {
 if (mon.mapId !== player.mapId || mon.state === "DEAD" || (mon.ownerPlayerId && mon.ownerPlayerId !== player.id)) continue;
 const mx = mon.x - player.x;
 const my = mon.y - player.y;
 const proj = mx * dirX + my * dirY;
 if (proj >= -20 && proj <= maxRange + 30) {
 const perp = Math.abs(mx * dirY - my * dirX);
 const hitWidth = width + (mon.scale ? mon.scale * 40 : 25);
 if (perp <= hitWidth) {
 inLine.push({ monster: mon, distance: Math.max(0, proj) });
 }
 }
 }
 inLine.sort((a, b) => a.distance - b.distance);
 return inLine.map(item => item.monster);
 }
 findMonstersInLine(player, targetX, targetY, maxRange, width = 50) {
 const all = this.findMonstersInLineAll(player, targetX, targetY, maxRange, width);
 return all.length > 0 ? [all[0]] : [];
 }
 findMonstersInRange(player, range, originX = null, originY = null) {
 const inRange = [];
 const ox = originX !== null ? originX : player.x;
 const oy = originY !== null ? originY : player.y;
 for (const mon of this.engine.monsters.values()) {
 if (mon.mapId !== player.mapId || mon.state === "DEAD" || (mon.ownerPlayerId && mon.ownerPlayerId !== player.id)) continue;
 const dist = Math.hypot(mon.x - ox, mon.y - oy);
 if (dist <= range) {
 inRange.push(mon);
 }
 }
 return inRange;
 }
 evaluateFormula(formula, a, b) {
 try {
 const norm = String(formula || "")
 .replace(/\bb\.hp_base\b/g, "b.maxHp")
 .replace(/\bhp_base\b/g, "a.maxHp");
 const val = evaluateSafeFormula(norm, a, b);
 if (Number.isFinite(val)) {
 return val <= 0 ? 1 : val;
 }
 } catch {
 }
 return Math.max(1, Math.round((a.attack || 10) * 1.5));
 }
}
```

// FILE: src/game/Monster.js (L1-L315)
```js
import { MONSTERS_DATA } from "./data/monsters.js";
import { gameData } from "./GameData.js";
export class Monster {
 constructor(instanceId, templateId, spawnX, spawnY, mapId, dbTemplate = null, mapManager = null, spawnOpts = {}) {
 this.instanceId = instanceId;
 this.template = dbTemplate || MONSTERS_DATA[templateId] || MONSTERS_DATA.m_drowner;
 this.templateId = templateId;
 this.mapManager = mapManager;
 this.mapId = mapId;
 this.spawnX = spawnX;
 this.spawnY = spawnY;
 this.lastSpawnX = spawnX;
 this.lastSpawnY = spawnY;
 this.x = spawnX;
 this.y = spawnY;
 this.facing = "down";
 this.hp = this.template.max_hp || this.template.maxHp || 150;
 this.maxHp = this.hp;
 this.attack = Number(this.template.attack_power || this.template.attack) || 20;
 this.defense = Number(this.template.defense) || 6;
 this.magicAtk = Number(this.template.magic_attack ?? this.template.magicAtk ?? Math.round(this.attack * 0.6)) || 15;
 this.magicDef = Number(this.template.magic_defense ?? this.template.magicDef ?? Math.round(this.defense * 0.8)) || 8;
 this.critResistance = Number(this.template.crit_resistance ?? this.template.critResistance ?? 5) || 0;
 this.debuffResistance = Number(this.template.debuff_resistance ?? this.template.debuffResistance ?? 5) || 0;
 const rawMoveSpeed = Number(this.template.move_speed || this.template.speed || 75);
 this.speed = Math.min(115, Math.max(45, Math.round(rawMoveSpeed * 0.85)));
 this.aggroRadius = this.template.aggro_radius || this.template.aggroRadius || 160;
 this.attackRange = this.template.attack_range || this.template.attackRange || 35;
 this.attackCooldown = this.template.attack_cooldown_ms || this.template.attackCooldown || 1400;
 this.exp = this.template.exp_reward || this.template.exp || 30;
 const roamPx = Math.max(0, Number(spawnOpts?.roamRadiusPx ?? spawnOpts?.roamRadius ?? 0) || 0);
 this.moveMode = spawnOpts?.moveMode || (roamPx > 0 ? "roam" : "stationary");
 this.roamRadius = this.moveMode === "roam" ? roamPx : 0;
 this.behavior = spawnOpts?.behavior || this.template.behavior || "passive";
 this.isBoss = !!this.template.is_boss;
 this.scale = (this.template.scale !== undefined && this.template.scale !== null && Number(this.template.scale) > 0)
 ? Number(this.template.scale)
 : (this.isBoss ? 0.48 : 0.34);
 this.frameW = this.template.frame_w || 32;
 this.frameH = this.template.frame_h || 48;
 this.level = Number(this.template.level) || 1;
 this.sprite = this.template.sprite_key || this.template.sprite || "endriuga";
 this.iconUrl = this.template.icon_url || "/assets/icons/it_brain.png";
 this.respawnSec = this.template.respawn_sec || 15;
 this.state = "IDLE";
 this.targetPlayerId = null;
 this.lastAttackTime = 0;
 this.respawnAt = 0;
 this.idleTimer = 1500 + Math.random() * 2500;
 this.isMoving = false;
 this.targetWanderX = spawnX;
 this.targetWanderY = spawnY;
 this._stuckTimer = 0;
 this._stuckCheckX = spawnX;
 this._stuckCheckY = spawnY;
 this.ccEffects = new Map();
 this.dotEffects = new Map();
 this.tauntedByPlayerId = null;
 this.buffs = new Map();
 this.damageContributors = new Map();
 this.leashRange = this.template.leash_range || this.template.leashRange || 450;
 let sb = null;
 if (this.template.special_behaviors) {
 if (typeof this.template.special_behaviors === "object") {
 sb = this.template.special_behaviors;
 } else {
 try {
 sb = JSON.parse(this.template.special_behaviors);
 } catch (e) {
 sb = null;
 }
 }
 }
 this.specialBehaviors = sb || {};
 this.isInvisible = false;
 this.isFleeing = false;
 this.teleported = false;
 this.lastTeleportTime = 0;
 this.lastInvisTime = 0;
 this.lastDamageTime = 0;
 this.combatStartTime = 0;
 this.magicHitStacks = 0;
 this.totalPhaseBars = Math.max(1, Math.min(3, Number(this.specialBehaviors.phaseBars) || 1));
 this.currentPhaseBar = 1;
 this.secretPhaseChecked = false;
 this.critCheckNextAt = 0;
 this.critCheckWindowEnd = 0;
 this.critCheckHitCrit = false;
 this.lastPullTime = 0;
 this.combatDeathsCount = 0;
 this.poisonCombustionUntil = 0;
 this.poisonCombustionTriggered = false;
 this.isWrongClone = Boolean(spawnOpts?.isWrongClone);
 this.parentBossId = spawnOpts?.parentBossId || null;
 this.isTemporarySummon = Boolean(spawnOpts?.isTemporarySummon);
 this.summonExpiresAt = Number(spawnOpts?.summonExpiresAt) || 0;
 this.activeSummonIds = new Set();
 this.fireExploded = false;
 this.intangibleUntil = 0;
 this.invisibleUntil = 0;
 this.forceFieldUntil = 0;
 this.forceFieldBreakRemaining = 0;
 this._deathHandled = false;
 this.healOnKillPct = 0;
 this.sequenceIndex = 0;
 this.lastSequenceAt = 0;
 this.skillCooldowns = new Map();
 this.monsterSkills = [];
 if (this.template.skills) {
 try {
 const parsedSk = typeof this.template.skills === "string" ? JSON.parse(this.template.skills) : this.template.skills;
 if (parsedSk && typeof parsedSk === "object") {
 if (parsedSk.skill2 && parsedSk.skill2.name) this.monsterSkills.push({ key: "skill2", ...parsedSk.skill2 });
 if (parsedSk.skill1 && parsedSk.skill1.name) this.monsterSkills.push({ key: "skill1", ...parsedSk.skill1 });
 }
 } catch {}
 }
 this.gameEngine = spawnOpts?.gameEngine || null;
 }
 pickReadySkill(dist, now) {
 if (!this.monsterSkills || this.monsterSkills.length === 0) return null;
 if (this.ccEffects.has("silence")) return null;
 for (const sk of this.monsterSkills) {
 const cdEnd = this.skillCooldowns.get(sk.key) || 0;
 const skRange = Math.max(this.attackRange, Number(sk.range) || this.attackRange);
 if (now >= cdEnd && dist <= skRange) {
 this.skillCooldowns.set(sk.key, now + Math.max(1500, Number(sk.cooldown) || 5000));
 return sk;
 }
 }
 return null;
 }
 countMonstersTargetingPlayer(playerId, engMons = null) {
 const mons = engMons || this.gameEngine?.monsters;
 if (!mons || !playerId) return 0;
 let count = 0;
 for (const om of mons.values()) {
 if (om !== this && om.state !== "DEAD" && om.mapId === this.mapId && om.targetPlayerId === playerId) {
 count++;
 }
 }
 return count;
 }
 resolveTargetPlayer(playersMap) {
 if (!this.targetPlayerId) return null;
 const byId = this.gameEngine?.playersById?.get(this.targetPlayerId);
 if (byId && byId.id === this.targetPlayerId) return byId;
 if (!playersMap) return null;
 const direct = playersMap.get(this.targetPlayerId);
 if (direct) return direct;
 for (const p of playersMap.values()) {
 if (p.id === this.targetPlayerId || p.socketId === this.targetPlayerId) return p;
 }
 return null;
 }
 isPositionBlocked(wx, wy) {
 if (!this.mapManager) return false;
 return (
 this.mapManager.isBlocked(this.mapId, wx, wy) ||
 this.mapManager.isBlocked(this.mapId, wx - 8, wy) ||
 this.mapManager.isBlocked(this.mapId, wx + 8, wy) ||
 (!this.ownerPlayerId && (
 this.mapManager.isInSafeZone(this.mapId, wx, wy) ||
 this.mapManager.isInSafeZone(this.mapId, wx - 8, wy) ||
 this.mapManager.isInSafeZone(this.mapId, wx + 8, wy)
 ))
 );
 }
 moveWithSliding(dx, dy, step) {
 const dist = Math.hypot(dx, dy);
 if (dist < 0.001 || step <= 0) return 0;
 const mx = (dx / dist) * step;
 const my = (dy / dist) * step;
 const oldX = this.x;
 const oldY = this.y;
 const candX = this.x + mx;
 if (!this.isPositionBlocked(candX, this.y)) {
 this.x = candX;
 }
 const candY = this.y + my;
 if (!this.isPositionBlocked(this.x, candY)) {
 this.y = candY;
 }
 if (this.mapManager) {
 const m = this.mapManager.getMap(this.mapId);
 if (m) {
 this.x = Math.max(24, Math.min((m.width || 1024) - 24, this.x));
 this.y = Math.max(24, Math.min((m.height || 768) - 24, this.y));
 }
 }
 return Math.hypot(this.x - oldX, this.y - oldY);
 }
 pickNewWanderTarget() {
 if (this.moveMode !== "roam" || this.roamRadius <= 0) {
 this.targetWanderX = this.spawnX;
 this.targetWanderY = this.spawnY;
 return;
 }
 const maxR = Math.max(16, this.roamRadius);
 for (let attempt = 0; attempt < 8; attempt++) {
 const angle = Math.random() * Math.PI * 2;
 const wanderDist = Math.min(maxR, 16 + Math.random() * Math.max(8, maxR - 16));
 const candX = this.spawnX + Math.cos(angle) * wanderDist;
 const candY = this.spawnY + Math.sin(angle) * wanderDist;
 if (!this.isPositionBlocked(candX, candY)) {
 this.targetWanderX = candX;
 this.targetWanderY = candY;
 return;
 }
 }
 this.targetWanderX = this.spawnX;
 this.targetWanderY = this.spawnY;
 }
 checkAntiStuck(dt) {
 if (!this.isMoving) {
 this._stuckTimer = 0;
 this._stuckCheckX = this.x;
 this._stuckCheckY = this.y;
 return;
 }
 const movedSinceCheck = Math.hypot(this.x - this._stuckCheckX, this.y - this._stuckCheckY);
 if (movedSinceCheck >= 6) {
 this._stuckTimer = 0;
 this._stuckCheckX = this.x;
 this._stuckCheckY = this.y;
 return;
 }
 this._stuckTimer += dt;
 if (this._stuckTimer >= 1500) {
 this._stuckTimer = 0;
 if (this.mapManager && this.isPositionBlocked(this.x, this.y)) {
 const free = this.mapManager.findNearestWalkable(this.mapId, this.x, this.y, 10);
 this.x = free.x;
 this.y = free.y;
 }
 if (this.state === "IDLE") {
 this.pickNewWanderTarget();
 this.idleTimer = 2500 + Math.random() * 2500;
 } else if (this.state === "RETURNING") {
 const freeSpawn = this.mapManager
 ? this.mapManager.findNearestWalkable(this.mapId, this.spawnX, this.spawnY, 10)
 : { x: this.spawnX, y: this.spawnY };
 this.x = freeSpawn.x;
 this.y = freeSpawn.y;
 this.state = "IDLE";
 this.isMoving = false;
 } else if (this.state === "CHASE") {
 const angle = Math.random() * Math.PI * 2;
 const nudgeX = this.x + Math.cos(angle) * 28;
 const nudgeY = this.y + Math.sin(angle) * 28;
 if (!this.isPositionBlocked(nudgeX, nudgeY)) {
 this.x = nudgeX;
 this.y = nudgeY;
 } else {
 this.targetPlayerId = null;
 this.state = "RETURNING";
 }
 }
 this._stuckCheckX = this.x;
 this._stuckCheckY = this.y;
 }
 }
 update(dt, playersMap, onMonsterAttack, spatialCtx = null) {
 const now = Date.now();
```

// FILE: src/security/formulaParser.js (L1-L266)
```js
const ALLOWED_VARS = new Set([
 "a.atk", "a.mat", "a.level", "a.hp", "a.maxHp", "a.def", "a.mdf", "a.mdef",
 "b.def", "b.mdf", "b.mdef", "b.level", "b.hp", "b.maxHp", "b.atk", "b.mat"
]);
const ALLOWED_FUNCS = {
 max: { minArgs: 2, maxArgs: 4, fn: (...args) => Math.max(...args) },
 min: { minArgs: 2, maxArgs: 4, fn: (...args) => Math.min(...args) },
 floor: { minArgs: 1, maxArgs: 1, fn: (x) => Math.floor(x) },
 round: { minArgs: 1, maxArgs: 1, fn: (x) => Math.round(x) },
 random: { minArgs: 0, maxArgs: 0, fn: () => Math.random() }
};
const MAX_FORMULA_LENGTH = 200;
const MAX_TOKENS = 80;
const MAX_DEPTH = 12;
function tokenize(expr) {
 if (typeof expr !== "string") throw new Error("Fórmula deve ser texto.");
 const trimmed = expr.trim();
 if (!trimmed) throw new Error("Fórmula vazia.");
 if (trimmed.length > MAX_FORMULA_LENGTH) {
 throw new Error(`Fórmula excede o limite de ${MAX_FORMULA_LENGTH} caracteres.`);
 }
 const tokens = [];
 let i = 0;
 while (i < trimmed.length) {
 const ch = trimmed[i];
 if (/\s/.test(ch)) {
 i++;
 continue;
 }
 if (/[0-9.]/.test(ch)) {
 let numStr = "";
 let dotCount = 0;
 while (i < trimmed.length && /[0-9.]/.test(trimmed[i])) {
 if (trimmed[i] === ".") dotCount++;
 if (dotCount > 1) throw new Error("Número decimal inválido na fórmula.");
 numStr += trimmed[i++];
 }
 const val = Number(numStr);
 if (!Number.isFinite(val)) throw new Error(`Número inválido: ${numStr}`);
 tokens.push({ type: "NUM", value: val });
 continue;
 }
 if (/[a-zA-Z]/.test(ch)) {
 let ident = "";
 while (i < trimmed.length && /[a-zA-Z0-9._]/.test(trimmed[i])) {
 ident += trimmed[i++];
 }
 if (ALLOWED_VARS.has(ident)) {
 tokens.push({ type: "VAR", value: ident });
 } else if (Object.prototype.hasOwnProperty.call(ALLOWED_FUNCS, ident)) {
 tokens.push({ type: "FUNC", value: ident });
 } else {
 throw new Error(`Identificador não permitido na fórmula: '${ident}'.`);
 }
 continue;
 }
 if ("+-*/(),".includes(ch)) {
 tokens.push({ type: ch, value: ch });
 i++;
 continue;
 }
 throw new Error(`Caractere não permitido na fórmula: '${ch}'.`);
 }
 if (tokens.length === 0) throw new Error("Fórmula vazia.");
 if (tokens.length > MAX_TOKENS) throw new Error("Fórmula muito complexa.");
 return tokens;
}
function parseTokens(tokens) {
 let pos = 0;
 function peek() {
 return tokens[pos] || null;
 }
 function consume(expectedType = null) {
 const t = tokens[pos];
 if (!t) throw new Error("Fim inesperado da fórmula.");
 if (expectedType && t.type !== expectedType) {
 throw new Error(`Esperado '${expectedType}', encontrado '${t.value}'.`);
 }
 pos++;
 return t;
 }
 function parseExpression(depth) {
 if (depth > MAX_DEPTH) throw new Error("Profundidade máxima de parênteses excedida.");
 let node = parseTerm(depth);
 while (peek() && (peek().type === "+" || peek().type === "-")) {
 const op = consume().type;
 const right = parseTerm(depth);
 node = { kind: "BIN", op, left: node, right };
 }
 return node;
 }
 function parseTerm(depth) {
 let node = parseUnary(depth);
 while (peek() && (peek().type === "*" || peek().type === "/")) {
 const op = consume().type;
 const right = parseUnary(depth);
 node = { kind: "BIN", op, left: node, right };
 }
 return node;
 }
 function parseUnary(depth) {
 if (peek() && (peek().type === "+" || peek().type === "-")) {
 const op = consume().type;
 const operand = parseUnary(depth + 1);
 return { kind: "UNARY", op, operand };
 }
 return parsePrimary(depth);
 }
 function parsePrimary(depth) {
 const t = peek();
 if (!t) throw new Error("Expressão incompleta na fórmula.");
 if (t.type === "NUM") {
 consume("NUM");
 return { kind: "NUM", value: t.value };
 }
 if (t.type === "VAR") {
 consume("VAR");
 return { kind: "VAR", name: t.value };
 }
 if (t.type === "FUNC") {
 const fnName = consume("FUNC").value;
 const spec = ALLOWED_FUNCS[fnName];
 consume("(");
 const args = [];
 if (peek() && peek().type !== ")") {
 args.push(parseExpression(depth + 1));
 while (peek() && peek().type === ",") {
 consume(",");
 args.push(parseExpression(depth + 1));
 }
 }
 consume(")");
 if (args.length < spec.minArgs || args.length > spec.maxArgs) {
 throw new Error(`Função '${fnName}' requer entre ${spec.minArgs} e ${spec.maxArgs} argumentos.`);
 }
 return { kind: "CALL", name: fnName, args };
 }
 if (t.type === "(") {
 consume("(");
 const inner = parseExpression(depth + 1);
 consume(")");
 return inner;
 }
 throw new Error(`Token inesperado na fórmula: '${t.value}'.`);
 }
 const ast = parseExpression(0);
 if (pos !== tokens.length) {
 throw new Error(`Token extra inesperado na fórmula: '${tokens[pos].value}'.`);
 }
 return ast;
}
function evalAst(node, vars) {
 switch (node.kind) {
 case "NUM":
 return node.value;
 case "VAR":
 return Number(vars[node.name] ?? 0);
 case "UNARY": {
 const v = evalAst(node.operand, vars);
 return node.op === "-" ? -v : v;
 }
 case "BIN": {
 const l = evalAst(node.left, vars);
 const r = evalAst(node.right, vars);
 if (node.op === "+") return l + r;
 if (node.op === "-") return l - r;
 if (node.op === "*") return l * r;
 if (node.op === "/") return r === 0 ? 0 : l / r;
 throw new Error(`Operador inválido: ${node.op}`);
 }
 case "CALL": {
 const spec = ALLOWED_FUNCS[node.name];
 const evaluated = node.args.map((arg) => evalAst(arg, vars));
 return spec.fn(...evaluated);
 }
 default:
 throw new Error("Nó AST inválido.");
 }
}
export function validateSkillFormula(formula) {
 if (formula === null || formula === undefined) return { valid: true, normalized: null };
 if (typeof formula !== "string") return { valid: false, error: "Fórmula deve ser texto." };
 const trimmed = formula.trim();
 if (!trimmed || trimmed === "0") return { valid: true, normalized: trimmed || null };
 try {
 const tokens = tokenize(trimmed);
 parseTokens(tokens);
 return { valid: true, normalized: trimmed };
 } catch (err) {
 return { valid: false, error: err.message };
 }
}
export function evaluateSafeFormula(formula, attacker, defender) {
 const tokens = tokenize(formula);
 const ast = parseTokens(tokens);
 const atk = Number(attacker?.physAtk || attacker?.attack || 10);
 const mat = Number(attacker?.magicAtk || Math.round(atk * 0.85));
 const def = Number(defender?.physDef || defender?.defense || defender?.def || 0);
 const mdf = Number(defender?.magicDefense || defender?.magicDef || Math.round(def * 0.75));
 const vars = {
 "a.atk": atk,
 "a.mat": mat,
 "a.level": Number(attacker?.level || 1),
 "a.hp": Number(attacker?.hp || 0),
 "a.maxHp": Number(attacker?.maxHp || 100),
 "a.def": Number(attacker?.physDef || attacker?.defense || 0),
 "a.mdf": Number(attacker?.magicDef || 0),
 "a.mdef": Number(attacker?.magicDef || 0),
 "b.def": def,
 "b.mdf": mdf,
 "b.mdef": mdf,
 "b.level": Number(defender?.level || 1),
 "b.hp": Number(defender?.hp || 0),
 "b.maxHp": Number(defender?.maxHp || 100),
 "b.atk": Number(defender?.attack || defender?.attack_power || 10),
 "b.mat": Number(defender?.magicAtk || 10)
 };
 const val = evalAst(ast, vars);
 if (!Number.isFinite(val)) return 0;
 return Math.max(0, Math.round(val));
}
```

// FILE: src/game/GameEngine.js (L776-L915)
```js
 handleMonsterAttack(monster, player, chosenSkill = null) {
 if (player.spawnProtectionUntil && Date.now() < player.spawnProtectionUntil) {
 return;
 }
 if (this.mapManager?.isInSafeZone(player.mapId, player.x, player.y)) {
 return;
 }
 player.lastCombatTime = Date.now();
 if (monster.ccEffects?.has("blind") && Math.random() < 0.55) {
 this.io.to(player.mapId).emit("combat_event", {
 type: "monster_attack",
 monsterId: monster.instanceId,
 monsterName: monster.template.name,
 targetPlayerId: player.id,
 damage: 0,
 absorbed: true,
 missed: true
 });
 return;
 }
 const monLvl = Number(monster.level || monster.template?.level || 1);
 const plyLvl = Number(player.level || 1);
 const lvlDiff = monLvl - plyLvl;
 const lvlMult = Math.max(0.25, Math.min(2.5, 1 + lvlDiff * 0.05));
 const weakenMult = monster.ccEffects?.has("weaken") ? 0.70 : 1.0;
 let baseAtkValue = monster.attack;
 let isMagicAttack = false;
 let hasFormulaDef = false;
 if (chosenSkill) {
 isMagicAttack = /a\.mat|magic|darkness|curse|fire|thunder|ice|earth|poison|absorb/i.test(`${chosenSkill.formula || ""} ${chosenSkill.vfx || ""}`);
 if (chosenSkill.formula) {
 hasFormulaDef = /b\.(def|mdf|defense)/i.test(String(chosenSkill.formula));
 try {
 const calc = evaluateSafeFormula(chosenSkill.formula, monster, player);
 if (Number.isFinite(calc)) baseAtkValue = calc <= 0 ? 1 : calc;
 } catch {}
 }
 if (chosenSkill.status && chosenSkill.status !== "none") {
 player.applyCC?.(chosenSkill.status, 3500);
 }
 }
 const groupAtkMult = typeof monster.getGroupDamageDealtMultiplier === "function"
 ? monster.getGroupDamageDealtMultiplier(player)
 : 1.0;
 let effectiveAtk = Math.max(1, Math.round(baseAtkValue * lvlMult * weakenMult * groupAtkMult));
 const sb = monster.specialBehaviors || {};
 if (sb.magicHitStackAtkPct > 0 && monster.magicHitStacks > 0) {
 effectiveAtk = Math.round(effectiveAtk * (1 + (monster.magicHitStacks * sb.magicHitStackAtkPct) / 100));
 }
 if (sb.waterTerrainDmgMult && sb.waterTerrainDmgMult !== 1) {
 const mData = this.mapManager?.getMap?.(monster.mapId);
 const waterZones = mData?.waterZones || mData?.data?.waterZones || [];
 const isWater = Boolean(waterZones.some?.(z => monster.x >= z.x && monster.x <= z.x + z.w && monster.y >= z.y && monster.y <= z.y + z.h));
 if (isWater) effectiveAtk = Math.round(effectiveAtk * sb.waterTerrainDmgMult);
 }
 if (sb.bleedBonusDmgPct > 0 && player.buffs?.has("bleed")) {
 effectiveAtk = Math.round(effectiveAtk * (1 + sb.bleedBonusDmgPct / 100));
 }
 if (sb.fullHpBonusDmgPct > 0 && player.hp >= player.maxHp) {
 effectiveAtk = Math.round(effectiveAtk * (1 + sb.fullHpBonusDmgPct / 100));
 }
 if (sb.defenseScaling > 0) {
 effectiveAtk += Math.round((player.defense || 0) * sb.defenseScaling);
 }
 if (sb.speedScaling > 0) {
 effectiveAtk += Math.round((player.moveSpeed || 120) * sb.speedScaling);
 }
 if (sb.debuffBonus > 0 && player.hasAnyDebuff?.()) {
 effectiveAtk = Math.round(effectiveAtk * (1 + sb.debuffBonus / 100));
 }
 if (sb.multiTargetDeathDoubleDmg && monster.damageContributors.size > 1 && monster.combatDeathsCount > 0) {
 effectiveAtk = Math.round(effectiveAtk * 2.0);
 }
 if (sb.poisonCombustion && monster.poisonCombustionUntil > Date.now()) {
 effectiveAtk = Math.round(effectiveAtk * (Number(sb.poisonCombustion.mult) || 3));
 }
 if (sb.lowHpDoubleCrit && (monster.hp / Math.max(1, monster.maxHp)) <= 0.40 && Math.random() < 0.35) {
 effectiveAtk = Math.round(effectiveAtk * 1.85);
 }
 const mitigatedAtk = WitcherItemEffects.onTakeDamage(player, monster, effectiveAtk);
 const ignoreDodge = Boolean(sb.ignoreDodge || chosenSkill?.ignoreDodge);
 const res = this.damagePlayer(player, mitigatedAtk, { isMagic: isMagicAttack, ignoreDodge, ignoreArmor: hasFormulaDef }, monster.template?.name || "Inimigo");
 const totalRetaliation = (Number(res.reflectedDamage) || 0) + (Number(res.counterDamage) || 0);
 if (totalRetaliation > 0 && monster.state !== "DEAD") {
 const retRes = monster.takeDamage(totalRetaliation, player, false, "retaliation");
 this.io.to(player.mapId).emit("combat_event", {
 type: "combat_hit",
 targetId: monster.instanceId,
 damage: retRes.damageTaken,
 isCrit: false,
 isDead: retRes.isDead,
 x: monster.x,
 y: monster.y,
 effect: res.counterDamage > 0 ? "parry" : "reflect"
 });
 if (retRes.isDead) {
 this.handleMonsterDeath(monster, player).catch((err) => console.error("[DEATH ERR]", err));
 }
 }
 if (monster.specialBehaviors && monster.specialBehaviors.lifestealPercent > 0 && res.damageTaken > 0) {
 const healAmt = Math.round(res.damageTaken * (monster.specialBehaviors.lifestealPercent / 100));
 if (healAmt > 0) {
 monster.hp = Math.min(monster.maxHp, monster.hp + healAmt);
 }
 }
 this.io.to(player.mapId).emit("combat_event", {
 type: "monster_attack",
 monsterId: monster.instanceId,
 monsterName: chosenSkill ? `${monster.template.name}: ${chosenSkill.name}` : monster.template.name,
 targetPlayerId: player.id,
 damage: res.damageTaken,
 absorbed: res.absorbed,
 vfx: chosenSkill?.vfx || null
 });
 if (res.isDead) {
 monster.targetPlayerId = null;
 monster.damageContributors.clear();
 monster.state = "RETURNING";
 monster.isMoving = true;
 this.handlePlayerDeath(player, monster.template.name, monster);
 }
 }
```

// FILE: src/game/GameEngine.js (L1016-L1038)
```js
 respawnPlayer(player) {
 const map = this.mapManager.getMap(player.mapId);
 const freePos = this.findFreeSpawnPoint(player.mapId, map?.spawnX || 600, map?.spawnY || 620, player.id);
 const spawnX = freePos.x;
 const spawnY = freePos.y;
 player.respawn(spawnX, spawnY);
 this.io.to(player.socketId).emit("player_respawned", {
 ...player.toSnapshot(),
 spawnProtectionUntil: player.spawnProtectionUntil,
 protectionSeconds: 2
 });
 this.io.to(player.socketId).emit("self_stats", player.toSelfStats());
 this.io.to(player.mapId).emit("player_respawned_world", {
 playerId: player.id,
 x: player.x,
 y: player.y,
 spawnProtectionUntil: player.spawnProtectionUntil
 });
 PersistenceManager.savePlayer(player);
 console.log(`[Respawn] Jogador ${player.name} renasceu no mapa ${player.mapId} (${spawnX}, ${spawnY}) com 2s de proteção.`);
 this.arenaManager?.onPlayerRespawnInArena(player);
 }
```

// FILE: src/game/GameEngine.js (L2029-L2120)
```js
 async triggerWorldBoss(bossRowOrId, { manual = false } = {}) {
 try {
 let row = typeof bossRowOrId === "object" ? bossRowOrId : null;
 if (!row && bossRowOrId) {
 const rs = await db.execute({ sql: "SELECT * FROM world_bosses WHERE id = ? LIMIT 1", args: [String(bossRowOrId)] });
 row = rs.rows[0] || null;
 }
 if (!row) return { ok: false, error: "World Boss não encontrado." };
 const now = Date.now();
 const targetMapId = row.map_id || "kaermorhen";
 const template = gameData.getMonster(row.monster_id) || gameData.getMonster("grifo") || Array.from(gameData.monsters.values())[0];
 if (!template) return { ok: false, error: `Template de monstro '${row.monster_id}' não encontrado.` };
 const instId = `wb_${targetMapId}_${row.id}`;
 const existing = this.monsters.get(instId);
 const mapInfo = this.mapManager?.getMap(targetMapId);
 const spawnX = Number(row.x) || mapInfo?.spawnX || 640;
 const spawnY = Number(row.y) || mapInfo?.spawnY || 420;
 if (existing) {
 if (existing.state !== "DEAD" && existing.hp > 0 && (existing.targetPlayerId || existing.damageContributors?.size > 0)) {
 return { ok: true, alreadyActive: true, bossName: template.name || row.monster_id, mapId: targetMapId };
 }
 existing.x = spawnX;
 existing.y = spawnY;
 existing.spawnX = spawnX;
 existing.spawnY = spawnY;
 existing.hp = existing.maxHp;
 existing.state = "IDLE";
 existing._deathHandled = false;
 existing.respawnAt = 0;
 existing.damageContributors?.clear?.();
 existing.resetCombatState?.();
 } else {
 const wbMon = new Monster(instId, row.monster_id || template.id, spawnX, spawnY, targetMapId, template, this.mapManager);
 wbMon.gameEngine = this;
 wbMon.isBoss = true;
 wbMon.isWorldBoss = true;
 wbMon.worldBossId = row.id;
 this.monsters.set(instId, wbMon);
 }
 const durationMin = Math.max(5, Number(row.duration_min || 20));
 const bossName = template.name || row.monster_id;
 const announceText = row.announce_text && row.announce_text.trim()
 ? row.announce_text.trim()
 : `👑 WORLD BOSS ATIVO: ${bossName} surgiu em Kaer Morhen! Clique para entrar no combate!`;
 this.activeWorldBoss = {
 id: row.id,
 monsterId: row.monster_id,
 bossName,
 mapId: targetMapId,
 startedAt: now,
 expiresAt: now + durationMin * 60 * 1000
 };
 const jobKey = `world_boss:${row.id}`;
 await this._persistSchedulerRun(jobKey, new Date(now).toISOString(), { mapId: targetMapId, manual });
 await db.execute({ sql: "UPDATE world_bosses SET last_spawn_at = CURRENT_TIMESTAMP WHERE id = ?", args: [row.id] }).catch(() => {});
 this.io.emit("world_boss_announced", {
 bossId: row.id,
 bossName,
 mapId: targetMapId,
 durationMin,
 text: announceText,
 canTeleport: true,
 ts: now
 });
 this.io.emit("chat_broadcast", {
 channel: "general",
 sender: "⚔️ ARAUTO DO CONTINENTE",
 senderId: "system_world_boss",
 heroTitle: "Evento Global",
 text: announceText,
 ts: now
 });
 this.io.emit("system_event", {
 category: "boss",
 text: announceText,
 ts: now
 });
 return { ok: true, bossName, mapId: targetMapId, instanceId: instId };
 } catch (err) {
 console.error("[WorldBoss] Erro ao disparar World Boss:", err.message);
 return { ok: false, error: err.message };
 }
 }
```

