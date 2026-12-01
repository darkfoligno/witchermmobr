import { db } from "../src/db/client.js";

async function main() {
  await db.execute({ sql: "DELETE FROM skills WHERE hero_id = ?", args: ["shani"] });

  const skills = [
    {
      id: "shani_slot_1",
      hero_id: "shani",
      key_slot: "1",
      name: "Bisturi Cirúrgico",
      description: "Golpe cirúrgico veloz e preciso com bisturi atingindo pontos vitais do oponente.",
      energy_cost: 0,
      cooldown_ms: 700,
      range: 80,
      damage_multiplier: 1.2,
      effect_type: "damage",
      duration_ms: 0,
      slot: 1,
      hotkey: "1",
      radius: 0,
      target_mode: "nearest",
      cast_anim: "lunge",
      animation_id: "anim_slash",
      crit_bonus: 0.15,
      icon_url: "/assets/icons/sk_sword.png",
      required_level: 1,
      formula: "a.atk * 1.15 + a.mat * 0.35 - b.def * 0.2"
    },
    {
      id: "shani_slot_2",
      hero_id: "shani",
      key_slot: "2",
      name: "Tratamento Rápido",
      description: "Recupera a vida de um aliado ou de si mesma com bandagens e primeiros socorros.",
      energy_cost: 20,
      cooldown_ms: 2500,
      range: 130,
      damage_multiplier: 0,
      effect_type: "heal",
      duration_ms: 0,
      slot: 2,
      hotkey: "2",
      radius: 0,
      target_mode: "nearest",
      cast_anim: "lunge",
      animation_id: "anim_meditate",
      crit_bonus: 0,
      icon_url: "/assets/icons/sk_heal.png",
      required_level: 2,
      formula: "0"
    },
    {
      id: "shani_slot_3",
      hero_id: "shani",
      key_slot: "3",
      name: "Unguento Medicinal",
      description: "Aplica uma recuperação gradual de vida acelerando o metabolismo celular.",
      energy_cost: 25,
      cooldown_ms: 4500,
      range: 130,
      damage_multiplier: 0,
      effect_type: "heal_buff",
      duration_ms: 5000,
      slot: 3,
      hotkey: "3",
      radius: 0,
      target_mode: "nearest",
      cast_anim: "lunge",
      animation_id: "anim_meditate",
      crit_bonus: 0,
      icon_url: "/assets/icons/sk_potion.png",
      required_level: 3,
      formula: "0"
    },
    {
      id: "shani_slot_4",
      hero_id: "shani",
      key_slot: "4",
      name: "Antídoto",
      description: "Remove envenenamento e concede resistência aumentada a debuffs.",
      energy_cost: 20,
      cooldown_ms: 5000,
      range: 120,
      damage_multiplier: 0,
      effect_type: "buff",
      duration_ms: 4000,
      slot: 4,
      hotkey: "4",
      radius: 0,
      target_mode: "nearest",
      cast_anim: "lunge",
      animation_id: "anim_arcane",
      crit_bonus: 0,
      icon_url: "/assets/icons/sk_luck.png",
      required_level: 5,
      formula: "0"
    },
    {
      id: "shani_slot_5",
      hero_id: "shani",
      key_slot: "5",
      name: "Preparação de Campo",
      description: "Aumenta a armadura e concede barreira de proteção por um período.",
      energy_cost: 30,
      cooldown_ms: 7500,
      range: 140,
      damage_multiplier: 0,
      effect_type: "shield",
      duration_ms: 6000,
      slot: 5,
      hotkey: "5",
      radius: 0,
      target_mode: "nearest",
      cast_anim: "lunge",
      animation_id: "anim_arcane",
      crit_bonus: 0,
      icon_url: "/assets/icons/sk_quen.png",
      required_level: 7,
      formula: "0"
    },
    {
      id: "shani_slot_6",
      hero_id: "shani",
      key_slot: "6",
      name: "Medicina de Emergência",
      description: "Restaura instantaneamente uma grande quantidade de vida.",
      energy_cost: 45,
      cooldown_ms: 12000,
      range: 130,
      damage_multiplier: 0,
      effect_type: "heal",
      duration_ms: 0,
      slot: 6,
      hotkey: "6",
      radius: 0,
      target_mode: "nearest",
      cast_anim: "lunge",
      animation_id: "anim_meditate",
      crit_bonus: 0,
      icon_url: "/assets/icons/sk_meditate.png",
      required_level: 9,
      formula: "0"
    },
    {
      id: "shani_slot_7",
      hero_id: "shani",
      key_slot: "7",
      name: "Kit de Campanha",
      description: "Cria uma área médica de recuperação contínua para o grupo.",
      energy_cost: 50,
      cooldown_ms: 15000,
      range: 150,
      damage_multiplier: 0,
      effect_type: "heal_buff",
      duration_ms: 8000,
      slot: 7,
      hotkey: "7",
      radius: 0,
      target_mode: "nearest",
      cast_anim: "lunge",
      animation_id: "anim_song",
      crit_bonus: 0,
      icon_url: "/assets/icons/sk_satire.png",
      required_level: 11,
      formula: "0"
    }
  ];

  for (const s of skills) {
    await db.execute({
      sql: `INSERT INTO skills (id, hero_id, key_slot, name, description, energy_cost, cooldown_ms, range, damage_multiplier, effect_type, duration_ms, slot, hotkey, radius, target_mode, cast_anim, animation_id, crit_bonus, icon_url, required_level, formula)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        s.id, s.hero_id, s.key_slot, s.name, s.description, s.energy_cost, s.cooldown_ms, s.range,
        s.damage_multiplier, s.effect_type, s.duration_ms, s.slot, s.hotkey, s.radius, s.target_mode,
        s.cast_anim, s.animation_id, s.crit_bonus, s.icon_url, s.required_level, s.formula
      ]
    });
  }

  // Also update aparicao and damadapeste scale in monsters table!
  await db.execute({ sql: "UPDATE monsters SET scale = 0.34 WHERE id = 'aparicao' OR sprite_key = 'aparicao'", args: [] });
  await db.execute({ sql: "UPDATE monsters SET scale = 0.48 WHERE id = 'damadapeste' OR sprite_key = 'damadapeste'", args: [] });

  const checkSkills = await db.execute({ sql: "SELECT id, slot, name, effect_type, damage_multiplier, formula FROM skills WHERE hero_id = ?", args: ["shani"] });
  console.log("Updated Shani skills:", checkSkills.rows);

  const checkMons = await db.execute("SELECT id, name, sprite_key, scale, is_boss FROM monsters WHERE id IN ('aparicao', 'damadapeste')");
  console.log("Updated Monsters in DB:", checkMons.rows);
}

main().then(() => process.exit(0)).catch(err => { console.error(err); process.exit(1); });
