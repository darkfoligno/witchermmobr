import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CombatSystem } from "./CombatSystem.js";
import { resolveSafeSpawn } from "./spawnUtils.js";
import { ArenaManager } from "./ArenaManager.js";
import { DrakkarLobbyManager } from "./DrakkarLobbyManager.js";
import { LootSystem } from "./LootSystem.js";
import { MapManager } from "./MapManager.js";
import { GatheringSystem } from "./GatheringSystem.js";
import { Monster } from "./Monster.js";
import { SpatialHash } from "./SpatialHash.js";
import { gameData } from "./GameData.js";
import { pickRandomConjunctionBossMetadata, formatConjunctionScrollDisplayName } from "./conjunctionScrollUtils.js";
import { PersistenceManager } from "../db/persistence.js";
import { EXCLUDED_BESTIARY_CODES, getEligibleCap15BestiaryCodes } from "../data/bestiaryLore.js";
import { withPlayerLock } from "./playerLock.js";
import { CONFIG } from "../config/config.js";
import { db } from "../db/client.js";
import WitcherItemEffects from "./WitcherItemEffects.js";
import { evaluateSafeFormula } from "../security/formulaParser.js";
import { performance } from "perf_hooks";
import { syncCharacterProgression } from "./progressionSync.js";

export class GameEngine {
  constructor(io) {
    this.io = io;
    this.players = new Map();  // socketId -> Player
    this.playersById = new Map(); // playerId -> Player
    this.monsters = new Map(); // instanceId -> Monster
    this.parties = new Map();  // partyId -> { id, leaderId, members: Set of playerIds }
    this.partyReconnectTimers = new Map(); // playerId -> { partyId, timer }

    this.combat = new CombatSystem(this);
    this.arenaManager = new ArenaManager(this);
    this.drakkarLobby = new DrakkarLobbyManager(this);
    this.loot = new LootSystem(this);
    this.mapManager = new MapManager(this);
    this.gatheringSystem = new GatheringSystem(this);

    this.tickInterval = null;
    this.autoSaveInterval = null;
    this.marketJobInterval = null;
    this.bossJobInterval = null;
    this.brasiliaSchedulerInterval = null;
    this.lastScheduledMinute = null;
    this.lastTickTime = Date.now();
    this.lastBroadcastTime = 0;
    this.lastSelfStatsTime = 0;

    // Fase 5 (5.2 & 5.3): Spatial Hashes por mapa, cache de delta AOI por socket e ring buffer de tickMs
    this.playerHashByMap = new Map();
    this.monsterHashByMap = new Map();
    this.socketAoiState = new Map(); // socketId -> { mapId, players: Map<id, strSig>, monsters: Map<id, strSig> }
    this.maxTickSamples = 1200;
    this.tickSamples = new Array(this.maxTickSamples).fill(0);
    this._tickSampleCount = 0;
    this._tickSampleIdx = 0;
    this.aoiRadius = 2600;
    // Evento de Baús de Tesouro (até 4 baús ativos por mapa a cada 30 min)
    this.chests = new Map(); // chestId -> { id, mapId, x, y, spawnedAt, opening }
    this._chestSeq = 1;
    this.activeWorldBoss = null;
    this.activeWorldBosses = new Map(); // mapId -> activeWorldBoss info
    // Missões Dinâmicas do Gaunter O'Dimm: Ovelhas Escoltadas ativas
    this.escortSheep = new Map(); // playerId -> { id, ownerId, ownerSocketId, mapId, x, y, hp, maxHp, elapsedSec, lastSafeWarnAt, lastHitAt }
    this._lastSheepBroadcast = 0;
    this.groundZones = [];
    this._lastGroundZoneTick = 0;
    this.huntEvent = {
      status: "idle",
      id: null,
      mapId: "mapa_cacada_wild_hunt",
      startedAt: 0,
      endsAt: 0,
      lobbyEndsAt: 0,
      totalMonsters: 0,
      remainingMonsters: 0,
      killedMonsters: 0,
      participants: new Set(),
      qualifiedParticipants: new Set(),
      rewardedUsers: new Set(),
      monsterIds: new Set(),
      normalCount: 24,
      miniBossCount: 5,
      minLevel: 100,
      durationSec: 300,
      config: {
        enabled: 1,
        schedule_hours: "12:00,21:00",
        min_level: 100,
        normal_count: 24,
        miniboss_count: 5,
        lobby_seconds: 30,
        duration_seconds: 300
      },
      _configLoadedAt: 0,
      _timer: null,
      _lobbyTimer: null,
      _tickTimer: null
    };
    this.conjunctionInstances = new Map(); // instanceId -> { id, invokerId, invokerName, memberIds, bossInstanceId, bossName, bossLevel, bossDefeated, surrenderVotes, createdAt }
    this.pvpRooms = new Map(); // roomId -> { id, instanceMapId, hostId, ..., guestId, ..., status, timerStarted, firstHitAt, endsAt }
    this.pvpInvites = new Map(); // inviteId -> { id, roomId, fromId, fromName, toId, expiresAt }
    this.bestiaryKillsCache = new Map(); // `${accId || charId}:${monCodeLow}` -> maxKills
  }

  getConjunctionBossPool() {
    const EXCLUDED_CONJUNCTION_BOSSES = new Set(["dlc_escuridao_templo", "dlc_boss_verdum"]);
    const pool = [];
    for (const tpl of gameData.monsters?.values() || []) {
      if (!tpl) continue;
      if (EXCLUDED_CONJUNCTION_BOSSES.has(String(tpl.id || "").toLowerCase())) continue;
      const tier = String(tpl.tier || "").toLowerCase();
      if (tier !== "boss") continue;
      if (tpl.is_world_boss || String(tpl.status || "active") === "unimplemented") continue;
      if (String(tpl.id || "").includes("clone")) continue;
      const rules = this.loot?.lootTables?.get(tpl.id) || [];
      if (rules.length === 0) continue;
      pool.push(tpl);
    }
    return pool;
  }

  createConjunctionInstance(invoker, members = [], opts = {}) {
    const pool = this.getConjunctionBossPool();
    const targetLow = String(opts?.targetBossCode || "").trim().toLowerCase();
    let bossTpl = null;
    if (targetLow) {
      bossTpl = gameData.monsters?.get(targetLow)
        || Array.from(gameData.monsters?.values() || []).find(
          (m) => m && (String(m.id || "").toLowerCase() === targetLow || String(m.code || "").toLowerCase() === targetLow)
        )
        || null;
    }
    if (!bossTpl) {
      if (pool.length === 0) {
        return { ok: false, error: "Nenhum Boss elegível encontrado no catálogo." };
      }
      bossTpl = pool[Math.floor(Math.random() * pool.length)];
    }
    const tplMap = this.mapManager?.getMapStrict?.("ruinas_elficas_instancia");
    if (!tplMap) {
      return { ok: false, error: "Mapa template ruinas_elficas_instancia não encontrado." };
    }
    const instanceId = `inst_conj_${crypto.randomUUID().slice(0, 8)}`;
    const mapScale = Number(tplMap.mapScale || tplMap.data?.map_scale || 1.6);
    const rawSpawn = tplMap.data?.playerSpawn || tplMap.data?.spawn || { x: tplMap.nativeSpawnX || 224, y: tplMap.nativeSpawnY || 384 };
    const rawBossPt = tplMap.data?.bossSpawnPoint || { x: 768, y: 384 };
    const playerSpawnX = Math.round(Number(rawSpawn.x || 224) * mapScale);
    const playerSpawnY = Math.round(Number(rawSpawn.y || 384) * mapScale);
    const bossSpawnX = Math.round(Number(rawBossPt.x || 768) * mapScale);
    const bossSpawnY = Math.round(Number(rawBossPt.y || 384) * mapScale);

    const levelList = (Array.isArray(members) && members.length > 0 ? members : [invoker]).map((m) => Math.max(1, Number(m?.level || 1)));
    const avgGroupLevel = levelList.reduce((acc, lv) => acc + lv, 0) / Math.max(1, levelList.length);
    const bossLevel = Math.min(165, Math.max(1, Math.round(avgGroupLevel) + 10));
    const bossInstId = `conj_boss_${instanceId}_${bossTpl.id}`;
    const boss = new Monster(
      bossInstId,
      bossTpl.id,
      bossSpawnX,
      bossSpawnY,
      instanceId,
      bossTpl,
      this.mapManager,
      {
        noRespawn: true,
        isConjunctionBoss: true,
        conjunctionScaleMult: 4.0,
        forceAllDropsChancePct: 50
      }
    );
    boss.gameEngine = this;
    boss.applyConjunctionLevelScaling(bossLevel);
    this.monsters.set(bossInstId, boss);

    const inst = {
      id: instanceId,
      invokerId: invoker.id,
      invokerName: invoker.name,
      memberIds: new Set(members.map((m) => m.id)),
      bossInstanceId: bossInstId,
      bossTemplateId: bossTpl.id,
      bossName: boss.template?.name || bossTpl.name || "Boss da Conjunção",
      bossLevel,
      bossDefeated: false,
      surrenderVotes: new Set(),
      createdAt: Date.now()
    };
    this.conjunctionInstances.set(instanceId, inst);
    return {
      ok: true,
      instanceId,
      inst,
      boss,
      tplMap,
      playerSpawnX,
      playerSpawnY
    };
  }

  getConjunctionStatePayload(instanceId) {
    const inst = this.conjunctionInstances.get(instanceId);
    if (!inst) return { active: false };
    const presentMembers = [];
    for (const p of this.players.values()) {
      if (p && p.mapId === instanceId) presentMembers.push(p);
    }
    const presentSet = new Set(presentMembers.map((p) => p.id));
    for (const vid of Array.from(inst.surrenderVotes)) {
      if (!presentSet.has(vid)) inst.surrenderVotes.delete(vid);
    }
    return {
      active: true,
      instanceId,
      bossName: inst.bossName,
      bossLevel: inst.bossLevel,
      bossDefeated: Boolean(inst.bossDefeated),
      surrenderVotes: inst.surrenderVotes.size,
      totalMembers: presentMembers.length,
      votedPlayerIds: Array.from(inst.surrenderVotes)
    };
  }

  broadcastConjunctionState(instanceId) {
    if (!instanceId || !this.conjunctionInstances.has(instanceId)) return;
    this.io?.to(instanceId).emit("conjunction_instance_state", this.getConjunctionStatePayload(instanceId));
  }

  destroyConjunctionInstance(instanceId) {
    if (!instanceId) return;
    for (const [mId, mon] of this.monsters.entries()) {
      if (mon && mon.mapId === instanceId) {
        this.monsters.delete(mId);
      }
    }
    this.conjunctionInstances.delete(instanceId);
  }

  async reloadHuntEventConfig() {
    this.huntEvent._configLoadedAt = 0;
    return this.getHuntEventConfig();
  }

  async getHuntEventConfig() {
    const he = this.huntEvent;
    const now = Date.now();
    if (he._configLoadedAt && (now - he._configLoadedAt) < 30000) {
      return he.config;
    }
    try {
      const rs = await db.execute("SELECT * FROM hunt_event_config WHERE id = 1 LIMIT 1");
      if (rs.rows?.[0]) {
        const r = rs.rows[0];
        he.config = {
          enabled: Number(r.enabled ?? 1) === 1 ? 1 : 0,
          schedule_hours: String(r.schedule_hours ?? "12:00,21:00"),
          min_level: Math.max(1, Math.min(150, Number(r.min_level ?? 100))),
          normal_count: Math.max(1, Math.min(40, Number(r.normal_count ?? 24))),
          miniboss_count: Math.max(0, Math.min(12, Number(r.miniboss_count ?? 5))),
          lobby_seconds: Math.max(0, Math.min(180, Number(r.lobby_seconds ?? 30))),
          duration_seconds: Math.max(30, Math.min(600, Number(r.duration_seconds ?? 300)))
        };
      }
      he._configLoadedAt = now;
    } catch {
      // fallback para config padrão em memória
    }
    return he.config;
  }

  markHuntParticipantQualified(playerId) {
    if (!playerId) return;
    const he = this.huntEvent;
    if (he.status !== "active") return;
    he.participants.add(playerId);
    he.qualifiedParticipants.add(playerId);
  }

  getHuntEventState() {
    const he = this.huntEvent;
    const now = Date.now();
    return {
      status: he.status,
      id: he.id,
      mapId: he.mapId,
      startedAt: he.startedAt,
      endsAt: he.endsAt,
      lobbyEndsAt: he.lobbyEndsAt,
      remainingSec: he.status === "active" ? Math.max(0, Math.ceil((he.endsAt - now) / 1000)) : 0,
      lobbyRemainingSec: he.status === "lobby" ? Math.max(0, Math.ceil((he.lobbyEndsAt - now) / 1000)) : 0,
      totalMonsters: he.totalMonsters,
      remainingMonsters: he.remainingMonsters,
      killedMonsters: he.killedMonsters,
      participantCount: he.participants.size,
      qualifiedCount: he.qualifiedParticipants.size,
      minLevel: Number(he.config?.min_level ?? he.minLevel ?? 100)
    };
  }

  async startHuntEvent(opts = {}) {
    const he = this.huntEvent;
    if (he.status === "lobby" || he.status === "active") {
      return { ok: false, error: "Já existe um Evento de Caçada em andamento." };
    }
    const mapObj = this.mapManager?.getMapStrict?.("mapa_cacada_wild_hunt");
    if (!mapObj) {
      return { ok: false, error: "Mapa mapa_cacada_wild_hunt não encontrado." };
    }

    const cfg = await this.getHuntEventConfig();

    if (he._timer) clearTimeout(he._timer);
    if (he._lobbyTimer) clearTimeout(he._lobbyTimer);
    if (he._tickTimer) clearInterval(he._tickTimer);

    const normalCount = Math.max(1, Math.min(40, Number(opts.normalCount ?? cfg.normal_count ?? 24)));
    const miniBossCount = Math.max(0, Math.min(12, Number(opts.miniBossCount ?? cfg.miniboss_count ?? 5)));
    const lobbySec = Math.max(0, Math.min(180, Number(opts.lobbySec ?? cfg.lobby_seconds ?? 30)));
    const durationSec = Math.max(30, Math.min(600, Number(opts.durationSec ?? cfg.duration_seconds ?? 300)));
    const minLevel = Math.max(1, Math.min(150, Number(opts.minLevel ?? cfg.min_level ?? 100)));

    he.id = `hunt_${Date.now()}`;
    he.normalCount = normalCount;
    he.miniBossCount = miniBossCount;
    he.durationSec = durationSec;
    he.minLevel = minLevel;
    he.participants.clear();
    he.qualifiedParticipants.clear();
    he.rewardedUsers.clear();
    he.monsterIds.clear();
    he.killedMonsters = 0;
    he.totalMonsters = 0;
    he.remainingMonsters = 0;

    if (lobbySec > 0) {
      he.status = "lobby";
      he.lobbyEndsAt = Date.now() + lobbySec * 1000;
      this.io?.emit("hunt_event_banner", {
        status: "lobby",
        lobbyEndsAt: he.lobbyEndsAt,
        lobbySec,
        minLevel,
        message: `🏹 EVENTO DE CAÇADA (Lv. ${minLevel}+) começa em ${lobbySec}s! Entre agora!`
      });
      this.io?.emit("system_event", {
        category: "quest",
        text: `🏹 EVENTO DE CAÇADA (Lv. ${minLevel}+) aberto por ${lobbySec}s! Clique em "Entrar na Caçada" para participar!`
      });
      he._lobbyTimer = setTimeout(() => {
        this._beginHuntCombat();
      }, lobbySec * 1000);
      return { ok: true, status: "lobby", lobbySec, message: `Lobby da Caçada aberto por ${lobbySec}s.` };
    }

    this._beginHuntCombat();
    return { ok: true, status: "active", totalMonsters: he.totalMonsters, message: `Caçada Lv. 150 iniciada com ${he.totalMonsters} monstros!` };
  }

  _beginHuntCombat() {
    const he = this.huntEvent;
    const mapObj = this.mapManager?.getMapStrict?.("mapa_cacada_wild_hunt");
    if (!mapObj) return;

    // Remove eventuais monstros remanescentes da sala
    for (const [id, m] of Array.from(this.monsters.entries())) {
      if (m.mapId === he.mapId && m.isHuntEventMonster) {
        this.monsters.delete(id);
      }
    }

    const rawTiles = Array.isArray(mapObj.data?.huntSpawnTiles) ? mapObj.data.huntSpawnTiles : [];
    const candidates = [];
    for (const t of rawTiles) {
      const px = Number(t.x || 0) * 32 + 16;
      const py = Number(t.y || 0) * 32 + 16;
      if (this.mapManager?.isBlocked?.(he.mapId, px, py)) continue;
      if (this.mapManager?.isInSafeZone?.(he.mapId, px, py)) continue;
      candidates.push({ x: px, y: py });
    }
    if (candidates.length === 0) {
      for (let tx = 8; tx <= 36; tx++) {
        for (let ty = 4; ty <= 19; ty++) {
          const px = tx * 32 + 16;
          const py = ty * 32 + 16;
          if (!this.mapManager?.isBlocked?.(he.mapId, px, py) && !this.mapManager?.isInSafeZone?.(he.mapId, px, py)) {
            candidates.push({ x: px, y: py });
          }
        }
      }
    }

    const normals = [];
    const minis = [];
    for (const tpl of gameData.monsters.values()) {
      const c = String(tpl.code || tpl.id || "").toLowerCase();
      if (EXCLUDED_BESTIARY_CODES.has(c)) continue;
      const tier = String(tpl.tier || "").toLowerCase();
      if (tier === "world_boss") continue;
      if (tier === "miniboss") minis.push(tpl);
      else if (tier === "normal" && tpl.is_boss !== 1) normals.push(tpl);
    }

    const pickedTemplates = [];
    for (let i = 0; i < he.normalCount && normals.length > 0; i++) {
      pickedTemplates.push(normals[Math.floor(Math.random() * normals.length)]);
    }
    for (let i = 0; i < he.miniBossCount && minis.length > 0; i++) {
      pickedTemplates.push(minis[Math.floor(Math.random() * minis.length)]);
    }

    // Espalha responsivamente respeitando distância mínima (56px, relaxa se precisar)
    const shuffled = [...candidates].sort(() => Math.random() - 0.5);
    const chosenCoords = [];
    const pickSpot = () => {
      for (const minDist of [64, 42, 24, 0]) {
        for (const pt of shuffled) {
          if (chosenCoords.every((c) => Math.hypot(c.x - pt.x, c.y - pt.y) >= minDist)) {
            chosenCoords.push(pt);
            return pt;
          }
        }
      }
      return shuffled[Math.floor(Math.random() * Math.max(1, shuffled.length))] || { x: 600, y: 384 };
    };

    he.monsterIds.clear();
    let seq = 1;
    for (const tpl of pickedTemplates) {
      const spot = pickSpot();
      const instId = `hunt_${he.id}_${seq++}`;
      const mon = new Monster(instId, tpl.code || tpl.id, spot.x, spot.y, he.mapId, tpl, this.mapManager, {
        behavior: "aggressive",
        moveMode: "roam",
        roamRadius: 96,
        noRespawn: true,
        isHuntEventMonster: true
      });
      mon.gameEngine = this;
      mon.applyDynamicLevelScaling(150);
      this.monsters.set(instId, mon);
      he.monsterIds.add(instId);
    }

    // Registra participantes já presentes na sala
    for (const p of this.players.values()) {
      if (p && p.mapId === he.mapId) he.participants.add(p.id);
    }

    he.status = "active";
    he.startedAt = Date.now();
    he.endsAt = he.startedAt + he.durationSec * 1000;
    he.totalMonsters = he.monsterIds.size;
    he.remainingMonsters = he.monsterIds.size;
    he.killedMonsters = 0;

    this.io?.emit("hunt_event_banner", {
      status: "active",
      endsAt: he.endsAt,
      message: `🏹 A CAÇADA LV. 150 COMEÇOU! (${he.totalMonsters} monstros — 5 minutos!)`
    });
    this.io?.to(he.mapId).emit("hunt_event_state", this.getHuntEventState());

    if (he._tickTimer) clearInterval(he._tickTimer);
    he._tickTimer = setInterval(() => {
      if (he.status !== "active") return;
      this.io?.to(he.mapId).emit("hunt_event_state", this.getHuntEventState());
    }, 1000);

    if (he._timer) clearTimeout(he._timer);
    he._timer = setTimeout(() => {
      if (he.status === "active") this.finishHuntEvent(false);
    }, he.durationSec * 1000);
  }

  async finishHuntEvent(cleared = false) {
    const he = this.huntEvent;
    if (he.status !== "active" && he.status !== "lobby") return;
    if (he._timer) clearTimeout(he._timer);
    if (he._lobbyTimer) clearTimeout(he._lobbyTimer);
    if (he._tickTimer) clearInterval(he._tickTimer);
    he._timer = null;
    he._lobbyTimer = null;
    he._tickTimer = null;

    const elapsedSec = he.startedAt > 0 ? Math.max(1, Math.round((Date.now() - he.startedAt) / 1000)) : he.durationSec;
    let florinsReward = 1;
    if (cleared) {
      if (elapsedSec < 60) florinsReward = 5;
      else if (elapsedSec < 120) florinsReward = 4;
      else if (elapsedSec < 180) florinsReward = 3;
      else florinsReward = 2;
    }

    // Remove monstros restantes do evento
    for (const id of Array.from(he.monsterIds)) {
      this.monsters.delete(id);
    }
    he.monsterIds.clear();
    he.status = "idle";
    he.remainingMonsters = 0;

    // Premia apenas participantes qualificados (Anti-AFK: causou dano ou curou/buffou aliado em grupo)
    for (const p of this.players.values()) {
      if (!p) continue;
      if (p.mapId === he.mapId) he.participants.add(p.id);
      if (!he.participants.has(p.id)) continue;

      if (!he.qualifiedParticipants.has(p.id)) {
        if (p.socketId) {
          this.io?.to(p.socketId).emit("system_event", {
            category: "system",
            text: "⚠️ Você não recebeu Florins na Caçada porque não causou dano nem auxiliou aliados em grupo durante o evento (Anti-AFK)."
          });
        }
        continue;
      }

      if (p.userId && he.rewardedUsers.has(p.userId)) continue;
      if (p.userId) he.rewardedUsers.add(p.userId);

      const flRes = await PersistenceManager.earnFlorins(p, florinsReward, "hunt_event").catch(() => null);
      if (p.socketId) {
        this.io?.to(p.socketId).emit("florins_gained", { amount: florinsReward, totalFlorins: flRes?.florins ?? p.florins });
        this.io?.to(p.socketId).emit("self_stats", p.toSelfStats());
      }
    }

    const resultPayload = {
      cleared: Boolean(cleared),
      elapsedSec,
      killedMonsters: he.killedMonsters,
      totalMonsters: he.totalMonsters,
      florinsReward
    };
    this.io?.emit("hunt_event_banner", { status: "idle" });
    this.io?.to(he.mapId).emit("hunt_event_result", resultPayload);
    this.io?.emit("system_event", {
      category: "quest",
      text: cleared
        ? `🏆 CAÇADA CONCLUÍDA em ${elapsedSec}s! Todos os participantes receberam +${florinsReward} Florin(s)!`
        : `⏱️ Tempo esgotado na Caçada! Participantes receberam +${florinsReward} Florin de consolação.`
    });

    // Retorna jogadores ao Pomar Branco após 10s se ainda estiverem na sala
    setTimeout(() => {
      for (const p of this.players.values()) {
        if (p && p.mapId === he.mapId && p.socketId) {
          this.io?.to(p.socketId).emit("hunt_event_force_return");
        }
      }
    }, 10000);
  }

  spawnGroundZone(zone) {
    if (!zone || !zone.mapId) return;
    const now = Date.now();
    const durationMs = Math.max(500, Number(zone.durationMs) || 9000);
    const entry = {
      id: `gz_${now}_${Math.random().toString(36).slice(2, 7)}`,
      type: zone.type || "yrden",
      vfx: zone.vfx || null,
      mapId: zone.mapId,
      x: Number(zone.x) || 0,
      y: Number(zone.y) || 0,
      radius: Math.max(20, Number(zone.radius) || 105),
      expiresAt: now + durationMs,
      ownerId: zone.ownerId || null,
      debuffs: Array.isArray(zone.debuffs) ? zone.debuffs : [],
      damagePerTick: Number(zone.damagePerTick || 0)
    };
    this.groundZones.push(entry);
    if (zone.broadcast && this.io) {
      this.io.to(entry.mapId).emit("combat_event", {
        type: "ground_zone_spawn",
        x: entry.x,
        y: entry.y,
        radius: entry.radius,
        durationMs,
        vfx: entry.vfx,
        zoneType: entry.vfx || entry.type
      });
    }
  }

  updateGroundZones(now) {
    if (!this.groundZones || this.groundZones.length === 0) return;
    this.groundZones = this.groundZones.filter((z) => z.expiresAt > now);
    if (this.groundZones.length === 0) return;
    if (now - this._lastGroundZoneTick < 500) return;
    this._lastGroundZoneTick = now;

    for (const zone of this.groundZones) {
      if (zone.type === "yrden") {
        for (const mon of this.monsters.values()) {
          if (mon.state === "DEAD" || mon.mapId !== zone.mapId) continue;
          if (Math.hypot(mon.x - zone.x, mon.y - zone.y) <= zone.radius) {
            mon.applyCC?.("root", 1200);
            mon.applyCC?.("weakness", 2000);
          }
        }
      } else if (zone.type === "monster_hazard") {
        for (const p of this.players.values()) {
          if (!p || p.mapId !== zone.mapId || p.hp <= 0 || p.isDead) continue;
          if (p.spawnProtectionUntil && now < p.spawnProtectionUntil) continue;
          if (this.mapManager?.isInSafeZone?.(p.mapId, p.x, p.y)) continue;
          if (Math.hypot(p.x - zone.x, p.y - zone.y) <= zone.radius) {
            if (zone.damagePerTick > 0) {
              const pRes = this.damagePlayer(p, zone.damagePerTick, { isMagic: true }, "Zona Tóxica");
              if (pRes.isDead) this.handlePlayerDeath(p, "Zona Tóxica");
            }
            for (const dbSpec of zone.debuffs) {
              const eff = typeof dbSpec === "string" ? dbSpec : dbSpec?.effect;
              const dur = typeof dbSpec === "object" ? Number(dbSpec.durationMs || 2000) : 2000;
              if (eff) p.applyCC?.(eff, dur);
            }
          }
        }
      }
    }
  }

  applySoftMonsterSeparation() {
    const minSep = 28;
    const maxPush = 4;

    for (const a of this.monsters.values()) {
      if (!a || a.state === "DEAD" || a.hp <= 0 || a.isJuniorEscapeBoss || a.isProtectedUdalryk) continue;
      const hash = this.monsterHashByMap.get(a.mapId);
      if (!hash) continue;

      const nearby = hash.queryRadius(a.x, a.y, minSep);
      for (let i = 0; i < nearby.length; i++) {
        const b = nearby[i];
        if (!b || b === a || b.state === "DEAD" || b.hp <= 0 || b.isJuniorEscapeBoss || b.isProtectedUdalryk) continue;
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
    const flagsJson = JSON.stringify(player.flags || {});
    db.execute({
      sql: "UPDATE characters SET flags = ? WHERE id = ?",
      args: [flagsJson, player.id]
    }).catch(() => {});

    // Sincroniza Pacto de O'Dimm por user_id (conta) para funcionar ao trocar de herói no Modelo B
    if (player.userId) {
      const gq = player.flags?.gaunter_quest || null;
      if (gq) {
        db.execute({
          sql: `UPDATE characters
                SET flags = json_set(CASE WHEN json_valid(flags) THEN flags ELSE '{}' END, '$.gaunter_quest', json(?))
                WHERE user_id = ? AND id != ?`,
          args: [JSON.stringify(gq), player.userId, player.id]
        }).catch(() => {});
      } else {
        db.execute({
          sql: `UPDATE characters
                SET flags = json_remove(CASE WHEN json_valid(flags) THEN flags ELSE '{}' END, '$.gaunter_quest')
                WHERE user_id = ? AND id != ?`,
          args: [player.userId, player.id]
        }).catch(() => {});
      }
    }
  }

  async advanceTutorialQuest(player, socket, questId, progressVal = 1) {
    if (!player?.id || !questId) return false;
    try {
      const cqRes = await db.execute({
        sql: "SELECT status, progress, target_count FROM character_quests WHERE character_id = ? AND quest_id = ? AND status = 'active' LIMIT 1",
        args: [player.id, questId]
      });
      if (!cqRes.rows?.length) return false;
      const row = cqRes.rows[0];
      const target = Math.max(1, Number(row.target_count || 1));
      const nextProg = Math.min(target, Math.max(Number(row.progress || 0), Number(progressVal || 1)));
      if (nextProg === Number(row.progress || 0)) return false;

      await db.execute({
        sql: "UPDATE character_quests SET progress = ?, updated_at = CURRENT_TIMESTAMP WHERE character_id = ? AND quest_id = ? AND status = 'active'",
        args: [nextProg, player.id, questId]
      });

      const sock = socket || (player.socketId ? this.io?.to(player.socketId) : null);
      sock?.emit("quest_progress_update", { questId, progress: nextProg, targetCount: target });
      if (nextProg >= target) {
        sock?.emit("system_event", {
          category: "quest",
          text: "Etapa do Tutorial concluída! Volte ao GM na Taverna do Pomar Branco para entregar a missão."
        });
      }
      return true;
    } catch (err) {
      console.warn("[Tutorial] Erro ao avançar quest:", err?.message || err);
      return false;
    }
  }

  async markTutorial6Substep(player, socket, stepKey) {
    const VALID_STEPS = ["crach_drakkar", "lugos_pvp", "barao_wb", "vivaldi_auction"];
    if (!player?.id || !VALID_STEPS.includes(stepKey)) return false;
    try {
      const cqRes = await db.execute({
        sql: "SELECT status, progress FROM character_quests WHERE character_id = ? AND quest_id = 'q_tut_6' AND status = 'active' LIMIT 1",
        args: [player.id]
      });
      if (!cqRes.rows?.length) return false;

      player.flags = player.flags || {};
      const curSteps = {
        crach_drakkar: false,
        lugos_pvp: false,
        barao_wb: false,
        vivaldi_auction: false,
        ...(player.flags.tut_6_steps || {})
      };
      if (curSteps[stepKey]) return true;
      curSteps[stepKey] = true;
      player.flags.tut_6_steps = curSteps;
      player.markDirty?.("flags");
      await db.execute({
        sql: "UPDATE characters SET flags = ? WHERE id = ?",
        args: [JSON.stringify(player.flags), player.id]
      });

      const doneCount = VALID_STEPS.filter((k) => Boolean(curSteps[k])).length;
      await db.execute({
        sql: "UPDATE character_quests SET progress = ?, updated_at = CURRENT_TIMESTAMP WHERE character_id = ? AND quest_id = 'q_tut_6' AND status = 'active'",
        args: [doneCount, player.id]
      });

      const sock = socket || (player.socketId ? this.io?.to(player.socketId) : null);
      sock?.emit("self_stats", player.toSelfStats());
      sock?.emit("quest_progress_update", { questId: "q_tut_6", progress: doneCount, targetCount: 4 });
      sock?.emit("system_event", {
        category: "quest",
        text: doneCount >= 4
          ? "Tutorial (4/4): Todos os conteúdos explorados! Volte ao GM na Taverna para COMPLETAR O TUTORIAL."
          : `Tutorial: Sub-objetivo concluído (${doneCount}/4).`
      });
      return true;
    } catch (err) {
      console.warn("[Tutorial] Erro em markTutorial6Substep:", err?.message || err);
      return false;
    }
  }

  onTutorialFishingComplete(player, socket) {
    return this.advanceTutorialQuest(player, socket, "q_tut_4", 1);
  }

  onGaunterMonsterKill(player, monster) {
    const gq = player?.flags?.gaunter_quest;
    if (!gq || gq.completed) return;
    if (monster?.behavior === "passive_fauna" || monster?.template?.behavior === "passive_fauna") return;
    const monId = String(monster.template?.id || monster.code || "").toLowerCase();
    const monCode = String(monster.template?.code || monster.code || monId).toLowerCase();

    let matched = false;
    if (gq.kind === "no_death_hunt") {
      const targetM = String(gq.monsterId || "").toLowerCase();
      matched = (monId === targetM || monCode === targetM) && String(monster.mapId) === String(gq.mapId);
    } else if (gq.kind === "hero_trial") {
      matched = String(monster.mapId) === String(gq.mapId)
        && String(player.heroId || "").toLowerCase() === String(gq.requiredHeroId || "").toLowerCase();
    } else if (gq.kind === "boss_challenge") {
      const targetB = String(gq.bossId || "").toLowerCase();
      matched = (monId === targetB || monCode === targetB) && String(monster.mapId) === String(gq.mapId);
    } else if (gq.kind === "hunt") {
      matched = monId === String(gq.monsterId || "").toLowerCase();
    } else if (["no_death", "no_heal", "no_switch"].includes(gq.kind)) {
      matched = String(monster.mapId) === String(gq.mapId);
    }
    if (!matched) return;

    gq.progress = Math.min(Number(gq.targetCount || 1), Number(gq.progress || 0) + 1);
    if (gq.progress >= Number(gq.targetCount || 1)) {
      gq.completed = true;
      this.io?.to(player.socketId).emit("system_event", {
        category: "quest",
        text: `Pacto de O'Dimm concluído (${gq.title})! Volte ao Gaunter O'Dimm em Pomar Branco para receber sua recompensa!`
      });
    } else if (gq.progress % 5 === 0 || gq.targetCount <= 12) {
      this.io?.to(player.socketId).emit("system_event", {
        category: "quest",
        text: `[O'Dimm] ${gq.title}: ${gq.progress}/${gq.targetCount}`
      });
    }
    this.persistGaunterQuest(player);
  }

  onGaunterPlayerDeath(player) {
    const gq = player?.flags?.gaunter_quest;
    if (!gq || gq.completed || (gq.kind !== "no_death" && gq.kind !== "no_death_hunt")) return;
    if (Number(gq.progress || 0) > 0) {
      gq.progress = 0;
      this.persistGaunterQuest(player);
      this.io?.to(player.socketId).emit("system_event", {
        category: "system",
        text: `Um deslize mortal... o pacto recomeça do zero! (0/${gq.targetCount})`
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

      // Spawna a ovelha assim que o jogador sai da Safe Zone no mapa sorteado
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
      // Ovelha segue o jogador suavemente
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

        // Monstros hostis próximos podem atacar a ovelha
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

    // Remove ovelhas órfãs (jogador desconectou ou trocou de mapa)
    for (const [ownerId, sheep] of Array.from(this.escortSheep.entries())) {
      if (!activeOwners.has(ownerId)) {
        this.escortSheep.delete(ownerId);
        this.io?.to(sheep.mapId).emit("escort_sheep_removed", { ownerId, success: false });
      }
    }

    // Broadcast leve a 5 Hz apenas para mapas com ovelhas ativas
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
    const n = Math.min(this._tickSampleCount || 0, this.maxTickSamples);
    if (n === 0) return { avg: 0, p95: 0, p99: 0, max: 0, samples: 0 };
    const sorted = this.tickSamples.slice(0, n).sort((a, b) => a - b);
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

  cancelSupportHeal(player, reasonText = "Cura cancelada! Você precisa permanecer parado por 10 segundos.") {
    if (!player?._supportHealChannel) return false;
    player._supportHealChannel = null;
    if (player.socketId && this.io) {
      this.io.to(player.socketId).emit("npc_support_heal_cancelled", { ok: false, text: reasonText });
    }
    return true;
  }

  processSupportHealChannel(player, now = Date.now()) {
    const ch = player?._supportHealChannel;
    if (!ch) return;
    const movedDist = Math.hypot((player.x || 0) - ch.startX, (player.y || 0) - ch.startY);
    if (player.isDead || player.hp <= 0 || player.mapId !== ch.mapId || movedDist > 6 || player.arenaRoomId || player._inBaraoDuel) {
      this.cancelSupportHeal(player, "Cura cancelada! Você precisa permanecer parado por 10 segundos.");
      return;
    }
    if (now >= ch.endsAt) {
      player._supportHealChannel = null;
      player._lastNpcSupportHealAt = now;
      player.hp = player.maxHp;
      player.energy = player.maxEnergy;
      if (player.socketId && this.io) {
        this.io.to(player.socketId).emit("self_stats", player.toSelfStats());
        this.io.to(player.socketId).emit("npc_support_heal_result", {
          ok: true,
          completed: true,
          text: ch.successText || "Cura concluída! Vitalidade restaurada."
        });
      }
    }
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

    // Carrega game_settings (combat_log_seconds e start_map validado contra mapas existentes - Itens 2.4 & 2.8)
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

      // Carrega último estado dos agendadores persistidos (Item 2.12)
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

    // 1. Loop principal (20 Hz)
    this.tickInterval = setInterval(() => {
      this.tick();
    }, CONFIG.TICK_INTERVAL_MS);

    // 2. Persistência periódica em lote (a cada 30 segundos)
    this.autoSaveInterval = setInterval(() => {
      PersistenceManager.batchSavePlayers(this.players);
    }, CONFIG.AUTO_SAVE_INTERVAL_MS);

    // 3. Processamento de Leilão / Mercado a cada 30 segundos
    this.marketJobInterval = setInterval(() => {
      this.processMarketSettlement();
    }, 30000);

    // 4. Verificação de World Bosses a cada 60 segundos
    this.bossJobInterval = setInterval(() => {
      this.checkWorldBossSpawns();
    }, 60000);

    // 5. Agendador no Fuso Oficial de Brasília (America/Sao_Paulo) checando a cada 20 segundos
    this.brasiliaSchedulerInterval = setInterval(() => {
      this.checkBrasiliaScheduledEvents();
    }, 20000);

    // 6. AFK / Idle Kick a cada 60 segundos (desconecta após 15 min de inatividade com salvamento)
    this.afkCheckInterval = setInterval(() => {
      this.checkAfkPlayers();
    }, 60000);

    // 7. Evento de Baús de Tesouro: spawn imediato + reabastecimento a cada 30 minutos (1800000ms)
    this.spawnTreasureChestsAllMaps();
    this.chestSpawnInterval = setInterval(() => {
      this.spawnTreasureChestsAllMaps();
    }, 1800000);

    // 8. Evento Global a cada 30 minutos: Filho da Puta Júnior nos 60 mapas
    this.loadJuniorEscapeRoutes();
    this.juniorEventInterval = setInterval(() => {
      this.spawnJuniorEvent();
    }, 30 * 60 * 1000);

    // 9. Tick de 1s do Coliseu PVP 1v1 (cronômetro e limpeza de convites expirados)
    this.pvpTickInterval = setInterval(() => {
      this.tickPvpDuels(Date.now());
    }, 1000);
  }

  stop() {
    if (this.tickInterval) clearInterval(this.tickInterval);
    if (this.autoSaveInterval) clearInterval(this.autoSaveInterval);
    if (this.marketJobInterval) clearInterval(this.marketJobInterval);
    if (this.bossJobInterval) clearInterval(this.bossJobInterval);
    if (this.brasiliaSchedulerInterval) clearInterval(this.brasiliaSchedulerInterval);
    if (this.afkCheckInterval) clearInterval(this.afkCheckInterval);
    if (this.chestSpawnInterval) clearInterval(this.chestSpawnInterval);
    if (this.pvpTickInterval) clearInterval(this.pvpTickInterval);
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

      const worldW = Math.max(400, Number(map.width || map.worldWidth || map.nativeWidth || 1600));
      const worldH = Math.max(400, Number(map.height || map.worldHeight || map.nativeHeight || 1200));
      const margin = 96;

      // Coleta âncoras reais caminháveis (spawns de monstros + spawn do mapa) para nunca gerar baú em telhado/água/parede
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
      const isClearTight = (cx, cy) => {
        if (cx < 24 || cy < 24 || cx > worldW - 24 || cy > worldH - 24) return false;
        return !this.mapManager.isPositionBlocked?.(mapId, cx, cy);
      };

      const hasChestZones = Array.isArray(map.chestZones) && map.chestZones.length > 0;
      const monsterAnchors = anchors.filter((a, idx) => idx < anchors.length - (Number.isFinite(map.spawnX) ? 1 : 0));
      if (!hasChestZones && monsterAnchors.length === 0) continue;

      for (let i = 0; i < needed; i++) {
        let chosenX = null;
        let chosenY = null;

        if (hasChestZones) {
          let picked = this.mapManager.pickRandomPointInZones(
            mapId,
            "chestZones",
            (rx, ry) => isClearArea(rx, ry) && !this.mapManager.isInSafeZone?.(mapId, rx, ry) && !existing.some((c) => Math.hypot(c.x - rx, c.y - ry) < 120)
          ) || this.mapManager.pickRandomPointInZones(
            mapId,
            "chestZones",
            (rx, ry) => isClearArea(rx, ry)
          ) || this.mapManager.pickRandomPointInZones(
            mapId,
            "chestZones",
            (rx, ry) => isClearTight(rx, ry)
          );
          if (!picked) {
            const z = map.chestZones[Math.floor(Math.random() * map.chestZones.length)];
            const cx = Math.round(Number(z.x || 0) + Number(z.width || 32) / 2);
            const cy = Math.round(Number(z.y || 0) + Number(z.height || 32) / 2);
            picked = this.mapManager.findNearestWalkable?.(mapId, cx, cy, 8) || { x: cx, y: cy };
          }
          if (!picked) continue;
          chosenX = picked.x;
          chosenY = picked.y;
        } else {
          for (let attempt = 0; attempt < 25; attempt++) {
            const base = monsterAnchors[Math.floor(Math.random() * monsterAnchors.length)];
            const ang = Math.random() * Math.PI * 2;
            const dist = 48 + Math.random() * 140;
            const rx = Math.round(base.x + Math.cos(ang) * dist);
            const ry = Math.round(base.y + Math.sin(ang) * dist);
            if (isClearArea(rx, ry) && !this.mapManager.isInSafeZone?.(mapId, rx, ry) && !existing.some((c) => Math.hypot(c.x - rx, c.y - ry) < 120)) {
              chosenX = rx;
              chosenY = ry;
              break;
            }
          }
          if (chosenX === null || chosenY === null) continue;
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
    const AFK_LIMIT_MS = 15 * 60 * 1000; // 900000ms (15 minutos)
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
    const dt = Math.min(100, Math.max(0, now - this.lastTickTime));
    this.lastTickTime = now;

    // 1. Atualização dos Jogadores (try/catch por entidade para nunca derrubar o loop 20 Hz)
    for (const player of this.players.values()) {
      try {
        player.update(dt);
        WitcherItemEffects.onTick(player, dt / 1000);
        this.processSupportHealChannel(player);
        this.processMapTileHazardsAndPortals(player, now);
      } catch (err) {
        console.error(`[GameEngine] Erro no tick do jogador ${player?.id}:`, err.message);
      }
    }

    // Fase 5 (5.3): Reconstrói Spatial Hash por mapa em O(N) antes de atualizar monstros e AOI
    this._rebuildSpatialHashes();

    // 1.5 Processamento de jogadores encantados (Súcubo charm_ally_attack: ataca aliado próximo por 10s)
    for (const p of this.players.values()) {
      try {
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
            const sameParty = Boolean(p.partyId && other.partyId && p.partyId === other.partyId);
            const inCombat = (now - Number(other.lastCombatTime || 0)) <= 10000;
            if (!sameParty && !inCombat) continue;
            const d = Math.hypot(other.x - p.x, other.y - p.y);
            if (d < bestD) { bestD = d; nearestAlly = other; }
          }
          if (nearestAlly) {
            const charmDmg = Math.max(10, Math.round((p.attack || 30) * 0.75));
            const cRes = this.damagePlayer(nearestAlly, charmDmg, {}, `${p.name} (Encantado)`);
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
      } catch (charmErr) {
        console.error(`[GameEngine] Erro no charm_ally_attack de ${p?.id}:`, charmErr.message);
      }
    }

    // 2. Atualização dos Monstros (FSM com isolamento de erro + contagem O(1) de aggro por jogador + spatialCtx por mapa)
    const aggroCountByPlayer = new Map();
    for (const m of this.monsters.values()) {
      if (m.state !== "DEAD" && m.targetPlayerId) {
        aggroCountByPlayer.set(m.targetPlayerId, (aggroCountByPlayer.get(m.targetPlayerId) || 0) + 1);
      }
    }
    const onMonsterDotTick = (mon, dmg, dotKey, isDead, attacker) => {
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
        this.handleMonsterDeath(mon, attacker).catch((err) => console.error("[DEATH ERR]", err));
      }
    };
    const spatialCtxByMap = new Map();
    for (const [mId, monster] of this.monsters.entries()) {
      try {
        if (!monster.gameEngine) monster.gameEngine = this;
        if (monster.isTemporarySummon && monster.summonExpiresAt > 0 && now >= monster.summonExpiresAt) {
          this.monsters.delete(mId);
          continue;
        }
        let spatialCtx = spatialCtxByMap.get(monster.mapId);
        if (!spatialCtx) {
          spatialCtx = {
            engine: this,
            aggroCountByPlayer,
            playerHash: this.playerHashByMap.get(monster.mapId) || null,
            monsterHash: this.monsterHashByMap.get(monster.mapId) || null,
            onMonsterDotTick
          };
          spatialCtxByMap.set(monster.mapId, spatialCtx);
        }
        monster.update(dt, this.players, (mon, targetPlayer, chosenSkill = null) => {
          this.handleMonsterAttack(mon, targetPlayer, chosenSkill);
        }, spatialCtx);
      } catch (err) {
        console.error(`[GameEngine] Erro no tick do monstro ${monster?.instanceId}:`, err.message);
      }
    }

    // 2.2 Separação Suave entre Monstros Vivos (Anti-Empilhamento no mesmo pixel)
    try {
      this.applySoftMonsterSeparation();
    } catch (err) {
      console.error("[GameEngine] Erro na separação suave de monstros:", err.message);
    }

    // 2.5 Atualização dos NPCs no Servidor (wander, patrol, look_at_player) + Ovelhas de Escolta do Gaunter
    try {
      this.updateNpcs(dt);
      this.arenaManager?.update(dt);
      this.updateEscortSheep(dt);
      this.updateGroundZones(now);
    } catch (err) {
      console.error("[GameEngine] Erro no tick de NPCs/Arena:", err.message);
    }

    // 3. Transmissão de Snapshots do Mundo (10 Hz = 100ms)
    if (now - this.lastBroadcastTime >= CONFIG.SNAPSHOT_BROADCAST_MS) {
      this.lastBroadcastTime = now;
      try {
        this.broadcastWorldState();
      } catch (err) {
        console.error("[GameEngine] Erro no broadcastWorldState:", err.message);
      }
    }

    // 4. Transmissão de Self Stats individuais (5 Hz = 200ms) + Atualização em Tempo Real de Grupos (1 Hz = 1000ms)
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

    // Fase 5 (5.3): Registra duração do tick no ring buffer circular (zero .shift())
    const elapsedMs = performance.now() - t0;
    this.tickSamples[this._tickSampleIdx] = elapsedMs;
    this._tickSampleIdx = (this._tickSampleIdx + 1) % this.maxTickSamples;
    if (this._tickSampleCount < this.maxTickSamples) {
      this._tickSampleCount += 1;
    }
  }

  /**
   * Desconecta imediatamente todos os sockets ativos de um usuário (banimento / exclusão / revogação).
   */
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

    // Também desconecta sockets autenticados que ainda estejam na tela de seleção de herói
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
    if (!monster.isLocalCowPunisher) {
      if (player.spawnProtectionUntil && Date.now() < player.spawnProtectionUntil) {
        return;
      }
      if (this.mapManager?.isInSafeZone(player.mapId, player.x, player.y)) {
        return;
      }
    }
    // Tankar golpes do monstro conta como contribuição ativa (para Loot Pessoal de Tanques)
    player.lastCombatTime = Date.now();

    // Cegueira (Blind): 55% de chance do monstro errar o golpe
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

    // Matemática de Diferença de Nível (MMO Level Disparity):
    // Monstros com nível superior causam dano amplificado (+5% por nível acima, máx 2.5x).
    // Jogadores com nível superior mitigam dano (-5% por nível acima, mín 0.25x).
    const monLvl = Number(monster.level || monster.template?.level || 1);
    const plyLvl = Number(player.level || 1);
    const lvlDiff = monLvl - plyLvl;
    const lvlMult = Math.max(0.40, Math.min(2.6, 1 + lvlDiff * 0.065));
    const atkDownData = monster.ccEffects?.get?.("atk_down");
    const weakenMult = (monster.ccEffects?.has("weaken") || monster.ccEffects?.has("weakness") || atkDownData)
      ? (atkDownData?.atkReduction ? Math.max(0.4, 1 - Number(atkDownData.atkReduction)) : 0.70)
      : 1.0;

    // Execução de monsters.skills (skill1 / skill2) quando pronta no alcance
    let baseAtkValue = monster.attack;
    let isMagicAttack = false;
    let hasFormulaDef = false;
    if (chosenSkill) {
      isMagicAttack = /a\.mat|magic|darkness|curse|fire|thunder|ice|earth|poison|absorb/i.test(`${chosenSkill.formula || ""} ${chosenSkill.vfx || chosenSkill.vfx_anim || ""}`);
      if (isMagicAttack) {
        baseAtkValue = Math.max(Number(monster.magicAtk || 0), Number(monster.attack || 0));
      }
      if (chosenSkill.formula) {
        // Padronização Cap 1-5: remove subtração plana de defesa na fórmula para que TODAS as skills passem pela mitigação única 70 / (DEF + 70)
        const cleanFormula = String(chosenSkill.formula).replace(/-\s*\(?\s*b\.(?:def|mdf|mdef|defense)\s*(?:\*\s*[\d.]+\s*)?\)?/gi, "");
        try {
          const calc = evaluateSafeFormula(cleanFormula, monster, player);
          if (Number.isFinite(calc)) baseAtkValue = calc <= 0 ? 1 : calc;
        } catch {}
      }
      const skStatus = String(chosenSkill.status || chosenSkill.status_effect || "").toLowerCase();
      if (skStatus && skStatus !== "none" && skStatus !== "knockback" && typeof player.applyCC === "function") {
        player.applyCC(skStatus, 4500);
      }
    }
    const groupAtkMult = typeof monster.getGroupDamageDealtMultiplier === "function"
      ? monster.getGroupDamageDealtMultiplier(player)
      : 1.0;
    let effectiveAtk = Math.max(1, Math.round(baseAtkValue * lvlMult * weakenMult * groupAtkMult));

    // Mecânicas Condicionais de Dano de Monstros / Bosses
    const sb = monster.specialBehaviors || {};
    if (sb.magicHitStackAtkPct > 0 && monster.magicHitStacks > 0) {
      effectiveAtk = Math.round(effectiveAtk * (1 + (monster.magicHitStacks * sb.magicHitStackAtkPct) / 100));
    }
    if (monster.atkStacks > 0) {
      effectiveAtk = Math.round(effectiveAtk * (1 + (monster.atkStacks * (monster.atkStackPct || 10)) / 100));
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
    if (sb.poisonBonusDmgPct > 0 && (player.buffs?.has("poison") || player.dotEffects?.has("poison"))) {
      effectiveAtk = Math.round(effectiveAtk * (1 + sb.poisonBonusDmgPct / 100));
    }
    if (sb.fullHpBonusDmgPct > 0 && player.hp >= player.maxHp) {
      effectiveAtk = Math.round(effectiveAtk * (1 + sb.fullHpBonusDmgPct / 100));
    }
    if (sb.defenseScaling > 0) {
      effectiveAtk += Math.round((player.defense || 0) * sb.defenseScaling);
    }
    if (sb.witcherBonusDmgMult > 1 && ["geralt", "letho", "lambert", "eskel"].includes(String(player.heroId || "").toLowerCase())) {
      effectiveAtk = Math.round(effectiveAtk * Number(sb.witcherBonusDmgMult));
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

    // Teto seguro para multiplicadores acumulados de monstro (evita one-shot não intencional)
    const maxMonsterAtkCap = Math.max(50, Math.round(baseAtkValue * 5));
    effectiveAtk = Math.min(maxMonsterAtkCap, effectiveAtk);

    if ((monster.template?.code || monster.code) === "dlc_boss_lysandro" && player?.flags?.kaen_glahel_completed) {
      effectiveAtk = Math.round(effectiveAtk * 0.85);
    }

    const mitigatedAtk = WitcherItemEffects.onTakeDamage(player, monster, effectiveAtk);
    const ignoreDodge = Boolean(sb.ignoreDodge || chosenSkill?.ignoreDodge);
    const ignoreArmorFinal = Boolean(chosenSkill?.ignoreArmor || sb.trueDamageMelee);
    const armorPenPct = Number(sb.armorPenPct || 0);
    if (sb.bypassPlayerShields && (player.shield > 0 || player.buffs?.has?.("shield"))) {
      player.shield = 0;
      player.buffs?.delete?.("shield");
    }
    const res = this.damagePlayer(player, mitigatedAtk, { isMagic: isMagicAttack, ignoreDodge, ignoreArmor: ignoreArmorFinal, armorPenPct, killerMonster: monster }, monster.template?.name || "Inimigo");

    if (chosenSkill?.status && chosenSkill.status !== "none" && !res.absorbed && !res.dodged && res.damageTaken > 0 && !res.isDead) {
      player.applyCC?.(chosenSkill.status, 3500);
    }

    // Reflexão de dano (Postura Inabalável / Quen) e Contra-Ataque (Aparar / Guarda de Kaer Morhen / Nobre de Redânia)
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
        this.handleMonsterDeath(monster, player).catch((err) => console.error("[DEATH ERR]", err));
      }
    }

    // Passiva de Roubo de Vida (Vampirismo / Lifesteal) somente se monstro ainda estiver vivo
    if (monster.state !== "DEAD" && monster.specialBehaviors && monster.specialBehaviors.lifestealPercent > 0 && res.damageTaken > 0) {
      const healAmt = Math.round(res.damageTaken * (monster.specialBehaviors.lifestealPercent / 100));
      if (healAmt > 0) {
        monster.hp = Math.min(monster.maxHp, monster.hp + healAmt);
      }
    }

    const targetRoom = monster.isLocalCowPunisher && player?.socketId ? player.socketId : player.mapId;
    this.io.to(targetRoom).emit("combat_event", {
      type: "monster_attack",
      monsterId: monster.instanceId,
      monsterName: chosenSkill ? `${monster.template.name}: ${chosenSkill.name}` : monster.template.name,
      targetPlayerId: player.id,
      damage: res.damageTaken,
      absorbed: res.absorbed,
      vfx: chosenSkill?.vfx || null
    });

    if (chosenSkill?.vfx) {
      const skVfx = String(chosenSkill.vfx);
      if (skVfx.startsWith("pvfx:ground/")) {
        this.spawnGroundZone({
          type: "monster_hazard",
          vfx: skVfx,
          mapId: player.mapId,
          x: player.x,
          y: player.y,
          radius: Math.max(48, Number(chosenSkill.radius || 75)),
          durationMs: Math.max(3500, Number(chosenSkill.groundDurationMs || 5000)),
          debuffs: chosenSkill.status && chosenSkill.status !== "none" ? [{ effect: chosenSkill.status, durationMs: 2500 }] : [],
          damagePerTick: Math.max(4, Math.round((monster.magicAtk || monster.attack || 20) * 0.14)),
          ownerId: monster.instanceId,
          broadcast: true
        });
      } else if (skVfx.startsWith("pvfx:")) {
        this.io.to(targetRoom).emit("combat_event", {
          type: "skill_vfx",
          vfx_key: skVfx,
          fromX: monster.x,
          fromY: monster.y,
          x: player.x,
          y: player.y,
          range: Number(chosenSkill.range || 120),
          aoeRadius: Number(chosenSkill.radius || 96)
        });
      }
    }

    if (res.isDead && monster.state !== "DEAD") {
      monster.targetPlayerId = null;
      monster.state = "RETURNING";
      monster.isMoving = true;
    }
  }

  damagePlayer(player, amount, opts = {}, source = "Inimigo") {
    if (!player) return { damageTaken: 0, absorbed: true, isDead: false };
    const isMagic = Boolean(opts?.isMagic);
    if (!isMagic && player.intangibleUntil && Date.now() < player.intangibleUntil) {
      return { damageTaken: 0, absorbed: true, isDead: false };
    }
    let finalAmount = amount;
    if (!opts?._fromBodyguardShare && player.damageShareTargetId && player.damageShareUntil > Date.now()) {
      const ally = this.playersById.get(player.damageShareTargetId);
      if (ally && !ally.isDead && ally.hp > 0 && ally.mapId === player.mapId && Math.hypot(ally.x - player.x, ally.y - player.y) <= 450) {
        const sharedAmt = Math.max(1, Math.round(finalAmount * 0.40));
        finalAmount = Math.max(1, finalAmount - sharedAmt);
        this.damagePlayer(ally, sharedAmt, { ...opts, _fromBodyguardShare: true }, `${source} (Guarda-Costas)`);
      }
    }
    const res = player.takeDamage(finalAmount, isMagic, opts);
    if (player._lastShieldBroken && !player.isDead) {
      const sb = player._lastShieldBroken;
      player._lastShieldBroken = null;
      for (const mon of this.monsters.values()) {
        if (mon.mapId === player.mapId && mon.state !== "DEAD" && Math.hypot(mon.x - player.x, mon.y - player.y) <= sb.radius) {
          const mRes = mon.takeDamage(sb.damage, player, { isMagic: true });
          if (mRes?.isDead) this.handleMonsterDeath(mon, player);
        }
      }
      this.io?.to(player.mapId).emit("skill_used", {
        playerId: player.id,
        skillId: "geralt_4_explode",
        skillName: "Quen: Explosão",
        vfx_key: "pvfx:explosions/holy-explosion",
        x: player.x,
        y: player.y,
        targetX: player.x,
        targetY: player.y,
        targetMode: "aoe_self",
        aoeRadius: sb.radius
      });
    }
    if (res.isDead && !player.deathHandled) {
      this.handlePlayerDeath(player, source, opts?.killerMonster || null);
    }
    return res;
  }

  spawnTemporaryAllySummon(ownerPlayer, opts = {}) {
    if (!ownerPlayer || !ownerPlayer.mapId) return null;
    const baseTpl = gameData.monsters.get(opts.templateId) || gameData.monsters.get("harpia") || gameData.monsters.get("aparicao");
    if (!baseTpl) return null;
    const instId = `ally_sum_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const isOwl = opts.allyRole === "coruja_arcana" || opts.templateId === "coruja_arcana";
    const sum = new Monster(
      instId,
      {
        ...baseTpl,
        name: opts.name || baseTpl.name,
        sprite_key: opts.spriteKey || (isOwl ? "coruja_arcana" : baseTpl.sprite_key),
        is_boss: 0
      },
      ownerPlayer.mapId,
      ownerPlayer.x + 28,
      ownerPlayer.y + 12,
      this.mapManager,
      this
    );
    sum.isTemporarySummon = true;
    sum.isAlliedSummon = true;
    sum.isAllyPet = true;
    sum.allyRole = opts.allyRole || (isOwl ? "coruja_arcana" : "ally_summon");
    sum.ownerPlayerId = ownerPlayer.id;
    sum.expReward = 0;
    sum.expiresAt = Date.now() + (Number(opts.durationSec || 25) * 1000);
    sum.attackRange = isOwl ? 210 : (sum.attackRange || 55);
    sum.attackCooldown = isOwl ? 2200 : (sum.attackCooldown || 1200);
    sum.attack = Math.max(18, Math.round((ownerPlayer.magicAtk || ownerPlayer.attack || 35) * 0.85));
    this.monsters.set(instId, sum);
    return sum;
  }

  processMapTileHazardsAndPortals(player, now = Date.now()) {
    if (!player) return;
    if (player.slimeRootUntil && now >= player.slimeRootUntil) {
      player.slimeRootUntil = 0;
      player.slimeImmunityUntil = now + 2500;
      if (player.socketId) {
        this.io?.to(player.socketId).emit("slime_root_ended");
      }
    }
    if (player.isDead || player.hp <= 0) return;

    const map = this.mapManager?.getMap?.(player.mapId);
    if (!map) return;
    const mapScale = Number(map.mapScale || map.data?.map_scale || 1.0);
    const tx = Math.floor(player.x / (32 * mapScale));
    const ty = Math.floor(player.y / (32 * mapScale));

    // 1. Gosma paralisante de 5s em Callejan (dlc_callejan)
    if (player.mapId === "dlc_callejan" && !player.slimeRootUntil && !(player.slimeImmunityUntil && now < player.slimeImmunityUntil)) {
      const slimeList = Array.isArray(map.data?.slimeTiles) && map.data.slimeTiles.length > 0
        ? map.data.slimeTiles
        : [
            { x: 7, y: 10 }, { x: 7, y: 11 }, { x: 7, y: 13 }, { x: 9, y: 15 }, { x: 10, y: 16 }, { x: 12, y: 7 },
            { x: 16, y: 13 }, { x: 17, y: 13 }, { x: 24, y: 13 }, { x: 25, y: 13 }, { x: 26, y: 13 }, { x: 29, y: 17 },
            { x: 31, y: 16 }, { x: 34, y: 13 }, { x: 34, y: 10 }, { x: 32, y: 9 }, { x: 33, y: 9 }
          ];
      if (slimeList.some((st) => Number(st.x) === tx && Number(st.y) === ty)) {
        player.slimeRootUntil = now + 5000;
        player.isMoving = false;
        if (player.socketId) {
          this.io?.to(player.socketId).emit("slime_root_started", { durationMs: 5000, endsAt: player.slimeRootUntil });
        }
        return;
      }
    }

    // 2. Portais de toque no mesmo mapa e Espelhos Invisíveis (undvik_skellige / dlc_casa_das_lagrimas)
    if (player._portalCooldownUntil && now < player._portalCooldownUntil) return;
    if (player.slimeRootUntil && now < player.slimeRootUntil) return;
    const events = Array.isArray(map.events) ? map.events : (Array.isArray(map.data?.events) ? map.data.events : []);
    for (const ev of events) {
      if (!ev || Number(ev.trigger) !== 1 || ev.confirmText) continue;
      const acts = ev.thenActions || ev.actions || ev.commands || [];
      for (const act of acts) {
        if (!act) continue;
        if ((act.type === "teleport" || act.code === "TRANSFER_PLAYER") && (!act.mapId || act.mapId === player.mapId)) {
          const ex = Number(ev.x) || 0;
          const ey = Number(ev.y) || 0;
          const ew = Math.max(1, Number(ev.width) || 1);
          const eh = Math.max(1, Number(ev.height) || 1);
          if (tx >= ex && tx < ex + ew && ty >= ey && ty < ey + eh) {
            const destX = Math.round(((Number(act.x) || 15) * 32 + 16) * mapScale);
            const destY = Math.round(((Number(act.y) || 15) * 32 + 16) * mapScale);
            player._portalCooldownUntil = now + 800;
            player.x = destX;
            player.y = destY;
            player.isMoving = false;
            player.resetMovementBudget?.();
            if (player.socketId) {
              this.io?.to(player.socketId).emit("event_actions", { actions: [{ type: "teleport", x: destX, y: destY }] });
            }
            return;
          }
        } else if (act.type === "mirror_random_teleport") {
          const mx = ((Number(ev.x) || 0) * 32 + 16) * mapScale;
          const my = ((Number(ev.y) || 0) * 32 + 16) * mapScale;
          const dist = Math.hypot(player.x - mx, player.y - my);
          if (dist <= 46 * mapScale) {
            const targets = Array.isArray(act.targets) && act.targets.length > 0
              ? act.targets
              : [{ x: 19, y: 8 }, { x: 19, y: 7 }, { x: 21, y: 6 }, { x: 22, y: 5 }];
            const chosen = targets[Math.floor(Math.random() * targets.length)];
            const destX = Math.round((Number(chosen.x) * 32 + 16) * mapScale);
            const destY = Math.round((Number(chosen.y) * 32 + 16) * mapScale);
            player._portalCooldownUntil = now + 900;
            player.x = destX;
            player.y = destY;
            player.isMoving = false;
            player.resetMovementBudget?.();
            if (player.socketId) {
              this.io?.to(player.socketId).emit("event_actions", { actions: [{ type: "teleport", x: destX, y: destY }] });
              this.io?.to(player.socketId).emit("mirror_teleport_flash", { x: destX, y: destY });
            }
            return;
          }
        }
      }
    }
  }

  cleanupLocalCowPunisher(playerId) {
    if (!playerId) return;
    for (const [mid, m] of this.monsters.entries()) {
      if (m && m.isLocalCowPunisher && (m.ownerPlayerId === playerId || m.localOwnerPlayerId === playerId)) {
        this.monsters.delete(mid);
      }
    }
  }

  handlePlayerDeath(player, killerName = "Inimigo", killerMonster = null) {
    if (!player || player.deathHandled) return;
    player.deathHandled = true;
    this.cleanupLocalCowPunisher(player.id);
    this.onGaunterPlayerDeath(player);
    for (const p of this.players.values()) {
      if (p.id !== player.id && !p.isDead && p.hp > 0 && p.mapId === player.mapId && p.heroId === "vlodimir") {
        p._vlodimirVengeanceStacks = Math.min(2, (p._vlodimirVengeanceStacks || 0) + 1);
        p._vlodimirVengeanceUntil = Date.now() + 12000;
        p.applyCC("fury", 12000);
        if (p.socketId) {
          this.io.to(p.socketId).emit("system_event", { category: "combat", text: `👻 Vingança Espectral (${p._vlodimirVengeanceStacks}x): +${p._vlodimirVengeanceStacks * 20}% de dano por 12s!` });
        }
      }
    }
    player.buffs?.delete("necro_antiheal");
    player.buffs?.delete("charm_ally_attack");
    // Liche (<34% HP): se abater um jogador durante a janela intangível de 20s, cura 50% do HP máximo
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
      player.flags[`encountered_${killerMonCode}`] = true;
      if (killerMonCode === "dlc_corvino" && player.mapId === "dlc_castelo_rhys") {
        player.flags.diedToCorvinoInRhys = true;
        player.markDirty?.("flags");
      }
      if (killerMonCode === "dlc_mabel" && player.mapId === "dlc_callejan") {
        player.flags.dlc_vespera_kills = {};
        player.markDirty?.("flags");
        db.execute({
          sql: "UPDATE character_quests SET progress = 0, updated_at = CURRENT_TIMESTAMP WHERE character_id = ? AND quest_id = 'q_dlc_04' AND status = 'active'",
          args: [player.id]
        }).catch(() => {});
        this.io.to(player.socketId).emit("quest_progress", { questId: "q_dlc_04", progress: 0, targetCount: 3 });
        this.io.to(player.socketId).emit("system_event", {
          category: "system",
          text: "💀 Você foi derrotado pela Feiticeira Mabel! O progresso da missão de Véspera foi zerado."
        });
      }
      this.io.to(player.socketId).emit("bestiary_updated", { code: killerMonCode, deaths: player.flags[deathKey] });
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
      try {
        player.deathHandled = false;
        if (this.players.get(player.socketId) === player) {
          this.respawnPlayer(player);
        }
      } catch (respErr) {
        console.error(`[Respawn] Erro ao renascer ${player?.name}:`, respErr.message);
      }
    }, 5000);
  }

  findFreeSpawnPoint(mapId, baseX, baseY, _excludePlayerId = null) {
    const mm = this.mapManager;
    if (!mm) return { x: Math.round(baseX), y: Math.round(baseY) };
    return mm.findNearestWalkableTile(mapId, baseX, baseY);
  }

  respawnPlayer(player) {
    const map = this.mapManager?.getMap?.(player.mapId);
    const fbX = map?.spawnX || 600;
    const fbY = map?.spawnY || 620;
    let freePos = null;
    try {
      const activePlayers = Array.from(this.players.values());
      freePos = resolveSafeSpawn(this.mapManager, map, null, {
        activePlayers,
        excludePlayerId: player.id
      });
      if (!freePos) {
        freePos = this.findFreeSpawnPoint(player.mapId, fbX, fbY, player.id);
      }
    } catch {
      freePos = null;
    }
    const spawnX = Number.isFinite(freePos?.x) ? freePos.x : fbX;
    const spawnY = Number.isFinite(freePos?.y) ? freePos.y : fbY;
    player.respawn(spawnX, spawnY);
    player.isDead = false;
    player.facing = "down";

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
      facing: player.facing,
      spawnProtectionUntil: player.spawnProtectionUntil
    });
    PersistenceManager.savePlayer(player);
    console.log(`[Respawn] Jogador ${player.name} renasceu no mapa ${player.mapId} (${spawnX}, ${spawnY}) com 2s de proteção.`);
    this.arenaManager?.onPlayerRespawnInArena(player);
  }

  spawnNecromancyPet(player) {
    if (!player) return null;
    // Remove mascote anterior do mesmo dono para evitar acúmulo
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
    const petTemplate = {
      ...tpl,
      name: `💀 ${tpl.name} (${player.name})`,
      is_boss: 0
    };
    const pet = new Monster(
      petId,
      tpl.id || tpl.code || "lobo",
      Math.round(player.x - 36),
      Math.round(player.y + 18),
      player.mapId,
      petTemplate,
      this.mapManager
    );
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

    // Regra especial de Instância de Conjunção: TODOS os drops rolados individualmente com % fixa (ex: 50%)
    const forcedPct = Number(monster?.forceAllDropsChancePct || 0);
    if (forcedPct > 0) {
      const awardedDrops = [];
      for (const rule of rules) {
        if (Math.random() * 100 <= forcedPct) {
          const minQ = Math.max(1, Number(rule.min_quantity || 1));
          const maxQ = Math.max(minQ, Number(rule.max_quantity || minQ));
          const qty = Math.max(1, Math.floor(Math.random() * (maxQ - minQ + 1)) + minQ);
          if (rule.item_id === "item_gold") {
            if (qty > 0) awardedDrops.push({ itemId: "item_gold", quantity: qty });
            continue;
          }
          if (rule.item_id === "item_florins" || rule.item_id === "florins") {
            if (qty > 0) awardedDrops.push({ itemId: "item_florins", quantity: qty });
            continue;
          }
          const item = this.loot.itemsCache.get(rule.item_id) || gameData.items?.get(rule.item_id);
          if (!item || item.status === "unimplemented") continue;
          const res = await PersistenceManager.addItemToInventory(recipient.id, item.id, qty, recipient.maxInventorySlots || 60);
          if (res?.success) {
            awardedDrops.push({
              itemId: item.id,
              name: item.name,
              code: item.code,
              type: item.type,
              icon: item.icon,
              quantity: qty,
              slotIndex: res.slotIndex
            });
          } else if (res?.reason === "FULL") {
            const mailId = `mail_loot_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
            try {
              const mailRes = await db.execute({
                sql: "INSERT INTO mail (id, to_character_id, from_name, subject, body, gold, items, expires_at) VALUES (?, ?, 'Espólio de Conjunção', ?, ?, 0, ?, datetime('now', '+30 days'))",
                args: [mailId, recipient.id, `Mochila Cheia: ${item.name}`, `Sua mochila estava cheia. ${qty}x ${item.name} enviado ao correio.`, JSON.stringify([{ itemId: item.id, qty }])]
              });
              if ((mailRes?.rowsAffected ?? 0) > 0) {
                awardedDrops.push({ itemId: item.id, name: item.name, code: item.code, type: item.type, icon: item.icon, quantity: qty, sentToMail: true });
              }
            } catch (mailErr) {
              console.error("[Loot] Falha ao enviar item de conjunção ao correio:", mailErr.message);
            }
          }
        }
      }
      return awardedDrops;
    }

    const goldRules = rules.filter((r) => r.item_id === "item_gold");
    const florinsRules = rules.filter((r) => r.item_id === "item_florins" || r.item_id === "florins");
    const itemRules = rules.filter((r) => r.item_id !== "item_gold" && r.item_id !== "item_florins" && r.item_id !== "florins");
    const totalItemWeight = itemRules.reduce((acc, r) => acc + Number(r.drop_chance_percent || 0), 0);

    // Fallback para monstros preservados que ainda usam regras independentes (> 100%)
    if (totalItemWeight > 100.5) {
      return this.loot.processMonsterDrop(monster, recipient);
    }

    const awardedDrops = [];
    const eqPassives = recipient.getEquippedPassives ? recipient.getEquippedPassives() : {};
    const hasAssassinoBoots = (recipient.inventory || []).some((i) => Number(i.equipped) === 1 && i.item_id === "bot_assassino");
    const hasMilFloresBoots = (recipient.inventory || []).some((i) => Number(i.equipped) === 1 && i.item_id === "bot_mil_flores");
    const isBoss = Boolean(monster.isBoss || monster.template?.is_boss);

    // 1. Ouro independente (item_gold)
    for (const gr of goldRules) {
      if (Math.random() * 100 <= Number(gr.drop_chance_percent || 0)) {
        const minQ = Math.max(1, Number(gr.min_quantity || 1));
        const maxQ = Math.max(minQ, Number(gr.max_quantity || minQ));
        let qty = Math.max(1, Math.floor(Math.random() * (maxQ - minQ + 1)) + minQ);
        if (eqPassives.goldPlus10) qty = Math.round(qty * 1.10);
        if (hasAssassinoBoots) qty = Math.round(qty * 1.10);
        if (qty > 0) awardedDrops.push({ itemId: "item_gold", quantity: qty });
      }
    }

    // 1.5. Florins independentes (item_florins) -> creditado diretamente em users.florins
    for (const fr of florinsRules) {
      if (Math.random() * 100 <= Number(fr.drop_chance_percent || 0)) {
        const minQ = Math.max(1, Number(fr.min_quantity || 1));
        const maxQ = Math.max(minQ, Number(fr.max_quantity || minQ));
        const qty = Math.max(1, Math.floor(Math.random() * (maxQ - minQ + 1)) + minQ);
        if (qty > 0) awardedDrops.push({ itemId: "item_florins", quantity: qty });
      }
    }

    // 2. Roleta Ponderada 100% (1 único sorteio de 0..100 para os itens da loot_tables)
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
          const minQ = Math.max(1, Number(chosenRule.min_quantity || 1));
          const maxQ = Math.max(minQ, Number(chosenRule.max_quantity || minQ));
          const qty = Math.max(1, Math.floor(Math.random() * (maxQ - minQ + 1)) + minQ);
          const res = await PersistenceManager.addItemToInventory(recipient.id, item.id, qty, recipient.maxInventorySlots || 60);
          if (res?.success) {
            awardedDrops.push({
              itemId: item.id,
              name: item.name,
              code: item.code,
              type: item.type,
              icon: item.icon,
              quantity: qty,
              slotIndex: res.slotIndex
            });
          } else if (res?.reason === "FULL") {
            const mailId = `mail_loot_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
            try {
              const mailRes = await db.execute({
                sql: "INSERT INTO mail (id, to_character_id, from_name, subject, body, gold, items, expires_at) VALUES (?, ?, 'Espólio de Caça', ?, ?, 0, ?, datetime('now', '+30 days'))",
                args: [mailId, recipient.id, `Mochila Cheia: ${item.name}`, `Sua mochila estava cheia. ${qty}x ${item.name} enviado ao correio.`, JSON.stringify([{ itemId: item.id, qty }])]
              });
              if ((mailRes?.rowsAffected ?? 0) > 0) {
                awardedDrops.push({ itemId: item.id, name: item.name, code: item.code, type: item.type, icon: item.icon, quantity: qty, sentToMail: true });
              }
            } catch (mailErr) {
              console.error("[Loot] Falha ao enviar item ao correio (mochila cheia):", mailErr.message);
            }
          }
        }
      }
    }
    return awardedDrops;
  }

  async handleMonsterDeath(monster, killerPlayer) {
    // Idempotência estrita: impede morte duplicada, zumbi com 0 HP ou recompensa em clone errado
    if (!monster || monster._deathHandled || monster._wrongClone || monster.isWrongClone) return;
    const nowDeath = Date.now();
    monster._deathHandled = true;
    monster.hp = 0;
    monster.state = "DEAD";
    monster.isMoving = false;
    monster.targetPlayerId = null;

    try {
      if (!killerPlayer) {
        let bestId = null;
        let bestDmg = -1;
        for (const [pId, dmgVal] of (monster.damageContributors?.entries() || [])) {
          if (dmgVal > bestDmg && this.findPlayerById(pId)) {
            bestDmg = dmgVal;
            bestId = pId;
          }
        }
        killerPlayer = (bestId && this.findPlayerById(bestId))
          || (monster.ownerPlayerId && this.findPlayerById(monster.ownerPlayerId))
          || null;
      }

      if (killerPlayer) {
        WitcherItemEffects.onKill(killerPlayer, monster);
        if (!killerPlayer.killedTemplatesByMap) killerPlayer.killedTemplatesByMap = new Map();
        if (!killerPlayer.killedTemplatesByMap.has(monster.mapId)) killerPlayer.killedTemplatesByMap.set(monster.mapId, new Set());
        killerPlayer.killedTemplatesByMap.get(monster.mapId).add(monster.templateId);

        // Evento Local das 6 Vacas no Pomar Branco -> Chorabash privado para o invocador
        const monCode = String(monster.code || monster.templateId || "").toLowerCase();
        if (monster.mapId === "pomarbranco" && monCode === "vaca") {
          killerPlayer.pomarCowKills = Number(killerPlayer.pomarCowKills || 0) + 1;
          if (killerPlayer.pomarCowKills >= 6) {
            let hasActivePunisher = false;
            for (const om of this.monsters.values()) {
              if (om && om.isLocalCowPunisher && om.state !== "DEAD" && om.ownerPlayerId === killerPlayer.id) {
                hasActivePunisher = true;
                break;
              }
            }
            if (!hasActivePunisher) {
              killerPlayer.pomarCowKills = 0;
              const choraTpl = gameData.monsters?.get?.("chorabash") || {
                id: "chorabash",
                code: "chorabash",
                name: "Chorabash",
                level: 136,
                max_hp: 141600,
                attack_power: 2850,
                defense: 485,
                move_speed: 140,
                aggro_radius: 320,
                attack_range: 82,
                attack_cooldown_ms: 980,
                exp_reward: 0,
                sprite_key: "newchorabashe",
                scale: 0.8008,
                is_boss: 1,
                tier: "boss"
              };
              const spawnPt = this.findFreeSpawnPoint("pomarbranco", Math.round(killerPlayer.x + 80), Math.round(killerPlayer.y), killerPlayer.id);
              const choraId = `cow_punisher_${killerPlayer.id}_${Date.now()}`;
              const choraMon = new Monster(
                choraId,
                "chorabash",
                spawnPt.x,
                spawnPt.y,
                "pomarbranco",
                { ...choraTpl, name: "Chorabash (Vingança Bovina)" },
                this.mapManager
              );
              choraMon.gameEngine = this;
              choraMon.ownerPlayerId = killerPlayer.id;
              choraMon.localOwnerPlayerId = killerPlayer.id;
              choraMon.isLocalCowPunisher = true;
              choraMon.isTemporarySummon = true;
              choraMon.noRespawn = true;
              choraMon.behavior = "aggressive";
              choraMon.isAggressive = true;
              choraMon.aggroRadius = 2400;
              choraMon.chaseRadius = 4000;
              choraMon.targetPlayerId = killerPlayer.id;
              choraMon.state = "CHASE";
              this.monsters.set(choraId, choraMon);

              if (killerPlayer.socketId) {
                const warnMsg = "Você abateu vacas demais no Pomar Branco! Um Chorabash emergiu das sombras para caçá-lo!";
                this.io.to(killerPlayer.socketId).emit("system_event", { category: "combat", text: warnMsg });
                this.io.to(killerPlayer.socketId).emit("cow_punisher_spawned", { monsterId: choraId, text: warnMsg });
              }
            }
          }
        }
      }

      // Limpa necro_antiheal, invocações e clones órfãos do boss abatido
      this.onBossReset(monster);

      // Necroso: deathExplodeTargetHpPct (ao morrer explode tirando X% do HP atual de quem matou)
      if (monster.specialBehaviors?.deathExplodeTargetHpPct > 0 && killerPlayer && !killerPlayer.isDead) {
        const deathVfx = monster.specialBehaviors.deathExplodeVfx || "pvfx:explode/blood-rot";
        this.io.to(monster.mapId).emit("combat_event", {
          type: "skill_vfx",
          vfx_key: deathVfx,
          x: monster.x,
          y: monster.y,
          aoeRadius: 110
        });
        const pct = Number(monster.specialBehaviors.deathExplodeTargetHpPct) / 100;
        const expDmg = Math.max(1, Math.round(killerPlayer.hp * pct));
        const pRes = this.damagePlayer(killerPlayer, expDmg, { isMagic: true }, `${monster.template.name} (Explosão)`);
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

      // Barghest: assistNearbyOnDeath (chama monstro próximo da mesma espécie para atacar quem matou)
      if (monster.specialBehaviors?.assistNearbyOnDeath && killerPlayer && !killerPlayer.isDead && !(killerPlayer.aggroIsolationUntil && Date.now() < killerPlayer.aggroIsolationUntil)) {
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

      // Evento Global: Filho da Puta Júnior -> Ouro digno de boss para TODOS que causaram dano
      if (monster.isJuniorEscapeBoss) {
        const contributors = new Set();
        if (killerPlayer?.id) contributors.add(killerPlayer.id);
        for (const [pId, dmg] of (monster.damageContributors?.entries() || [])) {
          if (dmg > 0) contributors.add(pId);
        }
        const mapMaxLv = Math.max(1, Number(monster.juniorMaxLevel || monster.level || 10));
        const goldReward = Math.round(1200 + Math.pow(mapMaxLv, 1.45) * 42);
        const winners = [];
        for (const pId of contributors) {
          const p = this.findPlayerById(pId);
          if (!p) continue;
          const earned = await PersistenceManager.earnGold(p, goldReward, "junior_event_reward").catch(() => null);
          if (p.socketId) {
            this.io.to(p.socketId).emit("gold_gained", { amount: goldReward, totalGold: earned?.gold ?? p.gold });
            this.io.to(p.socketId).emit("self_stats", p.toSelfStats());
            this.io.to(p.socketId).emit("system_event", {
              category: "reward",
              text: `Filho da Puta Júnior derrotado em ${monster.juniorMapName || monster.mapId}! Você recebeu +${goldReward} Coroas!`
            });
          }
          winners.push(p.name);
        }
        this.io.emit("system_event", {
          category: "world_boss",
          text: `AVISO GLOBAL: Filho da Puta Júnior foi interceptado e derrotado em ${monster.juniorMapName || monster.mapId}! (${winners.length} participante(s) premiado(s))`
        });
        this.monsters.delete(monster.instanceId);
        return;
      }

      // Remove invocações temporárias ou monstros de Caçada (zero respawn)
      if (monster.isTemporarySummon) {
        this.monsters.delete(monster.instanceId);
        return;
      }
      if (monster.isHuntEventMonster || monster.noRespawn) {
        this.monsters.delete(monster.instanceId);
        if (monster.isHuntEventMonster && this.huntEvent.status === "active") {
          this.huntEvent.monsterIds.delete(monster.instanceId);
          this.huntEvent.killedMonsters += 1;
          this.huntEvent.remainingMonsters = this.huntEvent.monsterIds.size;
          this.io?.to(this.huntEvent.mapId).emit("hunt_event_state", this.getHuntEventState());
          if (this.huntEvent.remainingMonsters <= 0) {
            this.finishHuntEvent(true).catch((e) => console.error("[HuntEvent] finish error:", e));
          }
        }
        if (monster.isConjunctionBoss && this.conjunctionInstances.has(monster.mapId)) {
          const inst = this.conjunctionInstances.get(monster.mapId);
          inst.bossDefeated = true;
          this.broadcastConjunctionState(monster.mapId);
          this.io?.to(monster.mapId).emit("system_event", {
            category: "quest",
            text: `🏆 ${monster.template?.name || "Boss"} foi derrotado! Todos os drops tiveram 50% de chance. Colete seu espólio e clique em "🚪 Sair para o Pomar Branco".`
          });
        }
      }
      // 0. Passiva de Explosão Mortal ao Morrer
      if (monster.specialBehaviors && monster.specialBehaviors.explodeOnDeath) {
        const exp = typeof monster.specialBehaviors.explodeOnDeath === "object" ? monster.specialBehaviors.explodeOnDeath : {};
        const meleeOnly = Boolean(exp.meleeOnly || monster.specialBehaviors.deathExplodeMeleeOnly);
        const killerDist = killerPlayer ? Math.hypot(killerPlayer.x - monster.x, killerPlayer.y - monster.y) : Infinity;
        if (!meleeOnly || killerDist <= 95) {
          const radius = exp.radius || 100;
          const dmg = exp.damage || 80;
          const mCodeLow = String(monster.code || monster.templateId || "").toLowerCase();
          const isRotfiend = mCodeLow.includes("rotfiend");
          const expVfx = exp.vfx || monster.specialBehaviors.deathExplodeVfx || (isRotfiend ? "pvfx:explode/blood-rot" : "pvfx:explode/acid-burst");
          const expX = monster.x;
          const expY = monster.y;
          const expMapId = monster.mapId;
          const expName = `${monster.template.name} (Explosão Mortal)`;
          const delayMs = Number(exp.delayMs ?? (isRotfiend ? 1000 : 0));
          const expDebuff = exp.debuff || null;
          const expDebuffDur = Number(exp.debuffDurationMs || 3000);

          this.io.to(expMapId).emit("combat_event", {
            type: "skill_vfx",
            vfx_key: expVfx,
            x: expX,
            y: expY,
            aoeRadius: radius
          });

          const applyDeathExplosionDmg = () => {
            for (const p of this.players.values()) {
              if (p.mapId === expMapId && p.hp > 0 && !p.isDead) {
                if (p.spawnProtectionUntil && Date.now() < p.spawnProtectionUntil) continue;
                if (this.mapManager?.isInSafeZone(p.mapId, p.x, p.y)) continue;
                if (typeof monster.isPlayerEngagedInFight === "function" && !monster.isPlayerEngagedInFight(p, this.players)) continue;
                const d = Math.hypot(p.x - expX, p.y - expY);
                if (d <= radius) {
                  const pRes = this.damagePlayer(p, dmg, {}, `${monster.template.name} (Explosão)`);
                  if (expDebuff) p.applyCC?.(expDebuff, expDebuffDur);
                  this.io.to(expMapId).emit("combat_event", {
                    type: "monster_attack",
                    monsterId: monster.instanceId,
                    monsterName: expName,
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
          };

          if (delayMs > 0) {
            setTimeout(applyDeathExplosionDmg, delayMs);
          } else {
            applyDeathExplosionDmg();
          }
        }
      }

      // 1. Coleta todos os jogadores que contribuíram com dano e seus aliados de grupo no mesmo mapa
      const eligiblePlayersMap = new Map();

      if (killerPlayer?.id) {
        eligiblePlayersMap.set(killerPlayer.id, killerPlayer);
        if (!monster.damageContributors.has(killerPlayer.id)) {
          monster.damageContributors.set(killerPlayer.id, 1);
        }
      }

      const minContribDmg = Math.max(1, (monster.maxHp || 1) * 0.03);
      const isPlayerQualified = (p) => {
        if (!p || p.mapId !== monster.mapId) return false;
        if (monster.isConjunctionBoss) return true;
        if (killerPlayer?.id && p.id === killerPlayer.id) return true;
        const dealt = Number(monster.damageContributors.get(p.id) || 0);
        if (dealt >= minContribDmg) return true;
        const distP = Math.hypot(p.x - monster.x, p.y - monster.y);
        const recentCombat = (nowDeath - Number(p.lastCombatTime || 0)) <= 20000;
        return distP <= 650 && recentCombat;
      };
      const isLootQualified = (p) => {
        if (!p || p.mapId !== monster.mapId) return false;
        if (monster.isConjunctionBoss) return true;
        const dealt = Number(monster.damageContributors.get(p.id) || 0);
        if (dealt >= minContribDmg) return true;
        if (killerPlayer?.id && p.id === killerPlayer.id && (dealt > 0 || monster.damageContributors.size <= 1)) return true;
        if (p.partyId && (nowDeath - Number(p.lastCombatTime || 0)) <= 15000 && Math.hypot(p.x - monster.x, p.y - monster.y) <= 650) {
          for (const cid of monster.damageContributors.keys()) {
            const cp = this.findPlayerById(cid);
            if (cp && cp.partyId === p.partyId && Number(monster.damageContributors.get(cid) || 0) >= minContribDmg) {
              return true;
            }
          }
        }
        return false;
      };

      // Adiciona todos os contribuidores de dano qualificados no mapa do monstro
      for (const pId of monster.damageContributors.keys()) {
        const p = this.findPlayerById(pId);
        if (p && isPlayerQualified(p)) {
          eligiblePlayersMap.set(p.id, p);
        }
      }

      // Compartilhamento com aliados de grupo no mesmo mapa que participaram do combate ou estão próximos em combate recente
      for (const player of Array.from(eligiblePlayersMap.values())) {
        if (player.partyId && this.parties.has(player.partyId)) {
          const party = this.parties.get(player.partyId);
          for (const memId of party.members) {
            const p = this.findPlayerById(memId);
            if (p && isPlayerQualified(p)) {
              eligiblePlayersMap.set(p.id, p);
            }
          }
        }
      }

      const allEligible = Array.from(eligiblePlayersMap.values());

      // Curva de EXP Dinâmica com Anti-Farm por jogador (diff = player.level - monLvl)
      const monLvl = Number(monster.level || monster.template?.level || 1);
      const partyBonus = allEligible.length > 1 ? 1 + Math.min(0.4, (allEligible.length - 1) * 0.1) : 1.0;
      const baseSplitExp = allEligible.length > 0 ? ((monster.exp * partyBonus) / allEligible.length) : 0;

      // Fase 5 (5.11): Direito ao loot por maior dano causado (fallback killerPlayer)
      let topDamagePlayer = killerPlayer || allEligible[0] || null;
      let topDamageVal = -1;
      for (const [pId, dmgVal] of monster.damageContributors.entries()) {
        if (dmgVal > topDamageVal && eligiblePlayersMap.has(pId)) {
          topDamageVal = dmgVal;
          topDamagePlayer = eligiblePlayersMap.get(pId);
        }
      }

      // Atualiza progresso de character_quests (5.10) com RETURNING para emitir apenas quando houver mudança real
      const monCodeForQuest = monster.template?.code || monster.code || "";
      const monIdForQuest = monster.template?.id || monCodeForQuest;
      if (monCodeForQuest || monIdForQuest) {
        await Promise.all(allEligible.map(async (p) => {
          try {
            const qRes = await db.execute({
              sql: `UPDATE character_quests
                    SET progress = MIN(target_count, progress + 1), updated_at = CURRENT_TIMESTAMP
                    WHERE character_id = ? AND status = 'active' AND progress < target_count
                      AND quest_id IN (
                        SELECT id FROM game_quests
                        WHERE target_monster_code IN (?, ?) OR target_id IN (?, ?) OR target_type IN (?, ?)
                           OR target_type = 'kill_any_monster'
                           OR (target_type = 'kill_any_in_map' AND map_id = ?)
                      )
                    RETURNING quest_id, progress, target_count`,
              args: [p.id, monCodeForQuest, monIdForQuest, monCodeForQuest, monIdForQuest, monCodeForQuest, monIdForQuest, monster.mapId]
            });
            for (const qr of qRes?.rows || []) {
              this.io.to(p.socketId).emit("quest_progress", {
                questId: qr.quest_id,
                progress: Number(qr.progress || 0),
                targetCount: Number(qr.target_count || 1)
              });
            }
            if (p.getEquippedPassives?.().meliteleSword) {
              if (!p.flags || typeof p.flags !== "object") p.flags = {};
              p.flags.melitele_kills = Number(p.flags.melitele_kills || 0) + 1;
              p.recalculateStats?.();
              await db.execute({
                sql: "UPDATE characters SET flags = ? WHERE id = ?",
                args: [JSON.stringify(p.flags), p.id]
              });
              const dRes = await db.execute({
                sql: "UPDATE character_quests SET progress = MIN(target_count, progress + 1), updated_at = CURRENT_TIMESTAMP WHERE character_id = ? AND quest_id = 'q_diana_espada' AND status = 'active' AND progress < target_count RETURNING quest_id, progress, target_count",
                args: [p.id]
              });
              for (const dr of dRes.rows || []) {
                this.io.to(p.socketId).emit("quest_progress", {
                  questId: dr.quest_id,
                  progress: Number(dr.progress || 0),
                  targetCount: Number(dr.target_count || 20)
                });
              }
              this.io.to(p.socketId).emit("self_stats", p.toSelfStats());
            }
            const isBossKill = Boolean(monster.isBoss || monster.template?.is_boss || monster.template?.isBoss);
            if (String(monCodeForQuest).startsWith("dlc_") && !monster.isAlexClone && !monster.specialBehaviors?.isAlexClone) {
              if (!p.flags || typeof p.flags !== "object") p.flags = {};
              if (!p.flags.dlc_kills || typeof p.flags.dlc_kills !== "object") p.flags.dlc_kills = {};
              p.flags.dlc_kills[monCodeForQuest] = Number(p.flags.dlc_kills[monCodeForQuest] || 0) + 1;
              const dk = p.flags.dlc_kills;
              const unlockedSet = new Set(Array.isArray(p.flags.unlocked_maps) ? p.flags.unlocked_maps : []);
              if (Number(dk.dlc_boss_lugubre || 0) >= 1) unlockedSet.add("dlc_vattweir");
              if (Number(dk.dlc_escuridao_templo || 0) >= 1) unlockedSet.add("dlc_tauren_sodden");
              if (Number(dk.dlc_rainha_branca || 0) >= 1) unlockedSet.add("dlc_callejan");
              if (Number(dk.dlc_shaw_okami || 0) >= 1) unlockedSet.add("dlc_casa_das_lagrimas");
              if (Number(dk.dlc_obake || 0) >= 2 && Number(dk.dlc_prestcha || 0) >= 2 && Number(dk.dlc_helel || 0) >= 2) unlockedSet.add("dlc_kaer_levr");
              if (Number(dk.dlc_boss_nargor || 0) >= 1) unlockedSet.add("dlc_castelo_rhys");
              if (Number(dk.dlc_etereo_darko || 0) >= 2) unlockedSet.add("dlc_caed_myrkvid");
              if (Number(dk.dlc_nightfall || 0) >= 1) unlockedSet.add("dlc_gruta_do_diabo");
              if (Number(dk.dlc_boss_verdum || 0) >= 1) unlockedSet.add("dlc_fortaleza_primordial");
              p.flags.unlocked_maps = Array.from(unlockedSet);

              // Missão 2: Baltazar (10 Denvis em 120s sem matar outro monstro em Vattweir)
              if (monster.mapId === "dlc_vattweir") {
                const q2Res = await db.execute({
                  sql: "SELECT progress, target_count FROM character_quests WHERE character_id = ? AND quest_id = 'q_dlc_02' AND status = 'active' LIMIT 1",
                  args: [p.id]
                });
                if (q2Res.rows?.length && Number(q2Res.rows[0].progress || 0) < 10) {
                  const expired = Date.now() > Number(p.flags.dlc_baltazar_timer_end || 0);
                  if (expired || monCodeForQuest !== "dlc_denvis") {
                    p.flags.dlc_baltazar_timer_end = 0;
                    await db.execute({
                      sql: "UPDATE character_quests SET progress = 0, updated_at = CURRENT_TIMESTAMP WHERE character_id = ? AND quest_id = 'q_dlc_02' AND status = 'active'",
                      args: [p.id]
                    });
                    this.io.to(p.socketId).emit("quest_progress", { questId: "q_dlc_02", progress: 0, targetCount: 10 });
                    this.io.to(p.socketId).emit("dlc_baltazar_timer", { active: false });
                    this.io.to(p.socketId).emit("system_event", {
                      category: "system",
                      text: expired
                        ? "⏱️ O tempo de 2 minutos de Baltazar expirou! Fale com ele para reiniciar a tentativa."
                        : "❌ Você derrotou outro monstro em Vattweir! A tentativa de Baltazar falhou — fale com ele para reiniciar."
                    });
                  } else {
                    const nextProg = Math.min(10, Number(q2Res.rows[0].progress || 0) + 1);
                    await db.execute({
                      sql: "UPDATE character_quests SET progress = ?, updated_at = CURRENT_TIMESTAMP WHERE character_id = ? AND quest_id = 'q_dlc_02' AND status = 'active'",
                      args: [nextProg, p.id]
                    });
                    this.io.to(p.socketId).emit("quest_progress", { questId: "q_dlc_02", progress: nextProg, targetCount: 10 });
                    if (nextProg >= 10) {
                      p.flags.dlc_baltazar_timer_end = 0;
                      this.io.to(p.socketId).emit("dlc_baltazar_timer", { active: false });
                      this.io.to(p.socketId).emit("system_event", { category: "system", text: "✅ 10 Denvis derrotados a tempo! Volte até Baltazar." });
                    } else {
                      this.io.to(p.socketId).emit("dlc_baltazar_timer", {
                        active: true,
                        expiresAt: Number(p.flags.dlc_baltazar_timer_end || 0),
                        progress: nextProg,
                        target: 10
                      });
                    }
                  }
                }
              }

              // Missão 3: Rei Afflair (Rainha Branca sem matar cópias de Alex)
              if (monCodeForQuest === "dlc_rainha_branca" && !p.flags.dlc_afflair_failed) {
                const q3Res = await db.execute({
                  sql: "UPDATE character_quests SET progress = 1, updated_at = CURRENT_TIMESTAMP WHERE character_id = ? AND quest_id = 'q_dlc_03' AND status = 'active' AND progress < 1 RETURNING quest_id",
                  args: [p.id]
                });
                if (q3Res.rows?.length) {
                  this.io.to(p.socketId).emit("quest_progress", { questId: "q_dlc_03", progress: 1, targetCount: 1 });
                }
              }

              // Missão 4: Véspera (1 de cada em Callejan sem morrer para Mabel)
              if (["dlc_aspidochelone", "dlc_mabel", "dlc_shaw_okami"].includes(monCodeForQuest)) {
                const q4Res = await db.execute({
                  sql: "SELECT status FROM character_quests WHERE character_id = ? AND quest_id = 'q_dlc_04' AND status = 'active' LIMIT 1",
                  args: [p.id]
                });
                if (q4Res.rows?.length) {
                  if (!p.flags.dlc_vespera_kills || typeof p.flags.dlc_vespera_kills !== "object") p.flags.dlc_vespera_kills = {};
                  p.flags.dlc_vespera_kills[monCodeForQuest] = true;
                  const cnt = ["dlc_aspidochelone", "dlc_mabel", "dlc_shaw_okami"].filter((k) => p.flags.dlc_vespera_kills[k]).length;
                  await db.execute({
                    sql: "UPDATE character_quests SET progress = ?, updated_at = CURRENT_TIMESTAMP WHERE character_id = ? AND quest_id = 'q_dlc_04' AND status = 'active'",
                    args: [cnt, p.id]
                  });
                  this.io.to(p.socketId).emit("quest_progress", { questId: "q_dlc_04", progress: cnt, targetCount: 3 });
                }
              }

              // Missão 5: Lirienne (Helel com personagem feminina)
              if (monCodeForQuest === "dlc_helel") {
                const FEMALE_HEROES = new Set(["cerys", "ciri", "filippa", "fringilla", "keira", "priscilla", "shani", "syanna", "triss", "yennefer", "saskia", "vivienne"]);
                const q5Res = await db.execute({
                  sql: "SELECT status FROM character_quests WHERE character_id = ? AND quest_id = 'q_dlc_05' AND status = 'active' AND progress < 1 LIMIT 1",
                  args: [p.id]
                });
                if (q5Res.rows?.length) {
                  if (FEMALE_HEROES.has(String(p.heroId || "").toLowerCase())) {
                    await db.execute({
                      sql: "UPDATE character_quests SET progress = 1, updated_at = CURRENT_TIMESTAMP WHERE character_id = ? AND quest_id = 'q_dlc_05' AND status = 'active'",
                      args: [p.id]
                    });
                    this.io.to(p.socketId).emit("quest_progress", { questId: "q_dlc_05", progress: 1, targetCount: 1 });
                  } else {
                    this.io.to(p.socketId).emit("system_event", {
                      category: "system",
                      text: "⚠️ Para a missão de Lirienne, você precisa derrotar Helel usando uma personagem feminina!"
                    });
                  }
                }
              }

              // Missão 6: Noldorath (Nargor em grupo)
              if (monCodeForQuest === "dlc_boss_nargor") {
                const q6Res = await db.execute({
                  sql: "SELECT status FROM character_quests WHERE character_id = ? AND quest_id = 'q_dlc_06' AND status = 'active' AND progress < 1 LIMIT 1",
                  args: [p.id]
                });
                if (q6Res.rows?.length) {
                  const activeParty = p.partyId ? this.parties?.get(p.partyId) : null;
                  if (activeParty && activeParty.members && activeParty.members.size >= 2) {
                    await db.execute({
                      sql: "UPDATE character_quests SET progress = 1, updated_at = CURRENT_TIMESTAMP WHERE character_id = ? AND quest_id = 'q_dlc_06' AND status = 'active'",
                      args: [p.id]
                    });
                    this.io.to(p.socketId).emit("quest_progress", { questId: "q_dlc_06", progress: 1, targetCount: 1 });
                  } else {
                    this.io.to(p.socketId).emit("system_event", {
                      category: "system",
                      text: "⚠️ Nargor precisa ser derrotado em GRUPO (mínimo 2 membros) para concluir a missão de Noldorath!"
                    });
                  }
                }
              }

              await db.execute({
                sql: "UPDATE characters SET flags = ? WHERE id = ?",
                args: [JSON.stringify(p.flags), p.id]
              });
            } else if ((monster.isAlexClone || monster.specialBehaviors?.isAlexClone) && monster.mapId === "dlc_tauren_sodden") {
              const q3Res = await db.execute({
                sql: "SELECT status FROM character_quests WHERE character_id = ? AND quest_id = 'q_dlc_03' AND status = 'active' AND progress < 1 LIMIT 1",
                args: [p.id]
              });
              if (q3Res.rows?.length) {
                if (!p.flags || typeof p.flags !== "object") p.flags = {};
                p.flags.dlc_afflair_failed = true;
                await db.execute({
                  sql: "UPDATE characters SET flags = ? WHERE id = ?",
                  args: [JSON.stringify(p.flags), p.id]
                });
                this.io.to(p.socketId).emit("system_event", {
                  category: "system",
                  text: "❌ Você derrotou uma cópia de Alex de Tauren! Fale com o Rei Afflair para reiniciar a tentativa."
                });
              }
            }
            if (isBossKill) {
              const magnusCheck = await db.execute({
                sql: "SELECT progress, target_count FROM character_quests WHERE character_id = ? AND quest_id = 'q_magnus_bosses' AND status = 'active' AND progress < target_count LIMIT 1",
                args: [p.id]
              });
              if (magnusCheck.rows?.length) {
                if (!p.flags || typeof p.flags !== "object") p.flags = {};
                const list = Array.isArray(p.flags.magnus_boss_kills) ? [...p.flags.magnus_boss_kills] : [];
                const bossKey = String(monIdForQuest || monCodeForQuest || monster.name || "").trim().toLowerCase();
                if (bossKey && !list.includes(bossKey)) {
                  list.push(bossKey);
                  p.flags.magnus_boss_kills = list;
                  const newProg = Math.min(3, list.length);
                  await db.execute({
                    sql: "UPDATE character_quests SET progress = ?, updated_at = CURRENT_TIMESTAMP WHERE character_id = ? AND quest_id = 'q_magnus_bosses' AND status = 'active'",
                    args: [newProg, p.id]
                  });
                  await db.execute({
                    sql: "UPDATE characters SET flags = ? WHERE id = ?",
                    args: [JSON.stringify(p.flags), p.id]
                  });
                  this.io.to(p.socketId).emit("quest_progress", {
                    questId: "q_magnus_bosses",
                    progress: newProg,
                    targetCount: 3
                  });
                }
              }
            }

            // Vernon Roche: Patrulha Diária por sub-objetivos (10x monstro principal por mapa desbloqueado do capítulo)
            const rocheSubs = Array.isArray(p.flags?.roche_daily_subobjectives) ? p.flags.roche_daily_subobjectives : null;
            if (rocheSubs && rocheSubs.length > 0) {
              const curMapId = String(monster.mapId || "").toLowerCase();
              const mCode = String(monCodeForQuest || "").toLowerCase();
              const mId = String(monIdForQuest || "").toLowerCase();
              const hitSub = rocheSubs.find(
                (s) => s && String(s.mapId).toLowerCase() === curMapId && (String(s.monsterId).toLowerCase() === mCode || String(s.monsterId).toLowerCase() === mId) && Number(s.progress || 0) < Number(s.target || 10)
              );
              if (hitSub) {
                hitSub.progress = Math.min(Number(hitSub.target || 10), Number(hitSub.progress || 0) + 1);
                const totalProg = rocheSubs.reduce((acc, s) => acc + Number(s.progress || 0), 0);
                const totalTgt = rocheSubs.reduce((acc, s) => acc + Number(s.target || 10), 0);
                p.markDirty?.("flags");
                await db.execute({ sql: "UPDATE characters SET flags = ? WHERE id = ?", args: [JSON.stringify(p.flags), p.id] });
                const rUpd = await db.execute({
                  sql: "UPDATE character_quests SET progress = ?, updated_at = CURRENT_TIMESTAMP WHERE character_id = ? AND quest_id LIKE 'q_roche_daily_cap%' AND status = 'active' RETURNING quest_id",
                  args: [totalProg, p.id]
                }).catch(() => ({ rows: [] }));
                const rQid = rUpd.rows?.[0]?.quest_id || "q_roche_daily_cap1";
                this.io.to(p.socketId).emit("self_stats", p.toSelfStats());
                this.io.to(p.socketId).emit("quest_progress_update", { questId: rQid, progress: totalProg, targetCount: totalTgt });
              }
            }

            // Ves: Diária de 100 inimigos hostis em qualquer mapa
            const isPassiveFauna = monster.behavior === "passive_fauna" || monster.template?.behavior === "passive_fauna" || /^(vaca|ovelha|porco)$/i.test(String(monCodeForQuest || ""));
            if (!isPassiveFauna) {
              const vUpd = await db.execute({
                sql: "UPDATE character_quests SET progress = MIN(target_count, progress + 1), updated_at = CURRENT_TIMESTAMP WHERE character_id = ? AND quest_id = 'q_ves_daily_100' AND status = 'active' AND progress < target_count RETURNING progress, target_count",
                args: [p.id]
              }).catch(() => ({ rows: [] }));
              if (vUpd.rows?.length) {
                this.io.to(p.socketId).emit("quest_progress_update", {
                  questId: "q_ves_daily_100",
                  progress: Number(vUpd.rows[0].progress || 0),
                  targetCount: Number(vUpd.rows[0].target_count || 100)
                });
              }
            }
          } catch (qErr) {
            console.warn("[Quest] Erro ao atualizar progresso de abate:", qErr.message);
          }
        }));
      }

      this._lastLootOwner = topDamagePlayer;
      const monCode = monster.template?.code || monster.code || "";

      for (const p of allEligible) {
        try {
          const diff = Number(p.level || 1) - monLvl;
          const underLvlDiff = monLvl - Number(p.level || 1);
          let playerExpRatio = 1.0;
          if (diff >= 5) {
            playerExpRatio = Math.max(0.05, 1.0 - (diff - 4) * 0.15);
          } else if (underLvlDiff >= 15) {
            playerExpRatio = Math.max(0.10, 1.0 - (underLvlDiff - 14) * 0.10);
          }
          const eqPassives = p.getEquippedPassives ? p.getEquippedPassives() : {};
          const expBoostMult = Number(p.expBoosterExpiresAt || 0) > Date.now() ? 1.5 : 1.0;
          const splitExp = Math.max(1, Math.round(baseSplitExp * playerExpRatio * expBoostMult));
          const expRes = p.addExp(splitExp);
          if (expRes?.leveledUp) {
            PersistenceManager.savePlayer(p, { force: true }).catch(() => {});
          }

          // Amuleto dos Djinns: armazena 25% da EXP em flag pendente para os outros heróis da conta aplicarem via addExp()
          if (eqPassives.shareExpDjinns && p.userId && splitExp >= 4) {
            const sharedAmt = Math.max(1, Math.round(splitExp * 0.25));
            db.execute({
              sql: `UPDATE characters
                    SET flags = json_set(
                      CASE WHEN json_valid(flags) THEN flags ELSE '{}' END,
                      '$.pending_djinn_exp',
                      COALESCE(CAST(json_extract(CASE WHEN json_valid(flags) THEN flags ELSE '{}' END, '$.pending_djinn_exp') AS INTEGER), 0) + ?
                    )
                    WHERE user_id = ? AND id != ?`,
              args: [sharedAmt, p.userId, p.id]
            }).catch(() => {});
          }
          // Elixir de Aparição Noturna: +10% HP máximo por abate (até 5 stacks por 60s)
          const nwBuff = p.buffs?.get("nightwraith_kill_hp");
          if (nwBuff && nwBuff.stacks < (nwBuff.maxStacks || 5)) {
            nwBuff.stacks += 1;
            p.recalculateStats?.();
          }
          // Aerondight: acumula stacks de poder por abate no mapa sem morrer
          if (eqPassives.aerondight) {
            p.aerondightStacks = Math.min(20, Number(p.aerondightStacks || 0) + 1);
          }

          if (monCode) {
            const monCodeLow = String(monCode).toLowerCase();
            p.flags = p.flags || {};
            const killKey = `kills_${monCodeLow}`;
            const prevKills = Number(p.flags[killKey] || 0);
            const nextKills = prevKills + 1;
            const wasLocked = prevKills < 1;
            p.flags[killKey] = nextKills;
            p.markDirty?.("flags");

            if (!EXCLUDED_BESTIARY_CODES.has(monCodeLow)) {
              const accId = p.userId || null;
              const cacheKey = `${accId || p.id}:${monCodeLow}`;
              (async () => {
                let accPrev = this.bestiaryKillsCache.has(cacheKey)
                  ? Math.max(prevKills, Number(this.bestiaryKillsCache.get(cacheKey) || 0))
                  : prevKills;
                if (accId && !this.bestiaryKillsCache.has(cacheKey)) {
                  const accRes = await db.execute({
                    sql: "SELECT COALESCE(MAX(kills), 0) as max_k FROM player_bestiary_kills WHERE (account_id = ? OR character_id = ?) AND monster_code = ?",
                    args: [accId, p.id, monCodeLow]
                  }).catch(() => ({ rows: [] }));
                  accPrev = Math.max(prevKills, Number(accRes.rows?.[0]?.max_k || 0));
                }
                const nextAccKills = accPrev + 1;
                this.bestiaryKillsCache.set(cacheKey, nextAccKills);
                p.flags[killKey] = nextAccKills;
                const pbkRes = await db.execute({
                  sql: `INSERT INTO player_bestiary_kills (id, character_id, account_id, monster_code, kills, unlocked, unlocked_at, updated_at)
                        VALUES (?, ?, ?, ?, ?, ?, CASE WHEN ? = 1 THEN CURRENT_TIMESTAMP ELSE NULL END, CURRENT_TIMESTAMP)
                        ON CONFLICT(character_id, monster_code) DO UPDATE SET
                          account_id = COALESCE(excluded.account_id, player_bestiary_kills.account_id),
                          kills = MAX(player_bestiary_kills.kills, excluded.kills),
                          unlocked = CASE WHEN MAX(player_bestiary_kills.kills, excluded.kills) >= 20 THEN 1 ELSE player_bestiary_kills.unlocked END,
                          unlocked_at = CASE WHEN MAX(player_bestiary_kills.kills, excluded.kills) >= 20 AND player_bestiary_kills.unlocked = 0 THEN CURRENT_TIMESTAMP ELSE player_bestiary_kills.unlocked_at END,
                          updated_at = CURRENT_TIMESTAMP
                        RETURNING kills, unlocked`,
                  args: [
                    `pbk_${crypto.randomUUID().slice(0, 12)}`,
                    p.id,
                    accId,
                    monCodeLow,
                    nextAccKills,
                    nextAccKills >= 20 ? 1 : 0,
                    nextAccKills >= 20 ? 1 : 0
                  ]
                });
                if (accId) {
                  await db.execute({
                    sql: `UPDATE player_bestiary_kills
                          SET kills = MAX(kills, ?),
                              unlocked = CASE WHEN MAX(kills, ?) >= 20 THEN 1 ELSE unlocked END,
                              unlocked_at = CASE WHEN MAX(kills, ?) >= 20 AND unlocked = 0 THEN CURRENT_TIMESTAMP ELSE unlocked_at END,
                              updated_at = CURRENT_TIMESTAMP
                          WHERE account_id = ? AND monster_code = ?`,
                    args: [nextAccKills, nextAccKills, nextAccKills, accId, monCodeLow]
                  }).catch(() => {});
                }
                const pbkRow = pbkRes?.rows?.[0];
                const dbKills = Math.max(nextAccKills, Number(pbkRow?.kills || 0));
                if (dbKills === 20) {
                  const mName = monster.template?.name || monCode;
                  this.io.to(p.socketId).emit("bestiary_unlocked", {
                    monsterCode: monCodeLow,
                    monsterName: mName,
                    kills: dbKills
                  });
                  this.io.to(p.socketId).emit("system_event", {
                    category: "quest",
                    text: `Nova criatura desbloqueada no Bestiário: ${mName}!`
                  });
                  // Atualiza progresso de missão ativa do Bestiário do Vesemir (exclusivamente Cap. 1-5)
                  const cap15Set = getEligibleCap15BestiaryCodes(gameData);
                  if (cap15Set.has(monCodeLow)) {
                    const activeBest = await db.execute({
                      sql: "SELECT quest_id, progress, target_count FROM character_quests WHERE character_id = ? AND quest_id LIKE 'q_ves_best_%' AND status = 'active' LIMIT 1",
                      args: [p.id]
                    }).catch(() => ({ rows: [] }));
                    if (activeBest.rows?.length) {
                      const bq = activeBest.rows[0];
                      const tgt = Math.max(1, Number(bq.target_count || 5));
                      const nxt = Math.min(tgt, Number(bq.progress || 0) + 1);
                      await db.execute({
                        sql: "UPDATE character_quests SET progress = ?, updated_at = CURRENT_TIMESTAMP WHERE character_id = ? AND quest_id = ? AND status = 'active'",
                        args: [nxt, p.id, bq.quest_id]
                      }).catch(() => {});
                      this.io.to(p.socketId).emit("quest_progress_update", { questId: bq.quest_id, progress: nxt, targetCount: tgt });
                    }
                  }
                }
              })().catch(() => {});
            }

            this.io.to(p.socketId).emit("bestiary_updated", {
              monsterCode: monCodeLow,
              kills: nextKills,
              flags: p.flags
            });
            if (wasLocked || monster.isBoss || monster.template?.is_boss) {
              db.execute({
                sql: "UPDATE characters SET flags = ? WHERE id = ?",
                args: [JSON.stringify(p.flags), p.id]
              }).catch(() => {});
            }
            this.io.to(p.socketId).emit("quest_progress_updated", {
              monsterCode: monCode,
              killCount: p.flags[killKey],
              partyShared: allEligible.length > 1,
              sharedBy: killerPlayer?.name || p.name
            });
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
          this.onGaunterMonsterKill(p, monster);
        } catch (pErr) {
          console.error(`[DEATH PLAYER ERR] ${p?.id}:`, pErr);
        }
      }

      // 2. Loot Pessoal por Contribuição: exige >= 3% de dano ou cura/suporte ativo em grupo próximo
      const lootRecipients = allEligible.filter((p) => isLootQualified(p));
      for (const recipient of lootRecipients) {
        try {
          const drops = await this.rollWeightedMonsterDrops(monster, recipient);
          for (const drop of drops) {
            if (drop.itemId === "item_gold") {
              if (Number(recipient.goldBoosterExpiresAt || 0) > Date.now()) {
                drop.quantity = Math.max(1, Math.round(Number(drop.quantity || 0) * 1.5));
              }
              if (!drop.goldPaid) {
                await PersistenceManager.earnGold(recipient, drop.quantity, "monster_drop");
              }
              this.io.to(recipient.socketId).emit("gold_gained", { amount: drop.quantity });
            } else if (drop.itemId === "item_florins" || drop.itemId === "florins") {
              let nextFlorins = Number(recipient.florins || 0);
              if (!drop.florinsPaid) {
                const flRes = await PersistenceManager.earnFlorins(recipient, drop.quantity, "monster_drop");
                if (flRes?.ok) nextFlorins = flRes.florins;
              }
              this.io.to(recipient.socketId).emit("florins_gained", { amount: drop.quantity, totalFlorins: nextFlorins });
              this.io.to(recipient.socketId).emit("player_stats", recipient.toPrivateSnapshot());
            } else {
              this.io.to(recipient.socketId).emit("loot_collected", { item: drop });
            }
          }
          // Drop global raro de 1x Chave de Baú (key_bau) — 1.5% em monstros comuns, 6% em bosses/mini-bosses
          const keyDropChance = (monster.isBoss || monster.isMiniBoss || monster.isWorldBoss) ? 0.06 : 0.015;
          if (Math.random() < keyDropChance) {
            const keyDef = gameData.items?.get("key_bau");
            if (keyDef) {
              const addKey = await PersistenceManager.addItemToInventory(recipient.id, "key_bau", 1, recipient.maxInventorySlots || 60);
              if (addKey?.success) {
                recipient.inventory = await PersistenceManager.getInventory(recipient.id);
                this.io.to(recipient.socketId).emit("inventory_data", { items: recipient.inventory, gold: recipient.gold });
                this.io.to(recipient.socketId).emit("loot_collected", {
                  item: { itemId: "key_bau", name: keyDef.name, rarity: keyDef.rarity, icon_url: keyDef.icon_url, quantity: 1 }
                });
              }
            }
          }
          // Drop global de 1x Pergaminho de Conjunção de Esferas nominado — 4% em monstros/mini-bosses, 33% em Bosses
          const isTrueBoss = Boolean(monster.isBoss || monster.template?.is_boss || monster.isWorldBoss);
          const scrollDropChance = isTrueBoss ? 0.33 : 0.04;
          if (Math.random() < scrollDropChance) {
            const scrollDef = gameData.items?.get("pergaminho_conjuncao_esferas");
            if (scrollDef) {
              const bossMeta = pickRandomConjunctionBossMetadata();
              const addScroll = await PersistenceManager.addItemToInventory(
                recipient.id,
                "pergaminho_conjuncao_esferas",
                1,
                recipient.maxInventorySlots || 60,
                { meta: { metadata: bossMeta } }
              );
              if (addScroll?.success) {
                const displayName = formatConjunctionScrollDisplayName(addScroll.metadata || bossMeta);
                recipient.inventory = await PersistenceManager.getInventory(recipient.id);
                this.io.to(recipient.socketId).emit("inventory_data", { items: recipient.inventory, gold: recipient.gold });
                this.io.to(recipient.socketId).emit("loot_collected", {
                  item: { itemId: "pergaminho_conjuncao_esferas", name: displayName, rarity: scrollDef.rarity, icon_url: scrollDef.icon_url, quantity: 1 }
                });
              }
            }
          }
        } catch (lErr) {
          console.error(`[DEATH LOOT ERR] ${recipient?.id}:`, lErr);
        }
      }

      // Duelo contra o Barão Sanguinário (100% local ao desafiante)
      if (String(monster.instanceId || "").startsWith("barao_duel_")) {
        this.monsters.delete(monster.instanceId);
        const ownerPlayer = killerPlayer || this.findPlayerById(monster.ownerPlayerId);
        const ownerSock = ownerPlayer?.socketId;
        let duelOutcomeText = "Você venceu o duelo contra o Barão Sanguinário!";
        let duelCheated = false;
        let duelBet = 0;
        if (ownerPlayer && ownerPlayer._inBaraoDuel) {
          duelBet = Number(ownerPlayer._baraoBet || 0);
          duelCheated = Boolean(ownerPlayer._baraoCheated);
          ownerPlayer._inBaraoDuel = false;
          ownerPlayer._baraoBet = 0;
          ownerPlayer._baraoCheated = false;
          if (duelCheated) {
            duelOutcomeText = "Você usou truques e magias num duelo de aço limpo! Não pagarei uma única coroa por essa trapaça!";
            this.io.to(ownerPlayer.socketId).emit("system_event", {
              category: "combat",
              text: `🩸 Barão Sanguinário: '${duelOutcomeText}'`
            });
          } else if (duelBet > 0) {
            await PersistenceManager.earnGold(ownerPlayer, duelBet, "barao_duel_win");
            this.io.to(ownerPlayer.socketId).emit("gold_gained", { amount: duelBet });
            duelOutcomeText = `Maldição, você me venceu limpo! Aqui estão suas ${duelBet} Coroas, como combinado.`;
            this.io.to(ownerPlayer.socketId).emit("system_event", {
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

      // 3. Se for Boss (ou monstro com isBoss), calcula e transmite o Ranking Visual de Dano + Loot
      if (monster.isBoss || monster.template?.is_boss || monster.template?.is_world_boss) {
        const totalDmgDone = Array.from(monster.damageContributors.values()).reduce((a, b) => a + b, 0) || monster.maxHp;
        const ranking = [];
        for (const [playerId, dmg] of monster.damageContributors.entries()) {
          const p = Array.from(this.players.values()).find(pl => pl.id === playerId);
          const pName = p ? p.name : "Caçador";
          const pHero = p ? (p.hero?.name || p.heroId) : "Bruxo";
          const pSprite = p ? p.sprite : "geralt";
          const pct = Math.min(100, Math.round((dmg / totalDmgDone) * 100));
          const isLastHit = Boolean(killerPlayer?.id && killerPlayer.id === playerId);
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
          killerName: killerPlayer?.name || ranking[0]?.name || "Caçador",
          ranking
        });
      }

      // 4. Dispara eventos No-Code configurados no mapa (Gatilhos BOSS_DEFEATED ou ON_MONSTER_DEATH)
      const currentMap = this.mapManager.getMap(monster.mapId);
      if (currentMap && currentMap.data && Array.isArray(currentMap.data.events)) {
        for (const ev of currentMap.data.events) {
          if (ev.trigger === "BOSS_DEFEATED" || ev.trigger === "ON_MONSTER_DEATH" || ev.triggerType === "monster_death") {
            const target = (ev.triggerConfig?.targetMonster || ev.triggerConfig?.param || "").toLowerCase();
            const monCodeEv = (monster.template?.code || monster.code || "").toLowerCase();
            const isBoss = !!(monster.isBoss || monster.template?.is_boss);

            if (!target || target === "any" || target === monCodeEv || (isBoss && target === "boss")) {
              console.log(`[EventEngine] Disparando evento "${ev.name}" pela derrota de ${monCodeEv} no mapa ${monster.mapId}`);
              if (killerPlayer) {
                this.executeEventActionsServerSide(ev, killerPlayer, monster.mapId);
              }
            }
          }
        }
      }
    } finally {
      if (monster.isWorldBoss || monster.template?.is_world_boss) {
        this.monsters.delete(monster.instanceId);
        this.activeWorldBosses?.delete(monster.mapId);
        if (this.activeWorldBoss?.mapId === monster.mapId) {
          this.activeWorldBoss = null;
        }
        this.io?.to(monster.mapId).emit("monster_despawned", { instanceId: monster.instanceId });
        const victoryMsg = `🏆 WORLD BOSS DERROTADO! ${monster.name || "O Chefe"} foi abatido em Kaer Morhen! (Estado: DERROTADO)`;
        this.io?.emit("world_boss_ended", {
          status: "DERROTADO",
          bossName: monster.name,
          mapId: monster.mapId,
          text: victoryMsg,
          ts: nowDeath
        });
        this.io?.emit("chat_broadcast", {
          channel: "general",
          sender: "⚔️ ARAUTO DO CONTINENTE",
          senderId: "system_world_boss",
          heroTitle: "World Boss",
          text: victoryMsg,
          ts: nowDeath
        });
        this.io?.emit("system_event", { category: "boss", text: victoryMsg, ts: nowDeath });
      } else if (!monster.isTemporarySummon && !monster.noRespawn && !monster.isHuntEventMonster && !String(monster.instanceId || "").startsWith("barao_duel_")) {
        if (!monster.respawnAt || monster.respawnAt <= nowDeath) {
          monster.respawnAt = nowDeath + Math.max(5, Number(monster.respawnSec || 20)) * 1000;
        }
      }
      monster.damageContributors?.clear?.();
    }
  }

  findPlayerById(playerId) {
    if (!playerId) return null;
    const cached = this.playersById.get(playerId);
    if (cached && cached.id === playerId) return cached;
    for (const p of this.players.values()) {
      if (p && p.id === playerId) {
        this.playersById.set(p.id, p);
        return p;
      }
    }
    return null;
  }

  addPlayer(socketId, player) {
    this.players.set(socketId, player);
    if (player?.id) this.playersById.set(player.id, player);
    console.log(`[GameEngine] Jogador ${player.name} (${player.heroId}) online. Conectados: ${this.players.size}`);
    // Restaura Party automaticamente se o jogador reconectar dentro da carência de 90s (mobile)
    const grace = this.partyReconnectTimers?.get(player.id);
    if (grace) {
      clearTimeout(grace.timer);
      this.partyReconnectTimers.delete(player.id);
      const party = this.parties.get(grace.partyId);
      if (party && party.members.has(player.id)) {
        player.partyId = grace.partyId;
        const memberSnapshots = this.buildPartySnapshot(party);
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

  async removePlayer(socketId) {
    const player = this.players.get(socketId);
    if (!player) return;

    await withPlayerLock(player.id, async () => {
      if (this.players.get(socketId) !== player) return;

      // A7/A8: Limpeza centralizada de Arena, timers, pets/summons, duelo e estado online
      this.arenaManager?.leaveRoom?.(player);
      this.drakkarLobby?.leaveRoom?.(player);
      this.gatheringSystem?.cancel?.(player.id);
      if (player.combatLogTimer) {
        clearTimeout(player.combatLogTimer);
        player.combatLogTimer = null;
      }
      player.isCombatLogging = false;
      if (player.timers && player.timers.size > 0) {
        for (const t of player.timers) clearTimeout(t);
        player.timers.clear();
      }
      for (const [mid, m] of this.monsters.entries()) {
        if (m?.ownerPlayerId === player.id) {
          this.monsters.delete(mid);
        }
      }

      const duelMonId = `barao_duel_${player.id}`;
      if (this.monsters.has(duelMonId)) {
        this.monsters.delete(duelMonId);
      }
      player._inBaraoDuel = false;
      player._baraoBet = 0;
      player._baraoCheated = false;

      // 1. Limpa aggro e DoTs dos monstros mirados/aplicados pelo jogador
      for (const monster of this.monsters.values()) {
        if (monster.targetPlayerId === player.id) {
          monster.targetPlayerId = null;
          monster.state = "RETURNING";
          monster.isMoving = true;
        }
        monster.damageContributors.delete(player.id);
        if (monster.dotEffects && monster.dotEffects.size > 0) {
          for (const [dk, dv] of monster.dotEffects.entries()) {
            if (dv?.attacker?.id === player.id) {
              monster.dotEffects.delete(dk);
            }
          }
        }
      }

      // Instância de Conjunção: limpa voto e destrói instância se vazia
      if (String(player.mapId || "").startsWith("inst_conj_") && this.conjunctionInstances.has(player.mapId)) {
        const instId = player.mapId;
        const inst = this.conjunctionInstances.get(instId);
        inst.surrenderVotes.delete(player.id);
        let remainingInInst = 0;
        for (const p of this.players.values()) {
          if (p && p.id !== player.id && p.mapId === instId) remainingInInst++;
        }
        if (remainingInInst <= 0) {
          this.destroyConjunctionInstance(instId);
        } else {
          this.broadcastConjunctionState(instId);
        }
      }

      // 2. Grace de Reconexão na Party (90s — essencial para mobile ao bloquear tela/trocar aba)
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
          // Se já reconectou, não remove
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
            const snap = this.buildPartySnapshot(curParty);
            for (const memId of curParty.members) {
              for (const p of this.players.values()) {
                if (p.id === memId) {
                  this.io.to(p.socketId).emit("party_update", snap);
                  this.io.to(p.socketId).emit("system_event", { category: "system", text: `${playerName} foi removido do grupo após 90s offline.` });
                }
              }
            }
          }
        }, 90000);
        this.partyReconnectTimers.set(playerId, { partyId, timer });
      }

      await PersistenceManager.savePlayer(player, { force: true, skipLock: true }).catch((err) => {
        console.error(`[GameEngine] Erro ao salvar jogador ${player.name} no removePlayer (agendando retry):`, err.message);
        setTimeout(() => {
          PersistenceManager.savePlayer(player, { force: true, skipLock: true }).catch((retryErr) => {
            console.error(`[GameEngine] Retry de save falhou para ${player.name}:`, retryErr.message);
          });
        }, 3000);
      });
      await PersistenceManager.setCharacterOnline(player.id, false).catch(() => {});
      this.players.delete(socketId);
      this.socketAoiState.delete(socketId);
      if (this.playersById.get(player.id) === player) {
        this.playersById.delete(player.id);
      }
      console.log(`[GameEngine] Jogador ${player.name} desconectado e persistido no Turso.`);
      this.io.to(player.mapId).emit("player_left", { id: player.id });
    });
  }

  buildPartySnapshot(party) {
    if (!party || !party.members) return [];
    const memberSnapshots = [];
    for (const memId of party.members) {
      const p = this.findPlayerById(memId);
      if (p) {
        memberSnapshots.push({
          id: p.id,
          name: p.name,
          hero: p.hero?.name || "Herói",
          heroId: p.heroId,
          sprite: p.transformedSprite || p.hero?.sprite_key || p.heroId || "geralt",
          level: p.level,
          hp: Math.round(p.hp),
          maxHp: Math.round(p.maxHp),
          energy: Math.round(p.energy),
          maxEnergy: Math.round(p.maxEnergy),
          isLeader: memId === party.leaderId
        });
      }
    }
    return memberSnapshots;
  }

  /**
   * Fase 5 (5.2): world_update por raio de interesse (AOI), apenas delta e campos compactos, mantendo 10 Hz sem compressão.
   */
  broadcastPartyStates() {
    if (!this.io || !this.parties || this.parties.size === 0) return;
    for (const party of this.parties.values()) {
      if (!party || !party.members || party.members.size === 0) continue;
      const memberSnapshots = this.buildPartySnapshot(party);
      if (memberSnapshots.length > 0) {
        for (const memId of party.members) {
          const p = this.findPlayerById(memId);
          if (p) {
            this.io.to(p.socketId).emit("party_update", memberSnapshots);
          }
        }
      }
    }
  }

  buildMapSyncManifest(mapId, viewerPlayer = null) {
    const targetMap = this.mapManager?.getMapStrict?.(mapId) || this.mapManager?.getMap?.(mapId);
    if (!targetMap) return null;
    const baseReady = this.buildMapReadyPayload(mapId, viewerPlayer);
    if (!baseReady) return null;

    const normals = [];
    const miniBosses = [];
    const bosses = [];
    for (const m of (baseReady.monsters || [])) {
      const tierLow = String(m.tier || "").toLowerCase();
      if (m.isBoss && !m.isMiniBoss && tierLow !== "miniboss") {
        bosses.push(m);
      } else if (m.isMiniBoss || tierLow === "miniboss") {
        miniBosses.push(m);
      } else {
        normals.push(m);
      }
    }

    const safeZones = Array.isArray(targetMap.safeZones) ? targetMap.safeZones : (targetMap.data?.safeZones || []);
    const mapEvents = Array.isArray(targetMap.data?.events) ? targetMap.data.events : [];
    const fishingSpots = targetMap.fishingSpots || [];
    const miningNodes = targetMap.miningNodes || [];
    const chests = baseReady.chests || [];
    const npcs = baseReady.npcs || [];

    return {
      mapId,
      mapEpoch: Number(viewerPlayer?.mapEpoch || 1),
      mapMeta: {
        id: targetMap.id,
        name: targetMap.name,
        imageUrl: targetMap.imageUrl || targetMap.data?.bgImage || `/assets/maps/${targetMap.id}.png`,
        imageVersion: targetMap.imageVersion || targetMap.version || 1,
        width: targetMap.width,
        height: targetMap.height,
        nativeWidth: targetMap.nativeWidth || targetMap.width,
        nativeHeight: targetMap.nativeHeight || targetMap.height,
        mapScale: targetMap.mapScale || 1.0,
        tileSize: 32,
        bgMusic: targetMap.bgmUrl || targetMap.data?.bgMusic || null
      },
      collisions: targetMap.data?.collisions || [],
      spawn: {
        x: Math.round(viewerPlayer?.x ?? targetMap.spawnX ?? 600),
        y: Math.round(viewerPlayer?.y ?? targetMap.spawnY ?? 400)
      },
      safeZones,
      chests,
      events: {
        mapEvents,
        fishingSpots,
        miningNodes
      },
      npcs,
      otherPlayers: baseReady.otherPlayers || [],
      enemies: {
        normals,
        miniBosses,
        bosses
      },
      expectedCounts: {
        npcs: npcs.length,
        normals: normals.length,
        miniBosses: miniBosses.length,
        bosses: bosses.length,
        chests: chests.length,
        events: mapEvents.length + fishingSpots.length + miningNodes.length,
        safeZones: safeZones.length
      }
    };
  }

  buildMapReadyPayload(mapId, viewerPlayer = null) {
    const targetMap = this.mapManager?.getMapStrict?.(mapId) || this.mapManager?.getMap?.(mapId);
    if (!targetMap) return null;

    const npcs = [];
    for (const npc of this.mapManager?.npcs?.values() || []) {
      if (!npc || npc.mapId !== mapId) continue;
      if ((String(npc.npcId || "").toLowerCase() === "trevor" || String(npc.sprite || "").toLowerCase() === "trevor") && mapId !== "pomarbranco") {
        continue;
      }
      npcs.push({
        id: npc.id,
        npcId: npc.npcId,
        name: npc.name,
        title: npc.title,
        sprite: npc.sprite,
        spriteKey: npc.sprite,
        x: npc.x,
        y: npc.y,
        facing: npc.facing || "down"
      });
    }

    const monsters = [];
    for (const mon of this.monsters?.values() || []) {
      if (!mon || mon.mapId !== mapId || mon.state === "DEAD") continue;
      if (!mon.isAllyPet && mon.ownerPlayerId && viewerPlayer && mon.ownerPlayerId !== viewerPlayer.id) continue;
      monsters.push({
        instanceId: mon.instanceId,
        templateId: mon.templateId,
        code: mon.code || mon.template?.code,
        name: mon.template?.name || mon.name || mon.code || "Monstro",
        sprite: mon.spriteKey || mon.template?.sprite_key || mon.code,
        spriteKey: mon.spriteKey || mon.template?.sprite_key || mon.code,
        scale: mon.scale || mon.template?.scale || 0.28,
        x: Math.round(mon.x),
        y: Math.round(mon.y),
        facing: mon.facing || "down",
        hp: Math.round(mon.hp),
        maxHp: mon.maxHp,
        level: mon.level || mon.template?.level || 1,
        state: mon.state,
        isBoss: Boolean(mon.isBoss),
        isMiniBoss: Boolean(mon.isMiniBoss),
        isWorldBoss: Boolean(mon.isWorldBoss),
        isAllyPet: Boolean(mon.isAllyPet)
      });
    }

    const otherPlayers = [];
    for (const p of this.players?.values() || []) {
      if (!p || p.mapId !== mapId) continue;
      if (viewerPlayer && (p.id === viewerPlayer.id || (p.userId && viewerPlayer.userId && p.userId === viewerPlayer.userId))) continue;
      if (p.gmInvisible && !viewerPlayer?.isAdmin) continue;
      otherPlayers.push(p.toPublicSnapshot ? p.toPublicSnapshot() : p);
    }

    return {
      mapId,
      mapEpoch: Number(viewerPlayer?.mapEpoch || 1),
      chests: this.getChestsForMap(mapId),
      npcs,
      monsters,
      otherPlayers,
      gatheringNodes: {
        fishingSpots: targetMap.fishingSpots || [],
        miningNodes: targetMap.miningNodes || []
      }
    };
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

    // Limpa estado AOI de sockets desconectados e cacheia toPublicSnapshot() 1x por jogador neste tick
    for (const sid of this.socketAoiState.keys()) {
      if (!this.players.has(sid)) this.socketAoiState.delete(sid);
    }
    const pubSnapshotCache = new Map();
    for (const p of this.players.values()) {
      pubSnapshotCache.set(p.id, p.toPublicSnapshot ? p.toPublicSnapshot() : p);
    }

    for (const [socketId, viewer] of this.players.entries()) {
      if (viewer.isLoadingMap && viewer.mapLoadStartedAt > 0 && (now - viewer.mapLoadStartedAt) <= 15000) {
        continue;
      }
      let prev = this.socketAoiState.get(socketId);
      const fullReset = !prev || prev.mapId !== viewer.mapId;
      if (fullReset) {
        prev = { mapId: viewer.mapId, players: new Map(), monsters: new Map() };
        this.socketAoiState.set(socketId, prev);
      }

      const pHash = this.playerHashByMap.get(viewer.mapId);
      const mHash = this.monsterHashByMap.get(viewer.mapId);
      const visiblePlayers = pHash ? pHash.queryRadius(viewer.x, viewer.y, this.aoiRadius) : [viewer];
      const visibleMonsters = mHash ? mHash.queryRadius(viewer.x, viewer.y, Math.max(this.aoiRadius, 2600)) : [];

      const pDeltas = [];
      const seenP = new Set();
      for (let i = 0; i < visiblePlayers.length; i++) {
        const p = visiblePlayers[i];
        if (p.id !== viewer.id && p.userId && viewer.userId && p.userId === viewer.userId) continue;
        if (p.gmInvisible && !viewer.isAdmin && p.id !== viewer.id) continue;
        const pub = pubSnapshotCache.get(p.id) || (p.toPublicSnapshot ? p.toPublicSnapshot() : p);
        seenP.add(pub.id);
        const rx = pub.x;
        const ry = pub.y;
        const rhp = pub.hp;
        const sp = pub.sprite || "geralt";
        const mov = p.isMoving ? 1 : 0;
        const dead = p.isDead ? 1 : 0;
        const au = pub.activeAura || null;
        const auSig = au ? `${au.type}:${au.color}` : "";
        const old = prev.players.get(pub.id);

        if (!old) {
          pDeltas.push({
            i: pub.id, n: pub.name, s: sp, x: rx, y: ry,
            f: pub.facing || "down", m: mov, h: rhp, mh: pub.maxHp, l: pub.level, d: dead, au
          });
          prev.players.set(pub.id, { n: pub.name, x: rx, y: ry, f: pub.facing || "down", m: mov, h: rhp, mh: pub.maxHp, l: pub.level, d: dead, s: sp, auSig });
        } else {
          const diff = {};
          let changed = false;
          if (old.n !== pub.name) { diff.n = pub.name; old.n = pub.name; changed = true; }
          if (old.x !== rx) { diff.x = rx; old.x = rx; changed = true; }
          if (old.y !== ry) { diff.y = ry; old.y = ry; changed = true; }
          if (old.f !== (pub.facing || "down")) { diff.f = pub.facing || "down"; old.f = diff.f; changed = true; }
          if (old.m !== mov) { diff.m = mov; old.m = mov; changed = true; }
          if (old.h !== rhp) { diff.h = rhp; old.h = rhp; changed = true; }
          if (old.mh !== pub.maxHp) { diff.mh = pub.maxHp; old.mh = pub.maxHp; changed = true; }
          if (old.l !== pub.level) { diff.l = pub.level; old.l = pub.level; changed = true; }
          if (old.d !== dead) { diff.d = dead; old.d = dead; changed = true; }
          if (old.s !== sp) { diff.s = sp; old.s = sp; changed = true; }
          if (old.auSig !== auSig) { diff.au = au; old.auSig = auSig; changed = true; }
          if (changed) {
            diff.i = pub.id;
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
          } else if (mon.specialBehaviors?.hourglassWipeSec > 0 && mon.combatStartTime > 0) {
            const totalMs = Number(mon.specialBehaviors.hourglassWipeSec) * 1000;
            tmObj = { label: "AMPULHETA", remainingMs: Math.ceil(Math.max(0, totalMs - (now - mon.combatStartTime)) / 1000) * 1000, totalMs, type: "hourglass" };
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
            im: mon.isMiniBoss ? 1 : 0, tr: mon.tier || mon.template?.tier || "normal",
            ia: (mon.isAlliedSummon || mon.isArenaNpc) ? 1 : 0,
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

      if (pDeltas.length > 0 || mDeltas.length > 0 || rp.length > 0 || rm.length > 0 || fullReset) {
        const pkt = { t: now, d: 1, mapId: viewer.mapId, mapEpoch: Number(viewer.mapEpoch || 1) };
        if (fullReset) pkt.fr = 1;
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

  /**
   * Processa expiração e finalização de leilões no mercado
   */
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

          const tx = await db.transaction("write");
          try {
            const claimRes = await tx.execute({
              sql: "UPDATE market_listings SET status = ? WHERE id = ? AND status = 'active'",
              args: [nextStatus, row.id]
            });
            if (Number(claimRes.rowsAffected || 0) !== 1) {
              await tx.rollback();
              continue;
            }

            if (winnerId) {
              const isFlorins = row.currency === "florins";
              await tx.execute({
                sql: `INSERT INTO mail (id, to_character_id, from_name, subject, body, gold, items, expires_at)
                      VALUES (?, ?, 'Casa de Leilões', 'Item Arrematado no Leilão', 'Parabéns! Você venceu o leilão.', 0, ?, datetime('now', '+30 days'))`,
                args: [`mail_${crypto.randomUUID()}`, winnerId, itemPayload]
              });

              if (isFlorins) {
                const payoutFlorins = Math.max(1, Math.floor(Number(row.current_bid || 0)));
                let sellerUid = row.seller_user_id || null;
                if (!sellerUid) {
                  const sRes = await tx.execute({ sql: "SELECT user_id FROM characters WHERE id = ? LIMIT 1", args: [row.seller_character_id] });
                  sellerUid = sRes.rows?.[0]?.user_id || null;
                }
                let nextSellerFlorins = null;
                if (sellerUid) {
                  const credRes = await tx.execute({
                    sql: "UPDATE users SET florins = florins + ? WHERE id = ? RETURNING florins",
                    args: [payoutFlorins, sellerUid]
                  });
                  if (credRes.rows?.length) nextSellerFlorins = Number(credRes.rows[0].florins);
                }
                await tx.execute({
                  sql: `INSERT INTO mail (id, to_character_id, from_name, subject, body, gold, items, expires_at)
                        VALUES (?, ?, 'Casa de Leilões', 'Venda no Leilão Concluída (Florins)', ?, 0, '[]', datetime('now', '+30 days'))`,
                  args: [`mail_${crypto.randomUUID()}`, row.seller_character_id, `Seu item foi vendido por ${payoutFlorins} Florins (taxa 0%). O saldo já foi creditado na sua conta.`]
                });
                await tx.execute({
                  sql: `INSERT INTO audit_transactions (id, character_id, user_id, type, gold_delta, item_id, qty_delta, balance_after, ref)
                        VALUES (?, ?, ?, 'market_settle_florins', 0, ?, ?, ?, ?)`,
                  args: [`tx_${crypto.randomUUID()}`, row.seller_character_id, sellerUid, row.item_id, row.qty, nextSellerFlorins ?? 0, `${row.id}:+${payoutFlorins}f`]
                });
                if (sellerUid && nextSellerFlorins !== null) {
                  for (const pl of this.players.values()) {
                    if (pl && pl.userId === sellerUid) {
                      pl.florins = nextSellerFlorins;
                      if (pl.socketId) {
                        this.io?.to(pl.socketId).emit("florins_gained", { amount: payoutFlorins, totalFlorins: nextSellerFlorins });
                        this.io?.to(pl.socketId).emit("self_stats", pl.toSelfStats());
                      }
                    }
                  }
                }
              } else {
                const tax = 0.05;
                const payout = Math.round(Number(row.current_bid || 0) * (1 - tax));
                await tx.execute({
                  sql: `INSERT INTO mail (id, to_character_id, from_name, subject, body, gold, items, expires_at)
                        VALUES (?, ?, 'Casa de Leilões', 'Venda no Leilão Concluída', 'Seu item foi vendido. Segue o valor com dedução da taxa de 5%.', ?, '[]', datetime('now', '+30 days'))`,
                  args: [`mail_${crypto.randomUUID()}`, row.seller_character_id, payout]
                });
              }
            } else {
              await tx.execute({
                sql: `INSERT INTO mail (id, to_character_id, from_name, subject, body, gold, items, expires_at)
                      VALUES (?, ?, 'Casa de Leilões', 'Leilão Expirado', 'Seu item não recebeu lances e foi devolvido ao seu alforje.', 0, ?, datetime('now', '+30 days'))`,
                args: [`mail_${crypto.randomUUID()}`, row.seller_character_id, itemPayload]
              });
            }
            await tx.commit();
          } catch (txErr) {
            await tx.rollback().catch(() => {});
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

  /**
   * Verificação de spawn periódico de chefes mundiais com last_run persistido em scheduler_runs (Item 2.12)
   */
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
      const template = gameData.monsters.get(row.monster_id) || gameData.monsters.get("grifo") || Array.from(gameData.monsters.values())[0];
      if (!template) return { ok: false, error: `Template de monstro '${row.monster_id}' não encontrado.` };

      const instId = `wb_${targetMapId}_${row.id}`;
      const existing = this.monsters.get(instId);
      const mapInfo = this.mapManager?.getMap(targetMapId);
      const spawnX = Number(row.x) || mapInfo?.spawnX || 640;
      const spawnY = Number(row.y) || mapInfo?.spawnY || 420;

      if (existing) {
        if (existing.state !== "DEAD" && existing.hp > 0 && (existing.targetPlayerId || existing.damageContributors?.size > 0)) {
          return { ok: true, alreadyActive: true, bossName: template.name || row.monster_id, mapId: targetMapId };
        }
        existing.template = template;
        existing.templateId = row.monster_id || template.id;
        existing.name = template.name || existing.name;
        existing.maxHp = Number(template.max_hp || existing.maxHp || 5000);
        existing._baseMaxHp = existing.maxHp;
        existing.x = spawnX;
        existing.y = spawnY;
        existing.spawnX = spawnX;
        existing.spawnY = spawnY;
        existing.hp = existing.maxHp;
        existing.state = "IDLE";
        existing._deathHandled = false;
        existing.respawnAt = 0;
        existing.damageContributors?.clear?.();
        existing.resetCombatState?.();
      } else {
        const wbMon = new Monster(instId, row.monster_id || template.id, spawnX, spawnY, targetMapId, template, this.mapManager);
        wbMon.gameEngine = this;
        wbMon.isBoss = true;
        wbMon.isWorldBoss = true;
        wbMon.worldBossId = row.id;
        this.monsters.set(instId, wbMon);
      }

      const durationMin = Math.max(1, Number(row.duration_min || 5));
      const bossName = template.name || row.monster_id;
      const announceText = row.announce_text && row.announce_text.trim()
        ? row.announce_text.trim()
        : `👑 WORLD BOSS ATIVO: ${bossName} surgiu em Kaer Morhen! Clique para entrar no combate!`;

      const wbInfo = {
        id: row.id,
        monsterId: row.monster_id,
        bossName,
        mapId: targetMapId,
        instanceId: instId,
        startedAt: now,
        expiresAt: now + durationMin * 60 * 1000
      };
      this.activeWorldBoss = wbInfo;
      this.activeWorldBosses?.set(targetMapId, wbInfo);

      const jobKey = `world_boss:${row.id}`;
      await this._persistSchedulerRun(jobKey, new Date(now).toISOString(), { mapId: targetMapId, manual });
      await db.execute({ sql: "UPDATE world_bosses SET last_spawn_at = CURRENT_TIMESTAMP WHERE id = ?", args: [row.id] }).catch(() => {});

      // Aviso global na tela (banner/toast com botão de teleporte) + Chat global para TODOS os jogadores online
      this.io.emit("world_boss_announced", {
        bossId: row.id,
        monsterId: row.monster_id,
        bossName,
        mapId: targetMapId,
        durationMin,
        expiresAt: wbInfo.expiresAt,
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

  _expireWorldBoss(wbInfo, now) {
    if (!wbInfo) return;
    const expInstId = wbInfo.instanceId || `wb_${wbInfo.mapId}_${wbInfo.id}`;
    this.monsters.delete(expInstId);
    this.io?.to(wbInfo.mapId).emit("monster_despawned", { instanceId: expInstId });
    this.activeWorldBosses?.delete(wbInfo.mapId);
    if (this.activeWorldBoss?.id === wbInfo.id) this.activeWorldBoss = null;
    const failMsg = `⏰ O tempo acabou! ${wbInfo.bossName || "O World Boss"} desapareceu de Kaer Morhen! (Estado: FALHARAM / FUGIU)`;
    this.io?.emit("world_boss_ended", {
      status: "FALHARAM / FUGIU",
      bossId: wbInfo.id,
      bossName: wbInfo.bossName,
      mapId: wbInfo.mapId,
      text: failMsg,
      ts: now
    });
    this.io?.emit("chat_broadcast", {
      channel: "general",
      sender: "⚔️ ARAUTO DO CONTINENTE",
      senderId: "system_world_boss",
      heroTitle: "World Boss",
      text: failMsg,
      ts: now
    });
    this.io?.emit("system_event", { category: "boss", text: failMsg, ts: now });
  }

  async checkWorldBossSpawns() {
    try {
      const now = Date.now();
      if (this.activeWorldBosses?.size > 0) {
        for (const [, wbInfo] of Array.from(this.activeWorldBosses.entries())) {
          if (now >= wbInfo.expiresAt) {
            this._expireWorldBoss(wbInfo, now);
          }
        }
      } else if (this.activeWorldBoss && now >= this.activeWorldBoss.expiresAt) {
        this._expireWorldBoss(this.activeWorldBoss, now);
      }
      const brtNow = new Date(now - 3 * 3600 * 1000);
      const curDay = brtNow.getUTCDay(); // 0=Dom, 1=Seg, 2=Ter, 3=Qua, 4=Qui, 5=Sex, 6=Sab
      const hh = String(brtNow.getUTCHours()).padStart(2, "0");
      const mm = String(brtNow.getUTCMinutes()).padStart(2, "0");
      const curHHMM = `${hh}:${mm}`;
      const todayKey = `${brtNow.getUTCFullYear()}-${String(brtNow.getUTCMonth() + 1).padStart(2, "0")}-${String(brtNow.getUTCDate()).padStart(2, "0")}`;
      const curSlotKey = `${todayKey} ${curHHMM}`;

      const bossRes = await db.execute("SELECT * FROM world_bosses WHERE enabled = 1");
      for (const row of bossRes.rows) {
        const jobKey = `world_boss:${row.id}`;
        const lastRunIso = this.schedulerLastRuns?.get(jobKey);
        const lastRunMs = lastRunIso ? Date.parse(lastRunIso) : 0;
        const lastRunBrtSlot = lastRunMs
          ? (() => {
              const d = new Date(lastRunMs - 3 * 3600 * 1000);
              return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")} ${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
            })()
          : "";

        // 1. Disparo por horário fixo de Brasília: "days=3,5;times=10:00,14:00,18:00,22:00" ou "HH:MM"
        const fixedRaw = String(row.fixed_time_brt || "").trim();
        if (fixedRaw) {
          let allowedDays = null;
          let times = [];
          if (fixedRaw.includes("times=") || fixedRaw.includes("days=")) {
            for (const part of fixedRaw.split(";")) {
              const [k, v] = part.split("=");
              if (k === "days" && v) {
                allowedDays = new Set(v.split(",").map((x) => parseInt(x.trim(), 10)).filter((n) => !Number.isNaN(n)));
              } else if (k === "times" && v) {
                times = v.split(",").map((x) => x.trim()).filter((t) => /^\d{2}:\d{2}$/.test(t));
              }
            }
          } else {
            times = fixedRaw.split(",").map((x) => x.trim()).filter((t) => /^\d{2}:\d{2}$/.test(t));
          }

          if (times.length > 0) {
            if (allowedDays && !allowedDays.has(curDay)) continue;
            if (!times.includes(curHHMM)) continue;
            if (lastRunBrtSlot === curSlotKey) continue;
            await this.triggerWorldBoss(row, { manual: false });
            continue;
          }
        }

        // 2. Fallback por intervalo em minutos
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

  /**
   * Motor de Movimentação Autoritativa de NPCs (wander, patrol, look_at_player)
   */
  updateNpcs(dt) {
    if (!this.mapManager || !this.mapManager.npcs) return;
    const now = Date.now();

    for (const npc of this.mapManager.npcs.values()) {
      if (npc.behavior === "wander") {
        if (!npc.isMoving && now >= npc.nextMoveTime) {
          // Sortear nova posição dentro do wanderRadius respeitando colisão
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

          // Transmite movimento a cada 120ms se houver jogadores no mapa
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
        // Encontra o jogador mais próximo a até 96px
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

  /**
   * Agendador no Fuso Oficial de Brasília (America/Sao_Paulo) com last_run persistido (Item 2.12)
   */
  checkBrasiliaScheduledEvents() {
    try {
      const now = new Date();
      // Formata YYYY-MM-DD HH:MM no fuso de Brasília para não repetir após restart no mesmo minuto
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

      // Agendamento automático da Caçada Selvagem (Horário de Brasília)
      this.checkHuntEventSchedule(brTime, brStamp).catch((e) => {
        console.warn("[HuntEvent] Erro no agendamento automático:", e.message);
      });

      // Percorre os mapas ativos procurando eventos agendados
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

  async checkHuntEventSchedule(brTime, brStamp) {
    const cfg = await this.getHuntEventConfig();
    if (!cfg || Number(cfg.enabled) !== 1) return;
    if (this.huntEvent?.status !== "idle") return;

    const hours = String(cfg.schedule_hours || "")
      .split(",")
      .map((s) => s.trim())
      .filter((s) => /^\d{2}:\d{2}$/.test(s));
    if (!hours.includes(brTime)) return;

    const jobKey = "hunt_event:auto";
    if (this.schedulerLastRuns?.get(jobKey) === brStamp) return;
    await this._persistSchedulerRun(jobKey, brStamp, { scheduleHours: cfg.schedule_hours });
    console.log(`[HuntEvent] 🏹 Disparando Caçada Selvagem automática às ${brStamp} (BRT)`);
    await this.startHuntEvent({ manual: false });
  }

  /**
   * Executa ações de eventos autoritativas no servidor (Fase 3.6 - Item A:
   * inclui teleport/TRANSFER_PLAYER, give_item/MMO_GIVE_ITEM, set_variable/CONTROL_VARIABLES,
   * open_shop, play_fx, show_dialog, give_reward, spawn_monster e toggle_switch sob withPlayerLock).
   */
  async executeEventActionsServerSide(ev, triggerPlayer, mapId) {
    if (!ev) return { ok: false, executed: [] };
    const runBody = async () => {
      const executed = [];
      const actions = ev.thenActions || ev.actions || ev.commands || [];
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
          const inSafeOrPomar = triggerPlayer.mapId === "pomarbranco"
            || Boolean(this.mapManager?.isInSafeZone?.(triggerPlayer.mapId, triggerPlayer.x, triggerPlayer.y));
          if (inSafeOrPomar) {
            triggerPlayer.inCombat = false;
            triggerPlayer.lastCombatTime = 0;
          }
          const combatLogMs = Number(this.combatLogSeconds || 10) * 1000;
          const inCombat = !act.forced && !inSafeOrPomar && (Date.now() - (triggerPlayer.lastCombatTime || 0)) < Math.min(8000, combatLogMs);
          if (inCombat) {
            this.io.to(triggerPlayer.socketId).emit("system_event", { category: "combat", text: "⚔️ Você não pode usar este teleporte durante o combate!" });
            continue;
          }
          const rawX = act.x !== undefined ? (Number(act.x) > 100 ? Number(act.x) : Number(act.x) * 32 + 16) : (destMap.spawnX || 400);
          const rawY = act.y !== undefined ? (Number(act.y) > 100 ? Number(act.y) : Number(act.y) * 32 + 16) : (destMap.spawnY || 400);
          const safe = this.mapManager.findNearestWalkable(destMapId, rawX, rawY, 20);

          const sock = this.io?.sockets?.sockets?.get(triggerPlayer.socketId);
          if (sock && triggerPlayer.mapId !== destMapId) {
            this.cleanupLocalCowPunisher(triggerPlayer.id);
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

          const addRes = await PersistenceManager.addItemToInventory(triggerPlayer.id, itemId, qty, triggerPlayer.maxInventorySlots || 60);
          if (addRes.success) {
            triggerPlayer.inventory = await PersistenceManager.getInventory(triggerPlayer.id);
            this.io.to(triggerPlayer.socketId).emit("inventory_data", { items: triggerPlayer.inventory, gold: triggerPlayer.gold });
            this.io.to(triggerPlayer.socketId).emit("system_event", { category: "system", text: `🎁 Você recebeu ${qty}x ${itemDef.name}!` });
          } else {
            const mailId = `mail_ev_${crypto.randomUUID()}`;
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
              await PersistenceManager.earnGold(p, gold, "event_give_reward");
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

  /**
   * Fase 4B: Resumo de jogadores online para o painel GM.
   */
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

  /**
   * Fase 4B: Executor autoritativo de comandos de GM com verificação de is_admin e auditoria obrigatória.
   */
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
        if (!params.target && !actor.characterId) return { ok: false, status: 400, error: "Informe params.target ou actor.characterId." };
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
        if (!params.target && !actor.characterId) return { ok: false, status: 400, error: "Informe params.target ou actor.characterId." };
        const target = findTargetPlayer(params.target || actor.characterId);
        if (!target) return { ok: false, status: 404, error: "Jogador alvo não está online." };
        target.gmGodMode = params.enabled !== undefined ? Boolean(params.enabled) : !target.gmGodMode;
        targetLabel = target.id;
        result = { ok: true, gmGodMode: target.gmGodMode, message: `Modo God de ${target.name}: ${target.gmGodMode ? "ATIVO" : "DESATIVADO"}.` };
      } else if (cmd === "invis") {
        if (!params.target && !actor.characterId) return { ok: false, status: 400, error: "Informe params.target ou actor.characterId." };
        const target = findTargetPlayer(params.target || actor.characterId);
        if (!target) return { ok: false, status: 404, error: "Jogador alvo não está online." };
        target.gmInvisible = params.enabled !== undefined ? Boolean(params.enabled) : !target.gmInvisible;
        targetLabel = target.id;
        result = { ok: true, gmInvisible: target.gmInvisible, message: `Invisibilidade GM de ${target.name}: ${target.gmInvisible ? "ATIVA" : "DESATIVADA"}.` };
      } else if (cmd === "give_gold") {
        if (!params.target && !actor.characterId) return { ok: false, status: 400, error: "Informe params.target ou actor.characterId." };
        const target = findTargetPlayer(params.target || actor.characterId);
        if (!target) return { ok: false, status: 404, error: "Jogador alvo não está online." };
        const amount = Math.trunc(Number(params.amount));
        if (!Number.isFinite(amount) || amount === 0 || Math.abs(amount) > 1000000) {
          return { ok: false, status: 400, error: "Quantidade de ouro inválida (-1.000.000 a +1.000.000)." };
        }
        await withPlayerLock(target.id, async () => {
          if (amount > 0) {
            await PersistenceManager.earnGold(target, amount, "gm_give_gold", { skipLock: true });
          } else {
            await PersistenceManager.spendGold(target, Math.abs(amount), "gm_give_gold", { skipLock: true });
          }
          await db.execute({
            sql: `INSERT INTO audit_transactions (id, actor_char_id, target_char_id, action, gold_delta, details)
                  VALUES (?, ?, ?, 'gm_give_gold', ?, ?)`,
            args: [`tx_gm_${crypto.randomUUID()}`, actor.characterId || actor.username || "gm", target.id, amount, JSON.stringify({ by: actor.username || "gm" })]
          }).catch(() => {});
          this.io?.to(target.socketId).emit("inventory_data", { items: target.inventory || [], gold: target.gold });
        });
        targetLabel = target.id;
        result = { ok: true, gold: target.gold, message: `${amount > 0 ? "+" : ""}${amount} ouro aplicado a ${target.name} (total: ${target.gold}).` };
      } else if (cmd === "give_item") {
        if (!params.target && !actor.characterId) return { ok: false, status: 400, error: "Informe params.target ou actor.characterId." };
        const target = findTargetPlayer(params.target || actor.characterId);
        if (!target) return { ok: false, status: 404, error: "Jogador alvo não está online." };
        const itemId = String(params.itemId || "").trim();
        const rawQty = Number(params.qty ?? 1);
        if (!Number.isFinite(rawQty) || rawQty <= 0) {
          return { ok: false, status: 400, error: "Quantidade inválida para entrega de item." };
        }
        const qty = Math.max(1, Math.min(999, Math.trunc(rawQty)));
        const itemDef = gameData.itemsById?.get(itemId) || gameData.itemsByCode?.get(itemId);
        if (!itemDef) return { ok: false, status: 404, error: `Item '${itemId}' não encontrado.` };
        let addRes = null;
        await withPlayerLock(target.id, async () => {
          addRes = await PersistenceManager.addItemToInventory(target.id, itemDef.id, qty, target.maxInventorySlots || 60, { skipLock: true });
          if (addRes?.success) {
            target.inventory = await PersistenceManager.getInventory(target.id);
            await db.execute({
              sql: `INSERT INTO audit_transactions (id, actor_char_id, target_char_id, action, item_id, qty, details)
                    VALUES (?, ?, ?, 'gm_give_item', ?, ?, ?)`,
              args: [`tx_gm_${crypto.randomUUID()}`, actor.characterId || actor.username || "gm", target.id, itemDef.id, qty, JSON.stringify({ by: actor.username || "gm" })]
            }).catch(() => {});
            this.io?.to(target.socketId).emit("inventory_data", { items: target.inventory, gold: target.gold });
          }
        });
        if (!addRes?.success) {
          return { ok: false, status: 400, error: addRes?.reason === "FULL" ? "Inventário do alvo está cheio." : "Falha ao entregar item." };
        }
        targetLabel = target.id;
        result = { ok: true, message: `${qty}x [${itemDef.name}] entregue a ${target.name}.` };
      } else if (cmd === "teleport") {
        if (!params.target && !actor.characterId) return { ok: false, status: 400, error: "Informe params.target ou actor.characterId." };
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
            sock.to(oldMap).emit("player_left", { id: target.id });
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
        if (!spawned) {
          return { ok: false, status: 500, error: `Falha ao invocar monstro [${tpl.name}] em ${mapObj.name}.` };
        }
        targetLabel = `${mapId}:${tpl.id}`;
        result = { ok: true, monsterId: tpl.id, mapId, x, y, spawnedId: spawned.id || spawned.instanceId || null, message: `Monstro [${tpl.name}] invocado em ${mapObj.name} (${x}, ${y}).` };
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
    if (!summoner || summoner.state === "DEAD" || summoner.state === "IDLE" || !summoner.targetPlayerId) return;
    const now = Date.now();
    // Limpa IDs expirados ou mortos do conjunto ativo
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
        isAlexClone: Boolean(act.isAlexClone),
        gameEngine: this
      });
      m.isAlexClone = Boolean(act.isAlexClone);
      if (Number(act.hpOverride) > 0) {
        m.maxHp = Number(act.hpOverride);
        m.hp = Number(act.hpOverride);
      } else if (Number(act.hpScale) > 0 && Number(act.hpScale) !== 1) {
        m.maxHp = Math.max(1, Math.round(m.maxHp * Number(act.hpScale)));
        m.hp = m.maxHp;
      }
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
    for (const [mid, m] of this.monsters.entries()) {
      if (m.parentBossId === boss.instanceId) {
        this.monsters.delete(mid);
      }
    }
  }

  onBossReset(boss) {
    if (!boss) return;
    this.cleanupBossMinionsAndClones(boss);
    if (boss.mapId === "slorvag" && String(boss.code || boss.templateId || "").toLowerCase() === "hym") {
      this.resetSlorvagHymEncounter(boss);
    }
    for (const p of this.players.values()) {
      if (p.buffs?.get("necro_antiheal")?.sourceMonsterId === boss.instanceId) {
        p.buffs.delete("necro_antiheal");
      }
    }
  }

  activateHymSlorvagEvent(hymMonster) {
    if (!hymMonster || hymMonster.mapId !== "slorvag" || hymMonster.state === "DEAD") return;
    if (hymMonster._hymEventActive) return;
    hymMonster._hymEventActive = true;
    for (const m of this.monsters.values()) {
      if (m && m.mapId === "slorvag" && m.isHymNocnica && m.state !== "DEAD") {
        m.hymEventActive = true;
        m.behavior = "aggressive";
      }
    }
  }

  onUdalrykDied(udalryk) {
    if (!udalryk || udalryk._deathHandled || udalryk.state === "DEAD") return;
    udalryk._deathHandled = true;
    udalryk.hp = 0;
    udalryk.state = "DEAD";
    udalryk.isMoving = false;

    for (const m of this.monsters.values()) {
      if (m && m.mapId === "slorvag" && String(m.code || m.templateId || "").toLowerCase() === "hym" && m.state !== "DEAD" && m.hp > 0) {
        const healAmt = Math.round(m.maxHp * 0.20);
        m.hp = Math.min(m.maxHp, m.hp + healAmt);
        this.io?.to("slorvag").emit("combat_event", {
          type: "boss_heal",
          monsterId: m.instanceId,
          amount: healAmt,
          x: m.x,
          y: m.y
        });
        break;
      }
    }
    this.io?.to("slorvag").emit("system_event", {
      category: "combat",
      text: "Um Udalryk sucumbiu às Nocnicas! O Hym se alimentou da culpa e recuperou 20% de vida!"
    });
  }

  resetSlorvagHymEncounter(hymBoss = null) {
    if (hymBoss) hymBoss._hymEventActive = false;
    for (const m of this.monsters.values()) {
      if (!m || m.mapId !== "slorvag") continue;
      if (m.isProtectedUdalryk) {
        m._deathHandled = false;
        m.hp = m.maxHp;
        m.state = "IDLE";
        m.isMoving = false;
        m.x = m.spawnX;
        m.y = m.spawnY;
      } else if (m.isHymNocnica) {
        m._deathHandled = false;
        m.hp = m.maxHp;
        m.state = "IDLE";
        m.isMoving = false;
        m.hymEventActive = false;
        m.behavior = "passive";
        m.targetPlayerId = null;
        m.damageContributors?.clear?.();
        m.x = m.spawnX;
        m.y = m.spawnY;
      }
    }
  }

  loadJuniorEscapeRoutes() {
    try {
      const __dir = path.dirname(fileURLToPath(import.meta.url));
      const p = path.resolve(__dir, "../db/junior_escape_routes.json");
      if (fs.existsSync(p)) {
        this.juniorRoutes = JSON.parse(fs.readFileSync(p, "utf8"));
      } else {
        this.juniorRoutes = {};
      }
    } catch (err) {
      console.warn("[Junior] Erro ao carregar junior_escape_routes.json:", err.message);
      this.juniorRoutes = {};
    }
  }

  spawnJuniorEvent(forcedMapId = null) {
    if (!this.juniorRoutes || Object.keys(this.juniorRoutes).length === 0) {
      this.loadJuniorEscapeRoutes();
    }
    for (const m of this.monsters.values()) {
      if (m && m.isJuniorEscapeBoss && m.state !== "DEAD") {
        return { ok: false, reason: "Já existe um Filho da Puta Júnior ativo!" };
      }
    }
    const keys = Object.keys(this.juniorRoutes || {});
    if (keys.length === 0) return { ok: false, reason: "Sem rotas configuradas." };

    let chosenMapId = (forcedMapId && this.juniorRoutes[forcedMapId]) ? forcedMapId : null;
    if (!chosenMapId) {
      const pool = keys.filter((k) => k !== this._lastJuniorMapId);
      const list = pool.length > 0 ? pool : keys;
      chosenMapId = list[Math.floor(Math.random() * list.length)];
    }
    this._lastJuniorMapId = chosenMapId;
    const route = this.juniorRoutes[chosenMapId];
    const mapInfo = this.mapManager?.getMap?.(chosenMapId);
    const mapScale = Number(mapInfo?.mapScale || mapInfo?.data?.map_scale || 1.0);
    const mapMaxLv = Math.max(1, Number(route.maxLevel || 10));
    const dynamicHp = Math.round(650 + mapMaxLv * 320 + Math.pow(mapMaxLv, 1.35) * 28);

    const worldPath = (route.path || []).map((pt) => ({
      x: Math.round((Number(pt.x) * 32 + 16) * mapScale),
      y: Math.round((Number(pt.y) * 32 + 16) * mapScale)
    }));
    if (worldPath.length === 0) return { ok: false, reason: "Rota vazia." };

    const tpl = gameData.monsters?.get?.("filho_da_puta_junior") || {
      id: "filho_da_puta_junior",
      code: "filho_da_puta_junior",
      name: "Filho da Puta Júnior",
      type: "human",
      level: mapMaxLv,
      max_hp: dynamicHp,
      attack_power: 0,
      defense: 60,
      magic_defense: 60,
      move_speed: 110,
      sprite_key: "filhodaputajunior",
      scale: 0.25,
      is_boss: 1,
      tier: "boss"
    };

    const instId = `junior_event_${Date.now()}`;
    const mon = new Monster(
      instId,
      "filho_da_puta_junior",
      worldPath[0].x,
      worldPath[0].y,
      chosenMapId,
      { ...tpl, level: mapMaxLv, max_hp: dynamicHp },
      this.mapManager,
      { isTemporarySummon: true, gameEngine: this }
    );
    mon.gameEngine = this;
    mon.isJuniorEscapeBoss = true;
    mon.isTemporarySummon = true;
    mon.noRespawn = true;
    mon.maxHp = dynamicHp;
    mon.hp = dynamicHp;
    mon.level = mapMaxLv;
    mon.behavior = "passive";
    mon.juniorPath = worldPath;
    mon.juniorPathIdx = 1;
    mon.juniorMapScale = mapScale;
    mon.juniorMapName = route.mapName || chosenMapId;
    mon.juniorMaxLevel = mapMaxLv;
    this.monsters.set(instId, mon);

    const msg = `AVISO GLOBAL: Filho da Puta Júnior foi avistado em ${mon.juniorMapName}! Intercepte-o antes que ele consiga fugir!`;
    this.io?.emit("system_event", { category: "world_boss", text: msg });
    this.io?.emit("junior_event_announced", { mapId: chosenMapId, mapName: mon.juniorMapName, instanceId: instId, hp: dynamicHp, level: mapMaxLv });
    return { ok: true, mapId: chosenMapId, mapName: mon.juniorMapName, instanceId: instId, hp: dynamicHp, level: mapMaxLv };
  }

  onJuniorEscaped(mon) {
    if (!mon || mon._escaped || mon._deathHandled) return;
    mon._escaped = true;
    mon.state = "DEAD";
    this.monsters.delete(mon.instanceId);
    this.io?.to(mon.mapId).emit("combat_event", {
      type: "skill_vfx",
      vfx_key: "pvfx:smoke/escape",
      x: mon.x,
      y: mon.y
    });
    this.io?.emit("system_event", {
      category: "world_boss",
      text: `Filho da Puta Júnior conseguiu escapar de ${mon.juniorMapName || mon.mapId}!`
    });
  }

  spawnBossClone(boss, act = {}) {
    if (!boss || boss.isTemporarySummon || boss.state === "DEAD" || boss.state === "IDLE" || !boss.targetPlayerId) return;
    // Limite máximo de 2 clones ativos simultâneos por boss pai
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
      this.playersById.delete(oldId);
      this.playersById.set(player.id, player);
      player.switchHero(newHeroId, charRow);
      player.lastHeroSwitch = Date.now() + 10000; // Dobra o cooldown de troca de herói (20s)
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

  async processDailyVipDeduction() {
    try {
      const now = new Date();
      const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "America/Sao_Paulo",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false
      }).formatToParts(now);
      const getPart = (t) => parts.find((p) => p.type === t)?.value || "00";
      const todayBrt = `${getPart("year")}-${getPart("month")}-${getPart("day")}`;
      const hour = Number(getPart("hour"));
      const minute = Number(getPart("minute"));
      if (hour === 0 && minute < 1) return { checked: false, reason: "before_00_01_brt" };

      const dueRes = await db.execute({
        sql: `SELECT id, vip_days_remaining, vip_last_deducted_date
              FROM users
              WHERE vip_active = 1 AND vip_days_remaining > 0
                AND (vip_last_deducted_date IS NULL OR vip_last_deducted_date != ?)`,
        args: [todayBrt]
      });
      if (!dueRes.rows?.length) return { checked: true, updated: 0, date: todayBrt };

      let updated = 0;
      for (const u of dueRes.rows) {
        const newDays = Math.max(0, Number(u.vip_days_remaining || 0) - 1);
        const newActive = newDays > 0 ? 1 : 0;
        await db.execute({
          sql: "UPDATE users SET vip_days_remaining = ?, vip_active = ?, vip_last_deducted_date = ? WHERE id = ?",
          args: [newDays, newActive, todayBrt, u.id]
        });
        updated++;

        if (newActive === 0) {
          await db.execute({
            sql: "UPDATE player_skins SET equipped = 0 WHERE account_id = ? AND source = 'vip'",
            args: [u.id]
          }).catch(() => {});
        }

        for (const p of this.players.values()) {
          if (String(p.userId) !== String(u.id)) continue;
          p.vipDaysRemaining = newDays;
          p.vipActive = newActive === 1;
          if (newActive === 0) {
            if (p.activeSkinSource === "vip") {
              p.activeSkinId = null;
              p.activeSkinSprite = null;
              p.activeSkinSource = null;
            }
            const sock = this.io?.sockets?.sockets?.get(p.socketId);
            if (sock) {
              sock.emit("system_event", { category: "system", text: "👑 Seu plano VIP expirou! As skins exclusivas de VIP voltaram ao padrão (nenhum progresso foi apagado)." });
              sock.emit("self_stats", p.toSelfStats());
              const curH = String(p.heroId || "").toLowerCase();
              if (["saskia", "iorveth", "vivienne"].includes(curH) && !p.isAdmin) {
                const unlRes = await db.execute({
                  sql: "SELECT 1 FROM player_unlocked_vip_heroes WHERE account_id = ? AND hero_id = ? LIMIT 1",
                  args: [u.id, curH]
                });
                if (!unlRes.rows?.length) {
                  sock.emit("vip_hero_expired_switch", { fallbackHeroId: "geralt" });
                }
              }
            }
          } else {
            this.io?.to(p.socketId).emit("self_stats", p.toSelfStats());
          }
        }
      }
      if (updated > 0) {
        console.log(`[VIP Cron BRT] Desconto diário (${todayBrt}) aplicado em ${updated} conta(s).`);
      }
      return { checked: true, updated, date: todayBrt };
    } catch (err) {
      console.error("[VIP Cron BRT] Erro:", err.message);
      return { checked: false, error: err.message };
    }
  }

  async getAdmTestArenaCatalog() {
    const excluded = new Set(["ovelha", "porco", "vaca", "geels_reflexo", "udalryk"]);
    const rows = [];
    if (gameData.monsters && gameData.monsters.size > 0) {
      for (const m of gameData.monsters.values()) {
        if (m) rows.push(m);
      }
    } else {
      const res = await db.execute("SELECT id, code, name, level, sprite_key, scale, is_boss, tier FROM monsters ORDER BY level ASC, name ASC").catch(() => ({ rows: [] }));
      for (const r of (res.rows || [])) rows.push(r);
    }
    const seen = new Set();
    const bosses = [];
    const monsters = [];
    for (const m of rows) {
      const code = String(m.code || m.id || "").trim();
      const lower = code.toLowerCase();
      if (!code || seen.has(lower) || excluded.has(lower)) continue;
      seen.add(lower);
      const tier = String(m.tier || "").toLowerCase();
      const isBoss = Boolean(m.is_boss) || tier === "boss" || tier === "miniboss" || tier === "world_boss";
      const entry = {
        code,
        name: String(m.name || code),
        level: Number(m.level || 1),
        sprite_key: String(m.sprite_key || code),
        scale: Number(m.scale || 1),
        is_boss: isBoss,
        tier: tier || (isBoss ? "boss" : "normal")
      };
      if (isBoss) bosses.push(entry);
      else monsters.push(entry);
    }
    bosses.sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
    monsters.sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
    return { bosses, monsters };
  }

  async admTestArenaEnter(player, monsterCodes = []) {
    if (!player || !player.isAdmin) {
      return { ok: false, error: "Acesso restrito à administração." };
    }
    const codes = Array.isArray(monsterCodes)
      ? monsterCodes.map((c) => String(c || "").trim()).filter(Boolean).slice(0, 3)
      : [];
    if (codes.length < 1 || codes.length > 3) {
      return { ok: false, error: "Selecione entre 1 e 3 criaturas para a Arena de Testes." };
    }
    const targetMapId = "arena_de_testes_adm";
    let arenaMap = this.mapManager?.getMap(targetMapId);
    if (!arenaMap && typeof this.mapManager?.reloadMap === "function") {
      arenaMap = await this.mapManager.reloadMap(targetMapId).catch(() => null);
    }
    if (!arenaMap) {
      return { ok: false, error: "Mapa arena_de_testes_adm não encontrado no servidor." };
    }

    // Remove quaisquer monstros anteriores da arena de testes
    for (const [instId, m] of this.monsters.entries()) {
      if (m && m.mapId === targetMapId) {
        this.monsters.delete(instId);
      }
    }

    const resolveTpl = async (code) => {
      let tpl = gameData.monsters?.get?.(code) || gameData.monsters?.get?.(code.toLowerCase());
      if (!tpl && gameData.monsters) {
        for (const v of gameData.monsters.values()) {
          if (String(v?.code || "").toLowerCase() === code.toLowerCase() || String(v?.id || "").toLowerCase() === code.toLowerCase()) {
            tpl = v;
            break;
          }
        }
      }
      if (!tpl) {
        const res = await db.execute({ sql: "SELECT * FROM monsters WHERE code = ? OR id = ? LIMIT 1", args: [code, code] }).catch(() => ({ rows: [] }));
        tpl = res.rows?.[0] || null;
      }
      return tpl;
    };

    const mapW = Number(arenaMap.width || 1376);
    const mapH = Number(arenaMap.height || 768);
    const cx = Math.round(mapW * 0.54);
    const cy = Math.round(mapH * 0.5);
    const offsets = [
      [-120, 0],
      [0, -76],
      [120, 0]
    ];

    const spawned = [];
    const now = Date.now();
    for (let i = 0; i < codes.length; i++) {
      const code = codes[i];
      const tpl = await resolveTpl(code);
      if (!tpl) {
        return { ok: false, error: `Criatura não encontrada no banco: ${code}` };
      }
      const [ox, oy] = offsets[i] || [0, 0];
      const rawX = cx + ox;
      const rawY = cy + oy;
      const pos = this.mapManager?.findNearestWalkable
        ? this.mapManager.findNearestWalkable(targetMapId, rawX, rawY, 14, { avoidSafeZone: true })
        : { x: rawX, y: rawY };
      const instId = `adm_test_${targetMapId}_${now}_${i}`;
      const mon = new Monster(
        instId,
        tpl.code || tpl.id || code,
        pos.x,
        pos.y,
        targetMapId,
        tpl,
        this.mapManager,
        {
          isTemporarySummon: true,
          summonExpiresAt: now + 24 * 60 * 60 * 1000,
          gameEngine: this
        }
      );
      mon.spawnX = pos.x;
      mon.spawnY = pos.y;
      mon.homeX = pos.x;
      mon.homeY = pos.y;
      this.monsters.set(instId, mon);
      spawned.push({
        instanceId: instId,
        code: tpl.code || tpl.id || code,
        name: tpl.name || code,
        level: Number(tpl.level || 1),
        x: pos.x,
        y: pos.y
      });
    }

    let spawnX = Number(arenaMap.spawnX || 176);
    let spawnY = Number(arenaMap.spawnY || 240);
    if (Array.isArray(arenaMap.safeZones) && arenaMap.safeZones.length > 0) {
      const sz = arenaMap.safeZones[0];
      spawnX = Math.round(Number(sz.x || 0) + Number(sz.width || 0) * 0.5);
      spawnY = Math.round(Number(sz.y || 0) + Number(sz.height || 0) * 0.5);
    }
    const safePos = this.mapManager?.findNearestWalkableTile
      ? this.mapManager.findNearestWalkableTile(targetMapId, spawnX, spawnY)
      : { x: spawnX, y: spawnY };

    return {
      ok: true,
      mapId: targetMapId,
      spawnX: safePos.x,
      spawnY: safePos.y,
      spawned
    };
  }

  async setAdmPlayerLevel(player, rawLevel) {
    if (!player || !player.isAdmin) {
      return { ok: false, error: "Acesso restrito à administração." };
    }
    const lvl = Math.max(1, Math.min(150, Math.round(Number(rawLevel))));
    if (!Number.isFinite(lvl)) {
      return { ok: false, error: "Nível inválido (use entre 1 e 150)." };
    }
    return await syncCharacterProgression(player.id, lvl, {
      livePlayer: player,
      io: this.io,
      exp: 0,
      healFull: true
    });
  }

  // =====================================================================
  // COLISEU PVP 1v1 DE LUGOS LOUCO (PASSE DE BATALHA, SALAS & RANKINGS)
  // =====================================================================
  getBrtEffectiveDayKey(date = new Date()) {
    const fmt = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Sao_Paulo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false
    });
    const parts = Object.fromEntries(fmt.formatToParts(date).map((p) => [p.type, p.value]));
    const y = Number(parts.year);
    const m = Number(parts.month);
    const d = Number(parts.day);
    const hh = Number(parts.hour) % 24;
    const mm = Number(parts.minute);
    if (hh === 0 && mm < 1) {
      const prev = new Date(Date.UTC(y, m - 1, d) - 86400000);
      return prev.toISOString().slice(0, 10);
    }
    return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  }

  getPlayerBattlePassCount(player) {
    if (!player || !Array.isArray(player.inventory)) return 0;
    return player.inventory
      .filter((i) => (i.item_id === "passe_batalha_pvp" || i.code === "passe_batalha_pvp") && Number(i.quantity || 0) > 0)
      .reduce((acc, i) => acc + Number(i.quantity || 0), 0);
  }

  async getPlayerBattlePassStatus(player, nowDate = new Date()) {
    const brtDay = this.getBrtEffectiveDayKey(nowDate);
    const userId = String(player?.userId || player?.id || "");
    let boughtToday = 0;
    if (userId) {
      const r = await db.execute({
        sql: "SELECT COALESCE(SUM(quantity), 0) AS total FROM pvp_pass_purchases WHERE user_id = ? AND brt_day = ?",
        args: [userId, brtDay]
      }).catch(() => ({ rows: [{ total: 0 }] }));
      boughtToday = Number(r.rows?.[0]?.total || 0);
    }
    return {
      passes: this.getPlayerBattlePassCount(player),
      boughtToday,
      dailyLimit: 5,
      price: 150,
      brtDay
    };
  }

  async buyBattlePass(player, nowDate = new Date()) {
    if (!player) return { ok: false, error: "Jogador não autenticado." };
    const status = await this.getPlayerBattlePassStatus(player, nowDate);
    if (status.boughtToday >= 5) {
      return {
        ok: false,
        error: "Limite diário atingido: você já comprou 5 Passes de Batalha hoje (reseta às 00:01 BRT).",
        status
      };
    }
    if (Number(player.gold || 0) < 150) {
      return {
        ok: false,
        error: "Coroas insuficientes! Cada Passe de Batalha custa 150 Coroas.",
        status
      };
    }
    player.gold = Math.max(0, Number(player.gold || 0) - 150);
    await db.execute({ sql: "UPDATE characters SET gold = ? WHERE id = ?", args: [player.gold, player.id] });

    const existing = (player.inventory || []).find((i) => i.item_id === "passe_batalha_pvp" || i.code === "passe_batalha_pvp");
    if (existing) {
      existing.quantity = Number(existing.quantity || 0) + 1;
      await db.execute({ sql: "UPDATE inventory SET quantity = ? WHERE id = ?", args: [existing.quantity, existing.id] });
    } else {
      const newId = crypto.randomUUID();
      const usedSlots = new Set((player.inventory || []).map((i) => Number(i.slot_index)).filter((n) => Number.isFinite(n) && n >= 0));
      let nextSlot = 0;
      while (usedSlots.has(nextSlot)) nextSlot++;
      await db.execute({
        sql: "INSERT INTO inventory (id, character_id, item_id, quantity, slot_index, equipped) VALUES (?, ?, 'passe_batalha_pvp', 1, ?, 0)",
        args: [newId, player.id, nextSlot]
      });
      if (!Array.isArray(player.inventory)) player.inventory = [];
      player.inventory.push({
        id: newId,
        character_id: player.id,
        item_id: "passe_batalha_pvp",
        code: "passe_batalha_pvp",
        name: "Passe de Batalha",
        type: "key",
        rarity: "rare",
        quantity: 1,
        slot_index: nextSlot,
        equipped: 0
      });
    }

    const userId = String(player.userId || player.id);
    await db.execute({
      sql: "INSERT INTO pvp_pass_purchases (user_id, brt_day, quantity) VALUES (?, ?, 1)",
      args: [userId, status.brtDay]
    });

    const nextStatus = await this.getPlayerBattlePassStatus(player, nowDate);
    return { ok: true, gold: player.gold, status: nextStatus };
  }

  async consumeBattlePass(player) {
    if (!player || !Array.isArray(player.inventory)) return false;
    const row = player.inventory.find((i) => (i.item_id === "passe_batalha_pvp" || i.code === "passe_batalha_pvp") && Number(i.quantity || 0) > 0);
    if (!row) return false;
    row.quantity = Number(row.quantity) - 1;
    if (row.quantity <= 0) {
      player.inventory = player.inventory.filter((i) => i.id !== row.id);
      await db.execute({ sql: "DELETE FROM inventory WHERE id = ?", args: [row.id] }).catch(() => {});
    } else {
      await db.execute({ sql: "UPDATE inventory SET quantity = ? WHERE id = ?", args: [row.quantity, row.id] }).catch(() => {});
    }
    return true;
  }

  listOpenPvpRooms() {
    const rooms = [];
    for (const r of this.pvpRooms.values()) {
      if (r.status === "waiting") {
        rooms.push({
          id: r.id,
          hostId: r.hostId,
          hostName: r.hostName,
          hostHero: r.hostHero,
          hostLevel: r.hostLevel,
          hasPassword: Boolean(r.password),
          createdAt: r.createdAt
        });
      }
    }
    return rooms;
  }

  listPvpOnlineCandidates(excludePlayerId) {
    const list = [];
    for (const p of this.players.values()) {
      if (!p || p.id === excludePlayerId || p.hp <= 0) continue;
      if (p.pvpDuelRoomId || p.arenaRoomId || String(p.mapId || "").startsWith("inst_conj_")) continue;
      list.push({
        id: p.id,
        name: p.name,
        heroId: p.heroId,
        level: Number(p.level || 1),
        mapId: p.mapId
      });
    }
    return list;
  }

  createPvpRoom(hostPlayer, { password = "" } = {}) {
    if (!hostPlayer) return { ok: false, error: "Jogador inválido." };
    if (hostPlayer.pvpDuelRoomId || hostPlayer.arenaRoomId || String(hostPlayer.mapId || "").startsWith("inst_conj_")) {
      return { ok: false, error: "Você já está em uma arena ou instância ativa." };
    }
    if (this.getPlayerBattlePassCount(hostPlayer) < 1) {
      return { ok: false, error: "Você precisa de pelo menos 1 Passe de Batalha para criar uma sala PVP." };
    }
    const roomId = crypto.randomUUID().slice(0, 8);
    const instanceMapId = `pvp_beauclair_${roomId}`;
    const room = {
      id: roomId,
      instanceMapId,
      hostId: hostPlayer.id,
      hostUserId: String(hostPlayer.userId || hostPlayer.id),
      hostName: hostPlayer.name,
      hostHero: hostPlayer.heroId,
      hostLevel: Number(hostPlayer.level || 1),
      guestId: null,
      guestUserId: null,
      guestName: null,
      guestHero: null,
      guestLevel: null,
      password: String(password || "").trim(),
      status: "waiting",
      timerStarted: false,
      firstHitAt: null,
      endsAt: null,
      durationSec: 300,
      createdAt: Date.now()
    };
    this.pvpRooms.set(roomId, room);
    hostPlayer.pvpDuelRoomId = roomId;
    return {
      ok: true,
      room,
      spawnX: 256,
      spawnY: 384
    };
  }

  async joinPvpRoom(guestPlayer, roomId, { password = "" } = {}) {
    const room = this.pvpRooms.get(roomId);
    if (!room || room.status !== "waiting") {
      return { ok: false, error: "Sala não encontrada ou duelo já iniciado." };
    }
    if (!guestPlayer || room.hostId === guestPlayer.id) {
      return { ok: false, error: "Você não pode entrar na própria sala como oponente." };
    }
    if (guestPlayer.pvpDuelRoomId || guestPlayer.arenaRoomId || String(guestPlayer.mapId || "").startsWith("inst_conj_")) {
      return { ok: false, error: "Você já está em outra arena ou instância." };
    }
    if (room.password && String(password || "").trim() !== room.password) {
      return { ok: false, error: "Senha incorreta para entrar nesta sala." };
    }
    const host = this.players.get(room.hostId);
    if (!host) {
      this.pvpRooms.delete(roomId);
      return { ok: false, error: "O criador da sala desconectou." };
    }
    if (this.getPlayerBattlePassCount(host) < 1) {
      return { ok: false, error: "O criador da sala não possui mais Passe de Batalha." };
    }
    if (this.getPlayerBattlePassCount(guestPlayer) < 1) {
      return { ok: false, error: "Você precisa de 1 Passe de Batalha para participar do duelo." };
    }

    await this.consumeBattlePass(host);
    await this.consumeBattlePass(guestPlayer);

    room.guestId = guestPlayer.id;
    room.guestUserId = String(guestPlayer.userId || guestPlayer.id);
    room.guestName = guestPlayer.name;
    room.guestHero = guestPlayer.heroId;
    room.guestLevel = Number(guestPlayer.level || 1);
    room.status = "fighting";
    room.timerStarted = false;
    room.firstHitAt = null;
    room.endsAt = null;
    guestPlayer.pvpDuelRoomId = roomId;

    host.hp = host.maxHp;
    host.energy = host.maxEnergy;
    host.isDead = false;
    guestPlayer.hp = guestPlayer.maxHp;
    guestPlayer.energy = guestPlayer.maxEnergy;
    guestPlayer.isDead = false;

    return {
      ok: true,
      room,
      host,
      guest: guestPlayer,
      guestSpawnX: 1120,
      guestSpawnY: 384
    };
  }

  cancelEmptyPvpRoom(player) {
    if (!player?.pvpDuelRoomId) return { ok: false };
    const room = this.pvpRooms.get(player.pvpDuelRoomId);
    player.pvpDuelRoomId = null;
    if (!room) return { ok: true };
    if (room.status === "waiting" && room.hostId === player.id) {
      this.pvpRooms.delete(room.id);
      return { ok: true, room };
    }
    return { ok: false };
  }

  getPvpDuelStatePayload(room) {
    if (!room) return null;
    const host = this.players.get(room.hostId);
    const guest = room.guestId ? this.players.get(room.guestId) : null;
    const remainingSec = room.timerStarted && room.endsAt
      ? Math.max(0, Math.ceil((room.endsAt - Date.now()) / 1000))
      : room.durationSec;
    return {
      roomId: room.id,
      instanceMapId: room.instanceMapId,
      status: room.status,
      timerStarted: Boolean(room.timerStarted),
      remainingSec,
      host: {
        id: room.hostId,
        name: room.hostName,
        heroId: room.hostHero,
        level: room.hostLevel,
        hp: Number(host?.hp ?? 0),
        maxHp: Number(host?.maxHp ?? 100)
      },
      guest: guest || room.guestId ? {
        id: room.guestId,
        name: room.guestName,
        heroId: room.guestHero,
        level: room.guestLevel,
        hp: Number(guest?.hp ?? 0),
        maxHp: Number(guest?.maxHp ?? 100)
      } : null
    };
  }

  broadcastPvpDuelState(room) {
    if (!room) return;
    const payload = this.getPvpDuelStatePayload(room);
    const hostSock = this.io?.sockets?.sockets?.get(this.players.get(room.hostId)?.socketId);
    const guestSock = room.guestId ? this.io?.sockets?.sockets?.get(this.players.get(room.guestId)?.socketId) : null;
    hostSock?.emit("pvp_duel_state", payload);
    guestSock?.emit("pvp_duel_state", payload);
  }

  onPvpDuelHit(attacker, defender, dealt = 0) {
    if (!attacker || !defender || dealt <= 0) return;
    const roomId = attacker.pvpDuelRoomId || defender.pvpDuelRoomId;
    if (!roomId) return;
    const room = this.pvpRooms.get(roomId);
    if (!room || room.status !== "fighting") return;
    if (!room.timerStarted) {
      room.timerStarted = true;
      room.firstHitAt = Date.now();
      room.endsAt = room.firstHitAt + (room.durationSec || 300) * 1000;
    }
    this.broadcastPvpDuelState(room);
  }

  tickPvpDuels(now = Date.now()) {
    for (const [invId, inv] of this.pvpInvites.entries()) {
      if (now >= inv.expiresAt) this.pvpInvites.delete(invId);
    }
    for (const room of Array.from(this.pvpRooms.values())) {
      if (room.status !== "fighting") continue;
      if (room.timerStarted && room.endsAt && now >= room.endsAt) {
        const host = this.players.get(room.hostId);
        const guest = this.players.get(room.guestId);
        const hostHp = Number(host?.hp ?? 0);
        const guestHp = Number(guest?.hp ?? 0);
        let winnerId = room.hostId;
        if (guestHp > hostHp) winnerId = room.guestId;
        else if (guestHp === hostHp) {
          const hPct = host?.maxHp ? hostHp / host.maxHp : 0;
          const gPct = guest?.maxHp ? guestHp / guest.maxHp : 0;
          if (gPct > hPct) winnerId = room.guestId;
        }
        this.finishPvpDuel(room.id, winnerId, "timeout").catch(() => {});
      } else if (room.timerStarted) {
        this.broadcastPvpDuelState(room);
      }
    }
  }

  async finishPvpDuel(roomId, winnerId, reason = "ko") {
    const room = this.pvpRooms.get(roomId);
    if (!room || room.status === "ended") return null;
    room.status = "ended";
    this.pvpRooms.delete(roomId);

    const host = this.players.get(room.hostId);
    const guest = room.guestId ? this.players.get(room.guestId) : null;
    const isHostWinner = String(winnerId) === String(room.hostId);
    const winUserId = isHostWinner ? room.hostUserId : room.guestUserId;
    const winName = isHostWinner ? room.hostName : room.guestName;
    const loseUserId = isHostWinner ? room.guestUserId : room.hostUserId;
    const loseName = isHostWinner ? room.guestName : room.hostName;

    if (winUserId) {
      await db.execute({
        sql: `INSERT INTO pvp_coliseum_stats (user_id, username, wins, losses, updated_at)
              VALUES (?, ?, 1, 0, CURRENT_TIMESTAMP)
              ON CONFLICT(user_id) DO UPDATE SET username = excluded.username, wins = wins + 1, updated_at = CURRENT_TIMESTAMP`,
        args: [String(winUserId), String(winName || "Guerreiro")]
      }).catch(() => {});
    }
    if (loseUserId) {
      await db.execute({
        sql: `INSERT INTO pvp_coliseum_stats (user_id, username, wins, losses, updated_at)
              VALUES (?, ?, 0, 1, CURRENT_TIMESTAMP)
              ON CONFLICT(user_id) DO UPDATE SET username = excluded.username, losses = losses + 1, updated_at = CURRENT_TIMESTAMP`,
        args: [String(loseUserId), String(loseName || "Guerreiro")]
      }).catch(() => {});
    }

    const resultPayload = {
      roomId: room.id,
      reason,
      winnerId: isHostWinner ? room.hostId : room.guestId,
      winnerName: winName || "Vencedor",
      loserId: isHostWinner ? room.guestId : room.hostId,
      loserName: loseName || "Perdedor"
    };

    for (const p of [host, guest]) {
      if (!p) continue;
      p.pvpDuelRoomId = null;
      p.hp = p.maxHp;
      p.energy = p.maxEnergy;
      p.isDead = false;
      const sock = this.io?.sockets?.sockets?.get(p.socketId);
      sock?.emit("pvp_duel_ended", resultPayload);
      if (typeof this._returnPlayerToPomar === "function") {
        await this._returnPlayerToPomar(p).catch(() => {});
      } else {
        p.mapId = "pomarbranco";
        p.x = 480;
        p.y = 704;
      }
    }
    return resultPayload;
  }

  async getColiseumRankings(type = "characters") {
    if (type === "pvp") {
      const r = await db.execute(
        "SELECT user_id, username, wins, losses FROM pvp_coliseum_stats ORDER BY wins DESC, losses ASC, updated_at ASC LIMIT 25"
      ).catch(() => ({ rows: [] }));
      return (r.rows || []).map((row, idx) => ({
        pos: idx + 1,
        username: row.username || "Guerreiro",
        wins: Number(row.wins || 0),
        losses: Number(row.losses || 0)
      }));
    }

    if (type === "pve") {
      const [charRes, mapsRes] = await Promise.all([
        db.execute(`
          SELECT c.id, c.name, c.level, c.map_id, c.flags, u.username
          FROM characters c
          LEFT JOIN users u ON u.id = c.user_id
          ORDER BY c.level DESC
          LIMIT 100
        `).catch(() => ({ rows: [] })),
        db.execute("SELECT id, name, published_data FROM maps").catch(() => ({ rows: [] }))
      ]);
      const mapInfo = new Map();
      for (const m of (mapsRes.rows || [])) {
        let ch = 1;
        try {
          const pd = JSON.parse(m.published_data || "{}");
          ch = Number(pd.chapter || (String(m.id).startsWith("dlc_") ? 6 : 1));
        } catch {}
        mapInfo.set(m.id, { name: m.name || m.id, chapter: ch });
      }
      const rows = (charRes.rows || []).map((c) => {
        let flags = {};
        try { flags = JSON.parse(c.flags || "{}"); } catch {}
        const unlocked = Array.isArray(flags.unlocked_maps) ? flags.unlocked_maps : [];
        const curId = c.map_id || "pomarbranco";
        let maxChap = mapInfo.get(curId)?.chapter || 1;
        for (const mid of unlocked) {
          const ch = mapInfo.get(mid)?.chapter || 1;
          if (ch > maxChap) maxChap = ch;
        }
        return {
          username: c.username || c.name || "Caçador",
          chapter: maxChap,
          mapName: mapInfo.get(curId)?.name || curId,
          level: Number(c.level || 1)
        };
      });
      rows.sort((a, b) => b.chapter - a.chapter || b.level - a.level);
      return rows.slice(0, 25).map((r, idx) => ({ pos: idx + 1, ...r }));
    }

    // default: "characters" (Top 10 por level)
    const r = await db.execute(`
      SELECT c.name AS char_name, c.level, u.username
      FROM characters c
      LEFT JOIN users u ON u.id = c.user_id
      ORDER BY c.level DESC, c.experience DESC
      LIMIT 10
    `).catch(() => ({ rows: [] }));
    return (r.rows || []).map((row, idx) => ({
      pos: idx + 1,
      username: row.username || row.char_name || "Aventureiro",
      characterName: row.char_name || "Geralt",
      level: Number(row.level || 1)
    }));
  }
}
