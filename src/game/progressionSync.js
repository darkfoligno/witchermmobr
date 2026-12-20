import { db } from "../db/client.js";
import { gameData } from "./GameData.js";

/**
 * Função autoritativa única para sincronizar progressão de nível de um personagem:
 * - Atualiza level, exp, max_unlocked_level, stats derivados, HP/Energia e skills desbloqueadas.
 * - Persiste no SQLite e, se o jogador estiver online, atualiza memória e emite eventos ao socket.
 */
export async function syncCharacterProgression(
  charId,
  newLevel,
  { livePlayer = null, io = null, exp = undefined, healFull = true } = {}
) {
  const lvl = Math.max(1, Math.min(150, Math.round(Number(newLevel) || 1)));
  const nextExp = exp !== undefined ? Math.max(0, Math.round(Number(exp) || 0)) : 0;

  let heroId = livePlayer?.heroId || "geralt";
  let flagsObj = livePlayer?.flags && typeof livePlayer.flags === "object" ? { ...livePlayer.flags } : null;
  let hpVal = livePlayer?.hp ?? 250;
  let maxHpVal = livePlayer?.maxHp ?? 250;
  let energyVal = livePlayer?.energy ?? 100;
  let maxEnergyVal = livePlayer?.maxEnergy ?? 100;

  if (livePlayer) {
    livePlayer.level = lvl;
    livePlayer.exp = nextExp;
    livePlayer.flags = livePlayer.flags && typeof livePlayer.flags === "object" ? livePlayer.flags : {};
    livePlayer.flags.max_unlocked_level = lvl;
    livePlayer._flagsDirty = true;

    if (typeof livePlayer.recalculateStats === "function") {
      livePlayer.recalculateStats();
    }
    if (healFull) {
      livePlayer.hp = livePlayer.maxHp;
      livePlayer.energy = livePlayer.maxEnergy;
      livePlayer.isDead = false;
    } else {
      livePlayer.hp = Math.min(livePlayer.maxHp, Math.max(1, Number(livePlayer.hp || livePlayer.maxHp)));
      livePlayer.energy = Math.min(livePlayer.maxEnergy, Math.max(0, Number(livePlayer.energy ?? livePlayer.maxEnergy)));
    }
    livePlayer.markDirty?.("level");
    livePlayer.markDirty?.("experience");
    livePlayer.markDirty?.("flags");
    livePlayer.markDirty?.("stats");

    heroId = livePlayer.heroId || "geralt";
    flagsObj = livePlayer.flags;
    hpVal = Math.round(livePlayer.hp);
    maxHpVal = Math.round(livePlayer.maxHp);
    energyVal = Math.round(livePlayer.energy);
    maxEnergyVal = Math.round(livePlayer.maxEnergy);
  } else if (charId) {
    const rowRes = await db.execute({
      sql: "SELECT hero_id, flags, current_hp, max_hp, current_energy, max_energy FROM characters WHERE id = ? LIMIT 1",
      args: [charId]
    });
    if (rowRes.rows.length > 0) {
      const r = rowRes.rows[0];
      heroId = r.hero_id || "geralt";
      try {
        flagsObj = r.flags ? JSON.parse(r.flags) : {};
      } catch {
        flagsObj = {};
      }
      flagsObj.max_unlocked_level = lvl;
      hpVal = Number(r.current_hp || r.max_hp || 250);
      maxHpVal = Number(r.max_hp || 250);
      energyVal = Number(r.current_energy ?? r.max_energy ?? 100);
      maxEnergyVal = Number(r.max_energy || 100);
    }
  }

  if (charId && flagsObj) {
    await db.execute({
      sql: `UPDATE characters
            SET level = ?, experience = ?, current_hp = ?, max_hp = ?, current_energy = ?, max_energy = ?, flags = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = ?`,
      args: [lvl, nextExp, hpVal, maxHpVal, energyVal, maxEnergyVal, JSON.stringify(flagsObj), charId]
    }).catch((err) => {
      console.warn("[syncCharacterProgression] Erro ao persistir no SQLite:", err?.message || err);
    });
  }

  const allHeroSkills = gameData.getSkillsForHero(heroId) || [];
  const unlockedSkills = allHeroSkills.filter((sk) => {
    const reqLvl = Number(sk.unlock_level ?? sk.required_level ?? sk.unlockLevel ?? 1);
    return lvl >= reqLvl;
  });

  if (livePlayer?.socketId && io) {
    const selfPayload = typeof livePlayer.toSelfStats === "function" ? livePlayer.toSelfStats() : { level: lvl, exp: nextExp };
    io.to(livePlayer.socketId).emit("self_stats", selfPayload);
    io.to(livePlayer.socketId).emit("player_stats_updated", selfPayload);
    io.to(livePlayer.socketId).emit("skills_updated", {
      heroId,
      level: lvl,
      skills: allHeroSkills,
      unlockedSkillCodes: unlockedSkills.map((s) => s.id || s.code)
    });
  }

  return {
    ok: true,
    level: lvl,
    exp: nextExp,
    maxHp: maxHpVal,
    maxEnergy: maxEnergyVal,
    attack: livePlayer?.attack ?? null,
    magicAtk: livePlayer?.magicAtk ?? null,
    defense: livePlayer?.defense ?? null,
    unlockedSkillsCount: unlockedSkills.length,
    skills: allHeroSkills
  };
}
