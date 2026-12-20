import { db } from "../db/client.js";

export class GameData {
  constructor() {
    this.heroes = new Map();
    this.skills = new Map();     // heroId -> Array of 8 skills
    this.skillsById = new Map(); // skillId -> skill object
    this.monsters = new Map();   // monsterId -> monster template
    this.items = new Map();      // itemId -> item template
    this.animations = new Map();
    this.statusEffects = new Map();
    this.settings = new Map();
  }

  async loadAll() {
    try {
      // 1. Heróis
      const heroesRes = await db.execute("SELECT * FROM hero_classes");
      this.heroes.clear();
      for (const h of heroesRes.rows) {
        this.heroes.set(h.id, h);
      }

      // 2. Habilidades
      const skillsRes = await db.execute("SELECT * FROM skills ORDER BY slot ASC");
      this.skills.clear();
      this.skillsById.clear();
      for (const s of skillsRes.rows) {
        let parsedOverride = null;
        if (s.vfx_override) {
          if (typeof s.vfx_override === "string") {
            try { parsedOverride = JSON.parse(s.vfx_override); } catch { parsedOverride = null; }
          } else if (typeof s.vfx_override === "object") {
            parsedOverride = s.vfx_override;
          }
        }
        const enriched = { ...s, vfx_override: parsedOverride };
        if (!this.skills.has(enriched.hero_id)) {
          this.skills.set(enriched.hero_id, []);
        }
        this.skills.get(enriched.hero_id).push(enriched);
        this.skillsById.set(enriched.id, enriched);
      }

      // 3. Monstros
      const monstersRes = await db.execute("SELECT * FROM monsters");
      this.monsters.clear();
      for (const m of monstersRes.rows) {
        this.monsters.set(m.id, m);
        if (m.code) this.monsters.set(m.code, m);
      }

      // 4. Itens
      const itemsRes = await db.execute("SELECT * FROM items");
      this.items.clear();
      for (const it of itemsRes.rows) {
        this.items.set(it.id, it);
      }

      // 5. Configurações Globais
      const settingsRes = await db.execute("SELECT * FROM game_settings");
      this.settings.clear();
      for (const row of settingsRes.rows) {
        try {
          this.settings.set(row.key, JSON.parse(row.value));
        } catch {
          this.settings.set(row.key, row.value);
        }
      }

      // 6. Animações
      const animsRes = await db.execute("SELECT * FROM animations");
      this.animations.clear();
      for (const a of animsRes.rows) {
        this.animations.set(a.id, a);
      }

      // 7. Estados (Buffs/Debuffs - Fase 4C)
      this.statusEffects.clear();
      try {
        const stRes = await db.execute("SELECT * FROM status_effects ORDER BY name ASC");
        for (const st of stRes.rows) {
          this.statusEffects.set(st.id, st);
        }
      } catch {
        // Tabela pode ainda não existir antes da migração 012
      }

      console.log(`[GameData] Cache carregado: ${this.heroes.size} heróis, ${skillsRes.rows.length} skills, ${this.monsters.size} monstros, ${this.items.size} itens, ${this.statusEffects.size} estados.`);
    } catch (err) {
      console.error("[GameData] Erro ao carregar dados do banco Turso:", err.message);
    }
  }

  getHeroClass(heroId) {
    return this.heroes.get(heroId) || null;
  }

  getSkillsForHero(heroId) {
    return this.skills.get(heroId) || [];
  }

  getSkill(heroId, slotNumber) {
    const list = this.getSkillsForHero(heroId);
    return list.find((s) => Number(s.slot) === Number(slotNumber));
  }

  getSetting(key, defaultValue = null) {
    return this.settings.has(key) ? this.settings.get(key) : defaultValue;
  }

  getStatusEffect(id) {
    return this.statusEffects.get(id) || null;
  }

  resolveStatusEffect(rawKey) {
    const raw = String(rawKey || "").trim().toLowerCase();
    if (!raw) return { id: null, def: null };
    const canonical = STATUS_ALIASES[raw] || raw;
    const def = this.statusEffects.get(canonical) || this.statusEffects.get(raw) || null;
    return { id: def?.id || canonical, def };
  }
}

export const STATUS_ALIASES = {
  armor_shred: "def_down",
  magic_shred: "def_down",
  heal_over_time: "regen",
  buff_atk_speed: "atk_speed_up",
  haste: "speed_up",
  speed_buff: "speed_up",
  spd_buff: "speed_up",
  paralyze: "stun",
  antiheal: "exhaustion",
  necro_antiheal: "curse",
  undying: "cc_immune",
  death_prevention: "cc_immune",
  confusion_slow: "slow",
  retreat_cleanse: "cleanse",
  cleanse_and_shield: "shield",
  lifesteal_buff: "lifesteal",
  buff_crit_cd: "crit_chance_up",
  crit_boost: "crit_chance_up",
  igni_burn: "burn",
  quen_shield: "shield",
  iron_skin: "def_up",
  atk_buff: "atk_up",
  stealth: "invisibility",
  weaken: "weakness",
  transformation: "transform",
  heal_and_atk_buff: "atk_up",
  heal_and_cc_immune: "cc_immune",
  cleanse_and_heal: "cleanse",
  cleanse_heal_aoe: "cleanse",
  mass_heal_immunity: "cc_immune",
  dash_shield: "shield",
  poison_and_antiheal: "poison",
  reveal_and_shred: "revealed",
  spin_cc_immune: "cc_immune",
  shield_cc_immune: "cc_immune",
  dwarf_fury: "atk_up",
  bard_damage_boost: "fury",
  chaos_channeling: "int_up",
  aura_vitalidade: "hp_regen",
  aura_imunidade: "cc_immune",
  aura_mana: "mp_regen",
  aura_necromancia: "transform"
};

export const gameData = new GameData();
