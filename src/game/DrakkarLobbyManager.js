/**
 * DrakkarLobbyManager.js
 * Sistema Server-Authoritative de Salas de Espera 3v3 para o Drakkar (estilo Grand Chase / MMO).
 * Garante 3 jogadores no Time A + 3 jogadores no Time B (6/6 PRONTO) antes de iniciar a partida,
 * exceto no modo explícito de Teste GM exclusivo para contas ADM/GM.
 */
export class DrakkarLobbyManager {
  constructor(gameEngine) {
    this.engine = gameEngine;
    this.rooms = new Map(); // roomId -> roomState
    this._seq = 1;
  }

  _serializePlayerSlot(p, ready = false) {
    return {
      playerId: p.id,
      userId: p.userId || null,
      name: p.name || "Guerreiro",
      heroId: p.heroId || p.sprite || "geralt",
      sprite: p.sprite || p.heroId || "geralt",
      level: Number(p.level || 1),
      ready: Boolean(ready)
    };
  }

  _serializeRoom(room) {
    return {
      id: room.id,
      name: room.name,
      hostId: room.hostId,
      status: room.status,
      countdownSec: Number(room.countdownSec || 0),
      teamA: room.teamA.map((m) => ({ ...m })),
      teamB: room.teamB.map((m) => ({ ...m })),
      totalPlayers: room.teamA.length + room.teamB.length,
      maxPlayers: 6,
      chat: room.chat.slice(-20)
    };
  }

  listRooms() {
    const out = [];
    for (const r of this.rooms.values()) {
      if (r.status === "started") continue;
      out.push({
        id: r.id,
        name: r.name,
        status: r.status,
        countdownSec: Number(r.countdownSec || 0),
        countA: r.teamA.length,
        countB: r.teamB.length,
        totalPlayers: r.teamA.length + r.teamB.length,
        maxPlayers: 6
      });
    }
    return out;
  }

  findPlayerRoom(playerId) {
    for (const r of this.rooms.values()) {
      if (r.teamA.some((m) => m.playerId === playerId) || r.teamB.some((m) => m.playerId === playerId)) {
        return r;
      }
    }
    return null;
  }

  _broadcastRoomsList() {
    const list = this.listRooms();
    this.engine.io?.emit("drakkar_rooms_list", { rooms: list });
  }

  _broadcastRoom(room) {
    if (!room) return;
    const payload = { room: this._serializeRoom(room) };
    const allIds = [...room.teamA, ...room.teamB].map((m) => m.playerId);
    for (const pid of allIds) {
      for (const p of this.engine.players.values()) {
        if (p.id === pid && p.socketId) {
          this.engine.io?.to(p.socketId).emit("drakkar_lobby_update", payload);
        }
      }
    }
    this._broadcastRoomsList();
  }

  _cancelCountdown(room) {
    if (room._countdownInterval) {
      clearInterval(room._countdownInterval);
      room._countdownInterval = null;
    }
    if (room.status === "countdown") {
      room.status = "waiting";
      room.countdownSec = 0;
    }
  }

  _collectPartyGroup(leaderPlayer) {
    const group = [leaderPlayer];
    if (leaderPlayer.partyId && this.engine.parties?.has(leaderPlayer.partyId)) {
      const party = this.engine.parties.get(leaderPlayer.partyId);
      if (party.members.size > 3) {
        return { ok: false, error: "A Arena 3v3 aceita grupos de até 3 guerreiros." };
      }
      for (const mid of party.members) {
        if (mid === leaderPlayer.id) continue;
        for (const p of this.engine.players.values()) {
          if (p.id === mid && p.socketId) {
            group.push(p);
            break;
          }
        }
      }
    }
    return { ok: true, group };
  }

  createRoom(leaderPlayer, { withParty = false } = {}) {
    if (!leaderPlayer) return { ok: false, error: "Jogador inválido." };
    this.leaveRoom(leaderPlayer);

    let members = [leaderPlayer];
    if (withParty) {
      const partyRes = this._collectPartyGroup(leaderPlayer);
      if (!partyRes.ok) return partyRes;
      members = partyRes.group;
      for (const m of members) {
        if (m.id !== leaderPlayer.id) this.leaveRoom(m);
      }
    }

    const id = `drk_lobby_${Date.now()}_${this._seq}`;
    const room = {
      id,
      name: `Sala #${this._seq++}`,
      hostId: leaderPlayer.id,
      status: "waiting",
      countdownSec: 0,
      _countdownInterval: null,
      teamA: members.map((m) => this._serializePlayerSlot(m, false)),
      teamB: [],
      chat: [
        {
          sender: "Sistema",
          text: `${leaderPlayer.name} abriu a sala. Aguardando 2 equipes de 3 guerreiros prontos.`
        }
      ]
    };
    this.rooms.set(id, room);
    this._broadcastRoom(room);
    return { ok: true, room: this._serializeRoom(room) };
  }

  joinRoom(leaderPlayer, roomId, { withParty = false, preferredTeam = null } = {}) {
    if (!leaderPlayer) return { ok: false, error: "Jogador inválido." };
    const room = this.rooms.get(roomId);
    if (!room || room.status === "started") {
      return { ok: false, error: "Sala não encontrada ou partida já iniciada." };
    }

    let members = [leaderPlayer];
    if (withParty) {
      const partyRes = this._collectPartyGroup(leaderPlayer);
      if (!partyRes.ok) return partyRes;
      members = partyRes.group;
    }

    const alreadyIn = this.findPlayerRoom(leaderPlayer.id);
    if (alreadyIn && alreadyIn.id !== room.id) {
      this.leaveRoom(leaderPlayer);
    }
    for (const m of members) {
      const prev = this.findPlayerRoom(m.id);
      if (prev && prev.id !== room.id) this.leaveRoom(m);
    }

    // Remove qualquer presença anterior nesta mesma sala antes de realocar
    const memberIds = new Set(members.map((m) => m.id));
    room.teamA = room.teamA.filter((x) => !memberIds.has(x.playerId));
    room.teamB = room.teamB.filter((x) => !memberIds.has(x.playerId));

    const canFitA = room.teamA.length + members.length <= 3;
    const canFitB = room.teamB.length + members.length <= 3;
    if (!canFitA && !canFitB) {
      return { ok: false, error: "Não há vagas suficientes em nenhuma equipe desta sala." };
    }

    let targetTeam = "A";
    if (preferredTeam === "A" && canFitA) targetTeam = "A";
    else if (preferredTeam === "B" && canFitB) targetTeam = "B";
    else if (canFitA && canFitB) targetTeam = room.teamA.length <= room.teamB.length ? "A" : "B";
    else targetTeam = canFitA ? "A" : "B";

    this._cancelCountdown(room);
    const targetArr = targetTeam === "A" ? room.teamA : room.teamB;
    for (const m of members) {
      targetArr.push(this._serializePlayerSlot(m, false));
    }

    room.chat.push({
      sender: "Sistema",
      text: members.length > 1
        ? `Grupo de ${leaderPlayer.name} (${members.length}) entrou no Time ${targetTeam === "A" ? "do Lobo" : "do Corvo"}.`
        : `${leaderPlayer.name} entrou no Time ${targetTeam === "A" ? "do Lobo" : "do Corvo"}.`
    });
    if (room.chat.length > 20) room.chat = room.chat.slice(-20);

    this._broadcastRoom(room);
    return { ok: true, room: this._serializeRoom(room) };
  }

  leaveRoom(player) {
    if (!player) return { ok: true };
    const room = this.findPlayerRoom(player.id);
    if (!room) return { ok: true };

    this._cancelCountdown(room);
    room.teamA = room.teamA.filter((m) => m.playerId !== player.id);
    room.teamB = room.teamB.filter((m) => m.playerId !== player.id);

    if (room.teamA.length === 0 && room.teamB.length === 0) {
      this.rooms.delete(room.id);
      this._broadcastRoomsList();
      if (player.socketId) {
        this.engine.io?.to(player.socketId).emit("drakkar_lobby_left", { roomId: room.id });
      }
      return { ok: true };
    }

    if (room.hostId === player.id) {
      const nextHost = room.teamA[0] || room.teamB[0];
      if (nextHost) room.hostId = nextHost.playerId;
    }

    room.chat.push({ sender: "Sistema", text: `${player.name} saiu da sala.` });
    if (room.chat.length > 20) room.chat = room.chat.slice(-20);

    if (player.socketId) {
      this.engine.io?.to(player.socketId).emit("drakkar_lobby_left", { roomId: room.id });
    }
    this._broadcastRoom(room);
    return { ok: true };
  }

  switchTeam(player) {
    if (!player) return { ok: false, error: "Jogador inválido." };
    const room = this.findPlayerRoom(player.id);
    if (!room || room.status === "started") return { ok: false, error: "Você não está em uma sala aberta." };

    const inA = room.teamA.find((m) => m.playerId === player.id);
    const inB = room.teamB.find((m) => m.playerId === player.id);
    if (inA) {
      if (room.teamB.length >= 3) return { ok: false, error: "Time do Corvo já está completo (3/3)." };
      this._cancelCountdown(room);
      room.teamA = room.teamA.filter((m) => m.playerId !== player.id);
      inA.ready = false;
      room.teamB.push(inA);
    } else if (inB) {
      if (room.teamA.length >= 3) return { ok: false, error: "Time do Lobo já está completo (3/3)." };
      this._cancelCountdown(room);
      room.teamB = room.teamB.filter((m) => m.playerId !== player.id);
      inB.ready = false;
      room.teamA.push(inB);
    }
    this._broadcastRoom(room);
    return { ok: true, room: this._serializeRoom(room) };
  }

  toggleReady(player) {
    if (!player) return { ok: false, error: "Jogador inválido." };
    const room = this.findPlayerRoom(player.id);
    if (!room || room.status === "started") return { ok: false, error: "Sala indisponível." };

    const slot = room.teamA.find((m) => m.playerId === player.id) || room.teamB.find((m) => m.playerId === player.id);
    if (!slot) return { ok: false, error: "Jogador não está na sala." };

    slot.ready = !slot.ready;
    if (!slot.ready) {
      this._cancelCountdown(room);
    } else {
      this._checkStartCondition(room);
    }
    this._broadcastRoom(room);
    return { ok: true, room: this._serializeRoom(room) };
  }

  sendChat(player, text) {
    if (!player) return;
    const room = this.findPlayerRoom(player.id);
    if (!room) return;
    const clean = String(text || "").trim().slice(0, 140);
    if (!clean) return;
    room.chat.push({ sender: player.name, text: clean });
    if (room.chat.length > 20) room.chat = room.chat.slice(-20);
    this._broadcastRoom(room);
  }

  _checkStartCondition(room) {
    if (!room || room.status !== "waiting") return;
    const is6of6 = room.teamA.length === 3 && room.teamB.length === 3;
    const allReady = is6of6 && room.teamA.every((m) => m.ready) && room.teamB.every((m) => m.ready);
    if (!allReady) return;

    room.status = "countdown";
    room.countdownSec = 5;
    room.chat.push({ sender: "Sistema", text: "6/6 Guerreiros prontos! Partida iniciando em 5 segundos..." });

    room._countdownInterval = setInterval(() => {
      const stillAllReady =
        room.teamA.length === 3 &&
        room.teamB.length === 3 &&
        room.teamA.every((m) => m.ready) &&
        room.teamB.every((m) => m.ready);
      if (!stillAllReady || !this.rooms.has(room.id)) {
        this._cancelCountdown(room);
        this._broadcastRoom(room);
        return;
      }

      room.countdownSec -= 1;
      if (room.countdownSec <= 0) {
        this._cancelCountdown(room);
        this._launchMatch(room, { isAdminTest: false });
      } else {
        this._broadcastRoom(room);
      }
    }, 1000);
  }

  startAdminTest(adminPlayer) {
    if (!adminPlayer || !adminPlayer.isAdmin) {
      return { ok: false, error: "Apenas contas ADM/GM podem iniciar o modo de teste solo no Drakkar." };
    }
    let room = this.findPlayerRoom(adminPlayer.id);
    if (!room) {
      const cr = this.createRoom(adminPlayer, { withParty: false });
      if (!cr.ok) return cr;
      room = this.findPlayerRoom(adminPlayer.id);
    }
    if (!room) return { ok: false, error: "Falha ao criar sala de teste GM." };
    this._cancelCountdown(room);
    return this._launchMatch(room, { isAdminTest: true });
  }

  _launchMatch(room, { isAdminTest = false } = {}) {
    if (!room) return { ok: false, error: "Sala inválida." };
    if (!isAdminTest) {
      const ok6 = room.teamA.length === 3 && room.teamB.length === 3 &&
        room.teamA.every((m) => m.ready) && room.teamB.every((m) => m.ready);
      if (!ok6) {
        return { ok: false, error: "É obrigatório ter 3 jogadores prontos em cada equipe (6/6) para iniciar." };
      }
    }

    room.status = "started";
    const teamAPlayers = [];
    const teamBPlayers = [];
    for (const s of room.teamA) {
      for (const p of this.engine.players.values()) {
        if (p.id === s.playerId && p.socketId) teamAPlayers.push(p);
      }
    }
    for (const s of room.teamB) {
      for (const p of this.engine.players.values()) {
        if (p.id === s.playerId && p.socketId) teamBPlayers.push(p);
      }
    }

    const allParticipants = [...teamAPlayers, ...teamBPlayers];
    if (allParticipants.length === 0) {
      this.rooms.delete(room.id);
      return { ok: false, error: "Nenhum jogador conectado encontrado na sala." };
    }

    const arenaRoomId = `arena_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    const now = Date.now();
    const arenaRoom = {
      id: arenaRoomId,
      vsBots: Boolean(isAdminTest),
      status: "active",
      startedAt: now,
      endsAt: now + 10 * 60 * 1000,
      scoreA: 0,
      scoreB: 0,
      teamA: new Set(),
      teamB: new Set(),
      bots: [],
      lastBroadcastAt: 0
    };
    this.engine.arenaManager.rooms.set(arenaRoomId, arenaRoom);

    const drakkarMap = this.engine.mapManager.getMap("drakkar");
    const spawnFor = (team, idx, p) => {
      const baseX = team === "A" ? 260 + idx * 38 : 1040 - idx * 38;
      const baseY = 340 + idx * 46;
      return this.engine.findFreeSpawnPoint("drakkar", baseX, baseY, p.id);
    };

    const assignTeam = (list, team) => {
      list.forEach((p, idx) => {
        if (p.arenaRoomId) this.engine.arenaManager.leaveRoom(p);
        p.arenaRoomId = arenaRoomId;
        p.arenaTeam = team;
        p.arenaBuffs = [];
        p._pendingArenaCards = null;
        if (team === "A") arenaRoom.teamA.add(p.id);
        else arenaRoom.teamB.add(p.id);
        this.engine.arenaManager.offerDeckCards(p);

        const sock = this.engine.io?.sockets?.sockets?.get(p.socketId);
        if (sock && drakkarMap) {
          const prevMap = p.mapId;
          sock.leave(prevMap);
          this.engine.io?.to(prevMap).emit("player_left", p.id);
          const pos = spawnFor(team, idx, p);
          p.mapId = "drakkar";
          p.x = pos.x;
          p.y = pos.y;
          p.hp = p.maxHp;
          p.energy = p.maxEnergy;
          p.inCombat = false;
          p.spawnProtectionUntil = Date.now() + 3000;
          this.engine.resetPlayerAoi(p.socketId);
          sock.join("drakkar");
          sock.emit("drakkar_match_started", { arenaRoomId, team });
          sock.emit("map_changed", {
            player: p.toSnapshot(),
            map: {
              id: drakkarMap.id,
              name: drakkarMap.name,
              version: drakkarMap.version,
              nativeWidth: drakkarMap.nativeWidth,
              nativeHeight: drakkarMap.nativeHeight,
              mapScale: drakkarMap.mapScale,
              map_scale: drakkarMap.mapScale,
              ...drakkarMap.data
            },
            chests: this.engine.getMapChests?.("drakkar") || []
          });
        }
      });
    };

    assignTeam(teamAPlayers, "A");
    assignTeam(teamBPlayers, "B");

    if (isAdminTest) {
      this.engine.arenaManager._populateBots(arenaRoom);
    }
    this.engine.arenaManager._broadcastRoomState(arenaRoom);

    this.rooms.delete(room.id);
    this._broadcastRoomsList();
    return { ok: true, arenaRoomId };
  }
}
