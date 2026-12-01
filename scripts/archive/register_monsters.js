import { db } from "../src/db/client.js";

async function main() {
  const monsters = [
    {
      id: "afogador",
      code: "afogador",
      name: "Afogador",
      type: "necrophage",
      level: 4,
      max_hp: 280,
      attack_power: 32,
      defense: 14,
      move_speed: 130,
      aggro_radius: 160,
      attack_range: 55,
      attack_cooldown_ms: 1200,
      exp_reward: 45,
      sprite_key: "afogador",
      behavior: "aggressive",
      frame_w: 256,
      frame_h: 256,
      scale: 0.34,
      is_boss: 0,
      icon_url: "/sprites_padronizados/afogador.png",
      respawn_sec: 15,
      skills: JSON.stringify([{ id: "drown_claw", name: "Garra Envenenada", dmg: 35 }]),
      special_behaviors: JSON.stringify({
        immunities: ["water"],
        description: "Necrófago anfíbio rápido que ataca em bando nas margens dos rios e pântanos."
      })
    },
    {
      id: "lobo",
      code: "lobo",
      name: "Lobo Selvagem",
      type: "beast",
      level: 5,
      max_hp: 340,
      attack_power: 38,
      defense: 16,
      move_speed: 145,
      aggro_radius: 175,
      attack_range: 50,
      attack_cooldown_ms: 1100,
      exp_reward: 55,
      sprite_key: "lobo",
      behavior: "aggressive",
      frame_w: 256,
      frame_h: 256,
      scale: 0.34,
      is_boss: 0,
      icon_url: "/sprites_padronizados/lobo.png",
      respawn_sec: 18,
      skills: JSON.stringify([{ id: "wolf_bite", name: "Mordida Feroz", dmg: 40 }]),
      special_behaviors: JSON.stringify({
        description: "Predador ágil de alcateia que cerca suas presas com investidas contínuas."
      })
    },
    {
      id: "bruxaquatica",
      code: "bruxaquatica",
      name: "Bruxa Aquática",
      type: "necrophage",
      level: 10,
      max_hp: 750,
      attack_power: 58,
      defense: 26,
      move_speed: 115,
      aggro_radius: 180,
      attack_range: 120,
      attack_cooldown_ms: 1500,
      exp_reward: 120,
      sprite_key: "bruxaquatica",
      behavior: "aggressive",
      frame_w: 256,
      frame_h: 256,
      scale: 0.34,
      is_boss: 0,
      icon_url: "/sprites_padronizados/bruxaquatica.png",
      respawn_sec: 25,
      skills: JSON.stringify([{ id: "mud_ball", name: "Lodo Ofuscante", dmg: 55 }]),
      special_behaviors: JSON.stringify({
        rules: [
          { trigger: "onTimer", intervalMs: 8000, action: "teleport", description: "Mergulha na lama e ressurge pelas costas da presa." }
        ],
        description: "Necrófago aquático traiçoeiro que atira projéteis de lama e se esconde no lodo."
      })
    },
    {
      id: "urso",
      code: "urso",
      name: "Urso Pardo Enfurecido",
      type: "beast",
      level: 12,
      max_hp: 1400,
      attack_power: 82,
      defense: 42,
      move_speed: 105,
      aggro_radius: 150,
      attack_range: 75,
      attack_cooldown_ms: 1600,
      exp_reward: 220,
      sprite_key: "urso",
      behavior: "territorial",
      frame_w: 256,
      frame_h: 256,
      scale: 0.42,
      is_boss: 0,
      icon_url: "/sprites_padronizados/urso.png",
      respawn_sec: 35,
      skills: JSON.stringify([{ id: "bear_maul", name: "Patada Esmagadora", dmg: 90 }]),
      special_behaviors: JSON.stringify({
        rules: [
          { trigger: "onHpBelow", threshold: 40, action: "buff_defense", once: true, description: "Frenesi feral quando ferido." }
        ],
        description: "Fera colossal de garras pesadas e resistência extrema a dano físico."
      })
    },
    {
      id: "grifo",
      code: "grifo",
      name: "Grifo Real de Pomar Branco (Boss)",
      type: "hybrid",
      level: 20,
      max_hp: 4800,
      attack_power: 135,
      defense: 55,
      move_speed: 135,
      aggro_radius: 220,
      attack_range: 95,
      attack_cooldown_ms: 1400,
      exp_reward: 850,
      sprite_key: "grifo",
      behavior: "boss",
      frame_w: 256,
      frame_h: 256,
      scale: 0.48,
      is_boss: 1,
      icon_url: "/sprites_padronizados/grifo.png",
      respawn_sec: 60,
      skills: JSON.stringify([
        { id: "griffin_swoop", name: "Investida Aérea Rasante", dmg: 145 },
        { id: "griffin_wing_gust", name: "Rajada de Asas", dmg: 110 }
      ]),
      special_behaviors: JSON.stringify({
        rules: [
          { trigger: "onTimer", intervalMs: 12000, action: "teleport", description: "Voo rasante desorientador sobre o campo de batalha." },
          { trigger: "onHpBelow", threshold: 30, action: "buff_speed", once: true, description: "Fúria dos céus ao ficar com pouca vida." }
        ],
        description: "Monstro lendário predador com asas colossais e bico cortante de águia."
      })
    }
  ];

  for (const m of monsters) {
    await db.execute({
      sql: `INSERT OR REPLACE INTO monsters
            (id, code, name, type, max_hp, attack_power, defense, move_speed, aggro_radius, attack_range, attack_cooldown_ms, exp_reward, sprite_key, behavior, frame_w, frame_h, scale, is_boss, icon_url, respawn_sec, level, skills, special_behaviors)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        m.id, m.code, m.name, m.type, m.max_hp, m.attack_power, m.defense, m.move_speed,
        m.aggro_radius, m.attack_range, m.attack_cooldown_ms, m.exp_reward, m.sprite_key,
        m.behavior, m.frame_w, m.frame_h, m.scale, m.is_boss, m.icon_url, m.respawn_sec,
        m.level, m.skills, m.special_behaviors
      ]
    });
  }

  const all = await db.execute("SELECT id, name, sprite_key, scale, is_boss, level, max_hp FROM monsters");
  console.log("Registered monsters in DB:", all.rows.length);
  for (const r of all.rows) {
    console.log(` - [${r.id}] ${r.name} -> Nv.${r.level}, HP:${r.max_hp}, Boss:${r.is_boss}, Scale:${r.scale}`);
  }
}

main().then(() => process.exit(0)).catch(err => { console.error(err); process.exit(1); });
