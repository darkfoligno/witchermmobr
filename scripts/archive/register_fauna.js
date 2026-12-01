import { db } from "../src/db/client.js";

async function registerAnimalsAndRato() {
  await db.execute("PRAGMA foreign_keys = OFF;");

  // Migrate loot_tables from m_243266 to rato
  await db.execute("UPDATE loot_tables SET monster_id = 'rato' WHERE monster_id = 'm_243266'");
  await db.execute("DELETE FROM monsters WHERE id = 'm_243266'");

  const faunaList = [
    {
      id: 'rato',
      code: 'rato',
      name: 'Rato',
      type: 'beast',
      max_hp: 25,
      attack_power: 4,
      defense: 2,
      move_speed: 60,
      aggro_radius: 90,
      attack_range: 28,
      attack_cooldown_ms: 1800,
      exp_reward: 15,
      sprite_key: 'rato',
      behavior: 'aggressive',
      frame_w: 32,
      frame_h: 32,
      scale: 0.85,
      is_boss: 0,
      respawn_sec: 20,
      level: 1
    },
    {
      id: 'vaca',
      code: 'vaca',
      name: 'Vaca',
      type: 'beast',
      max_hp: 120,
      attack_power: 0,
      defense: 5,
      move_speed: 35,
      aggro_radius: 0,
      attack_range: 0,
      attack_cooldown_ms: 3000,
      exp_reward: 10,
      sprite_key: 'vaca',
      behavior: 'passive',
      frame_w: 40,
      frame_h: 40,
      scale: 1.0,
      is_boss: 0,
      respawn_sec: 30,
      level: 1
    },
    {
      id: 'porco',
      code: 'porco',
      name: 'Porco',
      type: 'beast',
      max_hp: 60,
      attack_power: 0,
      defense: 3,
      move_speed: 40,
      aggro_radius: 0,
      attack_range: 0,
      attack_cooldown_ms: 3000,
      exp_reward: 10,
      sprite_key: 'porco',
      behavior: 'passive',
      frame_w: 32,
      frame_h: 32,
      scale: 1.0,
      is_boss: 0,
      respawn_sec: 25,
      level: 1
    },
    {
      id: 'ovelha',
      code: 'ovelha',
      name: 'Ovelha',
      type: 'beast',
      max_hp: 45,
      attack_power: 0,
      defense: 2,
      move_speed: 40,
      aggro_radius: 0,
      attack_range: 0,
      attack_cooldown_ms: 3000,
      exp_reward: 10,
      sprite_key: 'ovelha',
      behavior: 'passive',
      frame_w: 32,
      frame_h: 32,
      scale: 1.0,
      is_boss: 0,
      respawn_sec: 25,
      level: 1
    },
    {
      id: 'galinha',
      code: 'galinha',
      name: 'Galinha',
      type: 'beast',
      max_hp: 20,
      attack_power: 0,
      defense: 1,
      move_speed: 45,
      aggro_radius: 0,
      attack_range: 0,
      attack_cooldown_ms: 3000,
      exp_reward: 5,
      sprite_key: 'galinha',
      behavior: 'passive',
      frame_w: 32,
      frame_h: 32,
      scale: 0.85,
      is_boss: 0,
      respawn_sec: 20,
      level: 1
    },
    {
      id: 'gato',
      code: 'gato',
      name: 'Gato',
      type: 'beast',
      max_hp: 25,
      attack_power: 0,
      defense: 2,
      move_speed: 55,
      aggro_radius: 0,
      attack_range: 0,
      attack_cooldown_ms: 3000,
      exp_reward: 5,
      sprite_key: 'gato',
      behavior: 'passive',
      frame_w: 32,
      frame_h: 32,
      scale: 0.85,
      is_boss: 0,
      respawn_sec: 20,
      level: 1
    },
    {
      id: 'cachorro',
      code: 'cachorro',
      name: 'Cachorro',
      type: 'beast',
      max_hp: 60,
      attack_power: 5,
      defense: 3,
      move_speed: 55,
      aggro_radius: 50,
      attack_range: 30,
      attack_cooldown_ms: 2000,
      exp_reward: 15,
      sprite_key: 'cachorro',
      behavior: 'neutral',
      frame_w: 32,
      frame_h: 32,
      scale: 1.0,
      is_boss: 0,
      respawn_sec: 25,
      level: 2
    }
  ];

  for (const f of faunaList) {
    await db.execute({
      sql: `INSERT INTO monsters (id, code, name, type, max_hp, attack_power, defense, move_speed, aggro_radius, attack_range, attack_cooldown_ms, exp_reward, sprite_key, behavior, frame_w, frame_h, scale, is_boss, respawn_sec, level)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              code = excluded.code,
              name = excluded.name,
              type = excluded.type,
              max_hp = excluded.max_hp,
              attack_power = excluded.attack_power,
              defense = excluded.defense,
              move_speed = excluded.move_speed,
              aggro_radius = excluded.aggro_radius,
              attack_range = excluded.attack_range,
              attack_cooldown_ms = excluded.attack_cooldown_ms,
              exp_reward = excluded.exp_reward,
              sprite_key = excluded.sprite_key,
              behavior = excluded.behavior,
              frame_w = excluded.frame_w,
              frame_h = excluded.frame_h,
              scale = excluded.scale,
              is_boss = excluded.is_boss,
              respawn_sec = excluded.respawn_sec,
              level = excluded.level`,
      args: [
        f.id, f.code, f.name, f.type, f.max_hp, f.attack_power, f.defense, f.move_speed,
        f.aggro_radius, f.attack_range, f.attack_cooldown_ms, f.exp_reward, f.sprite_key,
        f.behavior, f.frame_w, f.frame_h, f.scale, f.is_boss, f.respawn_sec, f.level
      ]
    });
  }

  await db.execute("PRAGMA foreign_keys = ON;");

  const rows = await db.execute('SELECT id, name, sprite_key, level, behavior FROM monsters ORDER BY level ASC');
  console.log('Monsters & Fauna in DB:');
  console.table(rows.rows);
}

registerAnimalsAndRato();
