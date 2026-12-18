import { gameData } from "./GameData.js";

const EXCLUDED_CONJUNCTION_BOSSES = new Set(["dlc_escuridao_templo", "dlc_boss_verdum"]);

export function getEligibleConjunctionBosses() {
  const pool = [];
  for (const tpl of gameData.monsters?.values() || []) {
    if (!tpl) continue;
    const idLow = String(tpl.id || tpl.code || "").toLowerCase();
    if (!idLow || EXCLUDED_CONJUNCTION_BOSSES.has(idLow)) continue;
    if (tpl.is_world_boss || String(tpl.tier || "").toLowerCase() === "world_boss") continue;
    if (String(tpl.status || "active") === "unimplemented") continue;
    const isBoss = Number(tpl.is_boss) === 1 || String(tpl.tier || "").toLowerCase() === "boss";
    if (!isBoss) continue;
    pool.push(tpl);
  }
  return pool;
}

export function pickRandomConjunctionBossMetadata() {
  const pool = getEligibleConjunctionBosses();
  if (pool.length === 0) {
    return { target_boss_code: "grifo", target_boss_name: "Grifo" };
  }
  const picked = pool[Math.floor(Math.random() * pool.length)];
  return {
    target_boss_code: String(picked.code || picked.id),
    target_boss_name: String(picked.name || picked.code || picked.id)
  };
}

export function parseItemMetadata(rawMeta) {
  if (!rawMeta) return null;
  if (typeof rawMeta === "object") return rawMeta;
  try {
    const parsed = JSON.parse(String(rawMeta));
    return (parsed && typeof parsed === "object") ? parsed : null;
  } catch {
    return null;
  }
}

export function formatConjunctionScrollDisplayName(meta) {
  const m = parseItemMetadata(meta);
  if (m?.target_boss_name) {
    return `Pergaminho de Conjunção: ${m.target_boss_name}`;
  }
  return "Pergaminho de Conjunção de Esferas";
}
