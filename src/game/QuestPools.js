import { db } from "../db/client.js";
import { gameData } from "./GameData.js";
import { rpgMakerNextLevelExp } from "./rpgMakerCurves.js";

export const KAEN_POMAR_REQUIRED_QUESTS = [
  "q_trevor_wraiths",
  "q_magnus_bosses",
  "q_morvim_zurbaran",
  "q_altair_feiticeiras",
  "q_ursulla_300",
  "q_lucius_trovoada",
  "q_eliah_rubedo",
  "q_sigrith_poder",
  "q_diana_espada"
];

export function hasKaenHologram(player) {
  if (!player) return false;
  if (Number(player.flags?.has_kaen_hologram || 0) === 1) return true;
  if (Array.isArray(player.inventory)) {
    return player.inventory.some((i) => i.item_id === "holograma_kaen_glahel" && Number(i.quantity || 0) >= 1);
  }
  return false;
}

export async function getKaenHologramProgress(player) {
  if (!player?.id) {
    return { completedCount: 0, totalRequired: KAEN_POMAR_REQUIRED_QUESTS.length, missingCount: KAEN_POMAR_REQUIRED_QUESTS.length, hasHologram: false };
  }
  const ph = KAEN_POMAR_REQUIRED_QUESTS.map(() => "?").join(",");
  const res = await db.execute({
    sql: `SELECT quest_id FROM character_quests WHERE character_id = ? AND status = 'completed' AND quest_id IN (${ph})`,
    args: [player.id, ...KAEN_POMAR_REQUIRED_QUESTS]
  }).catch(() => ({ rows: [] }));
  const doneSet = new Set((res.rows || []).map((r) => String(r.quest_id)));
  const completedCount = doneSet.size;
  const totalRequired = KAEN_POMAR_REQUIRED_QUESTS.length;
  return {
    completedCount,
    totalRequired,
    missingCount: Math.max(0, totalRequired - completedCount),
    hasHologram: hasKaenHologram(player)
  };
}

const EXCLUDED_MONSTER_CODES = new Set([
  "verdum",
  "lugubre",
  "geels_reflexo",
  "ovelha",
  "porco",
  "vaca"
]);

const EXCLUDED_MAP_IDS = new Set([
  "pomarbranco",
  "drakkar"
]);

export function getUnlockedMapSetForPlayer(player) {
  const flags = player?.flags || {};
  const set = new Set(["encruzilhadadopomar"]);
  if (Array.isArray(flags.unlocked_maps)) {
    for (const m of flags.unlocked_maps) {
      if (m) set.add(String(m));
    }
  }
  const lv = Number(player?.level || 1);
  if (lv >= 50 && hasKaenHologram(player)) {
    set.add("dlc_daevon_kaedwen");
    const dk = flags.dlc_kills || {};
    if (Number(dk.dlc_boss_lugubre || 0) >= 1) set.add("dlc_vattweir");
    if (Number(dk.dlc_escuridao_templo || 0) >= 1) set.add("dlc_tauren_sodden");
    if (Number(dk.dlc_rainha_branca || 0) >= 1) set.add("dlc_callejan");
    if (Number(dk.dlc_shaw_okami || 0) >= 1) set.add("dlc_casa_das_lagrimas");
    if (Number(dk.dlc_obake || 0) >= 2 && Number(dk.dlc_prestcha || 0) >= 2 && Number(dk.dlc_helel || 0) >= 2) {
      set.add("dlc_kaer_levr");
    }
    if (Number(dk.dlc_boss_nargor || 0) >= 1) set.add("dlc_castelo_rhys");
    if (Number(dk.dlc_etereo_darko || 0) >= 2) set.add("dlc_caed_myrkvid");
    if (Number(dk.dlc_nightfall || 0) >= 1) set.add("dlc_gruta_do_diabo");
    if (Number(dk.dlc_boss_verdum || 0) >= 1) set.add("dlc_fortaleza_primordial");
  }
  for (const ex of EXCLUDED_MAP_IDS) set.delete(ex);
  return set;
}

export function isEligibleDynamicMonster(mon) {
  if (!mon) return false;
  const code = String(mon.template?.code || mon.template?.id || mon.code || "").toLowerCase();
  if (!code || EXCLUDED_MONSTER_CODES.has(code)) return false;
  if (mon.isTemporarySummon || mon.isAlexClone || mon.isClone || mon.immortalVictim) return false;
  const beh = String(mon.behavior || mon.template?.behavior || "").toLowerCase();
  if (beh === "fauna" || beh === "passive" || beh === "stationary") return false;
  const name = String(mon.template?.name || mon.name || "").toLowerCase();
  if (name.includes("clone") || name.includes("ilusão") || name.includes("ilusao") || name.includes("vítima") || name.includes("vitima")) {
    return false;
  }
  const mapId = String(mon.mapId || "");
  if (!mapId || EXCLUDED_MAP_IDS.has(mapId)) return false;
  if (mapId === "pomarbranco") return false;
  return true;
}

export function getMonsterTier(mon) {
  const dbTier = String(mon.tier || mon.template?.tier || "").toLowerCase();
  if (dbTier === "world_boss" || mon.isWorldBoss) return "world_boss";
  if (dbTier === "miniboss") return "mini_boss";
  const name = String(mon.template?.name || mon.name || "");
  const isMini = /mini[\s-]?boss/i.test(name) || Boolean(mon.isMiniBoss || mon.specialBehaviors?.isMiniBoss);
  if (isMini) return "mini_boss";
  if (dbTier === "boss" || mon.isBoss || mon.template?.is_boss) return "boss";
  return "normal";
}

export function computeScaledQuestReward(playerLevel, targetLevel, tier = "normal", countMult = 1.0) {
  const pLvl = Math.max(1, Math.min(150, Number(playerLevel || 1)));
  const tLvl = Math.max(1, Math.min(160, Number(targetLevel || pLvl)));
  const tierMult = tier === "boss" ? 1.85 : (tier === "mini_boss" ? 1.40 : 1.0);
  const effectiveLvl = Math.min(150, Math.round((pLvl * 0.55) + (tLvl * 0.45)));
  const nextLvExp = rpgMakerNextLevelExp(Math.min(149, pLvl));
  const expRatio = Math.min(0.45, 0.14 * tierMult * countMult);
  const rewardExp = Math.max(60, Math.round((nextLvExp * expRatio) / 10) * 10);
  const rewardGold = Math.round((120 + effectiveLvl * 24) * tierMult * countMult);
  return { rewardGold, rewardExp };
}

export async function collectEligiblePoolForPlayer(player, gameEngine) {
  const pLvl = Math.max(1, Number(player?.level || 1));
  const unlockedSet = getUnlockedMapSetForPlayer(player);
  const unlockedMaps = Array.from(unlockedSet).filter((mid) => {
    const m = gameEngine.mapManager.getMap(mid);
    if (!m) return false;
    if (mid.startsWith("dlc_")) return pLvl >= 50;
    const mapMinLv = Number(m?.data?.minLevel ?? m?.minLevel ?? 0);
    if (mapMinLv > pLvl && !(pLvl <= 4 && mid === "encruzilhadadopomar")) return false;
    return true;
  });
  if (unlockedMaps.length === 0) unlockedMaps.push("encruzilhadadopomar");
  const validMapSet = new Set(unlockedMaps);

  const commons = [];
  const miniBosses = [];
  const bosses = [];
  const seen = new Set();

  for (const mon of gameEngine.monsters.values()) {
    if (!validMapSet.has(mon.mapId)) continue;
    if (!isEligibleDynamicMonster(mon)) continue;
    const isDlcMap = String(mon.mapId).startsWith("dlc_");
    const monLv = Number(mon.level || mon.template?.level || 1);
    const mId = String(mon.template?.id || mon.code || "");
    const mCodeLow = String(mon.template?.code || mId).toLowerCase();

    // Trava dupla: nível do monstro <= nível do jogador (exceto DLC dinâmica Lv 50+ e fallback inicial Lv 1-4 em encruzilhadadopomar)
    if (!isDlcMap && monLv > pLvl) {
      if (!(pLvl <= 4 && mon.mapId === "encruzilhadadopomar" && mCodeLow === "lobo")) {
        continue;
      }
    }

    const key = `${mon.mapId}:${mId}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const tier = getMonsterTier(mon);
    if (tier === "world_boss") continue;
    const entry = {
      mapId: mon.mapId,
      id: mId,
      code: String(mon.template?.code || mId),
      name: mon.template?.name || mId,
      level: monLv,
      tier
    };
    if (tier === "boss") bosses.push(entry);
    else if (tier === "mini_boss") miniBosses.push(entry);
    else commons.push(entry);
  }

  return { unlockedMaps, commons, miniBosses, bosses };
}

export async function pickValidDropForMonsters(entries, lootSystem = null) {
  if (!Array.isArray(entries) || entries.length === 0) return null;
  const shuffled = [...entries].sort(() => Math.random() - 0.5);
  for (const entry of shuffled.slice(0, 8)) {
    let lootRows = lootSystem?.lootTables?.get(entry.id) || null;
    if (!lootRows) {
      const lootRes = await db.execute({
        sql: "SELECT item_id FROM loot_tables WHERE monster_id = ? AND item_id NOT IN ('item_gold', 'item_florins', 'florins', 'moeda_antiga')",
        args: [entry.id]
      }).catch(() => ({ rows: [] }));
      lootRows = lootRes.rows || [];
    }
    const validDrops = lootRows
      .filter((r) => !["item_gold", "item_florins", "florins", "moeda_antiga"].includes(String(r.item_id)))
      .map((r) => gameData.items.get(String(r.item_id)))
      .filter((it) => it && it.type !== "currency" && it.type !== "quest");
    if (validDrops.length > 0) {
      const drop = validDrops[Math.floor(Math.random() * validDrops.length)];
      return { monster: entry, drop };
    }
  }
  return null;
}
