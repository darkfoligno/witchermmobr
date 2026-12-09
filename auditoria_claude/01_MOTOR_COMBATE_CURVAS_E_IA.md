# 01 — Motor do Mundo, Combate, Curvas, Efeitos e IA



```js
// FILE: src/game/GameEngine.js (L1-L2754)
import crypto from "node:crypto";
import { CombatSystem } from "./CombatSystem.js";
import { ArenaManager } from "./ArenaManager.js";
import { LootSystem } from "./LootSystem.js";
import { MapManager } from "./MapManager.js";
import { Monster } from "./Monster.js";
import { SpatialHash } from "./SpatialHash.js";
import { gameData } from "./GameData.js";
import { PersistenceManager } from "../db/persistence.js";
import { withPlayerLock } from "./playerLock.js";
import { CONFIG } from "../config/config.js";
import { db } from "../db/client.js";
import WitcherItemEffects from "./WitcherItemEffects.js";
import { evaluateSafeFormula } from "../security/formulaParser.js";
import { performance } from "perf_hooks";
export class GameEngine {
 constructor(io) {
  this.io = io;
  this.players = new Map();
  this.monsters = new Map();
  this.parties = new Map();
  this.partyReconnectTimers = new Map();
  this.combat = new CombatSystem(this);
  this.arenaManager = new ArenaManager(this);
  this.loot = new LootSystem(this);
  this.mapManager = new MapManager(this);
  this.tickInterval = null;
  this.autoSaveInterval = null;
  this.marketJobInterval = null;
  this.bossJobInterval = null;
  this.brasiliaSchedulerInterval = null;
  this.lastScheduledMinute = null;
  this.lastTickTime = Date.now();
  this.lastBroadcastTime = 0;
  this.lastSelfStatsTime = 0;
  this.playerHashByMap = new Map();
  this.monsterHashByMap = new Map();
  this.socketAoiState = new Map();
  this.tickSamples = [];
  this.maxTickSamples = 1200;
  this.aoiRadius = 950;
  this.chests = new Map();
  this._chestSeq = 1;
  this.escortSheep = new Map();
  this._lastSheepBroadcast = 0;
 }
 applySoftMonsterSeparation() {
  const minSep = 28;
  const maxPush = 4;
  for (const a of this.monsters.values()) {
   if (!a || a.state === "DEAD" || a.hp <= 0) continue;
   const hash = this.monsterHashByMap.get(a.mapId);
   if (!hash) continue;
   const nearby = hash.queryRadius(a.x, a.y, minSep);
   for (let i = 0; i < nearby.length; i++) {
    const b = nearby[i];
    if (!b || b === a || b.state === "DEAD" || b.hp <= 0) continue;
    if (String(a.instanceId) >= String(b.instanceId)) continue;
    let dx = b.x - a.x;
    let dy = b.y - a.y;
    let dist = Math.hypot(dx, dy);
    if (dist >= minSep) continue;
    let nx;
    let ny;
    if (dist < 0.01) {
     const angle = ((String(a.instanceId).length * 73 + i * 137) % 360) * (Math.PI / 180);
     nx = Math.cos(angle);
     ny = Math.sin(angle);
     dist = 0;
    } else {
     nx = dx / dist;
     ny = dy / dist;
    }
    const push = Math.min(maxPush, (minSep - dist) * 0.35);
    const ax = a.x - nx * push;
    const ay = a.y - ny * push;
    const bx = b.x + nx * push;
    const by = b.y + ny * push;
    if (!this.mapManager?.isPositionBlocked?.(a.mapId, ax, ay) && !this.mapManager?.isInSafeZone?.(a.mapId, ax, ay)) {
     a.x = ax;
     a.y = ay;
    }
    if (!this.mapManager?.isPositionBlocked?.(b.mapId, bx, by) && !this.mapManager?.isInSafeZone?.(b.mapId, bx, by)) {
     b.x = bx;
     b.y = by;
    }
   }
  }
 }
 persistGaunterQuest(player) {
  if (!player) return;
  player.markDirty?.("flags");
  db.execute({
   sql: "UPDATE characters SET flags = ? WHERE id = ?",
   args: [JSON.stringify(player.flags || {}), player.id]
  }).catch(() => {});
 }
 onGaunterMonsterKill(player, monster) {
  const gq = player?.flags?.gaunter_quest;
  if (!gq || gq.completed) return;
  const monId = String(monster.template?.id || monster.code || "");
  let matched = false;
  if (gq.kind === "hunt") {
   matched = monId === gq.monsterId;
  } else if (["no_death", "no_heal", "no_switch"].includes(gq.kind)) {
   matched = String(monster.mapId) === String(gq.mapId);
  }
  if (!matched) return;
  gq.progress = Math.min(Number(gq.targetCount || 1), Number(gq.progress || 0) + 1);
  if (gq.progress >= Number(gq.targetCount || 1)) {
   gq.completed = true;
   this.io?.to(player.socketId).emit("system_event", {
    category: "quest",
    text: `✨ Pacto de O'Dimm concluído (${gq.title})! Volte ao Gaunter O'Dimm em Pomar Branco para receber sua recompensa!`
   });
  } else if (gq.progress % 5 === 0 || gq.targetCount <= 12) {
   this.io?.to(player.socketId).emit("system_event", {
    category: "quest",
    text: `⏳ [O'Dimm] ${gq.title}: ${gq.progress}/${gq.targetCount}`
   });
  }
  this.persistGaunterQuest(player);
 }
 onGaunterPlayerDeath(player) {
  const gq = player?.flags?.gaunter_quest;
  if (!gq || gq.completed || gq.kind !== "no_death") return;
  if (Number(gq.progress || 0) > 0) {
   gq.progress = 0;
   this.persistGaunterQuest(player);
   this.io?.to(player.socketId).emit("system_event", {
    category: "system",
    text: `⏳ Gaunter O'Dimm sorri nas sombras: "Você morreu! Seu pacto Sem Morrer foi zerado (0/${gq.targetCount})."`
   });
  }
 }
 onGaunterPlayerHeal(player) {
  const gq = player?.flags?.gaunter_quest;
  if (!gq || gq.completed || gq.kind !== "no_heal") return;
  if (Number(gq.progress || 0) > 0) {
   gq.progress = 0;
   this.persistGaunterQuest(player);
   this.io?.to(player.socketId).emit("system_event", {
    category: "system",
    text: `⏳ Gaunter O'Dimm sussurra: "Um gole de cura? Que fraqueza! Pacto Sem Se Curar zerado (0/${gq.targetCount})."`
   });
  }
 }
 onGaunterHeroSwitch(player) {
  const gq = player?.flags?.gaunter_quest;
  if (!gq || gq.completed || gq.kind !== "no_switch") return;
  if (Number(gq.progress || 0) > 0) {
   gq.progress = 0;
   this.persistGaunterQuest(player);
   this.io?.to(player.socketId).emit("system_event", {
    category: "system",
    text: `⏳ Gaunter O'Dimm ri: "Mudou de rosto no meio do pacto! Progresso zerado (0/${gq.targetCount})."`
   });
  }
 }
 updateEscortSheep(dt) {
  const now = Date.now();
  const dtSec = Math.max(0.01, Number(dt || 50) / 1000);
  const activeOwners = new Set();
  for (const player of this.players.values()) {
   const gq = player.flags?.gaunter_quest;
   if (!gq || gq.completed || gq.kind !== "escort_sheep") continue;
   if (player.mapId !== gq.mapId) continue;
   activeOwners.add(player.id);
   const inSafe = Boolean(this.mapManager?.isInSafeZone?.(player.mapId, player.x, player.y));
   let sheep = this.escortSheep.get(player.id);
   if (!sheep && !inSafe && !player.isDead) {
    const maxHp = 180 + Number(player.level || 1) * 15;
    sheep = {
     id: `sheep_${player.id}`,
     ownerId: player.id,
     ownerSocketId: player.socketId,
     mapId: player.mapId,
     x: Math.round(player.x + 28),
     y: Math.round(player.y + 12),
     hp: maxHp,
     maxHp,
     elapsedSec: 0,
     paused: false,
     lastSafeWarnAt: 0,
     lastHitAt: 0
    };
    this.escortSheep.set(player.id, sheep);
    this.io?.to(player.socketId).emit("system_event", {
     category: "quest",
     text: "🐑 A Ovelha Amaldiçoada de O'Dimm apareceu! Proteja-a fora da Zona Segura por 60 segundos!"
    });
   }
   if (!sheep) continue;
   sheep.ownerSocketId = player.socketId;
   const dx = player.x - sheep.x;
   const dy = player.y - sheep.y;
   const dist = Math.hypot(dx, dy);
   if (dist > 46) {
    const step = Math.min(dist - 42, 118 * dtSec);
    const nx = sheep.x + (dx / dist) * step;
    const ny = sheep.y + (dy / dist) * step;
    if (!this.mapManager?.isPositionBlocked?.(sheep.mapId, nx, ny)) {
     sheep.x = nx;
     sheep.y = ny;
    }
   }
   if (inSafe) {
    sheep.paused = true;
    if (now - sheep.lastSafeWarnAt >= 5000) {
     sheep.lastSafeWarnAt = now;
     this.io?.to(player.socketId).emit("system_event", {
      category: "system",
      text: "⚠️ O'Dimm exige perigo real! Saia da Zona Segura para o cronômetro da ovelha voltar a contar!"
     });
    }
   } else {
    sheep.paused = false;
    sheep.elapsedSec += dtSec;
    gq.progress = Math.min(60, Math.floor(sheep.elapsedSec));
    if (now - sheep.lastHitAt >= 1800) {
     const hash = this.monsterHashByMap.get(sheep.mapId);
     const nearby = hash ? hash.queryRadius(sheep.x, sheep.y, 68) : [];
     const attacker = nearby.find((m) => m && m.state !== "DEAD" && m.hp > 0 && m.behavior !== "passive" && m.behavior !== "fauna");
     if (attacker) {
      sheep.lastHitAt = now;
      const dmg = Math.max(8, Math.round((attacker.attack || 20) * 0.5));
      sheep.hp = Math.max(0, sheep.hp - dmg);
     }
    }
    if (sheep.hp <= 0) {
     this.escortSheep.delete(player.id);
     gq.progress = 0;
     this.persistGaunterQuest(player);
     this.io?.to(sheep.mapId).emit("escort_sheep_removed", { ownerId: player.id, success: false });
     this.io?.to(player.socketId).emit("system_event", {
      category: "system",
      text: "💀 A Ovelha Amaldiçoada morreu! Saia novamente da Zona Segura para invocar outra."
     });
     continue;
    }
    if (sheep.elapsedSec >= 60) {
     this.escortSheep.delete(player.id);
     gq.progress = 60;
     gq.completed = true;
     this.persistGaunterQuest(player);
     this.io?.to(sheep.mapId).emit("escort_sheep_removed", { ownerId: player.id, success: true });
     this.io?.to(player.socketId).emit("system_event", {
      category: "quest",
      text: "✨ A Ovelha Amaldiçoada sobreviveu 60s! Volte ao Gaunter O'Dimm em Pomar Branco para receber sua recompensa!"
     });
     continue;
    }
   }
  }
  for (const [ownerId, sheep] of Array.from(this.escortSheep.entries())) {
   if (!activeOwners.has(ownerId)) {
    this.escortSheep.delete(ownerId);
    this.io?.to(sheep.mapId).emit("escort_sheep_removed", { ownerId, success: false });
   }
  }
  if (this.escortSheep.size > 0 && now - this._lastSheepBroadcast >= 200) {
   this._lastSheepBroadcast = now;
   for (const sheep of this.escortSheep.values()) {
    this.io?.to(sheep.mapId).emit("escort_sheep_update", {
     ownerId: sheep.ownerId,
     mapId: sheep.mapId,
     x: Math.round(sheep.x),
     y: Math.round(sheep.y),
     hp: sheep.hp,
     maxHp: sheep.maxHp,
     elapsedSec: Math.min(60, Math.floor(sheep.elapsedSec)),
     paused: sheep.paused
    });
   }
  }
 }
 getPerformanceStats() {
  const n = this.tickSamples.length;
  if (n === 0) return { avg: 0, p95: 0, p99: 0, max: 0, samples: 0 };
  const sorted = [...this.tickSamples].sort((a, b) => a - b);
  const sum = sorted.reduce((acc, v) => acc + v, 0);
  const p95 = sorted[Math.min(n - 1, Math.floor(n * 0.95))];
  const p99 = sorted[Math.min(n - 1, Math.floor(n * 0.99))];
  return {
   avg: Number((sum / n).toFixed(2)),
   p95: Number(p95.toFixed(2)),
   p99: Number(p99.toFixed(2)),
   max: Number(sorted[n - 1].toFixed(2)),
   samples: n
  };
 }
 _rebuildSpatialHashes() {
  for (const h of this.playerHashByMap.values()) h.clear();
  for (const h of this.monsterHashByMap.values()) h.clear();
  for (const p of this.players.values()) {
   let h = this.playerHashByMap.get(p.mapId);
   if (!h) {
    h = new SpatialHash(160);
    this.playerHashByMap.set(p.mapId, h);
   }
   h.insert(p);
  }
  for (const m of this.monsters.values()) {
   if (m.state === "DEAD") continue;
   let h = this.monsterHashByMap.get(m.mapId);
   if (!h) {
    h = new SpatialHash(160);
    this.monsterHashByMap.set(m.mapId, h);
   }
   h.insert(m);
  }
 }
 async init() {
  await gameData.loadAll();
  await this.mapManager.loadAllMaps();
  await this.loot.init();
  this.combatLogSeconds = 10;
  this.defaultStartMapId = "pomarbranco";
  this.schedulerLastRuns = new Map();
  try {
   const gsRes = await db.execute("SELECT key, value FROM game_settings WHERE key IN ('combat_log_seconds', 'start_map')");
   let configuredStart = null;
   for (const row of gsRes.rows) {
    if (row.key === "combat_log_seconds") {
     const parsed = Number(row.value);
     if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 120) {
      this.combatLogSeconds = parsed;
     }
    } else if (row.key === "start_map") {
     try { configuredStart = JSON.parse(row.value); } catch { configuredStart = String(row.value).replace(/^"|"$/g, ""); }
    }
   }
   if (configuredStart && this.mapManager.getMap(configuredStart)) {
    this.defaultStartMapId = configuredStart;
   } else {
    const defaultMapRes = await db.execute("SELECT id FROM maps WHERE is_default_spawn = 1 LIMIT 1");
    const fallbackId = defaultMapRes.rows[0]?.id || Array.from(this.mapManager.maps.keys())[0] || "pomarbranco";
    this.defaultStartMapId = fallbackId;
    if (configuredStart && configuredStart !== fallbackId) {
     console.warn(`[GameEngine] start_map '${configuredStart}' inválido; corrigido para '${fallbackId}'.`);
     await db.execute({
      sql: "INSERT INTO game_settings (key, value) VALUES ('start_map', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
      args: [JSON.stringify(fallbackId)]
     }).catch(() => {});
    }
   }
   const srRes = await db.execute("SELECT job_key, last_run_at FROM scheduler_runs").catch(() => ({ rows: [] }));
   for (const row of srRes.rows) {
    this.schedulerLastRuns.set(String(row.job_key), String(row.last_run_at));
   }
  } catch (err) {
   console.warn("[GameEngine] Aviso ao carregar game_settings/scheduler_runs:", err.message);
  }
 }
 async _persistSchedulerRun(jobKey, runStamp, meta = null) {
  this.schedulerLastRuns.set(jobKey, runStamp);
  await db.execute({
   sql: `INSERT INTO scheduler_runs (job_key, last_run_at, meta) VALUES (?, ?, ?)
      ON CONFLICT(job_key) DO UPDATE SET last_run_at = excluded.last_run_at, meta = excluded.meta`,
   args: [jobKey, runStamp, meta ? JSON.stringify(meta) : null]
  }).catch(() => {});
 }
 start() {
  console.log(`[GameEngine] Loop autoritativo a ${CONFIG.TICK_RATE} Hz (${CONFIG.TICK_INTERVAL_MS}ms).`);
  this.lastTickTime = Date.now();
  this.tickInterval = setInterval(() => {
   this.tick();
  }, CONFIG.TICK_INTERVAL_MS);
  this.autoSaveInterval = setInterval(() => {
   PersistenceManager.batchSavePlayers(this.players);
  }, CONFIG.AUTO_SAVE_INTERVAL_MS);
  this.marketJobInterval = setInterval(() => {
   this.processMarketSettlement();
  }, 30000);
  this.bossJobInterval = setInterval(() => {
   this.checkWorldBossSpawns();
  }, 60000);
  this.brasiliaSchedulerInterval = setInterval(() => {
   this.checkBrasiliaScheduledEvents();
  }, 20000);
  this.afkCheckInterval = setInterval(() => {
   this.checkAfkPlayers();
  }, 60000);
  this.spawnTreasureChestsAllMaps();
  this.chestSpawnInterval = setInterval(() => {
   this.spawnTreasureChestsAllMaps();
  }, 1800000);
 }
 stop() {
  if (this.tickInterval) clearInterval(this.tickInterval);
  if (this.autoSaveInterval) clearInterval(this.autoSaveInterval);
  if (this.marketJobInterval) clearInterval(this.marketJobInterval);
  if (this.bossJobInterval) clearInterval(this.bossJobInterval);
  if (this.brasiliaSchedulerInterval) clearInterval(this.brasiliaSchedulerInterval);
  if (this.afkCheckInterval) clearInterval(this.afkCheckInterval);
  if (this.chestSpawnInterval) clearInterval(this.chestSpawnInterval);
 }
 getChestsForMap(mapId) {
  const out = [];
  for (const ch of this.chests.values()) {
   if (ch.mapId === mapId && !ch.opening) {
    out.push({ id: ch.id, mapId: ch.mapId, x: ch.x, y: ch.y });
   }
  }
  return out;
 }
 spawnTreasureChestsAllMaps() {
  if (!this.mapManager?.maps) return 0;
  let totalSpawned = 0;
  const MAX_PER_MAP = 4;
  for (const map of this.mapManager.maps.values()) {
   const mapId = String(map.id || "");
   if (!mapId || mapId === "drakkar" || mapId.toLowerCase().includes("arena")) continue;
   const existing = this.getChestsForMap(mapId);
   const needed = Math.max(0, MAX_PER_MAP - existing.length);
   if (needed === 0) continue;
   const worldW = Math.max(400, Number(map.worldWidth || map.nativeWidth || 1600));
   const worldH = Math.max(400, Number(map.worldHeight || map.nativeHeight || 1200));
   const margin = 96;
   const anchors = [];
   for (const mon of this.monsters.values()) {
    if (mon.mapId === mapId && Number.isFinite(mon.spawnX) && Number.isFinite(mon.spawnY)) {
     anchors.push({ x: mon.spawnX, y: mon.spawnY });
    }
   }
   if (Number.isFinite(map.spawnX) && Number.isFinite(map.spawnY)) {
    anchors.push({ x: map.spawnX, y: map.spawnY });
   }
   const isClearArea = (cx, cy) => {
    if (cx < margin || cy < margin || cx > worldW - margin || cy > worldH - margin) return false;
    for (const ox of [-24, 0, 24]) {
     for (const oy of [-24, 0, 24]) {
      if (this.mapManager.isPositionBlocked?.(mapId, cx + ox, cy + oy)) return false;
     }
    }
    return true;
   };
   for (let i = 0; i < needed; i++) {
    let chosenX = null;
    let chosenY = null;
    for (let attempt = 0; attempt < 60; attempt++) {
     let rx;
     let ry;
     if (anchors.length > 0 && attempt < 45) {
      const anc = anchors[Math.floor(Math.random() * anchors.length)];
      const ang = Math.random() * Math.PI * 2;
      const rad = 55 + Math.random() * 145;
      rx = Math.round(anc.x + Math.cos(ang) * rad);
      ry = Math.round(anc.y + Math.sin(ang) * rad);
     } else {
      rx = Math.round(margin + Math.random() * Math.max(100, worldW - margin * 2));
      ry = Math.round(margin + Math.random() * Math.max(100, worldH - margin * 2));
     }
     if (!isClearArea(rx, ry)) continue;
     if (attempt < 40 && this.mapManager.isInSafeZone?.(mapId, rx, ry)) continue;
     const tooClose = existing.some((c) => Math.hypot(c.x - rx, c.y - ry) < 120);
     if (tooClose) continue;
     chosenX = rx;
     chosenY = ry;
     break;
    }
    if (chosenX === null || chosenY === null) {
     const fallbackAnc = anchors[i % Math.max(1, anchors.length)] || { x: map.spawnX || 400, y: map.spawnY || 400 };
     chosenX = Math.round(fallbackAnc.x);
     chosenY = Math.round(fallbackAnc.y);
    }
    const chestId = `chest_${mapId}_${Date.now()}_${this._chestSeq++}`;
    const chest = { id: chestId, mapId, x: chosenX, y: chosenY, spawnedAt: Date.now(), opening: false };
    this.chests.set(chestId, chest);
    existing.push(chest);
    totalSpawned++;
    this.io?.to(mapId).emit("chest_spawned", { id: chest.id, mapId, x: chest.x, y: chest.y });
   }
  }
  if (totalSpawned > 0) {
   console.log(`[TreasureChests] ${totalSpawned} baús de tesouro gerados nos mapas (total ativos: ${this.chests.size}).`);
  }
  return totalSpawned;
 }
 async checkAfkPlayers() {
  const now = Date.now();
  const AFK_LIMIT_MS = 15 * 60 * 1000;
  for (const [sid, p] of Array.from(this.players.entries())) {
   if (!p || p.isCombatLogging) continue;
   const lastAct = Number(p.lastActivityAt || now);
   if (now - lastAct >= AFK_LIMIT_MS) {
    try {
     if (p.timers && p.timers.size > 0) {
      for (const t of p.timers) clearTimeout(t);
      p.timers.clear();
     }
     await PersistenceManager.savePlayer(p, { force: true });
     await PersistenceManager.setCharacterOnline(p.id, false);
    } catch (err) {
     console.error("[AFK] Erro ao salvar jogador inativo:", err.message);
    }
    const sock = this.io?.sockets?.sockets?.get(sid);
    if (sock) {
     sock.emit("system_event", { category: "system", text: "Desconectado por inatividade (AFK)." });
     sock.emit("afk_kick", { reason: "Desconectado por inatividade (AFK)." });
     sock.disconnect(true);
    }
    this.removePlayer(sid);
   }
  }
 }
 tick() {
  const t0 = performance.now();
  const now = Date.now();
  const dt = now - this.lastTickTime;
  this.lastTickTime = now;
  for (const player of this.players.values()) {
   try {
    player.update(dt);
   WitcherItemEffects.onTick(player, dt / 1000);
   } catch (err) {
    console.error(`[GameEngine] Erro no tick do jogador ${player?.id}:`, err.message);
   }
  }
  this._rebuildSpatialHashes();
  for (const p of this.players.values()) {
   if (p.isDead || !p.buffs?.has("charm_ally_attack")) continue;
   const charm = p.buffs.get("charm_ally_attack");
   if (now - (charm.lastTickAt || 0) >= 1200) {
    charm.lastTickAt = now;
    let nearestAlly = null;
    let bestD = 260;
    for (const other of this.players.values()) {
     if (other.id === p.id || other.mapId !== p.mapId || other.isDead) continue;
     if (other.spawnProtectionUntil && now < other.spawnProtectionUntil) continue;
     if (this.mapManager?.isInSafeZone(other.mapId, other.x, other.y)) continue;
     const d = Math.hypot(other.x - p.x, other.y - p.y);
     if (d < bestD) { bestD = d; nearestAlly = other; }
    }
    if (nearestAlly) {
     const charmDmg = Math.max(10, Math.round((p.attack || 30) * 0.75));
     const cRes = nearestAlly.takeDamage(charmDmg);
     this.io.to(p.mapId).emit("combat_event", {
      type: "monster_attack",
      monsterId: p.id,
      monsterName: `${p.name} (Encantado)`,
      targetPlayerId: nearestAlly.id,
      damage: cRes.damageTaken,
      absorbed: cRes.absorbed
     });
     if (cRes.isDead) this.handlePlayerDeath(nearestAlly, `${p.name} (Encantado)`);
    }
   }
  }
  const aggroCountByPlayer = new Map();
  for (const m of this.monsters.values()) {
   if (m.state !== "DEAD" && m.targetPlayerId) {
    aggroCountByPlayer.set(m.targetPlayerId, (aggroCountByPlayer.get(m.targetPlayerId) || 0) + 1);
   }
  }
  for (const [mId, monster] of Array.from(this.monsters.entries())) {
   try {
    if (!monster.gameEngine) monster.gameEngine = this;
    if (monster.isTemporarySummon && monster.summonExpiresAt > 0 && now >= monster.summonExpiresAt) {
     this.monsters.delete(mId);
     continue;
    }
    const spatialCtx = {
     engine: this,
     aggroCountByPlayer,
     playerHash: this.playerHashByMap.get(monster.mapId) || null,
     monsterHash: this.monsterHashByMap.get(monster.mapId) || null,
     onMonsterDotTick: (mon, dmg, dotKey, isDead, attacker) => {
      this.io?.to(mon.mapId).emit("combat_event", {
      type: "combat_hit",
      targetId: mon.instanceId,
      damage: dmg,
      isCrit: false,
      isDead,
      x: mon.x,
      y: mon.y,
      effect: dotKey
      });
      if (isDead && attacker) {
      this.handleMonsterDeath(mon, attacker);
      }
     }
    };
    monster.update(dt, this.players, (mon, targetPlayer, chosenSkill = null) => {
     this.handleMonsterAttack(mon, targetPlayer, chosenSkill);
    }, spatialCtx);
   } catch (err) {
    console.error(`[GameEngine] Erro no tick do monstro ${monster?.instanceId}:`, err.message);
   }
  }
  try {
   this.applySoftMonsterSeparation();
  } catch (err) {
   console.error("[GameEngine] Erro na separação suave de monstros:", err.message);
  }
  try {
   this.updateNpcs(dt);
   this.arenaManager?.update(dt);
   this.updateEscortSheep(dt);
  } catch (err) {
   console.error("[GameEngine] Erro no tick de NPCs/Arena:", err.message);
  }
  if (now - this.lastBroadcastTime >= CONFIG.SNAPSHOT_BROADCAST_MS) {
   this.lastBroadcastTime = now;
   try {
    this.broadcastWorldState();
   } catch (err) {
    console.error("[GameEngine] Erro no broadcastWorldState:", err.message);
   }
  }
  if (now - this.lastSelfStatsTime >= 200) {
   this.lastSelfStatsTime = now;
   try {
    this.broadcastSelfStats();
   } catch (err) {
    console.error("[GameEngine] Erro no broadcastSelfStats:", err.message);
   }
  }
  if (!this.lastPartyBroadcastTime || now - this.lastPartyBroadcastTime >= 1000) {
   this.lastPartyBroadcastTime = now;
   try {
    this.broadcastPartyStates();
   } catch (err) {
    console.error("[GameEngine] Erro no broadcastPartyStates:", err.message);
   }
  }
  const elapsedMs = performance.now() - t0;
  this.tickSamples.push(elapsedMs);
  if (this.tickSamples.length > this.maxTickSamples) {
   this.tickSamples.shift();
  }
 }
 disconnectUser(userId, reason = "Sua sessão foi encerrada pela administração.") {
  if (!userId) return 0;
  let disconnected = 0;
  for (const [socketId, p] of Array.from(this.players.entries())) {
   if (p.userId === userId) {
    const sock = this.io?.sockets?.sockets?.get(socketId);
    if (sock) {
     try {
      sock.emit("auth_error", reason);
      sock.disconnect(true);
     } catch {}
    }
    this.removePlayer(socketId);
    disconnected++;
   }
  }
  if (this.io?.sockets?.sockets) {
   for (const sock of this.io.sockets.sockets.values()) {
    if (sock.data?.userId === userId) {
     try {
      sock.emit("auth_error", reason);
      sock.disconnect(true);
      disconnected++;
     } catch {}
    }
   }
  }
  return disconnected;
 }
 handleMonsterAttack(monster, player, chosenSkill = null) {
  if (player.spawnProtectionUntil && Date.now() < player.spawnProtectionUntil) {
   return;
  }
  if (this.mapManager?.isInSafeZone(player.mapId, player.x, player.y)) {
   return;
  }
  player.lastCombatTime = Date.now();
  if (monster.ccEffects?.has("blind") && Math.random() < 0.55) {
   this.io.to(player.mapId).emit("combat_event", {
    type: "monster_attack",
    monsterId: monster.instanceId,
    monsterName: monster.template.name,
    targetPlayerId: player.id,
    damage: 0,
    absorbed: true,
    missed: true
   });
   return;
  }
  const monLvl = Number(monster.level || monster.template?.level || 1);
  const plyLvl = Number(player.level || 1);
  const lvlDiff = monLvl - plyLvl;
  const lvlMult = Math.max(0.25, Math.min(2.5, 1 + lvlDiff * 0.05));
  const weakenMult = monster.ccEffects?.has("weaken") ? 0.70 : 1.0;
  let baseAtkValue = monster.attack;
  let isMagicAttack = false;
  if (chosenSkill) {
   isMagicAttack = /a\.mat|magic|darkness|curse|fire|thunder|ice|earth|poison|absorb/i.test(`${chosenSkill.formula || ""} ${chosenSkill.vfx || ""}`);
   if (chosenSkill.formula) {
    try {
     const calc = evaluateSafeFormula(chosenSkill.formula, monster, player);
     if (Number.isFinite(calc) && calc > 0) baseAtkValue = calc;
    } catch {}
   }
   if (chosenSkill.status && chosenSkill.status !== "none") {
    player.applyCC?.(chosenSkill.status, 3500);
   }
  }
  const groupAtkMult = typeof monster.getGroupDamageDealtMultiplier === "function"
   ? monster.getGroupDamageDealtMultiplier(player)
   : 1.0;
  let effectiveAtk = Math.max(1, Math.round(baseAtkValue * lvlMult * weakenMult * groupAtkMult));
  const sb = monster.specialBehaviors || {};
  if (sb.magicHitStackAtkPct > 0 && monster.magicHitStacks > 0) {
   effectiveAtk = Math.round(effectiveAtk * (1 + (monster.magicHitStacks * sb.magicHitStackAtkPct) / 100));
  }
  if (sb.waterTerrainDmgMult && sb.waterTerrainDmgMult !== 1) {
   const mData = this.mapManager?.getMap?.(monster.mapId);
   const waterZones = mData?.waterZones || mData?.data?.waterZones || [];
   const isWater = Boolean(waterZones.some?.(z => monster.x >= z.x && monster.x <= z.x + z.w && monster.y >= z.y && monster.y <= z.y + z.h));
   if (isWater) effectiveAtk = Math.round(effectiveAtk * sb.waterTerrainDmgMult);
  }
  if (sb.bleedBonusDmgPct > 0 && player.buffs?.has("bleed")) {
   effectiveAtk = Math.round(effectiveAtk * (1 + sb.bleedBonusDmgPct / 100));
  }
  if (sb.fullHpBonusDmgPct > 0 && player.hp >= player.maxHp) {
   effectiveAtk = Math.round(effectiveAtk * (1 + sb.fullHpBonusDmgPct / 100));
  }
  if (sb.defenseScaling > 0) {
   effectiveAtk += Math.round((player.defense || 0) * sb.defenseScaling);
  }
  if (sb.speedScaling > 0) {
   effectiveAtk += Math.round((player.moveSpeed || 120) * sb.speedScaling);
  }
  if (sb.debuffBonus > 0 && player.hasAnyDebuff?.()) {
   effectiveAtk = Math.round(effectiveAtk * (1 + sb.debuffBonus / 100));
  }
  if (sb.multiTargetDeathDoubleDmg && monster.damageContributors.size > 1 && monster.combatDeathsCount > 0) {
   effectiveAtk = Math.round(effectiveAtk * 2.0);
  }
  if (sb.poisonCombustion && monster.poisonCombustionUntil > Date.now()) {
   effectiveAtk = Math.round(effectiveAtk * (Number(sb.poisonCombustion.mult) || 3));
  }
  if (sb.lowHpDoubleCrit && (monster.hp / Math.max(1, monster.maxHp)) <= 0.40 && Math.random() < 0.35) {
   effectiveAtk = Math.round(effectiveAtk * 1.85);
  }
  const mitigatedAtk = WitcherItemEffects.onTakeDamage(player, monster, effectiveAtk);
  const ignoreDodge = Boolean(sb.ignoreDodge || chosenSkill?.ignoreDodge);
  const res = player.takeDamage(mitigatedAtk, isMagicAttack, { ignoreDodge });
  const totalRetaliation = (Number(res.reflectedDamage) || 0) + (Number(res.counterDamage) || 0);
  if (totalRetaliation > 0 && monster.state !== "DEAD") {
   const retRes = monster.takeDamage(totalRetaliation, player, false, "retaliation");
   this.io.to(player.mapId).emit("combat_event", {
    type: "combat_hit",
    targetId: monster.instanceId,
    damage: retRes.damageTaken,
    isCrit: false,
    isDead: retRes.isDead,
    x: monster.x,
    y: monster.y,
    effect: res.counterDamage > 0 ? "parry" : "reflect"
   });
   if (retRes.isDead) {
    this.handleMonsterDeath(monster, player);
   }
  }
  if (monster.specialBehaviors && monster.specialBehaviors.lifestealPercent > 0 && res.damageTaken > 0) {
   const healAmt = Math.round(res.damageTaken * (monster.specialBehaviors.lifestealPercent / 100));
   if (healAmt > 0) {
    monster.hp = Math.min(monster.maxHp, monster.hp + healAmt);
   }
  }
  this.io.to(player.mapId).emit("combat_event", {
   type: "monster_attack",
   monsterId: monster.instanceId,
   monsterName: chosenSkill ? `${monster.template.name}: ${chosenSkill.name}` : monster.template.name,
   targetPlayerId: player.id,
   damage: res.damageTaken,
   absorbed: res.absorbed,
   vfx: chosenSkill?.vfx || null
  });
  if (res.isDead) {
   monster.targetPlayerId = null;
   monster.damageContributors.clear();
   monster.state = "RETURNING";
   monster.isMoving = true;
   this.handlePlayerDeath(player, monster.template.name, monster);
  }
 }
 handlePlayerDeath(player, killerName = "Inimigo", killerMonster = null) {
  this.onGaunterPlayerDeath(player);
  if (player.deathHandled) return;
  player.deathHandled = true;
  player.buffs?.delete("necro_antiheal");
  player.buffs?.delete("charm_ally_attack");
  if (killerMonster && killerMonster.healOnKillPct > 0 && killerMonster.intangibleUntil > Date.now()) {
   const healAmt = Math.round(killerMonster.maxHp * (killerMonster.healOnKillPct / 100));
   killerMonster.hp = Math.min(killerMonster.maxHp, killerMonster.hp + healAmt);
   killerMonster.healOnKillPct = 0;
   killerMonster.intangibleUntil = 0;
   killerMonster.latestShout = { text: `Alma colhida! +${healAmt} HP!`, time: Date.now() };
  }
  for (const mon of this.monsters.values()) {
   if (mon.mapId === player.mapId && mon.state !== "DEAD" && (mon.targetPlayerId === player.id || mon.damageContributors?.has(player.id))) {
    mon.combatDeathsCount = (mon.combatDeathsCount || 0) + 1;
   }
  }
  console.log(`[Combate] O jogador ${player.name} foi abatido por ${killerName}.`);
  const isDuelDeath = Boolean(player._inBaraoDuel);
  const lostExp = isDuelDeath ? 0 : player.applyDeathPenalty();
  const duelBet = Number(player._baraoBet || 0);
  if (isDuelDeath) {
   player._inBaraoDuel = false;
   player._baraoBet = 0;
   player._baraoCheated = false;
   const duelMonId = `barao_duel_${player.id}`;
   if (this.monsters.has(duelMonId)) {
    this.monsters.delete(duelMonId);
    this.io.to(player.socketId).emit("monster_despawned", { instanceId: duelMonId });
   }
   this.io.to(player.socketId).emit("barao_duel_ended", {
    outcome: "loss",
    bet: duelBet,
    text: `Ha! Parece que o velho bêbado ainda sabe bater forte! Você caiu no chão — nenhuma das ${duelBet} Coroas vai para o seu bolso hoje, bruxo!`
   });
  }
  player.flags = player.flags || {};
  player.flags.deaths_total = Number(player.flags.deaths_total || 0) + 1;
  player.flags.deaths_by_map = player.flags.deaths_by_map || {};
  player.flags.deaths_by_map[player.mapId] = Number(player.flags.deaths_by_map[player.mapId] || 0) + 1;
  if (killerName && killerName !== "Inimigo") {
   player.flags.deaths_by_monster = player.flags.deaths_by_monster || {};
   player.flags.deaths_by_monster[killerName] = Number(player.flags.deaths_by_monster[killerName] || 0) + 1;
   player.flags.last_boss_loss = killerName;
  }
  const killerMonCode = killerMonster?.template?.code || killerMonster?.code || null;
  if (killerMonCode) {
   const deathKey = `deaths_by_${killerMonCode}`;
   player.flags[deathKey] = Number(player.flags[deathKey] || 0) + 1;
  }
  player.markDirty?.("flags");
  PersistenceManager.savePlayer(player);
  this.io.to(player.socketId).emit("self_stats", player.toSelfStats());
  this.io.to(player.socketId).emit("player_died", {
   killer: killerName,
   message: "Você foi derrotado em combate.",
   lostExp,
   currentExp: player.exp,
   respawnSeconds: 5
  });
  this.io.to(player.socketId).emit("self_stats", player.toSelfStats());
  this.io.to(player.mapId).emit("combat_event", {
   type: "player_death",
   playerId: player.id,
   killer: killerName
  });
  setTimeout(() => {
   player.deathHandled = false;
   if (this.players.has(player.socketId)) {
    this.respawnPlayer(player);
   }
  }, 5000);
 }
 findFreeSpawnPoint(mapId, baseX, baseY, _excludePlayerId = null) {
  const mm = this.mapManager;
  if (!mm) return { x: Math.round(baseX), y: Math.round(baseY) };
  return mm.findNearestWalkableTile(mapId, baseX, baseY);
 }
 respawnPlayer(player) {
  const map = this.mapManager.getMap(player.mapId);
  const freePos = this.findFreeSpawnPoint(player.mapId, map?.spawnX || 600, map?.spawnY || 620, player.id);
  const spawnX = freePos.x;
  const spawnY = freePos.y;
  player.respawn(spawnX, spawnY);
  this.io.to(player.socketId).emit("player_respawned", {
   ...player.toSnapshot(),
   spawnProtectionUntil: player.spawnProtectionUntil,
   protectionSeconds: 2
  });
  this.io.to(player.socketId).emit("self_stats", player.toSelfStats());
  this.io.to(player.mapId).emit("player_respawned_world", {
   playerId: player.id,
   x: player.x,
   y: player.y,
   spawnProtectionUntil: player.spawnProtectionUntil
  });
  PersistenceManager.savePlayer(player);
  console.log(`[Respawn] Jogador ${player.name} renasceu no mapa ${player.mapId} (${spawnX}, ${spawnY}) com 2s de proteção.`);
  this.arenaManager?.onPlayerRespawnInArena(player);
 }
 spawnNecromancyPet(player) {
  if (!player) return null;
  for (const [mid, m] of this.monsters.entries()) {
   if (m && m.isAllyPet && m.ownerPlayerId === player.id) {
    this.monsters.delete(mid);
   }
  }
  const maxLvl = Math.max(2, Number(player.level || 1));
  const pool = Array.from(gameData.monsters?.values?.() || []).filter(
   (t) => t && !t.is_boss && Number(t.level || 1) < maxLvl && Number(t.attack_power || 0) > 0
  );
  const tpl = pool.length > 0
   ? pool[Math.floor(Math.random() * pool.length)]
   : (gameData.monsters?.get("lobo") || { id: "lobo", code: "lobo", name: "Lobo Selvagem", level: 2, max_hp: 260, attack_power: 28, defense: 8, move_speed: 115, sprite_key: "lobo", scale: 0.25 });
  const petId = `pet_necro_${player.id}_${Date.now()}`;
  const pet = new Monster({
   ...tpl,
   instanceId: petId,
   mapId: player.mapId,
   x: Math.round(player.x - 36),
   y: Math.round(player.y + 18),
   spawnX: Math.round(player.x),
   spawnY: Math.round(player.y),
   name: `💀 ${tpl.name} (${player.name})`,
   is_boss: 0
  }, this.mapManager);
  pet.gameEngine = this;
  pet.isAllyPet = true;
  pet.ownerPlayerId = player.id;
  pet.isTemporarySummon = true;
  pet.summonExpiresAt = Date.now() + 360000;
  pet.moveSpeed = Math.max(Number(pet.moveSpeed || 100), Number(player.moveSpeed || 125));
  this.monsters.set(petId, pet);
  return pet;
 }
 async rollWeightedMonsterDrops(monster, recipient) {
  const monId = monster?.template?.id || monster?.code || "";
  const rules = this.loot?.lootTables?.get(monId) || [];
  if (!rules.length) return [];
  const goldRules = rules.filter((r) => r.item_id === "item_gold");
  const itemRules = rules.filter((r) => r.item_id !== "item_gold");
  const totalItemWeight = itemRules.reduce((acc, r) => acc + Number(r.drop_chance_percent || 0), 0);
  if (totalItemWeight > 100.5) {
   return this.loot.processMonsterDrop(monster, recipient);
  }
  const awardedDrops = [];
  const eqPassives = recipient.getEquippedPassives ? recipient.getEquippedPassives() : {};
  const hasAssassinoBoots = (recipient.inventory || []).some((i) => Number(i.equipped) === 1 && i.item_id === "bot_assassino");
  const hasMilFloresBoots = (recipient.inventory || []).some((i) => Number(i.equipped) === 1 && i.item_id === "bot_mil_flores");
  const isBoss = Boolean(monster.isBoss || monster.template?.is_boss);
  for (const gr of goldRules) {
   if (Math.random() * 100 <= Number(gr.drop_chance_percent || 0)) {
    const minQ = Number(gr.min_quantity || 1);
    const maxQ = Number(gr.max_quantity || minQ);
    let qty = Math.floor(Math.random() * (maxQ - minQ + 1)) + minQ;
    if (eqPassives.goldPlus10) qty = Math.round(qty * 1.10);
    if (hasAssassinoBoots) qty = Math.round(qty * 1.10);
    if (qty > 0) awardedDrops.push({ itemId: "item_gold", quantity: qty });
   }
  }
  if (itemRules.length > 0 && totalItemWeight > 0) {
   let dropBoost = 1.0;
   const dropBuff = recipient.buffs?.get?.("drop_rate_boost");
   if (dropBuff && dropBuff.bonusPct) dropBoost += Number(dropBuff.bonusPct) / 100;
   if (recipient.buffs?.has?.("tavern_luck")) dropBoost += 0.25;
   if (isBoss && hasMilFloresBoots) dropBoost += 0.04;
   const maxScale = totalItemWeight < 99.9 ? (98 / totalItemWeight) : 1.0;
   const effectiveScale = Math.min(maxScale, dropBoost);
   const roll = Math.random() * 100;
   let acc = 0;
   let chosenRule = null;
   for (const rule of itemRules) {
    acc += Number(rule.drop_chance_percent || 0) * effectiveScale;
    if (roll <= acc) {
     chosenRule = rule;
     break;
    }
   }
   if (chosenRule) {
    const item = this.loot.itemsCache.get(chosenRule.item_id) || gameData.items?.get(chosenRule.item_id);
    if (item && item.status !== "unimplemented") {
     const minQ = Number(chosenRule.min_quantity || 1);
     const maxQ = Number(chosenRule.max_quantity || minQ);
     const qty = Math.floor(Math.random() * (maxQ - minQ + 1)) + minQ;
     const res = await PersistenceManager.addItemToInventory(recipient.id, item.id, qty);
     if (res.success) {
      awardedDrops.push({
      itemId: item.id,
      name: item.name,
      code: item.code,
      type: item.type,
      icon: item.icon,
      quantity: qty,
      slotIndex: res.slotIndex
      });
     } else {
      const mailId = `mail_loot_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
      await db.execute({
      sql: "INSERT INTO mail (id, to_character_id, from_name, subject, body, gold, items) VALUES (?, ?, 'Espólio de Caça', ?, ?, 0, ?)",
      args: [mailId, recipient.id, `Mochila Cheia: ${item.name}`, `Sua mochila estava cheia. ${qty}x ${item.name} enviado ao correio.`, JSON.stringify([{ itemId: item.id, qty }])]
      }).catch(() => {});
      awardedDrops.push({ itemId: item.id, name: item.name, code: item.code, type: item.type, icon: item.icon, quantity: qty, sentToMail: true });
     }
    }
   }
  }
  return awardedDrops;
 }
 async handleMonsterDeath(monster, killerPlayer) {
  if (!monster || monster._deathHandled) return;
  monster._deathHandled = true;
  monster.hp = 0;
  monster.state = "DEAD";
  monster.isMoving = false;
  monster.targetPlayerId = null;
  if (killerPlayer) {
   WitcherItemEffects.onKill(killerPlayer, monster);
   if (!killerPlayer.killedTemplatesByMap) killerPlayer.killedTemplatesByMap = new Map();
   if (!killerPlayer.killedTemplatesByMap.has(monster.mapId)) killerPlayer.killedTemplatesByMap.set(monster.mapId, new Set());
   killerPlayer.killedTemplatesByMap.get(monster.mapId).add(monster.templateId);
  }
  this.onBossReset(monster);
  if (monster.specialBehaviors?.deathExplodeTargetHpPct > 0 && killerPlayer && !killerPlayer.isDead) {
   const pct = Number(monster.specialBehaviors.deathExplodeTargetHpPct) / 100;
   const expDmg = Math.max(1, Math.round(killerPlayer.hp * pct));
   const pRes = killerPlayer.takeDamage(expDmg, true);
   this.io.to(monster.mapId).emit("combat_event", {
    type: "monster_attack",
    monsterId: monster.instanceId,
    monsterName: `${monster.template.name} (Explosão)`,
    targetPlayerId: killerPlayer.id,
    damage: pRes.damageTaken,
    absorbed: pRes.absorbed
   });
   if (pRes.isDead) this.handlePlayerDeath(killerPlayer, `${monster.template.name} (Explosão)`);
  }
  if (monster.specialBehaviors?.assistNearbyOnDeath && killerPlayer && !killerPlayer.isDead) {
   for (const other of this.monsters.values()) {
    if (other === monster || other.state === "DEAD" || other.mapId !== monster.mapId) continue;
    if (other.templateId !== monster.templateId) continue;
    if (Math.hypot(other.x - monster.x, other.y - monster.y) <= 360) {
     other.targetPlayerId = killerPlayer.id;
     other.state = "CHASE";
     other.combatStartTime = Date.now();
    }
   }
  }
  if (monster.isTemporarySummon) {
   this.monsters.delete(monster.instanceId);
   return;
  }
  if (monster.specialBehaviors && monster.specialBehaviors.explodeOnDeath) {
   const exp = monster.specialBehaviors.explodeOnDeath;
   const radius = exp.radius || 100;
   const dmg = exp.damage || 80;
   for (const p of this.players.values()) {
    if (p.mapId === monster.mapId && p.hp > 0 && !p.isDead) {
     if (p.spawnProtectionUntil && Date.now() < p.spawnProtectionUntil) continue;
     if (this.mapManager?.isInSafeZone(p.mapId, p.x, p.y)) continue;
     if (typeof monster.isPlayerEngagedInFight === "function" && !monster.isPlayerEngagedInFight(p, this.players)) continue;
     const d = Math.hypot(p.x - monster.x, p.y - monster.y);
     if (d <= radius) {
      const pRes = p.takeDamage(dmg);
      this.io.to(monster.mapId).emit("combat_event", {
      type: "monster_attack",
      monsterId: monster.instanceId,
      monsterName: `${monster.template.name} (Explosão Mortal)`,
      targetPlayerId: p.id,
      damage: pRes.damageTaken,
      absorbed: pRes.absorbed
      });
      if (pRes.isDead) {
      this.handlePlayerDeath(p, `${monster.template.name} (Explosão)`, monster);
      }
     }
    }
   }
  }
  const eligiblePlayersMap = new Map();
  eligiblePlayersMap.set(killerPlayer.id, killerPlayer);
  if (!monster.damageContributors.has(killerPlayer.id)) {
   monster.damageContributors.set(killerPlayer.id, 1);
  }
  for (const pId of monster.damageContributors.keys()) {
   for (const p of this.players.values()) {
    if (p.id === pId && p.mapId === monster.mapId) {
     eligiblePlayersMap.set(p.id, p);
    }
   }
  }
  for (const player of Array.from(eligiblePlayersMap.values())) {
   if (player.partyId && this.parties.has(player.partyId)) {
    const party = this.parties.get(player.partyId);
    for (const p of this.players.values()) {
     if (party.members.has(p.id) && p.mapId === monster.mapId) {
      eligiblePlayersMap.set(p.id, p);
     }
    }
   }
  }
  const allEligible = Array.from(eligiblePlayersMap.values());
  const monLvl = Number(monster.level || monster.template?.level || 1);
  const partyBonus = allEligible.length > 1 ? 1 + Math.min(0.4, (allEligible.length - 1) * 0.1) : 1.0;
  const baseSplitExp = (monster.exp * partyBonus) / allEligible.length;
  let topDamagePlayer = killerPlayer;
  let topDamageVal = -1;
  for (const [pId, dmgVal] of monster.damageContributors.entries()) {
   if (dmgVal > topDamageVal && eligiblePlayersMap.has(pId)) {
    topDamageVal = dmgVal;
    topDamagePlayer = eligiblePlayersMap.get(pId);
   }
  }
  const monCodeForQuest = monster.template?.code || monster.code || "endriuga";
  const monIdForQuest = monster.template?.id || monCodeForQuest;
  await Promise.all(allEligible.map(async (p) => {
   try {
    await db.execute({
     sql: `UPDATE character_quests
      SET progress = MIN(target_count, progress + 1), updated_at = CURRENT_TIMESTAMP
      WHERE character_id = ? AND status = 'active'
      AND quest_id IN (
      SELECT id FROM game_quests
      WHERE target_monster_code IN (?, ?) OR target_id IN (?, ?) OR target_type IN (?, ?)
      OR (target_type = 'kill_any_in_map' AND map_id = ?)
      )`,
     args: [p.id, monCodeForQuest, monIdForQuest, monCodeForQuest, monIdForQuest, monCodeForQuest, monIdForQuest, monster.mapId]
    });
    const qRows = await db.execute({
     sql: "SELECT quest_id, progress, target_count FROM character_quests WHERE character_id = ? AND status = 'active'",
     args: [p.id]
    });
    for (const qr of qRows?.rows || []) {
     this.io.to(p.socketId).emit("quest_progress", {
      questId: qr.quest_id,
      progress: Number(qr.progress || 0),
      targetCount: Number(qr.target_count || 1)
     });
    }
   } catch (qErr) {
    console.warn("[Quest] Erro ao atualizar progresso de abate:", qErr.message);
   }
  }));
  this._lastLootOwner = topDamagePlayer;
  for (const p of allEligible) {
   const diff = Number(p.level || 1) - monLvl;
   const underLvlDiff = monLvl - Number(p.level || 1);
   let playerExpRatio = 1.0;
   if (diff >= 5) {
    playerExpRatio = Math.max(0.05, 1.0 - (diff - 4) * 0.15);
   } else if (underLvlDiff >= 15) {
    playerExpRatio = Math.max(0.10, 1.0 - (underLvlDiff - 14) * 0.10);
   }
   const eqPassives = p.getEquippedPassives ? p.getEquippedPassives() : {};
   const splitExp = Math.max(1, Math.round(baseSplitExp * playerExpRatio * (eqPassives.expPlus10 ? 1.10 : 1.0)));
   const expRes = p.addExp(splitExp);
   if (eqPassives.shareExpDjinns && p.userId && splitExp >= 4) {
    const sharedAmt = Math.max(1, Math.round(splitExp * 0.25));
    db.execute({
     sql: "UPDATE characters SET experience = experience + ? WHERE user_id = ? AND id != ?",
     args: [sharedAmt, p.userId, p.id]
    }).catch(() => {});
   }
   const nwBuff = p.buffs?.get("nightwraith_kill_hp");
   if (nwBuff && nwBuff.stacks < (nwBuff.maxStacks || 5)) {
    nwBuff.stacks += 1;
    p.recalculateStats?.();
   }
   if (eqPassives.aerondight) {
    p.aerondightStacks = Math.min(20, Number(p.aerondightStacks || 0) + 1);
   }
   p.flags = p.flags || {};
   const monCode = monster.template?.code || monster.code || "endriuga";
   const killKey = `kills_${monCode}`;
   p.flags[killKey] = Number(p.flags[killKey] || 0) + 1;
   p.markDirty?.("flags");
   this.io.to(p.socketId).emit("bestiary_updated", {
    monsterCode: monCode,
    kills: p.flags[killKey],
    flags: p.flags
   });
   this.io.to(p.socketId).emit("self_stats", p.toSelfStats());
   const wasLocked = Number(p.flags[killKey] || 0) < 1;
   p.flags[killKey] = Number(p.flags[killKey] || 0) + 1;
   p.markDirty?.("flags");
   if (wasLocked || monster.isBoss || monster.template?.is_boss) {
    db.execute({
     sql: "UPDATE characters SET flags = ? WHERE id = ?",
     args: [JSON.stringify(p.flags), p.id]
    }).catch(() => {});
   }
   this.io.to(p.socketId).emit("exp_gained", {
    amount: splitExp,
    totalMonsterExp: monster.exp,
    partySplit: allEligible.length > 1,
    partyMembersCount: allEligible.length,
    level: p.level,
    leveledUp: expRes.leveledUp
   });
   this.io.to(p.socketId).emit("self_stats", p.toSelfStats());
   this.io.to(p.socketId).emit("quest_progress_updated", {
    monsterCode: monCode,
    killCount: p.flags[killKey],
    partyShared: allEligible.length > 1,
    sharedBy: killerPlayer.name
   });
   this.onGaunterMonsterKill(p, monster);
  }
  const lootRecipients = allEligible.filter((p) => {
   if (p.id === killerPlayer.id || monster.damageContributors.has(p.id)) return true;
   const distP = Math.hypot(p.x - monster.x, p.y - monster.y);
   const recentCombat = (nowDeath - Number(p.lastCombatTime || 0)) <= 20000;
   return distP <= 650 && recentCombat;
  });
  for (const recipient of lootRecipients) {
   const drops = await this.rollWeightedMonsterDrops(monster, recipient);
   for (const drop of drops) {
    if (drop.itemId === "item_gold") {
     recipient.gold += drop.quantity;
     this.io.to(recipient.socketId).emit("gold_gained", { amount: drop.quantity });
    } else {
     this.io.to(recipient.socketId).emit("loot_collected", { item: drop });
    }
   }
   if (Math.random() < 0.20) {
    const keyDef = gameData.items?.get("key_bau");
    if (keyDef) {
     const addKey = await PersistenceManager.addItemToInventory(recipient.id, "key_bau", 1);
     if (addKey?.ok !== false) {
      recipient.inventory = await PersistenceManager.getInventory(recipient.id);
      this.io.to(recipient.socketId).emit("inventory_data", { items: recipient.inventory, gold: recipient.gold });
      this.io.to(recipient.socketId).emit("loot_collected", {
      item: { itemId: "key_bau", name: keyDef.name, rarity: keyDef.rarity, icon_url: keyDef.icon_url, quantity: 1 }
      });
     }
    }
   }
  }
  if (String(monster.instanceId || "").startsWith("barao_duel_")) {
   this.monsters.delete(monster.instanceId);
   const ownerSock = killerPlayer?.socketId || this.findPlayerById(monster.ownerPlayerId)?.socketId;
   let duelOutcomeText = "Você venceu o duelo contra o Barão Sanguinário!";
   let duelCheated = false;
   let duelBet = 0;
   if (killerPlayer && killerPlayer._inBaraoDuel) {
    duelBet = Number(killerPlayer._baraoBet || 0);
    duelCheated = Boolean(killerPlayer._baraoCheated);
    killerPlayer._inBaraoDuel = false;
    killerPlayer._baraoBet = 0;
    killerPlayer._baraoCheated = false;
    if (duelCheated) {
     duelOutcomeText = "Você usou truques e magias num duelo de aço limpo! Não pagarei uma única coroa por essa trapaça!";
     this.io.to(killerPlayer.socketId).emit("system_event", {
      category: "combat",
      text: `🩸 Barão Sanguinário: '${duelOutcomeText}'`
     });
    } else if (duelBet > 0) {
     killerPlayer.gold = Number(killerPlayer.gold || 0) + duelBet;
     killerPlayer.markDirty?.("gold");
     db.execute({ sql: "UPDATE characters SET gold = gold + ? WHERE id = ?", args: [duelBet, killerPlayer.id] }).catch(() => {});
     this.io.to(killerPlayer.socketId).emit("gold_gained", { amount: duelBet });
     duelOutcomeText = `Maldição, você me venceu limpo! Aqui estão suas ${duelBet} Coroas, como combinado.`;
     this.io.to(killerPlayer.socketId).emit("system_event", {
      category: "reward",
      text: `🩸 Barão Sanguinário: '${duelOutcomeText}'`
     });
    }
   }
   if (ownerSock) {
    this.io.to(ownerSock).emit("monster_despawned", { instanceId: monster.instanceId });
    this.io.to(ownerSock).emit("barao_duel_ended", {
     outcome: "win",
     cheated: duelCheated,
     bet: duelBet,
     text: duelOutcomeText
    });
   }
   return;
  }
  if (monster.isBoss || monster.template?.is_boss || monster.template?.is_world_boss) {
   const totalDmgDone = Array.from(monster.damageContributors.values()).reduce((a, b) => a + b, 0) || monster.maxHp;
   const ranking = [];
   for (const [playerId, dmg] of monster.damageContributors.entries()) {
    const p = Array.from(this.players.values()).find(pl => pl.id === playerId);
    const pName = p ? p.name : "Caçador";
    const pHero = p ? (p.hero?.name || p.heroId) : "Bruxo";
    const pSprite = p ? p.sprite : "geralt";
    const pct = Math.min(100, Math.round((dmg / totalDmgDone) * 100));
    const isLastHit = (killerPlayer.id === playerId);
    ranking.push({
     position: 0,
     playerId,
     name: pName,
     hero: pHero,
     sprite: pSprite,
     damage: dmg,
     percent: pct,
     isLastHit,
     loot: []
    });
   }
   ranking.sort((a, b) => b.damage - a.damage);
   ranking.forEach((r, idx) => { r.position = idx + 1; });
   this.io.to(monster.mapId).emit("boss_ranking_result", {
    bossName: monster.template?.name || "Chefe de Área",
    bossSprite: monster.sprite,
    totalDamage: totalDmgDone,
    killerName: killerPlayer.name,
    ranking
   });
  }
  const currentMap = this.mapManager.getMap(monster.mapId);
  if (currentMap && currentMap.data && Array.isArray(currentMap.data.events)) {
   for (const ev of currentMap.data.events) {
    if (ev.trigger === "BOSS_DEFEATED" || ev.trigger === "ON_MONSTER_DEATH" || ev.triggerType === "monster_death") {
     const target = (ev.triggerConfig?.targetMonster || ev.triggerConfig?.param || "").toLowerCase();
     const monCode = (monster.template?.code || monster.code || "").toLowerCase();
     const isBoss = !!(monster.isBoss || monster.template?.is_boss);
     if (!target || target === "any" || target === monCode || (isBoss && target === "boss")) {
      console.log(`[EventEngine] Disparando evento "${ev.name}" pela derrota de ${monCode} no mapa ${monster.mapId}`);
      this.executeEventActionsServerSide(ev, killerPlayer, monster.mapId);
     }
    }
   }
  }
  monster.damageContributors.clear();
 }
 addPlayer(socketId, player) {
  this.players.set(socketId, player);
  console.log(`[GameEngine] Jogador ${player.name} (${player.heroId}) online. Conectados: ${this.players.size}`);
  const grace = this.partyReconnectTimers?.get(player.id);
  if (grace) {
   clearTimeout(grace.timer);
   this.partyReconnectTimers.delete(player.id);
   const party = this.parties.get(grace.partyId);
   if (party && party.members.has(player.id)) {
    player.partyId = grace.partyId;
    const memberSnapshots = [];
    for (const memId of party.members) {
     for (const p of this.players.values()) {
      if (p.id === memId) {
      memberSnapshots.push({
      id: p.id, name: p.name, heroName: p.hero?.name || "Bruxo",
      level: p.level, hp: p.hp, maxHp: p.maxHp,
      energy: p.energy, maxEnergy: p.maxEnergy, isLeader: memId === party.leaderId
      });
      }
     }
    }
    for (const memId of party.members) {
     for (const p of this.players.values()) {
      if (p.id === memId) {
      this.io?.to(p.socketId).emit("party_update", memberSnapshots);
      if (p.id !== player.id) {
      this.io?.to(p.socketId).emit("system_event", { category: "system", text: `✅ ${player.name} reconectou-se ao grupo!` });
      }
      }
     }
    }
   }
  }
  return player;
 }
 removePlayer(socketId) {
  const player = this.players.get(socketId);
  if (player) {
   const duelMonId = `barao_duel_${player.id}`;
   if (this.monsters.has(duelMonId)) {
    this.monsters.delete(duelMonId);
   }
   for (const monster of this.monsters.values()) {
    if (monster.targetPlayerId === player.id) {
     monster.targetPlayerId = null;
     monster.state = "RETURNING";
     monster.isMoving = true;
    }
    monster.damageContributors.delete(player.id);
   }
   if (player.partyId && this.parties.has(player.partyId)) {
    const partyId = player.partyId;
    const playerId = player.id;
    const playerName = player.name;
    const party = this.parties.get(partyId);
    if (this.partyReconnectTimers.has(playerId)) {
     clearTimeout(this.partyReconnectTimers.get(playerId).timer);
    }
    for (const memId of party.members) {
     if (memId === playerId) continue;
     for (const p of this.players.values()) {
      if (p.id === memId) {
      this.io.to(p.socketId).emit("system_event", { category: "system", text: `${playerName} desconectou (90s de carência para reconectar ao grupo).` });
      }
     }
    }
    const timer = setTimeout(() => {
     this.partyReconnectTimers.delete(playerId);
     for (const p of this.players.values()) {
      if (p.id === playerId) return;
     }
     const curParty = this.parties.get(partyId);
     if (!curParty) return;
     curParty.members.delete(playerId);
     if (curParty.members.size <= 1) {
      for (const remainingId of curParty.members) {
      for (const p of this.players.values()) {
      if (p.id === remainingId) {
      p.partyId = null;
      this.io.to(p.socketId).emit("party_update", []);
      this.io.to(p.socketId).emit("system_event", { category: "system", text: "O grupo foi desfeito após expirar a carência de reconexão." });
      }
      }
      }
      this.parties.delete(partyId);
     } else {
      if (curParty.leaderId === playerId) {
      curParty.leaderId = Array.from(curParty.members)[0];
      }
      for (const memId of curParty.members) {
      for (const p of this.players.values()) {
      if (p.id === memId) {
      this.io.to(p.socketId).emit("system_event", { category: "system", text: `${playerName} foi removido do grupo após 90s offline.` });
      }
      }
      }
     }
    }, 90000);
    this.partyReconnectTimers.set(playerId, { partyId, timer });
   }
   PersistenceManager.savePlayer(player);
   this.players.delete(socketId);
   console.log(`[GameEngine] Jogador ${player.name} desconectado e persistido no Turso.`);
   this.io.to(player.mapId).emit("player_left", { id: player.id });
  }
 }
 broadcastPartyStates() {
  if (!this.io || !this.parties || this.parties.size === 0) return;
  for (const party of this.parties.values()) {
   if (!party || !party.members || party.members.size === 0) continue;
   const memberSnapshots = [];
   const memberSockets = [];
   for (const memId of party.members) {
    for (const p of this.players.values()) {
     if (p.id === memId) {
      memberSockets.push(p.socketId);
      memberSnapshots.push({
      id: p.id,
      name: p.name,
      hero: p.hero?.name || "Herói",
      heroId: p.heroId,
      sprite: p.hero?.sprite_key || p.heroId || "geralt",
      level: p.level,
      hp: Math.round(p.hp),
      maxHp: Math.round(p.maxHp),
      energy: Math.round(p.energy),
      maxEnergy: Math.round(p.maxEnergy),
      isLeader: memId === party.leaderId
      });
      break;
     }
    }
   }
   if (memberSnapshots.length > 0) {
    for (const sid of memberSockets) {
     this.io.to(sid).emit("party_update", memberSnapshots);
    }
   }
  }
 }
 resetPlayerAoi(socketId) {
  if (socketId) this.socketAoiState.delete(socketId);
 }
 invalidatePlayerInAllAoi(playerId) {
  if (!playerId) return;
  for (const aoi of this.socketAoiState.values()) {
   aoi.players?.delete(playerId);
  }
 }
 broadcastWorldState() {
  if (!this.io) return;
  const now = Date.now();
  for (const sid of this.socketAoiState.keys()) {
   if (!this.players.has(sid)) this.socketAoiState.delete(sid);
  }
  for (const [socketId, viewer] of this.players.entries()) {
   let prev = this.socketAoiState.get(socketId);
   if (!prev || prev.mapId !== viewer.mapId) {
    if (prev && prev.mapId !== viewer.mapId) {
     viewer.buffs?.delete("necro_antiheal");
    }
    prev = { mapId: viewer.mapId, players: new Map(), monsters: new Map() };
    this.socketAoiState.set(socketId, prev);
   }
   const pHash = this.playerHashByMap.get(viewer.mapId);
   const mHash = this.monsterHashByMap.get(viewer.mapId);
   const visiblePlayers = pHash ? pHash.queryRadius(viewer.x, viewer.y, this.aoiRadius) : [viewer];
   const visibleMonsters = mHash ? mHash.queryRadius(viewer.x, viewer.y, this.aoiRadius) : [];
   const pDeltas = [];
   const seenP = new Set();
   for (let i = 0; i < visiblePlayers.length; i++) {
    const p = visiblePlayers[i];
    if (p.id !== viewer.id && p.userId && viewer.userId && p.userId === viewer.userId) continue;
    seenP.add(p.id);
    const rx = Math.round(p.x);
    const ry = Math.round(p.y);
    const rhp = Math.round(p.hp);
    const sp = p.transformedSprite || p.hero?.sprite_key || p.hero?.sprite || "geralt";
    const mov = p.isMoving ? 1 : 0;
    const dead = p.isDead ? 1 : 0;
    const au = p.getActiveAura ? p.getActiveAura() : null;
    const auSig = au ? `${au.type}:${au.color}` : "";
    const old = prev.players.get(p.id);
    if (!old) {
     pDeltas.push({
      i: p.id, n: p.name, s: sp, x: rx, y: ry,
      f: p.facing || "down", m: mov, h: rhp, mh: p.maxHp, l: p.level, d: dead, au
     });
     prev.players.set(p.id, { n: p.name, x: rx, y: ry, f: p.facing || "down", m: mov, h: rhp, mh: p.maxHp, l: p.level, d: dead, s: sp, auSig });
    } else {
     const diff = {};
     let changed = false;
     if (old.n !== p.name) { diff.n = p.name; old.n = p.name; changed = true; }
     if (old.x !== rx) { diff.x = rx; old.x = rx; changed = true; }
     if (old.y !== ry) { diff.y = ry; old.y = ry; changed = true; }
     if (old.f !== (p.facing || "down")) { diff.f = p.facing || "down"; old.f = diff.f; changed = true; }
     if (old.m !== mov) { diff.m = mov; old.m = mov; changed = true; }
     if (old.h !== rhp) { diff.h = rhp; old.h = rhp; changed = true; }
     if (old.mh !== p.maxHp) { diff.mh = p.maxHp; old.mh = p.maxHp; changed = true; }
     if (old.l !== p.level) { diff.l = p.level; old.l = p.level; changed = true; }
     if (old.d !== dead) { diff.d = dead; old.d = dead; changed = true; }
     if (old.s !== sp) { diff.s = sp; old.s = sp; changed = true; }
     if (old.auSig !== auSig) { diff.au = au; old.auSig = auSig; changed = true; }
     if (changed) {
      diff.i = p.id;
      pDeltas.push(diff);
     }
    }
   }
   const rp = [];
   for (const oldId of prev.players.keys()) {
    if (!seenP.has(oldId)) {
     prev.players.delete(oldId);
     rp.push(oldId);
    }
   }
   const mDeltas = [];
   const seenM = new Set();
   for (let i = 0; i < visibleMonsters.length; i++) {
    const mon = visibleMonsters[i];
    if (!mon.isAllyPet && mon.ownerPlayerId && mon.ownerPlayerId !== viewer.id) continue;
    const mid = mon.instanceId;
    seenM.add(mid);
    const rx = Math.round(mon.x);
    const ry = Math.round(mon.y);
    const rhp = Math.round(mon.hp);
    const mov = mon.isMoving ? 1 : 0;
    const pb = mon.currentPhaseBar || 1;
    const it = (mon.intangibleUntil && now < mon.intangibleUntil) ? 1 : 0;
    let tmObj = null;
    if (mon.state !== "DEAD" && mon.targetPlayerId) {
     if (mon.critCheckWindowEnd > now && mon.specialBehaviors?.critCheckRegenBar) {
      const totalMs = (Number(mon.specialBehaviors.critCheckRegenBar.windowSec) || 30) * 1000;
      tmObj = { label: "CRÍTICO!", remainingMs: Math.ceil(Math.max(0, mon.critCheckWindowEnd - now) / 1000) * 1000, totalMs, type: "crit" };
     } else if (mon.specialBehaviors?.regenIfNotKilledSec > 0 && mon.combatStartTime > 0) {
      const totalMs = Number(mon.specialBehaviors.regenIfNotKilledSec) * 1000;
      tmObj = { label: "REGEN", remainingMs: Math.ceil(Math.max(0, totalMs - (now - mon.combatStartTime)) / 1000) * 1000, totalMs, type: "regen" };
     }
    }
    const tmSig = tmObj ? `${tmObj.type}:${tmObj.remainingMs}` : "";
    const old = prev.monsters.get(mid);
    if (!old) {
     mDeltas.push({
      i: mid, c: mon.code || mon.template?.code, n: mon.template?.name || mon.name || mon.code || "Monstro", s: mon.spriteKey || mon.template?.sprite_key || mon.code,
      sc: mon.scale || mon.template?.scale || 0.28, x: rx, y: ry, f: mon.facing || "down",
      mv: mov, h: rhp, mh: mon.maxHp, l: mon.level || mon.template?.level || 1, st: mon.state, ib: mon.isBoss ? 1 : 0,
      pb, it, tm: tmObj
     });
     prev.monsters.set(mid, { x: rx, y: ry, f: mon.facing || "down", mv: mov, h: rhp, mh: mon.maxHp, st: mon.state, pb, it, tmSig });
    } else {
     const diff = {};
     let changed = false;
     if (old.x !== rx) { diff.x = rx; old.x = rx; changed = true; }
     if (old.y !== ry) { diff.y = ry; old.y = ry; changed = true; }
     if (old.f !== (mon.facing || "down")) { diff.f = mon.facing || "down"; old.f = diff.f; changed = true; }
     if (old.mv !== mov) { diff.mv = mov; old.mv = mov; changed = true; }
     if (old.h !== rhp) { diff.h = rhp; old.h = rhp; changed = true; }
     if (old.mh !== mon.maxHp) { diff.mh = mon.maxHp; old.mh = mon.maxHp; changed = true; }
     if (old.st !== mon.state) { diff.st = mon.state; old.st = mon.state; changed = true; }
     if (old.pb !== pb) { diff.pb = pb; old.pb = pb; changed = true; }
     if (old.it !== it) { diff.it = it; old.it = it; changed = true; }
     if (old.tmSig !== tmSig) { diff.tm = tmObj; old.tmSig = tmSig; changed = true; }
     if (changed) {
      diff.i = mid;
      mDeltas.push(diff);
     }
    }
   }
   const rm = [];
   for (const oldId of prev.monsters.keys()) {
    if (!seenM.has(oldId)) {
     prev.monsters.delete(oldId);
     rm.push(oldId);
    }
   }
   if (pDeltas.length > 0 || mDeltas.length > 0 || rp.length > 0 || rm.length > 0) {
    const pkt = { t: now, d: 1 };
    if (pDeltas.length > 0) pkt.p = pDeltas;
    if (mDeltas.length > 0) pkt.m = mDeltas;
    if (rp.length > 0) pkt.rp = rp;
    if (rm.length > 0) pkt.rm = rm;
    this.io.to(socketId).emit("world_update", pkt);
   }
  }
 }
 broadcastSelfStats() {
  for (const player of this.players.values()) {
   this.io.to(player.socketId).emit("self_stats", player.toSelfStats());
  }
 }
 async processMarketSettlement() {
  try {
   const expiredRes = await db.execute({
    sql: "SELECT * FROM market_listings WHERE status = 'active' AND ends_at <= CURRENT_TIMESTAMP",
    args: []
   });
   for (const row of expiredRes.rows) {
    try {
     const winnerId = row.highest_bidder_id || row.bidder_character_id || null;
     const nextStatus = winnerId ? "sold" : "expired";
     let parsedMeta = null;
     if (row.item_meta) {
      try { parsedMeta = JSON.parse(row.item_meta); } catch {}
     }
     const itemPayload = JSON.stringify([{ itemId: row.item_id, qty: row.qty, ...(parsedMeta ? { meta: parsedMeta } : {}) }]);
     await db.execute("BEGIN");
     try {
      const claimRes = await db.execute({
      sql: "UPDATE market_listings SET status = ? WHERE id = ? AND status = 'active'",
      args: [nextStatus, row.id]
      });
      if (Number(claimRes.rowsAffected || 0) !== 1) {
      await db.execute("ROLLBACK");
      continue;
      }
      if (winnerId) {
      const tax = 0.05;
      const payout = Math.round(Number(row.current_bid || 0) * (1 - tax));
      await db.execute({
      sql: `INSERT INTO mail (id, to_character_id, from_name, subject, body, gold, items, expires_at)
      VALUES (?, ?, 'Casa de Leilões', 'Item Arrematado no Leilão', 'Parabéns! Você venceu o leilão.', 0, ?, datetime('now', '+30 days'))`,
      args: [`mail_${crypto.randomUUID()}`, winnerId, itemPayload]
      });
      await db.execute({
      sql: `INSERT INTO mail (id, to_character_id, from_name, subject, body, gold, items, expires_at)
      VALUES (?, ?, 'Casa de Leilões', 'Venda no Leilão Concluída', 'Seu item foi vendido. Segue o valor com dedução da taxa de 5%.', ?, '[]', datetime('now', '+30 days'))`,
      args: [`mail_${crypto.randomUUID()}`, row.seller_character_id, payout]
      });
      } else {
      await db.execute({
      sql: `INSERT INTO mail (id, to_character_id, from_name, subject, body, gold, items, expires_at)
      VALUES (?, ?, 'Casa de Leilões', 'Leilão Expirado', 'Seu item não recebeu lances e foi devolvido ao seu alforje.', 0, ?, datetime('now', '+30 days'))`,
      args: [`mail_${crypto.randomUUID()}`, row.seller_character_id, itemPayload]
      });
      }
      await db.execute("COMMIT");
     } catch (txErr) {
      await db.execute("ROLLBACK").catch(() => {});
      throw txErr;
     }
    } catch (rowErr) {
     console.error(`[MarketJob] Erro ao liquidar anúncio ${row?.id}:`, rowErr.message);
    }
   }
  } catch (err) {
   console.error("[MarketJob] Erro na liquidação do leilão:", err.message);
  }
 }
 async triggerWorldBoss(bossRowOrId, { manual = false } = {}) {
  try {
   let row = typeof bossRowOrId === "object" ? bossRowOrId : null;
   if (!row && bossRowOrId) {
    const rs = await db.execute({ sql: "SELECT * FROM world_bosses WHERE id = ? LIMIT 1", args: [String(bossRowOrId)] });
    row = rs.rows[0] || null;
   }
   if (!row) return { ok: false, error: "World Boss não encontrado." };
   const now = Date.now();
   const targetMapId = row.map_id || "kaermorhen";
   const template = gameData.getMonster(row.monster_id) || gameData.getMonster("grifo") || Array.from(gameData.monsters.values())[0];
   if (!template) return { ok: false, error: `Template de monstro '${row.monster_id}' não encontrado.` };
   const instId = `wb_${targetMapId}_${row.id}`;
   const existing = this.monsters.get(instId);
   const mapInfo = this.mapManager?.getMap(targetMapId);
   const spawnX = Number(row.x) || mapInfo?.spawnX || 640;
   const spawnY = Number(row.y) || mapInfo?.spawnY || 420;
   if (existing) {
    existing.x = spawnX;
    existing.y = spawnY;
    existing.spawnX = spawnX;
    existing.spawnY = spawnY;
    existing.hp = existing.maxHp;
    existing.state = "IDLE";
    existing.resetCombatState?.();
   } else {
    const { Monster } = await import("./Monster.js");
    const wbMon = new Monster(instId, template, targetMapId, spawnX, spawnY, this.mapManager, this);
    wbMon.isBoss = true;
    wbMon.isWorldBoss = true;
    wbMon.worldBossId = row.id;
    this.monsters.set(instId, wbMon);
   }
   const durationMin = Math.max(5, Number(row.duration_min || 20));
   const bossName = template.name || row.monster_id;
   const announceText = row.announce_text && row.announce_text.trim()
    ? row.announce_text.trim()
    : `👑 WORLD BOSS ATIVO: ${bossName} surgiu em Kaer Morhen! Clique para entrar no combate!`;
   this.activeWorldBoss = {
    id: row.id,
    monsterId: row.monster_id,
    bossName,
    mapId: targetMapId,
    startedAt: now,
    expiresAt: now + durationMin * 60 * 1000
   };
   const jobKey = `world_boss:${row.id}`;
   await this._persistSchedulerRun(jobKey, new Date(now).toISOString(), { mapId: targetMapId, manual });
   await db.execute({ sql: "UPDATE world_bosses SET last_spawn_at = CURRENT_TIMESTAMP WHERE id = ?", args: [row.id] }).catch(() => {});
   this.io.emit("world_boss_announced", {
    bossId: row.id,
    bossName,
    mapId: targetMapId,
    durationMin,
    text: announceText,
    canTeleport: true,
    ts: now
   });
   this.io.emit("chat_broadcast", {
    channel: "general",
    sender: "⚔️ ARAUTO DO CONTINENTE",
    senderId: "system_world_boss",
    heroTitle: "Evento Global",
    text: announceText,
    ts: now
   });
   this.io.emit("system_event", {
    category: "boss",
    text: announceText,
    ts: now
   });
   return { ok: true, bossName, mapId: targetMapId, instanceId: instId };
  } catch (err) {
   console.error("[WorldBoss] Erro ao disparar World Boss:", err.message);
   return { ok: false, error: err.message };
  }
 }
 async checkWorldBossSpawns() {
  try {
   const now = Date.now();
   if (this.activeWorldBoss && now >= this.activeWorldBoss.expiresAt) {
    this.activeWorldBoss = null;
   }
   const brtNow = new Date(now - 3 * 3600 * 1000);
   const hh = String(brtNow.getUTCHours()).padStart(2, "0");
   const mm = String(brtNow.getUTCMinutes()).padStart(2, "0");
   const curHHMM = `${hh}:${mm}`;
   const todayKey = `${brtNow.getUTCFullYear()}-${String(brtNow.getUTCMonth() + 1).padStart(2, "0")}-${String(brtNow.getUTCDate()).padStart(2, "0")}`;
   const bossRes = await db.execute("SELECT * FROM world_bosses WHERE enabled = 1");
   for (const row of bossRes.rows) {
    const jobKey = `world_boss:${row.id}`;
    const lastRunIso = this.schedulerLastRuns?.get(jobKey);
    const lastRunMs = lastRunIso ? Date.parse(lastRunIso) : 0;
    const fixedTime = String(row.fixed_time_brt || "").trim();
    if (fixedTime && /^\d{2}:\d{2}$/.test(fixedTime)) {
     if (curHHMM !== fixedTime) continue;
     const lastBrtDay = lastRunMs ? new Date(lastRunMs - 3 * 3600 * 1000).toISOString().slice(0, 10) : "";
     if (lastBrtDay === todayKey) continue;
     await this.triggerWorldBoss(row, { manual: false });
     continue;
    }
    const intervalMs = Math.max(1, Number(row.interval_min || 60)) * 60 * 1000;
    if (lastRunMs && (now - lastRunMs) < intervalMs) continue;
    const monInstance = this.monsters.get(`wb_${row.map_id || "kaermorhen"}_${row.id}`);
    if (!monInstance || monInstance.state === "DEAD") {
     await this.triggerWorldBoss(row, { manual: false });
    }
   }
  } catch (err) {
   console.error("[BossJob] Erro ao verificar chefes do mundo:", err.message);
  }
 }
 updateNpcs(dt) {
  if (!this.mapManager || !this.mapManager.npcs) return;
  const now = Date.now();
  for (const npc of this.mapManager.npcs.values()) {
   if (npc.behavior === "wander") {
    if (!npc.isMoving && now >= npc.nextMoveTime) {
     const angle = Math.random() * Math.PI * 2;
     const dist = 32 + Math.random() * (npc.wanderRadius - 32);
     const candX = Math.round(npc.baseX + Math.cos(angle) * dist);
     const candY = Math.round(npc.baseY + Math.sin(angle) * dist);
     if (!this.mapManager.isBlocked(npc.mapId, candX, candY)) {
      npc.targetX = candX;
      npc.targetY = candY;
      npc.isMoving = true;
      const dx = candX - npc.x;
      const dy = candY - npc.y;
      if (Math.abs(dx) > Math.abs(dy)) {
      npc.facing = dx > 0 ? "right" : "left";
      } else {
      npc.facing = dy > 0 ? "down" : "up";
      }
     }
     npc.nextMoveTime = now + 3000 + Math.random() * 4000;
    }
    if (npc.isMoving) {
     const dx = npc.targetX - npc.x;
     const dy = npc.targetY - npc.y;
     const dist = Math.hypot(dx, dy);
     const step = npc.moveSpeed * (dt / 1000);
     if (dist <= step || dist < 2) {
      npc.x = npc.targetX;
      npc.y = npc.targetY;
      npc.isMoving = false;
     } else {
      npc.x += (dx / dist) * step;
      npc.y += (dy / dist) * step;
     }
     if (now - (npc._lastBroadcast || 0) >= 120) {
      npc._lastBroadcast = now;
      this.io.to(npc.mapId).emit("npc_moved", {
      npcId: npc.id,
      x: Math.round(npc.x),
      y: Math.round(npc.y),
      facing: npc.facing,
      isMoving: npc.isMoving
      });
     }
    }
   } else if (npc.behavior === "look_at_player") {
    let closestDist = 96;
    let targetP = null;
    for (const p of this.players.values()) {
     if (p.mapId === npc.mapId) {
      const d = Math.hypot(p.x - npc.x, p.y - npc.y);
      if (d < closestDist) {
      closestDist = d;
      targetP = p;
      }
     }
    }
    if (targetP) {
     const dx = targetP.x - npc.x;
     const dy = targetP.y - npc.y;
     const newFacing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up");
     if (npc.facing !== newFacing) {
      npc.facing = newFacing;
      this.io.to(npc.mapId).emit("npc_moved", {
      npcId: npc.id,
      x: Math.round(npc.x),
      y: Math.round(npc.y),
      facing: npc.facing,
      isMoving: false
      });
     }
    }
   }
  }
 }
 checkBrasiliaScheduledEvents() {
  try {
   const now = new Date();
   const brDate = now.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
   const brTime = now.toLocaleTimeString("en-GB", {
    timeZone: "America/Sao_Paulo",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
   });
   const brStamp = `${brDate} ${brTime}`;
   if (this.lastScheduledMinute === brStamp) return;
   this.lastScheduledMinute = brStamp;
   for (const [mapId, mapInfo] of this.mapManager.maps.entries()) {
    const events = mapInfo.data?.events;
    if (!Array.isArray(events)) continue;
    for (const ev of events) {
     if (ev.trigger === "AUTO_SCHEDULE_TIME" || ev.triggerType === "time") {
      const scheduleTarget = ev.triggerConfig?.scheduleTime || ev.triggerConfig?.param || ev.scheduleTime || ev.time;
      if (scheduleTarget && scheduleTarget.trim() === brTime) {
      const jobKey = `schedule_time:${mapId}:${ev.id || ev.name}`;
      if (this.schedulerLastRuns?.get(jobKey) === brStamp) continue;
      this._persistSchedulerRun(jobKey, brStamp, { mapId, event: ev.name });
      console.log(`[Scheduler] ⏰ Disparando evento "${ev.name}" agendado para ${brStamp} (Brasília) no mapa ${mapId}`);
      this.executeEventActionsServerSide(ev, null, mapId);
      }
     }
    }
   }
  } catch (err) {
   console.error("[Scheduler] Erro ao verificar eventos agendados de Brasília:", err.message);
  }
 }
 async executeEventActionsServerSide(ev, triggerPlayer, mapId) {
  if (!ev) return { ok: false, executed: [] };
  const runBody = async () => {
   const executed = [];
   const actions = ev.thenActions || ev.commands || [];
   for (const act of actions) {
    const type = act.type || act.code;
    if (type === "show_dialog" || type === "SHOW_TEXT") {
     const text = act.text || `[Evento] ${ev.name} foi disparado!`;
     const speaker = act.speaker || "Continente";
     this.io.to(mapId).emit("system_event", {
      category: "announcement",
      text: `[${speaker}]: ${text}`
     });
     executed.push("show_dialog");
    } else if (type === "teleport" || type === "TRANSFER_PLAYER") {
     if (!triggerPlayer || triggerPlayer.isDead) continue;
     const destMapId = String(act.mapId || act.targetMapId || mapId);
     const destMap = this.mapManager.getMap(destMapId);
     if (!destMap) {
      this.io.to(triggerPlayer.socketId).emit("system_event", { category: "system", text: "Destino de teleporte indisponível." });
      continue;
     }
     if (destMap.isTestOnly && !triggerPlayer.isAdmin) {
      this.io.to(triggerPlayer.socketId).emit("system_event", { category: "system", text: "Este mapa é restrito a administradores." });
      continue;
     }
     const combatLogMs = Number(this.combatLogSeconds || 10) * 1000;
     const inCombat = !act.forced && (Date.now() - (triggerPlayer.lastCombatTime || 0)) < Math.min(8000, combatLogMs);
     if (inCombat) {
      this.io.to(triggerPlayer.socketId).emit("system_event", { category: "combat", text: "⚔️ Você não pode usar este teleporte durante o combate!" });
      continue;
     }
     const rawX = act.x !== undefined ? (Number(act.x) > 100 ? Number(act.x) : Number(act.x) * 32 + 16) : (destMap.spawnX || 400);
     const rawY = act.y !== undefined ? (Number(act.y) > 100 ? Number(act.y) : Number(act.y) * 32 + 16) : (destMap.spawnY || 400);
     const safe = this.mapManager.findNearestWalkable(destMapId, rawX, rawY, 20);
     const sock = this.io?.sockets?.sockets?.get(triggerPlayer.socketId);
     if (sock && triggerPlayer.mapId !== destMapId) {
      sock.leave(triggerPlayer.mapId);
      sock.join(destMapId);
     }
     triggerPlayer.mapId = destMapId;
     triggerPlayer.x = safe.x;
     triggerPlayer.y = safe.y;
     triggerPlayer.spawnProtectionUntil = Date.now() + 2500;
     if (typeof triggerPlayer.resetMovementBudget === "function") triggerPlayer.resetMovementBudget();
     this.io.to(triggerPlayer.socketId).emit("change_map", {
      mapId: destMapId,
      spawnX: safe.x,
      spawnY: safe.y,
      map: { id: destMap.id, name: destMap.name, version: destMap.version, ...destMap.data }
     });
     executed.push("teleport");
    } else if (type === "give_item" || type === "MMO_GIVE_ITEM") {
     if (!triggerPlayer) continue;
     const itemId = String(act.itemId || act.item_id || "");
     const qty = Math.floor(Number(act.qty ?? act.quantity ?? 1));
     const itemDef = gameData.items?.get(itemId);
     if (!itemDef || itemDef.status === "unimplemented") {
      this.io.to(triggerPlayer.socketId).emit("system_event", { category: "system", text: "Item de evento indisponível." });
      continue;
     }
     if (!Number.isInteger(qty) || qty < 1 || qty > 999) continue;
     const addRes = await PersistenceManager.addItemToInventory(triggerPlayer.id, itemId, qty);
     if (addRes.success) {
      triggerPlayer.inventory = await PersistenceManager.getInventory(triggerPlayer.id);
      this.io.to(triggerPlayer.socketId).emit("inventory_data", { items: triggerPlayer.inventory, gold: triggerPlayer.gold });
      this.io.to(triggerPlayer.socketId).emit("system_event", { category: "system", text: `🎁 Você recebeu ${qty}x ${itemDef.name}!` });
     } else {
      const mailId = `mail_ev_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
      await db.execute({
      sql: `INSERT INTO mail (id, to_character_id, from_name, subject, body, gold, items, expires_at)
      VALUES (?, ?, 'Evento do Continente', ?, 'Seu alforje estava cheio. Resgate seu item aqui!', 0, ?, datetime('now', '+30 days'))`,
      args: [mailId, triggerPlayer.id, `Recompensa: ${itemDef.name}`, JSON.stringify([{ itemId, qty }])]
      });
      this.io.to(triggerPlayer.socketId).emit("system_event", { category: "system", text: `📬 Alforje cheio! ${qty}x ${itemDef.name} enviado ao seu Correio.` });
     }
     await PersistenceManager.logAuditTransaction({
      characterId: triggerPlayer.id,
      userId: triggerPlayer.userId,
      type: "event_give_item",
      goldDelta: 0,
      itemId,
      qtyDelta: qty,
      balanceAfter: triggerPlayer.gold,
      ref: ev.id || ev.name || "event"
     });
     executed.push("give_item");
    } else if (type === "give_reward" || type === "MMO_GIVE_REWARD") {
     const gold = Number(act.gold) || 0;
     const exp = Number(act.exp) || 0;
     const recipients = triggerPlayer ? [triggerPlayer] : Array.from(this.players.values()).filter(p => p.mapId === mapId);
     for (const p of recipients) {
      if (gold > 0) {
      await db.execute({ sql: "UPDATE characters SET gold = gold + ? WHERE id = ?", args: [gold, p.id] });
      if (typeof p.applyGoldAtomic === "function") p.applyGoldAtomic(gold);
      else p.gold += gold;
      await PersistenceManager.logAuditTransaction({
      characterId: p.id,
      userId: p.userId,
      type: "event_give_reward",
      goldDelta: gold,
      balanceAfter: p.gold,
      ref: ev.id || ev.name || "event"
      });
      this.io.to(p.socketId).emit("gold_gained", { amount: gold });
      }
      if (exp > 0) {
      p.exp = (p.exp || 0) + exp;
      await db.execute({ sql: "UPDATE characters SET experience = experience + ? WHERE id = ?", args: [exp, p.id] });
      this.io.to(p.socketId).emit("exp_gained", { amount: exp, level: p.level });
      }
      this.io.to(p.socketId).emit("system_event", { category: "reward", text: `+${gold} Coroas e +${exp} EXP recebidos pelo evento "${ev.name}"!` });
     }
     executed.push("give_reward");
    } else if (type === "open_shop" || type === "OPEN_SHOP") {
     if (triggerPlayer) {
      this.io.to(triggerPlayer.socketId).emit("open_shop_ui", { npcId: act.npcId || act.shopId || null });
     }
     executed.push("open_shop");
    } else if (type === "spawn_monster" || type === "MMO_SPAWN_MONSTER") {
     const monCode = act.monsterId || "afogador";
     const count = Math.min(10, Math.max(1, Number(act.count) || 1));
     const template = gameData.monsters.get(monCode);
     if (template) {
      const map = this.mapManager.getMap(mapId);
      const bx = (ev.x ? ev.x * 32 + 16 : (map?.spawnX || 600));
      const by = (ev.y ? ev.y * 32 + 16 : (map?.spawnY || 600));
      for (let i = 0; i < count; i++) {
      const instId = `spawn_ev_${Date.now()}_${i}`;
      const monster = new Monster(instId, monCode, bx + (i * 20), by + (i * 20), mapId, template, this.mapManager);
      this.monsters.set(instId, monster);
      }
      this.io.to(mapId).emit("system_event", { category: "combat", text: `⚠️ ${count}x ${template.name} invocado(s) pelo evento "${ev.name}"!` });
     }
     executed.push("spawn_monster");
    } else if (type === "toggle_switch" || type === "CONTROL_SWITCHES") {
     const sId = Math.max(1, Math.min(100, Math.floor(Number(act.switchId) || 1)));
     const sVal = (act.state === "ON" || act.value === 1 || act.value === true) ? 1 : 0;
     const sScope = act.scope || "player";
     if (sScope === "global" || !triggerPlayer) {
      await db.execute({
      sql: "INSERT INTO game_switches (id, name, value, updated_at) VALUES (?, 'Switch_' || ?, ?, CURRENT_TIMESTAMP) ON CONFLICT(id) DO UPDATE SET value = ?, updated_at = CURRENT_TIMESTAMP",
      args: [sId, sId, sVal, sVal]
      });
     } else {
      await db.execute({
      sql: "INSERT INTO character_switches (character_id, switch_id, is_active, updated_at) VALUES (?, ?, ?, CURRENT_TIMESTAMP) ON CONFLICT(character_id, switch_id) DO UPDATE SET is_active = ?, updated_at = CURRENT_TIMESTAMP",
      args: [triggerPlayer.id, sId, sVal, sVal]
      });
     }
     executed.push("toggle_switch");
    } else if (type === "set_variable" || type === "CONTROL_VARIABLES") {
     const vId = Math.max(1, Math.min(100, Math.floor(Number(act.variableId ?? act.varId) || 1)));
     const op = String(act.operation || act.op || "set").toLowerCase();
     const numVal = Number(act.value ?? act.delta ?? 0);
     if (!Number.isFinite(numVal) || Math.abs(numVal) > 1e9) continue;
     const vScope = act.scope || "player";
     if (vScope === "global" || !triggerPlayer) {
      if (op === "add") {
      await db.execute({
      sql: "INSERT INTO game_variables (id, name, value, updated_at) VALUES (?, 'Var_' || ?, ?, CURRENT_TIMESTAMP) ON CONFLICT(id) DO UPDATE SET value = value + ?, updated_at = CURRENT_TIMESTAMP",
      args: [vId, vId, numVal, numVal]
      });
      } else if (op === "sub") {
      await db.execute({
      sql: "INSERT INTO game_variables (id, name, value, updated_at) VALUES (?, 'Var_' || ?, ?, CURRENT_TIMESTAMP) ON CONFLICT(id) DO UPDATE SET value = value - ?, updated_at = CURRENT_TIMESTAMP",
      args: [vId, vId, -numVal, numVal]
      });
      } else {
      await db.execute({
      sql: "INSERT INTO game_variables (id, name, value, updated_at) VALUES (?, 'Var_' || ?, ?, CURRENT_TIMESTAMP) ON CONFLICT(id) DO UPDATE SET value = ?, updated_at = CURRENT_TIMESTAMP",
      args: [vId, vId, numVal, numVal]
      });
      }
     } else {
      if (op === "add") {
      await db.execute({
      sql: "INSERT INTO character_variables (character_id, variable_id, value, updated_at) VALUES (?, ?, ?, CURRENT_TIMESTAMP) ON CONFLICT(character_id, variable_id) DO UPDATE SET value = value + ?, updated_at = CURRENT_TIMESTAMP",
      args: [triggerPlayer.id, vId, numVal, numVal]
      });
      } else if (op === "sub") {
      await db.execute({
      sql: "INSERT INTO character_variables (character_id, variable_id, value, updated_at) VALUES (?, ?, ?, CURRENT_TIMESTAMP) ON CONFLICT(character_id, variable_id) DO UPDATE SET value = value - ?, updated_at = CURRENT_TIMESTAMP",
      args: [triggerPlayer.id, vId, -numVal, numVal]
      });
      } else {
      await db.execute({
      sql: "INSERT INTO character_variables (character_id, variable_id, value, updated_at) VALUES (?, ?, ?, CURRENT_TIMESTAMP) ON CONFLICT(character_id, variable_id) DO UPDATE SET value = ?, updated_at = CURRENT_TIMESTAMP",
      args: [triggerPlayer.id, vId, numVal, numVal]
      });
      }
     }
     executed.push("set_variable");
    } else if (type === "play_fx" || type === "PLAY_FX") {
     const fxX = ev.x ? ev.x * 32 + 16 : (triggerPlayer?.x || 400);
     const fxY = ev.y ? ev.y * 32 + 16 : (triggerPlayer?.y || 400);
     this.io.to(mapId).emit("play_vfx", { anim: act.fx || act.anim || "anim_slash", x: fxX, y: fxY });
     executed.push("play_fx");
    }
   }
   return { ok: true, executed };
  };
  try {
   return triggerPlayer ? await withPlayerLock(triggerPlayer.id, runBody) : await runBody();
  } catch (err) {
   console.error("[EventEngine] Erro ao executar ações no servidor:", err.message);
   return { ok: false, error: err.message, executed: [] };
  }
 }
 getOnlinePlayersSummary() {
  const out = [];
  for (const p of this.players.values()) {
   out.push({
    id: p.id,
    userId: p.userId,
    name: p.name,
    heroId: p.heroId,
    level: p.level,
    mapId: p.mapId,
    x: Math.round(p.x),
    y: Math.round(p.y),
    hp: Math.round(p.hp),
    maxHp: p.maxHp,
    gold: Number(p.gold || 0),
    isAdmin: !!p.isAdmin,
    gmGodMode: !!p.gmGodMode,
    gmInvisible: !!p.gmInvisible
   });
  }
  return out;
 }
 async executeGmAction({ actor, command, params = {}, ip = "127.0.0.1" }) {
  const cmd = String(command || "").trim().toLowerCase();
  if (!actor || actor.isAdmin !== true) {
   const logId = `sec_gm_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
   await db.execute({
    sql: `INSERT INTO security_logs (id, user_id, character_id, event_type, details, ip_address)
      VALUES (?, ?, ?, 'GM_UNAUTHORIZED', ?, ?)`,
    args: [logId, actor?.userId || null, actor?.characterId || null, `Tentativa não autorizada de comando GM: ${cmd}`, ip]
   }).catch(() => {});
   return { ok: false, status: 403, error: "Acesso negado: ferramenta exclusiva para GM (is_admin)." };
  }
  const findTargetPlayer = (targetKey) => {
   if (!targetKey) return null;
   const needle = String(targetKey).trim().toLowerCase();
   for (const p of this.players.values()) {
    if (String(p.id).toLowerCase() === needle || String(p.name || "").toLowerCase() === needle) {
     return p;
    }
   }
   return null;
  };
  let result = { ok: false, error: `Comando GM desconhecido: ${cmd}` };
  let targetLabel = String(params.target || params.mapId || cmd).slice(0, 120);
  try {
   if (cmd === "announce") {
    const message = String(params.message || "").trim().slice(0, 300);
    if (!message) return { ok: false, status: 400, error: "Mensagem de anúncio obrigatória." };
    this.io?.emit("chat_message", {
     sender: "[GM ANÚNCIO]",
     text: message,
     channel: "system",
     time: new Date().toLocaleTimeString()
    });
    targetLabel = "all_players";
    result = { ok: true, message: `Anúncio enviado: "${message}"` };
   } else if (cmd === "heal") {
    const target = findTargetPlayer(params.target || actor.characterId);
    if (!target) return { ok: false, status: 404, error: "Jogador alvo não está online." };
    target.isDead = false;
    target.hp = target.maxHp;
    target.energy = target.maxEnergy;
    target.markDirty?.("stats");
    this.io?.to(target.socketId).emit("system_event", { category: "system", text: "✨ Um GM restaurou completamente sua vida e vigor!" });
    targetLabel = target.id;
    result = { ok: true, message: `${target.name} curado para ${target.hp}/${target.maxHp} HP.` };
   } else if (cmd === "god") {
    const target = findTargetPlayer(params.target || actor.characterId);
    if (!target) return { ok: false, status: 404, error: "Jogador alvo não está online." };
    target.gmGodMode = params.enabled !== undefined ? Boolean(params.enabled) : !target.gmGodMode;
    targetLabel = target.id;
    result = { ok: true, gmGodMode: target.gmGodMode, message: `Modo God de ${target.name}: ${target.gmGodMode ? "ATIVO" : "DESATIVADO"}.` };
   } else if (cmd === "invis") {
    const target = findTargetPlayer(params.target || actor.characterId);
    if (!target) return { ok: false, status: 404, error: "Jogador alvo não está online." };
    target.gmInvisible = params.enabled !== undefined ? Boolean(params.enabled) : !target.gmInvisible;
    targetLabel = target.id;
    result = { ok: true, gmInvisible: target.gmInvisible, message: `Invisibilidade GM de ${target.name}: ${target.gmInvisible ? "ATIVA" : "DESATIVADA"}.` };
   } else if (cmd === "give_gold") {
    const target = findTargetPlayer(params.target || actor.characterId);
    if (!target) return { ok: false, status: 404, error: "Jogador alvo não está online." };
    const amount = Math.trunc(Number(params.amount));
    if (!Number.isFinite(amount) || amount === 0 || Math.abs(amount) > 1000000) {
     return { ok: false, status: 400, error: "Quantidade de ouro inválida (-1.000.000 a +1.000.000)." };
    }
    await withPlayerLock(target.id, async () => {
     const nextGold = Math.max(0, Math.min(999999999, Number(target.gold || 0) + amount));
     target.gold = nextGold;
     target.markDirty?.("gold");
     await db.execute({
      sql: `INSERT INTO audit_transactions (id, actor_char_id, target_char_id, action, gold_delta, details)
      VALUES (?, ?, ?, 'gm_give_gold', ?, ?)`,
      args: [`tx_gm_${Date.now()}_${Math.floor(Math.random() * 10000)}`, actor.characterId || actor.username || "gm", target.id, amount, JSON.stringify({ by: actor.username || "gm" })]
     }).catch(() => {});
     this.io?.to(target.socketId).emit("inventory_data", { items: target.inventory || [], gold: target.gold });
    });
    await PersistenceManager.savePlayer(target, { force: true });
    targetLabel = target.id;
    result = { ok: true, gold: target.gold, message: `${amount > 0 ? "+" : ""}${amount} ouro aplicado a ${target.name} (total: ${target.gold}).` };
   } else if (cmd === "give_item") {
    const target = findTargetPlayer(params.target || actor.characterId);
    if (!target) return { ok: false, status: 404, error: "Jogador alvo não está online." };
    const itemId = String(params.itemId || "").trim();
    const qty = Math.max(1, Math.min(999, Math.trunc(Number(params.qty || 1))));
    const itemDef = gameData.itemsById?.get(itemId) || gameData.itemsByCode?.get(itemId);
    if (!itemDef) return { ok: false, status: 404, error: `Item '${itemId}' não encontrado.` };
    await withPlayerLock(target.id, async () => {
     await PersistenceManager.addItemToInventory(target.id, itemDef.id, qty);
     target.inventory = await PersistenceManager.getInventory(target.id);
     await db.execute({
      sql: `INSERT INTO audit_transactions (id, actor_char_id, target_char_id, action, item_id, qty, details)
      VALUES (?, ?, ?, 'gm_give_item', ?, ?, ?)`,
      args: [`tx_gm_${Date.now()}_${Math.floor(Math.random() * 10000)}`, actor.characterId || actor.username || "gm", target.id, itemDef.id, qty, JSON.stringify({ by: actor.username || "gm" })]
     }).catch(() => {});
     this.io?.to(target.socketId).emit("inventory_data", { items: target.inventory, gold: target.gold });
    });
    targetLabel = target.id;
    result = { ok: true, message: `${qty}x [${itemDef.name}] entregue a ${target.name}.` };
   } else if (cmd === "teleport") {
    const target = findTargetPlayer(params.target || actor.characterId);
    if (!target) return { ok: false, status: 404, error: "Jogador alvo não está online." };
    const destMapId = String(params.mapId || target.mapId).trim();
    const destMap = this.mapManager.getMap(destMapId);
    if (!destMap) return { ok: false, status: 404, error: `Mapa '${destMapId}' não encontrado.` };
    const rawX = Number.isFinite(Number(params.x)) ? Number(params.x) : (destMap.spawnX || 400);
    const rawY = Number.isFinite(Number(params.y)) ? Number(params.y) : (destMap.spawnY || 400);
    const safePos = this.mapManager.findNearestWalkable(destMapId, rawX, rawY) || { x: rawX, y: rawY };
    await withPlayerLock(target.id, async () => {
     const oldMap = target.mapId;
     const sock = this.io?.sockets?.sockets?.get(target.socketId);
     if (sock && oldMap !== destMapId) {
      sock.leave(oldMap);
      sock.to(oldMap).emit("player_left", target.id);
      sock.join(destMapId);
     }
     target.mapId = destMapId;
     target.x = safePos.x;
     target.y = safePos.y;
     target.spawnProtectionUntil = Date.now() + 3000;
     target.markDirty?.("position");
     if (sock) {
      sock.emit("fast_travel_success", {
      player: target.toSnapshot(),
      map: { id: destMap.id, name: destMap.name, version: destMap.version, ...destMap.data }
      });
     }
    });
    targetLabel = target.id;
    result = { ok: true, mapId: destMapId, x: safePos.x, y: safePos.y, message: `${target.name} teletransportado para ${destMap.name} (${safePos.x}, ${safePos.y}).` };
   } else if (cmd === "spawn_monster") {
    const monsterId = String(params.monsterId || "").trim();
    const mapId = String(params.mapId || "pomarbranco").trim();
    const tpl = gameData.monstersById?.get(monsterId) || gameData.monstersByCode?.get(monsterId);
    const mapObj = this.mapManager.getMap(mapId);
    if (!tpl) return { ok: false, status: 404, error: `Monstro '${monsterId}' não encontrado.` };
    if (!mapObj) return { ok: false, status: 404, error: `Mapa '${mapId}' não encontrado.` };
    const x = Number.isFinite(Number(params.x)) ? Number(params.x) : (mapObj.spawnX || 500);
    const y = Number.isFinite(Number(params.y)) ? Number(params.y) : (mapObj.spawnY || 500);
    const spawned = this.mapManager.spawnDynamicMonster
     ? this.mapManager.spawnDynamicMonster(mapId, tpl, x, y)
     : null;
    targetLabel = `${mapId}:${tpl.id}`;
    result = { ok: true, monsterId: tpl.id, mapId, x, y, spawnedId: spawned?.id || null, message: `Monstro [${tpl.name}] invocado em ${mapObj.name} (${x}, ${y}).` };
   } else if (cmd === "kick") {
    const target = findTargetPlayer(params.target);
    if (!target) return { ok: false, status: 404, error: "Jogador alvo não está online." };
    const reason = String(params.reason || "Desconectado por um Game Master.").slice(0, 200);
    await PersistenceManager.savePlayer(target, { force: true });
    const sock = this.io?.sockets?.sockets?.get(target.socketId);
    if (sock) {
     sock.emit("kicked", { reason });
     sock.disconnect(true);
    }
    targetLabel = target.id;
    result = { ok: true, message: `${target.name} desconectado (${reason}).` };
   }
  } catch (err) {
   return { ok: false, status: 500, error: err.message };
  }
  if (result.ok) {
   const audId = `aud_gm_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
   const detailsStr = JSON.stringify({ command: cmd, params, message: result.message }).slice(0, 2000);
   await db.execute({
    sql: `INSERT INTO admin_audit_log (id, admin_user_id, action, target, details, ip)
      VALUES (?, ?, ?, ?, ?, ?)`,
    args: [audId, String(actor.username || actor.userId || "admin_key"), `GM:${cmd}`, targetLabel, detailsStr, ip]
   }).catch(() => {});
  }
  return result;
 }
 hasClearedMapMonsters(player, mapId) {
  if (!player || !mapId) return false;
  const mapTemplates = new Set();
  for (const mon of this.monsters.values()) {
   if (mon.mapId === mapId && !mon.isTemporarySummon && !mon.isBoss) {
    mapTemplates.add(mon.templateId);
   }
  }
  if (mapTemplates.size === 0) return false;
  const candidates = [player];
  if (player.partyId && this.parties.has(player.partyId)) {
   const party = this.parties.get(player.partyId);
   for (const p of this.players.values()) {
    if (p.id !== player.id && party.members.has(p.id)) candidates.push(p);
   }
  }
  for (const p of candidates) {
   const killed = p.killedTemplatesByMap?.get(mapId);
   if (killed && Array.from(mapTemplates).every((tid) => killed.has(tid))) {
    return true;
   }
  }
  return false;
 }
 spawnTemporarySummon(summoner, act = {}) {
  if (!summoner) return;
  const now = Date.now();
  for (const sid of Array.from(summoner.activeSummonIds || [])) {
   const ex = this.monsters.get(sid);
   if (!ex || ex.state === "DEAD") summoner.activeSummonIds.delete(sid);
  }
  const maxActive = Number(act.maxActive) || (act.templateId ? 6 : 2);
  const count = Math.min(Number(act.count) || 1, Math.max(0, maxActive - summoner.activeSummonIds.size));
  if (count <= 0) return;
  const durationMs = (Number(act.durationSec) || 30) * 1000;
  const defaultBossPool = ["ekkmimu", "liche", "jennybosque", "cocatriz", "demonio", "sucubo", "bruxasepulcral", "golem"];
  const pool = Array.isArray(act.bossPool) && act.bossPool.length > 0 ? act.bossPool : defaultBossPool;
  for (let i = 0; i < count; i++) {
   const tplKey = act.templateId || pool[Math.floor(Math.random() * pool.length)];
   const tpl = gameData.monsters.get(tplKey) || gameData.monsters.get("lobo");
   if (!tpl) continue;
   const angle = (Math.PI * 2 * i) / Math.max(1, count) + Math.random() * 0.5;
   const rawX = Math.round(summoner.x + Math.cos(angle) * 58);
   const rawY = Math.round(summoner.y + Math.sin(angle) * 58);
   const pos = this.mapManager ? this.mapManager.findNearestWalkable(summoner.mapId, rawX, rawY, 6) : { x: rawX, y: rawY };
   const instId = `summon_${summoner.instanceId}_${now}_${i}`;
   const m = new Monster(instId, tpl.id || tplKey, pos.x, pos.y, summoner.mapId, tpl, this.mapManager, {
    isTemporarySummon: true,
    summonExpiresAt: now + durationMs,
    gameEngine: this
   });
   m.targetPlayerId = summoner.targetPlayerId;
   m.state = m.targetPlayerId ? "CHASE" : "IDLE";
   this.monsters.set(instId, m);
   summoner.activeSummonIds.add(instId);
  }
 }
 cleanupBossMinionsAndClones(boss) {
  if (!boss) return;
  for (const sid of Array.from(boss.activeSummonIds || [])) {
   this.monsters.delete(sid);
  }
  boss.activeSummonIds?.clear?.();
  for (const [mid, m] of Array.from(this.monsters.entries())) {
   if (m.parentBossId === boss.instanceId) {
    this.monsters.delete(mid);
   }
  }
 }
 onBossReset(boss) {
  if (!boss) return;
  this.cleanupBossMinionsAndClones(boss);
  for (const p of this.players.values()) {
   if (p.buffs?.get("necro_antiheal")?.sourceMonsterId === boss.instanceId) {
    p.buffs.delete("necro_antiheal");
   }
  }
 }
 spawnBossClone(boss, act = {}) {
  if (!boss || boss.isTemporarySummon) return;
  let activeClones = 0;
  for (const m of this.monsters.values()) {
   if (m.parentBossId === boss.instanceId && m.state !== "DEAD") activeClones++;
  }
  if (activeClones >= 2) return;
  const cfg = boss.specialBehaviors?.cloneMechanic || {};
  const splitHp = act.splitHp ?? cfg.splitHp ?? false;
  const wrongCloneHeals = act.wrongCloneHeals ?? cfg.wrongCloneHeals ?? false;
  const now = Date.now();
  const angle = Math.random() * Math.PI * 2;
  const rawX = Math.round(boss.x + Math.cos(angle) * 64);
  const rawY = Math.round(boss.y + Math.sin(angle) * 64);
  const pos = this.mapManager ? this.mapManager.findNearestWalkable(boss.mapId, rawX, rawY, 6) : { x: rawX, y: rawY };
  const instId = `clone_${boss.instanceId}_${now}`;
  const clone = new Monster(instId, boss.templateId, pos.x, pos.y, boss.mapId, boss.template, this.mapManager, {
   isTemporarySummon: true,
   summonExpiresAt: now + ((Number(act.durationSec) || 25) * 1000),
   isWrongClone: Boolean(wrongCloneHeals),
   parentBossId: boss.instanceId,
   gameEngine: this
  });
  if (splitHp) {
   const halfHp = Math.max(10, Math.round(boss.hp / 2));
   boss.hp = halfHp;
   clone.hp = halfHp;
   clone.maxHp = boss.maxHp;
  } else {
   clone.hp = Math.max(10, Math.round(boss.maxHp * 0.35));
  }
  clone.targetPlayerId = boss.targetPlayerId;
  clone.state = clone.targetPlayerId ? "CHASE" : "IDLE";
  this.monsters.set(instId, clone);
 }
 async forcePlayerHeroSwitch(player, sourceMonster) {
  if (!player || !player.userId) return;
  try {
   const res = await db.execute({
    sql: "SELECT * FROM characters WHERE user_id = ? AND hero_id != ? ORDER BY RANDOM() LIMIT 1",
    args: [player.userId, player.heroId]
   });
   if (!res.rows || res.rows.length === 0) return;
   const charRow = res.rows[0];
   const newHeroId = charRow.hero_id;
   const oldId = player.id;
   player.id = charRow.id;
   player.switchHero(newHeroId, charRow);
   player.lastHeroSwitch = Date.now() + 10000;
   player.inventory = await PersistenceManager.getInventory(player.id);
   player.recalculateStats();
   const heroSkills = gameData.getSkillsForHero(newHeroId);
   const sock = this.io?.sockets?.sockets?.get(player.socketId);
   if (sock) {
    sock.emit("switch_hero_success", {
     player: player.toSnapshot(),
     skills: heroSkills,
     inventory: player.inventory,
     cooldownMs: 20000,
     forcedBy: sourceMonster?.template?.name || "Hipnose"
    });
   }
   this.io?.to(player.mapId).emit("player_hero_switched", {
    id: player.id,
    oldId,
    socketId: player.socketId,
    userId: player.userId,
    heroId: player.heroId,
    heroName: player.hero?.name || newHeroId,
    spriteKey: player.hero?.sprite_key || newHeroId,
    name: player.name,
    level: player.level,
    x: player.x,
    y: player.y,
    facing: player.facing
   });
  } catch {}
 }
}
```

```js
// FILE: src/game/CombatSystem.js (L1-L1533)
import { gameData } from "./GameData.js";
import { PersistenceManager } from "../db/persistence.js";
import { evaluateSafeFormula } from "../security/formulaParser.js";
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
  if (attacker.arenaRoomId && target.arenaRoomId && attacker.arenaRoomId === target.arenaRoomId && attacker.arenaTeam === target.arenaTeam) {
   return true;
  }
  if (attacker.partyId && target.partyId && attacker.partyId === target.partyId) {
   return true;
  }
  return false;
 }
 handlePlayerSkillCast(player, slot, targetData = {}) {
  const slotNum = Number(slot);
  let skill = gameData.getSkill(player.heroId, slotNum);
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
  const effLower = String(skill.effect_type || "").toLowerCase();
  const isFriendlySkill = ["heal", "shield", "buff", "meditate", "cleanse", "speed_buff", "heal_and_atk_buff", "cleanse_and_shield", "cleanse_heal_aoe", "mass_heal_immunity", "heal_and_cc_immune", "shield_cc_immune", "undying", "lifesteal_buff", "poison_weapon_buff", "blood_transfusion"].includes(effLower) || /medit/i.test(String(skill.name || ""));
  if (!isFriendlySkill && !player._inBaraoDuel && player.mapId !== "drakkar" && this.engine.mapManager?.isInSafeZone?.(player.mapId, player.x, player.y)) {
   return { success: false, reason: "🛡️ Combate bloqueado em Zona Segura." };
  }
  if (player._gaunterImmortalUntil && Date.now() < player._gaunterImmortalUntil && slotNum > 1) {
   return { success: false, reason: "A forma de Aparição bloqueia suas habilidades — use apenas ataque básico!" };
  }
  const check = player.canCastSkill(skill);
  if (!check.canCast) {
   return { success: false, reason: check.reason };
  }
  const stanceMods = typeof player.getStanceMods === "function" ? player.getStanceMods() : {};
  const isBasicAttack = (slotNum === 1);
  const cost = isBasicAttack ? 0 : (Number(skill.energy_cost) || 0);
  player.energy = Math.max(0, player.energy - cost);
  let effectiveCd = Number(skill.cooldown_ms) || 1000;
  if (stanceMods.cdMult) effectiveCd *= Number(stanceMods.cdMult);
  if (stanceMods.mobilityCdMult && (MOBILITY_EFFECTS.has(skill.effect_type) || (skill.effect_type === "invulnerable" && skill.target_mode === "line"))) {
   effectiveCd *= Number(stanceMods.mobilityCdMult);
  }
  if (stanceMods.signCdMult && player.heroId === "geralt" && [2, 3, 4, 5, 7].includes(slotNum)) {
   effectiveCd *= Number(stanceMods.signCdMult);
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
  effectiveCd = Math.max(350, Math.round(effectiveCd));
  player.triggerCooldown(slotNum, effectiveCd);
  const events = [];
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
  if (!isBasicAttack) {
   if (stanceMods.castShieldPct) {
    const shAmt = Math.max(20, Math.round(player.maxHp * Number(stanceMods.castShieldPct)));
    const curSh = player.buffs.get("shield")?.amount || 0;
    player.buffs.set("shield", {
     expiresAt: Date.now() + 3500,
     amount: Math.max(curSh, shAmt)
    });
    events.push({ type: "buff_applied", playerId: player.id, buffName: "shield", amount: shAmt });
   }
   if (stanceMods.castEnergyRefund) {
    player.energy = Math.min(player.maxEnergy, player.energy + Number(stanceMods.castEnergyRefund));
   }
   if (stanceMods.castAllyHealPct) {
    const passiveHeal = Math.max(10, Math.round(player.maxHp * Number(stanceMods.castAllyHealPct)));
    this.healAlliesInRadius(player, 240, passiveHeal, true, events);
   }
  }
  let impactX = player.x;
  let impactY = player.y;
  let aimAngle = 0;
  let resolvedTargetId = null;
  const rangeMult = Number(stanceMods.rangeMult) || 1.0;
  const tonicRangeBonus = player.buffs.has("range_boost") ? Number(player.buffs.get("range_boost").bonusPx || 60) : 0;
  const rawSkillRange = Math.round((Number(skill.range) || 0) * rangeMult) + (Number(skill.range) > 0 ? tonicRangeBonus : 0);
  const baseSkillRange = Math.min(240, Math.max(65, rawSkillRange));
  let lockedTarget = null;
  if (targetData.targetId) {
   const candidate = this.engine.monsters.get(targetData.targetId);
   if (candidate && candidate.mapId === player.mapId && candidate.state !== "DEAD" && candidate.hp > 0 && (!candidate.ownerPlayerId || candidate.ownerPlayerId === player.id)) {
    const distCand = Math.hypot(candidate.x - player.x, candidate.y - player.y);
    if (distCand <= Math.max(baseSkillRange + 60, 240)) {
     lockedTarget = candidate;
    }
   }
  }
  if (!lockedTarget && !PURE_SUPPORT_EFFECTS.has(skill.effect_type)) {
   const searchRange = Math.max(baseSkillRange + 40, 140);
   const facingAngle = this.facingToAngle(
    (targetData.facing && ["up", "down", "left", "right"].includes(targetData.facing)) ? targetData.facing : player.facing
   );
   const hasCursor = Number.isFinite(Number(targetData.x)) && Number.isFinite(Number(targetData.y));
   let bestMon = null;
   let bestScore = Infinity;
   for (const mon of this.engine.monsters.values()) {
    if (mon.mapId !== player.mapId || mon.state === "DEAD" || mon.hp <= 0) continue;
    if (mon.ownerPlayerId && mon.ownerPlayerId !== player.id) continue;
    const dPlayer = Math.hypot(mon.x - player.x, mon.y - player.y);
    if (dPlayer > searchRange) continue;
    let score = dPlayer;
    if (hasCursor) {
     const dCursor = Math.hypot(mon.x - Number(targetData.x), mon.y - Number(targetData.y));
     score = dCursor * 0.7 + dPlayer * 0.3;
    } else {
     const ang = Math.atan2(mon.y - player.y, mon.x - player.x);
     let diff = Math.abs(ang - facingAngle);
     if (diff > Math.PI) diff = Math.PI * 2 - diff;
     score = dPlayer + (diff <= Math.PI * 0.45 ? 0 : 180);
    }
    if (score < bestScore) {
     bestScore = score;
     bestMon = mon;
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
   resolvedTargetId = lockedTarget.instanceId;
  } else {
   if (targetData.facing && ["up", "down", "left", "right"].includes(targetData.facing)) {
    player.facing = targetData.facing;
   }
   if (skill.target_mode === "area_target" && Number.isFinite(Number(targetData.x)) && Number.isFinite(Number(targetData.y))) {
    const dx = Number(targetData.x) - player.x;
    const dy = Number(targetData.y) - player.y;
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
  const targetMode = skill.target_mode || "nearest";
  const baseDur = Number(skill.duration_ms) || 3000;
  const buffDur = Math.round(baseDur * (Number(stanceMods.buffDurationMult) || 1.0));
  if (skill.id === "eskel_1") {
   const shVal = Math.max(35, Math.round(this.computeSupportPower(skill, player, stanceMods) * 0.65));
   const eskelShieldMs = Math.min(2500, buffDur || 2200);
   player.buffs.set("shield", { expiresAt: Date.now() + eskelShieldMs, amount: shVal });
   events.push({ type: "buff_applied", playerId: player.id, buffName: "shield", amount: shVal });
   const nearTargets = lockedTarget && Math.hypot(lockedTarget.x - player.x, lockedTarget.y - player.y) <= 135
    ? [lockedTarget]
    : this.findMonstersInRange(player, 105).slice(0, 1);
   for (const mon of nearTargets) {
    this.dealSkillDamageToMonster(player, mon, skill, stanceMods, events);
   }
   return this.buildSkillResult(skill, effectiveCd, impactX, impactY, aimAngle, player, resolvedTargetId, events, fromX, fromY, false);
  }
  const isLineInvulnDash = (eff === "invulnerable" && targetMode === "line");
  if (PURE_SUPPORT_EFFECTS.has(eff) || (eff === "invulnerable" && !isLineInvulnDash)) {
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
     if (eff === "cleanse_and_shield") player.cleanseDebuffs();
     if (eff === "shield_cc_immune") {
      player.buffs.set("cc_immune", { expiresAt: Date.now() + effectiveDur });
     }
     player.buffs.set("shield", { expiresAt: Date.now() + effectiveDur, amount: shieldAmt });
     events.push({ type: "buff_applied", playerId: player.id, buffName: "shield", amount: shieldAmt, durationMs: effectiveDur });
     if (isKeiraDome) {
      events.push({ type: "keira_dome", playerId: player.id, x: player.x, y: player.y, radius: allyRadius, durationMs: effectiveDur });
     }
     if (allyRadius > 0) {
      this.shieldAlliesInRadius(player, allyRadius, Math.round(shieldAmt * 0.85), effectiveDur, eff === "cleanse_and_shield", events);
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
     player.buffs.set("parry", { expiresAt: Date.now() + buffDur });
     events.push({ type: "buff_applied", playerId: player.id, buffName: "parry" });
     break;
    }
    case "invulnerable": {
     player.buffs.set("invulnerable", { expiresAt: Date.now() + buffDur });
     events.push({ type: "buff_applied", playerId: player.id, buffName: "invulnerable" });
     break;
    }
    case "undying": {
     player.buffs.set("undying", { expiresAt: Date.now() + buffDur });
     player.buffs.set("atk_buff", { expiresAt: Date.now() + buffDur });
     events.push({ type: "buff_applied", playerId: player.id, buffName: "undying" });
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
     const healAmt = supportPower;
     const shouldCleanse = ["cleanse_and_heal", "cleanse_heal_aoe", "mass_heal_immunity"].includes(eff);
     if (shouldCleanse) player.cleanseDebuffs();
     if (eff === "heal_buff") {
      player.buffs.set("iron_skin", { expiresAt: Date.now() + buffDur });
     }
     if (eff === "mass_heal_immunity") {
      player.buffs.set("cc_immune", { expiresAt: Date.now() + buffDur });
      player.buffs.set("shield", { expiresAt: Date.now() + buffDur, amount: Math.round(healAmt * 0.5) });
     }
     player.heal(healAmt);
     this.engine?.onGaunterPlayerHeal?.(player);
     events.push({ type: "heal", playerId: player.id, amount: healAmt });
     const radius = Math.min(180, Math.max(140, Number(skill.radius) || baseSkillRange));
     this.healAlliesInRadius(player, radius, Math.round(healAmt * 0.85), false, events, {
      cleanse: shouldCleanse,
      ccImmuneMs: eff === "mass_heal_immunity" ? buffDur : 0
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
      if (ally.id !== player.id && ally.mapId === player.mapId && ally.hp > 0 && !ally.isDead) {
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
     player.buffs.set("atk_buff", { expiresAt: Date.now() + buffDur });
     events.push({ type: "heal", playerId: player.id, amount: supportPower });
     events.push({ type: "buff_applied", playerId: player.id, buffName: "atk_buff" });
     break;
    }
    case "heal_and_cc_immune": {
     player.cleanseDebuffs();
     player.heal(supportPower);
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
     events.push({ type: "buff_applied", playerId: player.id, buffName: "buff_atk_speed" });
     if (targetMode === "ally") {
      for (const ally of this.engine.players.values()) {
      if (ally.id !== player.id && ally.mapId === player.mapId && ally.hp > 0 && !ally.isDead) {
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
    case "buff": {
     if (skill.buff_key) {
      player.buffs.set(skill.buff_key, { expiresAt: Date.now() + buffDur });
     } else {
      player.buffs.set("atk_buff", { expiresAt: Date.now() + buffDur });
     }
     events.push({ type: "buff_applied", playerId: player.id, buffName: skill.name });
     break;
    }
    case "teleport": {
     const destX = Number(targetData.x) || impactX;
     const destY = Number(targetData.y) || impactY;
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
   this.applyCustomStateIfAny(skill, player, events);
   return this.buildSkillResult(skill, effectiveCd, impactX, impactY, aimAngle, player, resolvedTargetId, events, fromX, fromY, movedPlayer);
  }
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
    if (ally.id !== player.id && ally.mapId === player.mapId && ally.hp > 0 && !ally.isDead) {
     if (Math.hypot(ally.x - player.x, ally.y - player.y) <= 240) {
      ally.buffs.set("party_def_buff", { expiresAt: Date.now() + buffDur });
      events.push({ type: "buff_applied", playerId: ally.id, buffName: "party_def_buff" });
     }
    }
   }
  }
  const targets = this.resolveTargetsForSkill(player, skill, lockedTarget, impactX, impactY, baseSkillRange);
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
  } else if (eff === "multi_blink_crit" && targets.length > 0) {
   movedPlayer = this.movePlayerSafely(player, targets[0].x - Math.cos(aimAngle) * 24, targets[0].y - Math.sin(aimAngle) * 24, events);
  }
  if (movedPlayer && ["dash", "dash_stun", "dash_shield", "leap_slow", "blink", "multi_blink_crit"].includes(eff)) {
   const arrivalTargets = this.findMonstersInRange(player, Math.max(95, Number(skill.radius) || 95));
   for (const m of arrivalTargets) {
    if (!targets.includes(m)) targets.push(m);
   }
  }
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
  if (eff === "heal_and_aoe_damage") {
   const healVal = this.computeSupportPower(skill, player, stanceMods);
   player.heal(healVal);
   this.engine?.onGaunterPlayerHeal?.(player);
   events.push({ type: "heal", playerId: player.id, amount: healVal });
   this.healAlliesInRadius(player, Math.max(220, baseSkillRange), Math.round(healVal * 0.85), false, events);
  }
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
  if (eff === "summon_minions" || eff === "decoy_explosion") {
   const zoneX = impactX;
   const zoneY = impactY;
   const mapAtCast = player.mapId;
   for (let tickIdx = 1; tickIdx <= 2; tickIdx++) {
    setTimeout(() => {
     try {
      if (!player || player.isDead || player.mapId !== mapAtCast || !this.engine.players.has(player.socketId)) return;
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
  if (totalDamageDealt > 0) {
   if (eff === "blood_transfusion") {
    const allies = Array.from(this.engine.players.values()).filter(
     (a) => a.mapId === player.mapId && a.hp > 0 && !a.isDead && Math.hypot(a.x - player.x, a.y - player.y) <= 240
    );
    allies.sort((a, b) => (a.hp / Math.max(1, a.maxHp)) - (b.hp / Math.max(1, b.maxHp)));
    const lowestAlly = allies[0] || player;
    const transHeal = Math.max(10, Math.round(totalDamageDealt * 0.80));
    lowestAlly.heal(transHeal);
    events.push({ type: "heal", playerId: lowestAlly.id, amount: transHeal });
   }
   let lifestealRatio = Number(stanceMods.lifestealPct) || 0;
   if (player.buffs.has("lifesteal_buff")) lifestealRatio += 0.25;
   if (eff === "drain") {
    const yenneferFullDrain = skill.id === "yennefer_7" && (player.hp < player.maxHp * 0.45 || targets.some(t => t.ccEffects?.size > 0));
    lifestealRatio = Math.max(lifestealRatio, yenneferFullDrain ? 1.0 : (skill.id === "dettlaff_6" ? 0.60 : 0.45));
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
    events.push({ type: "heal", playerId: player.id, amount: vampHeal });
   }
  }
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
  this.applyCustomStateIfAny(skill, player, events);
  return this.buildSkillResult(skill, effectiveCd, impactX, impactY, aimAngle, player, resolvedTargetId, events, fromX, fromY, movedPlayer);
 }
 dealSkillDamageToMonster(player, mon, skill, stanceMods, events, opts = {}) {
  const eff = skill.effect_type || "damage";
  const hitScale = opts.hitScale ?? 1.0;
  const applySecondary = opts.applySecondary !== false;
  const targetCount = opts.targetCount || 1;
  if (stanceMods.revealStealth || eff === "reveal_and_shred") {
   mon.isInvisible = false;
  }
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
  const isCrit = !monCritImmune && (forceCrit || this.rollCritical(player, extraCrit + arenaCritAdd, mon));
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
   const fStr = skill.formula;
   const isHeavyHybrid = /a\.atk\s*\*\s*(?:[2-9]|1\.[89])/.test(fStr) && /a\.mat\s*\*\s*(?:[2-9]|1\.[89])/.test(fStr);
   if (isHeavyHybrid) {
    const pAtk = Number(player.physAtk || player.attack || 10);
    const mAtk = Number(player.magicAtk || 10);
    const weightedAttacker = {
     ...player,
     physAtk: pAtk >= mAtk ? pAtk : Math.round(pAtk * 0.55),
     attack: pAtk >= mAtk ? pAtk : Math.round(pAtk * 0.55),
     magicAtk: mAtk > pAtk ? mAtk : Math.round(mAtk * 0.55)
    };
    rawDmg = this.evaluateFormula(fStr, weightedAttacker, mon);
   } else {
    rawDmg = this.evaluateFormula(fStr, player, mon);
   }
  } else {
   rawDmg = Math.round(player.attack * (Number(skill.damage_multiplier) || 1.2));
  }
  if (!rawDmg || rawDmg <= 0) {
   rawDmg = Math.max(14, Math.round((player.attack || 25) * 1.15 + (player.magicAtk || 0) * 0.35));
  }
  const baseSkillDmg = Math.max(1, rawDmg);
  rawDmg *= hitScale;
  const monLvl = Number(mon.level || mon.template?.level || 1);
  const plyLvl = Number(player.level || 1);
  const lvlMult = monLvl > plyLvl
   ? (1 - Math.min(10, monLvl - plyLvl) * 0.04)
   : Math.min(2.5, 1 + (plyLvl - monLvl) * 0.05);
  rawDmg *= lvlMult;
  const isMagic = MAGIC_HEROES.has(player.heroId) ||
   ["Fire", "Thunder", "Ice", "Holy", "Magic", "Laser", "Meteor", "Darkness", "Curse", "Sonic", "song", "arcane", "lightning"].some(k => String(skill.animation_id || "").includes(k));
  if (stanceMods.dmgMult) rawDmg *= Number(stanceMods.dmgMult);
  if (isMagic && stanceMods.magicDmgMult) rawDmg *= Number(stanceMods.magicDmgMult);
  if (["aoe_enemies", "area_target"].includes(skill.target_mode) && stanceMods.aoeDmgMult) {
   rawDmg *= Number(stanceMods.aoeDmgMult);
  }
  if (targetCount === 1 && stanceMods.singleTargetDmgMult) {
   rawDmg *= Number(stanceMods.singleTargetDmgMult);
  }
  if ((mon.isBoss || mon.template?.is_boss) && stanceMods.bossDmgMult) {
   rawDmg *= Number(stanceMods.bossDmgMult);
  }
  if (stanceMods.missingHpScaleMax) {
   const missingPct = Math.max(0, 1 - (player.hp / Math.max(1, player.maxHp)));
   rawDmg *= (1 + missingPct * Number(stanceMods.missingHpScaleMax));
  }
  if (eff === "decoy_explosion" && stanceMods.cloneDmgMult) {
   rawDmg *= Number(stanceMods.cloneDmgMult);
  }
  if ((eff === "summon_minions" || skill.id === "dijkstra_5") && stanceMods.trapMinionDmgMult) {
   rawDmg *= Number(stanceMods.trapMinionDmgMult);
  }
  const isBossTarget = Boolean(mon.isBoss || mon.template?.is_boss);
  if (eff === "giant_slayer" && isBossTarget) rawDmg *= 1.50;
  if (eff === "execute" && (mon.hp / Math.max(1, mon.maxHp)) <= 0.35) rawDmg *= 1.60;
  if (eff === "bleed_amp" && (mon.ccEffects.has("bleed") || player.hp < player.maxHp * 0.50)) rawDmg *= 1.50;
  if (eff === "crit_bonus_poisoned") {
   const debCnt = Math.min(3, mon.ccEffects.size);
   if (debCnt > 0) rawDmg *= (1 + debCnt * 0.15);
  }
  if (eff === "detonate_traps" && (mon.ccEffects.has("root") || mon.ccEffects.has("slow") || mon.ccEffects.has("burn") || mon.ccEffects.has("poison"))) {
   rawDmg *= 1.45;
  }
  if (eff === "blood_transfusion" && (mon.ccEffects.has("bleed") || !isBossTarget)) rawDmg *= 1.45;
  if (skill.id === "cerys_7" && isBossTarget) rawDmg *= 1.35;
  if (skill.id === "ciri_3" && player.moveSpeed > Number(mon.moveSpeed || mon.template?.move_speed || 100)) rawDmg *= 1.25;
  if (skill.id === "ciri_7" && player.hp < player.maxHp * 0.40) rawDmg *= 2.0;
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
   const baseCritMult = heroCritDmgMult + (Number(stanceMods.critDmgAdd) || 0) + ekhBonus + syannaBonus;
   const critMult = Math.max(1.25, baseCritMult * (1 - targetCritRes * 0.5));
   rawDmg *= critMult;
  }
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
   mon.applyStatusEffect?.("bleed", 4000, Math.max(6, Math.round(rawDmg * 0.12)));
   player.heal(Math.max(2, Math.round(rawDmg * 0.05)));
  }
  if (player.buffs.has("ekimmu_hit_cd")) {
   const ek = player.buffs.get("ekimmu_hit_cd");
   player.energy = Math.min(player.maxEnergy, player.energy + (ek.energyOnHit || 12));
   for (const [sl, exp] of player.cooldowns.entries()) {
    player.cooldowns.set(sl, Math.max(Date.now(), exp - (ek.cdReduceMs || 2000)));
   }
  }
  const isLambertRanged = player.heroId === "lambert" && (Number(skill.range || 0) >= 140 || Number(skill.slot) === 1 || ["line", "nearest", "area_target"].includes(skill.target_mode));
  if (isLambertRanged) {
   rawDmg *= 0.62;
  }
  const distToMon = Math.hypot(mon.x - player.x, mon.y - player.y);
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
  const maxCombinedDmg = Math.max(10, Math.round(baseSkillDmg * 4.5));
  rawDmg = Math.min(maxCombinedDmg, Math.max(1, Math.round(rawDmg)));
  const boostedDmg = WitcherItemEffects.onDealDamage(player, mon, rawDmg, skill);
  const ignoreDef = eff === "pierce_crit" || skill.formula?.includes("+ 40") || skill.formula?.includes("+ 85");
  const armorPenPct = Number(stanceMods.armorPenPct) || (skill.id === "olgierd_8" ? 50 : (skill.id === "geralt_8" ? 40 : 0));
  const isFire = eff === "burn" || /igni|fire|meteor|chama|fogo|brasa|incendi|sodden|inferno/i.test(`${skill.name || ""} ${skill.animation_id || ""}`);
  const res = mon.takeDamage(boostedDmg, player, isMagic, isMagic ? "magic" : "physical", {
   ignoreDef,
   armorPenPct,
   isCrit,
   isFire,
   levelScaled: true
  });
  const diedNow = Boolean(res.isDead || (mon.hp <= 0 && mon.state === "DEAD"));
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
   this.engine.handleMonsterDeath(mon, player);
  }
  return res.damageTaken || 0;
 }
 applySecondarySkillEffectsToMonster(player, mon, skill, stanceMods, damageDealt, events, opts = {}) {
  const eff = skill.effect_type || "damage";
  const debuffRes = mon.debuffResistance || mon.template?.debuff_resistance || 0;
  if (debuffRes >= 100) return;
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
     else return;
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
    break;
   case "slow":
   case "leap_slow":
   case "retreat_slow":
    applyMonCC("slow");
    if (skill.id === "zoltan_7" && Number(mon.moveSpeed || mon.template?.move_speed || 100) > player.moveSpeed) {
     applyMonCC("root", 1500);
    }
    break;
   case "blind":
    applyMonCC("blind");
    break;
   case "silence":
    applyMonCC("silence");
    break;
   case "fear":
    applyMonCC("fear");
    break;
   case "taunt":
    applyMonCC("taunt", dur, { tauntedByPlayerId: player.id });
    break;
   case "weaken":
    applyMonCC("weaken");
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
    }
    break;
   case "burn": {
    const dps = Math.round(baseDotDps * (Number(stanceMods.burnDmgMult) || 1.0));
    applyMonCC("burn", dur, { dps });
    break;
   }
   case "bleed":
   case "bleed_amp": {
    const dps = Math.round(baseDotDps * (Number(stanceMods.bleedDmgMult) || 1.0));
    applyMonCC("bleed", dur, { dps });
    break;
   }
   case "poison": {
    const dps = Math.round(baseDotDps * (Number(stanceMods.poisonDmgMult) || 1.0));
    applyMonCC("poison", dur, { dps });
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
    break;
   }
   case "knockback":
   case "knockback_and_retreat":
   case "knockback_and_party_def": {
    const angle = Math.atan2(mon.y - player.y, mon.x - player.x);
    mon.moveWithSliding(Math.cos(angle), Math.sin(angle), 52);
    break;
   }
   case "pull": {
    const cx = opts.pullCenterX ?? player.x;
    const cy = opts.pullCenterY ?? player.y;
    const dx = cx - mon.x;
    const dy = cy - mon.y;
    const d = Math.hypot(dx, dy);
    if (d > 14) {
     mon.moveWithSliding(dx, dy, Math.min(72, d - 10));
    }
    applyMonCC("slow", 2000);
    break;
   }
  }
  if (player.buffs.has("poison_weapon_buff") || (stanceMods.onHitPoisonChance && Math.random() < Number(stanceMods.onHitPoisonChance))) {
   const dps = Math.round(baseDotDps * 0.85 * (Number(stanceMods.poisonDmgMult) || 1.0));
   applyMonCC("poison", 3500, { dps });
  }
  if (stanceMods.onHitBleedChance && Math.random() < Number(stanceMods.onHitBleedChance)) {
   const dps = Math.round(baseDotDps * 0.85 * (Number(stanceMods.bleedDmgMult) || 1.0));
   applyMonCC("bleed", 3000, { dps });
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
  const mode = skill.target_mode || "nearest";
  const effectiveRange = Math.max(baseRange, 75);
  if (mode === "aoe_self" || mode === "aoe_enemies") {
   const aoeR = mode === "aoe_self"
    ? Math.min(180, Math.max(95, Number(skill.radius) || effectiveRange))
    : Math.min(240, effectiveRange);
   const list = this.findMonstersInRange(player, aoeR);
   if (lockedTarget && !list.includes(lockedTarget)) {
    const d = Math.hypot(lockedTarget.x - player.x, lockedTarget.y - player.y);
    if (d <= aoeR + 35) list.unshift(lockedTarget);
   }
   return list;
  }
  if (mode === "area_target") {
   const aoeRadius = Math.min(175, Math.max(95, Number(skill.radius) || 120));
   const list = this.findMonstersInRange(player, aoeRadius, impactX, impactY);
   if (lockedTarget && !list.includes(lockedTarget)) {
    const d = Math.hypot(lockedTarget.x - impactX, lockedTarget.y - impactY);
    if (d <= aoeRadius + 40) list.unshift(lockedTarget);
   }
   return list;
  }
  if (mode === "line") {
   const lineTargets = this.findMonstersInLineAll(player, impactX, impactY, effectiveRange, 52);
   if (lockedTarget && !lineTargets.includes(lockedTarget)) {
    const d = Math.hypot(lockedTarget.x - player.x, lockedTarget.y - player.y);
    if (d <= effectiveRange + 55) lineTargets.unshift(lockedTarget);
   }
   return lineTargets;
  }
  if (lockedTarget) {
   const dist = Math.hypot(lockedTarget.x - player.x, lockedTarget.y - player.y);
   if (dist <= effectiveRange + 90) {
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
  const dx = destX - player.x;
  const dy = destY - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) return false;
  let finalX = destX;
  let finalY = destY;
  const mm = this.engine?.mapManager;
  if (mm) {
   const curMap = mm.getMap(player.mapId);
   const maxW = (curMap && curMap.width && curMap.width > 200) ? curMap.width : ((curMap?.data?.width || 32) * 32);
   const maxH = (curMap && curMap.height && curMap.height > 200) ? curMap.height : ((curMap?.data?.height || 24) * 32);
   const clampX = (v) => Math.max(20, Math.min(maxW - 20, v));
   const clampY = (v) => Math.max(20, Math.min(maxH - 20, v));
   const steps = Math.max(1, Math.ceil(dist / 8));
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
   val = this.evaluateFormula(skill.formula, player, player);
  }
  if (!val || val <= 0) {
   val = Math.round(player.maxHp * 0.32);
  }
  if (stanceMods?.healMult) {
   val = Math.round(val * Number(stanceMods.healMult));
  }
  return Math.max(30, Math.round(val));
 }
 healAlliesInRadius(player, radius, amount, includeSelf = false, events = [], extra = {}) {
  if (includeSelf) {
   player.heal(amount);
   this.engine?.onGaunterPlayerHeal?.(player);
   events.push({ type: "heal", playerId: player.id, amount });
  }
  for (const ally of this.engine.players.values()) {
   if (ally.id !== player.id && ally.mapId === player.mapId && ally.hp > 0 && !ally.isDead) {
    if (player.partyId && ally.partyId !== player.partyId) continue;
    if (Math.hypot(ally.x - player.x, ally.y - player.y) <= radius) {
     if (extra.cleanse && typeof ally.cleanseDebuffs === "function") {
      ally.cleanseDebuffs();
     }
     if (extra.ccImmuneMs > 0) {
      ally.buffs.set("cc_immune", { expiresAt: Date.now() + extra.ccImmuneMs });
     }
     ally.heal(amount);
     events.push({ type: "heal", playerId: ally.id, amount });
    }
   }
  }
 }
 shieldAlliesInRadius(player, radius, shieldAmt, durationMs, cleanse = false, events = []) {
  for (const ally of this.engine.players.values()) {
   if (ally.id !== player.id && ally.mapId === player.mapId && ally.hp > 0 && !ally.isDead) {
    if (player.partyId && ally.partyId !== player.partyId) continue;
    if (Math.hypot(ally.x - player.x, ally.y - player.y) <= radius) {
     if (cleanse && typeof ally.cleanseDebuffs === "function") {
      ally.cleanseDebuffs();
     }
     ally.buffs.set("shield", { expiresAt: Date.now() + durationMs, amount: shieldAmt });
     events.push({ type: "buff_applied", playerId: ally.id, buffName: "shield", amount: shieldAmt });
    }
   }
  }
 }
 applyCustomStateIfAny(skill, player, events) {
  if (!skill.state_id) return;
  const stDef = gameData.getStatusEffect?.(skill.state_id);
  if (stDef && stDef.type === "buff") {
   const durMs = Math.max(500, Number(stDef.duration_ms || 5000));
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
 buildSkillResult(skill, cooldownMs, impactX, impactY, aimAngle, player, resolvedTargetId, events, fromX, fromY, movedPlayer) {
  return {
   success: true,
   skillName: skill.name,
   skillId: skill.id,
   vfx_key: skill.animation_id || "anim_slash",
   animationId: skill.animation_id || "anim_slash",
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
  critChance += extraBonus;
  if (player.buffs.has("tavern_luck")) critChance *= 2.0;
  const targetCritRes = (target && (target.critResistance || (target.template && target.template.crit_resistance)))
   ? Number(target.critResistance || target.template.crit_resistance)
   : 0;
  if (targetCritRes >= 100) return false;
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
  return inLine.map(item => item.monster);
 }
 findMonstersInLine(player, targetX, targetY, maxRange, width = 50) {
  const all = this.findMonstersInLineAll(player, targetX, targetY, maxRange, width);
  return all.length > 0 ? [all[0]] : [];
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
   const norm = String(formula || "")
    .replace(/\bb\.hp_base\b/g, "b.maxHp")
    .replace(/\bhp_base\b/g, "a.maxHp");
   return evaluateSafeFormula(norm, a, b);
  } catch {
   return Math.max(1, Math.round((a.attack || 10) * 1.5));
  }
 }
}
```

```js
// FILE: src/game/Player.js (L1-L1067)
import { HEROES_DATA } from "./data/heroes.js";
import { CONFIG } from "../config/config.js";
import { PersistenceManager } from "../db/persistence.js";
import { gameData } from "./GameData.js";
import { rpgMakerNextLevelExp, calculateHeroBaseStats } from "./rpgMakerCurves.js";
import { getHeroStanceConfig } from "./data/HeroStances.js";
export const HERO_BASE_DODGE = {
 ciri: 18, syanna: 16, vlodimir: 14, dettlaff: 12,
 dandelion: 10, priscilla: 10, regis: 10,
 geralt: 8, lambert: 8, olgierd: 8, morkvarg: 7, cerys: 6, shani: 6,
 keira: 5, triss: 5, fringilla: 5, filippa: 4, yennefer: 4, dijkstra: 4,
 eskel: 3, hjalmar: 3, zoltan: 2, letho: 0
};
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
  const configuredScale = Number(gameData.settings?.get("base_speed_scale"));
  this.speedScale = Number.isFinite(configuredScale) && configuredScale > 0
   ? configuredScale
   : (CONFIG.MOVEMENT?.BASE_SPEED_SCALE || 1.1);
  this.baseSpeed = this.moveSpeed * this.speedScale;
  this.cooldowns = new Map();
  this.buffs = new Map();
  this.isMeditating = false;
  this.meditateEndTime = 0;
  this.lastCombatTime = 0;
  this.transformedSprite = null;
  this.transformationExpiry = 0;
  this.transformationBonuses = null;
  this.activeStance = "mode_a";
  this.lastStanceToggle = 0;
  this.partyId = null;
  this.spawnProtectionUntil = 0;
  this.isDead = false;
  this.deathTime = 0;
  this.respawnAt = 0;
  this.inventory = [];
  this.lastMoveTime = Date.now();
  this.lastBudgetRefill = Date.now();
  this.moveBudget = this.baseSpeed * 1.2 + 96;
  this.movePacketCount = 0;
  this.skillPacketCount = 0;
  this.rateLimitResetTime = Date.now() + 1000;
  this.lastHeroSwitch = 0;
  this.isCombatLogging = false;
  this.lastActivityAt = Date.now();
  this.timers = new Set();
  this._floorEventCooldowns = new Map();
  this.combatLogTimer = null;
  if (!this.flags || typeof this.flags !== "object") {
   try {
    this.flags = typeof flags === "string" ? JSON.parse(flags || "{}") : (flags || {});
   } catch { this.flags = {}; }
  }
  const maxUnlocked = Number(this.flags.max_unlocked_level || 1);
  if (this.level < maxUnlocked) {
   this.level = maxUnlocked;
  }
  this.recalculateStats();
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
  let parsedFlags = {};
  try {
   parsedFlags = typeof charRow.flags === "string" ? JSON.parse(charRow.flags || "{}") : (charRow.flags || {});
  } catch { parsedFlags = {}; }
  this.flags = parsedFlags;
  const maxUnlocked = Number(this.flags.max_unlocked_level || 1);
  this.level = Math.max(Number(charRow.level || 1), maxUnlocked);
  this.exp = charRow.experience || 0;
  this.gold = charRow.gold !== undefined && charRow.gold !== null ? Number(charRow.gold) : this.gold;
  this.activeStance = "mode_a";
  this.recalculateStats();
  this.hp = charRow.current_hp !== undefined && charRow.current_hp !== null ? Number(charRow.current_hp) : this.maxHp;
  this.energy = charRow.current_energy !== undefined && charRow.current_energy !== null ? Number(charRow.current_energy) : this.maxEnergy;
  this.attackSpeedMs = this.hero.attackSpeedMs || 800;
  this.debuffResistance = this.hero.debuffResistance || 15;
  this.critResistance = this.hero.critResistance || 15;
  this.cooldowns.clear();
  this.buffs.clear();
  this.revertTransformation();
  this.lastHeroSwitch = Date.now();
  this.spawnProtectionUntil = Date.now() + 5000;
  this._goldPersistedValue = this.gold;
  this._lastSaved = this.getSaveSnapshot();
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
   "root", "stun", "freeze", "antiheal", "sleep", "paralyze", "confusion_slow"
  ];
  for (const k of DEBUFF_KEYS) {
   this.buffs.delete(k);
  }
 }
 hasAnyDebuff() {
  const DEBUFF_KEYS = [
   "slow", "bleed", "poison", "burn", "weaken", "vulnerability",
   "armor_shred", "magic_shred", "blind", "fear", "silence",
   "root", "stun", "freeze", "antiheal", "sleep", "paralyze", "confusion_slow", "necro_antiheal"
  ];
  return DEBUFF_KEYS.some((k) => this.buffs.has(k));
 }
 increaseSkillCooldowns(seconds = 3, doubleOneSkill = false) {
  const now = Date.now();
  const MAX_CD_MS = 45000;
  if (doubleOneSkill) {
   const slots = [2, 3, 4, 5, 6, 7, 8];
   const pick = String(slots[Math.floor(Math.random() * slots.length)]);
   const curEnd = this.cooldowns.get(pick) || now;
   const rem = Math.max(4000, curEnd - now);
   this.cooldowns.set(pick, now + Math.min(MAX_CD_MS, rem * 2));
   return;
  }
  const addMs = Math.max(1000, Math.round(seconds * 1000));
  for (let s = 2; s <= 8; s++) {
   const key = String(s);
   const curRem = Math.max(0, (this.cooldowns.get(key) || now) - now);
   this.cooldowns.set(key, now + Math.min(MAX_CD_MS, curRem + addMs));
  }
 }
 applyCC(effectType, durationMs = 2500) {
  if (this.buffs.has("cc_immune") || this.buffs.has("invulnerable") || this.buffs.has("aura_imunidade")) return false;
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
 getEquippedPassives() {
  const ids = new Set((this.inventory || []).filter((i) => Number(i.equipped) === 1).map((i) => String(i.item_id || "").toLowerCase()));
  return {
   shareExpDjinns: ids.has("amu_djinns"),
   dmgTakenMinus10: ids.has("amu_melitele"),
   cdMinus1s: ids.has("amu_freya"),
   critPlus10: ids.has("amu_grande_sol"),
   expPlus10: ids.has("amu_lebioda"),
   goldPlus10: ids.has("amu_kreve"),
   critTakenMinus10: ids.has("amu_coram_agh_tera"),
   critDmgPlus20NoHeal: ids.has("amu_moiras"),
   blocksHealItems: ids.has("amu_moiras"),
   dagonHitkill1Pct: ids.has("amu_dagon"),
   tlareg2PctHp: ids.has("sw_silver_tlareg"),
   pvpBonus: ids.has("sw_silver_moonblade") || ids.has("dag_florete_blaviken"),
   bossBonus: ids.has("sw_silver_ami") || ids.has("dag_florete_big_four"),
   fullHpBonus: ids.has("sw_silver_lamina_lunar") || ids.has("dag_adaga_salamandra"),
   aerondight: ids.has("sw_silver_aerondight"),
   bloodsword: ids.has("sw_steel_bloodsword"),
   iris: ids.has("sw_steel_iris"),
   solMaiorReflect: ids.has("arm_sol_maior"),
   ofieriZeroDmg5Pct: ids.has("arm_ofieri"),
   teshamDodgeHeal: ids.has("arm_tesham_mutna"),
   teshamCritHeal: ids.has("bot_tesham_mutna"),
   hasGauntlet: [...ids].some((id) => id.startsWith("gau_"))
  };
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
  let bonusCritChance = 0;
  let bonusCritDamage = 0;
  let bonusEvasion = 0;
  let bonusHpRegen = 0;
  let bonusEnergyRegen = 0;
  let bonusPhysRes = 0;
  let bonusElemRes = 0;
  let bonusExpPct = 0;
  let bonusInvSlots = 0;
  const isWeaponItem = (it) => {
   const slot = String(it?.equip_slot || "").toLowerCase();
   const t = String(it?.type || "").toLowerCase();
   return t === "weapon" || slot.includes("weapon") || slot.includes("arma") || slot.includes("sword") || slot.includes("espada");
  };
  for (const item of (this.inventory || [])) {
   if (item.equipped === 1 && item.stat_bonus) {
    try {
     const stats = typeof item.stat_bonus === "string" ? JSON.parse(item.stat_bonus) : item.stat_bonus;
     const isWeapon = isWeaponItem(item);
     const dur = Number(item.durability ?? 100);
     const brokenWeapon = isWeapon && dur <= 0;
     const upgLvl = Math.max(0, Math.min(10, Number(item.upgrade_level || 0)));
     const upgMult = 1 + upgLvl * 0.12;
     if (!brokenWeapon) {
      const rawAtk = Number(stats.attack || stats.atk || stats.physAtk || 0);
      const rawMag = Number(stats.magic_atk || stats.magicAtk || stats.matk || 0);
      if (rawAtk) bonusAtk += Math.round(rawAtk * upgMult);
      if (rawMag) bonusMagicAtk += Math.round(rawMag * upgMult);
     }
     if (stats.defense || stats.def) bonusDef += Math.round(Number(stats.defense || stats.def) * upgMult);
     if (stats.magic_def || stats.magicDef || stats.mdef) bonusMagicDef += Math.round(Number(stats.magic_def || stats.magicDef || stats.mdef) * upgMult);
     if (stats.hp) bonusHp += Math.round(Number(stats.hp) * upgMult);
     if (stats.energy) bonusEnergy += Math.round(Number(stats.energy) * upgMult);
     if (stats.speed) bonusSpeed += Number(stats.speed);
     if (stats.res_debuff || stats.debuff_resistance) bonusResDebuff += Number(stats.res_debuff || stats.debuff_resistance);
     if (stats.res_crit || stats.crit_resistance) bonusResCrit += Number(stats.res_crit || stats.crit_resistance);
     if (stats.crit_chance) bonusCritChance += Number(stats.crit_chance);
     if (stats.crit_damage) bonusCritDamage += Number(stats.crit_damage);
     if (stats.evasion) bonusEvasion += Number(stats.evasion);
     if (stats.hp_regen) bonusHpRegen += Number(stats.hp_regen);
     if (stats.energy_regen) bonusEnergyRegen += Number(stats.energy_regen);
     if (stats.phys_resistance) bonusPhysRes += Number(stats.phys_resistance);
     if (stats.elem_resistance) bonusElemRes += Number(stats.elem_resistance);
     if (stats.exp_boost) bonusExpPct += Number(stats.exp_boost);
     if (stats.inventory_slots) bonusInvSlots += Number(stats.inventory_slots);
    } catch (e) {}
   }
  }
  const passives = this.getEquippedPassives();
  if (passives.critPlus10) bonusCritChance += 10;
  if (passives.critDmgPlus20NoHeal) bonusCritDamage += 20;
  if (passives.critTakenMinus10) bonusResCrit += 10;
  if (passives.expPlus10) bonusExpPct += 10;
  const lodgeBuff = this.buffs.get("lodge_defense");
  const lodgeDefMult = lodgeBuff ? (1 + (Number(lodgeBuff.defPct || 25) / 100)) : 1;
  const nwBuff = this.buffs.get("nightwraith_kill_hp");
  const nwHpMult = nwBuff && nwBuff.stacks > 0 ? (1 + nwBuff.stacks * 0.10) : 1;
  const auraHpMult = this.buffs.has("aura_vitalidade") ? 1.50 : 1.0;
  const auraEnMult = this.buffs.has("aura_mana") ? 1.50 : 1.0;
  this.expBoostPct = Math.min(100, Math.max(0, bonusExpPct));
  this.maxInventorySlots = 60 + Math.min(40, Math.max(0, bonusInvSlots));
  const stanceMods = this.getStanceMods();
  const defMult = (Number(stanceMods.defMult) || 1) * lodgeDefMult;
  const speedMult = Number(stanceMods.speedMult) || 1;
  this.maxHp = Math.round((baseStats.hp + bonusHp) * nwHpMult * auraHpMult);
  this.hp = Math.min(this.hp || this.maxHp, this.maxHp);
  this.maxEnergy = Math.round((baseStats.energy + bonusEnergy) * auraEnMult);
  this.energy = Math.min(this.energy || this.maxEnergy, this.maxEnergy);
  this.attack = baseStats.physAtk + bonusAtk;
  this.defense = Math.round((baseStats.physDef + bonusDef) * defMult);
  this.physAtk = this.attack;
  this.magicAtk = baseStats.magicAtk + bonusMagicAtk;
  this.physDef = this.defense;
  this.magicDef = Math.round((baseStats.magicDef + bonusMagicDef) * defMult);
  this.debuffResistance = Math.min(90, Math.max(0, (baseStats.debuffResistance || 0) + bonusResDebuff));
  this.critDamageResistance = Math.min(90, Math.max(0, (baseStats.critDamageResistance || 0) + bonusResCrit));
  this.critResistance = this.critDamageResistance;
  this.critChance = Math.min(95, Math.max(1, (baseStats.critChance || 15) + bonusCritChance));
  this.critDamage = Math.min(350, Math.max(125, (baseStats.critDamage || 165) + bonusCritDamage));
  this.evasion = Math.min(65, Math.max(0, (baseStats.evasion || 8) + bonusEvasion + (lodgeBuff ? Number(lodgeBuff.evasionBonus || 15) : 0)));
  this.hpRegen = Math.max(1, (baseStats.hpRegen || 6) + bonusHpRegen);
  this.energyRegen = Math.max(2, (baseStats.energyRegen || 8) + bonusEnergyRegen);
  this.physResistance = Math.min(75, Math.max(0, (baseStats.physResistance || 10) + bonusPhysRes));
  this.elemResistance = Math.min(75, Math.max(0, (baseStats.elemResistance || 10) + bonusElemRes));
  this.moveSpeed = Math.round((baseStats.speed + bonusSpeed) * speedMult);
  this.baseSpeed = this.moveSpeed * this.speedScale;
 }
 update(dt) {
  const now = Date.now();
  if (now >= this.rateLimitResetTime) {
   this.movePacketCount = 0;
   this.skillPacketCount = 0;
   this.rateLimitResetTime = now + 1000;
  }
  if (this.isMoving && now - this.lastMoveTime > 250) {
   this.isMoving = false;
  }
  if (this.isMeditating) {
   if (now >= this.meditateEndTime) {
    this.hp = this.maxHp;
    this.energy = this.maxEnergy;
    this.isMeditating = false;
    PersistenceManager.savePlayer(this);
   }
   return;
  }
  for (const [key, buff] of this.buffs.entries()) {
   if (now >= buff.expiresAt) {
    if (key === "transformation" || key.startsWith("transform_")) {
     this.revertTransformation();
    }
    this.buffs.delete(key);
    continue;
   }
   if (!this.isDead && this.hp > 0 && (key === "poison" || key === "bleed" || key === "burn")) {
    if (!buff.nextTickAt) buff.nextTickAt = now + 1000;
    if (now >= buff.nextTickAt) {
     buff.nextTickAt = now + 1000;
     const resPct = Math.min(60, Math.max(0, Number(this.debuffResistance || 0)));
     const basePct = key === "burn" ? 0.025 : (key === "bleed" ? 0.022 : 0.02);
     const rawDmg = Math.max(4, Math.round(this.maxHp * basePct * (1 - resPct / 100)));
     const dotDmg = Math.min(Math.max(5, Math.round(this.maxHp * 0.08)), rawDmg);
     this.hp = Math.max(1, this.hp - dotDmg);
     this.lastCombatTime = now;
     if (this.gameEngine?.io) {
      this.gameEngine.io.to(this.mapId).emit("combat_event", {
      type: "player_dot",
      playerId: this.id,
      effect: key,
      damage: dotDmg,
      x: this.x,
      y: this.y
      });
      this.gameEngine.io.to(this.socketId).emit("self_stats", this.toSelfStats());
     }
    }
   }
  }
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
  if (this.energy < this.maxEnergy && !this.isDead) {
   const enMult = Number(this.buffs.get("energy_regen_mult")?.mult || 1);
   const enRate = Math.max(2, Number(this.energyRegen || 8) * enMult);
   this.energy = Math.min(this.maxEnergy, this.energy + enRate * dtSec);
  }
  if (this.hp > 0 && this.hp < this.maxHp && !this.isDead) {
   const hpMult = Number(this.buffs.get("hp_regen_mult")?.mult || 1);
   const aretuzaPen = this.buffs.has("aretuza_glass") ? 0.5 : 1.0;
   const hpRate = Math.max(1, Number(this.hpRegen || 6) * hpMult * aretuzaPen);
   const inCombat = (now - this.lastCombatTime) <= 5000;
   const effectiveHpRate = inCombat ? (hpRate * 0.35) : hpRate;
   this.hp = Math.min(this.maxHp, this.hp + effectiveHpRate * dtSec);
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
  if (this.buffs.has("sleep") || this.buffs.has("paralyze") || this.buffs.has("stun") || this.buffs.has("freeze")) {
   this.isMoving = false;
   return { valid: false, reason: "Paralisado ou adormecido." };
  }
  let speedMult = 1.0;
  if (this.buffs.has("speed_boost") || this.buffs.has("speed_buff")) {
   const spdSt = gameData.getStatusEffect?.("speed_boost");
   speedMult += spdSt?.speed_mult ? (Number(spdSt.speed_mult) - 1.0) : 0.38;
  }
  if (this.buffs.has("stealth")) {
   speedMult += 0.20;
  }
  if (this.buffs.has("slow") || this.buffs.has("confusion_slow")) {
   const slowSt = gameData.getStatusEffect?.("slow");
   speedMult -= slowSt?.speed_mult ? (1.0 - Number(slowSt.speed_mult)) : 0.45;
  }
  const liveScale = Number(gameData.settings?.get("base_speed_scale"));
  if (Number.isFinite(liveScale) && liveScale > 0 && liveScale !== this.speedScale) {
   this.speedScale = liveScale;
   this.baseSpeed = this.moveSpeed * this.speedScale;
  }
  const effectiveSpeed = this.baseSpeed * speedMult;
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
    let slidThisStep = false;
    if (Math.abs(stepX) > 0.001 && !mm.isBlocked(this.mapId, tryX, curY)) {
     curX = tryX;
     movedAny = true;
     slidThisStep = true;
    }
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
  this.moveBudget = Math.max(0, this.moveBudget - actualDist);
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
  if ((this.buffs.has("stun") || this.buffs.has("freeze") || this.buffs.has("sleep") || this.buffs.has("paralyze")) && skill.effect_type !== "cleanse_and_atk_buff" && skill.effect_type !== "cleanse_and_energy") {
   return { canCast: false, reason: "Você está incapacitado!" };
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
  let finalCd = Number(cooldownMs || 0);
  const passives = this.getEquippedPassives();
  if (passives.cdMinus1s) finalCd = Math.max(400, finalCd - 1000);
  const cdRed = this.buffs.get("cd_reduction");
  if (cdRed && cdRed.pct > 0) finalCd = Math.max(300, Math.round(finalCd * (1 - cdRed.pct / 100)));
  this.cooldowns.set(String(slotKey), Date.now() + finalCd);
 }
 takeDamage(amount, isMagic = false, options = {}) {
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
  const passives = this.getEquippedPassives();
  if (passives.ofieriZeroDmg5Pct && Math.random() < 0.05) {
   return { damageTaken: 0, absorbed: true, dodged: true, isDead: false };
  }
  const baseDodgePct = Math.max(0, Number(this.evasion ?? this.hero?.evasion ?? HERO_BASE_DODGE[String(this.heroId || "").toLowerCase()] ?? 0)) / 100;
  const dodgeChance = options.ignoreDodge
   ? 0
   : Math.min(0.65, baseDodgePct + (Number(stanceMods.dodgeChance) || 0) + (this.buffs.has("stealth") ? 0.35 : 0));
  if (dodgeChance > 0 && Math.random() < dodgeChance) {
   if (passives.teshamDodgeHeal) this.heal(Math.round(this.maxHp * 0.06));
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
  const dmgTypeRes = Math.min(75, Math.max(0, Number(isMagic ? (this.elemResistance || 0) : (this.physResistance || 0))));
  if (dmgTypeRes > 0) {
   netDamage = Math.max(1, Math.round(netDamage * (1 - dmgTypeRes / 100)));
  }
  if (options.isCrit) {
   const critResPct = Math.min(80, Math.max(0, Number(this.critDamageResistance ?? this.critResistance ?? 0)));
   if (critResPct > 0) {
    netDamage = Math.max(1, Math.round(netDamage * (1 - (critResPct / 100) * 0.45)));
   }
   if (passives.teshamCritHeal) this.heal(Math.round(this.maxHp * 0.08));
  }
  if (passives.dmgTakenMinus10) {
   netDamage = Math.max(1, Math.round(netDamage * 0.90));
  }
  if (passives.solMaiorReflect) {
   reflectedDamage += Math.max(3, Math.round(netDamage * 0.05));
  }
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
  const expBarTotal = this.getExpRequired(this.level);
  const lostExp = Math.min(currentExp, Math.floor(expBarTotal * 0.02));
  this.exp = Math.max(0, currentExp - lostExp);
  return lostExp;
 }
 respawn(spawnX, spawnY) {
  this.isDead = false;
  this.hp = this.maxHp;
  this.energy = this.maxEnergy;
  this.x = spawnX;
  this.y = spawnY;
  this.spawnProtectionUntil = Date.now() + 2000;
  this.buffs.clear();
  this.isMoving = false;
 }
 heal(amount) {
  if (this._gaunterNoHealUntil && Date.now() < this._gaunterNoHealUntil) return;
  if (this.buffs.has("necro_antiheal")) return;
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
 addExp(amount, { skipImmediateSave = false } = {}) {
  const expMult = 1 + (Math.max(0, Number(this.expBoostPct || 0)) / 100);
  const gain = Math.max(0, Math.round((Number(amount) || 0) * expMult));
  if (gain <= 0) return { leveledUp: false, newLevel: this.level };
  this.exp += gain;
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
  this.flags = this.flags || {};
  const prevMaxLvl = Number(this.flags.max_unlocked_level || 1);
  if (this.level > prevMaxLvl) {
   this.flags.max_unlocked_level = this.level;
   this.markDirty?.("flags");
  }
  this.markDirty?.("experience");
  this.markDirty?.("level");
  if (!skipImmediateSave) {
   PersistenceManager.savePlayer(this).catch?.(() => {});
  }
  return { leveledUp, newLevel: this.level };
 }
 getActiveAura() {
  const now = Date.now();
  const defs = [
   ["aura_vitalidade", "#22c55e"],
   ["aura_imunidade", "#3b82f6"],
   ["aura_mana", "#a855f7"],
   ["aura_necromancia", "#111111"]
  ];
  for (const [key, color] of defs) {
   const b = this.buffs.get(key);
   if (b && b.expiresAt > now) {
    return { type: key, color: b.color || color, expiresAt: b.expiresAt };
   }
  }
  return null;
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
   critDamageResistance: this.critDamageResistance ?? this.critResistance,
   critChance: this.critChance ?? 15,
   critDamage: this.critDamage ?? 165,
   evasion: this.evasion ?? 8,
   hpRegen: this.hpRegen ?? 6,
   energyRegen: this.energyRegen ?? 8,
   physResistance: this.physResistance ?? 10,
   elemResistance: this.elemResistance ?? 10,
   speed: Math.round(this.baseSpeed),
   partyId: this.partyId,
   activeStance: this.activeStance || "mode_a",
   isStealthed: this.buffs.has("stealth"),
   isMeditating: this.isMeditating,
   activeAura: this.getActiveAura(),
   spawnProtectionUntil: this.spawnProtectionUntil || 0
  };
 }
 toSelfStats() {
  const cooldownsObj = {};
  for (const [slot, time] of this.cooldowns.entries()) {
   cooldownsObj[slot] = Math.max(0, time - Date.now());
  }
  const DEBUFF_KEYS = new Set(["poison", "bleed", "burn", "stun", "slow", "root", "silence", "antiheal", "necro_antiheal", "charm_ally_attack"]);
  const BUFF_LABELS = {
   poison: { label: "Veneno", icon: "☠️" },
   bleed: { label: "Sangramento", icon: "🩸" },
   burn: { label: "Queimadura", icon: "🔥" },
   stun: { label: "Atordoado", icon: "💫" },
   slow: { label: "Lentidão", icon: "❄️" },
   shield: { label: "Escudo", icon: "🛡️" },
   cc_immune: { label: "Imune CC", icon: "⚡" },
   heal_over_time: { label: "Regeneração", icon: "💚" },
   stealth: { label: "Furtivo", icon: "👤" },
   reflect: { label: "Reflexão", icon: "🪞" },
   parry: { label: "Aparar", icon: "⚔️" }
  };
  const buffsArr = [];
  for (const [key, b] of this.buffs.entries()) {
   const meta = BUFF_LABELS[key] || { label: key, icon: DEBUFF_KEYS.has(key) ? "⚠️" : "✨" };
   buffsArr.push({
    key,
    name: meta.label,
    icon: meta.icon,
    isDebuff: DEBUFF_KEYS.has(key),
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
   flags: this.flags || {},
   buffs: buffsArr,
   activeDebuffs: buffsArr.filter((b) => b.isDebuff),
   cooldowns: cooldownsObj
  };
 }
}
```

```js
// FILE: src/game/Monster.js (L1-L1649)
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
  this.magicAtk = Number(this.template.magic_attack ?? this.template.magicAtk ?? Math.round(this.attack * 0.6)) || 15;
  this.magicDef = Number(this.template.magic_defense ?? this.template.magicDef ?? Math.round(this.defense * 0.8)) || 8;
  this.critResistance = Number(this.template.crit_resistance ?? this.template.critResistance ?? 5) || 0;
  this.debuffResistance = Number(this.template.debuff_resistance ?? this.template.debuffResistance ?? 5) || 0;
  const rawMoveSpeed = Number(this.template.move_speed || this.template.speed || 75);
  this.speed = Math.min(115, Math.max(45, Math.round(rawMoveSpeed * 0.85)));
  this.aggroRadius = this.template.aggro_radius || this.template.aggroRadius || 160;
  this.attackRange = this.template.attack_range || this.template.attackRange || 35;
  this.attackCooldown = this.template.attack_cooldown_ms || this.template.attackCooldown || 1400;
  this.exp = this.template.exp_reward || this.template.exp || 30;
  const roamPx = Math.max(0, Number(spawnOpts?.roamRadiusPx ?? spawnOpts?.roamRadius ?? 0) || 0);
  this.moveMode = spawnOpts?.moveMode || (roamPx > 0 ? "roam" : "stationary");
  this.roamRadius = this.moveMode === "roam" ? roamPx : 0;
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
  this.state = "IDLE";
  this.targetPlayerId = null;
  this.lastAttackTime = 0;
  this.respawnAt = 0;
  this.idleTimer = 1500 + Math.random() * 2500;
  this.isMoving = false;
  this.targetWanderX = spawnX;
  this.targetWanderY = spawnY;
  this._stuckTimer = 0;
  this._stuckCheckX = spawnX;
  this._stuckCheckY = spawnY;
  this.ccEffects = new Map();
  this.dotEffects = new Map();
  this.tauntedByPlayerId = null;
  this.buffs = new Map();
  this.damageContributors = new Map();
  this.leashRange = this.template.leash_range || this.template.leashRange || 450;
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
  this.combatStartTime = 0;
  this.magicHitStacks = 0;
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
    this.skillCooldowns.set(sk.key, now + Math.max(1500, Number(sk.cooldown) || 5000));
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
 moveWithSliding(dx, dy, step) {
  const dist = Math.hypot(dx, dy);
  if (dist < 0.001 || step <= 0) return 0;
  const mx = (dx / dist) * step;
  const my = (dy / dist) * step;
  const oldX = this.x;
  const oldY = this.y;
  const candX = this.x + mx;
  if (!this.isPositionBlocked(candX, this.y)) {
   this.x = candX;
  }
  const candY = this.y + my;
  if (!this.isPositionBlocked(this.x, candY)) {
   this.y = candY;
  }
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
   if (this.mapManager && this.isPositionBlocked(this.x, this.y)) {
    const free = this.mapManager.findNearestWalkable(this.mapId, this.x, this.y, 10);
    this.x = free.x;
    this.y = free.y;
   }
   if (this.state === "IDLE") {
    this.pickNewWanderTarget();
    this.idleTimer = 2500 + Math.random() * 2500;
   } else if (this.state === "RETURNING") {
    const freeSpawn = this.mapManager
     ? this.mapManager.findNearestWalkable(this.mapId, this.spawnX, this.spawnY, 10)
     : { x: this.spawnX, y: this.spawnY };
    this.x = freeSpawn.x;
    this.y = freeSpawn.y;
    this.state = "IDLE";
    this.isMoving = false;
   } else if (this.state === "CHASE") {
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
 update(dt, playersMap, onMonsterAttack, spatialCtx = null) {
  const now = Date.now();
  if (this.state === "DEAD") {
   if (now >= this.respawnAt) {
    this.respawn();
   }
   return;
  }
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
  if (this.specialBehaviors.regenPerSec && this.specialBehaviors.regenPerSec > 0 && this.hp < this.maxHp) {
   const antiHealMult = this.ccEffects.has("antiheal") ? 0.2 : 1.0;
   this.hp = Math.min(this.maxHp, this.hp + (this.specialBehaviors.regenPerSec * antiHealMult * dtSec));
  }
  if (this.forceFieldUntil && now < this.forceFieldUntil) {
   const antiHealMult = this.ccEffects.has("antiheal") ? 0.2 : 1.0;
   const regenPct = Number(this.forceFieldRegenPctPerSec || 1.8);
   this.hp = Math.min(this.maxHp, this.hp + ((this.maxHp * regenPct) / 100) * antiHealMult * dtSec);
  } else if (this.forceFieldUntil && now >= this.forceFieldUntil) {
   this.forceFieldUntil = 0;
   this.forceFieldBreakRemaining = 0;
  }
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
  if (this.ccEffects.has("taunt") && this.tauntedByPlayerId) {
   this.targetPlayerId = this.tauntedByPlayerId;
   if (this.state === "IDLE" || this.state === "RETURNING") {
    this.state = "CHASE";
   }
  }
  if (this.ccEffects.has("stun") || this.ccEffects.has("freeze")) {
   this.isMoving = false;
   return;
  }
  if (this.isAllyPet && this.ownerPlayerId) {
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
   let enemyTarget = null;
   let bestDist = 340;
   const monMap = spatialCtx?.engine?.monsters;
   if (monMap) {
    for (const m of monMap.values()) {
     if (!m || m.isAllyPet || m.state === "DEAD" || m.hp <= 0 || m.mapId !== this.mapId) continue;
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
     if (now - (this.lastAttackTime || 0) >= (this.attackCooldownMs || 1200)) {
      this.lastAttackTime = now;
      const petDmg = Math.max(12, Math.round(this.attack || 25));
      const res = enemyTarget.takeDamage?.(petDmg, owner, false, "physical", {});
      spatialCtx?.engine?.io?.to(this.mapId).emit("combat_hit", {
      targetId: enemyTarget.instanceId,
      damage: res?.damageTaken ?? petDmg,
      isCrit: false,
      isDead: Boolean(res?.isDead || enemyTarget.hp <= 0),
      x: enemyTarget.x,
      y: enemyTarget.y
      });
      if (enemyTarget.hp <= 0 && spatialCtx?.engine?.handleMonsterDeath) {
      spatialCtx.engine.handleMonsterDeath(enemyTarget, owner);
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
  let target = this.resolveTargetPlayer(playersMap);
  const targetInSafeZone = Boolean(!this.ownerPlayerId && target && this.mapManager?.isInSafeZone(this.mapId, target.x, target.y));
  if (!target || target.hp <= 0 || target.isDead || target.mapId !== this.mapId || targetInSafeZone) {
   if (this.targetPlayerId) {
    this.targetPlayerId = null;
    this.damageContributors.clear();
   }
   target = null;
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
     const aggroMap = spatialCtx?.aggroCountByPlayer;
     const curAggro = aggroMap
      ? (aggroMap.get(player.id) || 0)
      : this.countMonstersTargetingPlayer(player.id, spatialCtx?.engine?.monsters);
     if (!this.isBoss && curAggro >= 3) {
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
   if (!target && this.state !== "RETURNING" && this.state !== "IDLE" && this.state !== "DEAD") {
    this.targetPlayerId = null;
    this.damageContributors.clear();
    this.state = "RETURNING";
    this.isMoving = true;
   }
  }
  this.evaluateRules("onTimer", { playersMap, dtSec, engine: spatialCtx?.engine || this.gameEngine });
  if (target) {
   if (!this.combatStartTime) this.combatStartTime = now;
   if (!this.secretPhaseChecked && this.specialBehaviors.secretSkipToLastBarIfMapCleared && this.totalPhaseBars > 1) {
    this.secretPhaseChecked = true;
    const eng = spatialCtx?.engine || this.gameEngine;
    if (eng?.hasClearedMapMonsters?.(target, this.mapId)) {
     this.currentPhaseBar = this.totalPhaseBars;
     this.latestShout = { text: "O mapa foi purgado... Fase Final despertada!", time: now };
    }
   }
   if (this.specialBehaviors.regenIfNotKilledSec > 0 && (now - this.combatStartTime) >= this.specialBehaviors.regenIfNotKilledSec * 1000) {
    this.hp = this.maxHp;
    this.combatStartTime = now;
    this.latestShout = { text: "A pedra se recompõe por completo!", time: now };
   }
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
   if (this.specialBehaviors.pullFleeingTarget && now - this.lastPullTime >= 6000) {
    const dPull = Math.hypot(target.x - this.x, target.y - this.y);
    if (dPull > this.attackRange + 55 && dPull <= 320) {
     this.lastPullTime = now;
     this.executeActions([{ type: "pull" }], { player: target, playersMap, engine: spatialCtx?.engine || this.gameEngine });
    }
   }
   if (this.specialBehaviors.poisonCombustion && !this.poisonCombustionTriggered) {
    const pc = this.specialBehaviors.poisonCombustion;
    if ((this.hp / Math.max(1, this.maxHp)) * 100 <= pc.hpBelowPct) {
     this.poisonCombustionTriggered = true;
     this.poisonCombustionUntil = now + (pc.durationMs || 15000);
     this.latestShout = { text: "Combustão tóxica!", time: now };
    }
   }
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
  if (this.state === "CHASE" && target) {
   const dx = target.x - this.x;
   const dy = target.y - this.y;
   const dist = Math.hypot(dx, dy);
   const distFromSpawn = Math.hypot(this.x - this.spawnX, this.y - this.spawnY);
   const cfgLeash = Number(gameData.settings?.get("monster_max_leash_px"));
   const baseLeash = (Number.isFinite(cfgLeash) && cfgLeash >= 200)
    ? Math.max(cfgLeash, this.leashRange)
    : Math.max(650, this.leashRange * 1.5);
   const underRecentFire = (now - (this.lastDamageTime || 0)) < 8000;
   const maxLeashDist = underRecentFire ? (baseLeash + 320) : baseLeash;
   if (distFromSpawn > maxLeashDist) {
    this.targetPlayerId = null;
    this.damageContributors.clear();
    this.state = "RETURNING";
    this.isMoving = true;
    return;
   }
   if (Math.abs(dx) > Math.abs(dy)) {
    this.facing = dx > 0 ? "right" : "left";
   } else {
    this.facing = dy > 0 ? "down" : "up";
   }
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
     if (target && !target.isDead && typeof target.applyCC === "function") {
      const mCode = String(this.template?.code || this.code || "").toLowerCase();
      let debuffSpec = null;
      if (/afogador|rato|damadapeste|arachna|aracna|bruxaquatica|carnical|endriuga|harrisi/.test(mCode)) {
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
     }
    }
   } else if (!this.ccEffects.has("root")) {
    let currentSpeed = this.speed * 0.82;
    if (this.buffs.has("buff_speed")) currentSpeed *= 1.35;
    if (this.specialBehaviors.rushParalyzedTarget && (target.buffs?.has("paralyze") || target.buffs?.has("stun"))) {
     currentSpeed *= 1.85;
    }
    if (this.ccEffects.has("slow")) currentSpeed *= 0.5;
    const step = currentSpeed * dtSec;
    this.moveWithSliding(dx, dy, step);
    this.isMoving = true;
   } else {
    this.isMoving = false;
   }
  } else if (this.state === "RETURNING") {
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
    this.resetCombatState();
   } else {
    const step = this.speed * 0.9 * dtSec;
    this.moveWithSliding(dx, dy, step);
    this.isMoving = true;
    this.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up");
   }
  } else if (this.state === "IDLE") {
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
  this.checkAntiStuck(dt);
 }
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
  if (contextPlayer && contextPlayer.id) {
   engaged.add(contextPlayer.id);
   if (contextPlayer.partyId) partyIds.add(contextPlayer.partyId);
  }
  if (this.damageContributors && this.damageContributors.size > 0) {
   for (const pid of this.damageContributors.keys()) {
    if (!playersMap) {
     engaged.add(pid);
     continue;
    }
    const p = playersMap.get(pid);
    if (p && p.mapId === this.mapId && !p.isDead && p.hp > 0) {
     engaged.add(pid);
     if (p.partyId) partyIds.add(p.partyId);
    }
   }
  }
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
  const count = this.getActiveAttackersCount(attackerPlayer);
  if (count <= 1) return 1.0;
  const isBoss = Boolean(this.isBoss || this.template?.is_boss);
  if (isBoss) {
   if (count === 2) return 0.65;
   if (count === 3) return 0.50;
   return 0.38;
  }
  if (count === 2) return 0.72;
  if (count === 3) return 0.56;
  return 0.44;
 }
 getGroupDamageDealtMultiplier(targetPlayer = null) {
  const count = this.getActiveAttackersCount(targetPlayer);
  let mult = 1.0;
  if (count >= 2) {
   mult = 1 + Math.min(0.40, (count - 1) * 0.12);
  } else {
   const monLvl = Number(this.level || this.template?.level || 1);
   mult = monLvl >= 10 ? 1.15 : 1.0;
  }
  if (targetPlayer) {
   const monLvl = Number(this.level || this.template?.level || 1);
   const plyLvl = Number(targetPlayer.level || 1);
   if (monLvl > plyLvl) {
    const diff = Math.min(10, monLvl - plyLvl);
    mult *= (1 + diff * 0.05);
   }
  }
  return mult;
 }
 takeDamage(amount, attackerPlayer, isMagic = false, damageType = "physical", options = {}) {
  if (this.state === "DEAD" || this.hp <= 0 || this._deathHandled) {
   return { damageTaken: 0, isDead: false };
  }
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
  if (this.forceFieldUntil && Date.now() < this.forceFieldUntil) {
   const redPct = Math.min(95, Math.max(0, Number(this.forceFieldReductionPct || 80)));
   amount = Math.max(1, Math.round(amount * (1 - redPct / 100)));
   this.forceFieldBreakRemaining = Math.max(0, Number(this.forceFieldBreakRemaining || 0) - amount);
   if (this.forceFieldBreakRemaining <= 0) {
    this.forceFieldUntil = 0;
    this.latestShout = { text: "Campo de Força rompido! A regeneração foi interrompida!", time: Date.now() };
   }
  }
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
  if (!isMagic && !options.isDot) {
   if (this.specialBehaviors.physBlockChance > 0 && Math.random() * 100 < this.specialBehaviors.physBlockChance) {
    return { damageTaken: 0, blocked: true, isDead: false };
   }
   if (this.specialBehaviors.physDodgeChance > 0 && Math.random() * 100 < this.specialBehaviors.physDodgeChance) {
    return { damageTaken: 0, dodged: true, isDead: false };
   }
  }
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
  if (isMagic && this.specialBehaviors.magicDmgReductionPct > 0) {
   netDamage = Math.max(1, Math.round(netDamage * (1 - Math.min(95, this.specialBehaviors.magicDmgReductionPct) / 100)));
  }
  if (!options.isCrit && this.specialBehaviors.nonCritDmgMult > 0 && !options.isDot) {
   netDamage = Math.max(1, Math.round(netDamage * this.specialBehaviors.nonCritDmgMult));
  }
  if (this.ccEffects.has("vulnerability")) {
   netDamage = Math.round(netDamage * 1.30);
  }
  const groupResMult = this.getGroupDamageTakenMultiplier(attackerPlayer);
  if (groupResMult < 1) {
   netDamage = Math.max(1, Math.round(netDamage * groupResMult));
  }
  if (isMagic && this.specialBehaviors.magicHitStackAtkPct > 0 && !options.isDot) {
   this.magicHitStacks = Math.min(20, (this.magicHitStacks || 0) + 1);
  }
  if (options.isCrit && this.critCheckWindowEnd > Date.now()) {
   this.critCheckHitCrit = true;
  }
  if (attackerPlayer && !options.isDot && this.specialBehaviors.counterPoisonChance > 0 && Math.random() * 100 < this.specialBehaviors.counterPoisonChance) {
   attackerPlayer.applyCC?.("poison", 4000);
  }
  this.hp -= netDamage;
  this.lastDamageTime = Date.now();
  if (attackerPlayer) {
   const prev = this.damageContributors.get(attackerPlayer.id) || 0;
   this.damageContributors.set(attackerPlayer.id, prev + netDamage);
  }
  let reflectedDamage = 0;
  const reflectActive = this.totalPhaseBars <= 1 || this.currentPhaseBar === 1;
  if (reflectActive && this.specialBehaviors.reflectDamagePercent && this.specialBehaviors.reflectDamagePercent > 0 && attackerPlayer) {
   reflectedDamage = Math.round(netDamage * (this.specialBehaviors.reflectDamagePercent / 100));
   if (reflectedDamage > 0) {
    attackerPlayer.takeDamage(reflectedDamage);
   }
  }
  if (attackerPlayer && this.state !== "DEAD") {
   const wasIdle = this.state === "IDLE" || !this.targetPlayerId;
   const alreadyTargeting = this.targetPlayerId === attackerPlayer.id;
   const underCap = this.isBoss || alreadyTargeting || this.countMonstersTargetingPlayer(attackerPlayer.id) < 3;
   if (underCap) {
    if (!this.ccEffects.has("taunt") || !this.tauntedByPlayerId) {
     this.targetPlayerId = attackerPlayer.id;
    }
    this.state = "CHASE";
    if (!this.combatStartTime) this.combatStartTime = Date.now();
    if (wasIdle) this.onAcquireAggro(attackerPlayer, { engine: this.gameEngine });
   }
  }
  if (this.hp <= 0) {
   if (this.currentPhaseBar < this.totalPhaseBars) {
    this.currentPhaseBar += 1;
    this.hp = this.maxHp;
    this.latestShout = { text: `FASE ${this.currentPhaseBar} / ${this.totalPhaseBars}!`, time: Date.now() };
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
      if (p.mapId !== this.mapId || p.isDead || p.hp <= 0) continue;
      if (p.spawnProtectionUntil && now < p.spawnProtectionUntil) continue;
      if (this.mapManager?.isInSafeZone(p.mapId, p.x, p.y)) continue;
      if (!this.isPlayerEngagedInFight(p, playersMap)) continue;
      if (Math.hypot(p.x - this.x, p.y - this.y) <= rad) {
      p.takeDamage(dmg);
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
      const res = tgt.takeDamage(drainAmt, true);
      if (res.damageTaken > 0) {
      this.hp = Math.min(this.maxHp, this.hp + res.damageTaken);
      }
     }
     break;
    }
    case "summon": {
     const eng = context?.engine || this.gameEngine;
     if (eng?.spawnTemporarySummon) {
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
  const eng = ctx?.engine || this.gameEngine;
  if (!eng?.monsters) return;
  const aggroMap = ctx?.aggroCountByPlayer;
  let activeCount = aggroMap
   ? (aggroMap.get(targetPlayer.id) || 1)
   : (1 + this.countMonstersTargetingPlayer(targetPlayer.id, eng.monsters));
  if (activeCount >= 3) return;
  for (const other of eng.monsters.values()) {
   if (activeCount >= 3) break;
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
 resetCombatState() {
  this.ccEffects.clear();
  this.dotEffects.clear();
  this.tauntedByPlayerId = null;
  this.buffs.clear();
  this.damageContributors.clear();
  this.combatStartTime = 0;
  this.magicHitStacks = 0;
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
  this.activeSummonIds.clear();
 }
 respawn() {
  const angle = Math.random() * Math.PI * 2;
  const offset = 35 + Math.random() * 45;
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
   isBoss: this.isBoss,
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
   shout: (this.latestShout && (now - this.latestShout.time < 3500)) ? this.latestShout.text : null
  };
 }
}
```

```js
// FILE: src/game/rpgMakerCurves.js (L1-L147)
export function rpgMakerExpForLevel(level, expParams = {}) {
 const lvl = Math.max(1, Math.min(99, Math.floor(level)));
 if (lvl <= 1) return 0;
 const base = Number(expParams.base ?? expParams.baseValue ?? 30);
 const extra = Number(expParams.extra ?? expParams.extraValue ?? 20);
 const accA = Number(expParams.accA ?? expParams.accelA ?? 30);
 const accB = Number(expParams.accB ?? expParams.accelB ?? 30);
 let total = 0;
 for (let i = 1; i < lvl; i++) {
  let value;
  if (i === 1) {
   value = Math.max(150, Math.round(base * 4.5 + extra * 0.8));
  } else {
   value = Math.round(
    (base * Math.pow(i - 1, 0.9 + accA / 250) * i * (i + 1)) / (6 + extra * 0.1)
   );
   value += Math.round((value * (i - 1) * accB) / 2000);
   if (i <= 8) {
    const earlyFloor = Math.round(145 * Math.pow(i, 1.55));
    value = Math.max(value, earlyFloor);
   }
  }
  total += value;
 }
 return total;
}
export function rpgMakerNextLevelExp(level, expParams = {}) {
 const currentLvl = Math.max(1, Math.min(98, Math.floor(level)));
 const expNext = rpgMakerExpForLevel(currentLvl + 1, expParams);
 const expCurrent = rpgMakerExpForLevel(currentLvl, expParams);
 return Math.max(10, expNext - expCurrent);
}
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
 return Math.round(fallbackVal1 + (lvl - 1) * fallbackPerLevel);
}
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
```

```js
// FILE: src/game/WitcherItemEffects.js (L1-L628)
import { db } from "../db/client.js";
const OIL_MAP = {
 OIL_BEAST: { targetCat: "beast", bonusPct: 25, label: "Feras" },
 OIL_NECROPHAGE: { targetCat: "necrophage", bonusPct: 25, label: "Necrófagos" },
 ITEM_NECRO_OIL: { targetCat: "necrophage", bonusPct: 25, label: "Necrófagos" },
 OIL_OGROID: { targetCat: "ogroid", bonusPct: 25, label: "Ogroides" },
 OIL_HANGED_MAN: { targetCat: "humanoid", bonusPct: 25, label: "Humanoides" },
 OIL_RELICT: { targetCat: "relict", bonusPct: 25, label: "Relíquias" },
 OIL_CURSED: { targetCat: "cursed", bonusPct: 25, label: "Amaldiçoados" },
 OIL_DRACONID: { targetCat: "draconid", bonusPct: 25, label: "Draconídeos" },
 OIL_ELEMENTA: { targetCat: "elementa", bonusPct: 25, label: "Elementais / Construtos" },
 OIL_SPECTER: { targetCat: "specter", bonusPct: 25, label: "Espectros" },
 OIL_HYBRID: { targetCat: "hybrid", bonusPct: 25, label: "Híbridos" },
 OIL_INSECTOID: { targetCat: "insectoid", bonusPct: 25, label: "Insetóides" },
 OIL_VAMPIRE: { targetCat: "vampire", bonusPct: 25, label: "Vampiros" }
};
const BOMB_MAP = {
 BOMB_GRAPESHOT: { effect: "shrapnel_burst", radius: 150, dmgMult: 1.8, status: null, label: "Estilhaços" },
 BOMB_DIMERITIUM: { effect: "silence_aoe", radius: 160, dmgMult: 0.9, status: "silence", durationMs: 6000, label: "Dimerítio (Silêncio)" },
 BOMB_NORTHERN_WIND: { effect: "freeze_aoe", radius: 155, dmgMult: 1.2, status: "freeze", durationMs: 4000, label: "Vento do Norte (Congelar)" },
 BOMB_DANCING_STAR: { effect: "burn_aoe", radius: 155, dmgMult: 1.5, status: "burn", durationMs: 6000, label: "Estrela Dançante (Queimar)" },
 BOMB_DEVILS_PUFFBALL: { effect: "poison_cloud", radius: 165, dmgMult: 1.1, status: "poison", durationMs: 8000, label: "Fumaça do Diabo (Veneno)" },
 BOMB_MOON_DUST: { effect: "reveal_specters", radius: 170, dmgMult: 1.3, status: "revealed", durationMs: 10000, label: "Pó Lunar (Revelar Espectros)" },
 BOMB_SAMUM: { effect: "stun_aoe", radius: 150, dmgMult: 1.0, status: "stun", durationMs: 3500, label: "Samum (Atordoar)" },
 BOMB_DRAGONS_DREAM: { effect: "flammable_gas", radius: 165, dmgMult: 1.7, status: "burn", durationMs: 7000, label: "Sonho do Dragão (Gás Inflamável)" }
};
const DECOCT_MAP = {
 DECOCT_WATER_HAG: { key: "full_hp_buff", durationMs: 180000, bonusPct: 35, label: "Decocção de Bruxa Aquática (+35% dano com HP cheio)" },
 DECOCT_WYVERN: { key: "ramping_attack", durationMs: 180000, stacks: 0, maxStacks: 10, pctPerStack: 4, label: "Decocção de Serpe (+4% ATK por golpe)" },
 DECOCT_EKHIDNA: { key: "vigor_heal", durationMs: 180000, healPct: 8, label: "Decocção de Equidna (gastar vigor cura HP)" },
 DECOCT_EKIMMARA: { key: "lifesteal_buff", durationMs: 180000, pct: 12, label: "Decocção de Ekimmu (12% roubo de vida)" },
 DECOCT_GRIFFIN: { key: "stacking_armor", durationMs: 180000, stacks: 0, maxStacks: 15, defPerStack: 3, label: "Decocção de Grifo (+DEF ao sofrer dano)" },
 DECOCT_TROLL: { key: "continuous_regen", durationMs: 180000, hpPerSec: 18, label: "Decocção de Troll (regeneração contínua)" },
 DECOCT_ARCHGRIFFIN: { key: "archgriffin_strike", durationMs: 180000, bonusPct: 22, label: "Decocção de Arquigrifo (+22% dano em golpes pesados)" },
 DECOCT_ANCIENT_LESHEN: { key: "vigor_accelerator", durationMs: 180000, regenBonus: 12, label: "Decocção de Liche Ancião (+regen de vigor)" },
 DECOCT_FIEND: { key: "weight_defense_bonus", durationMs: 180000, defBonus: 18, label: "Decocção de Demônio (+18 DEF)" },
 DECOCT_WEREWOLF: { key: "infinite_sprint", durationMs: 180000, speedBonus: 28, label: "Decocção de Lobisomem (+velocidade e vigor)" },
 DECOCT_KATANKAN: { key: "streak_buff", durationMs: 180000, stacks: 0, maxStacks: 10, critPerStack: 5, label: "Decocção de Katakan (+crítico em sequência)" },
 DECOCT_EARTH_ELEMENTAL: { key: "unshakeable", durationMs: 180000, defBonus: 20, label: "Decocção de Elemental da Terra (inabalável +20 DEF)" }
};
const CANONICAL_TYPE_SYNONYMS = {
 beast: "beast", fera: "beast", feras: "beast", animal: "beast",
 necrophage: "necrophage", necrofago: "necrophage", "necrófago": "necrophage", "necrófagos": "necrophage", undead: "necrophage",
 specter: "specter", espectro: "specter", espectros: "specter", wraith: "specter",
 insectoid: "insectoid", insetoide: "insectoid", "insetóide": "insectoid", "insetóides": "insectoid",
 relict: "relict", reliquia: "relict", "relíquia": "relict", "relíquias": "relict",
 construct: "elementa", construto: "elementa", elementa: "elementa", elemental: "elementa", elementais: "elementa",
 vampire: "vampire", vampiro: "vampire", vampiros: "vampire",
 ogroid: "ogroid", ogroide: "ogroid", ogroides: "ogroid",
 hybrid: "hybrid", hibrido: "hybrid", "híbrido": "hybrid", "híbridos": "hybrid",
 cursed: "cursed", amaldicoado: "cursed", "amaldiçoado": "cursed", "amaldiçoados": "cursed",
 draconid: "draconid", draconideo: "draconid", "draconídeo": "draconid", "draconídeos": "draconid",
 humanoid: "humanoid", humanoide: "humanoid", humanoides: "humanoid"
};
function getMonsterCategory(monster) {
 const rawType = String(monster?.template?.type || monster?.type || "").trim().toLowerCase();
 if (rawType && CANONICAL_TYPE_SYNONYMS[rawType]) {
  return CANONICAL_TYPE_SYNONYMS[rawType];
 }
 const txt = `${rawType} ${monster?.template?.code || monster?.code || ""} ${monster?.template?.name || monster?.name || ""}`.toLowerCase();
 if (/lobo|wolf|urso|bear|javali|boar|cao|dog|ovelha|porco|vaca|rato/.test(txt)) return "beast";
 if (/afogador|drowner|ghoul|carni|necro|bruxa|hag|fetulho|rotfiend/.test(txt)) return "necrophage";
 if (/troll|ogro|nekker|cyclops/.test(txt)) return "ogroid";
 if (/bandido|bandit|guard|barao|human/.test(txt)) return "humanoid";
 if (/liche|leshen|fiend|demonio|chort|silvano/.test(txt)) return "relict";
 if (/lobisomem|werewolf|morkvarg|mald|barghest/.test(txt)) return "cursed";
 if (/cocatriz|cockatrice|wyvern|serpe|basilisk|dracon/.test(txt)) return "draconid";
 if (/golem|elemental|elementa|gargula|cerberus|nithral/.test(txt)) return "elementa";
 if (/apari|wraith|jenny|pesta|dama|espectro|ghost/.test(txt)) return "specter";
 if (/grifo|griffin|harpia|harpy|sereia|ekhidna/.test(txt)) return "hybrid";
 if (/endriuga|arachna|harrisi|aranha|inset/.test(txt)) return "insectoid";
 if (/ekimmu|sarasti|vamp|katakan|bruxa_vamp|dettlaff|regis/.test(txt)) return "vampire";
 return "beast";
}
function getKey(itemRow, itemDef) {
 const code = String(itemDef?.code || itemRow?.code || "").toUpperCase();
 if (code) return code;
 return String(itemDef?.id || itemRow?.item_id || "").toUpperCase();
}
export async function onUseItem(player, itemRow, itemDef, gameEngine, targetPos = null) {
 const key = getKey(itemRow, itemDef);
 const idLow = String(itemDef?.id || itemRow?.item_id || "").toLowerCase();
 const now = Date.now();
 const passives = player.getEquippedPassives ? player.getEquippedPassives() : {};
 if (key === "ELIXIR_ELFICO" || idLow === "elixir_elfico") {
  if (Math.random() < 0.45) {
   const expNeeded = Math.max(10, (player.getExpRequired?.(player.level) || 150) - Number(player.exp || 0));
   const res = player.addExp?.(expNeeded);
   return {
    used: true,
    message: `✨ Elixir Élfico funcionou! ${player.hero?.name || player.name} subiu para o Nível ${res?.newLevel || player.level}!`
   };
  }
  return { used: true, message: "💨 O Elixir Élfico se dissipou sem efeito desta vez (45% de chance)." };
 }
 if (key === "FOOD_PAO" || idLow === "food_pao") {
  if (passives.blocksHealItems) return { used: true, message: "⚠️ Amuleto das Moiras bloqueou a cura do Pão!" };
  const amt = Math.max(1, Math.round(player.maxHp * 0.10));
  player.heal(amt);
  return { used: true, message: `Você comeu Pão (+${amt} HP / 10%).` };
 }
 if (key === "FOOD_BAGUETE" || idLow === "food_baguete") {
  if (passives.blocksHealItems) return { used: true, message: "⚠️ Amuleto das Moiras bloqueou a cura da Baguete!" };
  const amt = Math.max(1, Math.round(player.maxHp * 0.20));
  player.heal(amt);
  return { used: true, message: `Você comeu Baguete (+${amt} HP / 20%).` };
 }
 if (key === "FOOD_CARNE" || idLow === "food_carne") {
  if (passives.blocksHealItems) return { used: true, message: "⚠️ Amuleto das Moiras bloqueou a cura da Carne!" };
  const amt = Math.max(1, Math.round(player.maxHp * 0.30));
  player.heal(amt);
  return { used: true, message: `Você comeu Carne (+${amt} HP / 30%).` };
 }
 if (key === "FOOD_VINHO" || idLow === "food_vinho") {
  const amt = Math.max(1, Math.round(player.maxEnergy * 0.10));
  player.energy = Math.min(player.maxEnergy, player.energy + amt);
  return { used: true, message: `Você bebeu Vinho (+${amt} Energia / 10%).` };
 }
 if (key === "FOOD_DESTILADO_ANAO" || idLow === "food_destilado_anao") {
  const amt = Math.max(1, Math.round(player.maxEnergy * 0.30));
  player.energy = Math.min(player.maxEnergy, player.energy + amt);
  return { used: true, message: `Você bebeu Destilado Anão (+${amt} Energia / 30%).` };
 }
 if (key === "POT_SWALLOW" || idLow === "pot_andorinha" || idLow === "item_swallow") {
  player.buffs.set("hp_regen_mult", { expiresAt: now + 20000, mult: 2.0 });
  return { used: true, message: "Poção Andorinha ativa! 2x regeneração de HP por 20s." };
 }
 if (key === "POT_THUNDERBOLT" || idLow === "pot_trovoada" || idLow === "item_thunderbolt") {
  player.buffs.set("random_dmg_boost", { expiresAt: now + 20000, minPct: 10, maxPct: 100 });
  return { used: true, message: "Poção Trovoada ativa! +10% a +100% de dano aleatório por golpe (20s)." };
 }
 if (key === "POT_CAT" || idLow === "pot_gato") {
  player.buffs.set("night_vision", { expiresAt: now + 20000 });
  player.buffs.set("drop_rate_boost", { expiresAt: now + 20000, bonusPct: 25 });
  return { used: true, message: "Poção do Gato ativa! +25% taxa de drop e visão noturna por 20s." };
 }
 if (key === "POT_TAWNY_OWL" || idLow === "pot_coruja_mato") {
  player.buffs.set("energy_regen_mult", { expiresAt: now + 20000, mult: 2.0 });
  return { used: true, message: "Coruja-do-Mato ativa! 2x regeneração de Energia por 20s." };
 }
 if (key === "POT_MARIBOR_FOREST" || idLow === "pot_bosque_maribor" || idLow === "item_energy_pot") {
  player.buffs.set("crit_chance_buff", { expiresAt: now + 20000, bonusPct: 15 });
  return { used: true, message: "Bosque de Maribor ativo! +15% chance de crítico por 20s." };
 }
 if (key === "POT_PETRIS_PHILTER" || idLow === "pot_filtro_petri") {
  for (const deb of ["burn", "poison", "slow", "bleed", "stun", "freeze", "silence", "root", "intoxication"]) {
   player.buffs.delete(deb);
  }
  return { used: true, message: "Filtro de Petri consumido! Todos os debuffs ativos foram removidos." };
 }
 if (key === "POT_BLACK_BLOOD" || idLow === "pot_sangue_preto") {
  player.buffs.set("lifesteal_buff", { expiresAt: now + 10000, pct: 50 });
  return { used: true, message: "Sangue Preto ativo! 50% de roubo de vida por 10s." };
 }
 if (key === "POT_DROWNER_PHEROMONES" || idLow === "pot_feromonios_afogador") {
  player.buffs.set("stealth", { expiresAt: now + 15000 });
  return { used: true, message: "Feromônios de Afogador ativos! Furtividade de aggro por 15s." };
 }
 if (key === "ESS_FREYA" || idLow === "ess_freya") {
  player.buffs.set("no_exp_loss", { expiresAt: now + 20000 });
  return { used: true, message: "Essência de Freya ativa! Sem perda de EXP ao morrer por 20s." };
 }
 if (key === "ESS_MELITELE" || idLow === "ess_melitele") {
  player.buffs.set("cd_reduction", { expiresAt: now + 20000, pct: 30 });
  return { used: true, message: "Essência de Melitele ativa! -30% tempo de recarga das skills por 20s." };
 }
 if (key === "ESS_DAMA_LAGO" || idLow === "ess_dama_lago") {
  player.buffs.set("hp_regen_mult", { expiresAt: now + 20000, mult: 2.0 });
  return { used: true, message: "Essência da Dama do Lago ativa! 2x regeneração de HP por 20s." };
 }
 if (key === "ESS_DAGON" || idLow === "ess_dagon") {
  player.buffs.set("random_dmg_boost", { expiresAt: now + 10000, minPct: 1, maxPct: 200 });
  return { used: true, message: "Essência do Dagon ativa! +1% a +200% de dano aleatório por golpe (10s)." };
 }
 if (key === "ESS_LEBIODA" || idLow === "ess_lebioda") {
  player.buffs.set("drop_rate_boost", { expiresAt: now + 20000, bonusPct: 35 });
  return { used: true, message: "Essência de Lebioda ativa! +35% taxa de drop por 20s." };
 }
 if (key === "DECOCT_EKIMMARA" || idLow === "elixir_ekimmu") {
  player.buffs.set("ekimmu_hit_cd", { expiresAt: now + 60000, energyOnHit: 12, cdReduceMs: 2000 });
  return { used: true, message: "Elixir de Ekimmu ativo! Acertar golpes restaura Energia e reduz CD em 2s (60s)." };
 }
 if (key === "DECOCT_WATER_HAG" || idLow === "elixir_bruxa_aquatica") {
  player.buffs.set("full_hp_buff", { expiresAt: now + 20000, bonusPct: 35 });
  return { used: true, message: "Elixir de Bruxa Aquática ativo! +35% dano com HP cheio por 20s." };
 }
 if (key === "DECOCT_EKHIDNA" || idLow === "elixir_ekhidna") {
  player.buffs.set("ekhidna_magic_crit", { expiresAt: now + 20000, critDmgBonus: 0.35 });
  return { used: true, message: "Elixir de Ekhidna ativo! +35% dano crítico em habilidades mágicas por 20s." };
 }
 if (key === "DECOCT_NIGHTWRAITH" || idLow === "elixir_aparicao_noturna") {
  player.buffs.set("nightwraith_kill_hp", { expiresAt: now + 60000, stacks: 0, maxStacks: 5 });
  return { used: true, message: "Elixir de Aparição Noturna ativo! +10% HP máximo por abate (60s)." };
 }
 if (key === "TONIC_ARETUZA" || idLow === "tonico_aretuza") {
  player.buffs.set("aretuza_glass", { expiresAt: now + 15000, dmgMult: 2.0, hpPenaltyPct: 35 });
  return { used: true, message: "Tônico de Aretuza ativo! 2x dano, mas reduz HP/regen por 15s." };
 }
 if (key === "TONIC_BAN_ARD" || idLow === "tonico_ban_ard") {
  player.buffs.set("range_boost", { expiresAt: now + 20000, bonusPx: 60 });
  return { used: true, message: "Tônico de Ban Ard ativo! +60px de alcance nas habilidades por 20s." };
 }
 if (key === "TONIC_LODGE" || idLow === "tonico_loja_feiticeiras") {
  player.buffs.set("lodge_defense", { expiresAt: now + 15000, defPct: 25, evasionBonus: 15 });
  player.recalculateStats?.();
  return { used: true, message: "Tônico da Loja das Feiticeiras ativo! +25% DEF/MDEF e +15% Esquiva por 15s." };
 }
 if (key === "TONIC_OXENFURT" || idLow === "tonico_oxenfurt") {
  player.buffs.set("drop_rate_boost", { expiresAt: now + 20000, bonusPct: 30 });
  return { used: true, message: "Tônico de Oxenfurt ativo! +30% taxa de drop por 20s." };
 }
 if (key === "TONIC_MORGRING" || idLow === "tonico_morgring") {
  player.buffs.set("cd_reduction", { expiresAt: now + 20000, pct: 25 });
  return { used: true, message: "Tônico de Morgring ativo! -25% tempo de recarga das skills por 20s." };
 }
 if (BOMB_MAP[key] || idLow.startsWith("bomb_")) {
  const tx = Number.isFinite(Number(targetPos?.x)) ? Number(targetPos.x) : player.x;
  const ty = Number.isFinite(Number(targetPos?.y)) ? Number(targetPos.y) : player.y;
  let hitCount = 0;
  const isNorthern = key === "BOMB_NORTHERN_WIND" || idLow === "bomb_ventos_norte";
  const isSamum = key === "BOMB_SAMUM" || idLow === "bomb_samum";
  const isDancing = key === "BOMB_DANCING_STAR" || idLow === "bomb_dragao_dancante";
  const isDimeritium = key === "BOMB_DIMERITIUM" || idLow === "bomb_dimeritio";
  const radiusPx = isNorthern ? 160 : (isSamum ? 96 : 288);
  if (gameEngine?.monsters) {
   for (const mon of gameEngine.monsters.values()) {
    if (mon.mapId !== player.mapId || mon.state === "DEAD") continue;
    if (mon.ownerPlayerId && mon.ownerPlayerId !== player.id) continue;
    const inArea = isSamum
     ? (Math.abs(mon.x - tx) <= radiusPx && Math.abs(mon.y - ty) <= radiusPx)
     : (Math.hypot(mon.x - tx, mon.y - ty) <= radiusPx);
    if (!inArea) continue;
    hitCount++;
    if (isNorthern) {
     const dmg = Math.max(10, Math.round((mon.maxHp || 300) * 0.03));
     const dmgRes = mon.takeDamage?.(dmg, player, true, "magic", {});
     if (Math.random() < 0.40) {
      mon.applyStatusEffect?.("freeze", 4000, 0) || mon.applyCC?.("freeze", 4000, { attacker: player });
     }
     gameEngine.io?.to(player.mapId).emit("combat_event", { type: "damage", attackerId: player.id, targetId: mon.instanceId, damage: dmgRes?.damageTaken ?? dmg, isCrit: false, x: mon.x, y: mon.y });
    } else if (isSamum) {
     const dx = mon.x - tx;
     const dy = mon.y - ty;
     const len = Math.hypot(dx, dy) || 1;
     mon.x += Math.round((dx / len) * 110);
     mon.y += Math.round((dy / len) * 110);
     mon.aggroTargetId = null;
     mon.state = "RETURN";
     mon.applyCC?.("stun", 1800, { attacker: player });
    } else if (isDancing) {
     const dmg = Math.max(25, Math.round((mon.maxHp || 300) * 0.10));
     const dmgRes = mon.takeDamage?.(dmg, player, true, "magic", { isFire: true });
     gameEngine.io?.to(player.mapId).emit("combat_event", { type: "damage", attackerId: player.id, targetId: mon.instanceId, damage: dmgRes?.damageTaken ?? dmg, isCrit: false, x: mon.x, y: mon.y });
    } else if (isDimeritium) {
     mon.cdDoubledUntil = now + 30000;
     mon.applyStatusEffect?.("silence", 6000, 0) || mon.applyCC?.("silence", 6000, { attacker: player });
    }
    if (mon.hp <= 0 && gameEngine.handleMonsterDeath) {
     gameEngine.handleMonsterDeath(mon, player);
    }
   }
  }
  gameEngine?.io?.to(player.mapId).emit("combat_event", {
   type: "bomb_explode",
   bombKey: key,
   x: tx,
   y: ty,
   radius: radiusPx,
   shape: isSamum ? "square" : "circle",
   casterId: player.id
  });
  const bName = itemDef?.name || itemRow?.name || "Bomba";
  return { used: true, message: `💣 ${bName} detonada! Atingiu ${hitCount} inimigo(s).` };
 }
 if (key === "POT_WHITE_RAFFARD") {
  if (passives.blocksHealItems) return { used: true, message: "⚠️ Amuleto das Moiras bloqueou a cura!" };
  const amt = Math.round(player.maxHp * 0.60);
  player.heal(amt);
  return { used: true, message: `Você bebeu Raffard Branco e recuperou ${amt} PV (60% HP)!` };
 }
 if (key === "POT_CLEARANCE") {
  player.cooldowns?.clear();
  return { used: true, message: "Poção da Limpeza consumida! Recargas redefinidas." };
 }
 if (DECOCT_MAP[key]) {
  const d = DECOCT_MAP[key];
  player.buffs.set(d.key, { ...d, expiresAt: now + d.durationMs });
  return { used: true, message: `${d.label} ativada por 3 minutos!` };
 }
 if (OIL_MAP[key]) {
  const o = OIL_MAP[key];
  player.buffs.set("blade_oil", { targetCat: o.targetCat, bonusPct: o.bonusPct, charges: 25, expiresAt: now + 300000 });
  return { used: true, message: `Óleo contra ${o.label} aplicado (+${o.bonusPct}% dano).` };
 }
 if (key.startsWith("ITEM_DO_GAUNTER_") || idLow.startsWith("item_do_gaunter_")) {
  let parsed = {};
  try { parsed = typeof itemDef?.stat_bonus === "string" ? JSON.parse(itemDef.stat_bonus) : (itemDef?.stat_bonus || {}); } catch {}
  const buffPool = ["haste", "power", "speed", "berserk", "arcane", "regen", "shield", "crit"];
  const riskPool = ["burn", "poison", "slow", "bleed"];
  const hash = Array.from(key).reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const buffType = parsed.buff || buffPool[hash % buffPool.length];
  const riskType = parsed.risk || riskPool[hash % riskPool.length];
  const buffMs = Number(parsed.durationMs || 45000);
  const riskMs = Number(parsed.riskDurationMs || 15000);
  player.buffs.set(`gaunter_${buffType}`, { expiresAt: now + buffMs, amount: Number(parsed.amount || 30) });
  player.buffs.set(riskType, { expiresAt: now + riskMs, dmgPerSec: Number(parsed.riskDmg || 8) });
  return {
   used: true,
   message: `🪞 Pacto de Gaunter ativado (${itemDef?.name || itemRow?.name}): bênção [${buffType}] por ${Math.round(buffMs / 1000)}s, preço [${riskType}] por ${Math.round(riskMs / 1000)}s!`
  };
 }
 if (key === "AMMO_BOLT_COMMON" || key === "AMMO_BOLT_EXPLOSIVE" || idLow.startsWith("ammo_bolt_")) {
  const isExp = key === "AMMO_BOLT_EXPLOSIVE" || idLow.includes("explosive");
  player._equippedBolt = isExp ? "explosive" : "common";
  return {
   used: true,
   consume: false,
   message: isExp
    ? "🏹 Virote Explosivo armado! Seus ataques..."
    : "🏹 Virote Comum armado para ataques à distância/besta (+15% dano, consome 1 virote por disparo)."
  };
 }
 if (key === "FRAG_ELFICO_GAUNTER" || idLow === "frag_elfico_gaunter") {
  return {
   used: true,
   consume: false,
   message: `🪞 O ${itemDef?.name || "Fragmento Élfico do Gaunter O'Dimm"} vibra com ecos do Senhor Espelho... Leve-o a Gaunter O'Dimm em Pomar Branco para seus pactos e desejos ancestrais.`
  };
 }
 if (key.startsWith("RECIPE_SUPERIOR_") || idLow.startsWith("recipe_superior_")) {
  player.flags = player.flags || {};
  const learned = Array.isArray(player.flags.learned_recipes) ? player.flags.learned_recipes : [];
  if (learned.includes(key)) {
   return { used: true, consume: false, message: `📜 Você já domina a ${itemDef?.name || itemRow?.name}!` };
  }
  const qty = Number(itemRow?.quantity || 1);
  if (qty < 3) {
   return {
    used: true,
    consume: false,
    message: `📜 ${itemDef?.name || itemRow?.name}: você possui ${qty}/3 unidades. Junte 3 unidades para desbloquear a receita superior permanentemente!`
   };
  }
  learned.push(key);
  player.flags.learned_recipes = learned;
  player.markDirty?.("flags");
  db.execute({ sql: "UPDATE characters SET flags = ? WHERE id = ?", args: [JSON.stringify(player.flags), player.id] }).catch(() => {});
  return {
   used: true,
   consume: true,
   consumeQty: 3,
   message: `✨ Receita desbloqueada permanentemente: ${itemDef?.name || itemRow?.name}! (3 unidades consumidas)`
  };
 }
 if (key.startsWith("FRAG_ENERGY_") || idLow.startsWith("frag_energy_")) {
  const qty = Number(itemRow?.quantity || 1);
  if (qty < 10) {
   return {
    used: true,
    consume: false,
    message: `⚡ ${itemDef?.name || itemRow?.name}: você possui ${qty}/10 unidades. Reúna 10 unidades para transmutar e ascender seu poder!`
   };
  }
  player.flags = player.flags || {};
  player.flags.energy_ascensions = Number(player.flags.energy_ascensions || 0) + 1;
  player.attack = Number(player.attack || 10) + 2;
  player.exp = Number(player.exp || 0) + 250;
  player.markDirty?.("flags");
  db.execute({ sql: "UPDATE characters SET flags = ?, experience = experience + 250 WHERE id = ?", args: [JSON.stringify(player.flags), player.id] }).catch(() => {});
  return {
   used: true,
   consume: true,
   consumeQty: 10,
   message: `⚡ Transmutação concluída! 10x ${itemDef?.name || itemRow?.name} convertidos em +250 EXP e +2 Poder de Ascensão permanente!`
  };
 }
 if (itemDef?.type === "material" || itemRow?.type === "material" || itemDef?.type === "quest" || itemRow?.type === "quest") {
  const nm = itemDef?.name || itemRow?.name || key;
  const nLow = nm.toLowerCase();
  let station = "Bancada de Alquimia (Poções, Óleos e Bombas)";
  let icon = "⚗️";
  if (/min[eé]rio|lingote|placa|ferro|prata|a[cç]o|dimer|oricalco|meteorito|couro|madeira|linho|pele/.test(nLow)) {
   station = "Forja / Artesanato (Éibhear Hattori — Armas e Armaduras)";
   icon = "⚒️";
  } else if (/mutag|ess[eê]ncia/.test(nLow)) {
   station = "Alquimia Avançada & Transmutação de Mutagênicos";
   icon = "🧬";
  } else if (itemDef?.type === "quest" || itemRow?.type === "quest") {
   station = "Item de Missão / Troca Especial em Pomar Branco";
   icon = "📜";
  }
  return {
   used: true,
   consume: false,
   message: `${icon} [${station}] ${nm} — ${itemDef?.description || "Material pronto para uso na estação correspondente."}`
  };
 }
 return { used: false, message: "" };
}
export function onDealDamage(player, monster, baseDamage, skill = null) {
 if (!player || !player.buffs) return baseDamage;
 const now = Date.now();
 let dmg = Number(baseDamage || 0);
 let mult = 1.0;
 const oil = player.buffs.get("blade_oil");
 if (oil && oil.expiresAt > now && oil.charges > 0) {
  const monCat = getMonsterCategory(monster);
  if (monCat === oil.targetCat) {
   mult += (oil.bonusPct || 25) / 100;
   oil.charges -= 1;
   if (oil.charges <= 0) player.buffs.delete("blade_oil");
  }
 }
 const atkB = player.buffs.get("atk_buff");
 if (atkB && atkB.expiresAt > now) mult += (atkB.bonusPct || 25) / 100;
 const adrB = player.buffs.get("adrenaline_burst");
 if (adrB && adrB.expiresAt > now) mult += (adrB.bonusPct || 15) / 100;
 const signB = player.buffs.get("sign_intensity_buff");
 if (signB && signB.expiresAt > now && skill && Number(skill.slot || 1) > 1) {
  mult += (signB.bonusPct || 25) / 100;
 }
 const fullHp = player.buffs.get("full_hp_buff");
 if (fullHp && fullHp.expiresAt > now && player.hp >= player.maxHp * 0.98) {
  mult += (fullHp.bonusPct || 35) / 100;
 }
 const ramp = player.buffs.get("ramping_attack");
 if (ramp && ramp.expiresAt > now) {
  ramp.stacks = Math.min(ramp.maxStacks || 10, (ramp.stacks || 0) + 1);
  mult += (ramp.stacks * (ramp.pctPerStack || 4)) / 100;
 }
 const arch = player.buffs.get("archgriffin_strike");
 if (arch && arch.expiresAt > now && skill && Number(skill.slot || 1) > 1) {
  mult += (arch.bonusPct || 22) / 100;
 }
 const gPow = player.buffs.get("gaunter_power") || player.buffs.get("gaunter_berserk") || player.buffs.get("gaunter_arcane");
 if (gPow && gPow.expiresAt > now) mult += 0.30;
 const gCrit = player.buffs.get("gaunter_crit");
 if (gCrit && gCrit.expiresAt > now && Math.random() < 0.35) mult *= 1.5;
 const isRanged = Boolean(player.heroId === "lambert" || skill?.effect_type === "projectile" || Number(skill?.range || 0) >= 150);
 if (isRanged && player._equippedBolt && Array.isArray(player.inventory)) {
  const targetCode = player._equippedBolt === "explosive" ? "AMMO_BOLT_EXPLOSIVE" : "AMMO_BOLT_COMMON";
  const boltRow = player.inventory.find((it) => String(it.code || "").toUpperCase() === targetCode && Number(it.quantity || 0) > 0);
  if (boltRow) {
   boltRow.quantity = Math.max(0, Number(boltRow.quantity) - 1);
   if (boltRow.quantity > 0) {
    db.execute({ sql: "UPDATE inventory SET quantity = quantity - 1 WHERE id = ?", args: [boltRow.id] }).catch(() => {});
   } else {
    db.execute({ sql: "DELETE FROM inventory WHERE id = ?", args: [boltRow.id] }).catch(() => {});
    player.inventory = player.inventory.filter((it) => it.id !== boltRow.id);
   }
   if (player._equippedBolt === "explosive") {
    mult += 0.35;
    monster?.applyStatusEffect?.("burn", 4000, Math.max(6, Math.round(dmg * 0.2)));
   } else {
    mult += 0.15;
   }
  }
 }
 dmg = Math.max(1, Math.round(dmg * mult));
 const ls = player.buffs.get("lifesteal_buff");
 if (ls && ls.expiresAt > now) {
  player.heal(Math.max(1, Math.round(dmg * ((ls.pct || 12) / 100))));
 }
 const vh = player.buffs.get("vigor_heal");
 if (vh && vh.expiresAt > now && skill && Number(skill.energy_cost || 0) > 0) {
  player.heal(Math.max(5, Math.round(player.maxHp * ((vh.healPct || 8) / 100))));
 }
 return dmg;
}
export function onTakeDamage(player, monster, incomingDamage) {
 if (!player || !player.buffs) return incomingDamage;
 const now = Date.now();
 let dmg = Number(incomingDamage || 0);
 const blizz = player.buffs.get("reflex_boost");
 if (blizz && blizz.expiresAt > now && Math.random() < ((blizz.dodgePct || 22) / 100)) {
  return 0;
 }
 const grif = player.buffs.get("stacking_armor");
 if (grif && grif.expiresAt > now) {
  grif.stacks = Math.min(grif.maxStacks || 15, (grif.stacks || 0) + 1);
  dmg = Math.max(1, dmg - grif.stacks * (grif.defPerStack || 3));
 }
 const wDef = player.buffs.get("weight_defense_bonus") || player.buffs.get("unshakeable");
 if (wDef && wDef.expiresAt > now) {
  dmg = Math.max(1, dmg - (wDef.defBonus || 18));
 }
 const gShield = player.buffs.get("gaunter_shield");
 if (gShield && gShield.expiresAt > now) {
  dmg = Math.max(1, Math.round(dmg * 0.7));
 }
 const bb = player.buffs.get("retaliation_damage");
 if (bb && bb.expiresAt > now && monster && monster.state !== "DEAD") {
  const cat = getMonsterCategory(monster);
  if (cat === "vampire" || cat === "necrophage") {
   const refl = Math.max(5, Math.round(dmg * ((bb.pct || 40) / 100)));
   monster.takeDamage?.(refl, player);
  }
 }
 const go = player.buffs.get("poison_heal_convert");
 if (go && go.expiresAt > now && /venen|poison|arachna|harrisi|endriuga/i.test(`${monster?.code || ""} ${monster?.name || ""}`)) {
  player.heal(Math.max(5, Math.round(dmg * 0.6)));
  return 0;
 }
 return dmg;
}
export function onKill(player, _monster) {
 if (!player || !player.buffs) return;
 const now = Date.now();
 const blizz = player.buffs.get("reflex_boost");
 if (blizz && blizz.expiresAt > now) {
  blizz.expiresAt = Math.min(now + 60000, blizz.expiresAt + 5000);
 }
 const streak = player.buffs.get("streak_buff");
 if (streak && streak.expiresAt > now) {
  streak.stacks = Math.min(streak.maxStacks || 10, (streak.stacks || 0) + 1);
 }
}
export function onTick(player, dtSec) {
 if (!player || !player.buffs || player.isDead || player.hp <= 0) return;
 const now = Date.now();
 const regen = player.buffs.get("continuous_regen");
 if (regen && regen.expiresAt > now) {
  player.heal((regen.hpPerSec || 18) * dtSec);
 }
 const gRegen = player.buffs.get("gaunter_regen");
 if (gRegen && gRegen.expiresAt > now) {
  player.heal(22 * dtSec);
 }
 const eRegen = player.buffs.get("energy_regen_boost") || player.buffs.get("vigor_accelerator");
 if (eRegen && eRegen.expiresAt > now) {
  player.energy = Math.min(player.maxEnergy, player.energy + (eRegen.energyPerSec || eRegen.regenBonus || 12) * dtSec);
 }
 const sprint = player.buffs.get("infinite_sprint");
 if (sprint && sprint.expiresAt > now) {
  player.energy = Math.min(player.maxEnergy, player.energy + 8 * dtSec);
 }
 const goldenOriole = player.buffs.get("poison_heal_convert");
 for (const dotKey of ["burn", "poison", "bleed"]) {
  const d = player.buffs.get(dotKey);
  if (d && d.expiresAt > now) {
   const tickAmt = (d.dmgPerSec || 8) * dtSec;
   if (dotKey === "poison" && goldenOriole && goldenOriole.expiresAt > now) {
    player.heal(tickAmt);
   } else {
    player.hp = Math.max(1, player.hp - tickAmt);
   }
  }
 }
}
export default { onUseItem, onDealDamage, onTakeDamage, onKill, onTick };
```

```js
// FILE: src/security/formulaParser.js (L1-L266)
const ALLOWED_VARS = new Set([
 "a.atk", "a.mat", "a.level", "a.hp", "a.maxHp", "a.def", "a.mdf", "a.mdef",
 "b.def", "b.mdf", "b.mdef", "b.level", "b.hp", "b.maxHp", "b.atk", "b.mat"
]);
const ALLOWED_FUNCS = {
 max: { minArgs: 2, maxArgs: 4, fn: (...args) => Math.max(...args) },
 min: { minArgs: 2, maxArgs: 4, fn: (...args) => Math.min(...args) },
 floor: { minArgs: 1, maxArgs: 1, fn: (x) => Math.floor(x) },
 round: { minArgs: 1, maxArgs: 1, fn: (x) => Math.round(x) },
 random: { minArgs: 0, maxArgs: 0, fn: () => Math.random() }
};
const MAX_FORMULA_LENGTH = 200;
const MAX_TOKENS = 80;
const MAX_DEPTH = 12;
function tokenize(expr) {
 if (typeof expr !== "string") throw new Error("Fórmula deve ser texto.");
 const trimmed = expr.trim();
 if (!trimmed) throw new Error("Fórmula vazia.");
 if (trimmed.length > MAX_FORMULA_LENGTH) {
  throw new Error(`Fórmula excede o limite de ${MAX_FORMULA_LENGTH} caracteres.`);
 }
 const tokens = [];
 let i = 0;
 while (i < trimmed.length) {
  const ch = trimmed[i];
  if (/\s/.test(ch)) {
   i++;
   continue;
  }
  if (/[0-9.]/.test(ch)) {
   let numStr = "";
   let dotCount = 0;
   while (i < trimmed.length && /[0-9.]/.test(trimmed[i])) {
    if (trimmed[i] === ".") dotCount++;
    if (dotCount > 1) throw new Error("Número decimal inválido na fórmula.");
    numStr += trimmed[i++];
   }
   const val = Number(numStr);
   if (!Number.isFinite(val)) throw new Error(`Número inválido: ${numStr}`);
   tokens.push({ type: "NUM", value: val });
   continue;
  }
  if (/[a-zA-Z]/.test(ch)) {
   let ident = "";
   while (i < trimmed.length && /[a-zA-Z0-9._]/.test(trimmed[i])) {
    ident += trimmed[i++];
   }
   if (ALLOWED_VARS.has(ident)) {
    tokens.push({ type: "VAR", value: ident });
   } else if (Object.prototype.hasOwnProperty.call(ALLOWED_FUNCS, ident)) {
    tokens.push({ type: "FUNC", value: ident });
   } else {
    throw new Error(`Identificador não permitido na fórmula: '${ident}'.`);
   }
   continue;
  }
  if ("+-*/(),".includes(ch)) {
   tokens.push({ type: ch, value: ch });
   i++;
   continue;
  }
  throw new Error(`Caractere não permitido na fórmula: '${ch}'.`);
 }
 if (tokens.length === 0) throw new Error("Fórmula vazia.");
 if (tokens.length > MAX_TOKENS) throw new Error("Fórmula muito complexa.");
 return tokens;
}
function parseTokens(tokens) {
 let pos = 0;
 function peek() {
  return tokens[pos] || null;
 }
 function consume(expectedType = null) {
  const t = tokens[pos];
  if (!t) throw new Error("Fim inesperado da fórmula.");
  if (expectedType && t.type !== expectedType) {
   throw new Error(`Esperado '${expectedType}', encontrado '${t.value}'.`);
  }
  pos++;
  return t;
 }
 function parseExpression(depth) {
  if (depth > MAX_DEPTH) throw new Error("Profundidade máxima de parênteses excedida.");
  let node = parseTerm(depth);
  while (peek() && (peek().type === "+" || peek().type === "-")) {
   const op = consume().type;
   const right = parseTerm(depth);
   node = { kind: "BIN", op, left: node, right };
  }
  return node;
 }
 function parseTerm(depth) {
  let node = parseUnary(depth);
  while (peek() && (peek().type === "*" || peek().type === "/")) {
   const op = consume().type;
   const right = parseUnary(depth);
   node = { kind: "BIN", op, left: node, right };
  }
  return node;
 }
 function parseUnary(depth) {
  if (peek() && (peek().type === "+" || peek().type === "-")) {
   const op = consume().type;
   const operand = parseUnary(depth + 1);
   return { kind: "UNARY", op, operand };
  }
  return parsePrimary(depth);
 }
 function parsePrimary(depth) {
  const t = peek();
  if (!t) throw new Error("Expressão incompleta na fórmula.");
  if (t.type === "NUM") {
   consume("NUM");
   return { kind: "NUM", value: t.value };
  }
  if (t.type === "VAR") {
   consume("VAR");
   return { kind: "VAR", name: t.value };
  }
  if (t.type === "FUNC") {
   const fnName = consume("FUNC").value;
   const spec = ALLOWED_FUNCS[fnName];
   consume("(");
   const args = [];
   if (peek() && peek().type !== ")") {
    args.push(parseExpression(depth + 1));
    while (peek() && peek().type === ",") {
     consume(",");
     args.push(parseExpression(depth + 1));
    }
   }
   consume(")");
   if (args.length < spec.minArgs || args.length > spec.maxArgs) {
    throw new Error(`Função '${fnName}' requer entre ${spec.minArgs} e ${spec.maxArgs} argumentos.`);
   }
   return { kind: "CALL", name: fnName, args };
  }
  if (t.type === "(") {
   consume("(");
   const inner = parseExpression(depth + 1);
   consume(")");
   return inner;
  }
  throw new Error(`Token inesperado na fórmula: '${t.value}'.`);
 }
 const ast = parseExpression(0);
 if (pos !== tokens.length) {
  throw new Error(`Token extra inesperado na fórmula: '${tokens[pos].value}'.`);
 }
 return ast;
}
function evalAst(node, vars) {
 switch (node.kind) {
  case "NUM":
   return node.value;
  case "VAR":
   return Number(vars[node.name] ?? 0);
  case "UNARY": {
   const v = evalAst(node.operand, vars);
   return node.op === "-" ? -v : v;
  }
  case "BIN": {
   const l = evalAst(node.left, vars);
   const r = evalAst(node.right, vars);
   if (node.op === "+") return l + r;
   if (node.op === "-") return l - r;
   if (node.op === "*") return l * r;
   if (node.op === "/") return r === 0 ? 0 : l / r;
   throw new Error(`Operador inválido: ${node.op}`);
  }
  case "CALL": {
   const spec = ALLOWED_FUNCS[node.name];
   const evaluated = node.args.map((arg) => evalAst(arg, vars));
   return spec.fn(...evaluated);
  }
  default:
   throw new Error("Nó AST inválido.");
 }
}
export function validateSkillFormula(formula) {
 if (formula === null || formula === undefined) return { valid: true, normalized: null };
 if (typeof formula !== "string") return { valid: false, error: "Fórmula deve ser texto." };
 const trimmed = formula.trim();
 if (!trimmed || trimmed === "0") return { valid: true, normalized: trimmed || null };
 try {
  const tokens = tokenize(trimmed);
  parseTokens(tokens);
  return { valid: true, normalized: trimmed };
 } catch (err) {
  return { valid: false, error: err.message };
 }
}
export function evaluateSafeFormula(formula, attacker, defender) {
 const tokens = tokenize(formula);
 const ast = parseTokens(tokens);
 const atk = Number(attacker?.physAtk || attacker?.attack || 10);
 const mat = Number(attacker?.magicAtk || Math.round(atk * 0.85));
 const def = Number(defender?.physDef || defender?.defense || defender?.def || 0);
 const mdf = Number(defender?.magicDefense || defender?.magicDef || Math.round(def * 0.75));
 const vars = {
  "a.atk": atk,
  "a.mat": mat,
  "a.level": Number(attacker?.level || 1),
  "a.hp": Number(attacker?.hp || 0),
  "a.maxHp": Number(attacker?.maxHp || 100),
  "a.def": Number(attacker?.physDef || attacker?.defense || 0),
  "a.mdf": Number(attacker?.magicDef || 0),
  "a.mdef": Number(attacker?.magicDef || 0),
  "b.def": def,
  "b.mdf": mdf,
  "b.mdef": mdf,
  "b.level": Number(defender?.level || 1),
  "b.hp": Number(defender?.hp || 0),
  "b.maxHp": Number(defender?.maxHp || 100),
  "b.atk": Number(defender?.attack || defender?.attack_power || 10),
  "b.mat": Number(defender?.magicAtk || 10)
 };
 const val = evalAst(ast, vars);
 if (!Number.isFinite(val)) return 0;
 return Math.max(0, Math.round(val));
}
```