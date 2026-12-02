import test from "node:test";
import assert from "node:assert/strict";
import { db } from "../src/db/client.js";
import { GameEngine } from "../src/game/GameEngine.js";
import { Player } from "../src/game/Player.js";
import { gameData } from "../src/game/GameData.js";

const BASE_URL = "http://127.0.0.1:3000";
const ADMIN_KEY = process.env.ADMIN_KEY || "bruxo123";

test("P1.4: base_speed_scale em game_settings (padrão 1.1, ~137.5 px/s vs 218.8 px/s antes) e 30s andando em linha reta com ZERO correct_position", async () => {
  await gameData.loadAll();

  // 1. Confirma valor no banco/API /api/admin/settings
  const resGet = await fetch(`${BASE_URL}/api/admin/settings`, {
    headers: { "x-admin-key": ADMIN_KEY }
  });
  assert.equal(resGet.status, 200);
  const dataGet = await resGet.json();
  const speedSetting = dataGet.settings.find(s => s.key === "base_speed_scale");
  assert.ok(speedSetting, "base_speed_scale deve estar listado em /api/admin/settings");
  const scale = Number(speedSetting.value);
  assert.ok(scale >= 1.0 && scale <= 1.2, `padrão esperado ~1.1, obtido ${scale}`);

  // 2. Testa edição via PUT /api/admin/settings e restaura 1.1
  const resPut = await fetch(`${BASE_URL}/api/admin/settings`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", "x-admin-key": ADMIN_KEY },
    body: JSON.stringify({ key: "base_speed_scale", value: 1.15 })
  });
  assert.equal(resPut.status, 200);
  const resRestore = await fetch(`${BASE_URL}/api/admin/settings`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", "x-admin-key": ADMIN_KEY },
    body: JSON.stringify({ key: "base_speed_scale", value: 1.1 })
  });
  assert.equal(resRestore.status, 200);

  // 3. Simula 30 segundos andando em linha reta (600 passos de 50ms) na velocidade do servidor
  await gameData.loadAll();
  const p = new Player({
    id: "char_speed_test",
    socketId: "sock_speed_test",
    userId: "u_speed_test",
    name: "SpeedTester",
    heroId: "geralt",
    mapId: "pomarbranco",
    x: 100,
    y: 400
  });
  const oldSpeedPx = Math.round(p.moveSpeed * 1.75);
  const newSpeedPx = Math.round(p.baseSpeed);
  assert.ok(newSpeedPx >= 120 && newSpeedPx <= 155, `velocidade esperada ~135 px/s, obtida ${newSpeedPx} px/s`);

  let correctPositionCount = 0;
  const origDateNow = Date.now;
  let fakeNow = origDateNow();
  Date.now = () => fakeNow;
  p.lastBudgetRefill = fakeNow;
  p.lastMoveTime = fakeNow;
  p.lastMoveSecReset = fakeNow;

  try {
    let curX = p.x;
    let dir = 1;
    const dtMs = 50;
    const totalSteps = 600; // 30s andando continuamente na velocidade do servidor
    for (let i = 0; i < totalSteps; i++) {
      fakeNow += dtMs;
      if (i % 20 === 0) p.movePacketCount = 0;
      const step = p.baseSpeed * (dtMs / 1000);
      if (curX + dir * step >= 1800 || curX + dir * step <= 80) dir *= -1;
      curX += dir * step;
      const res = p.validateAndMove(curX, p.y);
      if (!res.valid) correctPositionCount++;
    }
  } finally {
    Date.now = origDateNow;
  }

  console.log(`[P1.4 Velocidade] Antes (1.75)=${oldSpeedPx} px/s -> Depois (${p.speedScale})=${newSpeedPx} px/s | 30s linha reta: correct_position=${correctPositionCount}`);
  assert.equal(correctPositionCount, 0, "Deve haver ZERO correct_position andando 30s em linha reta");
});

test("P1.6(a) e (b): Atingido fora do aggro_radius persegue atacante (com leash configurável) e Boss Dama da Peste na ilhatarrafa não trava", async () => {
  const mockIo = { to: () => ({ emit: () => {} }), emit: () => {}, sockets: { sockets: new Map() } };
  const engine = new GameEngine(mockIo);
  await engine.init();

  // (a) Monstro passivo/normal atingido de longe fora do aggro_radius
  const afogador = [...engine.monsters.values()].find(m => m.mapId === "ilhatarrafa" && !m.isBoss);
  assert.ok(afogador, "Deve existir monstro comum em ilhatarrafa");
  const rangedPlayer = new Player({
    id: "char_p16_ranged",
    socketId: "sock_p16_ranged",
    userId: "u_p16_1",
    name: "RangedBot",
    heroId: "yennefer",
    mapId: "ilhatarrafa",
    x: afogador.x + afogador.aggroRadius + 140,
    y: afogador.y + 40
  });
  engine.addPlayer(rangedPlayer.socketId, rangedPlayer);

  const distBeforeA = Math.hypot(rangedPlayer.x - afogador.x, rangedPlayer.y - afogador.y);
  assert.ok(distBeforeA > afogador.aggroRadius, "Jogador deve começar fora do aggro_radius");

  afogador.takeDamage(25, rangedPlayer, true);
  assert.equal(afogador.targetPlayerId, rangedPlayer.id);
  assert.equal(afogador.state, "CHASE");

  for (let t = 0; t < 60; t++) {
    engine.lastTickTime = Date.now() - 50;
    engine.tick();
  }
  const distAfterA = Math.hypot(rangedPlayer.x - afogador.x, rangedPlayer.y - afogador.y);
  assert.equal(afogador.state, "CHASE", "Monstro atingido fora do aggro_radius deve continuar perseguindo");
  assert.ok(distAfterA < distBeforeA - 80, `Monstro deve ter se aproximado (antes=${Math.round(distBeforeA)}, depois=${Math.round(distAfterA)})`);
  engine.removePlayer(rangedPlayer.socketId);

  // (b) Boss Dama da Peste na ilhatarrafa: atingido de longe, jogador anda (kiting), boss persegue sem travar e retorna ao ultrapassar leash
  const boss = [...engine.monsters.values()].find(m => m.mapId === "ilhatarrafa" && m.isBoss);
  assert.ok(boss, "Deve existir Boss (Dama da Peste) em ilhatarrafa");
  const kiter = new Player({
    id: "char_p16_kiter",
    socketId: "sock_p16_kiter",
    userId: "u_p16_2",
    name: "KiterBot",
    heroId: "yennefer",
    mapId: "ilhatarrafa",
    x: boss.x + 380,
    y: boss.y + 200
  });
  engine.addPlayer(kiter.socketId, kiter);

  boss.takeDamage(50, kiter, true);
  let maxDistMoved = 0;
  for (let t = 0; t < 80; t++) {
    if (t >= 15 && t < 55) {
      kiter.x -= 2;
      kiter.y += 4;
    }
    engine.lastTickTime = Date.now() - 50;
    engine.tick();
    const dSpawn = Math.hypot(boss.x - boss.spawnX, boss.y - boss.spawnY);
    if (dSpawn > maxDistMoved) maxDistMoved = dSpawn;
  }
  assert.equal(boss.state, "CHASE", "Boss deve permanecer em CHASE enquanto kiter está dentro do leash");
  assert.equal(boss.targetPlayerId, kiter.id, "Boss deve manter targetPlayerId do kiter");
  assert.ok(maxDistMoved > 150, `Boss deve ter perseguido sem travar (moveu ${Math.round(maxDistMoved)}px)`);

  // Agora kiter vai além do leash máximo e boss deve entrar em RETURNING
  kiter.x = boss.spawnX + 900;
  kiter.y = boss.spawnY + 550;
  let sawReturning = false;
  for (let t = 0; t < 350; t++) {
    engine.lastTickTime = Date.now() - 50;
    engine.tick();
    if (boss.state === "RETURNING") {
      sawReturning = true;
      break;
    }
  }
  assert.ok(sawReturning, "Boss deve entrar em RETURNING ao ultrapassar o leash máximo");
  engine.removePlayer(kiter.socketId);
});
