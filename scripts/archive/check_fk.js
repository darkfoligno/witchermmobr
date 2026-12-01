import { db } from "../src/db/client.js";
async function test() {
  const s = await db.execute("SELECT * FROM spawns WHERE monster_id = 'm_243266'");
  console.log('spawns referencing m_243266:', s.rows);
  const l = await db.execute("SELECT * FROM loot_tables WHERE monster_id = 'm_243266'");
  console.log('loot referencing m_243266:', l.rows);
}
test();
