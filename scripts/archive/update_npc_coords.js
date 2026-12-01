import { db } from "../src/db/client.js";

async function run() {
  await db.execute("UPDATE npcs SET x = 530, y = 440 WHERE id = 'vernonroche'");
  await db.execute("UPDATE npcs SET x = 390, y = 460 WHERE id = 'ves'");
  await db.execute("UPDATE npcs SET x = 260, y = 440 WHERE id = 'gato_tomira'");
  console.log("NPC coordinates updated in DB.");
  process.exit(0);
}

run();
