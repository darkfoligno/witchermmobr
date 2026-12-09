/**
 * Registro oficial das 46 Mecânicas Exclusivas (23 heróis × 2 modos) de Alternância ([Z]).
 * Compartilhado entre Servidor Autoritativo (Node.js) e Cliente (UIManager + GameScene Phaser 3).
 * Cooldown obrigatório de alternância: 20 segundos (20000ms).
 */

export const STANCE_COOLDOWN_MS = 20000;

export const HERO_STANCES = {
  ciri: {
    mode_a: {
      key: "mode_a",
      shortLabel: "ANDORINHA",
      icon: "🕊️",
      name: "Modo Andorinha",
      desc: "+20% Vel. Movimento, +15% Esquiva e +15% Vel. Ataque.",
      color: "#68d391",
      tint: 0x68d391,
      mods: { speedMult: 1.20, dodgeChance: 0.15, atkSpeedMult: 1.15 }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "ANCESTRAL",
      icon: "✨",
      name: "Modo Sangue Ancestral",
      desc: "+25% Poder Mágico, +15% Chance Crítica em skills e +15% penetração mágica.",
      color: "#38b2ac",
      tint: 0x38b2ac,
      mods: { magicAtkMult: 1.25, critBonus: 0.15, magicPenPct: 0.15, greenTrail: true }
    }
  },
  dandelion: {
    mode_a: {
      key: "mode_a",
      shortLabel: "AVENTUREIRO",
      icon: "🗡️",
      name: "Modo Aventureiro",
      desc: "+15% Vel. Movimento, +15% Esquiva e +20% dano contra alvos com debuff.",
      color: "#f6e05e",
      tint: 0xf6e05e,
      mods: { speedMult: 1.15, dodgeChance: 0.15, vsDebuffedDmgMult: 1.20 }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "TEATRAL",
      icon: "🎭",
      name: "Modo Teatral",
      desc: "+25% alcance/duração de buffs em área e +20% regen de energia.",
      color: "#f687b3",
      tint: 0xf687b3,
      mods: { rangeMult: 1.25, buffDurationMult: 1.25, energyRegenMult: 1.20, healMult: 1.25 }
    }
  },
  eskel: {
    mode_a: {
      key: "mode_a",
      shortLabel: "ARCANO",
      icon: "🔷",
      name: "Modo Arcano",
      desc: "+25% Dano de Sinais/Poder Mágico, -15% cooldown nos Sinais e efeitos ampliados.",
      color: "#63b3ed",
      tint: 0x63b3ed,
      mods: { magicAtkMult: 1.25, magicDmgMult: 1.25, signCdMult: 0.85, debuffDurationMult: 1.20 }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "TANK",
      icon: "🐺",
      name: "Modo Tank",
      desc: "+25% DEF Física e Mágica, -15% dano recebido e +25% absorção em escudos.",
      color: "#a0aec0",
      tint: 0xa0aec0,
      mods: { defMult: 1.25, magicDefMult: 1.25, damageTakenMult: 0.85, shieldMult: 1.25 }
    }
  },
  geralt: {
    mode_a: {
      key: "mode_a",
      shortLabel: "CAÇADOR",
      icon: "🐺",
      name: "Modo Caçador",
      desc: "+20% dano em área, +20% dano contra monstros e +15% regen de energia.",
      color: "#63b3ed",
      tint: 0x63b3ed,
      mods: { aoeDmgMult: 1.20, dmgMult: 1.20, energyRegenMult: 1.15 }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "1VS1",
      icon: "⚔️",
      name: "Modo 1VS1",
      desc: "+25% dano em alvo único, +18% Chance Crítica e +20% penetração de armadura.",
      color: "#ecc94b",
      tint: 0xecc94b,
      mods: { singleTargetDmgMult: 1.25, critBonus: 0.18, armorPenPct: 0.20 }
    }
  },
  keira: {
    mode_a: {
      key: "mode_a",
      shortLabel: "SUPORTE",
      icon: "🌿",
      name: "Modo Suporte",
      desc: "+25% cura realizada, +20% força de escudos em aliados e +10% DEF Mágica.",
      color: "#68d391",
      tint: 0x68d391,
      mods: { healMult: 1.25, shieldMult: 1.20, magicDefMult: 1.10 }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "MÍSTICA",
      icon: "⚡",
      name: "Modo Mística",
      desc: "+25% Poder Mágico, +15% Dano Crítico Mágico e +20% dano em raios/invocações.",
      color: "#b794f4",
      tint: 0xb794f4,
      mods: { magicAtkMult: 1.25, critDmgAdd: 0.15, dmgMult: 1.20 }
    }
  },
  lambert: {
    mode_a: {
      key: "mode_a",
      shortLabel: "LADINO",
      icon: "🗡️",
      name: "Modo Ladino",
      desc: "+20% Chance Crítica, +25% Dano Crítico, +15% Vel. Mov. e +20% dano sob CC.",
      color: "#ed8936",
      tint: 0xed8936,
      mods: { critBonus: 0.20, critDmgAdd: 0.25, speedMult: 1.15, vsCcDmgMult: 1.20 }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "RANGER",
      icon: "🏹",
      name: "Modo Ranger",
      desc: "+25% alcance de ataque, +20% dano à distância e armadilhas Yrden duram +3s.",
      color: "#68d391",
      tint: 0x68d391,
      mods: { rangeMult: 1.25, dmgMult: 1.20, yrdenExtraMs: 3000 }
    }
  },
  triss: {
    mode_a: {
      key: "mode_a",
      shortLabel: "PIROMANTE",
      icon: "🔥",
      name: "Modo Piromante",
      desc: "+28% Poder Mágico de fogo, +30% dano de queimadura e +15% raio em áreas.",
      color: "#f56565",
      tint: 0xf56565,
      mods: { magicAtkMult: 1.28, burnDmgMult: 1.30, aoeRadiusMult: 1.15 }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "SUPORTE",
      icon: "💖",
      name: "Modo Suporte",
      desc: "+25% cura em Cauterização, +20% escudo de brasas e +15% DEF Mágica.",
      color: "#f6ad55",
      tint: 0xf6ad55,
      mods: { healMult: 1.25, shieldMult: 1.20, magicDefMult: 1.15 }
    }
  },
  yennefer: {
    mode_a: {
      key: "mode_a",
      shortLabel: "ARETUZA",
      icon: "🔮",
      name: "Modo Aretuza",
      desc: "+20% regen de energia, -15% cooldown de skills e +20% duração de controle.",
      color: "#9f7aea",
      tint: 0x9f7aea,
      mods: { energyRegenMult: 1.20, cdMult: 0.85, debuffDurationMult: 1.20 }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "CAOS",
      icon: "🌩️",
      name: "Modo Caos",
      desc: "+30% Poder Mágico e +20% Dano Crítico Mágico (com -12% DEF Física).",
      color: "#d53f8c",
      tint: 0xd53f8c,
      mods: { magicAtkMult: 1.30, critDmgAdd: 0.20, defMult: 0.88 }
    }
  },
  zoltan: {
    mode_a: {
      key: "mode_a",
      shortLabel: "DPS",
      icon: "🪓",
      name: "Modo DPS",
      desc: "+25% Ataque Físico, +15% Chance Crítica e +25% dano de sangramento.",
      color: "#f56565",
      tint: 0xf56565,
      mods: { physAtkMult: 1.25, critBonus: 0.15, bleedDmgMult: 1.25 }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "TANK",
      icon: "🛡️",
      name: "Modo Tank",
      desc: "+25% DEF Física, +15% HP Máximo efetivo e +25% resistência a CC.",
      color: "#ecc94b",
      tint: 0xecc94b,
      mods: { defMult: 1.25, hpMult: 1.15, debuffResBonus: 25 }
    }
  },
  cerys: {
    mode_a: {
      key: "mode_a",
      shortLabel: "ESCUDEIRA",
      icon: "🛡️",
      name: "Modo Escudeira",
      desc: "+25% DEF Física, +25% potência de escudos e +15% bloqueio/reflexão.",
      color: "#63b3ed",
      tint: 0x63b3ed,
      mods: { defMult: 1.25, shieldMult: 1.25, counterHitPct: 0.15, damageTakenMult: 0.85 }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "ESTRATEGISTA",
      icon: "⚔️",
      name: "Modo Estrategista",
      desc: "+15% Vel. Ataque, +15% dano e -15% cooldown tático.",
      color: "#f6ad55",
      tint: 0xf6ad55,
      mods: { atkSpeedMult: 1.15, dmgMult: 1.15, cdMult: 0.85 }
    }
  },
  dettlaff: {
    mode_a: {
      key: "mode_a",
      shortLabel: "VAMPIRO",
      icon: "🦇",
      name: "Modo Vampiro",
      desc: "+20% Vel. Movimento, +15% Roubo de Vida e +15% Esquiva.",
      color: "#9f7aea",
      tint: 0x9f7aea,
      mods: { speedMult: 1.20, lifestealPct: 0.15, dodgeChance: 0.15 }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "FERA",
      icon: "🩸",
      name: "Modo Fera de Beauclair",
      desc: "+28% ATK Físico/Mágico, +20% Dano Crítico, +25% sangramento (-10% DEF).",
      color: "#e53e3e",
      tint: 0xe53e3e,
      mods: { physAtkMult: 1.28, magicAtkMult: 1.28, critDmgAdd: 0.20, bleedDmgMult: 1.25, defMult: 0.90 }
    }
  },
  filippa: {
    mode_a: {
      key: "mode_a",
      shortLabel: "CORUJA",
      icon: "🦉",
      name: "Modo Coruja",
      desc: "+25% Vel. Movimento, +20% Esquiva e +20% alcance/regen de energia.",
      color: "#b794f4",
      tint: 0xb794f4,
      mods: { speedMult: 1.25, dodgeChance: 0.20, rangeMult: 1.20, energyRegenMult: 1.20 }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "CONJURADORA",
      icon: "🔮",
      name: "Modo Conjuradora",
      desc: "+28% Poder Mágico e a Coruja Arcana dispara 30% mais rápido com +25% dano.",
      color: "#d53f8c",
      tint: 0xd53f8c,
      mods: { magicAtkMult: 1.28, owlFast: true, owlDmgMult: 1.25 }
    }
  },
  fringilla: {
    mode_a: {
      key: "mode_a",
      shortLabel: "ILUSIONISTA",
      icon: "👁️",
      name: "Modo Ilusionista",
      desc: "+20% Esquiva e +25% duração de invisibilidade, cegueira e escudos.",
      color: "#805ad5",
      tint: 0x805ad5,
      mods: { dodgeChance: 0.20, buffDurationMult: 1.25, debuffDurationMult: 1.25 }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "DPS",
      icon: "🌑",
      name: "Modo DPS",
      desc: "+26% Poder Mágico, +18% penetração mágica e +20% dano em multi-hits.",
      color: "#e53e3e",
      tint: 0xe53e3e,
      mods: { magicAtkMult: 1.26, magicPenPct: 0.18, dmgMult: 1.20 }
    }
  },
  hjalmar: {
    mode_a: {
      key: "mode_a",
      shortLabel: "BERSERKER",
      icon: "🪓",
      name: "Modo Berseker",
      desc: "+22% Ataque Físico, +15% dano contra Bosses e +12% Roubo de Vida.",
      color: "#e53e3e",
      tint: 0xe53e3e,
      mods: { physAtkMult: 1.22, bossDmgMult: 1.15, lifestealPct: 0.12 }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "FRENESI",
      icon: "🔥",
      name: "Modo Frenesi",
      desc: "+30% Vel. Ataque e +20% Chance Crítica escalando com HP perdido (-15% DEF).",
      color: "#f6ad55",
      tint: 0xf6ad55,
      mods: { atkSpeedMult: 1.30, critBonus: 0.20, missingHpScaleMax: 0.35, defMult: 0.85 }
    }
  },
  letho: {
    mode_a: {
      key: "mode_a",
      shortLabel: "HÍBRIDO",
      icon: "🧪",
      name: "Modo Híbrido",
      desc: "+18% Ataque Físico, +22% Poder Mágico e +20% dano de veneno.",
      color: "#48bb78",
      tint: 0x48bb78,
      mods: { physAtkMult: 1.18, magicAtkMult: 1.22, poisonDmgMult: 1.20 }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "SINGLE DPS",
      icon: "🗡️",
      name: "Modo Single DPS",
      desc: "+28% dano em alvo único, +20% Dano Crítico e +25% execução (<40% HP).",
      color: "#c53030",
      tint: 0xc53030,
      mods: { singleTargetDmgMult: 1.28, critDmgAdd: 0.20, executeBelow40Mult: 1.25 }
    }
  },
  morkvarg: {
    mode_a: {
      key: "mode_a",
      shortLabel: "CLÉRIGO",
      icon: "✨",
      name: "Modo Clérigo",
      desc: "+25% regen de HP, +20% DEF Mágica e +25% cura ampliada.",
      color: "#68d391",
      tint: 0x68d391,
      mods: { hpRegenMult: 1.25, magicDefMult: 1.20, healMult: 1.25 }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "AMALDIÇOADO",
      icon: "🐺",
      name: "Modo Amaldiçoado",
      desc: "+28% Ataque Físico, +20% Vel. Ataque e +18% Roubo de Vida.",
      color: "#e53e3e",
      tint: 0xe53e3e,
      mods: { physAtkMult: 1.28, atkSpeedMult: 1.20, lifestealPct: 0.18 }
    }
  },
  olgierd: {
    mode_a: {
      key: "mode_a",
      shortLabel: "ESPADACHIM",
      icon: "⚔️",
      name: "Modo Espadachim",
      desc: "+25% Ataque Físico, +20% Vel. Ataque e +15% Chance Crítica.",
      color: "#ed8936",
      tint: 0xed8936,
      mods: { physAtkMult: 1.25, atkSpeedMult: 1.20, critBonus: 0.15 }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "IMORTAL",
      icon: "💀",
      name: "Modo Imortal",
      desc: "+25% redução de dano, +20% aparar/reflexão e regen contínua (<50% HP).",
      color: "#a0aec0",
      tint: 0xa0aec0,
      mods: { damageTakenMult: 0.75, counterHitPct: 0.20, combatRegenPctPerSec: 0.025 }
    }
  },
  priscilla: {
    mode_a: {
      key: "mode_a",
      shortLabel: "INSPIRADORA",
      icon: "💖",
      name: "Modo Inspiradora",
      desc: "+25% cura, escudos e regen em aliados e +15% DEF.",
      color: "#f687b3",
      tint: 0xf687b3,
      mods: { healMult: 1.25, shieldMult: 1.25, defMult: 1.15 }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "TROVADORA",
      icon: "🎵",
      name: "Modo Trovadora",
      desc: "+25% Dano Mágico sônico, +20% duração de slow/silence e -15% cooldown.",
      color: "#f6e05e",
      tint: 0xf6e05e,
      mods: { magicDmgMult: 1.25, debuffDurationMult: 1.20, cdMult: 0.85 }
    }
  },
  regis: {
    mode_a: {
      key: "mode_a",
      shortLabel: "VERSÁTIL",
      icon: "🧪",
      name: "Modo Versátil",
      desc: "+22% cura, +15% Vel. Movimento e +15% duração de debuffs.",
      color: "#a0aec0",
      tint: 0xa0aec0,
      mods: { healMult: 1.22, speedMult: 1.15, debuffDurationMult: 1.15 }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "TESHAM MUTNA",
      icon: "🦇",
      name: "Modo Tesham Mutna",
      desc: "+28% ATK Mágico/Físico, +22% Roubo de Vida e +20% dano em alvos marcados.",
      color: "#e53e3e",
      tint: 0xe53e3e,
      mods: { magicAtkMult: 1.28, physAtkMult: 1.28, lifestealPct: 0.22, vsMarkedDmgMult: 1.20 }
    }
  },
  shani: {
    mode_a: {
      key: "mode_a",
      shortLabel: "CURANDEIRA",
      icon: "⚕️",
      name: "Modo Curandeira",
      desc: "+30% cura realizada, +20% força de escudos e -15% cooldown de cura.",
      color: "#68d391",
      tint: 0x68d391,
      mods: { healMult: 1.30, shieldMult: 1.20, healCdMult: 0.85 }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "HERBALISTA",
      icon: "☠️",
      name: "Modo Herbalista",
      desc: "+28% dano de veneno/sangramento, +20% Poder Mágico e +20% em combos tóxicos.",
      color: "#48bb78",
      tint: 0x48bb78,
      mods: { poisonDmgMult: 1.28, bleedDmgMult: 1.28, magicAtkMult: 1.20, vsDebuffedDmgMult: 1.20 }
    }
  },
  dijkstra: {
    mode_a: {
      key: "mode_a",
      shortLabel: "DIPLOMATA",
      icon: "🕵️",
      name: "Modo Diplomata",
      desc: "+25% duração de debuffs/controle, +20% escudos e -15% cooldown tático.",
      color: "#ecc94b",
      tint: 0xecc94b,
      mods: { debuffDurationMult: 1.25, shieldMult: 1.20, cdMult: 0.85 }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "ANTI-MAGIA",
      icon: "🛡️",
      name: "Modo Anti-Magia",
      desc: "+35% DEF Mágica, -25% dano mágico recebido e silêncio/controle prolongado.",
      color: "#63b3ed",
      tint: 0x63b3ed,
      mods: { magicDefMult: 1.35, magicDamageTakenMult: 0.75, elemResBonus: 20, debuffDurationMult: 1.20 }
    }
  },
  syanna: {
    mode_a: {
      key: "mode_a",
      shortLabel: "HÍBRIDA",
      icon: "🗡️",
      name: "Modo Híbrida",
      desc: "+20% Ataque Físico, +20% dano de veneno/sangramento e +15% Chance Crítica.",
      color: "#e53e3e",
      tint: 0xe53e3e,
      mods: { physAtkMult: 1.20, poisonDmgMult: 1.20, bleedDmgMult: 1.20, critBonus: 0.15 }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "FANTASIA",
      icon: "🎀",
      name: "Modo Fantasia",
      desc: "+25% Esquiva, +20% Vel. Movimento e +25% duração de invisibilidade e regen.",
      color: "#f687b3",
      tint: 0xf687b3,
      mods: { dodgeChance: 0.25, speedMult: 1.20, buffDurationMult: 1.25, energyRegenMult: 1.20 }
    }
  },
  vlodimir: {
    mode_a: {
      key: "mode_a",
      shortLabel: "FANTASMA",
      icon: "👻",
      name: "Modo Fantasma",
      desc: "+25% Esquiva, +20% Vel. Movimento e +30% resistência a CC.",
      color: "#90cdf4",
      tint: 0x90cdf4,
      mods: { dodgeChance: 0.25, speedMult: 1.20, debuffResBonus: 30 }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "POLTERGEIST",
      icon: "💀",
      name: "Modo Poltergeist",
      desc: "+28% Poder Mágico/Físico espectral, +20% dano em área e +1.5s de medo.",
      color: "#b794f4",
      tint: 0xb794f4,
      mods: { magicAtkMult: 1.28, physAtkMult: 1.28, aoeDmgMult: 1.20, fearExtraMs: 1500 }
    }
  }
};

export function getHeroStanceConfig(heroId, stanceKey = "mode_a") {
  const cleanHero = String(heroId || "geralt").toLowerCase();
  const entry = HERO_STANCES[cleanHero] || HERO_STANCES.geralt;
  const normalized = (stanceKey === "mode_b" || stanceKey === "silver" || stanceKey === "strong")
    ? "mode_b"
    : "mode_a";
  return entry[normalized] || entry.mode_a;
}

export function getHeroBothStances(heroId) {
  const cleanHero = String(heroId || "geralt").toLowerCase();
  return HERO_STANCES[cleanHero] || HERO_STANCES.geralt;
}
