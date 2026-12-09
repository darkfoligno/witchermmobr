# 09 - CombatSystem, Monster e Núcleo do GameEngine

// FILE: src/game/CombatSystem.js (L1-L73 of 1552)
```js
import { gameData } from "./GameData.js";
import { PersistenceManager } from "../db/persistence.js";
import { evaluateSafeFormula } from "../security/formulaParser.js";
import WitcherItemEffects from "./WitcherItemEffects.js";
const PURE_SUPPORT_EFFECTS = new Set([
 "shield",
 "shield_cc_immune",
 "cleanse_and_shield",
 "reflect",
 "parry",
 "undying",
 "stealth",
 "heal",
 "heal_buff",
 "heal_over_time",
 "cleanse_and_heal",
 "cleanse_heal_aoe",
 "mass_heal_immunity",
 "heal_and_atk_buff",
 "heal_and_cc_immune",
 "cleanse_and_atk_buff",
 "cleanse_and_energy",
 "lifesteal_buff",
 "buff_atk_speed",
 "buff_crit_cd",
 "damage_reduction",
 "speed_buff",
 "magic_weapon_buff",
 "poison_weapon_buff",
 "buff",
 "meditate",
 "teleport",
 "transform"
]);
const MOBILITY_EFFECTS = new Set([
 "blink",
 "dash",
 "dash_stun",
 "dash_shield",
 "dash_crit_ready",
 "leap_slow",
 "retreat_slow",
 "retreat_cleanse",
 "knockback_and_retreat"
]);
const MAGIC_HEROES = new Set([
 "dandelion", "filippa", "fringilla", "keira", "priscilla", "regis", "shani", "triss", "yennefer"
]);
export class CombatSystem {
 constructor(gameEngine) {
 this.engine = gameEngine;
 }
 isFriendlyTarget(attacker, target) {
 if (!attacker || !target) return false;
 if (attacker.id === target.id) return true;
 if (attacker.arenaRoomId && target.arenaRoomId && attacker.arenaRoomId === target.arenaRoomId && attacker.arenaTeam === target.arenaTeam) {
 return true;
 }
 if (attacker.partyId && target.partyId && attacker.partyId === target.partyId) {
 return true;
 }
 return false;
 }
```

// FILE: src/game/CombatSystem.js (L74-L792 of 1552)
```js
 handlePlayerSkillCast(player, slot, targetData = {}) {
 const slotNum = Number(slot);
 let skill = gameData.getSkill(player.heroId, slotNum);
 if (!skill && slotNum === 1) {
 skill = {
 id: `${player.heroId || "geralt"}_1`,
 hero_id: player.heroId || "geralt",
 slot: 1,
 name: "Ataque Básico",
 description: "Ataque corpo-a-corpo veloz.",
 energy_cost: 0,
 cooldown_ms: 950,
 range: 85,
 damage_multiplier: 1.15,
 target_mode: "nearest",
 effect_type: "damage",
 cast_anim: "lunge",
 animation_id: "anim_slash",
 formula: "a.atk * 1.15 + a.mat * 0.35 - b.def * 0.2"
 };
 } else if (!skill) {
 return { success: false, reason: `Habilidade inválida para o slot ${slotNum}!` };
 }
 const effLower = String(skill.effect_type || "").toLowerCase();
 const isFriendlySkill = ["heal", "shield", "buff", "meditate", "cleanse", "speed_buff", "heal_and_atk_buff", "cleanse_and_shield", "cleanse_heal_aoe", "mass_heal_immunity", "heal_and_cc_immune", "shield_cc_immune", "undying", "lifesteal_buff", "poison_weapon_buff", "blood_transfusion"].includes(effLower) || /medit/i.test(String(skill.name || ""));
 if (!isFriendlySkill && !player._inBaraoDuel && player.mapId !== "drakkar" && this.engine.mapManager?.isInSafeZone?.(player.mapId, player.x, player.y)) {
 return { success: false, reason: "🛡️ Combate bloqueado em Zona Segura." };
 }
 if (player._gaunterImmortalUntil && Date.now() < player._gaunterImmortalUntil && slotNum > 1) {
 return { success: false, reason: "A forma de Aparição bloqueia suas habilidades — use apenas ataque básico!" };
 }
 const check = player.canCastSkill(skill);
 if (!check.canCast) {
 return { success: false, reason: check.reason };
 }
 const stanceMods = typeof player.getStanceMods === "function" ? player.getStanceMods() : {};
 const isBasicAttack = (slotNum === 1);
 const cost = isBasicAttack ? 0 : (Number(skill.energy_cost) || 0);
 player.energy = Math.max(0, player.energy - cost);
 let effectiveCd = Number(skill.cooldown_ms) || 1000;
 if (stanceMods.cdMult) effectiveCd *= Number(stanceMods.cdMult);
 if (stanceMods.mobilityCdMult && (MOBILITY_EFFECTS.has(skill.effect_type) || (skill.effect_type === "invulnerable" && skill.target_mode === "line"))) {
 effectiveCd *= Number(stanceMods.mobilityCdMult);
 }
 if (stanceMods.signCdMult && player.heroId === "geralt" && [2, 3, 4, 5, 7].includes(slotNum)) {
 effectiveCd *= Number(stanceMods.signCdMult);
 }
 if (stanceMods.missingHpScaleMax) {
 const missingPct = Math.max(0, 1 - (player.hp / Math.max(1, player.maxHp)));
 effectiveCd *= (1 - Math.min(0.28, missingPct * Number(stanceMods.missingHpScaleMax) * 0.8));
 }
 if (player.buffs.has("buff_atk_speed")) {
 effectiveCd *= 0.78;
 }
 if (player._arenaMods?.cdPct > 0) {
 effectiveCd *= (1 - Math.min(0.5, player._arenaMods.cdPct / 100));
 }
 effectiveCd = Math.max(350, Math.round(effectiveCd));
 player.triggerCooldown(slotNum, effectiveCd);
 const events = [];
 if (!PURE_SUPPORT_EFFECTS.has(skill.effect_type) && Math.random() < 0.25) {
 const wep = (player.inventory || []).find((it) => {
 if (it.equipped !== 1) return false;
 const sl = String(it.equip_slot || "").toLowerCase();
 return String(it.type || "").toLowerCase() === "weapon" || sl.includes("weapon") || sl.includes("arma") || sl.includes("sword") || sl.includes("espada");
 });
 if (wep) {
 const curDur = Number(wep.durability ?? 100);
 if (curDur > 0) {
 const nextDur = Math.max(0, curDur - (slotNum === 1 ? 1 : 2));
 wep.durability = nextDur;
 import("../db/client.js").then(({ db }) => {
 db.execute({ sql: "UPDATE inventory SET durability = ? WHERE id = ?", args: [nextDur, wep.id] }).catch(() => {});
 }).catch(() => {});
 if (nextDur === 0) {
 player.recalculateStats();
 this.engine?.io?.to(player.socketId).emit("system_event", {
 category: "combat",
 text: `⚠️ Sua arma "${wep.name}" atingiu 0% de durabilidade e perdeu os bônus de ATK/MAT! Repare com Hattori em Pomar Branco.`
 });
 this.engine?.io?.to(player.socketId).emit("self_stats", player.toSelfStats());
 }
 }
 }
 }
 const fromX = player.x;
 const fromY = player.y;
 let movedPlayer = false;
 if (!isBasicAttack) {
 if (stanceMods.castShieldPct) {
 const shAmt = Math.max(20, Math.round(player.maxHp * Number(stanceMods.castShieldPct)));
 const curSh = player.buffs.get("shield")?.amount || 0;
 player.buffs.set("shield", {
 expiresAt: Date.now() + 3500,
 amount: Math.max(curSh, shAmt)
 });
 events.push({ type: "buff_applied", playerId: player.id, buffName: "shield", amount: shAmt });
 }
 if (stanceMods.castEnergyRefund) {
 player.energy = Math.min(player.maxEnergy, player.energy + Number(stanceMods.castEnergyRefund));
 }
 if (stanceMods.castAllyHealPct) {
 const passiveHeal = Math.max(10, Math.round(player.maxHp * Number(stanceMods.castAllyHealPct)));
 this.healAlliesInRadius(player, 240, passiveHeal, true, events);
 }
 }
 let impactX = player.x;
 let impactY = player.y;
 let aimAngle = 0;
 let resolvedTargetId = null;
 const rangeMult = Number(stanceMods.rangeMult) || 1.0;
 const tonicRangeBonus = player.buffs.has("range_boost") ? Number(player.buffs.get("range_boost").bonusPx || 60) : 0;
 const rawSkillRange = Math.round((Number(skill.range) || 0) * rangeMult) + (Number(skill.range) > 0 ? tonicRangeBonus : 0);
 const baseSkillRange = Math.min(240, Math.max(65, rawSkillRange));
 let lockedTarget = null;
 if (targetData.targetId) {
 const candidate = this.engine.monsters.get(targetData.targetId);
 if (candidate && candidate.mapId === player.mapId && candidate.state !== "DEAD" && candidate.hp > 0 && (!candidate.ownerPlayerId || candidate.ownerPlayerId === player.id)) {
 const distCand = Math.hypot(candidate.x - player.x, candidate.y - player.y);
 if (distCand <= Math.max(baseSkillRange + 60, 240)) {
 lockedTarget = candidate;
 }
 }
 }
 if (!lockedTarget && !PURE_SUPPORT_EFFECTS.has(skill.effect_type)) {
 const searchRange = Math.max(baseSkillRange + 40, 140);
 const facingAngle = this.facingToAngle(
 (targetData.facing && ["up", "down", "left", "right"].includes(targetData.facing)) ? targetData.facing : player.facing
 );
 const hasCursor = Number.isFinite(Number(targetData.x)) && Number.isFinite(Number(targetData.y));
 let bestMon = null;
 let bestScore = Infinity;
 for (const mon of this.engine.monsters.values()) {
 if (mon.mapId !== player.mapId || mon.state === "DEAD" || mon.hp <= 0) continue;
 if (mon.ownerPlayerId && mon.ownerPlayerId !== player.id) continue;
 const dPlayer = Math.hypot(mon.x - player.x, mon.y - player.y);
 if (dPlayer > searchRange) continue;
 let score = dPlayer;
 if (hasCursor) {
 const dCursor = Math.hypot(mon.x - Number(targetData.x), mon.y - Number(targetData.y));
 score = dCursor * 0.7 + dPlayer * 0.3;
 } else {
 const ang = Math.atan2(mon.y - player.y, mon.x - player.x);
 let diff = Math.abs(ang - facingAngle);
 if (diff > Math.PI) diff = Math.PI * 2 - diff;
 score = dPlayer + (diff <= Math.PI * 0.45 ? 0 : 180);
 }
 if (score < bestScore) {
 bestScore = score;
 bestMon = mon;
 }
 }
 if (bestMon) lockedTarget = bestMon;
 }
 if (lockedTarget) {
 const dx = lockedTarget.x - player.x;
 const dy = lockedTarget.y - player.y;
 aimAngle = Math.atan2(dy, dx);
 if (Math.abs(dx) > Math.abs(dy)) {
 player.facing = dx > 0 ? "right" : "left";
 } else if (Math.abs(dy) > 0.01) {
 player.facing = dy > 0 ? "down" : "up";
 }
 impactX = lockedTarget.x;
 impactY = lockedTarget.y;
 resolvedTargetId = lockedTarget.instanceId;
 } else {
 if (targetData.facing && ["up", "down", "left", "right"].includes(targetData.facing)) {
 player.facing = targetData.facing;
 }
 if (skill.target_mode === "area_target" && Number.isFinite(Number(targetData.x)) && Number.isFinite(Number(targetData.y))) {
 const dx = Number(targetData.x) - player.x;
 const dy = Number(targetData.y) - player.y;
 const dist = Math.hypot(dx, dy);
 aimAngle = dist > 1 ? Math.atan2(dy, dx) : this.facingToAngle(player.facing);
 const clampedDist = Math.min(baseSkillRange, dist);
 impactX = player.x + Math.cos(aimAngle) * clampedDist;
 impactY = player.y + Math.sin(aimAngle) * clampedDist;
 } else {
 aimAngle = this.facingToAngle(player.facing);
 const projDist = baseSkillRange >= 150 ? baseSkillRange : Math.max(48, baseSkillRange);
 impactX = player.x + Math.cos(aimAngle) * projDist;
 impactY = player.y + Math.sin(aimAngle) * projDist;
 }
 }
 const eff = skill.effect_type || "damage";
 const targetMode = skill.target_mode || "nearest";
 const baseDur = Number(skill.duration_ms) || 3000;
 const buffDur = Math.round(baseDur * (Number(stanceMods.buffDurationMult) || 1.0));
 if (skill.id === "eskel_1") {
 const shVal = Math.max(35, Math.round(this.computeSupportPower(skill, player, stanceMods) * 0.65));
 const eskelShieldMs = Math.min(2500, buffDur || 2200);
 player.buffs.set("shield", { expiresAt: Date.now() + eskelShieldMs, amount: shVal });
 events.push({ type: "buff_applied", playerId: player.id, buffName: "shield", amount: shVal });
 const nearTargets = lockedTarget && Math.hypot(lockedTarget.x - player.x, lockedTarget.y - player.y) <= 135
 ? [lockedTarget]
 : this.findMonstersInRange(player, 105).slice(0, 1);
 for (const mon of nearTargets) {
 this.dealSkillDamageToMonster(player, mon, skill, stanceMods, events);
 }
 return this.buildSkillResult(skill, effectiveCd, impactX, impactY, aimAngle, player, resolvedTargetId, events, fromX, fromY, false);
 }
 const isLineInvulnDash = (eff === "invulnerable" && targetMode === "line");
 if (PURE_SUPPORT_EFFECTS.has(eff) || (eff === "invulnerable" && !isLineInvulnDash)) {
 impactX = player.x;
 impactY = player.y;
 const supportPower = this.computeSupportPower(skill, player, stanceMods);
 switch (eff) {
 case "shield":
 case "shield_cc_immune":
 case "cleanse_and_shield": {
 const isKeiraDome = skill.id === "keira_4" || (player.heroId === "keira" && /esfera|prote/i.test(String(skill.name || "")));
 const effectiveDur = isKeiraDome ? Math.max(5000, buffDur) : buffDur;
 const shieldAmt = Math.max(45, supportPower);
 const auraR = Number(skill.radius) || baseSkillRange;
 const allyRadius = isKeiraDome
 ? Math.max(135, Math.min(180, auraR || 150))
 : ((targetMode === "ally" || targetMode === "aoe_self" || Number(skill.radius) > 0) ? Math.min(180, Math.max(130, auraR)) : 0);
 if (eff === "cleanse_and_shield") player.cleanseDebuffs();
 if (eff === "shield_cc_immune") {
 player.buffs.set("cc_immune", { expiresAt: Date.now() + effectiveDur });
 }
 player.buffs.set("shield", { expiresAt: Date.now() + effectiveDur, amount: shieldAmt });
 events.push({ type: "buff_applied", playerId: player.id, buffName: "shield", amount: shieldAmt, durationMs: effectiveDur });
 if (isKeiraDome) {
 events.push({ type: "keira_dome", playerId: player.id, x: player.x, y: player.y, radius: allyRadius, durationMs: effectiveDur });
 }
 if (allyRadius > 0) {
 this.shieldAlliesInRadius(player, allyRadius, Math.round(shieldAmt * 0.85), effectiveDur, eff === "cleanse_and_shield", events);
 }
 break;
 }
 case "buff_crit_cd": {
 player.buffs.set("crit_chance_buff", { expiresAt: Date.now() + buffDur, bonusPct: 15 });
 const cd2 = player.cooldowns.get("2");
 if (cd2 && cd2 > Date.now()) {
 player.cooldowns.set("2", Date.now() + Math.round((cd2 - Date.now()) * 0.5));
 }
 events.push({ type: "buff_applied", playerId: player.id, buffName: "crit_chance_buff" });
 break;
 }
 case "damage_reduction": {
 player.buffs.set("damage_reduction", { expiresAt: Date.now() + buffDur });
 events.push({ type: "buff_applied", playerId: player.id, buffName: "damage_reduction" });
 break;
 }
 case "reflect": {
 player.buffs.set("reflect", { expiresAt: Date.now() + buffDur });
 events.push({ type: "buff_applied", playerId: player.id, buffName: "reflect" });
 break;
 }
 case "parry": {
 player.buffs.set("parry", { expiresAt: Date.now() + buffDur });
 events.push({ type: "buff_applied", playerId: player.id, buffName: "parry" });
 break;
 }
 case "invulnerable": {
 player.buffs.set("invulnerable", { expiresAt: Date.now() + buffDur });
 events.push({ type: "buff_applied", playerId: player.id, buffName: "invulnerable" });
 break;
 }
 case "undying": {
 player.buffs.set("undying", { expiresAt: Date.now() + buffDur });
 player.buffs.set("atk_buff", { expiresAt: Date.now() + buffDur });
 events.push({ type: "buff_applied", playerId: player.id, buffName: "undying" });
 break;
 }
 case "stealth": {
 player.buffs.set("stealth", { expiresAt: Date.now() + buffDur });
 for (const mon of this.engine.monsters.values()) {
 if (mon.mapId === player.mapId && mon.targetPlayerId === player.id && !mon.isBoss) {
 mon.targetPlayerId = null;
 mon.state = "RETURNING";
 }
 }
 events.push({ type: "buff_applied", playerId: player.id, buffName: "stealth" });
 break;
 }
 case "heal":
 case "heal_buff":
 case "cleanse_and_heal":
 case "cleanse_heal_aoe":
 case "mass_heal_immunity": {
 const healAmt = supportPower;
 const shouldCleanse = ["cleanse_and_heal", "cleanse_heal_aoe", "mass_heal_immunity"].includes(eff);
 if (shouldCleanse) player.cleanseDebuffs();
 if (eff === "heal_buff") {
 player.buffs.set("iron_skin", { expiresAt: Date.now() + buffDur });
 }
 if (eff === "mass_heal_immunity") {
 player.buffs.set("cc_immune", { expiresAt: Date.now() + buffDur });
 player.buffs.set("shield", { expiresAt: Date.now() + buffDur, amount: Math.round(healAmt * 0.5) });
 }
 player.heal(healAmt);
 this.engine?.onGaunterPlayerHeal?.(player);
 events.push({ type: "heal", playerId: player.id, amount: healAmt });
 const radius = Math.min(180, Math.max(140, Number(skill.radius) || baseSkillRange));
 this.healAlliesInRadius(player, radius, Math.round(healAmt * 0.85), false, events, {
 cleanse: shouldCleanse,
 ccImmuneMs: eff === "mass_heal_immunity" ? buffDur : 0
 });
 break;
 }
 case "heal_over_time": {
 const totalHot = Math.max(60, supportPower * 1.25);
 const durSec = Math.max(2, buffDur / 1000);
 const hpPerSec = Math.max(12, Math.round(totalHot / durSec));
 player.buffs.set("heal_over_time", { expiresAt: Date.now() + buffDur, hpPerSec });
 events.push({ type: "buff_applied", playerId: player.id, buffName: "heal_over_time" });
 if (targetMode === "ally" || targetMode === "aoe_self" || Number(skill.radius) > 0) {
 const hotR = Math.min(180, Math.max(140, Number(skill.radius) || baseSkillRange));
 for (const ally of this.engine.players.values()) {
 if (ally.id !== player.id && ally.mapId === player.mapId && ally.hp > 0 && !ally.isDead && this.isFriendlyTarget(player, ally)) {
 if (Math.hypot(ally.x - player.x, ally.y - player.y) <= hotR) {
 ally.buffs.set("heal_over_time", { expiresAt: Date.now() + buffDur, hpPerSec });
 events.push({ type: "buff_applied", playerId: ally.id, buffName: "heal_over_time" });
 }
 }
 }
 }
 break;
 }
 case "heal_and_atk_buff": {
 player.heal(supportPower);
 player.buffs.set("atk_buff", { expiresAt: Date.now() + buffDur });
 events.push({ type: "heal", playerId: player.id, amount: supportPower });
 events.push({ type: "buff_applied", playerId: player.id, buffName: "atk_buff" });
 break;
 }
 case "heal_and_cc_immune": {
 player.cleanseDebuffs();
 player.heal(supportPower);
 player.buffs.set("cc_immune", { expiresAt: Date.now() + buffDur });
 events.push({ type: "heal", playerId: player.id, amount: supportPower });
 events.push({ type: "buff_applied", playerId: player.id, buffName: "cc_immune" });
 break;
 }
 case "cleanse_and_atk_buff": {
 player.cleanseDebuffs();
 player.buffs.set("atk_buff", { expiresAt: Date.now() + buffDur });
 events.push({ type: "buff_applied", playerId: player.id, buffName: "atk_buff" });
 break;
 }
 case "cleanse_and_energy": {
 player.cleanseDebuffs();
 const enGain = Math.round(player.maxEnergy * 0.45);
 player.energy = Math.min(player.maxEnergy, player.energy + enGain);
 player.heal(Math.round(supportPower * 0.45));
 events.push({ type: "buff_applied", playerId: player.id, buffName: "cleanse_and_energy" });
 break;
 }
 case "lifesteal_buff":
 case "magic_weapon_buff":
 case "poison_weapon_buff":
 case "speed_buff": {
 player.buffs.set(eff, { expiresAt: Date.now() + buffDur });
 events.push({ type: "buff_applied", playerId: player.id, buffName: eff });
 break;
 }
 case "buff_atk_speed": {
 player.buffs.set("buff_atk_speed", { expiresAt: Date.now() + buffDur });
 player.buffs.set("atk_buff", { expiresAt: Date.now() + buffDur });
 events.push({ type: "buff_applied", playerId: player.id, buffName: "buff_atk_speed" });
 if (targetMode === "ally") {
 for (const ally of this.engine.players.values()) {
 if (ally.id !== player.id && ally.mapId === player.mapId && ally.hp > 0 && !ally.isDead && this.isFriendlyTarget(player, ally)) {
 if (Math.hypot(ally.x - player.x, ally.y - player.y) <= Math.max(180, baseSkillRange)) {
 ally.buffs.set("buff_atk_speed", { expiresAt: Date.now() + buffDur });
 ally.buffs.set("atk_buff", { expiresAt: Date.now() + buffDur });
 events.push({ type: "buff_applied", playerId: ally.id, buffName: "buff_atk_speed" });
 }
 }
 }
 }
 break;
 }
 case "meditate": {
 const now = Date.now();
 if (now - player.lastCombatTime < 5000) {
 return { success: false, reason: "Você não pode meditar no calor do combate!" };
 }
 player.isMeditating = true;
 player.meditateEndTime = now + buffDur;
 PersistenceManager.savePlayer(player);
 events.push({ type: "meditate_start", playerId: player.id, duration: buffDur });
 break;
 }
 case "buff": {
 if (skill.buff_key) {
 player.buffs.set(skill.buff_key, { expiresAt: Date.now() + buffDur });
 } else {
 player.buffs.set("atk_buff", { expiresAt: Date.now() + buffDur });
 }
 events.push({ type: "buff_applied", playerId: player.id, buffName: skill.name });
 break;
 }
 case "teleport": {
 const rawX = Number(targetData.x);
 const rawY = Number(targetData.y);
 let destX = Number.isFinite(rawX) ? rawX : impactX;
 let destY = Number.isFinite(rawY) ? rawY : impactY;
 const maxRange = Math.max(40, Number(baseSkillRange) || 260);
 const tdx = destX - player.x;
 const tdy = destY - player.y;
 const tdist = Math.hypot(tdx, tdy);
 if (tdist > maxRange && tdist > 0) {
 destX = player.x + (tdx / tdist) * maxRange;
 destY = player.y + (tdy / tdist) * maxRange;
 }
 movedPlayer = this.movePlayerSafely(player, destX, destY, events);
 impactX = player.x;
 impactY = player.y;
 break;
 }
 case "transform": {
 const dur = Number(skill.duration_ms) || 15000;
 const transformSprite = player.heroId === "dettlaff" ? "deatlaffbestial1" : "morkvaglobisomen";
 player.applyTransformation(transformSprite, dur, {
 atkBonus: Number(skill.damage_multiplier) || 1.7,
 speedBonus: 0.35,
 name: skill.name
 });
 events.push({ type: "player_transformed", playerId: player.id, sprite: transformSprite, durationMs: dur });
 break;
 }
 }
 this.applyCustomStateIfAny(skill, player, events);
 return this.buildSkillResult(skill, effectiveCd, impactX, impactY, aimAngle, player, resolvedTargetId, events, fromX, fromY, movedPlayer);
 }
 if (eff === "spin_cc_immune") {
 player.buffs.set("cc_immune", { expiresAt: Date.now() + buffDur });
 events.push({ type: "buff_applied", playerId: player.id, buffName: "cc_immune" });
 } else if (eff === "damage_reduction") {
 player.buffs.set("damage_reduction", { expiresAt: Date.now() + buffDur });
 events.push({ type: "buff_applied", playerId: player.id, buffName: "damage_reduction" });
 } else if (eff === "shield_and_stun") {
 const shAmt = Math.max(50, Math.round(player.maxHp * 0.28));
 player.buffs.set("shield", { expiresAt: Date.now() + 4500, amount: shAmt });
 events.push({ type: "buff_applied", playerId: player.id, buffName: "shield", amount: shAmt });
 } else if (eff === "dash_crit_ready") {
 player.buffs.set("crit_boost", { expiresAt: Date.now() + 5000 });
 events.push({ type: "buff_applied", playerId: player.id, buffName: "crit_boost" });
 } else if (isLineInvulnDash) {
 player.buffs.set("invulnerable", { expiresAt: Date.now() + buffDur });
 events.push({ type: "buff_applied", playerId: player.id, buffName: "invulnerable" });
 } else if (eff === "knockback_and_party_def") {
 player.buffs.set("party_def_buff", { expiresAt: Date.now() + buffDur });
 for (const ally of this.engine.players.values()) {
 if (ally.id !== player.id && ally.mapId === player.mapId && ally.hp > 0 && !ally.isDead && this.isFriendlyTarget(player, ally)) {
 if (Math.hypot(ally.x - player.x, ally.y - player.y) <= 240) {
 ally.buffs.set("party_def_buff", { expiresAt: Date.now() + buffDur });
 events.push({ type: "buff_applied", playerId: ally.id, buffName: "party_def_buff" });
 }
 }
 }
 }
 const targets = this.resolveTargetsForSkill(player, skill, lockedTarget, impactX, impactY, baseSkillRange);
 if (eff === "blink") {
 let destX = impactX;
 let destY = impactY;
 if (targets.length > 0 && targetMode === "nearest") {
 const tgt = targets[0];
 const distToTgt = Math.hypot(tgt.x - player.x, tgt.y - player.y);
 if (distToTgt > 36) {
 destX = tgt.x - Math.cos(aimAngle) * 30;
 destY = tgt.y - Math.sin(aimAngle) * 30;
 } else {
 destX = player.x;
 destY = player.y;
 }
 } else {
 const blinkDist = Math.min(baseSkillRange, 220);
 destX = player.x + Math.cos(aimAngle) * blinkDist;
 destY = player.y + Math.sin(aimAngle) * blinkDist;
 }
 movedPlayer = this.movePlayerSafely(player, destX, destY, events);
 } else if (
 eff === "dash" ||
 eff === "dash_stun" ||
 eff === "dash_shield" ||
 eff === "dash_crit_ready" ||
 isLineInvulnDash
 ) {
 const dashDist = Math.min(baseSkillRange, 180);
 const destX = player.x + Math.cos(aimAngle) * dashDist;
 const destY = player.y + Math.sin(aimAngle) * dashDist;
 movedPlayer = this.movePlayerSafely(player, destX, destY, events);
 if (eff === "dash_shield") {
 const shAmt = Math.max(45, this.computeSupportPower(skill, player, stanceMods));
 player.buffs.set("shield", { expiresAt: Date.now() + buffDur, amount: shAmt });
 events.push({ type: "buff_applied", playerId: player.id, buffName: "shield", amount: shAmt, durationMs: buffDur });
 }
 } else if (eff === "leap_slow" || skill.id === "dettlaff_5") {
 movedPlayer = this.movePlayerSafely(player, impactX, impactY, events);
 } else if (eff === "multi_blink_crit" && targets.length > 0) {
 movedPlayer = this.movePlayerSafely(player, targets[0].x - Math.cos(aimAngle) * 24, targets[0].y - Math.sin(aimAngle) * 24, events);
 }
 if (movedPlayer && ["dash", "dash_stun", "dash_shield", "leap_slow", "blink", "multi_blink_crit"].includes(eff)) {
 const arrivalTargets = this.findMonstersInRange(player, Math.max(95, Number(skill.radius) || 95));
 for (const m of arrivalTargets) {
 if (!targets.includes(m)) targets.push(m);
 }
 }
 if (skill.id === "keira_7") {
 const nearEnemy = this.findMonstersInRange(player, 80).length > 0;
 if (nearEnemy) {
 const curCd = player.cooldowns.get("7");
 if (curCd) player.cooldowns.set("7", Math.max(Date.now(), curCd - 4000));
 }
 }
 if (skill.id === "triss_7" && (targets.length >= 2 || targets.some(t => t.isBoss || t.template?.is_boss))) {
 const cd4 = player.cooldowns.get("4");
 if (cd4 && cd4 > Date.now()) player.cooldowns.set("4", Date.now() + Math.round((cd4 - Date.now()) * 0.5));
 }
 if (skill.id === "yennefer_8") {
 player.cooldowns.delete("4");
 }
 if (eff === "heal_and_aoe_damage") {
 const healVal = this.computeSupportPower(skill, player, stanceMods);
 player.heal(healVal);
 this.engine?.onGaunterPlayerHeal?.(player);
 events.push({ type: "heal", playerId: player.id, amount: healVal });
 this.healAlliesInRadius(player, Math.max(220, baseSkillRange), Math.round(healVal * 0.85), false, events);
 }
 let totalDamageDealt = 0;
 if (targets.length > 0) {
 player.lastCombatTime = Date.now();
 if (player.buffs.has("stealth")) {
 player.buffs.delete("stealth");
 }
 if (targetMode !== "area_target") {
 impactX = targets[0].x;
 impactY = targets[0].y;
 aimAngle = Math.atan2(impactY - fromY, impactX - fromX);
 }
 resolvedTargetId = targets[0].instanceId;
 const hitLoops = eff === "multi_hit" ? 3 : 1;
 for (const mon of targets) {
 if (mon.state === "DEAD") continue;
 for (let h = 0; h < hitLoops; h++) {
 if (mon.state === "DEAD") break;
 const dealt = this.dealSkillDamageToMonster(player, mon, skill, stanceMods, events, {
 hitScale: eff === "multi_hit" ? 0.45 : 1.0,
 applySecondary: h === 0,
 targetCount: targets.length,
 pullCenterX: impactX,
 pullCenterY: impactY
 });
 totalDamageDealt += dealt;
 }
 }
 const baseBounces = eff === "chain_lightning_4" ? 3 : (eff === "chain_lightning" ? 1 : 0);
 const extraBounce = Number(stanceMods.extraChainBounce) || 0;
 const totalBounces = baseBounces + extraBounce;
 if (totalBounces > 0 && targets.length > 0) {
 const alreadyHit = new Set(targets.map(t => t.instanceId));
 const originMon = targets[0];
 const bounceCandidates = this.findMonstersInRange(player, 240, originMon.x, originMon.y)
 .filter(m => !alreadyHit.has(m.instanceId));
 for (let b = 0; b < Math.min(totalBounces, bounceCandidates.length); b++) {
 const bMon = bounceCandidates[b];
 const bounceScale = baseBounces > 0 ? 0.65 : 0.35;
 totalDamageDealt += this.dealSkillDamageToMonster(player, bMon, skill, stanceMods, events, {
 hitScale: bounceScale,
 applySecondary: true,
 targetCount: targets.length + totalBounces
 });
 }
 }
 }
 if (eff === "summon_minions" || eff === "decoy_explosion") {
 const zoneX = impactX;
 const zoneY = impactY;
 const mapAtCast = player.mapId;
 for (let tickIdx = 1; tickIdx <= 2; tickIdx++) {
 setTimeout(() => {
 try {
 if (!player || player.isDead || player.mapId !== mapAtCast || !this.engine.players.has(player.socketId)) return;
 const zoneMonsters = this.findMonstersInRange(player, 140, zoneX, zoneY);
 for (const zm of zoneMonsters) {
 if (zm.state === "DEAD") continue;
 const subEvents = [];
 this.dealSkillDamageToMonster(player, zm, skill, stanceMods, subEvents, {
 hitScale: 0.55,
 applySecondary: false,
 targetCount: zoneMonsters.length
 });
 for (const ev of subEvents) {
 this.engine.io?.to(mapAtCast).emit("combat_event", ev);
 }
 }
 } catch {}
 }, tickIdx * 1150);
 }
 }
 if (totalDamageDealt > 0) {
 if (eff === "blood_transfusion") {
 const allies = Array.from(this.engine.players.values()).filter(
 (a) => a.mapId === player.mapId && a.hp > 0 && !a.isDead && Math.hypot(a.x - player.x, a.y - player.y) <= 240
 );
 allies.sort((a, b) => (a.hp / Math.max(1, a.maxHp)) - (b.hp / Math.max(1, b.maxHp)));
 const lowestAlly = allies[0] || player;
 const transHeal = Math.max(10, Math.round(totalDamageDealt * 0.80));
 lowestAlly.heal(transHeal);
 events.push({ type: "heal", playerId: lowestAlly.id, amount: transHeal });
 }
 let lifestealRatio = Number(stanceMods.lifestealPct) || 0;
 if (player.buffs.has("lifesteal_buff")) lifestealRatio += 0.25;
 if (eff === "drain") {
 const yenneferFullDrain = skill.id === "yennefer_7" && (player.hp < player.maxHp * 0.45 || targets.some(t => t.ccEffects?.size > 0));
 lifestealRatio = Math.max(lifestealRatio, yenneferFullDrain ? 1.0 : (skill.id === "dettlaff_6" ? 0.60 : 0.45));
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
```

