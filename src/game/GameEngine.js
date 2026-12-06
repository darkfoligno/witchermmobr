import { CombatSystem } from "./CombatSystem.js";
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
import { performance } from "perf_hooks";

export class GameEngine {
  constructor(io) {
    this.io = io;
    this.players = new Map();  // socketId -> Player
    this.monsters = new Map(); // instanceId -> Monster
    this.parties = new Map();  // partyId -> { id, leaderId, members: Set of playerIds }

    this.combat = new CombatSystem(this);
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

    // Fase 5 (5.2 & 5.3): Spatial Hashes por mapa, cache de delta AOI por socket e ring buffer de tickMs
    this.playerHashByMap = new Map();
    this.monsterHashByMap = new Map();
    this.socketAoiState = new Map(); // socketId -> { mapId, players: Map<id, strSig>, monsters: Map<id, strSig> }
    this.tickSamples = [];
    this.maxTickSamples = 1200;
    this.aoiRadius = 950;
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
  }

  stop() {
    if (this.tickInterval) clearInterval(this.tickInterval);
    if (this.autoSaveInterval) clearInterval(this.autoSaveInterval);
    if (this.marketJobInterval) clearInterval(this.marketJobInterval);
    if (this.bossJobInterval) clearInterval(this.bossJobInterval);
    if (this.brasiliaSchedulerInterval) clearInterval(this.brasiliaSchedulerInterval);
  }

  tick() {
    const t0 = performance.now();
    const now = Date.now();
    const dt = now - this.lastTickTime;
    this.lastTickTime = now;

    // 1. Atualização dos Jogadores (try/catch por entidade para nunca derrubar o loop 20 Hz)
    for (const player of this.players.values()) {
      try {
        player.update(dt);
      WitcherItemEffects.onTick(player, dt / 1000);
      } catch (err) {
        console.error(`[GameEngine] Erro no tick do jogador ${player?.id}:`, err.message);
      }
    }

    // Fase 5 (5.3): Reconstrói Spatial Hash por mapa em O(N) antes de atualizar monstros e AOI
    this._rebuildSpatialHashes();

    // 2. Atualização dos Monstros (FSM com isolamento de erro por instância + separação suave)
    for (const monster of this.monsters.values()) {
      try {
        const spatialCtx = {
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
        monster.update(dt, this.players, (mon, targetPlayer) => {
          this.handleMonsterAttack(mon, targetPlayer);
        }, spatialCtx);
      } catch (err) {
        console.error(`[GameEngine] Erro no tick do monstro ${monster?.instanceId}:`, err.message);
      }
    }

    // 2.5 Atualização dos NPCs no Servidor (wander, patrol, look_at_player)
    try {
      this.updateNpcs(dt);
    } catch (err) {
      console.error("[GameEngine] Erro no tick de NPCs:", err.message);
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

    // 4. Transmissão de Self Stats individuais (5 Hz = 200ms)
    if (now - this.lastSelfStatsTime >= 200) {
      this.lastSelfStatsTime = now;
      try {
        this.broadcastSelfStats();
      } catch (err) {
        console.error("[GameEngine] Erro no broadcastSelfStats:", err.message);
      }
    }

    // Fase 5 (5.3): Registra duração do tick no ring buffer (até 1200 amostras)
    const elapsedMs = performance.now() - t0;
    this.tickSamples.push(elapsedMs);
    if (this.tickSamples.length > this.maxTickSamples) {
      this.tickSamples.shift();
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

  handleMonsterAttack(monster, player) {
    if (player.spawnProtectionUntil && Date.now() < player.spawnProtectionUntil) {
      return;
    }
    if (this.mapManager?.isInSafeZone(player.mapId, player.x, player.y)) {
      return;
    }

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
    const lvlMult = Math.max(0.25, Math.min(2.5, 1 + lvlDiff * 0.05));
    const weakenMult = monster.ccEffects?.has("weaken") ? 0.70 : 1.0;
    const effectiveAtk = Math.max(1, Math.round(monster.attack * lvlMult * weakenMult));

    const mitigatedAtk = WitcherItemEffects.onTakeDamage(player, monster, effectiveAtk);
    const res = player.takeDamage(mitigatedAtk);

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
        this.handleMonsterDeath(monster, player);
      }
    }

    // Passiva de Roubo de Vida (Vampirismo / Lifesteal)
    if (monster.specialBehaviors && monster.specialBehaviors.lifestealPercent > 0 && res.damageTaken > 0) {
      const healAmt = Math.round(res.damageTaken * (monster.specialBehaviors.lifestealPercent / 100));
      if (healAmt > 0) {
        monster.hp = Math.min(monster.maxHp, monster.hp + healAmt);
      }
    }

    this.io.to(player.mapId).emit("combat_event", {
      type: "monster_attack",
      monsterId: monster.instanceId,
      monsterName: monster.template.name,
      targetPlayerId: player.id,
      damage: res.damageTaken,
      absorbed: res.absorbed
    });

    if (res.isDead) {
      monster.targetPlayerId = null;
      monster.damageContributors.clear();
      monster.state = "RETURNING";
      monster.isMoving = true;
      this.handlePlayerDeath(player, monster.template.name);
    }
  }

  handlePlayerDeath(player, killerName = "Inimigo") {
    if (player.deathHandled) return;
    player.deathHandled = true;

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
    player.markDirty?.("flags");
    PersistenceManager.savePlayer(player);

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

  respawnPlayer(player) {
    const map = this.mapManager.getMap(player.mapId);
    const spawnX = map?.spawnX || 600;
    const spawnY = map?.spawnY || 620;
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
  }

  async handleMonsterDeath(monster, killerPlayer) {
    if (killerPlayer) WitcherItemEffects.onKill(killerPlayer, monster);
    // 0. Passiva de Explosão Mortal ao Morrer
    if (monster.specialBehaviors && monster.specialBehaviors.explodeOnDeath) {
      const exp = monster.specialBehaviors.explodeOnDeath;
      const radius = exp.radius || 100;
      const dmg = exp.damage || 80;
      for (const p of this.players.values()) {
        if (p.mapId === monster.mapId && p.hp > 0 && !p.isDead) {
          if (this.mapManager?.isInSafeZone(p.mapId, p.x, p.y)) continue;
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
              this.handlePlayerDeath(p, `${monster.template.name} (Explosão)`);
            }
          }
        }
      }
    }

    // 1. Coleta todos os jogadores que contribuíram com dano e seus aliados de grupo no mesmo mapa
    const eligiblePlayersMap = new Map();

    // Adiciona o jogador do golpe final (killerPlayer)
    eligiblePlayersMap.set(killerPlayer.id, killerPlayer);

    // Garante que o killerPlayer está no registro de contribuidores
    if (!monster.damageContributors.has(killerPlayer.id)) {
      monster.damageContributors.set(killerPlayer.id, 1);
    }

    // Adiciona todos os contribuidores de dano ativos no mapa do monstro
    for (const pId of monster.damageContributors.keys()) {
      for (const p of this.players.values()) {
        if (p.id === pId && p.mapId === monster.mapId) {
          eligiblePlayersMap.set(p.id, p);
        }
      }
    }

    // Compartilhamento com aliados de grupo presentes no mesmo mapa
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

    // Curva de EXP Dinâmica baseada no monstro
    const monLvl = Number(monster.level || monster.template?.level || 1);
    const plyLvl = Number(killerPlayer.level || 1);
    const lvlDiff = monLvl - plyLvl;
    let expRatio = 1.0;
    if (lvlDiff < -4) {
      expRatio = Math.max(0.1, 1.0 + (lvlDiff + 4) * 0.15);
    } else if (lvlDiff > 4) {
      expRatio = Math.min(2.0, 1.0 + (lvlDiff - 4) * 0.10);
    }
    const scaledExp = Math.max(1, Math.round(monster.exp * expRatio));

    // Fase 5 (5.11): Direito ao loot por maior dano causado (fallback killerPlayer)
    let topDamagePlayer = killerPlayer;
    let topDamageVal = -1;
    for (const [pId, dmgVal] of monster.damageContributors.entries()) {
      if (dmgVal > topDamageVal && eligiblePlayersMap.has(pId)) {
        topDamageVal = dmgVal;
        topDamagePlayer = eligiblePlayersMap.get(pId);
      }
    }

    // Atualiza progresso de character_quests (5.10) — inclui metas por monstro E metas por mapa (ex: diária da Ves)
    const monCodeForQuest = monster.template?.code || monster.code || "endriuga";
    const monIdForQuest = monster.template?.id || monCodeForQuest;
    for (const p of allEligible) {
      db.execute({
        sql: `UPDATE character_quests
              SET progress = MIN(target_count, progress + 1), updated_at = CURRENT_TIMESTAMP
              WHERE character_id = ? AND status = 'active'
                AND quest_id IN (
                  SELECT id FROM game_quests
                  WHERE target_monster_code IN (?, ?) OR target_id IN (?, ?) OR target_type IN (?, ?)
                     OR (target_type = 'kill_any_in_map' AND map_id = ?)
                )`,
        args: [p.id, monCodeForQuest, monIdForQuest, monCodeForQuest, monIdForQuest, monCodeForQuest, monIdForQuest, monster.mapId]
      }).then(() => {
        // Sincroniza o cliente em tempo real se houver quest ativa atualizada
        return db.execute({
          sql: "SELECT quest_id, progress, target_count FROM character_quests WHERE character_id = ? AND status = 'active'",
          args: [p.id]
        });
      }).then((qRows) => {
        for (const qr of qRows?.rows || []) {
          this.io.to(p.socketId).emit("quest_progress", {
            questId: qr.quest_id,
            progress: Number(qr.progress || 0),
            targetCount: Number(qr.target_count || 1)
          });
        }
      }).catch(() => {});
    }

    // EXP dividida proporcionalmente entre os participantes do grupo / combate (com bônus de grupo +10% por aliado)
    const partyBonus = allEligible.length > 1 ? 1 + Math.min(0.4, (allEligible.length - 1) * 0.1) : 1.0;
    const splitExp = Math.max(1, Math.floor((scaledExp * partyBonus) / allEligible.length));
    this._lastLootOwner = topDamagePlayer;

    for (const p of allEligible) {
      const expRes = p.addExp(splitExp);

      this.io.to(p.socketId).emit("exp_gained", {
        amount: splitExp,
        totalMonsterExp: monster.exp,
        partySplit: allEligible.length > 1,
        partyMembersCount: allEligible.length,
        level: p.level,
        leveledUp: expRes.leveledUp
      });
      this.io.to(p.socketId).emit("self_stats", p.toSelfStats());

      // Missões e contagem de monstros compartilhadas no grupo
      p.flags = p.flags || {};
      const monCode = monster.template?.code || monster.code || "endriuga";
      const killKey = `kills_${monCode}`;
      p.flags[killKey] = (p.flags[killKey] || 0) + 1;
      if (monster.isBoss || monster.template?.is_boss) {
        p.markDirty?.("flags");
        db.execute({
          sql: "UPDATE characters SET flags = ? WHERE id = ?",
          args: [JSON.stringify(p.flags), p.id]
        }).catch(() => {});
      }

      this.io.to(p.socketId).emit("quest_progress_updated", {
        monsterCode: monCode,
        killCount: p.flags[killKey],
        partyShared: allEligible.length > 1,
        sharedBy: killerPlayer.name
      });
    }

    // 2. Drops exclusivamente para o jogador que desferiu o último golpe (last hit)
    const drops = await this.loot.processMonsterDrop(monster, killerPlayer);
    for (const drop of drops) {
      if (drop.itemId === "item_gold") {
        // Item 2.1 & 2.14: Memória do Player é fonte da verdade; dirty-flag autosave persiste em lote sem DB no hot path de combate
        killerPlayer.gold += drop.quantity;
        this.io.to(killerPlayer.socketId).emit("gold_gained", { amount: drop.quantity });
      } else {
        this.io.to(killerPlayer.socketId).emit("loot_collected", { item: drop });
      }
    }

    // Duelo contra o Barão Sanguinário (100% local ao desafiante)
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
          loot: isLastHit ? drops : []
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

    // 4. Dispara eventos No-Code configurados no mapa (Gatilhos BOSS_DEFEATED ou ON_MONSTER_DEATH)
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
  }

  removePlayer(socketId) {
    const player = this.players.get(socketId);
    if (player) {
      const duelMonId = `barao_duel_${player.id}`;
      if (this.monsters.has(duelMonId)) {
        this.monsters.delete(duelMonId);
      }
      // 1. Limpa aggro dos monstros mirados no jogador
      for (const monster of this.monsters.values()) {
        if (monster.targetPlayerId === player.id) {
          monster.targetPlayerId = null;
          monster.state = "RETURNING";
          monster.isMoving = true;
        }
        monster.damageContributors.delete(player.id);
      }

      // 2. Limpa membros e desfaz grupos órfãos (Party Cleanup)
      if (player.partyId && this.parties.has(player.partyId)) {
        const party = this.parties.get(player.partyId);
        party.members.delete(player.id);
        if (party.members.size <= 1) {
          for (const remainingId of party.members) {
            for (const p of this.players.values()) {
              if (p.id === remainingId) {
                p.partyId = null;
                this.io.to(p.socketId).emit("party_update", []);
                this.io.to(p.socketId).emit("system_event", { category: "system", text: "O grupo foi desfeito após a saída de um membro." });
              }
            }
          }
          this.parties.delete(player.partyId);
        } else {
          if (party.leaderId === player.id) {
            party.leaderId = Array.from(party.members)[0];
          }
          for (const memId of party.members) {
            for (const p of this.players.values()) {
              if (p.id === memId) {
                this.io.to(p.socketId).emit("system_event", { category: "system", text: `${player.name} desconectou-se do jogo.` });
              }
            }
          }
        }
      }

      PersistenceManager.savePlayer(player);
      this.players.delete(socketId);
      console.log(`[GameEngine] Jogador ${player.name} desconectado e persistido no Turso.`);
      this.io.to(player.mapId).emit("player_left", { id: player.id });
    }
  }

  /**
   * Fase 5 (5.2): world_update por raio de interesse (AOI), apenas delta e campos compactos, mantendo 10 Hz sem compressão.
   */
  broadcastWorldState() {
    if (!this.io) return;
    const now = Date.now();

    // Limpa estado AOI de sockets desconectados
    for (const sid of this.socketAoiState.keys()) {
      if (!this.players.has(sid)) this.socketAoiState.delete(sid);
    }

    for (const [socketId, viewer] of this.players.entries()) {
      let prev = this.socketAoiState.get(socketId);
      if (!prev || prev.mapId !== viewer.mapId) {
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
        seenP.add(p.id);
        const rx = Math.round(p.x);
        const ry = Math.round(p.y);
        const rhp = Math.round(p.hp);
        const sp = p.transformedSprite || p.hero?.sprite_key || p.hero?.sprite || "geralt";
        const mov = p.isMoving ? 1 : 0;
        const dead = p.isDead ? 1 : 0;
        const old = prev.players.get(p.id);

        if (!old) {
          pDeltas.push({
            i: p.id, n: p.name, s: sp, x: rx, y: ry,
            f: p.facing || "down", m: mov, h: rhp, mh: p.maxHp, l: p.level, d: dead
          });
          prev.players.set(p.id, { x: rx, y: ry, f: p.facing || "down", m: mov, h: rhp, mh: p.maxHp, l: p.level, d: dead, s: sp });
        } else {
          const diff = {};
          let changed = false;
          if (old.x !== rx) { diff.x = rx; old.x = rx; changed = true; }
          if (old.y !== ry) { diff.y = ry; old.y = ry; changed = true; }
          if (old.f !== (p.facing || "down")) { diff.f = p.facing || "down"; old.f = diff.f; changed = true; }
          if (old.m !== mov) { diff.m = mov; old.m = mov; changed = true; }
          if (old.h !== rhp) { diff.h = rhp; old.h = rhp; changed = true; }
          if (old.mh !== p.maxHp) { diff.mh = p.maxHp; old.mh = p.maxHp; changed = true; }
          if (old.l !== p.level) { diff.l = p.level; old.l = p.level; changed = true; }
          if (old.d !== dead) { diff.d = dead; old.d = dead; changed = true; }
          if (old.s !== sp) { diff.s = sp; old.s = sp; changed = true; }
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
        if (mon.ownerPlayerId && mon.ownerPlayerId !== viewer.id) continue;
        const mid = mon.instanceId;
        seenM.add(mid);
        const rx = Math.round(mon.x);
        const ry = Math.round(mon.y);
        const rhp = Math.round(mon.hp);
        const mov = mon.isMoving ? 1 : 0;
        const old = prev.monsters.get(mid);

        if (!old) {
          mDeltas.push({
            i: mid, c: mon.code || mon.template?.code, n: mon.template?.name || mon.name || mon.code || "Monstro", s: mon.spriteKey || mon.template?.sprite_key || mon.code,
            sc: mon.scale || mon.template?.scale || 0.28, x: rx, y: ry, f: mon.facing || "down",
            mv: mov, h: rhp, mh: mon.maxHp, l: mon.level || mon.template?.level || 1, st: mon.state, ib: mon.isBoss ? 1 : 0
          });
          prev.monsters.set(mid, { x: rx, y: ry, f: mon.facing || "down", mv: mov, h: rhp, mh: mon.maxHp, st: mon.state });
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
        if (row.bidder_character_id) {
          // Venda concluída com lances
          const tax = 0.05;
          const payout = Math.round(row.current_bid * (1 - tax));

          // Envia item ao comprador via correio
          const itemPayload = JSON.stringify([{ itemId: row.item_id, qty: row.qty }]);
          const mailBuyId = `mail_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
          await db.execute({
            sql: `INSERT INTO mail (id, to_character_id, from_name, subject, body, gold, items, expires_at)
                  VALUES (?, ?, 'Casa de Leilões', 'Item Arrematado no Leilão', 'Parabéns! Você venceu o leilão.', 0, ?, datetime('now', '+30 days'))`,
            args: [mailBuyId, row.bidder_character_id, itemPayload]
          });

          // Envia ouro ao vendedor
          const mailSellId = `mail_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
          await db.execute({
            sql: `INSERT INTO mail (id, to_character_id, from_name, subject, body, gold, items, expires_at)
                  VALUES (?, ?, 'Casa de Leilões', 'Venda no Leilão Concluída', 'Seu item foi vendido. Segue o valor com dedução da taxa de 5%.', ?, '[]', datetime('now', '+30 days'))`,
            args: [mailSellId, row.seller_character_id, payout]
          });

          await db.execute({
            sql: "UPDATE market_listings SET status = 'sold' WHERE id = ?",
            args: [row.id]
          });
        } else {
          // Expirou sem lances: devolve item ao vendedor via correio
          const itemPayload = JSON.stringify([{ itemId: row.item_id, qty: row.qty }]);
          const mailReturnId = `mail_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
          await db.execute({
            sql: `INSERT INTO mail (id, to_character_id, from_name, subject, body, gold, items, expires_at)
                  VALUES (?, ?, 'Casa de Leilões', 'Leilão Expirado', 'Seu item não recebeu lances e foi devolvido ao seu alforje.', 0, ?, datetime('now', '+30 days'))`,
            args: [mailReturnId, row.seller_character_id, itemPayload]
          });

          await db.execute({
            sql: "UPDATE market_listings SET status = 'expired' WHERE id = ?",
            args: [row.id]
          });
        }
      }
    } catch (err) {
      console.error("[MarketJob] Erro na liquidação do leilão:", err.message);
    }
  }

  /**
   * Verificação de spawn periódico de chefes mundiais com last_run persistido em scheduler_runs (Item 2.12)
   */
  async checkWorldBossSpawns() {
    try {
      const now = Date.now();
      const bossRes = await db.execute("SELECT * FROM world_bosses WHERE enabled = 1");
      for (const row of bossRes.rows) {
        const jobKey = `world_boss:${row.id}`;
        const intervalMs = Math.max(1, Number(row.interval_min || 60)) * 60 * 1000;
        const lastRunIso = this.schedulerLastRuns?.get(jobKey);
        const lastRunMs = lastRunIso ? Date.parse(lastRunIso) : 0;
        if (lastRunMs && (now - lastRunMs) < intervalMs) continue;

        // Verifica se o chefe está instanciado
        const monInstance = this.monsters.get(`mon_${row.map_id}_${row.id}`);
        if (!monInstance || monInstance.state === "DEAD") {
          await this._persistSchedulerRun(jobKey, new Date(now).toISOString(), { mapId: row.map_id });
          // Notifica todos os jogadores no mapa
          this.io.to(row.map_id).emit("system_event", {
            category: "boss",
            text: row.announce_text,
            ts: now
          });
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

  /**
   * Executa ações de eventos autoritativas no servidor (Fase 3.6 - Item A:
   * inclui teleport/TRANSFER_PLAYER, give_item/MMO_GIVE_ITEM, set_variable/CONTROL_VARIABLES,
   * open_shop, play_fx, show_dialog, give_reward, spawn_monster e toggle_switch sob withPlayerLock).
   */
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
        // #44: savePlayer adquire seu próprio withPlayerLock — chamar fora do bloco evita deadlock reentrante!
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
}
