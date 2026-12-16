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
      pro: "Passo Espectral: A cada 3º ataque ou esquiva, pisca para o flanco com corte extra (-1.5s CD mobilidade) e +25% esquiva (2s) pós-skill.",
      contra: "-25% Armadura e Res. Mágica, +20% custo de energia nas skills e perde mitigação de escudo.",
      desc: "PRÓ: Passo Espectral (+esquiva, blink corte, -1.5s CD mobilidade) | CONTRA: -25% DEF/MDEF, +20% custo, sem mitigação de escudo.",
      color: "#68d391",
      tint: 0x68d391,
      mods: {
        defMult: 0.75, magicDefMult: 0.75, costMult: 1.20, noShieldMitigation: true,
        ciriBlinkStrike: true, postSkillDodgeMs: 2000
      }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "ANCESTRAL",
      icon: "✨",
      name: "Modo Sangue Ancestral",
      pro: "Grito de Lara: Skills detonam onda dimensional em área (+18% dano mágico sofrido) e abates reduzem 30% dos CDs mágicos.",
      contra: "Cada skill drena 3% do HP atual da Ciri e reduz sua esquiva em -20%.",
      desc: "PRÓ: Onda dimensional + Ruptura Arcana e -30% CD mágico no abate | CONTRA: Drena 3% HP por skill e -20% esquiva.",
      color: "#38b2ac",
      tint: 0x38b2ac,
      mods: {
        magicAtkMult: 1.20, dodgeChance: -0.20, greenTrail: true,
        laraBurstAoe: true, hpCostPctPerSkill: 0.03, killMagicCdPct: 0.30
      }
    }
  },
  dandelion: {
    mode_a: {
      key: "mode_a",
      shortLabel: "AVENTUREIRO",
      icon: "🗡️",
      name: "Modo Aventureiro",
      pro: "Golpe de Sorte: Ataques vs alvos sob debuff aplicam Cegueira (1.5s) e restauram vigor; esquivar dispara contra-ataque + velocidade (3s).",
      contra: "-30% potência em curas/escudos aliados e alcance de auras reduzido pela metade.",
      desc: "PRÓ: Cega alvos com debuff, restaura vigor e contra-ataca ao esquivar | CONTRA: -30% cura/escudo aliado e -50% alcance de auras.",
      color: "#f6e05e",
      tint: 0xf6e05e,
      mods: {
        healMult: 0.70, shieldMult: 0.70, auraRangeMult: 0.50,
        hitDebuffedBlindMs: 1500, dodgeCounterFlee: true
      }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "TEATRAL",
      icon: "🎭",
      name: "Modo Teatral",
      pro: "Balada Épica: Skills emitem onda musical que cura aliados próximos, limpa 1 debuff a cada 6s e gera escudo sonoro com ult aliado.",
      contra: "Dano direto pessoal -35%, recebe +20% de dano enquanto canta e gera maior aggro.",
      desc: "PRÓ: Cura em onda, limpa 1 debuff a cada 6s e escudo sonoro | CONTRA: -35% dano pessoal e +20% dano sofrido.",
      color: "#f687b3",
      tint: 0xf687b3,
      mods: {
        dmgMult: 0.65, damageTakenMult: 1.20, highAggro: true,
        musicalWaveHeal: true, periodicCleanseMs: 6000
      }
    }
  },
  eskel: {
    mode_a: {
      key: "mode_a",
      shortLabel: "ARCANO",
      icon: "🔷",
      name: "Modo Arcano",
      pro: "Ressonância de Sinais: Sinais imbuem a espada (5s) aplicando queimadura/lentidão/choque nos golpes básicos e -1s CD nos outros Sinais.",
      contra: "-30% Defesa Física e postura de Guarda absorve 40% menos dano.",
      desc: "PRÓ: Sinais imbuem espada por 5s e reduzem -1s CD de Sinais | CONTRA: -30% DEF Física e -40% absorção de guarda.",
      color: "#63b3ed",
      tint: 0x63b3ed,
      mods: {
        defMult: 0.70, shieldMult: 0.60, magicDmgMult: 1.20,
        signImbueMs: 5000, signCdReduceSec: 1
      }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "TANK",
      icon: "🐺",
      name: "Modo Tank",
      pro: "Muralha de Kaer Morhen: Acumula Postura de Ferro ao sofrer dano (5 cargas = pulso de Taunt + escudo de HP máx).",
      contra: "-15% Vel. Movimento, ataques básicos não causam crítico e +25% CD nos Sinais.",
      desc: "PRÓ: 5 cargas de Postura de Ferro = Taunt AoE + Escudo | CONTRA: -15% Vel. Mov., sem crítico básico e +25% CD Sinais.",
      color: "#a0aec0",
      tint: 0xa0aec0,
      mods: {
        defMult: 1.20, speedMult: 0.85, noBasicCrit: true, signCdMult: 1.25,
        ironPostureTank: true
      }
    }
  },
  geralt: {
    mode_a: {
      key: "mode_a",
      shortLabel: "CAÇADOR",
      icon: "🐺",
      name: "Modo Caçador",
      pro: "Estilo do Lobo em Matilha: Ataques básicos em arco frontal (cleave), aplicam Óleo de Monstro (DoT) e abates restauram 8% HP e vigor.",
      contra: "-20% de dano contra alvos isolados/Bosses únicos e perde bônus de penetração crítica.",
      desc: "PRÓ: Ataque básico em arco + Óleo DoT e +8% HP/vigor por abate | CONTRA: -20% dano em alvo único/Boss.",
      color: "#63b3ed",
      tint: 0x63b3ed,
      mods: {
        basicCleaveRadius: 95, monsterOilDot: true, killHealPct: 0.08,
        isolatedDmgMult: 0.80
      }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "1VS1",
      icon: "⚔️",
      name: "Modo 1VS1",
      pro: "Duelo de Blaviken: Marca o alvo; golpes seguidos aumentam crítico e penetração e aparam automaticamente 1 ataque a cada 4 golpes.",
      contra: "Skills perdem efeito em área (atingem só 1 alvo) e sofre +20% dano de inimigos secundários.",
      desc: "PRÓ: Duelo marcado (+crit/pen progressivos e aparar a cada 4 golpes) | CONTRA: Sem AoE e +20% dano de secundários.",
      color: "#ecc94b",
      tint: 0xecc94b,
      mods: {
        singleTargetOnly: true, secondaryDamageTakenMult: 1.20,
        duelBlaviken: true, parryEvery4Hits: true
      }
    }
  },
  keira: {
    mode_a: {
      key: "mode_a",
      shortLabel: "SUPORTE",
      icon: "🌿",
      name: "Modo Suporte",
      pro: "Bênção de Velen: Curas e escudos ricocheteiam para o aliado mais ferido com regeneração e imunidade a slow/bleed.",
      contra: "Dano de todas as habilidades ofensivas reduzido em -35% e custo de mana +20%.",
      desc: "PRÓ: Curas/escudos ricocheteiam + regen e imune a slow/bleed | CONTRA: -35% dano ofensivo e +20% custo de mana.",
      color: "#68d391",
      tint: 0x68d391,
      mods: {
        dmgMult: 0.85, costMult: 1.20, healMult: 1.25, shieldMult: 1.20,
        velenBounceSupport: true
      }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "MÍSTICA",
      icon: "⚡",
      name: "Modo Mística",
      pro: "Fúria da Tempestade: A cada 3 magias conjuradas, invoca raio automático com stun (0.8s) e choque em cadeia.",
      contra: "Habilidades deixam de curar aliados e Defesa Física cai -25%.",
      desc: "PRÓ: A cada 3 magias dispara raio automático (stun 0.8s + cadeia) | CONTRA: Sem cura aliada e -25% DEF Física.",
      color: "#b794f4",
      tint: 0xb794f4,
      mods: {
        defMult: 0.75, noAllyHeal: true, magicAtkMult: 1.20,
        stormEvery3Skills: true
      }
    }
  },
  lambert: {
    mode_a: {
      key: "mode_a",
      shortLabel: "LADINO",
      icon: "🗡️",
      name: "Modo Ladino",
      pro: "Golpe Baixo: Golpes pelas costas ou sob CC garantem crítico com sangramento profundo e invisibilidade (1.5s) no abate ou CC.",
      contra: "-25% Defesa Física e recebe +20% de dano quando atacado de frente.",
      desc: "PRÓ: Crítico garantido + bleed em CC e invisibilidade (1.5s) no abate/CC | CONTRA: -25% DEF Física e +20% dano frontal.",
      color: "#ed8936",
      tint: 0xed8936,
      mods: {
        defMult: 0.75, frontalDamageTakenMult: 1.20,
        rogueLowBlow: true, invisOnKillOrCcMs: 1500
      }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "RANGER",
      icon: "🏹",
      name: "Modo Ranger",
      pro: "Caçador de Emboscada: Alcance estendido (+25%); inimigos em armadilhas/Yrden ficam enraizados (1.5s) e recebem disparo automático.",
      contra: "Se um inimigo colar (< 65px), dano cai -25% e velocidade de ataque é reduzida.",
      desc: "PRÓ: +25% alcance e Yrden enraíza + dispara besta automático | CONTRA: -25% dano e lentidão de ataque se inimigo < 65px.",
      color: "#68d391",
      tint: 0x68d391,
      mods: {
        rangeMult: 1.25, yrdenExtraMs: 3000, yrdenAutoCrossbow: true,
        meleePenaltyDistPx: 65, meleePenaltyDmgMult: 0.75
      }
    }
  },
  triss: {
    mode_a: {
      key: "mode_a",
      shortLabel: "PIROMANTE",
      icon: "🔥",
      name: "Modo Piromante",
      pro: "Chuva de Fogo de Sodden: Inimigos com 3 acúmulos de Queimadura explodem em área espalhando chamas sem custo.",
      contra: "Superaquecimento: 4 skills seguidas aplicam auto-queimadura leve e reduzem DEF/MDEF em -20%.",
      desc: "PRÓ: 3 acúmulos de queimadura explodem em AoE | CONTRA: Superaquecimento após 4 skills e -20% DEF/MDEF.",
      color: "#f56565",
      tint: 0xf56565,
      mods: {
        defMult: 0.80, magicDefMult: 0.80, burnDmgMult: 1.25,
        burn3StackExplode: true, overheat4Skills: true
      }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "SUPORTE",
      icon: "💖",
      name: "Modo Suporte",
      pro: "Chamas Cauterizantes: Magias de fogo curam aliados na área, removem veneno/bleed e criam escudo de brasas que queima atacantes.",
      contra: "-35% dano mágico direto e chamas não aplicam mais Queimadura acumulativa.",
      desc: "PRÓ: Fogo cura aliados, limpa poison/bleed e gera escudo de brasas | CONTRA: -35% dano direto e sem queimadura.",
      color: "#f6ad55",
      tint: 0xf6ad55,
      mods: {
        dmgMult: 0.65, noBurnApply: true, healMult: 1.25,
        cauterizeFireAllies: true
      }
    }
  },
  yennefer: {
    mode_a: {
      key: "mode_a",
      shortLabel: "ARETUZA",
      icon: "🔮",
      name: "Modo Aretuza",
      pro: "Domínio de Aretuza: Skills drenam mana, removem buffs do alvo ao acertar e estendem controle/silêncio em +1.2s.",
      contra: "Não pode causar acertos críticos mágicos e skills têm +15% de cooldown.",
      desc: "PRÓ: Drena mana, dá dispel ao acertar e +1.2s controle/silêncio | CONTRA: Sem crítico mágico e +15% cooldown.",
      color: "#9f7aea",
      tint: 0x9f7aea,
      mods: {
        noCrit: true, cdMult: 1.15,
        hitDispelAndManaDrain: 12, ccExtraMs: 1200
      }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "CAOS",
      icon: "🌩️",
      name: "Modo Caos",
      pro: "Ruptura do Caos: A cada 3 skills entra em Frenesi Arcano (custo zero) e dispara magia eco com 50% potência e penetração total.",
      contra: "Canhão de vidro: recebe +30% de todo dano sofrido e perde regeneração passiva de HP.",
      desc: "PRÓ: A cada 3 skills dispara eco 50% grátis com pen. total | CONTRA: +30% dano sofrido e sem regen de HP.",
      color: "#d53f8c",
      tint: 0xd53f8c,
      mods: {
        damageTakenMult: 1.30, noCombatHpRegen: true, magicPenPct: 0.50,
        chaosEchoEvery3Skills: true
      }
    }
  },
  zoltan: {
    mode_a: {
      key: "mode_a",
      shortLabel: "DPS",
      icon: "🪓",
      name: "Modo DPS",
      pro: "Fio de Sihil: Golpes rasgam -5% DEF (até 4x) e aplicam Sangramento Pesado; bater em alvos sangrando acelera ataque.",
      contra: "-25% Defesa Física e -20% resistência a controle de grupo.",
      desc: "PRÓ: Rasga até 20% DEF + Sangramento Pesado + vel. ataque | CONTRA: -25% DEF Física e -20% res. a CC.",
      color: "#f56565",
      tint: 0xf56565,
      mods: {
        defMult: 0.75, debuffResBonus: -20, physAtkMult: 1.15,
        sihilShredAndBleed: true
      }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "TANK",
      icon: "🛡️",
      name: "Modo Tank",
      pro: "Rocha de Mahakam: Imune a empurrões/CC leve; a cada 3 golpes recebidos ganha escudo de pedra e reflete 25% do dano físico.",
      contra: "-20% velocidade de movimento e -25% de dano causado.",
      desc: "PRÓ: Imune a CC leve, escudo a cada 3 golpes e reflete 25% | CONTRA: -20% Vel. Mov. e -25% dano causado.",
      color: "#ecc94b",
      tint: 0xecc94b,
      mods: {
        speedMult: 0.80, dmgMult: 0.75, ccImmuneLight: true,
        counterHitPct: 0.25, stoneShieldEvery3Hits: true
      }
    }
  },
  cerys: {
    mode_a: {
      key: "mode_a",
      shortLabel: "ESCUDEIRA",
      icon: "🛡️",
      name: "Modo Escudeira",
      pro: "Juramento de Skellige: Ao usar defensiva ou sofrer crítico, ergue parede de escudos em si/aliados e contra-ataca com stun.",
      contra: "-25% Ataque Físico e +20% cooldown em habilidades ofensivas.",
      desc: "PRÓ: Parede de escudos em aliados + contra-ataque atordoante | CONTRA: -25% ATK Físico e +20% CD ofensivo.",
      color: "#63b3ed",
      tint: 0x63b3ed,
      mods: {
        physAtkMult: 0.75, offCdMult: 1.20, defMult: 1.20,
        shieldWallCounterStun: true
      }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "ESTRATEGISTA",
      icon: "⚔️",
      name: "Modo Estrategista",
      pro: "Comando da Rainha: Marca alvo prioritário; aliados que atacarem o alvo ganham vel. ataque/lifesteal e reduzem CDs de Cerys.",
      contra: "-30% de armadura própria e sofre +15% dano quando está sem aliados próximos.",
      desc: "PRÓ: Marca alvo para buffar aliados e reduzir CDs | CONTRA: -30% armadura e +15% dano sem aliados.",
      color: "#f6ad55",
      tint: 0xf6ad55,
      mods: {
        defMult: 0.70, soloDamageTakenMult: 1.15,
        queenMarkCommand: true
      }
    }
  },
  dettlaff: {
    mode_a: {
      key: "mode_a",
      shortLabel: "VAMPIRO",
      icon: "🦇",
      name: "Modo Vampiro",
      pro: "Névoa Carmesim: Ao esquivar ou usar mobilidade, fica inatingível (0.7s), drena sangue do inimigo próximo e recupera HP/vigor.",
      contra: "Dano físico bruto -25% e habilidades de garra perdem alcance (-15%).",
      desc: "PRÓ: Fica inatingível 0.7s ao esquivar/dash + drena sangue | CONTRA: -25% dano físico e -15% alcance.",
      color: "#9f7aea",
      tint: 0x9f7aea,
      mods: {
        physAtkMult: 0.75, rangeMult: 0.85, speedMult: 1.15,
        mistIntangibleDrain: true
      }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "FERA",
      icon: "🩸",
      name: "Modo Fera de Beauclair",
      pro: "Sede de Sangue Ancestral: Aplica Hemorragia Letal; contra alvos < 50% HP ganha ataque duplo e roubo de vida massivo.",
      contra: "Recebe +25% de dano mágico/fogo e não recebe curas externas de aliados.",
      desc: "PRÓ: Hemorragia Letal + ataque duplo e lifesteal (<50% HP) | CONTRA: +25% dano mágico/fogo e sem cura externa.",
      color: "#e53e3e",
      tint: 0xe53e3e,
      mods: {
        magicDamageTakenMult: 1.25, disableExternalHeal: true,
        lifestealPct: 0.18, beastExecuteBelow50: true
      }
    }
  },
  filippa: {
    mode_a: {
      key: "mode_a",
      shortLabel: "CORUJA",
      icon: "🦉",
      name: "Modo Coruja",
      pro: "Asas de Polimorfia: Velocidade ampliada e, ao sofrer dano > 15% HP, vira coruja por 1.5s (esquiva garantida + reposicionamento).",
      contra: "Dano mágico reduzido em -30% e a Coruja Arcana deixa de atacar automaticamente.",
      desc: "PRÓ: Alta velocidade e polimorfia defensiva (1.5s) ao sofrer golpe forte | CONTRA: -30% dano mágico e sem ataque automático da Coruja.",
      color: "#b794f4",
      tint: 0xb794f4,
      mods: {
        magicAtkMult: 0.70, speedMult: 1.25, dodgeChance: 0.15,
        owlPolyEscape: true, disableOwlAutoAttack: true
      }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "CONJURADORA",
      icon: "🔮",
      name: "Modo Conjuradora",
      pro: "Olhos de Ágata: Coruja Arcana dispara projétil mágico a cada skill usada aplicando Cegueira e amplificando dano em alvos cegos (+25%).",
      contra: "-20% de velocidade de movimento e custo de mana +25% em todas as habilidades.",
      desc: "PRÓ: Coruja dispara a cada skill (cega + +25% dano em cegos) | CONTRA: -20% Vel. Mov. e +25% custo de mana.",
      color: "#d53f8c",
      tint: 0xd53f8c,
      mods: {
        speedMult: 0.80, costMult: 1.25, magicAtkMult: 1.20,
        owlSkillBarrage: true, vsBlindDmgMult: 1.25
      }
    }
  },
  fringilla: {
    mode_a: {
      key: "mode_a",
      shortLabel: "ILUSIONISTA",
      icon: "👁️",
      name: "Modo Ilusionista",
      pro: "Espelho de Ilusões: Skills/escudos geram clone ilusório que absorve o próximo golpe, explode cegando e dá invisibilidade (1.2s).",
      contra: "-30% dano mágico direto e ilusões se desfazem ao sofrer dano em área.",
      desc: "PRÓ: Clone ilusório absorve golpe, cega e dá invisibilidade (1.2s) | CONTRA: -30% dano mágico e AoE quebra ilusões.",
      color: "#805ad5",
      tint: 0x805ad5,
      mods: {
        magicAtkMult: 0.70, dodgeChance: 0.15,
        illusionDecoyShield: true
      }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "DPS",
      icon: "🌑",
      name: "Modo DPS",
      pro: "Barragem Arcana: Magias disparam projétil extra teleguiado perfurando res. mágica e ganhando dano por acerto consecutivo.",
      contra: "Perde invisibilidade e clones defensivos, sofrendo +20% de dano físico.",
      desc: "PRÓ: Projétil extra teleguiado + pen. mágica e dano crescente | CONTRA: Sem invisibilidade/clones e +20% dano físico.",
      color: "#e53e3e",
      tint: 0xe53e3e,
      mods: {
        physDamageTakenMult: 1.20, magicPenPct: 0.20, noInvis: true,
        arcaneBarrageStack: true
      }
    }
  },
  hjalmar: {
    mode_a: {
      key: "mode_a",
      shortLabel: "BERSERKER",
      icon: "🪓",
      name: "Modo Berseker",
      pro: "Matador de Gigantes: +30% dano massivo contra Bosses e inimigos com HP máx maior que o seu + escudo de batalha em skills pesadas.",
      contra: "-15% velocidade de ataque e -15% eficiência contra inimigos menores.",
      desc: "PRÓ: +30% dano vs Bosses/gigantes + escudo em skills pesadas | CONTRA: -15% Vel. Ataque e -15% dano em alvos menores.",
      color: "#e53e3e",
      tint: 0xe53e3e,
      mods: {
        atkSpeedMult: 0.85, bossDmgMult: 1.30, giantSlayerShield: true,
        smallerEnemyDmgMult: 0.85
      }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "FRENESI",
      icon: "🔥",
      name: "Modo Frenesi",
      pro: "Fúria do Urso: Menor HP = maior vel. ataque, crítico e lifesteal; abaixo de 35% HP fica imune a stun e lentidão.",
      contra: "Defesa Física e Mágica reduzidas em -30% e cada skill consome +15% vigor.",
      desc: "PRÓ: Escala ataque/crit/lifesteal com HP perdido + imune CC (<35% HP) | CONTRA: -30% DEF/MDEF e +15% custo de vigor.",
      color: "#f6ad55",
      tint: 0xf6ad55,
      mods: {
        defMult: 0.70, magicDefMult: 0.70, costMult: 1.15,
        missingHpScaleMax: 0.40, below35CcImmune: true
      }
    }
  },
  letho: {
    mode_a: {
      key: "mode_a",
      shortLabel: "HÍBRIDO",
      icon: "🧪",
      name: "Modo Híbrido",
      pro: "Alquimia da Víbora: Alternar espada e Sinais detona venenos acumulados em área causando dano mágico e Lentidão.",
      contra: "-20% Dano Crítico e depende de alternar espada/Sinal para ativar a passiva.",
      desc: "PRÓ: Alternar espada/Sinal detona venenos em AoE + Slow | CONTRA: -20% Dano Crítico.",
      color: "#48bb78",
      tint: 0x48bb78,
      mods: {
        critDmgAdd: -0.20, viperAlternateDetonate: true
      }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "SINGLE DPS",
      icon: "🗡️",
      name: "Modo Single DPS",
      pro: "Regicida: Golpes em alvo único aplicam Veneno Paralítico e causam +35% execução brutal abaixo de 40% HP.",
      contra: "Zero dano em área (skills atingem 1 alvo) e sofre +20% dano quando cercado por 2+ inimigos.",
      desc: "PRÓ: Veneno Paralítico + execução brutal (<40% HP) | CONTRA: Sem AoE e +20% dano se cercado (2+ inimigos).",
      color: "#c53030",
      tint: 0xc53030,
      mods: {
        singleTargetOnly: true, surroundedDamageTakenMult: 1.20,
        onHitPoisonChance: 0.75, executeBelow40Mult: 1.35
      }
    }
  },
  morkvarg: {
    mode_a: {
      key: "mode_a",
      shortLabel: "CLÉRIGO",
      icon: "✨",
      name: "Modo Clérigo",
      pro: "Penitência de Freya: Uivos e mordidas convertem 25% do dano em cura espiritual para si e aliados + alta regen contínua.",
      contra: "-30% Ataque Físico e -20% velocidade de ataque.",
      desc: "PRÓ: Converte dano em cura p/ aliados + alta regen de HP | CONTRA: -30% ATK Físico e -20% Vel. Ataque.",
      color: "#68d391",
      tint: 0x68d391,
      mods: {
        physAtkMult: 0.70, atkSpeedMult: 0.80, hpRegenMult: 1.50,
        freyaDamageHealAllies: 0.25
      }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "AMALDIÇOADO",
      icon: "🐺",
      name: "Modo Amaldiçoado",
      pro: "Maldição Insaciável: Golpes aplicam Dilaceração (sangramento que cura Morkvarg); abater alvo restaura 25% HP e reseta avanço.",
      contra: "Perde 1.5% HP/s em combate se ficar 3s sem atacar e sofre +25% dano de fogo/prata.",
      desc: "PRÓ: Bleed que cura + abate restaura 25% HP e reseta dash | CONTRA: Perde 1.5% HP/s ocioso em combate e +25% dano mágico.",
      color: "#e53e3e",
      tint: 0xe53e3e,
      mods: {
        magicDamageTakenMult: 1.25, onHitBleedChance: 0.80, lifestealPct: 0.18,
        killHealPct: 0.25, idleCombatDecayPct: 0.015, idleCombatDecayAfterMs: 3000
      }
    }
  },
  olgierd: {
    mode_a: {
      key: "mode_a",
      shortLabel: "ESPADACHIM",
      icon: "⚔️",
      name: "Modo Espadachim",
      pro: "Sabre de Iris: A cada 3º golpe dispara corte dimensional de médio alcance ignorando armadura e aplicando Sangramento.",
      contra: "-25% Armadura e desativa a sobrevivência imortal neste modo.",
      desc: "PRÓ: A cada 3º golpe corte dimensional (ignora DEF + bleed) | CONTRA: -25% Armadura e sem proteção imortal.",
      color: "#ed8936",
      tint: 0xed8936,
      mods: {
        defMult: 0.75, physAtkMult: 1.15, irisEvery3Slash: true
      }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "IMORTAL",
      icon: "💀",
      name: "Modo Imortal",
      pro: "Coração de Pedra: Sobrevive a golpe letal com 1 HP + 2s invulnerável (45s CD), regen rápida < 50% HP e apara golpes frontais.",
      contra: "-30% dano causado e -15% velocidade de ataque.",
      desc: "PRÓ: Sobrevive golpe letal (2s invuln), regen <50% HP e apara | CONTRA: -30% dano causado e -15% Vel. Ataque.",
      color: "#a0aec0",
      tint: 0xa0aec0,
      mods: {
        dmgMult: 0.70, atkSpeedMult: 0.85,
        immortalSave: true, counterHitPct: 0.20, combatRegenBelow50Pct: 0.03
      }
    }
  },
  priscilla: {
    mode_a: {
      key: "mode_a",
      shortLabel: "INSPIRADORA",
      icon: "💖",
      name: "Modo Inspiradora",
      pro: "Acorde de Esperança: Skills criam aura musical que regenera HP/mana de aliados por segundo e reduz CDs defensivos do grupo.",
      contra: "Incapaz de causar acertos críticos e seu dano direto é reduzido em -35%.",
      desc: "PRÓ: Aura musical regenera HP/mana aliado e reduz CDs defensivos | CONTRA: Sem crítico e -35% dano direto.",
      color: "#f687b3",
      tint: 0xf687b3,
      mods: {
        noCrit: true, dmgMult: 1.00, healMult: 1.25,
        bardAuraRegenAllies: true
      }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "TROVADORA",
      icon: "🎵",
      name: "Modo Trovadora",
      pro: "Sátira Cortante: Notas dissonantes causam dano mágico em área, aplicam Silêncio (1.5s) e Slow + bônus em alvos silenciados.",
      contra: "Perde todas as curas em área para aliados e sofre +20% de dano físico.",
      desc: "PRÓ: Dano sônico AoE + Silêncio (1.5s) e Slow | CONTRA: Sem curas aliadas e +20% dano físico sofrido.",
      color: "#f6e05e",
      tint: 0xf6e05e,
      mods: {
        noAllyHeal: true, physDamageTakenMult: 1.20, magicDmgMult: 1.20,
        trovadoraSilenceSlow: true, vsSilencedDmgMult: 1.25
      }
    }
  },
  regis: {
    mode_a: {
      key: "mode_a",
      shortLabel: "VERSÁTIL",
      icon: "🧪",
      name: "Modo Versátil",
      pro: "Bálsamo do Cirurgião: Cura aliados e purifica venenos/maldições enquanto reduz em -20% o ataque dos inimigos atingidos.",
      contra: "Desativa roubo de vida vampírico e reduz em -25% seu dano ofensivo.",
      desc: "PRÓ: Cura/purifica aliados e aplica -20% ATK nos inimigos | CONTRA: Sem roubo de vida e -25% dano ofensivo.",
      color: "#a0aec0",
      tint: 0xa0aec0,
      mods: {
        disableLifesteal: true, dmgMult: 0.90, healMult: 1.25,
        surgeonWeakenEnemies: true
      }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "TESHAM MUTNA",
      icon: "🦇",
      name: "Modo Tesham Mutna",
      pro: "Fúria de Tesham Mutna: Garras drenam sangue para curar Régis, causam dano híbrido massivo e estendem sangramentos.",
      contra: "Não pode curar/suportar aliados e perde 2% HP/s se ficar 4s sem atacar em combate.",
      desc: "PRÓ: Dano híbrido massivo, 22% lifesteal e estende bleed | CONTRA: Sem cura aliada e perde 2% HP/s ocioso (4s).",
      color: "#e53e3e",
      tint: 0xe53e3e,
      mods: {
        noAllyHeal: true, lifestealPct: 0.22, bleedDmgMult: 1.25,
        magicAtkMult: 1.20, physAtkMult: 1.20,
        idleCombatDecayPct: 0.02, idleCombatDecayAfterMs: 4000
      }
    }
  },
  shani: {
    mode_a: {
      key: "mode_a",
      shortLabel: "CURANDEIRA",
      icon: "⚕️",
      name: "Modo Curandeira",
      pro: "Triagem de Campo: Curas em aliados < 40% HP têm potência dobrada, aplicam escudo protetor e reduzem 2s do CD médico de Shani.",
      contra: "-40% dano ofensivo e suas skills deixam de aplicar venenos ou sangramentos.",
      desc: "PRÓ: 2x cura + escudo em aliados <40% HP e -2s CD médico | CONTRA: -40% dano ofensivo e sem poison/bleed.",
      color: "#68d391",
      tint: 0x68d391,
      mods: {
        dmgMult: 1.00, noPoisonBleed: true, healMult: 1.25,
        triageLowHpDoubleHeal: true
      }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "HERBALISTA",
      icon: "☠️",
      name: "Modo Herbalista",
      pro: "Anatomia Letal: Aplica Veneno Necrótico e Hemorragia escalando com Poder Mágico, detonando dano extra se ambos ativos.",
      contra: "Suas habilidades não curam mais aliados e o custo de mana aumenta em +20%.",
      desc: "PRÓ: Veneno + Bleed escalando com MATK + detonação dupla | CONTRA: Sem cura aliada e +20% custo de mana.",
      color: "#48bb78",
      tint: 0x48bb78,
      mods: {
        noAllyHeal: true, costMult: 1.20, magicAtkMult: 1.20,
        toxicAnatomyCombo: true
      }
    }
  },
  dijkstra: {
    mode_a: {
      key: "mode_a",
      shortLabel: "DIPLOMATA",
      icon: "🕵️",
      name: "Modo Diplomata",
      pro: "Rede de Espiões: Marca pontos fracos (+18% dano aliado) e gera escudo tático + Coroas bônus quando alvo marcado morre.",
      contra: "-20% velocidade de movimento e -30% de dano pessoal.",
      desc: "PRÓ: Marca (+18% dano aliado) + escudo e Coroas ao abater | CONTRA: -20% Vel. Mov. e -30% dano pessoal.",
      color: "#ecc94b",
      tint: 0xecc94b,
      mods: {
        speedMult: 0.80, dmgMult: 0.90,
        spyMarkAndBounty: true
      }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "ANTI-MAGIA",
      icon: "🛡️",
      name: "Modo Anti-Magia",
      pro: "Aura de Dimerítio: Reduz em -35% o dano mágico recebido por si e aliados próximos; skills aplicam Bloqueio Arcano (silencia).",
      contra: "-25% Defesa Física e custo de vigor +20% nas próprias habilidades.",
      desc: "PRÓ: -35% dano mágico recebido + Bloqueio Arcano (silencia) | CONTRA: -25% DEF Física e +20% custo de vigor.",
      color: "#63b3ed",
      tint: 0x63b3ed,
      mods: {
        defMult: 0.75, costMult: 1.20, magicDamageTakenMult: 0.65, magicDefMult: 1.25,
        dimeritiumSilence: true
      }
    }
  },
  syanna: {
    mode_a: {
      key: "mode_a",
      shortLabel: "HÍBRIDA",
      icon: "🗡️",
      name: "Modo Híbrida",
      pro: "Lâmina Traiçoeira: Alternar ataque básico e skill aplica Veneno e Sangramento simultâneos com crítico elevado e pen. defesa.",
      contra: "-20% de armadura e perde invisibilidade automática de fuga.",
      desc: "PRÓ: Alternar básico/skill aplica Poison + Bleed + pen. DEF | CONTRA: -20% armadura e sem invisibilidade auto.",
      color: "#e53e3e",
      tint: 0xe53e3e,
      mods: {
        defMult: 0.80, critBonus: 0.15, armorPenPct: 0.20,
        syannaDualDot: true
      }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "FANTASIA",
      icon: "🎀",
      name: "Modo Fantasia",
      pro: "Véu da Fábula: Ganha invisibilidade (2s) ao usar mobilidade ou cair < 40% HP, ampliando esquiva, velocidade e regen.",
      contra: "-25% dano direto e perde invisibilidade imediatamente ao sofrer dano em área.",
      desc: "PRÓ: Invisibilidade (2s) em mobilidade ou <40% HP + esquiva/vel | CONTRA: -25% dano direto e AoE quebra invis.",
      color: "#f687b3",
      tint: 0xf687b3,
      mods: {
        dmgMult: 0.75, dodgeChance: 0.20, speedMult: 1.15, energyRegenMult: 1.20,
        fableVeilInvis: true
      }
    }
  },
  vlodimir: {
    mode_a: {
      key: "mode_a",
      shortLabel: "FANTASMA",
      icon: "👻",
      name: "Modo Fantasma",
      pro: "Corpo Etéreo: Alta esquiva espectral (+25%), imunidade a enraizamento/lentidão e regeneração rápida de energia.",
      contra: "Forma intangível reduz o dano físico e mágico causado em -30%.",
      desc: "PRÓ: +25% esquiva, imune a root/slow e regen rápida de energia | CONTRA: -30% dano físico e mágico causado.",
      color: "#90cdf4",
      tint: 0x90cdf4,
      mods: {
        dmgMult: 0.90, dodgeChance: 0.25, speedMult: 1.15, energyRegenMult: 1.40,
        ccImmuneLight: true
      }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "POLTERGEIST",
      icon: "💀",
      name: "Modo Poltergeist",
      pro: "Fúria Poltergeist: Energia espectral em área, aplica Medo/Pânico (1.5s) nos atingidos e causa +25% dano em alvos aterrorizados.",
      contra: "Materialização instável: recebe +25% de dano de todas as fontes e perde imunidade a CC.",
      desc: "PRÓ: Dano espectral AoE + Medo (1.5s) e +25% em alvos com medo | CONTRA: +25% dano sofrido e sem imunidade a CC.",
      color: "#b794f4",
      tint: 0xb794f4,
      mods: {
        damageTakenMult: 1.25, magicAtkMult: 1.20, aoeDmgMult: 1.20,
        poltergeistFearAoe: true, vsFearDmgMult: 1.25
      }
    }
  },
  saskia: {
    mode_a: {
      key: "mode_a",
      shortLabel: "VANGUARDA",
      icon: "🛡️",
      name: "Vanguarda de Aedirn",
      pro: "Escama Firme: Defesa física e resistência elemental elevadas para segurar a linha de frente.",
      contra: "Habilidades possuem recarga dobrada (2x CD) e movimento pesado.",
      desc: "PRÓ: Alta defesa e resistências | CONTRA: Recarga dobrada nas habilidades e baixa velocidade.",
      color: "#d69e2e",
      tint: 0xd69e2e,
      mods: { physDefMult: 1.10, dmgMult: 1.0 }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "DRAGÃO",
      icon: "🐉",
      name: "Forma Dracônica",
      pro: "Forma Dracônica (25s): Aura dourada, +20% HP máximo, dano elemental bônus nos golpes e maior alcance no Sopro Flamejante.",
      contra: "Recarga longa de postura (180s).",
      desc: "PRÓ: +20% HP máx, dano elemental bônus e mobilidade | CONTRA: Recarga longa (180s).",
      color: "#dd6b20",
      tint: 0xdd6b20,
      mods: { hpMult: 1.20, speedMult: 1.15, physAtkMult: 1.15, magicAtkMult: 1.20 }
    }
  },
  vivienne: {
    mode_a: {
      key: "mode_a",
      shortLabel: "BRISA",
      icon: "🌬️",
      name: "Dama de Toussaint",
      pro: "Controle dos Ventos: Conjuração fluida, alta energia máxima e Marcas de Oriol.",
      contra: "Baixa defesa física e vulnerável a ataques corpo a corpo.",
      desc: "PRÓ: Alto MATK e energia | CONTRA: Baixa defesa física.",
      color: "#ecc94b",
      tint: 0xecc94b,
      mods: { magicAtkMult: 1.05, speedMult: 1.05 }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "ORIOL",
      icon: "🕊️",
      name: "Manifestação do Oriol",
      pro: "Manifestação do Oriol (20s): Aura dourada, +15% velocidade, +15% esquiva e aplica Marcas de Oriol em dobro.",
      contra: "Consumo de energia aumentado em +15%.",
      desc: "PRÓ: +15% velocidade, +15% esquiva e Marcas em dobro | CONTRA: +15% custo de energia.",
      color: "#f6e05e",
      tint: 0xf6e05e,
      mods: { speedMult: 1.15, dodgeChance: 0.15, magicAtkMult: 1.15, energyCostMult: 1.15 }
    }
  },
  iorveth: {
    mode_a: {
      key: "mode_a",
      shortLabel: "ATIRADOR",
      icon: "🏹",
      name: "Patrulheiro Scoia'tael",
      pro: "Precisão de Elite: Disparos rápidos à distância e acúmulo de chance crítica no mesmo alvo.",
      contra: "Baixa resistência física se encurralado.",
      desc: "PRÓ: Alta velocidade e crítico à distância | CONTRA: Baixa defesa física.",
      color: "#48bb78",
      tint: 0x48bb78,
      mods: { critChanceBonus: 5, speedMult: 1.05 }
    },
    mode_b: {
      key: "mode_b",
      shortLabel: "GUERRILHA",
      icon: "🍃",
      name: "Tática de Guerrilha",
      pro: "Tática de Guerrilha (30s): Aumenta velocidade de ataque, +15% esquiva e dano bônus em alvos marcados.",
      contra: "Reduz a própria defesa física em -25%.",
      desc: "PRÓ: +Velocidade de ataque, +15% esquiva e dano em marcados | CONTRA: -25% defesa física.",
      color: "#38a169",
      tint: 0x38a169,
      mods: { attackSpeedMult: 0.85, dodgeChance: 0.15, physAtkMult: 1.18, physDefMult: 0.75 }
    }
  }
};

const STANCE_SHORT_SUMMARIES = {
  ciri: {
    mode_a: ["Muita esquiva e teleporte", "pouca defesa"],
    mode_b: ["Explosões mágicas", "gasta própria vida"]
  },
  dandelion: {
    mode_a: ["Cega e contra-ataca", "cura fraca"],
    mode_b: ["Cura e limpa o grupo", "bate pouco e atrai foco"]
  },
  eskel: {
    mode_a: ["Espada elemental com Sinais", "pouca defesa"],
    mode_b: ["Escudo e provocação", "lento e sem crítico básico"]
  },
  geralt: {
    mode_a: ["Ataque em área e cura no abate", "fraco em chefe"],
    mode_b: ["Foco letal e apara golpes", "sem área"]
  },
  keira: {
    mode_a: ["Curas saltam e protegem", "dano baixo"],
    mode_b: ["Raios automáticos e stun", "sem cura"]
  },
  lambert: {
    mode_a: ["Crítico, sangramento e invisível", "frágil de frente"],
    mode_b: ["Longo alcance e armadilhas", "fraco de perto"]
  },
  triss: {
    mode_a: ["Fogo explode em área", "superaquece defesa"],
    mode_b: ["Chamas curam e limpam", "pouco dano"]
  },
  yennefer: {
    mode_a: ["Rouba mana e prolonga controle", "sem crítico"],
    mode_b: ["Magia dupla grátis", "vidro frágil"]
  },
  zoltan: {
    mode_a: ["Quebra defesa e sangra", "pouca armadura"],
    mode_b: ["Reflete dano e imune a controle leve", "lento"]
  },
  cerys: {
    mode_a: ["Escudos em grupo e stun", "bate fraco"],
    mode_b: ["Marca alvo pro grupo", "frágil sozinha"]
  },
  dettlaff: {
    mode_a: ["Névoa intocável ao esquivar", "pouco alcance"],
    mode_b: ["Hemorragia brutal e lifesteal", "sem cura externa"]
  },
  filippa: {
    mode_a: ["Fuga rápida em coruja", "dano baixo"],
    mode_b: ["Coruja ataca e cega", "lenta e cara"]
  },
  fringilla: {
    mode_a: ["Clones, cegueira e invisível", "dano baixo"],
    mode_b: ["Rajadas que perfuram", "sem fuga e frágil"]
  },
  hjalmar: {
    mode_a: ["Destrói chefes e gigantes", "ataque lento"],
    mode_b: ["Mais forte ferido", "defesa muito baixa"]
  },
  letho: {
    mode_a: ["Espada + Sinal explode veneno", "crítico menor"],
    mode_b: ["Executa alvo único", "apanha cercado"]
  },
  morkvarg: {
    mode_a: ["Golpes curam o grupo", "bate fraco"],
    mode_b: ["Sangra e cura no abate", "perde vida parado"]
  },
  olgierd: {
    mode_a: ["Cortes à distância", "menos armadura"],
    mode_b: ["Sobrevive golpe fatal", "lento e fraco"]
  },
  priscilla: {
    mode_a: ["Regenera vida e mana do grupo", "sem crítico"],
    mode_b: ["Dano em área e silêncio", "sem cura"]
  },
  regis: {
    mode_a: ["Cura, purifica e enfraquece", "sem lifesteal"],
    mode_b: ["Dreno e dano híbrido", "sem cura aliada"]
  },
  shani: {
    mode_a: ["Cura dobrada em feridos", "pouco dano"],
    mode_b: ["Veneno e hemorragia juntos", "sem cura"]
  },
  dijkstra: {
    mode_a: ["Marca alvo e gera ouro", "lento e fraco"],
    mode_b: ["Bloqueia magia e silencia", "menos defesa física"]
  },
  syanna: {
    mode_a: ["Veneno + sangramento contínuo", "sem fuga"],
    mode_b: ["Invisível ao mover ou ferida", "dano menor"]
  },
  vlodimir: {
    mode_a: ["Esquiva alta e imune a lentidão", "pouco dano"],
    mode_b: ["Dano em área e medo", "recebe mais dano"]
  },
  saskia: {
    mode_a: ["Tanque físico e elemental", "habilidades com 2x CD"],
    mode_b: ["+20% HP e dano dracônico", "recarga longa (180s)"]
  },
  vivienne: {
    mode_a: ["Alto MATK e mobilidade", "pouca defesa física"],
    mode_b: ["+15% esquiva e Marcas em dobro", "+15% custo de energia"]
  },
  iorveth: {
    mode_a: ["Altíssima velocidade e crítico", "pouca defesa"],
    mode_b: ["Mais ataque e esquiva", "-25% defesa física"]
  }
};

export function getHeroStanceConfig(heroId, stanceKey = "mode_a") {
  const cleanHero = String(heroId || "geralt").toLowerCase();
  const entry = HERO_STANCES[cleanHero] || HERO_STANCES.geralt;
  const normalized = (stanceKey === "mode_b" || stanceKey === "silver" || stanceKey === "strong")
    ? "mode_b"
    : "mode_a";
  const cfg = entry[normalized] || entry.mode_a;
  const pair = STANCE_SHORT_SUMMARIES[cleanHero]?.[normalized];
  if (pair) {
    return { ...cfg, summaryPro: pair[0], summaryContra: pair[1] };
  }
  return cfg;
}

export function getHeroBothStances(heroId) {
  const cleanHero = String(heroId || "geralt").toLowerCase();
  return {
    mode_a: getHeroStanceConfig(cleanHero, "mode_a"),
    mode_b: getHeroStanceConfig(cleanHero, "mode_b")
  };
}
