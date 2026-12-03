import test from "node:test";
import assert from "node:assert/strict";
import { db } from "../src/db/client.js";
import { GameEngine } from "../src/game/GameEngine.js";
import { Player } from "../src/game/Player.js";
import { gameData } from "../src/game/GameData.js";

test("Bloco 3 (1): Mapa publicado com spawns=[] carrega EXATAMENTE 0 monstros mesmo apos reiniciar MapManager/GameEngine", async () => {
  await gameData.loadAll();
  const fakeIo = { to: () => ({ emit: () => {} }), emit: () => {} };
  const engine = new GameEngine(fakeIo);
  await engine.mapManager.loadAllMaps();

  assert.equal(engine.monsters.size, 0, "Todos os mapas limpos devem ter exatamente 0 monstros no servidor");

  // Simula reinicio completo do MapManager
  await engine.mapManager.loadAllMaps();
  assert.equal(engine.monsters.size, 0, "Apos reiniciar MapManager, continua com exatamente 0 monstros");
  engine.stop();
});

test("Bloco 3 (2): 1 monstro com roam_radius=0 fica parado em IDLE, persegue quando atacado e volta/para no spawn ao perder alvo", async () => {
  await gameData.loadAll();
  const fakeIo = { to: () => ({ emit: () => {} }), emit: () => {} };
  const engine = new GameEngine(fakeIo);

  // Salva estado original de ilhatarrafa para restaurar ao final
  const origRes = await db.execute("SELECT draft_data, published_data FROM maps WHERE id = 'ilhatarrafa' LIMIT 1");
  const origRow = origRes.rows[0];

  try {
    const pubObj = JSON.parse(origRow.published_data || "{}");
    const testPub = JSON.parse(JSON.stringify(pubObj));
    testPub.spawns = [
      {
        id: "spawn_qa_stationary_1",
        monsterId: "afogador",
        tileX: 15,
        tileY: 12,
        x: 15,
        y: 12,
        count: 1,
        moveMode: "stationary",
        roamRadius: 0,
        radius: 0,
        behavior: "passive",
        respawnTime: 20
      }
    ];
    await db.execute({
      sql: "UPDATE maps SET published_data = ? WHERE id = 'ilhatarrafa'",
      args: [JSON.stringify(testPub)]
    });

    await engine.mapManager.loadAllMaps();
    const mapMonsters = Array.from(engine.monsters.values()).filter((m) => m.mapId === "ilhatarrafa");
    assert.equal(mapMonsters.length, 1, "Deve existir EXATAMENTE 1 monstro em ilhatarrafa (nenhum porco/lobo/vaca extra)");

    const mon = mapMonsters[0];
    assert.equal(mon.templateId, "afogador");
    assert.equal(mon.moveMode, "stationary");
    assert.equal(mon.roamRadius, 0);

    const startX = mon.x;
    const startY = mon.y;

    // 1. Simula 40 ticks (2 segundos) sem ninguem atacar -> monstro permanece 100% PARADO em (startX, startY)
    for (let i = 0; i < 40; i++) {
      mon.update(50, engine.players, () => {});
    }
    assert.equal(mon.x, startX, "Monstro parado nao pode sair de X em IDLE");
    assert.equal(mon.y, startY, "Monstro parado nao pode sair de Y em IDLE");
    assert.equal(mon.isMoving, false);
    assert.equal(mon.state, "IDLE");

    // 2. Jogador ataca o monstro -> ele entra em CHASE e persegue o jogador
    const player = new Player({
      id: "p_qa_agro",
      socketId: "s_qa_agro",
      userId: "u_qa_agro",
      name: "Geralt",
      heroId: "geralt",
      x: startX + 180,
      y: startY,
      mapId: "ilhatarrafa",
      hp: 200,
      energy: 100,
      level: 5,
      gameEngine: engine
    });
    engine.players.set("s_qa_agro", player);

    mon.takeDamage(10, player);
    assert.equal(mon.state, "CHASE");
    assert.equal(mon.targetPlayerId, player.id);

    for (let i = 0; i < 15; i++) {
      mon.update(50, engine.players, () => {});
    }
    assert.ok(mon.x > startX + 10, "Monstro atacado deve se mover perseguindo o jogador");

    // 3. Jogador sai do mapa / perde o alvo -> monstro entra em RETURNING, volta ao spawn e PARA novamente
    engine.players.delete("s_qa_agro");
    mon.update(50, engine.players, () => {});
    assert.equal(mon.state, "RETURNING");

    for (let i = 0; i < 80; i++) {
      mon.update(50, engine.players, () => {});
    }
    assert.equal(mon.state, "IDLE", "Ao retornar ao spawn, monstro deve voltar a IDLE");
    assert.equal(mon.isMoving, false, "Ao retornar ao spawn, monstro deve ficar parado");
    assert.equal(mon.x, startX, "Monstro deve retornar a coordenada exata spawnX");
    assert.equal(mon.y, startY, "Monstro deve retornar a coordenada exata spawnY");
  } finally {
    await db.execute({
      sql: "UPDATE maps SET draft_data = ?, published_data = ? WHERE id = 'ilhatarrafa'",
      args: [origRow.draft_data, origRow.published_data]
    });
    engine.stop();
  }
});
