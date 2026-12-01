/**
 * Fase 3.5 (Item A): Benchmark com DB_FAKE_LATENCY_MS=40 (simulação local de Turso remoto)
 * Mede: tempo de login, autosave de 20 jogadores e tickMs (média, p95, p99, max em 1.200 ticks)
 * com 20 jogadores e monstros reais.
 */
import { performance } from "perf_hooks";
import { GameEngine } from "../src/game/GameEngine.js";
import { Player } from "../src/game/Player.js";
import { PersistenceManager } from "../src/db/persistence.js";
import { AuthManager } from "../src/network/auth.js";

const TARGET_TICKS = 1200;
const TICK_MS = 50;

const dummyIo = {
  to: () => ({ emit: () => {} }),
  emit: () => {},
  sockets: { sockets: new Map() }
};

const engine = new GameEngine(dummyIo);
await engine.init();

// 1. Mede tempo de login com latência simulada
const tLogin0 = performance.now();
await AuthManager.login("bruxo", "senha_bench_latencia").catch(() => {});
const loginMs = performance.now() - tLogin0;

// 2. Cria 20 jogadores reais em memória e mede autosave batch com latência simulada
const mapIds = ["pomarbranco", "encruzilhadadopomar", "ilhatarrafa"];
const players = [];
for (let i = 0; i < 20; i++) {
  const mapId = mapIds[i % mapIds.length];
  const mapObj = engine.mapManager.getMap(mapId);
  const sx = (mapObj?.spawnX ?? 400) + (i % 5) * 24;
  const sy = (mapObj?.spawnY ?? 400) + Math.floor(i / 5) * 24;
  const p = new Player({
    id: `lat_char_${i}`,
    socketId: `lat_sock_${i}`,
    userId: `lat_user_${i}`,
    heroId: "geralt",
    name: `LatBruxo${i}`,
    level: 5,
    hp: 500,
    energy: 100,
    x: sx,
    y: sy,
    mapId,
    gameEngine: engine
  });
  engine.addPlayer(p.socketId, p);
  players.push(p);
}

for (const p of players) p.x += 12;
const tSave0 = performance.now();
const saveRes = await PersistenceManager.batchSavePlayers(engine.players);
const autosave20Ms = performance.now() - tSave0;

// 3. Mede 1.200 ticks seguidos (60s a 20 Hz) com DB_FAKE_LATENCY_MS ativo
const durations = [];
await new Promise((resolve) => {
  const timer = setInterval(() => {
    const t0 = performance.now();
    for (let i = 0; i < players.length; i++) {
      const p = players[i];
      p.movePacketCount = 0;
      const angle = (durations.length * 0.1 + i) % (Math.PI * 2);
      p.validateAndMove(p.x + Math.cos(angle) * 4, p.y + Math.sin(angle) * 4);
    }
    engine.tick();
    durations.push(performance.now() - t0);
    if (durations.length >= TARGET_TICKS) {
      clearInterval(timer);
      resolve();
    }
  }, TICK_MS);
});

const sorted = [...durations].sort((a, b) => a - b);
const mean = sorted.reduce((a, b) => a + b, 0) / sorted.length;
const p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];
const p99 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.99))];
const max = sorted[sorted.length - 1];

console.log(JSON.stringify({
  fakeLatencyMs: Number(process.env.DB_FAKE_LATENCY_MS || 0),
  loginMs: Number(loginMs.toFixed(2)),
  autosave20PlayersMs: Number(autosave20Ms.toFixed(2)),
  autosaveWrites: saveRes.writes,
  ticksMeasured: durations.length,
  players: engine.players.size,
  monsters: engine.monsters.size,
  tickMs: {
    mean: Number(mean.toFixed(3)),
    p95: Number(p95.toFixed(3)),
    p99: Number(p99.toFixed(3)),
    max: Number(max.toFixed(3))
  }
}, null, 2));

process.exit(0);
