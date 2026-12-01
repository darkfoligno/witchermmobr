import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { db } from "../src/db/client.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");
const animDir = path.join(rootDir, "public", "assets", "animations");

function getPngDimensions(filePath) {
  try {
    const fd = fs.openSync(filePath, "r");
    const buf = Buffer.alloc(24);
    fs.readSync(fd, buf, 0, 24, 0);
    fs.closeSync(fd);
    if (buf.toString("ascii", 12, 16) === "IHDR") {
      return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
    }
  } catch (e) {
    return null;
  }
  return null;
}

async function main() {
  const files = fs.readdirSync(animDir).filter(f => f.toLowerCase().endsWith(".png"));
  console.log(`Found ${files.length} PNG animation files in ${animDir}`);

  // Fetch current DB animations
  const cur = await db.execute("SELECT id FROM animations");
  const existingIds = new Set(cur.rows.map(r => r.id));

  let inserted = 0;
  let updated = 0;

  for (const f of files) {
    const fullPath = path.join(animDir, f);
    const dims = getPngDimensions(fullPath);
    if (!dims) continue;

    const baseName = f.replace(/\.png$/i, "");
    const animId = `anim_${baseName}`;
    const sheetUrl = `/assets/animations/${f}`;

    let cellW = 192;
    let cellH = 192;
    let cols = 5;
    let scale = 1.0;
    let fps = 16;
    let weaponStyle = "none";

    if (dims.width === 960) {
      cellW = 192;
      cellH = 192;
      cols = 5;
    } else if (dims.width === 480) {
      cellW = 96;
      cellH = 96;
      cols = 5;
    } else if (dims.height === 64) {
      cellW = 64;
      cellH = 64;
      cols = Math.floor(dims.width / 64);
    } else if (dims.height === 128) {
      cellW = 128;
      cellH = 128;
      cols = Math.floor(dims.width / 128);
    } else {
      cols = Math.max(1, Math.floor(dims.width / 192));
      cellW = Math.floor(dims.width / cols);
      cellH = cellW;
    }

    const rows = Math.max(1, Math.floor(dims.height / cellH));
    const frameCount = cols * rows;

    if (baseName.includes("60FPS")) {
      fps = 30;
    } else if (baseName.includes("30FPS")) {
      fps = 20;
    }

    if (existingIds.has(animId)) {
      await db.execute({
        sql: `UPDATE animations SET 
                name = ?, sheet_url = ?, cell_w = ?, cell_h = ?, columns = ?, 
                frame_count = ?, fps = ?, weapon_style = COALESCE(weapon_style, 'none')
              WHERE id = ?`,
        args: [baseName, sheetUrl, cellW, cellH, cols, frameCount, fps, animId]
      });
      updated++;
    } else {
      await db.execute({
        sql: `INSERT INTO animations (
                id, name, sheet_url, cell_w, cell_h, columns, frame_count, fps, 
                blend, anchor, procedural, tint, scale, range_px, origin, offset_x, offset_y, 
                weapon_style, rotation, auto_rotate_to_target
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'normal', 'target', '', '#ffffff', ?, 160, 'target', 0, 0, ?, 0, 0)`,
        args: [animId, baseName, sheetUrl, cellW, cellH, cols, frameCount, fps, scale, weaponStyle]
      });
      inserted++;
    }
  }

  // Remove stale animation IDs whose files don't exist anymore
  const activeIds = new Set(files.map(f => `anim_${f.replace(/\.png$/i, "")}`));
  let deleted = 0;
  for (const oldId of existingIds) {
    if (!activeIds.has(oldId)) {
      await db.execute({ sql: "DELETE FROM animations WHERE id = ?", args: [oldId] });
      deleted++;
    }
  }

  console.log(`Sync complete! Inserted: ${inserted}, Updated: ${updated}, Stale deleted: ${deleted}`);
  process.exit(0);
}

main().catch(err => {
  console.error("Error in sync:", err);
  process.exit(1);
});
