import { gameData } from "./GameData.js";
import { PersistenceManager } from "../db/persistence.js";
import { evaluateSafeFormula } from "../security/formulaParser.js";
import WitcherItemEffects from "./WitcherItemEffects.js";

export class CombatSystem {
  constructor(gameEngine) {
    this.engine = gameEngine;
  }

  isFriendlyTarget(attacker, target) {
    if (!attacker || !target) return false;
    if (attacker.id === target.id) return true;
    if (attacker.partyId && target.partyId && attacker.partyId === target.partyId) {
      return true; // Bloqueia friendly fire entre membros do mesmo grupo
    }
    return false;
  }

  /**
   * Executa uma habilidade de forma 100% autoritativa no servidor.
   */
  handlePlayerSkillCast(player, slot, targetData = {}) {
    const slotNum = Number(slot);
    let skill = gameData.getSkill(player.heroId, slotNum);

    // Fallback defensivo absoluto: Se for Slot 1 (Ataque Básico), NUNCA falha por skill ausente
    // e sempre garante um ataque executável com dano positivo mesmo se a classe não estiver mapeada
    if (!skill && slotNum === 1) {
      skill = {
        id: `${player.heroId || "hero"}_slot_1_fallback`,
        hero_id: player.heroId || "geralt",
        key_slot: "1",
        slot: 1,
        hotkey: "1",
        name: "Ataque Básico",
        description: "Ataque corpo-a-corpo / básico veloz.",
        energy_cost: 0,
        cooldown_ms: 700,
        range: 85,
        damage_multiplier: 1.15,
        effect_type: "damage",
        cast_anim: "lunge",
        animation_id: "anim_slash",
        formula: "a.atk * 1.15 - b.def * 0.2"
      };
    } else if (!skill) {
      return { success: false, reason: `Habilidade inválida para o slot ${slotNum}!` };
    }

    // Se o jogador usou o Slot 1 visando um monstro inimigo mas a habilidade configurada no slot for passiva/cura/buff:
    // Redireciona para o ataque de dano básico padrão para nunca travar o combate
    if (slotNum === 1 && targetData.targetId && !["damage", "projectile", "spread_damage", "area_damage", "multistrike", "burn", "knockback"].includes(skill.effect_type)) {
      skill = {
        ...skill,
        effect_type: "damage",
        damage_multiplier: 1.15,
        formula: "a.atk * 1.15 + a.mat * 0.35 - b.def * 0.2",
        cast_anim: skill.cast_anim || "lunge",
        animation_id: "anim_slash"
      };
    }

    // 1. Validação estrita de Recarga (Cooldown), Energia e Pacto de Imortalidade de Gaunter
    if (player._gaunterImmortalUntil && Date.now() < player._gaunterImmortalUntil && slotNum > 1) {
      return { success: false, reason: "A forma de Aparição bloqueia suas habilidades — use apenas ataque básico!" };
    }
    const check = player.canCastSkill(skill);
    if (!check.canCast) {
      return { success: false, reason: check.reason };
    }

    // 2. Consumo de Energia e Ativação do Cooldown (Ataque Básico 1 NUNCA consome vigor)
    const isBasicAttack = (slotNum === 1);
    const cost = isBasicAttack ? 0 : (Number(skill.energy_cost) || 0);
    player.energy = Math.max(0, player.energy - cost);
    player.triggerCooldown(slotNum, skill.cooldown_ms || 1000);

    const events = [];

    // 3. Determinação do Ponto de Origem, Direção e Alvo Exato
    // Se houver alvo selecionado (targetId), calcula o ângulo exato até o alvo e vira o personagem para ele.
    // Só usa a direção (facing) se o jogador disparar sem nenhum alvo selecionado.
    let impactX = player.x;
    let impactY = player.y;
    let aimAngle = null;
    let resolvedTargetId = null;

    const isLambertBasic = (player.heroId === "lambert" && slotNum === 1);
    const baseSkillRange = isLambertBasic ? Math.max(Number(skill.range) || 0, 380) : (Number(skill.range) || 60);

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
      const projDist = (isLambertBasic || skill.effect_type === "projectile" || baseSkillRange >= 150) ? Math.max(baseSkillRange, 260) : 42;
      if (player.facing === "down") { impactY += projDist; aimAngle = Math.PI / 2; }
      else if (player.facing === "up") { impactY -= projDist; aimAngle = -Math.PI / 2; }
      else if (player.facing === "left") { impactX -= projDist; aimAngle = Math.PI; }
      else { impactX += projDist; aimAngle = 0; }
    }

    // 4. Resolução da Lógica Específica da Habilidade
    switch (skill.effect_type) {
      case "damage":
      case "projectile":
      case "spread_damage":
      case "area_damage":
      case "multistrike":
      case "burn":
      case "knockback": {
        const effectiveRange = Math.max(baseSkillRange, 85);
        let targets = [];

        // Prioridade 1: Monstro selecionado pelo jogador
        if (lockedTarget) {
          const dist = Math.hypot(lockedTarget.x - player.x, lockedTarget.y - player.y);
          if (dist <= effectiveRange + 90) {
            targets.push(lockedTarget);
          }
        }

        // Prioridade 2: Para ataques de longa distância/projéteis sem alvo selecionado, busca monstro na linha de mira (facing)
        if (targets.length === 0 && (isLambertBasic || skill.effect_type === "projectile" || effectiveRange >= 150)) {
          targets = this.findMonstersInLine(player, impactX, impactY, effectiveRange);
        }

        // Prioridade 3: Se nenhum alvo travado ou fora da linha, busca monstros em volta
        if (targets.length === 0 && !isLambertBasic) {
          targets = this.findMonstersInRange(player, effectiveRange);
        }

        if (targets.length > 0) {
          // Marca o jogador em combate ativo ao acertar um inimigo
          player.lastCombatTime = Date.now();

          // Atualiza o ponto de impacto e ângulo exato para o monstro atingido
          impactX = targets[0].x;
          impactY = targets[0].y;
          aimAngle = Math.atan2(impactY - player.y, impactX - player.x);
          resolvedTargetId = targets[0].instanceId;

          for (const mon of targets) {
            const isCrit = this.rollCritical(player, skill.crit_bonus || 0, mon);
            let rawDmg;
            if (skill.formula && skill.formula.trim() && skill.formula.trim() !== "0") {
              rawDmg = this.evaluateFormula(skill.formula, player, mon);
            } else {
              const multiplier = Number(skill.damage_multiplier) || 1.0;
              rawDmg = Math.round(player.attack * multiplier);
            }

            // Fallback de dano positivo: Se o cálculo resultar em <= 0, aplica ataque padrão com atributos do herói
            if (!rawDmg || rawDmg <= 0) {
              const pAtk = Number(player.attack) || Number(player.physAtk) || 20;
              const pMat = Number(player.magicAtk) || 0;
              rawDmg = Math.max(12, Math.round(pAtk * 1.15 + pMat * 0.35));
            }

            // Matemática de Diferença de Nível (Player vs Monstro):
            const monLvl = Number(mon.level || mon.template?.level || 1);
            const plyLvl = Number(player.level || 1);
            const lvlDiff = plyLvl - monLvl;
            const lvlMult = Math.max(0.2, Math.min(2.5, 1 + lvlDiff * 0.05));
            rawDmg = Math.max(1, Math.round(rawDmg * lvlMult));

            if (isCrit) {
              const targetCritRes = (mon && (mon.critResistance || (mon.template && mon.template.crit_resistance))) ? ((mon.critResistance || mon.template.crit_resistance) / 100) : 0;
              const critMult = Math.max(1.25, 1.85 * (1 - targetCritRes * 0.5));
              rawDmg = Math.round(rawDmg * critMult);
            }

            // Bônus de Habilidades e Buffs (lidos dinamicamente de status_effects com fallback seguro)
            if (player.buffs.has("bard_damage_boost")) {
              const st = gameData.getStatusEffect?.("bard_damage_boost");
              const mult = st && Number.isFinite(Number(st.attack_mult)) ? Number(st.attack_mult) : 1.4;
              rawDmg = Math.round(rawDmg * mult);
            }
            if (player.buffs.has("chaos_channeling")) {
              const st = gameData.getStatusEffect?.("chaos_channeling");
              const mult = st && Number.isFinite(Number(st.attack_mult)) ? Number(st.attack_mult) : 1.5;
              rawDmg = Math.round(rawDmg * mult);
            }
            if (player.buffs.has("dwarf_frenzy")) {
              const dfzSt = gameData.getStatusEffect?.("dwarf_frenzy");
              const maxBonus = dfzSt && Number(dfzSt.attack_mult) > 1 ? (Number(dfzSt.attack_mult) - 1) : 0.85;
              const missingHpPct = Math.max(0, 1 - (player.hp / player.maxHp));
              rawDmg = Math.round(rawDmg * (1 + missingHpPct * maxBonus)); // Zoltan mais dano conforme perde HP
            }
            if (player.transformedSprite || player.buffs.has("transformation")) {
              const st = gameData.getStatusEffect?.("transformation");
              const atkBonus = player.transformationBonuses?.atkBonus || (st && Number.isFinite(Number(st.attack_mult)) ? Number(st.attack_mult) : 1.6);
              rawDmg = Math.round(rawDmg * atkBonus);
              // Vampirismo/Regeneração durante transformação
              const healFromAtk = Math.max(1, Math.round(rawDmg * 0.15));
              player.heal(healFromAtk);
            }
            // Fechamento (Item 4): Aplica attack_mult de qualquer estado customizado criado na aba Estados
            const BUILTIN_ATK_STATES = new Set(["bard_damage_boost", "chaos_channeling", "transformation", "dwarf_frenzy"]);
            for (const buffKey of player.buffs.keys()) {
              if (BUILTIN_ATK_STATES.has(buffKey)) continue;
              const customSt = gameData.getStatusEffect?.(buffKey);
              if (customSt && Number(customSt.attack_mult) && Number(customSt.attack_mult) !== 1) {
                rawDmg = Math.round(rawDmg * Number(customSt.attack_mult));
              }
            }

            // Lambert Slot 2: 20% de chance de Hitkill em monstros comuns (não boss)
            if (player.heroId === "lambert" && slotNum === 2) {
              const isBoss = mon.template?.is_boss || mon.template?.is_world_boss;
              if (!isBoss && Math.random() < 0.20) {
                rawDmg = Math.max(rawDmg, mon.hp + 999);
              }
            }

            // Lambert Slot 6: Axii magnético puxa o alvo até a sua frente
            if (player.heroId === "lambert" && slotNum === 6) {
              const pullOffset = 36;
              mon.x = player.x + (player.facing === "right" ? pullOffset : player.facing === "left" ? -pullOffset : 0);
              mon.y = player.y + (player.facing === "down" ? pullOffset : player.facing === "up" ? -pullOffset : 0);
            }

            const isMagic = skill.damage_type === "magic" || ["fire", "lightning", "ice", "arcane", "burn"].includes(skill.animation_id);
            const boostedDmg = WitcherItemEffects.onDealDamage(player, mon, rawDmg, skill);
      const res = mon.takeDamage(boostedDmg, player, isMagic);

            // Aplica Controle de Grupo e Efeitos de Status com teste de resistência a debuffs
            if (["stun", "freeze", "slow", "root", "burn", "poison", "bleed"].includes(skill.effect_type)) {
              const debuffRes = mon.debuffResistance || (mon.template && mon.template.debuff_resistance) || 0;
              const isResisted = (Math.random() * 100) < debuffRes;
              if (!isResisted) {
                const dur = Math.round((Number(skill.duration_ms) || 3000) * (1 - debuffRes / 150));
                mon.ccEffects.set(skill.effect_type, Date.now() + dur);
              } else {
                events.push({
                  type: "combat_hit",
                  targetId: mon.instanceId,
                  damage: 0,
                  isCrit: false,
                  isDead: false,
                  x: mon.x,
                  y: mon.y,
                  effect: "resist"
                });
              }
            } else if (skill.effect_type === "knockback") {
              const angle = Math.atan2(mon.y - player.y, mon.x - player.x);
              mon.x += Math.cos(angle) * 50;
              mon.y += Math.sin(angle) * 50;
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
                effect: skill.effect_type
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
          }
        }
        break;
      }

      case "shield": {
        const shieldSt = gameData.getStatusEffect?.("shield");
        const shieldDuration = skill.duration_ms || Number(shieldSt?.duration_ms) || 4500;
        const shieldAmount = Math.round(player.maxHp * 0.40);
        player.buffs.set("shield", {
          expiresAt: Date.now() + shieldDuration,
          amount: shieldAmount
        });
        impactX = player.x;
        impactY = player.y;
        events.push({
          type: "buff_applied",
          playerId: player.id,
          buffName: "shield",
          amount: shieldAmount
        });
        break;
      }

      case "heal":
      case "heal_buff": {
        const healAmt = Math.round(player.maxHp * 0.40);
        player.heal(healAmt);
        impactX = player.x;
        impactY = player.y;

        if (skill.effect_type === "heal_buff") {
          player.buffs.set("iron_skin", { expiresAt: Date.now() + (skill.duration_ms || 5000) });
        }

        // Cura aliados próximos (grupo ou mesma área) num raio de 150px
        for (const ally of this.engine.players.values()) {
          if (ally.id !== player.id && ally.mapId === player.mapId && ally.hp > 0) {
            const d = Math.hypot(ally.x - player.x, ally.y - player.y);
            if (d <= 150) {
              ally.heal(Math.round(healAmt * 0.6));
              events.push({
                type: "heal",
                playerId: ally.id,
                amount: Math.round(healAmt * 0.6)
              });
            }
          }
        }

        events.push({
          type: "heal",
          playerId: player.id,
          amount: healAmt
        });
        break;
      }

      case "meditate": {
        const now = Date.now();
        if (now - player.lastCombatTime < 5000) {
          return { success: false, reason: "Você não pode meditar no calor do combate!" };
        }

        player.isMeditating = true;
        player.meditateEndTime = now + (skill.duration_ms || 3000);
        impactX = player.x;
        impactY = player.y;
        PersistenceManager.savePlayer(player);

        events.push({
          type: "meditate_start",
          playerId: player.id,
          duration: skill.duration_ms || 3000
        });
        break;
      }

      case "buff": {
        impactX = player.x;
        impactY = player.y;
        if (skill.buff_key) {
          const stDef = gameData.getStatusEffect?.(skill.buff_key);
          const dur = skill.duration_ms || Number(stDef?.duration_ms) || 5000;
          player.buffs.set(skill.buff_key, { expiresAt: Date.now() + dur });
        } else if (player.heroId === "ciri") {
          const spdDur = Number(gameData.getStatusEffect?.("speed_boost")?.duration_ms) || 4000;
          const crtDur = Number(gameData.getStatusEffect?.("crit_boost")?.duration_ms) || 4000;
          player.buffs.set("speed_boost", { expiresAt: Date.now() + spdDur });
          player.buffs.set("crit_boost", { expiresAt: Date.now() + crtDur });
        } else if (player.heroId === "zoltan") {
          const luckDur = Number(gameData.getStatusEffect?.("tavern_luck")?.duration_ms) || 6000;
          player.buffs.set("tavern_luck", { expiresAt: Date.now() + luckDur });
        }

        events.push({
          type: "buff_applied",
          playerId: player.id,
          buffName: skill.name
        });
        break;
      }

      case "teleport": {
        const destX = Number(targetData.x) || player.x;
        const destY = Number(targetData.y) || player.y;
        player.x = destX;
        player.y = destY;
        impactX = destX;
        impactY = destY;
        events.push({
          type: "teleport",
          playerId: player.id,
          x: destX,
          y: destY
        });
        break;
      }

      case "transform": {
        impactX = player.x;
        impactY = player.y;
        const dur = Number(skill.duration_ms) || 15000;
        let transformSprite = "morkvaglobisomen";
        if (player.heroId === "dettlaff") {
          transformSprite = "deatlaffbestial1";
        }
        player.applyTransformation(transformSprite, dur, {
          atkBonus: Number(skill.damage_multiplier) || 1.7,
          speedBonus: 0.35,
          name: skill.name
        });
        events.push({
          type: "player_transformed",
          playerId: player.id,
          sprite: transformSprite,
          durationMs: dur
        });
        break;
      }

      case "slow":
      case "freeze":
      case "stun":
      case "root":
      case "debuff": {
        const range = Math.max(Number(skill.range) || 100, 110);
        const targets = this.findMonstersInRange(player, range);
        if (targets.length > 0) {
          player.lastCombatTime = Date.now();
          impactX = targets[0].x;
          impactY = targets[0].y;
        }
        for (const mon of targets) {
          mon.applyCC(skill.effect_type, skill.duration_ms || 3500);
          events.push({
            type: "crowd_control",
            targetId: mon.instanceId,
            effect: skill.effect_type,
            duration: skill.duration_ms || 3500
          });
        }
        break;
      }
    }

    // Fechamento (Item 4): Se a skill referenciar um estado via state_id, aplica direto de status_effects sem tocar no código
    if (skill.state_id) {
      const stDef = gameData.getStatusEffect?.(skill.state_id);
      if (stDef) {
        const durMs = Math.max(500, Number(stDef.duration_ms || 5000));
        if (stDef.type === "buff") {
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
    }

    return {
      success: true,
      skillName: skill.name,
      skillId: skill.id,
      animationId: skill.animation_id || "anim_slash",
      castAnim: skill.cast_anim || "lunge",
      cooldownMs: skill.cooldown_ms || 1000,
      targetX: impactX,
      targetY: impactY,
      angle: aimAngle,
      facing: player.facing,
      targetId: resolvedTargetId,
      events
    };
  }

  rollCritical(player, extraBonus = 0, target = null) {
    if (player.buffs.has("crit_boost") || player.buffs.has("dwarf_fury")) return true;
    let critChance = player.heroId === "ciri" ? 0.40 : 0.15;
    critChance += extraBonus;
    if (player.buffs.has("tavern_luck")) critChance *= 2.0;

    const targetCritRes = (target && (target.critResistance || (target.template && target.template.crit_resistance))) ? ((target.critResistance || target.template.crit_resistance) / 100) : 0;
    critChance = Math.max(0.02, critChance * (1 - targetCritRes * 0.7));
    return Math.random() < critChance;
  }

  findMonstersInLine(player, targetX, targetY, maxRange, width = 50) {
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
    return inLine.length > 0 ? [inLine[0].monster] : [];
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
    } catch (err) {
      return Math.max(1, Math.round((a.attack || 10) * 1.5));
    }
  }
}
