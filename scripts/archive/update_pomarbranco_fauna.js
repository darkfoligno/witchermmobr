import { db } from "../src/db/client.js";

async function updatePomarBrancoAnimals() {
  const res = await db.execute({ sql: "SELECT published_data FROM maps WHERE id = 'pomarbranco'" });
  const data = JSON.parse(res.rows[0].published_data);

  const updatedSpawns = [];
  for (const sp of data.spawns || []) {
    if (sp.npcId === "vaca_pomar") {
      updatedSpawns.push({
        id: "spawn_vaca_pomar",
        monsterId: "vaca",
        x: Math.round(sp.x / 32),
        y: Math.round(sp.y / 32),
        count: 1,
        radius: 2,
        respawnTime: 30
      });
    } else if (sp.npcId === "porco_pomar") {
      updatedSpawns.push({
        id: "spawn_porco_pomar",
        monsterId: "porco",
        x: Math.round(sp.x / 32),
        y: Math.round(sp.y / 32),
        count: 1,
        radius: 2,
        respawnTime: 25
      });
    } else if (sp.npcId === "galinha_pomar") {
      updatedSpawns.push({
        id: "spawn_galinha_pomar",
        monsterId: "galinha",
        x: Math.round(sp.x / 32),
        y: Math.round(sp.y / 32),
        count: 2,
        radius: 2,
        respawnTime: 20
      });
    } else if (sp.npcId === "gato_tomira") {
      updatedSpawns.push({
        id: "spawn_gato_pomar",
        monsterId: "gato",
        x: Math.round(sp.x / 32),
        y: Math.round(sp.y / 32),
        count: 1,
        radius: 2,
        respawnTime: 20
      });
    } else if (sp.monsterId) {
      updatedSpawns.push({
        ...sp,
        x: sp.x > 100 ? Math.round(sp.x / 32) : sp.x,
        y: sp.y > 100 ? Math.round(sp.y / 32) : sp.y,
        radius: 3,
        respawnTime: sp.respawnSeconds || 30
      });
    } else {
      updatedSpawns.push(sp);
    }
  }

  // Add 1 sheep spawn in pasture
  updatedSpawns.push({
    id: "spawn_ovelha_pomar",
    monsterId: "ovelha",
    x: 23,
    y: 16,
    count: 2,
    radius: 2,
    respawnTime: 25
  });

  data.spawns = updatedSpawns;
  const jsonStr = JSON.stringify(data);

  await db.execute({
    sql: "UPDATE maps SET published_data = ?, draft_data = ? WHERE id = 'pomarbranco'",
    args: [jsonStr, jsonStr]
  });

  console.log("Updated Pomar Branco spawns with roaming fauna!");
}

updatePomarBrancoAnimals();
