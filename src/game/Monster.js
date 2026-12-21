import { MONSTERS_DATA } from "./data/monsters.js";
import { gameData } from "./GameData.js";

const MAX_MONSTERS_PER_PLAYER = 3;
function getMaxAggroPerPlayer() {
  const v = Number(gameData?.getSetting?.("max_aggro_per_player", MAX_MONSTERS_PER_PLAYER));
  return Number.isFinite(v) && v > 0 ? Math.floor(v) : MAX_MONSTERS_PER_PLAYER;
}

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
    // Fase 3 (Item 3.4): Atributos mágicos e resistências sempre definidos (zero undefined/NaN no combate)
    this.magicAtk = Number(this.template.magic_attack ?? this.template.magicAtk ?? Math.round(this.attack * 0.6)) || 15;
    this.magicDef = Number(this.template.magic_defense ?? this.template.magicDef ?? Math.round(this.defense * 0.8)) || 8;
    this.critResistance = Number(this.template.crit_resistance ?? this.template.critResistance ?? 5) || 0;
    this.debuffResistance = Number(this.template.debuff_resistance ?? this.template.debuffResistance ?? 5) || 0;
    // Velocidade calibrada para impedir kiting infinito mantendo mobilidade justa de MMO
    const rawMoveSpeed = Number(this.template.move_speed || this.template.speed || 85);
    this.speed = Math.min(155, Math.max(60, Math.round(rawMoveSpeed * (this.template.is_boss ? 1.02 : 0.96))));
    this.aggroRadius = Math.max(this.template.is_boss ? 240 : 185, Number(this.template.aggro_radius || this.template.aggroRadius) || 185);
    this.attackRange = Math.max(this.template.is_boss ? 58 : 42, Number(this.template.attack_range || this.template.attackRange) || 42);
    this.attackCooldown = Math.max(950, Number(this.template.attack_cooldown_ms || this.template.attackCooldown) || 1350);
    this.exp = this.template.exp_reward || this.template.exp || 30;

    // MMO Clássico: parado no spawn por padrão (roamRadius = 0); só perambula se configurado no /admin
    const roamPx = Math.max(0, Number(spawnOpts?.roamRadiusPx ?? spawnOpts?.roamRadius ?? 0) || 0);
    this.stationary = Boolean(spawnOpts?.stationary || spawnOpts?.pinned);
    this.pinned = Boolean(spawnOpts?.pinned);
    this.isShowcase = Boolean(spawnOpts?.isShowcase || spawnOpts?.pinned);
    this.moveMode = this.stationary ? "stationary" : (spawnOpts?.moveMode || (roamPx > 0 ? "roam" : "stationary"));
    this.roamRadius = (!this.stationary && this.moveMode === "roam") ? roamPx : 0;

    // MMO Padrão de Ouro: 'passive' por padrão (só ataca se atacado) ou 'aggressive' (detecta no raio)
    this.behavior = spawnOpts?.behavior || this.template.behavior || "passive";
    this.isBoss = !!this.template.is_boss;
    this.tier = String(this.template.tier || (this.isBoss ? "boss" : "normal"));
    this.canonScalePct = Number(this.template.canon_scale_pct || 0) || null;
    this.scale = (this.template.scale !== undefined && this.template.scale !== null && Number(this.template.scale) > 0)
      ? Number(this.template.scale)
      : (this.isBoss ? 0.48 : 0.34);
    this.frameW = this.template.frame_w || 32;
    this.frameH = this.template.frame_h || 48;
    this.level = Number(this.template.level) || 1;
    this.sprite = this.template.sprite_key || this.template.sprite || "endriuga";
    this.iconUrl = this.template.icon_url || "/assets/icons/it_brain.png";
    this.respawnSec = this.template.respawn_sec || 15;
    this.noRespawn = Boolean(spawnOpts?.noRespawn);
    this.isHuntEventMonster = Boolean(spawnOpts?.isHuntEventMonster);
    this.isConjunctionBoss = Boolean(spawnOpts?.isConjunctionBoss);
    this.conjunctionScaleMult = this.isConjunctionBoss ? Math.max(1, Number(spawnOpts?.conjunctionScaleMult || 4.0)) : 1.0;
    this.forceAllDropsChancePct = Number(spawnOpts?.forceAllDropsChancePct || 0);

    // FSM: 'IDLE', 'CHASE', 'ATTACK', 'RETURNING', 'DEAD'
    this.state = "IDLE";
    this.targetPlayerId = null;
    this.lastAttackTime = 0;
    this.respawnAt = 0;

    // Patrulha orgânica no ninho + Detector Anti-Stuck
    this.idleTimer = 1500 + Math.random() * 2500;
    this.isMoving = false;
    this.targetWanderX = spawnX;
    this.targetWanderY = spawnY;
    this._stuckTimer = 0;
    this._stuckCheckX = spawnX;
    this._stuckCheckY = spawnY;

    // Timers de Controle de Grupo (CC), DoTs e Buffs próprios (buff_speed, buff_defense)
    this.ccEffects = new Map(); // 'slow', 'stun', 'root', 'freeze', 'fear', 'taunt', 'blind', 'silence', 'weaken', 'armor_shred', 'magic_shred', 'vulnerability', 'antiheal', 'burn', 'bleed', 'poison' -> expiresAt
    this.dotEffects = new Map(); // 'burn' | 'bleed' | 'poison' -> { dps, expiresAt, attacker, accumMs }
    this.tauntedByPlayerId = null;
    this.buffs = new Map();     // 'buff_speed', 'buff_defense' -> expiresAt

    // Registro de dano por jogador (Combate Compartilhado & Last Hit)
    this.damageContributors = new Map(); // playerId -> totalDamageDealt
    this.leashRange = this.template.leash_range || this.template.leashRange || 450;

    // Passivas & Comportamentos Especiais (IA Gemini)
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
    this.specialBehaviors = structuredClone(sb || {});
    this.isInvisible = false;
    this.isFleeing = false;
    this.teleported = false;
    this.lastTeleportTime = 0;
    this.lastInvisTime = 0;
    this.lastDamageTime = 0;

    // Estado estendido de mecânicas de Bosses/Monstros (Fases, Clones, Stacks, Contadores)
    this.combatStartTime = 0;
    this.magicHitStacks = 0;
    this.atkStacks = 0;
    this._hp50EscapeUsed = false;
    this._phaseTpTriggered = null;
    this._hymNpcId = null;
    this._hymNpcDeadTriggered = false;
    this._blockHitCounter = 0;
    this._hourglassWiped = false;
    this._seismicWatch = null;
    this._adaptMode = null;
    this._adaptHitCount = 0;
    this._clairvoyanceVulnerableUntil = 0;
    this._split50Triggered = false;
    this.isPacified = false;
    this._lastDynamicLevel = 0;
    this.atkStackPct = 10;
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
          if (parsedSk.skill3 && parsedSk.skill3.name) this.monsterSkills.push({ key: "skill3", ...parsedSk.skill3 });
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
        this.skillCooldowns.set(sk.key, now + Math.max(1500, Number(sk.cooldown ?? sk.cooldown_ms) || 5000));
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

  /**
   * Move resolvendo colisão separadamente em X e Y (Sliding Collision)
   * para contornar árvores, cercas e bordas sem nunca travar.
   */
  moveWithSliding(dx, dy, step) {
    if (this.isUnstuckDisabled()) {
      this.isMoving = false;
      return 0;
    }
    const dist = Math.hypot(dx, dy);
    if (dist < 0.001 || step <= 0) return 0;

    const mx = (dx / dist) * step;
    const my = (dy / dist) * step;
    const oldX = this.x;
    const oldY = this.y;

    // Eixo X independente
    const candX = this.x + mx;
    if (!this.isPositionBlocked(candX, this.y)) {
      this.x = candX;
    }

    // Eixo Y independente
    const candY = this.y + my;
    if (!this.isPositionBlocked(this.x, candY)) {
      this.y = candY;
    }

    // Clamp seguro nos limites do mapa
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

  isUnstuckDisabled() {
    const code = String(this.code || this.template?.code || this.templateId || "").toLowerCase();
    if (code === "verdum" || code === "lugubre") return true;
    if (this.pinned || this.isShowcase) return true;
    if (this.mapId === "taverna" && Number(this.spawnY || this.y || 0) <= 9 * 32) return true;
    return false;
  }

  checkAntiStuck(dt) {
    if (this.isUnstuckDisabled()) return;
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
      // Se o próprio monstro estiver dentro de um tile bloqueado, libera para o tile livre mais próximo
      if (this.mapManager && this.isPositionBlocked(this.x, this.y)) {
        const free = this.mapManager.findNearestWalkable(this.mapId, this.x, this.y, 10);
        this.x = free.x;
        this.y = free.y;
      }
      if (this.state === "IDLE") {
        this.pickNewWanderTarget();
        this.idleTimer = 2500 + Math.random() * 2500;
      } else if (this.state === "RETURNING") {
        // Se preso ao retornar, realoca suavemente no spawn livre e reseta estado de combate completo
        const freeSpawn = this.mapManager
          ? this.mapManager.findNearestWalkable(this.mapId, this.spawnX, this.spawnY, 10)
          : { x: this.spawnX, y: this.spawnY };
        this.x = freeSpawn?.x ?? this.spawnX;
        this.y = freeSpawn?.y ?? this.spawnY;
        this.hp = this.maxHp;
        this.state = "IDLE";
        this.isMoving = false;
        this.targetPlayerId = null;
        this.resetCombatState();
      } else if (this.state === "CHASE") {
        // Desvia lateralmente (contorno tático) ou desiste se muito bloqueado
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

  /**
   * Atualização a cada tick da máquina de estados do monstro.
   * Fase 5 (5.1 & 5.3): aceita spatial hashes (playerHash, monsterHash) para aggro O(1) e separação suave entre monstros.
   */
  applyDynamicLevelScaling(effectiveLevel) {
    const L = Math.min(165, Math.max(50, Math.floor(Number(effectiveLevel) || 50)));
    if (this._lastDynamicLevel === L) return;
    const prevMax = Math.max(1, this.maxHp);
    const hpRatio = Math.max(0, Math.min(1, this.hp / prevMax));
    const isBoss = Boolean(this.isBoss || this.template?.is_boss);
    const isMini = String(this.tier || "").toLowerCase() === "miniboss"
      || String(this.template?.name || this.name || "").includes("Mini-Boss");
    let baseHp, baseAtk, baseDef, baseExp;
    if (!isBoss) {
      baseHp = Math.round(3200 + (L - 50) * 325);
      baseAtk = Math.round(280 + (L - 50) * 19.5);
      baseDef = Math.round(115 + (L - 50) * 4.2);
      baseExp = Math.round(1800 + (L - 50) * 235);
    } else if (isMini) {
      baseHp = Math.round(12500 + (L - 50) * 1280);
      baseAtk = Math.round(390 + (L - 50) * 26.5);
      baseDef = Math.round(135 + (L - 50) * 4.8);
      baseExp = Math.round(5200 + (L - 50) * 560);
    } else {
      baseHp = Math.round(22000 + (L - 50) * 2100);
      baseAtk = Math.round(480 + (L - 50) * 29.0);
      baseDef = Math.round(150 + (L - 50) * 5.2);
      baseExp = Math.round(10500 + (L - 50) * 1420);
    }
    const sb = this.specialBehaviors || {};
    this.level = L;
    this.maxHp = Math.round(baseHp * (Number(sb.dynHpMult) || 1));
    this.hp = this._lastDynamicLevel === 0 ? this.maxHp : Math.max(1, Math.round(this.maxHp * hpRatio));
    this.attack = Math.round(baseAtk * (Number(sb.dynAtkMult) || 1));
    this.magicAtk = Math.round(baseAtk * (Number(sb.dynMatkMult) || 1));
    this.defense = Math.round(baseDef * (Number(sb.dynDefMult) || 1));
    this.magicDef = Math.round(baseDef * (Number(sb.dynMdefMult) || 1));
    this.expReward = baseExp;
    this._lastDynamicLevel = L;
  }

  /**
   * Escala o Boss da Instância de Conjunção para exatamente (invokerLevel + 15),
   * preservando habilidades, passivas, resistências e VFX originais.
   */
  applyConjunctionLevelScaling(bossLevel) {
    const L = Math.min(165, Math.max(1, Math.floor(Number(bossLevel) || 15)));
    if (L >= 50) {
      this._lastDynamicLevel = 0;
      this.applyDynamicLevelScaling(L);
      return;
    }
    const baseHp = Math.round(1200 + (L - 1) * 425);
    const baseAtk = Math.round(45 + (L - 1) * 8.8);
    const baseDef = Math.round(18 + (L - 1) * 2.7);
    const baseExp = Math.round(350 + (L - 1) * 207);
    const sb = this.specialBehaviors || {};
    this.level = L;
    this.maxHp = Math.round(baseHp * (Number(sb.dynHpMult) || 1));
    this.hp = this.maxHp;
    this.attack = Math.round(baseAtk * (Number(sb.dynAtkMult) || 1));
    this.magicAtk = Math.round(baseAtk * (Number(sb.dynMatkMult) || 1));
    this.defense = Math.round(baseDef * (Number(sb.dynDefMult) || 1));
    this.magicDef = Math.round(baseDef * (Number(sb.dynMdefMult) || 1));
    this.expReward = baseExp;
    this._lastDynamicLevel = L;
  }

  update(dt, playersMap, onMonsterAttack, spatialCtx = null) {
    const now = Date.now();

    if (this.specialBehaviors?.isDynamicScaling && this.state !== "DEAD" && playersMap) {
      let maxPlv = 50;
      for (const p of playersMap.values()) {
        if (p && p.mapId === this.mapId && !p.isDead && Number(p.level || 1) > maxPlv) {
          maxPlv = Number(p.level);
        }
      }
      const off = Number(this.specialBehaviors.dynamicLevelOffset || 0);
      const effLv = Math.min(165, Math.max(50, maxPlv + off));
      if (this.state === "IDLE" || this._lastDynamicLevel === 0 || effLv > this._lastDynamicLevel) {
        this.applyDynamicLevelScaling(effLv);
      }
    }
    if (this.isPacified) {
      this.state = "IDLE";
      this.isMoving = false;
      return;
    }
    if (this.code === "dlc_boss_darko" && (!this.damageContributors || this.damageContributors.size === 0) && playersMap) {
      for (const p of playersMap.values()) {
        if (p && p.mapId === this.mapId && !p.isDead && p.flags?.sylvanna_dlc_active && !p.flags?.diedToCorvinoInRhys) {
          this.state = "IDLE";
          this.isMoving = false;
          return;
        }
      }
    }

    // 1. Estado MORTO: contagem regressiva para respawn anti-macro (World Boss não renasce sozinho)
    if (this.state === "DEAD") {
      if (this.isWorldBoss) return;
      if (now >= this.respawnAt) {
        this.respawn();
      }
      return;
    }

    // Fase 5 (5.11): Escalonamento dinâmico de HP por jogadores próximos (configurável em game_settings, desligável)
    if (spatialCtx?.playerHash && this.state === "CHASE" && !this._scaledForEncounter) {
      this._baseMaxHp ??= this.maxHp;
      const enabled = gameData.getSetting("party_hp_scaling_enabled", false);
      if (enabled === true || enabled === "true") {
        const perPlayer = Number(gameData.getSetting("party_hp_scaling_per_player", 0.25)) || 0.25;
        const nearby = spatialCtx.playerHash.queryRadius(this.x, this.y, 420);
        const extraPlayers = Math.max(0, nearby.length - 1);
        if (extraPlayers > 0) {
          const mult = 1 + Math.min(2.0, extraPlayers * perPlayer);
          const baseMax = Number(this._baseMaxHp || this.template?.max_hp || this.maxHp);
          const newMax = Math.round(baseMax * mult);
          if (newMax > this.maxHp) {
            const ratio = this.hp / Math.max(1, this.maxHp);
            this.maxHp = newMax;
            this.hp = Math.round(newMax * ratio);
          }
          this._scaledForEncounter = true;
        }
      }
    }

    const dtSec = dt / 1000;

    // Executa Passiva de Regeneração de HP (reduzida em 80% sob antiheal)
    if (this.specialBehaviors.regenPerSec && this.specialBehaviors.regenPerSec > 0 && this.hp < this.maxHp) {
      const antiHealMult = this.ccEffects.has("antiheal") ? 0.2 : 1.0;
      this.hp = Math.min(this.maxHp, this.hp + (this.specialBehaviors.regenPerSec * antiHealMult * dtSec));
    }
    if (this.specialBehaviors.regenPctPerSecIfNotBurning > 0 && this.hp < this.maxHp && !this.ccEffects.has("burn")) {
      const antiHealMult = this.ccEffects.has("antiheal") ? 0.2 : 1.0;
      this.hp = Math.min(this.maxHp, this.hp + (this.maxHp * (Number(this.specialBehaviors.regenPctPerSecIfNotBurning) / 100) * antiHealMult * dtSec));
    }
    if (this.specialBehaviors.regenPctPerSec > 0 && this.hp > 0 && this.hp < this.maxHp) {
      const cutHalf = (this.ccEffects.has("antiheal") || this.ccEffects.has("poison") || this.dotEffects.has("poison")) ? 0.5 : 1.0;
      this.hp = Math.min(this.maxHp, this.hp + (this.maxHp * (Number(this.specialBehaviors.regenPctPerSec) / 100) * cutHalf * dtSec));
    }
    // Rusalka: canaliza cura para Morkvarg (2% HP/s) enquanto viva na arena
    if (this.specialBehaviors.healLinkedBossCode && this.hp > 0 && this.state !== "DEAD") {
      const allMons = spatialCtx?.monstersMap || this.gameEngine?.monsters;
      if (allMons) {
        const pctSec = Number(this.specialBehaviors.healLinkedBossPctPerSec) || 2;
        for (const boss of allMons.values()) {
          if (boss && boss.mapId === this.mapId && boss.state !== "DEAD" && boss.hp > 0 && boss.hp < boss.maxHp &&
              String(boss.code || "").toLowerCase() === String(this.specialBehaviors.healLinkedBossCode).toLowerCase() &&
              Math.hypot(boss.x - this.x, boss.y - this.y) <= 520) {
            const cutHalf = (boss.ccEffects.has("antiheal") || boss.ccEffects.has("poison") || boss.dotEffects.has("poison")) ? 0.5 : 1.0;
            boss.hp = Math.min(boss.maxHp, boss.hp + (boss.maxHp * (pctSec / 100) * cutHalf * dtSec));
          }
        }
      }
    }
    // Udalryk protegido em Slorvag: aliado estacionário e invulnerável a jogadores
    if (this.isProtectedUdalryk) {
      this.state = "IDLE";
      this.isMoving = false;
      this.facing = "down";
      this.x = this.spawnX;
      this.y = this.spawnY;
      return;
    }

    // Filho da Puta Júnior: nunca ataca, caminha 1 tile por 1 tile em linha reta ignorando colisões até escapeTile
    if (this.isJuniorEscapeBoss) {
      this.targetPlayerId = null;
      const path = Array.isArray(this.juniorPath) ? this.juniorPath : [];
      if (path.length > 0 && this.juniorPathIdx < path.length) {
        const wp = path[this.juniorPathIdx];
        const dx = wp.x - this.x;
        const dy = wp.y - this.y;
        const dist = Math.hypot(dx, dy);
        // ~1.1s por tile (43px / 1.1s ~= 39px/s * mapScale)
        const stepSpeed = (36 * Number(this.juniorMapScale || 1.0));
        const step = stepSpeed * (dt / 1000);
        if (dist <= Math.max(4, step)) {
          this.x = wp.x;
          this.y = wp.y;
          this.juniorPathIdx++;
          if (this.juniorPathIdx >= path.length) {
            this.isMoving = false;
            (spatialCtx?.engine || this.gameEngine)?.onJuniorEscaped?.(this);
            return;
          }
        } else {
          this.x += (dx / dist) * step;
          this.y += (dy / dist) * step;
          this.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up");
        }
        this.state = "ROAM";
        this.isMoving = true;
      }
      return;
    }

    // Nocnica (Mini Boss) em Slorvag: passiva enquanto Hym estiver IDLE; ao Hym entrar em combate, caça o Udalryk vivo mais próximo
    if (this.isHymNocnica) {
      if (!this.hymEventActive) {
        this.state = "IDLE";
        this.isMoving = false;
        this.targetPlayerId = null;
        return;
      }
      const eng = spatialCtx?.engine || this.gameEngine;
      let nearestUdalryk = null;
      let bestDist = Infinity;
      for (const m of (eng?.monsters?.values?.() || [])) {
        if (m && m.isProtectedUdalryk && m.mapId === this.mapId && m.state !== "DEAD" && m.hp > 0) {
          const d = Math.hypot(m.x - this.x, m.y - this.y);
          if (d < bestDist) {
            bestDist = d;
            nearestUdalryk = m;
          }
        }
      }
      if (nearestUdalryk) {
        const dx = nearestUdalryk.x - this.x;
        const dy = nearestUdalryk.y - this.y;
        const dist = Math.hypot(dx, dy);
        this.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up");
        if (dist > (this.attackRange || 72)) {
          const spd = (this.moveSpeed || 135) * (dt / 1000);
          this.x += (dx / dist) * spd;
          this.y += (dy / dist) * spd;
          this.state = "CHASE";
          this.isMoving = true;
        } else {
          this.isMoving = false;
          this.state = "ATTACK";
          if (!this.lastAttackTime || (now - this.lastAttackTime) >= (this.attackCooldownMs || 1150)) {
            this.lastAttackTime = now;
            const hitDmg = Math.max(1, Number(this.attack || this.template?.attack_power || 760));
            nearestUdalryk.hp = Math.max(0, nearestUdalryk.hp - hitDmg);
            eng?.io?.to(this.mapId).emit("combat_event", {
              type: "monster_attack",
              monsterId: this.instanceId,
              monsterName: this.template?.name || "Nocnica (Mini Boss)",
              targetMonsterId: nearestUdalryk.instanceId,
              damage: hitDmg,
              x: nearestUdalryk.x,
              y: nearestUdalryk.y
            });
            if (nearestUdalryk.hp <= 0) {
              eng?.onUdalrykDied?.(nearestUdalryk);
            }
          }
        }
        return;
      }
    }

    // Hym: Sombra da Culpa — Arena NPC ("Jarl Possesso") com barra de HP verde
    if (this.specialBehaviors.hymArenaNpc && this.state === "CHASE" && this.hp > 0 && this.gameEngine?.monsters) {
      if (!this._hymNpcId || !this.gameEngine.monsters.has(this._hymNpcId)) {
        const npcId = `arena_npc_jarl_${this.instanceId}`;
        const npcPos = this.mapManager ? this.mapManager.findNearestWalkable(this.mapId, this.spawnX - 90, this.spawnY + 40, 5) : { x: this.spawnX - 90, y: this.spawnY + 40 };
        const npcTpl = {
          id: 'jarl_possesso', code: 'jarl_possesso', name: 'Jarl Possesso', type: 'human',
          level: 95, max_hp: 15000, attack_power: 0, defense: 180, move_speed: 0,
          aggro_radius: 0, attack_range: 0, attack_cooldown_ms: 99999, exp_reward: 0,
          sprite_key: 'crach', behavior: 'stationary', frame_w: 256, frame_h: 256, scale: 0.28, is_boss: 0, respawn_sec: 9999
        };
        const npcMon = new Monster(npcId, 'jarl_possesso', npcPos.x, npcPos.y, this.mapId, npcTpl, this.mapManager, {
          isTemporarySummon: true,
          summonExpiresAt: now + 300000
        });
        npcMon.gameEngine = this.gameEngine;
        npcMon.isArenaNpc = true;
        npcMon.isAlliedSummon = true;
        this.gameEngine.monsters.set(npcId, npcMon);
        this._hymNpcId = npcId;
      } else {
        const npcMon = this.gameEngine.monsters.get(this._hymNpcId);
        if (npcMon && (npcMon.state === "DEAD" || npcMon.hp <= 0) && !this._hymNpcDeadTriggered) {
          this._hymNpcDeadTriggered = true;
          this.hp = Math.min(this.maxHp, this.hp + Math.round(this.maxHp * 0.30));
          this.atkStackPct = 10;
          this.atkStacks = Math.min(10, (this.atkStacks || 0) + 5);
        }
      }
    }
    if (this.specialBehaviors.hourglassWipeSec > 0 && this.combatStartTime > 0 && this.hp > 0 && !this._hourglassWiped) {
      if (now - this.combatStartTime >= Number(this.specialBehaviors.hourglassWipeSec) * 1000) {
        this._hourglassWiped = true;
        if (playersMap) {
          for (const p of playersMap.values()) {
            if (p.mapId === this.mapId && !p.isDead && p.hp > 0 && this.isPlayerEngagedInFight(p, playersMap)) {
              const eng = spatialCtx?.engine || this.gameEngine;
              eng?.damagePlayer ? eng.damagePlayer(p, 999999, { ignoreArmor: true, bypassShield: true }, this.name || "Ampulheta") : p.takeDamage(999999, true, { ignoreArmor: true, bypassShield: true });
            }
          }
        }
      }
    }
    if (this.specialBehaviors.seismicSensor && this.state === "CHASE" && playersMap) {
      if (!this._seismicWatch) this._seismicWatch = new Map();
      for (const p of playersMap.values()) {
        if (p.mapId !== this.mapId || p.isDead || p.hp <= 0) continue;
        if (this.mapManager?.isInSafeZone(p.mapId, p.x, p.y)) continue;
        const rec = this._seismicWatch.get(p.id);
        if (!rec || Math.hypot(p.x - rec.x, p.y - rec.y) > 12) {
          this._seismicWatch.set(p.id, { x: p.x, y: p.y, since: now });
        } else if (now - rec.since >= 3000) {
          this._seismicWatch.set(p.id, { x: p.x, y: p.y, since: now });
          p.applyCC?.("knockdown", 1500);
          const eng = spatialCtx?.engine || this.gameEngine;
          eng?.damagePlayer ? eng.damagePlayer(p, Math.round(p.maxHp * 0.18), { ignoreArmor: true }, this.name || "Sensor Sísmico") : p.takeDamage(Math.round(p.maxHp * 0.18), false, { ignoreArmor: true });
        }
      }
    }
    if (this.specialBehaviors.oriannaRedMist && !this._redMistTriggered && this.hp > 0 && this.hp <= this.maxHp * 0.20) {
      this._redMistTriggered = true;
      this.intangibleUntil = now + 2000;
      this.attack = Math.round(this.attack * 1.30);
      this.magicAtk = Math.round(this.magicAtk * 1.30);
    }
    if (this.specialBehaviors.broomFlightToggleMs > 0 && this.state === "CHASE") {
      if (!this._lastFlightToggle) this._lastFlightToggle = now;
      if (now - this._lastFlightToggle >= Number(this.specialBehaviors.broomFlightToggleMs)) {
        this._lastFlightToggle = now;
        this.isFlying = !this.isFlying;
        if (this.isFlying) this.ccEffects?.delete?.("slow");
      }
    }
    if (this.specialBehaviors.lowHpFrenzyPct > 0 && !this._frenzyActive && this.hp > 0 && this.hp <= this.maxHp * (Number(this.specialBehaviors.lowHpFrenzyPct) / 100)) {
      this._frenzyActive = true;
      this.attackCooldownMs = Math.max(600, Math.round(this.attackCooldownMs * 0.75));
      this.moveSpeed = Math.round(this.moveSpeed * 1.25);
    }
    if (this.specialBehaviors.submergeAtHalfHp && !this._submergedOnce && this.hp > 0 && this.hp <= this.maxHp * 0.50) {
      this._submergedOnce = true;
      this.invisibleUntil = now + 1500;
      this.intangibleUntil = now + 1500;
    }

    if (this.specialBehaviors.lowHpRage && !this._lowHpRageActive && this.hp > 0 && this.hp < this.maxHp * 0.45) {
      this._lowHpRageActive = true;
      this.attack = Math.round(this.attack * 1.25);
      this.moveSpeed = Math.round(this.moveSpeed * 1.20);
    }
    if (this.forceFieldUntil && now < this.forceFieldUntil) {
      const antiHealMult = this.ccEffects.has("antiheal") ? 0.2 : 1.0;
      const regenPct = Number(this.forceFieldRegenPctPerSec || 1.8);
      this.hp = Math.min(this.maxHp, this.hp + ((this.maxHp * regenPct) / 100) * antiHealMult * dtSec);
    } else if (this.forceFieldUntil && now >= this.forceFieldUntil) {
      this.forceFieldUntil = 0;
      this.forceFieldBreakRemaining = 0;
    }

    // Executa Passiva de Invisibilidade / Intangibilidade
    const invisDur = this.specialBehaviors.invisibilityDurationMs || 0;
    const invisCd = this.specialBehaviors.invisibilityCooldownMs || 15000;
    if (this.intangibleUntil && now < this.intangibleUntil) {
      this.isInvisible = true;
    } else if (this.invisibleUntil && now < this.invisibleUntil) {
      this.isInvisible = true;
    } else {
      if (this.invisibleUntil && now >= this.invisibleUntil) {
        this.invisibleUntil = 0;
      }
      if (this.intangibleUntil && now >= this.intangibleUntil) {
        this.intangibleUntil = 0;
        this.healOnKillPct = 0;
      }
      if (invisDur > 0) {
        if (!this.lastInvisTime) this.lastInvisTime = now;
        const cycle = (now - this.lastInvisTime) % (invisDur + invisCd);
        this.isInvisible = cycle < invisDur;
      } else {
        this.isInvisible = false;
      }
    }

    // 2. Limpeza de CCs, DoTs e Buffs expirados
    for (const [effect, expiresAt] of this.ccEffects.entries()) {
      if (now >= expiresAt) {
        this.ccEffects.delete(effect);
        if (effect === "taunt") this.tauntedByPlayerId = null;
      }
    }
    for (const [dotKey, dotData] of this.dotEffects.entries()) {
      if (now >= dotData.expiresAt) {
        if ((dotData.accumMs || 0) >= 250 && this.state !== "DEAD") {
          const frac = Math.min(1, (dotData.accumMs || 0) / 1000);
          const resDmg = Math.max(1, Math.round(dotData.dps * frac));
          const dotRes = this.takeDamage(resDmg, dotData.attacker || null, dotKey === "burn", "dot", { isDot: true });
          if (spatialCtx?.onMonsterDotTick && dotRes.damageTaken > 0) {
            spatialCtx.onMonsterDotTick(this, dotRes.damageTaken, dotKey, dotRes.isDead, dotData.attacker || null);
          }
          if (dotRes.isDead) {
            this.dotEffects.delete(dotKey);
            return;
          }
        }
        this.dotEffects.delete(dotKey);
      } else {
        dotData.accumMs = (dotData.accumMs || 0) + dt;
        if (dotData.accumMs >= 1000 && this.state !== "DEAD") {
          const ticks = Math.floor(dotData.accumMs / 1000);
          dotData.accumMs -= ticks * 1000;
          const dotDmg = Math.max(1, Math.round(dotData.dps * ticks));
          const dotRes = this.takeDamage(dotDmg, dotData.attacker || null, dotKey === "burn", "dot", { isDot: true });
          if (spatialCtx?.onMonsterDotTick && (dotRes.damageTaken > 0 || dotRes.isDead)) {
            spatialCtx.onMonsterDotTick(this, dotRes.damageTaken, dotKey, dotRes.isDead, dotData.attacker || null);
          }
          if (dotRes.isDead) return;
        }
      }
    }
    for (const [buffKey, expiresAt] of this.buffs.entries()) {
      if (now >= expiresAt) {
        this.buffs.delete(buffKey);
      }
    }

    // Se estiver sob Provocação (Taunt), força o foco no provocador
    if (this.ccEffects.has("taunt") && this.tauntedByPlayerId) {
      this.targetPlayerId = this.tauntedByPlayerId;
      if (this.state === "IDLE" || this.state === "RETURNING") {
        this.state = "CHASE";
      }
    }

    // Se estiver atordoado (stun) ou congelado (freeze), não se move nem ataca
    if (this.ccEffects.has("stun") || this.ccEffects.has("freeze")) {
      this.isMoving = false;
      return;
    }

    // 2.5 IA de Mascote Aliado (Aura de Necromancia — Arminho / Invocações Temporárias): acompanha o dono e ataca inimigos dele, nunca jogadores
    if ((this.isAllyPet || this.isAlliedSummon) && this.ownerPlayerId) {
      if (this.ursullaCharmExpiresAt && now >= this.ursullaCharmExpiresAt) {
        this.isAllyPet = false;
        this.isAlliedSummon = false;
        this.ownerPlayerId = null;
        this.ursullaCharmExpiresAt = 0;
        this.targetPlayerId = null;
        this.state = "IDLE";
        return;
      }
      if (this.isTemporarySummon && this.expiresAt && now >= this.expiresAt) {
        this.state = "DEAD";
        spatialCtx?.engine?.monsters?.delete(this.instanceId);
        return;
      }
      let owner = null;
      for (const p of playersMap.values()) {
        if (p && p.id === this.ownerPlayerId) { owner = p; break; }
      }
      if (!owner || owner.isDead || owner.hp <= 0) {
        this.isMoving = false;
        return;
      }
      if (owner.mapId && this.mapId !== owner.mapId) {
        this.mapId = owner.mapId;
        this.x = owner.x + 36;
        this.y = owner.y + 18;
      }
      // Procura inimigo que o dono está enfrentando (atacando ou sendo atacado)
      let enemyTarget = null;
      let bestDist = 340;
      const monMap = spatialCtx?.engine?.monsters;
      if (monMap) {
        for (const m of monMap.values()) {
          if (!m || m.isAllyPet || m.isAlliedSummon || m.state === "DEAD" || m.hp <= 0 || m.mapId !== this.mapId) continue;
          if (m.ownerPlayerId && m.ownerPlayerId !== owner.id) continue;
          const fightingOwner = m.targetPlayerId === owner.id || m.damageContributors?.has(owner.id);
          const ownerInCombat = (now - Number(owner.lastCombatTime || 0)) < 6000;
          const dOwner = Math.hypot(m.x - owner.x, m.y - owner.y);
          if (fightingOwner || (ownerInCombat && dOwner <= 220)) {
            if (dOwner < bestDist) {
              bestDist = dOwner;
              enemyTarget = m;
            }
          }
        }
      }
      if (enemyTarget) {
        const dx = enemyTarget.x - this.x;
        const dy = enemyTarget.y - this.y;
        const dist = Math.hypot(dx, dy);
        this.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up");
        if (dist > Math.max(48, this.attackRange || 55)) {
          this.isMoving = true;
          this.state = "CHASE";
          this.moveWithSliding(dx, dy, Math.max(this.moveSpeed, owner.moveSpeed || 120) * (dt / 1000));
        } else {
          this.isMoving = false;
          this.state = "ATTACK";
          if (now - (this.lastAttackTime || 0) >= (this.attackCooldown || 1200)) {
            this.lastAttackTime = now;
            const isOwl = this.allyRole === "coruja_arcana";
            const petDmg = isOwl
              ? Math.max(16, Math.round((owner.magicAtk || owner.attack || 35) * 0.95))
              : Math.max(12, Math.round(this.attack || 25));
            const res = enemyTarget.takeDamage?.(petDmg, owner, isOwl, isOwl ? "magic" : "physical", {});
            if (isOwl && enemyTarget.state !== "DEAD" && typeof enemyTarget.applyCC === "function") {
              enemyTarget.applyCC(Math.random() < 0.5 ? "mark" : "blind", 4500, { attacker: owner });
            }
            spatialCtx?.engine?.io?.to(this.mapId).emit("combat_event", {
              type: "combat_hit",
              attackerId: owner.id,
              targetId: enemyTarget.instanceId,
              damage: res?.damageTaken ?? petDmg,
              isCrit: false,
              isDead: Boolean(res?.isDead || enemyTarget.hp <= 0),
              x: enemyTarget.x,
              y: enemyTarget.y
            });
            if (enemyTarget.hp <= 0 && spatialCtx?.engine?.handleMonsterDeath) {
              spatialCtx.engine.handleMonsterDeath(enemyTarget, owner).catch((err) => console.error("[DEATH ERR]", err));
            }
          }
        }
      } else {
        const followX = owner.x - 36;
        const followY = owner.y + 18;
        const dx = followX - this.x;
        const dy = followY - this.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 280) {
          this.x = followX;
          this.y = followY;
          this.isMoving = false;
        } else if (dist > 28) {
          this.isMoving = true;
          this.state = "CHASE";
          this.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up");
          this.moveWithSliding(dx, dy, Math.max(this.moveSpeed, owner.moveSpeed || 125) * (dt / 1000));
        } else {
          this.isMoving = false;
          this.state = "IDLE";
        }
      }
      return;
    }

    // Verdum e Lúgubre são 100% decorativos: nunca entram em aggro, nunca atacam e nunca saem do spawn
    if (this.isUnstuckDisabled()) {
      this.targetPlayerId = null;
      this.isMoving = false;
      this.state = "IDLE";
      this.x = this.spawnX;
      this.y = this.spawnY;
      return;
    }

    // 3. Validação do Alvo Atual (playersMap é indexado por socketId; targetPlayerId é characterId)
    let target = this.resolveTargetPlayer(playersMap);

    // Se o alvo morreu, saiu do mapa ou entrou em uma Zona Segura, limpa imediatamente aggro e retorna ao spawn
    const targetInSafeZone = Boolean(!this.ownerPlayerId && target && this.mapManager?.isInSafeZone(this.mapId, target.x, target.y));
    if (!target || target.hp <= 0 || target.isDead || target.mapId !== this.mapId || targetInSafeZone) {
      if (this.targetPlayerId) {
        this.targetPlayerId = null;
      }
      target = null;

      // Monstros agressivos procuram alvos no raio de aggro (via SpatialHash O(1) quando disponível).
      // Monstros passivos/neutros NUNCA procuram alvos por proximidade — apenas atacam se forem atacados!
      // Exceção: eventos fechados / instâncias (Conjunção / Caçada / Dono específico)
      const isClosedEventAggro = Boolean(this.ownerPlayerId || this.isConjunctionBoss);
      const isAggro = (this.behavior === "aggressive" || (isClosedEventAggro && this.behavior !== "passive" && this.behavior !== "neutral"));
      if (isAggro) {
        let closestDist = this.aggroRadius;
        const candidates = spatialCtx?.playerHash
          ? spatialCtx.playerHash.queryRadius(this.x, this.y, this.aggroRadius)
          : playersMap.values();
        for (const player of candidates) {
          if (this.ownerPlayerId && player.id !== this.ownerPlayerId) continue;
          if (player.gmInvisible) continue;
          if (player.hp <= 0 || player.isDead || player.mapId !== this.mapId) continue;
          if (player.buffs?.has("stealth") || player.getEquippedPassives?.().foxStealth) continue;
          if (!this.isLocalCowPunisher && player.spawnProtectionUntil && now < player.spawnProtectionUntil) continue;
          if (player.isLoadingMap && player.mapLoadStartedAt > 0 && (now - player.mapLoadStartedAt) <= 15000) continue;
          if (!this.isLocalCowPunisher && player.aggroIsolationUntil && now < player.aggroIsolationUntil) continue;
          if (!this.ownerPlayerId && this.mapManager?.isInSafeZone(this.mapId, player.x, player.y)) continue;
          // Limite específico para lobos em encruzilhadadopomar: máximo 2 lobos atacando/perseguindo o mesmo jogador
          const isLoboEncruzilhada = this.mapId === "encruzilhadadopomar"
            && String(this.template?.code || this.template?.id || this.code || this.id || "").toLowerCase().includes("lobo");
          if (isLoboEncruzilhada) {
            const mons = spatialCtx?.engine?.monsters || this.gameEngine?.monsters;
            if (mons) {
              let wolfAggroCount = 0;
              for (const om of mons.values()) {
                if (om !== this && om.state !== "DEAD" && om.mapId === "encruzilhadadopomar" && om.targetPlayerId === player.id) {
                  const omCode = String(om.template?.code || om.template?.id || om.code || om.id || "").toLowerCase();
                  if (omCode.includes("lobo")) wolfAggroCount++;
                }
              }
              if (wolfAggroCount >= 2) continue;
            }
          }
          // Limite rígido O(1) de monstros por jogador (zero loop aninhado -> zero lag!)
          const maxAggro = getMaxAggroPerPlayer();
          const aggroMap = spatialCtx?.aggroCountByPlayer;
          const curAggro = aggroMap
            ? (aggroMap.get(player.id) || 0)
            : this.countMonstersTargetingPlayer(player.id, spatialCtx?.engine?.monsters);
          if (curAggro >= maxAggro) {
            continue;
          }
          const dist = Math.hypot(player.x - this.x, player.y - this.y);
          if (dist <= closestDist) {
            closestDist = dist;
            target = player;
          }
        }
        if (target) {
          this.targetPlayerId = target.id;
          this.state = "CHASE";
          target.lastCombatTime = now;
          if (spatialCtx?.aggroCountByPlayer) {
            spatialCtx.aggroCountByPlayer.set(target.id, (spatialCtx.aggroCountByPlayer.get(target.id) || 0) + 1);
          }
          if (!this.combatStartTime) this.combatStartTime = now;
          this.onAcquireAggro(target, spatialCtx);
        }
      }

      // Se não há alvo e não está em retorno/descanso, volta ao spawn imediatamente
      if (!target && this.state !== "RETURNING" && this.state !== "IDLE" && this.state !== "DEAD") {
        this.targetPlayerId = null;
        this.state = "RETURNING";
        this.isMoving = true;
      }
    }

    // Avalia regras dinâmicas onTimer SOMENTE quando o monstro está ativamente em combate
    if ((this.state === "CHASE" || this.state === "ATTACK") && Boolean(target)) {
      this.evaluateRules("onTimer", { playersMap, dtSec, engine: spatialCtx?.engine || this.gameEngine });
    }
    if (target) {
      if (!this.combatStartTime) this.combatStartTime = now;

      // Fetulho: secretSkipToLastBarIfMapCleared (se jogador/grupo já matou todos os monstros do mapa, pula para Fase 3)
      if (!this.secretPhaseChecked && this.specialBehaviors.secretSkipToLastBarIfMapCleared && this.totalPhaseBars > 1) {
        this.secretPhaseChecked = true;
        const eng = spatialCtx?.engine || this.gameEngine;
        if (eng?.hasClearedMapMonsters?.(target, this.mapId)) {
          this.currentPhaseBar = this.totalPhaseBars;
          this.latestShout = { text: "O mapa foi purgado... Fase Final despertada!", time: now };
        }
      }

      // Gárgula: regenIfNotKilledSec (se ficar X segundos em combate sem morrer, cura 100%)
      if (this.specialBehaviors.regenIfNotKilledSec > 0 && (now - this.combatStartTime) >= this.specialBehaviors.regenIfNotKilledSec * 1000) {
        this.hp = this.maxHp;
        this.combatStartTime = now;
        this.latestShout = { text: "A pedra se recompõe por completo!", time: now };
      }

      // Ekkimu: critCheckRegenBar (a cada intervalSec abre janela de windowSec; sem crítico = cura 100%)
      if (this.specialBehaviors.critCheckRegenBar) {
        const { intervalSec = 40, windowSec = 30 } = this.specialBehaviors.critCheckRegenBar;
        if (!this.critCheckNextAt) this.critCheckNextAt = now + intervalSec * 1000;
        if (this.critCheckWindowEnd > 0) {
          if (now >= this.critCheckWindowEnd) {
            if (!this.critCheckHitCrit) {
              this.hp = this.maxHp;
              this.latestShout = { text: "Nenhum golpe crítico! Regeneração total!", time: now };
            }
            this.critCheckWindowEnd = 0;
            this.critCheckHitCrit = false;
            this.critCheckNextAt = now + intervalSec * 1000;
          }
        } else if (now >= this.critCheckNextAt) {
          this.critCheckWindowEnd = now + windowSec * 1000;
          this.critCheckHitCrit = false;
          this.latestShout = { text: `Acerte um CRÍTICO em ${windowSec}s ou me curarei!`, time: now };
        }
      }

      // Aracna Venenosa / Harrisi: pullFleeingTarget (puxa alvo fugindo para frente)
      if (this.specialBehaviors.pullFleeingTarget && now - this.lastPullTime >= 6000) {
        const dPull = Math.hypot(target.x - this.x, target.y - this.y);
        if (dPull > this.attackRange + 55 && dPull <= 320) {
          this.lastPullTime = now;
          this.executeActions([{ type: "pull" }], { player: target, playersMap, engine: spatialCtx?.engine || this.gameEngine });
        }
      }

      // Combustão Tóxica (poisonCombustion): abaixo de hpBelowPct ativa janela de dano multiplicado
      if (this.specialBehaviors.poisonCombustion && !this.poisonCombustionTriggered) {
        const pc = this.specialBehaviors.poisonCombustion;
        if ((this.hp / Math.max(1, this.maxHp)) * 100 <= pc.hpBelowPct) {
          this.poisonCombustionTriggered = true;
          this.poisonCombustionUntil = now + (pc.durationMs || 15000);
          this.latestShout = { text: "Combustão tóxica!", time: now };
        }
      }

      // Ciclo Sequencial Estrito (ex.: Demônio 1->2->3)
      if (this.specialBehaviors.sequentialCycle && !this.ccEffects.has("silence")) {
        const sc = this.specialBehaviors.sequentialCycle;
        const stepInterval = Number(sc.intervalMs) || 8000;
        if (!this.lastSequenceAt) this.lastSequenceAt = now;
        if (Array.isArray(sc.steps) && sc.steps.length > 0 && (now - this.lastSequenceAt) >= stepInterval) {
          this.lastSequenceAt = now;
          const step = sc.steps[this.sequenceIndex % sc.steps.length];
          this.sequenceIndex = (this.sequenceIndex + 1) % sc.steps.length;
          if (step && (!step.chance || Math.random() <= step.chance)) {
            this.executeActions(step.actions, { player: target, playersMap, engine: spatialCtx?.engine || this.gameEngine });
          }
        }
      }

      this.evaluateRules("onHpBelow", { player: target, playersMap, dtSec, engine: spatialCtx?.engine || this.gameEngine });
      this.evaluateRules("onTargetDistance", { player: target, playersMap, dtSec, engine: spatialCtx?.engine || this.gameEngine });
    }

    // Executa Fuga quando HP estiver abaixo do limiar (ex: 30%) ou sob efeito de Medo (Fear)
    const fleeThreshold = this.specialBehaviors.fleeBelowHpPercent || 0;
    const shouldFlee = (fleeThreshold > 0 && target && (this.hp / this.maxHp) <= (fleeThreshold / 100));
    this.isFleeing = shouldFlee || (this.fleeUntil && now < this.fleeUntil) || this.ccEffects.has("fear");
    if (this.isFleeing && target && !this.ccEffects.has("root")) {
      const fx = this.x - target.x;
      const fy = this.y - target.y;
      const step = this.speed * 1.15 * dtSec;
      this.moveWithSliding(fx, fy, step);
      this.facing = Math.abs(fx) > Math.abs(fy) ? (fx > 0 ? "right" : "left") : (fy > 0 ? "down" : "up");
      this.isMoving = true;
      this.checkAntiStuck(dt);
      return;
    }

    // Executa Teletransporte tático para perto do alvo
    const tpCd = this.specialBehaviors.teleportCooldownMs || 0;
    if (tpCd > 0 && target && this.state === "CHASE" && !this.isUnstuckDisabled()) {
      if (!this.lastTeleportTime) this.lastTeleportTime = now;
      if (now - this.lastTeleportTime >= tpCd) {
        this.lastTeleportTime = now;
        const angle = Math.random() * Math.PI * 2;
        const offset = 40 + Math.random() * 30;
        const rawTx = target.x + Math.cos(angle) * offset;
        const rawTy = target.y + Math.sin(angle) * offset;
        const freeTp = this.mapManager ? this.mapManager.findNearestWalkable(this.mapId, rawTx, rawTy, 6, { avoidSafeZone: true }) : { x: rawTx, y: rawTy };
        this.x = freeTp.x;
        this.y = freeTp.y;
        this.teleported = true;
        if (this.specialBehaviors.invulnOnTeleportMs > 0) {
          this.intangibleUntil = now + Number(this.specialBehaviors.invulnOnTeleportMs);
        }
      } else {
        this.teleported = false;
      }
    } else {
      this.teleported = false;
    }

    // 4. Execução dos Comportamentos da FSM
    if (this.state === "CHASE" && target) {
      const dx = target.x - this.x;
      const dy = target.y - this.y;
      const dist = Math.hypot(dx, dy);

      // Verificação de Limite de Perseguição (se tomou dano à distância recentemente, expande o leash em +320px para perseguir o agressor)
      const distFromSpawn = Math.hypot(this.x - this.spawnX, this.y - this.spawnY);
      const cfgLeash = Number(gameData.settings?.get("monster_max_leash_px"));
      const baseLeash = (Number.isFinite(cfgLeash) && cfgLeash >= 200)
        ? Math.max(cfgLeash, this.leashRange)
        : Math.max(650, this.leashRange * 1.5);
      const underRecentFire = (now - (this.lastDamageTime || 0)) < 8000;
      const maxLeashDist = underRecentFire ? (baseLeash + 320) : baseLeash;
      if (distFromSpawn > maxLeashDist) {
        this.targetPlayerId = null;
        this.state = "RETURNING";
        this.isMoving = true;
        return;
      }

      // Direção do sprite
      if (Math.abs(dx) > Math.abs(dy)) {
        this.facing = dx > 0 ? "right" : "left";
      } else {
        this.facing = dy > 0 ? "down" : "up";
      }

      // Ao alcance de ataque ou skill: prioriza skill1/skill2 fora de cooldown antes do ataque básico
      const readySkill = (now - this.lastAttackTime >= this.attackCooldown) ? this.pickReadySkill(dist, now) : null;
      const combatRingDist = Math.max(24, this.attackRange);
      if (readySkill || dist <= combatRingDist) {
        this.isMoving = false;
        if (now - this.lastAttackTime >= this.attackCooldown) {
          this.lastAttackTime = now;
          this.evaluateRules("onAttack", { player: target, playersMap, engine: spatialCtx?.engine || this.gameEngine });
          if (onMonsterAttack) {
            onMonsterAttack(this, target, readySkill);
          }
          // Debuffs reais de monstros (20%–35% de chance conforme espécie)
          if (target && !target.isDead && typeof target.applyCC === "function") {
            const mCode = String(this.template?.code || this.code || "").toLowerCase();
            let debuffSpec = null;
            if (/afogador|damadapeste|arachna|aracna|bruxaquatica|carnical|endriuga|harrisi/.test(mCode)) {
              debuffSpec = { key: "poison", chance: 0.30, dur: 5000 };
            } else if (/aparicao|jenny|liche|bruxasepulcral|nithral/.test(mCode)) {
              debuffSpec = { key: "slow", chance: 0.25, dur: 4500 };
            } else if (/lobo|urso|grifo|cocatriz|ekkimu|fiend|fetulho|barghest/.test(mCode)) {
              debuffSpec = { key: "bleed", chance: 0.22, dur: 5000 };
            }
            if (debuffSpec && Math.random() < debuffSpec.chance) {
              const applied = target.applyCC(debuffSpec.key, debuffSpec.dur);
              if (applied) {
                const engIo = (spatialCtx?.engine || this.gameEngine)?.io;
                engIo?.to(this.mapId).emit("combat_event", {
                  type: "debuff_applied",
                  playerId: target.id,
                  effect: debuffSpec.key,
                  durationMs: debuffSpec.dur
                });
                if (target.socketId) {
                  engIo?.to(target.socketId).emit("self_stats", target.toSelfStats());
                }
              }
            }
            if ((this.isBoss || this.template?.is_boss) && Math.random() < 0.15) {
              const dispApplied = target.applyCC("dispel", 1000);
              if (dispApplied) {
                const engIo = (spatialCtx?.engine || this.gameEngine)?.io;
                engIo?.to(this.mapId).emit("combat_event", {
                  type: "debuff_applied",
                  playerId: target.id,
                  effect: "dispel",
                  durationMs: 1000
                });
                if (target.socketId) {
                  engIo?.to(target.socketId).emit("self_stats", target.toSelfStats());
                }
              }
            }
          }
        }
      } else if (!this.ccEffects.has("root") && !this.isUnstuckDisabled()) {
        // Persegue em direção ao jogador com colisão deslizante (X e Y independentes)
        let currentSpeed = this.speed * 0.82;
        if (this.buffs.has("buff_speed")) currentSpeed *= 1.35;
        if (this.specialBehaviors.rushParalyzedTarget && (target.buffs?.has("paralyze") || target.buffs?.has("stun"))) {
          currentSpeed *= 1.85;
        }
        if (this.ccEffects.has("slow")) currentSpeed *= 0.5;

        const step = currentSpeed * dtSec;
        const prevUx = this.x;
        const prevUy = this.y;
        this.moveWithSliding(dx, dy, step);
        this.isMoving = true;
        if (!this.isUnstuckDisabled() && Math.hypot(this.x - prevUx, this.y - prevUy) < 0.8) {
          this._stuckTimerMs = (this._stuckTimerMs || 0) + dt;
          if (this._stuckTimerMs >= 4500) {
            const safeSp = this.mapManager?.findNearestWalkableTile?.(this.mapId, this.spawnX, this.spawnY, 96);
            this.x = safeSp ? safeSp.x : this.spawnX;
            this.y = safeSp ? safeSp.y : this.spawnY;
            this._stuckTimerMs = 0;
            this.isMoving = false;
          }
        } else {
          this._stuckTimerMs = 0;
        }
      } else {
        this.isMoving = false;
        this._stuckTimerMs = 0;
      }
    } else if (this.state === "RETURNING") {
      if (this.isUnstuckDisabled()) {
        this.x = this.spawnX;
        this.y = this.spawnY;
        this.state = "IDLE";
        this.isMoving = false;
        this.targetPlayerId = null;
        return;
      }
      // Retorna ao ninho com regeneração gradual (apenas se não estiver em combate ativo nos últimos 3.5 segundos)
      const dx = this.spawnX - this.x;
      const dy = this.spawnY - this.y;
      const dist = Math.hypot(dx, dy);

      if (now - this.lastDamageTime >= 3500) {
        const antiHealMult = this.ccEffects.has("antiheal") ? 0.2 : 1.0;
        this.hp = Math.min(this.maxHp, this.hp + (this.maxHp * 0.15 * antiHealMult) * dtSec);
      }

      if (dist < 10) {
        this.x = this.spawnX;
        this.y = this.spawnY;
        this.targetWanderX = this.spawnX;
        this.targetWanderY = this.spawnY;
        if (now - this.lastDamageTime >= 3500) {
          this.hp = this.maxHp;
        }
        this.state = "IDLE";
        this.isMoving = false;
        this.targetPlayerId = null;
        this.resetCombatState();
      } else {
        const step = this.speed * 0.9 * dtSec;
        this.moveWithSliding(dx, dy, step);
        this.isMoving = true;
        this.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up");
      }
    } else if (this.state === "IDLE") {
      // Patrulha curta lenta ao redor do ponto de spawn (35px–85px, ~35% da velocidade, com pausas naturais)
      const effectiveRoam = (this.roamRadius && this.roamRadius > 0)
        ? Math.min(120, Math.max(35, Number(this.roamRadius)))
        : (this.isBoss ? 45 : 70);

      this.idleTimer -= dt;
      if (this.idleTimer <= 0) {
        this.idleTimer = 2800 + Math.random() * 3200;
        const angle = Math.random() * Math.PI * 2;
        const radius = 35 + Math.random() * Math.max(10, effectiveRoam - 35);
        const candX = this.spawnX + Math.cos(angle) * radius;
        const candY = this.spawnY + Math.sin(angle) * radius;
        if (!this.isPositionBlocked(candX, candY)) {
          this.targetWanderX = candX;
          this.targetWanderY = candY;
        } else {
          this.targetWanderX = this.spawnX;
          this.targetWanderY = this.spawnY;
        }
      }

      const dx = (this.targetWanderX ?? this.spawnX) - this.x;
      const dy = (this.targetWanderY ?? this.spawnY) - this.y;
      const dist = Math.hypot(dx, dy);

      if (dist > 4) {
        const step = (this.speed * 0.36) * dtSec;
        const moved = this.moveWithSliding(dx, dy, step);
        if (moved < 0.05) {
          this.targetWanderX = this.spawnX;
          this.targetWanderY = this.spawnY;
          this.idleTimer = 1800 + Math.random() * 1500;
          this.isMoving = false;
        } else {
          this.isMoving = true;
          if (Math.abs(dx) > Math.abs(dy)) {
            this.facing = dx > 0 ? "right" : "left";
          } else {
            this.facing = dy > 0 ? "down" : "up";
          }
        }
      } else {
        this.isMoving = false;
      }
    }

    // Padrão MMORPG 2D: sem colisão sólida monstro <-> monstro (entidades colidem apenas com obstáculos do mapa via isBlocked)

    // Passiva leaveGroundTrail: cria trilhas viscosas/tóxicas no chão enquanto o monstro se move
    if (this.isMoving && this.specialBehaviors?.leaveGroundTrail) {
      const trail = this.specialBehaviors.leaveGroundTrail;
      const intervalMs = Math.max(300, Number(trail.intervalMs || 700));
      if (now - (this._lastGroundTrailAt || 0) >= intervalMs) {
        this._lastGroundTrailAt = now;
        const eng = spatialCtx?.engine || this.gameEngine;
        eng?.spawnGroundZone?.({
          type: "monster_hazard",
          vfx: trail.vfx || "pvfx:ground/slime-trail",
          mapId: this.mapId,
          x: this.x,
          y: this.y,
          radius: Math.max(20, Number(trail.radius || 34)),
          durationMs: Math.max(800, Number(trail.durationMs || 5000)),
          debuffs: Array.isArray(trail.debuffs) ? trail.debuffs : [],
          damagePerTick: Number(trail.damagePerTick || 0),
          ownerId: this.instanceId,
          broadcast: true
        });
      }
    }

    // Detector Anti-Stuck: impede qualquer monstro de ficar travado > 1.5s em árvores/bordas
    this.checkAntiStuck(dt);
  }

  /**
   * Fase 5 (5.1): Separação suave entre monstros próximos para formar arco sem sobreposição total, respeitando paredes.
   */
  applySoftMonsterSeparation(dtSec, monsterHash) {
    const minSep = 30;
    const neighbors = monsterHash.queryRadius(this.x, this.y, minSep + 8);
    if (neighbors.length <= 1) return;

    let pushX = 0;
    let pushY = 0;
    let maxOverlap = 0;
    for (let i = 0; i < neighbors.length; i++) {
      const other = neighbors[i];
      if (other === this || other.state === "DEAD" || other.mapId !== this.mapId) continue;
      let dx = this.x - other.x;
      let dy = this.y - other.y;
      let dist = Math.hypot(dx, dy);
      if (dist >= minSep) continue;
      if (dist < 0.01) {
        // Desempate determinístico por hash do instanceId para evitar sobreposição exata
        const seed = (String(this.instanceId).charCodeAt(String(this.instanceId).length - 1) || 1) * 1.618;
        dx = Math.cos(seed);
        dy = Math.sin(seed);
        dist = 1;
      }
      const overlap = minSep - dist;
      if (overlap > maxOverlap) maxOverlap = overlap;
      const strength = overlap / minSep;
      pushX += (dx / dist) * strength;
      pushY += (dy / dist) * strength;
    }

    const mag = Math.hypot(pushX, pushY);
    if (mag > 0.01) {
      // Separação reforçada: mantém mínimo ~24-28px entre sprites mesmo em perseguição/combate
      const step = Math.min(20, Math.max(4.5, maxOverlap * 0.45, this.speed * 0.75 * dtSec * Math.min(1.8, mag)));
      const nx = this.x + (pushX / mag) * step;
      const ny = this.y + (pushY / mag) * step;
      if (!this.isPositionBlocked(nx, ny)) {
        this.x = nx;
        this.y = ny;
      } else if (!this.isPositionBlocked(nx, this.y)) {
        this.x = nx;
      } else if (!this.isPositionBlocked(this.x, ny)) {
        this.y = ny;
      }
    }
  }

  getActiveAttackersCount(contextPlayer = null) {
    const engaged = new Set();
    const partyIds = new Set();
    const playersMap = this.gameEngine?.players;
    const playersById = this.gameEngine?.playersById;

    if (contextPlayer && contextPlayer.id) {
      engaged.add(contextPlayer.id);
      if (contextPlayer.partyId) partyIds.add(contextPlayer.partyId);
    }

    if (this.damageContributors && this.damageContributors.size > 0) {
      for (const pid of this.damageContributors.keys()) {
        if (!playersMap && !playersById) {
          engaged.add(pid);
          continue;
        }
        const p = playersById?.get(pid) || playersMap?.get(pid);
        if (p && p.mapId === this.mapId && !p.isDead && p.hp > 0) {
          engaged.add(pid);
          if (p.partyId) partyIds.add(p.partyId);
        }
      }
    }

    // Aliados do mesmo grupo a até 650px do monstro contam como engajados no combate
    if (playersMap && partyIds.size > 0) {
      for (const p of playersMap.values()) {
        if (!p || p.mapId !== this.mapId || p.isDead || p.hp <= 0) continue;
        if (p.partyId && partyIds.has(p.partyId)) {
          if (Math.hypot(p.x - this.x, p.y - this.y) <= 650) {
            engaged.add(p.id);
          }
        }
      }
    }

    return Math.max(1, engaged.size);
  }

  getGroupDamageTakenMultiplier(attackerPlayer = null) {
    const count = Math.min(5, this.getActiveAttackersCount(attackerPlayer));
    if (count <= 1) return 1.0;
    const isBoss = Boolean(this.isBoss || this.template?.is_boss);
    if (isBoss) {
      // Escala dinâmica de HP efetivo para Boss em grupo (2..5 jogadores): 1 + 0.65 * (n - 1)
      return 1 / (1 + 0.65 * (count - 1));
    }
    if (count === 2) return 0.72;
    if (count === 3) return 0.56;
    return 0.44;
  }

  getGroupDamageDealtMultiplier(targetPlayer = null) {
    const count = Math.min(5, this.getActiveAttackersCount(targetPlayer));
    const isBoss = Boolean(this.isBoss || this.template?.is_boss);
    if (count >= 2) {
      // Escala de ATK/MATK para Boss em grupo (2..5 jogadores): 1 + 0.06 * (n - 1)
      return isBoss ? (1 + 0.06 * (count - 1)) : (1 + Math.min(0.40, (count - 1) * 0.12));
    }
    const monLvl = Number(this.level || this.template?.level || 1);
    return monLvl >= 10 ? 1.15 : 1.0;
  }

  takeDamage(amount, attackerPlayer, isMagic = false, damageType = "physical", options = {}) {
    if (this.isUnstuckDisabled()) {
      return { damageTaken: 0, immune: true, isDead: false };
    }
    if (!Number.isFinite(Number(amount)) || Number(amount) <= 0) {
      return { damageTaken: 0, isDead: false };
    }
    if (this.state === "DEAD" || this.hp <= 0 || this._deathHandled) {
      return { damageTaken: 0, isDead: false };
    }

    // Intangibilidade Real (ex.: Liche <34% HP por 20s): anula 100% de TODO dano (inclusive DoT)
    if (this.intangibleUntil && Date.now() < this.intangibleUntil) {
      return { damageTaken: 0, intangible: true, isDead: false };
    }

    if (attackerPlayer && !options.levelScaled) {
      const monLvl = Number(this.level || this.template?.level || 1);
      const plyLvl = Number(attackerPlayer.level || 1);
      if (monLvl > plyLvl) {
        const diff = Math.min(10, monLvl - plyLvl);
        amount = Math.max(1, Math.round(amount * (1 - diff * 0.04)));
      }
    }

    // Campo de Força (ex.: Nithral 70%/35%): reduz dano recebido em 80% e quebra ao acumular dano de ruptura
    if (this.forceFieldUntil && Date.now() < this.forceFieldUntil) {
      const redPct = Math.min(95, Math.max(0, Number(this.forceFieldReductionPct || 80)));
      amount = Math.max(1, Math.round(amount * (1 - redPct / 100)));
      this.forceFieldBreakRemaining = Math.max(0, Number(this.forceFieldBreakRemaining || 0) - amount);
      if (this.forceFieldBreakRemaining <= 0) {
        this.forceFieldUntil = 0;
        this.latestShout = { text: "Campo de Força rompido! A regeneração foi interrompida!", time: Date.now() };
      }
    }

    // Validação de Imunidades Especiais (Passivas IA)
    const immunities = this.specialBehaviors.immunities || [];
    if (immunities.length > 0 && !options.isDot) {
      if (isMagic && immunities.includes("magic")) {
        return { damageTaken: 0, immune: true, isDead: false };
      }
      if (immunities.includes("physical") && (!isMagic || damageType === "physical")) {
        return { damageTaken: 0, immune: true, isDead: false };
      }
      if (attackerPlayer?.weaponType && immunities.includes(attackerPlayer.weaponType)) {
        return { damageTaken: 0, immune: true, isDead: false };
      }
    }

    // Clone errado (Aparição Noturna): atacar o clone errado cura o boss e dissolve o clone
    if (this.isWrongClone && this.parentBossId && !options.isDot) {
      const parent = this.gameEngine?.monsters?.get(this.parentBossId);
      if (parent && parent.state !== "DEAD") {
        parent.hp = Math.min(parent.maxHp, parent.hp + Math.round(parent.maxHp * 0.15));
        parent.latestShout = { text: "Ilusão! Sua lâmina me fortalece!", time: Date.now() };
      }
      this.hp = 0;
      this.state = "DEAD";
      this.isMoving = false;
      this.summonExpiresAt = Date.now();
      return { damageTaken: 0, immune: true, isDead: false, wrongClone: true };
    }

    // Necroso: fireInstantKillExplode (golpe de fogo causa morte instantânea + explosão)
    if (this.specialBehaviors.fireInstantKillExplode && options.isFire && !options.isDot) {
      this.fireExploded = true;
      const lethal = Math.max(1, Math.round(this.hp));
      this.hp = 0;
      this.state = "DEAD";
      this.isMoving = false;
      this.evaluateRules("onDeath", { player: attackerPlayer, engine: this.gameEngine });
      const jitter = (Math.random() * 0.4 - 0.2) * this.respawnSec;
      this.respawnAt = Date.now() + Math.max(5, this.respawnSec + jitter) * 1000;
      return { damageTaken: lethal, isDead: true, reflected: 0, fireExploded: true };
    }

    // Bloqueio / Esquiva Física (physBlockChance / physDodgeChance)
    if (!isMagic && !options.isDot) {
      if (this.specialBehaviors.physBlockChance > 0 && Math.random() * 100 < this.specialBehaviors.physBlockChance) {
        return { damageTaken: 0, blocked: true, isDead: false };
      }
      const flightDodge = (this.isFlying || this.ccEffects?.has?.("flight")) ? 35 : 0;
      const totalPhysDodge = Math.min(75, Number(this.specialBehaviors.physDodgeChance || 0) + flightDodge);
      if (totalPhysDodge > 0 && Math.random() * 100 < totalPhysDodge) {
        return { damageTaken: 0, dodged: true, isDead: false };
      }
    }

    if (this.ccEffects.has("sleep")) this.ccEffects.delete("sleep");
    // Redução de dano pela defesa física ou mágica do monstro (com shreds, def_down, curse, perfuração e vulnerabilidade)
    const rawDefBase = isMagic ? (this.magicDef ?? this.defense) : this.defense;
    let effectiveDefense = (this.buffs.has("buff_defense") || this.buffs.has("def_up")) ? Math.round(rawDefBase * 1.25) : rawDefBase;
    if ((!isMagic && this.ccEffects.has("armor_shred")) || (isMagic && this.ccEffects.has("magic_shred")) || this.ccEffects.has("def_down")) {
      const dPct = Number(gameData?.getStatusEffect?.("def_down")?.potency_pct || 25);
      effectiveDefense = Math.max(0, Math.round(effectiveDefense * (1 - dPct / 100)));
    }
    if (this.ccEffects.has("curse")) {
      const cPct = Number(gameData?.getStatusEffect?.("curse")?.potency_pct || 12);
      effectiveDefense = Math.max(0, Math.round(effectiveDefense * (1 - cPct / 100)));
    }
    if (options.ignoreDef) {
      effectiveDefense = 0;
    } else if (options.armorPenPct && options.armorPenPct > 0) {
      effectiveDefense = Math.max(0, Math.round(effectiveDefense * (1 - Math.min(1, options.armorPenPct))));
    }

    const defScaleConst = 70 + Math.max(0, Number(this.level || 1) - 1) * 1.4;
    const reduction = effectiveDefense / (effectiveDefense + defScaleConst);
    let netDamage = Math.max(1, Math.round(amount * (1 - reduction)));
    if (isMagic && this.specialBehaviors.magicDmgReductionPct > 0) {
      netDamage = Math.max(1, Math.round(netDamage * (1 - Math.min(95, this.specialBehaviors.magicDmgReductionPct) / 100)));
    }
    if (!isMagic && this.specialBehaviors.physDmgReductionPct > 0) {
      netDamage = Math.max(1, Math.round(netDamage * (1 - Math.min(95, this.specialBehaviors.physDmgReductionPct) / 100)));
    }
    if (this.specialBehaviors.backDmgReductionPct > 0 && attackerPlayer) {
      const toAtkAngle = Math.atan2(attackerPlayer.y - this.y, attackerPlayer.x - this.x);
      const facingMap = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 };
      const monAngle = facingMap[this.facing] ?? Math.PI / 2;
      const diff = Math.abs(Math.atan2(Math.sin(toAtkAngle - monAngle), Math.cos(toAtkAngle - monAngle)));
      if (diff > Math.PI * 0.55) {
        netDamage = Math.max(1, Math.round(netDamage * (1 - Math.min(80, Number(this.specialBehaviors.backDmgReductionPct)) / 100)));
      }
    }
    if (this.specialBehaviors.golyatBarrelHelm && options.isCrit && !options.isDot) {
      netDamage = Math.round(netDamage * 2.0);
      this.lastAttackTime = Date.now();
    }
    if (options.isDot && this.specialBehaviors.bleedPoisonDotReductionPct > 0) {
      netDamage = Math.max(1, Math.round(netDamage * (1 - Math.min(90, Number(this.specialBehaviors.bleedPoisonDotReductionPct)) / 100)));
    }
    if (this.specialBehaviors.evasiveDashEveryHits > 0 && !options.isDot && attackerPlayer) {
      this._evasiveHitCount = (this._evasiveHitCount || 0) + 1;
      if (this._evasiveHitCount >= Number(this.specialBehaviors.evasiveDashEveryHits)) {
        this._evasiveHitCount = 0;
        const awayX = this.x - attackerPlayer.x;
        const awayY = this.y - attackerPlayer.y;
        this.moveWithSliding(awayX, awayY, 72);
      }
    }
    if (this.specialBehaviors.shaelmaarShell) {
      if (this._wallCrashUntil && Date.now() < this._wallCrashUntil) {
        netDamage = Math.round(netDamage * 1.5);
      } else {
        netDamage = Math.max(1, Math.round(netDamage * 0.5));
      }
    }
    if (Array.isArray(this.specialBehaviors.graniteShieldThresholds) && this.hp > 0) {
      const hpPctAfter = ((this.hp - netDamage) / Math.max(1, this.maxHp)) * 100;
      if (!this._graniteTriggered) this._graniteTriggered = new Set();
      for (const th of this.specialBehaviors.graniteShieldThresholds) {
        if (!this._graniteTriggered.has(th) && hpPctAfter <= th) {
          this._graniteTriggered.add(th);
          this.shield = (this.shield || 0) + Math.round(this.maxHp * 0.08);
        }
      }
    }
    if (options.isProjectile && !options.isDot) {
      const deflectUntil = this.buffs?.get("deflect_projectiles");
      const hasDeflect = (typeof deflectUntil === "number" && deflectUntil > Date.now()) || Boolean(this.specialBehaviors?.deflectProjectiles);
      if (hasDeflect) {
        return { damageTaken: 0, isDead: false, reflected: 0, deflected: true };
      }
    }
    if (this.specialBehaviors?.clairvoyanceDodgePct > 0 && !options.isDot && Date.now() >= (this._clairvoyanceVulnerableUntil || 0)) {
      let dodgePct = Number(this.specialBehaviors.clairvoyanceDodgePct);
      if (this.code === "dlc_boss_lysandro" && attackerPlayer?.flags?.kaen_glahel_completed) {
        dodgePct = Math.max(0, dodgePct - 15);
      }
      if (Math.random() * 100 < dodgePct) {
        if (attackerPlayer && this.specialBehaviors.counterSlashOnDodge) {
          const eng = this.gameEngine;
          const cntDmg = Math.max(20, Math.round((this.attack || 400) * 0.65));
          eng?.damagePlayer ? eng.damagePlayer(attackerPlayer, cntDmg, {}, `${this.name} (Contra-Corte)`) : attackerPlayer.takeDamage(cntDmg);
        }
        return { damageTaken: 0, isDead: false, reflected: 0, dodged: true };
      }
    }
    if (this.specialBehaviors?.phalanxAllyBonus && !options.isDot && this.gameEngine?.monsters) {
      let nearAllies = 0;
      for (const m of this.gameEngine.monsters.values()) {
        if (m && m.instanceId !== this.instanceId && m.mapId === this.mapId && m.state !== "DEAD" && m.code === this.code && Math.hypot(m.x - this.x, m.y - this.y) <= 160) {
          nearAllies++;
        }
      }
      if (nearAllies > 0) netDamage = Math.max(1, Math.round(netDamage * 0.70));
    }
    if (options.isBasicAttack && !options.isDot && this.specialBehaviors?.basicAttackDodgePct > 0) {
      if (Math.random() * 100 < Number(this.specialBehaviors.basicAttackDodgePct)) {
        return { damageTaken: 0, isDead: false, reflected: 0, dodged: true };
      }
    }
    if (attackerPlayer && !options.isDot && this.specialBehaviors?.rangedDmgReductionPct > 0) {
      const minDist = Number(this.specialBehaviors.rangedMinDist) || 115;
      if (Math.hypot(attackerPlayer.x - this.x, attackerPlayer.y - this.y) > minDist) {
        netDamage = Math.max(1, Math.round(netDamage * (1 - Math.min(80, Number(this.specialBehaviors.rangedDmgReductionPct)) / 100)));
      }
    }
    if (!isMagic && !options.isDot && this.specialBehaviors?.physicalDmgReductionPct > 0) {
      netDamage = Math.max(1, Math.round(netDamage * (1 - Math.min(80, Number(this.specialBehaviors.physicalDmgReductionPct)) / 100)));
    }
    if (options.isProjectile && !options.isDot && this.specialBehaviors?.projectileDmgReductionPct > 0) {
      netDamage = Math.max(1, Math.round(netDamage * (1 - Math.min(80, Number(this.specialBehaviors.projectileDmgReductionPct)) / 100)));
    }
    if (isMagic && !options.isDot && this.specialBehaviors?.magicDmgReductionPct > 0) {
      netDamage = Math.max(1, Math.round(netDamage * (1 - Math.min(80, Number(this.specialBehaviors.magicDmgReductionPct)) / 100)));
    }
    if (!options.isDot && this.specialBehaviors?.determinationMaxHits > 0 && this.hp > 0) {
      this._detHits = (this._detHits || 0) + 1;
      if (this._detHits >= Number(this.specialBehaviors.determinationMaxHits)) {
        this._detHits = 0;
        const eng = this.gameEngine;
        if (eng?.players) {
          for (const pl of eng.players.values()) {
            if (pl && pl.mapId === this.mapId && !pl.isDead && Math.hypot(pl.x - this.x, pl.y - this.y) <= 155) {
              eng.damagePlayer?.(pl, Math.max(40, Math.round((this.attack || 500) * 0.7)), {}, `${this.name} (Onda de Determinação)`);
              pl.applyCC?.("knockback", 700, { fromX: this.x, fromY: this.y, force: 75 });
            }
          }
          eng.io?.to(this.mapId).emit("skill_used", {
            playerId: this.instanceId, skillId: "imlerith_det_wave", skillName: "Armadura do General",
            vfx_key: "anim_Earth5", x: this.x, y: this.y, targetX: this.x, targetY: this.y, targetMode: "aoe_self", aoeRadius: 155
          });
        }
      }
    }
    if (Array.isArray(this.specialBehaviors?.hpThresholdEnrage) && this.hp > 0) {
      const hpPctAfter = ((this.hp - netDamage) / Math.max(1, this.maxHp)) * 100;
      if (!this._enrageThresholds) this._enrageThresholds = new Set();
      for (const th of this.specialBehaviors.hpThresholdEnrage) {
        if (!this._enrageThresholds.has(th) && hpPctAfter <= th) {
          this._enrageThresholds.add(th);
          this._enrageUntil = Date.now() + 8000;
          this.gameEngine?.io?.to(this.mapId).emit("skill_used", {
            playerId: this.instanceId, skillId: "eredin_enrage", skillName: "Rei da Caçada",
            vfx_key: "pvfx:status/arcane-aura", x: this.x, y: this.y, targetX: this.x, targetY: this.y, targetMode: "aoe_self", aoeRadius: 110
          });
        }
      }
    }
    if (!options.isDot && !options.isBasicAttack && this.specialBehaviors?.arcaneBarrierOnSkillHitPct > 0 && this.hp > 0) {
      if (Math.random() * 100 < Number(this.specialBehaviors.arcaneBarrierOnSkillHitPct)) {
        this.shield = (this.shield || 0) + Math.round(this.maxHp * 0.04);
        this.gameEngine?.io?.to(this.mapId).emit("skill_used", {
          playerId: this.instanceId, skillId: "geels_barrier", skillName: "Intelecto Ancestral",
          vfx_key: "pvfx:holy/shield-bubble", x: this.x, y: this.y, targetX: this.x, targetY: this.y, targetMode: "aoe_self", aoeRadius: 95
        });
      }
    }
    if (isMagic && !options.isDot && this.specialBehaviors?.magicVulnerabilityPct > 0) {
      netDamage = Math.round(netDamage * (1 + Number(this.specialBehaviors.magicVulnerabilityPct) / 100));
    }
    if (!isMagic && !options.isDot && this.specialBehaviors?.spectralNeedsDebuffDmgReductionPct > 0) {
      const hasDebuff = this.ccEffects.has("slow") || this.ccEffects.has("burn") || this.ccEffects.has("stun") || this.dotEffects.has("burn");
      if (!hasDebuff) {
        netDamage = Math.max(1, Math.round(netDamage * (1 - Math.min(80, Number(this.specialBehaviors.spectralNeedsDebuffDmgReductionPct)) / 100)));
      }
    }
    if (this.specialBehaviors?.blockEveryNHits > 0 && !options.isDot) {
      this._blockHitCounter = (this._blockHitCounter || 0) + 1;
      if (this._blockHitCounter >= Number(this.specialBehaviors.blockEveryNHits)) {
        this._blockHitCounter = 0;
        return { damageTaken: 0, isDead: false, reflected: 0, blocked: true };
      }
    }
    if (attackerPlayer && !options.isDot && this.specialBehaviors?.backDmgBonusPct > 0) {
      const toAtkAngle = Math.atan2(attackerPlayer.y - this.y, attackerPlayer.x - this.x);
      const facingMap = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 };
      const monAngle = facingMap[this.facing] ?? Math.PI / 2;
      const diff = Math.abs(Math.atan2(Math.sin(toAtkAngle - monAngle), Math.cos(toAtkAngle - monAngle)));
      if (diff > Math.PI * 0.55) {
        netDamage = Math.round(netDamage * (1 + Number(this.specialBehaviors.backDmgBonusPct) / 100));
      }
    }
    if (options.isFire && this.specialBehaviors?.fireVulnerabilityPct > 0) {
      netDamage = Math.round(netDamage * (1 + Number(this.specialBehaviors.fireVulnerabilityPct) / 100));
    }
    const dmgShield = this.buffs?.get("damage_shield");
    if (dmgShield && dmgShield.expiresAt > Date.now() && !options.isDot) {
      const redPct = Math.min(95, Math.max(0, Number(dmgShield.pct) || 90));
      netDamage = Math.max(1, Math.round(netDamage * (1 - redPct / 100)));
    } else if (this.specialBehaviors?.damageReductionPct > 0 && !options.isDot) {
      const redPct = Math.min(95, Math.max(0, Number(this.specialBehaviors.damageReductionPct)));
      netDamage = Math.max(1, Math.round(netDamage * (1 - redPct / 100)));
    }
    if (this.shield > 0 && !options.isDot) {
      if (this.shield >= netDamage) {
        this.shield -= netDamage;
        return { damageTaken: 0, isDead: false, reflected: 0, absorbed: true };
      }
      netDamage -= this.shield;
      this.shield = 0;
    }
    if (!options.isCrit && this.specialBehaviors.nonCritDmgMult > 0 && !options.isDot) {
      netDamage = Math.max(1, Math.round(netDamage * this.specialBehaviors.nonCritDmgMult));
    }
    if (this.ccEffects.has("vulnerability")) {
      const vPct = Number(gameData?.getStatusEffect?.("vulnerability")?.potency_pct || 20);
      netDamage = Math.round(netDamage * (1 + vPct / 100));
    }
    if (this.ccEffects.has("mark")) {
      const mkPct = Number(gameData?.getStatusEffect?.("mark")?.potency_pct || 15);
      netDamage = Math.round(netDamage * (1 + mkPct / 100));
    }

    // Escala Dinâmica de Grupo (2-4+ jogadores): aumenta resistência efetiva sem alterar maxHp no meio da luta
    const groupResMult = this.getGroupDamageTakenMultiplier(attackerPlayer);
    if (groupResMult < 1) {
      netDamage = Math.max(1, Math.round(netDamage * groupResMult));
    }

    // Liche: magicHitStackAtkPct (+5% ATK acumulativo ao levar dano mágico)
    if (isMagic && this.specialBehaviors.magicHitStackAtkPct > 0 && !options.isDot) {
      this.magicHitStacks = Math.min(20, (this.magicHitStacks || 0) + 1);
    }

    // Ekkimu: marca crítico na janela ativa de critCheckRegenBar
    if (options.isCrit && this.critCheckWindowEnd > Date.now()) {
      this.critCheckHitCrit = true;
    }

    if (attackerPlayer && !options.isDot && this.specialBehaviors?.counterSlowMeleeChance > 0 && Math.hypot(attackerPlayer.x - this.x, attackerPlayer.y - this.y) <= 105) {
      if (Math.random() * 100 < Number(this.specialBehaviors.counterSlowMeleeChance)) {
        attackerPlayer.applyCC?.("slow", 2000);
      }
    }
    if (!options.isDot && this.specialBehaviors?.linkedImmunityCode && this.gameEngine?.monsters) {
      const immCode = String(this.specialBehaviors.linkedImmunityCode).toLowerCase();
      for (const m of this.gameEngine.monsters.values()) {
        if (m && m.mapId === this.mapId && m.state !== "DEAD" && m.hp > 0 && String(m.code || "").toLowerCase() === immCode) {
          return { damageTaken: 0, isDead: false, reflected: 0, absorbed: true };
        }
      }
    }
    if (!options.isDot && this.specialBehaviors?.dynamicAdaptation) {
      const nowAd = Date.now();
      if (!this._adaptMode || nowAd >= (this._adaptNextAt || 0)) {
        this._adaptMode = this._adaptMode === "magic" ? "physical" : "magic";
        this._adaptNextAt = nowAd + 8000;
        this._adaptHitCount = 0;
      }
      const hitKind = isMagic ? "magic" : "physical";
      if (hitKind === this._adaptMode) {
        netDamage = Math.max(1, Math.round(netDamage * 0.30));
        this._adaptHitCount = (this._adaptHitCount || 0) + 1;
        if (this._adaptHitCount >= 4) {
          this._adaptMode = this._adaptMode === "magic" ? "physical" : "magic";
          this._adaptHitCount = 0;
          this._adaptNextAt = nowAd + 8000;
        }
      } else {
        netDamage = Math.round(netDamage * 1.20);
      }
    }
    if (!options.isDot && this.specialBehaviors?.linkedAddShieldCode && this.gameEngine?.monsters) {
      const targetCode = String(this.specialBehaviors.linkedAddShieldCode).toLowerCase();
      let hasAliveAdd = false;
      for (const m of this.gameEngine.monsters.values()) {
        if (m && m.mapId === this.mapId && m.state !== "DEAD" && m.hp > 0 && String(m.code || "").toLowerCase() === targetCode) {
          hasAliveAdd = true;
          break;
        }
      }
      if (hasAliveAdd) {
        const red = Math.min(95, Number(this.specialBehaviors.linkedAddShieldPct) || 90);
        netDamage = Math.max(1, Math.round(netDamage * (1 - red / 100)));
      } else if (this.specialBehaviors.brokenShieldBonusDmgPct > 0) {
        netDamage = Math.round(netDamage * (1 + Number(this.specialBehaviors.brokenShieldBonusDmgPct) / 100));
      }
    }
    // Contra-veneno ao receber golpe (counterPoisonChance)
    if (attackerPlayer && !options.isDot && this.specialBehaviors.counterPoisonChance > 0 && Math.random() * 100 < this.specialBehaviors.counterPoisonChance) {
      attackerPlayer.applyCC?.("poison", 4000);
    }

    this.hp -= netDamage;
    this.lastDamageTime = Date.now();

    // Abaya: Fuga na Lama (ao atingir 50% HP, fica invisível 1.5s e reaparece atrás do jogador)
    if (this.specialBehaviors?.hpBelow50InvisibleTeleport && !this._hp50EscapeUsed && this.hp > 0 && this.hp <= this.maxHp * 0.5) {
      this._hp50EscapeUsed = true;
      this.invisibleUntil = Date.now() + 1500;
      if (attackerPlayer && this.mapManager) {
        const angle = Math.atan2(this.y - attackerPlayer.y, this.x - attackerPlayer.x);
        const bx = Math.round(attackerPlayer.x - Math.cos(angle) * 52);
        const by = Math.round(attackerPlayer.y - Math.sin(angle) * 52);
        const pos = this.mapManager.findNearestWalkable(this.mapId, bx, by, 4);
        this.x = pos.x;
        this.y = pos.y;
      }
    }

    // Kernun: Senhor da Mata (a cada 25% HP perdido: 75%, 50%, 25%, teleporta e invoca 2 adds)
    if (Array.isArray(this.specialBehaviors?.phaseTeleportThresholds) && this.hp > 0) {
      if (!this._phaseTpTriggered) this._phaseTpTriggered = new Set();
      const hpPctNow = (this.hp / Math.max(1, this.maxHp)) * 100;
      for (const th of this.specialBehaviors.phaseTeleportThresholds) {
        if (!this._phaseTpTriggered.has(th) && hpPctNow <= th) {
          this._phaseTpTriggered.add(th);
          this.intangibleUntil = Math.max(this.intangibleUntil || 0, Date.now() + 900);
          if (this.mapManager && !this.specialBehaviors.noPhaseTeleport) {
            const rx = Math.round(this.spawnX + (Math.random() > 0.5 ? 160 : -160));
            const ry = Math.round(this.spawnY + (Math.random() > 0.5 ? 110 : -110));
            const pos = this.mapManager.findNearestWalkable(this.mapId, rx, ry, 6);
            this.x = pos.x;
            this.y = pos.y;
          }
          if (this.specialBehaviors.phaseApplyEffect && playersMap) {
            const pe = this.specialBehaviors.phaseApplyEffect;
            const prad = Number(pe.radius) || 360;
            for (const p of playersMap.values()) {
              if (p.mapId === this.mapId && !p.isDead && p.hp > 0 && Math.hypot(p.x - this.x, p.y - this.y) <= prad) {
                p.applyCC?.(pe.effect, Number(pe.durationMs) || 6000);
                if (p.socketId) this.gameEngine?.io?.to(p.socketId).emit("self_stats", p.toSelfStats());
              }
            }
          }
          if (this.specialBehaviors.summonTemplate && this.gameEngine?.spawnTemporarySummon) {
            this.gameEngine.spawnTemporarySummon(this, {
              templateId: this.specialBehaviors.summonTemplate,
              count: Number(this.specialBehaviors.summonCount) || 2,
              hpScale: 0.45,
              durationSec: 25
            });
          }
        }
      }
    }

    // Registra contribuição de dano do jogador atacante (Combate Compartilhado)
    if (attackerPlayer) {
      const prev = this.damageContributors.get(attackerPlayer.id) || 0;
      this.damageContributors.set(attackerPlayer.id, prev + netDamage);
      if (this.isHuntEventMonster && netDamage > 0) {
        this.gameEngine?.markHuntParticipantQualified?.(attackerPlayer.id);
      }
    }

    // Passiva de Dano Refletido (Retaliação / Espelho — para bosses com phaseBars, ativa na Fase 1)
    let reflectedDamage = 0;
    const reflectActive = this.totalPhaseBars <= 1 || this.currentPhaseBar === 1;
    if (reflectActive && this.specialBehaviors.reflectDamagePercent && this.specialBehaviors.reflectDamagePercent > 0 && attackerPlayer) {
      reflectedDamage = Math.round(netDamage * (this.specialBehaviors.reflectDamagePercent / 100));
      if (reflectedDamage > 0) {
        if (this.gameEngine?.damagePlayer) {
        this.gameEngine.damagePlayer(attackerPlayer, reflectedDamage, {}, this.name || "Reflexão");
      } else {
        attackerPlayer.takeDamage(reflectedDamage);
      }
      }
    }

    // Regra Ouro MMO: Ao tomar dano fora do estado DEAD, atrai aggro respeitando teto de 3 atacantes simultâneos
    if (attackerPlayer && this.state !== "DEAD") {
      const wasIdle = this.state === "IDLE" || !this.targetPlayerId;
      const alreadyTargeting = this.targetPlayerId === attackerPlayer.id;
      const maxAggro = getMaxAggroPerPlayer();
      // Se o próprio jogador atacar manualmente um monstro, ele revida normalmente
      const monCodeLower = String(this.template?.code || this.code || "").toLowerCase();
      if (monCodeLower === "vaca") {
        // Vacas são 100% passivas e nunca revidam ataques
      } else {
        const underCap = true;
        if (underCap) {
          if (!this.ccEffects.has("taunt") || !this.tauntedByPlayerId) {
            this.targetPlayerId = attackerPlayer.id;
          }
          this.state = "CHASE";
          if (!this.combatStartTime) this.combatStartTime = Date.now();
          if (wasIdle) this.onAcquireAggro(attackerPlayer, { engine: this.gameEngine });
        }
      }
    }

    if (this.specialBehaviors?.splitAtHpPct > 0 && !this._split50Triggered && this.hp > 0 && (this.hp / Math.max(1, this.maxHp)) * 100 <= Number(this.specialBehaviors.splitAtHpPct)) {
      this._split50Triggered = true;
      this.gameEngine?.spawnTemporarySummon?.(this, { templateId: this.code, count: 1, hpScale: 0.50, durationSec: 60 });
    }
    if (this.specialBehaviors?.pacifyAtHpPct > 0 && !this.isPacified && this.hp > 0 && (this.hp / Math.max(1, this.maxHp)) * 100 <= Number(this.specialBehaviors.pacifyAtHpPct)) {
      this.isPacified = true;
      this.state = "IDLE";
      this.targetPlayerId = null;
      this.hp = Math.max(1, this.hp);
      return { damageTaken: netDamage, isDead: false, reflected: reflectedDamage, pacified: true };
    }
    if (this.specialBehaviors?.mirrorPlayerSkill && !options.isDot && !options.isBasicAttack && attackerPlayer) {
      const mDmg = Math.max(15, Math.round(netDamage * 0.35));
      this.gameEngine?.damagePlayer ? this.gameEngine.damagePlayer(attackerPlayer, mDmg, { isMagic: true }, `${this.name} (Espelho)`) : attackerPlayer.takeDamage(mDmg, true);
    }
    if (this.hp <= 0) {
      // Múltiplas Barras de Fase (ex.: Fetulho 3 fases)
      if (this.currentPhaseBar < this.totalPhaseBars) {
        this.currentPhaseBar += 1;
        this.hp = this.maxHp;
        this.latestShout = { text: `FASE ${this.currentPhaseBar} / ${this.totalPhaseBars}!`, time: Date.now() };
        // Fase 1 -> 2 do Fetulho: invoca boss anterior aleatório por 30s (máx 2 ativos)
        if (this.currentPhaseBar === 2 && this.specialBehaviors.phaseBars >= 3) {
          this.executeActions([{ type: "summon", durationSec: 30, maxActive: 2 }], { player: attackerPlayer, engine: this.gameEngine });
        }
        return { damageTaken: netDamage, isDead: false, phaseChanged: this.currentPhaseBar, reflected: reflectedDamage };
      }

      this.hp = 0;
      this.state = "DEAD";
      this.isMoving = false;
      this.targetPlayerId = null;
      this.ccEffects.clear();
      this.dotEffects.clear();
      this.forceFieldUntil = 0;
      this.evaluateRules("onDeath", { player: attackerPlayer, engine: this.gameEngine });

      // Tempo de respawn com variação de ±20%
      const jitter = (Math.random() * 0.4 - 0.2) * this.respawnSec;
      const finalSec = Math.max(5, this.respawnSec + jitter);
      this.respawnAt = Date.now() + finalSec * 1000;

      return { damageTaken: netDamage, isDead: true, reflected: reflectedDamage };
    }

    this.evaluateRules("onHit", { player: attackerPlayer, damage: netDamage, engine: this.gameEngine });

    return { damageTaken: netDamage, isDead: false, reflected: reflectedDamage };
  }

  executeActions(actions, context) {
    if (!Array.isArray(actions)) return;
    const { player, playersMap } = context || {};
    const now = Date.now();
    for (const act of actions) {
      if (!act || !act.type) continue;
      switch (act.type) {
        case "teleport": {
          const tgt = player || this.resolveTargetPlayer(playersMap);
          if (tgt) {
            const offset = 45;
            let destX = null;
            let destY = null;
            for (let attempt = 0; attempt < 8; attempt++) {
              const angle = (Math.PI * 2 * attempt) / 8 + Math.random() * 0.4;
              const cx = tgt.x + Math.cos(angle) * offset;
              const cy = tgt.y + Math.sin(angle) * offset;
              if (!this.isPositionBlocked(cx, cy) && !this.mapManager?.isInSafeZone?.(this.mapId, cx, cy)) {
                destX = cx;
                destY = cy;
                break;
              }
            }
            if (destX === null && this.mapManager?.findNearestWalkable) {
              const safePos = this.mapManager.findNearestWalkable(this.mapId, tgt.x, tgt.y, 6);
              if (safePos && !this.mapManager.isInSafeZone?.(this.mapId, safePos.x, safePos.y)) {
                destX = safePos.x;
                destY = safePos.y;
              }
            }
            if (destX !== null && destY !== null) {
              this.x = destX;
              this.y = destY;
              this.teleported = true;
            }
          }
          break;
        }
        case "teleport_center": {
          let cx = this.spawnX;
          let cy = this.spawnY;
          if (this.isPositionBlocked(cx, cy) || this.mapManager?.isInSafeZone?.(this.mapId, cx, cy)) {
            const fb = this.mapManager?.findNearestWalkable?.(this.mapId, cx, cy, 8);
            if (fb && !this.mapManager?.isInSafeZone?.(this.mapId, fb.x, fb.y)) {
              cx = fb.x;
              cy = fb.y;
            }
          }
          this.x = cx;
          this.y = cy;
          this.teleported = true;
          break;
        }
        case "force_field": {
          const dur = Number(act.durationMs) || 10000;
          this.forceFieldUntil = now + dur;
          this.forceFieldReductionPct = Number(act.damageReductionPct ?? 80);
          this.forceFieldRegenPctPerSec = Number(act.regenPctPerSec ?? 1.8);
          this.forceFieldBreakRemaining = Number(act.breakDamage ?? 1800);
          if (this.gameEngine?.io) {
            this.gameEngine.io.to(this.mapId).emit("combat_event", {
              type: "boss_vfx",
              monsterId: this.instanceId,
              x: this.x,
              y: this.y,
              vfx: act.vfx || "anim_30FPS_FA01_09_Barrier"
            });
          }
          break;
        }
        case "apply_status": {
          const st = act.status || act.effect;
          if (player && st && typeof player.applyCC === "function") {
            player.applyCC(st, Number(act.durationMs) || 2200);
          }
          break;
        }
        case "invisibility": {
          const dur = Number(act.durationMs) || 3000;
          this.invisibleUntil = now + dur;
          this.isInvisible = true;
          this.lastInvisTime = now;
          break;
        }
        case "intangible": {
          const dur = Number(act.durationMs) || 20000;
          this.intangibleUntil = now + dur;
          this.isInvisible = true;
          this.healOnKillPct = Number(act.healOnKillPct) || 0;
          break;
        }
        case "retreat_grids": {
          const tgt = player || this.resolveTargetPlayer(playersMap);
          if (tgt) {
            const grids = Number(act.grids) || 3;
            const fx = this.x - tgt.x;
            const fy = this.y - tgt.y;
            this.moveWithSliding(fx, fy, grids * 32);
          }
          break;
        }
        case "flee": {
          this.isFleeing = true;
          this.fleeUntil = now + (act.durationMs || 4000);
          break;
        }
        case "healPercent": {
          const antiHealMult = this.ccEffects.has("antiheal") ? 0.2 : 1.0;
          const pct = (act.minPct !== undefined && act.maxPct !== undefined)
            ? Math.floor(Number(act.minPct) + Math.random() * (Number(act.maxPct) - Number(act.minPct) + 1))
            : (Number(act.amount) || 10);
          const amt = ((this.maxHp * pct) / 100) * antiHealMult;
          this.hp = Math.min(this.maxHp, this.hp + amt);
          break;
        }
        case "shout": {
          this.latestShout = { text: act.text || "...", time: now };
          break;
        }
        case "applyEffect": {
          if (player && act.effect && typeof player.applyCC === "function") {
            const extraOpts = (act.effect === "poison" && this.specialBehaviors?.poisonExtendMs > 0)
              ? { extendMs: Number(this.specialBehaviors.poisonExtendMs), maxTotalMs: 25000 }
              : {};
            const ok = player.applyCC(act.effect, act.durationMs || 3000, extraOpts);
            if (ok && player.socketId) {
              (context?.engine || this.gameEngine)?.io?.to(player.socketId).emit("self_stats", player.toSelfStats());
            }
          }
          break;
        }
        case "apply_random_debuff": {
          if (player && typeof player.applyCC === "function" && gameData?.statusEffects) {
            const negPool = [];
            for (const st of gameData.statusEffects.values()) {
              const cat = String(st.category || st.type || "").toLowerCase();
              if ((cat === "debuff" || cat === "cc" || cat === "dot") && st.id !== "cleanse" && st.id !== "dispel") {
                negPool.push(st);
              }
            }
            if (negPool.length > 0) {
              const picked = negPool[Math.floor(Math.random() * negPool.length)];
              const dur = Number(picked.default_duration_ms || picked.duration_ms || 4000);
              const ok = player.applyCC(picked.id, dur);
              if (ok && player.socketId) {
                (context?.engine || this.gameEngine)?.io?.to(player.socketId).emit("self_stats", player.toSelfStats());
              }
            }
          }
          break;
        }
        case "buff_speed": {
          this.buffs.set("buff_speed", now + (Number(act.durationMs) || 8000));
          break;
        }
        case "buff_defense": {
          this.buffs.set("buff_defense", now + (Number(act.durationMs) || 8000));
          break;
        }
        case "explode": {
          const rad = act.radius || 100;
          const dmg = act.damage || 50;
          if (playersMap) {
            for (const p of playersMap.values()) {
              if (p.mapId !== this.mapId || p.isDead || p.hp <= 0) continue;
              if (p.spawnProtectionUntil && now < p.spawnProtectionUntil) continue;
              if (p.isLoadingMap && p.mapLoadStartedAt > 0 && (now - p.mapLoadStartedAt) <= 15000) continue;
              if (this.mapManager?.isInSafeZone(p.mapId, p.x, p.y)) continue;
              if (!this.isPlayerEngagedInFight(p, playersMap)) continue;
              if (Math.hypot(p.x - this.x, p.y - this.y) <= rad) {
                const eng = context?.engine || this.gameEngine;
                if (eng?.damagePlayer) {
                  eng.damagePlayer(p, dmg, {}, this.name || "Inimigo");
                } else {
                  p.takeDamage(dmg);
                }
              }
            }
          }
          break;
        }
        case "increase_cooldown": {
          const tgt = player || this.resolveTargetPlayer(playersMap);
          if (tgt && typeof tgt.increaseSkillCooldowns === "function") {
            tgt.increaseSkillCooldowns(Number(act.seconds) || 4, Boolean(act.doubleOneSkill));
          }
          break;
        }
        case "force_hero_switch": {
          const tgt = player || this.resolveTargetPlayer(playersMap);
          const eng = context?.engine || this.gameEngine;
          if (tgt && eng?.forcePlayerHeroSwitch) {
            eng.forcePlayerHeroSwitch(tgt, this);
          }
          break;
        }
        case "charm_ally_attack": {
          const tgt = player || this.resolveTargetPlayer(playersMap);
          if (tgt && this.damageContributors.size > 1) {
            tgt.buffs.set("charm_ally_attack", {
              expiresAt: now + (Number(act.durationMs) || 10000),
              lastTickAt: 0
            });
          }
          break;
        }
        case "necro_antiheal": {
          const tgt = player || this.resolveTargetPlayer(playersMap);
          if (tgt) {
            tgt.buffs.set("necro_antiheal", { expiresAt: now + 300000, sourceMonsterId: this.instanceId });
          }
          break;
        }
        case "pull": {
          const tgt = player || this.resolveTargetPlayer(playersMap);
          if (tgt && !tgt.isDead) {
            const angle = Math.atan2(tgt.y - this.y, tgt.x - this.x);
            const destX = Math.round(this.x + Math.cos(angle) * 34);
            const destY = Math.round(this.y + Math.sin(angle) * 34);
            const free = this.mapManager ? this.mapManager.findNearestWalkable(this.mapId, destX, destY, 4) : { x: destX, y: destY };
            tgt.x = free.x;
            tgt.y = free.y;
            tgt.resetMovementBudget?.();
            const eng = context?.engine || this.gameEngine;
            const sock = eng?.io?.sockets?.sockets?.get(tgt.socketId);
            sock?.emit("correct_position", { x: tgt.x, y: tgt.y });
          }
          break;
        }
        case "knockback": {
          const tgt = player || this.resolveTargetPlayer(playersMap);
          if (tgt && !tgt.isDead && !tgt.getStanceMods?.()?.knockbackImmune) {
            const angle = Math.atan2(tgt.y - this.y, tgt.x - this.x);
            const destX = Math.round(tgt.x + Math.cos(angle) * 70);
            const destY = Math.round(tgt.y + Math.sin(angle) * 70);
            const free = this.mapManager ? this.mapManager.findNearestWalkable(this.mapId, destX, destY, 4) : { x: destX, y: destY };
            tgt.x = free.x;
            tgt.y = free.y;
            tgt.resetMovementBudget?.();
            const eng = context?.engine || this.gameEngine;
            const sock = eng?.io?.sockets?.sockets?.get(tgt.socketId);
            sock?.emit("correct_position", { x: tgt.x, y: tgt.y });
          }
          break;
        }
        case "lifesteal_rng": {
          const tgt = player || this.resolveTargetPlayer(playersMap);
          if (tgt && !tgt.isDead) {
            const minP = Number(act.minPct) || 5;
            const maxP = Number(act.maxPct) || 20;
            const pct = minP + Math.random() * Math.max(0, maxP - minP);
            const drainAmt = Math.max(10, Math.round(tgt.hp * (pct / 100)));
            const engDrain = context?.engine || this.gameEngine;
          const res = engDrain?.damagePlayer
            ? engDrain.damagePlayer(tgt, drainAmt, { ignoreArmor: true }, this.name || "Dreno")
            : tgt.takeDamage(drainAmt, true);
            if (res.damageTaken > 0) {
              this.hp = Math.min(this.maxHp, this.hp + res.damageTaken);
            }
          }
          break;
        }
        case "summon": {
          const eng = context?.engine || this.gameEngine;
          if (eng?.spawnTemporarySummon) {
            // Fallback seguro se templateId não for informado explicitamente (evita falha silenciosa)
            const safeAct = act.templateId
              ? act
              : { ...act, templateId: this.isBoss ? "lobo" : (this.templateId || "lobo") };
            eng.spawnTemporarySummon(this, safeAct);
          }
          break;
        }
        case "clone": {
          const eng = context?.engine || this.gameEngine;
          if (eng?.spawnBossClone) {
            eng.spawnBossClone(this, act);
          }
          break;
        }
        case "damage_shield": {
          this.buffs.set("damage_shield", {
            expiresAt: now + (Number(act.durationMs) || 6000),
            pct: Number(act.pct) || 90
          });
          break;
        }
        case "deflect_projectiles": {
          this.buffs.set("deflect_projectiles", now + (Number(act.durationMs) || 6000));
          break;
        }
        case "drain_energy":
        case "mana_drain": {
          const tgt = player || this.resolveTargetPlayer(playersMap);
          if (tgt && !tgt.isDead) {
            const pct = Number(act.pct) || 0;
            const flat = Number(act.amount) || 0;
            const drainAmt = pct > 0 ? Math.round((tgt.maxEnergy || 100) * (pct / 100)) : Math.max(10, flat || 25);
            const prevEn = Number(tgt.energy) || 0;
            tgt.energy = Math.max(0, prevEn - drainAmt);
            const eng = context?.engine || this.gameEngine;
            if (tgt.socketId) {
              eng?.io?.to(tgt.socketId).emit("self_stats", tgt.toSelfStats());
            }
          }
          break;
        }
        case "slippery_floor": {
          const rad = Number(act.radius) || 160;
          const dur = Number(act.durationMs) || 5000;
          if (playersMap) {
            for (const p of playersMap.values()) {
              if (p.mapId !== this.mapId || p.isDead || p.hp <= 0) continue;
              if (Math.hypot(p.x - this.x, p.y - this.y) <= rad) {
                p.applyCC?.("slippery", dur);
                if (p.socketId) {
                  (context?.engine || this.gameEngine)?.io?.to(p.socketId).emit("self_stats", p.toSelfStats());
                }
              }
            }
          }
          break;
        }
        case "applyEffectArea": {
          const rad = Number(act.radius) || 140;
          const dur = Number(act.durationMs) || 4000;
          if (playersMap && act.effect) {
            for (const p of playersMap.values()) {
              if (p.mapId !== this.mapId || p.isDead || p.hp <= 0) continue;
              if (this.mapManager?.isInSafeZone(p.mapId, p.x, p.y)) continue;
              if (Math.hypot(p.x - this.x, p.y - this.y) <= rad) {
                p.applyCC?.(act.effect, dur);
                if (p.socketId) {
                  (context?.engine || this.gameEngine)?.io?.to(p.socketId).emit("self_stats", p.toSelfStats());
                }
              }
            }
          }
          break;
        }
        case "stack_atk": {
          const maxSt = Number(act.maxStacks) || 10;
          const addSt = Number(act.stacks) || 1;
          this.atkStackPct = Number(act.pctPerStack) || this.atkStackPct || 10;
          this.atkStacks = Math.min(maxSt, (this.atkStacks || 0) + addSt);
          break;
        }
        case "heal_sisters": {
          const pct = Number(act.pct) || 4;
          const allMons = context?.monstersMap || this.gameEngine?.monsters;
          if (allMons) {
            for (const m of allMons.values()) {
              if (m && m.mapId === this.mapId && m.state !== "DEAD" && m.hp > 0 && m.isBoss) {
                m.hp = Math.min(m.maxHp, m.hp + Math.round(m.maxHp * (pct / 100)));
              }
            }
          }
          break;
        }
        case "submerge": {
          this.intangibleUntil = now + (Number(act.durationMs) || 3500);
          break;
        }
        case "cataclysm_breath": {
          const safeX = this.spawnX + (Math.random() > 0.5 ? 110 : -110);
          const safeY = this.spawnY + (Math.random() > 0.5 ? 80 : -80);
          const safeR = Number(act.safeRadius) || 72;
          const dmg = Number(act.damage) || Math.round((this.magicAtk || 1200) * 1.85);
          if (playersMap) {
            for (const p of playersMap.values()) {
              if (p.mapId !== this.mapId || p.isDead || p.hp <= 0) continue;
              if (this.mapManager?.isInSafeZone(p.mapId, p.x, p.y)) continue;
              if (Math.hypot(p.x - safeX, p.y - safeY) > safeR) {
                const eng = context?.engine || this.gameEngine;
                eng?.damagePlayer ? eng.damagePlayer(p, dmg, { isMagic: true }, this.name || "Sopro Cataclísmico") : p.takeDamage(dmg, true);
                p.applyCC?.("burn", 4500);
              }
            }
          }
          break;
        }
        case "sweeping_cone": {
          const rad = Number(act.radius) || 210;
          const dmg = Number(act.damage) || Math.round((this.magicAtk || 1100) * 1.45);
          if (playersMap) {
            for (const p of playersMap.values()) {
              if (p.mapId !== this.mapId || p.isDead || p.hp <= 0) continue;
              if (Math.hypot(p.x - this.x, p.y - this.y) <= rad) {
                const eng = context?.engine || this.gameEngine;
                eng?.damagePlayer ? eng.damagePlayer(p, dmg, { isMagic: true }, this.name || "Sopro Flamejante") : p.takeDamage(dmg, true);
                p.applyCC?.("burn", 4000);
              }
            }
          }
          break;
        }
        case "manticore_poison": {
          const tgt = player || this.resolveTargetPlayer(playersMap);
          if (tgt && !tgt.isDead) {
            if (!tgt.manticorePoisonExpiresAt || now >= tgt.manticorePoisonExpiresAt) {
              tgt.manticorePoisonStacks = 0;
            }
            const curStacks = Number(tgt.manticorePoisonStacks || 0);
            const isLowHpLethal = Boolean(act.isLethalSting) && (tgt.hp / Math.max(1, tgt.maxHp)) < 0.35 && Math.random() < 0.25;
            if (Boolean(act.isLethalSting) && (curStacks >= 3 || isLowHpLethal)) {
              tgt.manticorePoisonStacks = 0;
              tgt.manticorePoisonExpiresAt = 0;
              const eng = context?.engine || this.gameEngine;
              eng?.damagePlayer ? eng.damagePlayer(tgt, 999999, { ignoreArmor: true, bypassShield: true }, this.name || "Ferroada Letal") : tgt.takeDamage(999999, true, { ignoreArmor: true, bypassShield: true });
            } else {
              tgt.manticorePoisonStacks = Math.min(3, curStacks + 1);
              tgt.manticorePoisonExpiresAt = now + 12000;
              tgt.applyCC?.("manticore_poison", 12000);
            }
            if (tgt.socketId) (context?.engine || this.gameEngine)?.io?.to(tgt.socketId).emit("self_stats", tgt.toSelfStats());
          }
          break;
        }
        case "time_stop": {
          const dur = Number(act.durationMs) || 3000;
          if (playersMap) {
            for (const p of playersMap.values()) {
              if (p.mapId !== this.mapId || p.isDead || p.hp <= 0) continue;
              if (this.mapManager?.isInSafeZone(p.mapId, p.x, p.y)) continue;
              p.applyCC?.("time_stop", dur);
              if (p.socketId) (context?.engine || this.gameEngine)?.io?.to(p.socketId).emit("self_stats", p.toSelfStats());
            }
          }
          break;
        }
        case "cursed_pact": {
          let topTarget = null;
          let topDmg = -1;
          if (playersMap && this.damageContributors?.size > 0) {
            for (const [pid, dmgVal] of this.damageContributors.entries()) {
              const cand = playersMap.get(pid);
              if (cand && cand.mapId === this.mapId && !cand.isDead && cand.hp > 0 && dmgVal > topDmg) {
                topDmg = dmgVal;
                topTarget = cand;
              }
            }
          }
          const tgt = topTarget || player || this.resolveTargetPlayer(playersMap);
          if (tgt && !tgt.isDead) {
            tgt.applyCC?.("cursed_pact", Number(act.durationMs) || 6000);
            if (tgt.socketId) (context?.engine || this.gameEngine)?.io?.to(tgt.socketId).emit("self_stats", tgt.toSelfStats());
          }
          break;
        }
        case "reverse_clock": {
          if (playersMap) {
            for (const p of playersMap.values()) {
              if (p.mapId !== this.mapId || p.isDead || p.hp <= 0) continue;
              p.increaseSkillCooldowns?.(Number(act.seconds) || 5, false);
            }
          }
          break;
        }
        case "royal_decree": {
          const eng = context?.engine || this.gameEngine;
          const isNoHeal = Math.random() < 0.5;
          const msg = isNoHeal
            ? "👑 DECRETO DA RAINHA BRANCA: NÃO CURE por 5 segundos!"
            : "👑 DECRETO DA RAINHA BRANCA: NÃO PARE DE SE MOVER!";
          eng?.io?.to(this.mapId).emit("system_event", { category: "combat", text: msg });
          if (isNoHeal && playersMap) {
            for (const p of playersMap.values()) {
              if (p.mapId === this.mapId && !p.isDead) p._noHealDecreeUntil = now + 5000;
            }
          }
          break;
        }
        case "incurable_cut": {
          const tgt = player || this.resolveTargetPlayer(playersMap);
          if (tgt && !tgt.isDead) {
            tgt._incurableCutPct = Math.min(25, (tgt._incurableCutPct || 0) + 5);
            tgt.applyCC?.("incurable_cut", 12000);
            tgt.recalculateStats?.();
            if (tgt.socketId) (context?.engine || this.gameEngine)?.io?.to(tgt.socketId).emit("self_stats", tgt.toSelfStats());
          }
          break;
        }
        case "clairvoyance_window": {
          this._clairvoyanceVulnerableUntil = now + (Number(act.durationMs) || 2500);
          break;
        }
      }
    }
  }

  isPlayerEngagedInFight(player, playersMap) {
    if (!player) return false;
    if (!this.isBoss && this.damageContributors.size === 0 && !this.targetPlayerId) return true;
    if (player.id === this.targetPlayerId || this.damageContributors.has(player.id)) return true;
    if (player.partyId && playersMap) {
      for (const other of playersMap.values()) {
        if (other.partyId === player.partyId && (other.id === this.targetPlayerId || this.damageContributors.has(other.id))) {
          return true;
        }
      }
    }
    return false;
  }

  onAcquireAggro(targetPlayer, ctx = {}) {
    if (!this.specialBehaviors.assistNearbyOnAggro || !targetPlayer) return;
    if ((targetPlayer.aggroIsolationUntil && Date.now() < targetPlayer.aggroIsolationUntil) || targetPlayer.getEquippedPassives?.().foxStealth) return;
    const eng = ctx?.engine || this.gameEngine;
    if (!eng?.monsters) return;
    const maxAggro = getMaxAggroPerPlayer();
    const aggroMap = ctx?.aggroCountByPlayer;
    let activeCount = aggroMap
      ? (aggroMap.get(targetPlayer.id) || 1)
      : (1 + this.countMonstersTargetingPlayer(targetPlayer.id, eng.monsters));
    if (activeCount >= maxAggro) return;
    for (const other of eng.monsters.values()) {
      if (activeCount >= maxAggro) break;
      if (other === this || other.state === "DEAD" || other.mapId !== this.mapId) continue;
      if (other.templateId !== this.templateId) continue;
      if (other.targetPlayerId) continue;
      if (Math.hypot(other.x - this.x, other.y - this.y) <= 320) {
        other.targetPlayerId = targetPlayer.id;
        other.state = "CHASE";
        other.combatStartTime = Date.now();
        activeCount++;
        if (aggroMap) aggroMap.set(targetPlayer.id, activeCount);
      }
    }
  }

  evaluateRules(trigger, context) {
    if (this.ccEffects.has("silence")) return;
    const rules = this.specialBehaviors?.rules;
    if (!Array.isArray(rules) || rules.length === 0) return;
    const now = Date.now();
    for (const rule of rules) {
      if (rule.trigger !== trigger) continue;
      if (rule.phaseBar && Number(rule.phaseBar) !== this.currentPhaseBar) continue;
      if (rule._executedOnce && rule.once) continue;

      if (rule.trigger === "onHpBelow") {
        const threshold = rule.threshold || rule.condition?.hpPercentBelow || 30;
        if ((this.hp / this.maxHp) * 100 > threshold) continue;
      }
      if (rule.trigger === "onTimer") {
        const interval = rule.intervalMs || rule.condition?.intervalMs || 8000;
        if (!rule._lastTriggerTime) rule._lastTriggerTime = now;
        if (now - rule._lastTriggerTime < interval) continue;
        rule._lastTriggerTime = now;
      }
      if (rule.trigger === "onHit") {
        const chance = rule.chance || rule.condition?.chance || 1.0;
        if (Math.random() > chance) continue;
      }
      if (rule.trigger === "onAttack") {
        const chance = rule.chance || rule.condition?.chance || 1.0;
        if (Math.random() > chance) continue;
      }
      if (rule.trigger === "onTargetDistance") {
        const tgt = context?.player || this.resolveTargetPlayer(context?.playersMap);
        if (!tgt) continue;
        const d = Math.hypot(tgt.x - this.x, tgt.y - this.y);
        if (rule.condition?.distanceAbove && d <= rule.condition.distanceAbove) continue;
        if (rule.condition?.distanceBelow && d >= rule.condition.distanceBelow) continue;
      }

      this.executeActions(rule.actions, context);
      if (rule.once) rule._executedOnce = true;
    }
  }

  applyCC(effectType, durationMs = null, extra = {}) {
    const resolved = gameData?.resolveStatusEffect?.(effectType) || { id: effectType, def: null };
    const canonId = resolved.id || effectType;
    if (this.specialBehaviors?.ccImmune && !["cleanse", "dispel", "mark", "revealed", "taunt"].includes(canonId)) return;
    if (canonId === "root" && this.specialBehaviors?.rootImmune) return;
    if (canonId === "fear" && this.specialBehaviors?.fearImmune) return;
    if (canonId === "slow" && this.specialBehaviors?.slowImmune) return;
    if (canonId === "stun" && this.specialBehaviors?.stunImmune) return;
    if (canonId === "burn" && this.specialBehaviors?.burnImmune) return;
    if (canonId === "poison" && this.specialBehaviors?.poisonImmune) return;
    if (canonId === "bleed" && this.specialBehaviors?.bleedImmune) return;
    const seDef = resolved.def;
    if (canonId === "cleanse") {
      this.ccEffects.clear();
      this.dotEffects.clear();
      return;
    }
    if (canonId === "dispel") {
      this.buffs.clear();
      return;
    }
    if (canonId === "revealed" || canonId === "mark") {
      this.isInvisible = false;
      this.invisibleUntil = 0;
    }
    let dur = Number(durationMs || seDef?.default_duration_ms || seDef?.duration_ms || 4000);
    if (canonId === "stun" && this.specialBehaviors?.stunDurationMult > 0) {
      dur = Math.max(250, Math.round(dur * Number(this.specialBehaviors.stunDurationMult)));
    }
    // Retorno Decrescente (DR) em CC forte numa janela de 15s (100% -> 50% -> 25% -> imune)
    const DR_CC_TYPES = new Set(["stun", "sleep", "paralyze", "fear", "freeze", "petrify"]);
    if (DR_CC_TYPES.has(canonId)) {
      const nowDr = Date.now();
      if (!this._ccDrHistory) this._ccDrHistory = new Map();
      const prevDr = this._ccDrHistory.get(canonId);
      const count = (prevDr && nowDr < prevDr.resetAt) ? prevDr.count + 1 : 1;
      if (count >= 4) return;
      const drMult = count === 1 ? 1.0 : (count === 2 ? 0.5 : 0.25);
      this._ccDrHistory.set(canonId, { count, resetAt: nowDr + 15000 });
      dur = Math.max(250, Math.round(dur * drMult));
    }
    const exp = Date.now() + dur;
    this.ccEffects.set(canonId, exp);
    if (canonId === "taunt" && extra.tauntedByPlayerId) {
      this.tauntedByPlayerId = extra.tauntedByPlayerId;
      this.targetPlayerId = extra.tauntedByPlayerId;
      if (this.state !== "DEAD") this.state = "CHASE";
    }
    if (["burn", "bleed", "poison"].includes(canonId)) {
      const dps = Math.max(4, Number(extra.dps || seDef?.dot_damage || 14));
      const existingDot = this.dotEffects.get(canonId);
      this.dotEffects.set(canonId, {
        dps,
        expiresAt: existingDot ? Math.max(existingDot.expiresAt || 0, exp) : exp,
        attacker: extra.attacker || existingDot?.attacker || null,
        accumMs: existingDot ? Number(existingDot.accumMs || 0) : 0
      });
    }
  }

  resetCombatState() {
    this.ccEffects.clear();
    this.dotEffects.clear();
    this.tauntedByPlayerId = null;
    this.buffs.clear();
    this.damageContributors.clear();
    if (this._baseMaxHp) {
      this.maxHp = this._baseMaxHp;
      this.hp = Math.min(this.hp, this.maxHp);
    }
    this._scaledForEncounter = false;
    this.respawnAt = 0;
    this.combatStartTime = 0;
    this.magicHitStacks = 0;
    this.atkStacks = 0;
    this._hp50EscapeUsed = false;
    this._phaseTpTriggered = null;
    this._hymNpcId = null;
    this._hymNpcDeadTriggered = false;
    this._blockHitCounter = 0;
    this._hourglassWiped = false;
    this._seismicWatch = null;
    this._adaptMode = null;
    this._adaptHitCount = 0;
    this._clairvoyanceVulnerableUntil = 0;
    this._split50Triggered = false;
    this.isPacified = false;
    this._lastDynamicLevel = 0;
    this.currentPhaseBar = 1;
    this.secretPhaseChecked = false;
    this.critCheckNextAt = 0;
    this.critCheckWindowEnd = 0;
    this.critCheckHitCrit = false;
    this.combatDeathsCount = 0;
    this.poisonCombustionUntil = 0;
    this.poisonCombustionTriggered = false;
    this.fireExploded = false;
    this.intangibleUntil = 0;
    this.invisibleUntil = 0;
    this.forceFieldUntil = 0;
    this.forceFieldBreakRemaining = 0;
    this._deathHandled = false;
    this.healOnKillPct = 0;
    this.isInvisible = false;
    this.sequenceIndex = 0;
    this.lastSequenceAt = 0;
    this.skillCooldowns.clear();
    if (Array.isArray(this.specialBehaviors?.rules)) {
      for (const r of this.specialBehaviors.rules) {
        r._executedOnce = false;
        r._lastTriggerTime = 0;
      }
    }
    this.gameEngine?.onBossReset?.(this);
    if (this.gameEngine?.monsters) {
      for (const [mid, m] of this.gameEngine.monsters.entries()) {
        if (m && m.parentBossId === this.instanceId) {
          this.gameEngine.monsters.delete(mid);
        }
      }
    }
    this.activeSummonIds.clear();
  }

  /**
   * Respawn Anti-Macro:
   * NUNCA respawna na exata mesma coordenada anterior (mínimo 1 tile / 32px de diferença).
   */
  respawn() {
    if (this.isUnstuckDisabled()) {
      this.x = this.spawnX;
      this.y = this.spawnY;
      this.facing = "down";
      this.lastSpawnX = this.x;
      this.lastSpawnY = this.y;
      this._stuckTimer = 0;
      this._stuckCheckX = this.x;
      this._stuckCheckY = this.y;
      this.hp = this.maxHp;
      this.state = "IDLE";
      this.targetPlayerId = null;
      this.isMoving = false;
      this.resetCombatState();
      return;
    }
    let freePos = null;
    const map = this.mapManager?.getMap?.(this.mapId);
    if (map && Array.isArray(map.respawnZones) && map.respawnZones.length > 0) {
      freePos = this.mapManager.pickRandomPointInZones(
        this.mapId,
        "respawnZones",
        (rx, ry) => !this.mapManager.isInSafeZone?.(this.mapId, rx, ry),
        { x: this.spawnX, y: this.spawnY }
      );
    }
    if (!freePos) {
      const angle = Math.random() * Math.PI * 2;
      const offset = 35 + Math.random() * 45; // Entre 35px e 80px do centro

      const rawX = Math.round(this.spawnX + Math.cos(angle) * offset);
      const rawY = Math.round(this.spawnY + Math.sin(angle) * offset);
      freePos = this.mapManager
        ? this.mapManager.findNearestWalkable(this.mapId, rawX, rawY, 10)
        : { x: rawX, y: rawY };
    }

    this.x = freePos.x;
    this.y = freePos.y;
    this.lastSpawnX = this.x;
    this.lastSpawnY = this.y;
    this._stuckTimer = 0;
    this._stuckCheckX = this.x;
    this._stuckCheckY = this.y;

    this.hp = this.maxHp;
    this.state = "IDLE";
    this.targetPlayerId = null;
    this.isMoving = false;
    this.resetCombatState();
  }

  toSnapshot() {
    const now = Date.now();
    let specialTimer = null;
    if (this.state !== "DEAD" && this.targetPlayerId) {
      if (this.critCheckWindowEnd > now && this.specialBehaviors.critCheckRegenBar) {
        const totalMs = (Number(this.specialBehaviors.critCheckRegenBar.windowSec) || 30) * 1000;
        specialTimer = { label: "CRÍTICO!", remainingMs: Math.max(0, this.critCheckWindowEnd - now), totalMs, type: "crit" };
      } else if (this.specialBehaviors.regenIfNotKilledSec > 0 && this.combatStartTime > 0) {
        const totalMs = Number(this.specialBehaviors.regenIfNotKilledSec) * 1000;
        const rem = Math.max(0, totalMs - (now - this.combatStartTime));
        specialTimer = { label: "REGEN", remainingMs: rem, totalMs, type: "regen" };
      }
    }
    return {
      instanceId: this.instanceId,
      templateId: this.templateId,
      name: this.template.name,
      type: this.template.type,
      sprite: this.sprite,
      frameW: this.frameW,
      frameH: this.frameH,
      scale: this.scale,
      canonScalePct: this.canonScalePct,
      tier: this.tier,
      isBoss: this.isBoss,
      stationary: Boolean(this.stationary || this.pinned),
      isShowcase: Boolean(this.isUnstuckDisabled()),
      isConjunctionBoss: Boolean(this.isConjunctionBoss),
      conjunctionScaleMult: this.isConjunctionBoss ? (this.conjunctionScaleMult || 4.0) : 1.0,
      level: this.level,
      x: Math.round(this.x),
      y: Math.round(this.y),
      facing: this.facing,
      isMoving: this.isMoving,
      hp: Math.round(this.hp),
      maxHp: this.maxHp,
      phaseBar: this.currentPhaseBar,
      totalPhaseBars: this.totalPhaseBars,
      specialTimer,
      state: this.state,
      isInvisible: !!this.isInvisible,
      isIntangible: Boolean(this.intangibleUntil && now < this.intangibleUntil),
      isFleeing: !!this.isFleeing,
      teleported: !!this.teleported,
      shout: (this.latestShout && (now - this.latestShout.time < 3500)) ? this.latestShout.text : null,
      ...(() => {
        const active = [];
        for (const [k, exp] of this.ccEffects.entries()) {
          if (exp > now) {
            const se = gameData?.resolveStatusEffect?.(k)?.def;
            active.push({ k, iconUrl: se?.icon_url || `/assets/icons/status/${k}.svg`, tint: se?.tint_color || "#e53e3e", debuff: true });
          }
        }
        for (const [k, exp] of this.buffs.entries()) {
          if (exp > now) {
            const { id: cid, def: se } = gameData?.resolveStatusEffect?.(k) || { id: k, def: null };
            active.push({ k: cid, iconUrl: se?.icon_url || `/assets/icons/status/${cid}.svg`, tint: se?.tint_color || "#f6e05e", debuff: false });
          }
        }
        return active.length > 0 ? { effects: active } : {};
      })()
    };
  }
}
