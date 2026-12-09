# Auditoria Real de Integridade das 184 Skills (Ícone, Animação e Fórmula)

## Seção 1 — Placar Geral & Lista de Falhas

- **Skills Aprovadas:** 178/184 OK
- **Skills Reprovadas:** 6/184
- **Ícones Faltando:** 0
- **Animações Inválidas/Quebradas:** 0
- **Fórmulas com Erro/Dano Zero Inesperado:** 2
- **Status Inválidos / Sem SVG:** 5

- **`ciri_4`** (Cirilla (Ciri), Slot 4 — *Fuga Entre Mundos*): Fórmula/Dano(0/0) | StatusInválido(invulnerable)
- **`filippa_5`** (Filippa Eilhart, Slot 5 — *Conjurar Coruja Arcana*): StatusInválido(summon_ally)
- **`keira_6`** (Keira Metz, Slot 6 — *Elixir Alquímico*): StatusInválido(heal)
- **`keira_7`** (Keira Metz, Slot 7 — *Conjurar Aparição Aliada*): StatusInválido(summon_ally)
- **`olgierd_7`** (Olgierd von Everec, Slot 7 — *Coração de Pedra*): StatusInválido(damage_reduction)
- **`shani_4`** (Shani, Slot 4 — *Recuo de Triagem*): Fórmula/Dano(0/0)

## Seção 2 — Tabela Completa por Herói (23 Heróis × 8 Slots)

### Cerys an Craite (`cerys`) — Guerreira
Base: HP `540` • ATK `62` • MATK `24` • DEF `34` • Speed `130`

| Slot | ID | Nome | Modo/Alvos | Ícone | Animação | Fórmula + Dano Nv.1/Nv.30 | Status | Geral |
|---:|---|---|---|---|---|---|---|---|
| 1 | `cerys_1` | Talho de Kaer Trolde | `single` (1) | OK | OK (anim_60FPS_FA01_01_Slash) | `(a.atk * 1.0) - (b.def * 0.4)` → 42 / 158 | - | [OK] |
| 2 | `cerys_2` | Pancada de Escudo | `nearest` (1) | OK | OK (anim_60FPS_FA01_03_Punch) | `(a.atk * 1.3 + a.def * 0.5) - (b.def * 0.5)` → 66 / 246 | slow | [OK] |
| 3 | `cerys_3` | Brado do Clã an Craite | `aoe_self` (4) | OK | OK (anim_Howl) | `(a.atk * 1.1) - (b.def * 0.4)` → 47 / 175 | taunt | [OK] |
| 4 | `cerys_4` | Parede de Escudos | `aoe_self` (4) | OK | OK (anim_60FPS_FA01_08_Shield) | `(hp_base * 0.12) + (a.def * 1.8)` → 100 / 326 | shield | [OK] |
| 5 | `cerys_5` | Investida de Ard Skellig | `line` (3) | OK | OK (anim_60FPS_FA01_02_Thrust) | `(a.atk * 1.8) - (b.def * 0.6)` → 78 / 287 | stun | [OK] |
| 6 | `cerys_6` | Postura da Rainha | `self` (1) | OK | OK (anim_60FPS_FA01_09_Barrier) | `0` → 0 / 0 | reflect | [OK] |
| 7 | `cerys_7` | Quebra-Elmo | `nearest` (1) | OK | OK (anim_SlashSpecial1) | `(a.atk * 2.4) - (b.def * 0.5)` → 110 / 388 | def_down | [OK] |
| 8 | `cerys_8` | Fúria dos Mares do Norte | `aoe_self` (5) | OK | OK (anim_Wind4) | `(a.atk * 3.2 + a.def * 1.2) - (b.def * 0.8)` → 170 / 611 | slow | [OK] |

### Cirilla (Ciri) (`ciri`) — Assassina
Base: HP `530` • ATK `60` • MATK `34` • DEF `21` • Speed `148`

| Slot | ID | Nome | Modo/Alvos | Ícone | Animação | Fórmula + Dano Nv.1/Nv.30 | Status | Geral |
|---:|---|---|---|---|---|---|---|---|
| 1 | `ciri_1` | Golpe da Andorinha | `single` (1) | OK | OK (anim_60FPS_FA01_01_Slash) | `(a.atk * 0.85 + a.mat * 0.35) - (b.def * 0.35)` → 48 / 177 | - | [OK] |
| 2 | `ciri_2` | Piscar (Blink) | `line` (3) | OK | OK (anim_SlashPhoton) | `(a.atk * 1.2 + a.mat * 0.8) - (b.def * 0.4)` → 80 / 289 | - | [OK] |
| 3 | `ciri_3` | Corte de Sangue Ancestral | `nearest` (1) | OK | OK (anim_SlashSpecial2) | `(a.atk * 1.6 + a.mat * 0.6) - (b.def * 0.5)` → 91 / 329 | bleed | [OK] |
| 4 | `ciri_4` | Fuga Entre Mundos | `self` (1) | OK | OK (anim_60FPS_FA01_06_Shimmer) | `0` → 0 / 0 | invulnerable [INVÁLIDO] | [FALHA] |
| 5 | `ciri_5` | Ruptura de Lara Dorren | `aoe_self` (4) | OK | OK (anim_Light3) | `(a.mat * 2.1 + a.atk * 0.8) - (b.mdf * 0.6)` → 103 / 378 | knockback | [OK] |
| 6 | `ciri_6` | Foco de Kaer Morhen | `self` (1) | OK | OK (anim_60FPS_FA01_04_Buff) | `0` → 0 / 0 | crit_chance_up | [OK] |
| 7 | `ciri_7` | Grito da Fonte | `aoe_self` (4) | OK | OK (anim_Sonic) | `(a.mat * 2.2) - (b.mdf * 0.5)` → 68 / 259 | stun | [OK] |
| 8 | `ciri_8` | Senhora do Tempo e Espaço | `area_target` (5) | OK | OK (anim_SlashSpecial3) | `5 * ((a.atk * 0.7 + a.mat * 0.7) - (b.def * 0.2))` → 278 / 988 | crit_chance_up | [OK] |

### Dandelion (Jaskier) (`dandelion`) — Bardo
Base: HP `490` • ATK `38` • MATK `44` • DEF `18` • Speed `138`

| Slot | ID | Nome | Modo/Alvos | Ícone | Animação | Fórmula + Dano Nv.1/Nv.30 | Status | Geral |
|---:|---|---|---|---|---|---|---|---|
| 1 | `dandelion_1` | Acorde Desafinado | `single` (1) | OK | OK (anim_song) | `(a.mat * 1.0) - (b.mdf * 0.35)` → 29 / 116 | - | [OK] |
| 2 | `dandelion_2` | Trova do Lobo Branco | `aoe_self` (4) | OK | OK (anim_60FPS_FA01_04_Buff) | `0` → 0 / 0 | atk_speed_up | [OK] |
| 3 | `dandelion_3` | Sátira de Oxenfurt | `nearest` (1) | OK | OK (anim_60FPS_FA01_05_Debuff) | `(a.mat * 1.4) - (b.mdf * 0.4)` → 42 / 164 | def_down | [OK] |
| 4 | `dandelion_4` | Retirada Estratégica | `line` (3) | OK | OK (anim_Wind1) | `(a.mat * 1.1) - (b.mdf * 0.4)` → 31 / 127 | slow | [OK] |
| 5 | `dandelion_5` | Crescendo do Camaleão | `area_target` (4) | OK | OK (anim_Sonic) | `(a.mat * 2.2) - (b.mdf * 0.6)` → 66 / 258 | knockback | [OK] |
| 6 | `dandelion_6` | Canção da Taverna | `aoe_self` (4) | OK | OK (anim_60FPS_FA01_07_Cure) | `(a.mat * 0.45) + 25` → 41 / 80 | mp_regen | [OK] |
| 7 | `dandelion_7` | Punhal na Manga | `nearest` (1) | OK | OK (anim_60FPS_FA01_02_Thrust) | `(a.atk * 1.8 + a.mat * 0.8) - (b.def * 0.4)` → 110 / 388 | crit_chance_up | [OK] |
| 8 | `dandelion_8` | Balada Imortal | `aoe_self` (5) | OK | OK (anim_Recovery4) | `(a.mat * 3.0) - (b.mdf * 0.7)` → 92 / 353 | - | [OK] |

### Dettlaff van der Eretein (`dettlaff`) — Vampiro
Base: HP `520` • ATK `60` • MATK `44` • DEF `20` • Speed `134`

| Slot | ID | Nome | Modo/Alvos | Ícone | Animação | Fórmula + Dano Nv.1/Nv.30 | Status | Geral |
|---:|---|---|---|---|---|---|---|---|
| 1 | `dettlaff_1` | Garras Carmesim | `single` (1) | OK | OK (anim_Claw) | `(a.atk * 0.95) - (b.def * 0.35)` → 41 / 151 | bleed | [OK] |
| 2 | `dettlaff_2` | Passo de Névoa | `line` (3) | OK | OK (anim_Mist) | `(a.atk * 1.5) - (b.def * 0.5)` → 65 / 239 | - | [OK] |
| 3 | `dettlaff_3` | Nuvem de Morcegos | `area_target` (4) | OK | OK (anim_Darkness2) | `(a.atk * 1.1 + a.mat * 1.1) - (b.mdf * 0.5)` → 85 / 308 | mark | [OK] |
| 4 | `dettlaff_4` | Prisão de Sangue | `area_target` (4) | OK | OK (anim_Darkness3) | `(a.mat * 1.8) - (b.mdf * 0.5)` → 54 / 211 | root | [OK] |
| 5 | `dettlaff_5` | Mergulho da Besta | `aoe_self` (4) | OK | OK (anim_ClawSpecial1) | `(a.atk * 2.4) - (b.def * 0.6)` → 108 / 386 | knockback | [OK] |
| 6 | `dettlaff_6` | Sede do Ancião | `nearest` (1) | OK | OK (anim_Absorb) | `(a.atk * 2.2) - (b.def * 0.5)` → 100 / 355 | - | [OK] |
| 7 | `dettlaff_7` | Uivo de Beauclair | `aoe_self` (4) | OK | OK (anim_Howl) | `(a.mat * 1.8 + a.atk * 0.8) - (b.mdf * 0.5)` → 94 / 343 | fear | [OK] |
| 8 | `dettlaff_8` | Forma Bestial de Beauclair | `self` (1) | OK | OK (anim_ClawSpecial2) | `(a.atk * 3.8) - (b.def * 0.8)` → 174 / 615 | transform | [OK] |

### Sigismund Dijkstra (`dijkstra`) — Estrategista
Base: HP `480` • ATK `44` • MATK `24` • DEF `25` • Speed `102`

| Slot | ID | Nome | Modo/Alvos | Ícone | Animação | Fórmula + Dano Nv.1/Nv.30 | Status | Geral |
|---:|---|---|---|---|---|---|---|---|
| 1 | `dijkstra_1` | Golpe de Bengala | `single` (1) | OK | OK (anim_Stick) | `(a.atk * 1.05) - (b.def * 0.4)` → 45 / 166 | slow | [OK] |
| 2 | `dijkstra_2` | Marca da Inteligência | `nearest` (1) | OK | OK (anim_StateDown1) | `(a.atk * 1.2) - (b.def * 0.3)` → 54 / 193 | vulnerability | [OK] |
| 3 | `dijkstra_3` | Pó Cegante de Novigrad | `line` (3) | OK | OK (anim_StateDark) | `(a.atk * 1.3) - (b.def * 0.4)` → 57 / 208 | blind | [OK] |
| 4 | `dijkstra_4` | Suborno Tático | `nearest` (1) | OK | OK (anim_60FPS_FA01_05_Debuff) | `(a.atk * 1.4) - (b.def * 0.4)` → 62 / 224 | stun | [OK] |
| 5 | `dijkstra_5` | Armadilha da Casa de Banhos | `area_target` (4) | OK | OK (anim_HitSpecial1) | `(a.atk * 2.2) - (b.def * 0.6)` → 98 / 353 | bleed | [OK] |
| 6 | `dijkstra_6` | Concentração Tática | `self` (1) | OK | OK (anim_Mist) | `0` → 0 / 0 | fury | [OK] |
| 7 | `dijkstra_7` | Pacto de Guarda-Costas | `ally` (1) | OK | OK (anim_60FPS_FA01_02_Thrust) | `(a.atk * 2.5) - (b.def * 0.5)` → 115 / 405 | shield | [OK] |
| 8 | `dijkstra_8` | Xeque-Mate Redaniano | `area_target` (5) | OK | OK (anim_Special1) | `(a.atk * 3.6) - (b.def * 0.7)` → 166 / 584 | def_down | [OK] |

### Eskel (`eskel`) — Bruxo
Base: HP `680` • ATK `52` • MATK `30` • DEF `32` • Speed `120`

| Slot | ID | Nome | Modo/Alvos | Ícone | Animação | Fórmula + Dano Nv.1/Nv.30 | Status | Geral |
|---:|---|---|---|---|---|---|---|---|
| 1 | `eskel_1` | Corte do Lobo | `single` (1) | OK | OK (anim_60FPS_FA01_01_Slash) | `(a.atk * 1.0) - (b.def * 0.4)` → 42 / 158 | - | [OK] |
| 2 | `eskel_2` | Sinal Igni: Fagulha | `line` (3) | OK | OK (anim_Fire2) | `(a.mat * 1.5 + a.atk * 0.4) - (b.mdf * 0.5)` → 64 / 240 | burn | [OK] |
| 3 | `eskel_3` | Sinal Aard: Empurrão | `line` (3) | OK | OK (anim_Wind2) | `(a.mat * 1.6) - (b.mdf * 0.5)` → 47 / 186 | knockback | [OK] |
| 4 | `eskel_4` | Sinal Quen: Égide | `self` (1) | OK | OK (anim_60FPS_FA01_08_Shield) | `(a.mat * 1.6) + (hp_base * 0.10)` → 106 / 347 | shield | [OK] |
| 5 | `eskel_5` | Sinal Yrden: Armadilha | `aoe_self` (4) | OK | OK (anim_Magic2) | `(a.mat * 1.8) - (b.mdf * 0.5)` → 54 / 211 | slow | [OK] |
| 6 | `eskel_6` | Decocção de Troll | `self` (1) | OK | OK (anim_Recovery2) | `(hp_base * 0.03) + (a.mat * 0.3)` → 26 / 82 | regen | [OK] |
| 7 | `eskel_7` | Aparar de Mestre | `self` (1) | OK | OK (anim_SlashSpecial1) | `(a.atk * 2.2) - (b.def * 0.4)` → 102 / 357 | parry | [OK] |
| 8 | `eskel_8` | Sinal Axii: Domínio da Batalha | `aoe_self` (5) | OK | OK (anim_StateParalys) | `(a.mat * 2.5 + a.def * 1.0) - (b.mdf * 0.6)` → 99 / 374 | taunt | [OK] |

### Filippa Eilhart (`filippa`) — Feiticeira
Base: HP `470` • ATK `22` • MATK `70` • DEF `14` • Speed `126`

| Slot | ID | Nome | Modo/Alvos | Ícone | Animação | Fórmula + Dano Nv.1/Nv.30 | Status | Geral |
|---:|---|---|---|---|---|---|---|---|
| 1 | `filippa_1` | Centelha de Megascópio | `single` (1) | OK | OK (anim_Magic1) | `(a.mat * 1.05) - (b.mdf * 0.35)` → 30 / 122 | - | [OK] |
| 2 | `filippa_2` | Chama de Montecalvo | `nearest` (1) | OK | OK (anim_Fire1) | `(a.mat * 1.55) - (b.mdf * 0.5)` → 45 / 180 | burn | [OK] |
| 3 | `filippa_3` | Prisão de Cristal | `nearest` (1) | OK | OK (anim_Ice2) | `(a.mat * 1.6) - (b.mdf * 0.5)` → 47 / 186 | root | [OK] |
| 4 | `filippa_4` | Forma de Coruja | `line` (3) | OK | OK (anim_Wind2) | `(a.mat * 1.3) - (b.mdf * 0.4)` → 38 / 151 | - | [OK] |
| 5 | `filippa_5` | Conjurar Coruja Arcana | `self` (1) | OK | OK (anim_arcane) | `(a.mat * 2.2) - (b.mdf * 0.6)` → 66 / 258 | summon_ally [INVÁLIDO] | [FALHA] |
| 6 | `filippa_6` | Proteção de Rubi | `self` (1) | OK | OK (anim_60FPS_FA01_08_Shield) | `(a.mat * 1.8) + (hp_base * 0.08)` → 103 / 341 | evasion_up | [OK] |
| 7 | `filippa_7` | Rasante Cegante | `nearest` (1) | OK | OK (anim_Flash) | `(a.mat * 2.4) - (b.mdf * 0.5)` → 75 / 284 | blind | [OK] |
| 8 | `filippa_8` | Ira da Loja das Feiticeiras | `area_target` (5) | OK | OK (anim_Explosion2) | `(a.mat * 3.8) - (b.mdf * 0.8)` → 119 / 449 | silence | [OK] |

### Fringilla Vigo (`fringilla`) — Feiticeira
Base: HP `435` • ATK `22` • MATK `68` • DEF `16` • Speed `126`

| Slot | ID | Nome | Modo/Alvos | Ícone | Animação | Fórmula + Dano Nv.1/Nv.30 | Status | Geral |
|---:|---|---|---|---|---|---|---|---|
| 1 | `fringilla_1` | Dardo Ilusório | `single` (1) | OK | OK (anim_Light1) | `(a.mat * 1.0) - (b.mdf * 0.35)` → 29 / 116 | - | [OK] |
| 2 | `fringilla_2` | Chama Negra de Nilfgaard | `nearest` (1) | OK | OK (anim_Darkness1) | `(a.mat * 1.5) - (b.mdf * 0.5)` → 44 / 174 | burn | [OK] |
| 3 | `fringilla_3` | Miragem de Stygga | `nearest` (1) | OK | OK (anim_StateChaos) | `(a.mat * 1.4) - (b.mdf * 0.4)` → 42 / 164 | blind | [OK] |
| 4 | `fringilla_4` | Véu da Ilusionista | `self` (1) | OK | OK (anim_60FPS_FA01_06_Shimmer) | `0` → 0 / 0 | invisibility | [OK] |
| 5 | `fringilla_5` | Estilhaços de Toussaint | `area_target` (4) | OK | OK (anim_Light2) | `(a.mat * 2.1) - (b.mdf * 0.6)` → 63 / 245 | atk_down | [OK] |
| 6 | `fringilla_6` | Amuleto de Fringilla | `aoe_self` (4) | OK | OK (anim_60FPS_FA01_09_Barrier) | `(a.mat * 1.5) + 90` → 143 / 273 | shield | [OK] |
| 7 | `fringilla_7` | Distorção Espacial | `line` (3) | OK | OK (anim_Magic2) | `(a.mat * 2.3) - (b.mdf * 0.5)` → 72 / 272 | - | [OK] |
| 8 | `fringilla_8` | Labirinto de Espelhos | `area_target` (5) | OK | OK (anim_Light4) | `4 * ((a.mat * 0.95) - (b.mdf * 0.2))` → 119 / 449 | slow | [OK] |

### Geralt de Rívia (`geralt`) — Bruxo
Base: HP `560` • ATK `54` • MATK `40` • DEF `26` • Speed `128`

| Slot | ID | Nome | Modo/Alvos | Ícone | Animação | Fórmula + Dano Nv.1/Nv.30 | Status | Geral |
|---:|---|---|---|---|---|---|---|---|
| 1 | `geralt_1` | Corte do Lobo Branco | `single` (1) | OK | OK (anim_60FPS_FA01_01_Slash) | `(a.atk * 0.95 + a.mat * 0.25) - (b.def * 0.35)` → 49 / 181 | - | [OK] |
| 2 | `geralt_2` | Sinal Igni: Jato de Fogo | `line` (3) | OK | OK (anim_Fire1) | `(a.mat * 1.3 + a.atk * 0.5) - (b.mdf * 0.45)` → 62 / 234 | burn | [OK] |
| 3 | `geralt_3` | Sinal Aard: Rajada | `line` (3) | OK | OK (anim_Wind3) | `(a.mat * 1.4 + a.atk * 0.4) - (b.mdf * 0.45)` → 61 / 229 | knockback | [OK] |
| 4 | `geralt_4` | Sinal Quen: Escudo Explosivo | `self` (1) | OK | OK (anim_60FPS_FA01_08_Shield) | `(a.mat * 1.4) + (a.atk * 0.6) + 70` → 149 / 340 | shield | [OK] |
| 5 | `geralt_5` | Sinal Yrden: Círculo Arcano | `area_target` (4) | OK | OK (anim_SlashSpecial1) | `3 * ((a.atk * 0.75) - (b.def * 0.25))` → 98 / 359 | root | [OK] |
| 6 | `geralt_6` | Andorinha e Trovoada | `self` (1) | OK | OK (anim_Recovery1) | `(hp_base * 0.025) + (a.mat * 0.35)` → 25 / 81 | atk_up | [OK] |
| 7 | `geralt_7` | Sinal Axii: Subjugação Mental | `nearest` (1) | OK | OK (anim_StateParalys) | `(a.mat * 1.8 + a.atk * 0.6) - (b.mdf * 0.5)` → 84 / 310 | stun | [OK] |
| 8 | `geralt_8` | Dilacerar (Rend) | `nearest` (1) | OK | OK (anim_SlashSpecial3) | `(a.atk * 3.4 + a.mat * 0.8) - (b.def * 0.5)` → 188 / 652 | crit_chance_up | [OK] |

### Hjalmar an Craite (`hjalmar`) — Guerreiro
Base: HP `440` • ATK `78` • MATK `18` • DEF `11` • Speed `124`

| Slot | ID | Nome | Modo/Alvos | Ícone | Animação | Fórmula + Dano Nv.1/Nv.30 | Status | Geral |
|---:|---|---|---|---|---|---|---|---|
| 1 | `hjalmar_1` | Talho de Undvik | `single` (1) | OK | OK (anim_60FPS_FA01_01_Slash) | `(a.atk * 1.05) - (b.def * 0.4)` → 45 / 166 | - | [OK] |
| 2 | `hjalmar_2` | Quebra-Crânio | `nearest` (1) | OK | OK (anim_Hit2) | `(a.atk * 1.65) - (b.def * 0.5)` → 73 / 264 | bleed | [OK] |
| 3 | `hjalmar_3` | Arremesso de Machadinha | `nearest` (1) | OK | OK (anim_60FPS_FA01_02_Thrust) | `(a.atk * 1.45) - (b.def * 0.45)` → 64 / 232 | taunt | [OK] |
| 4 | `hjalmar_4` | Salto de Undvik | `line` (3) | OK | OK (anim_Earth2) | `(a.atk * 1.8) - (b.def * 0.55)` → 79 / 288 | slow | [OK] |
| 5 | `hjalmar_5` | Ciclone de Aço | `aoe_self` (4) | OK | OK (anim_SlashSpecial2) | `(a.atk * 2.3) - (b.def * 0.6)` → 103 / 370 | cc_immune | [OK] |
| 6 | `hjalmar_6` | Sangue de Skellige | `self` (1) | OK | OK (anim_StateUp1) | `0` → 0 / 0 | lifesteal | [OK] |
| 7 | `hjalmar_7` | Ímpeto Temerário | `nearest` (1) | OK | OK (anim_HitSpecial2) | `(a.atk * 2.4) - (b.def * 0.5)` → 110 / 388 | fury | [OK] |
| 8 | `hjalmar_8` | Matador de Gigantes | `nearest` (1) | OK | OK (anim_Earth4) | `(a.atk * 3.5) + (b.hp_base * 0.12) - (b.def * 0.7)` → 401 / 807 | - | [OK] |

### Keira Metz (`keira`) — Feiticeira
Base: HP `500` • ATK `26` • MATK `48` • DEF `20` • Speed `124`

| Slot | ID | Nome | Modo/Alvos | Ícone | Animação | Fórmula + Dano Nv.1/Nv.30 | Status | Geral |
|---:|---|---|---|---|---|---|---|---|
| 1 | `keira_1` | Centelha de Velen | `single` (1) | OK | OK (anim_Thunder1) | `(a.mat * 1.0) - (b.mdf * 0.35)` → 29 / 116 | - | [OK] |
| 2 | `keira_2` | Descarga Arcana | `area_target` (4) | OK | OK (anim_Thunder2) | `(a.mat * 1.55) - (b.mdf * 0.5)` → 45 / 180 | - | [OK] |
| 3 | `keira_3` | Luz da Lâmpada Mágica | `area_target` (4) | OK | OK (anim_Light3) | `(a.mat * 1.4) - (b.mdf * 0.4)` → 42 / 164 | revealed | [OK] |
| 4 | `keira_4` | Esfera de Proteção | `aoe_self` (4) | OK | OK (anim_60FPS_FA01_09_Barrier) | `(a.mat * 1.7) + 100` → 160 / 307 | shield | [OK] |
| 5 | `keira_5` | Onda de Repulsão Arcana | `aoe_self` (4) | OK | OK (anim_Thunder3) | `(a.mat * 2.2) - (b.mdf * 0.6)` → 66 / 258 | knockback | [OK] |
| 6 | `keira_6` | Elixir Alquímico | `aoe_self` (4) | OK | OK (anim_Cure2) | `(a.mat * 1.9) + 110` → 177 / 342 | heal [INVÁLIDO] | [FALHA] |
| 7 | `keira_7` | Conjurar Aparição Aliada | `self` (1) | OK | OK (anim_60FPS_FA01_06_Shimmer) | `(a.mat * 2.0) - (b.mdf * 0.5)` → 61 / 235 | summon_ally [INVÁLIDO] | [FALHA] |
| 8 | `keira_8` | Tempestade da Torre dos Ratos | `area_target` (5) | OK | OK (anim_Thunder5) | `(a.mat * 3.7) - (b.mdf * 0.8)` → 115 / 437 | stun | [OK] |

### Lambert (`lambert`) — Bruxo
Base: HP `475` • ATK `59` • MATK `30` • DEF `16` • Speed `130`

| Slot | ID | Nome | Modo/Alvos | Ícone | Animação | Fórmula + Dano Nv.1/Nv.30 | Status | Geral |
|---:|---|---|---|---|---|---|---|---|
| 1 | `lambert_1` | Disparo de Besta | `single` (1) | OK | OK (anim_Gun1) | `(a.atk * 0.95) - (b.def * 0.35)` → 41 / 151 | bleed | [OK] |
| 2 | `lambert_2` | Bomba Metralha | `area_target` (4) | OK | OK (anim_Explosion1) | `(a.atk * 1.1 + a.mat * 0.7) - (b.def * 0.45)` → 71 / 259 | burn | [OK] |
| 3 | `lambert_3` | Sinal Aard: Recuo Tático | `line` (3) | OK | OK (anim_Wind2) | `(a.mat * 1.4 + a.atk * 0.4) - (b.mdf * 0.45)` → 61 / 229 | knockback | [OK] |
| 4 | `lambert_4` | Sinal Quen: Guarda Cínica | `self` (1) | OK | OK (anim_60FPS_FA01_08_Shield) | `(a.atk * 1.0) + (a.mat * 1.0) + 70` → 155 / 358 | accuracy_up | [OK] |
| 5 | `lambert_5` | Sinal Yrden: Armadilha | `area_target` (4) | OK | OK (anim_Magic1) | `(a.mat * 1.6 + a.atk * 0.5) - (b.mdf * 0.5)` → 72 / 269 | root | [OK] |
| 6 | `lambert_6` | Sinal Axii & Óleo de Enforcado | `nearest` (1) | OK | OK (anim_StatePoison) | `(a.atk * 1.8) - (b.def * 0.5)` → 80 / 289 | poison | [OK] |
| 7 | `lambert_7` | Sinal Igni: Estopim | `area_target` (4) | OK | OK (anim_Fire3) | `(a.mat * 2.0 + a.atk * 0.6) - (b.mdf * 0.5)` → 91 / 335 | - | [OK] |
| 8 | `lambert_8` | Bomba Vento do Norte | `area_target` (5) | OK | OK (anim_Ice4) | `(a.atk * 2.0 + a.mat * 1.8) - (b.mdf * 0.7)` → 150 / 539 | freeze | [OK] |

### Letho de Gulet (`letho`) — Bruxo
Base: HP `680` • ATK `58` • MATK `30` • DEF `40` • Speed `106`

| Slot | ID | Nome | Modo/Alvos | Ícone | Animação | Fórmula + Dano Nv.1/Nv.30 | Status | Geral |
|---:|---|---|---|---|---|---|---|---|
| 1 | `letho_1` | Corte da Víbora | `single` (1) | OK | OK (anim_60FPS_FA01_01_Slash) | `(a.atk * 0.95) - (b.def * 0.35)` → 41 / 151 | poison | [OK] |
| 2 | `letho_2` | Sinal Yrden: Sombra da Víbora | `area_target` (4) | OK | OK (anim_StatePoison) | `(a.atk * 1.6) - (b.def * 0.5)` → 70 / 256 | root | [OK] |
| 3 | `letho_3` | Sinal Aard: Onda Sísmica | `aoe_self` (4) | OK | OK (anim_Earth1) | `(a.mat * 1.3 + a.atk * 0.5) - (b.def * 0.45)` → 62 / 233 | knockback | [OK] |
| 4 | `letho_4` | Sinal Quen: Couraça de Obsidiana | `self` (1) | OK | OK (anim_60FPS_FA01_09_Barrier) | `(a.atk * 1.2) + (a.mat * 1.0) + 90` → 185 / 411 | cc_immune | [OK] |
| 5 | `letho_5` | Sinal Igni: Fogo de Nilfgaard | `line` (3) | OK | OK (anim_Fire2) | `(a.mat * 1.5 + a.atk * 0.7) - (b.mdf * 0.5)` → 79 / 290 | def_down | [OK] |
| 6 | `letho_6` | Elixir da Víbora | `self` (1) | OK | OK (anim_Recovery2) | `(hp_base * 0.10) + (a.mat * 0.8)` → 78 / 249 | cleanse | [OK] |
| 7 | `letho_7` | Sinal Axii: Domínio do Regicida | `nearest` (1) | OK | OK (anim_Curse) | `(a.mat * 1.5 + a.atk * 0.5) - (b.mdf * 0.4)` → 70 / 259 | stun | [OK] |
| 8 | `letho_8` | Execução do Regicida | `nearest` (1) | OK | OK (anim_SlashSpecial3) | `(a.atk * 3.8) - (b.def * 0.6)` → 178 / 619 | - | [OK] |

### Morkvarg (`morkvarg`) — Predador
Base: HP `465` • ATK `44` • MATK `22` • DEF `16` • Speed `118`

| Slot | ID | Nome | Modo/Alvos | Ícone | Animação | Fórmula + Dano Nv.1/Nv.30 | Status | Geral |
|---:|---|---|---|---|---|---|---|---|
| 1 | `morkvarg_1` | Garra de Hindarsfjall | `single` (1) | OK | OK (anim_Claw) | `(a.atk * 1.0) - (b.def * 0.35)` → 43 / 159 | bleed | [OK] |
| 2 | `morkvarg_2` | Mordida Voraz | `nearest` (1) | OK | OK (anim_Absorb) | `(a.atk * 1.65) - (b.def * 0.5)` → 73 / 264 | - | [OK] |
| 3 | `morkvarg_3` | Uivo do Jardim de Freya | `aoe_self` (4) | OK | OK (anim_Howl) | `(a.mat * 1.2 + a.atk * 0.4) - (b.mdf * 0.4)` → 55 / 206 | mark | [OK] |
| 4 | `morkvarg_4` | Salto Predatório | `line` (3) | OK | OK (anim_Hit1) | `(a.atk * 1.7) - (b.def * 0.5)` → 75 / 272 | stun | [OK] |
| 5 | `morkvarg_5` | Dilaceração Selvagem | `aoe_self` (4) | OK | OK (anim_ClawSpecial1) | `(a.atk * 2.2) - (b.def * 0.6)` → 98 / 353 | bleed | [OK] |
| 6 | `morkvarg_6` | Faro de Sangue | `self` (1) | OK | OK (anim_StateUp2) | `0` → 0 / 0 | speed_up | [OK] |
| 7 | `morkvarg_7` | Frenesi Amaldiçoado | `nearest` (1) | OK | OK (anim_ClawPhoton) | `(a.atk * 2.4) - (b.def * 0.5)` → 110 / 388 | bleed | [OK] |
| 8 | `morkvarg_8` | Transformação: Lobisomem | `self` (1) | OK | OK (anim_Darkness4) | `(a.atk * 2.5 + a.mat * 1.0) - (b.def * 0.6)` → 148 / 525 | transform | [OK] |

### Olgierd von Everec (`olgierd`) — Espadachim
Base: HP `580` • ATK `58` • MATK `46` • DEF `28` • Speed `132`

| Slot | ID | Nome | Modo/Alvos | Ícone | Animação | Fórmula + Dano Nv.1/Nv.30 | Status | Geral |
|---:|---|---|---|---|---|---|---|---|
| 1 | `olgierd_1` | Corte de Sabre Redaniano | `single` (1) | OK | OK (anim_60FPS_FA01_01_Slash) | `(a.atk * 1.0) - (b.def * 0.35)` → 43 / 159 | - | [OK] |
| 2 | `olgierd_2` | Estocada da Companhia Livre | `nearest` (1) | OK | OK (anim_60FPS_FA01_02_Thrust) | `(a.atk * 1.65) - (b.def * 0.45)` → 74 / 265 | def_down | [OK] |
| 3 | `olgierd_3` | Corte Etéreo de Iris | `line` (3) | OK | OK (anim_StateDown2) | `(a.atk * 1.3) - (b.def * 0.4)` → 57 / 208 | bleed | [OK] |
| 4 | `olgierd_4` | Passo de Fumaça | `line` (3) | OK | OK (anim_Mist) | `(a.atk * 1.2 + a.mat * 0.8) - (b.def * 0.45)` → 79 / 288 | - | [OK] |
| 5 | `olgierd_5` | Valso das Lâminas | `aoe_self` (4) | OK | OK (anim_SlashSpecial1) | `3 * ((a.atk * 0.8) - (b.def * 0.25))` → 105 / 383 | - | [OK] |
| 6 | `olgierd_6` | Aparar Imortal | `self` (1) | OK | OK (anim_60FPS_FA01_08_Shield) | `0` → 0 / 0 | parry | [OK] |
| 7 | `olgierd_7` | Coração de Pedra | `self` (1) | OK | OK (anim_Earth3) | `0` → 0 / 0 | damage_reduction [INVÁLIDO] | [FALHA] |
| 8 | `olgierd_8` | Fúria da Iris | `line` (5) | OK | OK (anim_SlashFire) | `(a.atk * 3.0 + a.mat * 1.4) - (b.def * 0.4)` → 191 / 661 | crit_chance_up | [OK] |

### Priscilla (`priscilla`) — Bardo
Base: HP `595` • ATK `26` • MATK `36` • DEF `18` • Speed `118`

| Slot | ID | Nome | Modo/Alvos | Ícone | Animação | Fórmula + Dano Nv.1/Nv.30 | Status | Geral |
|---:|---|---|---|---|---|---|---|---|
| 1 | `priscilla_1` | Nota Cristalina | `single` (1) | OK | OK (anim_song) | `(a.mat * 1.0) - (b.mdf * 0.35)` → 29 / 116 | - | [OK] |
| 2 | `priscilla_2` | A Tempestade do Lobo | `aoe_self` (4) | OK | OK (anim_Recovery1) | `(a.mat * 0.45) + 30` → 46 / 85 | regen | [OK] |
| 3 | `priscilla_3` | Acorde Dissonante | `area_target` (4) | OK | OK (anim_Sonic) | `(a.mat * 1.6) - (b.mdf * 0.5)` → 47 / 186 | slow | [OK] |
| 4 | `priscilla_4` | Valsa do Palco | `line` (3) | OK | OK (anim_Wind1) | `(a.mat * 1.4) + 75` → 124 / 246 | shield | [OK] |
| 5 | `priscilla_5` | Eco Melancólico | `area_target` (4) | OK | OK (anim_Holy2) | `(a.mat * 2.0) - (b.mdf * 0.5)` → 61 / 235 | - | [OK] |
| 6 | `priscilla_6` | Harmonia de Novigrad | `aoe_self` (4) | OK | OK (anim_60FPS_FA01_04_Buff) | `0` → 0 / 0 | def_up | [OK] |
| 7 | `priscilla_7` | Silêncio do Teatro | `nearest` (1) | OK | OK (anim_StateSilent) | `(a.mat * 2.1) - (b.mdf * 0.5)` → 65 / 247 | silence | [OK] |
| 8 | `priscilla_8` | Serenata Eterna | `aoe_self` (5) | OK | OK (anim_Cure4) | `(a.mat * 3.2) + 180` → 292 / 570 | cleanse | [OK] |

### Régis (`regis`) — Vampiro
Base: HP `510` • ATK `56` • MATK `52` • DEF `22` • Speed `142`

| Slot | ID | Nome | Modo/Alvos | Ícone | Animação | Fórmula + Dano Nv.1/Nv.30 | Status | Geral |
|---:|---|---|---|---|---|---|---|---|
| 1 | `regis_1` | Frasco Corrosivo | `single` (1) | OK | OK (anim_HitFire) | `(a.mat * 1.0) - (b.mdf * 0.35)` → 29 / 116 | def_down | [OK] |
| 2 | `regis_2` | Garras do Ancião | `nearest` (1) | OK | OK (anim_Claw) | `(a.mat * 1.1 + a.atk * 0.7) - (b.mdf * 0.45)` → 65 / 242 | - | [OK] |
| 3 | `regis_3` | Fumaça Alquímica | `area_target` (4) | OK | OK (anim_Mist) | `(a.mat * 1.5) - (b.mdf * 0.45)` → 44 / 175 | blind | [OK] |
| 4 | `regis_4` | Forma Etérea | `line` (3) | OK | OK (anim_Darkness1) | `(a.mat * 1.4) - (b.mdf * 0.45)` → 41 / 163 | - | [OK] |
| 5 | `regis_5` | Revoada de Morcegos | `area_target` (4) | OK | OK (anim_Darkness2) | `(a.mat * 2.2) - (b.mdf * 0.6)` → 66 / 258 | knockback | [OK] |
| 6 | `regis_6` | Destilado de Mandrágora | `nearest` (1) | OK | OK (anim_Cure2) | `(a.mat * 1.8) + 100` → 163 / 320 | cleanse | [OK] |
| 7 | `regis_7` | Transfusão Sanguínea | `nearest` (1) | OK | OK (anim_Absorb) | `(a.mat * 2.0) - (b.mdf * 0.5)` → 61 / 235 | mark | [OK] |
| 8 | `regis_8` | Frenesi de Tesham Mutna | `aoe_self` (5) | OK | OK (anim_Darkness5) | `(a.mat * 3.1) - (b.mdf * 0.7)` → 96 / 366 | lifesteal | [OK] |

### Shani (`shani`) — Médica
Base: HP `590` • ATK `24` • MATK `38` • DEF `19` • Speed `118`

| Slot | ID | Nome | Modo/Alvos | Ícone | Animação | Fórmula + Dano Nv.1/Nv.30 | Status | Geral |
|---:|---|---|---|---|---|---|---|---|
| 1 | `shani_1` | Corte de Bisturi | `single` (1) | OK | OK (anim_60FPS_FA01_02_Thrust) | `(a.atk * 0.9 + a.mat * 0.2) - (b.def * 0.35)` → 45 / 167 | bleed | [OK] |
| 2 | `shani_2` | Curativo de Campo | `nearest` (1) | OK | OK (anim_Cure1) | `(a.mat * 1.6) + 90` → 146 / 285 | cleanse | [OK] |
| 3 | `shani_3` | Frasco de Éter | `area_target` (4) | OK | OK (anim_StateSleep) | `(a.mat * 1.5) - (b.mdf * 0.45)` → 44 / 175 | slow | [OK] |
| 4 | `shani_4` | Recuo de Triagem | `line` (3) | OK | OK (anim_Wind1) | `0` → 0 / 0 | cleanse | [FALHA] |
| 5 | `shani_5` | Toxina de Oxenfurt | `area_target` (4) | OK | OK (anim_StatePoison) | `(a.mat * 2.1) - (b.mdf * 0.6)` → 63 / 245 | poison | [OK] |
| 6 | `shani_6` | Tenda de Socorros | `aoe_self` (4) | OK | OK (anim_Recovery3) | `(a.mat * 0.5) + 35` → 53 / 96 | regen | [OK] |
| 7 | `shani_7` | Adrenalina Cirúrgica | `nearest` (1) | OK | OK (anim_60FPS_FA01_04_Buff) | `(a.mat * 1.5) + 80` → 133 / 263 | atk_speed_up | [OK] |
| 8 | `shani_8` | Milagre de Brenna | `aoe_self` (5) | OK | OK (anim_Holy4) | `(a.mat * 3.4) + 200` → 319 / 615 | cc_immune | [OK] |

### Syanna (`syanna`) — Duelista
Base: HP `515` • ATK `52` • MATK `38` • DEF `22` • Speed `128`

| Slot | ID | Nome | Modo/Alvos | Ícone | Animação | Fórmula + Dano Nv.1/Nv.30 | Status | Geral |
|---:|---|---|---|---|---|---|---|---|
| 1 | `syanna_1` | Punhal de Beauclair | `single` (1) | OK | OK (anim_60FPS_FA01_01_Slash) | `(a.atk * 0.95) - (b.def * 0.35)` → 41 / 151 | bleed | [OK] |
| 2 | `syanna_2` | Lâmina Envenenada | `nearest` (1) | OK | OK (anim_StatePoison) | `(a.atk * 1.6) - (b.def * 0.45)` → 71 / 257 | poison | [OK] |
| 3 | `syanna_3` | Virote Oculto | `nearest` (1) | OK | OK (anim_Gun2) | `(a.atk * 1.5) - (b.def * 0.45)` → 66 / 240 | root | [OK] |
| 4 | `syanna_4` | Névoa das Mil Fábulas | `self` (1) | OK | OK (anim_Mist) | `0` → 0 / 0 | invisibility | [OK] |
| 5 | `syanna_5` | Chuva de Adagas | `aoe_self` (4) | OK | OK (anim_SlashSpecial2) | `(a.atk * 2.2) - (b.def * 0.6)` → 98 / 353 | bleed | [OK] |
| 6 | `syanna_6` | Fita Encantada | `self` (1) | OK | OK (anim_60FPS_FA01_06_Shimmer) | `(a.atk * 1.1) + 70` → 125 / 253 | mp_regen | [OK] |
| 7 | `syanna_7` | Golpe Traiçoeiro | `line` (3) | OK | OK (anim_60FPS_FA01_02_Thrust) | `(a.atk * 2.3) - (b.def * 0.5)` → 105 / 372 | crit_dmg_up | [OK] |
| 8 | `syanna_8` | Vingança do Sol Negro | `area_target` (5) | OK | OK (anim_Darkness3) | `(a.atk * 3.6) - (b.def * 0.7)` → 166 / 584 | poison | [OK] |

### Triss Merigold (`triss`) — Feiticeira
Base: HP `600` • ATK `28` • MATK `50` • DEF `30` • Speed `122`

| Slot | ID | Nome | Modo/Alvos | Ícone | Animação | Fórmula + Dano Nv.1/Nv.30 | Status | Geral |
|---:|---|---|---|---|---|---|---|---|
| 1 | `triss_1` | Centelha Ígnea | `single` (1) | OK | OK (anim_Fire1) | `(a.mat * 1.05) - (b.mdf * 0.35)` → 30 / 122 | - | [OK] |
| 2 | `triss_2` | Labareda de Teméria | `nearest` (1) | OK | OK (anim_Fire2) | `(a.mat * 1.6) - (b.mdf * 0.5)` → 47 / 186 | burn | [OK] |
| 3 | `triss_3` | Onda Incendiária | `line` (3) | OK | OK (anim_Fire3) | `(a.mat * 1.55) - (b.mdf * 0.45)` → 46 / 181 | knockback | [OK] |
| 4 | `triss_4` | Escudo de Brasas | `self` (1) | OK | OK (anim_60FPS_FA01_08_Shield) | `(a.mat * 1.7) + 85` → 145 / 292 | shield | [OK] |
| 5 | `triss_5` | Explosão de Sodden | `area_target` (4) | OK | OK (anim_Explosion1) | `(a.mat * 2.3) - (b.mdf * 0.6)` → 70 / 270 | stun | [OK] |
| 6 | `triss_6` | Cauterização Arcana | `nearest` (1) | OK | OK (anim_Cure3) | `(a.mat * 1.75) + 95` → 156 / 309 | cleanse | [OK] |
| 7 | `triss_7` | Passo de Cinzas | `line` (3) | OK | OK (anim_HitFire) | `(a.mat * 2.1) - (b.mdf * 0.5)` → 65 / 247 | - | [OK] |
| 8 | `triss_8` | Granizo de Merigold | `area_target` (5) | OK | OK (anim_Meteor) | `(a.mat * 3.9) - (b.mdf * 0.8)` → 122 / 461 | burn | [OK] |

### Vlodimir von Everec (`vlodimir`) — Duelista
Base: HP `485` • ATK `44` • MATK `34` • DEF `20` • Speed `124`

| Slot | ID | Nome | Modo/Alvos | Ícone | Animação | Fórmula + Dano Nv.1/Nv.30 | Status | Geral |
|---:|---|---|---|---|---|---|---|---|
| 1 | `vlodimir_1` | Estocada Espectral | `single` (1) | OK | OK (anim_60FPS_FA01_02_Thrust) | `(a.atk * 0.85 + a.mat * 0.4) - (b.def * 0.35)` → 50 / 183 | - | [OK] |
| 2 | `vlodimir_2` | Atravessar Corpos | `line` (3) | OK | OK (anim_SlashPhoton) | `(a.atk * 1.1 + a.mat * 0.7) - (b.mdf * 0.45)` → 71 / 260 | - | [OK] |
| 3 | `vlodimir_3` | Galanteio Provocador | `aoe_self` (4) | OK | OK (anim_StateDown1) | `(a.mat * 1.3 + a.atk * 0.4) - (b.mdf * 0.4)` → 58 / 218 | taunt | [OK] |
| 4 | `vlodimir_4` | Forma Espectral | `self` (1) | OK | OK (anim_60FPS_FA01_06_Shimmer) | `0` → 0 / 0 | invisibility | [OK] |
| 5 | `vlodimir_5` | Dança das Bodas | `aoe_self` (4) | OK | OK (anim_SlashSpecial1) | `3 * ((a.atk * 0.65 + a.mat * 0.4) - (b.def * 0.25))` → 125 / 455 | - | [OK] |
| 6 | `vlodimir_6` | Brinde do Finado | `aoe_self` (4) | OK | OK (anim_60FPS_FA01_04_Buff) | `0` → 0 / 0 | atk_speed_up | [OK] |
| 7 | `vlodimir_7` | Sopro do Além | `area_target` (4) | OK | OK (anim_Ice3) | `(a.mat * 2.1) - (b.mdf * 0.5)` → 65 / 247 | weakness | [OK] |
| 8 | `vlodimir_8` | Assombração dos Von Everec | `aoe_self` (5) | OK | OK (anim_StateDeath) | `(a.atk * 2.2 + a.mat * 2.0) - (b.mdf * 0.7)` → 167 / 597 | fear | [OK] |

### Yennefer de Vengerberg (`yennefer`) — Feiticeira
Base: HP `460` • ATK `24` • MATK `66` • DEF `16` • Speed `136`

| Slot | ID | Nome | Modo/Alvos | Ícone | Animação | Fórmula + Dano Nv.1/Nv.30 | Status | Geral |
|---:|---|---|---|---|---|---|---|---|
| 1 | `yennefer_1` | Raio de Obsidiana | `single` (1) | OK | OK (anim_Thunder1) | `(a.mat * 1.05) - (b.mdf * 0.35)` → 30 / 122 | - | [OK] |
| 2 | `yennefer_2` | Corvo de Obsidiana | `nearest` (1) | OK | OK (anim_Darkness2) | `(a.mat * 1.65) - (b.mdf * 0.5)` → 49 / 192 | blind | [OK] |
| 3 | `yennefer_3` | Maldição de Vengerberg | `nearest` (1) | OK | OK (anim_Curse) | `(a.mat * 1.45) - (b.mdf * 0.4)` → 44 / 170 | dispel | [OK] |
| 4 | `yennefer_4` | Portal de Aretuza | `line` (3) | OK | OK (anim_Magic2) | `(a.mat * 1.4) - (b.mdf * 0.45)` → 41 / 163 | - | [OK] |
| 5 | `yennefer_5` | Onda Telecinética | `aoe_self` (4) | OK | OK (anim_Wind3) | `(a.mat * 2.2) - (b.mdf * 0.6)` → 66 / 258 | knockback | [OK] |
| 6 | `yennefer_6` | Cúpula Arcana | `aoe_self` (4) | OK | OK (anim_60FPS_FA01_09_Barrier) | `(a.mat * 1.65) + 95` → 153 / 296 | crit_dmg_up | [OK] |
| 7 | `yennefer_7` | Rito Necromântico | `nearest` (1) | OK | OK (anim_Absorb) | `(a.mat * 2.3) - (b.mdf * 0.5)` → 72 / 272 | - | [OK] |
| 8 | `yennefer_8` | Fúria da Estrela de Obsidiana | `area_target` (5) | OK | OK (anim_lightning) | `(a.mat * 3.9) - (b.mdf * 0.8)` → 122 / 461 | stun | [OK] |

### Zoltan Chivay (`zoltan`) — Guerreiro
Base: HP `450` • ATK `64` • MATK `18` • DEF `24` • Speed `108`

| Slot | ID | Nome | Modo/Alvos | Ícone | Animação | Fórmula + Dano Nv.1/Nv.30 | Status | Geral |
|---:|---|---|---|---|---|---|---|---|
| 1 | `zoltan_1` | Machadada de Mahakam | `single` (1) | OK | OK (anim_60FPS_FA01_01_Slash) | `(a.atk * 1.05) - (b.def * 0.4)` → 45 / 166 | - | [OK] |
| 2 | `zoltan_2` | Quebra-Escudos | `nearest` (1) | OK | OK (anim_Hit2) | `(a.atk * 1.65) - (b.def * 0.45)` → 74 / 265 | def_down | [OK] |
| 3 | `zoltan_3` | Brado de Mahakam | `aoe_self` (4) | OK | OK (anim_Howl) | `(a.atk * 1.25) - (b.def * 0.4)` → 55 / 200 | taunt | [OK] |
| 4 | `zoltan_4` | Investida Anã | `line` (3) | OK | OK (anim_60FPS_FA01_03_Punch) | `(a.atk * 1.7) - (b.def * 0.5)` → 75 / 272 | stun | [OK] |
| 5 | `zoltan_5` | Giro da Sihil | `aoe_self` (4) | OK | OK (anim_SlashSpecial1) | `(a.atk * 2.25) - (b.def * 0.6)` → 101 / 362 | bleed | [OK] |
| 6 | `zoltan_6` | Aguardente de Mahakam | `self` (1) | OK | OK (anim_Recovery2) | `(hp_base * 0.14) + (a.def * 1.2)` → 96 / 308 | dwarf_frenzy | [OK] |
| 7 | `zoltan_7` | Arremesso de Machadinha | `nearest` (1) | OK | OK (anim_60FPS_FA01_02_Thrust) | `(a.atk * 2.1) - (b.def * 0.5)` → 95 / 339 | slow | [OK] |
| 8 | `zoltan_8` | Linha de Frente da Companhia Livre | `aoe_self` (5) | OK | OK (anim_Earth4) | `(a.atk * 3.0 + a.def * 1.0) - (b.def * 0.7)` → 158 / 564 | knockback | [OK] |
