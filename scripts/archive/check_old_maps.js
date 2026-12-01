import { db } from "../src/db/client.js";

async function main() {
  const p1 = await db.execute("SELECT COUNT(*) as c FROM spawns WHERE map_id IN ('map_parallax_751277', 'map_parallax_751753')");
  const p2 = await db.execute("SELECT COUNT(*) as c FROM npcs WHERE map_id IN ('map_parallax_751277', 'map_parallax_751753')");
  const p3 = await db.execute("SELECT COUNT(*) as c FROM characters WHERE map_id IN ('map_parallax_751277', 'map_parallax_751753')");
  console.log("spawns:", p1.rows, "npcs:", p2.rows, "characters:", p3.rows);
  process.exit(0);
}
main();
