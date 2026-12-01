import { db } from "../src/db/client.js";

export async function runMigrations() {
  console.log("[Migration] Iniciando verificação e aplicação de tabelas...");

  const tableQueries = [
    // 1. users
    `CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      email TEXT UNIQUE,
      is_admin INTEGER DEFAULT 0,
      is_banned INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      last_login DATETIME
    )`,

    // 2. hero_classes
    `CREATE TABLE IF NOT EXISTS hero_classes (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      title TEXT NOT NULL,
      archetype TEXT NOT NULL,
      base_hp INTEGER NOT NULL,
      base_energy INTEGER NOT NULL,
      base_attack INTEGER NOT NULL,
      base_defense INTEGER NOT NULL,
      base_speed INTEGER NOT NULL,
      sprite_key TEXT NOT NULL,
      description TEXT NOT NULL,
      portrait_url TEXT,
      sprite_url TEXT,
      hp_per_level INTEGER DEFAULT 35,
      energy_per_level INTEGER DEFAULT 15,
      attack_per_level INTEGER DEFAULT 4,
      defense_per_level INTEGER DEFAULT 2
    )`,

    // 3. characters
    `CREATE TABLE IF NOT EXISTS characters (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      hero_id TEXT NOT NULL,
      name TEXT NOT NULL,
      level INTEGER DEFAULT 1,
      experience INTEGER DEFAULT 0,
      current_hp INTEGER NOT NULL,
      max_hp INTEGER NOT NULL,
      current_energy INTEGER NOT NULL,
      max_energy INTEGER NOT NULL,
      pos_x REAL DEFAULT 500.0,
      pos_y REAL DEFAULT 450.0,
      map_id TEXT DEFAULT 'pomar_branco',
      is_online INTEGER DEFAULT 0,
      gold INTEGER DEFAULT 50,
      flags TEXT DEFAULT '{}',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (hero_id) REFERENCES hero_classes(id)
    )`,

    // 4. skills
    `CREATE TABLE IF NOT EXISTS skills (
      id TEXT PRIMARY KEY,
      hero_id TEXT NOT NULL,
      key_slot TEXT NOT NULL,
      slot INTEGER DEFAULT 1,
      hotkey TEXT DEFAULT '1',
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      energy_cost INTEGER DEFAULT 0,
      cooldown_ms INTEGER NOT NULL,
      range INTEGER DEFAULT 100,
      radius INTEGER DEFAULT 0,
      damage_multiplier REAL DEFAULT 1.0,
      effect_type TEXT DEFAULT 'damage',
      target_mode TEXT DEFAULT 'nearest',
      cast_anim TEXT DEFAULT 'lunge',
      animation_id TEXT DEFAULT 'anim_slash',
      buff_key TEXT,
      crit_bonus REAL DEFAULT 0.0,
      duration_ms INTEGER DEFAULT 0,
      icon_url TEXT,
      FOREIGN KEY (hero_id) REFERENCES hero_classes(id)
    )`,

    // 5. maps
    `CREATE TABLE IF NOT EXISTS maps (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      width INTEGER NOT NULL DEFAULT 2000,
      height INTEGER NOT NULL DEFAULT 1600,
      spawn_x REAL NOT NULL DEFAULT 500,
      spawn_y REAL NOT NULL DEFAULT 450,
      ambient_theme TEXT DEFAULT 'forest',
      draft_data TEXT,
      published_data TEXT,
      version INTEGER DEFAULT 1,
      is_test_only INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`,

    // 6. map_versions
    `CREATE TABLE IF NOT EXISTS map_versions (
      id TEXT PRIMARY KEY,
      map_id TEXT NOT NULL,
      version INTEGER NOT NULL,
      data TEXT NOT NULL,
      created_by TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`,

    // 7. monsters
    `CREATE TABLE IF NOT EXISTS monsters (
      id TEXT PRIMARY KEY,
      code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      max_hp INTEGER NOT NULL,
      attack_power INTEGER NOT NULL,
      defense INTEGER NOT NULL,
      move_speed INTEGER NOT NULL,
      aggro_radius INTEGER NOT NULL,
      attack_range INTEGER NOT NULL DEFAULT 35,
      attack_cooldown_ms INTEGER NOT NULL DEFAULT 1400,
      exp_reward INTEGER NOT NULL DEFAULT 25,
      sprite_key TEXT NOT NULL,
      behavior TEXT DEFAULT 'passive',
      frame_w INTEGER DEFAULT 32,
      frame_h INTEGER DEFAULT 48,
      scale REAL DEFAULT 1.0,
      is_boss INTEGER DEFAULT 0,
      icon_url TEXT,
      respawn_sec INTEGER DEFAULT 12,
      level INTEGER DEFAULT 1
    )`,

    // 8. spawns
    `CREATE TABLE IF NOT EXISTS spawns (
      id TEXT PRIMARY KEY,
      map_id TEXT NOT NULL,
      monster_id TEXT NOT NULL,
      spawn_x REAL NOT NULL,
      spawn_y REAL NOT NULL,
      radius REAL DEFAULT 80.0,
      respawn_time_sec INTEGER DEFAULT 12,
      max_count INTEGER DEFAULT 1,
      FOREIGN KEY (map_id) REFERENCES maps(id),
      FOREIGN KEY (monster_id) REFERENCES monsters(id)
    )`,

    // 9. items
    `CREATE TABLE IF NOT EXISTS items (
      id TEXT PRIMARY KEY,
      code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      description TEXT,
      value INTEGER DEFAULT 1,
      stat_bonus TEXT,
      icon TEXT,
      rarity TEXT DEFAULT 'comum',
      equip_slot TEXT,
      use_effect TEXT,
      max_stack INTEGER DEFAULT 20,
      tradeable INTEGER DEFAULT 1,
      icon_url TEXT
    )`,

    // 10. loot_tables
    `CREATE TABLE IF NOT EXISTS loot_tables (
      id TEXT PRIMARY KEY,
      monster_id TEXT NOT NULL,
      item_id TEXT NOT NULL,
      drop_chance_percent REAL NOT NULL,
      min_quantity INTEGER DEFAULT 1,
      max_quantity INTEGER DEFAULT 1,
      FOREIGN KEY (monster_id) REFERENCES monsters(id),
      FOREIGN KEY (item_id) REFERENCES items(id)
    )`,

    // 11. inventory
    `CREATE TABLE IF NOT EXISTS inventory (
      id TEXT PRIMARY KEY,
      character_id TEXT NOT NULL,
      item_id TEXT NOT NULL,
      slot_index INTEGER NOT NULL,
      quantity INTEGER DEFAULT 1,
      equipped INTEGER DEFAULT 0,
      FOREIGN KEY (character_id) REFERENCES characters(id) ON DELETE CASCADE,
      FOREIGN KEY (item_id) REFERENCES items(id)
    )`,

    // 12. security_logs
    `CREATE TABLE IF NOT EXISTS security_logs (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      character_id TEXT,
      event_type TEXT NOT NULL,
      details TEXT,
      ip_address TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`,

    // 13. animations
    `CREATE TABLE IF NOT EXISTS animations (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      sheet_url TEXT NOT NULL,
      cell_w INTEGER DEFAULT 96,
      cell_h INTEGER DEFAULT 96,
      columns INTEGER DEFAULT 5,
      frame_count INTEGER DEFAULT 10,
      fps INTEGER DEFAULT 18,
      blend TEXT DEFAULT 'normal',
      anchor TEXT DEFAULT 'target',
      procedural TEXT,
      tint TEXT DEFAULT '#ffffff'
    )`,

    // 14. assets
    `CREATE TABLE IF NOT EXISTS assets (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      mime TEXT NOT NULL,
      data TEXT NOT NULL,
      size INTEGER NOT NULL,
      width INTEGER,
      height INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`,

    // 15. tilesets
    `CREATE TABLE IF NOT EXISTS tilesets (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      image_url TEXT NOT NULL,
      columns INTEGER DEFAULT 8,
      tile_size INTEGER DEFAULT 32,
      passability TEXT,
      overhead TEXT,
      names TEXT
    )`,

    // 16. world_bosses
    `CREATE TABLE IF NOT EXISTS world_bosses (
      id TEXT PRIMARY KEY,
      monster_id TEXT NOT NULL,
      map_id TEXT NOT NULL,
      x REAL NOT NULL,
      y REAL NOT NULL,
      interval_min INTEGER DEFAULT 60,
      duration_min INTEGER DEFAULT 20,
      announce_text TEXT,
      reward_gold INTEGER DEFAULT 500,
      reward_item_id TEXT,
      enabled INTEGER DEFAULT 1,
      last_spawn_at DATETIME
    )`,

    // 17. game_events
    `CREATE TABLE IF NOT EXISTS game_events (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      multiplier REAL DEFAULT 1.5,
      starts_at DATETIME,
      ends_at DATETIME,
      message TEXT,
      enabled INTEGER DEFAULT 1
    )`,

    // 18. patch_notes
    `CREATE TABLE IF NOT EXISTS patch_notes (
      id TEXT PRIMARY KEY,
      version TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      published INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`,

    // 19. friends
    `CREATE TABLE IF NOT EXISTS friends (
      id TEXT PRIMARY KEY,
      character_id TEXT NOT NULL,
      friend_id TEXT NOT NULL,
      status TEXT DEFAULT 'pending',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`,

    // 20. mail
    `CREATE TABLE IF NOT EXISTS mail (
      id TEXT PRIMARY KEY,
      to_character_id TEXT NOT NULL,
      from_name TEXT NOT NULL,
      subject TEXT NOT NULL,
      body TEXT NOT NULL,
      gold INTEGER DEFAULT 0,
      items TEXT DEFAULT '[]',
      read INTEGER DEFAULT 0,
      claimed INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      expires_at DATETIME
    )`,

    // 21. market_listings
    `CREATE TABLE IF NOT EXISTS market_listings (
      id TEXT PRIMARY KEY,
      seller_character_id TEXT NOT NULL,
      seller_name TEXT NOT NULL,
      item_id TEXT NOT NULL,
      qty INTEGER DEFAULT 1,
      min_price INTEGER NOT NULL,
      buyout_price INTEGER,
      current_bid INTEGER DEFAULT 0,
      bidder_character_id TEXT,
      duration_h INTEGER DEFAULT 24,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      ends_at DATETIME NOT NULL,
      status TEXT DEFAULT 'active'
    )`,

    // 22. audit_transactions
    `CREATE TABLE IF NOT EXISTS audit_transactions (
      id TEXT PRIMARY KEY,
      character_id TEXT,
      user_id TEXT,
      type TEXT NOT NULL,
      gold_delta INTEGER DEFAULT 0,
      item_id TEXT,
      qty_delta INTEGER DEFAULT 0,
      balance_after INTEGER DEFAULT 0,
      ref TEXT,
      ip TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`,

    // 23. admin_audit_log
    `CREATE TABLE IF NOT EXISTS admin_audit_log (
      id TEXT PRIMARY KEY,
      admin_user_id TEXT,
      action TEXT NOT NULL,
      target TEXT,
      details TEXT,
      ip TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`,

    // 24. game_settings
    `CREATE TABLE IF NOT EXISTS game_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    )`
  ];

  for (const q of tableQueries) {
    try {
      await db.execute(q);
    } catch (err) {
      console.warn(`[Migration] Aviso ao criar tabela: ${err.message}`);
    }
  }

  // Colunas adicionais em tabelas pré-existentes (para idempotência)
  const alterColumns = [
    { table: "hero_classes", col: "portrait_url", def: "TEXT" },
    { table: "hero_classes", col: "sprite_url", def: "TEXT" },
    { table: "hero_classes", col: "hp_per_level", def: "INTEGER DEFAULT 35" },
    { table: "hero_classes", col: "energy_per_level", def: "INTEGER DEFAULT 15" },
    { table: "hero_classes", col: "attack_per_level", def: "INTEGER DEFAULT 4" },
    { table: "hero_classes", col: "defense_per_level", def: "INTEGER DEFAULT 2" },

    { table: "characters", col: "gold", def: "INTEGER DEFAULT 50" },
    { table: "characters", col: "flags", def: "TEXT DEFAULT '{}'" },

    { table: "skills", col: "slot", def: "INTEGER DEFAULT 1" },
    { table: "skills", col: "hotkey", def: "TEXT DEFAULT '1'" },
    { table: "skills", col: "radius", def: "INTEGER DEFAULT 0" },
    { table: "skills", col: "target_mode", def: "TEXT DEFAULT 'nearest'" },
    { table: "skills", col: "cast_anim", def: "TEXT DEFAULT 'lunge'" },
    { table: "skills", col: "animation_id", def: "TEXT DEFAULT 'anim_slash'" },
    { table: "skills", col: "buff_key", def: "TEXT" },
    { table: "skills", col: "crit_bonus", def: "REAL DEFAULT 0.0" },
    { table: "skills", col: "icon_url", def: "TEXT" },

    { table: "maps", col: "draft_data", def: "TEXT" },
    { table: "maps", col: "published_data", def: "TEXT" },
    { table: "maps", col: "version", def: "INTEGER DEFAULT 1" },
    { table: "maps", col: "is_test_only", def: "INTEGER DEFAULT 0" },

    { table: "monsters", col: "behavior", def: "TEXT DEFAULT 'passive'" },
    { table: "monsters", col: "frame_w", def: "INTEGER DEFAULT 32" },
    { table: "monsters", col: "frame_h", def: "INTEGER DEFAULT 48" },
    { table: "monsters", col: "scale", def: "REAL DEFAULT 1.0" },
    { table: "monsters", col: "is_boss", def: "INTEGER DEFAULT 0" },
    { table: "monsters", col: "icon_url", def: "TEXT" },
    { table: "monsters", col: "respawn_sec", def: "INTEGER DEFAULT 12" },
    { table: "monsters", col: "level", def: "INTEGER DEFAULT 1" },

    { table: "items", col: "rarity", def: "TEXT DEFAULT 'comum'" },
    { table: "items", col: "equip_slot", def: "TEXT" },
    { table: "items", col: "use_effect", def: "TEXT" },
    { table: "items", col: "max_stack", def: "INTEGER DEFAULT 20" },
    { table: "items", col: "tradeable", def: "INTEGER DEFAULT 1" },
    { table: "items", col: "icon_url", def: "TEXT" },

    { table: "inventory", col: "equipped", def: "INTEGER DEFAULT 0" }
  ];

  for (const alter of alterColumns) {
    try {
      await db.execute(`ALTER TABLE ${alter.table} ADD COLUMN ${alter.col} ${alter.def}`);
    } catch {
      // Ignora se a coluna já existir
    }
  }

  // Índices
  const indices = [
    `CREATE INDEX IF NOT EXISTS idx_chars_user ON characters(user_id)`,
    `CREATE INDEX IF NOT EXISTS idx_skills_hero ON skills(hero_id)`,
    `CREATE INDEX IF NOT EXISTS idx_spawns_map ON spawns(map_id)`,
    `CREATE INDEX IF NOT EXISTS idx_loot_monster ON loot_tables(monster_id)`,
    `CREATE INDEX IF NOT EXISTS idx_inventory_char ON inventory(character_id)`,
    `CREATE INDEX IF NOT EXISTS idx_security_char ON security_logs(character_id)`,
    `CREATE INDEX IF NOT EXISTS idx_market_status ON market_listings(status, ends_at)`,
    `CREATE INDEX IF NOT EXISTS idx_mail_to ON mail(to_character_id, read)`
  ];

  for (const idx of indices) {
    try {
      await db.execute(idx);
    } catch {
      // Ignora erro
    }
  }

  console.log("[Migration] Migrações de schema concluídas com sucesso.");
}

// Permite executar diretamente: node database/migrate.js
if (process.argv[1]?.endsWith("migrate.js")) {
  runMigrations()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
