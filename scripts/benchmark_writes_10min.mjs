/**
 * Fase 2.5 (Item A): Simulação de 20 jogadores TODOS se movendo por 10 min
 * (20 ciclos de autosave de 30s) medindo rows written reais no Turso/libSQL.
 */
import { Player } from "../src/game/Player.js";
import { PersistenceManager } from "../src/db/persistence.js";

const TURSO_FREE_MONTHLY_LIMIT = 10_000_000; // Turso Free (Starter) Plan: 10M rows written / month
const PLAYERS_COUNT = 20;
const CYCLES_10_MIN = 20; // 10 min / 30s = 20 ciclos

const playersMap = new Map();
for (let i = 0; i < PLAYERS_COUNT; i++) {
  const p = new Player({
    id: `bench_w10_char_${i}`,
    socketId: `bench_w10_sock_${i}`,
    userId: `bench_w10_user_${i}`,
    heroId: "geralt",
    name: `MoveBruxo${i}`,
    level: 5,
    hp: 500,
    energy: 100,
    x: 400 + i * 16,
    y: 400,
    mapId: "pomarbranco"
  });
  playersMap.set(p.socketId, p);
}

let totalWrites10Min = 0;
const perCycle = [];

for (let c = 0; c < CYCLES_10_MIN; c++) {
  // TODOS os 20 jogadores se movem em cada ciclo
  for (const p of playersMap.values()) {
    p.x += 16;
  }
  const res = await PersistenceManager.batchSavePlayers(playersMap);
  perCycle.push(res.writes);
  totalWrites10Min += res.writes;
}

const avgPerCycle = totalWrites10Min / CYCLES_10_MIN;
const perHour = totalWrites10Min * 6;
const projectedPerMonth = perHour * 24 * 30;
const pctOfTursoFree = (projectedPerMonth / TURSO_FREE_MONTHLY_LIMIT) * 100;

console.log(JSON.stringify({
  playersAllMoving: PLAYERS_COUNT,
  cyclesSimulated: CYCLES_10_MIN,
  autosaveIntervalSec: 30,
  rowsWrittenPerCycle: avgPerCycle,
  rowsWritten10Min: totalWrites10Min,
  rowsWrittenPerHour: perHour,
  rowsWrittenProjectedMonth: projectedPerMonth,
  tursoFreeMonthlyLimit: TURSO_FREE_MONTHLY_LIMIT,
  percentOfTursoFreeLimit: Number(pctOfTursoFree.toFixed(2)),
  exceeds25PercentThreshold: pctOfTursoFree > 25
}, null, 2));

process.exit(0);
