export const SKILLS_DATA = {
  // GERALT
  geralt: {
    Q: { id: "geralt_q", name: "Ataque de Prata", cost: 0, cd: 800, range: 50, dmg: 1.3, type: "damage" },
    W: { id: "geralt_w", name: "Sinal Aard", cost: 35, cd: 3000, range: 110, dmg: 1.8, type: "knockback" },
    E: { id: "geralt_e", name: "Sinal Quen", cost: 40, cd: 6000, range: 0, dmg: 0, type: "shield", dur: 4000 },
    R: { id: "geralt_r", name: "Sinal Igni", cost: 50, cd: 5000, range: 130, dmg: 2.4, type: "burn", dur: 3000 },
    SPACE: { id: "geralt_space", name: "Meditar", cost: 0, cd: 12000, range: 0, dmg: 0, type: "meditate", dur: 3000 }
  },

  // TRISS
  triss: {
    Q: { id: "triss_q", name: "Bola de Fogo", cost: 0, cd: 1000, range: 190, dmg: 1.5, type: "projectile" },
    W: { id: "triss_w", name: "Chuva de Meteoros", cost: 60, cd: 5000, range: 160, dmg: 2.8, type: "area_damage" },
    E: { id: "triss_e", name: "Graça Curativa", cost: 45, cd: 4000, range: 140, dmg: 2.0, type: "heal" },
    R: { id: "triss_r", name: "Inferno Alquímico", cost: 85, cd: 9000, range: 170, dmg: 3.5, type: "burn", dur: 4000 }
  },

  // CIRI
  ciri: {
    Q: { id: "ciri_q", name: "Corte Zireael", cost: 0, cd: 700, range: 50, dmg: 1.4, type: "damage", critBonus: 0.35 },
    W: { id: "ciri_w", name: "Lampejo (Blink)", cost: 35, cd: 2500, range: 170, dmg: 1.6, type: "blink" },
    E: { id: "ciri_e", name: "Distorção Temporal", cost: 40, cd: 7000, range: 0, dmg: 0, type: "buff", dur: 4000 },
    R: { id: "ciri_r", name: "Chacina Dimensional", cost: 70, cd: 8000, range: 130, dmg: 4.2, type: "multistrike" }
  },

  // YENNEFER
  yennefer: {
    Q: { id: "yen_q", name: "Raio de Alzur", cost: 0, cd: 1100, range: 200, dmg: 1.7, type: "projectile" },
    W: { id: "yen_w", name: "Tempestade Elétrica", cost: 65, cd: 5000, range: 170, dmg: 2.9, type: "area_damage" },
    E: { id: "yen_e", name: "Corvos do Caos", cost: 45, cd: 5500, range: 100, dmg: 1.2, type: "shield", dur: 3500 },
    R: { id: "yen_r", name: "Portal do Caos", cost: 80, cd: 9000, range: 160, dmg: 3.2, type: "blink_damage" }
  },

  // KEIRA
  keira: {
    Q: { id: "keira_q", name: "Dardo Arcano", cost: 0, cd: 900, range: 180, dmg: 1.3, type: "projectile" },
    W: { id: "keira_w", name: "Prisão de Vinhas", cost: 50, cd: 5000, range: 140, dmg: 1.5, type: "root", dur: 2500 },
    E: { id: "keira_e", name: "Nuvem de Ilusão", cost: 35, cd: 6000, range: 120, dmg: 0, type: "debuff", dur: 4000 },
    R: { id: "keira_r", name: "Cataclismo de Metz", cost: 75, cd: 8500, range: 150, dmg: 3.1, type: "area_damage" }
  },

  // DANDELION
  dandelion: {
    Q: { id: "dand_q", name: "Balada Cortante", cost: 0, cd: 900, range: 120, dmg: 1.2, type: "projectile" },
    W: { id: "dand_w", name: "Inspiração do Bardo", cost: 45, cd: 6000, range: 200, dmg: 0, type: "buff", dur: 5000 },
    E: { id: "dand_e", name: "Sátira Desconcertante", cost: 35, cd: 5000, range: 150, dmg: 0.8, type: "debuff", dur: 4000 },
    R: { id: "dand_r", name: "Ópera da Vitória", cost: 65, cd: 9000, range: 180, dmg: 1.8, type: "heal" }
  },

  // LAMBERT
  lambert: {
    Q: { id: "lambert_q", name: "Disparo de Besta", cost: 0, cd: 850, range: 200, dmg: 1.4, type: "projectile" },
    W: { id: "lambert_w", name: "Chuva de Virotes", cost: 35, cd: 3500, range: 160, dmg: 2.1, type: "spread_damage" },
    E: { id: "lambert_e", name: "Armadilha Yrden", cost: 30, cd: 5000, range: 110, dmg: 0.5, type: "slow", dur: 4000 },
    R: { id: "lambert_r", name: "Vento do Norte", cost: 55, cd: 7500, range: 150, dmg: 2.7, type: "freeze", dur: 2500 }
  },

  // ESKEL
  eskel: {
    Q: { id: "eskel_q", name: "Pancada de Guarda", cost: 0, cd: 900, range: 45, dmg: 1.3, type: "damage" },
    W: { id: "eskel_w", name: "Elixir Andorinha", cost: 40, cd: 7000, range: 0, dmg: 0, type: "heal_buff", dur: 5000 },
    E: { id: "eskel_e", name: "Provocação & Heliotropo", cost: 35, cd: 5500, range: 130, dmg: 0, type: "taunt", dur: 4000 },
    R: { id: "eskel_r", name: "Sinal Axii em Massa", cost: 60, cd: 8000, range: 140, dmg: 1.6, type: "stun", dur: 3000 }
  },

  // ZOLTAN
  zoltan: {
    Q: { id: "zoltan_q", name: "Machadada Hendykiana", cost: 0, cd: 950, range: 45, dmg: 1.5, type: "damage" },
    W: { id: "zoltan_w", name: "Grito de Mahakam", cost: 30, cd: 4500, range: 120, dmg: 0.9, type: "slow", dur: 3500 },
    E: { id: "zoltan_e", name: "Sorte de Taberna", cost: 25, cd: 6000, range: 0, dmg: 0, type: "buff", dur: 5000 },
    R: { id: "zoltan_r", name: "Redemoinho de Machado", cost: 60, cd: 7000, range: 90, dmg: 3.4, type: "area_damage", dur: 2500 }
  },

  // SHANI
  shani: {
    Q: { id: "shani_q", name: "Bisturi Cirúrgico", cost: 0, cd: 700, range: 80, dmg: 1.2, type: "damage" },
    W: { id: "shani_w", name: "Tratamento Rápido", cost: 20, cd: 2500, range: 130, dmg: 0, type: "heal" },
    E: { id: "shani_e", name: "Unguento Medicinal", cost: 25, cd: 4500, range: 130, dmg: 0, type: "heal_buff", dur: 5000 },
    R: { id: "shani_r", name: "Medicina de Emergência", cost: 45, cd: 12000, range: 130, dmg: 0, type: "heal" }
  }
};
