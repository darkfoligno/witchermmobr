# BOSSES, MINI-BOSSES (FLUXOGRAMA + CÓDIGO) & TODAS AS 184 HABILIDADES DOS 23 HERÓIS
> Gerado diretamente do `database/local.db` e código-fonte em 2026-12-06T07:23:18.448Z.

## 1. BOSSES & MINI-BOSSES (23 entidades)

### 👑 BOSS: Grifo (Boss) (`grifo` — Lv 7 · `hybrid`)
- **Stats:** HP `1350` | ATK `56` | DEF `22` | MATK `20` | MDEF `18` | Respawn `180s` | EXP `190`.
```mermaid
flowchart LR
  S0["Spawn/IDLE (grifo)"] --> S1["Aggro / CHASE"]
  S1 --> SK1["Skill1: Golpe Físico Perfurante (CD 6000ms)"]
  S1 --> D["HP <= 0: Morte Definitiva (_deathHandled) -> Respawn 180s"]
```
```json
{
  "skills": {
    "skill1": {
      "name": "Golpe Físico Perfurante",
      "formula": "a.atk * 2.2 - b.def * 0.3",
      "cooldown": 6000,
      "range": 64,
      "vfx": "anim_SlashSpecial1",
      "status": "bleed"
    }
  },
  "special_behaviors": {
    "description": "BOSS 1: Híbrido veloz com esquiva elevada e investida perfurante que ignora parte da defesa.",
    "physDodgeChance": 28
  }
}
```

### 👑 BOSS: Dama da Peste (Boss) (`damadapeste` — Lv 13 · `specter`)
- **Stats:** HP `2150` | ATK `46` | DEF `36` | MATK `78` | MDEF `40` | Respawn `240s` | EXP `310`.
```mermaid
flowchart LR
  S0["Spawn/IDLE (damadapeste)"] --> S1["Aggro / CHASE"]
  S1 --> SK1["Skill1: Maldição Pestilenta (CD 4500ms)"]
  S1 --> SK2["Skill2: Nuvem de Veneno (CD 11000ms)"]
  S1 --> R0["onTimer: applyEffect+explode"]
  S1 --> D["HP <= 0: Morte Definitiva (_deathHandled) -> Respawn 240s"]
```
```json
{
  "skills": {
    "skill1": {
      "name": "Maldição Pestilenta",
      "formula": "a.mat * 1.7 - b.mdf * 0.5",
      "cooldown": 4500,
      "range": 85,
      "vfx": "anim_Curse",
      "status": "none"
    },
    "skill2": {
      "name": "Nuvem de Veneno",
      "formula": "a.mat * 2.1 - b.mdf * 0.4",
      "cooldown": 11000,
      "range": 130,
      "vfx": "anim_StatePoison",
      "status": "poison"
    }
  },
  "special_behaviors": {
    "description": "BOSS 2: 40% de bloquear dano físico e libera Nuvem de Veneno em área por 8s.",
    "physBlockChance": 40,
    "rules": [
      {
        "trigger": "onTimer",
        "intervalMs": 11000,
        "actions": [
          {
            "type": "applyEffect",
            "effect": "poison",
            "durationMs": 8000
          },
          {
            "type": "explode",
            "radius": 130,
            "damage": 75
          }
        ]
      }
    ]
  }
}
```

### 👑 BOSS: Jenny dos Bosques (Boss) (`jenny_dos_bosques` — Lv 20 · `specter`)
- **Stats:** HP `3100` | ATK `60` | DEF `34` | MATK `96` | MDEF `50` | Respawn `300s` | EXP `460`.
```mermaid
flowchart LR
  S0["Spawn/IDLE (jenny_dos_bosques)"] --> S1["Aggro / CHASE"]
  S1 --> SK1["Skill1: Lamento Paralisante (CD 4500ms)"]
  S1 --> SK2["Skill2: Duplicação Espectral (CD 22000ms)"]
  S1 --> R0["onAttack: applyEffect"]
  S1 --> R1["onTimer: clone"]
  S1 --> R2["onHpBelow <=30%: shout+invisibility"]
  S1 --> D["HP <= 0: Morte Definitiva (_deathHandled) -> Respawn 300s"]
```
```json
{
  "skills": {
    "skill1": {
      "name": "Lamento Paralisante",
      "formula": "a.mat * 1.7 - b.mdf * 0.5",
      "cooldown": 4500,
      "range": 90,
      "vfx": "anim_Magic2",
      "status": "stun"
    },
    "skill2": {
      "name": "Duplicação Espectral",
      "formula": "a.mat * 1.4 - b.mdf * 0.5",
      "cooldown": 22000,
      "range": 120,
      "vfx": "anim_Mist",
      "status": "none"
    }
  },
  "special_behaviors": {
    "description": "BOSS 3: 35% de paralisar no ataque mágico, duplica-se dividindo HP e fica intangível por 10s abaixo de 30% de vida.",
    "cloneMechanic": {
      "splitHp": true,
      "wrongCloneHeals": false
    },
    "rules": [
      {
        "trigger": "onAttack",
        "chance": 0.35,
        "actions": [
          {
            "type": "applyEffect",
            "effect": "stun",
            "durationMs": 2000
          }
        ]
      },
      {
        "trigger": "onTimer",
        "intervalMs": 22000,
        "actions": [
          {
            "type": "clone",
            "splitHp": true,
            "durationSec": 25
          }
        ]
      },
      {
        "trigger": "onHpBelow",
        "threshold": 30,
        "once": true,
        "actions": [
          {
            "type": "shout",
            "text": "Não pode tocar o que já morreu!"
          },
          {
            "type": "invisibility",
            "durationMs": 10000
          }
        ]
      }
    ]
  }
}
```

### 👑 BOSS: Cocatriz (Boss) (`cocatriz` — Lv 28 · `draconid`)
- **Stats:** HP `4600` | ATK `126` | DEF `46` | MATK `52` | MDEF `38` | Respawn `360s` | EXP `680`.
```mermaid
flowchart LR
  S0["Spawn/IDLE (cocatriz)"] --> S1["Aggro / CHASE"]
  S1 --> SK1["Skill1: Investida Perfurante (CD 6500ms)"]
  S1 --> SK2["Skill2: Golpe de Asa e Cauda (CD 10000ms)"]
  S1 --> R0["onTimer: knockback"]
  S1 --> R1["onAttack: applyEffect"]
  S1 --> D["HP <= 0: Morte Definitiva (_deathHandled) -> Respawn 360s"]
```
```json
{
  "skills": {
    "skill1": {
      "name": "Investida Perfurante",
      "formula": "a.atk * 2.3 - b.def * 0.25",
      "cooldown": 6500,
      "range": 75,
      "vfx": "anim_SlashSpecial2",
      "status": "bleed"
    },
    "skill2": {
      "name": "Golpe de Asa e Cauda",
      "formula": "a.atk * 1.9 - b.def * 0.45",
      "cooldown": 10000,
      "range": 110,
      "vfx": "anim_Wind4",
      "status": "stun"
    }
  },
  "special_behaviors": {
    "description": "BOSS 4: Draconídeo ágil com investida perfurante, golpe de asa com knockback e 45% de stun (2s).",
    "physDodgeChance": 26,
    "rules": [
      {
        "trigger": "onTimer",
        "intervalMs": 10000,
        "actions": [
          {
            "type": "knockback"
          }
        ]
      },
      {
        "trigger": "onAttack",
        "chance": 0.45,
        "actions": [
          {
            "type": "applyEffect",
            "effect": "stun",
            "durationMs": 2000
          }
        ]
      }
    ]
  }
}
```

### 👑 BOSS: Bruxa Sepulcral (Boss) (`bruxasepulcral` — Lv 37 · `necrophage`)
- **Stats:** HP `6800` | ATK `155` | DEF `58` | MATK `118` | MDEF `54` | Respawn `420s` | EXP `1150`.
```mermaid
flowchart LR
  S0["Spawn/IDLE (bruxasepulcral)"] --> S1["Aggro / CHASE"]
  S1 --> SK1["Skill1: Golpe Duplo (CD 5500ms)"]
  S1 --> SK2["Skill2: Língua Venenosa (CD 10000ms)"]
  S1 --> R0["onTimer: applyEffect+applyEffect"]
  S1 --> D["HP <= 0: Morte Definitiva (_deathHandled) -> Respawn 420s"]
```
```json
{
  "skills": {
    "skill1": {
      "name": "Golpe Duplo",
      "formula": "a.atk * 2.1 - b.def * 0.45",
      "cooldown": 5500,
      "range": 64,
      "vfx": "anim_ClawSpecial2",
      "status": "bleed"
    },
    "skill2": {
      "name": "Língua Venenosa",
      "formula": "a.mat * 1.9 - b.mdf * 0.4",
      "cooldown": 10000,
      "range": 95,
      "vfx": "anim_StatePoison",
      "status": "poison"
    }
  },
  "special_behaviors": {
    "description": "BOSS 5: Golpe Duplo, Língua Venenosa (poison 6s + chance stun 2s) e dobra dano se enfrentar >1 oponente e algum já morreu na luta.",
    "multiTargetDeathDoubleDmg": true,
    "rules": [
      {
        "trigger": "onTimer",
        "intervalMs": 10000,
        "actions": [
          {
            "type": "applyEffect",
            "effect": "poison",
            "durationMs": 6000
          },
          {
            "type": "applyEffect",
            "effect": "stun",
            "durationMs": 2000
          }
        ]
      }
    ]
  }
}
```

### 👑 BOSS: Aracna Quitinosa (Mini-Boss) (`aracnaquintinosa` — Lv 44 · `insectoid`)
- **Stats:** HP `6200` | ATK `168` | DEF `82` | MATK `74` | MDEF `58` | Respawn `180s` | EXP `1180`.
```mermaid
flowchart LR
  S0["Spawn/IDLE (aracnaquintinosa)"] --> S1["Aggro / CHASE"]
  S1 --> SK1["Skill1: Teia Paralisante (CD 7000ms)"]
  S1 --> SK2["Skill2: Golpe Oportunista (CD 6000ms)"]
  S1 --> R0["onTimer: applyEffect"]
  S1 --> D["HP <= 0: Morte Definitiva (_deathHandled) -> Respawn 180s"]
```
```json
{
  "skills": {
    "skill1": {
      "name": "Teia Paralisante",
      "formula": "a.atk * 1.3 - b.def * 0.4",
      "cooldown": 7000,
      "range": 210,
      "vfx": "anim_StateParalys",
      "status": "stun"
    },
    "skill2": {
      "name": "Golpe Oportunista",
      "formula": "a.atk * 2.1 - b.def * 0.4",
      "cooldown": 6000,
      "range": 64,
      "vfx": "anim_HitSpecial1",
      "status": "poison"
    }
  },
  "special_behaviors": {
    "description": "MINI-BOSS: Teia à distância que paralisa, bônus de dano contra alvos com debuff, 40% contra-veneno e avança em alvos paralisados.",
    "debuffBonus": 45,
    "counterPoisonChance": 40,
    "rushParalyzedTarget": true,
    "rules": [
      {
        "trigger": "onTimer",
        "intervalMs": 7000,
        "actions": [
          {
            "type": "applyEffect",
            "effect": "paralyze",
            "durationMs": 2500
          }
        ]
      }
    ]
  }
}
```

### 👑 BOSS: Aracna Venenosa (Mini-Boss) (`arachna` — Lv 45 · `insectoid`)
- **Stats:** HP `6500` | ATK `164` | DEF `74` | MATK `120` | MDEF `64` | Respawn `180s` | EXP `1260`.
```mermaid
flowchart LR
  S0["Spawn/IDLE (arachna)"] --> S1["Aggro / CHASE"]
  S1 --> SK1["Skill1: Jato de Ácido (CD 7000ms)"]
  S1 --> SK2["Skill2: Névoa Tóxica (CD 11000ms)"]
  S1 --> R0["onTimer: applyEffect+explode"]
  S1 --> D["HP <= 0: Morte Definitiva (_deathHandled) -> Respawn 180s"]
```
```json
{
  "skills": {
    "skill1": {
      "name": "Jato de Ácido",
      "formula": "a.mat * 1.9 - b.mdf * 0.4",
      "cooldown": 7000,
      "range": 220,
      "vfx": "anim_Water4",
      "status": "poison"
    },
    "skill2": {
      "name": "Névoa Tóxica",
      "formula": "a.mat * 1.7 - b.mdf * 0.4",
      "cooldown": 11000,
      "range": 120,
      "vfx": "anim_StatePoison",
      "status": "poison"
    }
  },
  "special_behaviors": {
    "description": "MINI-BOSS: Jato de Ácido em linha, Névoa Tóxica com veneno longo e teia que puxa inimigos fugindo.",
    "pullFleeingTarget": true,
    "rules": [
      {
        "trigger": "onTimer",
        "intervalMs": 11000,
        "actions": [
          {
            "type": "applyEffect",
            "effect": "poison",
            "durationMs": 7000
          },
          {
            "type": "explode",
            "radius": 120,
            "damage": 110
          }
        ]
      }
    ]
  }
}
```

### 👑 BOSS: Ekkimu (Boss) (`ekkimu` — Lv 45 · `vampire`)
- **Stats:** HP `9400` | ATK `185` | DEF `72` | MATK `110` | MDEF `64` | Respawn `480s` | EXP `1680`.
```mermaid
flowchart LR
  S0["Spawn/IDLE (ekkimu)"] --> S1["Aggro / CHASE"]
  S1 --> SK1["Skill1: Garra Sangrenta (CD 5000ms)"]
  S1 --> SK2["Skill2: Investida Sônica (CD 9000ms)"]
  S1 --> R0["onAttack: applyEffect"]
  S1 --> D["HP <= 0: Morte Definitiva (_deathHandled) -> Respawn 480s"]
```
```json
{
  "skills": {
    "skill1": {
      "name": "Garra Sangrenta",
      "formula": "a.atk * 1.8 - b.def * 0.45",
      "cooldown": 5000,
      "range": 60,
      "vfx": "anim_ClawSpecial1",
      "status": "bleed"
    },
    "skill2": {
      "name": "Investida Sônica",
      "formula": "a.atk * 2.2 - b.def * 0.4",
      "cooldown": 9000,
      "range": 110,
      "vfx": "anim_SlashSpecial2",
      "status": "bleed"
    }
  },
  "special_behaviors": {
    "description": "BOSS 6: Bleed, dano bônus por velocidade do alvo e a cada 40s abre barra de 30s exigindo acerto crítico ou cura 100%.",
    "speedScaling": 0.45,
    "critCheckRegenBar": {
      "intervalSec": 40,
      "windowSec": 30
    },
    "rules": [
      {
        "trigger": "onAttack",
        "chance": 0.45,
        "actions": [
          {
            "type": "applyEffect",
            "effect": "bleed",
            "durationMs": 5000
          }
        ]
      }
    ]
  }
}
```

### 👑 BOSS: Harrisi (Boss) (`harrisi` — Lv 47 · `insectoid`)
- **Stats:** HP `11200` | ATK `196` | DEF `88` | MATK `138` | MDEF `74` | Respawn `540s` | EXP `2100`.
```mermaid
flowchart LR
  S0["Spawn/IDLE (harrisi)"] --> S1["Aggro / CHASE"]
  S1 --> SK1["Skill1: Teia & Jato Ácido (CD 7500ms)"]
  S1 --> SK2["Skill2: Combustão Venenosa (CD 12000ms)"]
  S1 --> R0["onTimer: applyEffect+applyEffect"]
  S1 --> R1["onHpBelow <=40%: shout+explode"]
  S1 --> D["HP <= 0: Morte Definitiva (_deathHandled) -> Respawn 540s"]
```
```json
{
  "skills": {
    "skill1": {
      "name": "Teia & Jato Ácido",
      "formula": "a.atk * 2.0 - b.def * 0.35",
      "cooldown": 7500,
      "range": 220,
      "vfx": "anim_StateParalys",
      "status": "poison"
    },
    "skill2": {
      "name": "Combustão Venenosa",
      "formula": "a.mat * 2.4 - b.mdf * 0.35",
      "cooldown": 12000,
      "range": 150,
      "vfx": "anim_Explosion1",
      "status": "poison"
    }
  },
  "special_behaviors": {
    "description": "BOSS 7: Combina todas as habilidades das Aracnas + Combustão Venenosa (<40% HP por 15s causando 3x dano).",
    "debuffBonus": 45,
    "counterPoisonChance": 40,
    "rushParalyzedTarget": true,
    "pullFleeingTarget": true,
    "poisonCombustion": {
      "hpBelowPct": 40,
      "durationMs": 15000,
      "mult": 3
    },
    "rules": [
      {
        "trigger": "onTimer",
        "intervalMs": 8500,
        "actions": [
          {
            "type": "applyEffect",
            "effect": "paralyze",
            "durationMs": 2200
          },
          {
            "type": "applyEffect",
            "effect": "poison",
            "durationMs": 6500
          }
        ]
      },
      {
        "trigger": "onHpBelow",
        "threshold": 40,
        "once": true,
        "actions": [
          {
            "type": "shout",
            "text": "COMBUSTÃO VENENOSA!"
          },
          {
            "type": "explode",
            "radius": 150,
            "damage": 180
          }
        ]
      }
    ]
  }
}
```

### 👑 BOSS: Liche Ancestral (Boss) (`liche` — Lv 55 · `relict`)
- **Stats:** HP `15800` | ATK `168` | DEF `86` | MATK `248` | MDEF `112` | Respawn `660s` | EXP `3200`.
```mermaid
flowchart LR
  S0["Spawn/IDLE (liche)"] --> S1["Aggro / CHASE"]
  S1 --> SK1["Skill1: Raízes Emergentes (CD 9000ms)"]
  S1 --> SK2["Skill2: Sombra da Floresta Antiga (CD 22000ms)"]
  S1 --> R0["onTimer: increase_cooldown+explode"]
  S1 --> R1["onHpBelow <=69%: shout+summon+teleport"]
  S1 --> R2["onHpBelow <=34%: shout+intangible+teleport"]
  S1 --> D["HP <= 0: Morte Definitiva (_deathHandled) -> Respawn 660s"]
```
```json
{
  "skills": {
    "skill1": {
      "name": "Raízes Emergentes",
      "formula": "a.mat * 2.0 - b.mdf * 0.4",
      "cooldown": 9000,
      "range": 180,
      "vfx": "anim_Earth4",
      "status": "root"
    },
    "skill2": {
      "name": "Sombra da Floresta Antiga",
      "formula": "a.mat * 2.3 - b.mdf * 0.35",
      "cooldown": 22000,
      "range": 200,
      "vfx": "anim_Mist",
      "status": "none"
    }
  },
  "special_behaviors": {
    "description": "BOSS 8: +5% ATK/magia; 100-70% Raízes (40% dobra CD); 69-35% invoca 6 Lobos + TP; <34% intangível real 20s + TP + cura 50% se abater jogador nessa janela.",
    "magicHitStackAtkPct": 5,
    "rules": [
      {
        "trigger": "onTimer",
        "intervalMs": 9000,
        "chance": 0.4,
        "actions": [
          {
            "type": "increase_cooldown",
            "doubleOneSkill": true
          },
          {
            "type": "explode",
            "radius": 180,
            "damage": 170
          }
        ]
      },
      {
        "trigger": "onHpBelow",
        "threshold": 69,
        "once": true,
        "actions": [
          {
            "type": "shout",
            "text": "A floresta responde ao meu chamado!"
          },
          {
            "type": "summon",
            "templateId": "lobo",
            "count": 6,
            "maxActive": 6,
            "durationSec": 35
          },
          {
            "type": "teleport"
          }
        ]
      },
      {
        "trigger": "onHpBelow",
        "threshold": 34,
        "once": true,
        "actions": [
          {
            "type": "shout",
            "text": "Torne-se adubo das raízes antigas!"
          },
          {
            "type": "intangible",
            "durationMs": 20000,
            "healOnKillPct": 50
          },
          {
            "type": "teleport"
          }
        ]
      }
    ]
  }
}
```

### 👑 BOSS: Demônio — Fiend (Boss) (`fiend` — Lv 60 · `relict`)
- **Stats:** HP `19500` | ATK `265` | DEF `112` | MATK `190` | MDEF `95` | Respawn `780s` | EXP `4100`.
```mermaid
flowchart LR
  S0["Spawn/IDLE (fiend)"] --> S1["Aggro / CHASE"]
  S1 --> SK1["Skill1: Hipnose Mágica (CD 9000ms)"]
  S1 --> SK2["Skill2: Impacto Brutal (CD 10000ms)"]
  S1 --> D["HP <= 0: Morte Definitiva (_deathHandled) -> Respawn 780s"]
```
```json
{
  "skills": {
    "skill1": {
      "name": "Hipnose Mágica",
      "formula": "a.mat * 1.5 - b.mdf * 0.4",
      "cooldown": 9000,
      "range": 200,
      "vfx": "anim_StateChaos",
      "status": "none"
    },
    "skill2": {
      "name": "Impacto Brutal",
      "formula": "a.atk * 2.5 - b.def * 0.35",
      "cooldown": 10000,
      "range": 75,
      "vfx": "anim_Earth5",
      "status": "stun"
    }
  },
  "special_behaviors": {
    "description": "BOSS 9: Imune a debuffs (100%). Ciclo sequencial estrito 1->2->3 (8s): Hipnose (troca forçada + dobra CD) -> Regeneração 5%-20% -> Impacto Brutal (55% stun 20s).",
    "sequentialCycle": {
      "intervalMs": 8000,
      "steps": [
        {
          "actions": [
            {
              "type": "shout",
              "text": "Olhe para o terceiro olho!"
            },
            {
              "type": "force_hero_switch"
            }
          ]
        },
        {
          "actions": [
            {
              "type": "shout",
              "text": "Regeneração demoníaca!"
            },
            {
              "type": "healPercent",
              "minPct": 5,
              "maxPct": 20
            }
          ]
        },
        {
          "chance": 0.55,
          "actions": [
            {
              "type": "shout",
              "text": "IMPACTO BRUTAL!"
            },
            {
              "type": "applyEffect",
              "effect": "stun",
              "durationMs": 20000
            }
          ]
        }
      ]
    }
  }
}
```

### 👑 BOSS: Fetulho (Boss) (`fetulho` — Lv 66 · `necrophage`)
- **Stats:** HP `24000` | ATK `280` | DEF `120` | MATK `290` | MDEF `120` | Respawn `900s` | EXP `6500`.
```mermaid
flowchart LR
  S0["Spawn/IDLE (fetulho)"] --> S1["Aggro / CHASE"]
  S1 --> SK1["Skill1: Maldição do Fetulho (CD 8000ms)"]
  S1 --> SK2["Skill2: Invocação Abissal / Dreno Vital (CD 12000ms)"]
  S1 --> R0["onTimer: necro_antiheal"]
  S1 --> R1["onTimer: retreat_grids+applyEffect"]
  S1 --> R2["onTimer: summon"]
  S1 --> R3["onTimer: lifesteal_rng"]
  S1 --> D["HP <= 0: Morte Definitiva (_deathHandled) -> Respawn 900s"]
```
```json
{
  "skills": {
    "skill1": {
      "name": "Maldição do Fetulho",
      "formula": "a.mat * 2.2 - b.mdf * 0.35",
      "cooldown": 8000,
      "range": 160,
      "vfx": "anim_StateDeath",
      "status": "none"
    },
    "skill2": {
      "name": "Invocação Abissal / Dreno Vital",
      "formula": "a.mat * 2.5 - b.mdf * 0.35",
      "cooldown": 12000,
      "range": 200,
      "vfx": "anim_Absorb",
      "status": "slow"
    }
  },
  "special_behaviors": {
    "description": "BOSS 10 (FINAL): 3 barras de fase (pula direto p/ Fase 3 se mapa limpo). Fase 1: reflete 35% + necro_antiheal; Fase 2: recua 3 grids + confusão/slow + invoca boss 30s (máx 2); Fase 3: dreno 5%–20%.",
    "phaseBars": 3,
    "secretSkipToLastBarIfMapCleared": true,
    "reflectDamagePercent": 35,
    "rules": [
      {
        "trigger": "onTimer",
        "phaseBar": 1,
        "intervalMs": 8000,
        "actions": [
          {
            "type": "necro_antiheal"
          }
        ]
      },
      {
        "trigger": "onTimer",
        "phaseBar": 2,
        "intervalMs": 8000,
        "actions": [
          {
            "type": "retreat_grids",
            "grids": 3
          },
          {
            "type": "applyEffect",
            "effect": "confusion_slow",
            "durationMs": 5000
          }
        ]
      },
      {
        "trigger": "onTimer",
        "phaseBar": 2,
        "intervalMs": 25000,
        "actions": [
          {
            "type": "summon",
            "durationSec": 30,
            "maxActive": 2
          }
        ]
      },
      {
        "trigger": "onTimer",
        "phaseBar": 3,
        "intervalMs": 7000,
        "actions": [
          {
            "type": "lifesteal_rng",
            "minPct": 5,
            "maxPct": 20
          }
        ]
      }
    ]
  }
}
```

### 👑 BOSS: Nithral — Guerreiro da Caçada (Boss) (`nithral` — Lv 72 · `elementa`)
- **Stats:** HP `42000` | ATK `320` | DEF `145` | MATK `160` | MDEF `135` | Respawn `900s` | EXP `9800`.
```mermaid
flowchart LR
  S0["Spawn/IDLE (nithral)"] --> S1["Aggro / CHASE"]
  S1 --> SK1["Skill1: Esmagamento da Caçada (CD 6500ms)"]
  S1 --> SK2["Skill2: Impacto Abissal (CD 11000ms)"]
  S1 --> R0["onHpBelow <=70%: teleport_center+force_field+shout"]
  S1 --> R1["onHpBelow <=35%: teleport_center+force_field+shout"]
  S1 --> R2["onTimer: shout+summon"]
  S1 --> D["HP <= 0: Morte Definitiva (_deathHandled) -> Respawn 900s"]
```
```json
{
  "skills": {
    "skill1": {
      "name": "Esmagamento da Caçada",
      "formula": "a.atk * 1.95 - b.def * 0.45",
      "cooldown": 6500,
      "range": 95,
      "vfx": "anim_SlashSpecial3",
      "status": "vulnerability",
      "knockback": 75
    },
    "skill2": {
      "name": "Impacto Abissal",
      "formula": "a.atk * 2.2 - b.def * 0.4",
      "cooldown": 11000,
      "range": 135,
      "vfx": "anim_Earth5",
      "status": "knockback"
    }
  },
  "special_behaviors": {
    "description": "BOSS NITHRAL (LV 72): Golpes pesados 2M com knockback/vulnerability; aos 70% e 35% HP teleporta ao centro, ativa Campo de Força (-80% dano) e regenera por 10s (quebrável por dano acumulado); abre portais (24s) invocando 2-3 Cães da Caçada Selvagem (máx 3).",
    "rules": [
      {
        "trigger": "onHpBelow",
        "threshold": 70,
        "once": true,
        "actions": [
          {
            "type": "teleport_center"
          },
          {
            "type": "force_field",
            "durationMs": 10000,
            "damageReductionPct": 80,
            "regenPctPerSec": 1.8,
            "breakDamage": 1800,
            "vfx": "anim_30FPS_FA01_09_Barrier"
          },
          {
            "type": "shout",
            "text": "A Geada Branca me restaura! Quebrem minha barreira se puderem!"
          }
        ]
      },
      {
        "trigger": "onHpBelow",
        "threshold": 35,
        "once": true,
        "actions": [
          {
            "type": "teleport_center"
          },
          {
            "type": "force_field",
            "durationMs": 10000,
            "damageReductionPct": 80,
            "regenPctPerSec": 2,
            "breakDamage": 2200,
            "vfx": "anim_30FPS_FA01_09_Barrier"
          },
          {
            "type": "shout",
            "text": "A Caçada Selvagem não cai diante de mortais!"
          }
        ]
      },
      {
        "trigger": "onTimer",
        "intervalMs": 24000,
        "chance": 1,
        "actions": [
          {
            "type": "shout",
            "text": "Portais do Gelo! Venham, cães da Caçada!"
          },
          {
            "type": "summon",
            "templateId": "cerberus_cacada",
            "count": 2,
            "maxActive": 3,
            "durationSec": 65,
            "vfx": "anim_Darkness5"
          }
        ]
      }
    ]
  }
}
```

### ⚔️ MINI-BOSS/ELITE: Nekker (`nekker` — Lv 38 · `ogroid`)
- **Stats:** HP `2150` | ATK `140` | DEF `50` | MATK `30` | MDEF `36` | Respawn `62s` | EXP `560`.
```mermaid
flowchart LR
  S0["Spawn/IDLE (nekker)"] --> S1["Aggro / CHASE"]
  S1 --> SK1["Skill1: Emboscada de Bando (CD 4000ms)"]
  S1 --> D["HP <= 0: Morte Definitiva (_deathHandled) -> Respawn 62s"]
```
```json
{
  "skills": {
    "skill1": {
      "name": "Emboscada de Bando",
      "formula": "a.atk * 1.6 - b.def * 0.5",
      "cooldown": 4000,
      "range": 48,
      "vfx": "anim_Claw",
      "status": "none"
    }
  },
  "special_behaviors": {
    "description": "+40% dano em alvos com HP cheio, 30% de bloqueio físico e chama outro Nekker próximo ao entrar em combate.",
    "fullHpBonusDmgPct": 40,
    "physBlockChance": 30,
    "assistNearbyOnAggro": true
  }
}
```

### ⚔️ MINI-BOSS/ELITE: Cão da Caçada Selvagem (`cerberus_cacada` — Lv 40 · `elementa`)
- **Stats:** HP `3400` | ATK `165` | DEF `68` | MATK `95` | MDEF `64` | Respawn `75s` | EXP `780`.
```mermaid
flowchart LR
  S0["Spawn/IDLE (cerberus_cacada)"] --> S1["Aggro / CHASE"]
  S1 --> SK1["Skill1: Garra Gélida (CD 4500ms)"]
  S1 --> SK2["Skill2: Sopro Gélido da Caçada (CD 9500ms)"]
  S1 --> R0["onHit: apply_status+shout"]
  S1 --> D["HP <= 0: Morte Definitiva (_deathHandled) -> Respawn 75s"]
```
```json
{
  "skills": {
    "skill1": {
      "name": "Garra Gélida",
      "formula": "a.atk * 1.45 - b.def * 0.6",
      "cooldown": 4500,
      "range": 55,
      "vfx": "anim_Claw",
      "status": null
    },
    "skill2": {
      "name": "Sopro Gélido da Caçada",
      "formula": "a.atk * 1.6 - b.mdf * 0.5",
      "cooldown": 9500,
      "range": 130,
      "vfx": "anim_Ice3",
      "status": "freeze"
    }
  },
  "special_behaviors": {
    "description": "Cão da Caçada Selvagem: 35% de chance ao sofrer ataque de contra-atacar com rajada gélida aplicando Congelamento (freeze).",
    "counterFreezeChance": 0.35,
    "rules": [
      {
        "trigger": "onHit",
        "chance": 0.35,
        "cooldownMs": 3500,
        "actions": [
          {
            "type": "apply_status",
            "status": "freeze",
            "durationMs": 2200
          },
          {
            "type": "shout",
            "text": "*Uivo gélido da Caçada!*"
          }
        ]
      }
    ]
  }
}
```

### ⚔️ MINI-BOSS/ELITE: Golem (`golem` — Lv 40 · `construct`)
- **Stats:** HP `4200` | ATK `92` | DEF `110` | MATK `145` | MDEF `72` | Respawn `75s` | EXP `690`.
```mermaid
flowchart LR
  S0["Spawn/IDLE (golem)"] --> S1["Aggro / CHASE"]
  S1 --> SK1["Skill1: Abalo Rúnico (CD 6000ms)"]
  S1 --> R0["onTimer: applyEffect"]
  S1 --> D["HP <= 0: Morte Definitiva (_deathHandled) -> Respawn 75s"]
```
```json
{
  "skills": {
    "skill1": {
      "name": "Abalo Rúnico",
      "formula": "a.mat * 1.8 - b.mdf * 0.45",
      "cooldown": 6000,
      "range": 85,
      "vfx": "anim_Earth3",
      "status": "stun"
    }
  },
  "special_behaviors": {
    "description": "DEF altíssima, velocidade baixa, ataque mágico com stun e recebe metade (50%) de todo dano não-crítico.",
    "nonCritDmgMult": 0.5,
    "rules": [
      {
        "trigger": "onTimer",
        "intervalMs": 6000,
        "actions": [
          {
            "type": "applyEffect",
            "effect": "stun",
            "durationMs": 2000
          }
        ]
      }
    ]
  }
}
```

### ⚔️ MINI-BOSS/ELITE: Pantera Negra (`pantera` — Lv 40 · `beast`)
- **Stats:** HP `2250` | ATK `162` | DEF `48` | MATK `30` | MDEF `40` | Respawn `68s` | EXP `640`.
```mermaid
flowchart LR
  S0["Spawn/IDLE (pantera)"] --> S1["Aggro / CHASE"]
  S1 --> SK1["Skill1: Salto Felino (CD 3500ms)"]
  S1 --> D["HP <= 0: Morte Definitiva (_deathHandled) -> Respawn 68s"]
```
```json
{
  "skills": {
    "skill1": {
      "name": "Salto Felino",
      "formula": "a.atk * 1.65 - b.def * 0.5",
      "cooldown": 3500,
      "range": 52,
      "vfx": "anim_Claw",
      "status": "bleed"
    }
  },
  "special_behaviors": {
    "description": "Predador furtivo ultrarrápido com 50% de chance de esquivar de golpes físicos.",
    "physDodgeChance": 50
  }
}
```

### ⚔️ MINI-BOSS/ELITE: Súcubo (`sucubo` — Lv 47 · `relict`)
- **Stats:** HP `3650` | ATK `164` | DEF `60` | MATK `168` | MDEF `82` | Respawn `78s` | EXP `940`.
```mermaid
flowchart LR
  S0["Spawn/IDLE (sucubo)"] --> S1["Aggro / CHASE"]
  S1 --> SK1["Skill1: Toque Sonífero (CD 6000ms)"]
  S1 --> SK2["Skill2: Encanto Mágico (CD 14000ms)"]
  S1 --> R0["onAttack: applyEffect"]
  S1 --> R1["onTimer: charm_ally_attack"]
  S1 --> D["HP <= 0: Morte Definitiva (_deathHandled) -> Respawn 78s"]
```
```json
{
  "skills": {
    "skill1": {
      "name": "Toque Sonífero",
      "formula": "a.atk * 1.7 - b.def * 0.45",
      "cooldown": 6000,
      "range": 58,
      "vfx": "anim_StateSleep",
      "status": "none"
    },
    "skill2": {
      "name": "Encanto Mágico",
      "formula": "a.mat * 1.6 - b.mdf * 0.4",
      "cooldown": 14000,
      "range": 160,
      "vfx": "anim_StateChaos",
      "status": "none"
    }
  },
  "special_behaviors": {
    "description": "Imune a críticos e debuffs (100%); 30% chance de sleep (4s) e encanta alvo por 10s para atacar aliados se >1 oponente.",
    "rules": [
      {
        "trigger": "onAttack",
        "chance": 0.3,
        "actions": [
          {
            "type": "applyEffect",
            "effect": "sleep",
            "durationMs": 4000
          }
        ]
      },
      {
        "trigger": "onTimer",
        "intervalMs": 14000,
        "actions": [
          {
            "type": "charm_ally_attack",
            "durationMs": 10000
          }
        ]
      }
    ]
  }
}
```

### ⚔️ MINI-BOSS/ELITE: Endriúga (`endriuga` — Lv 48 · `insectoid`)
- **Stats:** HP `3450` | ATK `175` | DEF `76` | MATK `48` | MDEF `54` | Respawn `72s` | EXP `960`.
```mermaid
flowchart LR
  S0["Spawn/IDLE (endriuga)"] --> S1["Aggro / CHASE"]
  S1 --> SK1["Skill1: Ferrão Venenoso (CD 4500ms)"]
  S1 --> R0["onAttack: applyEffect"]
  S1 --> D["HP <= 0: Morte Definitiva (_deathHandled) -> Respawn 72s"]
```
```json
{
  "skills": {
    "skill1": {
      "name": "Ferrão Venenoso",
      "formula": "a.atk * 1.65 - b.def * 0.5",
      "cooldown": 4500,
      "range": 52,
      "vfx": "anim_StatePoison",
      "status": "poison"
    }
  },
  "special_behaviors": {
    "description": "Insectoide de carapaça dura com 55% de chance de aplicar veneno nos ataques.",
    "rules": [
      {
        "trigger": "onAttack",
        "chance": 0.55,
        "actions": [
          {
            "type": "applyEffect",
            "effect": "poison",
            "durationMs": 5000
          }
        ]
      }
    ]
  }
}
```

### ⚔️ MINI-BOSS/ELITE: Bruxa Aquática (`bruxaquatica` — Lv 51 · `necrophage`)
- **Stats:** HP `4100` | ATK `178` | DEF `68` | MATK `160` | MDEF `78` | Respawn `82s` | EXP `1120`.
```mermaid
flowchart LR
  S0["Spawn/IDLE (bruxaquatica)"] --> S1["Aggro / CHASE"]
  S1 --> SK1["Skill1: Bola de Lama (CD 7500ms)"]
  S1 --> R0["onTimer: applyEffect"]
  S1 --> D["HP <= 0: Morte Definitiva (_deathHandled) -> Respawn 82s"]
```
```json
{
  "skills": {
    "skill1": {
      "name": "Bola de Lama",
      "formula": "a.mat * 1.8 - b.mdf * 0.4",
      "cooldown": 7500,
      "range": 260,
      "vfx": "anim_Earth1",
      "status": "none"
    }
  },
  "special_behaviors": {
    "description": "Imune a debuffs (100%), aggro longo (320px) e arremessa Bola de Lama causando cegueira (50% MISS por 20s).",
    "rules": [
      {
        "trigger": "onTimer",
        "intervalMs": 7500,
        "actions": [
          {
            "type": "applyEffect",
            "effect": "blind",
            "durationMs": 20000
          }
        ]
      }
    ]
  }
}
```

### ⚔️ MINI-BOSS/ELITE: Guerreiro Endriúga (`guerreiroendriuga` — Lv 51 · `insectoid`)
- **Stats:** HP `4350` | ATK `192` | DEF `90` | MATK `52` | MDEF `62` | Respawn `84s` | EXP `1180`.
```mermaid
flowchart LR
  S0["Spawn/IDLE (guerreiroendriuga)"] --> S1["Aggro / CHASE"]
  S1 --> SK1["Skill1: Pinça Debilitante (CD 5000ms)"]
  S1 --> R0["onTimer: applyEffect"]
  S1 --> D["HP <= 0: Morte Definitiva (_deathHandled) -> Respawn 84s"]
```
```json
{
  "skills": {
    "skill1": {
      "name": "Pinça Debilitante",
      "formula": "a.atk * 1.8 - b.def * 0.45",
      "cooldown": 5000,
      "range": 56,
      "vfx": "anim_SlashSpecial1",
      "status": "poison"
    }
  },
  "special_behaviors": {
    "description": "Aplica veneno e reduz dano físico do alvo por 5s; dobra chance crítica quando perto de morrer.",
    "lowHpDoubleCrit": true,
    "rules": [
      {
        "trigger": "onTimer",
        "intervalMs": 5000,
        "actions": [
          {
            "type": "applyEffect",
            "effect": "poison",
            "durationMs": 5000
          }
        ]
      }
    ]
  }
}
```

### ⚔️ MINI-BOSS/ELITE: Necroso (`necroso` — Lv 56 · `necrophage`)
- **Stats:** HP `4600` | ATK `210` | DEF `80` | MATK `110` | MDEF `68` | Respawn `86s` | EXP `1380`.
```mermaid
flowchart LR
  S0["Spawn/IDLE (necroso)"] --> S1["Aggro / CHASE"]
  S1 --> SK1["Skill1: Miasma Necrótico (CD 5000ms)"]
  S1 --> R0["onAttack: applyEffect+applyEffect"]
  S1 --> D["HP <= 0: Morte Definitiva (_deathHandled) -> Respawn 86s"]
```
```json
{
  "skills": {
    "skill1": {
      "name": "Miasma Necrótico",
      "formula": "a.atk * 1.8 - b.def * 0.45",
      "cooldown": 5000,
      "range": 58,
      "vfx": "anim_StatePoison",
      "status": "poison"
    }
  },
  "special_behaviors": {
    "description": "Aplica bleed, poison e reduz dano do alvo por 5s; explode ao morrer tirando 15% do HP atual do assassino e leva IK + explosão de fogo.",
    "deathExplodeTargetHpPct": 15,
    "fireInstantKillExplode": true,
    "rules": [
      {
        "trigger": "onAttack",
        "chance": 0.5,
        "actions": [
          {
            "type": "applyEffect",
            "effect": "bleed",
            "durationMs": 5000
          },
          {
            "type": "applyEffect",
            "effect": "poison",
            "durationMs": 5000
          }
        ]
      }
    ]
  }
}
```

### ⚔️ MINI-BOSS/ELITE: Aparição Noturna (`aparicaonoturna` — Lv 58 · `specter`)
- **Stats:** HP `5100` | ATK `165` | DEF `84` | MATK `235` | MDEF `110` | Respawn `90s` | EXP `1560`.
```mermaid
flowchart LR
  S0["Spawn/IDLE (aparicaonoturna)"] --> S1["Aggro / CHASE"]
  S1 --> SK1["Skill1: Distorção Noturna (CD 5500ms)"]
  S1 --> SK2["Skill2: Miragem Lunar (CD 16000ms)"]
  S1 --> R0["onTimer: increase_cooldown"]
  S1 --> R1["onTimer: clone"]
  S1 --> D["HP <= 0: Morte Definitiva (_deathHandled) -> Respawn 90s"]
```
```json
{
  "skills": {
    "skill1": {
      "name": "Distorção Noturna",
      "formula": "a.mat * 1.9 - b.mdf * 0.4",
      "cooldown": 5500,
      "range": 110,
      "vfx": "anim_Darkness4",
      "status": "none"
    },
    "skill2": {
      "name": "Miragem Lunar",
      "formula": "a.mat * 1.6 - b.mdf * 0.4",
      "cooldown": 16000,
      "range": 120,
      "vfx": "anim_Mist",
      "status": "none"
    }
  },
  "special_behaviors": {
    "description": "30% bloqueio físico; aumenta cooldown das skills atingidas e cria clone onde atacar o errado cura a Aparição Noturna.",
    "physBlockChance": 30,
    "cloneMechanic": {
      "splitHp": false,
      "wrongCloneHeals": true
    },
    "rules": [
      {
        "trigger": "onTimer",
        "intervalMs": 5500,
        "actions": [
          {
            "type": "increase_cooldown",
            "seconds": 3
          }
        ]
      },
      {
        "trigger": "onTimer",
        "intervalMs": 16000,
        "actions": [
          {
            "type": "clone",
            "wrongCloneHeals": true,
            "durationSec": 22
          }
        ]
      }
    ]
  }
}
```

## 2. TODAS AS 184 HABILIDADES DOS 23 HERÓIS (CÓDIGO / FÓRMULA / REGRA)

### Cerys an Craite (`cerys` — Bruxo Combatente)
| Slot | ID | Nome | `effect_type` | `target_mode` | Fórmula / Código de Execução | Custo / CD / Alcance / Duração |
| :---: | :--- | :--- | :--- | :--- | :--- | :---: |
| 1 | `cerys_1` | **Golpe de Escudo** | `damage` | `nearest` | `a.atk * 1.15 + a.mat * 0.35 - b.def * 0.2` | 0 Vig / 1000ms / 70px / 800ms |
| 2 | `cerys_2` | **Corte do Clã** | `slow` | `aoe_enemies` | `a.atk * 2.6 - b.def * 1.2` | 15 Vig / 5000ms / 110px / 2000ms |
| 3 | `cerys_3` | **Muralha de Kaer Trolde** | `shield` | `ally` | `a.atk * 1.5 + a.mat * 1.5 + 80` | 20 Vig / 9000ms / 140px / 4000ms |
| 4 | `cerys_4` | **Investida da Rainha** | `stun` | `line` | `a.atk * 2.6 - b.def * 1.2` | 25 Vig / 11000ms / 240px / 1500ms |
| 5 | `cerys_5` | **Grito de Skellige** | `taunt` | `aoe_enemies` | `a.atk * 3.5 - b.def * 1.5` | 30 Vig / 14000ms / 200px / 4000ms |
| 6 | `cerys_6` | **Julgamento de An Craite** | `armor_shred` | `aoe_enemies` | `a.atk * 5.0 - b.def * 2.5` | 45 Vig / 22000ms / 140px / 5000ms |
| 7 | `cerys_7` | **Postura Inabalável** | `reflect` | `self` | `a.atk * 1.5 + a.mat * 1.5 + 80` | 25 Vig / 12000ms / 40px / 3000ms |
| 8 | `cerys_8` | **Tempestade do Mar do Norte** | `damage` | `aoe_enemies` | `a.atk * 3.5 - b.def * 1.5` | 30 Vig / 16000ms / 120px / 0ms |

### Cirilla (Ciri) (`ciri` — Assassina Glass Cannon)
| Slot | ID | Nome | `effect_type` | `target_mode` | Fórmula / Código de Execução | Custo / CD / Alcance / Duração |
| :---: | :--- | :--- | :--- | :--- | :--- | :---: |
| 1 | `ciri_1` | **Passo Relâmpago** | `blink` | `nearest` | `a.atk * 1.15 + a.mat * 0.35 - b.def * 0.2` | 0 Vig / 1100ms / 210px / 0ms |
| 2 | `ciri_2` | **Dança da Andorinha** | `bleed` | `nearest` | `(a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)` | 15 Vig / 5000ms / 90px / 3000ms |
| 3 | `ciri_3` | **Fuga Dimensional** | `invulnerable` | `line` | `(a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)` | 20 Vig / 8000ms / 180px / 2000ms |
| 4 | `ciri_4` | **Investida do Tempo** | `dash` | `line` | `(a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)` | 25 Vig / 11000ms / 310px / 0ms |
| 5 | `ciri_5` | **Ruptura de Lara Dorren** | `knockback` | `aoe_enemies` | `(a.atk * 2.8 - b.def) + (a.mat * 2.8 - b.mdf)` | 30 Vig / 13000ms / 180px / 0ms |
| 6 | `ciri_6` | **Fúria do Espaço-Tempo** | `multi_blink_crit` | `aoe_enemies` | `(a.atk * 3.0 - b.def * 1.2) + (a.mat * 3.0 - b.mdf * 1.2)` | 45 Vig / 23000ms / 250px / 0ms |
| 7 | `ciri_7` | **Lâmina da Senhora do Tempo** | `magic_weapon_buff` | `self` | `a.atk * 1.5 + a.mat * 1.5 + 80` | 25 Vig / 12000ms / 40px / 6000ms |
| 8 | `ciri_8` | **Grito da Fonte** | `stun` | `aoe_enemies` | `(a.atk * 2.8 - b.def) + (a.mat * 2.8 - b.mdf)` | 30 Vig / 17000ms / 280px / 2000ms |

### Dandelion (Jaskier) (`dandelion` — Bardo de Buffs / Suporte)
| Slot | ID | Nome | `effect_type` | `target_mode` | Fórmula / Código de Execução | Custo / CD / Alcance / Duração |
| :---: | :--- | :--- | :--- | :--- | :--- | :---: |
| 1 | `dandelion_1` | **Acorde Afiado** | `damage` | `nearest` | `a.mat * 1.25 + a.atk * 0.25 - b.mdf * 0.2` | 0 Vig / 1000ms / 300px / 0ms |
| 2 | `dandelion_2` | **Balada do Lobo Branco** | `buff_atk_speed` | `ally` | `a.mat * 2.5 + 80` | 15 Vig / 6000ms / 240px / 6000ms |
| 3 | `dandelion_3` | **Insulto Poético** | `armor_shred` | `nearest` | `a.mat * 2.8 - b.mdf * 1.3` | 20 Vig / 8000ms / 270px / 5000ms |
| 4 | `dandelion_4` | **Passo de Salão** | `retreat_slow` | `aoe_enemies` | `a.mat * 2.8 - b.mdf * 1.3` | 25 Vig / 10000ms / 170px / 3000ms |
| 5 | `dandelion_5` | **Crescendo de Oxenfurt** | `knockback` | `aoe_enemies` | `a.mat * 4.0 - b.mdf * 2.0` | 30 Vig / 13000ms / 270px / 0ms |
| 6 | `dandelion_6` | **Obra-Prima do Bardo** | `heal_and_aoe_damage` | `aoe_enemies` | `a.mat * 5.2 - b.mdf * 2.2` | 45 Vig / 22000ms / 310px / 0ms |
| 7 | `dandelion_7` | **Saque de Adaga Oculta** | `crit_if_debuffed` | `nearest` | `a.atk * 2.5 + 40` | 25 Vig / 10000ms / 70px / 0ms |
| 8 | `dandelion_8` | **Canção da Taverna** | `heal_over_time` | `ally` | `a.mat * 2.5 + 80` | 30 Vig / 15000ms / 270px / 5000ms |

### Dettlaff van der Eretein (`dettlaff` — Vampiro Superior)
| Slot | ID | Nome | `effect_type` | `target_mode` | Fórmula / Código de Execução | Custo / CD / Alcance / Duração |
| :---: | :--- | :--- | :--- | :--- | :--- | :---: |
| 1 | `dettlaff_1` | **Garras Carmesim** | `bleed` | `nearest` | `a.atk * 1.15 + a.mat * 0.35 - b.def * 0.2` | 0 Vig / 950ms / 95px / 4000ms |
| 2 | `dettlaff_2` | **Passo de Névoa** | `dash` | `line` | `a.atk * 2.6 - b.def * 1.2` | 15 Vig / 5500ms / 240px / 0ms |
| 3 | `dettlaff_3` | **Enxame de Morcegos** | `blind` | `aoe_enemies` | `(a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)` | 20 Vig / 8500ms / 330px / 2500ms |
| 4 | `dettlaff_4` | **Prisão de Sangue** | `root` | `area_target` | `(a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)` | 25 Vig / 11500ms / 240px / 2000ms |
| 5 | `dettlaff_5` | **Mergulho da Besta** | `knockback` | `area_target` | `a.atk * 3.5 - b.def * 1.5` | 30 Vig / 14000ms / 300px / 0ms |
| 6 | `dettlaff_6` | **Noite das Presas Longas** | `lifesteal_aoe` | `aoe_enemies` | `a.atk * 5.0 - b.def * 2.5` | 45 Vig / 24000ms / 210px / 4000ms |
| 7 | `dettlaff_7` | **Sede de Sangue** | `drain` | `nearest` | `a.atk * 3.5 - b.def * 1.5` | 25 Vig / 11000ms / 70px / 0ms |
| 8 | `dettlaff_8` | **Grito Vampírico** | `fear` | `aoe_enemies` | `(a.atk * 2.8 - b.def) + (a.mat * 2.8 - b.mdf)` | 30 Vig / 16000ms / 240px / 1500ms |

### Sigismund Dijkstra (`dijkstra` — Estrategista e Sabotador)
| Slot | ID | Nome | `effect_type` | `target_mode` | Fórmula / Código de Execução | Custo / CD / Alcance / Duração |
| :---: | :--- | :--- | :--- | :--- | :--- | :---: |
| 1 | `dijkstra_1` | **Golpe de Bengala** | `slow` | `nearest` | `a.atk * 1.15 + a.mat * 0.35 - b.def * 0.2` | 0 Vig / 1050ms / 85px / 2000ms |
| 2 | `dijkstra_2` | **Marca do Espião** | `vulnerability` | `nearest` | `a.atk * 2.6 - b.def * 1.2` | 15 Vig / 6000ms / 360px / 6000ms |
| 3 | `dijkstra_3` | **Capangas da Casa de Banhos** | `summon_minions` | `area_target` | `a.atk * 2.6 - b.def * 1.2` | 20 Vig / 11000ms / 270px / 4000ms |
| 4 | `dijkstra_4` | **Pó Cegante** | `blind` | `aoe_enemies` | `a.atk * 2.6 - b.def * 1.2` | 25 Vig / 10000ms / 140px / 2000ms |
| 5 | `dijkstra_5` | **Armadilha de Novigrad** | `bleed` | `area_target` | `a.atk * 3.5 - b.def * 1.5` | 30 Vig / 13000ms / 240px / 4000ms |
| 6 | `dijkstra_6` | **Xeque-Mate da Inteligência** | `armor_shred` | `area_target` | `a.atk * 5.0 - b.def * 2.5` | 45 Vig / 23000ms / 340px / 5000ms |
| 7 | `dijkstra_7` | **Suborno Tático** | `stun` | `area_target` | `a.atk * 3.5 - b.def * 1.5` | 25 Vig / 12000ms / 240px / 2000ms |
| 8 | `dijkstra_8` | **Adaga na Manga** | `crit_if_marked` | `nearest` | `a.atk * 2.5 + 40` | 30 Vig / 13000ms / 70px / 0ms |

### Eskel (`eskel` — Bruxo Tanque / Defensivo)
| Slot | ID | Nome | `effect_type` | `target_mode` | Fórmula / Código de Execução | Custo / CD / Alcance / Duração |
| :---: | :--- | :--- | :--- | :--- | :--- | :---: |
| 1 | `eskel_1` | **Quen: Égide do Lobo** | `shield` | `self` | `a.atk * 1.15 + a.mat * 0.35 - b.def * 0.2` | 0 Vig / 1200ms / 65px / 5000ms |
| 2 | `eskel_2` | **Corte Pesado do Lobo** | `weaken` | `nearest` | `(a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)` | 15 Vig / 5000ms / 95px / 3000ms |
| 3 | `eskel_3` | **Aard: Onda de Choque** | `knockback` | `aoe_enemies` | `(a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)` | 20 Vig / 8500ms / 175px / 0ms |
| 4 | `eskel_4` | **Yrden: Círculo de Contenção** | `slow` | `area_target` | `(a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)` | 25 Vig / 11000ms / 175px / 5000ms |
| 5 | `eskel_5` | **Igni: Chama de Ferro** | `burn` | `aoe_enemies` | `(a.atk * 2.8 - b.def) + (a.mat * 2.8 - b.mdf)` | 30 Vig / 13000ms / 175px / 4000ms |
| 6 | `eskel_6` | **Axii: Presença Inabalável** | `taunt` | `aoe_enemies` | `(a.atk * 3.0 - b.def * 1.2) + (a.mat * 3.0 - b.mdf * 1.2)` | 45 Vig / 21000ms / 210px / 2000ms |
| 7 | `eskel_7` | **Aparar de Mestre** | `parry` | `self` | `a.atk * 1.5 + a.mat * 1.5 + 80` | 25 Vig / 11000ms / 65px / 2500ms |
| 8 | `eskel_8` | **Decocção de Troll** | `heal_over_time` | `self` | `a.atk * 1.5 + a.mat * 1.5 + 80` | 30 Vig / 16000ms / 40px / 6000ms |

### Filippa Eilhart (`filippa` — Feiticeira de Controle)
| Slot | ID | Nome | `effect_type` | `target_mode` | Fórmula / Código de Execução | Custo / CD / Alcance / Duração |
| :---: | :--- | :--- | :--- | :--- | :--- | :---: |
| 1 | `filippa_1` | **Raio de Megascópio** | `damage` | `nearest` | `a.mat * 1.25 + a.atk * 0.25 - b.mdf * 0.2` | 0 Vig / 1000ms / 380px / 0ms |
| 2 | `filippa_2` | **Voo da Coruja** | `dash` | `line` | `a.mat * 2.8 - b.mdf * 1.3` | 15 Vig / 6000ms / 300px / 0ms |
| 3 | `filippa_3` | **Prisão de Cristal** | `root` | `nearest` | `a.mat * 2.8 - b.mdf * 1.3` | 20 Vig / 9000ms / 340px / 2500ms |
| 4 | `filippa_4` | **Bola de Fogo da Loja** | `burn` | `area_target` | `a.mat * 2.8 - b.mdf * 1.3` | 25 Vig / 11000ms / 360px / 3000ms |
| 5 | `filippa_5` | **Vórtice Arcano** | `pull` | `area_target` | `a.mat * 4.0 - b.mdf * 2.0` | 30 Vig / 14000ms / 340px / 3000ms |
| 6 | `filippa_6` | **Tempestade da Loja** | `silence` | `area_target` | `a.mat * 5.2 - b.mdf * 2.2` | 45 Vig / 23000ms / 340px / 2000ms |
| 7 | `filippa_7` | **Escudo de Rubi** | `shield` | `self` | `a.mat * 2.5 + 80` | 25 Vig / 12000ms / 40px / 4000ms |
| 8 | `filippa_8` | **Rasante de Garras** | `blind` | `nearest` | `a.mat * 4.0 - b.mdf * 2.0` | 30 Vig / 15000ms / 270px / 2000ms |

### Fringilla Vigo (`fringilla` — Feiticeira de Encantamentos)
| Slot | ID | Nome | `effect_type` | `target_mode` | Fórmula / Código de Execução | Custo / CD / Alcance / Duração |
| :---: | :--- | :--- | :--- | :--- | :--- | :---: |
| 1 | `fringilla_1` | **Seta Ilusória** | `blind` | `nearest` | `a.mat * 1.25 + a.atk * 0.25 - b.mdf * 0.2` | 0 Vig / 1000ms / 360px / 2000ms |
| 2 | `fringilla_2` | **Espelho de Toussaint** | `decoy_explosion` | `area_target` | `a.mat * 2.8 - b.mdf * 1.3` | 15 Vig / 6000ms / 140px / 3000ms |
| 3 | `fringilla_3` | **Véu de Sombras** | `stealth` | `self` | `a.mat * 2.5 + 80` | 20 Vig / 9000ms / 40px / 2500ms |
| 4 | `fringilla_4` | **Chama de Nilfgaard** | `burn` | `area_target` | `a.mat * 2.8 - b.mdf * 1.3` | 25 Vig / 11000ms / 340px / 3000ms |
| 5 | `fringilla_5` | **Amuleto de Fringilla** | `cleanse_and_shield` | `ally` | `a.mat * 2.5 + 80` | 30 Vig / 13000ms / 210px / 4000ms |
| 6 | `fringilla_6` | **Labirinto de Ilusões** | `slow` | `aoe_enemies` | `a.mat * 5.2 - b.mdf * 2.2` | 45 Vig / 22000ms / 240px / 4000ms |
| 7 | `fringilla_7` | **Explosão de Cristal** | `damage` | `aoe_enemies` | `a.mat * 4.0 - b.mdf * 2.0` | 25 Vig / 12000ms / 270px / 0ms |
| 8 | `fringilla_8` | **Portal Tático** | `blink` | `line` | `a.mat * 4.0 - b.mdf * 2.0` | 30 Vig / 15000ms / 270px / 0ms |

### Geralt de Rívia (`geralt` — Bruxo Combatente)
| Slot | ID | Nome | `effect_type` | `target_mode` | Fórmula / Código de Execução | Custo / CD / Alcance / Duração |
| :---: | :--- | :--- | :--- | :--- | :--- | :---: |
| 1 | `geralt_1` | **Redemoinho** | `damage` | `aoe_enemies` | `a.atk * 1.15 + a.mat * 0.35 - b.def * 0.2` | 0 Vig / 1000ms / 105px / 0ms |
| 2 | `geralt_2` | **Igni: Sopro do Dragão** | `burn` | `aoe_enemies` | `(a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)` | 15 Vig / 5500ms / 210px / 3500ms |
| 3 | `geralt_3` | **Aard: Rajada Telecinética** | `knockback` | `aoe_enemies` | `(a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)` | 20 Vig / 8000ms / 210px / 0ms |
| 4 | `geralt_4` | **Quen: Escudo Explosivo** | `shield` | `self` | `a.atk * 1.5 + a.mat * 1.5 + 80` | 25 Vig / 11000ms / 65px / 5000ms |
| 5 | `geralt_5` | **Yrden: Armadilha Mágica** | `slow` | `area_target` | `(a.atk * 2.8 - b.def) + (a.mat * 2.8 - b.mdf)` | 30 Vig / 13000ms / 140px / 5000ms |
| 6 | `geralt_6` | **Dilacerar / Rend** | `pierce_crit` | `nearest` | `a.atk * 4.6 + 85` | 45 Vig / 21000ms / 105px / 0ms |
| 7 | `geralt_7` | **Axii: Marionete** | `stun` | `nearest` | `(a.atk * 2.8 - b.def) + (a.mat * 2.8 - b.mdf)` | 25 Vig / 12000ms / 240px / 2000ms |
| 8 | `geralt_8` | **Poção Andorinha & Trovoada** | `heal_and_atk_buff` | `self` | `a.atk * 1.5 + a.mat * 1.5 + 80` | 30 Vig / 16000ms / 40px / 6000ms |

### Hjalmar an Craite (`hjalmar` — Guerreiro Berserker)
| Slot | ID | Nome | `effect_type` | `target_mode` | Fórmula / Código de Execução | Custo / CD / Alcance / Duração |
| :---: | :--- | :--- | :--- | :--- | :--- | :---: |
| 1 | `hjalmar_1` | **Talho Brutal** | `damage` | `aoe_enemies` | `a.atk * 1.15 + a.mat * 0.35 - b.def * 0.2` | 0 Vig / 1100ms / 115px / 0ms |
| 2 | `hjalmar_2` | **Salto de Undvik** | `leap_slow` | `area_target` | `a.atk * 2.6 - b.def * 1.2` | 15 Vig / 6000ms / 240px / 2500ms |
| 3 | `hjalmar_3` | **Rugido do Jarl** | `cleanse_and_atk_buff` | `self` | `a.atk * 1.5 + a.mat * 1.5 + 80` | 20 Vig / 9000ms / 175px / 5000ms |
| 4 | `hjalmar_4` | **Quebra-Crânio** | `stun` | `nearest` | `a.atk * 2.6 - b.def * 1.2` | 25 Vig / 11000ms / 95px / 1500ms |
| 5 | `hjalmar_5` | **Ciclone de Ferro** | `spin_cc_immune` | `aoe_enemies` | `a.atk * 3.5 - b.def * 1.5` | 30 Vig / 14000ms / 120px / 2500ms |
| 6 | `hjalmar_6` | **Matador de Gigantes** | `giant_slayer` | `nearest` | `a.atk * 5.0 - b.def * 2.5` | 45 Vig / 23000ms / 130px / 0ms |
| 7 | `hjalmar_7` | **Sangue de Skellige** | `lifesteal_buff` | `self` | `a.atk * 1.5 + a.mat * 1.5 + 80` | 25 Vig / 12000ms / 40px / 5000ms |
| 8 | `hjalmar_8` | **Arremesso de Machadinha** | `taunt` | `line` | `a.atk * 3.5 - b.def * 1.5` | 30 Vig / 14000ms / 300px / 3000ms |

### Keira Metz (`keira` — Feiticeira do Conselho / Estada das Feiticeiras)
| Slot | ID | Nome | `effect_type` | `target_mode` | Fórmula / Código de Execução | Custo / CD / Alcance / Duração |
| :---: | :--- | :--- | :--- | :--- | :--- | :---: |
| 1 | `keira_1` | **Faísca de Velen** | `chain_lightning` | `nearest` | `a.mat * 1.25 + a.atk * 0.25 - b.mdf * 0.2` | 0 Vig / 1000ms / 360px / 0ms |
| 2 | `keira_2` | **Esfera de Proteção** | `shield` | `ally` | `a.mat * 2.5 + 80` | 15 Vig / 6000ms / 140px / 4000ms |
| 3 | `keira_3` | **Luz da Lâmpada Mágica** | `reveal_and_shred` | `aoe_enemies` | `a.mat * 2.8 - b.mdf * 1.3` | 20 Vig / 8500ms / 270px / 4000ms |
| 4 | `keira_4` | **Cadeia de Relâmpagos** | `chain_lightning_4` | `aoe_enemies` | `a.mat * 2.8 - b.mdf * 1.3` | 25 Vig / 11000ms / 340px / 0ms |
| 5 | `keira_5` | **Névoa da Torre dos Ratos** | `poison_and_slow` | `area_target` | `a.mat * 4.0 - b.mdf * 2.0` | 30 Vig / 14000ms / 300px / 4000ms |
| 6 | `keira_6` | **Tempestade Elétrica** | `stun` | `area_target` | `a.mat * 5.2 - b.mdf * 2.2` | 45 Vig / 23000ms / 360px / 2000ms |
| 7 | `keira_7` | **Poção de Cura Alquímica** | `heal` | `ally` | `a.mat * 2.5 + 80` | 25 Vig / 12000ms / 270px / 0ms |
| 8 | `keira_8` | **Teleporte Elegante** | `blink` | `line` | `a.mat * 4.0 - b.mdf * 2.0` | 30 Vig / 14000ms / 210px / 0ms |

### Lambert (`lambert` — Bruxo Ranged / Armadilheiro)
| Slot | ID | Nome | `effect_type` | `target_mode` | Fórmula / Código de Execução | Custo / CD / Alcance / Duração |
| :---: | :--- | :--- | :--- | :--- | :--- | :---: |
| 1 | `lambert_1` | **Disparo de Besta Rápido** | `bleed` | `nearest` | `a.atk * 1.15 + a.mat * 0.35 - b.def * 0.2` | 0 Vig / 1000ms / 380px / 3000ms |
| 2 | `lambert_2` | **Bomba Metralha** | `burn` | `area_target` | `(a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)` | 15 Vig / 6000ms / 300px / 3000ms |
| 3 | `lambert_3` | **Aard: Recuo Explosivo** | `knockback_and_retreat` | `aoe_enemies` | `(a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)` | 20 Vig / 8500ms / 150px / 0ms |
| 4 | `lambert_4` | **Yrden: Armadilha de Caçador** | `root` | `area_target` | `(a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)` | 25 Vig / 11000ms / 110px / 2000ms |
| 5 | `lambert_5` | **Igni: Estopim** | `detonate_traps` | `line` | `(a.atk * 2.8 - b.def) + (a.mat * 2.8 - b.mdf)` | 30 Vig / 13000ms / 270px / 0ms |
| 6 | `lambert_6` | **Quen & Axii: Emboscada Fria** | `shield_and_stun` | `nearest` | `(a.atk * 3.0 - b.def * 1.2) + (a.mat * 3.0 - b.mdf * 1.2)` | 45 Vig / 21000ms / 380px / 2000ms |
| 7 | `lambert_7` | **Bomba Vento do Norte** | `freeze` | `area_target` | `(a.atk * 2.8 - b.def) + (a.mat * 2.8 - b.mdf)` | 25 Vig / 13000ms / 300px / 2000ms |
| 8 | `lambert_8` | **Estocada Venenosa** | `poison` | `nearest` | `a.atk * 3.5 - b.def * 1.5` | 30 Vig / 14000ms / 95px / 5000ms |

### Letho de Gulet (`letho` — Tanque e Destruidor)
| Slot | ID | Nome | `effect_type` | `target_mode` | Fórmula / Código de Execução | Custo / CD / Alcance / Duração |
| :---: | :--- | :--- | :--- | :--- | :--- | :---: |
| 1 | `letho_1` | **Adagas da Víbora** | `poison` | `nearest` | `a.atk * 1.15 + a.mat * 0.35 - b.def * 0.2` | 0 Vig / 1000ms / 270px / 3500ms |
| 2 | `letho_2` | **Quen: Armadura de Obsidiana** | `shield_cc_immune` | `self` | `a.atk * 1.5 + a.mat * 1.5 + 80` | 15 Vig / 14000ms / 65px / 2500ms |
| 3 | `letho_3` | **Aard: Impacto Sísmico** | `knockback` | `aoe_enemies` | `(a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)` | 20 Vig / 9000ms / 175px / 0ms |
| 4 | `letho_4` | **Igni: Chama de Nilfgaard** | `armor_shred` | `aoe_enemies` | `(a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)` | 25 Vig / 11500ms / 140px / 4000ms |
| 5 | `letho_5` | **Yrden & Axii: Marca do Regicida** | `vulnerability` | `nearest` | `(a.atk * 2.8 - b.def) + (a.mat * 2.8 - b.mdf)` | 30 Vig / 13500ms / 240px / 5000ms |
| 6 | `letho_6` | **Execução do Regicida** | `execute` | `nearest` | `a.atk * 5.0 - b.def * 2.5` | 45 Vig / 23000ms / 130px / 0ms |
| 7 | `letho_7` | **Bomba Vento do Norte Pesada** | `freeze` | `area_target` | `(a.atk * 2.8 - b.def) + (a.mat * 2.8 - b.mdf)` | 25 Vig / 13000ms / 300px / 2500ms |
| 8 | `letho_8` | **Força Bruta** | `stun` | `line` | `a.atk * 3.5 - b.def * 1.5` | 30 Vig / 15000ms / 210px / 1500ms |

### Morkvarg (`morkvarg` — Predador Amaldiçoado)
| Slot | ID | Nome | `effect_type` | `target_mode` | Fórmula / Código de Execução | Custo / CD / Alcance / Duração |
| :---: | :--- | :--- | :--- | :--- | :--- | :---: |
| 1 | `morkvarg_1` | **Rasgo Lupino** | `bleed` | `nearest` | `a.atk * 1.15 + a.mat * 0.35 - b.def * 0.2` | 0 Vig / 950ms / 85px / 3500ms |
| 2 | `morkvarg_2` | **Salto Predatório** | `stun` | `nearest` | `a.atk * 2.6 - b.def * 1.2` | 15 Vig / 6000ms / 240px / 1000ms |
| 3 | `morkvarg_3` | **Uivo do Jardim de Freya** | `weaken` | `aoe_enemies` | `a.atk * 2.6 - b.def * 1.2` | 20 Vig / 9000ms / 210px / 4000ms |
| 4 | `morkvarg_4` | **Mordida Voraz** | `drain` | `nearest` | `a.atk * 2.6 - b.def * 1.2` | 25 Vig / 11000ms / 70px / 0ms |
| 5 | `morkvarg_5` | **Frenesi Amaldiçoado** | `bleed_amp` | `nearest` | `a.atk * 3.5 - b.def * 1.5` | 30 Vig / 13000ms / 95px / 0ms |
| 6 | `morkvarg_6` | **Maldição Imortal** | `undying` | `self` | `a.atk * 1.5 + a.mat * 1.5 + 80` | 45 Vig / 25000ms / 40px / 5000ms |
| 7 | `morkvarg_7` | **Corrida Selvagem** | `speed_buff` | `self` | `a.atk * 1.5 + a.mat * 1.5 + 80` | 25 Vig / 11000ms / 40px / 3000ms |
| 8 | `morkvarg_8` | **Explosão de Sangue** | `bleed` | `aoe_enemies` | `a.atk * 3.5 - b.def * 1.5` | 30 Vig / 15000ms / 140px / 4000ms |

### Olgierd von Everec (`olgierd` — Espadachim Implacável)
| Slot | ID | Nome | `effect_type` | `target_mode` | Fórmula / Código de Execução | Custo / CD / Alcance / Duração |
| :---: | :--- | :--- | :--- | :--- | :--- | :---: |
| 1 | `olgierd_1` | **Corte de Sabre** | `damage` | `nearest` | `a.atk * 1.15 + a.mat * 0.35 - b.def * 0.2` | 0 Vig / 950ms / 95px / 0ms |
| 2 | `olgierd_2` | **Passo de Fumaça** | `blink` | `nearest` | `(a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)` | 15 Vig / 5500ms / 210px / 0ms |
| 3 | `olgierd_3` | **Aparar Imortal** | `parry` | `self` | `a.atk * 1.5 + a.mat * 1.5 + 80` | 20 Vig / 8500ms / 65px / 1500ms |
| 4 | `olgierd_4` | **Fúria da Iris** | `pierce_crit` | `line` | `a.atk * 2.5 + 40` | 25 Vig / 11500ms / 270px / 0ms |
| 5 | `olgierd_5` | **Dança das Sombras** | `multi_hit` | `aoe_enemies` | `(a.atk * 2.8 - b.def) + (a.mat * 2.8 - b.mdf)` | 30 Vig / 14000ms / 240px / 0ms |
| 6 | `olgierd_6` | **Coração de Pedra** | `damage_reduction` | `aoe_enemies` | `(a.atk * 3.0 - b.def * 1.2) + (a.mat * 3.0 - b.mdf * 1.2)` | 45 Vig / 23000ms / 210px / 5000ms |
| 7 | `olgierd_7` | **Estocada Redaniana** | `armor_shred` | `nearest` | `a.atk * 3.5 - b.def * 1.5` | 25 Vig / 11000ms / 175px / 4000ms |
| 8 | `olgierd_8` | **Gargalhada da Morte** | `cleanse_and_energy` | `self` | `a.atk * 1.5 + a.mat * 1.5 + 80` | 30 Vig / 15000ms / 40px / 0ms |

### Priscilla (`priscilla` — Trovadora de Suporte)
| Slot | ID | Nome | `effect_type` | `target_mode` | Fórmula / Código de Execução | Custo / CD / Alcance / Duração |
| :---: | :--- | :--- | :--- | :--- | :--- | :---: |
| 1 | `priscilla_1` | **Nota Cristalina** | `damage` | `nearest` | `a.mat * 1.25 + a.atk * 0.25 - b.mdf * 0.2` | 0 Vig / 1000ms / 340px / 0ms |
| 2 | `priscilla_2` | **A Tempestade do Lobo** | `heal_over_time` | `ally` | `a.mat * 2.5 + 80` | 15 Vig / 6500ms / 270px / 5000ms |
| 3 | `priscilla_3` | **Acorde Quebrado** | `slow` | `aoe_enemies` | `a.mat * 2.8 - b.mdf * 1.3` | 20 Vig / 8500ms / 240px / 3000ms |
| 4 | `priscilla_4` | **Harmonia de Novigrad** | `shield` | `ally` | `a.mat * 2.5 + 80` | 25 Vig / 11000ms / 340px / 4000ms |
| 5 | `priscilla_5` | **Eco Melancólico** | `heal_and_aoe_damage` | `area_target` | `a.mat * 4.0 - b.mdf * 2.0` | 30 Vig / 13500ms / 300px / 3000ms |
| 6 | `priscilla_6` | **Serenata Eterna** | `cleanse_heal_aoe` | `ally` | `a.mat * 3.8 + 140` | 45 Vig / 23000ms / 340px / 0ms |
| 7 | `priscilla_7` | **Valsa Evasiva** | `dash` | `line` | `a.mat * 2.8 - b.mdf * 1.3` | 25 Vig / 10000ms / 175px / 2500ms |
| 8 | `priscilla_8` | **Silêncio do Palco** | `silence` | `nearest` | `a.mat * 4.0 - b.mdf * 2.0` | 30 Vig / 14000ms / 270px / 2000ms |

### Régis (`regis` — Vampiro Superior e Alquimista)
| Slot | ID | Nome | `effect_type` | `target_mode` | Fórmula / Código de Execução | Custo / CD / Alcance / Duração |
| :---: | :--- | :--- | :--- | :--- | :--- | :---: |
| 1 | `regis_1` | **Frasco Corrosivo** | `armor_shred` | `nearest` | `a.mat * 1.25 + a.atk * 0.25 - b.mdf * 0.2` | 0 Vig / 1000ms / 300px / 4000ms |
| 2 | `regis_2` | **Névoa Vampírica** | `dash` | `line` | `a.mat * 2.8 - b.mdf * 1.3` | 15 Vig / 6000ms / 240px / 0ms |
| 3 | `regis_3` | **Elixir de Mandrágora** | `cleanse_and_heal` | `ally` | `a.mat * 2.5 + 80` | 20 Vig / 8500ms / 300px / 0ms |
| 4 | `regis_4` | **Garras do Ancião** | `drain` | `nearest` | `(a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)` | 25 Vig / 10500ms / 95px / 0ms |
| 5 | `regis_5` | **Sopro de Morcegos** | `knockback` | `aoe_enemies` | `a.mat * 4.0 - b.mdf * 2.0` | 30 Vig / 13500ms / 270px / 0ms |
| 6 | `regis_6` | **Frenesi de Tesham Mutna** | `lifesteal_party_aoe` | `aoe_enemies` | `a.mat * 5.2 - b.mdf * 2.2` | 45 Vig / 23000ms / 240px / 0ms |
| 7 | `regis_7` | **Bomba de Fumaça Alquímica** | `blind` | `area_target` | `a.mat * 4.0 - b.mdf * 2.0` | 25 Vig / 12000ms / 175px / 2500ms |
| 8 | `regis_8` | **Transfusão Sanguínea** | `blood_transfusion` | `ally` | `a.mat * 2.5 + 80` | 30 Vig / 15000ms / 270px / 0ms |

### Shani (`shani` — Médica de Campo / Suporte)
| Slot | ID | Nome | `effect_type` | `target_mode` | Fórmula / Código de Execução | Custo / CD / Alcance / Duração |
| :---: | :--- | :--- | :--- | :--- | :--- | :---: |
| 1 | `shani_1` | **Corte Preciso** | `bleed` | `nearest` | `a.atk * 1.15 + a.mat * 0.35 - b.def * 0.2` | 0 Vig / 950ms / 85px / 3000ms |
| 2 | `shani_2` | **Curativo de Campo** | `cleanse_and_heal` | `ally` | `a.mat * 2.5 + 80` | 15 Vig / 5500ms / 300px / 0ms |
| 3 | `shani_3` | **Frasco de Éter** | `slow` | `area_target` | `a.mat * 2.8 - b.mdf * 1.3` | 20 Vig / 8500ms / 300px / 3500ms |
| 4 | `shani_4` | **Círculo de Socorros** | `heal_over_time` | `ally` | `a.mat * 2.5 + 80` | 25 Vig / 11500ms / 210px / 5000ms |
| 5 | `shani_5` | **Toxina de Oxenfurt** | `poison_and_antiheal` | `aoe_enemies` | `a.mat * 4.0 - b.mdf * 2.0` | 30 Vig / 13500ms / 210px / 4000ms |
| 6 | `shani_6` | **Milagre de Brenna** | `mass_heal_immunity` | `ally` | `a.mat * 3.8 + 140` | 45 Vig / 23000ms / 340px / 4000ms |
| 7 | `shani_7` | **Salto Tático** | `retreat_cleanse` | `line` | `a.atk * 2.6 - b.def * 1.2` | 25 Vig / 10000ms / 175px / 0ms |
| 8 | `shani_8` | **Adrenalina Alquímica** | `buff_atk_speed` | `ally` | `a.mat * 2.5 + 80` | 30 Vig / 14000ms / 270px / 5000ms |

### Syanna (`syanna` — Duelista Ardilosa)
| Slot | ID | Nome | `effect_type` | `target_mode` | Fórmula / Código de Execução | Custo / CD / Alcance / Duração |
| :---: | :--- | :--- | :--- | :--- | :--- | :---: |
| 1 | `syanna_1` | **Facas de Arremesso** | `bleed` | `aoe_enemies` | `a.atk * 1.15 + a.mat * 0.35 - b.def * 0.2` | 0 Vig / 1000ms / 300px / 3000ms |
| 2 | `syanna_2` | **Salto Acrobático** | `dash_crit_ready` | `line` | `a.atk * 2.6 - b.def * 1.2` | 15 Vig / 6000ms / 210px / 0ms |
| 3 | `syanna_3` | **Veneno da Fita** | `poison_weapon_buff` | `self` | `a.atk * 1.5 + a.mat * 1.5 + 80` | 20 Vig / 9000ms / 40px / 5000ms |
| 4 | `syanna_4` | **Emboscada de Beauclair** | `root` | `nearest` | `a.atk * 2.6 - b.def * 1.2` | 25 Vig / 11000ms / 210px / 1500ms |
| 5 | `syanna_5` | **Névoa da Fábula** | `stealth` | `self` | `a.atk * 1.5 + a.mat * 1.5 + 80` | 30 Vig / 13000ms / 40px / 2000ms |
| 6 | `syanna_6` | **Vingança do Sol Negro** | `crit_bonus_poisoned` | `aoe_enemies` | `a.atk * 5.0 - b.def * 2.5` | 45 Vig / 22000ms / 175px / 0ms |
| 7 | `syanna_7` | **Disparo de Besta Oculta** | `stun` | `nearest` | `a.atk * 2.5 + 40` | 25 Vig / 11000ms / 340px / 1000ms |
| 8 | `syanna_8` | **Dança Cortante** | `poison` | `aoe_enemies` | `a.atk * 3.5 - b.def * 1.5` | 30 Vig / 14000ms / 105px / 4000ms |

### Triss Merigold (`triss` — Maga Piromante / Suporte)
| Slot | ID | Nome | `effect_type` | `target_mode` | Fórmula / Código de Execução | Custo / CD / Alcance / Duração |
| :---: | :--- | :--- | :--- | :--- | :--- | :---: |
| 1 | `triss_1` | **Bola de Fogo** | `burn` | `area_target` | `a.mat * 1.25 + a.atk * 0.25 - b.mdf * 0.2` | 0 Vig / 1050ms / 380px / 3000ms |
| 2 | `triss_2` | **Muralha de Chamas** | `burn` | `line` | `a.mat * 2.8 - b.mdf * 1.3` | 15 Vig / 6500ms / 300px / 4000ms |
| 3 | `triss_3` | **Escudo de Brasas** | `shield` | `self` | `a.mat * 2.5 + 80` | 20 Vig / 9000ms / 40px / 4500ms |
| 4 | `triss_4` | **Onda Incendiária** | `knockback` | `aoe_enemies` | `a.mat * 2.8 - b.mdf * 1.3` | 25 Vig / 11000ms / 270px / 0ms |
| 5 | `triss_5` | **Explosão de Sodden** | `stun` | `area_target` | `a.mat * 4.0 - b.mdf * 2.0` | 30 Vig / 14000ms / 360px / 1000ms |
| 6 | `triss_6` | **Chuva de Meteoros** | `burn` | `area_target` | `a.mat * 5.2 - b.mdf * 2.2` | 45 Vig / 24000ms / 380px / 4000ms |
| 7 | `triss_7` | **Passo de Cinzas** | `blink` | `line` | `a.mat * 4.0 - b.mdf * 2.0` | 25 Vig / 11000ms / 210px / 0ms |
| 8 | `triss_8` | **Cauterizar Feridas** | `cleanse_and_heal` | `ally` | `a.mat * 2.5 + 80` | 30 Vig / 14000ms / 300px / 0ms |

### Vlodimir von Everec (`vlodimir` — Duelista Aristocrático)
| Slot | ID | Nome | `effect_type` | `target_mode` | Fórmula / Código de Execução | Custo / CD / Alcance / Duração |
| :---: | :--- | :--- | :--- | :--- | :--- | :---: |
| 1 | `vlodimir_1` | **Estocada Fantasma** | `pierce_crit` | `nearest` | `a.atk * 1.15 + a.mat * 0.35 - b.def * 0.2` | 0 Vig / 950ms / 115px / 0ms |
| 2 | `vlodimir_2` | **Brinde do Finado** | `buff_atk_speed` | `ally` | `a.atk * 1.5 + a.mat * 1.5 + 80` | 15 Vig / 6000ms / 240px / 5000ms |
| 3 | `vlodimir_3` | **Atravessar Corpos** | `slow` | `line` | `(a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)` | 20 Vig / 8500ms / 240px / 2500ms |
| 4 | `vlodimir_4` | **Provocação Aristocrática** | `taunt` | `aoe_enemies` | `(a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)` | 25 Vig / 11500ms / 175px / 3000ms |
| 5 | `vlodimir_5` | **Dança do Casamento** | `multi_hit` | `aoe_enemies` | `(a.atk * 2.8 - b.def) + (a.mat * 2.8 - b.mdf)` | 30 Vig / 13500ms / 140px / 0ms |
| 6 | `vlodimir_6` | **Fúria dos Von Everec** | `fear` | `aoe_enemies` | `(a.atk * 3.0 - b.def * 1.2) + (a.mat * 3.0 - b.mdf * 1.2)` | 45 Vig / 22000ms / 270px / 1500ms |
| 7 | `vlodimir_7` | **Aparar Fantasmagórico** | `invulnerable` | `self` | `a.atk * 1.5 + a.mat * 1.5 + 80` | 25 Vig / 12000ms / 40px / 2000ms |
| 8 | `vlodimir_8` | **Sopro do Além** | `weaken` | `aoe_enemies` | `(a.atk * 2.8 - b.def) + (a.mat * 2.8 - b.mdf)` | 30 Vig / 14000ms / 210px / 3000ms |

### Yennefer de Vengerberg (`yennefer` — Arquimaga Canônica)
| Slot | ID | Nome | `effect_type` | `target_mode` | Fórmula / Código de Execução | Custo / CD / Alcance / Duração |
| :---: | :--- | :--- | :--- | :--- | :--- | :---: |
| 1 | `yennefer_1` | **Raio de Obsidiana** | `damage` | `nearest` | `a.mat * 1.25 + a.atk * 0.25 - b.mdf * 0.2` | 0 Vig / 1000ms / 380px / 0ms |
| 2 | `yennefer_2` | **Corvo de Cristal** | `blind` | `line` | `a.mat * 2.8 - b.mdf * 1.3` | 15 Vig / 6000ms / 380px / 1500ms |
| 3 | `yennefer_3` | **Portal de Vengerberg** | `blink` | `line` | `a.mat * 2.8 - b.mdf * 1.3` | 20 Vig / 9000ms / 300px / 0ms |
| 4 | `yennefer_4` | **Cúpula de Kaer Morhen** | `shield` | `ally` | `a.mat * 2.5 + 80` | 25 Vig / 12000ms / 175px / 4000ms |
| 5 | `yennefer_5` | **Dreno Necromântico** | `drain` | `nearest` | `a.mat * 4.0 - b.mdf * 2.0` | 30 Vig / 13500ms / 300px / 3000ms |
| 6 | `yennefer_6` | **Fúria de Aretuza** | `stun` | `area_target` | `a.mat * 5.2 - b.mdf * 2.2` | 45 Vig / 24000ms / 360px / 2000ms |
| 7 | `yennefer_7` | **Onda de Repulsão** | `knockback` | `aoe_enemies` | `a.mat * 4.0 - b.mdf * 2.0` | 25 Vig / 11000ms / 175px / 0ms |
| 8 | `yennefer_8` | **Maldição de Skjall** | `magic_shred` | `nearest` | `a.mat * 4.0 - b.mdf * 2.0` | 30 Vig / 14000ms / 340px / 5000ms |

### Zoltan Chivay (`zoltan` — Guerreiro Anão Tanque)
| Slot | ID | Nome | `effect_type` | `target_mode` | Fórmula / Código de Execução | Custo / CD / Alcance / Duração |
| :---: | :--- | :--- | :--- | :--- | :--- | :---: |
| 1 | `zoltan_1` | **Machadada Anã** | `damage` | `aoe_enemies` | `a.atk * 1.15 + a.mat * 0.35 - b.def * 0.2` | 0 Vig / 1050ms / 95px / 0ms |
| 2 | `zoltan_2` | **Grito de Mahakam** | `taunt` | `aoe_enemies` | `a.atk * 2.6 - b.def * 1.2` | 15 Vig / 6000ms / 210px / 4000ms |
| 3 | `zoltan_3` | **Quebra-Escudos** | `armor_shred` | `nearest` | `a.atk * 2.6 - b.def * 1.2` | 20 Vig / 8500ms / 85px / 4500ms |
| 4 | `zoltan_4` | **Investida do Barril** | `stun` | `line` | `a.atk * 2.6 - b.def * 1.2` | 25 Vig / 11500ms / 240px / 1500ms |
| 5 | `zoltan_5` | **Giro de Aço de Mahakam** | `bleed` | `aoe_enemies` | `a.atk * 3.5 - b.def * 1.5` | 30 Vig / 13500ms / 120px / 3500ms |
| 6 | `zoltan_6` | **Fúria da Companhia Livre** | `knockback_and_party_def` | `aoe_enemies` | `a.atk * 5.0 - b.def * 2.5` | 45 Vig / 23000ms / 210px / 6000ms |
| 7 | `zoltan_7` | **Cerveja Anã** | `heal_and_cc_immune` | `self` | `a.atk * 1.5 + a.mat * 1.5 + 80` | 25 Vig / 12000ms / 40px / 4000ms |
| 8 | `zoltan_8` | **Arremesso de Machado** | `slow` | `line` | `a.atk * 3.5 - b.def * 1.5` | 30 Vig / 14000ms / 270px / 3000ms |
