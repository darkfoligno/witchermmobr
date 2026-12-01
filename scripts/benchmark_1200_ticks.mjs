/**
 * Fase 1.7 (Item D): Benchmark real de 1.200 ticks seguidos (60s a 20 Hz)
 * com 20 jogadores simulados, 30 monstros reais e 20 logins no meio.
 */
import { performance } from "perf_hooks";
import { GameEngine } from "../src/game/GameEngine.js";
import { Player } from "../src/game/Player.js";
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

const mapIds = ["pomarbranco", "encruzilhadadopomar", "ilhatarrafa"];
const players = [];
for (let i = 0; i < 20; i++) {
  const mapId = mapIds[i % mapIds.length];
  const mapObj = engine.mapManager.getMap(mapId);
  const sx = (mapObj?.spawn?.x ?? 400) + (i % 5) * 24;
  const sy = (mapObj?.spawn?.y ?? 400) + Math.floor(i / 5) * 24;
  const p = new Player({
    id: `bench_char_${i}`,
    socketId: `bench_sock_${i}`,
    userId: `bench_user_${i}`,
    heroId: "geralt",
    name: `BenchBruxo${i}`,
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

console.log(`[Bench 1.7] Iniciando ${TARGET_TICKS} ticks seguidos (60s) | players=${engine.players.size} | monsters=${engine.monsters.size}`);

const durations = [];
const loginPromises = [];
let loginsCompleted = 0;
let loginsTriggered = false;

await new Promise((resolve) => {
  const timer = setInterval(() => {
    const t0 = performance.now();

    // Simula movimentação dos 20 jogadores a cada tick
    for (let i = 0; i < players.length; i++) {
      const p = players[i];
      p.lastMoveTime = Date.now() - 50;
      p.movePacketCount = 0;
      const angle = (durations.length * 0.1 + i) % (Math.PI * 2);
      p.validateAndMove(p.x + Math.cos(angle) * 4, p.y + Math.sin(angle) * 4);
    }

    engine.tick();
    const elapsed = performance.now() - t0;
    durations.push(elapsed);

    // Dispara 20 logins reais no meio do benchmark (a partir do tick 400, 1 a cada 400ms)
    if (!loginsTriggered && durations.length === 400) {
      loginsTriggered = true;
      for (let k = 0; k < 20; k++) {
        setTimeout(() => {
          const prom = AuthManager.login("bruxo", "senha_incorreta_bench", "127.0.0.1")
            .catch(() => {})
            .finally(() => { loginsCompleted++; });
          loginPromises.push(prom);
        }, k * 400);
      }
    }

    if (durations.length >= TARGET_TICKS) {
      clearInterval(timer);
      resolve();
    }
  }, TICK_MS);
});

await Promise.allSettled(loginPromises);

const sorted = [...durations].sort((a, b) => a - b);
const sum = sorted.reduce((acc, v) => acc + v, 0);
const mean = sum / sorted.length;
const p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];
const p99 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.99))];
const max = sorted[sorted.length - 1];

console.log(JSON.stringify({
  ticksMeasured: durations.length,
  players: engine.players.size,
  monsters: engine.monsters.size,
  loginsExecuted: loginsCompleted,
  tickMs: {
    mean: Number(mean.toFixed(3)),
    p95: Number(p95.toFixed(3)),
    p99: Number(p99.toFixed(3)),
    max: Number(max.toFixed(3))
  }
}, null, 2));

process.exit(0);
