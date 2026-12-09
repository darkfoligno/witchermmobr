# Catálogo Completo de Heróis e Habilidades — The Witcher MMO 2D

> Documento gerado automaticamente a partir de `database/local.db`, `src/game/rpgMakerCurves.js`, `src/game/Player.js` e `src/game/CombatSystem.js`.
> Total auditado: **23 heróis** e **184 habilidades**.

## 1. Curvas de Progressão (`rpgMakerCurves.js` + `Player.js`)

### 1.1 Fórmula Real de EXP por Nível (`rpgMakerExpForLevel`)
- Cada herói possui parâmetros `exp_curve: { base, extra, accA, accB }` (padrão `base=30, extra=20, accA=30, accB=30`).
- Para subir do nível `i` para `i + 1` (`i = 1..98`):
  - **Nível 1 → 2:** `max(150, round(base * 4.5 + extra * 0.8))`
  - **Nível `i ≥ 2`:** `v = round((base * (i - 1)^(0.9 + accA / 250) * i * (i + 1)) / (6 + extra * 0.1))` + `round((v * (i - 1) * accB) / 2000)`
  - **Piso inicial (`i ≤ 8`):** `max(v, round(145 * i^1.55))` (garante progressão saudável nos níveis iniciais).

| Nível | EXP p/ Próximo (Curva Geralt) | EXP Acumulada (Curva Geralt) |
|---:|---:|---:|
| Nv. 1 | 150 | 0 |
| Nv. 2 | 425 | 150 |
| Nv. 5 | 1.757 | 2.614 |
| Nv. 10 | 1.777 | 14.608 |
| Nv. 20 | 13.440 | 72.968 |
| Nv. 25 | 25.780 | 162.748 |
| Nv. 40 | 101.828 | 998.907 |
| Nv. 60 | 334.187 | 4.946.833 |

### 1.2 Fórmula Real de Escala de Atributos (`rpgMakerStatForLevel` + `calculateHeroBaseStats`)
- Para cada atributo (`hp`, `energy`, `physAtk`, `magicAtk`, `physDef`, `magicDef`, `speed`), cada herói define `{ val1, val99, gamma }` em `stat_curves`:
  - `progress = clamp((level - 1) / 98, 0, 1)`
  - `valor(level) = round(val1 + (val99 - val1) * progress^gamma)`
- Sobre esses valores base, `Player.recalculateStats()` soma os bônus de equipamentos (`stat_bonus` + nível de melhoria `+0..+10` na Forja do Hattori), bônus de buffs/poções e modificadores de postura (`getStanceMods()`).
- **Tetos reais de alcance/área em `CombatSystem.js`:** alcance de skill limitado a **260px** (ataques básicos/corpo a corpo mantêm seu alcance nativo ≤ 260px) e raio de área (AoE) limitado a **175px**.

### 1.3 Posturas & Modificadores Passivos (`Player.getStanceMods()`)
- `getStanceMods()` aplica multiplicadores temporários de dano físico/mágico, defesa, velocidade e redução de dano quando o jogador ativa uma postura/buff de combate (ex.: `stance_cat`, `stance_bear`, `stance_wolf`, `stance_griffin`, `berserk`, `shield_wall`, etc.).

---

## 2. Ficha Completa dos 23 Heróis

### Cerys an Craite (`cerys`) — A Rainha de Skellige

- **Arquétipo / Subclasse:** Guerreira / Escudo & Contra-Ataque (Grupo: `tank`)
- **Acesso / Desbloqueio:** Desbloqueável (Carta de Gwent / Troca)
- **Equipamentos Iniciais:** weapon: Machadinha de Ard Skellig (`wpn_init_cerys`), armor: Amuleto de Safira Antiga (`item_wolf_amulet`), amulet: Troféu de Wyvern (`trophy_wyvern`)
- **Posturas / Buffs Próprios:** Sem postura exclusiva (usa buffs padrão de combate)
- **Resistências Base:** Debuff `25%` | Crítico `20%` | Veloc. Ataque `720ms`

#### Curva de Atributos Base

| Nível | HP | Energia | ATK Físico | MAT (Mágico) | DEF Física | MDEF | Velocidade |
|---:|---:|---:|---:|---:|---:|---:|---:|
| Nv. 1 | 560 | 220 | 55 | 24 | 26 | 20 | 135 |
| Nv. 10 | 995 | 361 | 86 | 36 | 45 | 33 | 141 |
| Nv. 25 | 1779 | 597 | 143 | 60 | 80 | 54 | 149 |
| Nv. 40 | 2589 | 833 | 201 | 85 | 118 | 76 | 158 |
| Nv. 60 | 3694 | 1147 | 281 | 120 | 170 | 104 | 168 |

#### Habilidades (8 slots)

| Slot | Nv. | Nome | Custo | CD | Alcance / Raio Efetivo | Mult / Escala | `effect_type` / Dur. | Efeito Real no Código (`CombatSystem.js`) |
|---:|---:|---|---:|---:|---|---|---|---|
| 1 | 1 | **Golpe de Escudo** (`cerys_1`) | 0 | 1.0s | 70px | 1.15x (`a.atk * 1.15 + a.mat * 0.35 - b.def * 0.2`) | `damage` / 0.8s | Dano híbrido (ATK+MAT) em alvo único (nearest, mult 1.15x) — ⚠️ DIVERGÊNCIA: descrição promete atordoamento (stun), mas skill não aplica stun; descrição promete escudo/absorção, mas skill não aplica buff de escudo |
| 2 | 2 | **Corte do Clã** (`cerys_2`) | 15 | 5.0s | 110px / r:90px | 2x (`a.atk * 2.6 - b.def * 1.2`) | `slow` / 2.0s | Dano físico (ATK) (2x) + controle/debuff `slow` por 2.0s |
| 3 | 5 | **Muralha de Kaer Trolde** (`cerys_3`) | 20 | 9.0s | 140px | 2x (`a.atk * 1.5 + a.mat * 1.5 + 80`) | `shield` / 4.0s | Aplica escudo absorvedor de dano (buff `shield` por 4.0s, escala com HP/MAT) |
| 4 | 15 | **Investida da Rainha** (`cerys_4`) | 25 | 11.0s | 240px | 2x (`a.atk * 2.6 - b.def * 1.2`) | `stun` / 1.5s | Dano físico (ATK) (2x) + controle/debuff `stun` por 1.5s — ⚠️ DIVERGÊNCIA: descrição promete avanço/teleporte, mas effect_type não movimenta o conjurador |
| 5 | 25 | **Grito de Skellige** (`cerys_5`) | 30 | 14.0s | 200px / r:130px | 2x (`a.atk * 3.5 - b.def * 1.5`) | `taunt` / 4.0s | Dano físico (ATK) (2x) + controle/debuff `taunt` por 4.0s |
| 6 | 35 | **Julgamento de An Craite** (`cerys_6`) | 45 | 22.0s | 140px / r:91px | 3.2x (`a.atk * 5.0 - b.def * 2.5`) | `armor_shred` / 5.0s | Efeito `armor_shred` (mult 3.2x, 5.0s) |
| 7 | 45 | **Postura Inabalável** (`cerys_7`) | 25 | 12.0s | 40px | 2x (`a.atk * 1.5 + a.mat * 1.5 + 80`) | `reflect` / 3.0s | Efeito `reflect` (mult 2x, 3.0s) |
| 8 | 50 | **Tempestade do Mar do Norte** (`cerys_8`) | 30 | 16.0s | 120px / r:90px | 2x (`a.atk * 3.5 - b.def * 1.5`) | `damage` / — | Dano físico (ATK) em área (raio 90px, mult 2x) |

---

### Cirilla (Ciri) (`ciri`) — A Senhora do Espaço e Tempo

- **Arquétipo / Subclasse:** Assassina / Mobilidade & Crítico (Grupo: `witcher`)
- **Acesso / Desbloqueio:** Inicial (desbloqueado desde o início)
- **Equipamentos Iniciais:** weapon: Zireael (Lâmina de Andorinha) (`wpn_init_ciri`), armor: Luvas de Caçador de Velen (`item_hunter_gloves`), amulet: Troféu de Grifo (`trophy_griffin`)
- **Posturas / Buffs Próprios:** Sem postura exclusiva (usa buffs padrão de combate)
- **Resistências Base:** Debuff `20%` | Crítico `18%` | Veloc. Ataque `600ms`

#### Curva de Atributos Base

| Nível | HP | Energia | ATK Físico | MAT (Mágico) | DEF Física | MDEF | Velocidade |
|---:|---:|---:|---:|---:|---:|---:|---:|
| Nv. 1 | 400 | 220 | 56 | 42 | 14 | 22 | 145 |
| Nv. 10 | 793 | 393 | 91 | 69 | 29 | 41 | 151 |
| Nv. 25 | 1398 | 680 | 159 | 125 | 51 | 76 | 162 |
| Nv. 40 | 1984 | 968 | 232 | 187 | 73 | 112 | 173 |
| Nv. 60 | 2747 | 1352 | 333 | 275 | 101 | 162 | 187 |

#### Habilidades (8 slots)

| Slot | Nv. | Nome | Custo | CD | Alcance / Raio Efetivo | Mult / Escala | `effect_type` / Dur. | Efeito Real no Código (`CombatSystem.js`) |
|---:|---:|---|---:|---:|---|---|---|---|
| 1 | 1 | **Passo Relâmpago** (`ciri_1`) | 0 | 1.1s | 210px | 1.15x (`a.atk * 1.15 + a.mat * 0.35 - b.def * 0.2`) | `blink` / — | Avanço/teleporte direcional até 210px + dano híbrido (ATK+MAT) (1.15x) |
| 2 | 2 | **Dança da Andorinha** (`ciri_2`) | 15 | 5.0s | 90px | 2x (`(a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)`) | `bleed` / 3.0s | Dano híbrido (ATK+MAT) (2x) + DoT `bleed` por 3.0s |
| 3 | 5 | **Fuga Dimensional** (`ciri_3`) | 20 | 8.0s | 180px | 2x (`(a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)`) | `invulnerable` / 2.0s | Efeito `invulnerable` (mult 2x, 2.0s) |
| 4 | 15 | **Investida do Tempo** (`ciri_4`) | 25 | 11.0s | 260px (raw 310) | 2x (`(a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)`) | `dash` / — | Avanço/teleporte direcional até 260px + dano híbrido (ATK+MAT) (2x) |
| 5 | 25 | **Ruptura de Lara Dorren** (`ciri_5`) | 30 | 13.0s | 180px / r:117px | 2x (`(a.atk * 2.8 - b.def) + (a.mat * 2.8 - b.mdf)`) | `knockback` / — | Dano híbrido (ATK+MAT) (2x) + controle/debuff `knockback` por — |
| 6 | 35 | **Fúria do Espaço-Tempo** (`ciri_6`) | 45 | 23.0s | 250px / r:163px | 3.2x (`(a.atk * 3.0 - b.def * 1.2) + (a.mat * 3.0 - b.mdf * 1.2)`) | `multi_blink_crit` / — | Efeito `multi_blink_crit` (mult 3.2x); +1% chance crítica |
| 7 | 45 | **Lâmina da Senhora do Tempo** (`ciri_7`) | 25 | 12.0s | 40px | 2x (`a.atk * 1.5 + a.mat * 1.5 + 80`) | `magic_weapon_buff` / 6.0s | Efeito `magic_weapon_buff` (mult 2x, 6.0s) |
| 8 | 50 | **Grito da Fonte** (`ciri_8`) | 30 | 17.0s | 260px (raw 280) / r:175px (raw 182) | 2x (`(a.atk * 2.8 - b.def) + (a.mat * 2.8 - b.mdf)`) | `stun` / 2.0s | Dano híbrido (ATK+MAT) (2x) + controle/debuff `stun` por 2.0s |

---

### Dandelion (Jaskier) (`dandelion`) — O Mestre Trovador

- **Arquétipo / Subclasse:** Bardo / Buffs & Suporte (Grupo: `caster`)
- **Acesso / Desbloqueio:** Desbloqueável (Carta de Gwent / Troca)
- **Equipamentos Iniciais:** weapon: Alaúde Encantado de Oxenfurt (`wpn_init_dandelion`), armor: Anel de Rubi de Kaedwen (`item_silver_ring`), amulet: Alforjes de Carpeado (`mount_saddlebags`)
- **Posturas / Buffs Próprios:** Sem postura exclusiva (usa buffs padrão de combate)
- **Resistências Base:** Debuff `15%` | Crítico `12%` | Veloc. Ataque `780ms`

#### Curva de Atributos Base

| Nível | HP | Energia | ATK Físico | MAT (Mágico) | DEF Física | MDEF | Velocidade |
|---:|---:|---:|---:|---:|---:|---:|---:|
| Nv. 1 | 440 | 240 | 36 | 45 | 20 | 24 | 130 |
| Nv. 10 | 822 | 400 | 64 | 76 | 38 | 45 | 136 |
| Nv. 25 | 1459 | 687 | 110 | 138 | 69 | 82 | 146 |
| Nv. 40 | 2096 | 985 | 157 | 203 | 100 | 121 | 156 |
| Nv. 60 | 2944 | 1390 | 219 | 294 | 140 | 174 | 169 |

#### Habilidades (8 slots)

| Slot | Nv. | Nome | Custo | CD | Alcance / Raio Efetivo | Mult / Escala | `effect_type` / Dur. | Efeito Real no Código (`CombatSystem.js`) |
|---:|---:|---|---:|---:|---|---|---|---|
| 1 | 1 | **Acorde Afiado** (`dandelion_1`) | 0 | 1.0s | 260px (raw 300) | 1.15x (`a.mat * 1.25 + a.atk * 0.25 - b.mdf * 0.2`) | `damage` / — | Dano mágico (MAT) em alvo único (nearest, mult 1.15x) |
| 2 | 2 | **Balada do Lobo Branco** (`dandelion_2`) | 15 | 10.0s | 240px | 2x (`a.mat * 2.5 + 80`) | `buff_atk_speed` / 5.0s | Efeito `buff_atk_speed` (mult 2x, 5.0s) |
| 3 | 5 | **Insulto Poético** (`dandelion_3`) | 20 | 8.0s | 260px (raw 270) | 2x (`a.mat * 2.8 - b.mdf * 1.3`) | `armor_shred` / 5.0s | Efeito `armor_shred` (mult 2x, 5.0s) |
| 4 | 15 | **Passo de Salão** (`dandelion_4`) | 25 | 10.0s | 170px / r:111px | 2x (`a.mat * 2.8 - b.mdf * 1.3`) | `retreat_slow` / 3.0s | Efeito `retreat_slow` (mult 2x, 3.0s) |
| 5 | 25 | **Crescendo de Oxenfurt** (`dandelion_5`) | 30 | 13.0s | 260px (raw 270) / r:175px (raw 176) | 2x (`a.mat * 4.0 - b.mdf * 2.0`) | `knockback` / — | Dano mágico (MAT) (2x) + controle/debuff `knockback` por — |
| 6 | 35 | **Obra-Prima do Bardo** (`dandelion_6`) | 45 | 22.0s | 260px (raw 310) / r:175px (raw 202) | 3.2x (`a.mat * 5.2 - b.mdf * 2.2`) | `heal_and_aoe_damage` / — | Efeito `heal_and_aoe_damage` (mult 3.2x) |
| 7 | 45 | **Saque de Adaga Oculta** (`dandelion_7`) | 25 | 10.0s | 70px | 2x (`a.atk * 2.5 + 40`) | `crit_if_debuffed` / — | Efeito `crit_if_debuffed` (mult 2x) |
| 8 | 50 | **Canção da Taverna** (`dandelion_8`) | 30 | 15.0s | 260px (raw 270) | 2x (`a.mat * 2.5 + 80`) | `heal_over_time` / 5.0s | Efeito `heal_over_time` (mult 2x, 5.0s) |

---

### Dettlaff van der Eretein (`dettlaff`) — A Fera de Beauclair

- **Arquétipo / Subclasse:** Vampiro / Sangramento & AoE (Grupo: `witcher`)
- **Acesso / Desbloqueio:** Desbloqueável (Carta de Gwent / Troca)
- **Equipamentos Iniciais:** weapon: Garras Carmesim de Beauclair (`wpn_init_dettlaff`), armor: Luvas de Caçador de Velen (`item_hunter_gloves`), amulet: Troféu de Grifo (`trophy_griffin`)
- **Posturas / Buffs Próprios:** Sem postura exclusiva (usa buffs padrão de combate)
- **Resistências Base:** Debuff `30%` | Crítico `25%` | Veloc. Ataque `650ms`

#### Curva de Atributos Base

| Nível | HP | Energia | ATK Físico | MAT (Mágico) | DEF Física | MDEF | Velocidade |
|---:|---:|---:|---:|---:|---:|---:|---:|
| Nv. 1 | 570 | 260 | 70 | 40 | 24 | 26 | 142 |
| Nv. 10 | 1050 | 427 | 110 | 60 | 39 | 43 | 148 |
| Nv. 25 | 1851 | 706 | 182 | 100 | 65 | 71 | 157 |
| Nv. 40 | 2651 | 984 | 256 | 142 | 91 | 98 | 165 |
| Nv. 60 | 3719 | 1356 | 358 | 200 | 125 | 136 | 177 |

#### Habilidades (8 slots)

| Slot | Nv. | Nome | Custo | CD | Alcance / Raio Efetivo | Mult / Escala | `effect_type` / Dur. | Efeito Real no Código (`CombatSystem.js`) |
|---:|---:|---|---:|---:|---|---|---|---|
| 1 | 1 | **Garras Carmesim** (`dettlaff_1`) | 0 | 0.9s | 95px | 1.15x (`a.atk * 1.15 + a.mat * 0.35 - b.def * 0.2`) | `bleed` / 4.0s | Dano híbrido (ATK+MAT) (1.15x) + DoT `bleed` por 4.0s |
| 2 | 2 | **Passo de Névoa** (`dettlaff_2`) | 15 | 5.5s | 240px | 2x (`a.atk * 2.6 - b.def * 1.2`) | `dash` / — | Avanço/teleporte direcional até 240px + dano físico (ATK) (2x) |
| 3 | 5 | **Enxame de Morcegos** (`dettlaff_3`) | 20 | 8.5s | 260px (raw 330) / r:175px (raw 215) | 2x (`(a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)`) | `blind` / 2.5s | Dano híbrido (ATK+MAT) (2x) + controle/debuff `blind` por 2.5s |
| 4 | 15 | **Prisão de Sangue** (`dettlaff_4`) | 25 | 11.5s | 240px / r:156px | 2x (`(a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)`) | `root` / 2.0s | Dano híbrido (ATK+MAT) (2x) + controle/debuff `root` por 2.0s |
| 5 | 25 | **Mergulho da Besta** (`dettlaff_5`) | 30 | 14.0s | 260px (raw 300) / r:175px (raw 195) | 2x (`a.atk * 3.5 - b.def * 1.5`) | `knockback` / — | Dano físico (ATK) (2x) + controle/debuff `knockback` por — |
| 6 | 35 | **Noite das Presas Longas** (`dettlaff_6`) | 45 | 24.0s | 210px / r:137px | 3.2x (`a.atk * 5.0 - b.def * 2.5`) | `lifesteal_aoe` / 4.0s | Efeito `lifesteal_aoe` (mult 3.2x, 4.0s) |
| 7 | 45 | **Sede de Sangue** (`dettlaff_7`) | 25 | 11.0s | 70px | 2x (`a.atk * 3.5 - b.def * 1.5`) | `drain` / — | Dano físico (ATK) (2x) com roubo de vida (cura % do dano causado) |
| 8 | 50 | **Grito Vampírico** (`dettlaff_8`) | 30 | 16.0s | 240px / r:156px | 2x (`(a.atk * 2.8 - b.def) + (a.mat * 2.8 - b.mdf)`) | `fear` / 1.5s | Dano híbrido (ATK+MAT) (2x) + controle/debuff `fear` por 1.5s |

---

### Sigismund Dijkstra (`dijkstra`) — Chefe dos Espiões de Redânia

- **Arquétipo / Subclasse:** Estrategista / Armadilhas & Debuffs (Grupo: `witcher`)
- **Acesso / Desbloqueio:** Desbloqueável (Carta de Gwent / Troca)
- **Equipamentos Iniciais:** weapon: Bastão Cravejado de Redânia (`wpn_init_dijkstra`), armor: Amuleto de Safira Antiga (`item_wolf_amulet`), amulet: Troféu de Wyvern (`trophy_wyvern`)
- **Posturas / Buffs Próprios:** Sem postura exclusiva (usa buffs padrão de combate)
- **Resistências Base:** Debuff `25%` | Crítico `20%` | Veloc. Ataque `850ms`

#### Curva de Atributos Base

| Nível | HP | Energia | ATK Físico | MAT (Mágico) | DEF Física | MDEF | Velocidade |
|---:|---:|---:|---:|---:|---:|---:|---:|
| Nv. 1 | 570 | 220 | 46 | 25 | 28 | 22 | 115 |
| Nv. 10 | 1041 | 361 | 72 | 38 | 46 | 36 | 120 |
| Nv. 25 | 1826 | 597 | 120 | 62 | 76 | 60 | 127 |
| Nv. 40 | 2612 | 833 | 168 | 89 | 106 | 83 | 134 |
| Nv. 60 | 3658 | 1147 | 235 | 125 | 146 | 115 | 143 |

#### Habilidades (8 slots)

| Slot | Nv. | Nome | Custo | CD | Alcance / Raio Efetivo | Mult / Escala | `effect_type` / Dur. | Efeito Real no Código (`CombatSystem.js`) |
|---:|---:|---|---:|---:|---|---|---|---|
| 1 | 1 | **Golpe de Bengala** (`dijkstra_1`) | 0 | 1.2s | 85px | 1.15x (`a.atk * 1.15 + a.mat * 0.35 - b.def * 0.2`) | `slow` / 1.2s | Dano híbrido (ATK+MAT) (1.15x) + controle/debuff `slow` por 1.2s |
| 2 | 2 | **Marca do Espião** (`dijkstra_2`) | 15 | 10.0s | 260px (raw 360) | 2x (`a.atk * 2.6 - b.def * 1.2`) | `vulnerability` / 5.0s | Efeito `vulnerability` (mult 2x, 5.0s) |
| 3 | 5 | **Capangas da Casa de Banhos** (`dijkstra_3`) | 20 | 11.0s | 260px (raw 270) / r:175px (raw 176) | 2x (`a.atk * 2.6 - b.def * 1.2`) | `summon_minions` / 4.0s | Efeito `summon_minions` (mult 2x, 4.0s) |
| 4 | 15 | **Pó Cegante** (`dijkstra_4`) | 25 | 10.0s | 140px / r:91px | 2x (`a.atk * 2.6 - b.def * 1.2`) | `blind` / 2.0s | Dano físico (ATK) (2x) + controle/debuff `blind` por 2.0s — ⚠️ DIVERGÊNCIA: descrição promete empurrão/knockback, mas skill executa sem deslocamento de alvo |
| 5 | 25 | **Armadilha de Novigrad** (`dijkstra_5`) | 30 | 13.0s | 240px / r:156px | 2x (`a.atk * 3.5 - b.def * 1.5`) | `bleed` / 4.0s | Dano físico (ATK) (2x) + DoT `bleed` por 4.0s |
| 6 | 35 | **Xeque-Mate da Inteligência** (`dijkstra_6`) | 45 | 23.0s | 260px (raw 340) / r:175px (raw 220) | 3.2x (`a.atk * 5.0 - b.def * 2.5`) | `armor_shred` / 5.0s | Efeito `armor_shred` (mult 3.2x, 5.0s) |
| 7 | 45 | **Suborno Tático** (`dijkstra_7`) | 25 | 12.0s | 240px / r:156px | 2x (`a.atk * 3.5 - b.def * 1.5`) | `stun` / 2.0s | Dano físico (ATK) (2x) + controle/debuff `stun` por 2.0s |
| 8 | 50 | **Adaga na Manga** (`dijkstra_8`) | 30 | 13.0s | 70px | 2x (`a.atk * 2.5 + 40`) | `crit_if_marked` / — | Efeito `crit_if_marked` (mult 2x) |

---

### Eskel (`eskel`) — O Bruxo Alquimista

- **Arquétipo / Subclasse:** Bruxo / Tanque Defensivo (Grupo: `tank`)
- **Acesso / Desbloqueio:** Desbloqueável (Carta de Gwent / Troca)
- **Equipamentos Iniciais:** weapon: Lâmina Pesada do Lobo (`wpn_init_eskel`), armor: Amuleto de Safira Antiga (`item_wolf_amulet`), amulet: Troféu de Wyvern (`trophy_wyvern`)
- **Posturas / Buffs Próprios:** Sem postura exclusiva (usa buffs padrão de combate)
- **Resistências Base:** Debuff `35%` | Crítico `30%` | Veloc. Ataque `840ms`

#### Curva de Atributos Base

| Nível | HP | Energia | ATK Físico | MAT (Mágico) | DEF Física | MDEF | Velocidade |
|---:|---:|---:|---:|---:|---:|---:|---:|
| Nv. 1 | 580 | 190 | 50 | 32 | 26 | 22 | 122 |
| Nv. 10 | 1054 | 329 | 90 | 58 | 45 | 40 | 128 |
| Nv. 25 | 1908 | 560 | 158 | 105 | 82 | 72 | 137 |
| Nv. 40 | 2792 | 791 | 225 | 153 | 122 | 105 | 146 |
| Nv. 60 | 3996 | 1099 | 315 | 219 | 177 | 150 | 158 |

#### Habilidades (8 slots)

| Slot | Nv. | Nome | Custo | CD | Alcance / Raio Efetivo | Mult / Escala | `effect_type` / Dur. | Efeito Real no Código (`CombatSystem.js`) |
|---:|---:|---|---:|---:|---|---|---|---|
| 1 | 1 | **Quen: Égide do Lobo** (`eskel_1`) | 0 | 1.5s | 65px | 1.15x (`a.atk * 1.15 + a.mat * 0.35 - b.def * 0.2`) | `shield` / 2.2s | Aplica escudo absorvedor de dano (buff `shield` por 2.2s, escala com HP/MAT) |
| 2 | 2 | **Corte Pesado do Lobo** (`eskel_2`) | 15 | 5.0s | 95px | 2x (`(a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)`) | `weaken` / 3.0s | Efeito `weaken` (mult 2x, 3.0s) |
| 3 | 5 | **Aard: Onda de Choque** (`eskel_3`) | 20 | 8.5s | 175px / r:114px | 2x (`(a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)`) | `knockback` / — | Dano híbrido (ATK+MAT) (2x) + controle/debuff `knockback` por — |
| 4 | 15 | **Yrden: Círculo de Contenção** (`eskel_4`) | 25 | 11.0s | 175px / r:114px | 2x (`(a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)`) | `slow` / 5.0s | Dano híbrido (ATK+MAT) (2x) + controle/debuff `slow` por 5.0s |
| 5 | 25 | **Igni: Chama de Ferro** (`eskel_5`) | 30 | 13.0s | 175px / r:114px | 2x (`(a.atk * 2.8 - b.def) + (a.mat * 2.8 - b.mdf)`) | `burn` / 4.0s | Dano híbrido (ATK+MAT) (2x) + DoT `burn` por 4.0s |
| 6 | 35 | **Axii: Presença Inabalável** (`eskel_6`) | 45 | 21.0s | 210px / r:137px | 3.2x (`(a.atk * 3.0 - b.def * 1.2) + (a.mat * 3.0 - b.mdf * 1.2)`) | `taunt` / 2.0s | Dano híbrido (ATK+MAT) (3.2x) + controle/debuff `taunt` por 2.0s |
| 7 | 45 | **Aparar de Mestre** (`eskel_7`) | 25 | 11.0s | 65px | 2x (`a.atk * 1.5 + a.mat * 1.5 + 80`) | `parry` / 2.5s | Efeito `parry` (mult 2x, 2.5s) |
| 8 | 50 | **Decocção de Troll** (`eskel_8`) | 30 | 16.0s | 40px | 2x (`a.atk * 1.5 + a.mat * 1.5 + 80`) | `heal_over_time` / 6.0s | Efeito `heal_over_time` (mult 2x, 6.0s) |

---

### Filippa Eilhart (`filippa`) — A Senhora da Coruja

- **Arquétipo / Subclasse:** Feiticeira / Controle Arcano (Grupo: `caster`)
- **Acesso / Desbloqueio:** Desbloqueável (Carta de Gwent / Troca)
- **Equipamentos Iniciais:** weapon: Orbe da Coruja de Montecalvo (`wpn_init_filippa`), armor: Anel de Rubi de Kaedwen (`item_silver_ring`), amulet: Alforjes de Carpeado (`mount_saddlebags`)
- **Posturas / Buffs Próprios:** Sem postura exclusiva (usa buffs padrão de combate)
- **Resistências Base:** Debuff `25%` | Crítico `15%` | Veloc. Ataque `950ms`

#### Curva de Atributos Base

| Nível | HP | Energia | ATK Físico | MAT (Mágico) | DEF Física | MDEF | Velocidade |
|---:|---:|---:|---:|---:|---:|---:|---:|
| Nv. 1 | 390 | 370 | 22 | 72 | 14 | 36 | 120 |
| Nv. 10 | 712 | 608 | 35 | 108 | 23 | 59 | 125 |
| Nv. 25 | 1250 | 1004 | 57 | 179 | 38 | 98 | 133 |
| Nv. 40 | 1787 | 1401 | 81 | 255 | 53 | 136 | 140 |
| Nv. 60 | 2503 | 1929 | 112 | 360 | 73 | 188 | 150 |

#### Habilidades (8 slots)

| Slot | Nv. | Nome | Custo | CD | Alcance / Raio Efetivo | Mult / Escala | `effect_type` / Dur. | Efeito Real no Código (`CombatSystem.js`) |
|---:|---:|---|---:|---:|---|---|---|---|
| 1 | 1 | **Raio de Megascópio** (`filippa_1`) | 0 | 1.0s | 260px (raw 380) | 1.15x (`a.mat * 1.25 + a.atk * 0.25 - b.mdf * 0.2`) | `damage` / — | Dano mágico (MAT) em alvo único (nearest, mult 1.15x) |
| 2 | 2 | **Voo da Coruja** (`filippa_2`) | 15 | 6.0s | 260px (raw 300) | 2x (`a.mat * 2.8 - b.mdf * 1.3`) | `dash` / — | Avanço/teleporte direcional até 260px + dano mágico (MAT) (2x) |
| 3 | 5 | **Prisão de Cristal** (`filippa_3`) | 20 | 9.0s | 260px (raw 340) | 2x (`a.mat * 2.8 - b.mdf * 1.3`) | `root` / 2.5s | Dano mágico (MAT) (2x) + controle/debuff `root` por 2.5s |
| 4 | 15 | **Bola de Fogo da Loja** (`filippa_4`) | 25 | 11.0s | 260px (raw 360) / r:175px (raw 220) | 2x (`a.mat * 2.8 - b.mdf * 1.3`) | `burn` / 3.0s | Dano mágico (MAT) (2x) + DoT `burn` por 3.0s |
| 5 | 25 | **Vórtice Arcano** (`filippa_5`) | 30 | 14.0s | 260px (raw 340) / r:175px (raw 220) | 2x (`a.mat * 4.0 - b.mdf * 2.0`) | `pull` / 3.0s | Dano mágico (MAT) (2x) + controle/debuff `pull` por 3.0s |
| 6 | 35 | **Tempestade da Loja** (`filippa_6`) | 45 | 23.0s | 260px (raw 340) / r:175px (raw 220) | 3.2x (`a.mat * 5.2 - b.mdf * 2.2`) | `silence` / 2.0s | Dano mágico (MAT) (3.2x) + controle/debuff `silence` por 2.0s |
| 7 | 45 | **Escudo de Rubi** (`filippa_7`) | 25 | 12.0s | 40px | 2x (`a.mat * 2.5 + 80`) | `shield` / 4.0s | Aplica escudo absorvedor de dano (buff `shield` por 4.0s, escala com HP/MAT) |
| 8 | 50 | **Rasante de Garras** (`filippa_8`) | 30 | 15.0s | 260px (raw 270) | 2x (`a.mat * 4.0 - b.mdf * 2.0`) | `blind` / 2.0s | Dano mágico (MAT) (2x) + controle/debuff `blind` por 2.0s |

---

### Fringilla Vigo (`fringilla`) — Feiticeira de Nilfgaard

- **Arquétipo / Subclasse:** Feiticeira / Ilusão & Fogo (Grupo: `caster`)
- **Acesso / Desbloqueio:** Desbloqueável (Carta de Gwent / Troca)
- **Equipamentos Iniciais:** weapon: Cajado Imperial de Nilfgaard (`wpn_init_fringilla`), armor: Anel de Rubi de Kaedwen (`item_silver_ring`), amulet: Alforjes de Carpeado (`mount_saddlebags`)
- **Posturas / Buffs Próprios:** Sem postura exclusiva (usa buffs padrão de combate)
- **Resistências Base:** Debuff `22%` | Crítico `14%` | Veloc. Ataque `920ms`

#### Curva de Atributos Base

| Nível | HP | Energia | ATK Físico | MAT (Mágico) | DEF Física | MDEF | Velocidade |
|---:|---:|---:|---:|---:|---:|---:|---:|
| Nv. 1 | 400 | 360 | 22 | 70 | 16 | 35 | 122 |
| Nv. 10 | 731 | 591 | 35 | 105 | 26 | 58 | 127 |
| Nv. 25 | 1282 | 977 | 57 | 174 | 43 | 95 | 135 |
| Nv. 40 | 1833 | 1363 | 81 | 248 | 61 | 133 | 142 |
| Nv. 60 | 2567 | 1877 | 112 | 350 | 83 | 183 | 152 |

#### Habilidades (8 slots)

| Slot | Nv. | Nome | Custo | CD | Alcance / Raio Efetivo | Mult / Escala | `effect_type` / Dur. | Efeito Real no Código (`CombatSystem.js`) |
|---:|---:|---|---:|---:|---|---|---|---|
| 1 | 1 | **Seta Ilusória** (`fringilla_1`) | 0 | 1.5s | 260px (raw 360) | 1.15x (`a.mat * 1.25 + a.atk * 0.25 - b.mdf * 0.2`) | `blind` / 1.2s | Dano mágico (MAT) (1.15x) + controle/debuff `blind` por 1.2s |
| 2 | 2 | **Espelho de Toussaint** (`fringilla_2`) | 15 | 6.0s | 140px / r:91px | 2x (`a.mat * 2.8 - b.mdf * 1.3`) | `decoy_explosion` / 3.0s | Efeito `decoy_explosion` (mult 2x, 3.0s) |
| 3 | 5 | **Véu de Sombras** (`fringilla_3`) | 20 | 9.0s | 40px | 2x (`a.mat * 2.5 + 80`) | `stealth` / 2.5s | Furtividade/invisibilidade temporária por 2.5s |
| 4 | 15 | **Chama de Nilfgaard** (`fringilla_4`) | 25 | 11.0s | 260px (raw 340) / r:175px (raw 220) | 2x (`a.mat * 2.8 - b.mdf * 1.3`) | `burn` / 3.0s | Dano mágico (MAT) (2x) + DoT `burn` por 3.0s |
| 5 | 25 | **Amuleto de Fringilla** (`fringilla_5`) | 30 | 13.0s | 210px | 2x (`a.mat * 2.5 + 80`) | `cleanse_and_shield` / 4.0s | Efeito `cleanse_and_shield` (mult 2x, 4.0s) |
| 6 | 35 | **Labirinto de Ilusões** (`fringilla_6`) | 45 | 22.0s | 240px / r:156px | 3.2x (`a.mat * 5.2 - b.mdf * 2.2`) | `slow` / 4.0s | Dano mágico (MAT) (3.2x) + controle/debuff `slow` por 4.0s |
| 7 | 45 | **Explosão de Cristal** (`fringilla_7`) | 25 | 12.0s | 260px (raw 270) / r:175px (raw 176) | 2x (`a.mat * 4.0 - b.mdf * 2.0`) | `damage` / — | Dano mágico (MAT) em área (raio 175px, mult 2x) |
| 8 | 50 | **Portal Tático** (`fringilla_8`) | 30 | 15.0s | 260px (raw 270) | 2x (`a.mat * 4.0 - b.mdf * 2.0`) | `blink` / — | Avanço/teleporte direcional até 260px + dano mágico (MAT) (2x) |

---

### Geralt de Rívia (`geralt`) — O Lobo Branco

- **Arquétipo / Subclasse:** Bruxo / Combatente Híbrido (Grupo: `witcher`)
- **Acesso / Desbloqueio:** Inicial (desbloqueado desde o início)
- **Equipamentos Iniciais:** weapon: Espada de Aço do Lobo (`wpn_init_geralt`), armor: Luvas de Caçador de Velen (`item_hunter_gloves`), amulet: Troféu de Grifo (`trophy_griffin`)
- **Posturas / Buffs Próprios:** Sem postura exclusiva (usa buffs padrão de combate)
- **Resistências Base:** Debuff `28%` | Crítico `22%` | Veloc. Ataque `720ms`

#### Curva de Atributos Base

| Nível | HP | Energia | ATK Físico | MAT (Mágico) | DEF Física | MDEF | Velocidade |
|---:|---:|---:|---:|---:|---:|---:|---:|
| Nv. 1 | 520 | 200 | 52 | 35 | 24 | 20 | 125 |
| Nv. 10 | 950 | 347 | 89 | 60 | 43 | 39 | 131 |
| Nv. 25 | 1725 | 592 | 157 | 108 | 76 | 71 | 141 |
| Nv. 40 | 2527 | 837 | 226 | 160 | 108 | 104 | 150 |
| Nv. 60 | 3619 | 1163 | 321 | 232 | 151 | 146 | 162 |

#### Habilidades (8 slots)

| Slot | Nv. | Nome | Custo | CD | Alcance / Raio Efetivo | Mult / Escala | `effect_type` / Dur. | Efeito Real no Código (`CombatSystem.js`) |
|---:|---:|---|---:|---:|---|---|---|---|
| 1 | 1 | **Redemoinho** (`geralt_1`) | 0 | 1.0s | 105px / r:90px | 1.15x (`a.atk * 1.15 + a.mat * 0.35 - b.def * 0.2`) | `damage` / — | Dano híbrido (ATK+MAT) em área (raio 90px, mult 1.15x) |
| 2 | 2 | **Igni: Sopro do Dragão** (`geralt_2`) | 15 | 5.5s | 210px / r:137px | 2x (`(a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)`) | `burn` / 3.5s | Dano híbrido (ATK+MAT) (2x) + DoT `burn` por 3.5s |
| 3 | 5 | **Aard: Rajada Telecinética** (`geralt_3`) | 20 | 8.0s | 210px / r:137px | 2x (`(a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)`) | `knockback` / — | Dano híbrido (ATK+MAT) (2x) + controle/debuff `knockback` por — |
| 4 | 15 | **Quen: Escudo Explosivo** (`geralt_4`) | 25 | 11.0s | 65px | 2x (`a.atk * 1.5 + a.mat * 1.5 + 80`) | `shield` / 5.0s | Aplica escudo absorvedor de dano (buff `shield` por 5.0s, escala com HP/MAT) |
| 5 | 25 | **Yrden: Armadilha Mágica** (`geralt_5`) | 30 | 13.0s | 140px / r:91px | 2x (`(a.atk * 2.8 - b.def) + (a.mat * 2.8 - b.mdf)`) | `slow` / 5.0s | Dano híbrido (ATK+MAT) (2x) + controle/debuff `slow` por 5.0s |
| 6 | 35 | **Dilacerar / Rend** (`geralt_6`) | 45 | 21.0s | 105px | 3.2x (`a.atk * 4.6 + 85`) | `pierce_crit` / — | Efeito `pierce_crit` (mult 3.2x); +0.5% chance crítica |
| 7 | 45 | **Axii: Marionete** (`geralt_7`) | 25 | 12.0s | 240px | 2x (`(a.atk * 2.8 - b.def) + (a.mat * 2.8 - b.mdf)`) | `stun` / 2.0s | Dano híbrido (ATK+MAT) (2x) + controle/debuff `stun` por 2.0s |
| 8 | 50 | **Poção Andorinha & Trovoada** (`geralt_8`) | 30 | 16.0s | 40px | 2x (`a.atk * 1.5 + a.mat * 1.5 + 80`) | `heal_and_atk_buff` / 6.0s | Efeito `heal_and_atk_buff` (mult 2x, 6.0s) |

---

### Hjalmar an Craite (`hjalmar`) — O Matador de Gigantes

- **Arquétipo / Subclasse:** Guerreiro / Berserker (Grupo: `tank`)
- **Acesso / Desbloqueio:** Desbloqueável (Carta de Gwent / Troca)
- **Equipamentos Iniciais:** weapon: Machado de Guerra de Undvik (`wpn_init_hjalmar`), armor: Amuleto de Safira Antiga (`item_wolf_amulet`), amulet: Troféu de Wyvern (`trophy_wyvern`)
- **Posturas / Buffs Próprios:** Sem postura exclusiva (usa buffs padrão de combate)
- **Resistências Base:** Debuff `30%` | Crítico `25%` | Veloc. Ataque `800ms`

#### Curva de Atributos Base

| Nível | HP | Energia | ATK Físico | MAT (Mágico) | DEF Física | MDEF | Velocidade |
|---:|---:|---:|---:|---:|---:|---:|---:|
| Nv. 1 | 660 | 180 | 64 | 16 | 28 | 20 | 120 |
| Nv. 10 | 1206 | 296 | 101 | 24 | 47 | 33 | 125 |
| Nv. 25 | 2115 | 489 | 166 | 40 | 82 | 54 | 133 |
| Nv. 40 | 3024 | 681 | 234 | 57 | 118 | 76 | 140 |
| Nv. 60 | 4236 | 939 | 327 | 80 | 167 | 104 | 150 |

#### Habilidades (8 slots)

| Slot | Nv. | Nome | Custo | CD | Alcance / Raio Efetivo | Mult / Escala | `effect_type` / Dur. | Efeito Real no Código (`CombatSystem.js`) |
|---:|---:|---|---:|---:|---|---|---|---|
| 1 | 1 | **Talho Brutal** (`hjalmar_1`) | 0 | 1.1s | 115px / r:90px | 1.15x (`a.atk * 1.15 + a.mat * 0.35 - b.def * 0.2`) | `damage` / — | Dano híbrido (ATK+MAT) em área (raio 90px, mult 1.15x) |
| 2 | 2 | **Salto de Undvik** (`hjalmar_2`) | 15 | 6.0s | 240px / r:156px | 2x (`a.atk * 2.6 - b.def * 1.2`) | `leap_slow` / 2.5s | Efeito `leap_slow` (mult 2x, 2.5s) |
| 3 | 5 | **Rugido do Jarl** (`hjalmar_3`) | 20 | 9.0s | 175px | 2x (`a.atk * 1.5 + a.mat * 1.5 + 80`) | `cleanse_and_atk_buff` / 5.0s | Efeito `cleanse_and_atk_buff` (mult 2x, 5.0s) |
| 4 | 15 | **Quebra-Crânio** (`hjalmar_4`) | 25 | 11.0s | 95px | 2x (`a.atk * 2.6 - b.def * 1.2`) | `stun` / 1.5s | Dano físico (ATK) (2x) + controle/debuff `stun` por 1.5s |
| 5 | 25 | **Ciclone de Ferro** (`hjalmar_5`) | 30 | 14.0s | 120px / r:90px | 2x (`a.atk * 3.5 - b.def * 1.5`) | `spin_cc_immune` / 2.5s | Efeito `spin_cc_immune` (mult 2x, 2.5s) |
| 6 | 35 | **Matador de Gigantes** (`hjalmar_6`) | 45 | 23.0s | 130px | 3.2x (`a.atk * 5.0 - b.def * 2.5`) | `giant_slayer` / — | Efeito `giant_slayer` (mult 3.2x) |
| 7 | 45 | **Sangue de Skellige** (`hjalmar_7`) | 25 | 12.0s | 40px | 2x (`a.atk * 1.5 + a.mat * 1.5 + 80`) | `lifesteal_buff` / 5.0s | Efeito `lifesteal_buff` (mult 2x, 5.0s) |
| 8 | 50 | **Arremesso de Machadinha** (`hjalmar_8`) | 30 | 14.0s | 260px (raw 300) | 2x (`a.atk * 3.5 - b.def * 1.5`) | `taunt` / 3.0s | Dano físico (ATK) (2x) + controle/debuff `taunt` por 3.0s |

---

### Keira Metz (`keira`) — Conselheira Real de Teméria

- **Arquétipo / Subclasse:** Feiticeira / Relâmpago & Escudo (Grupo: `caster`)
- **Acesso / Desbloqueio:** Desbloqueável (Carta de Gwent / Troca)
- **Equipamentos Iniciais:** weapon: Cetro Arcano de Carreras (`wpn_init_keira`), armor: Anel de Rubi de Kaedwen (`item_silver_ring`), amulet: Alforjes de Carpeado (`mount_saddlebags`)
- **Posturas / Buffs Próprios:** Sem postura exclusiva (usa buffs padrão de combate)
- **Resistências Base:** Debuff `22%` | Crítico `14%` | Veloc. Ataque `880ms`

#### Curva de Atributos Base

| Nível | HP | Energia | ATK Físico | MAT (Mágico) | DEF Física | MDEF | Velocidade |
|---:|---:|---:|---:|---:|---:|---:|---:|
| Nv. 1 | 420 | 270 | 32 | 60 | 17 | 29 | 125 |
| Nv. 10 | 832 | 426 | 60 | 92 | 36 | 48 | 131 |
| Nv. 25 | 1466 | 752 | 102 | 164 | 65 | 89 | 140 |
| Nv. 40 | 2079 | 1112 | 144 | 245 | 93 | 133 | 149 |
| Nv. 60 | 2878 | 1626 | 197 | 365 | 130 | 197 | 161 |

#### Habilidades (8 slots)

| Slot | Nv. | Nome | Custo | CD | Alcance / Raio Efetivo | Mult / Escala | `effect_type` / Dur. | Efeito Real no Código (`CombatSystem.js`) |
|---:|---:|---|---:|---:|---|---|---|---|
| 1 | 1 | **Faísca de Velen** (`keira_1`) | 0 | 1.0s | 260px (raw 360) | 1.15x (`a.mat * 1.25 + a.atk * 0.25 - b.mdf * 0.2`) | `chain_lightning` / — | Efeito `chain_lightning` (mult 1.15x) |
| 2 | 2 | **Esfera de Proteção** (`keira_2`) | 15 | 6.0s | 140px | 2x (`a.mat * 2.5 + 80`) | `shield` / 4.0s | Escudo protetor em si e aliados próximos (até 250px, absorve dano com base em MAT/HP por 4.0s) + limpa debuffs/status negativos. |
| 3 | 5 | **Luz da Lâmpada Mágica** (`keira_3`) | 20 | 8.5s | 260px (raw 270) / r:175px (raw 176) | 2x (`a.mat * 2.8 - b.mdf * 1.3`) | `reveal_and_shred` / 4.0s | Efeito `reveal_and_shred` (mult 2x, 4.0s) — ⚠️ DIVERGÊNCIA: descrição promete invisibilidade/furtividade, mas skill não ativa stealth |
| 4 | 15 | **Cadeia de Relâmpagos** (`keira_4`) | 25 | 11.0s | 260px (raw 340) / r:175px (raw 220) | 2x (`a.mat * 2.8 - b.mdf * 1.3`) | `chain_lightning_4` / — | Efeito `chain_lightning_4` (mult 2x) |
| 5 | 25 | **Névoa da Torre dos Ratos** (`keira_5`) | 30 | 14.0s | 260px (raw 300) / r:175px (raw 195) | 2x (`a.mat * 4.0 - b.mdf * 2.0`) | `poison_and_slow` / 4.0s | Efeito `poison_and_slow` (mult 2x, 4.0s) |
| 6 | 35 | **Tempestade Elétrica** (`keira_6`) | 45 | 23.0s | 260px (raw 360) / r:175px (raw 220) | 3.2x (`a.mat * 5.2 - b.mdf * 2.2`) | `stun` / 2.0s | Dano mágico (MAT) (3.2x) + controle/debuff `stun` por 2.0s |
| 7 | 45 | **Poção de Cura Alquímica** (`keira_7`) | 25 | 12.0s | 260px (raw 270) | 2x (`a.mat * 2.5 + 80`) | `heal` / — | Cura HP (no conjurador, escala com MAT/mult 2x) |
| 8 | 50 | **Teleporte Elegante** (`keira_8`) | 30 | 14.0s | 210px | 2x (`a.mat * 4.0 - b.mdf * 2.0`) | `blink` / — | Avanço/teleporte direcional até 210px + dano mágico (MAT) (2x) |

---

### Lambert (`lambert`) — O Bruxo Cínico

- **Arquétipo / Subclasse:** Bruxo / Ranged & Armadilhas (Grupo: `witcher_ranged`)
- **Acesso / Desbloqueio:** Desbloqueável (Carta de Gwent / Troca)
- **Equipamentos Iniciais:** weapon: Besta Ágil do Caçador (`wpn_init_lambert`), armor: Luvas de Caçador de Velen (`item_hunter_gloves`), amulet: Troféu de Grifo (`trophy_griffin`)
- **Posturas / Buffs Próprios:** Sem postura exclusiva (usa buffs padrão de combate)
- **Resistências Base:** Debuff `24%` | Crítico `20%` | Veloc. Ataque `740ms`

#### Curva de Atributos Base

| Nível | HP | Energia | ATK Físico | MAT (Mágico) | DEF Física | MDEF | Velocidade |
|---:|---:|---:|---:|---:|---:|---:|---:|
| Nv. 1 | 510 | 210 | 54 | 36 | 22 | 21 | 128 |
| Nv. 10 | 977 | 348 | 92 | 62 | 41 | 41 | 134 |
| Nv. 25 | 1757 | 596 | 160 | 111 | 72 | 73 | 143 |
| Nv. 40 | 2536 | 852 | 231 | 164 | 103 | 106 | 153 |
| Nv. 60 | 3574 | 1202 | 328 | 239 | 144 | 150 | 165 |

#### Habilidades (8 slots)

| Slot | Nv. | Nome | Custo | CD | Alcance / Raio Efetivo | Mult / Escala | `effect_type` / Dur. | Efeito Real no Código (`CombatSystem.js`) |
|---:|---:|---|---:|---:|---|---|---|---|
| 1 | 1 | **Disparo de Besta Rápido** (`lambert_1`) | 0 | 1.0s | 260px (raw 380) | 1.15x (`a.atk * 1.15 + a.mat * 0.35 - b.def * 0.2`) | `bleed` / 3.0s | Dano híbrido (ATK+MAT) (1.15x) + DoT `bleed` por 3.0s |
| 2 | 2 | **Bomba Metralha** (`lambert_2`) | 15 | 6.0s | 260px (raw 300) / r:175px (raw 195) | 2x (`(a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)`) | `burn` / 3.0s | Dano híbrido (ATK+MAT) (2x) + DoT `burn` por 3.0s — ⚠️ DIVERGÊNCIA: descrição promete empurrão/knockback, mas skill executa sem deslocamento de alvo |
| 3 | 5 | **Aard: Recuo Explosivo** (`lambert_3`) | 20 | 8.5s | 150px / r:98px | 2x (`(a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)`) | `knockback_and_retreat` / — | Efeito `knockback_and_retreat` (mult 2x) |
| 4 | 15 | **Yrden: Armadilha de Caçador** (`lambert_4`) | 25 | 11.0s | 110px / r:90px | 2x (`(a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)`) | `root` / 2.0s | Dano híbrido (ATK+MAT) (2x) + controle/debuff `root` por 2.0s |
| 5 | 25 | **Igni: Estopim** (`lambert_5`) | 30 | 13.0s | 260px (raw 270) | 2x (`(a.atk * 2.8 - b.def) + (a.mat * 2.8 - b.mdf)`) | `detonate_traps` / — | Efeito `detonate_traps` (mult 2x) |
| 6 | 35 | **Quen & Axii: Emboscada Fria** (`lambert_6`) | 45 | 21.0s | 260px (raw 380) | 3.2x (`(a.atk * 3.0 - b.def * 1.2) + (a.mat * 3.0 - b.mdf * 1.2)`) | `shield_and_stun` / 2.0s | Efeito `shield_and_stun` (mult 3.2x, 2.0s) |
| 7 | 45 | **Bomba Vento do Norte** (`lambert_7`) | 25 | 13.0s | 260px (raw 300) / r:175px (raw 195) | 2x (`(a.atk * 2.8 - b.def) + (a.mat * 2.8 - b.mdf)`) | `freeze` / 2.0s | Dano híbrido (ATK+MAT) (2x) + controle/debuff `freeze` por 2.0s |
| 8 | 50 | **Estocada Venenosa** (`lambert_8`) | 30 | 14.0s | 95px | 2x (`a.atk * 3.5 - b.def * 1.5`) | `poison` / 5.0s | Dano físico (ATK) (2x) + DoT `poison` por 5.0s |

---

### Letho de Gulet (`letho`) — O Regicida da Víbora

- **Arquétipo / Subclasse:** Bruxo / Colosso & Veneno (Grupo: `tank`)
- **Acesso / Desbloqueio:** Desbloqueável (Carta de Gwent / Troca)
- **Equipamentos Iniciais:** weapon: Adagas Gêmeas da Escola da Víbora (`wpn_init_letho`), armor: Luvas de Caçador de Velen (`item_hunter_gloves`), amulet: Troféu de Grifo (`trophy_griffin`)
- **Posturas / Buffs Próprios:** Sem postura exclusiva (usa buffs padrão de combate)
- **Resistências Base:** Debuff `35%` | Crítico `30%` | Veloc. Ataque `820ms`

#### Curva de Atributos Base

| Nível | HP | Energia | ATK Físico | MAT (Mágico) | DEF Física | MDEF | Velocidade |
|---:|---:|---:|---:|---:|---:|---:|---:|
| Nv. 1 | 710 | 170 | 56 | 24 | 38 | 26 | 114 |
| Nv. 10 | 1297 | 279 | 88 | 36 | 62 | 43 | 119 |
| Nv. 25 | 2275 | 461 | 145 | 60 | 103 | 71 | 126 |
| Nv. 40 | 3253 | 644 | 205 | 85 | 144 | 98 | 133 |
| Nv. 60 | 4557 | 886 | 286 | 120 | 198 | 136 | 142 |

#### Habilidades (8 slots)

| Slot | Nv. | Nome | Custo | CD | Alcance / Raio Efetivo | Mult / Escala | `effect_type` / Dur. | Efeito Real no Código (`CombatSystem.js`) |
|---:|---:|---|---:|---:|---|---|---|---|
| 1 | 1 | **Adagas da Víbora** (`letho_1`) | 0 | 1.0s | 260px (raw 270) | 1.15x (`a.atk * 1.15 + a.mat * 0.35 - b.def * 0.2`) | `poison` / 3.5s | Dano híbrido (ATK+MAT) (1.15x) + DoT `poison` por 3.5s — ⚠️ DIVERGÊNCIA: descrição promete atordoamento (stun), mas skill não aplica stun |
| 2 | 2 | **Quen: Armadura de Obsidiana** (`letho_2`) | 15 | 14.0s | 65px | 2x (`a.atk * 1.5 + a.mat * 1.5 + 80`) | `shield_cc_immune` / 2.5s | Efeito `shield_cc_immune` (mult 2x, 2.5s) |
| 3 | 5 | **Aard: Impacto Sísmico** (`letho_3`) | 20 | 9.0s | 175px / r:114px | 2x (`(a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)`) | `knockback` / — | Dano híbrido (ATK+MAT) (2x) + controle/debuff `knockback` por — |
| 4 | 15 | **Igni: Chama de Nilfgaard** (`letho_4`) | 25 | 11.5s | 140px / r:91px | 2x (`(a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)`) | `armor_shred` / 4.0s | Efeito `armor_shred` (mult 2x, 4.0s) |
| 5 | 25 | **Yrden & Axii: Marca do Regicida** (`letho_5`) | 30 | 13.5s | 240px | 2x (`(a.atk * 2.8 - b.def) + (a.mat * 2.8 - b.mdf)`) | `vulnerability` / 5.0s | Efeito `vulnerability` (mult 2x, 5.0s) |
| 6 | 35 | **Execução do Regicida** (`letho_6`) | 45 | 23.0s | 130px | 3.2x (`a.atk * 5.0 - b.def * 2.5`) | `execute` / — | Efeito `execute` (mult 3.2x) |
| 7 | 45 | **Bomba Vento do Norte Pesada** (`letho_7`) | 25 | 13.0s | 260px (raw 300) / r:175px (raw 195) | 2x (`(a.atk * 2.8 - b.def) + (a.mat * 2.8 - b.mdf)`) | `freeze` / 2.5s | Dano híbrido (ATK+MAT) (2x) + controle/debuff `freeze` por 2.5s |
| 8 | 50 | **Força Bruta** (`letho_8`) | 30 | 15.0s | 210px | 2x (`a.atk * 3.5 - b.def * 1.5`) | `stun` / 1.5s | Dano físico (ATK) (2x) + controle/debuff `stun` por 1.5s |

---

### Morkvarg (`morkvarg`) — O Flagelo de Freya

- **Arquétipo / Subclasse:** Predador / Regeneração & Sangramento (Grupo: `witcher`)
- **Acesso / Desbloqueio:** Desbloqueável (Carta de Gwent / Troca)
- **Equipamentos Iniciais:** weapon: Cutelo Amaldiçoado de Hindarsfjall (`wpn_init_morkvarg`), armor: Amuleto de Safira Antiga (`item_wolf_amulet`), amulet: Troféu de Wyvern (`trophy_wyvern`)
- **Posturas / Buffs Próprios:** Sem postura exclusiva (usa buffs padrão de combate)
- **Resistências Base:** Debuff `30%` | Crítico `25%` | Veloc. Ataque `720ms`

#### Curva de Atributos Base

| Nível | HP | Energia | ATK Físico | MAT (Mágico) | DEF Física | MDEF | Velocidade |
|---:|---:|---:|---:|---:|---:|---:|---:|
| Nv. 1 | 600 | 210 | 62 | 20 | 26 | 22 | 130 |
| Nv. 10 | 1105 | 345 | 97 | 30 | 43 | 36 | 135 |
| Nv. 25 | 1947 | 570 | 161 | 50 | 71 | 60 | 144 |
| Nv. 40 | 2789 | 795 | 227 | 71 | 98 | 83 | 152 |
| Nv. 60 | 3911 | 1095 | 317 | 100 | 136 | 115 | 162 |

#### Habilidades (8 slots)

| Slot | Nv. | Nome | Custo | CD | Alcance / Raio Efetivo | Mult / Escala | `effect_type` / Dur. | Efeito Real no Código (`CombatSystem.js`) |
|---:|---:|---|---:|---:|---|---|---|---|
| 1 | 1 | **Rasgo Lupino** (`morkvarg_1`) | 0 | 0.9s | 85px | 1.15x (`a.atk * 1.15 + a.mat * 0.35 - b.def * 0.2`) | `bleed` / 3.5s | Dano híbrido (ATK+MAT) (1.15x) + DoT `bleed` por 3.5s |
| 2 | 2 | **Salto Predatório** (`morkvarg_2`) | 15 | 6.0s | 240px | 2x (`a.atk * 2.6 - b.def * 1.2`) | `stun` / 1.0s | Dano físico (ATK) (2x) + controle/debuff `stun` por 1.0s |
| 3 | 5 | **Uivo do Jardim de Freya** (`morkvarg_3`) | 20 | 9.0s | 210px / r:137px | 2x (`a.atk * 2.6 - b.def * 1.2`) | `weaken` / 4.0s | Efeito `weaken` (mult 2x, 4.0s) |
| 4 | 15 | **Mordida Voraz** (`morkvarg_4`) | 25 | 11.0s | 70px | 2x (`a.atk * 2.6 - b.def * 1.2`) | `drain` / — | Dano físico (ATK) (2x) com roubo de vida (cura % do dano causado) |
| 5 | 25 | **Frenesi Amaldiçoado** (`morkvarg_5`) | 30 | 13.0s | 95px | 2x (`a.atk * 3.5 - b.def * 1.5`) | `bleed_amp` / — | Efeito `bleed_amp` (mult 2x) |
| 6 | 35 | **Maldição Imortal** (`morkvarg_6`) | 45 | 25.0s | 40px | 3.2x (`a.atk * 1.5 + a.mat * 1.5 + 80`) | `undying` / 5.0s | Efeito `undying` (mult 3.2x, 5.0s) |
| 7 | 45 | **Corrida Selvagem** (`morkvarg_7`) | 25 | 11.0s | 40px | 2x (`a.atk * 1.5 + a.mat * 1.5 + 80`) | `speed_buff` / 3.0s | Efeito `speed_buff` (mult 2x, 3.0s) |
| 8 | 50 | **Explosão de Sangue** (`morkvarg_8`) | 30 | 15.0s | 140px / r:91px | 2x (`a.atk * 3.5 - b.def * 1.5`) | `bleed` / 4.0s | Dano físico (ATK) (2x) + DoT `bleed` por 4.0s |

---

### Olgierd von Everec (`olgierd`) — O Atamã Imortal

- **Arquétipo / Subclasse:** Espadachim / Aparar & Crítico (Grupo: `witcher`)
- **Acesso / Desbloqueio:** Desbloqueável (Carta de Gwent / Troca)
- **Equipamentos Iniciais:** weapon: Sabre Íris de Von Everec (`wpn_init_olgierd`), armor: Luvas de Caçador de Velen (`item_hunter_gloves`), amulet: Troféu de Grifo (`trophy_griffin`)
- **Posturas / Buffs Próprios:** Sem postura exclusiva (usa buffs padrão de combate)
- **Resistências Base:** Debuff `30%` | Crítico `25%` | Veloc. Ataque `730ms`

#### Curva de Atributos Base

| Nível | HP | Energia | ATK Físico | MAT (Mágico) | DEF Física | MDEF | Velocidade |
|---:|---:|---:|---:|---:|---:|---:|---:|
| Nv. 1 | 590 | 210 | 60 | 30 | 26 | 22 | 128 |
| Nv. 10 | 1078 | 345 | 94 | 45 | 43 | 36 | 133 |
| Nv. 25 | 1890 | 570 | 156 | 75 | 71 | 60 | 141 |
| Nv. 40 | 2703 | 795 | 220 | 106 | 98 | 83 | 149 |
| Nv. 60 | 3787 | 1095 | 307 | 150 | 136 | 115 | 159 |

#### Habilidades (8 slots)

| Slot | Nv. | Nome | Custo | CD | Alcance / Raio Efetivo | Mult / Escala | `effect_type` / Dur. | Efeito Real no Código (`CombatSystem.js`) |
|---:|---:|---|---:|---:|---|---|---|---|
| 1 | 1 | **Corte de Sabre** (`olgierd_1`) | 0 | 0.9s | 95px | 1.15x (`a.atk * 1.15 + a.mat * 0.35 - b.def * 0.2`) | `damage` / — | Dano híbrido (ATK+MAT) em alvo único (nearest, mult 1.15x) |
| 2 | 2 | **Passo de Fumaça** (`olgierd_2`) | 15 | 5.5s | 210px | 2x (`(a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)`) | `blink` / — | Avanço/teleporte direcional até 210px + dano híbrido (ATK+MAT) (2x) |
| 3 | 5 | **Aparar Imortal** (`olgierd_3`) | 20 | 8.5s | 65px | 2x (`a.atk * 1.5 + a.mat * 1.5 + 80`) | `parry` / 1.5s | Efeito `parry` (mult 2x, 1.5s) |
| 4 | 15 | **Fúria da Iris** (`olgierd_4`) | 25 | 11.5s | 260px (raw 270) | 2x (`a.atk * 2.5 + 40`) | `pierce_crit` / — | Efeito `pierce_crit` (mult 2x); +0.45% chance crítica — ⚠️ DIVERGÊNCIA: descrição promete avanço/teleporte, mas effect_type não movimenta o conjurador |
| 5 | 25 | **Dança das Sombras** (`olgierd_5`) | 30 | 14.0s | 240px / r:156px | 2x (`(a.atk * 2.8 - b.def) + (a.mat * 2.8 - b.mdf)`) | `multi_hit` / — | Efeito `multi_hit` (mult 2x) |
| 6 | 35 | **Coração de Pedra** (`olgierd_6`) | 45 | 23.0s | 210px / r:137px | 3.2x (`(a.atk * 3.0 - b.def * 1.2) + (a.mat * 3.0 - b.mdf * 1.2)`) | `damage_reduction` / 5.0s | Efeito `damage_reduction` (mult 3.2x, 5.0s) |
| 7 | 45 | **Estocada Redaniana** (`olgierd_7`) | 25 | 11.0s | 175px | 2x (`a.atk * 3.5 - b.def * 1.5`) | `armor_shred` / 4.0s | Efeito `armor_shred` (mult 2x, 4.0s) |
| 8 | 50 | **Gargalhada da Morte** (`olgierd_8`) | 30 | 15.0s | 40px | 2x (`a.atk * 1.5 + a.mat * 1.5 + 80`) | `cleanse_and_energy` / — | Efeito `cleanse_and_energy` (mult 2x) |

---

### Priscilla (`priscilla`) — Callonetta

- **Arquétipo / Subclasse:** Bardo / Cura & Controle (Grupo: `caster`)
- **Acesso / Desbloqueio:** Desbloqueável (Carta de Gwent / Troca)
- **Equipamentos Iniciais:** weapon: Alaúde Lírico de Novigrad (`wpn_init_priscilla`), armor: Anel de Rubi de Kaedwen (`item_silver_ring`), amulet: Alforjes de Carpeado (`mount_saddlebags`)
- **Posturas / Buffs Próprios:** Sem postura exclusiva (usa buffs padrão de combate)
- **Resistências Base:** Debuff `18%` | Crítico `12%` | Veloc. Ataque `820ms`

#### Curva de Atributos Base

| Nível | HP | Energia | ATK Físico | MAT (Mágico) | DEF Física | MDEF | Velocidade |
|---:|---:|---:|---:|---:|---:|---:|---:|
| Nv. 1 | 410 | 320 | 32 | 48 | 16 | 28 | 132 |
| Nv. 10 | 749 | 526 | 50 | 72 | 26 | 46 | 137 |
| Nv. 25 | 1314 | 869 | 83 | 119 | 43 | 76 | 146 |
| Nv. 40 | 1878 | 1211 | 117 | 170 | 61 | 106 | 154 |
| Nv. 60 | 2632 | 1669 | 163 | 240 | 83 | 146 | 164 |

#### Habilidades (8 slots)

| Slot | Nv. | Nome | Custo | CD | Alcance / Raio Efetivo | Mult / Escala | `effect_type` / Dur. | Efeito Real no Código (`CombatSystem.js`) |
|---:|---:|---|---:|---:|---|---|---|---|
| 1 | 1 | **Nota Cristalina** (`priscilla_1`) | 0 | 1.0s | 260px (raw 340) | 1.15x (`a.mat * 1.25 + a.atk * 0.25 - b.mdf * 0.2`) | `damage` / — | Dano mágico (MAT) em alvo único (nearest, mult 1.15x) |
| 2 | 2 | **A Tempestade do Lobo** (`priscilla_2`) | 15 | 6.5s | 260px (raw 270) | 2x (`a.mat * 2.5 + 80`) | `heal_over_time` / 5.0s | Efeito `heal_over_time` (mult 2x, 5.0s) |
| 3 | 5 | **Acorde Quebrado** (`priscilla_3`) | 20 | 8.5s | 240px / r:156px | 2x (`a.mat * 2.8 - b.mdf * 1.3`) | `slow` / 3.0s | Dano mágico (MAT) (2x) + controle/debuff `slow` por 3.0s |
| 4 | 15 | **Harmonia de Novigrad** (`priscilla_4`) | 25 | 11.0s | 260px (raw 340) | 2x (`a.mat * 2.5 + 80`) | `shield` / 4.0s | Aplica escudo absorvedor de dano (buff `shield` por 4.0s, escala com HP/MAT) |
| 5 | 25 | **Eco Melancólico** (`priscilla_5`) | 30 | 13.5s | 260px (raw 300) / r:175px (raw 195) | 2x (`a.mat * 4.0 - b.mdf * 2.0`) | `heal_and_aoe_damage` / 3.0s | Efeito `heal_and_aoe_damage` (mult 2x, 3.0s) |
| 6 | 35 | **Serenata Eterna** (`priscilla_6`) | 45 | 23.0s | 260px (raw 340) | 3.2x (`a.mat * 3.8 + 140`) | `cleanse_heal_aoe` / — | Efeito `cleanse_heal_aoe` (mult 3.2x) |
| 7 | 45 | **Valsa Evasiva** (`priscilla_7`) | 25 | 10.0s | 175px | 2x (`a.mat * 2.8 - b.mdf * 1.3`) | `dash` / 2.5s | Avanço/teleporte direcional até 175px + dano mágico (MAT) (2x) |
| 8 | 50 | **Silêncio do Palco** (`priscilla_8`) | 30 | 14.0s | 260px (raw 270) | 2x (`a.mat * 4.0 - b.mdf * 2.0`) | `silence` / 2.0s | Dano mágico (MAT) (2x) + controle/debuff `silence` por 2.0s |

---

### Régis (`regis`) — O Boticário de Dillingen

- **Arquétipo / Subclasse:** Vampiro / Alquimista & Dreno (Grupo: `witcher`)
- **Acesso / Desbloqueio:** Desbloqueável (Carta de Gwent / Troca)
- **Equipamentos Iniciais:** weapon: Lâmina Alquímica de Emiel (`wpn_init_regis`), armor: Anel de Rubi de Kaedwen (`item_silver_ring`), amulet: Alforjes de Carpeado (`mount_saddlebags`)
- **Posturas / Buffs Próprios:** Sem postura exclusiva (usa buffs padrão de combate)
- **Resistências Base:** Debuff `30%` | Crítico `25%` | Veloc. Ataque `740ms`

#### Curva de Atributos Base

| Nível | HP | Energia | ATK Físico | MAT (Mágico) | DEF Física | MDEF | Velocidade |
|---:|---:|---:|---:|---:|---:|---:|---:|
| Nv. 1 | 570 | 290 | 56 | 46 | 26 | 32 | 136 |
| Nv. 10 | 1041 | 476 | 88 | 69 | 43 | 53 | 142 |
| Nv. 25 | 1826 | 787 | 145 | 115 | 71 | 87 | 150 |
| Nv. 40 | 2612 | 1098 | 205 | 163 | 98 | 121 | 159 |
| Nv. 60 | 3658 | 1512 | 286 | 230 | 136 | 167 | 169 |

#### Habilidades (8 slots)

| Slot | Nv. | Nome | Custo | CD | Alcance / Raio Efetivo | Mult / Escala | `effect_type` / Dur. | Efeito Real no Código (`CombatSystem.js`) |
|---:|---:|---|---:|---:|---|---|---|---|
| 1 | 1 | **Frasco Corrosivo** (`regis_1`) | 0 | 1.4s | 260px (raw 300) | 1.15x (`a.mat * 1.25 + a.atk * 0.25 - b.mdf * 0.2`) | `armor_shred` / 2.0s | Efeito `armor_shred` (mult 1.15x, 2.0s) — ⚠️ DIVERGÊNCIA: descrição promete empurrão/knockback, mas skill executa sem deslocamento de alvo |
| 2 | 2 | **Névoa Vampírica** (`regis_2`) | 15 | 6.0s | 240px | 2x (`a.mat * 2.8 - b.mdf * 1.3`) | `dash` / — | Avanço/teleporte direcional até 240px + dano mágico (MAT) (2x) |
| 3 | 5 | **Elixir de Mandrágora** (`regis_3`) | 20 | 8.5s | 260px (raw 300) | 2x (`a.mat * 2.5 + 80`) | `cleanse_and_heal` / — | Efeito `cleanse_and_heal` (mult 2x) — ⚠️ DIVERGÊNCIA: descrição promete veneno, mas skill não aplica estado/effect_type poison |
| 4 | 15 | **Garras do Ancião** (`regis_4`) | 25 | 10.5s | 95px | 2x (`(a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)`) | `drain` / — | Dano híbrido (ATK+MAT) (2x) com roubo de vida (cura % do dano causado) |
| 5 | 25 | **Sopro de Morcegos** (`regis_5`) | 30 | 13.5s | 260px (raw 270) / r:175px (raw 176) | 2x (`a.mat * 4.0 - b.mdf * 2.0`) | `knockback` / — | Dano mágico (MAT) (2x) + controle/debuff `knockback` por — |
| 6 | 35 | **Frenesi de Tesham Mutna** (`regis_6`) | 45 | 23.0s | 240px / r:156px | 3.2x (`a.mat * 5.2 - b.mdf * 2.2`) | `lifesteal_party_aoe` / — | Efeito `lifesteal_party_aoe` (mult 3.2x) |
| 7 | 45 | **Bomba de Fumaça Alquímica** (`regis_7`) | 25 | 12.0s | 175px / r:114px | 2x (`a.mat * 4.0 - b.mdf * 2.0`) | `blind` / 2.5s | Dano mágico (MAT) (2x) + controle/debuff `blind` por 2.5s |
| 8 | 50 | **Transfusão Sanguínea** (`regis_8`) | 30 | 15.0s | 260px (raw 270) | 2x (`a.mat * 2.5 + 80`) | `blood_transfusion` / — | Efeito `blood_transfusion` (mult 2x) — ⚠️ DIVERGÊNCIA: descrição promete cura/regeneração, mas skill não executa heal/lifesteal |

---

### Shani (`shani`) — Cirurgiã de Oxenfurt

- **Arquétipo / Subclasse:** Médica / Cura & Purificação (Grupo: `caster`)
- **Acesso / Desbloqueio:** Desbloqueável (Carta de Gwent / Troca)
- **Equipamentos Iniciais:** weapon: Bisturi de Campo de Oxenfurt (`wpn_init_shani`), armor: Anel de Rubi de Kaedwen (`item_silver_ring`), amulet: Alforjes de Carpeado (`mount_saddlebags`)
- **Posturas / Buffs Próprios:** Sem postura exclusiva (usa buffs padrão de combate)
- **Resistências Base:** Debuff `22%` | Crítico `14%` | Veloc. Ataque `880ms`

#### Curva de Atributos Base

| Nível | HP | Energia | ATK Físico | MAT (Mágico) | DEF Física | MDEF | Velocidade |
|---:|---:|---:|---:|---:|---:|---:|---:|
| Nv. 1 | 420 | 340 | 26 | 55 | 18 | 30 | 125 |
| Nv. 10 | 767 | 559 | 41 | 83 | 30 | 49 | 130 |
| Nv. 25 | 1346 | 923 | 68 | 137 | 49 | 81 | 138 |
| Nv. 40 | 1924 | 1287 | 95 | 195 | 68 | 114 | 146 |
| Nv. 60 | 2696 | 1773 | 133 | 275 | 94 | 156 | 156 |

#### Habilidades (8 slots)

| Slot | Nv. | Nome | Custo | CD | Alcance / Raio Efetivo | Mult / Escala | `effect_type` / Dur. | Efeito Real no Código (`CombatSystem.js`) |
|---:|---:|---|---:|---:|---|---|---|---|
| 1 | 1 | **Corte Preciso** (`shani_1`) | 0 | 0.9s | 85px | 1.15x (`a.atk * 1.15 + a.mat * 0.35 - b.def * 0.2`) | `bleed` / 3.0s | Dano híbrido (ATK+MAT) (1.15x) + DoT `bleed` por 3.0s |
| 2 | 2 | **Curativo de Campo** (`shani_2`) | 15 | 5.5s | 260px (raw 300) | 2x (`a.mat * 2.5 + 80`) | `cleanse_and_heal` / — | Efeito `cleanse_and_heal` (mult 2x) |
| 3 | 5 | **Frasco de Éter** (`shani_3`) | 20 | 8.5s | 260px (raw 300) / r:175px (raw 195) | 2x (`a.mat * 2.8 - b.mdf * 1.3`) | `slow` / 3.5s | Dano mágico (MAT) (2x) + controle/debuff `slow` por 3.5s |
| 4 | 15 | **Círculo de Socorros** (`shani_4`) | 25 | 11.5s | 210px | 2x (`a.mat * 2.5 + 80`) | `heal_over_time` / 5.0s | Efeito `heal_over_time` (mult 2x, 5.0s) |
| 5 | 25 | **Toxina de Oxenfurt** (`shani_5`) | 30 | 13.5s | 210px / r:137px | 2x (`a.mat * 4.0 - b.mdf * 2.0`) | `poison_and_antiheal` / 4.0s | Efeito `poison_and_antiheal` (mult 2x, 4.0s) |
| 6 | 35 | **Milagre de Brenna** (`shani_6`) | 45 | 23.0s | 260px (raw 340) | 3.2x (`a.mat * 3.8 + 140`) | `mass_heal_immunity` / 4.0s | Efeito `mass_heal_immunity` (mult 3.2x, 4.0s) — ⚠️ DIVERGÊNCIA: descrição promete escudo/absorção, mas skill não aplica buff de escudo |
| 7 | 45 | **Salto Tático** (`shani_7`) | 25 | 10.0s | 175px | 2x (`a.atk * 2.6 - b.def * 1.2`) | `retreat_cleanse` / — | Efeito `retreat_cleanse` (mult 2x) |
| 8 | 50 | **Adrenalina Alquímica** (`shani_8`) | 30 | 14.0s | 260px (raw 270) | 2x (`a.mat * 2.5 + 80`) | `buff_atk_speed` / 5.0s | Efeito `buff_atk_speed` (mult 2x, 5.0s) |

---

### Syanna (`syanna`) — A Amaldiçoada do Sol Negro

- **Arquétipo / Subclasse:** Duelista / Veneno & Furtividade (Grupo: `witcher_ranged`)
- **Acesso / Desbloqueio:** Desbloqueável (Carta de Gwent / Troca)
- **Equipamentos Iniciais:** weapon: Estilete Sombrio de Toussaint (`wpn_init_syanna`), armor: Luvas de Caçador de Velen (`item_hunter_gloves`), amulet: Troféu de Grifo (`trophy_griffin`)
- **Posturas / Buffs Próprios:** Sem postura exclusiva (usa buffs padrão de combate)
- **Resistências Base:** Debuff `20%` | Crítico `18%` | Veloc. Ataque `630ms`

#### Curva de Atributos Base

| Nível | HP | Energia | ATK Físico | MAT (Mágico) | DEF Física | MDEF | Velocidade |
|---:|---:|---:|---:|---:|---:|---:|---:|
| Nv. 1 | 440 | 230 | 66 | 20 | 18 | 20 | 148 |
| Nv. 10 | 804 | 378 | 104 | 30 | 30 | 33 | 154 |
| Nv. 25 | 1410 | 624 | 171 | 50 | 49 | 54 | 164 |
| Nv. 40 | 2016 | 871 | 242 | 71 | 68 | 76 | 173 |
| Nv. 60 | 2824 | 1199 | 337 | 100 | 94 | 104 | 184 |

#### Habilidades (8 slots)

| Slot | Nv. | Nome | Custo | CD | Alcance / Raio Efetivo | Mult / Escala | `effect_type` / Dur. | Efeito Real no Código (`CombatSystem.js`) |
|---:|---:|---|---:|---:|---|---|---|---|
| 1 | 1 | **Facas de Arremesso** (`syanna_1`) | 0 | 1.0s | 260px (raw 300) / r:175px (raw 195) | 1.15x (`a.atk * 1.15 + a.mat * 0.35 - b.def * 0.2`) | `bleed` / 3.0s | Dano híbrido (ATK+MAT) (1.15x) + DoT `bleed` por 3.0s |
| 2 | 2 | **Salto Acrobático** (`syanna_2`) | 15 | 6.0s | 210px | 2x (`a.atk * 2.6 - b.def * 1.2`) | `dash_crit_ready` / — | Efeito `dash_crit_ready` (mult 2x) |
| 3 | 5 | **Veneno da Fita** (`syanna_3`) | 20 | 9.0s | 40px | 2x (`a.atk * 1.5 + a.mat * 1.5 + 80`) | `poison_weapon_buff` / 5.0s | Efeito `poison_weapon_buff` (mult 2x, 5.0s) |
| 4 | 15 | **Emboscada de Beauclair** (`syanna_4`) | 25 | 11.0s | 210px | 2x (`a.atk * 2.6 - b.def * 1.2`) | `root` / 1.5s | Dano físico (ATK) (2x) + controle/debuff `root` por 1.5s — ⚠️ DIVERGÊNCIA: descrição promete invisibilidade/furtividade, mas skill não ativa stealth; descrição promete avanço/teleporte, mas effect_type não movimenta o conjurador |
| 5 | 25 | **Névoa da Fábula** (`syanna_5`) | 30 | 13.0s | 40px | 2x (`a.atk * 1.5 + a.mat * 1.5 + 80`) | `stealth` / 2.0s | Furtividade/invisibilidade temporária por 2.0s |
| 6 | 35 | **Vingança do Sol Negro** (`syanna_6`) | 45 | 22.0s | 175px / r:114px | 3.2x (`a.atk * 5.0 - b.def * 2.5`) | `crit_bonus_poisoned` / — | Efeito `crit_bonus_poisoned` (mult 3.2x) — ⚠️ DIVERGÊNCIA: descrição promete sangramento (bleed), mas skill não define effect_type/state_id de sangramento |
| 7 | 45 | **Disparo de Besta Oculta** (`syanna_7`) | 25 | 11.0s | 260px (raw 340) | 2x (`a.atk * 2.5 + 40`) | `stun` / 1.0s | Dano físico (ATK) (2x) + controle/debuff `stun` por 1.0s |
| 8 | 50 | **Dança Cortante** (`syanna_8`) | 30 | 14.0s | 105px / r:90px | 2x (`a.atk * 3.5 - b.def * 1.5`) | `poison` / 4.0s | Dano físico (ATK) (2x) + DoT `poison` por 4.0s |

---

### Triss Merigold (`triss`) — A Décima Quarta da Colina

- **Arquétipo / Subclasse:** Feiticeira / Piromante AoE (Grupo: `caster`)
- **Acesso / Desbloqueio:** Inicial (desbloqueado desde o início)
- **Equipamentos Iniciais:** weapon: Cajado das Chamas de Maribor (`wpn_init_triss`), armor: Anel de Rubi de Kaedwen (`item_silver_ring`), amulet: Alforjes de Carpeado (`mount_saddlebags`)
- **Posturas / Buffs Próprios:** Sem postura exclusiva (usa buffs padrão de combate)
- **Resistências Base:** Debuff `20%` | Crítico `14%` | Veloc. Ataque `880ms`

#### Curva de Atributos Base

| Nível | HP | Energia | ATK Físico | MAT (Mágico) | DEF Física | MDEF | Velocidade |
|---:|---:|---:|---:|---:|---:|---:|---:|
| Nv. 1 | 410 | 260 | 28 | 62 | 15 | 28 | 120 |
| Nv. 10 | 813 | 429 | 55 | 95 | 34 | 47 | 126 |
| Nv. 25 | 1432 | 758 | 93 | 169 | 62 | 86 | 134 |
| Nv. 40 | 2031 | 1109 | 129 | 253 | 87 | 129 | 143 |
| Nv. 60 | 2812 | 1599 | 175 | 376 | 120 | 191 | 154 |

#### Habilidades (8 slots)

| Slot | Nv. | Nome | Custo | CD | Alcance / Raio Efetivo | Mult / Escala | `effect_type` / Dur. | Efeito Real no Código (`CombatSystem.js`) |
|---:|---:|---|---:|---:|---|---|---|---|
| 1 | 1 | **Bola de Fogo** (`triss_1`) | 0 | 1.1s | 260px (raw 380) / r:175px (raw 220) | 1.15x (`a.mat * 1.25 + a.atk * 0.25 - b.mdf * 0.2`) | `burn` / 3.0s | Dano mágico (MAT) (1.15x) + DoT `burn` por 3.0s — ⚠️ DIVERGÊNCIA: descrição promete empurrão/knockback, mas skill executa sem deslocamento de alvo |
| 2 | 2 | **Muralha de Chamas** (`triss_2`) | 15 | 6.5s | 260px (raw 300) | 2x (`a.mat * 2.8 - b.mdf * 1.3`) | `burn` / 4.0s | Dano mágico (MAT) (2x) + DoT `burn` por 4.0s |
| 3 | 5 | **Escudo de Brasas** (`triss_3`) | 20 | 9.0s | 40px | 2x (`a.mat * 2.5 + 80`) | `shield` / 4.5s | Aplica escudo absorvedor de dano (buff `shield` por 4.5s, escala com HP/MAT) |
| 4 | 15 | **Onda Incendiária** (`triss_4`) | 25 | 11.0s | 260px (raw 270) / r:175px (raw 176) | 2x (`a.mat * 2.8 - b.mdf * 1.3`) | `knockback` / — | Dano mágico (MAT) (2x) + controle/debuff `knockback` por — |
| 5 | 25 | **Explosão de Sodden** (`triss_5`) | 30 | 14.0s | 260px (raw 360) / r:175px (raw 220) | 2x (`a.mat * 4.0 - b.mdf * 2.0`) | `stun` / 1.0s | Dano mágico (MAT) (2x) + controle/debuff `stun` por 1.0s |
| 6 | 35 | **Chuva de Meteoros** (`triss_6`) | 45 | 24.0s | 260px (raw 380) / r:175px (raw 220) | 3.2x (`a.mat * 5.2 - b.mdf * 2.2`) | `burn` / 4.0s | Dano mágico (MAT) (3.2x) + DoT `burn` por 4.0s — ⚠️ DIVERGÊNCIA: descrição promete invocação/clone, mas executa apenas dano/buff sem entidade invocada |
| 7 | 45 | **Passo de Cinzas** (`triss_7`) | 25 | 11.0s | 210px | 2x (`a.mat * 4.0 - b.mdf * 2.0`) | `blink` / — | Avanço/teleporte direcional até 210px + dano mágico (MAT) (2x) |
| 8 | 50 | **Cauterizar Feridas** (`triss_8`) | 30 | 14.0s | 260px (raw 300) | 2x (`a.mat * 2.5 + 80`) | `cleanse_and_heal` / — | Efeito `cleanse_and_heal` (mult 2x) — ⚠️ DIVERGÊNCIA: descrição promete sangramento (bleed), mas skill não define effect_type/state_id de sangramento; descrição promete veneno, mas skill não aplica estado/effect_type poison |

---

### Vlodimir von Everec (`vlodimir`) — A Alma da Festa

- **Arquétipo / Subclasse:** Duelista / Espectral & Esquiva (Grupo: `witcher`)
- **Acesso / Desbloqueio:** Desbloqueável (Carta de Gwent / Troca)
- **Equipamentos Iniciais:** weapon: Espada de Aço de Novigrad (`wpn_novigrad_steel`), armor: Luvas de Caçador de Velen (`item_hunter_gloves`), amulet: Troféu de Grifo (`trophy_griffin`)
- **Posturas / Buffs Próprios:** Sem postura exclusiva (usa buffs padrão de combate)
- **Resistências Base:** Debuff `25%` | Crítico `20%` | Veloc. Ataque `850ms`

#### Curva de Atributos Base

| Nível | HP | Energia | ATK Físico | MAT (Mágico) | DEF Física | MDEF | Velocidade |
|---:|---:|---:|---:|---:|---:|---:|---:|
| Nv. 1 | 310 | 240 | 36 | 16 | 11 | 11 | 138 |
| Nv. 10 | 539 | 394 | 60 | 27 | 19 | 19 | 144 |
| Nv. 25 | 920 | 651 | 99 | 45 | 32 | 32 | 152 |
| Nv. 40 | 1301 | 909 | 139 | 63 | 44 | 44 | 161 |
| Nv. 60 | 1809 | 1251 | 192 | 88 | 62 | 62 | 172 |

#### Habilidades (8 slots)

| Slot | Nv. | Nome | Custo | CD | Alcance / Raio Efetivo | Mult / Escala | `effect_type` / Dur. | Efeito Real no Código (`CombatSystem.js`) |
|---:|---:|---|---:|---:|---|---|---|---|
| 1 | 1 | **Estocada Fantasma** (`vlodimir_1`) | 0 | 0.9s | 115px | 0.9x (`a.atk * 0.9 - b.def * 0.6`) | `pierce_crit` / — | Efeito `pierce_crit` (mult 0.9x); +0.25% chance crítica |
| 2 | 2 | **Brinde do Finado** (`vlodimir_2`) | 15 | 6.0s | 240px | 1.25x (`a.atk * 1.25 + a.mat * 0.4 - b.def * 0.7`) | `buff_atk_speed` / 5.0s | Efeito `buff_atk_speed` (mult 1.25x, 5.0s) |
| 3 | 5 | **Atravessar Corpos** (`vlodimir_3`) | 20 | 8.5s | 240px | 1.35x (`a.atk * 1.35 + a.mat * 0.45 - b.def * 0.7`) | `slow` / 2.5s | Dano híbrido (ATK+MAT) (1.35x) + controle/debuff `slow` por 2.5s |
| 4 | 15 | **Provocação Aristocrática** (`vlodimir_4`) | 25 | 11.5s | 175px / r:114px | 1.3x (`a.atk * 1.3 + a.mat * 0.4 - b.def * 0.7`) | `taunt` / 3.0s | Dano híbrido (ATK+MAT) (1.3x) + controle/debuff `taunt` por 3.0s |
| 5 | 25 | **Dança do Casamento** (`vlodimir_5`) | 30 | 13.5s | 140px / r:91px | 1.55x (`a.atk * 1.55 + a.mat * 0.55 - b.def * 0.7`) | `multi_hit` / — | Efeito `multi_hit` (mult 1.55x) |
| 6 | 35 | **Fúria dos Von Everec** (`vlodimir_6`) | 45 | 22.0s | 260px (raw 270) / r:175px (raw 176) | 1.85x (`a.atk * 1.85 + a.mat * 0.65 - b.def * 0.8`) | `fear` / 1.5s | Dano híbrido (ATK+MAT) (1.85x) + controle/debuff `fear` por 1.5s |
| 7 | 45 | **Aparar Fantasmagórico** (`vlodimir_7`) | 25 | 12.0s | 40px | 1.25x (`a.atk * 1.25 + a.mat * 0.4 - b.def * 0.7`) | `invulnerable` / 2.0s | Efeito `invulnerable` (mult 1.25x, 2.0s) |
| 8 | 50 | **Sopro do Além** (`vlodimir_8`) | 30 | 14.0s | 210px / r:137px | 1.65x (`a.atk * 1.65 + a.mat * 0.6 - b.def * 0.75`) | `weaken` / 3.0s | Efeito `weaken` (mult 1.65x, 3.0s) |

---

### Yennefer de Vengerberg (`yennefer`) — A Feiticeira do Caos

- **Arquétipo / Subclasse:** Feiticeira / Raio & Controle (Grupo: `caster`)
- **Acesso / Desbloqueio:** Inicial (desbloqueado desde o início)
- **Equipamentos Iniciais:** weapon: Foco Obsidiano de Vengerberg (`wpn_init_yennefer`), armor: Anel de Rubi de Kaedwen (`item_silver_ring`), amulet: Alforjes de Carpeado (`mount_saddlebags`)
- **Posturas / Buffs Próprios:** Sem postura exclusiva (usa buffs padrão de combate)
- **Resistências Base:** Debuff `28%` | Crítico `16%` | Veloc. Ataque `900ms`

#### Curva de Atributos Base

| Nível | HP | Energia | ATK Físico | MAT (Mágico) | DEF Física | MDEF | Velocidade |
|---:|---:|---:|---:|---:|---:|---:|---:|
| Nv. 1 | 430 | 280 | 30 | 65 | 16 | 30 | 122 |
| Nv. 10 | 851 | 442 | 58 | 96 | 36 | 48 | 128 |
| Nv. 25 | 1499 | 780 | 98 | 171 | 65 | 87 | 137 |
| Nv. 40 | 2126 | 1153 | 135 | 259 | 92 | 133 | 146 |
| Nv. 60 | 2943 | 1686 | 182 | 391 | 126 | 199 | 158 |

#### Habilidades (8 slots)

| Slot | Nv. | Nome | Custo | CD | Alcance / Raio Efetivo | Mult / Escala | `effect_type` / Dur. | Efeito Real no Código (`CombatSystem.js`) |
|---:|---:|---|---:|---:|---|---|---|---|
| 1 | 1 | **Raio de Obsidiana** (`yennefer_1`) | 0 | 1.0s | 260px (raw 380) | 1.15x (`a.mat * 1.25 + a.atk * 0.25 - b.mdf * 0.2`) | `damage` / — | Dano mágico (MAT) em alvo único (nearest, mult 1.15x) |
| 2 | 2 | **Corvo de Cristal** (`yennefer_2`) | 15 | 6.0s | 260px (raw 380) | 2x (`a.mat * 2.8 - b.mdf * 1.3`) | `blind` / 1.5s | Dano mágico (MAT) (2x) + controle/debuff `blind` por 1.5s — ⚠️ DIVERGÊNCIA: descrição promete invocação/clone, mas executa apenas dano/buff sem entidade invocada |
| 3 | 5 | **Portal de Vengerberg** (`yennefer_3`) | 20 | 9.0s | 260px (raw 300) | 2x (`a.mat * 2.8 - b.mdf * 1.3`) | `blink` / — | Avanço/teleporte direcional até 260px + dano mágico (MAT) (2x) |
| 4 | 15 | **Cúpula de Kaer Morhen** (`yennefer_4`) | 25 | 12.0s | 175px | 2x (`a.mat * 2.5 + 80`) | `shield` / 4.0s | Aplica escudo absorvedor de dano (buff `shield` por 4.0s, escala com HP/MAT) |
| 5 | 25 | **Dreno Necromântico** (`yennefer_5`) | 30 | 13.5s | 260px (raw 300) | 2x (`a.mat * 4.0 - b.mdf * 2.0`) | `drain` / 3.0s | Dano mágico (MAT) (2x) com roubo de vida (cura % do dano causado) |
| 6 | 35 | **Fúria de Aretuza** (`yennefer_6`) | 45 | 24.0s | 260px (raw 360) / r:175px (raw 220) | 3.2x (`a.mat * 5.2 - b.mdf * 2.2`) | `stun` / 2.0s | Dano mágico (MAT) (3.2x) + controle/debuff `stun` por 2.0s |
| 7 | 45 | **Onda de Repulsão** (`yennefer_7`) | 25 | 11.0s | 175px / r:114px | 2x (`a.mat * 4.0 - b.mdf * 2.0`) | `knockback` / — | Dano mágico (MAT) (2x) + controle/debuff `knockback` por — |
| 8 | 50 | **Maldição de Skjall** (`yennefer_8`) | 30 | 14.0s | 260px (raw 340) | 2x (`a.mat * 4.0 - b.mdf * 2.0`) | `magic_shred` / 5.0s | Efeito `magic_shred` (mult 2x, 5.0s) |

---

### Zoltan Chivay (`zoltan`) — Veterano de Mahakam

- **Arquétipo / Subclasse:** Guerreiro / Tanque & Taunt (Grupo: `tank`)
- **Acesso / Desbloqueio:** Desbloqueável (Carta de Gwent / Troca)
- **Equipamentos Iniciais:** weapon: Machado de Batalha de Mahakam (`wpn_init_zoltan`), armor: Amuleto de Safira Antiga (`item_wolf_amulet`), amulet: Troféu de Wyvern (`trophy_wyvern`)
- **Posturas / Buffs Próprios:** Sem postura exclusiva (usa buffs padrão de combate)
- **Resistências Base:** Debuff `34%` | Crítico `28%` | Veloc. Ataque `880ms`

#### Curva de Atributos Base

| Nível | HP | Energia | ATK Físico | MAT (Mágico) | DEF Física | MDEF | Velocidade |
|---:|---:|---:|---:|---:|---:|---:|---:|
| Nv. 1 | 580 | 180 | 58 | 20 | 30 | 18 | 115 |
| Nv. 10 | 1015 | 317 | 94 | 44 | 50 | 39 | 120 |
| Nv. 25 | 1861 | 527 | 165 | 74 | 91 | 69 | 128 |
| Nv. 40 | 2765 | 730 | 240 | 102 | 137 | 97 | 135 |
| Nv. 60 | 4025 | 995 | 345 | 137 | 203 | 133 | 144 |

#### Habilidades (8 slots)

| Slot | Nv. | Nome | Custo | CD | Alcance / Raio Efetivo | Mult / Escala | `effect_type` / Dur. | Efeito Real no Código (`CombatSystem.js`) |
|---:|---:|---|---:|---:|---|---|---|---|
| 1 | 1 | **Machadada Anã** (`zoltan_1`) | 0 | 1.1s | 95px / r:90px | 1.15x (`a.atk * 1.15 + a.mat * 0.35 - b.def * 0.2`) | `damage` / — | Dano híbrido (ATK+MAT) em área (raio 90px, mult 1.15x) |
| 2 | 2 | **Grito de Mahakam** (`zoltan_2`) | 15 | 6.0s | 210px / r:137px | 2x (`a.atk * 2.6 - b.def * 1.2`) | `taunt` / 4.0s | Dano físico (ATK) (2x) + controle/debuff `taunt` por 4.0s |
| 3 | 5 | **Quebra-Escudos** (`zoltan_3`) | 20 | 8.5s | 85px | 2x (`a.atk * 2.6 - b.def * 1.2`) | `armor_shred` / 4.5s | Efeito `armor_shred` (mult 2x, 4.5s) |
| 4 | 15 | **Investida do Barril** (`zoltan_4`) | 25 | 11.5s | 240px | 2x (`a.atk * 2.6 - b.def * 1.2`) | `stun` / 1.5s | Dano físico (ATK) (2x) + controle/debuff `stun` por 1.5s — ⚠️ DIVERGÊNCIA: descrição promete avanço/teleporte, mas effect_type não movimenta o conjurador |
| 5 | 25 | **Giro de Aço de Mahakam** (`zoltan_5`) | 30 | 13.5s | 120px / r:90px | 2x (`a.atk * 3.5 - b.def * 1.5`) | `bleed` / 3.5s | Dano físico (ATK) (2x) + DoT `bleed` por 3.5s |
| 6 | 35 | **Fúria da Companhia Livre** (`zoltan_6`) | 45 | 23.0s | 210px / r:137px | 3.2x (`a.atk * 5.0 - b.def * 2.5`) | `knockback_and_party_def` / 6.0s | Efeito `knockback_and_party_def` (mult 3.2x, 6.0s) |
| 7 | 45 | **Cerveja Anã** (`zoltan_7`) | 25 | 12.0s | 40px | 2x (`a.atk * 1.5 + a.mat * 1.5 + 80`) | `heal_and_cc_immune` / 4.0s | Efeito `heal_and_cc_immune` (mult 2x, 4.0s) |
| 8 | 50 | **Arremesso de Machado** (`zoltan_8`) | 30 | 14.0s | 260px (raw 270) | 2x (`a.atk * 3.5 - b.def * 1.5`) | `slow` / 3.0s | Dano físico (ATK) (2x) + controle/debuff `slow` por 3.0s — ⚠️ DIVERGÊNCIA: descrição promete empurrão/knockback, mas skill executa sem deslocamento de alvo |

---

