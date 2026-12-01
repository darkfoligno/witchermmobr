-- ====================================================================
-- THE WITCHER MMO 2D - SCHEMA SQL TURSO / LIBSQL
-- ====================================================================

-- 1. TABELA DE USUÁRIOS / CONTAS
CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    email TEXT UNIQUE,
    is_admin INTEGER DEFAULT 0,
    is_banned INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    last_login DATETIME
);

-- 2. TABELA DE CLASSES / HERÓIS PREDEFINIDOS (OS 9 HERÓIS DO LORE)
CREATE TABLE IF NOT EXISTS hero_classes (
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
    description TEXT NOT NULL
);

-- 3. TABELA DE PERSONAGENS DO JOGADOR
CREATE TABLE IF NOT EXISTS characters (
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
    pos_x REAL DEFAULT 400.0,
    pos_y REAL DEFAULT 300.0,
    map_id TEXT DEFAULT 'pomar_branco',
    is_online INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (hero_id) REFERENCES hero_classes(id)
);

-- 4. TABELA DE HABILIDADES
CREATE TABLE IF NOT EXISTS skills (
    id TEXT PRIMARY KEY,
    hero_id TEXT NOT NULL,
    key_slot TEXT NOT NULL, -- 'Q', 'W', 'E', 'R', 'SPACE'
    name TEXT NOT NULL,
    description TEXT NOT NULL,
    energy_cost INTEGER DEFAULT 0,
    cooldown_ms INTEGER NOT NULL,
    range INTEGER DEFAULT 100,
    damage_multiplier REAL DEFAULT 1.0,
    effect_type TEXT DEFAULT 'damage', -- 'damage', 'heal', 'shield', 'blink', 'buff', 'debuff', 'meditate'
    duration_ms INTEGER DEFAULT 0,
    icon TEXT,
    FOREIGN KEY (hero_id) REFERENCES hero_classes(id)
);

-- 5. TABELA DE MAPAS / ZONAS
CREATE TABLE IF NOT EXISTS maps (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    width INTEGER NOT NULL DEFAULT 1600,
    height INTEGER NOT NULL DEFAULT 1200,
    spawn_x REAL NOT NULL DEFAULT 400,
    spawn_y REAL NOT NULL DEFAULT 300,
    ambient_theme TEXT DEFAULT 'temeria_forest'
);

-- 6. TABELA DE MONSTROS / BESTIÁRIO
CREATE TABLE IF NOT EXISTS monsters (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    type TEXT NOT NULL, -- 'necrophage', 'beast', 'elementa', 'boss'
    max_hp INTEGER NOT NULL,
    attack_power INTEGER NOT NULL,
    defense INTEGER NOT NULL,
    move_speed INTEGER NOT NULL,
    aggro_radius INTEGER NOT NULL,
    attack_range INTEGER NOT NULL DEFAULT 35,
    attack_cooldown_ms INTEGER NOT NULL DEFAULT 1500,
    exp_reward INTEGER NOT NULL DEFAULT 25,
    sprite_key TEXT NOT NULL
);

-- 7. TABELA DE SPAWNS NO MAPA
CREATE TABLE IF NOT EXISTS spawns (
    id TEXT PRIMARY KEY,
    map_id TEXT NOT NULL,
    monster_id TEXT NOT NULL,
    spawn_x REAL NOT NULL,
    spawn_y REAL NOT NULL,
    radius REAL DEFAULT 80.0,
    respawn_time_sec INTEGER DEFAULT 10,
    max_count INTEGER DEFAULT 1,
    FOREIGN KEY (map_id) REFERENCES maps(id),
    FOREIGN KEY (monster_id) REFERENCES monsters(id)
);

-- 8. TABELA DE ITENS
CREATE TABLE IF NOT EXISTS items (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    type TEXT NOT NULL, -- 'potion', 'oil', 'weapon', 'armor', 'material', 'currency'
    description TEXT,
    value INTEGER DEFAULT 1,
    stat_bonus TEXT, -- JSON com atributos (ex: {"attack": 5})
    icon TEXT
);

-- 9. TABELA DE LOOT DOS MONSTROS
CREATE TABLE IF NOT EXISTS loot_tables (
    id TEXT PRIMARY KEY,
    monster_id TEXT NOT NULL,
    item_id TEXT NOT NULL,
    drop_chance_percent REAL NOT NULL, -- Ex: 75.0 = 75%
    min_quantity INTEGER DEFAULT 1,
    max_quantity INTEGER DEFAULT 1,
    FOREIGN KEY (monster_id) REFERENCES monsters(id),
    FOREIGN KEY (item_id) REFERENCES items(id)
);

-- 10. INVENTÁRIO DOS PERSONAGENS
CREATE TABLE IF NOT EXISTS inventory (
    id TEXT PRIMARY KEY,
    character_id TEXT NOT NULL,
    item_id TEXT NOT NULL,
    slot_index INTEGER NOT NULL,
    quantity INTEGER DEFAULT 1,
    FOREIGN KEY (character_id) REFERENCES characters(id) ON DELETE CASCADE,
    FOREIGN KEY (item_id) REFERENCES items(id)
);

-- 11. LOGS DE SEGURANÇA E AUDITORIA (ANTI-HACK / SPEEDHACK / COMBAT VALIDATION)
CREATE TABLE IF NOT EXISTS security_logs (
    id TEXT PRIMARY KEY,
    user_id TEXT,
    character_id TEXT,
    event_type TEXT NOT NULL, -- 'SPEED_VIOLATION', 'TELEPORT_ATTEMPT', 'COOLDOWN_EXPLOIT', 'LOGIN_FAILED'
    details TEXT,
    ip_address TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- ÍNDICES PARA ALTA PERFORMANCE NO MMO
CREATE INDEX IF NOT EXISTS idx_chars_user ON characters(user_id);
CREATE INDEX IF NOT EXISTS idx_skills_hero ON skills(hero_id);
CREATE INDEX IF NOT EXISTS idx_spawns_map ON spawns(map_id);
CREATE INDEX IF NOT EXISTS idx_loot_monster ON loot_tables(monster_id);
CREATE INDEX IF NOT EXISTS idx_inventory_char ON inventory(character_id);
CREATE INDEX IF NOT EXISTS idx_security_char ON security_logs(character_id);
