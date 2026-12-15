# Auditoria Completa de Heróis (Lv 1 ao Lv 150) — The Witcher MMO 2D

## 1. Fórmulas Globais de Progressão e Equipamentos +10
- **Curva Base por Nível (RPG Maker MV/MZ):** `stat(L) = val1 + (val99 - val1) * ((L - 1) / 98)^gamma`.
- **NOTA TÉCNICA CRÍTICA DO MOTOR (`rpgMakerCurves.js`):** Atualmente `rpgMakerStatForLevel` aplica `Math.min(99, level)`, travando o ganho natural no Lv 99. Na tabela abaixo, os valores de **Lv 100 a 150** mostram a **curva projetada contínua** `((L - 1) / 98)^gamma` para análise de expansão acima do Lv 99.
- **Fórmula de Refino (+0 a +10 em `Player.js`):** `upgMult = 1 + upgrade_level * 0.12` (em `+10`: **2,20x** os atributos base de HP/Energia/ATK/MATK/DEF/MDEF do item). Exceção: `Dirgon En Gowdie` usa `0.05` por nível (**1,50x** em `+10`).
- **Set Padrão +10 (Físico):** `Machado de Undvik +10`, `Dirgon En Gowdie +10`, `Botas de Tesham Mutna +10`, `Amuleto de Dagon +10` -> Bônus total: `+1466 HP, +216 ATK, +27 MATK, +120 DEF, +94 MDEF, +46% CritDmg`.
- **Set Padrão +10 (Mágico/Sinais):** `Manopla das Moira +10`, `Gibão da Zerrikânia +10`, `Botas de Tesham Mutna +10`, `Amuleto das Moiras +10` -> Bônus total: `+792 HP, +594 EN, +220 MATK, +114 DEF, +128 MDEF, +18% CritDmg`.

## 2. Heróis Jogáveis (23 Classes)

### Cerys an Craite (`cerys`) — A Rainha de Skellige
- **Papel/Arquétipo:** `Guerreira` / `Escudo & Contra-Ataque` | **Foco:** Físico | **Vel. Ataque Base:** `720ms` | **Crit Base:** `16%` (`172%`) | **Esquiva Base:** `17%`
- **Descrição:** Combate tático com escudo, aparar e investidas atordoantes. Bloqueia golpes pesados e devolve dano preciso.
- **Curvas (Lv 1 -> Lv 99):** hp(540->6260, g=1) | energy(200->1780, g=1) | physAtk(62->508, g=1.02) | magicAtk(24->208, g=1) | physDef(34->316, g=1) | magicDef(20->200, g=1) | speed(130->188, g=0.95)
- **Habilidades:**
  - Slot 1 **Talho de Kaer Trolde** (`cerys_1`): fórmula `(a.atk * 1.0) - (b.def * 0.4)` | Custo `0%` | CD `1000ms` | Alcance `65px` | Alvo `single` | Efeito `damage` (0ms) | VFX `pvfx:melee/quickdraw-slash`
  - Slot 2 **Pancada de Escudo** (`cerys_2`): fórmula `(a.atk * 1.3 + a.def * 0.5) - (b.def * 0.5)` | Custo `18%` | CD `5000ms` | Alcance `65px` | Alvo `nearest` | Efeito `slow` (3000ms) | VFX `pvfx:melee/shield-bash`
  - Slot 3 **Brado do Clã an Craite** (`cerys_3`): fórmula `(a.atk * 1.1) - (b.def * 0.4)` | Custo `25%` | CD `10000ms` | Alcance `0px` | Alvo `aoe_self` | Efeito `taunt` (3000ms) | VFX `pvfx:telegraphs/boss-roar-wave`
  - Slot 4 **Parede de Escudos** (`cerys_4`): fórmula `(hp_base * 0.12) + (a.def * 1.8)` | Custo `32%` | CD `12000ms` | Alcance `0px` | Alvo `aoe_self` | Efeito `shield` (5000ms) | VFX `pvfx:holy/shield-bubble`
  - Slot 5 **Investida de Ard Skellig** (`cerys_5`): fórmula `(a.atk * 1.8) - (b.def * 0.6)` | Custo `40%` | CD `14000ms` | Alcance `160px` | Alvo `line` | Efeito `dash_stun` (1500ms) | VFX `pvfx:movement/air-dash-burst`
  - Slot 6 **Postura da Rainha** (`cerys_6`): fórmula `0` | Custo `45%` | CD `18000ms` | Alcance `0px` | Alvo `self` | Efeito `reflect` (5000ms) | VFX `pvfx:impacts/block-guard`
  - Slot 7 **Quebra-Elmo** (`cerys_7`): fórmula `(a.atk * 2.4) - (b.def * 0.5)` | Custo `52%` | CD `20000ms` | Alcance `65px` | Alvo `nearest` | Efeito `armor_shred` (5000ms) | VFX `pvfx:ui/guard-break`
  - Slot 8 **Fúria dos Mares do Norte** (`cerys_8`): fórmula `(a.atk * 2.6 + a.def * 1.4)` | Custo `75%` | CD `40000ms` | Alcance `85px` | Alvo `nearest` | Efeito `damage` (3000ms) | VFX `pvfx:impacts/ground-slam`

| Lv | Natural (HP / EN / ATK / MATK / DEF / MDEF / Crit / Esq / Spd / DPS) | Full Equip +10 (HP / ATK / MATK / DEF / MDEF / Crit / Spd / DPS) |
| :-: | :--- | :--- |
| **1** | 540 / 200 / 62 / 24 / 34 / 20 / 16% / 17% / 130 / **96** | 2006 / 278 / 51 / 154 / 114 / 16% / 126 / **459** |
| **10** | 1065 / 345 / 101 / 41 / 60 / 37 / 17% / 19% / 136 / **158** | 2531 / 317 / 68 / 180 / 131 / 17% / 132 / **531** |
| **20** | 1649 / 506 / 146 / 60 / 89 / 55 / 19% / 20% / 142 / **233** | 3115 / 362 / 87 / 209 / 149 / 19% / 138 / **622** |
| **30** | 2233 / 668 / 191 / 78 / 117 / 73 / 20% / 22% / 148 / **309** | 3699 / 407 / 105 / 237 / 167 / 20% / 144 / **711** |
| **40** | 2816 / 829 / 236 / 97 / 146 / 92 / 22% / 24% / 154 / **390** | 4282 / 452 / 124 / 266 / 186 / 22% / 150 / **810** |
| **50** | 3400 / 990 / 282 / 116 / 175 / 110 / 23% / 26% / 160 / **473** | 4866 / 498 / 143 / 295 / 204 / 23% / 156 / **908** |
| **60** | 3984 / 1151 / 328 / 135 / 204 / 128 / 24% / 27% / 166 / **558** | 5450 / 544 / 162 / 324 / 222 / 24% / 162 / **1009** |
| **70** | 4567 / 1312 / 374 / 154 / 233 / 147 / 26% / 29% / 172 / **650** | 6033 / 590 / 181 / 353 / 241 / 26% / 168 / **1124** |
| **80** | 5151 / 1474 / 420 / 172 / 261 / 165 / 27% / 31% / 177 / **742** | 6617 / 636 / 199 / 381 / 259 / 27% / 173 / **1234** |
| **90** | 5735 / 1635 / 466 / 191 / 290 / 183 / 29% / 32% / 183 / **844** | 7201 / 682 / 218 / 410 / 277 / 29% / 179 / **1362** |
| **95** | 6027 / 1716 / 489 / 200 / 304 / 193 / 29% / 33% / 186 / **890** | 7493 / 705 / 227 / 424 / 287 / 29% / 182 / **1414** |
| **100*** | 6318 / 1796 / 513 / 210 / 319 / 202 / 30% / 34% / 189 / **943** | 7784 / 729 / 237 / 439 / 296 / 30% / 185 / **1480** |
| **115*** | 7194 / 2038 / 582 / 238 / 362 / 229 / 32% / 37% / 197 / **1103** | 8660 / 798 / 265 / 482 / 323 / 32% / 193 / **1676** |
| **125*** | 7778 / 2199 / 629 / 257 / 391 / 248 / 34% / 39% / 203 / **1224** | 9244 / 845 / 284 / 511 / 342 / 34% / 199 / **1828** |
| **135*** | 8361 / 2360 / 676 / 276 / 420 / 266 / 35% / 40% / 208 / **1337** | 9827 / 892 / 303 / 540 / 360 / 35% / 204 / **1963** |
| **150*** | 9237 / 2602 / 746 / 304 / 463 / 294 / 37% / 43% / 216 / **1523** | 10703 / 962 / 331 / 583 / 388 / 37% / 212 / **2191** |

### Cirilla (Ciri) (`ciri`) — A Senhora do Espaço e Tempo
- **Papel/Arquétipo:** `Assassina` / `Mobilidade & Crítico` | **Foco:** Físico | **Vel. Ataque Base:** `600ms` | **Crit Base:** `23%` (`182%`) | **Esquiva Base:** `22%`
- **Descrição:** Teleportes dimensionais e combos velozes com altíssima taxa crítica. Entra e sai do combate executando alvos frágeis.
- **Curvas (Lv 1 -> Lv 99):** hp(530->4770, g=1) | energy(210->1850, g=1) | physAtk(60->618, g=1.02) | magicAtk(34->369, g=1.05) | physDef(21->210, g=1) | magicDef(20->200, g=1) | speed(148->215, g=0.95)
- **Habilidades:**
  - Slot 1 **Golpe da Andorinha** (`ciri_1`): fórmula `(a.atk * 0.85 + a.mat * 0.35) - (b.def * 0.35)` | Custo `0%` | CD `800ms` | Alcance `65px` | Alvo `single` | Efeito `damage` (0ms) | VFX `pvfx:melee/quickdraw-slash`
  - Slot 2 **Piscar (Blink)** (`ciri_2`): fórmula `(a.atk * 1.2 + a.mat * 0.8) - (b.def * 0.4)` | Custo `18%` | CD `5000ms` | Alcance `160px` | Alvo `line` | Efeito `blink` (0ms) | VFX `pvfx:arcane/blink-dash`
  - Slot 3 **Corte de Sangue Ancestral** (`ciri_3`): fórmula `(a.atk * 1.6 + a.mat * 0.6) - (b.def * 0.5)` | Custo `25%` | CD `8000ms` | Alcance `65px` | Alvo `nearest` | Efeito `bleed` (5000ms) | VFX `pvfx:shadow/blood-slash`
  - Slot 4 **Passos Espelhados** (`ciri_4`): fórmula `3 * ((a.atk * 0.65 + a.mat * 0.55) - (b.def * 0.25))` | Custo `32%` | CD `14000ms` | Alcance `200px` | Alvo `area_target` | Efeito `evasion_up` (5000ms) | VFX `pvfx:arcane/blink-out`
  - Slot 5 **Ruptura de Lara Dorren** (`ciri_5`): fórmula `(a.mat * 2.1 + a.atk * 0.8) - (b.mdf * 0.6)` | Custo `40%` | CD `14000ms` | Alcance `0px` | Alvo `aoe_self` | Efeito `knockback` (600ms) | VFX `pvfx:explosions/arcane-burst`
  - Slot 6 **Foco de Kaer Morhen** (`ciri_6`): fórmula `0` | Custo `45%` | CD `18000ms` | Alcance `0px` | Alvo `self` | Efeito `buff_crit_cd` (6000ms) | VFX `pvfx:status/power-up-aura`
  - Slot 7 **Grito da Fonte** (`ciri_7`): fórmula `(a.mat * 2.2) - (b.mdf * 0.5)` | Custo `52%` | CD `22000ms` | Alcance `0px` | Alvo `aoe_self` | Efeito `stun` (2000ms) | VFX `pvfx:wind/sonic-boom`
  - Slot 8 **Senhora do Tempo e Espaço** (`ciri_8`): fórmula `5 * ((a.atk * 0.75 + a.mat * 0.75) - (b.def * 0.2))` | Custo `75%` | CD `40000ms` | Alcance `200px` | Alvo `area_target` | Efeito `multi_blink_crit` (20000ms) | VFX `pvfx:arcane/time-stop`

| Lv | Natural (HP / EN / ATK / MATK / DEF / MDEF / Crit / Esq / Spd / DPS) | Full Equip +10 (HP / ATK / MATK / DEF / MDEF / Crit / Spd / DPS) |
| :-: | :--- | :--- |
| **1** | 530 / 210 / 60 / 34 / 21 / 20 / 23% / 22% / 148 / **119** | 1996 / 276 / 61 / 141 / 114 / 23% / 144 / **595** |
| **10** | 919 / 361 / 109 / 61 / 38 / 37 / 25% / 24% / 155 / **221** | 2385 / 325 / 88 / 158 / 131 / 25% / 151 / **720** |
| **20** | 1352 / 528 / 165 / 94 / 58 / 55 / 27% / 26% / 162 / **342** | 2818 / 381 / 121 / 178 / 149 / 27% / 158 / **868** |
| **30** | 1785 / 695 / 221 / 127 / 77 / 73 / 29% / 28% / 169 / **469** | 3251 / 437 / 154 / 197 / 167 / 29% / 165 / **1024** |
| **40** | 2217 / 863 / 278 / 161 / 96 / 92 / 31% / 30% / 176 / **604** | 3683 / 494 / 188 / 216 / 186 / 31% / 172 / **1191** |
| **50** | 2650 / 1030 / 335 / 196 / 116 / 110 / 33% / 32% / 183 / **746** | 4116 / 551 / 223 / 236 / 204 / 33% / 179 / **1367** |
| **60** | 3083 / 1197 / 393 / 231 / 135 / 128 / 34% / 34% / 189 / **891** | 4549 / 609 / 258 / 255 / 222 / 34% / 185 / **1540** |
| **70** | 3515 / 1365 / 450 / 266 / 154 / 147 / 36% / 36% / 196 / **1047** | 4981 / 666 / 293 / 274 / 241 / 36% / 192 / **1733** |
| **80** | 3948 / 1532 / 508 / 301 / 173 / 165 / 38% / 38% / 203 / **1213** | 5414 / 724 / 328 / 293 / 259 / 38% / 199 / **1940** |
| **90** | 4381 / 1699 / 566 / 337 / 193 / 183 / 40% / 40% / 209 / **1389** | 5847 / 782 / 364 / 313 / 277 / 40% / 205 / **2158** |
| **95** | 4597 / 1783 / 595 / 355 / 202 / 193 / 41% / 41% / 212 / **1480** | 6063 / 811 / 382 / 322 / 287 / 41% / 208 / **2272** |
| **100*** | 4813 / 1867 / 624 / 373 / 212 / 202 / 42% / 42% / 216 / **1573** | 6279 / 840 / 400 / 332 / 296 / 42% / 212 / **2388** |
| **115*** | 5462 / 2118 / 711 / 427 / 241 / 229 / 45% / 45% / 225 / **1873** | 6928 / 927 / 454 / 361 / 323 / 45% / 221 / **2762** |
| **125*** | 5895 / 2285 / 769 / 463 / 260 / 248 / 47% / 47% / 232 / **2083** | 7361 / 985 / 490 / 380 / 342 / 47% / 228 / **3023** |
| **135*** | 6328 / 2452 / 828 / 499 / 279 / 266 / 49% / 49% / 238 / **2306** | 7794 / 1044 / 526 / 399 / 360 / 49% / 234 / **3300** |
| **150*** | 6977 / 2703 / 916 / 554 / 308 / 294 / 52% / 52% / 248 / **2662** | 8443 / 1132 / 581 / 428 / 388 / 52% / 244 / **3741** |

### Dandelion (Jaskier) (`dandelion`) — O Mestre Trovador
- **Papel/Arquétipo:** `Bardo` / `Buffs & Suporte` | **Foco:** Mágico / Sinais | **Vel. Ataque Base:** `780ms` | **Crit Base:** `14%` (`155%`) | **Esquiva Base:** `17%`
- **Descrição:** Inspira aliados com baladas que ampliam ataque, velocidade e crítico. Mantém a party fortalecida enquanto desorienta inimigos.
- **Curvas (Lv 1 -> Lv 99):** hp(490->5110, g=1) | energy(240->2150, g=1) | physAtk(38->438, g=1) | magicAtk(44->544, g=1) | physDef(18->180, g=1) | magicDef(31->300, g=1) | speed(138->198, g=0.95)
- **Habilidades:**
  - Slot 1 **Acorde Desafinado** (`dandelion_1`): fórmula `(a.mat * 1.0) - (b.mdf * 0.35)` | Custo `0%` | CD `1100ms` | Alcance `200px` | Alvo `single` | Efeito `damage` (0ms) | VFX `pvfx:emotes/music-notes`
  - Slot 2 **Trova do Lobo Branco** (`dandelion_2`): fórmula `0` | Custo `18%` | CD `6000ms` | Alcance `0px` | Alvo `aoe_self` | Efeito `buff_atk_speed` (6000ms) | VFX `pvfx:status/haste`
  - Slot 3 **Sátira de Oxenfurt** (`dandelion_3`): fórmula `(a.mat * 1.4) - (b.mdf * 0.4)` | Custo `25%` | CD `9000ms` | Alcance `200px` | Alvo `nearest` | Efeito `armor_shred` (5000ms) | VFX `pvfx:ui/debuff-arrow`
  - Slot 4 **Retirada Estratégica** (`dandelion_4`): fórmula `(a.mat * 1.1) - (b.mdf * 0.4)` | Custo `32%` | CD `12000ms` | Alcance `140px` | Alvo `line` | Efeito `retreat_slow` (3000ms) | VFX `pvfx:movement/dodge-roll-whoosh`
  - Slot 5 **Crescendo do Camaleão** (`dandelion_5`): fórmula `(a.mat * 2.2) - (b.mdf * 0.6)` | Custo `40%` | CD `15000ms` | Alcance `200px` | Alvo `area_target` | Efeito `knockback` (600ms) | VFX `pvfx:wind/sonic-boom`
  - Slot 6 **Canção da Taverna** (`dandelion_6`): fórmula `(a.mat * 0.45) + 25` | Custo `45%` | CD `18000ms` | Alcance `0px` | Alvo `aoe_self` | Efeito `heal_over_time` (6000ms) | VFX `pvfx:holy/regen-aura`
  - Slot 7 **Punhal na Manga** (`dandelion_7`): fórmula `(a.atk * 1.8 + a.mat * 0.8) - (b.def * 0.4)` | Custo `52%` | CD `18000ms` | Alcance `65px` | Alvo `nearest` | Efeito `crit_if_debuffed` (20000ms) | VFX `pvfx:melee/dagger-slash`
  - Slot 8 **Balada Imortal** (`dandelion_8`): fórmula `(a.mat * 3.0) - (b.mdf * 0.7)` | Custo `75%` | CD `45000ms` | Alcance `0px` | Alvo `aoe_self` | Efeito `heal_and_aoe_damage` (0ms) | VFX `pvfx:holy/holy-nova`

| Lv | Natural (HP / EN / ATK / MATK / DEF / MDEF / Crit / Esq / Spd / DPS) | Full Equip +10 (HP / ATK / MATK / DEF / MDEF / Crit / Spd / DPS) |
| :-: | :--- | :--- |
| **1** | 490 / 240 / 38 / 44 / 18 / 31 / 14% / 17% / 138 / **61** | 1282 / 38 / 264 / 132 / 159 / 14% / 152 / **373** |
| **10** | 914 / 415 / 75 / 90 / 33 / 56 / 15% / 19% / 144 / **125** | 1706 / 75 / 310 / 147 / 184 / 15% / 158 / **443** |
| **20** | 1386 / 610 / 116 / 141 / 49 / 83 / 16% / 20% / 151 / **198** | 2178 / 116 / 361 / 163 / 211 / 16% / 165 / **521** |
| **30** | 1857 / 805 / 156 / 192 / 66 / 111 / 18% / 22% / 157 / **275** | 2649 / 156 / 412 / 180 / 239 / 18% / 171 / **606** |
| **40** | 2329 / 1000 / 197 / 243 / 82 / 138 / 19% / 24% / 163 / **351** | 3121 / 197 / 463 / 196 / 266 / 19% / 177 / **689** |
| **50** | 2800 / 1195 / 238 / 294 / 99 / 166 / 20% / 26% / 169 / **430** | 3592 / 238 / 514 / 213 / 294 / 20% / 183 / **775** |
| **60** | 3271 / 1390 / 279 / 345 / 116 / 193 / 21% / 27% / 175 / **510** | 4063 / 279 / 565 / 230 / 321 / 21% / 189 / **863** |
| **70** | 3743 / 1585 / 320 / 396 / 132 / 220 / 22% / 29% / 181 / **593** | 4535 / 320 / 616 / 246 / 348 / 22% / 195 / **953** |
| **80** | 4214 / 1780 / 360 / 447 / 149 / 248 / 24% / 31% / 187 / **682** | 5006 / 360 / 667 / 263 / 376 / 24% / 201 / **1054** |
| **90** | 4686 / 1975 / 401 / 498 / 165 / 275 / 25% / 32% / 193 / **769** | 5478 / 401 / 718 / 279 / 403 / 25% / 207 / **1151** |
| **95** | 4921 / 2072 / 422 / 524 / 173 / 289 / 26% / 33% / 196 / **819** | 5713 / 422 / 744 / 287 / 417 / 26% / 210 / **1207** |
| **100*** | 5157 / 2169 / 442 / 549 / 182 / 303 / 26% / 34% / 199 / **859** | 5949 / 442 / 769 / 296 / 431 / 26% / 213 / **1250** |
| **115*** | 5864 / 2462 / 503 / 626 / 206 / 344 / 28% / 37% / 207 / **1005** | 6656 / 503 / 846 / 320 / 472 / 28% / 221 / **1413** |
| **125*** | 6336 / 2657 / 544 / 677 / 223 / 371 / 29% / 39% / 213 / **1102** | 7128 / 544 / 897 / 337 / 499 / 29% / 227 / **1520** |
| **135*** | 6807 / 2852 / 585 / 728 / 240 / 399 / 30% / 40% / 219 / **1202** | 7599 / 585 / 948 / 354 / 527 / 30% / 233 / **1631** |
| **150*** | 7514 / 3144 / 646 / 804 / 264 / 440 / 32% / 43% / 227 / **1364** | 8306 / 646 / 1024 / 378 / 568 / 32% / 241 / **1813** |

### Dettlaff van der Eretein (`dettlaff`) — A Fera de Beauclair
- **Papel/Arquétipo:** `Vampiro` / `Sangramento & AoE` | **Foco:** Físico | **Vel. Ataque Base:** `650ms` | **Crit Base:** `25%` (`204%`) | **Esquiva Base:** `15%`
- **Descrição:** Investidas ferozes com garras e enxames em área. Acumula sangramento intenso e recupera vida ao dilacerar inimigos.
- **Curvas (Lv 1 -> Lv 99):** hp(520->5280, g=1) | energy(225->2000, g=1) | physAtk(60->648, g=1.05) | magicAtk(44->466, g=1.05) | physDef(20->216, g=1) | magicDef(20->216, g=1) | speed(134->194, g=0.95)
- **Habilidades:**
  - Slot 1 **Garras Carmesim** (`dettlaff_1`): fórmula `(a.atk * 0.95) - (b.def * 0.35)` | Custo `0%` | CD `900ms` | Alcance `65px` | Alvo `single` | Efeito `bleed` (5000ms) | VFX `pvfx:melee/shadow-claw`
  - Slot 2 **Passo de Névoa** (`dettlaff_2`): fórmula `(a.atk * 1.5) - (b.def * 0.5)` | Custo `18%` | CD `6000ms` | Alcance `160px` | Alvo `line` | Efeito `dash` (0ms) | VFX `pvfx:shadow/shadow-step`
  - Slot 3 **Nuvem de Morcegos** (`dettlaff_3`): fórmula `(a.atk * 1.1 + a.mat * 1.1) - (b.mdf * 0.5)` | Custo `25%` | CD `10000ms` | Alcance `200px` | Alvo `area_target` | Efeito `mark` (3000ms) | VFX `pvfx:custom/bat-swarm`
  - Slot 4 **Prisão de Sangue** (`dettlaff_4`): fórmula `(a.mat * 1.8) - (b.mdf * 0.5)` | Custo `32%` | CD `12000ms` | Alcance `200px` | Alvo `area_target` | Efeito `root` (3000ms) | VFX `pvfx:shadow/spectral-chains`
  - Slot 5 **Mergulho da Besta** (`dettlaff_5`): fórmula `(a.atk * 2.55)` | Custo `40%` | CD `14000ms` | Alcance `140px` | Alvo `nearest` | Efeito `drain` (600ms) | VFX `pvfx:shadow/blood-nova`
  - Slot 6 **Sede do Ancião** (`dettlaff_6`): fórmula `(a.atk * 2.2) - (b.def * 0.5)` | Custo `45%` | CD `16000ms` | Alcance `65px` | Alvo `nearest` | Efeito `drain` (0ms) | VFX `pvfx:shadow/soul-drain`
  - Slot 7 **Uivo de Beauclair** (`dettlaff_7`): fórmula `(a.mat * 1.8 + a.atk * 0.8) - (b.mdf * 0.5)` | Custo `52%` | CD `20000ms` | Alcance `0px` | Alvo `aoe_self` | Efeito `fear` (3000ms) | VFX `pvfx:telegraphs/boss-roar-wave`
  - Slot 8 **Forma Bestial de Beauclair** (`dettlaff_8`): fórmula `(a.atk * 3.85)` | Custo `75%` | CD `40000ms` | Alcance `110px` | Alvo `nearest` | Efeito `drain` (15000ms) | VFX `pvfx:status/berserk`

| Lv | Natural (HP / EN / ATK / MATK / DEF / MDEF / Crit / Esq / Spd / DPS) | Full Equip +10 (HP / ATK / MATK / DEF / MDEF / Crit / Spd / DPS) |
| :-: | :--- | :--- |
| **1** | 520 / 225 / 60 / 44 / 20 / 20 / 25% / 15% / 134 / **116** | 1986 / 276 / 71 / 140 / 114 / 25% / 130 / **584** |
| **10** | 957 / 388 / 108 / 78 / 38 / 38 / 27% / 16% / 140 / **214** | 2423 / 324 / 105 / 158 / 132 / 27% / 136 / **704** |
| **20** | 1443 / 569 / 165 / 119 / 58 / 58 / 29% / 18% / 147 / **336** | 2909 / 381 / 146 / 178 / 152 / 29% / 143 / **853** |
| **30** | 1929 / 750 / 224 / 162 / 78 / 78 / 31% / 19% / 153 / **467** | 3395 / 440 / 189 / 198 / 172 / 31% / 149 / **1015** |
| **40** | 2414 / 931 / 283 / 204 / 98 / 98 / 33% / 21% / 159 / **606** | 3880 / 499 / 231 / 218 / 192 / 33% / 155 / **1186** |
| **50** | 2900 / 1113 / 344 / 248 / 118 / 118 / 35% / 23% / 165 / **757** | 4366 / 560 / 275 / 238 / 212 / 35% / 161 / **1371** |
| **60** | 3386 / 1294 / 405 / 292 / 138 / 138 / 37% / 24% / 171 / **916** | 4852 / 621 / 319 / 258 / 232 / 37% / 167 / **1567** |
| **70** | 3871 / 1475 / 467 / 336 / 158 / 158 / 39% / 26% / 177 / **1086** | 5337 / 683 / 363 / 278 / 252 / 39% / 173 / **1776** |
| **80** | 4357 / 1656 / 529 / 381 / 178 / 178 / 41% / 27% / 183 / **1264** | 5823 / 745 / 408 / 298 / 272 / 41% / 179 / **1997** |
| **90** | 4843 / 1837 / 591 / 425 / 198 / 198 / 43% / 29% / 189 / **1453** | 6309 / 807 / 452 / 318 / 292 / 43% / 185 / **2229** |
| **95** | 5086 / 1928 / 623 / 448 / 208 / 208 / 44% / 29% / 192 / **1549** | 6552 / 839 / 475 / 328 / 302 / 44% / 188 / **2347** |
| **100*** | 5329 / 2018 / 654 / 471 / 218 / 218 / 45% / 30% / 195 / **1649** | 6795 / 870 / 498 / 338 / 312 / 45% / 191 / **2471** |
| **115*** | 6057 / 2290 / 749 / 539 / 248 / 248 / 48% / 32% / 203 / **1971** | 7523 / 965 / 566 / 368 / 342 / 48% / 199 / **2867** |
| **125*** | 6543 / 2471 / 813 / 584 / 268 / 268 / 50% / 34% / 209 / **2201** | 8009 / 1029 / 611 / 388 / 362 / 50% / 205 / **3150** |
| **135*** | 7029 / 2652 / 877 / 630 / 288 / 288 / 52% / 36% / 215 / **2444** | 8495 / 1093 / 657 / 408 / 382 / 52% / 211 / **3448** |
| **150*** | 7757 / 2924 / 973 / 699 / 318 / 318 / 55% / 38% / 223 / **2831** | 9223 / 1189 / 726 / 438 / 412 / 55% / 219 / **3922** |

### Sigismund Dijkstra (`dijkstra`) — Chefe dos Espiões de Redânia
- **Papel/Arquétipo:** `Estrategista` / `Armadilhas & Debuffs` | **Foco:** Físico | **Vel. Ataque Base:** `850ms` | **Crit Base:** `23%` (`186%`) | **Esquiva Base:** `5%`
- **Descrição:** Marca alvos vulneráveis reduzindo defesa e armando emboscadas. Multiplica o dano de toda a equipe sobre bosses.
- **Curvas (Lv 1 -> Lv 99):** hp(480->5120, g=1) | energy(185->1620, g=1) | physAtk(44->572, g=1) | magicAtk(24->242, g=1) | physDef(25->225, g=1) | magicDef(23->230, g=1) | speed(102->142, g=0.95)
- **Habilidades:**
  - Slot 1 **Golpe de Bengala** (`dijkstra_1`): fórmula `(a.atk * 1.05) - (b.def * 0.4)` | Custo `0%` | CD `1100ms` | Alcance `65px` | Alvo `single` | Efeito `slow` (3000ms) | VFX `pvfx:impacts/punch-hit`
  - Slot 2 **Marca da Inteligência** (`dijkstra_2`): fórmula `(a.atk * 1.2) - (b.def * 0.3)` | Custo `18%` | CD `6000ms` | Alcance `200px` | Alvo `nearest` | Efeito `vulnerability` (6000ms) | VFX `pvfx:status/target-mark`
  - Slot 3 **Pó Cegante de Novigrad** (`dijkstra_3`): fórmula `(a.atk * 1.3) - (b.def * 0.4)` | Custo `25%` | CD `9000ms` | Alcance `120px` | Alvo `line` | Efeito `blind` (3000ms) | VFX `pvfx:smoke/soot-burst`
  - Slot 4 **Suborno Tático** (`dijkstra_4`): fórmula `(a.atk * 1.4) - (b.def * 0.4)` | Custo `32%` | CD `14000ms` | Alcance `180px` | Alvo `nearest` | Efeito `stun` (2000ms) | VFX `pvfx:status/stun-stars`
  - Slot 5 **Armadilha da Casa de Banhos** (`dijkstra_5`): fórmula `(a.atk * 2.2) - (b.def * 0.6)` | Custo `40%` | CD `14000ms` | Alcance `180px` | Alvo `area_target` | Efeito `bleed` (5000ms) | VFX `pvfx:explosions/shrapnel-blast`
  - Slot 6 **Concentração Tática** (`dijkstra_6`): fórmula `0` | Custo `45%` | CD `18000ms` | Alcance `0px` | Alvo `self` | Efeito `buff` (5000ms) | VFX `pvfx:status/power-up-aura`
  - Slot 7 **Pacto de Guarda-Costas** (`dijkstra_7`): fórmula `(a.atk * 2.5) - (b.def * 0.5)` | Custo `52%` | CD `18000ms` | Alcance `200px` | Alvo `ally` | Efeito `bodyguard_pact` (10000ms) | VFX `pvfx:holy/shield-bubble`
  - Slot 8 **Xeque-Mate Redaniano** (`dijkstra_8`): fórmula `(a.atk * 3.6) - (b.def * 0.7)` | Custo `75%` | CD `40000ms` | Alcance `200px` | Alvo `area_target` | Efeito `armor_shred` (6000ms) | VFX `pvfx:ui/guard-break`

| Lv | Natural (HP / EN / ATK / MATK / DEF / MDEF / Crit / Esq / Spd / DPS) | Full Equip +10 (HP / ATK / MATK / DEF / MDEF / Crit / Spd / DPS) |
| :-: | :--- | :--- |
| **1** | 480 / 185 / 44 / 24 / 25 / 23 / 23% / 5% / 102 / **62** | 1946 / 260 / 51 / 145 / 117 / 23% / 98 / **399** |
| **10** | 906 / 317 / 92 / 44 / 43 / 42 / 25% / 5% / 106 / **132** | 2372 / 308 / 71 / 163 / 136 / 25% / 102 / **485** |
| **20** | 1380 / 463 / 146 / 66 / 64 / 63 / 27% / 6% / 110 / **215** | 2846 / 362 / 93 / 184 / 157 / 27% / 106 / **586** |
| **30** | 1853 / 610 / 200 / 89 / 84 / 84 / 29% / 6% / 115 / **301** | 3319 / 416 / 116 / 204 / 178 / 29% / 111 / **692** |
| **40** | 2327 / 756 / 254 / 111 / 105 / 105 / 31% / 7% / 119 / **392** | 3793 / 470 / 138 / 225 / 199 / 31% / 115 / **805** |
| **50** | 2800 / 903 / 308 / 133 / 125 / 127 / 33% / 8% / 123 / **488** | 4266 / 524 / 160 / 245 / 221 / 33% / 119 / **924** |
| **60** | 3273 / 1049 / 362 / 155 / 145 / 148 / 34% / 8% / 127 / **584** | 4739 / 578 / 182 / 265 / 242 / 34% / 123 / **1038** |
| **70** | 3747 / 1195 / 416 / 177 / 166 / 169 / 36% / 9% / 131 / **689** | 5213 / 632 / 204 / 286 / 263 / 36% / 127 / **1169** |
| **80** | 4220 / 1342 / 470 / 200 / 186 / 190 / 38% / 9% / 135 / **799** | 5686 / 686 / 227 / 306 / 284 / 38% / 131 / **1307** |
| **90** | 4694 / 1488 / 524 / 222 / 207 / 211 / 40% / 10% / 139 / **915** | 6160 / 740 / 249 / 327 / 305 / 40% / 135 / **1452** |
| **95** | 4931 / 1561 / 550 / 233 / 217 / 222 / 41% / 10% / 140 / **971** | 6397 / 766 / 260 / 337 / 316 / 41% / 136 / **1522** |
| **100*** | 5167 / 1635 / 577 / 244 / 227 / 232 / 42% / 10% / 142 / **1032** | 6633 / 793 / 271 / 347 / 326 / 42% / 138 / **1599** |
| **115*** | 5878 / 1854 / 658 / 278 / 258 / 264 / 45% / 11% / 148 / **1227** | 7344 / 874 / 305 / 378 / 358 / 45% / 144 / **1843** |
| **125*** | 6351 / 2001 / 712 / 300 / 278 / 285 / 47% / 11% / 152 / **1365** | 7817 / 928 / 327 / 398 / 379 / 47% / 148 / **2015** |
| **135*** | 6824 / 2147 / 766 / 322 / 298 / 306 / 49% / 12% / 156 / **1511** | 8290 / 982 / 349 / 418 / 400 / 49% / 152 / **2197** |
| **150*** | 7535 / 2367 / 847 / 355 / 329 / 338 / 52% / 13% / 162 / **1743** | 9001 / 1063 / 382 / 449 / 432 / 52% / 158 / **2486** |

### Eskel (`eskel`) — O Bruxo Alquimista
- **Papel/Arquétipo:** `Bruxo` / `Tanque Defensivo` | **Foco:** Físico | **Vel. Ataque Base:** `840ms` | **Crit Base:** `12%` (`160%`) | **Esquiva Base:** `8%`
- **Descrição:** Linha de frente resistente com Égide do Lobo e contra-ataques. Absorve alto dano físico enquanto pune inimigos próximos.
- **Curvas (Lv 1 -> Lv 99):** hp(680->8021, g=1.02) | energy(200->1750, g=1) | physAtk(52->488, g=1.02) | magicAtk(30->286, g=1) | physDef(32->320, g=1) | magicDef(28->280, g=1) | speed(120->172, g=0.95)
- **Habilidades:**
  - Slot 1 **Corte do Lobo** (`eskel_1`): fórmula `(a.atk * 1.0) - (b.def * 0.4)` | Custo `0%` | CD `1000ms` | Alcance `65px` | Alvo `single` | Efeito `damage` (0ms) | VFX `pvfx:melee/sword-combo`
  - Slot 2 **Sinal Igni: Fagulha** (`eskel_2`): fórmula `(a.mat * 1.5 + a.atk * 0.4) - (b.mdf * 0.5)` | Custo `18%` | CD `8000ms` | Alcance `140px` | Alvo `line` | Efeito `burn` (5000ms) | VFX `pvfx:fire/flamethrower`
  - Slot 3 **Sinal Aard: Empurrão** (`eskel_3`): fórmula `(a.mat * 1.6) - (b.mdf * 0.5)` | Custo `25%` | CD `12000ms` | Alcance `140px` | Alvo `line` | Efeito `knockback` (600ms) | VFX `pvfx:wind/shock-cone`
  - Slot 4 **Sinal Quen: Égide** (`eskel_4`): fórmula `(a.mat * 1.8) + (hp_base * 0.14)` | Custo `32%` | CD `16000ms` | Alcance `0px` | Alvo `self` | Efeito `shield_cc_immune` (5000ms) | VFX `pvfx:holy/shield-bubble`
  - Slot 5 **Sinal Yrden: Armadilha** (`eskel_5`): fórmula `(a.mat * 1.8) - (b.mdf * 0.5)` | Custo `40%` | CD `18000ms` | Alcance `0px` | Alvo `aoe_self` | Efeito `slow` (5000ms) | VFX `pvfx:arcane/rune-trap`
  - Slot 6 **Vigor do Grifo** (`eskel_6`): fórmula `(hp_base * 0.03) + (a.mat * 0.3)` | Custo `45%` | CD `24000ms` | Alcance `0px` | Alvo `self` | Efeito `heal_over_time` (8000ms) | VFX `pvfx:holy/regen-aura`
  - Slot 7 **Aparar de Mestre** (`eskel_7`): fórmula `(a.atk * 2.2) - (b.def * 0.4)` | Custo `52%` | CD `22000ms` | Alcance `0px` | Alvo `self` | Efeito `parry` (5000ms) | VFX `pvfx:impacts/parry`
  - Slot 8 **Sinal Axii: Domínio da Batalha** (`eskel_8`): fórmula `(a.mat * 2.5 + a.def * 1.0) - (b.mdf * 0.6)` | Custo `75%` | CD `45000ms` | Alcance `0px` | Alvo `aoe_self` | Efeito `taunt` (3500ms) | VFX `pvfx:arcane/magic-circle`

| Lv | Natural (HP / EN / ATK / MATK / DEF / MDEF / Crit / Esq / Spd / DPS) | Full Equip +10 (HP / ATK / MATK / DEF / MDEF / Crit / Spd / DPS) |
| :-: | :--- | :--- |
| **1** | 680 / 200 / 52 / 30 / 32 / 28 / 12% / 8% / 120 / **66** | 2146 / 268 / 57 / 152 / 122 / 12% / 116 / **360** |
| **10** | 1323 / 342 / 90 / 54 / 58 / 51 / 13% / 9% / 125 / **116** | 2789 / 306 / 81 / 178 / 145 / 13% / 121 / **416** |
| **20** | 2057 / 501 / 134 / 80 / 88 / 77 / 14% / 10% / 131 / **174** | 3523 / 350 / 107 / 208 / 171 / 14% / 127 / **482** |
| **30** | 2800 / 659 / 178 / 106 / 117 / 103 / 15% / 10% / 136 / **234** | 4266 / 394 / 133 / 237 / 197 / 15% / 132 / **550** |
| **40** | 3548 / 817 / 222 / 132 / 147 / 128 / 16% / 11% / 142 / **295** | 5014 / 438 / 159 / 267 / 222 / 16% / 138 / **621** |
| **50** | 4300 / 975 / 267 / 158 / 176 / 154 / 17% / 12% / 147 / **359** | 5766 / 483 / 185 / 296 / 248 / 17% / 143 / **694** |
| **60** | 5055 / 1133 / 312 / 184 / 205 / 180 / 18% / 13% / 152 / **424** | 6521 / 528 / 211 / 325 / 274 / 18% / 148 / **770** |
| **70** | 5813 / 1291 / 357 / 210 / 235 / 205 / 19% / 14% / 157 / **492** | 7279 / 573 / 237 / 355 / 299 / 19% / 153 / **849** |
| **80** | 6572 / 1449 / 402 / 236 / 264 / 231 / 20% / 14% / 162 / **561** | 8038 / 618 / 263 / 384 / 325 / 20% / 158 / **930** |
| **90** | 7334 / 1608 / 447 / 262 / 294 / 257 / 21% / 15% / 167 / **632** | 8800 / 663 / 289 / 414 / 351 / 21% / 163 / **1013** |
| **95** | 7716 / 1687 / 470 / 276 / 308 / 270 / 22% / 16% / 170 / **672** | 9182 / 686 / 303 / 428 / 364 / 22% / 166 / **1063** |
| **100*** | 8097 / 1766 / 493 / 289 / 323 / 283 / 22% / 16% / 173 / **706** | 9563 / 709 / 316 / 443 / 377 / 22% / 169 / **1100** |
| **115*** | 9245 / 2003 / 561 / 328 / 367 / 321 / 24% / 17% / 180 / **823** | 10711 / 777 / 355 / 487 / 415 / 24% / 176 / **1242** |
| **125*** | 10012 / 2161 / 606 / 354 / 396 / 347 / 25% / 18% / 185 / **902** | 11478 / 822 / 381 / 516 / 441 / 25% / 181 / **1336** |
| **135*** | 10781 / 2319 / 652 / 380 / 426 / 373 / 26% / 19% / 190 / **986** | 12247 / 868 / 407 / 546 / 467 / 26% / 186 / **1436** |
| **150*** | 11935 / 2557 / 720 / 419 / 470 / 411 / 27% / 20% / 197 / **1109** | 13401 / 936 / 446 / 590 / 505 / 27% / 193 / **1581** |

### Filippa Eilhart (`filippa`) — A Senhora da Coruja
- **Papel/Arquétipo:** `Feiticeira` / `Controle Arcano` | **Foco:** Mágico / Sinais | **Vel. Ataque Base:** `950ms` | **Crit Base:** `16%` (`178%`) | **Esquiva Base:** `10%`
- **Descrição:** Domina o campo com prismas arcanos, silêncio e desarme mágico. Neutraliza inimigos perigosos antes que se aproximem.
- **Curvas (Lv 1 -> Lv 99):** hp(470->4430, g=1) | energy(270->2450, g=1) | physAtk(22->230, g=1) | magicAtk(70->723, g=1.02) | physDef(14->150, g=1) | magicDef(35->345, g=1) | speed(126->182, g=0.95)
- **Habilidades:**
  - Slot 1 **Centelha de Megascópio** (`filippa_1`): fórmula `(a.mat * 1.05) - (b.mdf * 0.35)` | Custo `0%` | CD `1000ms` | Alcance `240px` | Alvo `single` | Efeito `damage` (0ms) | VFX `pvfx:projectiles/arcane-bolt-flight`
  - Slot 2 **Mergulho da Coruja Mágica** (`filippa_2`): fórmula `(a.mat * 1.65)` | Custo `18%` | CD `5000ms` | Alcance `240px` | Alvo `nearest` | Efeito `blind` (3000ms) | VFX `pvfx:custom/arcane-owl`
  - Slot 3 **Prisão de Cristal** (`filippa_3`): fórmula `(a.mat * 1.65)` | Custo `25%` | CD `9000ms` | Alcance `200px` | Alvo `area_target` | Efeito `root` (2500ms) | VFX `pvfx:arcane/rune-trap`
  - Slot 4 **Forma de Coruja** (`filippa_4`): fórmula `(a.mat * 1.3) - (b.mdf * 0.4)` | Custo `32%` | CD `12000ms` | Alcance `160px` | Alvo `line` | Efeito `dash` (2500ms) | VFX `pvfx:wind/wind-gust`
  - Slot 5 **Conjurar Coruja Arcana** (`filippa_5`): fórmula `(a.mat * 2.2) - (b.mdf * 0.6)` | Custo `40%` | CD `15000ms` | Alcance `0px` | Alvo `self` | Efeito `summon_ally` (25000ms) | VFX `pvfx:custom/arcane-owl`
  - Slot 6 **Proteção de Rubi** (`filippa_6`): fórmula `(a.mat * 1.8) + (hp_base * 0.08)` | Custo `45%` | CD `18000ms` | Alcance `0px` | Alvo `self` | Efeito `evasion_up` (5000ms) | VFX `pvfx:arcane/mana-shield`
  - Slot 7 **Dominação da Loja** (`filippa_7`): fórmula `(a.mat * 2.40)` | Custo `52%` | CD `20000ms` | Alcance `220px` | Alvo `nearest` | Efeito `silence` (4000ms) | VFX `pvfx:status/charm-hearts`
  - Slot 8 **Ira da Loja das Feiticeiras** (`filippa_8`): fórmula `(a.mat * 3.8) - (b.mdf * 0.8)` | Custo `75%` | CD `42000ms` | Alcance `240px` | Alvo `area_target` | Efeito `silence` (3000ms) | VFX `pvfx:arcane/arcane-rain`

| Lv | Natural (HP / EN / ATK / MATK / DEF / MDEF / Crit / Esq / Spd / DPS) | Full Equip +10 (HP / ATK / MATK / DEF / MDEF / Crit / Spd / DPS) |
| :-: | :--- | :--- |
| **1** | 470 / 270 / 22 / 70 / 14 / 35 / 16% / 10% / 126 / **83** | 1262 / 22 / 290 / 128 / 163 / 16% / 140 / **352** |
| **10** | 834 / 470 / 41 / 127 / 26 / 63 / 17% / 11% / 132 / **152** | 1626 / 41 / 347 / 140 / 191 / 17% / 146 / **427** |
| **20** | 1238 / 693 / 62 / 193 / 40 / 95 / 19% / 12% / 138 / **236** | 2030 / 62 / 413 / 154 / 223 / 19% / 152 / **520** |
| **30** | 1642 / 915 / 84 / 259 / 54 / 127 / 20% / 13% / 144 / **321** | 2434 / 84 / 479 / 168 / 255 / 20% / 158 / **612** |
| **40** | 2046 / 1138 / 105 / 325 / 68 / 158 / 22% / 14% / 149 / **412** | 2838 / 105 / 545 / 182 / 286 / 22% / 163 / **714** |
| **50** | 2450 / 1360 / 126 / 392 / 82 / 190 / 23% / 15% / 155 / **505** | 3242 / 126 / 612 / 196 / 318 / 23% / 169 / **815** |
| **60** | 2854 / 1582 / 147 / 459 / 96 / 222 / 24% / 16% / 161 / **600** | 3646 / 147 / 679 / 210 / 350 / 24% / 175 / **919** |
| **70** | 3258 / 1805 / 168 / 527 / 110 / 253 / 26% / 17% / 166 / **706** | 4050 / 168 / 747 / 224 / 381 / 26% / 180 / **1038** |
| **80** | 3662 / 2027 / 190 / 594 / 124 / 285 / 27% / 18% / 172 / **809** | 4454 / 190 / 814 / 238 / 413 / 27% / 186 / **1151** |
| **90** | 4066 / 2250 / 211 / 662 / 138 / 317 / 29% / 19% / 177 / **925** | 4858 / 211 / 882 / 252 / 445 / 29% / 191 / **1281** |
| **95** | 4268 / 2361 / 222 / 696 / 144 / 332 / 29% / 20% / 180 / **975** | 5060 / 222 / 916 / 258 / 460 / 29% / 194 / **1333** |
| **100*** | 4470 / 2472 / 232 / 730 / 151 / 348 / 30% / 20% / 183 / **1036** | 5262 / 232 / 950 / 265 / 476 / 30% / 197 / **1402** |
| **115*** | 5077 / 2806 / 264 / 832 / 172 / 396 / 32% / 22% / 191 / **1218** | 5869 / 264 / 1052 / 286 / 524 / 32% / 205 / **1603** |
| **125*** | 5481 / 3028 / 285 / 900 / 186 / 427 / 34% / 23% / 196 / **1353** | 6273 / 285 / 1120 / 300 / 555 / 34% / 210 / **1756** |
| **135*** | 5885 / 3251 / 306 / 968 / 200 / 459 / 35% / 24% / 201 / **1483** | 6677 / 306 / 1188 / 314 / 587 / 35% / 215 / **1898** |
| **150*** | 6491 / 3584 / 338 / 1071 / 221 / 506 / 37% / 25% / 209 / **1695** | 7283 / 338 / 1291 / 335 / 634 / 37% / 223 / **2133** |

### Fringilla Vigo (`fringilla`) — Feiticeira de Nilfgaard
- **Papel/Arquétipo:** `Feiticeira` / `Ilusão & Fogo` | **Foco:** Mágico / Sinais | **Vel. Ataque Base:** `920ms` | **Crit Base:** `19%` (`202%`) | **Esquiva Base:** `10%`
- **Descrição:** Confunde alvos com ilusões sombrias e chamas nilfgaardianas. Alterna esquivas mágicas com rajadas de alto dano.
- **Curvas (Lv 1 -> Lv 99):** hp(435->4365, g=1) | energy(255->2320, g=1) | physAtk(22->238, g=1) | magicAtk(68->760, g=1.02) | physDef(16->160, g=1) | magicDef(26->270, g=1) | speed(126->182, g=0.95)
- **Habilidades:**
  - Slot 1 **Dardo Ilusório** (`fringilla_1`): fórmula `(a.mat * 1.0) - (b.mdf * 0.35)` | Custo `0%` | CD `1000ms` | Alcance `240px` | Alvo `single` | Efeito `damage` (0ms) | VFX `pvfx:projectiles/shadow-bolt-flight`
  - Slot 2 **Chama Negra de Nilfgaard** (`fringilla_2`): fórmula `(a.mat * 1.5) - (b.mdf * 0.5)` | Custo `18%` | CD `5000ms` | Alcance `240px` | Alvo `nearest` | Efeito `burn` (5000ms) | VFX `pvfx:shadow/shadow-burst`
  - Slot 3 **Miragem de Stygga** (`fringilla_3`): fórmula `(a.mat * 1.4) - (b.mdf * 0.4)` | Custo `25%` | CD `9000ms` | Alcance `200px` | Alvo `nearest` | Efeito `blind` (3000ms) | VFX `pvfx:shadow/hex-sigil`
  - Slot 4 **Véu da Ilusionista** (`fringilla_4`): fórmula `0` | Custo `32%` | CD `13000ms` | Alcance `0px` | Alvo `self` | Efeito `stealth` (5000ms) | VFX `pvfx:smoke/smoke-bomb`
  - Slot 5 **Estilhaços de Toussaint** (`fringilla_5`): fórmula `(a.mat * 2.1) - (b.mdf * 0.6)` | Custo `40%` | CD `14000ms` | Alcance `200px` | Alvo `area_target` | Efeito `atk_down` (3000ms) | VFX `pvfx:custom/shattering-mirror`
  - Slot 6 **Ressonância Sombria** (`fringilla_6`): fórmula `(a.mat * 1.35 + a.atk * 0.85)` | Custo `45%` | CD `18000ms` | Alcance `200px` | Alvo `nearest` | Efeito `vulnerability` (5000ms) | VFX `pvfx:arcane/mana-shield`
  - Slot 7 **Distorção Espacial** (`fringilla_7`): fórmula `(a.mat * 2.3) - (b.mdf * 0.5)` | Custo `52%` | CD `20000ms` | Alcance `160px` | Alvo `line` | Efeito `blink` (0ms) | VFX `pvfx:arcane/blink-dash`
  - Slot 8 **Labirinto de Espelhos** (`fringilla_8`): fórmula `4 * ((a.mat * 0.95) - (b.mdf * 0.2))` | Custo `75%` | CD `40000ms` | Alcance `220px` | Alvo `area_target` | Efeito `slow` (4000ms) | VFX `pvfx:custom/shattering-mirror`

| Lv | Natural (HP / EN / ATK / MATK / DEF / MDEF / Crit / Esq / Spd / DPS) | Full Equip +10 (HP / ATK / MATK / DEF / MDEF / Crit / Spd / DPS) |
| :-: | :--- | :--- |
| **1** | 435 / 255 / 22 / 68 / 16 / 26 / 22% / 10% / 126 / **93** | 1227 / 22 / 288 / 130 / 154 / 22% / 140 / **405** |
| **10** | 796 / 445 / 42 / 129 / 29 / 48 / 23% / 11% / 132 / **178** | 1588 / 42 / 349 / 143 / 176 / 23% / 146 / **497** |
| **20** | 1197 / 655 / 64 / 198 / 44 / 73 / 25% / 12% / 138 / **280** | 1989 / 64 / 418 / 158 / 201 / 25% / 152 / **611** |
| **30** | 1598 / 866 / 86 / 268 / 59 / 98 / 26% / 13% / 144 / **384** | 2390 / 86 / 488 / 173 / 226 / 26% / 158 / **724** |
| **40** | 1999 / 1077 / 108 / 338 / 73 / 123 / 28% / 14% / 149 / **496** | 2791 / 108 / 558 / 187 / 251 / 28% / 163 / **849** |
| **50** | 2400 / 1288 / 130 / 409 / 88 / 148 / 29% / 15% / 155 / **610** | 3192 / 130 / 629 / 202 / 276 / 29% / 169 / **973** |
| **60** | 2801 / 1498 / 152 / 480 / 103 / 173 / 30% / 16% / 161 / **725** | 3593 / 152 / 700 / 217 / 301 / 30% / 175 / **1099** |
| **70** | 3202 / 1709 / 174 / 552 / 117 / 198 / 32% / 17% / 166 / **855** | 3994 / 174 / 772 / 231 / 326 / 32% / 180 / **1245** |
| **80** | 3603 / 1920 / 196 / 623 / 132 / 223 / 33% / 18% / 172 / **979** | 4395 / 196 / 843 / 246 / 351 / 33% / 186 / **1379** |
| **90** | 4004 / 2130 / 218 / 695 / 147 / 248 / 35% / 19% / 177 / **1120** | 4796 / 218 / 915 / 261 / 376 / 35% / 191 / **1538** |
| **95** | 4205 / 2236 / 229 / 731 / 154 / 260 / 35% / 20% / 180 / **1181** | 4997 / 229 / 951 / 268 / 388 / 35% / 194 / **1602** |
| **100*** | 4405 / 2341 / 240 / 767 / 161 / 272 / 36% / 20% / 183 / **1254** | 5197 / 240 / 987 / 275 / 400 / 36% / 197 / **1683** |
| **115*** | 5007 / 2657 / 273 / 875 / 184 / 310 / 38% / 22% / 191 / **1472** | 5799 / 273 / 1095 / 298 / 438 / 38% / 205 / **1923** |
| **125*** | 5408 / 2868 / 295 / 948 / 198 / 335 / 40% / 23% / 196 / **1636** | 6200 / 295 / 1168 / 312 / 463 / 40% / 210 / **2107** |
| **135*** | 5809 / 3079 / 317 / 1020 / 213 / 360 / 41% / 24% / 201 / **1786** | 6601 / 317 / 1240 / 327 / 488 / 41% / 215 / **2271** |
| **150*** | 6410 / 3395 / 350 / 1129 / 235 / 397 / 43% / 25% / 209 / **2035** | 7202 / 350 / 1349 / 349 / 525 / 43% / 223 / **2544** |

### Geralt de Rívia (`geralt`) — O Lobo Branco
- **Papel/Arquétipo:** `Bruxo` / `Combatente Híbrido` | **Foco:** Físico | **Vel. Ataque Base:** `720ms` | **Crit Base:** `16%` (`170%`) | **Esquiva Base:** `12%`
- **Descrição:** Combate corpo a corpo com espadas e Sinais. Alterna entre ataques rápidos com sangramento, golpes pesados e escudo Quen.
- **Curvas (Lv 1 -> Lv 99):** hp(560->6116, g=1.02) | energy(215->1900, g=1) | physAtk(54->518, g=1.02) | magicAtk(40->388, g=1.05) | physDef(26->260, g=1) | magicDef(24->245, g=1) | speed(128->186, g=0.95)
- **Habilidades:**
  - Slot 1 **Corte do Lobo Branco** (`geralt_1`): fórmula `(a.atk * 0.95 + a.mat * 0.25) - (b.def * 0.35)` | Custo `0%` | CD `900ms` | Alcance `65px` | Alvo `single` | Efeito `damage` (0ms) | VFX `pvfx:melee/sword-combo`
  - Slot 2 **Sinal Igni: Jato de Fogo** (`geralt_2`): fórmula `(a.mat * 1.3 + a.atk * 0.5) - (b.mdf * 0.45)` | Custo `18%` | CD `5000ms` | Alcance `140px` | Alvo `line` | Efeito `burn` (5000ms) | VFX `pvfx:fire/fire-breath`
  - Slot 3 **Sinal Aard: Rajada** (`geralt_3`): fórmula `(a.mat * 1.4 + a.atk * 0.4) - (b.mdf * 0.45)` | Custo `25%` | CD `8500ms` | Alcance `140px` | Alvo `line` | Efeito `knockback` (600ms) | VFX `pvfx:ice/frost-breath`
  - Slot 4 **Sinal Quen: Escudo Explosivo** (`geralt_4`): fórmula `(a.mat * 1.4) + (a.atk * 0.6) + 70` | Custo `32%` | CD `12000ms` | Alcance `0px` | Alvo `self` | Efeito `cleanse_and_shield` (5000ms) | VFX `pvfx:holy/shield-bubble`
  - Slot 5 **Sinal Yrden: Círculo Arcano** (`geralt_5`): fórmula `(a.mat * 1.65 + a.atk * 0.45)` | Custo `40%` | CD `14000ms` | Alcance `180px` | Alvo `area_target` | Efeito `root` (2000ms) | VFX `pvfx:arcane/rune-trap`
  - Slot 6 **Postura do Lobo Caçador** (`geralt_6`): fórmula `(hp_base * 0.025) + (a.mat * 0.35)` | Custo `45%` | CD `18000ms` | Alcance `0px` | Alvo `self` | Efeito `heal_and_atk_buff` (5000ms) | VFX `pvfx:status/power-up-aura`
  - Slot 7 **Sinal Axii: Subjugação Mental** (`geralt_7`): fórmula `(a.mat * 1.8 + a.atk * 0.6) - (b.mdf * 0.5)` | Custo `52%` | CD `20000ms` | Alcance `190px` | Alvo `nearest` | Efeito `stun` (2000ms) | VFX `pvfx:status/confused`
  - Slot 8 **Dilacerar (Rend)** (`geralt_8`): fórmula `(a.atk * 3.4 + a.mat * 0.8) - (b.def * 0.5)` | Custo `75%` | CD `38000ms` | Alcance `75px` | Alvo `nearest` | Efeito `pierce_crit` (20000ms) | VFX `pvfx:melee/greatsword-sweep`

| Lv | Natural (HP / EN / ATK / MATK / DEF / MDEF / Crit / Esq / Spd / DPS) | Full Equip +10 (HP / ATK / MATK / DEF / MDEF / Crit / Spd / DPS) |
| :-: | :--- | :--- |
| **1** | 560 / 215 / 54 / 40 / 26 / 24 / 16% / 12% / 128 / **83** | 2026 / 270 / 67 / 146 / 118 / 16% / 124 / **445** |
| **10** | 1046 / 370 / 95 / 68 / 47 / 44 / 17% / 13% / 134 / **148** | 2512 / 311 / 95 / 167 / 138 / 17% / 130 / **519** |
| **20** | 1602 / 542 / 141 / 102 / 71 / 67 / 19% / 14% / 140 / **224** | 3068 / 357 / 129 / 191 / 161 / 19% / 136 / **612** |
| **30** | 2165 / 714 / 188 / 137 / 95 / 89 / 20% / 16% / 146 / **303** | 3631 / 404 / 164 / 215 / 183 / 20% / 142 / **703** |
| **40** | 2731 / 886 / 235 / 172 / 119 / 112 / 22% / 17% / 152 / **387** | 4197 / 451 / 199 / 239 / 206 / 22% / 148 / **806** |
| **50** | 3300 / 1058 / 283 / 208 / 143 / 135 / 23% / 18% / 158 / **473** | 4766 / 499 / 235 / 263 / 229 / 23% / 154 / **907** |
| **60** | 3871 / 1229 / 331 / 244 / 167 / 157 / 24% / 19% / 164 / **560** | 5337 / 547 / 271 / 287 / 251 / 24% / 160 / **1010** |
| **70** | 4445 / 1401 / 378 / 281 / 191 / 180 / 26% / 20% / 170 / **655** | 5911 / 594 / 308 / 311 / 274 / 26% / 166 / **1127** |
| **80** | 5020 / 1573 / 426 / 318 / 215 / 202 / 27% / 22% / 175 / **748** | 6486 / 642 / 345 / 335 / 296 / 27% / 171 / **1238** |
| **90** | 5596 / 1745 / 475 / 355 / 239 / 225 / 29% / 23% / 181 / **855** | 7062 / 691 / 382 / 359 / 319 / 29% / 177 / **1372** |
| **95** | 5885 / 1831 / 499 / 373 / 250 / 236 / 29% / 24% / 184 / **902** | 7351 / 715 / 400 / 370 / 330 / 29% / 180 / **1425** |
| **100*** | 6174 / 1917 / 523 / 392 / 262 / 247 / 30% / 24% / 187 / **955** | 7640 / 739 / 419 / 382 / 341 / 30% / 183 / **1491** |
| **115*** | 7043 / 2175 / 595 / 448 / 298 / 281 / 32% / 26% / 195 / **1120** | 8509 / 811 / 475 / 418 / 375 / 32% / 191 / **1692** |
| **125*** | 7623 / 2347 / 644 / 486 / 322 / 304 / 34% / 27% / 201 / **1241** | 9089 / 860 / 513 / 442 / 398 / 34% / 197 / **1844** |
| **135*** | 8205 / 2519 / 692 / 523 / 346 / 326 / 35% / 28% / 206 / **1358** | 9671 / 908 / 550 / 466 / 420 / 35% / 202 / **1985** |
| **150*** | 9078 / 2777 / 765 / 580 / 382 / 360 / 37% / 30% / 214 / **1546** | 10544 / 981 / 607 / 502 / 454 / 37% / 210 / **2214** |

### Hjalmar an Craite (`hjalmar`) — O Matador de Gigantes
- **Papel/Arquétipo:** `Guerreiro` / `Berserker` | **Foco:** Físico | **Vel. Ataque Base:** `800ms` | **Crit Base:** `24%` (`225%`) | **Esquiva Base:** `8%`
- **Descrição:** Fúria de Skellige com golpes devastadores de machado e espada pesada. Causa mais dano conforme a batalha se intensifica.
- **Curvas (Lv 1 -> Lv 99):** hp(440->4960, g=1) | energy(190->1680, g=1) | physAtk(68->684, g=1.02) | magicAtk(18->176, g=1) | physDef(15->181, g=1) | magicDef(13->157, g=1) | speed(124->178, g=0.95)
- **Habilidades:**
  - Slot 1 **Talho de Undvik** (`hjalmar_1`): fórmula `(a.atk * 1.05) - (b.def * 0.4)` | Custo `0%` | CD `1000ms` | Alcance `65px` | Alvo `single` | Efeito `damage` (0ms) | VFX `pvfx:melee/axe-smear`
  - Slot 2 **Quebra-Crânio** (`hjalmar_2`): fórmula `(a.atk * 1.65) - (b.def * 0.5)` | Custo `18%` | CD `5000ms` | Alcance `65px` | Alvo `nearest` | Efeito `bleed` (5000ms) | VFX `pvfx:melee/hammer-smash`
  - Slot 3 **Arremesso de Machadinha** (`hjalmar_3`): fórmula `(a.atk * 1.45) - (b.def * 0.45)` | Custo `25%` | CD `9000ms` | Alcance `200px` | Alvo `nearest` | Efeito `bleed` (4000ms) | VFX `pvfx:custom/throwing-axe`
  - Slot 4 **Salto de Undvik** (`hjalmar_4`): fórmula `(a.atk * 2.15)` | Custo `32%` | CD `12000ms` | Alcance `130px` | Alvo `nearest` | Efeito `damage` (3000ms) | VFX `pvfx:impacts/crater-impact`
  - Slot 5 **Ciclone de Aço** (`hjalmar_5`): fórmula `(a.atk * 2.55)` | Custo `40%` | CD `14000ms` | Alcance `85px` | Alvo `nearest` | Efeito `damage` (5000ms) | VFX `pvfx:melee/spin-slash`
  - Slot 6 **Sangue de Skellige** (`hjalmar_6`): fórmula `0` | Custo `45%` | CD `18000ms` | Alcance `0px` | Alvo `self` | Efeito `lifesteal_buff` (5000ms) | VFX `pvfx:status/berserk`
  - Slot 7 **Ímpeto Temerário** (`hjalmar_7`): fórmula `(a.atk * 2.4) - (b.def * 0.5)` | Custo `52%` | CD `20000ms` | Alcance `65px` | Alvo `nearest` | Efeito `fury` (8000ms) | VFX `pvfx:impacts/crit-hit`
  - Slot 8 **Matador de Gigantes** (`hjalmar_8`): fórmula `(a.atk * 3.5) + (b.hp_base * 0.12) - (b.def * 0.7)` | Custo `75%` | CD `40000ms` | Alcance `80px` | Alvo `nearest` | Efeito `giant_slayer` (2000ms) | VFX `pvfx:impacts/ground-slam`

| Lv | Natural (HP / EN / ATK / MATK / DEF / MDEF / Crit / Esq / Spd / DPS) | Full Equip +10 (HP / ATK / MATK / DEF / MDEF / Crit / Spd / DPS) |
| :-: | :--- | :--- |
| **1** | 440 / 190 / 68 / 18 / 15 / 13 / 20% / 8% / 124 / **103** | 1906 / 284 / 45 / 135 / 107 / 20% / 120 / **463** |
| **10** | 855 / 327 / 122 / 33 / 30 / 26 / 22% / 9% / 130 / **189** | 2321 / 338 / 60 / 150 / 120 / 22% / 126 / **567** |
| **20** | 1316 / 479 / 184 / 49 / 47 / 41 / 23% / 10% / 135 / **290** | 2782 / 400 / 76 / 167 / 135 / 23% / 131 / **683** |
| **30** | 1778 / 631 / 246 / 65 / 64 / 56 / 25% / 10% / 141 / **397** | 3244 / 462 / 92 / 184 / 150 / 25% / 137 / **813** |
| **40** | 2239 / 783 / 309 / 81 / 81 / 70 / 27% / 11% / 147 / **512** | 3705 / 525 / 108 / 201 / 164 / 27% / 143 / **952** |
| **50** | 2700 / 935 / 372 / 97 / 98 / 85 / 29% / 12% / 152 / **634** | 4166 / 588 / 124 / 218 / 179 / 29% / 148 / **1099** |
| **60** | 3161 / 1087 / 435 / 113 / 115 / 100 / 31% / 13% / 157 / **761** | 4627 / 651 / 140 / 235 / 194 / 31% / 153 / **1255** |
| **70** | 3622 / 1239 / 499 / 129 / 132 / 114 / 33% / 14% / 163 / **898** | 5088 / 715 / 156 / 252 / 208 / 33% / 159 / **1422** |
| **80** | 4084 / 1391 / 562 / 145 / 149 / 129 / 35% / 14% / 168 / **1039** | 5550 / 778 / 172 / 269 / 223 / 35% / 164 / **1595** |
| **90** | 4545 / 1543 / 626 / 161 / 166 / 144 / 36% / 15% / 173 / **1180** | 6011 / 842 / 188 / 286 / 238 / 36% / 169 / **1761** |
| **95** | 4776 / 1619 / 658 / 170 / 174 / 151 / 37% / 16% / 176 / **1255** | 6242 / 874 / 197 / 294 / 245 / 37% / 172 / **1852** |
| **100*** | 5006 / 1695 / 690 / 178 / 183 / 158 / 38% / 16% / 179 / **1334** | 6472 / 906 / 205 / 303 / 252 / 38% / 175 / **1950** |
| **115*** | 5698 / 1923 / 787 / 202 / 208 / 181 / 41% / 17% / 186 / **1589** | 7164 / 1003 / 229 / 328 / 275 / 41% / 182 / **2261** |
| **125*** | 6159 / 2075 / 851 / 218 / 225 / 195 / 43% / 18% / 192 / **1768** | 7625 / 1067 / 245 / 345 / 289 / 43% / 188 / **2481** |
| **135*** | 6620 / 2227 / 916 / 234 / 242 / 210 / 45% / 19% / 197 / **1959** | 8086 / 1132 / 261 / 362 / 304 / 45% / 193 / **2714** |
| **150*** | 7312 / 2455 / 1012 / 258 / 267 / 232 / 47% / 20% / 204 / **2240** | 8778 / 1228 / 285 / 387 / 326 / 47% / 200 / **3050** |

### Keira Metz (`keira`) — Conselheira Real de Teméria
- **Papel/Arquétipo:** `Feiticeira` / `Relâmpago & Escudo` | **Foco:** Mágico / Sinais | **Vel. Ataque Base:** `880ms` | **Crit Base:** `12%` (`155%`) | **Esquiva Base:** `10%`
- **Descrição:** Equilibra rajadas elétricas com barreiras protetoras e névoa. Excelente para sobreviver enquanto aplica controle de grupo.
- **Curvas (Lv 1 -> Lv 99):** hp(500->4700, g=1) | energy(255->2300, g=1) | physAtk(26->268, g=1) | magicAtk(48->632, g=1.02) | physDef(20->205, g=1) | magicDef(38->365, g=1) | speed(124->178, g=0.95)
- **Habilidades:**
  - Slot 1 **Centelha de Velen** (`keira_1`): fórmula `(a.mat * 1.0) - (b.mdf * 0.35)` | Custo `0%` | CD `1000ms` | Alcance `240px` | Alvo `single` | Efeito `damage` (0ms) | VFX `pvfx:projectiles/lightning-bolt-flight`
  - Slot 2 **Barreira Repulsora** (`keira_2`): fórmula `(a.mat * 1.40)` | Custo `18%` | CD `5000ms` | Alcance `0px` | Alvo `aoe_self` | Efeito `knockback` (4000ms) | VFX `pvfx:impacts/shockwave-ring`
  - Slot 3 **Luz da Lâmpada Mágica** (`keira_3`): fórmula `(a.mat * 1.4) - (b.mdf * 0.4)` | Custo `25%` | CD `9000ms` | Alcance `200px` | Alvo `area_target` | Efeito `reveal_and_shred` (4000ms) | VFX `pvfx:holy/holy-cast`
  - Slot 4 **Esfera de Proteção** (`keira_4`): fórmula `(a.mat * 1.7) + 100` | Custo `32%` | CD `13000ms` | Alcance `0px` | Alvo `aoe_self` | Efeito `cleanse_and_shield` (5000ms) | VFX `pvfx:arcane/mana-shield`
  - Slot 5 **Onda de Repulsão Arcana** (`keira_5`): fórmula `(a.mat * 2.2) - (b.mdf * 0.6)` | Custo `40%` | CD `15000ms` | Alcance `0px` | Alvo `aoe_self` | Efeito `knockback` (600ms) | VFX `pvfx:lightning/static-burst`
  - Slot 6 **Bênção de Aretuza** (`keira_6`): fórmula `(a.mat * 1.9) + 110` | Custo `45%` | CD `18000ms` | Alcance `0px` | Alvo `aoe_self` | Efeito `heal` (4000ms) | VFX `pvfx:holy/holy-heal`
  - Slot 7 **Conjurar Aparição Aliada** (`keira_7`): fórmula `(a.mat * 2.0) - (b.mdf * 0.5)` | Custo `52%` | CD `18000ms` | Alcance `0px` | Alvo `self` | Efeito `summon_ally` (25000ms) | VFX `pvfx:shadow/ghost-wisp`
  - Slot 8 **Tempestade da Torre dos Ratos** (`keira_8`): fórmula `(a.mat * 3.7) - (b.mdf * 0.8)` | Custo `75%` | CD `42000ms` | Alcance `240px` | Alvo `area_target` | Efeito `stun` (2000ms) | VFX `pvfx:lightning/thunderclap`

| Lv | Natural (HP / EN / ATK / MATK / DEF / MDEF / Crit / Esq / Spd / DPS) | Full Equip +10 (HP / ATK / MATK / DEF / MDEF / Crit / Spd / DPS) |
| :-: | :--- | :--- |
| **1** | 500 / 255 / 26 / 48 / 20 / 38 / 12% / 10% / 124 / **58** | 1292 / 26 / 268 / 134 / 166 / 12% / 138 / **331** |
| **10** | 886 / 443 / 48 / 99 / 37 / 68 / 13% / 11% / 130 / **121** | 1678 / 48 / 319 / 151 / 196 / 13% / 144 / **398** |
| **20** | 1314 / 651 / 73 / 158 / 56 / 101 / 14% / 12% / 135 / **195** | 2106 / 73 / 378 / 170 / 229 / 14% / 149 / **477** |
| **30** | 1743 / 860 / 98 / 217 / 75 / 135 / 16% / 13% / 141 / **272** | 2535 / 98 / 437 / 189 / 263 / 16% / 155 / **562** |
| **40** | 2171 / 1069 / 122 / 276 / 94 / 168 / 17% / 14% / 147 / **349** | 2963 / 122 / 496 / 208 / 296 / 17% / 161 / **645** |
| **50** | 2600 / 1278 / 147 / 336 / 113 / 202 / 18% / 15% / 152 / **430** | 3392 / 147 / 556 / 227 / 330 / 18% / 166 / **732** |
| **60** | 3029 / 1486 / 172 / 396 / 131 / 235 / 19% / 16% / 157 / **512** | 3821 / 172 / 616 / 245 / 363 / 19% / 171 / **821** |
| **70** | 3457 / 1695 / 196 / 456 / 150 / 268 / 20% / 17% / 163 / **597** | 4249 / 196 / 676 / 264 / 396 / 20% / 177 / **913** |
| **80** | 3886 / 1904 / 221 / 517 / 169 / 302 / 22% / 18% / 168 / **690** | 4678 / 221 / 737 / 283 / 430 / 22% / 182 / **1016** |
| **90** | 4314 / 2112 / 246 / 577 / 188 / 335 / 23% / 19% / 173 / **779** | 5106 / 246 / 797 / 302 / 463 / 23% / 187 / **1114** |
| **95** | 4529 / 2217 / 258 / 608 / 197 / 352 / 24% / 20% / 176 / **830** | 5321 / 258 / 828 / 311 / 480 / 24% / 190 / **1171** |
| **100*** | 4743 / 2321 / 270 / 638 / 207 / 368 / 24% / 20% / 179 / **873** | 5535 / 270 / 858 / 321 / 496 / 24% / 193 / **1216** |
| **115*** | 5386 / 2634 / 308 / 729 / 235 / 418 / 26% / 22% / 186 / **1022** | 6178 / 308 / 949 / 349 / 546 / 26% / 200 / **1381** |
| **125*** | 5814 / 2843 / 332 / 790 / 254 / 452 / 27% / 23% / 192 / **1123** | 6606 / 332 / 1010 / 368 / 580 / 27% / 206 / **1492** |
| **135*** | 6243 / 3051 / 357 / 852 / 273 / 485 / 28% / 24% / 197 / **1228** | 7035 / 357 / 1072 / 387 / 613 / 28% / 211 / **1607** |
| **150*** | 6886 / 3364 / 394 / 943 / 301 / 535 / 30% / 25% / 204 / **1396** | 7678 / 394 / 1163 / 415 / 663 / 30% / 218 / **1793** |

### Lambert (`lambert`) — O Bruxo Cínico
- **Papel/Arquétipo:** `Bruxo` / `Ranged & Armadilhas` | **Foco:** Físico | **Vel. Ataque Base:** `740ms` | **Crit Base:** `21%` (`186%`) | **Esquiva Base:** `13%`
- **Descrição:** Especialista em besta, bombas e armadilhas táticas. Controla a distância com disparos perfurantes e dano explosivo.
- **Curvas (Lv 1 -> Lv 99):** hp(475->4825, g=1) | energy(195->1700, g=1) | physAtk(59->684, g=1.02) | magicAtk(30->348, g=1) | physDef(16->194, g=1) | magicDef(14->176, g=1) | speed(130->188, g=0.95)
- **Habilidades:**
  - Slot 1 **Disparo de Besta** (`lambert_1`): fórmula `(a.atk * 0.95) - (b.def * 0.35)` | Custo `0%` | CD `1000ms` | Alcance `240px` | Alvo `single` | Efeito `bleed` (5000ms) | VFX `pvfx:projectiles/arrow-flight`
  - Slot 2 **Virote Explosivo de Besta** (`lambert_2`): fórmula `(a.atk * 1.1 + a.mat * 0.7) - (b.def * 0.45)` | Custo `18%` | CD `5500ms` | Alcance `200px` | Alvo `area_target` | Efeito `burn` (5000ms) | VFX `pvfx:explosions/small-explosion`
  - Slot 3 **Sinal Aard: Recuo Tático** (`lambert_3`): fórmula `(a.mat * 1.4 + a.atk * 0.4) - (b.mdf * 0.45)` | Custo `25%` | CD `9000ms` | Alcance `130px` | Alvo `line` | Efeito `knockback_and_retreat` (600ms) | VFX `pvfx:wind/shock-cone`
  - Slot 4 **Sinal Quen: Guarda Cínica** (`lambert_4`): fórmula `(a.atk * 1.0) + (a.mat * 1.0) + 70` | Custo `32%` | CD `12000ms` | Alcance `0px` | Alvo `self` | Efeito `shield` (5000ms) | VFX `pvfx:holy/shield-bubble`
  - Slot 5 **Sinal Yrden: Armadilha** (`lambert_5`): fórmula `(a.mat * 1.6 + a.atk * 0.5) - (b.mdf * 0.5)` | Custo `40%` | CD `14000ms` | Alcance `170px` | Alvo `area_target` | Efeito `root` (2000ms) | VFX `pvfx:arcane/rune-trap`
  - Slot 6 **Sinal Axii: Isca Mental** (`lambert_6`): fórmula `(a.atk * 1.8) - (b.def * 0.5)` | Custo `45%` | CD `16000ms` | Alcance `230px` | Alvo `nearest` | Efeito `stun` (2000ms) | VFX `pvfx:status/stun-stars`
  - Slot 7 **Sinal Igni: Estopim** (`lambert_7`): fórmula `(a.mat * 2.0 + a.atk * 0.6) - (b.mdf * 0.5)` | Custo `52%` | CD `20000ms` | Alcance `200px` | Alvo `area_target` | Efeito `detonate_traps` (0ms) | VFX `pvfx:explosions/fire-nova`
  - Slot 8 **Saraivada Glacial de Besta** (`lambert_8`): fórmula `(a.atk * 2.0 + a.mat * 1.8) - (b.mdf * 0.7)` | Custo `75%` | CD `40000ms` | Alcance `220px` | Alvo `area_target` | Efeito `freeze` (2500ms) | VFX `pvfx:ice/icicle-rain`

| Lv | Natural (HP / EN / ATK / MATK / DEF / MDEF / Crit / Esq / Spd / DPS) | Full Equip +10 (HP / ATK / MATK / DEF / MDEF / Crit / Spd / DPS) |
| :-: | :--- | :--- |
| **1** | 475 / 195 / 59 / 30 / 16 / 14 / 21% / 13% / 130 / **94** | 1941 / 275 / 57 / 136 / 108 / 21% / 126 / **475** |
| **10** | 874 / 333 / 114 / 59 / 32 / 29 / 23% / 14% / 136 / **186** | 2340 / 330 / 86 / 152 / 123 / 23% / 132 / **585** |
| **20** | 1318 / 487 / 176 / 92 / 51 / 45 / 24% / 15% / 142 / **291** | 2784 / 392 / 119 / 171 / 139 / 24% / 138 / **708** |
| **30** | 1762 / 640 / 239 / 124 / 69 / 62 / 26% / 17% / 148 / **405** | 3228 / 455 / 151 / 189 / 156 / 26% / 144 / **845** |
| **40** | 2206 / 794 / 303 / 157 / 87 / 78 / 28% / 18% / 154 / **526** | 3672 / 519 / 184 / 207 / 172 / 28% / 150 / **992** |
| **50** | 2650 / 948 / 367 / 189 / 105 / 95 / 30% / 19% / 160 / **654** | 4116 / 583 / 216 / 225 / 189 / 30% / 156 / **1147** |
| **60** | 3094 / 1101 / 431 / 221 / 123 / 112 / 31% / 20% / 166 / **781** | 4560 / 647 / 248 / 243 / 206 / 31% / 162 / **1297** |
| **70** | 3538 / 1255 / 496 / 254 / 141 / 128 / 33% / 21% / 172 / **922** | 5004 / 712 / 281 / 261 / 222 / 33% / 168 / **1470** |
| **80** | 3982 / 1408 / 561 / 286 / 159 / 145 / 35% / 23% / 177 / **1071** | 5448 / 777 / 313 / 279 / 239 / 35% / 173 / **1653** |
| **90** | 4426 / 1562 / 626 / 319 / 178 / 161 / 36% / 24% / 183 / **1217** | 5892 / 842 / 346 / 298 / 255 / 36% / 179 / **1826** |
| **95** | 4647 / 1639 / 658 / 335 / 187 / 169 / 37% / 25% / 186 / **1297** | 6113 / 874 / 362 / 307 / 263 / 37% / 182 / **1924** |
| **100*** | 4869 / 1715 / 691 / 351 / 196 / 178 / 38% / 25% / 189 / **1381** | 6335 / 907 / 378 / 316 / 272 / 38% / 185 / **2027** |
| **115*** | 5535 / 1946 / 788 / 400 / 223 / 202 / 41% / 27% / 197 / **1646** | 7001 / 1004 / 427 / 343 / 296 / 41% / 193 / **2352** |
| **125*** | 5979 / 2099 / 854 / 432 / 241 / 219 / 43% / 28% / 203 / **1834** | 7445 / 1070 / 459 / 361 / 313 / 43% / 199 / **2584** |
| **135*** | 6423 / 2253 / 919 / 465 / 259 / 236 / 44% / 29% / 208 / **2012** | 7889 / 1135 / 492 / 379 / 330 / 44% / 204 / **2796** |
| **150*** | 7089 / 2483 / 1017 / 513 / 287 / 260 / 47% / 31% / 216 / **2324** | 8555 / 1233 / 540 / 407 / 354 / 47% / 212 / **3178** |

### Letho de Gulet (`letho`) — O Regicida da Víbora
- **Papel/Arquétipo:** `Bruxo` / `Colosso & Veneno` | **Foco:** Físico | **Vel. Ataque Base:** `820ms` | **Crit Base:** `15%` (`170%`) | **Esquiva Base:** `9%`
- **Descrição:** Força bruta da Escola da Víbora com lâminas pesadas e venenos. Derruba alvos com golpes esmagadores e dano contínuo.
- **Curvas (Lv 1 -> Lv 99):** hp(650->7444, g=1.02) | energy(205->1820, g=1) | physAtk(58->429, g=1.02) | magicAtk(30->244, g=1) | physDef(36->324, g=1) | magicDef(33->277, g=1) | speed(118->170, g=0.95)
- **Habilidades:**
  - Slot 1 **Corte da Víbora** (`letho_1`): fórmula `(a.atk * 0.95) - (b.def * 0.35)` | Custo `0%` | CD `900ms` | Alcance `65px` | Alvo `single` | Efeito `poison` (5000ms) | VFX `pvfx:melee/dagger-slash`
  - Slot 2 **Sinal Yrden: Sombra da Víbora** (`letho_2`): fórmula `(a.atk * 1.45 + a.mat * 0.70)` | Custo `18%` | CD `5500ms` | Alcance `190px` | Alvo `nearest` | Efeito `root` (3000ms) | VFX `pvfx:arcane/rune-trap`
  - Slot 3 **Sinal Aard: Onda Sísmica** (`letho_3`): fórmula `(a.mat * 1.40 + a.atk * 0.70)` | Custo `25%` | CD `9000ms` | Alcance `190px` | Alvo `nearest` | Efeito `knockback` (2000ms) | VFX `pvfx:impacts/shockwave-ring`
  - Slot 4 **Sinal Quen: Couraça de Obsidiana** (`letho_4`): fórmula `(a.atk * 1.2) + (a.mat * 1.0) + 90` | Custo `32%` | CD `13000ms` | Alcance `0px` | Alvo `self` | Efeito `shield` (5000ms) | VFX `pvfx:holy/barrier-block`
  - Slot 5 **Sinal Igni: Fogo de Nilfgaard** (`letho_5`): fórmula `(a.mat * 1.75 + a.atk * 0.80)` | Custo `40%` | CD `14500ms` | Alcance `190px` | Alvo `nearest` | Efeito `armor_shred` (4000ms) | VFX `pvfx:fire/flamethrower`
  - Slot 6 **Respiração da Víbora** (`letho_6`): fórmula `(hp_base * 0.10) + (a.mat * 0.8)` | Custo `45%` | CD `18000ms` | Alcance `0px` | Alvo `self` | Efeito `cleanse_and_heal` (5000ms) | VFX `pvfx:holy/purify`
  - Slot 7 **Sinal Axii: Domínio do Regicida** (`letho_7`): fórmula `(a.mat * 1.90 + a.atk * 0.75)` | Custo `52%` | CD `20000ms` | Alcance `190px` | Alvo `nearest` | Efeito `stun` (2000ms) | VFX `pvfx:shadow/doom-mark`
  - Slot 8 **Execução do Regicida** (`letho_8`): fórmula `(a.atk * 3.8) - (b.def * 0.6)` | Custo `75%` | CD `40000ms` | Alcance `75px` | Alvo `nearest` | Efeito `execute` (0ms) | VFX `pvfx:melee/scythe-reap`

| Lv | Natural (HP / EN / ATK / MATK / DEF / MDEF / Crit / Esq / Spd / DPS) | Full Equip +10 (HP / ATK / MATK / DEF / MDEF / Crit / Spd / DPS) |
| :-: | :--- | :--- |
| **1** | 650 / 205 / 58 / 30 / 36 / 33 / 15% / 9% / 118 / **78** | 2116 / 274 / 57 / 156 / 127 / 15% / 114 / **392** |
| **10** | 1245 / 353 / 90 / 50 / 62 / 55 / 16% / 10% / 123 / **123** | 2711 / 306 / 77 / 182 / 149 / 16% / 119 / **444** |
| **20** | 1925 / 518 / 128 / 71 / 92 / 80 / 18% / 11% / 129 / **178** | 3391 / 344 / 98 / 212 / 174 / 18% / 125 / **512** |
| **30** | 2612 / 683 / 165 / 93 / 121 / 105 / 19% / 12% / 134 / **232** | 4078 / 381 / 120 / 241 / 199 / 19% / 130 / **576** |
| **40** | 3304 / 848 / 203 / 115 / 151 / 130 / 20% / 13% / 140 / **289** | 4770 / 419 / 142 / 271 / 224 / 20% / 136 / **644** |
| **50** | 4000 / 1013 / 241 / 137 / 180 / 155 / 22% / 14% / 145 / **350** | 5466 / 457 / 164 / 300 / 249 / 22% / 141 / **720** |
| **60** | 4699 / 1177 / 279 / 159 / 209 / 180 / 23% / 14% / 150 / **411** | 6165 / 495 / 186 / 329 / 274 / 23% / 146 / **792** |
| **70** | 5400 / 1342 / 317 / 181 / 239 / 205 / 24% / 15% / 155 / **474** | 6866 / 533 / 208 / 359 / 299 / 24% / 151 / **868** |
| **80** | 6103 / 1507 / 356 / 203 / 268 / 230 / 25% / 16% / 160 / **539** | 7569 / 572 / 230 / 388 / 324 / 25% / 156 / **947** |
| **90** | 6808 / 1672 / 394 / 224 / 298 / 255 / 27% / 17% / 165 / **612** | 8274 / 610 / 251 / 418 / 349 / 27% / 161 / **1039** |
| **95** | 7161 / 1754 / 414 / 235 / 312 / 267 / 27% / 18% / 168 / **645** | 8627 / 630 / 262 / 432 / 361 / 27% / 164 / **1077** |
| **100*** | 7515 / 1836 / 433 / 246 / 327 / 279 / 28% / 18% / 171 / **682** | 8981 / 649 / 273 / 447 / 373 / 28% / 167 / **1124** |
| **115*** | 8577 / 2084 / 491 / 279 / 371 / 317 / 30% / 19% / 178 / **796** | 10043 / 707 / 306 / 491 / 411 / 30% / 174 / **1266** |
| **125*** | 9287 / 2248 / 530 / 301 / 400 / 342 / 31% / 20% / 183 / **873** | 10753 / 746 / 328 / 520 / 436 / 31% / 179 / **1358** |
| **135*** | 9998 / 2413 / 568 / 323 / 430 / 367 / 33% / 21% / 188 / **958** | 11464 / 784 / 350 / 550 / 461 / 33% / 184 / **1467** |
| **150*** | 11067 / 2660 / 627 / 355 / 474 / 404 / 35% / 23% / 195 / **1091** | 12533 / 843 / 382 / 594 / 498 / 35% / 191 / **1633** |

### Morkvarg (`morkvarg`) — O Flagelo de Freya
- **Papel/Arquétipo:** `Predador` / `Regeneração & Sangramento` | **Foco:** Físico | **Vel. Ataque Base:** `720ms` | **Crit Base:** `11%` (`155%`) | **Esquiva Base:** `7%`
- **Descrição:** Fera amaldiçoada de ataque implacável com garras e regeneração contínua. Rasga inimigos com sangramento profundo.
- **Curvas (Lv 1 -> Lv 99):** hp(465->5235, g=1) | energy(295->2650, g=1) | physAtk(44->624, g=1) | magicAtk(22->270, g=1) | physDef(16->204, g=1) | magicDef(14->176, g=1) | speed(118->168, g=0.95)
- **Habilidades:**
  - Slot 1 **Garra de Hindarsfjall** (`morkvarg_1`): fórmula `(a.atk * 1.0) - (b.def * 0.35)` | Custo `0%` | CD `900ms` | Alcance `65px` | Alvo `single` | Efeito `bleed` (5000ms) | VFX `pvfx:melee/shadow-claw`
  - Slot 2 **Mordida Voraz** (`morkvarg_2`): fórmula `(a.atk * 1.65) - (b.def * 0.5)` | Custo `18%` | CD `5000ms` | Alcance `65px` | Alvo `nearest` | Efeito `drain` (0ms) | VFX `pvfx:impacts/blood-splat`
  - Slot 3 **Uivo do Jardim de Freya** (`morkvarg_3`): fórmula `(a.atk * 1.45 + a.mat * 0.65)` | Custo `25%` | CD `9500ms` | Alcance `90px` | Alvo `nearest` | Efeito `drain` (4000ms) | VFX `pvfx:telegraphs/boss-roar-wave`
  - Slot 4 **Salto Predatório** (`morkvarg_4`): fórmula `(a.atk * 1.7) - (b.def * 0.5)` | Custo `32%` | CD `12000ms` | Alcance `160px` | Alvo `line` | Efeito `dash_stun` (1000ms) | VFX `pvfx:movement/air-dash-burst`
  - Slot 5 **Dilaceração Selvagem** (`morkvarg_5`): fórmula `(a.atk * 1.85 + a.mat * 0.85)` | Custo `40%` | CD `14000ms` | Alcance `90px` | Alvo `nearest` | Efeito `drain` (5000ms) | VFX `pvfx:shadow/blood-nova`
  - Slot 6 **Faro de Sangue** (`morkvarg_6`): fórmula `0` | Custo `45%` | CD `17000ms` | Alcance `0px` | Alvo `self` | Efeito `speed_buff` (5000ms) | VFX `pvfx:status/haste`
  - Slot 7 **Frenesi Amaldiçoado** (`morkvarg_7`): fórmula `(a.atk * 2.4) - (b.def * 0.5)` | Custo `52%` | CD `19000ms` | Alcance `70px` | Alvo `nearest` | Efeito `bleed_amp` (10000ms) | VFX `pvfx:shadow/blood-slash`
  - Slot 8 **Transformação: Lobisomem** (`morkvarg_8`): fórmula `(a.atk * 2.5 + a.mat * 1.0) - (b.def * 0.6)` | Custo `75%` | CD `45000ms` | Alcance `0px` | Alvo `self` | Efeito `transform` (15000ms) | VFX `pvfx:status/berserk`

| Lv | Natural (HP / EN / ATK / MATK / DEF / MDEF / Crit / Esq / Spd / DPS) | Full Equip +10 (HP / ATK / MATK / DEF / MDEF / Crit / Spd / DPS) |
| :-: | :--- | :--- |
| **1** | 465 / 295 / 44 / 22 / 16 / 14 / 15% / 7% / 118 / **66** | 1931 / 260 / 49 / 136 / 108 / 15% / 114 / **416** |
| **10** | 903 / 511 / 97 / 45 / 33 / 29 / 15% / 8% / 123 / **146** | 2369 / 313 / 72 / 153 / 123 / 15% / 119 / **502** |
| **20** | 1390 / 752 / 156 / 70 / 52 / 45 / 16% / 8% / 129 / **237** | 2856 / 372 / 97 / 172 / 139 / 16% / 125 / **604** |
| **30** | 1877 / 992 / 216 / 95 / 72 / 62 / 16% / 9% / 134 / **330** | 3343 / 432 / 122 / 192 / 156 / 16% / 130 / **705** |
| **40** | 2363 / 1232 / 275 / 121 / 91 / 78 / 17% / 10% / 139 / **425** | 3829 / 491 / 148 / 211 / 172 / 17% / 135 / **812** |
| **50** | 2850 / 1473 / 334 / 146 / 110 / 95 / 18% / 11% / 144 / **522** | 4316 / 550 / 173 / 230 / 189 / 18% / 140 / **922** |
| **60** | 3337 / 1713 / 393 / 171 / 129 / 112 / 18% / 11% / 149 / **616** | 4803 / 609 / 198 / 249 / 206 / 18% / 145 / **1024** |
| **70** | 3823 / 1953 / 452 / 197 / 148 / 128 / 19% / 12% / 154 / **716** | 5289 / 668 / 224 / 268 / 222 / 19% / 150 / **1139** |
| **80** | 4310 / 2193 / 512 / 222 / 168 / 145 / 19% / 13% / 159 / **815** | 5776 / 728 / 249 / 288 / 239 / 19% / 155 / **1247** |
| **90** | 4797 / 2434 / 571 / 247 / 187 / 161 / 20% / 13% / 164 / **920** | 6263 / 787 / 274 / 307 / 255 / 20% / 160 / **1369** |
| **95** | 5040 / 2554 / 600 / 260 / 196 / 169 / 20% / 14% / 166 / **968** | 6506 / 816 / 287 / 316 / 263 / 20% / 162 / **1421** |
| **100*** | 5284 / 2674 / 630 / 273 / 206 / 178 / 20% / 14% / 168 / **1019** | 6750 / 846 / 300 / 326 / 272 / 20% / 164 / **1476** |
| **115*** | 6014 / 3034 / 719 / 310 / 235 / 202 / 21% / 15% / 176 / **1179** | 7480 / 935 / 337 / 355 / 296 / 21% / 172 / **1659** |
| **125*** | 6501 / 3275 / 778 / 336 / 254 / 219 / 21% / 16% / 181 / **1283** | 7967 / 994 / 363 / 374 / 313 / 21% / 177 / **1772** |
| **135*** | 6987 / 3515 / 837 / 361 / 273 / 236 / 22% / 17% / 185 / **1398** | 8453 / 1053 / 388 / 393 / 330 / 22% / 181 / **1907** |
| **150*** | 7717 / 3876 / 926 / 399 / 302 / 260 / 23% / 18% / 192 / **1570** | 9183 / 1142 / 426 / 422 / 354 / 23% / 188 / **2104** |

### Olgierd von Everec (`olgierd`) — O Atamã Imortal
- **Papel/Arquétipo:** `Espadachim` / `Aparar & Crítico` | **Foco:** Físico | **Vel. Ataque Base:** `730ms` | **Crit Base:** `18%` (`182%`) | **Esquiva Base:** `14%`
- **Descrição:** Duelos mortais com sabre Íris, aparos perfeitos e cortes flamejantes. Recompensa precisão com críticos devastadores.
- **Curvas (Lv 1 -> Lv 99):** hp(580->5835, g=0.95) | energy(230->2350, g=0.85) | physAtk(58->622, g=1) | magicAtk(46->424, g=1) | physDef(28->244, g=0.85) | magicDef(26->228, g=0.85) | speed(132->202, g=0.85)
- **Habilidades:**
  - Slot 1 **Corte de Sabre Redaniano** (`olgierd_1`): fórmula `(a.atk * 1.0) - (b.def * 0.35)` | Custo `0%` | CD `900ms` | Alcance `65px` | Alvo `single` | Efeito `damage` (0ms) | VFX `pvfx:melee/quickdraw-slash`
  - Slot 2 **Corte Ígneo de Iris** (`olgierd_2`): fórmula `(a.atk * 1.15 + a.mat * 0.65)` | Custo `18%` | CD `5000ms` | Alcance `95px` | Alvo `nearest` | Efeito `burn` (4000ms) | VFX `pvfx:fire/fire-dash`
  - Slot 3 **Corte Glacial de Iris** (`olgierd_3`): fórmula `(a.atk * 1.25 + a.mat * 0.75)` | Custo `25%` | CD `9000ms` | Alcance `110px` | Alvo `nearest` | Efeito `slow` (4000ms) | VFX `pvfx:ice/ice-shatter`
  - Slot 4 **Corte Trovejante de Iris** (`olgierd_4`): fórmula `(a.atk * 1.35 + a.mat * 0.85)` | Custo `32%` | CD `12000ms` | Alcance `120px` | Alvo `nearest` | Efeito `stun` (1000ms) | VFX `pvfx:lightning/arc-discharge`
  - Slot 5 **Corte Etéreo de Iris** (`olgierd_5`): fórmula `(a.atk * 1.50 + a.mat * 0.95)` | Custo `40%` | CD `14500ms` | Alcance `130px` | Alvo `nearest` | Efeito `bleed` (5000ms) | VFX `pvfx:shadow/blood-slash`
  - Slot 6 **Aparar Imortal** (`olgierd_6`): fórmula `0` | Custo `45%` | CD `16000ms` | Alcance `0px` | Alvo `self` | Efeito `parry` (5000ms) | VFX `pvfx:impacts/parry`
  - Slot 7 **Coração de Pedra** (`olgierd_7`): fórmula `0` | Custo `52%` | CD `20000ms` | Alcance `0px` | Alvo `self` | Efeito `undying` (4500ms) | VFX `pvfx:status/petrified`
  - Slot 8 **Fúria da Iris** (`olgierd_8`): fórmula `(a.atk * 3.0 + a.mat * 1.4) - (b.def * 0.4)` | Custo `75%` | CD `40000ms` | Alcance `160px` | Alvo `line` | Efeito `pierce_crit` (5000ms) | VFX `pvfx:fire/fire-dash`

| Lv | Natural (HP / EN / ATK / MATK / DEF / MDEF / Crit / Esq / Spd / DPS) | Full Equip +10 (HP / ATK / MATK / DEF / MDEF / Crit / Spd / DPS) |
| :-: | :--- | :--- |
| **1** | 580 / 230 / 58 / 46 / 28 / 26 / 18% / 14% / 132 / **91** | 2046 / 274 / 73 / 148 / 120 / 18% / 128 / **462** |
| **10** | 1124 / 509 / 110 / 81 / 56 / 53 / 21% / 16% / 141 / **179** | 2590 / 326 / 108 / 176 / 147 / 21% / 137 / **573** |
| **20** | 1686 / 756 / 167 / 119 / 82 / 76 / 23% / 18% / 149 / **279** | 3152 / 383 / 146 / 202 / 170 / 23% / 145 / **695** |
| **30** | 2233 / 983 / 225 / 158 / 105 / 98 / 25% / 20% / 157 / **386** | 3699 / 441 / 185 / 225 / 192 / 25% / 153 / **826** |
| **40** | 2770 / 1199 / 282 / 196 / 127 / 118 / 27% / 22% / 164 / **498** | 4236 / 498 / 223 / 247 / 212 / 27% / 160 / **964** |
| **50** | 3300 / 1406 / 340 / 235 / 148 / 138 / 29% / 24% / 171 / **617** | 4766 / 556 / 262 / 268 / 232 / 29% / 167 / **1111** |
| **60** | 3825 / 1607 / 398 / 274 / 168 / 157 / 31% / 26% / 177 / **743** | 5291 / 614 / 301 / 288 / 251 / 31% / 173 / **1266** |
| **70** | 4345 / 1803 / 455 / 312 / 188 / 176 / 33% / 27% / 184 / **874** | 5811 / 671 / 339 / 308 / 270 / 33% / 180 / **1429** |
| **80** | 4862 / 1995 / 513 / 351 / 208 / 194 / 35% / 29% / 190 / **1015** | 6328 / 729 / 378 / 328 / 288 / 35% / 186 / **1603** |
| **90** | 5375 / 2183 / 570 / 389 / 227 / 212 / 36% / 31% / 196 / **1152** | 6841 / 786 / 416 / 347 / 306 / 36% / 192 / **1767** |
| **95** | 5631 / 2276 / 599 / 409 / 236 / 221 / 37% / 31% / 200 / **1227** | 7097 / 815 / 436 / 356 / 315 / 37% / 196 / **1860** |
| **100*** | 5886 / 2368 / 628 / 428 / 246 / 230 / 38% / 32% / 203 / **1305** | 7352 / 844 / 455 / 366 / 324 / 38% / 199 / **1956** |
| **115*** | 6647 / 2641 / 714 / 486 / 274 / 256 / 41% / 34% / 212 / **1552** | 8113 / 930 / 513 / 394 / 350 / 41% / 208 / **2261** |
| **125*** | 7151 / 2819 / 772 / 524 / 292 / 273 / 42% / 36% / 217 / **1715** | 8617 / 988 / 551 / 412 / 367 / 42% / 213 / **2456** |
| **135*** | 7654 / 2996 / 829 / 563 / 310 / 290 / 44% / 37% / 223 / **1895** | 9120 / 1045 / 590 / 430 / 384 / 44% / 219 / **2679** |
| **150*** | 8404 / 3257 / 916 / 621 / 336 / 314 / 47% / 40% / 232 / **2193** | 9870 / 1132 / 648 / 456 / 408 / 47% / 228 / **3045** |

### Priscilla (`priscilla`) — Callonetta
- **Papel/Arquétipo:** `Bardo` / `Cura & Controle` | **Foco:** Mágico / Sinais | **Vel. Ataque Base:** `820ms` | **Crit Base:** `10%` (`150%`) | **Esquiva Base:** `8%`
- **Descrição:** Melodias restauradoras que curam aliados e desaceleram inimigos. Ideal para sustentar grupos em lutas longas contra bosses.
- **Curvas (Lv 1 -> Lv 99):** hp(595->5472, g=1.02) | energy(235->2100, g=1) | physAtk(26->348, g=1) | magicAtk(36->586, g=1) | physDef(18->185, g=1) | magicDef(22->220, g=1) | speed(118->168, g=0.95)
- **Habilidades:**
  - Slot 1 **Nota Cristalina** (`priscilla_1`): fórmula `(a.mat * 1.0) - (b.mdf * 0.35)` | Custo `0%` | CD `1000ms` | Alcance `220px` | Alvo `single` | Efeito `damage` (0ms) | VFX `pvfx:emotes/music-notes`
  - Slot 2 **A Tempestade do Lobo** (`priscilla_2`): fórmula `(a.mat * 0.45) + 30` | Custo `18%` | CD `6000ms` | Alcance `0px` | Alvo `aoe_self` | Efeito `heal_over_time` (5000ms) | VFX `pvfx:holy/regen-aura`
  - Slot 3 **Acorde Dissonante** (`priscilla_3`): fórmula `(a.mat * 1.6) - (b.mdf * 0.5)` | Custo `25%` | CD `9000ms` | Alcance `200px` | Alvo `area_target` | Efeito `slow` (3000ms) | VFX `pvfx:wind/sonic-boom`
  - Slot 4 **Valsa do Palco** (`priscilla_4`): fórmula `(a.mat * 1.4) + 75` | Custo `32%` | CD `12000ms` | Alcance `140px` | Alvo `line` | Efeito `dash_shield` (5000ms) | VFX `pvfx:wind/petal-gust`
  - Slot 5 **Eco Melancólico** (`priscilla_5`): fórmula `(a.mat * 2.0) - (b.mdf * 0.5)` | Custo `40%` | CD `14500ms` | Alcance `200px` | Alvo `area_target` | Efeito `heal_and_aoe_damage` (0ms) | VFX `pvfx:holy/holy-nova`
  - Slot 6 **Harmonia de Novigrad** (`priscilla_6`): fórmula `(a.mat * 1.45) + 85` | Custo `45%` | CD `18000ms` | Alcance `0px` | Alvo `aoe_self` | Efeito `shield` (5000ms) | VFX `pvfx:status/blessed`
  - Slot 7 **Silêncio do Teatro** (`priscilla_7`): fórmula `(a.mat * 2.1) - (b.mdf * 0.5)` | Custo `52%` | CD `20000ms` | Alcance `220px` | Alvo `nearest` | Efeito `silence` (3000ms) | VFX `pvfx:status/silenced`
  - Slot 8 **Serenata Eterna** (`priscilla_8`): fórmula `(a.mat * 3.2) + 180` | Custo `75%` | CD `42000ms` | Alcance `0px` | Alvo `aoe_self` | Efeito `cleanse_heal_aoe` (6000ms) | VFX `pvfx:holy/sanctuary`

| Lv | Natural (HP / EN / ATK / MATK / DEF / MDEF / Crit / Esq / Spd / DPS) | Full Equip +10 (HP / ATK / MATK / DEF / MDEF / Crit / Spd / DPS) |
| :-: | :--- | :--- |
| **1** | 595 / 235 / 26 / 36 / 18 / 22 / 10% / 8% / 118 / **46** | 1387 / 26 / 256 / 132 / 150 / 10% / 132 / **333** |
| **10** | 1022 / 406 / 56 / 87 / 33 / 40 / 11% / 9% / 123 / **112** | 1814 / 56 / 307 / 147 / 168 / 11% / 137 / **403** |
| **20** | 1510 / 597 / 88 / 143 / 50 / 60 / 12% / 10% / 129 / **186** | 2302 / 88 / 363 / 164 / 188 / 12% / 143 / **481** |
| **30** | 2003 / 787 / 121 / 199 / 67 / 81 / 12% / 10% / 134 / **259** | 2795 / 121 / 419 / 181 / 209 / 12% / 148 / **557** |
| **40** | 2500 / 977 / 154 / 255 / 84 / 101 / 13% / 11% / 139 / **335** | 3292 / 154 / 475 / 198 / 229 / 13% / 153 / **638** |
| **50** | 3000 / 1168 / 187 / 311 / 102 / 121 / 14% / 12% / 144 / **413** | 3792 / 187 / 531 / 216 / 249 / 14% / 158 / **721** |
| **60** | 3502 / 1358 / 220 / 367 / 119 / 141 / 15% / 13% / 149 / **491** | 4294 / 220 / 587 / 233 / 269 / 15% / 163 / **805** |
| **70** | 4005 / 1548 / 253 / 423 / 136 / 161 / 16% / 14% / 154 / **572** | 4797 / 253 / 643 / 250 / 289 / 16% / 168 / **892** |
| **80** | 4510 / 1738 / 286 / 479 / 153 / 182 / 16% / 14% / 159 / **650** | 5302 / 286 / 699 / 267 / 310 / 16% / 173 / **972** |
| **90** | 5016 / 1929 / 318 / 535 / 170 / 202 / 17% / 15% / 164 / **733** | 5808 / 318 / 755 / 284 / 330 / 17% / 178 / **1063** |
| **95** | 5269 / 2024 / 335 / 564 / 178 / 212 / 18% / 16% / 166 / **779** | 6061 / 335 / 784 / 292 / 340 / 18% / 180 / **1114** |
| **100*** | 5523 / 2119 / 351 / 592 / 187 / 222 / 18% / 16% / 168 / **819** | 6315 / 351 / 812 / 301 / 350 / 18% / 182 / **1156** |
| **115*** | 6285 / 2404 / 401 / 676 / 212 / 252 / 19% / 17% / 176 / **948** | 7077 / 401 / 896 / 326 / 380 / 19% / 190 / **1294** |
| **125*** | 6795 / 2595 / 433 / 732 / 229 / 273 / 20% / 18% / 181 / **1039** | 7587 / 433 / 952 / 343 / 401 / 20% / 195 / **1393** |
| **135*** | 7305 / 2785 / 466 / 788 / 246 / 293 / 21% / 19% / 185 / **1130** | 8097 / 466 / 1008 / 360 / 421 / 21% / 199 / **1493** |
| **150*** | 8072 / 3071 / 516 / 872 / 272 / 323 / 22% / 20% / 192 / **1269** | 8864 / 516 / 1092 / 386 / 451 / 22% / 206 / **1642** |

### Régis (`regis`) — O Boticário de Dillingen
- **Papel/Arquétipo:** `Vampiro` / `Alquimista & Dreno` | **Foco:** Físico | **Vel. Ataque Base:** `740ms` | **Crit Base:** `20%` (`208%`) | **Esquiva Base:** `19%`
- **Descrição:** Combina frascos corrosivos com drenagem vital em média distância. Enfraquece a defesa inimiga enquanto sustenta a si mesmo.
- **Curvas (Lv 1 -> Lv 99):** hp(510->5563, g=1.08) | energy(220->2186, g=1.08) | physAtk(56->432, g=1.25) | magicAtk(52->627, g=1.08) | physDef(22->208, g=1.08) | magicDef(24->290, g=1.08) | speed(142->176, g=1.25)
- **Habilidades:**
  - Slot 1 **Toque Corrosivo** (`regis_1`): fórmula `(a.mat * 1.0) - (b.mdf * 0.35)` | Custo `0%` | CD `1000ms` | Alcance `200px` | Alvo `single` | Efeito `armor_shred` (2500ms) | VFX `pvfx:nature/acid-spit`
  - Slot 2 **Garras do Ancião** (`regis_2`): fórmula `(a.mat * 1.1 + a.atk * 0.7) - (b.mdf * 0.45)` | Custo `18%` | CD `5500ms` | Alcance `70px` | Alvo `nearest` | Efeito `drain` (0ms) | VFX `pvfx:melee/shadow-claw`
  - Slot 3 **Contra-Ataque Vampírico** (`regis_3`): fórmula `0` | Custo `25%` | CD `9500ms` | Alcance `0px` | Alvo `self` | Efeito `parry` (2500ms) | VFX `pvfx:impacts/parry`
  - Slot 4 **Forma Etérea** (`regis_4`): fórmula `(a.mat * 1.4) - (b.mdf * 0.45)` | Custo `32%` | CD `12000ms` | Alcance `160px` | Alvo `line` | Efeito `dash` (0ms) | VFX `pvfx:shadow/shadow-step`
  - Slot 5 **Revoada de Morcegos** (`regis_5`): fórmula `(a.mat * 2.2) - (b.mdf * 0.6)` | Custo `40%` | CD `14500ms` | Alcance `220px` | Alvo `area_target` | Efeito `knockback` (600ms) | VFX `pvfx:custom/bat-swarm`
  - Slot 6 **Transmutação Sanguínea** (`regis_6`): fórmula `(a.mat * 1.8) + 100` | Custo `45%` | CD `18000ms` | Alcance `200px` | Alvo `nearest` | Efeito `cleanse_and_heal` (5000ms) | VFX `pvfx:holy/purify`
  - Slot 7 **Transfusão Sanguínea** (`regis_7`): fórmula `(a.mat * 2.0) - (b.mdf * 0.5)` | Custo `52%` | CD `20000ms` | Alcance `180px` | Alvo `nearest` | Efeito `blood_transfusion` (0ms) | VFX `pvfx:shadow/soul-drain`
  - Slot 8 **Frenesi de Tesham Mutna** (`regis_8`): fórmula `(a.mat * 3.1) - (b.mdf * 0.7)` | Custo `75%` | CD `45000ms` | Alcance `0px` | Alvo `aoe_self` | Efeito `lifesteal_party_aoe` (5000ms) | VFX `pvfx:shadow/blood-nova`

| Lv | Natural (HP / EN / ATK / MATK / DEF / MDEF / Crit / Esq / Spd / DPS) | Full Equip +10 (HP / ATK / MATK / DEF / MDEF / Crit / Spd / DPS) |
| :-: | :--- | :--- |
| **1** | 510 / 220 / 56 / 52 / 22 / 24 / 20% / 19% / 142 / **92** | 1976 / 272 / 79 / 142 / 118 / 20% / 138 / **481** |
| **10** | 893 / 369 / 75 / 96 / 36 / 44 / 21% / 20% / 144 / **125** | 2359 / 291 / 123 / 156 / 138 / 21% / 140 / **521** |
| **20** | 1369 / 554 / 104 / 150 / 54 / 69 / 21% / 20% / 146 / **173** | 2835 / 320 / 177 / 174 / 163 / 21% / 142 / **574** |
| **30** | 1866 / 748 / 138 / 206 / 72 / 95 / 22% / 21% / 149 / **232** | 3332 / 354 / 233 / 192 / 189 / 22% / 145 / **645** |
| **40** | 2378 / 947 / 175 / 265 / 91 / 122 / 23% / 22% / 153 / **298** | 3844 / 391 / 292 / 211 / 216 / 23% / 149 / **723** |
| **50** | 2900 / 1150 / 214 / 324 / 110 / 150 / 24% / 23% / 156 / **370** | 4366 / 430 / 351 / 230 / 244 / 24% / 152 / **807** |
| **60** | 3431 / 1357 / 255 / 384 / 130 / 178 / 25% / 24% / 160 / **446** | 4897 / 471 / 411 / 250 / 272 / 25% / 156 / **897** |
| **70** | 3969 / 1566 / 299 / 446 / 149 / 206 / 26% / 25% / 164 / **530** | 5435 / 515 / 473 / 269 / 300 / 26% / 160 / **996** |
| **80** | 4514 / 1778 / 343 / 508 / 169 / 235 / 28% / 27% / 168 / **622** | 5980 / 559 / 535 / 289 / 329 / 28% / 164 / **1111** |
| **90** | 5064 / 1992 / 389 / 570 / 190 / 264 / 29% / 28% / 172 / **715** | 6530 / 605 / 597 / 310 / 358 / 29% / 168 / **1221** |
| **95** | 5341 / 2099 / 413 / 602 / 200 / 278 / 29% / 28% / 174 / **760** | 6807 / 629 / 629 / 320 / 372 / 29% / 170 / **1272** |
| **100*** | 5619 / 2208 / 437 / 633 / 210 / 293 / 30% / 29% / 176 / **814** | 7085 / 653 / 660 / 330 / 387 / 30% / 172 / **1338** |
| **115*** | 6460 / 2535 / 510 / 729 / 241 / 337 / 32% / 31% / 183 / **976** | 7926 / 726 / 756 / 361 / 431 / 32% / 179 / **1534** |
| **125*** | 7025 / 2755 / 561 / 793 / 262 / 367 / 33% / 32% / 188 / **1088** | 8491 / 777 / 820 / 382 / 461 / 33% / 184 / **1667** |
| **135*** | 7594 / 2976 / 612 / 858 / 283 / 397 / 35% / 34% / 192 / **1218** | 9060 / 828 / 885 / 403 / 491 / 35% / 188 / **1828** |
| **150*** | 8454 / 3311 / 691 / 956 / 314 / 442 / 37% / 36% / 199 / **1411** | 9920 / 907 / 983 / 434 / 536 / 37% / 195 / **2060** |

### Shani (`shani`) — Cirurgiã de Oxenfurt
- **Papel/Arquétipo:** `Médica` / `Cura & Purificação` | **Foco:** Mágico / Sinais | **Vel. Ataque Base:** `880ms` | **Crit Base:** `10%` (`150%`) | **Esquiva Base:** `8%`
- **Descrição:** Especialista em cura direta, remoção de debuffs e proteção vital. Mantém tanques de pé com bandagens e tônicos de campo.
- **Curvas (Lv 1 -> Lv 99):** hp(590->5477, g=1.02) | energy(285->2580, g=1) | physAtk(24->404, g=1) | magicAtk(38->492, g=1) | physDef(19->190, g=1) | magicDef(24->240, g=1) | speed(118->168, g=0.95)
- **Habilidades:**
  - Slot 1 **Incisão Venenosa** (`shani_1`): fórmula `(a.atk * 0.95 + a.mat * 0.35)` | Custo `0%` | CD `900ms` | Alcance `80px` | Alvo `single` | Efeito `poison` (6000ms) | VFX `pvfx:melee/dagger-slash`
  - Slot 2 **Curativo de Campo** (`shani_2`): fórmula `(a.mat * 2.25) + 145` | Custo `18%` | CD `5000ms` | Alcance `220px` | Alvo `nearest` | Efeito `cleanse_and_heal` (500ms) | VFX `pvfx:holy/holy-heal`
  - Slot 3 **Golpe Arterial** (`shani_3`): fórmula `(a.atk * 1.45 + a.mat * 0.65)` | Custo `25%` | CD `9000ms` | Alcance `85px` | Alvo `nearest` | Efeito `bleed` (6000ms) | VFX `pvfx:impacts/blood-splat`
  - Slot 4 **Tenda de Socorros** (`shani_4`): fórmula `(a.mat * 0.85) + 55` | Custo `32%` | CD `12000ms` | Alcance `0px` | Alvo `aoe_self` | Efeito `heal_over_time` (6000ms) | VFX `pvfx:nature/bloom-heal`
  - Slot 5 **Lâmina Tóxica** (`shani_5`): fórmula `(a.atk * 1.35 + a.mat * 1.15)` | Custo `40%` | CD `14500ms` | Alcance `90px` | Alvo `nearest` | Efeito `poison_and_antiheal` (6000ms) | VFX `pvfx:melee/dagger-slash`
  - Slot 6 **Sutura de Emergência** (`shani_6`): fórmula `(a.mat * 2.5) + 170` | Custo `45%` | CD `18000ms` | Alcance `220px` | Alvo `nearest` | Efeito `heal` (6000ms) | VFX `pvfx:ui/heal-plus`
  - Slot 7 **Execução Cirúrgica** (`shani_7`): fórmula `(a.atk * 1.85 + a.mat * 1.25)` | Custo `52%` | CD `20000ms` | Alcance `90px` | Alvo `nearest` | Efeito `damage` (8000ms) | VFX `pvfx:impacts/crit-hit`
  - Slot 8 **Milagre de Brenna** (`shani_8`): fórmula `(a.mat * 3.8) + 260` | Custo `75%` | CD `45000ms` | Alcance `0px` | Alvo `aoe_self` | Efeito `mass_heal_immunity` (5000ms) | VFX `pvfx:holy/sanctuary`

| Lv | Natural (HP / EN / ATK / MATK / DEF / MDEF / Crit / Esq / Spd / DPS) | Full Equip +10 (HP / ATK / MATK / DEF / MDEF / Crit / Spd / DPS) |
| :-: | :--- | :--- |
| **1** | 590 / 285 / 24 / 38 / 19 / 24 / 10% / 8% / 118 / **45** | 1382 / 24 / 258 / 133 / 152 / 10% / 132 / **313** |
| **10** | 1018 / 496 / 59 / 80 / 35 / 44 / 11% / 9% / 123 / **96** | 1810 / 59 / 300 / 149 / 172 / 11% / 137 / **367** |
| **20** | 1507 / 730 / 98 / 126 / 52 / 66 / 12% / 10% / 129 / **153** | 2299 / 98 / 346 / 166 / 194 / 12% / 143 / **428** |
| **30** | 2001 / 964 / 136 / 172 / 70 / 88 / 12% / 10% / 134 / **209** | 2793 / 136 / 392 / 184 / 216 / 12% / 148 / **486** |
| **40** | 2499 / 1198 / 175 / 219 / 87 / 110 / 13% / 11% / 139 / **268** | 3291 / 175 / 439 / 201 / 238 / 13% / 153 / **549** |
| **50** | 3000 / 1433 / 214 / 265 / 105 / 132 / 14% / 12% / 144 / **328** | 3792 / 214 / 485 / 219 / 260 / 14% / 158 / **614** |
| **60** | 3502 / 1667 / 253 / 311 / 122 / 154 / 15% / 13% / 149 / **388** | 4294 / 253 / 531 / 236 / 282 / 15% / 163 / **679** |
| **70** | 4007 / 1901 / 292 / 358 / 139 / 176 / 16% / 14% / 154 / **451** | 4799 / 292 / 578 / 253 / 304 / 16% / 168 / **747** |
| **80** | 4513 / 2135 / 330 / 404 / 157 / 198 / 16% / 14% / 159 / **511** | 5305 / 330 / 624 / 271 / 326 / 16% / 173 / **809** |
| **90** | 5020 / 2369 / 369 / 450 / 174 / 220 / 17% / 15% / 164 / **575** | 5812 / 369 / 670 / 288 / 348 / 17% / 178 / **879** |
| **95** | 5274 / 2486 / 388 / 473 / 183 / 231 / 18% / 16% / 166 / **609** | 6066 / 388 / 693 / 297 / 359 / 18% / 180 / **918** |
| **100*** | 5528 / 2603 / 408 / 497 / 192 / 242 / 18% / 16% / 168 / **641** | 6320 / 408 / 717 / 306 / 370 / 18% / 182 / **951** |
| **115*** | 6292 / 2955 / 466 / 566 / 218 / 275 / 19% / 17% / 176 / **740** | 7084 / 466 / 786 / 332 / 403 / 19% / 190 / **1058** |
| **125*** | 6803 / 3189 / 505 / 612 / 235 / 297 / 20% / 18% / 181 / **810** | 7595 / 505 / 832 / 349 / 425 / 20% / 195 / **1135** |
| **135*** | 7314 / 3423 / 544 / 659 / 253 / 319 / 21% / 19% / 185 / **881** | 8106 / 544 / 879 / 367 / 447 / 21% / 199 / **1213** |
| **150*** | 8083 / 3774 / 602 / 728 / 279 / 352 / 22% / 20% / 192 / **987** | 8875 / 602 / 948 / 393 / 480 / 22% / 206 / **1328** |

### Syanna (`syanna`) — A Amaldiçoada do Sol Negro
- **Papel/Arquétipo:** `Duelista` / `Veneno & Furtividade` | **Foco:** Físico | **Vel. Ataque Base:** `630ms` | **Crit Base:** `20%` (`220%`) | **Esquiva Base:** `13%`
- **Descrição:** Ataques furtivos com adagas, bestas e venenos letais. Aplica sangramento rápido e escapa antes do contra-ataque.
- **Curvas (Lv 1 -> Lv 99):** hp(515->4985, g=1) | energy(210->1880, g=1) | physAtk(52->689, g=0.98) | magicAtk(38->259, g=0.98) | physDef(22->220, g=1) | magicDef(24->240, g=1) | speed(128->184, g=0.95)
- **Habilidades:**
  - Slot 1 **Punhal de Beauclair** (`syanna_1`): fórmula `(a.atk * 0.95) - (b.def * 0.35)` | Custo `0%` | CD `900ms` | Alcance `65px` | Alvo `single` | Efeito `bleed` (5000ms) | VFX `pvfx:melee/dagger-slash`
  - Slot 2 **Lâmina Envenenada** (`syanna_2`): fórmula `(a.atk * 1.15 + a.mat * 0.70)` | Custo `18%` | CD `5000ms` | Alcance `65px` | Alvo `nearest` | Efeito `poison` (5000ms) | VFX `pvfx:status/poisoned`
  - Slot 3 **Virote Oculto** (`syanna_3`): fórmula `(a.atk * 1.05 + a.mat * 0.75)` | Custo `25%` | CD `9000ms` | Alcance `200px` | Alvo `nearest` | Efeito `root` (3000ms) | VFX `pvfx:projectiles/poison-dart`
  - Slot 4 **Névoa das Mil Fábulas** (`syanna_4`): fórmula `0` | Custo `32%` | CD `13000ms` | Alcance `0px` | Alvo `self` | Efeito `stealth` (5000ms) | VFX `pvfx:smoke/smoke-bomb`
  - Slot 5 **Chuva de Adagas** (`syanna_5`): fórmula `(a.atk * 1.35 + a.mat * 1.10)` | Custo `40%` | CD `14500ms` | Alcance `0px` | Alvo `aoe_self` | Efeito `poison_and_antiheal` (5000ms) | VFX `pvfx:melee/rapier-flurry`
  - Slot 6 **Fita Encantada** (`syanna_6`): fórmula `(a.atk * 0.85 + a.mat * 0.75) + 70` | Custo `45%` | CD `18000ms` | Alcance `0px` | Alvo `self` | Efeito `cleanse_and_shield` (5000ms) | VFX `pvfx:holy/purify`
  - Slot 7 **Golpe Traiçoeiro** (`syanna_7`): fórmula `(a.atk * 1.45 + a.mat * 1.10)` | Custo `52%` | CD `19000ms` | Alcance `150px` | Alvo `line` | Efeito `dash_crit_ready` (20000ms) | VFX `pvfx:shadow/shadow-step`
  - Slot 8 **Vingança do Sol Negro** (`syanna_8`): fórmula `(a.atk * 2.15 + a.mat * 1.65)` | Custo `75%` | CD `40000ms` | Alcance `200px` | Alvo `area_target` | Efeito `crit_bonus_poisoned` (5000ms) | VFX `pvfx:explosions/toxic-explosion`

| Lv | Natural (HP / EN / ATK / MATK / DEF / MDEF / Crit / Esq / Spd / DPS) | Full Equip +10 (HP / ATK / MATK / DEF / MDEF / Crit / Spd / DPS) |
| :-: | :--- | :--- |
| **1** | 515 / 210 / 52 / 38 / 22 / 24 / 20% / 13% / 128 / **102** | 1981 / 268 / 65 / 142 / 118 / 20% / 124 / **567** |
| **10** | 926 / 363 / 113 / 59 / 40 / 44 / 22% / 14% / 134 / **228** | 2392 / 329 / 86 / 160 / 138 / 22% / 130 / **716** |
| **20** | 1382 / 534 / 180 / 82 / 60 / 66 / 23% / 16% / 140 / **369** | 2848 / 396 / 109 / 180 / 160 / 23% / 136 / **877** |
| **30** | 1838 / 704 / 245 / 105 / 81 / 88 / 25% / 17% / 146 / **514** | 3304 / 461 / 132 / 201 / 182 / 25% / 142 / **1052** |
| **40** | 2294 / 875 / 310 / 128 / 101 / 110 / 27% / 18% / 151 / **667** | 3760 / 526 / 155 / 221 / 204 / 27% / 147 / **1236** |
| **50** | 2750 / 1045 / 375 / 150 / 121 / 132 / 29% / 20% / 157 / **828** | 4216 / 591 / 177 / 241 / 226 / 29% / 153 / **1431** |
| **60** | 3206 / 1215 / 439 / 172 / 141 / 154 / 31% / 21% / 163 / **995** | 4672 / 655 / 199 / 261 / 248 / 31% / 159 / **1633** |
| **70** | 3662 / 1386 / 504 / 195 / 161 / 176 / 33% / 22% / 168 / **1172** | 5128 / 720 / 222 / 281 / 270 / 33% / 164 / **1848** |
| **80** | 4118 / 1556 / 568 / 217 / 182 / 198 / 35% / 23% / 174 / **1356** | 5584 / 784 / 244 / 302 / 292 / 35% / 170 / **2072** |
| **90** | 4574 / 1727 / 632 / 239 / 202 / 220 / 36% / 25% / 179 / **1534** | 6040 / 848 / 266 / 322 / 314 / 36% / 175 / **2281** |
| **95** | 4803 / 1812 / 664 / 250 / 212 / 231 / 37% / 25% / 182 / **1635** | 6269 / 880 / 277 / 332 / 325 / 37% / 178 / **2405** |
| **100*** | 5031 / 1897 / 695 / 261 / 222 / 242 / 38% / 26% / 185 / **1732** | 6497 / 911 / 288 / 342 / 336 / 38% / 181 / **2523** |
| **115*** | 5715 / 2153 / 791 / 294 / 252 / 275 / 41% / 28% / 193 / **2053** | 7181 / 1007 / 321 / 372 / 369 / 41% / 189 / **2916** |
| **125*** | 6171 / 2323 / 854 / 316 / 273 / 297 / 43% / 29% / 198 / **2277** | 7637 / 1070 / 343 / 393 / 391 / 43% / 194 / **3188** |
| **135*** | 6627 / 2493 / 918 / 338 / 293 / 319 / 45% / 31% / 203 / **2513** | 8093 / 1134 / 365 / 413 / 413 / 45% / 199 / **3477** |
| **150*** | 7311 / 2749 / 1012 / 371 / 323 / 352 / 47% / 33% / 211 / **2860** | 8777 / 1228 / 398 / 443 / 446 / 47% / 207 / **3891** |

### Triss Merigold (`triss`) — A Décima Quarta da Colina
- **Papel/Arquétipo:** `Feiticeira` / `Piromante AoE` | **Foco:** Mágico / Sinais | **Vel. Ataque Base:** `880ms` | **Crit Base:** `13%` (`160%`) | **Esquiva Base:** `9%`
- **Descrição:** Incendeia o campo de batalha com bolas de fogo e meteoros. Especialista em dano em área contínuo e queimaduras.
- **Curvas (Lv 1 -> Lv 99):** hp(600->5061, g=1.02) | energy(250->2250, g=1) | physAtk(28->328, g=1) | magicAtk(50->640, g=1.02) | physDef(30->220, g=1) | magicDef(32->268, g=1) | speed(122->176, g=0.95)
- **Habilidades:**
  - Slot 1 **Centelha Ígnea** (`triss_1`): fórmula `(a.mat * 1.05) - (b.mdf * 0.35)` | Custo `0%` | CD `1000ms` | Alcance `240px` | Alvo `single` | Efeito `damage` (0ms) | VFX `pvfx:projectiles/fireball-flight`
  - Slot 2 **Labareda de Teméria** (`triss_2`): fórmula `(a.mat * 1.6) - (b.mdf * 0.5)` | Custo `18%` | CD `5000ms` | Alcance `240px` | Alvo `nearest` | Efeito `burn` (5000ms) | VFX `pvfx:fire/fireball-impact`
  - Slot 3 **Onda Incendiária** (`triss_3`): fórmula `(a.mat * 1.55) - (b.mdf * 0.45)` | Custo `25%` | CD `9000ms` | Alcance `150px` | Alvo `line` | Efeito `knockback` (2000ms) | VFX `pvfx:fire/fire-breath`
  - Slot 4 **Escudo de Brasas** (`triss_4`): fórmula `(a.mat * 1.7) + 85` | Custo `32%` | CD `12500ms` | Alcance `0px` | Alvo `self` | Efeito `shield` (5000ms) | VFX `pvfx:fire/flame-ring`
  - Slot 5 **Explosão de Sodden** (`triss_5`): fórmula `(a.mat * 2.3) - (b.mdf * 0.6)` | Custo `40%` | CD `14500ms` | Alcance `220px` | Alvo `area_target` | Efeito `stun` (1000ms) | VFX `pvfx:explosions/fire-nova`
  - Slot 6 **Cauterização Arcana** (`triss_6`): fórmula `(a.mat * 1.75) + 95` | Custo `45%` | CD `18000ms` | Alcance `200px` | Alvo `nearest` | Efeito `cleanse_and_heal` (4500ms) | VFX `pvfx:holy/holy-heal`
  - Slot 7 **Passo de Cinzas** (`triss_7`): fórmula `(a.mat * 2.1) - (b.mdf * 0.5)` | Custo `52%` | CD `20000ms` | Alcance `160px` | Alvo `line` | Efeito `blink` (0ms) | VFX `pvfx:fire/fire-dash`
  - Slot 8 **Granizo de Merigold** (`triss_8`): fórmula `(a.mat * 3.9) - (b.mdf * 0.8)` | Custo `75%` | CD `42000ms` | Alcance `240px` | Alvo `area_target` | Efeito `burn` (5000ms) | VFX `pvfx:fire/meteor-strike`

| Lv | Natural (HP / EN / ATK / MATK / DEF / MDEF / Crit / Esq / Spd / DPS) | Full Equip +10 (HP / ATK / MATK / DEF / MDEF / Crit / Spd / DPS) |
| :-: | :--- | :--- |
| **1** | 600 / 250 / 28 / 50 / 30 / 32 / 13% / 9% / 122 / **61** | 1392 / 28 / 270 / 144 / 160 / 13% / 136 / **338** |
| **10** | 991 / 434 / 56 / 102 / 47 / 54 / 14% / 10% / 128 / **126** | 1783 / 56 / 322 / 161 / 182 / 14% / 142 / **407** |
| **20** | 1437 / 638 / 86 / 161 / 67 / 78 / 15% / 11% / 133 / **201** | 2229 / 86 / 381 / 181 / 206 / 15% / 147 / **488** |
| **30** | 1888 / 842 / 117 / 220 / 86 / 102 / 17% / 12% / 139 / **279** | 2680 / 117 / 440 / 200 / 230 / 17% / 153 / **574** |
| **40** | 2343 / 1046 / 147 / 281 / 106 / 126 / 18% / 13% / 145 / **361** | 3135 / 147 / 501 / 220 / 254 / 18% / 159 / **662** |
| **50** | 2800 / 1250 / 178 / 341 / 125 / 150 / 19% / 14% / 150 / **443** | 3592 / 178 / 561 / 239 / 278 / 19% / 164 / **750** |
| **60** | 3259 / 1454 / 209 / 402 / 144 / 174 / 20% / 14% / 155 / **528** | 4051 / 209 / 622 / 258 / 302 / 20% / 169 / **843** |
| **70** | 3719 / 1658 / 239 / 463 / 164 / 198 / 21% / 15% / 161 / **616** | 4511 / 239 / 683 / 278 / 326 / 21% / 175 / **937** |
| **80** | 4181 / 1862 / 270 / 524 / 183 / 222 / 23% / 16% / 166 / **710** | 4973 / 270 / 744 / 297 / 350 / 23% / 180 / **1044** |
| **90** | 4644 / 2066 / 300 / 585 / 203 / 246 / 24% / 17% / 171 / **804** | 5436 / 300 / 805 / 317 / 374 / 24% / 185 / **1145** |
| **95** | 4875 / 2168 / 316 / 615 / 212 / 258 / 25% / 18% / 174 / **854** | 5667 / 316 / 835 / 326 / 386 / 25% / 188 / **1203** |
| **100*** | 5107 / 2270 / 331 / 646 / 222 / 270 / 25% / 18% / 177 / **899** | 5899 / 331 / 866 / 336 / 398 / 25% / 191 / **1250** |
| **115*** | 5805 / 2577 / 377 / 738 / 251 / 307 / 27% / 19% / 184 / **1054** | 6597 / 377 / 958 / 365 / 435 / 27% / 198 / **1421** |
| **125*** | 6271 / 2781 / 408 / 800 / 270 / 331 / 28% / 20% / 190 / **1159** | 7063 / 408 / 1020 / 384 / 459 / 28% / 204 / **1536** |
| **135*** | 6738 / 2985 / 438 / 862 / 290 / 355 / 29% / 21% / 195 / **1266** | 7530 / 438 / 1082 / 404 / 483 / 29% / 209 / **1654** |
| **150*** | 7440 / 3291 / 484 / 955 / 319 / 391 / 31% / 23% / 202 / **1442** | 8232 / 484 / 1175 / 433 / 519 / 31% / 216 / **1848** |

### Vlodimir von Everec (`vlodimir`) — A Alma da Festa
- **Papel/Arquétipo:** `Duelista` / `Espectral & Esquiva` | **Foco:** Físico | **Vel. Ataque Base:** `850ms` | **Crit Base:** `14%` (`162%`) | **Esquiva Base:** `16%`
- **Descrição:** Estocadas ágeis com florete e esquivas espectrais imprevisíveis. Evita ataques físicos enquanto pressiona com combos rápidos.
- **Curvas (Lv 1 -> Lv 99):** hp(485->4815, g=1) | energy(200->1780, g=1) | physAtk(44->592, g=1) | magicAtk(34->430, g=1) | physDef(20->200, g=1) | magicDef(22->220, g=1) | speed(124->178, g=0.95)
- **Habilidades:**
  - Slot 1 **Estocada Espectral** (`vlodimir_1`): fórmula `(a.atk * 0.85 + a.mat * 0.4) - (b.def * 0.35)` | Custo `0%` | CD `900ms` | Alcance `65px` | Alvo `single` | Efeito `damage` (0ms) | VFX `pvfx:melee/rapier-flurry`
  - Slot 2 **Atravessar Corpos** (`vlodimir_2`): fórmula `(a.atk * 1.1 + a.mat * 0.7) - (b.mdf * 0.45)` | Custo `18%` | CD `5000ms` | Alcance `150px` | Alvo `line` | Efeito `dash` (2500ms) | VFX `pvfx:shadow/shadow-step`
  - Slot 3 **Galanteio Provocador** (`vlodimir_3`): fórmula `(a.mat * 1.3 + a.atk * 0.4) - (b.mdf * 0.4)` | Custo `25%` | CD `9000ms` | Alcance `0px` | Alvo `aoe_self` | Efeito `taunt` (2500ms) | VFX `pvfx:shadow/hex-sigil`
  - Slot 4 **Forma Espectral** (`vlodimir_4`): fórmula `0` | Custo `32%` | CD `13000ms` | Alcance `0px` | Alvo `self` | Efeito `spectral_form` (5000ms) | VFX `pvfx:shadow/ghost-wisp`
  - Slot 5 **Dança das Bodas** (`vlodimir_5`): fórmula `3 * ((a.atk * 0.65 + a.mat * 0.4) - (b.def * 0.25))` | Custo `40%` | CD `14500ms` | Alcance `0px` | Alvo `aoe_self` | Efeito `multi_hit` (0ms) | VFX `pvfx:melee/spin-slash`
  - Slot 6 **Lâmina Fantasma** (`vlodimir_6`): fórmula `(a.atk * 1.55 + a.mat * 0.75)` | Custo `45%` | CD `17000ms` | Alcance `110px` | Alvo `nearest` | Efeito `damage` (0ms) | VFX `pvfx:melee/rapier-flurry`
  - Slot 7 **Sopro do Além** (`vlodimir_7`): fórmula `(a.mat * 2.1) - (b.mdf * 0.5)` | Custo `52%` | CD `20000ms` | Alcance `180px` | Alvo `area_target` | Efeito `weaken` (4000ms) | VFX `pvfx:ice/frost-breath`
  - Slot 8 **Assombração dos Von Everec** (`vlodimir_8`): fórmula `(a.atk * 2.2 + a.mat * 2.0) - (b.mdf * 0.7)` | Custo `75%` | CD `40000ms` | Alcance `0px` | Alvo `aoe_self` | Efeito `fear` (3000ms) | VFX `pvfx:shadow/soul-harvest`

| Lv | Natural (HP / EN / ATK / MATK / DEF / MDEF / Crit / Esq / Spd / DPS) | Full Equip +10 (HP / ATK / MATK / DEF / MDEF / Crit / Spd / DPS) |
| :-: | :--- | :--- |
| **1** | 485 / 200 / 44 / 34 / 20 / 22 / 14% / 16% / 124 / **56** | 1951 / 260 / 61 / 140 / 116 / 14% / 120 / **352** |
| **10** | 883 / 345 / 94 / 70 / 37 / 40 / 15% / 17% / 130 / **121** | 2349 / 310 / 97 / 157 / 134 / 15% / 126 / **425** |
| **20** | 1324 / 506 / 150 / 111 / 55 / 60 / 16% / 19% / 135 / **196** | 2790 / 366 / 138 / 175 / 154 / 16% / 131 / **509** |
| **30** | 1766 / 668 / 206 / 151 / 73 / 81 / 18% / 21% / 141 / **273** | 3232 / 422 / 178 / 193 / 175 / 18% / 137 / **601** |
| **40** | 2208 / 829 / 262 / 192 / 92 / 101 / 19% / 22% / 147 / **352** | 3674 / 478 / 219 / 212 / 195 / 19% / 143 / **692** |
| **50** | 2650 / 990 / 318 / 232 / 110 / 121 / 20% / 24% / 152 / **432** | 4116 / 534 / 259 / 230 / 215 / 20% / 148 / **784** |
| **60** | 3092 / 1151 / 374 / 272 / 128 / 141 / 21% / 26% / 157 / **515** | 4558 / 590 / 299 / 248 / 235 / 21% / 153 / **879** |
| **70** | 3534 / 1312 / 430 / 313 / 147 / 161 / 22% / 27% / 163 / **600** | 5000 / 646 / 340 / 267 / 255 / 22% / 159 / **979** |
| **80** | 3976 / 1474 / 486 / 353 / 165 / 182 / 24% / 29% / 168 / **693** | 5442 / 702 / 380 / 285 / 276 / 24% / 164 / **1091** |
| **90** | 4417 / 1635 / 542 / 394 / 183 / 202 / 25% / 31% / 173 / **783** | 5883 / 758 / 421 / 303 / 296 / 25% / 169 / **1197** |
| **95** | 4638 / 1716 / 570 / 414 / 193 / 212 / 26% / 31% / 176 / **833** | 6104 / 786 / 441 / 313 / 306 / 26% / 172 / **1259** |
| **100*** | 4859 / 1796 / 598 / 434 / 202 / 222 / 26% / 32% / 179 / **875** | 6325 / 814 / 461 / 322 / 316 / 26% / 175 / **1306** |
| **115*** | 5522 / 2038 / 681 / 495 / 229 / 252 / 28% / 35% / 186 / **1023** | 6988 / 897 / 522 / 349 / 346 / 28% / 182 / **1484** |
| **125*** | 5964 / 2199 / 737 / 535 / 248 / 273 / 29% / 36% / 192 / **1124** | 7430 / 953 / 562 / 368 / 367 / 29% / 188 / **1602** |
| **135*** | 6406 / 2360 / 793 / 575 / 266 / 293 / 30% / 38% / 197 / **1230** | 7872 / 1009 / 602 / 386 / 387 / 30% / 193 / **1728** |
| **150*** | 7068 / 2602 / 877 / 636 / 294 / 323 / 32% / 40% / 204 / **1398** | 8534 / 1093 / 663 / 414 / 417 / 32% / 200 / **1932** |

### Yennefer de Vengerberg (`yennefer`) — A Feiticeira do Caos
- **Papel/Arquétipo:** `Feiticeira` / `Raio & Controle` | **Foco:** Mágico / Sinais | **Vel. Ataque Base:** `900ms` | **Crit Base:** `18%` (`180%`) | **Esquiva Base:** `11%`
- **Descrição:** Magia arcana de alto impacto com relâmpagos, corvos e teleporte. Controla grupos à distância com dano mágico explosivo.
- **Curvas (Lv 1 -> Lv 99):** hp(460->4340, g=1) | energy(265->2400, g=1) | physAtk(24->244, g=1) | magicAtk(66->695, g=1.02) | physDef(16->165, g=1) | magicDef(26->260, g=1) | speed(136->195, g=0.95)
- **Habilidades:**
  - Slot 1 **Raio de Obsidiana** (`yennefer_1`): fórmula `(a.mat * 1.05) - (b.mdf * 0.35)` | Custo `0%` | CD `1000ms` | Alcance `240px` | Alvo `single` | Efeito `damage` (0ms) | VFX `pvfx:projectiles/lightning-bolt-flight`
  - Slot 2 **Corvo de Obsidiana** (`yennefer_2`): fórmula `(a.mat * 1.65) - (b.mdf * 0.5)` | Custo `18%` | CD `5500ms` | Alcance `240px` | Alvo `nearest` | Efeito `blind` (3000ms) | VFX `pvfx:custom/obsidian-raven`
  - Slot 3 **Maldição de Vengerberg** (`yennefer_3`): fórmula `(a.mat * 1.45) - (b.mdf * 0.4)` | Custo `25%` | CD `9000ms` | Alcance `200px` | Alvo `nearest` | Efeito `dispel` (5000ms) | VFX `pvfx:arcane/dispel`
  - Slot 4 **Portal de Aretuza** (`yennefer_4`): fórmula `(a.mat * 1.4) - (b.mdf * 0.45)` | Custo `32%` | CD `12500ms` | Alcance `160px` | Alvo `line` | Efeito `blink` (0ms) | VFX `pvfx:arcane/portal-summon`
  - Slot 5 **Onda Telecinética** (`yennefer_5`): fórmula `(a.mat * 2.2) - (b.mdf * 0.6)` | Custo `40%` | CD `14500ms` | Alcance `0px` | Alvo `aoe_self` | Efeito `knockback` (2500ms) | VFX `pvfx:impacts/shockwave-ring`
  - Slot 6 **Explosão do Caos** (`yennefer_6`): fórmula `(a.mat * 2.65)` | Custo `45%` | CD `18000ms` | Alcance `220px` | Alvo `area_target` | Efeito `damage` (0ms) | VFX `pvfx:shadow/void-implosion`
  - Slot 7 **Rito Necromântico** (`yennefer_7`): fórmula `(a.mat * 2.3) - (b.mdf * 0.5)` | Custo `52%` | CD `20000ms` | Alcance `200px` | Alvo `nearest` | Efeito `drain` (0ms) | VFX `pvfx:shadow/soul-drain`
  - Slot 8 **Fúria da Estrela de Obsidiana** (`yennefer_8`): fórmula `(a.mat * 3.9) - (b.mdf * 0.8)` | Custo `75%` | CD `42000ms` | Alcance `240px` | Alvo `area_target` | Efeito `stun` (2000ms) | VFX `pvfx:lightning/lightning-strike`

| Lv | Natural (HP / EN / ATK / MATK / DEF / MDEF / Crit / Esq / Spd / DPS) | Full Equip +10 (HP / ATK / MATK / DEF / MDEF / Crit / Spd / DPS) |
| :-: | :--- | :--- |
| **1** | 460 / 265 / 24 / 66 / 16 / 26 / 18% / 11% / 136 / **84** | 1252 / 24 / 286 / 130 / 154 / 18% / 150 / **374** |
| **10** | 816 / 461 / 44 / 121 / 30 / 47 / 19% / 12% / 142 / **156** | 1608 / 44 / 341 / 144 / 175 / 19% / 156 / **452** |
| **20** | 1212 / 679 / 67 / 184 / 45 / 71 / 21% / 13% / 148 / **242** | 2004 / 67 / 404 / 159 / 199 / 21% / 162 / **548** |
| **30** | 1608 / 897 / 89 / 248 / 60 / 95 / 23% / 14% / 155 / **333** | 2400 / 89 / 468 / 174 / 223 / 23% / 169 / **650** |
| **40** | 2004 / 1115 / 112 / 312 / 75 / 119 / 24% / 15% / 161 / **426** | 2796 / 112 / 532 / 189 / 247 / 24% / 175 / **751** |
| **50** | 2400 / 1333 / 134 / 376 / 91 / 143 / 26% / 17% / 167 / **525** | 3192 / 134 / 596 / 205 / 271 / 26% / 181 / **864** |
| **60** | 2796 / 1550 / 156 / 441 / 106 / 167 / 28% / 18% / 172 / **631** | 3588 / 156 / 661 / 220 / 295 / 28% / 186 / **983** |
| **70** | 3192 / 1768 / 179 / 506 / 121 / 191 / 29% / 19% / 178 / **737** | 3984 / 179 / 726 / 235 / 319 / 29% / 192 / **1099** |
| **80** | 3588 / 1986 / 201 / 571 / 136 / 215 / 31% / 20% / 184 / **853** | 4380 / 201 / 791 / 250 / 343 / 31% / 198 / **1230** |
| **90** | 3984 / 2204 / 224 / 636 / 151 / 239 / 33% / 21% / 190 / **975** | 4776 / 224 / 856 / 265 / 367 / 33% / 204 / **1369** |
| **95** | 4182 / 2313 / 235 / 669 / 159 / 250 / 33% / 22% / 193 / **1028** | 4974 / 235 / 889 / 273 / 378 / 33% / 207 / **1425** |
| **100*** | 4380 / 2422 / 246 / 702 / 167 / 262 / 34% / 22% / 196 / **1093** | 5172 / 246 / 922 / 281 / 390 / 34% / 210 / **1498** |
| **115*** | 4973 / 2749 / 280 / 800 / 189 / 298 / 37% / 24% / 204 / **1297** | 5765 / 280 / 1020 / 303 / 426 / 37% / 218 / **1729** |
| **125*** | 5369 / 2966 / 302 / 866 / 205 / 322 / 38% / 25% / 210 / **1430** | 6161 / 302 / 1086 / 319 / 450 / 38% / 224 / **1876** |
| **135*** | 5765 / 3184 / 325 / 931 / 220 / 346 / 40% / 26% / 215 / **1581** | 6557 / 325 / 1151 / 334 / 474 / 40% / 229 / **2046** |
| **150*** | 6359 / 3511 / 358 / 1030 / 243 / 382 / 42% / 28% / 224 / **1808** | 7151 / 358 / 1250 / 357 / 510 / 42% / 238 / **2299** |

### Zoltan Chivay (`zoltan`) — Veterano de Mahakam
- **Papel/Arquétipo:** `Guerreiro` / `Tanque & Taunt` | **Foco:** Físico | **Vel. Ataque Base:** `880ms` | **Crit Base:** `18%` (`195%`) | **Esquiva Base:** `3%`
- **Descrição:** Muralha anã com machado pesado, provocação em área e escudo. Atrai a fúria dos bosses protegendo aliados mais frágeis.
- **Curvas (Lv 1 -> Lv 99):** hp(450->6750, g=1) | energy(185->1650, g=1) | physAtk(64->534, g=1.02) | magicAtk(18->146, g=1) | physDef(24->256, g=1) | magicDef(16->194, g=1) | speed(108->152, g=0.95)
- **Habilidades:**
  - Slot 1 **Machadada de Mahakam** (`zoltan_1`): fórmula `(a.atk * 1.05) - (b.def * 0.4)` | Custo `0%` | CD `1000ms` | Alcance `65px` | Alvo `single` | Efeito `damage` (0ms) | VFX `pvfx:melee/axe-smear`
  - Slot 2 **Quebra-Escudos** (`zoltan_2`): fórmula `(a.atk * 1.65) - (b.def * 0.45)` | Custo `18%` | CD `5000ms` | Alcance `65px` | Alvo `nearest` | Efeito `armor_shred` (4500ms) | VFX `pvfx:ui/guard-break`
  - Slot 3 **Brado de Mahakam** (`zoltan_3`): fórmula `(a.atk * 1.25) - (b.def * 0.4)` | Custo `25%` | CD `9000ms` | Alcance `0px` | Alvo `aoe_self` | Efeito `taunt` (3000ms) | VFX `pvfx:telegraphs/boss-roar-wave`
  - Slot 4 **Investida Anã** (`zoltan_4`): fórmula `(a.atk * 1.7) - (b.def * 0.5)` | Custo `32%` | CD `12500ms` | Alcance `150px` | Alvo `line` | Efeito `dash_stun` (1500ms) | VFX `pvfx:movement/air-dash-burst`
  - Slot 5 **Giro da Sihil** (`zoltan_5`): fórmula `(a.atk * 2.25) - (b.def * 0.6)` | Custo `40%` | CD `14500ms` | Alcance `0px` | Alvo `aoe_self` | Efeito `bleed` (5000ms) | VFX `pvfx:melee/spin-slash`
  - Slot 6 **Juramento de Mahakam** (`zoltan_6`): fórmula `(hp_base * 0.14) + (a.def * 1.2)` | Custo `45%` | CD `18000ms` | Alcance `0px` | Alvo `self` | Efeito `heal_and_cc_immune` (5000ms) | VFX `pvfx:status/berserk`
  - Slot 7 **Arremesso de Machadinha** (`zoltan_7`): fórmula `(a.atk * 2.1) - (b.def * 0.5)` | Custo `52%` | CD `20000ms` | Alcance `200px` | Alvo `nearest` | Efeito `slow` (3000ms) | VFX `pvfx:custom/throwing-axe`
  - Slot 8 **Linha de Frente da Companhia Livre** (`zoltan_8`): fórmula `(a.atk * 3.0 + a.def * 1.0) - (b.def * 0.7)` | Custo `75%` | CD `40000ms` | Alcance `0px` | Alvo `aoe_self` | Efeito `knockback_and_party_def` (5000ms) | VFX `pvfx:impacts/ground-slam`

| Lv | Natural (HP / EN / ATK / MATK / DEF / MDEF / Crit / Esq / Spd / DPS) | Full Equip +10 (HP / ATK / MATK / DEF / MDEF / Crit / Spd / DPS) |
| :-: | :--- | :--- |
| **1** | 450 / 185 / 64 / 18 / 24 / 16 / 18% / 3% / 108 / **85** | 1916 / 280 / 45 / 144 / 110 / 18% / 104 / **399** |
| **10** | 1029 / 320 / 105 / 30 / 45 / 32 / 19% / 3% / 113 / **142** | 2495 / 321 / 57 / 165 / 126 / 19% / 109 / **465** |
| **20** | 1671 / 469 / 152 / 43 / 69 / 51 / 21% / 4% / 117 / **210** | 3137 / 368 / 70 / 189 / 145 / 21% / 113 / **549** |
| **30** | 2314 / 619 / 200 / 56 / 93 / 69 / 23% / 4% / 122 / **283** | 3780 / 416 / 83 / 213 / 163 / 23% / 118 / **639** |
| **40** | 2957 / 768 / 248 / 69 / 116 / 87 / 24% / 5% / 126 / **357** | 4423 / 464 / 96 / 236 / 181 / 24% / 122 / **726** |
| **50** | 3600 / 918 / 296 / 82 / 140 / 105 / 26% / 6% / 131 / **437** | 5066 / 512 / 109 / 260 / 199 / 26% / 127 / **825** |
| **60** | 4243 / 1067 / 344 / 95 / 164 / 123 / 28% / 6% / 135 / **520** | 5709 / 560 / 122 / 284 / 217 / 28% / 131 / **929** |
| **70** | 4886 / 1216 / 393 / 108 / 187 / 141 / 29% / 7% / 140 / **605** | 6352 / 609 / 135 / 307 / 235 / 29% / 136 / **1029** |
| **80** | 5529 / 1366 / 441 / 121 / 211 / 159 / 31% / 7% / 144 / **697** | 6995 / 657 / 148 / 331 / 253 / 31% / 140 / **1145** |
| **90** | 6171 / 1515 / 490 / 134 / 235 / 178 / 33% / 8% / 148 / **796** | 7637 / 706 / 161 / 355 / 272 / 33% / 144 / **1268** |
| **95** | 6493 / 1590 / 514 / 141 / 247 / 187 / 33% / 8% / 150 / **839** | 7959 / 730 / 168 / 367 / 281 / 33% / 146 / **1317** |
| **100*** | 6814 / 1665 / 539 / 147 / 258 / 196 / 34% / 8% / 152 / **892** | 8280 / 755 / 174 / 378 / 290 / 34% / 148 / **1383** |
| **115*** | 7779 / 1889 / 612 / 167 / 294 / 223 / 37% / 9% / 159 / **1056** | 9245 / 828 / 194 / 414 / 317 / 37% / 155 / **1588** |
| **125*** | 8421 / 2039 / 661 / 180 / 318 / 241 / 38% / 9% / 163 / **1162** | 9887 / 877 / 207 / 438 / 335 / 38% / 159 / **1716** |
| **135*** | 9064 / 2188 / 711 / 193 / 341 / 259 / 40% / 10% / 167 / **1286** | 10530 / 927 / 220 / 461 / 353 / 40% / 163 / **1871** |
| **150*** | 10029 / 2412 / 785 / 213 / 377 / 287 / 42% / 11% / 174 / **1469** | 11495 / 1001 / 240 / 497 / 381 / 42% / 170 / **2093** |
