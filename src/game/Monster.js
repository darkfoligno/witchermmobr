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
    // Fase 3 (Item 3.4): Atributos mágicos e resistências sempre definidos (zero undefined/NaN no combate)
    this.magicAtk = Number(this.template.magic_attack ?? this.template.magicAtk ?? Math.round(this.attack * 0.6)) || 15;
    this.magicDef = Number(this.template.magic_defense ?? this.template.magicDef ?? Math.round(this.defense * 0.8)) || 8;
    this.critResistance = Number(this.template.crit_resistance ?? this.template.critResistance ?? 5) || 0;
    this.debuffResistance = Number(this.template.debuff_resistance ?? this.template.debuffResistance ?? 5) || 0;
    // Velocidade controlada e proporcional ao jogador (sem corrida frenética)
    const rawMoveSpeed = Number(this.template.move_speed || this.template.speed || 75);
    this.speed = Math.min(115, Math.max(45, Math.round(rawMoveSpeed * 0.85)));
    this.aggroRadius = this.template.aggro_radius || this.template.aggroRadius || 160;
    this.attackRange = this.template.attack_range || this.template.attackRange || 35;
    this.attackCooldown = this.template.attack_cooldown_ms || this.template.attackCooldown || 1400;
    this.exp = this.template.exp_reward || this.template.exp || 30;

    // MMO Clássico: parado no spawn por padrão (roamRadius = 0); só perambula se configurado no /admin
    const roamPx = Math.max(0, Number(spawnOpts?.roamRadiusPx ?? spawnOpts?.roamRadius ?? 0) || 0);
    this.moveMode = spawnOpts?.moveMode || (roamPx > 0 ? "roam" : "stationary");
    this.roamRadius = this.moveMode === "roam" ? roamPx : 0;

    // MMO Padrão de Ouro: 'passive' por padrão (só ataca se atacado) ou 'aggressive' (detecta no raio)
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
    this.specialBehaviors = sb || {};
    this.isInvisible = false;
    this.isFleeing = false;
    this.teleported = false;
    this.lastTeleportTime = 0;
    this.lastInvisTime = 0;
    this.lastDamageTime = 0;
  }

  resolveTargetPlayer(playersMap) {
    if (!this.targetPlayerId || !playersMap) return null;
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
        // Se preso ao retornar, realoca suavemente no spawn livre
        const freeSpawn = this.mapManager
          ? this.mapManager.findNearestWalkable(this.mapId, this.spawnX, this.spawnY, 10)
          : { x: this.spawnX, y: this.spawnY };
        this.x = freeSpawn.x;
        this.y = freeSpawn.y;
        this.state = "IDLE";
        this.isMoving = false;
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
  update(dt, playersMap, onMonsterAttack, spatialCtx = null) {
    const now = Date.now();

    // 1. Estado MORTO: contagem regressiva para respawn anti-macro
    if (this.state === "DEAD") {
      if (now >= this.respawnAt) {
        this.respawn();
      }
      return;
    }

    // Fase 5 (5.11): Escalonamento dinâmico de HP por jogadores próximos (configurável em game_settings, desligável)
    if (spatialCtx?.playerHash && this.state === "CHASE" && !this._scaledForEncounter) {
      const enabled = gameData.getSetting("party_hp_scaling_enabled", false);
      if (enabled === true || enabled === "true") {
        const perPlayer = Number(gameData.getSetting("party_hp_scaling_per_player", 0.25)) || 0.25;
        const nearby = spatialCtx.playerHash.queryRadius(this.x, this.y, 420);
        const extraPlayers = Math.max(0, nearby.length - 1);
        if (extraPlayers > 0) {
          const mult = 1 + Math.min(2.0, extraPlayers * perPlayer);
          const baseMax = Number(this.template?.max_hp || this.maxHp);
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

    // Executa Passiva de Invisibilidade
    const invisDur = this.specialBehaviors.invisibilityDurationMs || 0;
    const invisCd = this.specialBehaviors.invisibilityCooldownMs || 15000;
    if (invisDur > 0) {
      if (!this.lastInvisTime) this.lastInvisTime = now;
      const cycle = (now - this.lastInvisTime) % (invisDur + invisCd);
      this.isInvisible = cycle < invisDur;
    } else {
      this.isInvisible = false;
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
        this.dotEffects.delete(dotKey);
      } else {
        dotData.accumMs = (dotData.accumMs || 0) + dt;
        if (dotData.accumMs >= 1000 && this.state !== "DEAD") {
          const ticks = Math.floor(dotData.accumMs / 1000);
          dotData.accumMs -= ticks * 1000;
          const dotDmg = Math.max(1, Math.round(dotData.dps * ticks));
          const dotRes = this.takeDamage(dotDmg, dotData.attacker || null, dotKey === "burn", "dot", { isDot: true });
          if (spatialCtx?.onMonsterDotTick) {
            spatialCtx.onMonsterDotTick(this, dotDmg, dotKey, dotRes.isDead, dotData.attacker || null);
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

    // 3. Validação do Alvo Atual (playersMap é indexado por socketId; targetPlayerId é characterId)
    let target = this.resolveTargetPlayer(playersMap);

    // Se o alvo morreu, saiu do mapa ou entrou em uma Zona Segura, limpa imediatamente aggro e retorna ao spawn
    const targetInSafeZone = Boolean(!this.ownerPlayerId && target && this.mapManager?.isInSafeZone(this.mapId, target.x, target.y));
    if (!target || target.hp <= 0 || target.isDead || target.mapId !== this.mapId || targetInSafeZone) {
      if (this.targetPlayerId) {
        this.targetPlayerId = null;
        this.damageContributors.clear();
      }
      target = null;

      // Monstros agressivos procuram alvos no raio de aggro (via SpatialHash O(1) quando disponível).
      // Monstros passivos/neutros NUNCA procuram alvos por proximidade — apenas atacam se forem atacados!
      const isAggro = (this.behavior === "aggressive" || (this.isBoss && this.behavior !== "passive" && this.behavior !== "neutral"));
      if (isAggro) {
        let closestDist = this.aggroRadius;
        const candidates = spatialCtx?.playerHash
          ? spatialCtx.playerHash.queryRadius(this.x, this.y, this.aggroRadius)
          : playersMap.values();
        for (const player of candidates) {
          if (this.ownerPlayerId && player.id !== this.ownerPlayerId) continue;
          if (player.hp <= 0 || player.isDead || player.mapId !== this.mapId) continue;
          if (player.buffs?.has("stealth")) continue;
          if (player.spawnProtectionUntil && now < player.spawnProtectionUntil) continue;
          if (!this.ownerPlayerId && this.mapManager?.isInSafeZone(this.mapId, player.x, player.y)) continue;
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
        }
      }

      // Se não há alvo e não está em retorno/descanso, volta ao spawn imediatamente
      if (!target && this.state !== "RETURNING" && this.state !== "IDLE" && this.state !== "DEAD") {
        this.targetPlayerId = null;
        this.damageContributors.clear();
        this.state = "RETURNING";
        this.isMoving = true;
      }
    }

    // Avalia regras dinâmicas da IA Gemini por tick
    this.evaluateRules("onTimer", { playersMap, dtSec });
    if (target) {
      this.evaluateRules("onHpBelow", { player: target, playersMap, dtSec });
      this.evaluateRules("onTargetDistance", { player: target, playersMap, dtSec });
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
    if (tpCd > 0 && target && this.state === "CHASE") {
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

      // Verificação de Limite de Perseguição (Leash configurável em game_settings.monster_max_leash_px)
      const distFromSpawn = Math.hypot(this.x - this.spawnX, this.y - this.spawnY);
      const cfgLeash = Number(gameData.settings?.get("monster_max_leash_px"));
      const maxLeashDist = (Number.isFinite(cfgLeash) && cfgLeash >= 200)
        ? Math.max(cfgLeash, this.leashRange)
        : Math.max(650, this.leashRange * 1.5);
      if (distFromSpawn > maxLeashDist) {
        this.targetPlayerId = null;
        this.damageContributors.clear();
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

      // Ao alcance de ataque: desfere golpe quando o cooldown permitir
      if (dist <= this.attackRange) {
        this.isMoving = false;
        if (now - this.lastAttackTime >= this.attackCooldown) {
          this.lastAttackTime = now;
          this.evaluateRules("onAttack", { player: target });
          if (onMonsterAttack) {
            onMonsterAttack(this, target);
          }
        }
      } else if (!this.ccEffects.has("root")) {
        // Persegue em direção ao jogador com colisão deslizante (X e Y independentes)
        let currentSpeed = this.speed * 0.82;
        if (this.buffs.has("buff_speed")) currentSpeed *= 1.35;
        if (this.ccEffects.has("slow")) currentSpeed *= 0.5;

        const step = currentSpeed * dtSec;
        this.moveWithSliding(dx, dy, step);
        this.isMoving = true;
      } else {
        this.isMoving = false;
      }
    } else if (this.state === "RETURNING") {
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
        this.damageContributors.clear();
      } else {
        const step = this.speed * 0.9 * dtSec;
        this.moveWithSliding(dx, dy, step);
        this.isMoving = true;
        this.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up");
      }
    } else if (this.state === "IDLE") {
      // MMO Clássico: parado no ponto exato de spawn por padrão (roamRadius === 0)
      if (this.moveMode !== "roam" || this.roamRadius <= 0) {
        this.isMoving = false;
        this.targetWanderX = this.spawnX;
        this.targetWanderY = this.spawnY;
      } else {
        // Patrulha suave dentro da área configurada no /admin
        this.idleTimer -= dt;
        if (this.idleTimer <= 0) {
          this.idleTimer = 3000 + Math.random() * 3500;
          this.pickNewWanderTarget();
        }

        const dx = this.targetWanderX - this.x;
        const dy = this.targetWanderY - this.y;
        const dist = Math.hypot(dx, dy);

        if (dist > 4) {
          const step = (this.speed * 0.35) * dtSec;
          const moved = this.moveWithSliding(dx, dy, step);
          if (moved < 0.05) {
            this.pickNewWanderTarget();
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
    }

    // Fase 5 (5.1): Separação suave entre monstros em perseguição/movimento (não desloca monstros parados no spawn)
    if (spatialCtx?.monsterHash && this.state !== "DEAD" && (this.state === "CHASE" || this.isMoving)) {
      this.applySoftMonsterSeparation(dtSec, spatialCtx.monsterHash);
    }

    // Detector Anti-Stuck: impede qualquer monstro de ficar travado > 1.5s em árvores/bordas
    this.checkAntiStuck(dt);
  }

  /**
   * Fase 5 (5.1): Separação suave entre monstros próximos para formar arco sem sobreposição total, respeitando paredes.
   */
  applySoftMonsterSeparation(dtSec, monsterHash) {
    const minSep = 36;
    const neighbors = monsterHash.queryRadius(this.x, this.y, minSep + 6);
    if (neighbors.length <= 1) return;

    let pushX = 0;
    let pushY = 0;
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
      const strength = (minSep - dist) / minSep;
      pushX += (dx / dist) * strength;
      pushY += (dy / dist) * strength;
    }

    const mag = Math.hypot(pushX, pushY);
    if (mag > 0.01) {
      const step = Math.min(18, Math.max(2.5, this.speed * 0.55 * dtSec * Math.min(1.5, mag)));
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

  takeDamage(amount, attackerPlayer, isMagic = false, damageType = "physical", options = {}) {
    if (this.state === "DEAD") {
      return { damageTaken: 0, isDead: false };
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

    // Redução de dano pela defesa física ou mágica do monstro (com shreds, perfuração e vulnerabilidade)
    const rawDefBase = isMagic ? (this.magicDef ?? this.defense) : this.defense;
    let effectiveDefense = this.buffs.has("buff_defense") ? Math.round(rawDefBase * 1.5) : rawDefBase;
    if (!isMagic && this.ccEffects.has("armor_shred")) {
      effectiveDefense = Math.round(effectiveDefense * 0.55);
    }
    if (isMagic && this.ccEffects.has("magic_shred")) {
      effectiveDefense = Math.round(effectiveDefense * 0.55);
    }
    if (options.ignoreDef) {
      effectiveDefense = 0;
    } else if (options.armorPenPct && options.armorPenPct > 0) {
      effectiveDefense = Math.max(0, Math.round(effectiveDefense * (1 - Math.min(1, options.armorPenPct))));
    }

    const reduction = effectiveDefense / (effectiveDefense + 70);
    let netDamage = Math.max(1, Math.round(amount * (1 - reduction)));
    if (this.ccEffects.has("vulnerability")) {
      netDamage = Math.round(netDamage * 1.30);
    }

    this.hp -= netDamage;
    this.lastDamageTime = Date.now();

    // Registra contribuição de dano do jogador atacante (Combate Compartilhado)
    if (attackerPlayer) {
      const prev = this.damageContributors.get(attackerPlayer.id) || 0;
      this.damageContributors.set(attackerPlayer.id, prev + netDamage);
    }

    // Passiva de Dano Refletido (Retaliação / Espelho)
    let reflectedDamage = 0;
    if (this.specialBehaviors.reflectDamagePercent && this.specialBehaviors.reflectDamagePercent > 0 && attackerPlayer) {
      reflectedDamage = Math.round(netDamage * (this.specialBehaviors.reflectDamagePercent / 100));
      if (reflectedDamage > 0) {
        attackerPlayer.takeDamage(reflectedDamage);
      }
    }

    // Regra Ouro MMO: Ao tomar dano fora do estado DEAD, atrai aggro imediato para o agressor (respeitando Taunt ativo)
    if (attackerPlayer && this.state !== "DEAD") {
      if (!this.ccEffects.has("taunt") || !this.tauntedByPlayerId) {
        this.targetPlayerId = attackerPlayer.id;
      }
      this.state = "CHASE";
    }

    this.evaluateRules("onHit", { player: attackerPlayer, damage: netDamage });

    if (this.hp <= 0) {
      this.hp = 0;
      this.state = "DEAD";
      this.isMoving = false;
      this.evaluateRules("onDeath", { player: attackerPlayer });

      // Tempo de respawn com variação de ±20%
      const jitter = (Math.random() * 0.4 - 0.2) * this.respawnSec;
      const finalSec = Math.max(5, this.respawnSec + jitter);
      this.respawnAt = Date.now() + finalSec * 1000;

      return { damageTaken: netDamage, isDead: true, reflected: reflectedDamage };
    }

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
            const angle = Math.random() * Math.PI * 2;
            const offset = 45;
            this.x = tgt.x + Math.cos(angle) * offset;
            this.y = tgt.y + Math.sin(angle) * offset;
            this.teleported = true;
          }
          break;
        }
        case "invisibility": {
          const dur = act.durationMs || 3000;
          this.isInvisible = true;
          this.lastInvisTime = now;
          break;
        }
        case "flee": {
          this.isFleeing = true;
          this.fleeUntil = now + (act.durationMs || 4000);
          break;
        }
        case "healPercent": {
          const antiHealMult = this.ccEffects.has("antiheal") ? 0.2 : 1.0;
          const amt = ((this.maxHp * (act.amount || 10)) / 100) * antiHealMult;
          this.hp = Math.min(this.maxHp, this.hp + amt);
          break;
        }
        case "shout": {
          this.latestShout = { text: act.text || "...", time: now };
          break;
        }
        case "applyEffect": {
          if (player && act.effect && typeof player.applyCC === "function") {
            player.applyCC(act.effect, act.durationMs || 3000);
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
              if (p.mapId === this.mapId && !p.isDead && Math.hypot(p.x - this.x, p.y - this.y) <= rad) {
                p.takeDamage(dmg);
              }
            }
          }
          break;
        }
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

  applyCC(effectType, durationMs, extra = {}) {
    const exp = Date.now() + durationMs;
    this.ccEffects.set(effectType, exp);
    if (effectType === "taunt" && extra.tauntedByPlayerId) {
      this.tauntedByPlayerId = extra.tauntedByPlayerId;
      this.targetPlayerId = extra.tauntedByPlayerId;
      if (this.state !== "DEAD") this.state = "CHASE";
    }
    if (["burn", "bleed", "poison"].includes(effectType)) {
      const dps = Math.max(4, Number(extra.dps) || 14);
      this.dotEffects.set(effectType, {
        dps,
        expiresAt: exp,
        attacker: extra.attacker || null,
        accumMs: 0
      });
    }
  }

  /**
   * Respawn Anti-Macro:
   * NUNCA respawna na exata mesma coordenada anterior (mínimo 1 tile / 32px de diferença).
   */
  respawn() {
    const angle = Math.random() * Math.PI * 2;
    const offset = 35 + Math.random() * 45; // Entre 35px e 80px do centro

    const rawX = Math.round(this.spawnX + Math.cos(angle) * offset);
    const rawY = Math.round(this.spawnY + Math.sin(angle) * offset);
    const freePos = this.mapManager
      ? this.mapManager.findNearestWalkable(this.mapId, rawX, rawY, 10)
      : { x: rawX, y: rawY };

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
    this.ccEffects.clear();
    this.dotEffects.clear();
    this.tauntedByPlayerId = null;
    this.buffs.clear();
    this.damageContributors.clear();
  }

  toSnapshot() {
    return {
      instanceId: this.instanceId,
      templateId: this.templateId,
      name: this.template.name,
      type: this.template.type,
      sprite: this.sprite,
      frameW: this.frameW,
      frameH: this.frameH,
      scale: this.scale,
      isBoss: this.isBoss,
      level: this.level,
      x: Math.round(this.x),
      y: Math.round(this.y),
      facing: this.facing,
      isMoving: this.isMoving,
      hp: Math.round(this.hp),
      maxHp: this.maxHp,
      state: this.state,
      isInvisible: !!this.isInvisible,
      isFleeing: !!this.isFleeing,
      teleported: !!this.teleported,
      shout: (this.latestShout && (Date.now() - this.latestShout.time < 3500)) ? this.latestShout.text : null
    };
  }
}
