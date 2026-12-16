/**
 * rpgMakerCurves.js - Motor Matemático de Curvas RPG Maker MV/MZ
 * The Witcher MMO 2D
 * 
 * Implementa com exatidão a matemática do RPG Maker MV/MZ para:
 * 1. Curva de Experiência (base, extra, accelA, accelB)
 * 2. Curva de Crescimento de Parâmetros/Atributos (val1, val99, curvatura/gamma)
 */

export const HERO_EXP_PROFILES = {
  olgierd: { base: 28, extra: 21, accA: 29, accB: 29 },
  eskel: { base: 29, extra: 20, accA: 29, accB: 30 },
  lambert: { base: 29, extra: 20, accA: 29, accB: 30 },
  zoltan: { base: 29, extra: 20, accA: 29, accB: 30 },
  dandelion: { base: 29, extra: 20, accA: 29, accB: 30 },
  dijkstra: { base: 29, extra: 20, accA: 29, accB: 30 },
  shani: { base: 29, extra: 20, accA: 29, accB: 30 },
  priscilla: { base: 29, extra: 20, accA: 29, accB: 30 },
  geralt: { base: 30, extra: 20, accA: 30, accB: 30 },
  cerys: { base: 30, extra: 20, accA: 30, accB: 30 },
  hjalmar: { base: 30, extra: 20, accA: 30, accB: 30 },
  letho: { base: 30, extra: 20, accA: 30, accB: 30 },
  morkvarg: { base: 30, extra: 20, accA: 30, accB: 30 },
  vlodimir: { base: 30, extra: 20, accA: 30, accB: 30 },
  keira: { base: 30, extra: 20, accA: 30, accB: 30 },
  triss: { base: 30, extra: 20, accA: 30, accB: 30 },
  syanna: { base: 30, extra: 20, accA: 30, accB: 30 },
  ciri: { base: 31, extra: 19, accA: 30, accB: 30 },
  yennefer: { base: 31, extra: 19, accA: 30, accB: 30 },
  filippa: { base: 31, extra: 19, accA: 30, accB: 30 },
  fringilla: { base: 31, extra: 19, accA: 30, accB: 30 },
  regis: { base: 31, extra: 19, accA: 30, accB: 30 },
  dettlaff: { base: 32, extra: 19, accA: 31, accB: 30 },
  saskia: { base: 38, extra: 25, accA: 30, accB: 30 },
  vivienne: { base: 30, extra: 20, accA: 30, accB: 30 },
  iorveth: { base: 27, extra: 18, accA: 30, accB: 30 }
};

const expCurveCache = new Map();

/**
 * Calcula a EXP acumulada necessária para atingir determinado nível no padrão RPG Maker MV/MZ.
 * 
 * @param {number} level Nível desejado (1 a 99)
 * @param {object} expParams { base, extra, accA, accB }
 * @returns {number} EXP total acumulada
 */
export function rpgMakerExpForLevel(level, expParams = {}) {
  const lvl = Math.max(1, Math.min(150, Math.floor(level)));
  if (lvl <= 1) return 0;

  const base = Number(expParams.base ?? expParams.baseValue ?? 30);
  const extra = Number(expParams.extra ?? expParams.extraValue ?? 20);
  const accA = Number(expParams.accA ?? expParams.accelA ?? 30);
  const accB = Number(expParams.accB ?? expParams.accelB ?? 30);

  const cacheKey = `${base}:${extra}:${accA}:${accB}:${lvl}`;
  const cached = expCurveCache.get(cacheKey);
  if (cached !== undefined) return cached;

  let total = 0;
  for (let i = 1; i < lvl; i++) {
    let value;
    if (i === 1) {
      // Lv 1->2 saudável (~150 EXP)
      value = Math.max(150, Math.round(base * 4.5 + extra * 0.8));
    } else {
      value = Math.round(
        (base * Math.pow(i - 1, 0.9 + accA / 250) * i * (i + 1)) / (6 + extra * 0.1)
      );
      value += Math.round((value * (i - 1) * accB) / 2000);
      // Evita queda irreal no Lv 2->5 (antes Lv 2->3 pedia apenas 23 EXP = 1 lobo!)
      if (i <= 8) {
        const earlyFloor = Math.round(145 * Math.pow(i, 1.55));
        value = Math.max(value, earlyFloor);
      }
    }
    total += value;
  }
  expCurveCache.set(cacheKey, total);
  return total;
}

/**
 * Calcula a EXP necessária para subir do nível atual para o próximo nível (delta de EXP).
 * 
 * @param {number} level Nível atual
 * @param {object} expParams { base, extra, accA, accB }
 * @returns {number} EXP necessária para o próximo nível
 */
export function rpgMakerNextLevelExp(level, expParams = {}) {
  const currentLvl = Math.max(1, Math.min(149, Math.floor(level)));
  const expNext = rpgMakerExpForLevel(currentLvl + 1, expParams);
  const expCurrent = rpgMakerExpForLevel(currentLvl, expParams);
  return Math.max(10, expNext - expCurrent);
}

/**
 * Calcula o valor exato de um atributo no nível L (1 a 99) segundo a curva RPG Maker.
 * 
 * @param {number} level Nível do herói (1 a 99)
 * @param {object} statCurve { val1, val99, gamma }
 * @param {number} fallbackVal1 Valor inicial de segurança
 * @param {number} fallbackPerLevel Crescimento linear alternativo de segurança
 * @returns {number} Valor do atributo calculado
 */
export function rpgMakerStatForLevel(level, statCurve, fallbackVal1 = 10, fallbackPerLevel = 2) {
  const lvl = Math.max(1, Math.min(150, Math.floor(level)));
  if (lvl === 1) {
    return Number(statCurve?.val1 ?? fallbackVal1);
  }

  if (statCurve && statCurve.val1 !== undefined && statCurve.val99 !== undefined) {
    const val1 = Number(statCurve.val1);
    const val99 = Number(statCurve.val99);
    const gamma = Number(statCurve.gamma ?? 1.0);

    const progress = Math.max(0, (lvl - 1) / 98);
    const factor = Math.pow(progress, gamma);
    return Math.round(val1 + (val99 - val1) * factor);
  }

  // Fallback caso não haja curva cadastrada
  return Math.round(fallbackVal1 + (lvl - 1) * fallbackPerLevel);
}

/**
 * Calcula todos os atributos primários e secundários para uma classe de herói em determinado nível.
 * 
 * @param {number} level Nível (1 a 99)
 * @param {object} heroClass Registro da classe do herói (hero_classes)
 * @returns {object} Atributos base calculados
 */
export function calculateHeroBaseStats(level, heroClass) {
  let statCurves = {};
  try {
    if (typeof heroClass?.stat_curves === "string") {
      statCurves = JSON.parse(heroClass.stat_curves);
    } else if (heroClass?.stat_curves) {
      statCurves = heroClass.stat_curves;
    }
  } catch (e) {
    statCurves = {};
  }

  const hp = rpgMakerStatForLevel(level, statCurves.hp, heroClass.base_hp || 500, heroClass.hp_per_level || 35);
  const energy = rpgMakerStatForLevel(level, statCurves.energy, heroClass.base_energy || 200, heroClass.energy_per_level || 15);
  const physAtk = rpgMakerStatForLevel(level, statCurves.physAtk, heroClass.base_attack || 50, heroClass.attack_per_level || 4);
  const magicAtk = rpgMakerStatForLevel(level, statCurves.magicAtk, heroClass.magic_attack || 35, 3);
  const physDef = rpgMakerStatForLevel(level, statCurves.physDef, heroClass.base_defense || 22, heroClass.defense_per_level || 2);
  const magicDef = rpgMakerStatForLevel(level, statCurves.magicDef, heroClass.magic_defense || 18, 2);
  const speed = rpgMakerStatForLevel(level, statCurves.speed, heroClass.move_speed || 125, 0.6);
  const debuffResistance = rpgMakerStatForLevel(level, statCurves.debuffResistance, heroClass.debuff_resistance ?? 18, 0.25);
  const critDamageResistance = rpgMakerStatForLevel(level, statCurves.critDamageResistance, heroClass.crit_resistance ?? 16, 0.25);
  const critChance = rpgMakerStatForLevel(level, statCurves.critChance, heroClass.crit_chance ?? 15, 0.15);
  const critDamage = rpgMakerStatForLevel(level, statCurves.critDamage, heroClass.crit_damage ?? 165, 0.35);
  const evasion = rpgMakerStatForLevel(level, statCurves.evasion, heroClass.evasion ?? 10, 0.15);
  const hpRegen = rpgMakerStatForLevel(level, statCurves.hpRegen, heroClass.hp_regen ?? 6, 0.3);
  const energyRegen = rpgMakerStatForLevel(level, statCurves.energyRegen, heroClass.energy_regen ?? 8, 0.25);
  const physResistance = rpgMakerStatForLevel(level, statCurves.physResistance, heroClass.phys_resistance ?? 12, 0.2);
  const elemResistance = rpgMakerStatForLevel(level, statCurves.elemResistance, heroClass.elem_resistance ?? 12, 0.2);

  return {
    hp,
    energy,
    physAtk,
    magicAtk,
    physDef,
    magicDef,
    speed,
    moveSpeed: speed,
    debuffResistance,
    critDamageResistance,
    critChance,
    critDamage,
    evasion,
    hpRegen,
    energyRegen,
    physResistance,
    elemResistance
  };
}
