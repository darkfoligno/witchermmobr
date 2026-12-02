/**
 * Fase 5 (5.0): Simulador de bots reais via socket.io-client.
 * Uso:
 *   node scripts/bots.mjs --bots=20 --duration=15
 *   node scripts/bots.mjs --bots=50 --duration=600 --swap-maps=true
 *   node scripts/bots.mjs --cleanup
 */
import { io } from "socket.io-client";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { db } from "../src/db/client.js";
import { CONFIG } from "../src/config/config.js";

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, "").split("=");
    return [k, v === undefined ? true : v];
  })
);

const BASE_URL = String(args.url || "http://localhost:3000");
const BOT_COUNT = Math.max(1, Math.min(80, parseInt(args.bots || "20", 10)));
const DURATION_SEC = Math.max(5, parseInt(args.duration || "15", 10));
const SWAP_MAPS = String(args["swap-maps"] || "false") === "true";
const BOT_PREFIX = "bot_f5_";
const BOT_PASS = "BotPass123!";
const MAPS = ["pomarbranco", "velen", "kaer_morhen"];

async function cleanupBots() {
  const usersRes = await db.execute({ sql: "SELECT id FROM users WHERE username LIKE ?", args: [`${BOT_PREFIX}%`] });
  const ids = usersRes.rows.map((r) => r.id);
  if (ids.length === 0) {
    console.log("[Bots] Nenhum bot para limpar.");
    return;
  }
  const ph = ids.map(() => "?").join(",");
  const charsRes = await db.execute({ sql: `SELECT id FROM characters WHERE user_id IN (${ph})`, args: ids });
  const cids = charsRes.rows.map((r) => r.id);
  if (cids.length > 0) {
    const cph = cids.map(() => "?").join(",");
    await db.execute({ sql: `DELETE FROM inventory WHERE character_id IN (${cph})`, args: cids }).catch(() => {});
    await db.execute({ sql: `DELETE FROM mail WHERE to_character_id IN (${cph})`, args: cids }).catch(() => {});
    await db.execute({ sql: `DELETE FROM characters WHERE id IN (${cph})`, args: cids }).catch(() => {});
  }
  await db.execute({ sql: `DELETE FROM users WHERE id IN (${ph})`, args: ids });
  console.log(`[Bots] Removidos ${ids.length} bots de teste.`);
}

async function ensureBotAccounts(count) {
  const hash = await bcrypt.hash(BOT_PASS, 4);
  const existing = await db.execute({ sql: "SELECT id, username FROM users WHERE username LIKE ?", args: [`${BOT_PREFIX}%`] });
  const byName = new Map(existing.rows.map((r) => [r.username, r.id]));

  const bots = [];
  for (let i = 1; i <= count; i++) {
    const idx = String(i).padStart(2, "0");
    const username = `${BOT_PREFIX}${idx}`;
    const userId = byName.get(username) || `u_${username}`;
    const charId = `char_${userId}_geralt`;
    const charName = `Bot ${idx}`;
    if (!byName.has(username)) {
      await db.execute({
        sql: "INSERT OR IGNORE INTO users (id, username, email, password_hash, is_admin, is_banned) VALUES (?, ?, ?, ?, 0, 0)",
        args: [userId, username, `${username}@local.test`, hash]
      });
    }
    await db.execute({
      sql: `INSERT OR IGNORE INTO characters (id, user_id, name, hero_id, level, experience, current_hp, max_hp, current_energy, max_energy, gold, map_id, pos_x, pos_y, is_online)
            VALUES (?, ?, ?, 'geralt', 5, 0, 450, 450, 200, 200, 500, 'pomarbranco', ?, ?, 0)`,
      args: [charId, userId, charName, 360 + (i % 10) * 28, 360 + Math.floor(i / 10) * 28]
    });
    const token = jwt.sign({ userId, username, isAdmin: false, tokenVersion: 1 }, CONFIG.JWT_SECRET, { expiresIn: "2h" });
    bots.push({ username, userId, charId, charName, token });
  }
  return bots;
}

if (args.cleanup) {
  await cleanupBots();
  process.exit(0);
}

const botSpecs = await ensureBotAccounts(BOT_COUNT);
console.log(`[Bots] Conectando ${botSpecs.length} bots reais em ${BASE_URL} por ${DURATION_SEC}s...`);

let totalWorldUpdateBytes = 0;
let totalWorldUpdatePackets = 0;
let connectedCount = 0;
let joinedCount = 0;
let attackCount = 0;
let mapSwapCount = 0;
const sockets = [];
const botState = new Map();

function connectBot(spec, index) {
  return new Promise((resolve) => {
    const sock = io(BASE_URL, {
      transports: ["websocket"],
      reconnection: false,
      timeout: 15000
    });
    sockets.push(sock);
    const st = {
      x: 380 + (index % 10) * 28,
      y: 380 + Math.floor(index / 10) * 28,
      mapId: "pomarbranco",
      angle: (index * 1.1) % (Math.PI * 2),
      joined: false,
      lastMonsters: []
    };
    botState.set(spec.charId, st);

    let done = false;
    const finish = () => {
      if (!done) {
        done = true;
        resolve();
      }
    };
    const timer = setTimeout(finish, 8000);

    sock.on("connect", () => {
      connectedCount++;
      sock.emit("join_game", {
        token: spec.token,
        heroId: "geralt",
        charName: spec.charName
      });
    });

    sock.on("join_success", (payload) => {
      if (!st.joined) {
        st.joined = true;
        joinedCount++;
        if (payload?.player) {
          st.x = Number(payload.player.x) || st.x;
          st.y = Number(payload.player.y) || st.y;
          st.mapId = payload.player.mapId || st.mapId;
        }
        clearTimeout(timer);
        finish();
      }
    });

    sock.on("world_update", (pkt) => {
      const bytes = Buffer.byteLength(JSON.stringify(pkt), "utf8");
      totalWorldUpdateBytes += bytes;
      totalWorldUpdatePackets++;
      if (Array.isArray(pkt?.monsters) && pkt.monsters.length > 0) {
        st.lastMonsters = pkt.monsters;
      }
    });

    sock.on("fast_travel_success", (payload) => {
      if (payload?.player) {
        st.x = Number(payload.player.x) || st.x;
        st.y = Number(payload.player.y) || st.y;
        st.mapId = payload.player.mapId || st.mapId;
      }
    });

    sock.on("connect_error", () => {
      clearTimeout(timer);
      finish();
    });
  });
}

// Conecta em pequenos lotes para não saturar bcrypt simultaneamente
for (let i = 0; i < botSpecs.length; i += 10) {
  const batch = botSpecs.slice(i, i + 10);
  await Promise.all(batch.map((spec, idx) => connectBot(spec, i + idx)));
}

console.log(`[Bots] Conectados=${connectedCount}, Joined=${joinedCount}/${botSpecs.length}. Iniciando medição de ${DURATION_SEC}s...`);
totalWorldUpdateBytes = 0;
totalWorldUpdatePackets = 0;
const startMs = Date.now();

const moveTimer = setInterval(() => {
  sockets.forEach((sock, idx) => {
    const spec = botSpecs[idx];
    const st = botState.get(spec.charId);
    if (!sock.connected || !st?.joined) return;
    st.angle += 0.35;
    st.x = Math.max(120, Math.min(900, st.x + Math.cos(st.angle) * 14));
    st.y = Math.max(120, Math.min(640, st.y + Math.sin(st.angle) * 14));
    sock.emit("player_move_input", {
      x: Math.round(st.x),
      y: Math.round(st.y),
      facing: Math.cos(st.angle) >= 0 ? "right" : "left",
      isMoving: true
    });
  });
}, 250);

const combatTimer = setInterval(() => {
  sockets.forEach((sock, idx) => {
    const spec = botSpecs[idx];
    const st = botState.get(spec.charId);
    if (!sock.connected || !st?.joined) return;
    const target = st.lastMonsters[0];
    if (target) {
      sock.emit("cast_skill", { slot: 1, targetId: target.id || target.i, targetX: target.x, targetY: target.y });
      attackCount++;
    }
  });
}, 1500);

let swapTimer = null;
if (SWAP_MAPS) {
  swapTimer = setInterval(() => {
    const pick = Math.floor(Math.random() * sockets.length);
    const sock = sockets[pick];
    const spec = botSpecs[pick];
    const st = botState.get(spec.charId);
    if (!sock?.connected || !st?.joined) return;
    const nextMap = MAPS[(MAPS.indexOf(st.mapId) + 1) % MAPS.length];
    sock.emit("request_fast_travel", { mapId: nextMap });
    mapSwapCount++;
  }, 4000);
}

const statusSamples = [];
const statusTimer = setInterval(async () => {
  try {
    const res = await fetch(`${BASE_URL}/api/status`);
    if (res.ok) {
      const s = await res.json();
      statusSamples.push(s);
    }
  } catch {}
}, 5000);

await new Promise((r) => setTimeout(r, DURATION_SEC * 1000));

clearInterval(moveTimer);
clearInterval(combatTimer);
if (swapTimer) clearInterval(swapTimer);
clearInterval(statusTimer);

const elapsedSec = Math.max(0.1, (Date.now() - startMs) / 1000);
const activeBots = Math.max(1, joinedCount);
const bytesPerSecTotal = totalWorldUpdateBytes / elapsedSec;
const bytesPerSecPerClient = bytesPerSecTotal / activeBots;
const avgPacketBytes = totalWorldUpdatePackets > 0 ? totalWorldUpdateBytes / totalWorldUpdatePackets : 0;

let finalStatus = null;
try {
  const res = await fetch(`${BASE_URL}/api/status`);
  if (res.ok) finalStatus = await res.json();
} catch {}

for (const sock of sockets) {
  try { sock.disconnect(); } catch {}
}

const summary = {
  botsRequested: BOT_COUNT,
  botsJoined: joinedCount,
  durationSec: Number(elapsedSec.toFixed(1)),
  worldUpdatePackets: totalWorldUpdatePackets,
  totalBytes: totalWorldUpdateBytes,
  avgPacketBytes: Math.round(avgPacketBytes),
  bytesPerSecPerClient: Math.round(bytesPerSecPerClient),
  attacksSent: attackCount,
  mapSwapsSent: mapSwapCount,
  serverStatus: finalStatus || (statusSamples.length ? statusSamples[statusSamples.length - 1] : null)
};

console.log("=== BOTS_SUMMARY ===");
console.log(JSON.stringify(summary, null, 2));
process.exit(0);
