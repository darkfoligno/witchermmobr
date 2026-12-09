import { PersistenceManager } from "../db/persistence.js";

export const ARENA_DECK_CARDS = [
  { id: "card_atk", name: "Fúria de Skellige", desc: "+18% Dano de Ataque na partida", stat: "atkPct", value: 18, icon: "⚔️" },
  { id: "card_spd", name: "Vento do Drakkar", desc: "+18% Velocidade de Movimento", stat: "speedPct", value: 18, icon: "💨" },
  { id: "card_cd", name: "Mente de Bruxo", desc: "-18% Tempo de Recarga das Skills", stat: "cdPct", value: 18, icon: "⏳" },
  { id: "card_lifesteal", name: "Sede Escarlate", desc: "+12% Roubo de Vida em ataques", stat: "lifestealPct", value: 12, icon: "🩸" },
  { id: "card_hp", name: "Vitalidade do Urso", desc: "+22% HP Máximo na partida", stat: "hpPct", value: 22, icon: "❤️" },
  { id: "card_crit", name: "Golpe Letal", desc: "+15% Chance de Crítico", stat: "critPct", value: 15, icon: "🎯" },
  { id: "card_def", name: "Escudo de Ard Skellig", desc: "+20% Defesa Física e Mágica", stat: "defPct", value: 20, icon: "🛡️" },
  { id: "card_mat", name: "Sinal Amplificado", desc: "+20% Poder Mágico", stat: "matPct", value: 20, icon: "✨" }
];

const BOT_NAMES_A = ["Bot Jarl Olaf", "Bot Guerreiro Björn", "Bot Escudeira Freya"];
const BOT_NAMES_B = ["Bot Invasor Eredin", "Bot Caçador Caranthir", "Bot Cavaleiro Imlerith"];

export class ArenaManager {
  constructor(gameEngine) {
    this.engine = gameEngine;
    this.rooms = new Map(); // roomId -> roomState
  }

  getRoom(roomId) {
    return this.rooms.get(roomId) || null;
  }

  listOpenRooms() {
    const out = [];
    for (const r of this.rooms.values()) {
      if (r.status === "ended") continue;
      out.push({
        roomId: r.id,
        vsBots: r.vsBots,
        status: r.status,
        teamACount: r.teamA.size,
        teamBCount: r.teamB.size,
        remainingSec: Math.max(0, Math.ceil((r.endsAt - Date.now()) / 1000)),
        scoreA: r.scoreA,
        scoreB: r.scoreB
      });
    }
    return out;
  }

  createOrJoinRoom(leaderPlayer, { roomId = null, vsBots = false, partyMembers = [] } = {}) {
    if (!leaderPlayer) return { ok: false, error: "Jogador inválido." };
    if (leaderPlayer.arenaRoomId) {
      this.leaveRoom(leaderPlayer);
    }

    const joiningPlayers = [leaderPlayer];
    for (const m of partyMembers) {
      if (m && m.id !== leaderPlayer.id && joiningPlayers.length < 3 && !m.arenaRoomId) {
        joiningPlayers.push(m);
      }
    }

    let room = null;
    if (roomId && this.rooms.has(roomId)) {
      const candidate = this.rooms.get(roomId);
      if (candidate.status === "ended" || (candidate.teamA.size + candidate.teamB.size + joiningPlayers.length) > 6) {
        return { ok: false, error: "Sala da Arena cheia ou já encerrada." };
      }
      if (candidate.teamA.size + joiningPlayers.length > 3 && candidate.teamB.size + joiningPlayers.length > 3) {
        return { ok: false, error: "Não há vagas suficientes em nenhum time desta sala." };
      }
      room = candidate;
    } else if (!vsBots) {
      for (const r of this.rooms.values()) {
        if (
          !r.vsBots &&
          r.status !== "ended" &&
          (r.teamA.size + r.teamB.size + joiningPlayers.length) <= 6 &&
          (r.teamA.size + joiningPlayers.length <= 3 || r.teamB.size + joiningPlayers.length <= 3)
        ) {
          room = r;
          break;
        }
      }
    }

    if (!room) {
      const id = `arena_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
      const now = Date.now();
      room = {
        id,
        vsBots: Boolean(vsBots),
        status: "active",
        startedAt: now,
        endsAt: now + 10 * 60 * 1000, // 10 minutos (600s)
        scoreA: 0,
        scoreB: 0,
        teamA: new Set(),
        teamB: new Set(),
        bots: [],
        lastBroadcastAt: 0
      };
      this.rooms.set(id, room);
    }

    const canFitA = (room.teamA.size + joiningPlayers.length) <= 3;
    const canFitB = (room.teamB.size + joiningPlayers.length) <= 3;
    if (!canFitA && !canFitB) {
      return { ok: false, error: "Sala da Arena atingiu a capacidade máxima (3v3)." };
    }
    const targetTeam = (canFitA && canFitB)
      ? (room.teamA.size <= room.teamB.size ? "A" : "B")
      : (canFitA ? "A" : "B");
    for (const p of joiningPlayers) {
      p.arenaRoomId = room.id;
      p.arenaTeam = targetTeam;
      p.arenaBuffs = [];
      p._pendingArenaCards = null;
      if (targetTeam === "A") room.teamA.add(p.id);
      else room.teamB.add(p.id);
      this.offerDeckCards(p);
    }

    if (room.vsBots && room.bots.length === 0) {
      this._populateBots(room);
    }

    this._broadcastRoomState(room);
    return { ok: true, roomId: room.id, team: targetTeam, vsBots: room.vsBots };
  }

  _populateBots(room) {
    const needA = Math.max(0, 3 - room.teamA.size);
    const needB = Math.max(0, 3 - room.teamB.size);
    const spawnBot = (team, idx) => {
      const id = `bot_${room.id}_${team}_${idx}`;
      const baseX = team === "A" ? 320 + idx * 42 : 960 - idx * 42;
      const baseY = 360 + idx * 46;
      room.bots.push({
        id,
        name: team === "A" ? BOT_NAMES_A[idx % 3] : BOT_NAMES_B[idx % 3],
        team,
        x: baseX,
        y: baseY,
        spawnX: baseX,
        spawnY: baseY,
        hp: 1400,
        maxHp: 1400,
        attack: 68,
        speed: 95,
        isDead: false,
        respawnAt: 0,
        lastAttackAt: 0,
        lastSkillAt: 0
      });
    };
    for (let i = 0; i < needA; i++) spawnBot("A", i);
    for (let i = 0; i < needB; i++) spawnBot("B", i);
  }

  offerDeckCards(player) {
    if (!player || !player.arenaRoomId) return;
    const STAT_CAPS = { atkPct: 100, hpPct: 100, defPct: 100, matPct: 100, speedPct: 60, cdPct: 60, critPct: 50, lifestealPct: 35 };
    const totals = {};
    for (const c of (player.arenaBuffs || [])) {
      totals[c.stat] = (totals[c.stat] || 0) + Number(c.value || 0);
    }
    const eligible = ARENA_DECK_CARDS.filter((c) => (totals[c.stat] || 0) < (STAT_CAPS[c.stat] ?? 100));
    const pool = [...(eligible.length >= 3 ? eligible : ARENA_DECK_CARDS)].sort(() => Math.random() - 0.5);
    const choices = pool.slice(0, 3);
    player._pendingArenaCards = choices.map((c) => c.id);
    this.engine.io?.to(player.socketId).emit("arena_deck_offer", {
      roomId: player.arenaRoomId,
      choices,
      activeBuffs: player.arenaBuffs || []
    });
  }

  chooseDeckCard(player, cardId) {
    if (!player || !player.arenaRoomId) return { ok: false, error: "Você não está em uma partida da Arena." };
    if (!Array.isArray(player._pendingArenaCards) || !player._pendingArenaCards.includes(cardId)) {
      return { ok: false, error: "Carta inválida ou já escolhida." };
    }
    const card = ARENA_DECK_CARDS.find((c) => c.id === cardId);
    if (!card) return { ok: false, error: "Carta não encontrada." };

    player.arenaBuffs = player.arenaBuffs || [];
    player.arenaBuffs.push(card);
    player._pendingArenaCards = null;

    // Aplica bônus temporário na partida (limpo ao sair)
    this.applyArenaBuffsToPlayer(player);
    this.engine.io?.to(player.socketId).emit("arena_deck_updated", { activeBuffs: player.arenaBuffs });
    this.engine.io?.to(player.socketId).emit("self_stats", player.toSelfStats());
    return { ok: true, card };
  }

  applyArenaBuffsToPlayer(player) {
    player.recalculateStats();
    const buffs = player.arenaBuffs || [];
    let atkPct = 0, hpPct = 0, spdPct = 0, defPct = 0, matPct = 0, cdPct = 0, critPct = 0, lsPct = 0;
    for (const c of buffs) {
      if (c.stat === "atkPct") atkPct += c.value;
      if (c.stat === "hpPct") hpPct += c.value;
      if (c.stat === "speedPct") spdPct += c.value;
      if (c.stat === "defPct") defPct += c.value;
      if (c.stat === "matPct") matPct += c.value;
      if (c.stat === "cdPct") cdPct += c.value;
      if (c.stat === "critPct") critPct += c.value;
      if (c.stat === "lifestealPct") lsPct += c.value;
    }
    const cappedAtkPct = Math.min(100, atkPct);
    const cappedMatPct = Math.min(100, matPct);
    const cappedHpPct = Math.min(100, hpPct);
    const cappedDefPct = Math.min(100, defPct);
    const cappedSpdPct = Math.min(60, spdPct);
    const cappedCdPct = Math.min(60, cdPct);
    const cappedCritPct = Math.min(50, critPct);
    const cappedLsPct = Math.min(35, lsPct);

    if (cappedAtkPct > 0) {
      player.attack = Math.round(player.attack * (1 + cappedAtkPct / 100));
      player.physAtk = player.attack;
    }
    if (cappedMatPct > 0) player.magicAtk = Math.round(player.magicAtk * (1 + cappedMatPct / 100));
    if (cappedHpPct > 0) {
      const oldMax = player.maxHp;
      player.maxHp = Math.round(player.maxHp * (1 + cappedHpPct / 100));
      player.hp = Math.min(player.maxHp, player.hp + Math.max(0, player.maxHp - oldMax));
    }
    if (cappedDefPct > 0) {
      player.defense = Math.round(player.defense * (1 + cappedDefPct / 100));
      player.physDef = player.defense;
      player.magicDef = Math.round(player.magicDef * (1 + cappedDefPct / 100));
    }

    if (cappedSpdPct > 0) {
      player.moveSpeed = Math.round(player.moveSpeed * (1 + cappedSpdPct / 100));
      player.baseSpeed = player.moveSpeed * player.speedScale;
    }
    player._arenaMods = { cdPct: cappedCdPct, critPct: cappedCritPct, lifestealPct: cappedLsPct };
  }

  onPlayerRespawnInArena(player) {
    if (!player || !player.arenaRoomId) return;
    const room = this.rooms.get(player.arenaRoomId);
    if (!room || room.status !== "active") return;
    this.applyArenaBuffsToPlayer(player);
    this.offerDeckCards(player);
  }

  onPlayerKilledInArena(victimPlayer, killerTeam = null) {
    if (!victimPlayer || !victimPlayer.arenaRoomId) return;
    const now = Date.now();
    if (victimPlayer._lastArenaDeathAt && (now - victimPlayer._lastArenaDeathAt) < 4000) return;
    victimPlayer._lastArenaDeathAt = now;
    const room = this.rooms.get(victimPlayer.arenaRoomId);
    if (!room || room.status !== "active") return;
    const scoringTeam = killerTeam || (victimPlayer.arenaTeam === "A" ? "B" : "A");
    if (scoringTeam === "A") room.scoreA += 1;
    else room.scoreB += 1;
    this._broadcastRoomState(room);
  }

  damageBot(roomId, botId, amount, attackerPlayer) {
    const room = this.rooms.get(roomId);
    if (!room || room.status !== "active") return null;
    const bot = room.bots.find((b) => b.id === botId);
    if (!bot || bot.isDead) return null;
    if (attackerPlayer && attackerPlayer.arenaTeam === bot.team) return { friendly: true, damageTaken: 0 };

    const dmg = Math.max(1, Math.round(amount));
    bot.hp = Math.max(0, bot.hp - dmg);
    if (bot.hp <= 0) {
      bot.isDead = true;
      bot.respawnAt = Date.now() + 5000;
      if (bot.team === "A") room.scoreB += 1;
      else room.scoreA += 1;
      this._broadcastRoomState(room);
      return { damageTaken: dmg, isDead: true, bot };
    }
    return { damageTaken: dmg, isDead: false, bot };
  }

  leaveRoom(player) {
    if (!player || !player.arenaRoomId) return;
    const room = this.rooms.get(player.arenaRoomId);
    if (room) {
      room.teamA.delete(player.id);
      room.teamB.delete(player.id);
      if (room.teamA.size === 0 && room.teamB.size === 0) {
        this.rooms.delete(room.id);
      } else {
        this._broadcastRoomState(room);
      }
    }
    player.arenaRoomId = null;
    player.arenaTeam = null;
    player.arenaBuffs = [];
    player._pendingArenaCards = null;
    player._arenaMods = null;
    if (player.mapId === "drakkar") {
      const returnMapId = "pomarbranco";
      const retMap = this.engine.mapManager?.getMapStrict?.(returnMapId) || this.engine.mapManager?.getDefaultMap?.();
      const safePos = this.engine.findFreeSpawnPoint
        ? this.engine.findFreeSpawnPoint(returnMapId, retMap?.spawnX || 480, retMap?.spawnY || 384, player.id)
        : { x: retMap?.spawnX || 480, y: retMap?.spawnY || 384 };
      player.mapId = returnMapId;
      player.x = safePos.x;
      player.y = safePos.y;
      player.markDirty?.("mapId", "x", "y");
    }
    player.recalculateStats();
    this.engine.io?.to(player.socketId).emit("arena_left", { ok: true });
    this.engine.io?.to(player.socketId).emit("self_stats", player.toSelfStats());
  }

  update(dt) {
    const now = Date.now();
    const dtSec = Math.min(0.1, dt / 1000);

    for (const room of Array.from(this.rooms.values())) {
      if (room.status !== "active") continue;

      if (now >= room.endsAt || room.scoreA >= 30 || room.scoreB >= 30) {
        this._finishRoom(room);
        continue;
      }

      // Atualiza IA dos Bots na sala 3v3
      const roomPlayers = this._getRoomPlayers(room);
      for (const bot of room.bots) {
        if (bot.isDead) {
          if (now >= bot.respawnAt) {
            bot.isDead = false;
            bot.hp = bot.maxHp;
            bot.x = bot.spawnX;
            bot.y = bot.spawnY;
          }
          continue;
        }
        // Escolhe alvo inimigo mais próximo (jogador ou bot do time oposto)
        let nearest = null;
        let minD = Infinity;
        for (const p of roomPlayers) {
          if (p.arenaTeam === bot.team || p.isDead || p.hp <= 0) continue;
          const d = Math.hypot(p.x - bot.x, p.y - bot.y);
          if (d < minD) { minD = d; nearest = { type: "player", ref: p, x: p.x, y: p.y }; }
        }
        for (const ob of room.bots) {
          if (ob.team === bot.team || ob.isDead) continue;
          const d = Math.hypot(ob.x - bot.x, ob.y - bot.y);
          if (d < minD) { minD = d; nearest = { type: "bot", ref: ob, x: ob.x, y: ob.y }; }
        }
        if (!nearest) continue;

        if (minD > 58) {
          const dx = nearest.x - bot.x;
          const dy = nearest.y - bot.y;
          bot.x += (dx / minD) * bot.speed * dtSec;
          bot.y += (dy / minD) * bot.speed * dtSec;
        } else if (now - bot.lastAttackAt >= 1500) {
          bot.lastAttackAt = now;
          const useSkill = (now - bot.lastSkillAt >= 5500);
          if (useSkill) bot.lastSkillAt = now;
          const dmg = Math.round(bot.attack * (useSkill ? 1.55 : 1.0));
          if (nearest.type === "player") {
            if (nearest.ref.isDead || nearest.ref.deathHandled) continue;
            const res = nearest.ref.takeDamage(dmg);
            this.engine.io?.to(nearest.ref.socketId).emit("self_stats", nearest.ref.toSelfStats());
            if (res.isDead) {
              this.onPlayerKilledInArena(nearest.ref, bot.team);
              this.engine.handlePlayerDeath(nearest.ref, bot.name);
            }
          } else {
            this.damageBot(room.id, nearest.ref.id, dmg, null);
          }
        }
      }

      if (now - room.lastBroadcastAt >= 1000) {
        room.lastBroadcastAt = now;
        this._broadcastRoomState(room);
      }
    }
  }

  async _finishRoom(room) {
    if (!room || room.status === "ended") return;
    room.status = "ended";
    try {
      const winner = room.scoreA > room.scoreB ? "A" : (room.scoreB > room.scoreA ? "B" : "draw");
      const players = this._getRoomPlayers(room);

      for (const p of players) {
        p.flags = p.flags || {};
        const winKey = room.vsBots ? "arena_bot_wins" : "arena_wins";
        const lossKey = room.vsBots ? "arena_bot_losses" : "arena_losses";
        const drawKey = room.vsBots ? "arena_bot_draws" : "arena_draws";
        if (winner === "draw") {
          p.flags[drawKey] = Number(p.flags[drawKey] || 0) + 1;
        } else if (p.arenaTeam === winner) {
          p.flags[winKey] = Number(p.flags[winKey] || 0) + 1;
        } else {
          p.flags[lossKey] = Number(p.flags[lossKey] || 0) + 1;
        }
        p.markDirty?.("flags");

        const outcome = winner === "draw" ? "Empate!" : (p.arenaTeam === winner ? "Vitória!" : "Derrota!");
        this.engine.io?.to(p.socketId).emit("arena_match_ended", {
          roomId: room.id,
          vsBots: room.vsBots,
          winner,
          outcome,
          scoreA: room.scoreA,
          scoreB: room.scoreB,
          wins: Number(p.flags[winKey] || 0),
          losses: Number(p.flags[lossKey] || 0)
        });

        // Limpa buffs da partida e restaura HP/HUD
        p.arenaRoomId = null;
        p.arenaTeam = null;
        p.arenaBuffs = [];
        p._pendingArenaCards = null;
        p._arenaMods = null;
        p.recalculateStats();
        p.hp = p.maxHp;
        this.engine.io?.to(p.socketId).emit("arena_left", { ok: true, finished: true });
        this.engine.io?.to(p.socketId).emit("self_stats", p.toSelfStats());

        // Retira o jogador da ilha da Arena (drakkar) após o encerramento para evitar soft-lock
        if (p.mapId === "drakkar") {
          const targetMap = this.engine.mapManager?.getMapStrict?.("pomarbranco") || this.engine.mapManager?.getDefaultMap?.();
          if (targetMap) {
            const pSock = this.engine.io?.sockets?.sockets?.get(p.socketId);
            if (pSock) {
              pSock.leave("drakkar");
              this.engine.io?.to("drakkar").emit("player_left", p.id);
            }
            const safePos = this.engine.findFreeSpawnPoint("pomarbranco", targetMap.spawnX || 972, targetMap.spawnY || 756, p.id);
            p.mapId = targetMap.id;
            p.x = safePos.x;
            p.y = safePos.y;
            p.spawnProtectionUntil = Date.now() + 5000;
            this.engine.resetPlayerAoi?.(p.socketId);
            if (pSock) {
              pSock.join(targetMap.id);
              pSock.emit("fast_travel_success", {
                player: p.toSnapshot(),
                map: {
                  id: targetMap.id,
                  name: targetMap.name,
                  version: targetMap.version,
                  nativeWidth: targetMap.nativeWidth,
                  nativeHeight: targetMap.nativeHeight,
                  mapScale: targetMap.mapScale,
                  map_scale: targetMap.mapScale,
                  imageUrl: targetMap.imageUrl,
                  imageVersion: targetMap.imageVersion,
                  ...targetMap.data
                }
              });
            }
          }
        }

        PersistenceManager.savePlayer(p, { force: true }).catch(() => {});
      }
    } catch (err) {
      console.error(`[Arena] Erro ao finalizar sala ${room?.id}:`, err.message);
    } finally {
      this.rooms.delete(room.id);
    }
  }

  _getRoomPlayers(room) {
    const arr = [];
    for (const p of this.engine.players.values()) {
      if (p.arenaRoomId === room.id) arr.push(p);
    }
    return arr;
  }

  _broadcastRoomState(room) {
    const remainingSec = Math.max(0, Math.ceil((room.endsAt - Date.now()) / 1000));
    const payload = {
      roomId: room.id,
      vsBots: room.vsBots,
      status: room.status,
      remainingSec,
      scoreA: room.scoreA,
      scoreB: room.scoreB,
      bots: room.bots.map((b) => ({
        id: b.id, name: b.name, team: b.team,
        x: Math.round(b.x), y: Math.round(b.y),
        hp: b.hp, maxHp: b.maxHp, isDead: b.isDead
      }))
    };
    for (const p of this._getRoomPlayers(room)) {
      this.engine.io?.to(p.socketId).emit("arena_state", {
        ...payload,
        myTeam: p.arenaTeam,
        activeBuffs: p.arenaBuffs || []
      });
    }
  }
}
