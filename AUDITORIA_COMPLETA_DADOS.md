# Auditoria Completa de Dados Reais — The Witcher MMO 2D

> Extraído diretamente de `database/local.db`, `src/game/rpgMakerCurves.js`, `src/game/Player.js`, `src/game/Monster.js` e `src/game/CombatSystem.js`.

## 1. Curvas de EXP, Evolução e Fórmulas de Combate

### 1.1 Fórmula Exata de EXP (`src/game/rpgMakerCurves.js`)
- **Lv 1 → 2:** `max(150, round(base * 4.5 + extra * 0.8))` (padrão `base=30, extra=20, accA=30, accB=30`)
- **Lv i → i+1 (i ≥ 2):** `round((base * (i - 1)^(0.9 + accA/250) * i * (i + 1)) / (6 + extra * 0.1))` + `round((val * (i - 1) * accB) / 2000)`
- **Piso inicial (i ≤ 8):** `max(val, round(145 * i^1.55))`

| Nível | EXP para Próximo Nível | EXP Total Acumulada |
|---:|---:|---:|
| 1 | 151 | 0 |
| 2 | 425 | 151 |
| 3 | 796 | 576 |
| 5 | 1757 | 2615 |
| 8 | 3640 | 9663 |
| 10 | 4403 | 16456 |
| 15 | 16072 | 57717 |
| 20 | 40786 | 181112 |
| 25 | 84781 | 463952 |
| 30 | 155243 | 1016637 |
| 40 | 409063 | 3567028 |
| 50 | 878762 | 9557655 |
| 60 | 1656123 | 21547721 |
| 70 | 2848251 | 43083160 |
| 80 | 4577595 | 78849975 |

### 1.2 Fórmulas de Evolução de Atributos por Nível (`rpgMakerCurves.js`)
- **Curva RPG Maker (`stat_curves`):** `round(val1 + (val99 - val1) * ((level - 1) / 98)^gamma)`
- **Fallback linear (quando sem `stat_curves`):** `hp_per_level || 35`, `energy_per_level || 15`, `attack_per_level || 4`, `magicAtk: +3/nv`, `defense_per_level || 2`, `magicDef: +2/nv`, `speed: +0.6/nv`, `critChance: +0.15%/nv`, `critDamage: +0.35%/nv`, `evasion: +0.15%/nv`.

### 1.3 Fórmulas de Combate e Mitigação (`CombatSystem.js` & `Monster.js`)
- **Mitigação de DEF / MDEF:** `reducao = DEF_efetiva / (DEF_efetiva + 70)`; `dano_liquido = max(1, round(dano_bruto * (1 - reducao)))`
- **Crítico:** `chance = critChance%` (base ~15%); multiplicador padrão `critDamage / 100` (base `1.65x`).
- **Modos / Posturas (`Player.getStanceMods`):**
  - **Cerys an Craite** (`cerys`): Modo A (`Padrão`: dmg=`1`, atk=`1`, matk=`1`, def=`1.2`, taken=`1`, crit=`+0%`) | Modo B (`Alternativo`: dmg=`1`, atk=`1`, matk=`1`, def=`0.7`, taken=`1`, crit=`+0%`)
  - **Cirilla (Ciri)** (`ciri`): Modo A (`Padrão`: dmg=`1`, atk=`1`, matk=`1`, def=`0.75`, taken=`1`, crit=`+0%`) | Modo B (`Alternativo`: dmg=`1`, atk=`1`, matk=`1`, def=`1`, taken=`1`, crit=`+0%`)
  - **Dandelion (Jaskier)** (`dandelion`): Modo A (`Padrão`: dmg=`1`, atk=`1`, matk=`1`, def=`1`, taken=`1`, crit=`+0%`) | Modo B (`Alternativo`: dmg=`0.65`, atk=`1`, matk=`1`, def=`1`, taken=`1`, crit=`+0%`)
  - **Dettlaff van der Eretein** (`dettlaff`): Modo A (`Padrão`: dmg=`1`, atk=`1`, matk=`1`, def=`1`, taken=`1`, crit=`+0%`) | Modo B (`Alternativo`: dmg=`1`, atk=`1`, matk=`1`, def=`1`, taken=`1`, crit=`+0%`)
  - **Eskel** (`eskel`): Modo A (`Padrão`: dmg=`1`, atk=`1`, matk=`1`, def=`0.7`, taken=`1`, crit=`+0%`) | Modo B (`Alternativo`: dmg=`1`, atk=`1`, matk=`1`, def=`1.2`, taken=`1`, crit=`+0%`)
  - **Filippa Eilhart** (`filippa`): Modo A (`Padrão`: dmg=`1`, atk=`1`, matk=`1`, def=`1`, taken=`1`, crit=`+0%`) | Modo B (`Alternativo`: dmg=`1`, atk=`1`, matk=`1`, def=`1`, taken=`1`, crit=`+0%`)
  - **Fringilla Vigo** (`fringilla`): Modo A (`Padrão`: dmg=`1`, atk=`1`, matk=`1`, def=`1`, taken=`1`, crit=`+0%`) | Modo B (`Alternativo`: dmg=`1`, atk=`1`, matk=`1`, def=`1`, taken=`1`, crit=`+0%`)
  - **Geralt de Rívia** (`geralt`): Modo A (`Padrão`: dmg=`1`, atk=`1`, matk=`1`, def=`1`, taken=`1`, crit=`+0%`) | Modo B (`Alternativo`: dmg=`1`, atk=`1`, matk=`1`, def=`1`, taken=`1`, crit=`+0%`)
  - **Hjalmar an Craite** (`hjalmar`): Modo A (`Padrão`: dmg=`1`, atk=`1`, matk=`1`, def=`1`, taken=`1`, crit=`+0%`) | Modo B (`Alternativo`: dmg=`1`, atk=`1`, matk=`1`, def=`0.7`, taken=`1`, crit=`+0%`)
  - **Keira Metz** (`keira`): Modo A (`Padrão`: dmg=`0.65`, atk=`1`, matk=`1`, def=`1`, taken=`1`, crit=`+0%`) | Modo B (`Alternativo`: dmg=`1`, atk=`1`, matk=`1`, def=`0.75`, taken=`1`, crit=`+0%`)
  - **Lambert** (`lambert`): Modo A (`Padrão`: dmg=`1`, atk=`1`, matk=`1`, def=`0.75`, taken=`1`, crit=`+0%`) | Modo B (`Alternativo`: dmg=`1`, atk=`1`, matk=`1`, def=`1`, taken=`1`, crit=`+0%`)
  - **Letho de Gulet** (`letho`): Modo A (`Padrão`: dmg=`1`, atk=`1`, matk=`1`, def=`1`, taken=`1`, crit=`+0%`) | Modo B (`Alternativo`: dmg=`1`, atk=`1`, matk=`1`, def=`1`, taken=`1`, crit=`+0%`)
  - **Morkvarg** (`morkvarg`): Modo A (`Padrão`: dmg=`1`, atk=`1`, matk=`1`, def=`1`, taken=`1`, crit=`+0%`) | Modo B (`Alternativo`: dmg=`1`, atk=`1`, matk=`1`, def=`1`, taken=`1`, crit=`+0%`)
  - **Olgierd von Everec** (`olgierd`): Modo A (`Padrão`: dmg=`1`, atk=`1`, matk=`1`, def=`0.75`, taken=`1`, crit=`+0%`) | Modo B (`Alternativo`: dmg=`0.7`, atk=`1`, matk=`1`, def=`1`, taken=`1`, crit=`+0%`)
  - **Priscilla** (`priscilla`): Modo A (`Padrão`: dmg=`0.65`, atk=`1`, matk=`1`, def=`1`, taken=`1`, crit=`+0%`) | Modo B (`Alternativo`: dmg=`1`, atk=`1`, matk=`1`, def=`1`, taken=`1`, crit=`+0%`)
  - **Régis** (`regis`): Modo A (`Padrão`: dmg=`0.75`, atk=`1`, matk=`1`, def=`1`, taken=`1`, crit=`+0%`) | Modo B (`Alternativo`: dmg=`1`, atk=`1`, matk=`1`, def=`1`, taken=`1`, crit=`+0%`)
  - **Shani** (`shani`): Modo A (`Padrão`: dmg=`0.6`, atk=`1`, matk=`1`, def=`1`, taken=`1`, crit=`+0%`) | Modo B (`Alternativo`: dmg=`1`, atk=`1`, matk=`1`, def=`1`, taken=`1`, crit=`+0%`)
  - **Sigismund Dijkstra** (`dijkstra`): Modo A (`Padrão`: dmg=`0.7`, atk=`1`, matk=`1`, def=`1`, taken=`1`, crit=`+0%`) | Modo B (`Alternativo`: dmg=`1`, atk=`1`, matk=`1`, def=`0.75`, taken=`1`, crit=`+0%`)
  - **Syanna** (`syanna`): Modo A (`Padrão`: dmg=`1`, atk=`1`, matk=`1`, def=`0.8`, taken=`1`, crit=`+0.15%`) | Modo B (`Alternativo`: dmg=`0.75`, atk=`1`, matk=`1`, def=`1`, taken=`1`, crit=`+0%`)
  - **Triss Merigold** (`triss`): Modo A (`Padrão`: dmg=`1`, atk=`1`, matk=`1`, def=`0.8`, taken=`1`, crit=`+0%`) | Modo B (`Alternativo`: dmg=`0.65`, atk=`1`, matk=`1`, def=`1`, taken=`1`, crit=`+0%`)
  - **Vlodimir von Everec** (`vlodimir`): Modo A (`Padrão`: dmg=`0.7`, atk=`1`, matk=`1`, def=`1`, taken=`1`, crit=`+0%`) | Modo B (`Alternativo`: dmg=`1`, atk=`1`, matk=`1`, def=`1`, taken=`1`, crit=`+0%`)
  - **Yennefer de Vengerberg** (`yennefer`): Modo A (`Padrão`: dmg=`1`, atk=`1`, matk=`1`, def=`1`, taken=`1`, crit=`+0%`) | Modo B (`Alternativo`: dmg=`1`, atk=`1`, matk=`1`, def=`1`, taken=`1`, crit=`+0%`)
  - **Zoltan Chivay** (`zoltan`): Modo A (`Padrão`: dmg=`1`, atk=`1`, matk=`1`, def=`0.75`, taken=`1`, crit=`+0%`) | Modo B (`Alternativo`: dmg=`0.75`, atk=`1`, matk=`1`, def=`1`, taken=`1`, crit=`+0%`)

## 2. Todos os 23 Heróis (Dados Completos)

### Cerys an Craite (`cerys`) — Guerreira
- **Atributos Base (Lv.1):** HP `540` | Energia `200` | ATK `62` | MATK `24` | DEF `34` | MDEF `20` | Crit `16%` (`172%`) | Esquiva `17%` | Vel `130`
- **Crescimento (Lv.50):** HP `3070` | Energia `990` | ATK `335` | MATK `132` | DEF `187` | MDEF `110` | Gamma HP/ATK: `1` / `1.02`
- **Passiva:** **Nenhuma** — Sem descrição no banco.

| Slot | ID | Habilidade | Fórmula / Escalamento | Tipo | Custo | Cooldown | Alcance | Efeito / Status |
|---:|---|---|---|---|---:|---:|---:|---|
| 1 | `cerys_1` | **Talho de Kaer Trolde** | `(a.atk * 1.0) - (b.def * 0.4)` | - | 0 | 1000ms | 65px | damage |
| 2 | `cerys_2` | **Pancada de Escudo** | `(a.atk * 1.3 + a.def * 0.5) - (b.def * 0.5)` | - | 18 | 5000ms | 65px | slow / slow |
| 3 | `cerys_3` | **Brado do Clã an Craite** | `(a.atk * 1.1) - (b.def * 0.4)` | - | 25 | 10000ms | 0px | taunt / taunt |
| 4 | `cerys_4` | **Parede de Escudos** | `(hp_base * 0.12) + (a.def * 1.8)` | - | 32 | 12000ms | 0px | shield / shield |
| 5 | `cerys_5` | **Investida de Ard Skellig** | `(a.atk * 1.8) - (b.def * 0.6)` | - | 40 | 14000ms | 160px | dash_stun / stun |
| 6 | `cerys_6` | **Postura da Rainha** | `0` | - | 45 | 18000ms | 0px | reflect / reflect |
| 7 | `cerys_7` | **Quebra-Elmo** | `(a.atk * 2.4) - (b.def * 0.5)` | - | 52 | 20000ms | 65px | armor_shred / def_down |
| 8 | `cerys_8` | **Fúria dos Mares do Norte** | `(a.atk * 3.2 + a.def * 1.2) - (b.def * 0.8)` | - | 75 | 40000ms | 0px | slow / slow |

### Cirilla (Ciri) (`ciri`) — Assassina
- **Atributos Base (Lv.1):** HP `530` | Energia `210` | ATK `60` | MATK `34` | DEF `21` | MDEF `20` | Crit `23%` (`182%`) | Esquiva `22%` | Vel `148`
- **Crescimento (Lv.50):** HP `2965` | Energia `1030` | ATK `324` | MATK `182` | DEF `116` | MDEF `110` | Gamma HP/ATK: `1` / `1.02`
- **Passiva:** **Nenhuma** — Sem descrição no banco.

| Slot | ID | Habilidade | Fórmula / Escalamento | Tipo | Custo | Cooldown | Alcance | Efeito / Status |
|---:|---|---|---|---|---:|---:|---:|---|
| 1 | `ciri_1` | **Golpe da Andorinha** | `(a.atk * 0.85 + a.mat * 0.35) - (b.def * 0.35)` | - | 0 | 800ms | 65px | damage |
| 2 | `ciri_2` | **Piscar (Blink)** | `(a.atk * 1.2 + a.mat * 0.8) - (b.def * 0.4)` | - | 18 | 5000ms | 160px | blink |
| 3 | `ciri_3` | **Corte de Sangue Ancestral** | `(a.atk * 1.6 + a.mat * 0.6) - (b.def * 0.5)` | - | 25 | 8000ms | 65px | bleed / bleed |
| 4 | `ciri_4` | **Passos Espelhados** | `3 * ((a.atk * 0.65 + a.mat * 0.55) - (b.def * 0.25))` | - | 32 | 14000ms | 200px | evasion_up / evasion_up |
| 5 | `ciri_5` | **Ruptura de Lara Dorren** | `(a.mat * 2.1 + a.atk * 0.8) - (b.mdf * 0.6)` | - | 40 | 14000ms | 0px | knockback / knockback |
| 6 | `ciri_6` | **Foco de Kaer Morhen** | `0` | - | 45 | 18000ms | 0px | buff_crit_cd / crit_chance_up |
| 7 | `ciri_7` | **Grito da Fonte** | `(a.mat * 2.2) - (b.mdf * 0.5)` | - | 52 | 22000ms | 0px | stun / stun |
| 8 | `ciri_8` | **Senhora do Tempo e Espaço** | `5 * ((a.atk * 0.75 + a.mat * 0.75) - (b.def * 0.2))` | - | 75 | 40000ms | 200px | multi_blink_crit / crit_chance_up |

### Dandelion (Jaskier) (`dandelion`) — Bardo
- **Atributos Base (Lv.1):** HP `490` | Energia `240` | ATK `38` | MATK `44` | DEF `18` | MDEF `31` | Crit `14%` (`155%`) | Esquiva `17%` | Vel `138`
- **Crescimento (Lv.50):** HP `2720` | Energia `1195` | ATK `209` | MATK `237` | DEF `99` | MDEF `166` | Gamma HP/ATK: `1` / `1`
- **Passiva:** **Nenhuma** — Sem descrição no banco.

| Slot | ID | Habilidade | Fórmula / Escalamento | Tipo | Custo | Cooldown | Alcance | Efeito / Status |
|---:|---|---|---|---|---:|---:|---:|---|
| 1 | `dandelion_1` | **Acorde Desafinado** | `(a.mat * 1.0) - (b.mdf * 0.35)` | - | 0 | 1100ms | 200px | damage |
| 2 | `dandelion_2` | **Trova do Lobo Branco** | `0` | - | 18 | 6000ms | 0px | buff_atk_speed / atk_speed_up |
| 3 | `dandelion_3` | **Sátira de Oxenfurt** | `(a.mat * 1.4) - (b.mdf * 0.4)` | - | 25 | 9000ms | 200px | armor_shred / def_down |
| 4 | `dandelion_4` | **Retirada Estratégica** | `(a.mat * 1.1) - (b.mdf * 0.4)` | - | 32 | 12000ms | 140px | retreat_slow / slow |
| 5 | `dandelion_5` | **Crescendo do Camaleão** | `(a.mat * 2.2) - (b.mdf * 0.6)` | - | 40 | 15000ms | 200px | knockback / knockback |
| 6 | `dandelion_6` | **Canção da Taverna** | `(a.mat * 0.45) + 25` | - | 45 | 18000ms | 0px | heal_over_time / mp_regen |
| 7 | `dandelion_7` | **Punhal na Manga** | `(a.atk * 1.8 + a.mat * 0.8) - (b.def * 0.4)` | - | 52 | 18000ms | 65px | crit_if_debuffed / crit_chance_up |
| 8 | `dandelion_8` | **Balada Imortal** | `(a.mat * 3.0) - (b.mdf * 0.7)` | - | 75 | 45000ms | 0px | heal_and_aoe_damage |

### Dettlaff van der Eretein (`dettlaff`) — Vampiro
- **Atributos Base (Lv.1):** HP `520` | Energia `225` | ATK `60` | MATK `44` | DEF `20` | MDEF `20` | Crit `25%` (`204%`) | Esquiva `15%` | Vel `134`
- **Crescimento (Lv.50):** HP `2935` | Energia `1113` | ATK `324` | MATK `240` | DEF `110` | MDEF `110` | Gamma HP/ATK: `1` / `1.02`
- **Passiva:** **Nenhuma** — Sem descrição no banco.

| Slot | ID | Habilidade | Fórmula / Escalamento | Tipo | Custo | Cooldown | Alcance | Efeito / Status |
|---:|---|---|---|---|---:|---:|---:|---|
| 1 | `dettlaff_1` | **Garras Carmesim** | `(a.atk * 0.95) - (b.def * 0.35)` | - | 0 | 900ms | 65px | bleed / bleed |
| 2 | `dettlaff_2` | **Passo de Névoa** | `(a.atk * 1.5) - (b.def * 0.5)` | - | 18 | 6000ms | 160px | dash |
| 3 | `dettlaff_3` | **Nuvem de Morcegos** | `(a.atk * 1.1 + a.mat * 1.1) - (b.mdf * 0.5)` | - | 25 | 10000ms | 200px | mark / mark |
| 4 | `dettlaff_4` | **Prisão de Sangue** | `(a.mat * 1.8) - (b.mdf * 0.5)` | - | 32 | 12000ms | 200px | root / root |
| 5 | `dettlaff_5` | **Mergulho da Besta** | `(a.atk * 2.4) - (b.def * 0.6)` | - | 40 | 14000ms | 0px | knockback / knockback |
| 6 | `dettlaff_6` | **Sede do Ancião** | `(a.atk * 2.2) - (b.def * 0.5)` | - | 45 | 16000ms | 65px | drain |
| 7 | `dettlaff_7` | **Uivo de Beauclair** | `(a.mat * 1.8 + a.atk * 0.8) - (b.mdf * 0.5)` | - | 52 | 20000ms | 0px | fear / fear |
| 8 | `dettlaff_8` | **Forma Bestial de Beauclair** | `(a.atk * 3.8) - (b.def * 0.8)` | - | 75 | 40000ms | 0px | transform / transform |

### Eskel (`eskel`) — Bruxo
- **Atributos Base (Lv.1):** HP `680` | Energia `200` | ATK `52` | MATK `30` | DEF `32` | MDEF `28` | Crit `12%` (`160%`) | Esquiva `8%` | Vel `120`
- **Crescimento (Lv.50):** HP `4092` | Energia `975` | ATK `280` | MATK `165` | DEF `176` | MDEF `154` | Gamma HP/ATK: `1.02` / `1.02`
- **Passiva:** **Nenhuma** — Sem descrição no banco.

| Slot | ID | Habilidade | Fórmula / Escalamento | Tipo | Custo | Cooldown | Alcance | Efeito / Status |
|---:|---|---|---|---|---:|---:|---:|---|
| 1 | `eskel_1` | **Corte do Lobo** | `(a.atk * 1.0) - (b.def * 0.4)` | - | 0 | 1000ms | 65px | damage |
| 2 | `eskel_2` | **Sinal Igni: Fagulha** | `(a.mat * 1.5 + a.atk * 0.4) - (b.mdf * 0.5)` | - | 18 | 8000ms | 140px | burn / burn |
| 3 | `eskel_3` | **Sinal Aard: Empurrão** | `(a.mat * 1.6) - (b.mdf * 0.5)` | - | 25 | 12000ms | 140px | knockback / knockback |
| 4 | `eskel_4` | **Sinal Quen: Égide** | `(a.mat * 1.6) + (hp_base * 0.10)` | - | 32 | 16000ms | 0px | shield / shield |
| 5 | `eskel_5` | **Sinal Yrden: Armadilha** | `(a.mat * 1.8) - (b.mdf * 0.5)` | - | 40 | 18000ms | 0px | slow / slow |
| 6 | `eskel_6` | **Vigor do Grifo** | `(hp_base * 0.03) + (a.mat * 0.3)` | - | 45 | 24000ms | 0px | heal_over_time / regen |
| 7 | `eskel_7` | **Aparar de Mestre** | `(a.atk * 2.2) - (b.def * 0.4)` | - | 52 | 22000ms | 0px | parry / parry |
| 8 | `eskel_8` | **Sinal Axii: Domínio da Batalha** | `(a.mat * 2.5 + a.def * 1.0) - (b.mdf * 0.6)` | - | 75 | 45000ms | 0px | taunt / taunt |

### Filippa Eilhart (`filippa`) — Feiticeira
- **Atributos Base (Lv.1):** HP `470` | Energia `270` | ATK `22` | MATK `70` | DEF `14` | MDEF `35` | Crit `16%` (`178%`) | Esquiva `10%` | Vel `126`
- **Crescimento (Lv.50):** HP `2635` | Energia `1360` | ATK `116` | MATK `381` | DEF `77` | MDEF `188` | Gamma HP/ATK: `1` / `1`
- **Passiva:** **Nenhuma** — Sem descrição no banco.

| Slot | ID | Habilidade | Fórmula / Escalamento | Tipo | Custo | Cooldown | Alcance | Efeito / Status |
|---:|---|---|---|---|---:|---:|---:|---|
| 1 | `filippa_1` | **Centelha de Megascópio** | `(a.mat * 1.05) - (b.mdf * 0.35)` | - | 0 | 1000ms | 240px | damage |
| 2 | `filippa_2` | **Chama de Montecalvo** | `(a.mat * 1.55) - (b.mdf * 0.5)` | - | 18 | 5000ms | 240px | burn / burn |
| 3 | `filippa_3` | **Prisão de Cristal** | `(a.mat * 1.6) - (b.mdf * 0.5)` | - | 25 | 9000ms | 200px | root / root |
| 4 | `filippa_4` | **Forma de Coruja** | `(a.mat * 1.3) - (b.mdf * 0.4)` | - | 32 | 12000ms | 160px | dash |
| 5 | `filippa_5` | **Conjurar Coruja Arcana** | `(a.mat * 2.2) - (b.mdf * 0.6)` | - | 40 | 15000ms | 0px | summon_ally |
| 6 | `filippa_6` | **Proteção de Rubi** | `(a.mat * 1.8) + (hp_base * 0.08)` | - | 45 | 18000ms | 0px | evasion_up / evasion_up |
| 7 | `filippa_7` | **Rasante Cegante** | `(a.mat * 2.4) - (b.mdf * 0.5)` | - | 52 | 20000ms | 200px | blind / blind |
| 8 | `filippa_8` | **Ira da Loja das Feiticeiras** | `(a.mat * 3.8) - (b.mdf * 0.8)` | - | 75 | 42000ms | 240px | silence / silence |

### Fringilla Vigo (`fringilla`) — Feiticeira
- **Atributos Base (Lv.1):** HP `435` | Energia `255` | ATK `22` | MATK `68` | DEF `16` | MDEF `26` | Crit `19%` (`202%`) | Esquiva `10%` | Vel `126`
- **Crescimento (Lv.50):** HP `2368` | Energia `1288` | ATK `119` | MATK `370` | DEF `88` | MDEF `141` | Gamma HP/ATK: `1` / `1`
- **Passiva:** **Nenhuma** — Sem descrição no banco.

| Slot | ID | Habilidade | Fórmula / Escalamento | Tipo | Custo | Cooldown | Alcance | Efeito / Status |
|---:|---|---|---|---|---:|---:|---:|---|
| 1 | `fringilla_1` | **Dardo Ilusório** | `(a.mat * 1.0) - (b.mdf * 0.35)` | - | 0 | 1000ms | 240px | damage |
| 2 | `fringilla_2` | **Chama Negra de Nilfgaard** | `(a.mat * 1.5) - (b.mdf * 0.5)` | - | 18 | 5000ms | 240px | burn / burn |
| 3 | `fringilla_3` | **Miragem de Stygga** | `(a.mat * 1.4) - (b.mdf * 0.4)` | - | 25 | 9000ms | 200px | blind / blind |
| 4 | `fringilla_4` | **Véu da Ilusionista** | `0` | - | 32 | 13000ms | 0px | stealth / stealth |
| 5 | `fringilla_5` | **Estilhaços de Toussaint** | `(a.mat * 2.1) - (b.mdf * 0.6)` | - | 40 | 14000ms | 200px | atk_down / atk_down |
| 6 | `fringilla_6` | **Amuleto de Fringilla** | `(a.mat * 1.5) + 90` | - | 45 | 18000ms | 0px | cleanse_and_shield / shield |
| 7 | `fringilla_7` | **Distorção Espacial** | `(a.mat * 2.3) - (b.mdf * 0.5)` | - | 52 | 20000ms | 160px | blink |
| 8 | `fringilla_8` | **Labirinto de Espelhos** | `4 * ((a.mat * 0.95) - (b.mdf * 0.2))` | - | 75 | 40000ms | 220px | slow / slow |

### Geralt de Rívia (`geralt`) — Bruxo
- **Atributos Base (Lv.1):** HP `560` | Energia `215` | ATK `54` | MATK `40` | DEF `26` | MDEF `24` | Crit `16%` (`170%`) | Esquiva `12%` | Vel `128`
- **Crescimento (Lv.50):** HP `3193` | Energia `1058` | ATK `291` | MATK `214` | DEF `143` | MDEF `135` | Gamma HP/ATK: `1.02` / `1.02`
- **Passiva:** **Nenhuma** — Sem descrição no banco.

| Slot | ID | Habilidade | Fórmula / Escalamento | Tipo | Custo | Cooldown | Alcance | Efeito / Status |
|---:|---|---|---|---|---:|---:|---:|---|
| 1 | `geralt_1` | **Corte do Lobo Branco** | `(a.atk * 0.95 + a.mat * 0.25) - (b.def * 0.35)` | - | 0 | 900ms | 65px | damage |
| 2 | `geralt_2` | **Sinal Igni: Jato de Fogo** | `(a.mat * 1.3 + a.atk * 0.5) - (b.mdf * 0.45)` | - | 18 | 5000ms | 140px | burn / burn |
| 3 | `geralt_3` | **Sinal Aard: Rajada** | `(a.mat * 1.4 + a.atk * 0.4) - (b.mdf * 0.45)` | - | 25 | 8500ms | 140px | knockback / knockback |
| 4 | `geralt_4` | **Sinal Quen: Escudo Explosivo** | `(a.mat * 1.4) + (a.atk * 0.6) + 70` | - | 32 | 12000ms | 0px | shield / shield |
| 5 | `geralt_5` | **Sinal Yrden: Círculo Arcano** | `3 * ((a.atk * 0.75) - (b.def * 0.25))` | - | 40 | 14000ms | 180px | root / root |
| 6 | `geralt_6` | **Postura do Lobo Caçador** | `(hp_base * 0.025) + (a.mat * 0.35)` | - | 45 | 18000ms | 0px | heal_and_atk_buff / atk_up |
| 7 | `geralt_7` | **Sinal Axii: Subjugação Mental** | `(a.mat * 1.8 + a.atk * 0.6) - (b.mdf * 0.5)` | - | 52 | 20000ms | 190px | stun / stun |
| 8 | `geralt_8` | **Dilacerar (Rend)** | `(a.atk * 3.4 + a.mat * 0.8) - (b.def * 0.5)` | - | 75 | 38000ms | 75px | pierce_crit / crit_chance_up |

### Hjalmar an Craite (`hjalmar`) — Guerreiro
- **Atributos Base (Lv.1):** HP `440` | Energia `190` | ATK `68` | MATK `18` | DEF `15` | MDEF `13` | Crit `20%` (`206%`) | Esquiva `8%` | Vel `124`
- **Crescimento (Lv.50):** HP `2395` | Energia `935` | ATK `370` | MATK `97` | DEF `83` | MDEF `72` | Gamma HP/ATK: `1` / `1.02`
- **Passiva:** **Nenhuma** — Sem descrição no banco.

| Slot | ID | Habilidade | Fórmula / Escalamento | Tipo | Custo | Cooldown | Alcance | Efeito / Status |
|---:|---|---|---|---|---:|---:|---:|---|
| 1 | `hjalmar_1` | **Talho de Undvik** | `(a.atk * 1.05) - (b.def * 0.4)` | - | 0 | 1000ms | 65px | damage |
| 2 | `hjalmar_2` | **Quebra-Crânio** | `(a.atk * 1.65) - (b.def * 0.5)` | - | 18 | 5000ms | 65px | bleed / bleed |
| 3 | `hjalmar_3` | **Arremesso de Machadinha** | `(a.atk * 1.45) - (b.def * 0.45)` | - | 25 | 9000ms | 200px | taunt / taunt |
| 4 | `hjalmar_4` | **Salto de Undvik** | `(a.atk * 1.8) - (b.def * 0.55)` | - | 32 | 12000ms | 160px | leap_slow / slow |
| 5 | `hjalmar_5` | **Ciclone de Aço** | `(a.atk * 2.3) - (b.def * 0.6)` | - | 40 | 14000ms | 0px | spin_cc_immune / cc_immune |
| 6 | `hjalmar_6` | **Sangue de Skellige** | `0` | - | 45 | 18000ms | 0px | lifesteal_buff / lifesteal |
| 7 | `hjalmar_7` | **Ímpeto Temerário** | `(a.atk * 2.4) - (b.def * 0.5)` | - | 52 | 20000ms | 65px | fury / fury |
| 8 | `hjalmar_8` | **Matador de Gigantes** | `(a.atk * 3.5) + (b.hp_base * 0.12) - (b.def * 0.7)` | - | 75 | 40000ms | 80px | giant_slayer |

### Keira Metz (`keira`) — Feiticeira
- **Atributos Base (Lv.1):** HP `500` | Energia `255` | ATK `26` | MATK `48` | DEF `20` | MDEF `38` | Crit `12%` (`155%`) | Esquiva `10%` | Vel `124`
- **Crescimento (Lv.50):** HP `2800` | Energia `1278` | ATK `138` | MATK `256` | DEF `113` | MDEF `202` | Gamma HP/ATK: `1` / `1`
- **Passiva:** **Nenhuma** — Sem descrição no banco.

| Slot | ID | Habilidade | Fórmula / Escalamento | Tipo | Custo | Cooldown | Alcance | Efeito / Status |
|---:|---|---|---|---|---:|---:|---:|---|
| 1 | `keira_1` | **Centelha de Velen** | `(a.mat * 1.0) - (b.mdf * 0.35)` | - | 0 | 1000ms | 240px | damage |
| 2 | `keira_2` | **Descarga Arcana** | `(a.mat * 1.55) - (b.mdf * 0.5)` | - | 18 | 5000ms | 240px | chain_lightning |
| 3 | `keira_3` | **Luz da Lâmpada Mágica** | `(a.mat * 1.4) - (b.mdf * 0.4)` | - | 25 | 9000ms | 200px | reveal_and_shred / revealed |
| 4 | `keira_4` | **Esfera de Proteção** | `(a.mat * 1.7) + 100` | - | 32 | 13000ms | 0px | cleanse_and_shield / shield |
| 5 | `keira_5` | **Onda de Repulsão Arcana** | `(a.mat * 2.2) - (b.mdf * 0.6)` | - | 40 | 15000ms | 0px | knockback / knockback |
| 6 | `keira_6` | **Bênção de Aretuza** | `(a.mat * 1.9) + 110` | - | 45 | 18000ms | 0px | heal / regen |
| 7 | `keira_7` | **Conjurar Aparição Aliada** | `(a.mat * 2.0) - (b.mdf * 0.5)` | - | 52 | 18000ms | 0px | summon_ally |
| 8 | `keira_8` | **Tempestade da Torre dos Ratos** | `(a.mat * 3.7) - (b.mdf * 0.8)` | - | 75 | 42000ms | 240px | stun / stun |

### Lambert (`lambert`) — Bruxo
- **Atributos Base (Lv.1):** HP `475` | Energia `195` | ATK `59` | MATK `30` | DEF `16` | MDEF `14` | Crit `21%` (`186%`) | Esquiva `13%` | Vel `130`
- **Crescimento (Lv.50):** HP `2588` | Energia `948` | ATK `318` | MATK `163` | DEF `88` | MDEF `80` | Gamma HP/ATK: `1` / `1.02`
- **Passiva:** **Nenhuma** — Sem descrição no banco.

| Slot | ID | Habilidade | Fórmula / Escalamento | Tipo | Custo | Cooldown | Alcance | Efeito / Status |
|---:|---|---|---|---|---:|---:|---:|---|
| 1 | `lambert_1` | **Disparo de Besta** | `(a.atk * 0.95) - (b.def * 0.35)` | - | 0 | 1000ms | 240px | bleed / bleed |
| 2 | `lambert_2` | **Virote Explosivo de Besta** | `(a.atk * 1.1 + a.mat * 0.7) - (b.def * 0.45)` | - | 18 | 5500ms | 200px | burn / burn |
| 3 | `lambert_3` | **Sinal Aard: Recuo Tático** | `(a.mat * 1.4 + a.atk * 0.4) - (b.mdf * 0.45)` | - | 25 | 9000ms | 130px | knockback_and_retreat / knockback |
| 4 | `lambert_4` | **Sinal Quen: Guarda Cínica** | `(a.atk * 1.0) + (a.mat * 1.0) + 70` | - | 32 | 12000ms | 0px | shield / accuracy_up |
| 5 | `lambert_5` | **Sinal Yrden: Armadilha** | `(a.mat * 1.6 + a.atk * 0.5) - (b.mdf * 0.5)` | - | 40 | 14000ms | 170px | root / root / 2000ms |
| 6 | `lambert_6` | **Sinal Axii: Isca Mental** | `(a.atk * 1.8) - (b.def * 0.5)` | - | 45 | 16000ms | 230px | stun / stun |
| 7 | `lambert_7` | **Sinal Igni: Estopim** | `(a.mat * 2.0 + a.atk * 0.6) - (b.mdf * 0.5)` | - | 52 | 20000ms | 200px | detonate_traps |
| 8 | `lambert_8` | **Saraivada Glacial de Besta** | `(a.atk * 2.0 + a.mat * 1.8) - (b.mdf * 0.7)` | - | 75 | 40000ms | 220px | freeze / freeze |

### Letho de Gulet (`letho`) — Bruxo
- **Atributos Base (Lv.1):** HP `650` | Energia `205` | ATK `58` | MATK `30` | DEF `36` | MDEF `33` | Crit `15%` (`170%`) | Esquiva `9%` | Vel `118`
- **Crescimento (Lv.50):** HP `3880` | Energia `1013` | ATK `313` | MATK `163` | DEF `201` | MDEF `179` | Gamma HP/ATK: `1.02` / `1.02`
- **Passiva:** **Nenhuma** — Sem descrição no banco.

| Slot | ID | Habilidade | Fórmula / Escalamento | Tipo | Custo | Cooldown | Alcance | Efeito / Status |
|---:|---|---|---|---|---:|---:|---:|---|
| 1 | `letho_1` | **Corte da Víbora** | `(a.atk * 0.95) - (b.def * 0.35)` | - | 0 | 900ms | 65px | poison / poison |
| 2 | `letho_2` | **Sinal Yrden: Sombra da Víbora** | `(a.atk * 1.6) - (b.def * 0.5)` | - | 18 | 5500ms | 170px | root / root |
| 3 | `letho_3` | **Sinal Aard: Onda Sísmica** | `(a.mat * 1.3 + a.atk * 0.5) - (b.def * 0.45)` | - | 25 | 9000ms | 0px | knockback / knockback |
| 4 | `letho_4` | **Sinal Quen: Couraça de Obsidiana** | `(a.atk * 1.2) + (a.mat * 1.0) + 90` | - | 32 | 13000ms | 0px | shield_cc_immune / cc_immune |
| 5 | `letho_5` | **Sinal Igni: Fogo de Nilfgaard** | `(a.mat * 1.5 + a.atk * 0.7) - (b.mdf * 0.5)` | - | 40 | 14500ms | 140px | armor_shred / def_down |
| 6 | `letho_6` | **Respiração da Víbora** | `(hp_base * 0.10) + (a.mat * 0.8)` | - | 45 | 18000ms | 0px | cleanse_and_heal / cleanse |
| 7 | `letho_7` | **Sinal Axii: Domínio do Regicida** | `(a.mat * 1.5 + a.atk * 0.5) - (b.mdf * 0.4)` | - | 52 | 20000ms | 190px | stun / stun |
| 8 | `letho_8` | **Execução do Regicida** | `(a.atk * 3.8) - (b.def * 0.6)` | - | 75 | 40000ms | 75px | execute |

### Morkvarg (`morkvarg`) — Predador
- **Atributos Base (Lv.1):** HP `465` | Energia `295` | ATK `44` | MATK `22` | DEF `16` | MDEF `14` | Crit `11%` (`155%`) | Esquiva `7%` | Vel `118`
- **Crescimento (Lv.50):** HP `2558` | Energia `1473` | ATK `237` | MATK `116` | DEF `88` | MDEF `77` | Gamma HP/ATK: `1` / `1`
- **Passiva:** **Nenhuma** — Sem descrição no banco.

| Slot | ID | Habilidade | Fórmula / Escalamento | Tipo | Custo | Cooldown | Alcance | Efeito / Status |
|---:|---|---|---|---|---:|---:|---:|---|
| 1 | `morkvarg_1` | **Garra de Hindarsfjall** | `(a.atk * 1.0) - (b.def * 0.35)` | - | 0 | 900ms | 65px | bleed / bleed |
| 2 | `morkvarg_2` | **Mordida Voraz** | `(a.atk * 1.65) - (b.def * 0.5)` | - | 18 | 5000ms | 65px | drain |
| 3 | `morkvarg_3` | **Uivo do Jardim de Freya** | `(a.mat * 1.2 + a.atk * 0.4) - (b.mdf * 0.4)` | - | 25 | 9500ms | 0px | mark / mark |
| 4 | `morkvarg_4` | **Salto Predatório** | `(a.atk * 1.7) - (b.def * 0.5)` | - | 32 | 12000ms | 160px | dash_stun / stun |
| 5 | `morkvarg_5` | **Dilaceração Selvagem** | `(a.atk * 2.2) - (b.def * 0.6)` | - | 40 | 14000ms | 0px | bleed / bleed |
| 6 | `morkvarg_6` | **Faro de Sangue** | `0` | - | 45 | 17000ms | 0px | speed_buff / speed_up |
| 7 | `morkvarg_7` | **Frenesi Amaldiçoado** | `(a.atk * 2.4) - (b.def * 0.5)` | - | 52 | 19000ms | 70px | bleed_amp / bleed |
| 8 | `morkvarg_8` | **Transformação: Lobisomem** | `(a.atk * 2.5 + a.mat * 1.0) - (b.def * 0.6)` | - | 75 | 45000ms | 0px | transform / transform |

### Olgierd von Everec (`olgierd`) — Espadachim
- **Atributos Base (Lv.1):** HP `580` | Energia `230` | ATK `58` | MATK `46` | DEF `28` | MDEF `26` | Crit `18%` (`182%`) | Esquiva `14%` | Vel `132`
- **Crescimento (Lv.50):** HP `4031` | Energia `1406` | ATK `392` | MATK `320` | DEF `196` | MDEF `184` | Gamma HP/ATK: `0.85` / `0.85`
- **Passiva:** **Nenhuma** — Sem descrição no banco.

| Slot | ID | Habilidade | Fórmula / Escalamento | Tipo | Custo | Cooldown | Alcance | Efeito / Status |
|---:|---|---|---|---|---:|---:|---:|---|
| 1 | `olgierd_1` | **Corte de Sabre Redaniano** | `(a.atk * 1.0) - (b.def * 0.35)` | - | 0 | 900ms | 65px | damage |
| 2 | `olgierd_2` | **Estocada da Companhia Livre** | `(a.atk * 1.65) - (b.def * 0.45)` | - | 18 | 5000ms | 75px | armor_shred / def_down |
| 3 | `olgierd_3` | **Corte Etéreo de Iris** | `(a.atk * 1.3) - (b.def * 0.4)` | - | 25 | 9000ms | 150px | bleed / bleed |
| 4 | `olgierd_4` | **Passo de Fumaça** | `(a.atk * 1.2 + a.mat * 0.8) - (b.def * 0.45)` | - | 32 | 12000ms | 160px | dash |
| 5 | `olgierd_5` | **Valso das Lâminas** | `3 * ((a.atk * 0.8) - (b.def * 0.25))` | - | 40 | 14500ms | 0px | multi_hit |
| 6 | `olgierd_6` | **Aparar Imortal** | `0` | - | 45 | 16000ms | 0px | parry / parry |
| 7 | `olgierd_7` | **Coração de Pedra** | `0` | - | 52 | 20000ms | 0px | def_up / def_up |
| 8 | `olgierd_8` | **Fúria da Iris** | `(a.atk * 3.0 + a.mat * 1.4) - (b.def * 0.4)` | - | 75 | 40000ms | 160px | pierce_crit / crit_chance_up |

### Priscilla (`priscilla`) — Bardo
- **Atributos Base (Lv.1):** HP `595` | Energia `235` | ATK `26` | MATK `36` | DEF `18` | MDEF `22` | Crit `10%` (`150%`) | Esquiva `8%` | Vel `118`
- **Crescimento (Lv.50):** HP `3384` | Energia `1168` | ATK `138` | MATK `196` | DEF `102` | MDEF `121` | Gamma HP/ATK: `1.02` / `1`
- **Passiva:** **Nenhuma** — Sem descrição no banco.

| Slot | ID | Habilidade | Fórmula / Escalamento | Tipo | Custo | Cooldown | Alcance | Efeito / Status |
|---:|---|---|---|---|---:|---:|---:|---|
| 1 | `priscilla_1` | **Nota Cristalina** | `(a.mat * 1.0) - (b.mdf * 0.35)` | - | 0 | 1000ms | 220px | damage |
| 2 | `priscilla_2` | **A Tempestade do Lobo** | `(a.mat * 0.45) + 30` | - | 18 | 6000ms | 0px | heal_over_time / heal_over_time |
| 3 | `priscilla_3` | **Acorde Dissonante** | `(a.mat * 1.6) - (b.mdf * 0.5)` | - | 25 | 9000ms | 200px | slow / slow |
| 4 | `priscilla_4` | **Valsa do Palco** | `(a.mat * 1.4) + 75` | - | 32 | 12000ms | 140px | dash_shield / shield |
| 5 | `priscilla_5` | **Eco Melancólico** | `(a.mat * 2.0) - (b.mdf * 0.5)` | - | 40 | 14500ms | 200px | heal_and_aoe_damage |
| 6 | `priscilla_6` | **Harmonia de Novigrad** | `0` | - | 45 | 18000ms | 0px | def_up / def_up |
| 7 | `priscilla_7` | **Silêncio do Teatro** | `(a.mat * 2.1) - (b.mdf * 0.5)` | - | 52 | 20000ms | 220px | silence / silence |
| 8 | `priscilla_8` | **Serenata Eterna** | `(a.mat * 3.2) + 180` | - | 75 | 42000ms | 0px | cleanse_heal_aoe / cleanse |

### Régis (`regis`) — Vampiro
- **Atributos Base (Lv.1):** HP `510` | Energia `220` | ATK `56` | MATK `52` | DEF `22` | MDEF `24` | Crit `20%` (`208%`) | Esquiva `19%` | Vel `142`
- **Crescimento (Lv.50):** HP `1935` | Energia `779` | ATK `209` | MATK `194` | DEF `84` | MDEF `92` | Gamma HP/ATK: `1.25` / `1.25`
- **Passiva:** **Nenhuma** — Sem descrição no banco.

| Slot | ID | Habilidade | Fórmula / Escalamento | Tipo | Custo | Cooldown | Alcance | Efeito / Status |
|---:|---|---|---|---|---:|---:|---:|---|
| 1 | `regis_1` | **Toque Corrosivo** | `(a.mat * 1.0) - (b.mdf * 0.35)` | - | 0 | 1000ms | 200px | armor_shred / def_down |
| 2 | `regis_2` | **Garras do Ancião** | `(a.mat * 1.1 + a.atk * 0.7) - (b.mdf * 0.45)` | - | 18 | 5500ms | 70px | drain |
| 3 | `regis_3` | **Fumaça Alquímica** | `(a.mat * 1.5) - (b.mdf * 0.45)` | - | 25 | 9500ms | 200px | blind / blind |
| 4 | `regis_4` | **Forma Etérea** | `(a.mat * 1.4) - (b.mdf * 0.45)` | - | 32 | 12000ms | 160px | dash |
| 5 | `regis_5` | **Revoada de Morcegos** | `(a.mat * 2.2) - (b.mdf * 0.6)` | - | 40 | 14500ms | 220px | knockback / knockback |
| 6 | `regis_6` | **Transmutação Sanguínea** | `(a.mat * 1.8) + 100` | - | 45 | 18000ms | 200px | cleanse_and_heal / cleanse |
| 7 | `regis_7` | **Transfusão Sanguínea** | `(a.mat * 2.0) - (b.mdf * 0.5)` | - | 52 | 20000ms | 180px | blood_transfusion / mark |
| 8 | `regis_8` | **Frenesi de Tesham Mutna** | `(a.mat * 3.1) - (b.mdf * 0.7)` | - | 75 | 45000ms | 0px | lifesteal_party_aoe / lifesteal |

### Shani (`shani`) — Médica
- **Atributos Base (Lv.1):** HP `590` | Energia `285` | ATK `24` | MATK `38` | DEF `19` | MDEF `24` | Crit `10%` (`150%`) | Esquiva `8%` | Vel `118`
- **Crescimento (Lv.50):** HP `3356` | Energia `1433` | ATK `130` | MATK `207` | DEF `105` | MDEF `132` | Gamma HP/ATK: `1.02` / `1`
- **Passiva:** **Nenhuma** — Sem descrição no banco.

| Slot | ID | Habilidade | Fórmula / Escalamento | Tipo | Custo | Cooldown | Alcance | Efeito / Status |
|---:|---|---|---|---|---:|---:|---:|---|
| 1 | `shani_1` | **Incisão Venenosa** | `(a.atk * 0.95 + a.mat * 0.35) - (b.def * 0.35)` | - | 0 | 900ms | 85px | poison / poison |
| 2 | `shani_2` | **Curativo de Campo** | `(a.mat * 2.25) + 145` | - | 18 | 5000ms | 220px | cleanse_and_heal / cleanse |
| 3 | `shani_3` | **Golpe Arterial** | `(a.atk * 1.45 + a.mat * 0.65) - (b.def * 0.4)` | - | 25 | 9000ms | 85px | bleed / bleed |
| 4 | `shani_4` | **Tenda de Socorros** | `(a.mat * 0.85) + 55` | - | 32 | 12000ms | 0px | heal_over_time / regen |
| 5 | `shani_5` | **Toxina de Oxenfurt** | `(a.mat * 2.2) - (b.mdf * 0.5)` | - | 40 | 14500ms | 200px | poison / poison |
| 6 | `shani_6` | **Sutura de Emergência** | `(a.mat * 2.5) + 170` | - | 45 | 18000ms | 220px | shield / shield |
| 7 | `shani_7` | **Adrenalina Cirúrgica** | `0` | - | 52 | 20000ms | 200px | buff_atk_speed / atk_speed_up |
| 8 | `shani_8` | **Milagre de Brenna** | `(a.mat * 3.8) + 260` | - | 75 | 45000ms | 0px | mass_heal_immunity / cc_immune |

### Sigismund Dijkstra (`dijkstra`) — Estrategista
- **Atributos Base (Lv.1):** HP `480` | Energia `185` | ATK `44` | MATK `24` | DEF `25` | MDEF `23` | Crit `23%` (`186%`) | Esquiva `5%` | Vel `102`
- **Crescimento (Lv.50):** HP `2615` | Energia `903` | ATK `237` | MATK `127` | DEF `138` | MDEF `127` | Gamma HP/ATK: `1` / `1`
- **Passiva:** **Nenhuma** — Sem descrição no banco.

| Slot | ID | Habilidade | Fórmula / Escalamento | Tipo | Custo | Cooldown | Alcance | Efeito / Status |
|---:|---|---|---|---|---:|---:|---:|---|
| 1 | `dijkstra_1` | **Golpe de Bengala** | `(a.atk * 1.05) - (b.def * 0.4)` | - | 0 | 1100ms | 65px | slow / slow |
| 2 | `dijkstra_2` | **Marca da Inteligência** | `(a.atk * 1.2) - (b.def * 0.3)` | - | 18 | 6000ms | 200px | vulnerability / vulnerability |
| 3 | `dijkstra_3` | **Pó Cegante de Novigrad** | `(a.atk * 1.3) - (b.def * 0.4)` | - | 25 | 9000ms | 120px | blind / blind |
| 4 | `dijkstra_4` | **Suborno Tático** | `(a.atk * 1.4) - (b.def * 0.4)` | - | 32 | 14000ms | 180px | stun / stun |
| 5 | `dijkstra_5` | **Armadilha da Casa de Banhos** | `(a.atk * 2.2) - (b.def * 0.6)` | - | 40 | 14000ms | 180px | bleed / bleed |
| 6 | `dijkstra_6` | **Concentração Tática** | `0` | - | 45 | 18000ms | 0px | buff / fury |
| 7 | `dijkstra_7` | **Pacto de Guarda-Costas** | `(a.atk * 2.5) - (b.def * 0.5)` | - | 52 | 18000ms | 200px | bodyguard_pact / shield |
| 8 | `dijkstra_8` | **Xeque-Mate Redaniano** | `(a.atk * 3.6) - (b.def * 0.7)` | - | 75 | 40000ms | 200px | armor_shred / def_down |

### Syanna (`syanna`) — Duelista
- **Atributos Base (Lv.1):** HP `515` | Energia `210` | ATK `52` | MATK `38` | DEF `22` | MDEF `24` | Crit `20%` (`220%`) | Esquiva `13%` | Vel `128`
- **Crescimento (Lv.50):** HP `2883` | Energia `1045` | ATK `284` | MATK `207` | DEF `121` | MDEF `132` | Gamma HP/ATK: `1` / `1`
- **Passiva:** **Nenhuma** — Sem descrição no banco.

| Slot | ID | Habilidade | Fórmula / Escalamento | Tipo | Custo | Cooldown | Alcance | Efeito / Status |
|---:|---|---|---|---|---:|---:|---:|---|
| 1 | `syanna_1` | **Punhal de Beauclair** | `(a.atk * 0.95) - (b.def * 0.35)` | - | 0 | 900ms | 65px | bleed / bleed |
| 2 | `syanna_2` | **Lâmina Envenenada** | `(a.atk * 1.6) - (b.def * 0.45)` | - | 18 | 5000ms | 65px | poison / poison |
| 3 | `syanna_3` | **Virote Oculto** | `(a.atk * 1.5) - (b.def * 0.45)` | - | 25 | 9000ms | 200px | root / root |
| 4 | `syanna_4` | **Névoa das Mil Fábulas** | `0` | - | 32 | 13000ms | 0px | stealth / stealth |
| 5 | `syanna_5` | **Chuva de Adagas** | `(a.atk * 2.2) - (b.def * 0.6)` | - | 40 | 14500ms | 0px | bleed / bleed |
| 6 | `syanna_6` | **Fita Encantada** | `(a.atk * 1.1) + 70` | - | 45 | 18000ms | 0px | cleanse_and_shield / mp_regen |
| 7 | `syanna_7` | **Golpe Traiçoeiro** | `(a.atk * 2.3) - (b.def * 0.5)` | - | 52 | 19000ms | 150px | dash_crit_ready / crit_dmg_up |
| 8 | `syanna_8` | **Vingança do Sol Negro** | `(a.atk * 3.6) - (b.def * 0.7)` | - | 75 | 40000ms | 200px | crit_bonus_poisoned / poison |

### Triss Merigold (`triss`) — Feiticeira
- **Atributos Base (Lv.1):** HP `600` | Energia `250` | ATK `28` | MATK `50` | DEF `30` | MDEF `32` | Crit `13%` (`160%`) | Esquiva `9%` | Vel `122`
- **Crescimento (Lv.50):** HP `3435` | Energia `1250` | ATK `149` | MATK `269` | DEF `168` | MDEF `174` | Gamma HP/ATK: `1.02` / `1`
- **Passiva:** **Nenhuma** — Sem descrição no banco.

| Slot | ID | Habilidade | Fórmula / Escalamento | Tipo | Custo | Cooldown | Alcance | Efeito / Status |
|---:|---|---|---|---|---:|---:|---:|---|
| 1 | `triss_1` | **Centelha Ígnea** | `(a.mat * 1.05) - (b.mdf * 0.35)` | - | 0 | 1000ms | 240px | damage |
| 2 | `triss_2` | **Labareda de Teméria** | `(a.mat * 1.6) - (b.mdf * 0.5)` | - | 18 | 5000ms | 240px | burn / burn |
| 3 | `triss_3` | **Onda Incendiária** | `(a.mat * 1.55) - (b.mdf * 0.45)` | - | 25 | 9000ms | 150px | knockback / knockback |
| 4 | `triss_4` | **Escudo de Brasas** | `(a.mat * 1.7) + 85` | - | 32 | 12500ms | 0px | shield / shield |
| 5 | `triss_5` | **Explosão de Sodden** | `(a.mat * 2.3) - (b.mdf * 0.6)` | - | 40 | 14500ms | 220px | stun / stun |
| 6 | `triss_6` | **Cauterização Arcana** | `(a.mat * 1.75) + 95` | - | 45 | 18000ms | 200px | cleanse_and_heal / cleanse |
| 7 | `triss_7` | **Passo de Cinzas** | `(a.mat * 2.1) - (b.mdf * 0.5)` | - | 52 | 20000ms | 160px | blink |
| 8 | `triss_8` | **Granizo de Merigold** | `(a.mat * 3.9) - (b.mdf * 0.8)` | - | 75 | 42000ms | 240px | burn / burn |

### Vlodimir von Everec (`vlodimir`) — Duelista
- **Atributos Base (Lv.1):** HP `485` | Energia `200` | ATK `44` | MATK `34` | DEF `20` | MDEF `22` | Crit `14%` (`162%`) | Esquiva `16%` | Vel `124`
- **Crescimento (Lv.50):** HP `2668` | Energia `990` | ATK `240` | MATK `182` | DEF `110` | MDEF `121` | Gamma HP/ATK: `1` / `1`
- **Passiva:** **Nenhuma** — Sem descrição no banco.

| Slot | ID | Habilidade | Fórmula / Escalamento | Tipo | Custo | Cooldown | Alcance | Efeito / Status |
|---:|---|---|---|---|---:|---:|---:|---|
| 1 | `vlodimir_1` | **Estocada Espectral** | `(a.atk * 0.85 + a.mat * 0.4) - (b.def * 0.35)` | - | 0 | 900ms | 65px | damage |
| 2 | `vlodimir_2` | **Atravessar Corpos** | `(a.atk * 1.1 + a.mat * 0.7) - (b.mdf * 0.45)` | - | 18 | 5000ms | 150px | dash |
| 3 | `vlodimir_3` | **Galanteio Provocador** | `(a.mat * 1.3 + a.atk * 0.4) - (b.mdf * 0.4)` | - | 25 | 9000ms | 0px | taunt / taunt |
| 4 | `vlodimir_4` | **Forma Espectral** | `0` | - | 32 | 13000ms | 0px | spectral_form / invisibility |
| 5 | `vlodimir_5` | **Dança das Bodas** | `3 * ((a.atk * 0.65 + a.mat * 0.4) - (b.def * 0.25))` | - | 40 | 14500ms | 0px | multi_hit |
| 6 | `vlodimir_6` | **Brinde do Finado** | `0` | - | 45 | 17000ms | 0px | buff_atk_speed / atk_speed_up |
| 7 | `vlodimir_7` | **Sopro do Além** | `(a.mat * 2.1) - (b.mdf * 0.5)` | - | 52 | 20000ms | 180px | weaken / weakness |
| 8 | `vlodimir_8` | **Assombração dos Von Everec** | `(a.atk * 2.2 + a.mat * 2.0) - (b.mdf * 0.7)` | - | 75 | 40000ms | 0px | fear / fear |

### Yennefer de Vengerberg (`yennefer`) — Feiticeira
- **Atributos Base (Lv.1):** HP `460` | Energia `265` | ATK `24` | MATK `66` | DEF `16` | MDEF `26` | Crit `18%` (`180%`) | Esquiva `11%` | Vel `136`
- **Crescimento (Lv.50):** HP `2555` | Energia `1333` | ATK `127` | MATK `356` | DEF `91` | MDEF `143` | Gamma HP/ATK: `1` / `1`
- **Passiva:** **Nenhuma** — Sem descrição no banco.

| Slot | ID | Habilidade | Fórmula / Escalamento | Tipo | Custo | Cooldown | Alcance | Efeito / Status |
|---:|---|---|---|---|---:|---:|---:|---|
| 1 | `yennefer_1` | **Raio de Obsidiana** | `(a.mat * 1.05) - (b.mdf * 0.35)` | - | 0 | 1000ms | 240px | damage |
| 2 | `yennefer_2` | **Corvo de Obsidiana** | `(a.mat * 1.65) - (b.mdf * 0.5)` | - | 18 | 5500ms | 240px | blind / blind |
| 3 | `yennefer_3` | **Maldição de Vengerberg** | `(a.mat * 1.45) - (b.mdf * 0.4)` | - | 25 | 9000ms | 200px | dispel / dispel |
| 4 | `yennefer_4` | **Portal de Aretuza** | `(a.mat * 1.4) - (b.mdf * 0.45)` | - | 32 | 12500ms | 160px | blink |
| 5 | `yennefer_5` | **Onda Telecinética** | `(a.mat * 2.2) - (b.mdf * 0.6)` | - | 40 | 14500ms | 0px | knockback / knockback |
| 6 | `yennefer_6` | **Cúpula Arcana** | `(a.mat * 1.65) + 95` | - | 45 | 18000ms | 0px | shield / crit_dmg_up |
| 7 | `yennefer_7` | **Rito Necromântico** | `(a.mat * 2.3) - (b.mdf * 0.5)` | - | 52 | 20000ms | 200px | drain |
| 8 | `yennefer_8` | **Fúria da Estrela de Obsidiana** | `(a.mat * 3.9) - (b.mdf * 0.8)` | - | 75 | 42000ms | 240px | stun / stun |

### Zoltan Chivay (`zoltan`) — Guerreiro
- **Atributos Base (Lv.1):** HP `450` | Energia `185` | ATK `64` | MATK `18` | DEF `24` | MDEF `16` | Crit `18%` (`195%`) | Esquiva `3%` | Vel `108`
- **Crescimento (Lv.50):** HP `2450` | Energia `918` | ATK `346` | MATK `97` | DEF `132` | MDEF `91` | Gamma HP/ATK: `1` / `1.02`
- **Passiva:** **Nenhuma** — Sem descrição no banco.

| Slot | ID | Habilidade | Fórmula / Escalamento | Tipo | Custo | Cooldown | Alcance | Efeito / Status |
|---:|---|---|---|---|---:|---:|---:|---|
| 1 | `zoltan_1` | **Machadada de Mahakam** | `(a.atk * 1.05) - (b.def * 0.4)` | - | 0 | 1000ms | 65px | damage |
| 2 | `zoltan_2` | **Quebra-Escudos** | `(a.atk * 1.65) - (b.def * 0.45)` | - | 18 | 5000ms | 65px | armor_shred / def_down |
| 3 | `zoltan_3` | **Brado de Mahakam** | `(a.atk * 1.25) - (b.def * 0.4)` | - | 25 | 9000ms | 0px | taunt / taunt |
| 4 | `zoltan_4` | **Investida Anã** | `(a.atk * 1.7) - (b.def * 0.5)` | - | 32 | 12500ms | 150px | dash_stun / stun |
| 5 | `zoltan_5` | **Giro da Sihil** | `(a.atk * 2.25) - (b.def * 0.6)` | - | 40 | 14500ms | 0px | bleed / bleed |
| 6 | `zoltan_6` | **Juramento de Mahakam** | `(hp_base * 0.14) + (a.def * 1.2)` | - | 45 | 18000ms | 0px | heal_and_cc_immune / dwarf_frenzy |
| 7 | `zoltan_7` | **Arremesso de Machadinha** | `(a.atk * 2.1) - (b.def * 0.5)` | - | 52 | 20000ms | 200px | slow / slow |
| 8 | `zoltan_8` | **Linha de Frente da Companhia Livre** | `(a.atk * 3.0 + a.def * 1.0) - (b.def * 0.7)` | - | 75 | 40000ms | 0px | knockback_and_party_def / knockback |

## 3. Todos os Inimigos Comuns (26)

| ID | Nome | Mapa(s) | Nível | HP | ATK | MATK | DEF | MDEF | Vel (DB→Real) | Alcance (DB→Real) | EXP | Drops / Loot |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| `ovelha` | **Ovelha** | - | 1 | 110 | 20 | 10 | 2 | 6 | 40→60 | 35→42 | 10 | item_gold (0%); Vitriol (0%); Vinho (0%) |
| `porco` | **Porco** | - | 1 | 130 | 20 | 10 | 3 | 6 | 40→60 | 35→42 | 10 | item_gold (0%); Pão (0%); Couro de Monstro (0%) |
| `vaca` | **Vaca** | - | 1 | 200 | 20 | 10 | 5 | 6 | 35→60 | 35→42 | 12 | item_gold (0%); Couro de Monstro (0%); Vinho (0%) |
| `lobo` | **Lobo Selvagem** | Encruzilhada do Pomar (`encruzilhadadopomar`) | 2 | 260 | 28 | 8 | 8 | 6 | 105→101 | 36→42 | 17 | item_gold (0%); Carne (0%); Coração de Monstro (0%); Cérebro de Monstro (0%); Olho de Monstro (0%); Sangue de Monstro (0%) |
| `rato` | **Rato** | Ilha Tarrafa (`ilhatarrafa`) | 2 | 400 | 14 | 6 | 4 | 5 | 92→88 | 30→42 | 14 | item_gold (0%); Essência Mágica (0%); Sangue de Monstro (0%); Lingote de Aço Negro (0%) |
| `urso` | **Urso** | Encruzilhada do Pomar (`encruzilhadadopomar`) | 5 | 1107 | 74 | 48 | 30 | 28 | 72→69 | 42→42 | 58 | item_gold (0%); Carne (0%); Armadura de Cidarian (0%); Botas de Assassino (0%); Coração de Monstro (0%); Cérebro de Monstro (0%) |
| `afogador` | **Afogador** | Ilha Tarrafa (`ilhatarrafa`) | 6 | 1175 | 87 | 57 | 31 | 29 | 88→84 | 38→42 | 74 | item_gold (0%); Coração de Monstro (0%); Cérebro de Monstro (0%); Olho de Monstro (0%); Sangue de Monstro (0%); Couro de Monstro (0%) |
| `aparicao` | **Aparição** | Ilha Tarrafa (`ilhatarrafa`), Midcopse (`midcopse`) | 9 | 706 | 129 | 148 | 49 | 57 | 86→83 | 44→44 | 114 | item_gold (0%); Coração de Monstro (0%); Cérebro de Monstro (0%); Olho de Monstro (0%); Sangue de Monstro (0%); Couro de Monstro (0%) |
| `barghest` | **Barghest** | Midcopse (`midcopse`) | 15 | 1149 | 179 | 188 | 54 | 59 | 108→104 | 42→42 | 180 | item_gold (0%); Coração de Monstro (0%); Cérebro de Monstro (0%); Olho de Monstro (0%); Sangue de Monstro (0%); Couro de Monstro (0%) |
| `harpia` | **Harpia** | Ruínas Carbonizadas (`ruinascarbonizadas`) | 17 | 1074 | 204 | 133 | 57 | 59 | 112→108 | 44→44 | 210 | item_gold (0%); Coração de Monstro (0%); Cérebro de Monstro (0%); Olho de Monstro (0%); Sangue de Monstro (0%); Couro de Monstro (0%) |
| `lugubre` | **Lúgubre** | Pomar Branco (`pomarbranco`) | 18 | 920 | 48 | 18 | 18 | 10 | 105→101 | 48→48 | 115 | - |
| `carnical` | **Carniçal** | Ruínas Carbonizadas (`ruinascarbonizadas`) | 20 | 1538 | 221 | 144 | 70 | 67 | 92→88 | 40→42 | 252 | item_gold (0%); Coração de Monstro (0%); Cérebro de Monstro (0%); Olho de Monstro (0%); Sangue de Monstro (0%); Couro de Monstro (0%) |
| `verdum` | **Verdum** | Pomar Branco (`pomarbranco`) | 20 | 1050 | 54 | 24 | 22 | 14 | 100→96 | 50→50 | 130 | - |
| `barroso` | **Barroso (Mucknixer)** | Lindenvale (`lindenvale`) | 25 | 1999 | 285 | 185 | 79 | 80 | 110→106 | 40→42 | 372 | item_gold (0%); Coração de Monstro (0%); Cérebro de Monstro (0%); Olho de Monstro (0%); Sangue de Monstro (0%); Couro de Monstro (0%) |
| `carnical_atroz` | **Carniçal Atroz** | Lindenvale (`lindenvale`) | 30 | 1881 | 327 | 213 | 106 | 98 | 92→88 | 42→42 | 468 | item_gold (0%); Coração de Monstro (0%); Cérebro de Monstro (0%); Olho de Monstro (0%); Sangue de Monstro (0%); Couro de Monstro (0%) |
| `gargula` | **Gárgula** | Byways (`byways`) | 33 | 1771 | 330 | 215 | 117 | 117 | 58→60 | 46→46 | 588 | item_gold (0%); Ventos do Norte (0%); Samum (0%); Dragão Dançante (0%); Dimerítio (0%); Coração de Monstro (0%) |
| `nekker` | **Nekker** | Mina do Irmão Desaparecido (`minadoirmao`) | 38 | 2023 | 427 | 278 | 113 | 114 | 108→104 | 40→42 | 672 | item_gold (0%); Mutagênico Vermelho (0%); Mutagênico Azul (0%); Mutagênico Verde (0%); Vitriol (0%); Rubedo (0%) |
| `cerberus_cacada` | **Cão da Caçada Selvagem** | - | 40 | 8861 | 448 | 291 | 131 | 132 | 106→102 | 42→42 | 936 | item_gold (0%); Essência Mágica (0%); Lingote de Meteorito (0%); Mutagênico Azul (0%) |
| `golem` | **Golem** | Byways (`byways`) | 40 | 1608 | 398 | 259 | 139 | 132 | 52→60 | 48→48 | 828 | item_gold (0%); Essência Mágica (0%); Troféu de Monstro (0%); Coração de Monstro (0%); Cérebro de Monstro (0%); Olho de Monstro (0%) |
| `pantera` | **Pantera Negra** | Carvalho Ancestral (`carvalhoancestral`) | 40 | 1503 | 457 | 297 | 116 | 120 | 118→113 | 42→42 | 768 | item_gold (0%); Carne (0%); Coração de Monstro (0%); Cérebro de Monstro (0%); Olho de Monstro (0%); Sangue de Monstro (0%) |
| `sucubo` | **Súcubo** | Carvalho Ancestral (`carvalhoancestral`) | 47 | 1839 | 476 | 533 | 139 | 161 | 118→113 | 52→52 | 1128 | item_gold (0%); Mutagênico Vermelho (0%); Mutagênico Azul (0%); Mutagênico Verde (0%); Vitriol (0%); Rubedo (0%) |
| `endriuga` | **Endriúga** | Pântano Retorcido (`pantanoretorcido`) | 48 | 2948 | 516 | 335 | 154 | 145 | 98→94 | 44→44 | 1152 | item_gold (0%); Coração de Monstro (0%); Cérebro de Monstro (0%); Olho de Monstro (0%); Sangue de Monstro (0%); Couro de Monstro (0%) |
| `bruxaquatica` | **Bruxa Aquática** | Pântano Retorcido (`pantanoretorcido`) | 51 | 2519 | 527 | 580 | 151 | 173 | 96→92 | 52→52 | 1344 | item_gold (0%); Coração de Monstro (0%); Cérebro de Monstro (0%); Olho de Monstro (0%); Sangue de Monstro (0%); Couro de Monstro (0%) |
| `guerreiroendriuga` | **Guerreiro Endriúga** | Pântano Retorcido (`pantanoretorcido`) | 51 | 3085 | 560 | 364 | 170 | 157 | 96→92 | 48→48 | 1416 | item_gold (0%); Espada de Aço Daystar (0%); Espada de Prata Tlareg (0%); Machado de Mahakam (0%); Coração de Monstro (0%); Cérebro de Monstro (0%) |
| `necroso` | **Necroso** | Poleiro do Corvo (`poleirodocorvo`) | 56 | 6817 | 614 | 399 | 174 | 171 | 88→84 | 48→48 | 1656 | item_gold (0%); Coração de Monstro (0%); Cérebro de Monstro (0%); Olho de Monstro (0%); Sangue de Monstro (0%); Couro de Monstro (0%) |
| `aparicaonoturna` | **Aparição Noturna** | Poleiro do Corvo (`poleirodocorvo`) | 58 | 2390 | 623 | 698 | 180 | 194 | 104→100 | 64→64 | 1872 | item_gold (0%); Coração de Monstro (0%); Cérebro de Monstro (0%); Olho de Monstro (0%); Sangue de Monstro (0%); Couro de Monstro (0%) |

## 4. Todos os Mini-Bosses e Bosses (13)

| ID | Nome | Tipo | Mapa(s) | Nível | HP (DB→Real) | ATK / MATK (DB→Real) | DEF / MDEF (DB→Real) | EXP | Comportamentos / Habilidades Especiais |
|---|---|---|---|---:|---:|---:|---:|---:|---|
| `grifo` | **Grifo (Boss)** | Boss | Encruzilhada do Pomar (`encruzilhadadopomar`) | 7 | 6655→6655 | 149/127→149/127 | 46/46→46/46 | 228 | description, physDodgeChance |
| `damadapeste` | **Dama da Peste (Boss)** | Boss | Ilha Tarrafa (`ilhatarrafa`) | 13 | 12041→12041 | 237/273→237/273 | 68/68→68/68 | 372 | description, physBlockChance, rules, poisonBonusDmgPct |
| `jenny_dos_bosques` | **Jenny dos Bosques (Boss)** | Boss | Midcopse (`midcopse`) | 20 | 19609→19609 | 343/394→343/394 | 95/95→95/95 | 552 | description, cloneMechanic, rules |
| `cocatriz` | **Cocatriz (Boss)** | Boss | Ruínas Carbonizadas (`ruinascarbonizadas`) | 28 | 29371→29371 | 467/397→467/397 | 124/124→124/124 | 816 | description, physDodgeChance, rules |
| `bruxasepulcral` | **Bruxa Sepulcral (Boss)** | Boss | Lindenvale (`lindenvale`) | 37 | 41796→41796 | 608/517→608/517 | 159/159→159/159 | 1380 | description, multiTargetDeathDoubleDmg, rules |
| `aracnaquintinosa` | **Aracna Quitinosa (Mini-Boss)** | Boss | Mina do Irmão Desaparecido (`minadoirmao`) | 44 | 26592→26592 | 628/471→628/471 | 171/171→171/171 | 1416 | description, debuffBonus, counterPoisonChance, rushParalyzedTarget, rules |
| `arachna` | **Aracna Venenosa (Mini-Boss)** | Boss | Mina do Irmão Desaparecido (`minadoirmao`) | 45 | 27348→27348 | 641/481→641/481 | 175/175→175/175 | 1512 | description, pullFleeingTarget, rules |
| `ekkimu` | **Ekkimu (Boss)** | Boss | Byways (`byways`) | 45 | 54207→54207 | 736/626→736/626 | 189/189→189/189 | 2016 | description, speedScaling, critCheckRegenBar, rules |
| `harrisi` | **Harrisi (Boss)** | Boss | Mina do Irmão Desaparecido (`minadoirmao`) | 47 | 58274→58274 | 769/654→769/654 | 197/197→197/197 | 2520 | description, debuffBonus, counterPoisonChance, rushParalyzedTarget, pullFleeingTarget, poisonCombustion, rules |
| `liche` | **Liche  (Boss)** | Boss | Carvalho Ancestral (`carvalhoancestral`) | 55 | 72347→72347 | 899/1034→899/1034 | 227/227→227/227 | 3840 | description, magicHitStackAtkPct, rules |
| `fiend` | **Demônio — Fiend (Boss)** | Boss | Pântano Retorcido (`pantanoretorcido`) | 60 | 82280→82280 | 981/834→981/834 | 246/246→246/246 | 4920 | description, sequentialCycle, immunities, rules |
| `fetulho` | **Fetulho (Boss)** | Boss | Poleiro do Corvo (`poleirodocorvo`) | 66 | 95436→95436 | 1079/1241→1079/1241 | 269/269→269/269 | 7800 | description, phaseBars, secretSkipToLastBarIfMapCleared, reflectDamagePercent, rules |
| `nithral` | **Nithral — Guerreiro da Caçada (Boss)** | Boss | Undvik — Campo de Gelo (`undvik`) | 72 | 106872→106872 | 1180/1003→1180/1003 | 292/292→292/292 | 11760 | description, rules |

## 5. Lista Completa de Status / Buffs / Debuffs (68)

| ID | Nome | Categoria | Duração Padrão | Potência (%) | Bloqueios (Move/Atk/Skill) | Mensagem / Descrição |
|---|---|---|---:|---:|---|---|
| `accuracy_up` | **Precisão** | buff | 20000ms | 20% | - | +20% acerto |
| `atk_buff` | **Fúria de Combate** | buff | 12000ms | 20% | - | Aumenta ataque |
| `atk_speed_up` | **Velocidade de Ataque** | buff | 15000ms | 20% | - | -20% intervalo de ataque |
| `atk_up` | **Força** | buff | 20000ms | 15% | - | +15% ATK físico |
| `bard_damage_boost` | **Balada do Bardo** | buff | 6000ms | 0% | - | Aumenta o dano causado em +40%. |
| `cc_immune` | **Imunidade** | buff | 6000ms | 100% | - | Bloqueia CCs e debuffs |
| `chaos_channeling` | **Canalização do Caos** | buff | 6000ms | 0% | - | Amplia o poder mágico em +50%. |
| `crit_boost` | **Golpe Certeiro** | buff | 6000ms | 0% | - | Garante acerto crítico no próximo golpe. |
| `crit_chance_up` | **Chance Crítica** | buff | 20000ms | 15% | - | +15% chance crítica |
| `crit_dmg_up` | **Dano Crítico** | buff | 20000ms | 25% | - | +25% dano crítico |
| `death_prevention` | **Último Suspiro** | buff | 6000ms | 0% | - | Impede golpe fatal mantendo 1 HP. |
| `def_up` | **Defesa** | buff | 20000ms | 15% | - | +15% DEF física e mágica |
| `dwarf_frenzy` | **Frenesi Anão** | buff | 6000ms | 0% | - | Aumenta o dano conforme a vida perdida (até +85%). |
| `dwarf_fury` | **Fúria Anã** | buff | 6000ms | 0% | - | Zera a defesa mas amplia ataque em +35%. |
| `elem_res` | **Resistência Elemental** | buff | 20000ms | 20% | - | +20% resistência elemental e mágica |
| `evasion_up` | **Esquiva** | buff | 15000ms | 15% | - | +15% esquiva |
| `fury` | **Fúria** | buff | 10000ms | 25% | - | +25% dano causado temporário |
| `haste` | **Aceleração** | buff | 6000ms | 25% | - | Aumenta velocidade de movimento em +35%. |
| `heal_over_time` | **Regeneração Contínua** | buff | 6000ms | 10% | - | Restaura vida continuamente ao longo do tempo. |
| `hp_regen` | **Regeneração HP** | buff | 15000ms | 4% | - | Cura periódica a cada 1s |
| `int_up` | **Poder Arcano** | buff | 20000ms | 15% | - | +15% ATK mágico |
| `invisibility` | **Invisibilidade** | buff | 8000ms | 0% | - | Oculta de monstros comuns |
| `iron_skin` | **Pele de Ferro** | buff | 6000ms | 25% | - | Aumenta a defesa em +25 por 8s. |
| `lifesteal` | **Drenagem de Vida** | buff | 8000ms | 20% | - | Converte % do dano em HP |
| `mp_regen` | **Regeneração MP** | buff | 15000ms | 6% | - | Recupera energia a cada 1s |
| `parry` | **Aparar** | buff | 8000ms | 50% | - | Reduz e contra-ataca golpes |
| `quen_reflect` | **Reflexão de Quen** | buff | 6000ms | 0% | - | Reflete 35% do dano recebido de volta ao atacante. |
| `reflect` | **Reflexão** | buff | 8000ms | 25% | - | Reflete parte do dano |
| `regen` | **Cura Contínua** | buff | 12000ms | 5% | - | Recupera HP periodicamente |
| `shield` | **Escudo** | buff | 10000ms | 25% | - | Absorve dano recebido |
| `speed_boost` | **Impulso de Velocidade** | buff | 6000ms | 25% | - | Aumenta velocidade de movimento em +35%. |
| `speed_up` | **Velocidade** | buff | 20000ms | 20% | - | +20% velocidade de movimento |
| `stealth` | **Furtivo** | buff | 10000ms | 0% | - | Oculta dos monstros comuns |
| `tavern_luck` | **Sorte de Taberna** | buff | 6000ms | 0% | - | Dobra a chance de crítico e aumenta chance de drop em +80%. |
| `transform` | **Transformação** | buff | 12000ms | 15% | - | Altera forma e bônus temporários |
| `transformation` | **Transformação Bestial** | buff | 6000ms | 0% | - | Transforma o herói aumentando dano em +60% e concedendo vampirismo. |
| `undying` | **Último Suspiro** | buff | 8000ms | 0% | - | Impede morte fatal temporariamente |
| `fear` | **Medo** | cc | 3000ms | 0% | Move+Atk+Skill | Você está aterrorizado! |
| `freeze` | **Congelamento** | cc | 2500ms | 0% | Move+Atk+Skill | Você foi congelado! |
| `knockdown` | **Knockdown** | cc | 1500ms | 0% | Move+Atk+Skill | Você foi derrubado! |
| `paralyze` | **Paralisia** | cc | 3500ms | 0% | Move+Atk+Skill | Você está paralisado! |
| `petrify` | **Petrificação** | cc | 2500ms | 0% | Move+Atk+Skill | Você foi petrificado! |
| `root` | **Enraizamento** | cc | 4000ms | 0% | Move | Você está enraizado! |
| `silence` | **Silêncio** | cc | 3500ms | 0% | Skill | Você foi silenciado! |
| `sleep` | **Sono** | cc | 4000ms | 0% | Move+Atk+Skill | Você caiu em sono profundo! |
| `stun` | **Atordoamento** | cc | 2000ms | 0% | Move+Atk+Skill | Você está atordoado! |
| `taunt` | **Provocação** | cc | 4000ms | 0% | - | Você foi provocado! |
| `antiheal` | **Anti-Cura** | debuff | 8000ms | 50% | - | Você está com cura reduzida! |
| `atk_down` | **Redução de Ataque** | debuff | 8000ms | 20% | - | Seu ataque foi reduzido! |
| `blind` | **Cegueira** | debuff | 5000ms | 35% | - | Você está cego! |
| `confusion` | **Confusão** | debuff | 6000ms | 25% | - | Você está confuso! |
| `confusion_slow` | **Confusão Lenta** | debuff | 6000ms | 30% | - | Você está confuso e lento! |
| `curse` | **Maldição** | debuff | 12000ms | 12% | - | Você foi amaldiçoado! |
| `def_down` | **Redução de Defesa** | debuff | 8000ms | 25% | - | Sua defesa foi reduzida! |
| `exhaustion` | **Exaustão** | debuff | 10000ms | 50% | - | Você está exausto! |
| `mark` | **Marca** | debuff | 15000ms | 15% | - | Você foi marcado! |
| `necro_antiheal` | **Maldição Necrótica** | debuff | 8000ms | 100% | - | Cura bloqueada por maldição! |
| `revealed` | **Revelado** | debuff | 8000ms | 0% | - | Você foi revelado! |
| `slow` | **Lentidão** | debuff | 5000ms | 30% | - | Você está com lentidão! |
| `vulnerability` | **Vulnerabilidade** | debuff | 8000ms | 20% | - | Você está vulnerável! |
| `weakness` | **Fraqueza** | debuff | 8000ms | 20% | - | Você está enfraquecido! |
| `bleed` | **Sangramento** | dot | 10000ms | 3% | - | Você está sangrando! |
| `burn` | **Queimadura** | dot | 8000ms | 4% | - | Você está incinerando! |
| `poison` | **Veneno** | dot | 10000ms | 3% | - | Você foi envenenado! |
| `cleanse` | **Purificação** | utility | 500ms | 0% | - | Remove debuffs ativos |
| `dispel` | **Dissipação** | utility | 500ms | 0% | - | Remove buffs ativos do inimigo |
| `knockback` | **Knockback** | utility | 600ms | 0% | - | Empurra o alvo |
| `mana_drain` | **Drenagem de Mana** | utility | 1000ms | 15% | - | Sua energia foi drenada! |
