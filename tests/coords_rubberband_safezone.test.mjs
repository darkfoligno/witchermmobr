import test from "node:test";
import assert from "node:assert/strict";
import { db } from "../src/db/client.js";
import { MapManager } from "../src/game/MapManager.js";
import { Player } from "../src/game/Player.js";
import { Monster } from "../src/game/Monster.js";
import { GameEngine } from "../src/game/GameEngine.js";

test("Item 1: Coordenadas unificadas (tile (10,10) = posicao exata no jogo com map_scale 1.35)", async () => {
  const fakeEngine = { monsters: new Map(), players: new Map(), io: null };
  const mm = new MapManager(fakeEngine);
  await mm.loadAllMaps();

  const map = mm.getMap("pomarbranco");
  assert.ok(map, "Mapa pomarbranco deve existir");
  const scale = map.mapScale;
  assert.equal(scale, 1.35, "pomarbranco deve manter mapScale 1.35");

  const expectedPx = Math.round((10 * 32 + 16) * scale);
  const worldPos = mm.tileToWorld("pomarbranco", 10, 10);
  assert.equal(worldPos.x, expectedPx);
  assert.equal(worldPos.y, expectedPx);

  const backTile = mm.worldToTile("pomarbranco", worldPos.x, worldPos.y);
  assert.deepEqual(backTile, { tileX: 10, tileY: 10 });

  // Simula colocacao de NPC e Evento no tile (10,10) e valida correspondencia 1:1
  const origSpawns = map.data.spawns;
  map.data.spawns = [{ id: "npc_test_10_10", type: "npc", npcId: "gaunter", name: "Teste", tileX: 10, tileY: 10, x: 10, y: 10 }];
  await mm.loadNpcsFromDB();
  const npc = mm.npcs.get("gaunter") || mm.npcs.get("npc_test_10_10");
  assert.ok(npc, "NPC posicionado em (10,10) deve ser carregado");
  assert.equal(npc.x, expectedPx);
  assert.equal(npc.y, expectedPx);
  assert.deepEqual(mm.worldToTile("pomarbranco", npc.x, npc.y), { tileX: 10, tileY: 10 });
  map.data.spawns = origSpawns;
});

test("Item 2: Caminhada continua e sliding em parede sem rubberband de volta ao spawn", () => {
  const fakeMap = {
    id: "test_slide",
    width: 1024,
    height: 768,
    mapScale: 1.0,
    spawnX: 64,
    spawnY: 64,
    collisionGridWidth: 32,
    collisionGridHeight: 24,
    collisionGrid: new Array(32 * 24).fill(0),
    safeZones: []
  };
  // Parede vertical na coluna de tile x = 10 (pixels 320..351)
  for (let ty = 0; ty < 24; ty++) {
    fakeMap.collisionGrid[ty * 32 + 10] = 1;
  }

  const mm = new MapManager({ monsters: new Map(), players: new Map() });
  mm.maps.set("test_slide", fakeMap);

  const player = new Player({
    id: "p_slide",
    socketId: "s_slide",
    userId: "u_slide",
    name: "Geralt",
    heroId: "geralt",
    x: 200,
    y: 200,
    mapId: "test_slide",
    hp: 100,
    energy: 100,
    level: 1,
    gameEngine: { mapManager: mm }
  });
  player.resetMovementBudget();

  // Caminha 10 passos livres ate encostar na parede (x = 310)
  for (let i = 0; i < 10; i++) {
    player.moveBudget = 300;
    const r = player.validateAndMove(player.x + 11, player.y);
    assert.equal(r.valid, true);
  }
  assert.equal(player.x, 310);

  // Diagonal contra a parede (tenta ir para x=330 bloqueado, y=230 livre) -> deve deslizar no eixo Y!
  player.moveBudget = 300;
  const slideRes = player.validateAndMove(330, 230);
  assert.equal(slideRes.valid, true, "Deslizar diagonalmente em parede deve ser aceito no eixo livre");
  assert.ok(player.y > 220, "Jogador deve ter avancado no eixo Y livre");
  assert.ok(player.x < 320, "Jogador nao deve atravessar a parede no eixo X");
  assert.notEqual(player.x, fakeMap.spawnX, "Jogador NUNCA deve voltar ao spawn");

  // Movimento frontal puro contra a parede -> bloqueia mantendo posicao adjacente (nunca spawn)
  const prevX = player.x;
  const prevY = player.y;
  player.moveBudget = 300;
  const blockRes = player.validateAndMove(340, prevY);
  assert.equal(blockRes.valid, false);
  assert.equal(blockRes.collision, true);
  assert.equal(player.x, prevX);
  assert.equal(player.y, prevY);
});

test("Item 3: Safe Zone bloqueia entrada de monstros, remove aggro -> RETURNING e zera dano", () => {
  const fakeIo = { to: () => ({ emit: () => {} }), emit: () => {} };
  const engine = new GameEngine(fakeIo);
  const mm = engine.mapManager;

  const mapScale = 1.35;
  const safeMap = {
    id: "test_safe",
    width: Math.round(1376 * mapScale),
    height: Math.round(768 * mapScale),
    nativeWidth: 1376,
    nativeHeight: 768,
    mapScale,
    spawnX: 350,
    spawnY: 350,
    collisionGridWidth: Math.ceil((1376 * mapScale) / 32),
    collisionGridHeight: Math.ceil((768 * mapScale) / 32),
    collisionGrid: new Array(Math.ceil((1376 * mapScale) / 32) * Math.ceil((768 * mapScale) / 32)).fill(0),
    safeZones: [{ id: "sz_1", name: "Vila Segura", x: 200 * mapScale, y: 200 * mapScale, width: 300 * mapScale, height: 300 * mapScale }]
  };
  mm.maps.set("test_safe", safeMap);

  // Ponto dentro e fora da Safe Zone
  assert.equal(mm.isInSafeZone("test_safe", 350, 350), true);
  assert.equal(mm.isInSafeZone("test_safe", 900, 350), false);

  const player = new Player({
    id: "p_safe",
    socketId: "s_safe",
    userId: "u_safe",
    name: "Ciri",
    heroId: "ciri",
    x: 350,
    y: 350,
    mapId: "test_safe",
    hp: 200,
    energy: 100,
    level: 5,
    gameEngine: engine
  });
  player.spawnProtectionUntil = 0;
  engine.players.set("s_safe", player);

  const monster = new Monster("mon_sz_1", "drowner", 800, 350, "test_safe", {
    id: "drowner",
    name: "Afogador",
    max_hp: 100,
    attack_power: 40,
    defense: 5,
    move_speed: 80,
    aggro_radius: 300,
    attack_range: 60,
    behavior: "aggressive"
  }, mm);

  // 1. Monstro nao pode entrar na Safe Zone
  assert.equal(monster.isPositionBlocked(350, 350), true);
  assert.equal(monster.isPositionBlocked(800, 350), false);

  // 2. Se estava perseguindo o jogador longe do spawn e este entrou na Safe Zone, perde aggro e entra em RETURNING
  monster.x = 700;
  monster.spawnX = 950;
  monster.state = "CHASE";
  monster.targetPlayerId = player.id;
  monster.update(50, engine.players, () => {});
  assert.equal(monster.targetPlayerId, null, "Monstro deve soltar aggro imediatamente ao jogador entrar na Safe Zone");
  assert.equal(monster.state, "RETURNING", "Monstro deve entrar em estado RETURNING");

  // 3. Dano de monstro em jogador dentro da Safe Zone deve ser bloqueado (HP intacto)
  const hpBefore = player.hp;
  engine.handleMonsterAttack(monster, player);
  assert.equal(player.hp, hpBefore, "Jogador dentro da Safe Zone nao pode sofrer dano de monstros");
  engine.stop();
});

test("Item 4: Todos os mapas no banco estao limpos de spawns/events preservando imagens HD e colisoes", async () => {
  const rs = await db.execute("SELECT id, draft_data, published_data FROM maps");
  assert.ok(rs.rows.length >= 3, "Devem existir pelo menos 3 mapas no banco");
  for (const row of rs.rows) {
    const draft = JSON.parse(row.draft_data || "{}");
    const pub = JSON.parse(row.published_data || "{}");
    assert.equal((draft.spawns || []).length, 0, `${row.id} draft_data.spawns deve estar vazio`);
    assert.equal((draft.events || []).length, 0, `${row.id} draft_data.events deve estar vazio`);
    assert.equal((pub.spawns || []).length, 0, `${row.id} published_data.spawns deve estar vazio`);
    assert.equal((pub.events || []).length, 0, `${row.id} published_data.events deve estar vazio`);
    assert.ok(pub.bgImage && pub.bgImage.length > 0, `${row.id} deve preservar imagem HD (bgImage)`);
    assert.ok((pub.collisions || []).length > 0, `${row.id} deve preservar retangulos de colisao`);
  }
});
