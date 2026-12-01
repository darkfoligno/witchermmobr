import { db } from "../src/db/client.js";

async function main() {
  const pragma = await db.execute("PRAGMA table_info(animations)");
  const existingCols = pragma.rows.map(r => r.name);
  console.log("Existing columns:", existingCols);

  const neededCols = [
    { name: "scale", type: "REAL DEFAULT 1.0" },
    { name: "range_px", type: "INTEGER DEFAULT 160" },
    { name: "origin", type: "TEXT DEFAULT 'target'" },
    { name: "offset_x", type: "INTEGER DEFAULT 0" },
    { name: "offset_y", type: "INTEGER DEFAULT 0" },
    { name: "weapon_style", type: "TEXT DEFAULT 'none'" },
    { name: "rotation", type: "REAL DEFAULT 0" },
    { name: "auto_rotate_to_target", type: "INTEGER DEFAULT 0" }
  ];

  for (const col of neededCols) {
    if (!existingCols.includes(col.name)) {
      console.log(`Adding column ${col.name}...`);
      await db.execute(`ALTER TABLE animations ADD COLUMN ${col.name} ${col.type}`);
    }
  }

  console.log("Migration complete!");
  process.exit(0);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
