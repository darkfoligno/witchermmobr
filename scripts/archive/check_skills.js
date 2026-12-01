import { db } from "../src/db/client.js";

async function main() {
  const res = await db.execute("SELECT id, name, effect_type, range, damage_multiplier, formula FROM skills WHERE id LIKE '%lambert%' OR id LIKE '%arrow%' OR id LIKE '%ranged%' OR id LIKE '%tiro%' OR id LIKE '%besta%'");
  console.log(res.rows);
  process.exit(0);
}
main();
