import fs from "fs";
import path from "path";
import bcrypt from "bcryptjs";
import { db } from "../src/db/client.js";
import { runMigrations } from "./migrate.js";

export async function seed(reset = false) {
  console.log("=================================================");
  console.log("SEMEANDO BANCO DE DADOS THE WITCHER MMO 2D");
  console.log("=================================================");

  await runMigrations();
  await db.execute("PRAGMA foreign_keys = OFF;");

  // 1. Os 9 Heróis Canônicos
  const heroes = [
    {
      id: "geralt",
      name: "Geralt de Rívia",
      title: "O Lobo Branco",
      archetype: "Bruxo Combatente",
      base_hp: 550,
      base_energy: 180,
      base_attack: 48,
      base_defense: 25,
      base_speed: 130,
      sprite_key: "geralt",
      description: "Espadachim letal da Escola do Lobo, conhecedor profundo de monstros e mestre dos sinais mágicos.",
      portrait_url: "/sprites_padronizados/geralt.png",
      sprite_url: "/sprites_padronizados/geralt.png"
    },
    {
      id: "triss",
      name: "Triss Merigold",
      title: "A Décima Quarta da Colina",
      archetype: "Maga Piromante / Suporte",
      base_hp: 380,
      base_energy: 350,
      base_attack: 62,
      base_defense: 12,
      base_speed: 125,
      sprite_key: "triss",
      description: "Poderosa feiticeira especializada em chamas devastadoras e feitiços de cura restauradora.",
      portrait_url: "/sprites_padronizados/triss.png",
      sprite_url: "/sprites_padronizados/triss.png"
    },
    {
      id: "ciri",
      name: "Cirilla (Ciri)",
      title: "A Senhora do Espaço e Tempo",
      archetype: "Assassina Glass Cannon",
      base_hp: 360,
      base_energy: 220,
      base_attack: 75,
      base_defense: 10,
      base_speed: 165,
      sprite_key: "ciri",
      description: "Portadora do Sangue Ancestral. Desloca-se instantaneamente em lampejos e desfere golpes críticos impiedosos.",
      portrait_url: "/sprites_padronizados/ciri.png",
      sprite_url: "/sprites_padronizados/ciri.png"
    },
    {
      id: "yennefer",
      name: "Yennefer de Vengerberg",
      title: "A Feiticeira do Caos",
      archetype: "Arquimaga Canônica",
      base_hp: 410,
      base_energy: 380,
      base_attack: 68,
      base_defense: 15,
      base_speed: 120,
      sprite_key: "yennefer",
      description: "Mestra das artes arcanas mais sombrias, invoca tempestades de raios de Alzur e barreiras de corvos místicos.",
      portrait_url: "/sprites_padronizados/yennefer.png",
      sprite_url: "/sprites_padronizados/yennefer.png"
    },
    {
      id: "keira",
      name: "Keira Metz",
      title: "Conselheira Real de Teméria",
      archetype: "Feiticeira do Conselho / Estada das Feiticeiras",
      base_hp: 400,
      base_energy: 320,
      base_attack: 55,
      base_defense: 14,
      base_speed: 125,
      sprite_key: "keira",
      description: "Especialista em magias arcanas utilitárias, ilusões e vinhas espinhosas. Ex-conselheira do Rei Foltest de Teméria e membra da Estada das Feiticeiras.",
      portrait_url: "/sprites_padronizados/keira.png",
      sprite_url: "/sprites_padronizados/keira.png"
    },
    {
      id: "dandelion",
      name: "Dandelion (Jaskier)",
      title: "O Mestre Trovador",
      archetype: "Bardo de Buffs / Suporte",
      base_hp: 430,
      base_energy: 260,
      base_attack: 38,
      base_defense: 18,
      base_speed: 140,
      sprite_key: "dandelion",
      description: "Inspira companheiros com canções heroicas, confunde inimigos com sátiras e regenera o ânimo da equipe.",
      portrait_url: "/sprites_padronizados/dandelion.png",
      sprite_url: "/sprites_padronizados/dandelion.png"
    },
    {
      id: "lambert",
      name: "Lambert",
      title: "O Bruxo Cínico",
      archetype: "Bruxo Ranged / Armadilheiro",
      base_hp: 490,
      base_energy: 200,
      base_attack: 58,
      base_defense: 20,
      base_speed: 135,
      sprite_key: "lambert",
      description: "Pragmático e letal à distância. Utiliza bestas pesadas, bombas congelantes e armadilhas rúnicas Yrden.",
      portrait_url: "/sprites_padronizados/lambert.png",
      sprite_url: "/sprites_padronizados/lambert.png"
    },
    {
      id: "eskel",
      name: "Eskel",
      title: "O Bruxo Alquimista",
      archetype: "Bruxo Tanque / Defensivo",
      base_hp: 680,
      base_energy: 160,
      base_attack: 42,
      base_defense: 38,
      base_speed: 115,
      sprite_key: "eskel",
      description: "Inabalável e mestre da poção Pele de Ferro. Protege aliados provocando monstros e usando sinais defensivos.",
      portrait_url: "/sprites_padronizados/eskel.png",
      sprite_url: "/sprites_padronizados/eskel.png"
    },
    {
      id: "zoltan",
      name: "Zoltan Chivay",
      title: "Veterano de Mahakam",
      archetype: "Guerreiro Anão Tanque",
      base_hp: 650,
      base_energy: 150,
      base_attack: 54,
      base_defense: 34,
      base_speed: 105,
      sprite_key: "zoltan",
      description: "Guerreiro anão experiente de golpes contundentes de machado, gritos de guerra atordoantes e muita sorte de taverna.",
      portrait_url: "/sprites_padronizados/zoltan.png",
      sprite_url: "/sprites_padronizados/zoltan.png"
    }
  ];

  for (const h of heroes) {
    await db.execute({
      sql: `INSERT OR REPLACE INTO hero_classes
            (id, name, title, archetype, base_hp, base_energy, base_attack, base_defense, base_speed, sprite_key, description, portrait_url, sprite_url)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [h.id, h.name, h.title, h.archetype, h.base_hp, h.base_energy, h.base_attack, h.base_defense, h.base_speed, h.sprite_key, h.description, h.portrait_url, h.sprite_url]
    });
  }
  console.log(`-> ${heroes.length} Heróis canônicos cadastrados.`);

  // 2. 8 Habilidades por Herói (Slots 1 a 8)
  const skills = [
    // GERALT (1..8)
    { id: "geralt_1", hero_id: "geralt", slot: 1, hotkey: "1", name: "Golpe de Prata Rápido", cost: 0, cd: 750, range: 60, dmg: 1.0, type: "damage", anim: "anim_slash", cast: "lunge", icon: "/assets/icons/sk_sword.png", desc: "Ataque rápido de espada de prata contra monstros." },
    { id: "geralt_2", hero_id: "geralt", slot: 2, hotkey: "2", name: "Golpe de Prata Pesado", cost: 20, cd: 2200, range: 65, dmg: 1.8, type: "damage", anim: "anim_heavy_slash", cast: "lunge", icon: "/assets/icons/sk_heavy_slash.png", desc: "Golpe de fenda com grande impacto." },
    { id: "geralt_3", hero_id: "geralt", slot: 3, hotkey: "3", name: "Sinal Aard", cost: 30, cd: 3500, range: 120, dmg: 1.6, type: "knockback", anim: "anim_aard", cast: "cast", icon: "/assets/icons/sk_aard.png", desc: "Onda de choque telecinética que repele e desequilibra inimigos." },
    { id: "geralt_4", hero_id: "geralt", slot: 4, hotkey: "4", name: "Sinal Igni", cost: 40, cd: 4500, range: 130, dmg: 2.4, type: "burn", dur: 3500, anim: "anim_fire", cast: "cast", icon: "/assets/icons/sk_igni.png", desc: "Cone flamejante que inflige queimaduras severas contínuas." },
    { id: "geralt_5", hero_id: "geralt", slot: 5, hotkey: "5", name: "Sinal Quen", cost: 35, cd: 6000, range: 0, dmg: 0, type: "shield", dur: 5000, anim: "anim_quen", cast: "cast", icon: "/assets/icons/sk_quen.png", desc: "Escudo protetor místico que absorve até 40% da vida máxima." },
    { id: "geralt_6", hero_id: "geralt", slot: 6, hotkey: "6", name: "Sinal Yrden", cost: 30, cd: 5500, range: 110, dmg: 0.6, type: "slow", dur: 4500, anim: "anim_yrden", cast: "cast", icon: "/assets/icons/sk_yrden.png", desc: "Círculo rúnico mágico no chão que reduz a velocidade em 50%." },
    { id: "geralt_7", hero_id: "geralt", slot: 7, hotkey: "7", name: "Sinal Axii", cost: 35, cd: 7000, range: 100, dmg: 0.8, type: "stun", dur: 2500, anim: "anim_axii", cast: "cast", icon: "/assets/icons/sk_axii.png", desc: "Onda hipnótica mental que paralisa o monstro por 2.5s." },
    { id: "geralt_8", hero_id: "geralt", slot: 8, hotkey: "8", name: "Meditar", cost: 0, cd: 12000, range: 0, dmg: 0, type: "meditate", dur: 3000, anim: "anim_meditate", cast: "cast", icon: "/assets/icons/sk_meditate.png", desc: "Canaliza por 3 segundos fora de combate restaurando vida e energia." },

    // CIRI (1..8)
    { id: "ciri_1", hero_id: "ciri", slot: 1, hotkey: "1", name: "Corte Zireael", cost: 0, cd: 700, range: 55, dmg: 1.1, type: "damage", anim: "anim_slash", cast: "lunge", icon: "/assets/icons/sk_dagger.png", desc: "Ataque rápido com a lâmina andorinha Zireael." },
    { id: "ciri_2", hero_id: "ciri", slot: 2, hotkey: "2", name: "Lampejo (Blink)", cost: 30, cd: 2200, range: 180, dmg: 1.5, type: "blink", anim: "anim_blink", cast: "lunge", icon: "/assets/icons/sk_blink.png", desc: "Teletransporte instantâneo pelo espaço e tempo com corte de reaparecimento." },
    { id: "ciri_3", hero_id: "ciri", slot: 3, hotkey: "3", name: "Distorção Temporal", cost: 40, cd: 7000, range: 0, dmg: 0, type: "buff", dur: 4000, anim: "anim_blink", cast: "cast", icon: "/assets/icons/sk_time.png", desc: "Acelera a velocidade em 50% e eleva a chance crítica por 4s." },
    { id: "ciri_4", hero_id: "ciri", slot: 4, hotkey: "4", name: "Chacina Dimensional", cost: 65, cd: 8500, range: 140, dmg: 4.2, type: "multistrike", anim: "anim_dimension", cast: "spin", icon: "/assets/icons/sk_dimension.png", desc: "Sequência ultrarrápida de 4 golpes entre as dimensões." },
    { id: "ciri_5", hero_id: "ciri", slot: 5, hotkey: "5", name: "Golpe Fantasma", cost: 25, cd: 3000, range: 90, dmg: 1.7, type: "damage", anim: "anim_heavy_slash", cast: "lunge", icon: "/assets/icons/sk_heavy_slash.png", desc: "Ataque veloz com rastro espectral verde." },
    { id: "ciri_6", hero_id: "ciri", slot: 6, hotkey: "6", name: "Onda de Vácuo", cost: 35, cd: 5000, range: 110, dmg: 1.9, type: "area_damage", anim: "anim_aard", cast: "spin", icon: "/assets/icons/sk_whirl.png", desc: "Explosão de ar comprimido ao redor da bruxa." },
    { id: "ciri_7", hero_id: "ciri", slot: 7, hotkey: "7", name: "Evasão Espacial", cost: 20, cd: 4000, range: 0, dmg: 0, type: "buff", dur: 3000, anim: "anim_blink", cast: "cast", icon: "/assets/icons/sk_blink.png", desc: "Esquiva perfeita por 3 segundos." },
    { id: "ciri_8", hero_id: "ciri", slot: 8, hotkey: "8", name: "Poder Ancestral", cost: 80, cd: 15000, range: 160, dmg: 5.0, type: "area_damage", anim: "anim_lightning", cast: "cast", icon: "/assets/icons/sk_dimension.png", desc: "Grito ancestral de poder que oblitera alvos próximos." },

    // TRISS (1..8)
    { id: "triss_1", hero_id: "triss", slot: 1, hotkey: "1", name: "Chama Mágica", cost: 0, cd: 850, range: 160, dmg: 1.0, type: "projectile", anim: "anim_fire", cast: "cast", icon: "/assets/icons/sk_fireball.png", desc: "Disparo contínuo de centelhas ígneas." },
    { id: "triss_2", hero_id: "triss", slot: 2, hotkey: "2", name: "Bola de Fogo", cost: 25, cd: 1800, range: 190, dmg: 2.2, type: "projectile", anim: "anim_fire", cast: "cast", icon: "/assets/icons/sk_fireball.png", desc: "Projétil explosivo de calor escaldante." },
    { id: "triss_3", hero_id: "triss", slot: 3, hotkey: "3", name: "Chuva de Meteoros", cost: 55, cd: 6000, range: 160, dmg: 3.2, type: "area_damage", anim: "anim_meteor", cast: "cast", icon: "/assets/icons/sk_meteor.png", desc: "Fragmentos flamejantes caindo em área sobre os inimigos." },
    { id: "triss_4", hero_id: "triss", slot: 4, hotkey: "4", name: "Graça Curativa", cost: 40, cd: 4500, range: 140, dmg: 0, type: "heal", anim: "anim_heal", cast: "cast", icon: "/assets/icons/sk_heal.png", desc: "Restaura vida própria e de aliados próximos no raio de 140px." },
    { id: "triss_5", hero_id: "triss", slot: 5, hotkey: "5", name: "Inferno de Sodden", cost: 75, cd: 10000, range: 170, dmg: 4.0, type: "burn", dur: 5000, anim: "anim_fire", cast: "cast", icon: "/assets/icons/sk_igni.png", desc: "Mar de chamas persistentes que dizima levas de monstros." },
    { id: "triss_6", hero_id: "triss", slot: 6, hotkey: "6", name: "Barreira Incandescente", cost: 35, cd: 5500, range: 0, dmg: 0, type: "shield", dur: 4000, anim: "anim_quen", cast: "cast", icon: "/assets/icons/sk_quen.png", desc: "Escudo de ar quente que absorve dano." },
    { id: "triss_7", hero_id: "triss", slot: 7, hotkey: "7", name: "Labareda Repulsiva", cost: 30, cd: 4000, range: 90, dmg: 1.5, type: "knockback", anim: "anim_aard", cast: "spin", icon: "/assets/icons/sk_fireball.png", desc: "Onda de calor que afasta inimigos corporais." },
    { id: "triss_8", hero_id: "triss", slot: 8, hotkey: "8", name: "Chuva Restauradora", cost: 70, cd: 12000, range: 200, dmg: 0, type: "heal", anim: "anim_heal", cast: "cast", icon: "/assets/icons/sk_heal.png", desc: "Grande cura em área para todo o grupo." },

    // YENNEFER (1..8)
    { id: "yen_1", hero_id: "yennefer", slot: 1, hotkey: "1", name: "Dardo Elétrico", cost: 0, cd: 850, range: 170, dmg: 1.0, type: "projectile", anim: "anim_lightning", cast: "cast", icon: "/assets/icons/sk_lightning.png", desc: "Descarga elétrica básica concentrada." },
    { id: "yen_2", hero_id: "yennefer", slot: 2, hotkey: "2", name: "Raio de Alzur", cost: 30, cd: 2000, range: 200, dmg: 2.5, type: "projectile", anim: "anim_lightning", cast: "cast", icon: "/assets/icons/sk_lightning.png", desc: "Poderoso raio canônico com penetração de armadura." },
    { id: "yen_3", hero_id: "yennefer", slot: 3, hotkey: "3", name: "Tempestade Elétrica", cost: 60, cd: 6000, range: 170, dmg: 3.4, type: "area_damage", anim: "anim_lightning", cast: "cast", icon: "/assets/icons/sk_lightning.png", desc: "Tempestade de relâmpagos em círculo ao redor do ponto marcado." },
    { id: "yen_4", hero_id: "yennefer", slot: 4, hotkey: "4", name: "Corvos do Caos", cost: 45, cd: 6000, range: 100, dmg: 1.4, type: "shield", dur: 4500, anim: "anim_quen", cast: "cast", icon: "/assets/icons/sk_ravens.png", desc: "Nuvem de corvos espectrais que protege e fere quem atacar." },
    { id: "yen_5", hero_id: "yennefer", slot: 5, hotkey: "5", name: "Portal do Caos", cost: 40, cd: 7000, range: 160, dmg: 2.8, type: "blink", anim: "anim_blink", cast: "cast", icon: "/assets/icons/sk_portal.png", desc: "Abre um portal dimensional para reposicionamento e dano." },
    { id: "yen_6", hero_id: "yennefer", slot: 6, hotkey: "6", name: "Prisão de Trovão", cost: 35, cd: 5500, range: 120, dmg: 1.2, type: "stun", dur: 2500, anim: "anim_lightning", cast: "cast", icon: "/assets/icons/sk_lightning.png", desc: "Correntes de eletricidade que paralisam alvos." },
    { id: "yen_7", hero_id: "yennefer", slot: 7, hotkey: "7", name: "Sifão Místico", cost: 30, cd: 4500, range: 130, dmg: 1.5, type: "damage", anim: "anim_arcane", cast: "cast", icon: "/assets/icons/sk_portal.png", desc: "Drena vigor do alvo restaurando energia de Yennefer." },
    { id: "yen_8", hero_id: "yennefer", slot: 8, hotkey: "8", name: "Cataclismo de Vengerberg", cost: 90, cd: 16000, range: 200, dmg: 5.5, type: "area_damage", anim: "anim_lightning", cast: "cast", icon: "/assets/icons/sk_lightning.png", desc: "Devastação mágica total em grande área." },

    // ZOLTAN (1..8)
    { id: "zoltan_1", hero_id: "zoltan", slot: 1, hotkey: "1", name: "Machadada Rápida", cost: 0, cd: 800, range: 50, dmg: 1.1, type: "damage", anim: "anim_slash", cast: "lunge", icon: "/assets/icons/sk_axe.png", desc: "Golpe contundente com machado de anão." },
    { id: "zoltan_2", hero_id: "zoltan", slot: 2, hotkey: "2", name: "Machadada Hendykiana", cost: 20, cd: 2000, range: 50, dmg: 2.2, type: "damage", anim: "anim_heavy_slash", cast: "lunge", icon: "/assets/icons/sk_axe.png", desc: "Fenda esmagadora com alto dano de impacto." },
    { id: "zoltan_3", hero_id: "zoltan", slot: 3, hotkey: "3", name: "Grito de Mahakam", cost: 30, cd: 5000, range: 120, dmg: 1.0, type: "slow", dur: 4000, anim: "anim_aard", cast: "spin", icon: "/assets/icons/sk_war_cry.png", desc: "Rugido ensurdecedor que retarda inimigos em 50%." },
    { id: "zoltan_4", hero_id: "zoltan", slot: 4, hotkey: "4", name: "Sorte de Taberna", cost: 25, cd: 6000, range: 0, dmg: 0, type: "buff", dur: 6000, anim: "anim_meditate", cast: "cast", icon: "/assets/icons/sk_luck.png", desc: "Dobra a chance de crítico e amplia chances de loot raro." },
    { id: "zoltan_5", hero_id: "zoltan", slot: 5, hotkey: "5", name: "Redemoinho de Machado", cost: 50, cd: 7000, range: 90, dmg: 3.5, type: "area_damage", anim: "anim_whirl", cast: "spin", icon: "/assets/icons/sk_whirl.png", desc: "Giro devastador de 360 graus acertando todos ao redor." },
    { id: "zoltan_6", hero_id: "zoltan", slot: 6, hotkey: "6", name: "Pancada com Cabo", cost: 20, cd: 3500, range: 45, dmg: 1.4, type: "stun", dur: 2000, anim: "anim_hit", cast: "lunge", icon: "/assets/icons/sk_axe.png", desc: "Golpe curto que atordoa o monstro por 2s." },
    { id: "zoltan_7", hero_id: "zoltan", slot: 7, hotkey: "7", name: "Casca de Mahakam", cost: 35, cd: 6500, range: 0, dmg: 0, type: "shield", dur: 5000, anim: "anim_quen", cast: "cast", icon: "/assets/icons/sk_quen.png", desc: "Endurece o corpo reduzindo e absorvendo dano." },
    { id: "zoltan_8", hero_id: "zoltan", slot: 8, hotkey: "8", name: "Banquete de Anão", cost: 40, cd: 10000, range: 0, dmg: 0, type: "heal", anim: "anim_heal", cast: "cast", icon: "/assets/icons/it_potion_red.png", desc: "Toma um gole de destilado e cura 250 pontos de vida." }
  ];

  // Completa classes restantes (Keira, Dandelion, Lambert, Eskel) com 8 skills estruturadas
  const otherHeroes = [
    { id: "keira", base: "sk_arcane", anim: "anim_arcane" },
    { id: "dandelion", base: "sk_lute", anim: "anim_song" },
    { id: "lambert", base: "sk_crossbow", anim: "anim_arrow" },
    { id: "eskel", base: "sk_sword", anim: "anim_heavy_slash" }
  ];

  for (const o of otherHeroes) {
    for (let slot = 1; slot <= 8; slot++) {
      skills.push({
        id: `${o.id}_${slot}`,
        hero_id: o.id,
        slot: slot,
        hotkey: String(slot),
        name: `Habilidade ${o.id.toUpperCase()} ${slot}`,
        cost: slot === 1 ? 0 : 15 + slot * 5,
        cd: slot === 1 ? 800 : 2000 + slot * 800,
        range: slot === 1 ? 60 : 120,
        dmg: 1.0 + slot * 0.3,
        type: slot === 1 ? "damage" : (slot === 4 ? "buff" : (slot === 6 ? "slow" : "damage")),
        anim: o.anim,
        cast: "cast",
        icon: `/assets/icons/${o.base}.png`,
        desc: `Poder de classe nível ${slot} para ${o.id}.`
      });
    }
  }

  for (const s of skills) {
    await db.execute({
      sql: `INSERT OR REPLACE INTO skills
            (id, hero_id, key_slot, slot, hotkey, name, description, energy_cost, cooldown_ms, range, radius, damage_multiplier, effect_type, target_mode, cast_anim, animation_id, duration_ms, icon_url)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        s.id, s.hero_id, s.hotkey, s.slot, s.hotkey, s.name, s.desc,
        s.cost, s.cd, s.range, s.range > 80 ? 80 : 0, s.dmg,
        s.type, s.range > 100 ? "nearest" : "nearest", s.cast, s.anim, s.dur || 0, s.icon
      ]
    });
  }
  console.log(`-> ${skills.length} Habilidades exclusivas cadastradas.`);

  // 3. 18 Animações RPG Maker
  const animManifestPath = path.resolve("public", "assets", "animations", "manifest.json");
  if (fs.existsSync(animManifestPath)) {
    const manifest = JSON.parse(fs.readFileSync(animManifestPath, "utf-8"));
    for (const [name, meta] of Object.entries(manifest)) {
      await db.execute({
        sql: `INSERT OR REPLACE INTO animations
              (id, name, sheet_url, cell_w, cell_h, columns, frame_count, fps, blend, anchor, procedural, tint)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          `anim_${name}`, name, meta.file, meta.cell_w, meta.cell_h, meta.columns,
          meta.frame_count, meta.fps, "normal", "target", name, "#ffffff"
        ]
      });
    }
    console.log(`-> ${Object.keys(manifest).length} Animações cadastradas.`);
  }

  // 4. Tilesets (witcher_base e vizima_base)
  const tilesetFiles = ["witcher_base.json", "vizima_base.json"];
  for (const tfile of tilesetFiles) {
    const tilesetJsonPath = path.resolve("public", "assets", "tilesets", tfile);
    if (fs.existsSync(tilesetJsonPath)) {
      const tmeta = JSON.parse(fs.readFileSync(tilesetJsonPath, "utf-8"));
      await db.execute({
        sql: `INSERT OR REPLACE INTO tilesets
              (id, name, image_url, columns, tile_size, passability, overhead, names)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          tmeta.id, tmeta.name, tmeta.image, tmeta.columns, tmeta.tileSize,
          JSON.stringify(tmeta.passability || {}), JSON.stringify(tmeta.overhead || {}), JSON.stringify(tmeta.names || {})
        ]
      });
      console.log(`-> Tileset ${tmeta.id} inserido no banco.`);
    }
  }

  // 5. Bestiário de Monstros (Passive por padrão, Boss Grifo agressivo)
  const monsters = [
    { id: "m_endriuga", code: "endriuga", name: "Endriúga", type: "insectoid", max_hp: 280, attack_power: 24, defense: 12, move_speed: 70, aggro_radius: 180, attack_range: 38, attack_cooldown_ms: 1200, exp_reward: 65, sprite_key: "endriuga", behavior: "passive", scale: 1.0, is_boss: 0, icon_url: "/assets/icons/it_brain.png" },
    { id: "m_drowner", code: "endriuga", name: "Endriúga", type: "insectoid", max_hp: 280, attack_power: 24, defense: 12, move_speed: 70, aggro_radius: 180, attack_range: 38, attack_cooldown_ms: 1200, exp_reward: 65, sprite_key: "endriuga", behavior: "passive", scale: 1.0, is_boss: 0, icon_url: "/assets/icons/it_brain.png" },
    { id: "m_ghoul", code: "ghoul", name: "Ghoul Necrófago", type: "necrophage", max_hp: 220, attack_power: 26, defense: 10, move_speed: 70, aggro_radius: 180, attack_range: 38, attack_cooldown_ms: 1300, exp_reward: 50, sprite_key: "endriuga", behavior: "passive", scale: 1.0, is_boss: 0, icon_url: "/assets/icons/it_blood.png" },
    { id: "m_nekker", code: "nekker", name: "Nekker Guerreiro", type: "beast", max_hp: 95, attack_power: 16, defense: 4, move_speed: 75, aggro_radius: 150, attack_range: 32, attack_cooldown_ms: 1100, exp_reward: 25, sprite_key: "endriuga", behavior: "passive", scale: 0.9, is_boss: 0, icon_url: "/assets/icons/it_pelt.png" },
    { id: "m_werewolf", code: "lobisomem", name: "Lobisomem de Velen", type: "beast", max_hp: 650, attack_power: 52, defense: 22, move_speed: 85, aggro_radius: 220, attack_range: 45, attack_cooldown_ms: 1200, exp_reward: 180, sprite_key: "endriuga", behavior: "passive", scale: 1.3, is_boss: 0, icon_url: "/assets/icons/it_pelt.png" },
    { id: "m_leshen", code: "leshen", name: "Leshen Antigo (Boss)", type: "boss", max_hp: 1900, attack_power: 85, defense: 35, move_speed: 60, aggro_radius: 250, attack_range: 60, attack_cooldown_ms: 1800, exp_reward: 600, sprite_key: "endriuga", behavior: "passive", scale: 2.0, is_boss: 1, icon_url: "/assets/icons/it_silver_sword.png" },
    { id: "m_griffin", code: "grifo_real", name: "Grifo Real Alado (Boss do Mundo)", type: "boss", max_hp: 3200, attack_power: 110, defense: 45, move_speed: 90, aggro_radius: 300, attack_range: 65, attack_cooldown_ms: 1600, exp_reward: 1200, sprite_key: "endriuga", behavior: "aggressive", scale: 2.2, is_boss: 1, icon_url: "/assets/icons/it_amulet.png" }
  ];

  for (const m of monsters) {
    await db.execute({
      sql: `INSERT OR REPLACE INTO monsters
            (id, code, name, type, max_hp, attack_power, defense, move_speed, aggro_radius, attack_range, attack_cooldown_ms, exp_reward, sprite_key, behavior, frame_w, frame_h, scale, is_boss, icon_url)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        m.id, m.code, m.name, m.type, m.max_hp, m.attack_power, m.defense,
        m.move_speed, m.aggro_radius, m.attack_range, m.attack_cooldown_ms,
        m.exp_reward, m.sprite_key, m.behavior, 32, 48, m.scale, m.is_boss, m.icon_url
      ]
    });
  }
  console.log(`-> ${monsters.length} Monstros cadastrados.`);

  // 6. Itens e Equipamentos
  const items = [
    { id: "item_gold", code: "coroa_temeriana", name: "Coroa Temeriana", type: "currency", rarity: "comum", description: "Moeda oficial de Temeria e Redania.", value: 1, stat_bonus: "{}", icon_url: "/assets/icons/it_gold.png", max_stack: 999999, tradeable: 1 },
    { id: "item_swallow", code: "pocao_andorinha", name: "Poção Andorinha", type: "potion", rarity: "incomum", description: "Restaura 180 pontos de vida instantaneamente.", value: 45, stat_bonus: '{"heal": 180}', use_effect: '{"heal": 180}', icon_url: "/assets/icons/it_potion_red.png", max_stack: 20, tradeable: 1 },
    { id: "item_thunderbolt", code: "pocao_trovoada", name: "Poção Trovoada", type: "potion", rarity: "raro", description: "Concede +15 de ataque por 30 segundos.", value: 65, stat_bonus: '{"attack_bonus": 15}', use_effect: '{"buff": "thunderbolt", "ms": 30000, "attack": 15}', icon_url: "/assets/icons/it_potion_blue.png", max_stack: 20, tradeable: 1 },
    { id: "item_energy_pot", code: "pocao_maribor", name: "Floresta de Maribor", type: "potion", rarity: "raro", description: "Restaura 100 de energia/vigor instantaneamente.", value: 55, stat_bonus: '{"energy": 100}', use_effect: '{"energy": 100}', icon_url: "/assets/icons/it_potion_blue.png", max_stack: 20, tradeable: 1 },
    { id: "item_necro_oil", code: "oleo_necrofago", name: "Óleo contra Necrófagos", type: "oil", rarity: "incomum", description: "Aplica à espada +35% de dano contra afogadores e ghouls.", value: 75, stat_bonus: '{"vs_necro": 35}', icon_url: "/assets/icons/it_oil.png", max_stack: 10, tradeable: 1 },
    { id: "item_drowner_brain", code: "cerebro_afogador", name: "Cérebro de Afogador", type: "material", rarity: "comum", description: "Substância alquímica extraída de afogadores do leito do rio.", value: 25, stat_bonus: "{}", icon_url: "/assets/icons/it_brain.png", max_stack: 50, tradeable: 1 },
    { id: "item_ghoul_blood", code: "sangue_ghoul", name: "Sangue de Ghoul", type: "material", rarity: "incomum", description: "Ingrediente fétido de alta pureza alquímica.", value: 35, stat_bonus: "{}", icon_url: "/assets/icons/it_blood.png", max_stack: 50, tradeable: 1 },
    { id: "item_werewolf_pelt", code: "pele_lobisomem", name: "Pele de Lobisomem", type: "material", rarity: "raro", description: "Pele densa e mística com resíduo de maldição.", value: 150, stat_bonus: "{}", icon_url: "/assets/icons/it_pelt.png", max_stack: 20, tradeable: 1 },
    { id: "item_steel_sword", code: "espada_aco_temeria", name: "Espada de Aço de Temeria", type: "weapon", equip_slot: "weapon", rarity: "incomum", description: "Lâmina afiada forjada para combate contra humanos e bestas normais.", value: 180, stat_bonus: '{"attack": 12}', icon_url: "/assets/icons/it_steel_sword.png", max_stack: 1, tradeable: 1 },
    { id: "item_silver_sword", code: "espada_prata_lobo", name: "Espada de Prata da Escola do Lobo", type: "weapon", equip_slot: "weapon", rarity: "épico", description: "Lâmina de prata pura com runas de combate contra seres mágicos.", value: 450, stat_bonus: '{"attack": 25}', icon_url: "/assets/icons/it_silver_sword.png", max_stack: 1, tradeable: 1 },
    { id: "item_witcher_armor", code: "armadura_couro_lobo", name: "Gibão de Couro da Escola do Lobo", type: "armor", equip_slot: "armor", rarity: "épico", description: "Armadura reforçada com placas de aço e acolchoamento térmico.", value: 400, stat_bonus: '{"defense": 18, "hp": 120}', icon_url: "/assets/icons/it_armor.png", max_stack: 1, tradeable: 1 },
    { id: "item_wolf_amulet", code: "medalhao_lobo_prata", name: "Medalhão de Lobo de Kaer Morhen", type: "armor", equip_slot: "amulet", rarity: "lendário", description: "Vibra intensamente perto de fontes mágicas e perigos.", value: 800, stat_bonus: '{"defense": 8, "attack": 10, "energy": 50}', icon_url: "/assets/icons/it_amulet.png", max_stack: 1, tradeable: 1 },
    { id: "item_silver_ring", code: "anel_rubi_kaedwen", name: "Anel de Rubi de Kaedwen", type: "armor", equip_slot: "ring", rarity: "raro", description: "Aro nobre que amplia o fluxo de vigor em combate.", value: 250, stat_bonus: '{"energy": 40}', icon_url: "/assets/icons/it_ring.png", max_stack: 1, tradeable: 1 }
  ];

  for (const it of items) {
    await db.execute({
      sql: `INSERT OR REPLACE INTO items
            (id, code, name, type, description, value, stat_bonus, icon, rarity, equip_slot, use_effect, max_stack, tradeable, icon_url)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        it.id, it.code, it.name, it.type, it.description, it.value,
        it.stat_bonus, it.icon_url, it.rarity, it.equip_slot || null,
        it.use_effect || null, it.max_stack, it.tradeable, it.icon_url
      ]
    });
  }
  console.log(`-> ${items.length} Itens lendários cadastrados.`);

  // 7. Tabelas de Loot
  const loots = [
    { id: "l_1", monster_id: "m_drowner", item_id: "item_gold", drop_chance_percent: 85.0, min_quantity: 2, max_quantity: 6 },
    { id: "l_2", monster_id: "m_drowner", item_id: "item_drowner_brain", drop_chance_percent: 55.0, min_quantity: 1, max_quantity: 1 },
    { id: "l_3", monster_id: "m_drowner", item_id: "item_swallow", drop_chance_percent: 20.0, min_quantity: 1, max_quantity: 1 },

    { id: "l_4", monster_id: "m_ghoul", item_id: "item_gold", drop_chance_percent: 90.0, min_quantity: 4, max_quantity: 12 },
    { id: "l_5", monster_id: "m_ghoul", item_id: "item_ghoul_blood", drop_chance_percent: 65.0, min_quantity: 1, max_quantity: 2 },
    { id: "l_6", monster_id: "m_ghoul", item_id: "item_necro_oil", drop_chance_percent: 25.0, min_quantity: 1, max_quantity: 1 },

    { id: "l_7", monster_id: "m_nekker", item_id: "item_gold", drop_chance_percent: 75.0, min_quantity: 1, max_quantity: 5 },
    { id: "l_8", monster_id: "m_nekker", item_id: "item_energy_pot", drop_chance_percent: 25.0, min_quantity: 1, max_quantity: 1 },

    { id: "l_9", monster_id: "m_werewolf", item_id: "item_gold", drop_chance_percent: 100.0, min_quantity: 30, max_quantity: 70 },
    { id: "l_10", monster_id: "m_werewolf", item_id: "item_werewolf_pelt", drop_chance_percent: 100.0, min_quantity: 1, max_quantity: 2 },
    { id: "l_11", monster_id: "m_werewolf", item_id: "item_thunderbolt", drop_chance_percent: 70.0, min_quantity: 1, max_quantity: 2 },
    { id: "l_12", monster_id: "m_werewolf", item_id: "item_steel_sword", drop_chance_percent: 30.0, min_quantity: 1, max_quantity: 1 },

    { id: "l_13", monster_id: "m_leshen", item_id: "item_gold", drop_chance_percent: 100.0, min_quantity: 150, max_quantity: 350 },
    { id: "l_14", monster_id: "m_leshen", item_id: "item_silver_sword", drop_chance_percent: 50.0, min_quantity: 1, max_quantity: 1 },
    { id: "l_15", monster_id: "m_leshen", item_id: "item_silver_ring", drop_chance_percent: 40.0, min_quantity: 1, max_quantity: 1 },

    { id: "l_16", monster_id: "m_griffin", item_id: "item_gold", drop_chance_percent: 100.0, min_quantity: 500, max_quantity: 1000 },
    { id: "l_17", monster_id: "m_griffin", item_id: "item_witcher_armor", drop_chance_percent: 60.0, min_quantity: 1, max_quantity: 1 },
    { id: "l_18", monster_id: "m_griffin", item_id: "item_wolf_amulet", drop_chance_percent: 35.0, min_quantity: 1, max_quantity: 1 }
  ];

  for (const l of loots) {
    await db.execute({
      sql: `INSERT OR REPLACE INTO loot_tables
            (id, monster_id, item_id, drop_chance_percent, min_quantity, max_quantity)
            VALUES (?, ?, ?, ?, ?, ?)`,
      args: [l.id, l.monster_id, l.item_id, l.drop_chance_percent, l.min_quantity, l.max_quantity]
    });
  }
  console.log(`-> ${loots.length} Regras de loot cadastradas.`);

  // 8. Construção Procedural dos Mapas em Formato JSON (CONTRACT §2)
  function createPomarBrancoMap() {
    const w = 64;
    const h = 50;
    const ground = new Array(w * h).fill(0); // Grama normal (0)
    const decor = new Array(w * h).fill(-1);
    const over = new Array(w * h).fill(-1);
    const collision = new Array(w * h).fill(0);

    // Estrada principal de terra e pedra cortando horizontalmente (linhas 18 a 21)
    for (let x = 0; x < w; x++) {
      ground[18 * w + x] = 4; // Estrada terra
      ground[19 * w + x] = 6; // Estrada pedra
      ground[20 * w + x] = 6;
      ground[21 * w + x] = 4;
    }

    // Rio cortando verticalmente no quadrante esquerdo (x = 8 a 12)
    for (let y = 0; y < h; y++) {
      // Ponte sobre a estrada (y entre 18 e 21)
      if (y >= 18 && y <= 21) {
        ground[y * w + 8] = 46; // Ponte horizontal
        ground[y * w + 9] = 46;
        ground[y * w + 10] = 46;
        ground[y * w + 11] = 46;
        ground[y * w + 12] = 46;
      } else {
        ground[y * w + 8] = 8; // Água profunda
        ground[y * w + 9] = 8;
        ground[y * w + 10] = 8;
        ground[y * w + 11] = 8;
        ground[y * w + 12] = 8;
        collision[y * w + 8] = 1;
        collision[y * w + 9] = 1;
        collision[y * w + 10] = 1;
        collision[y * w + 11] = 1;
        collision[y * w + 12] = 1;
      }
    }

    // Casa da Vila / Taverna (x = 24 a 32, y = 10 a 16)
    for (let cx = 24; cx <= 32; cx++) {
      for (let cy = 10; cy <= 16; cy++) {
        if (cy === 10 || cy === 11) {
          decor[cy * w + cx] = 30; // Telhado
          collision[cy * w + cx] = 1;
        } else if (cy === 16 && cx === 28) {
          decor[cy * w + cx] = 36; // Porta
        } else if (cy === 16) {
          decor[cy * w + cx] = 28; // Muro
          collision[cy * w + cx] = 1;
        } else {
          ground[cy * w + cx] = 12; // Piso madeira
        }
      }
    }

    // Balcão do Leiloeiro na praça (x = 35, y = 18)
    decor[18 * w + 35] = 48;
    collision[18 * w + 35] = 1;

    // Caixa de Correio Imperial (x = 33, y = 18)
    decor[18 * w + 33] = 49;
    collision[18 * w + 33] = 1;

    // Quadro de Avisos (x = 30, y = 22)
    decor[22 * w + 30] = 50;
    collision[22 * w + 30] = 1;

    // Fogueira acesa (x = 22, y = 24)
    decor[24 * w + 22] = 42;
    collision[24 * w + 22] = 1;

    // Pomar de árvores 2x2 no topo direito (x = 40 a 58, y = 4 a 14)
    for (let tx = 40; tx < 58; tx += 4) {
      for (let ty = 4; ty < 14; ty += 4) {
        over[ty * w + tx] = 24;
        over[ty * w + tx + 1] = 25;
        decor[(ty + 1) * w + tx] = 32;
        decor[(ty + 1) * w + tx + 1] = 33;
        collision[(ty + 1) * w + tx] = 1;
        collision[(ty + 1) * w + tx + 1] = 1;
      }
    }

    return {
      width: w,
      height: h,
      tileSize: 32,
      tilesetId: "witcher_base",
      layers: { ground, decor, over },
      collision,
      playerSpawn: { x: 26, y: 22 }, // Perto da praça da taverna
      spawns: [
        { id: "sp_drowner_1", monsterId: "m_drowner", x: 6, y: 12, radius: 4, count: 3, respawnSec: 15 },
        { id: "sp_drowner_2", monsterId: "m_drowner", x: 6, y: 32, radius: 4, count: 3, respawnSec: 15 },
        { id: "sp_ghoul_1", monsterId: "m_ghoul", x: 48, y: 28, radius: 5, count: 3, respawnSec: 18 },
        { id: "sp_nekker_1", monsterId: "m_nekker", x: 52, y: 40, radius: 5, count: 4, respawnSec: 14 },
        { id: "sp_werewolf_1", monsterId: "m_werewolf", x: 18, y: 42, radius: 4, count: 1, respawnSec: 35 }
      ],
      events: [
        {
          id: "ev_leiloeiro",
          name: "Leiloeiro de Novigrad",
          x: 35,
          y: 18,
          graphic: null,
          trigger: "click",
          once: false,
          commands: [
            { type: "show_text", speaker: "Leiloeiro de Novigrad", text: "Saudações, bruxo! Traga seus espólios de caça ou dê lances nas armas de outros aventureiros." },
            { type: "open_market" }
          ]
        },
        {
          id: "ev_correio",
          name: "Posto do Correio",
          x: 33,
          y: 18,
          graphic: null,
          trigger: "click",
          once: false,
          commands: [
            { type: "show_text", speaker: "Posto do Correio Imperial", text: "Mensagens, pagamentos de leilão e recompensas reais são depositadas aqui." },
            { type: "open_mail" }
          ]
        },
        {
          id: "ev_quadro",
          name: "Quadro de Avisos",
          x: 30,
          y: 22,
          graphic: null,
          trigger: "click",
          once: false,
          commands: [
            { type: "show_text", speaker: "Quadro de Contratos", text: "CONTRATO: O Grifo Real ronda as cercanias de Pomar Branco! Monstros do rio atacam apenas se provocados. Mantenham suas espadas afiadas." }
          ]
        }
      ],
      ambient: "forest",
      bgm: null
    };
  }

  function createVizimaMap() {
    const w = 28;
    const h = 20;
    const totalTiles = w * h;
    const ground = new Array(totalTiles).fill(0);
    const decor = new Array(totalTiles).fill(-1);
    const over = new Array(totalTiles).fill(-1);
    const collision = new Array(totalTiles).fill(0);

    // 1. Pavimentação da Praça Central e Avenidas de Vizima
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (x >= 6 && x <= 21 && y >= 5 && y <= 14) {
          ground[y * w + x] = 14; // Paralelepípedo
        } else if (y >= 8 && y <= 11) {
          ground[y * w + x] = 6; // Estrada de pedra leste-oeste
        } else if (x >= 12 && x <= 15 && y >= 14) {
          ground[y * w + x] = 6; // Estrada de pedra sul
        } else {
          ground[y * w + x] = ((x * 3 + y * 7) % 5 === 0) ? 2 : (((x + y) % 2 === 0) ? 0 : 1);
        }
      }
    }

    // Pátio central em pedra lapidada nobre
    for (let y = 7; y <= 12; y++) {
      for (let x = 11; x <= 16; x++) {
        ground[y * w + x] = 13;
      }
    }

    // 2. Muralhas de Pedra e Palácio Real (Topo: y = 1 a 4, x = 6 a 21)
    for (let x = 6; x <= 21; x++) {
      for (let y = 1; y <= 4; y++) {
        if (y === 1 || y === 2) {
          decor[y * w + x] = 30; // Telhado de telhas nobre
          collision[y * w + x] = 1;
        } else if (y === 4 && (x === 13 || x === 14)) {
          decor[y * w + x] = 36; // Portão Real
        } else if (y === 4) {
          decor[y * w + x] = 28; // Muro de pedra da cidade
          collision[y * w + x] = 1;
        } else {
          ground[y * w + x] = 13;
        }
      }
    }

    // Muralhas externas laterais com portões de saída
    for (let y = 5; y <= 16; y++) {
      if (y !== 9 && y !== 10) {
        decor[y * w + 5] = 28;
        collision[y * w + 5] = 1;
        decor[y * w + 22] = 28;
        collision[y * w + 22] = 1;
      }
    }

    // 3. Elementos Vivos da Praça Central
    // Fonte Real / Poço central (x = 14, y = 10)
    decor[10 * w + 14] = 38;
    collision[10 * w + 14] = 1;

    // Balcão do Leiloeiro Real (x = 18, y = 8)
    decor[8 * w + 18] = 48;
    collision[8 * w + 18] = 1;

    // Caixa de Correio Imperial (x = 18, y = 11)
    decor[11 * w + 18] = 49;
    collision[11 * w + 18] = 1;

    // Quadro de Avisos e Contratos (x = 9, y = 10)
    decor[10 * w + 9] = 50;
    collision[10 * w + 9] = 1;

    // Fogueira acesa (x = 10, y = 13)
    decor[13 * w + 10] = 42;
    collision[13 * w + 10] = 1;

    // Barris e caixotes de comércio
    decor[7 * w + 17] = 39;
    collision[7 * w + 17] = 1;
    decor[7 * w + 18] = 40;
    collision[7 * w + 18] = 1;

    // Tenda de comércio da capital (x = 8, y = 7)
    decor[7 * w + 8] = 51;
    collision[7 * w + 8] = 1;

    return {
      width: w,
      height: h,
      tileSize: 32,
      tilesetId: "witcher_base",
      tilesetColumns: 8,
      layers: { ground, decor, over },
      collision,
      playerSpawn: { x: 14, y: 11 },
      spawns: [
        { id: "sp_endriuga_1", monsterId: "m_endriuga", x: 3, y: 15, radius: 2, count: 3, respawnSec: 15 },
        { id: "sp_endriuga_2", monsterId: "m_endriuga", x: 24, y: 15, radius: 2, count: 3, respawnSec: 15 },
        { id: "sp_endriuga_3", monsterId: "m_endriuga", x: 3, y: 5, radius: 2, count: 2, respawnSec: 15 }
      ],
      events: [
        {
          id: "ev_leiloeiro",
          name: "Leiloeiro Real de Vizima",
          x: 18,
          y: 8,
          graphic: null,
          trigger: "click",
          once: false,
          commands: [
            { type: "show_text", speaker: "Leiloeiro da Capital", text: "Saudações, bruxo! Bem-vindo ao grande mercado de Vizima. Negocie armas, troféus e pergaminhos." },
            { type: "open_market" }
          ]
        },
        {
          id: "ev_correio",
          name: "Correio Real de Teméria",
          x: 18,
          y: 11,
          graphic: null,
          trigger: "click",
          once: false,
          commands: [
            { type: "show_text", speaker: "Emissário da Corte", text: "Mensagens oficiais da coroa e pagamentos de contratos são resgatados aqui." },
            { type: "open_mail" }
          ]
        },
        {
          id: "ev_quadro",
          name: "Quadro de Editais e Contratos",
          x: 9,
          y: 10,
          graphic: null,
          trigger: "click",
          once: false,
          commands: [
            { type: "show_text", speaker: "Édito Real de Vizima", text: "CONTRATO: Endriúgas infestam os arredores das muralhas de Vizima! Recompensas em ouro para qualquer bruxo que mantiver as estradas seguras." }
          ]
        }
      ],
      ambient: "city",
      bgm: null
    };
  }

  const vizimaData = createVizimaMap();
  const vizimaJsonStr = JSON.stringify(vizimaData);

  await db.execute({
    sql: `INSERT OR REPLACE INTO maps
          (id, name, width, height, spawn_x, spawn_y, ambient_theme, draft_data, published_data, version, is_test_only)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      "vizima", "Vizima (Capital Real de Teméria)",
      vizimaData.width * 32, vizimaData.height * 32,
      vizimaData.playerSpawn.x * 32 + 16, vizimaData.playerSpawn.y * 32 + 16,
      "city", vizimaJsonStr, vizimaJsonStr, 1, 0
    ]
  });
  console.log("-> Mapa vizima cadastrado como mapa principal.");

  const pomarBrancoData = createPomarBrancoMap();
  const pomarJsonStr = JSON.stringify(pomarBrancoData);

  await db.execute({
    sql: `INSERT OR REPLACE INTO maps
          (id, name, width, height, spawn_x, spawn_y, ambient_theme, draft_data, published_data, version, is_test_only)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      "pomar_branco", "Pomar Branco (Aldeia & Vale do Rio)",
      pomarBrancoData.width * 32, pomarBrancoData.height * 32,
      pomarBrancoData.playerSpawn.x * 32 + 16, pomarBrancoData.playerSpawn.y * 32 + 16,
      "forest", pomarJsonStr, pomarJsonStr, 1, 0
    ]
  });
  console.log("-> Mapa pomar_branco cadastrado com eventos de leilão e correio.");

  // 9. World Boss (Grifo Real)
  await db.execute({
    sql: `INSERT OR REPLACE INTO world_bosses
          (id, monster_id, map_id, x, y, interval_min, duration_min, announce_text, reward_gold, reward_item_id, enabled)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      "wb_griffin", "m_griffin", "vizima", 1700, 1200,
      60, 20, "O temível Grifo Real sobrevoa os portões externos de Vizima! Todos os bruxos para as armas!",
      800, "item_witcher_armor", 1
    ]
  });

  // 10. Configurações Globais do Jogo (game_settings)
  const defaultSettings = {
    move_speed_scale: 0.62,
    exp_rate: 1.0,
    drop_rate: 1.0,
    gold_rate: 1.0,
    market_tax: 0.05,
    auction_durations: [4, 8, 12, 24],
    max_level: 50,
    start_map: "vizima",
    maintenance: false,
    motd: "Bem-vindo ao The Witcher MMO 2D. Monstros neutros atacam somente se provocados. Explore a praça real de Vizima para usar o Leiloeiro e o Correio!",
    loading_background: "/assets/bg_loading.png",
    login_background: "/assets/bg_login.png",
    loading_tips: [
      "DICA: O sinal de Igni é altamente eficaz contra monstros vulneráveis ao fogo.",
      "DICA: Lembre-se de aplicar óleos em suas espadas antes de enfrentar feras poderosas.",
      "DICA: O sinal de Quen absorve dano vital e pode salvar sua vida em momentos críticos.",
      "DICA: Monstros comuns são neutros e só atacam quando agredidos. Evite puxar muitos ao mesmo tempo.",
      "DICA: O Leiloeiro na vila permite comprar e vender itens raros entre jogadores.",
      "DICA: Verifique seu Correio na caixa vermelha para resgatar vendas do mercado e recompensas.",
      "DICA: Meditar restaura completamente sua vida e energia quando você estiver fora de combate.",
      "DICA: Ciri possui o Lampejo, permitindo atravessar obstáculos e surpreender inimigos."
    ],
    quest_tracker: {
      title: "Missões Ativas",
      contractName: "Contrato: Praga de Pomar Branco",
      description: "Afogadores e carniçais infestam o leito do rio. Extermine as feras que ameaçam os aldeões.",
      objectives: [
        { id: "obj_drowner", text: "Derrotar Afogadores no Rio", current: 0, total: 3 },
        { id: "obj_brain", text: "Coletar Cérebro de Afogador", current: 0, total: 1 }
      ],
      rewards: "50 Coroas • 150 EXP"
    }
  };

  for (const [k, v] of Object.entries(defaultSettings)) {
    await db.execute({
      sql: `INSERT OR REPLACE INTO game_settings (key, value) VALUES (?, ?)`,
      args: [k, JSON.stringify(v)]
    });
  }
  console.log("-> Configurações globais game_settings semeadas.");

  // 11. Notas de Atualização (patch_notes)
  await db.execute({
    sql: `INSERT OR REPLACE INTO patch_notes (id, version, title, body, published)
          VALUES (?, ?, ?, ?, ?)`,
    args: [
      "pn_v02", "v0.2.0", "Reconstrução Visual & Sistema MMO Completo",
      "• Reformulação da HUD com estética The Witcher 3, molduras metálicas e 8 slots de habilidades.\n• IA dos monstros ajustada para o padrão de ouro MMO: criaturas são neutras e atacam somente se provocadas.\n• Sistema de Leilão / Mercado de jogadores e Correio com recompensas.\n• Tela de transição imersiva com espada de prata, medalhão do lobo e dicas úteis.\n• Painel de Administração estilo RPG Maker expandido.",
      1
    ]
  });

  // 12. Usuário de Teste / Admin (bruxo / witcher123)
  const passwordHash = await bcrypt.hash("witcher123", 10);
  const demoUserId = "usr_geralt_demo";
  await db.execute({
    sql: `INSERT OR REPLACE INTO users (id, username, password_hash, email, is_admin)
          VALUES (?, ?, ?, ?, ?)`,
    args: [demoUserId, "bruxo", passwordHash, "geralt@kaermorhen.com", 1]
  });

  const demoCharId = "char_geralt_demo";
  await db.execute({
    sql: `INSERT OR REPLACE INTO characters
          (id, user_id, hero_id, name, level, experience, current_hp, max_hp, current_energy, max_energy, pos_x, pos_y, map_id, gold)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      demoCharId, demoUserId, "geralt", "Geralt", 1, 0,
      550, 550, 180, 180,
      vizimaData.playerSpawn.x * 32 + 16,
      vizimaData.playerSpawn.y * 32 + 16,
      "vizima", 150
    ]
  });

  // Inventário inicial para o personagem demo
  await db.execute({
    sql: `INSERT OR REPLACE INTO inventory (id, character_id, item_id, slot_index, quantity, equipped)
          VALUES (?, ?, ?, ?, ?, ?)`,
    args: ["inv_1", demoCharId, "item_swallow", 0, 5, 0]
  });
  await db.execute({
    sql: `INSERT OR REPLACE INTO inventory (id, character_id, item_id, slot_index, quantity, equipped)
          VALUES (?, ?, ?, ?, ?, ?)`,
    args: ["inv_2", demoCharId, "item_silver_sword", 1, 1, 1]
  });
  await db.execute({
    sql: `INSERT OR REPLACE INTO inventory (id, character_id, item_id, slot_index, quantity, equipped)
          VALUES (?, ?, ?, ?, ?, ?)`,
    args: ["inv_3", demoCharId, "item_witcher_armor", 2, 1, 1]
  });

  // Correio inicial de boas-vindas
  await db.execute({
    sql: `INSERT OR REPLACE INTO mail (id, to_character_id, from_name, subject, body, gold, items, read, claimed, expires_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now', '+30 days'))`,
    args: [
      "mail_welcome", demoCharId, "Vesemir de Kaer Morhen", "Bem-vindo a Pomar Branco",
      "Geralt, deixei algumas poções e coroas para seus suprimentos na estrada. Não se esqueça de consultar o quadro de avisos.",
      100, JSON.stringify([{ itemId: "item_thunderbolt", qty: 2 }]), 0, 0
    ]
  });

  console.log("=================================================");
  console.log("SEED CONCLUÍDO COM SUCESSO!");
  console.log("=================================================");
}

if (process.argv[1]?.endsWith("seed.js")) {
  seed()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
