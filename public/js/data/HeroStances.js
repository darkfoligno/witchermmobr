/**
 * Registro oficial das 23 Mecânicas Exclusivas de Alternância de Postura/Modo ([Z]).
 * Compartilhado entre Servidor Autoritativo (Node.js) e Cliente (UIManager + GameScene Phaser 3).
 * Cada herói possui 2 modos exclusivos: "mode_a" (padrão) e "mode_b".
 */

export const HERO_STANCES = {
  cerys: {
    mode_a: {
      key: "mode_a",
      shortLabel: "ESCUDO",
      icon: "🛡️",
      name: "Modo Escudo de Skellige",
      desc: "+20% redução de dano recebido e bloqueio elevado.",
      color: "#63b3ed",
      tint: 0x63b3ed,
      mods: { damageTakenMult: 0.80, defMult: 1.15 }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "FÚRIA",
      icon: "⚔️",
      name: "Modo Fúria de An Craite",
      desc: "+15% velocidade de ataque e +18% dano corpo a corpo.",
      color: "#f6ad55",
      tint: 0xf6ad55,
      mods: { dmgMult: 1.18, cdMult: 0.85 }
    }
  },
  ciri: {
    mode_a: {
      key: "mode_a",
      shortLabel: "ZIREAEL",
      icon: "🗡️",
      name: "Modo Zireael",
      desc: "+20% chance de acerto crítico com a lâmina élfica.",
      color: "#68d391",
      tint: 0x68d391,
      mods: { critBonus: 0.20, dmgMult: 1.10 }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "ANCESTRAL",
      icon: "✨",
      name: "Modo Sangue Ancestral",
      desc: "-25% recarga em dashes/blinks e rastro esmeralda dimensional.",
      color: "#38b2ac",
      tint: 0x38b2ac,
      mods: { mobilityCdMult: 0.75, speedMult: 1.15, greenTrail: true }
    }
  },
  dandelion: {
    mode_a: {
      key: "mode_a",
      shortLabel: "BALADA",
      icon: "🎵",
      name: "Modo Balada Inspiradora",
      desc: "+25% potência de curas, escudos e buffs em aliados.",
      color: "#f6e05e",
      tint: 0xf6e05e,
      mods: { healMult: 1.25, buffDurationMult: 1.25 }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "SÁTIRA",
      icon: "🎭",
      name: "Modo Sátira Cortante",
      desc: "+20% dano sônico e +25% duração de debuffs.",
      color: "#f687b3",
      tint: 0xf687b3,
      mods: { dmgMult: 1.20, debuffDurationMult: 1.25 }
    }
  },
  dettlaff: {
    mode_a: {
      key: "mode_a",
      shortLabel: "NOBRE",
      icon: "🦇",
      name: "Modo Nobre Sombrio",
      desc: "+20% velocidade de movimento e +25% dano de sangramento.",
      color: "#9f7aea",
      tint: 0x9f7aea,
      mods: { speedMult: 1.20, bleedDmgMult: 1.25 }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "BESTA",
      icon: "🩸",
      name: "Modo Besta de Beauclair",
      desc: "+25% dano em área (AoE) e +12% roubo de vida.",
      color: "#e53e3e",
      tint: 0xe53e3e,
      mods: { aoeDmgMult: 1.25, dmgMult: 1.15, lifestealPct: 0.12 }
    }
  },
  dijkstra: {
    mode_a: {
      key: "mode_a",
      shortLabel: "REDE",
      icon: "🕵️",
      name: "Modo Rede de Novigrad",
      desc: "+25% dano de capangas/armadilhas e +25% duração de debuffs.",
      color: "#ecc94b",
      tint: 0xecc94b,
      mods: { trapMinionDmgMult: 1.25, debuffDurationMult: 1.25 }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "SUJO",
      icon: "🦯",
      name: "Modo Golpe Sujo",
      desc: "+25% dano corpo a corpo e +30% duração de atordoamentos.",
      color: "#a0aec0",
      tint: 0xa0aec0,
      mods: { dmgMult: 1.25, stunDurationMult: 1.30 }
    }
  },
  eskel: {
    mode_a: {
      key: "mode_a",
      shortLabel: "GUARDA",
      icon: "🐺",
      name: "Modo Guarda de Kaer Morhen",
      desc: "+25% defesa total e contra-ataque automático ao bloquear.",
      color: "#a0aec0",
      tint: 0xa0aec0,
      mods: { defMult: 1.25, counterHitPct: 0.30 }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "SINAIS",
      icon: "🔷",
      name: "Modo Sinais Potencializados",
      desc: "+20% alcance, dano e duração dos Sinais de Bruxo.",
      color: "#63b3ed",
      tint: 0x63b3ed,
      mods: { rangeMult: 1.20, magicDmgMult: 1.20, debuffDurationMult: 1.20 }
    }
  },
  filippa: {
    mode_a: {
      key: "mode_a",
      shortLabel: "ARQUIMAGA",
      icon: "🔮",
      name: "Modo Arquimaga",
      desc: "+20% dano mágico e +15% alcance de feitiços.",
      color: "#d53f8c",
      tint: 0xd53f8c,
      mods: { magicDmgMult: 1.20, dmgMult: 1.20, rangeMult: 1.15 }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "CORUJA",
      icon: "🦉",
      name: "Modo Coruja",
      desc: "+35% velocidade de movimento e +20% chance de esquiva.",
      color: "#b794f4",
      tint: 0xb794f4,
      mods: { speedMult: 1.35, dodgeChance: 0.20 }
    }
  },
  fringilla: {
    mode_a: {
      key: "mode_a",
      shortLabel: "ILUSÃO",
      icon: "🪞",
      name: "Modo Véu de Ilusão",
      desc: "+20% esquiva e +25% dano de clones e espelhos ilusórios.",
      color: "#9f7aea",
      tint: 0x9f7aea,
      mods: { dodgeChance: 0.20, cloneDmgMult: 1.25 }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "TOUSSAINT",
      icon: "🔥",
      name: "Modo Fogo de Toussaint",
      desc: "+22% dano arcano e de fogo em área.",
      color: "#ed8936",
      tint: 0xed8936,
      mods: { dmgMult: 1.22, aoeDmgMult: 1.22 }
    }
  },
  geralt: {
    mode_a: {
      key: "mode_a",
      shortLabel: "RÁPIDO",
      icon: "⚔️",
      name: "Modo Estilo Rápido",
      desc: "+20% velocidade de ataque e aplica sangramento nos golpes.",
      color: "#e2e8f0",
      tint: 0xe2e8f0,
      mods: { cdMult: 0.82, onHitBleedChance: 0.45, dmgMult: 1.10 }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "FORTE",
      icon: "🗡️",
      name: "Modo Estilo Forte / Sinais",
      desc: "+20% dano pesado e -20% tempo de recarga nos Sinais.",
      color: "#f6ad55",
      tint: 0xf6ad55,
      mods: { dmgMult: 1.20, signCdMult: 0.80 }
    }
  },
  hjalmar: {
    mode_a: {
      key: "mode_a",
      shortLabel: "GIGANTES",
      icon: "🪓",
      name: "Modo Caçador de Gigantes",
      desc: "+25% dano brutal direto (+35% contra chefes e elites).",
      color: "#fbd38d",
      tint: 0xfbd38d,
      mods: { dmgMult: 1.25, bossDmgMult: 1.35 }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "FRENESI",
      icon: "💢",
      name: "Modo Frenesi de Undvik",
      desc: "Até +30% velocidade de ataque e dano conforme perde vida.",
      color: "#f56565",
      tint: 0xf56565,
      mods: { missingHpScaleMax: 0.35 }
    }
  },
  keira: {
    mode_a: {
      key: "mode_a",
      shortLabel: "TROVÃO",
      icon: "⚡",
      name: "Modo Relâmpago da Loja",
      desc: "Feitiços ricocheteiam para +1 inimigo próximo causando 35% do dano.",
      color: "#63b3ed",
      tint: 0x63b3ed,
      mods: { extraChainBounce: 1, dmgMult: 1.12 }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "LÂMPADA",
      icon: "🏮",
      name: "Modo Lâmpada Mágica",
      desc: "Revela inimigos invisíveis e concede escudo de 12% do HP máximo ao conjurar.",
      color: "#faf089",
      tint: 0xfaf089,
      mods: { revealStealth: true, castShieldPct: 0.12 }
    }
  },
  lambert: {
    mode_a: {
      key: "mode_a",
      shortLabel: "BOMBAS",
      icon: "💣",
      name: "Modo Besta e Bombas",
      desc: "+20% alcance e +22% dano em disparos de besta e bombas.",
      color: "#f6ad55",
      tint: 0xf6ad55,
      mods: { rangeMult: 1.20, dmgMult: 1.22 }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "LÂMINA",
      icon: "🧪",
      name: "Modo Espada Ágil",
      desc: "+20% velocidade corpo a corpo e aplica veneno nos ataques.",
      color: "#68d391",
      tint: 0x68d391,
      mods: { cdMult: 0.82, onHitPoisonChance: 0.50, speedMult: 1.12 }
    }
  },
  letho: {
    mode_a: {
      key: "mode_a",
      shortLabel: "REGICIDA",
      icon: "🐍",
      name: "Modo Regicida",
      desc: "+25% dano contra alvo único e toxinas letais amplificadas.",
      color: "#48bb78",
      tint: 0x48bb78,
      mods: { singleTargetDmgMult: 1.25, poisonDmgMult: 1.25 }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "COLOSSO",
      icon: "🗿",
      name: "Modo Colosso da Víbora",
      desc: "Imune a empurrões, +20% defesa e +20% redução de dano.",
      color: "#718096",
      tint: 0x718096,
      mods: { knockbackImmune: true, defMult: 1.20, damageTakenMult: 0.82 }
    }
  },
  morkvarg: {
    mode_a: {
      key: "mode_a",
      shortLabel: "FOME",
      icon: "🍖",
      name: "Modo Fome Eterna",
      desc: "Regenera 2% da vida máxima por segundo mesmo em combate.",
      color: "#68d391",
      tint: 0x68d391,
      mods: { combatRegenPctPerSec: 0.02 }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "FERA",
      icon: "🐺",
      name: "Modo Fera de Freya",
      desc: "+25% velocidade de ataque e +25% dano de sangramento.",
      color: "#e53e3e",
      tint: 0xe53e3e,
      mods: { cdMult: 0.78, dmgMult: 1.20, bleedDmgMult: 1.25 }
    }
  },
  olgierd: {
    mode_a: {
      key: "mode_a",
      shortLabel: "REDÂNIA",
      icon: "⚜️",
      name: "Modo Nobre de Redânia",
      desc: "+20% chance crítica e contra-ataque ao aparar golpes.",
      color: "#f6e05e",
      tint: 0xf6e05e,
      mods: { critBonus: 0.20, counterHitPct: 0.25 }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "PEDRA",
      icon: "🖤",
      name: "Modo Coração de Pedra",
      desc: "Imune a sangramento/veneno e +18% dano sombrio e redução de dano.",
      color: "#f56565",
      tint: 0xf56565,
      mods: { bleedPoisonImmune: true, dmgMult: 1.18, damageTakenMult: 0.88 }
    }
  },
  priscilla: {
    mode_a: {
      key: "mode_a",
      shortLabel: "CANÇÃO",
      icon: "🎶",
      name: "Modo Canção do Lobo",
      desc: "Habilidades curam aliados próximos e restauram +8 de energia.",
      color: "#68d391",
      tint: 0x68d391,
      mods: { castAllyHealPct: 0.06, castEnergyRefund: 8, healMult: 1.20 }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "ACORDE",
      icon: "🎻",
      name: "Modo Acorde Dissonante",
      desc: "+22% dano sônico e aplica 25% de lentidão aos inimigos atingidos.",
      color: "#b794f4",
      tint: 0xb794f4,
      mods: { dmgMult: 1.22, onHitSlowMs: 2200 }
    }
  },
  regis: {
    mode_a: {
      key: "mode_a",
      shortLabel: "CIRURGIÃO",
      icon: "⚗️",
      name: "Modo Cirurgião-Barbeiro",
      desc: "+25% cura/purificação e +25% duração de controle de grupo.",
      color: "#4fd1c5",
      tint: 0x4fd1c5,
      mods: { healMult: 1.25, debuffDurationMult: 1.25 }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "SANGUE",
      icon: "🧛",
      name: "Modo Sede de Sangue",
      desc: "+20% dano de garras e +15% roubo de vida vampírico.",
      color: "#e53e3e",
      tint: 0xe53e3e,
      mods: { dmgMult: 1.20, lifestealPct: 0.15 }
    }
  },
  shani: {
    mode_a: {
      key: "mode_a",
      shortLabel: "TRIAGEM",
      icon: "⚕️",
      name: "Modo Triagem de Guerra",
      desc: "+25% potência de cura e -15% tempo de recarga em habilidades.",
      color: "#68d391",
      tint: 0x68d391,
      mods: { healMult: 1.25, cdMult: 0.85 }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "TOXINAS",
      icon: "🗡️",
      name: "Modo Bisturi e Toxinas",
      desc: "+25% dano de adaga e toxinas alquímicas.",
      color: "#48bb78",
      tint: 0x48bb78,
      mods: { dmgMult: 1.25, poisonDmgMult: 1.25, onHitPoisonChance: 0.45 }
    }
  },
  syanna: {
    mode_a: {
      key: "mode_a",
      shortLabel: "INTRIGA",
      icon: "👑",
      name: "Modo Intriga da Corte",
      desc: "+20% esquiva e +20% dano de adagas e venenos.",
      color: "#9f7aea",
      tint: 0x9f7aea,
      mods: { dodgeChance: 0.20, dmgMult: 1.20, poisonDmgMult: 1.20 }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "FÁBULAS",
      icon: "🎀",
      name: "Modo Terra das Mil Fábulas",
      desc: "+25% chance crítica e +30% multiplicador de dano crítico.",
      color: "#f687b3",
      tint: 0xf687b3,
      mods: { critBonus: 0.25, critDmgAdd: 0.30 }
    }
  },
  triss: {
    mode_a: {
      key: "mode_a",
      shortLabel: "SODDEN",
      icon: "🔥",
      name: "Modo Chama de Sodden",
      desc: "+30% dano e duração de queimaduras contínuas.",
      color: "#f6ad55",
      tint: 0xf6ad55,
      mods: { burnDmgMult: 1.30, debuffDurationMult: 1.30, dmgMult: 1.12 }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "METEORO",
      icon: "☄️",
      name: "Modo Meteoro Arcano",
      desc: "+25% dano explosivo instantâneo de fogo.",
      color: "#f56565",
      tint: 0xf56565,
      mods: { dmgMult: 1.25, critBonus: 0.10 }
    }
  },
  vlodimir: {
    mode_a: {
      key: "mode_a",
      shortLabel: "GALANTE",
      icon: "🍷",
      name: "Modo Galanteador",
      desc: "+20% esquiva e +15% velocidade de movimento.",
      color: "#90cdf4",
      tint: 0x90cdf4,
      mods: { dodgeChance: 0.20, speedMult: 1.15 }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "FANTASMA",
      icon: "👻",
      name: "Modo Lâmina Fantasma",
      desc: "Ignora 35% da armadura inimiga e +15% dano espectral.",
      color: "#63b3ed",
      tint: 0x63b3ed,
      mods: { armorPenPct: 0.35, dmgMult: 1.15 }
    }
  },
  yennefer: {
    mode_a: {
      key: "mode_a",
      shortLabel: "ARETUZA",
      icon: "🌩️",
      name: "Modo Tempestade de Aretuza",
      desc: "+20% dano elétrico e arcano em área.",
      color: "#90cdf4",
      tint: 0x90cdf4,
      mods: { dmgMult: 1.20, aoeDmgMult: 1.20 }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "PROIBIDA",
      icon: "🐦‍⬛",
      name: "Modo Artes Proibidas",
      desc: "+15% vampirismo mágico e enfraquece os alvos atingidos.",
      color: "#9f7aea",
      tint: 0x9f7aea,
      mods: { lifestealPct: 0.15, onHitWeakenMs: 3000, dmgMult: 1.10 }
    }
  },
  zoltan: {
    mode_a: {
      key: "mode_a",
      shortLabel: "MAHAKAM",
      icon: "🛡️",
      name: "Modo Muralha de Mahakam",
      desc: "+25% defesa e geração elevada de ameaça (Taunt).",
      color: "#ecc94b",
      tint: 0xecc94b,
      mods: { defMult: 1.25, damageTakenMult: 0.82 }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "SIHIL",
      icon: "🪓",
      name: "Modo Machado Sihil",
      desc: "+20% dano em área e reduz 15% da armadura inimiga.",
      color: "#f56565",
      tint: 0xf56565,
      mods: { dmgMult: 1.20, armorPenPct: 0.15, onHitArmorShredMs: 3500 }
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
