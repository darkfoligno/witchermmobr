import { db } from "../src/db/client.js";

async function main() {
  const r = await db.execute("SELECT name FROM sqlite_master WHERE type='table'");
  console.log("Tables in database:", r.rows.map(x => x.name));
  
  if (r.rows.some(x => x.name === "animations")) {
    const animCols = await db.execute("PRAGMA table_info(animations)");
    console.log("animations columns:", animCols.rows.map(c => c.name));
    const animCount = await db.execute("SELECT COUNT(*) as count FROM animations");
    console.log("animations count:", animCount.rows[0].count);
  } else {
    console.log("animations table does NOT exist yet.");
  }
  process.exit(0);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
