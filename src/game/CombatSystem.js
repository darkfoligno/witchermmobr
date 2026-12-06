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
  "blood_transfusion",
  "buff_atk_speed",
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
    if (attacker.partyId && target.partyId && attacker.partyId === target.partyId) {
      return true;
    }
    return false;
  }

  /**
   * Executa qualquer habilidade (Slots 1 a 8 dos 23 heróis) de forma 100% autoritativa no servidor.
   */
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

    // Cálculo autoritativo de Cooldown com modificadores de Postura e Buffs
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
    effectiveCd = Math.max(350, Math.round(effectiveCd));
    player.triggerCooldown(slotNum, effectiveCd);

    const events = [];
    const fromX = player.x;
    const fromY = player.y;
    let movedPlayer = false;

    // Passivas de conjuração de Postura (Keira Lâmpada Mágica / Priscilla Canção do Lobo)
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

    // 3. Determinação do Ponto de Origem, Direção e Alvo Exato
    let impactX = player.x;
    let impactY = player.y;
    let aimAngle = 0;
    let resolvedTargetId = null;

    const rangeMult = Number(stanceMods.rangeMult) || 1.0;
    const baseSkillRange = Math.round((Number(skill.range) || 85) * rangeMult);

    let lockedTarget = null;
    if (targetData.targetId) {
      const candidate = this.engine.monsters.get(targetData.targetId);
      if (candidate && candidate.mapId === player.mapId && candidate.state !== "DEAD" && (!candidate.ownerPlayerId || candidate.ownerPlayerId === player.id)) {
        lockedTarget = candidate;
      }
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

    // Caso especial Eskel Slot 1 ("Quen: Égide do Lobo"): ergue escudo E golpeia se houver inimigo próximo
    if (skill.id === "eskel_1") {
      const shVal = Math.max(35, Math.round(this.computeSupportPower(skill, player, stanceMods) * 0.65));
      player.buffs.set("shield", { expiresAt: Date.now() + 5000, amount: shVal });
      events.push({ type: "buff_applied", playerId: player.id, buffName: "shield", amount: shVal });
      const nearTargets = lockedTarget && Math.hypot(lockedTarget.x - player.x, lockedTarget.y - player.y) <= 135
        ? [lockedTarget]
        : this.findMonstersInRange(player, 105).slice(0, 1);
      for (const mon of nearTargets) {
        this.dealSkillDamageToMonster(player, mon, skill, stanceMods, events);
      }
      return this.buildSkillResult(skill, effectiveCd, impactX, impactY, aimAngle, player, resolvedTargetId, events, fromX, fromY, false);
    }

    // Caso especial Ciri Slot 7 / Syanna Slot 3 / Vlodimir Slot 7 quando em "self" ou "line"
    const isLineInvulnDash = (eff === "invulnerable" && targetMode === "line");

    // 4. Habilidades Puramente de Suporte / Cura / Buff / Escudo / Utilitárias
    if (PURE_SUPPORT_EFFECTS.has(eff) || (eff === "invulnerable" && !isLineInvulnDash)) {
      impactX = player.x;
      impactY = player.y;
      const supportPower = this.computeSupportPower(skill, player, stanceMods);

      switch (eff) {
        case "shield":
        case "shield_cc_immune":
        case "cleanse_and_shield": {
          const shieldAmt = Math.max(45, supportPower);
          const allyRadius = targetMode === "ally" ? Math.max(150, baseSkillRange) : 0;
          if (eff === "cleanse_and_shield") player.cleanseDebuffs();
          if (eff === "shield_cc_immune") {
            player.buffs.set("cc_immune", { expiresAt: Date.now() + buffDur });
          }
          player.buffs.set("shield", { expiresAt: Date.now() + buffDur, amount: shieldAmt });
          events.push({ type: "buff_applied", playerId: player.id, buffName: "shield", amount: shieldAmt });
          if (allyRadius > 0) {
            this.shieldAlliesInRadius(player, allyRadius, Math.round(shieldAmt * 0.85), buffDur, eff === "cleanse_and_shield", events);
          }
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
        case "mass_heal_immunity":
        case "blood_transfusion": {
          const healAmt = eff === "blood_transfusion" ? Math.round(supportPower * 1.35) : supportPower;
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
          events.push({ type: "heal", playerId: player.id, amount: healAmt });

          const radius = targetMode === "ally" ? Math.max(180, baseSkillRange) : 160;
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
          if (targetMode === "ally") {
            for (const ally of this.engine.players.values()) {
              if (ally.id !== player.id && ally.mapId === player.mapId && ally.hp > 0 && !ally.isDead) {
                if (Math.hypot(ally.x - player.x, ally.y - player.y) <= Math.max(180, baseSkillRange)) {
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
              if (ally.id !== player.id && ally.mapId === player.mapId && ally.hp > 0 && !ally.isDead) {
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
          const destX = Number(targetData.x) || impactX;
          const destY = Number(targetData.y) || impactY;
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

    // 5. Habilidades Ofensivas, de Mobilidade e Híbridas (Dano + CC / Deslocamento / Cura em Área)
    // 5.1 Buffs prévios acoplados a habilidades ofensivas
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
        if (ally.id !== player.id && ally.mapId === player.mapId && ally.hp > 0 && !ally.isDead) {
          if (Math.hypot(ally.x - player.x, ally.y - player.y) <= 240) {
            ally.buffs.set("party_def_buff", { expiresAt: Date.now() + buffDur });
            events.push({ type: "buff_applied", playerId: ally.id, buffName: "party_def_buff" });
          }
        }
      }
    }

    // 5.2 Resolução de Alvos ANTES/DURANTE deslocamento conforme target_mode
    const targets = this.resolveTargetsForSkill(player, skill, lockedTarget, impactX, impactY, baseSkillRange);

    // 5.3 Execução de Mobilidade Autoritativa com Verificação de Colisão (Dash / Blink / Salto / Recuo)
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
      eff === "dash_crit_ready" ||
      isLineInvulnDash ||
      (targetMode === "line" && skill.cast_anim === "lunge" && ["cerys_4", "letho_8", "zoltan_4", "olgierd_4", "vlodimir_3"].includes(skill.id))
    ) {
      const dashDist = Math.min(baseSkillRange, 210);
      const destX = player.x + Math.cos(aimAngle) * dashDist;
      const destY = player.y + Math.sin(aimAngle) * dashDist;
      movedPlayer = this.movePlayerSafely(player, destX, destY, events);
    } else if (eff === "leap_slow" || skill.id === "dettlaff_5") {
      movedPlayer = this.movePlayerSafely(player, impactX, impactY, events);
    } else if (eff === "multi_blink_crit" && targets.length > 0) {
      movedPlayer = this.movePlayerSafely(player, targets[0].x - Math.cos(aimAngle) * 24, targets[0].y - Math.sin(aimAngle) * 24, events);
    }

    // Se se moveu para cima de novos inimigos num dash/salto, inclui inimigos no ponto final também
    if (movedPlayer && ["dash", "leap_slow", "blink", "multi_blink_crit"].includes(eff)) {
      const arrivalTargets = this.findMonstersInRange(player, Math.max(95, Number(skill.radius) || 95));
      for (const m of arrivalTargets) {
        if (!targets.includes(m)) targets.push(m);
      }
    }

    // 5.4 Cura híbrida acoplada em habilidades de dano+cura (Dandelion 6 / Priscilla 5)
    if (eff === "heal_and_aoe_damage") {
      const healVal = this.computeSupportPower(skill, player, stanceMods);
      player.heal(healVal);
      events.push({ type: "heal", playerId: player.id, amount: healVal });
      this.healAlliesInRadius(player, Math.max(220, baseSkillRange), Math.round(healVal * 0.85), false, events);
    }

    // 5.5 Aplicação de Dano + CCs + Shreds + Roubo de Vida nos Alvos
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

      // Ricochete elétrico (Chain Lightning / Keira Stance)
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

    // 5.6 Invocações / Clones temporários na área (Dijkstra Slot 3 Capangas / Fringilla Slot 2 Espelho)
    if (eff === "summon_minions" || eff === "decoy_explosion") {
      const zoneX = impactX;
      const zoneY = impactY;
      const mapAtCast = player.mapId;
      for (let tickIdx = 1; tickIdx <= 2; tickIdx++) {
        setTimeout(() => {
          try {
            if (!player || player.isDead || player.mapId !== mapAtCast) return;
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

    // 5.7 Sustentação Vampírica / Roubo de Vida Pós-Dano
    if (totalDamageDealt > 0) {
      let lifestealRatio = Number(stanceMods.lifestealPct) || 0;
      if (player.buffs.has("lifesteal_buff")) lifestealRatio += 0.25;
      if (eff === "drain") lifestealRatio = Math.max(lifestealRatio, 0.45);
      if (eff === "lifesteal_aoe") {
        lifestealRatio = Math.max(lifestealRatio, 0.40);
        player.buffs.set("lifesteal_buff", { expiresAt: Date.now() + buffDur });
      }
      if (eff === "lifesteal_party_aoe") {
        lifestealRatio = Math.max(lifestealRatio, 0.40);
        const allyVampHeal = Math.max(15, Math.round(totalDamageDealt * 0.30));
        this.healAlliesInRadius(player, 260, allyVampHeal, false, events);
      }
      if (lifestealRatio > 0) {
        const vampHeal = Math.max(1, Math.round(totalDamageDealt * lifestealRatio));
        player.heal(vampHeal);
        events.push({ type: "heal", playerId: player.id, amount: vampHeal });
      }
    }

    // 5.8 Recuo Tático Pós-Disparo (Dandelion 4, Lambert 3, Shani 7)
    if (eff === "retreat_slow" || eff === "retreat_cleanse" || eff === "knockback_and_retreat") {
      if (eff === "retreat_cleanse") {
        player.cleanseDebuffs();
      }
      const backAngle = aimAngle + Math.PI;
      const destX = fromX + Math.cos(backAngle) * 115;
      const destY = fromY + Math.sin(backAngle) * 115;
      movedPlayer = this.movePlayerSafely(player, destX, destY, events) || movedPlayer;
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

    // Cálculo de Crítico (com bônus de skill, postura e condicionais)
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

    const isCrit = forceCrit || this.rollCritical(player, extraCrit, mon);

    let rawDmg;
    if (skill.formula && skill.formula.trim() && skill.formula.trim() !== "0") {
      rawDmg = this.evaluateFormula(skill.formula, player, mon);
    } else {
      rawDmg = Math.round(player.attack * (Number(skill.damage_multiplier) || 1.2));
    }
    if (!rawDmg || rawDmg <= 0) {
      rawDmg = Math.max(14, Math.round((player.attack || 25) * 1.15 + (player.magicAtk || 0) * 0.35));
    }

    rawDmg *= hitScale;

    // Escalonamento de Diferença de Nível
    const monLvl = Number(mon.level || mon.template?.level || 1);
    const plyLvl = Number(player.level || 1);
    const lvlMult = Math.max(0.25, Math.min(2.5, 1 + (plyLvl - monLvl) * 0.05));
    rawDmg *= lvlMult;

    // Multiplicadores de Postura Exclusiva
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

    // Multiplicadores Especiais por Efeito da Habilidade
    if (eff === "giant_slayer" && (mon.isBoss || mon.template?.is_boss || mon.maxHp >= 600)) {
      rawDmg *= 1.50;
    }
    if (eff === "execute" && (mon.hp / Math.max(1, mon.maxHp)) <= 0.35) {
      rawDmg *= 1.75;
    }
    if (eff === "bleed_amp" && mon.ccEffects.has("bleed")) {
      rawDmg *= 1.50;
    }
    if (eff === "crit_bonus_poisoned" && (mon.ccEffects.has("poison") || mon.ccEffects.has("bleed"))) {
      rawDmg *= 1.35;
    }
    if (eff === "detonate_traps" && (mon.ccEffects.has("root") || mon.ccEffects.has("slow") || mon.ccEffects.has("burn") || mon.ccEffects.has("poison"))) {
      rawDmg *= 1.55;
    }

    // Buffs Ativos do Conjurador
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
      const targetCritRes = (mon.critResistance || mon.template?.crit_resistance || 0) / 100;
      const baseCritMult = 1.85 + (Number(stanceMods.critDmgAdd) || 0);
      const critMult = Math.max(1.25, baseCritMult * (1 - targetCritRes * 0.5));
      rawDmg *= critMult;
    }

    rawDmg = Math.max(1, Math.round(rawDmg));
    const boostedDmg = WitcherItemEffects.onDealDamage(player, mon, rawDmg, skill);

    const ignoreDef = eff === "pierce_crit" || skill.formula?.includes("+ 40") || skill.formula?.includes("+ 85");
    const armorPenPct = Number(stanceMods.armorPenPct) || 0;
    const res = mon.takeDamage(boostedDmg, player, isMagic, isMagic ? "magic" : "physical", {
      ignoreDef,
      armorPenPct
    });

    // Aplicação de CCs, DoTs, Shreds, Empurrões e Puxões
    if (applySecondary && !res.immune && mon.state !== "DEAD") {
      this.applySecondarySkillEffectsToMonster(player, mon, skill, stanceMods, res.damageTaken, events, opts);
    }

    if (res.immune) {
      events.push({
        type: "combat_hit",
        targetId: mon.instanceId,
        damage: 0,
        isCrit: false,
        isDead: false,
        immune: true,
        x: mon.x,
        y: mon.y
      });
    } else {
      events.push({
        type: "combat_hit",
        targetId: mon.instanceId,
        damage: res.damageTaken,
        isCrit,
        isDead: res.isDead,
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

    if (res.isDead) {
      this.engine.handleMonsterDeath(mon, player);
    }

    return res.damageTaken || 0;
  }

  applySecondarySkillEffectsToMonster(player, mon, skill, stanceMods, damageDealt, events, opts = {}) {
    const eff = skill.effect_type || "damage";
    const debuffRes = mon.debuffResistance || mon.template?.debuff_resistance || 0;
    const debuffMult = (Number(stanceMods.debuffDurationMult) || 1.0) * Math.max(0.35, 1 - debuffRes / 160);
    let dur = Math.max(600, Math.round((Number(skill.duration_ms) || 3000) * debuffMult));
    if ((eff === "stun" || eff === "shield_and_stun") && stanceMods.stunDurationMult) {
      dur = Math.round(dur * Number(stanceMods.stunDurationMult));
    }

    const baseDotDps = Math.max(8, Math.round(damageDealt * 0.22));
    const applyMonCC = (ccName, customDur = dur, extra = {}) => {
      if ((Math.random() * 100) < debuffRes * 0.65 && !["taunt", "armor_shred", "magic_shred", "vulnerability"].includes(ccName)) {
        return;
      }
      mon.applyCC(ccName, customDur, { ...extra, attacker: player });
    };

    switch (eff) {
      case "stun":
      case "shield_and_stun":
        applyMonCC("stun");
        break;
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

    // Procs Passivos de Armas Buffadas e Posturas Exclusivas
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

    if (mode === "aoe_enemies") {
      const list = this.findMonstersInRange(player, effectiveRange);
      if (lockedTarget && !list.includes(lockedTarget)) {
        const d = Math.hypot(lockedTarget.x - player.x, lockedTarget.y - player.y);
        if (d <= effectiveRange + 55) list.unshift(lockedTarget);
      }
      return list;
    }

    if (mode === "area_target") {
      const aoeRadius = Math.max(95, Number(skill.radius) || 120);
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

    // Default: "nearest" (alvo único)
    if (lockedTarget) {
      const dist = Math.hypot(lockedTarget.x - player.x, lockedTarget.y - player.y);
      if (dist <= effectiveRange + 90) {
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
    const dx = destX - player.x;
    const dy = destY - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 4) return false;

    let finalX = destX;
    let finalY = destY;
    const mm = this.engine?.mapManager;

    if (mm) {
      const curMap = mm.getMap(player.mapId);
      const maxW = (curMap && curMap.width && curMap.width > 200) ? curMap.width : ((curMap?.data?.width || 32) * 32);
      const maxH = (curMap && curMap.height && curMap.height > 200) ? curMap.height : ((curMap?.data?.height || 24) * 32);
      const clampX = (v) => Math.max(20, Math.min(maxW - 20, v));
      const clampY = (v) => Math.max(20, Math.min(maxH - 20, v));

      const steps = Math.max(1, Math.ceil(dist / 8));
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
      val = this.evaluateFormula(skill.formula, player, player);
    }
    if (!val || val <= 0) {
      val = Math.round(player.maxHp * 0.32);
    }
    if (stanceMods?.healMult) {
      val = Math.round(val * Number(stanceMods.healMult));
    }
    return Math.max(30, Math.round(val));
  }

  healAlliesInRadius(player, radius, amount, includeSelf = false, events = [], extra = {}) {
    if (includeSelf) {
      player.heal(amount);
      events.push({ type: "heal", playerId: player.id, amount });
    }
    for (const ally of this.engine.players.values()) {
      if (ally.id !== player.id && ally.mapId === player.mapId && ally.hp > 0 && !ally.isDead) {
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
    let critChance = player.heroId === "ciri" ? 0.30 : 0.15;
    critChance += extraBonus;
    if (player.buffs.has("tavern_luck")) critChance *= 2.0;

    const targetCritRes = (target && (target.critResistance || (target.template && target.template.crit_resistance)))
      ? ((target.critResistance || target.template.crit_resistance) / 100)
      : 0;
    critChance = Math.max(0.02, critChance * (1 - targetCritRes * 0.7));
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
      return evaluateSafeFormula(formula, a, b);
    } catch {
      return Math.max(1, Math.round((a.attack || 10) * 1.5));
    }
  }
}
