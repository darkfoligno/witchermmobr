import { HEROES_DATA } from "./data/heroes.js";
import { CONFIG } from "../config/config.js";
import { PersistenceManager } from "../db/persistence.js";
import { gameData } from "./GameData.js";
import { rpgMakerNextLevelExp, calculateHeroBaseStats } from "./rpgMakerCurves.js";
import { getHeroStanceConfig } from "./data/HeroStances.js";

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

    // Atributos de Combate Autoritativos
    this.level = level || 1;
    this.exp = exp || 0;
    this.gold = Number(gold) || 50;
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

    // Fonte única de velocidade (game_settings.base_speed_scale -> CONFIG.MOVEMENT.BASE_SPEED_SCALE)
    const configuredScale = Number(gameData.settings?.get("base_speed_scale"));
    this.speedScale = Number.isFinite(configuredScale) && configuredScale > 0
      ? configuredScale
      : (CONFIG.MOVEMENT?.BASE_SPEED_SCALE || 1.1);
    this.baseSpeed = this.moveSpeed * this.speedScale; // ~135 px/s com 1.1

    // Rastreamento de Habilidades, Cooldowns e Efeitos
    this.cooldowns = new Map(); // slotId -> timestamp que termina
    this.buffs = new Map();     // buffName -> { expiresAt, amount, modifier }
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
    this.inventory = [];

    // Proteção Anti-Cheat: Rate Limiting e Token Bucket de Distância (Fase 2 - Item 2.5)
    this.lastMoveTime = Date.now();
    this.lastBudgetRefill = Date.now();
    this.moveBudget = this.baseSpeed * 1.2 + 96; // orçamento inicial para absorver rajadas pós-lag
    this.movePacketCount = 0;
    this.skillPacketCount = 0;
    this.rateLimitResetTime = Date.now() + 1000;
    this.lastHeroSwitch = 0;
    this.isCombatLogging = false;
    this.combatLogTimer = null;

    this.recalculateStats();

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

  isDirty() {
    return this.getDirtyFields().length > 0;
  }

  markSaved(snap = this.getSaveSnapshot(), savedGold = false) {
    this._lastSaved = { ...snap };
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
    this.heroId = heroId;
    this.hero = HEROES_DATA[heroId] || HEROES_DATA.geralt;
    this.level = charRow.level || 1;
    this.exp = charRow.experience || 0;
    this.recalculateStats();
    this.hp = charRow.current_hp !== undefined && charRow.current_hp !== null ? Number(charRow.current_hp) : this.maxHp;
    this.energy = charRow.current_energy !== undefined && charRow.current_energy !== null ? Number(charRow.current_energy) : this.maxEnergy;

    this.attackSpeedMs = this.hero.attackSpeedMs || 800;
    this.debuffResistance = this.hero.debuffResistance || 15;
    this.critResistance = this.hero.critResistance || 15;

    this.activeStance = "mode_a";
    this.cooldowns.clear();
    this.buffs.clear();
    this.revertTransformation();
    this.lastHeroSwitch = Date.now();
    this.spawnProtectionUntil = Date.now() + 5000;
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
      "root", "stun", "freeze", "antiheal"
    ];
    for (const k of DEBUFF_KEYS) {
      this.buffs.delete(k);
    }
  }

  applyCC(effectType, durationMs = 2500) {
    if (this.buffs.has("cc_immune") || this.buffs.has("invulnerable")) return false;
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

  recalculateStats() {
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

    for (const item of (this.inventory || [])) {
      if (item.equipped === 1 && item.stat_bonus) {
        try {
          const stats = typeof item.stat_bonus === "string" ? JSON.parse(item.stat_bonus) : item.stat_bonus;
          if (stats.attack || stats.atk) bonusAtk += Number(stats.attack || stats.atk);
          if (stats.magic_atk || stats.magicAtk) bonusMagicAtk += Number(stats.magic_atk || stats.magicAtk);
          if (stats.defense || stats.def) bonusDef += Number(stats.defense || stats.def);
          if (stats.magic_def || stats.magicDef) bonusMagicDef += Number(stats.magic_def || stats.magicDef);
          if (stats.hp) bonusHp += Number(stats.hp);
          if (stats.energy) bonusEnergy += Number(stats.energy);
          if (stats.speed) bonusSpeed += Number(stats.speed);
          if (stats.res_debuff || stats.debuff_resistance) bonusResDebuff += Number(stats.res_debuff || stats.debuff_resistance);
          if (stats.res_crit || stats.crit_resistance) bonusResCrit += Number(stats.res_crit || stats.crit_resistance);
        } catch (e) {}
      }
    }

    const stanceMods = this.getStanceMods();
    const defMult = Number(stanceMods.defMult) || 1;
    const speedMult = Number(stanceMods.speedMult) || 1;

    this.maxHp = baseStats.hp + bonusHp;
    this.hp = Math.min(this.hp || this.maxHp, this.maxHp);
    this.maxEnergy = baseStats.energy + bonusEnergy;
    this.energy = Math.min(this.energy || this.maxEnergy, this.maxEnergy);
    this.attack = baseStats.physAtk + bonusAtk;
    this.defense = Math.round((baseStats.physDef + bonusDef) * defMult);
    this.physAtk = this.attack;
    this.magicAtk = baseStats.magicAtk + bonusMagicAtk;
    this.physDef = this.defense;
    this.magicDef = Math.round((baseStats.magicDef + bonusMagicDef) * defMult);
    this.debuffResistance = Math.min(100, (Number(heroClass?.debuff_resistance) || 0) + bonusResDebuff);
    this.critResistance = Math.min(100, (Number(heroClass?.crit_resistance) || 0) + bonusResCrit);
    this.moveSpeed = Math.round((baseStats.speed + bonusSpeed) * speedMult);
    this.baseSpeed = this.moveSpeed * this.speedScale;
  }

  update(dt) {
    const now = Date.now();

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

    // 2. Processamento da Habilidade Meditar (Geralt)
    if (this.isMeditating) {
      if (now >= this.meditateEndTime) {
        this.hp = this.maxHp;
        this.energy = this.maxEnergy;
        this.isMeditating = false;
        PersistenceManager.savePlayer(this);
      }
      return;
    }

    // 3. Expiração de Buffs e Debuffs
    for (const [key, buff] of this.buffs.entries()) {
      if (now >= buff.expiresAt) {
        if (key === "transformation" || key.startsWith("transform_")) {
          this.revertTransformation();
        }
        this.buffs.delete(key);
      }
    }

    // 4. Regeneração Natural de Energia e Vida fora de combate + Cura ao longo do tempo (HoT)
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
    if (this.energy < this.maxEnergy) {
      this.energy = Math.min(this.maxEnergy, this.energy + 8 * dtSec);
    }

    if (now - this.lastCombatTime > 5000 && this.hp < this.maxHp) {
      this.hp = Math.min(this.maxHp, this.hp + 6 * dtSec);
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

    let speedMult = 1.0;
    if (this.buffs.has("speed_boost") || this.buffs.has("speed_buff")) {
      const spdSt = gameData.getStatusEffect?.("speed_boost");
      speedMult += spdSt?.speed_mult ? (Number(spdSt.speed_mult) - 1.0) : 0.38;
    }
    if (this.buffs.has("stealth")) {
      speedMult += 0.20;
    }
    if (this.buffs.has("slow")) {
      const slowSt = gameData.getStatusEffect?.("slow");
      speedMult -= slowSt?.speed_mult ? (1.0 - Number(slowSt.speed_mult)) : 0.45;
    }
    const liveScale = Number(gameData.settings?.get("base_speed_scale"));
    if (Number.isFinite(liveScale) && liveScale > 0 && liveScale !== this.speedScale) {
      this.speedScale = liveScale;
      this.baseSpeed = this.moveSpeed * this.speedScale;
    }
    const effectiveSpeed = this.baseSpeed * speedMult;

    // Fase 2 (Item 2.5): Token Bucket de distância acumulada por segundo (tolera rajadas após lag)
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
      // Tolera teleporte / respawn / troca de mapa recente com proteção
      if (this.spawnProtectionUntil && now < this.spawnProtectionUntil) {
        this.x = newX;
        this.y = newY;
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

    // Fase 2 (Item 2.6) + Sliding X/Y sincronizado com cliente:
    // Varre o trajeto em passos <= 8px tentando primeiro o deslocamento completo e, se bloqueado,
    // deslizando independentemente nos eixos X e Y (evita travar em parede e causar rubberband).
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
        // Tenta deslizar eixo X independente
        let slidThisStep = false;
        if (Math.abs(stepX) > 0.001 && !mm.isBlocked(this.mapId, tryX, curY)) {
          curX = tryX;
          movedAny = true;
          slidThisStep = true;
        }
        // Tenta deslizar eixo Y independente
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
    if ((this.buffs.has("stun") || this.buffs.has("freeze")) && skill.effect_type !== "cleanse_and_atk_buff" && skill.effect_type !== "cleanse_and_energy") {
      return { canCast: false, reason: "Você está atordoado/congelado!" };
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
    this.cooldowns.set(String(slotKey), Date.now() + cooldownMs);
  }

  takeDamage(amount, isMagic = false) {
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
    this.lastCombatTime = now;

    if (this.isMeditating) {
      this.isMeditating = false;
    }

    if (this.buffs.has("invulnerable")) {
      return { damageTaken: 0, absorbed: true, invulnerable: true, isDead: false };
    }

    const stanceMods = this.getStanceMods();
    const dodgeChance = Math.min(0.60, (Number(stanceMods.dodgeChance) || 0) + (this.buffs.has("stealth") ? 0.35 : 0));
    if (dodgeChance > 0 && Math.random() < dodgeChance) {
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

    if (stanceMods.damageTakenMult) {
      netDamage = Math.max(1, Math.round(netDamage * Number(stanceMods.damageTakenMult)));
    }
    if (this.buffs.has("damage_reduction")) {
      netDamage = Math.max(1, Math.round(netDamage * 0.60));
    }

    let reflectedDamage = 0;
    let counterDamage = 0;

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

    // Quen Geralt: Reflete 35% do dano de volta (lido de status_effects)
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

    // Yennefer / Morkvarg: Impede morte enquanto durar o efeito (mínimo 1 de HP)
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
    const currentExp = Number(this.exp) || 0;
    // Deduz 10% da EXP atual sem regredir de nível (mínimo 0 do nível atual)
    const lostExp = Math.floor(currentExp * 0.10);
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
    this.isMoving = false;
  }

  heal(amount) {
    if (this._gaunterNoHealUntil && Date.now() < this._gaunterNoHealUntil) return;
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

  addExp(amount) {
    this.exp += amount;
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

    if (leveledUp) {
      PersistenceManager.savePlayer(this);
    }

    return { leveledUp, newLevel: this.level };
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
      speed: Math.round(this.baseSpeed),
      partyId: this.partyId,
      activeStance: this.activeStance || "mode_a",
      isStealthed: this.buffs.has("stealth"),
      isMeditating: this.isMeditating,
      spawnProtectionUntil: this.spawnProtectionUntil || 0
    };
  }

  toSelfStats() {
    const cooldownsObj = {};
    for (const [slot, time] of this.cooldowns.entries()) {
      cooldownsObj[slot] = Math.max(0, time - Date.now());
    }

    const buffsArr = [];
    for (const [key, b] of this.buffs.entries()) {
      buffsArr.push({
        key,
        name: key,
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
      buffs: buffsArr,
      cooldowns: cooldownsObj
    };
  }
}
