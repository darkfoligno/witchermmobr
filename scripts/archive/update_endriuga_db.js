import { db } from "../src/db/client.js";

async function run() {
  await db.execute("UPDATE monsters SET name = 'Endriúga', sprite_key = 'endriuga' WHERE code = 'afogador' OR id = 'm_drowner'");
  await db.execute(`
    INSERT OR REPLACE INTO monsters 
    (id, code, name, type, max_hp, attack_power, defense, move_speed, aggro_radius, attack_range, attack_cooldown_ms, exp_reward, sprite_key, behavior, frame_w, frame_h, scale, is_boss) 
    VALUES ('m_endriuga', 'endriuga', 'Endriúga', 'insectoid', 280, 24, 12, 70, 180, 38, 1200, 65, 'endriuga', 'passive', 32, 48, 1.0, 0)
  `);
  console.log("Database monsters updated to Endriúga!");
  process.exit(0);
}

run().catch(console.error);
