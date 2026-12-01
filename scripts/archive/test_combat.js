import { db } from "../src/db/client.js";

async function run() {
  const legacy = await db.execute("SELECT id FROM skills WHERE id LIKE '%_q' OR id LIKE '%_w' OR id LIKE '%_e' OR id LIKE '%_r' OR id LIKE '%_space'");
  console.log(`Legacy skills found: ${legacy.rows.length}`);
  console.log(legacy.rows.map(r => r.id));

  await db.execute("DELETE FROM skills WHERE id LIKE '%_q' OR id LIKE '%_w' OR id LIKE '%_e' OR id LIKE '%_r' OR id LIKE '%_space'");
  
  const remaining = await db.execute("SELECT count(*) as count FROM skills");
  console.log(`Remaining skills in DB: ${remaining.rows[0].count}`);
  process.exit(0);
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
