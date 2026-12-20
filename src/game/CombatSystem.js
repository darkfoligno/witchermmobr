import { gameData } from "./GameData.js";
import { PersistenceManager } from "../db/persistence.js";
import { evaluateSafeFormula } from "../security/formulaParser.js";
import { getHeroEnergyRole } from "./Player.js";

const SLOT_ENERGY_PCT = { 1: 0, 2: 0.09, 3: 0.125, 4: 0.16, 5: 0.20, 6: 0.225, 7: 0.26, 8: 0.375 };
const HEAL_SHIELD_EFFECTS = new Set([
  "heal", "heal_buff", "cleanse_and_heal", "cleanse_heal_aoe",
  "mass_heal_immunity", "shield", "shield_ally", "party_shield", "hot"
]);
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
  "bodyguard_pact",
  "spectral_form",
  "summon_ally",
  "def_up",
  "evasion_up",
  "crit_dmg_up",
  "accuracy_up",
  "mp_regen",
  "dwarf_frenzy",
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
    if (attacker.pvpDuelRoomId || target.pvpDuelRoomId) {
      return false;
    }
    // Arena 3v3: checa Arena ANTES de partyId
    if (attacker.arenaRoomId || target.arenaRoomId) {
      return Boolean(attacker.arenaRoomId && attacker.arenaRoomId === target.arenaRoomId && attacker.arenaTeam === target.arenaTeam);
    }
    if (attacker.partyId && target.partyId && attacker.partyId === target.partyId) {
      return true;
    }
    return false;
  }

  _isPvpEnabledForPlayer(player) {
    if (!player) return false;
    if (player.mapId === "drakkar" && player.arenaRoomId) return true;
    if (String(player.mapId || "").startsWith("pvp_beauclair_") && player.pvpDuelRoomId) {
      const room = this.engine?.pvpRooms?.get?.(player.pvpDuelRoomId);
      return Boolean(room && room.status === "fighting");
    }
    return false;
  }

  _isEnemyPlayerTarget(attacker, other) {
    if (!attacker || !other || other.id === attacker.id || other.isDead || other.hp <= 0) return false;
    if (attacker.pvpDuelRoomId && other.pvpDuelRoomId && attacker.pvpDuelRoomId === other.pvpDuelRoomId) {
      const room = this.engine?.pvpRooms?.get?.(attacker.pvpDuelRoomId);
      return Boolean(
        room &&
        room.status === "fighting" &&
        String(attacker.mapId || "") === room.instanceMapId &&
        String(other.mapId || "") === room.instanceMapId
      );
    }
    return Boolean(
      attacker?.mapId === "drakkar" &&
      attacker?.arenaRoomId &&
      other.mapId === "drakkar" &&
      !this.isFriendlyTarget(attacker, other)
    );
  }

  /**
   * Executa qualquer habilidade (Slots 1 a 8 dos 23 heróis) de forma 100% autoritativa no servidor.
   */
  handlePlayerSkillCast(player, slot, targetData = {}) {
    if (!["number", "string"].includes(typeof slot)) {
      return { success: false, reason: "Slot inválido" };
    }
    const td = targetData && typeof targetData === "object" ? targetData : {};
    const tdX = Number(td.x);
    const tdY = Number(td.y);
    const hasValidCursor = Number.isFinite(tdX) && Number.isFinite(tdY);

    const slotNum = Number(slot);
    let skill = gameData.getSkill(player.heroId, slotNum);
    if (skill && player.heroId === "morkvarg" && player.transformedSprite === "morkvaglobisomen" && player.transformationExpiry > Date.now() && [2, 3, 4, 5].includes(slotNum)) {
      const wolfOverrides = {
        2: { name: "Mordida Dilacerante (Lobisomem)", damage_multiplier: Number(skill.damage_multiplier || 1.65) * 1.25, effect_type: "drain" },
        3: { name: "Uivo Aterrorizante (Lobisomem)", damage_multiplier: Number(skill.damage_multiplier || 1.2) * 1.2, effect_type: "mark", state_id: "mark" },
        4: { name: "Salto Feroz (Lobisomem)", damage_multiplier: Number(skill.damage_multiplier || 1.7) * 1.25, effect_type: "dash_stun", state_id: "stun" },
        5: { name: "Frenesi de Garras (Lobisomem)", damage_multiplier: Number(skill.damage_multiplier || 2.2) * 1.3, effect_type: "bleed", state_id: "bleed" }
      };
      skill = { ...skill, ...wolfOverrides[slotNum] };
    }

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

    // Bloqueia ataques ofensivos dentro de Zona Segura (exceto Arena drakkar ou habilidades de suporte puro)
    const effLower = String(skill.effect_type || "").toLowerCase();
    const isSlimeRooted = Boolean(player.slimeRootUntil && Date.now() < player.slimeRootUntil);
    const isMoveSkill = effLower === "dash" || effLower === "blink" || effLower === "multi_blink_crit"
      || String(skill.target_mode || "").toLowerCase() === "dash"
      || /dash|blink|investida|salto|teleporte/i.test(`${skill.name || ""} ${skill.animation_id || ""}`);
    if (isSlimeRooted && isMoveSkill) {
      return { success: false, reason: "Você está preso na gosma e não pode se mover!" };
    }
    const isFriendlySkill = PURE_SUPPORT_EFFECTS.has(effLower) || /medit/i.test(String(skill.name || ""));
    if (!isFriendlySkill && !player._inBaraoDuel && player.mapId !== "drakkar" && this.engine.mapManager?.isInSafeZone?.(player.mapId, player.x, player.y)) {
      return { success: false, reason: "🛡️ Combate bloqueado em Zona Segura." };
    }

    if (player._gaunterImmortalUntil && Date.now() < player._gaunterImmortalUntil && slotNum > 1) {
      return { success: false, reason: "A forma de Aparição bloqueia suas habilidades — use apenas ataque básico!" };
    }

    if (effLower === "meditate" && (Date.now() - Number(player.lastCombatTime || 0)) < 5000) {
      return { success: false, reason: "Você não pode meditar no calor do combate!" };
    }

    const check = player.canCastSkill(skill);
    if (!check.canCast) {
      return { success: false, reason: check.reason };
    }

    const stanceMods = typeof player.getStanceMods === "function" ? player.getStanceMods() : {};
    const isBasicAttack = (slotNum === 1);
    const nowCast = Date.now();
    player._lastAttackAt = nowCast;
    const isFreeChaosEcho = Boolean(player._chaosFreeCast);
    if (isFreeChaosEcho) player._chaosFreeCast = false;
    const roleCfg = getHeroEnergyRole(player.heroId);
    const slotPct = SLOT_ENERGY_PCT[slotNum] ?? 0.16;
    const isHealOrShieldSkill = HEAL_SHIELD_EFFECTS.has(String(skill.effect_type || "").toLowerCase());
    const roleCostMult = isHealOrShieldSkill ? roleCfg.healShieldCostMult : roleCfg.costMult;
    const baseCost = isBasicAttack ? 0 : Math.round((player.maxEnergy || 100) * slotPct * roleCostMult);
    const cost = isFreeChaosEcho ? 0 : Math.round(baseCost * (Number(stanceMods.costMult) || 1));
    if (!isBasicAttack && cost > 0 && player.energy < cost) {
      return { success: false, reason: "Energia insuficiente." };
    }
    player.energy = Math.max(0, player.energy - cost);
    if (!isBasicAttack && stanceMods.hpCostPctPerSkill && player.hp > 1) {
      player.hp = Math.max(1, Math.round(player.hp * (1 - Number(stanceMods.hpCostPctPerSkill))));
    }

    // Cálculo autoritativo de Cooldown com modificadores de Postura e Buffs
    let effectiveCd = Number(skill.cooldown_ms) || 1000;
    if (stanceMods.cdMult) effectiveCd *= Number(stanceMods.cdMult);
    if (!isBasicAttack && stanceMods.offCdMult && !PURE_SUPPORT_EFFECTS.has(skill.effect_type)) {
      effectiveCd *= Number(stanceMods.offCdMult);
    }
    if (stanceMods.mobilityCdMult && (MOBILITY_EFFECTS.has(skill.effect_type) || (skill.effect_type === "invulnerable" && skill.target_mode === "line"))) {
      effectiveCd *= Number(stanceMods.mobilityCdMult);
    }
    if (stanceMods.signCdMult && ["geralt", "eskel"].includes(player.heroId) && [2, 3, 4, 5, 7, 8].includes(slotNum)) {
      effectiveCd *= Number(stanceMods.signCdMult);
    }
    if (stanceMods.healCdMult && (String(skill.effect_type || "").includes("heal") || skill.effect_type === "cleanse_and_heal")) {
      effectiveCd *= Number(stanceMods.healCdMult);
    }
    if (stanceMods.triageLowHpDoubleHeal && (String(skill.effect_type || "").includes("heal") || skill.effect_type === "cleanse_and_heal")) {
      effectiveCd = Math.max(500, effectiveCd - 2000);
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
    if (player.cdrPct > 0 && player.cdrUntil > Date.now()) {
      effectiveCd *= (1 - Math.min(0.5, player.cdrPct / 100));
    }
    effectiveCd = Math.max(350, Math.round(effectiveCd));
    player.triggerCooldown(String(slotNum), effectiveCd);

    // Missão Sigrith: habilidade de buff, cura ou suporte de custo alto de energia (>= 25) próxima a Sigrith em Pomar Branco
    if (!isBasicAttack && baseCost >= 25 && player.mapId === "pomarbranco") {
      const effLow = String(skill.effect_type || "").toLowerCase();
      const tmLow = String(skill.target_mode || "").toLowerCase();
      const isSupportSkill = PURE_SUPPORT_EFFECTS.has(skill.effect_type)
        || ["self", "ally", "party", "area_ally"].includes(tmLow)
        || effLow.includes("heal") || effLow.includes("shield") || effLow.includes("buff")
        || effLow.includes("regen") || effLow.includes("cleanse");
      if (isSupportSkill) {
        const pomar = this.engine?.mapManager?.getMap("pomarbranco");
        const sigEv = (pomar?.events || []).find((e) => String(e.npcId || e.npc_id || e.id || "").toLowerCase().includes("sigrith"));
        const nearSigrith = !sigEv || Math.hypot(player.x - Number(sigEv.x || 0), player.y - Number(sigEv.y || 0)) <= 260;
        if (nearSigrith) {
          import("../db/client.js").then(async ({ db }) => {
            const up = await db.execute({
              sql: "UPDATE character_quests SET progress = 1, updated_at = CURRENT_TIMESTAMP WHERE character_id = ? AND quest_id = 'q_sigrith_poder' AND status = 'active' AND progress < 1 RETURNING quest_id",
              args: [player.id]
            });
            if (up.rows?.length) {
              this.engine?.io?.to(player.socketId).emit("quest_progress", { questId: "q_sigrith_poder", progress: 1, targetCount: 1 });
              this.engine?.io?.to(player.socketId).emit("system_event", { category: "system", text: "✨ Sigrith sentiu o seu poder mágico! Fale com ela para receber a Bola de Cristal." });
            }
          }).catch(() => {});
        }
      }
    }

    const events = [];
    // Desgaste suave de durabilidade da arma equipada ao atacar (25% de chance por uso; sem destruir o item)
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

    // Passivas de conjuração de Postura (Keira Lâmpada Mágica / Priscilla Canção do Lobo)
    if (!isBasicAttack) {
      if (stanceMods.postSkillDodgeMs) {
        player._postSkillDodgeUntil = nowCast + Number(stanceMods.postSkillDodgeMs);
      }
      if (stanceMods.signImbueMs && [2, 3, 4, 5, 8].includes(slotNum)) {
        player._eskelImbueUntil = nowCast + Number(stanceMods.signImbueMs);
        player._eskelImbueSlot = slotNum;
        if (stanceMods.signCdReduceSec) {
          for (const sIdx of ["2", "3", "4", "5", "8"]) {
            if (Number(sIdx) === slotNum) continue;
            const cEnd = player.cooldowns.get(sIdx);
            if (cEnd && cEnd > nowCast) player.cooldowns.set(sIdx, Math.max(nowCast, cEnd - Number(stanceMods.signCdReduceSec) * 1000));
          }
        }
      }
      if (stanceMods.musicalWaveHeal) {
        this.healAlliesInRadius(player, 220, Math.max(15, Math.round(player.maxHp * 0.06)), false, events);
      }
      if (stanceMods.bardAuraRegenAllies) {
        this.healAlliesInRadius(player, 220, Math.max(12, Math.round(player.maxHp * 0.05)), true, events);
      }
      if (stanceMods.overheat4Skills) {
        player._trissSkillSeq = (player._trissSkillSeq || 0) + 1;
        if (player._trissSkillSeq >= 4) {
          player._trissSkillSeq = 0;
          player._trissOverheatUntil = nowCast + 5000;
          player.recalculateStats();
          player.applyDot?.("burn", 3000, Math.max(5, Math.round(player.maxHp * 0.015)));
        }
      }
      if (stanceMods.stormEvery3Skills) {
        player._keiraCastSeq = (player._keiraCastSeq || 0) + 1;
        if (player._keiraCastSeq >= 3) {
          player._keiraCastSeq = 0;
          const nearM = this.findMonstersInRange(player, 240)[0];
          if (nearM) {
            nearM.takeDamage?.(Math.max(20, Math.round(player.magicAtk * 0.85)), player, true, "magic");
            nearM.applyCC?.("stun", 800);
          }
        }
      }
      if (stanceMods.chaosEchoEvery3Skills) {
        player._yenCastSeq = (player._yenCastSeq || 0) + 1;
        if (player._yenCastSeq >= 3) {
          player._yenCastSeq = 0;
          player._chaosFreeCast = true;
          const nearM = this.findMonstersInRange(player, 240)[0];
          if (nearM) {
            nearM.takeDamage?.(Math.max(20, Math.round(player.magicAtk * 0.75)), player, true, "magic", { armorPenPct: 1.0 });
          }
        }
      }
      if (stanceMods.owlSkillBarrage) {
        const nearM = this.findMonstersInRange(player, 240)[0];
        if (nearM) {
          nearM.takeDamage?.(Math.max(12, Math.round(player.magicAtk * 0.45)), player, true, "magic");
          nearM.applyCC?.("blind", 2500);
        }
      }
      if (stanceMods.illusionDecoyShield) {
        const curSh = player.buffs.get("shield");
        player.buffs.set("shield", { amount: Math.max(curSh?.amount || 0, Math.round(player.maxHp * 0.12)), expiresAt: nowCast + 4500 });
        player.buffs.set("invisibility", { expiresAt: nowCast + 1200 });
      }
      if (stanceMods.fableVeilInvis && (MOBILITY_EFFECTS.has(skill.effect_type) || skill.target_mode === "line")) {
        player.buffs.set("invisibility", { expiresAt: nowCast + 2000 });
      }
      if (stanceMods.castShieldPct) {
        const shAmt = Math.max(20, Math.round(player.maxHp * Number(stanceMods.castShieldPct)));
        const curSh = player.buffs.get("shield");
        const curAmt = (curSh && curSh.expiresAt > Date.now()) ? Number(curSh.amount || 0) : 0;
        const nextExp = Math.max(curSh?.expiresAt || 0, Date.now() + 3500);
        player.buffs.set("shield", {
          expiresAt: nextExp,
          amount: Math.max(curAmt, shAmt)
        });
        events.push({ type: "buff_applied", playerId: player.id, buffName: "shield", amount: Math.max(curAmt, shAmt) });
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
    const tonicRangeBonus = player.buffs.has("range_boost") ? Number(player.buffs.get("range_boost").bonusPx || 60) : 0;
    const rawSkillRange = Math.round((Number(skill.range) || 0) * rangeMult) + (Number(skill.range) > 0 ? tonicRangeBonus : 0);
    const baseSkillRange = Math.min(240, Math.max(65, rawSkillRange));

    let lockedTarget = null;
    if (td.targetId) {
      const candidate = this.engine.monsters.get(td.targetId);
      if (candidate && candidate.mapId === player.mapId && candidate.state !== "DEAD" && candidate.hp > 0 && !candidate.isUnstuckDisabled?.() && !candidate.isProtectedUdalryk && !candidate.isAlliedSummon && (!candidate.ownerPlayerId || candidate.ownerPlayerId === player.id)) {
        const distCand = Math.hypot(candidate.x - player.x, candidate.y - player.y);
        if (distCand <= baseSkillRange + 40) {
          lockedTarget = candidate;
        }
      } else if (this._isPvpEnabledForPlayer(player)) {
        for (const pCand of this.engine.players.values()) {
          if (String(pCand.id) === String(td.targetId) && this._isEnemyPlayerTarget(player, pCand)) {
            if (Math.hypot(pCand.x - player.x, pCand.y - player.y) <= baseSkillRange + 40) {
              lockedTarget = pCand;
            }
            break;
          }
        }
      }
    }

    // Auto-mira inteligente: se não houver alvo travado, seleciona o inimigo válido mais próximo na direção/cursor/alcance
    if (!lockedTarget && !PURE_SUPPORT_EFFECTS.has(skill.effect_type)) {
      const searchRange = Math.max(baseSkillRange + 40, 140);
      const facingAngle = this.facingToAngle(
        (td.facing && ["up", "down", "left", "right"].includes(td.facing)) ? td.facing : player.facing
      );
      const hasCursor = hasValidCursor;
      let bestMon = null;
      let bestScore = Infinity;

      const scoreCandidate = (cand) => {
        const dPlayer = Math.hypot(cand.x - player.x, cand.y - player.y);
        if (dPlayer > searchRange) return;
        let score = dPlayer;
        if (hasCursor) {
          const dCursor = Math.hypot(cand.x - tdX, cand.y - tdY);
          score = dCursor * 0.7 + dPlayer * 0.3;
        } else {
          const ang = Math.atan2(cand.y - player.y, cand.x - player.x);
          let diff = Math.abs(ang - facingAngle);
          if (diff > Math.PI) diff = Math.PI * 2 - diff;
          score = dPlayer + (diff <= Math.PI * 0.45 ? 0 : 180);
        }
        if (score < bestScore) {
          bestScore = score;
          bestMon = cand;
        }
      };

      for (const mon of this.engine.monsters.values()) {
        if (mon.mapId !== player.mapId || mon.state === "DEAD" || mon.hp <= 0 || mon.isUnstuckDisabled?.()) continue;
        if (mon.ownerPlayerId && mon.ownerPlayerId !== player.id) continue;
        scoreCandidate(mon);
      }
      if (this._isPvpEnabledForPlayer(player)) {
        for (const other of this.engine.players.values()) {
          if (this._isEnemyPlayerTarget(player, other)) scoreCandidate(other);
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
      resolvedTargetId = lockedTarget.instanceId ?? lockedTarget.id;
    } else {
      if (td.facing && ["up", "down", "left", "right"].includes(td.facing)) {
        player.facing = td.facing;
      }
      if (skill.target_mode === "area_target" && hasValidCursor) {
        const dx = tdX - player.x;
        const dy = tdY - player.y;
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
    const targetMode = Number(skill.slot) === 1 ? "single" : (skill.target_mode || "nearest");
    const baseDur = Number(skill.duration_ms) || 3000;
    const buffDur = Math.round(baseDur * (Number(stanceMods.buffDurationMult) || 1.0));

    // Caso especial Ciri Slot 7 / Syanna Slot 3 / Vlodimir Slot 7 quando em "self" ou "line"
    const isLineInvulnDash = (eff === "invulnerable" && targetMode === "line");

    // 4. Habilidades Puramente de Suporte / Cura / Buff / Escudo / Utilitárias
    if ((PURE_SUPPORT_EFFECTS.has(eff) && skill.id !== "ciri_4") || (eff === "invulnerable" && !isLineInvulnDash)) {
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
          if (eff === "cleanse_and_shield" || skill.id === "eskel_4") player.cleanseDebuffs();
          if ((eff === "shield_cc_immune" || skill.id === "eskel_4") && skill.id !== "letho_4") {
            const ccDur = skill.id === "eskel_4" ? 4500 : effectiveDur;
            player.buffs.set("cc_immune", { expiresAt: Date.now() + ccDur });
          }
          if (skill.id === "letho_4") {
            player.buffs.set("quen_reflect", { expiresAt: Date.now() + effectiveDur });
            events.push({ type: "buff_applied", playerId: player.id, buffName: "quen_reflect", durationMs: effectiveDur });
          }
          player.buffs.set("shield", {
            expiresAt: Date.now() + effectiveDur,
            amount: shieldAmt,
            explodeOnBreak: skill.id === "geralt_4",
            explodeDmg: Math.max(45, Math.round(shieldAmt * 0.90)),
            explodeRadius: 95
          });
          events.push({ type: "buff_applied", playerId: player.id, buffName: "shield", amount: shieldAmt, durationMs: effectiveDur });
          if (isKeiraDome) {
            events.push({ type: "keira_dome", playerId: player.id, x: player.x, y: player.y, radius: allyRadius, durationMs: effectiveDur });
          }
          if (allyRadius > 0) {
            this.shieldAlliesInRadius(player, allyRadius, Math.round(shieldAmt * 0.85), effectiveDur, eff === "cleanse_and_shield", events);
          }
          if (skill.id === "priscilla_6") {
            const nowCd = Date.now();
            for (const [sKey, expAt] of player.cooldowns.entries()) {
              if (expAt > nowCd && String(sKey) !== "6") {
                player.cooldowns.set(sKey, nowCd + Math.round((expAt - nowCd) * 0.85));
              }
            }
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
          player.buffs.set("parry", {
            expiresAt: Date.now() + buffDur,
            oneHitNegate: skill.id === "regis_3",
            vampHealRatio: skill.id === "regis_3" ? 0.50 : 0
          });
          events.push({ type: "buff_applied", playerId: player.id, buffName: "parry" });
          break;
        }

        case "invulnerable": {
          player.buffs.set("invulnerable", { expiresAt: Date.now() + buffDur });
          events.push({ type: "buff_applied", playerId: player.id, buffName: "invulnerable" });
          break;
        }

        case "undying": {
          const undyingDur = skill.id === "olgierd_7" ? 4500 : buffDur;
          player.buffs.set("undying", { expiresAt: Date.now() + undyingDur });
          player.buffs.set("death_prevention", { expiresAt: Date.now() + undyingDur });
          if (skill.id === "olgierd_7") {
            player.buffs.set("def_up", { expiresAt: Date.now() + undyingDur });
            events.push({ type: "buff_applied", playerId: player.id, buffName: "def_up", durationMs: undyingDur });
          } else {
            player.buffs.set("atk_buff", { expiresAt: Date.now() + undyingDur });
          }
          events.push({ type: "buff_applied", playerId: player.id, buffName: "undying", durationMs: undyingDur });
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
          let healAmt = supportPower;
          if (skill.id === "shani_6") {
            let hasLowAlly = player.hp < player.maxHp * 0.40;
            if (!hasLowAlly) {
              const r6 = Math.min(220, Math.max(140, Number(skill.radius) || baseSkillRange));
              for (const ally of this.engine.players.values()) {
                if (ally.id !== player.id && ally.mapId === player.mapId && ally.hp > 0 && !ally.isDead && this.isFriendlyTarget(player, ally)) {
                  if (Math.hypot(ally.x - player.x, ally.y - player.y) <= r6 && ally.hp < ally.maxHp * 0.40) {
                    hasLowAlly = true;
                    break;
                  }
                }
              }
            }
            if (hasLowAlly) healAmt = Math.round(healAmt * 2);
          }
          const shouldCleanse = ["cleanse_and_heal", "cleanse_heal_aoe", "mass_heal_immunity"].includes(eff);
          if (shouldCleanse) player.cleanseDebuffs();
          if (eff === "heal_buff") {
            player.buffs.set("iron_skin", { expiresAt: Date.now() + buffDur });
          }
          if (eff === "mass_heal_immunity") {
            player.buffs.set("cc_immune", { expiresAt: Date.now() + buffDur });
            player.buffs.set("shield", { expiresAt: Date.now() + buffDur, amount: Math.round(healAmt * 0.5) });
          }
          const applyRegen = skill.id === "triss_6" || skill.buff_key === "regen";
          const regenHpPerSec = applyRegen ? Math.max(12, Math.round((healAmt * 0.65) / Math.max(2, buffDur / 1000))) : 0;
          if (applyRegen) {
            player.buffs.set("regen", { expiresAt: Date.now() + buffDur, hpPerSec: regenHpPerSec });
            events.push({ type: "buff_applied", playerId: player.id, buffName: "regen", durationMs: buffDur });
          }
          if (skill.id === "triss_6") {
            const emberShield = Math.max(35, Math.round(healAmt * 0.45));
            player.buffs.set("shield", { expiresAt: Date.now() + 4500, amount: emberShield });
            events.push({ type: "buff_applied", playerId: player.id, buffName: "shield", amount: emberShield, durationMs: 4500 });
          }
          player.heal(healAmt);
          this.engine?.onGaunterPlayerHeal?.(player);
          events.push({ type: "heal", playerId: player.id, amount: healAmt });

          const radius = Math.min(180, Math.max(140, Number(skill.radius) || baseSkillRange));
          this.healAlliesInRadius(player, radius, Math.round(healAmt * 0.85), false, events, {
            cleanse: shouldCleanse,
            ccImmuneMs: eff === "mass_heal_immunity" ? buffDur : 0,
            regenMs: applyRegen ? buffDur : 0,
            regenHpPerSec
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
          this.engine?.onGaunterPlayerHeal?.(player);
          player.buffs.set("atk_buff", { expiresAt: Date.now() + buffDur });
          events.push({ type: "heal", playerId: player.id, amount: supportPower });
          events.push({ type: "buff_applied", playerId: player.id, buffName: "atk_buff" });
          break;
        }

        case "heal_and_cc_immune": {
          player.cleanseDebuffs();
          player.heal(supportPower);
          this.engine?.onGaunterPlayerHeal?.(player);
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
          this.engine?.onGaunterPlayerHeal?.(player);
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
          if (skill.id === "vlodimir_6") {
            player.cdrPct = 20;
            player.cdrUntil = Date.now() + buffDur;
          }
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

        case "buff":
        case "def_up":
        case "evasion_up":
        case "crit_dmg_up":
        case "accuracy_up":
        case "mp_regen":
        case "dwarf_frenzy": {
          const bKey = skill.buff_key || (eff !== "buff" ? eff : "atk_buff");
          player.applyCC(bKey, buffDur);
          if (skill.id === "dijkstra_6") {
            player.nextSkillBonusPct = 50;
            player.nextSkillBonusUntil = Date.now() + buffDur;
          }
          events.push({ type: "buff_applied", playerId: player.id, buffName: bKey });
          break;
        }
        case "bodyguard_pact": {
          let linkedAlly = null;
          let bestDist = Math.max(120, Number(skill.range) || 200);
          for (const ally of this.engine.players.values()) {
            if (ally.id !== player.id && ally.mapId === player.mapId && ally.hp > 0 && !ally.isDead && this.isFriendlyTarget(player, ally)) {
              const d = Math.hypot(ally.x - player.x, ally.y - player.y);
              if (d <= bestDist) {
                bestDist = d;
                linkedAlly = ally;
              }
            }
          }
          if (linkedAlly) {
            player.damageShareTargetId = linkedAlly.id;
            player.damageShareUntil = Date.now() + buffDur;
            linkedAlly.applyCC("shield", buffDur);
            events.push({ type: "buff_applied", playerId: linkedAlly.id, buffName: "shield" });
          }
          player.applyCC("shield", buffDur);
          events.push({ type: "buff_applied", playerId: player.id, buffName: "bodyguard_pact" });
          break;
        }
        case "spectral_form": {
          player.applyCC("invisibility", buffDur);
          player.applyCC("mp_regen", buffDur);
          player.intangibleUntil = Date.now() + 3000;
          events.push({ type: "buff_applied", playerId: player.id, buffName: "invisibility" });
          break;
        }
        case "summon_ally": {
          const isOwl = skill.id === "filippa_5";
          const tpl = isOwl ? "coruja_arcana" : "aparicao";
          const sName = isOwl ? "Coruja Arcana" : "Aparição Aliada";
          this.engine?.spawnTemporaryAllySummon?.(player, {
            templateId: tpl,
            spriteKey: isOwl ? "coruja_arcana" : "aparicao",
            allyRole: isOwl ? "coruja_arcana" : "ally_summon",
            name: sName,
            durationSec: 25
          });
          if (isOwl) {
            player.applyCC("int_up", 25000);
          }
          events.push({ type: "buff_applied", playerId: player.id, buffName: sName });
          break;
        }

        case "teleport": {
          let destX = hasValidCursor ? tdX : impactX;
          let destY = hasValidCursor ? tdY : impactY;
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

      if (eff === "fear" || skill.state_id === "fear") {
      player.aggroIsolationUntil = Date.now() + 7000;
      if (player.socketId) {
        this.engine?.io?.to(player.socketId).emit("system_event", {
          category: "combat",
          text: "👁️ Intimidação: nenhum outro inimigo entrará na luta por 7s!"
        });
      }
    }
    if (skill.id === "lambert_5" || skill.id === "geralt_5" || skill.id === "filippa_3") {
      const zRad = Number(skill.radius) || 105;
      const zDur = Number(skill.duration_ms) || (skill.id === "geralt_5" ? 4000 : (skill.id === "filippa_3" ? 2500 : 9000));
      const zx = Math.round(impactX);
      const zy = Math.round(impactY);
      this.engine?.spawnGroundZone?.({
        type: "yrden",
        mapId: player.mapId,
        x: zx,
        y: zy,
        radius: zRad,
        durationMs: zDur,
        ownerId: player.id
      });
      events.push({ type: "ground_zone_spawn", zoneType: "yrden", x: zx, y: zy, radius: zRad, durationMs: zDur });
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
        if (ally.id !== player.id && ally.mapId === player.mapId && ally.hp > 0 && !ally.isDead && this.isFriendlyTarget(player, ally)) {
          if (Math.hypot(ally.x - player.x, ally.y - player.y) <= 240) {
            ally.buffs.set("party_def_buff", { expiresAt: Date.now() + buffDur });
            events.push({ type: "buff_applied", playerId: ally.id, buffName: "party_def_buff" });
          }
        }
      }
    }
    if (skill.id === "zoltan_2" || skill.id === "zoltan_3") {
      player._zoltanDefenseFuryUntil = Date.now() + 10000;
    }
    if (skill.id === "zoltan_6" && player._zoltanDefenseFuryUntil > Date.now()) {
      player._zoltanFrenzyBonusUntil = Date.now() + 8000;
    }
    if (skill.id === "ciri_5") {
      player.buffs.set("evasion_up", { expiresAt: Date.now() + 2000, bonusPct: 20 });
      events.push({ type: "buff_applied", playerId: player.id, buffName: "evasion_up", durationMs: 2000 });
    }
    if (skill.id === "keira_2") {
      const kShield = Math.max(40, Math.round((player.magicAtk || 0) * 0.90 + 45));
      player.buffs.set("shield", { expiresAt: Date.now() + 4000, amount: kShield });
      events.push({ type: "buff_applied", playerId: player.id, buffName: "shield", amount: kShield, durationMs: 4000 });
    }
    if (skill.id === "eskel_5") {
      const allyDrDur = Number(skill.duration_ms) || 5000;
      const allyDrRad = Number(skill.radius) || 120;
      player.buffs.set("damage_reduction", { expiresAt: Date.now() + allyDrDur, drMult: 0.85 });
      events.push({ type: "buff_applied", playerId: player.id, buffName: "damage_reduction", durationMs: allyDrDur });
      for (const ally of this.engine.players.values()) {
        if (ally.id !== player.id && ally.mapId === player.mapId && ally.hp > 0 && !ally.isDead && this.isFriendlyTarget(player, ally)) {
          if (Math.hypot(ally.x - player.x, ally.y - player.y) <= allyDrRad) {
            ally.buffs.set("damage_reduction", { expiresAt: Date.now() + allyDrDur, drMult: 0.85 });
            events.push({ type: "buff_applied", playerId: ally.id, buffName: "damage_reduction", durationMs: allyDrDur });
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
    } else if ((eff === "multi_blink_crit" || skill.id === "ciri_4") && targets.length > 0) {
      movedPlayer = this.movePlayerSafely(player, targets[0].x - Math.cos(aimAngle) * 24, targets[0].y - Math.sin(aimAngle) * 24, events);
    }

    // Se se moveu para cima de novos inimigos num dash/salto, inclui inimigos no ponto final também
    if (movedPlayer && (["dash", "dash_stun", "dash_shield", "leap_slow", "blink", "multi_blink_crit"].includes(eff) || skill.id === "ciri_4")) {
      const arrivalTargets = this.findMonstersInRange(player, Math.max(95, Number(skill.radius) || 95));
      for (const m of arrivalTargets) {
        if (!targets.includes(m)) targets.push(m);
      }
    }

    // Keira S7 (-4s CD se inimigo < 80px), Triss S7 (-50% CD Escudo se >= 2 alvos/Boss), Yennefer S8 (zera CD S4)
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

    // 5.4 Cura híbrida acoplada em habilidades de dano+cura (Dandelion 6 / Priscilla 5)
    if (eff === "heal_and_aoe_damage") {
      const healVal = this.computeSupportPower(skill, player, stanceMods);
      player.heal(healVal);
      this.engine?.onGaunterPlayerHeal?.(player);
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

      if (totalDamageDealt > 0 && player.buffs.has("ekimmu_hit_cd")) {
        const ek = player.buffs.get("ekimmu_hit_cd");
        player.energy = Math.min(player.maxEnergy, player.energy + (ek.energyOnHit || 12));
        for (const [sl, exp] of player.cooldowns.entries()) {
          player.cooldowns.set(sl, Math.max(Date.now(), exp - (ek.cdReduceMs || 2000)));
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
      const heroAtCast = player.heroId;
      for (let tickIdx = 1; tickIdx <= 2; tickIdx++) {
        setTimeout(() => {
          try {
            if (!player || player.isDead || player.mapId !== mapAtCast || player.heroId !== heroAtCast || !this.engine.players.has(player.socketId)) return;
            if (!player._inBaraoDuel && mapAtCast !== "drakkar" && this.engine.mapManager?.isInSafeZone?.(mapAtCast, player.x, player.y)) return;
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

    // 5.7 Sustentação Vampírica / Roubo de Vida Pós-Dano + Transfusão Sanguínea (Régis S7)
    if (totalDamageDealt > 0) {
      if (eff === "blood_transfusion") {
        const allies = Array.from(this.engine.players.values()).filter(
          (a) => a.mapId === player.mapId && a.hp > 0 && !a.isDead && this.isFriendlyTarget(player, a) && Math.hypot(a.x - player.x, a.y - player.y) <= 240
        );
        allies.sort((a, b) => (a.hp / Math.max(1, a.maxHp)) - (b.hp / Math.max(1, b.maxHp)));
        const lowestAlly = allies[0] || player;
        const transHeal = Math.max(10, Math.round(totalDamageDealt * 0.80));
        lowestAlly.heal(transHeal);
        this.engine?.onGaunterPlayerHeal?.(lowestAlly);
        events.push({ type: "heal", playerId: lowestAlly.id, amount: transHeal });
      }
      let lifestealRatio = Number(stanceMods.lifestealPct) || 0;
      if (player.buffs.has("lifesteal_buff")) lifestealRatio += 0.25;
      if (player.buffs.has("transformation")) {
        if (player.heroId === "morkvarg") lifestealRatio += 0.15;
        else if (player.heroId === "dettlaff") lifestealRatio += 0.20;
      }
      if (eff === "drain") {
        const yenneferFullDrain = skill.id === "yennefer_7" && (player.hp < player.maxHp * 0.45 || targets.some(t => t.ccEffects?.size > 0));
        const dettlaffRatio = (skill.id === "dettlaff_5" || skill.id === "dettlaff_8")
          ? 0.40
          : ((skill.id === "morkvarg_3" || skill.id === "morkvarg_5") ? 0.30 : (skill.id === "dettlaff_6" ? 0.60 : 0.45));
        lifestealRatio = Math.max(lifestealRatio, yenneferFullDrain ? 1.0 : dettlaffRatio);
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

    // 5.8 Recuo Tático Pós-Disparo (Dandelion 4, Lambert 3, Shani 4, Dijkstra 6)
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

    if (eff === "fear" || skill.state_id === "fear") {
      player.aggroIsolationUntil = Date.now() + 7000;
      if (player.socketId) {
        this.engine?.io?.to(player.socketId).emit("system_event", {
          category: "combat",
          text: "👁️ Intimidação: nenhum outro inimigo entrará na luta por 7s!"
        });
      }
    }
    if (skill.id === "lambert_5" || skill.id === "geralt_5" || skill.id === "filippa_3") {
      const zRad = Number(skill.radius) || 105;
      const zDur = Number(skill.duration_ms) || (skill.id === "geralt_5" ? 4000 : (skill.id === "filippa_3" ? 2500 : 9000));
      const zx = Math.round(impactX);
      const zy = Math.round(impactY);
      this.engine?.spawnGroundZone?.({
        type: "yrden",
        mapId: player.mapId,
        x: zx,
        y: zy,
        radius: zRad,
        durationMs: zDur,
        ownerId: player.id
      });
      events.push({ type: "ground_zone_spawn", zoneType: "yrden", x: zx, y: zy, radius: zRad, durationMs: zDur });
    }

    this.applyCustomStateIfAny(skill, player, events);
    return this.buildSkillResult(skill, effectiveCd, impactX, impactY, aimAngle, player, resolvedTargetId, events, fromX, fromY, movedPlayer);
  }

  dealSkillDamageToMonster(player, mon, skill, stanceMods, events, opts = {}) {
    const eff = skill.effect_type || "damage";
    const hitScale = opts.hitScale ?? 1.0;
    const applySecondary = opts.applySecondary !== false;
    const targetCount = opts.targetCount || 1;
    const isPvpPlayer = Boolean(mon && mon.socketId !== undefined && this._isEnemyPlayerTarget(player, mon));

    if (isPvpPlayer) {
      if (this.isFriendlyTarget(player, mon)) return 0;
      const isMagic = Boolean(skill.is_magic || /mat|magic/i.test(String(skill.formula || "")));
      const baseDmg = this.evaluateFormula(skill.formula, player, mon) * hitScale;
      const dmg = Math.max(1, Math.round(baseDmg * (Number(stanceMods?.dmgMult) || 1) * 0.55));
      const pvpRes = mon.takeDamage(dmg, isMagic, { attacker: player });
      const dealt = Number(pvpRes?.damageTaken || 0);
      events.push({
        type: "combat_hit",
        targetId: mon.id,
        targetType: "player",
        damage: dealt,
        isDead: Boolean(pvpRes?.isDead || mon.hp <= 0),
        x: mon.x,
        y: mon.y,
        effect: eff
      });
      if (dealt > 0 && player.pvpDuelRoomId && mon.pvpDuelRoomId === player.pvpDuelRoomId) {
        this.engine.onPvpDuelHit?.(player, mon, dealt);
      }
      if (dealt > 0 && player._arenaMods?.lifestealPct > 0) {
        player.heal(Math.max(1, Math.round(dealt * (player._arenaMods.lifestealPct / 100))));
      }
      if (pvpRes?.isDead || mon.hp <= 0) {
        if (mon.pvpDuelRoomId) {
          this.engine.finishPvpDuel?.(mon.pvpDuelRoomId, player.id, "ko");
        } else {
          this.engine.arenaManager?.onPlayerKilledInArena?.(mon, player.arenaTeam);
          this.engine.handlePlayerDeath?.(mon);
        }
      }
      return dealt;
    }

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

    const arenaCritAdd = Math.min(0.50, Number(player._arenaMods?.critPct || 0) / 100);
    const monCritResPct = Number(mon.critResistance || mon.template?.crit_resistance || 0);
    const monCritImmune = monCritResPct >= 100 || (Array.isArray(mon.specialBehaviors?.immunities) && mon.specialBehaviors.immunities.includes("crit"));
    const isBasic = Number(skill?.slot || skill?.slot_index || 0) === 1;
    const blockCritByStance = Boolean(stanceMods.noCrit || (isBasic && stanceMods.noBasicCrit));
    if (skill.id === "syanna_7" || (stanceMods.rogueLowBlow && mon.ccEffects?.size > 0)) forceCrit = true;
    const isCrit = !blockCritByStance && !monCritImmune && (forceCrit || this.rollCritical(player, extraCrit + arenaCritAdd, mon));

    // Cegueira no jogador (50% de chance de errar ataque por 20s)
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
      // Ponderação de fórmulas híbridas (ATK + MATK ambos >= 1.8x): evita escalonamento dobrado no Lv 99
      const fStr = skill.formula;
      const isHeavyHybrid = /a\.atk\s*\*\s*(?:[2-9]|1\.[89])/.test(fStr) && /a\.mat\s*\*\s*(?:[2-9]|1\.[89])/.test(fStr);
      const zeroDefMon = { ...mon, defense: 0, def: 0, magicDef: 0, mdef: 0, mdf: 0 };
      if (isHeavyHybrid) {
        const pAtk = Number(player.physAtk || player.attack || 10);
        const mAtk = Number(player.magicAtk || 10);
        const weightedAttacker = {
          ...player,
          physAtk: pAtk >= mAtk ? pAtk : Math.round(pAtk * 0.55),
          attack: pAtk >= mAtk ? pAtk : Math.round(pAtk * 0.55),
          magicAtk: mAtk > pAtk ? mAtk : Math.round(mAtk * 0.55)
        };
        rawDmg = this.evaluateFormula(fStr, weightedAttacker, zeroDefMon);
      } else {
        rawDmg = this.evaluateFormula(fStr, player, zeroDefMon);
      }
    } else {
      rawDmg = Math.round(player.attack * (Number(skill.damage_multiplier) || 1.2));
    }
    if (!rawDmg || rawDmg <= 0) {
      rawDmg = Math.max(14, Math.round((player.attack || 25) * 1.15 + (player.magicAtk || 0) * 0.35));
    }
    const baseSkillDmg = Math.max(1, rawDmg);

    rawDmg *= hitScale;

    // Escalonamento de Diferença de Nível:
    // Se monstro > jogador: -4% dano por nível acima (até -40%)
    // Se jogador >= monstro: até +5% por nível acima (teto 2.5x)
    const monLvl = Number(mon.level || mon.template?.level || 1);
    const plyLvl = Number(player.level || 1);
    const lvlMult = monLvl > plyLvl
      ? (1 - Math.min(10, monLvl - plyLvl) * 0.04)
      : Math.min(2.5, 1 + (plyLvl - monLvl) * 0.05);
    rawDmg *= lvlMult;

    // Multiplicadores de Postura Exclusiva
    const isMagic = MAGIC_HEROES.has(player.heroId) ||
      ["Fire", "Thunder", "Ice", "Holy", "Magic", "Laser", "Meteor", "Darkness", "Curse", "Sonic", "song", "arcane", "lightning"].some(k => String(skill.animation_id || "").includes(k));

    if (stanceMods.dmgMult) rawDmg *= Number(stanceMods.dmgMult);
    if (isMagic && stanceMods.magicDmgMult) rawDmg *= Number(stanceMods.magicDmgMult);
    if (isMagic && player.heroId === "filippa" && (mon.ccEffects?.has("root") || mon.ccEffects?.has("burn") || mon.dotEffects?.has("burn"))) {
      rawDmg *= 1.12;
    }
    if (["aoe_enemies", "area_target"].includes(skill.target_mode) && stanceMods.aoeDmgMult) {
      rawDmg *= Number(stanceMods.aoeDmgMult);
    }
    if (targetCount === 1 && stanceMods.singleTargetDmgMult) {
      rawDmg *= Number(stanceMods.singleTargetDmgMult);
    }
    if ((mon.isBoss || mon.template?.is_boss) && stanceMods.bossDmgMult) {
      rawDmg *= Number(stanceMods.bossDmgMult);
    }
    if (stanceMods.vsDebuffedDmgMult && ((mon.ccEffects?.size || 0) > 0 || (mon.dotEffects?.size || 0) > 0)) {
      rawDmg *= Number(stanceMods.vsDebuffedDmgMult);
    }
    if (stanceMods.vsCcDmgMult && (mon.ccEffects?.size || 0) > 0) {
      rawDmg *= Number(stanceMods.vsCcDmgMult);
    }
    if (stanceMods.vsMarkedDmgMult && mon.ccEffects?.has?.("mark")) {
      rawDmg *= Number(stanceMods.vsMarkedDmgMult);
    }
    if (stanceMods.isolatedDmgMult && (targetCount === 1 || mon.isBoss || mon.template?.is_boss)) {
      rawDmg *= Number(stanceMods.isolatedDmgMult);
    }
    if (stanceMods.smallerEnemyDmgMult && !mon.isBoss && !mon.template?.is_boss && mon.maxHp <= player.maxHp) {
      rawDmg *= Number(stanceMods.smallerEnemyDmgMult);
    }
    if (stanceMods.vsBlindDmgMult && mon.ccEffects?.has?.("blind")) {
      rawDmg *= Number(stanceMods.vsBlindDmgMult);
    }
    if (stanceMods.vsSilencedDmgMult && mon.ccEffects?.has?.("silence")) {
      rawDmg *= Number(stanceMods.vsSilencedDmgMult);
    }
    if (stanceMods.vsFearDmgMult && mon.ccEffects?.has?.("fear")) {
      rawDmg *= Number(stanceMods.vsFearDmgMult);
    }
    if (stanceMods.meleePenaltyDistPx && Math.hypot(mon.x - player.x, mon.y - player.y) < Number(stanceMods.meleePenaltyDistPx)) {
      rawDmg *= Number(stanceMods.meleePenaltyDmgMult || 0.75);
    }
    if (stanceMods.duelBlaviken) {
      if (player._duelMarkedTargetId !== mon.instanceId) {
        player._duelMarkedTargetId = mon.instanceId;
        player._duelStacks = 1;
      } else {
        player._duelStacks = Math.min(5, (player._duelStacks || 0) + 1);
      }
      rawDmg *= (1 + player._duelStacks * 0.05);
    }
    if (stanceMods.beastExecuteBelow50 && mon.maxHp > 0 && (mon.hp / mon.maxHp) < 0.50) {
      rawDmg *= 1.35;
    }
    if (stanceMods.executeBelow40Mult && mon.maxHp > 0 && (mon.hp / mon.maxHp) < 0.40) {
      rawDmg *= Number(stanceMods.executeBelow40Mult);
    }
    if (stanceMods.missingHpScaleMax) {
      const missingPct = Math.max(0, 1 - (player.hp / Math.max(1, player.maxHp)));
      rawDmg *= (1 + missingPct * Number(stanceMods.missingHpScaleMax));
    }
    if (eff === "decoy_explosion" && stanceMods.cloneDmgMult) {
      rawDmg *= Number(stanceMods.cloneDmgMult);
    }
    if (player.heroId === "syanna" && typeof player.getActiveDebuffCount === "function") {
      const debCnt = player.getActiveDebuffCount();
      if (debCnt > 0) rawDmg *= (1 + Math.min(0.45, debCnt * 0.15));
    }
    if (player.heroId === "vlodimir" && player._vlodimirVengeanceStacks > 0 && player._vlodimirVengeanceUntil > Date.now()) {
      rawDmg *= (1 + 0.20 * Math.min(2, player._vlodimirVengeanceStacks));
    }
    if (player.nextSkillBonusPct > 0 && player.nextSkillBonusUntil > Date.now() && Number(skill.slot) !== 1 && skill.id !== "dijkstra_6") {
      rawDmg *= (1 + player.nextSkillBonusPct / 100);
      if (opts._isLastTarget !== false) {
        player.nextSkillBonusPct = 0;
        player.nextSkillBonusUntil = 0;
      }
    }
    if ((eff === "summon_minions" || skill.id === "dijkstra_5") && stanceMods.trapMinionDmgMult) {
      rawDmg *= Number(stanceMods.trapMinionDmgMult);
    }

    // Multiplicadores Especiais por Efeito e Condicionais das 184 Skills
    const isBossTarget = Boolean(mon.isBoss || mon.template?.is_boss);
    if (eff === "giant_slayer" && isBossTarget) {
      // Teto anti-exploit contra Mini-Boss/Boss: limita o bônus % de HP máximo a no máximo 5.5x o ATK do jogador antes da mitigação normal
      const giantCap = Math.max(500, Math.round((player.attack || 100) * 5.5));
      rawDmg = Math.min(rawDmg * 1.50, giantCap);
    }
    if (eff === "execute" && (mon.hp / Math.max(1, mon.maxHp)) <= 0.35) {
      // Trava anti-exploit: nunca executa Boss/Mini-Boss instantaneamente; converte em bônus multiplicador alto
      rawDmg *= (isBossTarget ? 1.85 : 1.60);
    }
    if (eff === "bleed_amp" && (mon.ccEffects.has("bleed") || player.hp < player.maxHp * 0.50)) rawDmg *= 1.50;
    if (skill.id === "shani_3" && (mon.ccEffects.has("poison") || mon.dotEffects.has("poison"))) rawDmg *= 1.35;
    if (skill.id === "shani_7" && (mon.ccEffects.has("poison") || mon.dotEffects.has("poison"))) {
      rawDmg *= 1.50;
      if (opts._isLastTarget !== false) {
        mon.ccEffects.delete("poison");
        mon.dotEffects.delete("poison");
      }
    }
    if (eff === "crit_bonus_poisoned") {
      const debCnt = Math.min(3, mon.ccEffects.size);
      if (debCnt > 0) rawDmg *= (1 + debCnt * 0.15);
    }
    if (eff === "detonate_traps" && (mon.ccEffects.has("root") || mon.ccEffects.has("slow") || mon.ccEffects.has("burn") || mon.ccEffects.has("poison") || mon.dotEffects?.has?.("burn") || mon.dotEffects?.has?.("poison"))) {
      rawDmg *= 1.50;
    }
    if (eff === "blood_transfusion" && (mon.ccEffects.has("bleed") || !isBossTarget)) rawDmg *= 1.45;
    if (skill.id === "cerys_8" && (Date.now() - Number(player._cerysLastBlockAt || 0)) <= 5000) {
      rawDmg *= 1.25;
    }
    if (skill.id === "fringilla_6") {
      const fDebCnt = Math.min(4, (mon.ccEffects?.size || 0) + (mon.dotEffects?.size || 0));
      if (fDebCnt > 0) rawDmg *= (1 + fDebCnt * 0.25);
    }
    if (skill.id === "hjalmar_4" || skill.id === "hjalmar_5") {
      const missingHpRatio = Math.max(0, 1 - (player.hp / Math.max(1, player.maxHp)));
      rawDmg *= (1 + missingHpRatio * 0.65);
    }
    if (["dijkstra_2", "dijkstra_4", "dijkstra_7", "dijkstra_8"].includes(skill.id)) {
      const hasMonBuff = (mon.buffs?.size || 0) > 0;
      const highHp = (mon.hp / Math.max(1, mon.maxHp)) > 0.75;
      const twoPlusDebuffs = ((mon.ccEffects?.size || 0) + (mon.dotEffects?.size || 0)) >= 2;
      rawDmg *= (hasMonBuff || highHp || twoPlusDebuffs) ? 1.70 : 0.75;
    }
    if (player.heroId === "zoltan" && player._zoltanFrenzyBonusUntil > Date.now()) {
      rawDmg *= 1.15;
    }
    if (skill.id === "cerys_7" && isBossTarget) rawDmg *= 1.35;
    if (skill.id === "ciri_3" && player.moveSpeed > Number(mon.moveSpeed || mon.template?.move_speed || 100)) rawDmg *= 1.25;
    if (skill.id === "ciri_7" && player.hp < player.maxHp * 0.40) rawDmg *= 2.0;
    if ((skill.id === "dettlaff_5" || skill.id === "dettlaff_8") && (mon.ccEffects.has("bleed") || mon.dotEffects?.has?.("bleed"))) {
      rawDmg *= 1.35;
    }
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

    // Maestria Pós-Última Skill (slots >= 2)
    if (Number(skill?.slot || 1) >= 2 && Number(player.skillMasteryPct || 0) > 0) {
      rawDmg *= (1 + Number(player.skillMasteryPct) / 100);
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
      let targetCritRes = (mon.critResistance || mon.template?.crit_resistance || 0) / 100;
      if (eff === "multi_blink_crit") targetCritRes *= 0.70;
      const heroCritDmgMult = Math.max(1.25, Number(player.critDamage || 165) / 100);
      const ekhBonus = (isMagic && player.buffs.has("ekhidna_magic_crit")) ? Number(player.buffs.get("ekhidna_magic_crit").critDmgBonus || 0.35) : 0;
      const syannaBonus = (skill.id === "syanna_7" && (player.buffs.has("stealth") || mon.ccEffects.has("poison") || mon.ccEffects.has("bleed"))) ? 0.30 : 0;
      const syannaPassiveCrit = (player.heroId === "syanna" && (mon.ccEffects?.has("poison") || mon.dotEffects?.has("poison"))) ? 0.25 : 0;
      const fringillaPassiveCrit = (player.heroId === "fringilla" && (player.buffs?.has("stealth") || (player._fringillaStealthCritUntil && Date.now() < player._fringillaStealthCritUntil))) ? 0.30 : 0;
      if (fringillaPassiveCrit > 0) player._fringillaStealthCritUntil = 0;
      const baseCritMult = heroCritDmgMult + (Number(stanceMods.critDmgAdd) || 0) + ekhBonus + syannaBonus + syannaPassiveCrit + fringillaPassiveCrit;
      const critMult = Math.max(1.25, baseCritMult * (1 - targetCritRes * 0.5));
      rawDmg *= critMult;
    }

    // Passivas dos novos consumíveis & equipamentos (Tópico 2B)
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
    // 2) Quanto mais distante o alvo (> 200px), maior a chance de erro do disparo à distância (até 45%)
    const distToMon = Math.hypot(mon.x - player.x, mon.y - player.y);
    const isLambertRanged = player?.heroId === "lambert" && Number(skill?.range || 0) >= 120;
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

    // Teto global de multiplicador combinado por golpe (<= 4.5x dano base da skill), exceto hitkill / % HP máximo
    const isPctOrHitkill = eff === "hitkill" || /\b(?:[ab]\.)?(?:maxHp|hp_base)\b/i.test(String(skill.formula || ""));
    if (!isPctOrHitkill) {
      const maxCombinedDmg = Math.max(10, Math.round(baseSkillDmg * 4.5));
      rawDmg = Math.min(maxCombinedDmg, Math.max(1, Math.round(rawDmg)));
    } else {
      rawDmg = Math.max(1, Math.round(rawDmg));
    }
    const boostedDmg = WitcherItemEffects.onDealDamage(player, mon, rawDmg, skill);

    const formulaUsesDef = /\bb\.(?:def|mdef|mdf|defense)\b/i.test(String(skill.formula || ""));
    const ignoreDef = eff === "pierce_crit" && !formulaUsesDef;
    let armorPenPct = Number(isMagic ? stanceMods.magicPenPct : stanceMods.armorPenPct) || ({ olgierd_8: 50, geralt_8: 40, olgierd_5: 25, yennefer_6: 25, vlodimir_6: 50 }[skill.id] ?? 0);
    if (armorPenPct > 1) armorPenPct /= 100;
    const isFire = eff === "burn" || /igni|fire|meteor|chama|fogo|brasa|incendi|sodden|inferno/i.test(`${skill.name || ""} ${skill.animation_id || ""}`);
    const isProjectile = Number(skill.range || 0) > 105 || /projectile|bolt|arrow|throw|ranged|spark|missile|dart/i.test(`${skill.effect_type || ""} ${skill.animation_id || ""}`);
    const isBasicAtk = Boolean(skill?.isBasicAttack || Number(skill?.slot) === 1 || /_basic$|_1$/i.test(String(skill?.id || "")));
    const res = mon.takeDamage(boostedDmg, player, isMagic, isMagic ? "magic" : "physical", {
      ignoreDef,
      armorPenPct,
      isCrit,
      isFire,
      isProjectile,
      isBasicAttack: isBasicAtk,
      levelScaled: true
    });
    if (mon.mapId === "slorvag" && String(mon.code || mon.templateId || "").toLowerCase() === "hym") {
      this.engine?.activateHymSlorvagEvent?.(mon);
    }

    // Registra encontro no Bestiário imediatamente ao enfrentar a criatura pela primeira vez
    const monCode = String(mon.template?.code || mon.code || "").toLowerCase();
    if (monCode && player.flags && !player.flags[`encountered_${monCode}`]) {
      player.flags[`encountered_${monCode}`] = true;
      player.markDirty?.("flags");
      if (player.socketId) {
        this.engine?.io?.to(player.socketId).emit("bestiary_updated", {
          creatureId: monCode,
          encountered: true,
          kills: Number(player.flags[`kills_${monCode}`] || 0),
          deaths: Number(player.flags[`deaths_by_${monCode}`] || 0)
        });
      }
    }

    // Garantia de morte definitiva: clone errado nunca dispara handleMonsterDeath nem entrega XP/loot
    const diedNow = !res.wrongClone && Boolean(res.isDead || (mon.hp <= 0 && mon.state === "DEAD"));

    // Hooks pós-abate (onKill) dos modos
    if (diedNow) {
      if (stanceMods.killHealPct) {
        player.heal(Math.round(player.maxHp * Number(stanceMods.killHealPct)));
        player.energy = Math.min(player.maxEnergy, player.energy + Math.round(player.maxEnergy * 0.08));
      }
      if (stanceMods.killMagicCdPct) {
        const nowK = Date.now();
        for (const [sKey, cdEnd] of player.cooldowns.entries()) {
          if (cdEnd > nowK) player.cooldowns.set(sKey, nowK + Math.round((cdEnd - nowK) * (1 - Number(stanceMods.killMagicCdPct))));
        }
      }
      if (stanceMods.invisOnKillOrCcMs) {
        player.buffs.set("invisibility", { expiresAt: Date.now() + Number(stanceMods.invisOnKillOrCcMs) });
      }
      if (stanceMods.spyMarkAndBounty && mon.ccEffects?.has?.("mark")) {
        const shAmt = Math.max(25, Math.round(player.maxHp * 0.12));
        player.buffs.set("shield", { amount: shAmt, expiresAt: Date.now() + 6000 });
        player.gold = Number(player.gold || 0) + 25;
      }
    }

    // Hooks pós-dano em monstro vivo (onHit / onBasicAttack / passivas desbloqueáveis / energia por básico)
    if (!res.immune && !res.dodged && res.damageTaken > 0) {
      if (Number(skill.slot) === 1) {
        const hitRoleCfg = getHeroEnergyRole(player.heroId);
        if (hitRoleCfg.onBasicHitPct > 0) {
          const enPct = hitRoleCfg.onBasicHitPct * (isCrit ? 1.5 : 1.0);
          player.energy = Math.min(player.maxEnergy, player.energy + Math.max(1, Math.round(player.maxEnergy * enPct)));
        }
      }
      if (player.heroId === "dettlaff" && (mon.ccEffects?.has("bleed") || mon.dotEffects?.has("bleed"))) {
        player.heal?.(Math.max(1, Math.round(res.damageTaken * 0.08)));
      }
      if (player.heroId === "regis" && !stanceMods.disableLifesteal) {
        player.heal?.(Math.max(1, Math.round(res.damageTaken * 0.08)));
        const allyShare = Math.max(1, Math.round(res.damageTaken * 0.03));
        if (player.partyId) {
          this.healAlliesInRadius?.(player, 280, allyShare, false, events);
        }
      }
    }
    if (!diedNow && !res.immune && !res.dodged && res.damageTaken > 0) {
      if (stanceMods.freyaDamageHealAllies) {
        this.healAlliesInRadius(player, 180, Math.max(6, Math.round(res.damageTaken * Number(stanceMods.freyaDamageHealAllies))), true, events);
      }
      if (Number(skill.slot) === 1 && stanceMods.ciriBlinkStrike) {
        player._ciriHitSeq = (player._ciriHitSeq || 0) + 1;
        if (player._ciriHitSeq >= 3) {
          player._ciriHitSeq = 0;
          mon.takeDamage?.(Math.max(10, Math.round(player.attack * 0.55)), player, false, "physical");
          const nowB = Date.now();
          for (const sl of ["2", "4", "7"]) {
            const cEnd = player.cooldowns.get(sl);
            if (cEnd && cEnd > nowB) player.cooldowns.set(sl, Math.max(nowB, cEnd - 1500));
          }
        }
      }
      if (Number(skill.slot) === 1 && stanceMods.irisEvery3Slash) {
        player._olgierdHitSeq = (player._olgierdHitSeq || 0) + 1;
        if (player._olgierdHitSeq >= 3) {
          player._olgierdHitSeq = 0;
          mon.takeDamage?.(Math.max(15, Math.round(player.attack * 0.85)), player, false, "physical", { armorPenPct: 1.0 });
          mon.applyCC?.("bleed", 4000, { dps: Math.max(8, Math.round(player.attack * 0.18)) });
        }
      }
      if (Number(skill.slot) === 1 && stanceMods.basicCleaveRadius) {
        for (const extraM of this.findMonstersInRange(player, Number(stanceMods.basicCleaveRadius))) {
          if (extraM.instanceId !== mon.instanceId && extraM.state !== "DEAD") {
            extraM.takeDamage?.(Math.max(8, Math.round(res.damageTaken * 0.65)), player, false, "physical");
            if (stanceMods.monsterOilDot) {
              extraM.applyCC?.("poison", 3500, { dps: Math.max(6, Math.round(player.attack * 0.12)) });
            }
          }
        }
      }
      if (Number(skill.slot) === 1 && stanceMods.signImbueMs && player._eskelImbueUntil > Date.now()) {
        mon.applyCC?.(player._eskelImbueSlot === 2 ? "burn" : (player._eskelImbueSlot === 3 ? "slow" : "stun"), 1800, { dps: Math.max(8, Math.round(player.magicAtk * 0.2)) });
      }
    }

    // Aplicação de CCs, DoTs, Shreds, Empurrões e Puxões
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
    const rawChance = skill.effect_chance;
    if (rawChance !== null && rawChance !== undefined && rawChance !== "") {
      const nChance = Number(rawChance);
      const prob = nChance > 1 ? nChance / 100 : nChance;
      if (Number.isFinite(prob) && prob >= 0 && prob < 1 && Math.random() >= prob) {
        return;
      }
    }
    const debuffRes = mon.debuffResistance || mon.template?.debuff_resistance || 0;
    if (debuffRes >= 100) return; // Imunidade total a debuffs/CCs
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
      // Diminishing Returns (DR) para CCs repetidos no mesmo alvo em janela de 10s (impede stun-lock infinito)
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
          else return; // 4ª+ aplicação em 10s: imunidade temporária até encerrar janela DR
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
        if (skill.id === "geralt_5") {
          applyMonCC("slow", 4000);
          applyMonCC("atk_down", 4000, { atkReduction: 0.15 });
        }
        if (skill.id === "syanna_3") {
          applyMonCC("blind", 2500);
        }
        break;
      case "slow":
      case "leap_slow":
      case "retreat_slow":
        applyMonCC("slow");
        if (skill.id === "olgierd_3") {
          applyMonCC("armor_shred", 4000);
        }
        if (skill.id === "zoltan_7" && Number(mon.moveSpeed || mon.template?.move_speed || 100) > player.moveSpeed) {
          applyMonCC("root", 1500);
        }
        break;
      case "blind":
        applyMonCC("blind");
        if (skill.id === "dijkstra_3") {
          const stolenKeys = [];
          if (mon.buffs?.size > 0) {
            const nowB = Date.now();
            for (const [bk, bexp] of mon.buffs.entries()) {
              if (!bexp || bexp > nowB) stolenKeys.push(bk);
            }
          }
          applyMonCC("dispel");
          const stealMap = { buff_speed: "speed_up", buff_defense: "def_up", shield: "shield", atk_up: "atk_up", fury: "fury" };
          const stolen = stolenKeys.length > 0 ? (stealMap[stolenKeys[0]] || "atk_up") : null;
          if (stolen) {
            player.applyCC(stolen, 8000);
            events.push({ type: "buff_applied", playerId: player.id, buffName: stolen });
          }
        }
        break;
      case "silence":
        if (skill.id === "filippa_7") {
          const isBoss = Boolean(mon.isBoss || mon.template?.is_boss);
          if (!isBoss) {
            mon.isAllyPet = true;
            mon.isAlliedSummon = true;
            mon.ownerPlayerId = player.id;
            mon.ursullaCharmExpiresAt = Date.now() + 4000;
            mon.targetPlayerId = null;
          } else {
            applyMonCC("silence", 2000);
          }
        } else {
          applyMonCC("silence");
        }
        break;
      case "fear":
        // Fear de habilidades de heróis ativa isolamento de aggro no jogador (não faz o monstro fugir)
        break;
      case "taunt":
        applyMonCC("taunt", dur, { tauntedByPlayerId: player.id });
        break;
      case "weaken":
        applyMonCC("weaken");
        break;
      case "atk_down":
        applyMonCC("atk_down");
        break;
      case "mark":
        applyMonCC("mark");
        break;
      case "dispel":
        applyMonCC("dispel");
        break;
      case "blood_transfusion":
        if (skill.state_id === "mark") applyMonCC("mark");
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
          applyMonCC("vulnerability", 5000);
        }
        break;
      case "dash_crit_ready":
        if (skill.id === "syanna_7") {
          applyMonCC("silence", 2500);
        }
        break;
      case "burn": {
        const dps = Math.round(baseDotDps * (Number(stanceMods.burnDmgMult) || 1.0));
        applyMonCC("burn", dur, { dps });
        if (skill.id === "eskel_2") {
          applyMonCC("atk_down", 4000, { atkReduction: 0.15 });
        }
        break;
      }
      case "bleed":
      case "bleed_amp": {
        const dps = Math.round(baseDotDps * (Number(stanceMods.bleedDmgMult) || 1.0));
        applyMonCC("bleed", dur, { dps });
        if (skill.id === "shani_3") {
          applyMonCC("poison", dur, { dps: Math.round(baseDotDps * 0.85) });
        }
        if (skill.id === "hjalmar_3") {
          applyMonCC("armor_shred", 4000);
        }
        break;
      }
      case "poison": {
        const dps = Math.round(baseDotDps * (Number(stanceMods.poisonDmgMult) || 1.0));
        applyMonCC("poison", dur, { dps });
        if (skill.id === "syanna_2") {
          applyMonCC("armor_shred", 4000);
        }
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
        if (skill.id === "syanna_5") {
          applyMonCC("weaken", 4000);
        }
        break;
      }
      case "knockback":
      case "knockback_and_retreat":
      case "knockback_and_party_def": {
        if (!mon.isUnstuckDisabled?.()) {
          const angle = Math.atan2(mon.y - player.y, mon.x - player.x);
          mon.moveWithSliding(Math.cos(angle), Math.sin(angle), 52);
        }
        if (skill.id === "geralt_3" && Math.random() < 0.35) {
          applyMonCC("freeze", 2000);
        }
        if (skill.id === "regis_5") {
          applyMonCC("stun", 1800);
        }
        break;
      }
      case "pull": {
        if (!mon.isUnstuckDisabled?.()) {
          const cx = opts.pullCenterX ?? player.x;
          const cy = opts.pullCenterY ?? player.y;
          const dx = cx - mon.x;
          const dy = cy - mon.y;
          const d = Math.hypot(dx, dy);
          if (d > 14) {
            mon.moveWithSliding(dx, dy, Math.min(72, d - 10));
          }
        }
        applyMonCC("slow", 2000);
        break;
      }
    }

    // Procs Passivos de Armas Buffadas e Posturas Exclusivas
    if (skill.id === "morkvarg_3" || skill.id === "morkvarg_5") {
      applyMonCC("antiheal", 4000);
      applyMonCC("armor_shred", 4000);
    }
    if (player.buffs.has("poison_weapon_buff") || (stanceMods.onHitPoisonChance && Math.random() < Number(stanceMods.onHitPoisonChance))) {
      const dps = Math.round(baseDotDps * 0.85 * (Number(stanceMods.poisonDmgMult) || 1.0));
      applyMonCC("poison", 3500, { dps });
    }
    if (stanceMods.onHitBleedChance && Math.random() < Number(stanceMods.onHitBleedChance)) {
      const dps = Math.round(baseDotDps * 0.85 * (Number(stanceMods.bleedDmgMult) || 1.0));
      applyMonCC("bleed", 3000, { dps });
    }
    if (stanceMods.hitDebuffedBlindMs && (mon.ccEffects?.size > 0 || mon.dotEffects?.size > 0)) {
      applyMonCC("blind", Number(stanceMods.hitDebuffedBlindMs));
      player.energy = Math.min(player.maxEnergy, player.energy + 6);
    }
    if (stanceMods.laraBurstAoe) {
      applyMonCC("vulnerability", 5000);
    }
    if (stanceMods.hitDispelAndManaDrain) {
      player.energy = Math.min(player.maxEnergy, player.energy + Number(stanceMods.hitDispelAndManaDrain));
    }
    if (stanceMods.sihilShredAndBleed) {
      applyMonCC("armor_shred", 4000);
      applyMonCC("bleed", 4500, { dps: Math.max(10, Math.round(player.attack * 0.18)) });
      if (mon.ccEffects?.has?.("bleed")) player.buffs.set("buff_atk_speed", { expiresAt: Date.now() + 2500 });
    }
    if (stanceMods.trovadoraSilenceSlow) {
      applyMonCC("silence", 1500);
      applyMonCC("slow", 2500);
    }
    if (stanceMods.dimeritiumSilence) {
      applyMonCC("silence", 2000);
    }
    if (stanceMods.poltergeistFearAoe) {
      applyMonCC("fear", 1500);
    }
    if (stanceMods.spyMarkAndBounty || stanceMods.queenMarkCommand) {
      applyMonCC("mark", 6000);
    }
    if (stanceMods.surgeonWeakenEnemies) {
      applyMonCC("weaken", 4500);
    }
    if (stanceMods.toxicAnatomyCombo && !stanceMods.noPoisonBleed) {
      const mDps = Math.max(10, Math.round(player.magicAtk * 0.22));
      applyMonCC("poison", 5000, { dps: mDps });
      applyMonCC("bleed", 5000, { dps: mDps });
    }
    if (stanceMods.syannaDualDot) {
      const sDps = Math.max(8, Math.round(player.attack * 0.18));
      applyMonCC("poison", 4000, { dps: sDps });
      applyMonCC("bleed", 4000, { dps: sDps });
    }
    if (stanceMods.burn3StackExplode && mon.ccEffects?.has?.("burn")) {
      mon._trissBurnStacks = (mon._trissBurnStacks || 0) + 1;
      if (mon._trissBurnStacks >= 3) {
        mon._trissBurnStacks = 0;
        for (const nearM of this.findMonstersInRange({ mapId: mon.mapId, x: mon.x, y: mon.y }, 110)) {
          if (nearM.state !== "DEAD") {
            nearM.takeDamage?.(Math.max(15, Math.round(player.magicAtk * 0.7)), player, true, "magic", { isFire: true });
            nearM.applyCC?.("burn", 4000, { dps: baseDotDps });
          }
        }
      }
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
    const isSlot1 = Number(skill.slot) === 1;
    const stanceMods = typeof player.getStanceMods === "function" ? player.getStanceMods() : {};
    const mode = (isSlot1 || stanceMods.singleTargetOnly) ? "single" : (skill.target_mode || "nearest");
    const effectiveRange = Math.max(baseRange, 75);
    const maxTargets = (isSlot1 || stanceMods.singleTargetOnly) ? 1 : Math.max(
      1,
      Number(skill.max_targets || (mode === "single" || mode === "nearest" || mode === "self" ? 1 : (mode === "line" ? 3 : 4)))
    );

    const finalizeList = (list, cx, cy) => {
      const unique = [];
      const seen = new Set();
      for (const t of list) {
        const key = t?.instanceId ?? t?.id;
        if (!t || seen.has(key)) continue;
        seen.add(key);
        unique.push(t);
      }
      unique.sort((a, b) => {
        if (lockedTarget && a === lockedTarget) return -1;
        if (lockedTarget && b === lockedTarget) return 1;
        return Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy);
      });
      return unique.slice(0, maxTargets);
    };

    if (mode === "aoe_self" || mode === "aoe_enemies") {
      const aoeR = mode === "aoe_self"
        ? Math.min(180, Math.max(95, Number(skill.radius) || effectiveRange))
        : Math.min(240, effectiveRange);
      const list = this.findMonstersInRange(player, aoeR);
      if (lockedTarget && !list.includes(lockedTarget)) {
        const d = Math.hypot(lockedTarget.x - player.x, lockedTarget.y - player.y);
        if (d <= aoeR + 35) list.unshift(lockedTarget);
      }
      return finalizeList(list, player.x, player.y);
    }

    if (mode === "area_target") {
      const aoeRadius = Math.min(175, Math.max(95, Number(skill.radius) || 120));
      let tx = impactX;
      let ty = impactY;
      const dxImp = tx - player.x;
      const dyImp = ty - player.y;
      const distImp = Math.hypot(dxImp, dyImp);
      if (distImp > effectiveRange + 40 && distImp > 0) {
        const ratio = (effectiveRange + 40) / distImp;
        tx = player.x + dxImp * ratio;
        ty = player.y + dyImp * ratio;
      }
      const list = this.findMonstersInRange(player, aoeRadius, tx, ty);
      if (lockedTarget && !list.includes(lockedTarget)) {
        const dImpact = Math.hypot(lockedTarget.x - tx, lockedTarget.y - ty);
        const dPlayer = Math.hypot(lockedTarget.x - player.x, lockedTarget.y - player.y);
        if (dImpact <= aoeRadius + 40 && dPlayer <= effectiveRange + aoeRadius + 40) list.unshift(lockedTarget);
      }
      return finalizeList(list, tx, ty);
    }

    if (mode === "line") {
      const lineTargets = this.findMonstersInLineAll(player, impactX, impactY, effectiveRange, 52);
      if (lockedTarget && !lineTargets.includes(lockedTarget)) {
        const d = Math.hypot(lockedTarget.x - player.x, lockedTarget.y - player.y);
        if (d <= effectiveRange + 55) lineTargets.unshift(lockedTarget);
      }
      return finalizeList(lineTargets, player.x, player.y);
    }

    // Default: "nearest" (alvo único)
    if (lockedTarget) {
      const dist = Math.hypot(lockedTarget.x - player.x, lockedTarget.y - player.y);
      const lockBonus = this.getMonsterHitBonus(lockedTarget);
      if (dist <= effectiveRange + 40 + lockBonus) {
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
    const stanceMods = typeof player.getStanceMods === "function" ? player.getStanceMods() : {};
    const effRadius = stanceMods.auraRangeMult ? Math.max(40, Math.round(radius * Number(stanceMods.auraRangeMult))) : radius;
    if (includeSelf) {
      player.heal(amount);
      this.engine?.onGaunterPlayerHeal?.(player);
      events.push({ type: "heal", playerId: player.id, amount });
    }
    if (stanceMods.noAllyHeal) return;
    for (const ally of this.engine.players.values()) {
      if (ally.id !== player.id && ally.mapId === player.mapId && ally.hp > 0 && !ally.isDead) {
        if (!this.isFriendlyTarget(player, ally)) continue;
        const aMods = typeof ally.getStanceMods === "function" ? ally.getStanceMods() : {};
        if (aMods.disableExternalHeal) continue;
        if (Math.hypot(ally.x - player.x, ally.y - player.y) <= effRadius) {
          let allyAmt = amount;
          if (stanceMods.triageLowHpDoubleHeal && ally.maxHp > 0 && (ally.hp / ally.maxHp) < 0.40) {
            allyAmt = Math.round(allyAmt * 2);
            ally.buffs.set("shield", { amount: Math.max(25, Math.round(ally.maxHp * 0.12)), expiresAt: Date.now() + 5000 });
          }
          if (extra.cleanse && typeof ally.cleanseDebuffs === "function") {
            ally.cleanseDebuffs();
          }
          if (extra.ccImmuneMs > 0) {
            ally.buffs.set("cc_immune", { expiresAt: Date.now() + extra.ccImmuneMs });
          }
          if (extra.regenMs > 0) {
            ally.buffs.set("regen", { expiresAt: Date.now() + extra.regenMs, hpPerSec: extra.regenHpPerSec || 18 });
            events.push({ type: "buff_applied", playerId: ally.id, buffName: "regen", durationMs: extra.regenMs });
          }
          ally.heal(amount);
          if (player.mapId === "mapa_cacada_wild_hunt" && player.partyId && ally.partyId === player.partyId) {
            this.engine?.markHuntParticipantQualified?.(player.id);
          }
          events.push({ type: "heal", playerId: ally.id, amount });
        }
      }
    }
  }

  shieldAlliesInRadius(player, radius, shieldAmt, durationMs, cleanse = false, events = []) {
    for (const ally of this.engine.players.values()) {
      if (ally.id !== player.id && ally.mapId === player.mapId && ally.hp > 0 && !ally.isDead) {
        if (!this.isFriendlyTarget(player, ally)) continue;
        if (Math.hypot(ally.x - player.x, ally.y - player.y) <= radius) {
          if (cleanse && typeof ally.cleanseDebuffs === "function") {
            ally.cleanseDebuffs();
          }
          ally.buffs.set("shield", { expiresAt: Date.now() + durationMs, amount: shieldAmt });
          if (player.mapId === "mapa_cacada_wild_hunt" && player.partyId && ally.partyId === player.partyId) {
            this.engine?.markHuntParticipantQualified?.(player.id);
          }
          events.push({ type: "buff_applied", playerId: ally.id, buffName: "shield", amount: shieldAmt });
        }
      }
    }
  }

  applyCustomStateIfAny(skill, player, events) {
    if (!skill.state_id) return;
    const { id: canonId, def: stDef } = gameData.resolveStatusEffect?.(skill.state_id) || { id: skill.state_id, def: gameData.getStatusEffect?.(skill.state_id) };
    if (!stDef) return;
    const cat = String(stDef.category || stDef.type || "").toLowerCase();
    if (cat === "buff" || cat === "utility") {
      const durMs = Math.max(500, Number(skill.duration_ms || stDef.default_duration_ms || stDef.duration_ms || 5000));
      player.applyCC(canonId, durMs);
      events.push({
        type: "status_applied",
        targetId: player.id,
        stateId: canonId,
        name: stDef.name,
        durationMs: durMs
      });
      const r = Number(skill.radius || 0);
      if ((skill.target_mode === "aoe_self" || skill.target_mode === "ally") && r > 0) {
        const maxAllies = Math.max(1, Number(skill.max_targets || 4));
        let count = 0;
        for (const ally of this.engine.players.values()) {
          if (count >= maxAllies) break;
          if (ally.id !== player.id && ally.mapId === player.mapId && ally.hp > 0 && !ally.isDead && this.isFriendlyTarget(player, ally)) {
            if (Math.hypot(ally.x - player.x, ally.y - player.y) <= r) {
              ally.applyCC(canonId, durMs);
              events.push({ type: "status_applied", targetId: ally.id, stateId: canonId, name: stDef.name, durationMs: durMs });
              count += 1;
            }
          }
        }
      }
    }
  }

  buildSkillResult(skill, cooldownMs, impactX, impactY, aimAngle, player, resolvedTargetId, events, fromX, fromY, movedPlayer) {
    let vfxConfig = null;
    if (skill?.vfx_config) {
      try {
        vfxConfig = typeof skill.vfx_config === "string" ? JSON.parse(skill.vfx_config) : skill.vfx_config;
      } catch {
        vfxConfig = null;
      }
    }
    return {
      success: true,
      skillName: skill.name,
      skillId: skill.id,
      vfx_key: skill.animation_id || "anim_slash",
      animationId: skill.animation_id || "anim_slash",
      vfx_config: vfxConfig,
      range: Number(skill.range || 0),
      targetMode: skill.target_mode || "single",
      aoeRadius: Number(skill.aoe_radius || skill.radius || 0),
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
    if (targetCritRes >= 100) return false; // Imunidade total a críticos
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
      if (mon.mapId !== player.mapId || mon.state === "DEAD" || mon.isAlliedSummon || mon.isAllyPet || mon.isUnstuckDisabled?.() || (mon.ownerPlayerId && mon.ownerPlayerId !== player.id)) continue;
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
    if (this._isPvpEnabledForPlayer(player)) {
      for (const other of this.engine.players.values()) {
        if (!this._isEnemyPlayerTarget(player, other)) continue;
        const mx = other.x - player.x;
        const my = other.y - player.y;
        const proj = mx * dirX + my * dirY;
        if (proj >= -20 && proj <= maxRange + 30 && Math.abs(mx * dirY - my * dirX) <= width + 25) {
          inLine.push({ monster: other, distance: Math.max(0, proj) });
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

  getMonsterHitBonus(mon) {
    if (!mon) return 0;
    if (mon.isConjunctionBoss) return 64;
    const rawScale = Number(mon.template?.scale || mon.scale || 0);
    const relScale = rawScale > 0 ? (rawScale / 0.256) : (Number(mon.canonScalePct || mon.template?.canon_scale_pct || 100) / 100);
    if (relScale >= 1.8) {
      return Math.min(80, Math.round((relScale - 1) * 18));
    }
    return 0;
  }

  findMonstersInRange(player, range, originX = null, originY = null, maxTargets = null) {
    const inRange = [];
    const ox = originX !== null ? originX : player.x;
    const oy = originY !== null ? originY : player.y;

    for (const mon of this.engine.monsters.values()) {
      if (mon.mapId !== player.mapId || mon.state === "DEAD" || mon.isAlliedSummon || mon.isAllyPet || mon.isUnstuckDisabled?.() || (mon.ownerPlayerId && mon.ownerPlayerId !== player.id)) continue;
      const dist = Math.hypot(mon.x - ox, mon.y - oy);
      const effRange = range + this.getMonsterHitBonus(mon);
      if (dist <= effRange) {
        inRange.push(mon);
      }
    }
    if (this._isPvpEnabledForPlayer(player)) {
      for (const other of this.engine.players.values()) {
        if (this._isEnemyPlayerTarget(player, other) && Math.hypot(other.x - ox, other.y - oy) <= range) {
          inRange.push(other);
        }
      }
    }
    inRange.sort((a, b) => Math.hypot(a.x - ox, a.y - oy) - Math.hypot(b.x - ox, b.y - oy));
    return (Number.isFinite(maxTargets) && maxTargets > 0) ? inRange.slice(0, maxTargets) : inRange;
  }

  evaluateFormula(formula, a, b) {
    try {
      const norm = String(formula || "")
        .replace(/\b([ab])\.hp_base\b/g, "$1.maxHp")
        .replace(/\bhp_base\b/g, "a.maxHp");
      const val = evaluateSafeFormula(norm, a, b);
      if (Number.isFinite(val)) {
        return val <= 0 ? 1 : val;
      }
    } catch {
      // Fallback para fórmulas inválidas
    }
    return Math.max(1, Math.round((a.attack || 10) * 1.5));
  }
}
