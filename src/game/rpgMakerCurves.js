/**
 * rpgMakerCurves.js - Motor Matemático de Curvas RPG Maker MV/MZ
 * The Witcher MMO 2D
 * 
 * Implementa com exatidão a matemática do RPG Maker MV/MZ para:
 * 1. Curva de Experiência (base, extra, accelA, accelB)
 * 2. Curva de Crescimento de Parâmetros/Atributos (val1, val99, curvatura/gamma)
 */

/**
 * Calcula a EXP acumulada necessária para atingir determinado nível no padrão RPG Maker MV/MZ.
 * 
 * @param {number} level Nível desejado (1 a 99)
 * @param {object} expParams { base, extra, accA, accB }
 * @returns {number} EXP total acumulada
 */
export function rpgMakerExpForLevel(level, expParams = {}) {
  const lvl = Math.max(1, Math.min(99, Math.floor(level)));
  if (lvl <= 1) return 0;

  const base = Number(expParams.base ?? expParams.baseValue ?? 30);
  const extra = Number(expParams.extra ?? expParams.extraValue ?? 20);
  const accA = Number(expParams.accA ?? expParams.accelA ?? 30);
  const accB = Number(expParams.accB ?? expParams.accelB ?? 30);

  let total = 0;
  for (let i = 1; i < lvl; i++) {
    let value = Math.round(
      (base * Math.pow(i - 1, 0.9 + accA / 250) * i * (i + 1)) / (6 + extra * 0.1)
    );
    value += Math.round((value * (i - 1) * accB) / 2000);
    total += value;
  }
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
  const currentLvl = Math.max(1, Math.min(98, Math.floor(level)));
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
  const lvl = Math.max(1, Math.min(99, Math.floor(level)));
  if (lvl === 1) {
    return Number(statCurve?.val1 ?? fallbackVal1);
  }

  if (statCurve && statCurve.val1 !== undefined && statCurve.val99 !== undefined) {
    const val1 = Number(statCurve.val1);
    const val99 = Number(statCurve.val99);
    const gamma = Number(statCurve.gamma ?? 1.0);

    const progress = Math.max(0, Math.min(1, (lvl - 1) / 98));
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

  return {
    hp,
    energy,
    physAtk,
    magicAtk,
    physDef,
    magicDef,
    speed,
    moveSpeed: speed
  };
}
