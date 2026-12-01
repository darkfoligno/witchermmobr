import { db } from "../src/db/client.js";

async function fixIlhaTarrafa() {
  const res = await db.execute({ sql: "SELECT * FROM maps WHERE id = 'ilhatarrafa'" });
  if (res.rows.length === 0) {
    console.error("Ilha Tarrafa not found!");
    return;
  }

  const row = res.rows[0];
  let data = JSON.parse(row.published_data || row.draft_data || "{}");

  const existingEvents = data.events || [];
  const realEvents = [];
  const newSpawns = data.spawns || [];

  for (const ev of existingEvents) {
    let isMonster = false;
    let monsterId = null;

    if (ev.name?.startsWith("EV_Inimigo_")) {
      isMonster = true;
      monsterId = ev.name.replace("EV_Inimigo_", "").toLowerCase();
    } else if (ev.pages) {
      for (const page of ev.pages) {
        if (page.commands) {
          for (const cmd of page.commands) {
            if (cmd.code === "MMO_SPAWN_MONSTER") {
              isMonster = true;
              monsterId = cmd.monsterId?.toLowerCase() || monsterId;
            }
          }
        }
      }
    }

    if (isMonster && monsterId) {
      newSpawns.push({
        id: `spawn_${monsterId}_${ev.x}_${ev.y}`,
        monsterId: monsterId,
        x: ev.x,
        y: ev.y,
        count: 1,
        radius: 2,
        respawnTime: monsterId === "damadapeste" ? 60 : 25
      });
    } else {
      realEvents.push(ev);
    }
  }

  data.events = realEvents;
  data.spawns = newSpawns;
  data.width = 43;
  data.height = 24;
  data.map_scale = 1.35;

  const jsonStr = JSON.stringify(data);

  await db.execute({
    sql: "UPDATE maps SET width = 1376, height = 768, map_scale = 1.35, spawn_x = 680, spawn_y = 420, published_data = ?, draft_data = ? WHERE id = 'ilhatarrafa'",
    args: [jsonStr, jsonStr]
  });

  console.log(`[IlhaTarrafa] Migrated! Converted ${existingEvents.length - realEvents.length} events into spawns.`);
  console.log(`[IlhaTarrafa] Total spawns now: ${newSpawns.length}, real events: ${realEvents.length}`);
}

fixIlhaTarrafa();
