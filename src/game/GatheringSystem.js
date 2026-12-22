import { db } from "../db/client.js";
import { PersistenceManager } from "../db/persistence.js";
import { withPlayerLock } from "./playerLock.js";
import { gameData } from "./GameData.js";

const FISHING_DURATION_MS = 12000;
const MINING_DURATION_MS = 10000;
const MAX_GATHER_RANGE_PX = 145;

const MINING_TIER1 = ["mat_prata_meteorica", "mat_rubedo", "mat_vitriol"];
const MINING_TIER2 = ["mat_lingote_meteorito", "mat_eter", "mat_vermillion"];
const MINING_TIER3 = ["mat_lingote_dimeritio", "item_fragmento_elfico"];

/**
 * Sistema server-side autoritativo de Pesca (12s) e Mineração (10s).
 * Gerencia validação de proximidade, consumo de durabilidade (10 usos),
 * cancelamento por movimento/ataque/dano e sorteio de recompensas.
 */
export class GatheringSystem {
  constructor(engine) {
    this.engine = engine;
    this.activeSessions = new Map(); // playerId -> session
  }

  _findNearestNode(list, payload = {}) {
    if (!Array.isArray(list) || list.length === 0) return null;
    if (payload.spotId || payload.nodeId) {
      const targetId = String(payload.spotId || payload.nodeId);
      const exact = list.find((n) => String(n?.id || "") === targetId);
      if (exact) return exact;
    }
    const px = Number(payload.x);
    const py = Number(payload.y);
    if (!Number.isFinite(px) || !Number.isFinite(py)) return null;
    let best = null;
    let bestDist = Infinity;
    for (const node of list) {
      const nx = Number(node?.x ?? node?.px ?? 0);
      const ny = Number(node?.y ?? node?.py ?? 0);
      const d = Math.hypot(nx - px, ny - py);
      if (d < bestDist) {
        bestDist = d;
        best = node;
      }
    }
    return bestDist <= 120 ? best : null;
  }

  async _findUsableTool(characterId, itemId) {
    const res = await db.execute({
      sql: `SELECT id, quantity, COALESCE(durability, 10) AS durability, COALESCE(max_durability, 10) AS max_durability
            FROM inventory
            WHERE character_id = ? AND item_id = ? AND COALESCE(durability, 10) > 0
            ORDER BY COALESCE(durability, 10) ASC
            LIMIT 1`,
      args: [characterId, itemId]
    });
    return res.rows?.[0] || null;
  }

  async _consumeToolUse(characterId, toolRow, toolLabel, socket) {
    const curDur = Math.max(1, Number(toolRow.durability ?? 10));
    const nextDur = curDur - 1;
    if (nextDur <= 0) {
      if (Number(toolRow.quantity || 1) > 1) {
        const maxD = Math.max(1, Number(toolRow.max_durability || 10));
        await db.execute({
          sql: "UPDATE inventory SET quantity = quantity - 1, durability = ? WHERE id = ? AND character_id = ?",
          args: [maxD, toolRow.id, characterId]
        });
      } else {
        await db.execute({
          sql: "DELETE FROM inventory WHERE id = ? AND character_id = ?",
          args: [toolRow.id, characterId]
        });
      }
      socket?.emit("system_event", {
        category: "system",
        text: `💥 Sua ${toolLabel} quebrou após o último uso!`
      });
    } else {
      await db.execute({
        sql: "UPDATE inventory SET durability = ? WHERE id = ? AND character_id = ?",
        args: [nextDur, toolRow.id, characterId]
      });
    }
  }

  rollFishingLoot() {
    const r = Math.random();
    if (r < 0.40) return { itemId: null, text: "Nada fisgado desta vez..." };
    if (r < 0.80) return { itemId: "peixe", text: "🐟 +1 Peixe" };
    if (r < 0.95) return { itemId: "perola", text: "⚪ +1 Pérola" };
    return { itemId: "perola_negra", text: "🟣 +1 Pérola Negra!" };
  }

  rollMiningLoot() {
    const r = Math.random();
    if (r < 0.40) return { itemId: null, text: "Apenas cascalho..." };
    let pool = MINING_TIER1;
    if (r >= 0.95) pool = MINING_TIER3;
    else if (r >= 0.80) pool = MINING_TIER2;
    const itemId = pool[Math.floor(Math.random() * pool.length)];
    const def = gameData.items?.get(itemId);
    const label = def?.name || itemId;
    return { itemId, text: `⛏️ +1 ${label}` };
  }

  async startFishing(player, socket, payload = {}) {
    return this._startSession("fishing", player, socket, payload);
  }

  async startMining(player, socket, payload = {}) {
    return this._startSession("mining", player, socket, payload);
  }

  async _startSession(type, player, socket, payload = {}) {
    if (!player || player.isDead || player.hp <= 0) return;
    if (this.activeSessions.has(player.id)) {
      return socket?.emit("system_event", {
        category: "system",
        text: "Você já está coletando no momento."
      });
    }

    const map = this.engine.mapManager?.getMap?.(player.mapId);
    if (!map) return;

    const isFish = type === "fishing";
    const list = isFish ? (map.fishingSpots || []) : (map.miningNodes || []);
    const node = this._findNearestNode(list, payload);
    if (!node) {
      return socket?.emit("system_event", {
        category: "system",
        text: isFish ? "Ponto de pesca inválido neste mapa." : "Rocha de mineração inválida neste mapa."
      });
    }

    const nx = Number(node.x ?? node.px ?? 0);
    const ny = Number(node.y ?? node.py ?? 0);
    if (Math.hypot(player.x - nx, player.y - ny) > MAX_GATHER_RANGE_PX) {
      return socket?.emit("system_event", {
        category: "system",
        text: isFish ? "Aproxime-se mais da água para pescar." : "Aproxime-se mais da rocha para minerar."
      });
    }

    const toolId = isFish ? "vara_pesca" : "picareta";
    const toolLabel = isFish ? "Vara de Pesca" : "Picareta";
    const toolRow = await this._findUsableTool(player.id, toolId);
    if (!toolRow) {
      return socket?.emit("system_event", {
        category: "system",
        text: `Você precisa de uma ${toolLabel} com durabilidade na mochila! (Compre com Tomira em Pomar Branco)`
      });
    }

    const durationMs = isFish ? FISHING_DURATION_MS : MINING_DURATION_MS;
    player._gatheringActive = true;
    player._onGatheringDamage = () => this.cancel(player.id, "Coleta interrompida ao sofrer dano!");

    const timer = setTimeout(() => {
      this._completeSession(player.id).catch((err) => {
        console.error(`[GatheringSystem] Erro ao concluir ${type}:`, err?.message || err);
        this.cancel(player.id, "Erro ao concluir coleta.");
      });
    }, durationMs);

    const session = {
      type,
      playerId: player.id,
      player,
      socket,
      mapId: player.mapId,
      nodeId: node.id,
      x: nx,
      y: ny,
      toolId,
      toolLabel,
      toolRow,
      durationMs,
      timer
    };
    this.activeSessions.set(player.id, session);

    const startEvt = isFish ? "player_fishing_start" : "player_mining_start";
    this.engine.io?.to(player.mapId).emit(startEvt, {
      playerId: player.id,
      spotId: node.id,
      nodeId: node.id,
      x: nx,
      y: ny,
      durationMs
    });
  }

  cancel(playerId, reason = null) {
    const session = this.activeSessions.get(playerId);
    if (!session) return false;
    clearTimeout(session.timer);
    this.activeSessions.delete(playerId);
    if (session.player) {
      session.player._gatheringActive = false;
      session.player._onGatheringDamage = null;
    }
    const endEvt = session.type === "fishing" ? "player_fishing_end" : "player_mining_end";
    this.engine.io?.to(session.mapId).emit(endEvt, {
      playerId,
      success: false,
      resultText: reason || null
    });
    if (reason && session.socket) {
      session.socket.emit("system_event", { category: "system", text: reason });
    }
    return true;
  }

  async _completeSession(playerId) {
    const session = this.activeSessions.get(playerId);
    if (!session) return;
    this.activeSessions.delete(playerId);
    const { type, player, socket, mapId, toolId, toolLabel } = session;
    if (player) {
      player._gatheringActive = false;
      player._onGatheringDamage = null;
    }
    if (!player || player.isDead || player.hp <= 0) return;

    await withPlayerLock(player.id, async () => {
      const freshTool = await this._findUsableTool(player.id, toolId);
      if (!freshTool) {
        const endEvt = type === "fishing" ? "player_fishing_end" : "player_mining_end";
        this.engine.io?.to(mapId).emit(endEvt, { playerId, success: false, resultText: `${toolLabel} indisponível.` });
        return;
      }

      await this._consumeToolUse(player.id, freshTool, toolLabel, socket);

      const loot = type === "fishing" ? this.rollFishingLoot() : this.rollMiningLoot();
      if (loot.itemId) {
        await PersistenceManager.addItemToInventory(player.id, loot.itemId, 1);
      }

      player.inventory = await PersistenceManager.getInventory(player.id);
      socket?.emit("inventory_data", { items: player.inventory, gold: player.gold });
      socket?.emit("system_event", { category: "system", text: loot.text });

      const endEvt = type === "fishing" ? "player_fishing_end" : "player_mining_end";
      this.engine.io?.to(mapId).emit(endEvt, {
        playerId,
        success: true,
        itemId: loot.itemId,
        resultText: loot.text
      });

      if (type === "fishing" && String(mapId || "").toLowerCase() === "pomarbranco") {
        this.engine?.onTutorialFishingComplete?.(player, socket);
      }
    });
  }
}
