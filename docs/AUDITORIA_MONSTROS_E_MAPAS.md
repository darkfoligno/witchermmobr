# Auditoria Completa de Mapas e Monstros — The Witcher MMO 2D

## 1. Fórmulas Globais de Combate e Escalamento
- **Mitigação de Defesa (Jogador e Monstro):** `mitigacao = DEF_efetiva / (DEF_efetiva + 70)`. Dano após defesa: `dano * (70 / (DEF_efetiva + 70))`.
- **Dano Físico / Mágico de Skills:** `rawDmg = eval(skill.formula, a=atacante, b=alvo) * stanceDmgMult` (sem dupla subtração de defesa; penetração de armadura `armorPenPct` reduz `DEF_efetiva` antes da mitigação).
- **Crítico:** `critChance` (teto 95%), multiplicador base `1.65x` (`critDamage / 100`), reduzido por `crit_resistance` do alvo.
- **Esquiva:** `evasion%` (teto 65% em jogadores; `basicAttackDodgePct` em monstros).
- **Roubo de Vida:** percentual do dano líquido causado (`lifestealRatio` ou ação `lifesteal_rng`).
- **Respawn:** `respawn_sec` com jitter de `±20%` (mínimo `5s`).
- **XP e Ouro:** XP = `exp_reward` dividido/escalado por contribuição; Ouro = drop por faixa/nível em combate (drop lists `loot_tables` de Skellige e Ofieri intencionalmente vazias `[]`).

## 2. Mapas e Inimigos em Ordem Sequencial de Progressão

### Mapa: Pomar Branco (`pomarbranco`)
- **Cap./Expansão:** Cap. 1 (Base) | **Faixa:** Lv 18–18 | **Resolução:** 1376x768 | **Spawns:** 26

#### [Normal] Lúgubre (`lugubre`)
- **Base:** Lv 18 | Escala: `0.48` | Spawns no mapa: `1` | Respawn: `25s` | Comportamento: `aggressive`
- **Atributos:** HP `920` | ATK `48` | MATK `18` | DEF `18` | MDEF `10` | Vel. Mov `105` | CD Ataque `1450ms` | Alcance `48px` | Crit `5%` | Esquiva `0%` | EXP `115` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 5%, DebuffRes 5%

#### [Normal] Verdum (`verdum`)
- **Base:** Lv 20 | Escala: `0.34` | Spawns no mapa: `1` | Respawn: `25s` | Comportamento: `aggressive`
- **Atributos:** HP `1050` | ATK `54` | MATK `24` | DEF `22` | MDEF `14` | Vel. Mov `100` | CD Ataque `1500ms` | Alcance `50px` | Crit `5%` | Esquiva `0%` | EXP `130` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 5%, DebuffRes 5%

### Mapa: Drakkar de Skellige (`drakkar`)
- **Cap./Expansão:** Cap. 2 (Base) | **Faixa:** Lv 0–0 | **Resolução:** 1344x768 | **Spawns:** 1

*Nenhum spawn de monstro cadastrado neste mapa.*

### Mapa: Kaer Morhen (`kaermorhen`)
- **Cap./Expansão:** Cap. 2 (Base) | **Faixa:** Lv 0–0 | **Resolução:** 1344x768 | **Spawns:** 1

*Nenhum spawn de monstro cadastrado neste mapa.*

### Mapa: Encruzilhada do Pomar (`encruzilhadadopomar`)
- **Cap./Expansão:** Cap. 2 (Base) | **Faixa:** Lv 2–2 | **Resolução:** 1376x768 | **Spawns:** 21

#### [Normal] Lobo Selvagem (`lobo`)
- **Base:** Lv 2 | Escala: `0.25` | Spawns no mapa: `15` | Respawn: `45s` | Comportamento: `aggressive`
- **Atributos:** HP `260` | ATK `38` | MATK `11` | DEF `8` | MDEF `6` | Vel. Mov `105` | CD Ataque `1200ms` | Alcance `36px` | Crit `5%` | Esquiva `0%` | EXP `17` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 5%, DebuffRes 5%
- **Descrição / Passiva:** Canhão de vidro: HP baixo, ataque e chance crítica elevados com boa esquiva.
- **Skills:**
  - `skill1` **Mordida**: fórmula `a.atk * 1.5 - b.def * 0.6` | CD `4000ms` | Alcance `44px` | Status: `none` | VFX: `anim_Claw`

#### [Normal] Urso (`urso`)
- **Base:** Lv 5 | Escala: `0.42` | Spawns no mapa: `4` | Respawn: `48s` | Comportamento: `passive`
- **Atributos:** HP `1107` | ATK `100` | MATK `65` | DEF `30` | MDEF `28` | Vel. Mov `72` | CD Ataque `1700ms` | Alcance `42px` | Crit `5%` | Esquiva `0%` | EXP `58` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 15%, DebuffRes 15%
- **Regras / Debuffs / Mecânicas:** onAttack@28%: applyEffect(knockdown 2200ms)
- **Descrição / Passiva:** Fera territorial robusta de HP e defesa elevados. Fica parado no spawn até ser provocado.
- **Skills:**
  - `skill1` **Golpe Físico Pesado**: fórmula `a.atk * 1.7 - b.def * 0.5` | CD `5000ms` | Alcance `50px` | Status: `none` | VFX: `anim_30FPS_FA01_03_Punch`

#### [Boss] Grifo (Boss) (`grifo`)
- **Base:** Lv 7 | Escala: `0.58` | Spawns no mapa: `1` | Respawn: `60s` | Comportamento: `passive`
- **Atributos:** HP `7607` | ATK `44` | MATK `38` | DEF `30` | MDEF `30` | Vel. Mov `98` | CD Ataque `1500ms` | Alcance `48px` | Crit `5%` | Esquiva `0%` | EXP `228` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 18%, DebuffRes 20%
- **Descrição / Passiva:** BOSS 1: Híbrido veloz com esquiva elevada e investida perfurante que ignora parte da defesa.
- **Skills:**
  - `skill1` **Golpe Físico Perfurante**: fórmula `a.atk * 2.2 - b.def * 0.3` | CD `6000ms` | Alcance `64px` | Status: `bleed` | VFX: `anim_SlashSpecial1`

### Mapa: Ilha Tarrafa (`ilhatarrafa`)
- **Cap./Expansão:** Cap. 2 (Base) | **Faixa:** Lv 2–2 | **Resolução:** 1376x768 | **Spawns:** 35

#### [Normal] Rato (`rato`)
- **Base:** Lv 2 | Escala: `2.063` | Spawns no mapa: `15` | Respawn: `40s` | Comportamento: `aggressive`
- **Atributos:** HP `400` | ATK `19` | MATK `8` | DEF `4` | MDEF `5` | Vel. Mov `92` | CD Ataque `1300ms` | Alcance `30px` | Crit `5%` | Esquiva `0%` | EXP `14` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** Nenhuma
- **Regras / Debuffs / Mecânicas:** onAttack@100%: applyEffect(poison 5000ms)
- **Descrição / Passiva:** Praga frágil de ataque rápido com 20% de chance de aplicar veneno.
- **Skills:**
  - `skill1` **Mordida Séptica**: fórmula `a.atk * 1.2 - b.def * 0.5` | CD `4000ms` | Alcance `35px` | Status: `poison` | VFX: `anim_Hit1`

#### [Normal] Afogador (`afogador`)
- **Base:** Lv 6 | Escala: `0.27` | Spawns no mapa: `11` | Respawn: `48s` | Comportamento: `aggressive`
- **Atributos:** HP `1175` | ATK `117` | MATK `77` | DEF `31` | MDEF `29` | Vel. Mov `88` | CD Ataque `1400ms` | Alcance `38px` | Crit `5%` | Esquiva `0%` | EXP `74` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 8%, DebuffRes 10%
- **Regras / Debuffs / Mecânicas:** onAttack@30%: applyEffect(bleed 5000ms)
- **Descrição / Passiva:** Necrófago aquático que aplica sangramento e causa o dobro de dano em terreno de água.
- **Skills:**
  - `skill1` **Garras de Lodo**: fórmula `a.atk * 1.5 - b.def * 0.6` | CD `4500ms` | Alcance `45px` | Status: `bleed` | VFX: `anim_Claw`

#### [Normal] Aparição (`aparicao`)
- **Base:** Lv 9 | Escala: `0.31` | Spawns no mapa: `7` | Respawn: `48s` | Comportamento: `passive`
- **Atributos:** HP `706` | ATK `174` | MATK `200` | DEF `49` | MDEF `57` | Vel. Mov `86` | CD Ataque `1250ms` | Alcance `44px` | Crit `5%` | Esquiva `0%` | EXP `114` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 15%, DebuffRes 20%
- **Regras / Debuffs / Mecânicas:** onTimer@5500ms: increase_cooldown | onAttack@25%: applyEffect(confusion 3500ms)
- **Descrição / Passiva:** Espectro de defesa alta: 40% de bloquear dano físico/arma e aumenta em +3s a recarga das skills do alvo.
- **Skills:**
  - `skill1` **Toque Maldito**: fórmula `a.mat * 1.6 - b.mdf * 0.5` | CD `5500ms` | Alcance `60px` | Status: `none` | VFX: `anim_Darkness2`

#### [Boss] Dama da Peste (Boss) (`damadapeste`)
- **Base:** Lv 13 | Escala: `0.44` | Spawns no mapa: `1` | Respawn: `70s` | Comportamento: `passive`
- **Atributos:** HP `11479` | ATK `51` | MATK `59` | DEF `40` | MDEF `40` | Vel. Mov `82` | CD Ataque `1550ms` | Alcance `52px` | Crit `5%` | Esquiva `0%` | EXP `372` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 22%, DebuffRes 28%
- **Regras / Debuffs / Mecânicas:** onTimer@11000ms: applyEffect(poison 8000ms) + explode | onAttack@35%: applyEffect(exhaustion 5000ms)
- **Descrição / Passiva:** BOSS 2: 40% de bloquear dano físico e libera Nuvem de Veneno em área por 8s.
- **Skills:**
  - `skill1` **Maldição Pestilenta**: fórmula `a.mat * 1.7 - b.mdf * 0.5` | CD `4500ms` | Alcance `85px` | Status: `none` | VFX: `anim_Curse`
  - `skill2` **Nuvem de Veneno**: fórmula `a.mat * 2.1 - b.mdf * 0.4` | CD `11000ms` | Alcance `130px` | Status: `poison` | VFX: `anim_StatePoison`

### Mapa: Midcopse (`midcopse`)
- **Cap./Expansão:** Cap. 2 (Base) | **Faixa:** Lv 9–9 | **Resolução:** 1344x768 | **Spawns:** 32

#### [Normal] Aparição (`aparicao`)
- **Base:** Lv 9 | Escala: `0.31` | Spawns no mapa: `13` | Respawn: `48s` | Comportamento: `passive`
- **Atributos:** HP `706` | ATK `174` | MATK `200` | DEF `49` | MDEF `57` | Vel. Mov `86` | CD Ataque `1250ms` | Alcance `44px` | Crit `5%` | Esquiva `0%` | EXP `114` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 15%, DebuffRes 20%
- **Regras / Debuffs / Mecânicas:** onTimer@5500ms: increase_cooldown | onAttack@25%: applyEffect(confusion 3500ms)
- **Descrição / Passiva:** Espectro de defesa alta: 40% de bloquear dano físico/arma e aumenta em +3s a recarga das skills do alvo.
- **Skills:**
  - `skill1` **Toque Maldito**: fórmula `a.mat * 1.6 - b.mdf * 0.5` | CD `5500ms` | Alcance `60px` | Status: `none` | VFX: `anim_Darkness2`

#### [Normal] Barghest (`barghest`)
- **Base:** Lv 15 | Escala: `1.375` | Spawns no mapa: `17` | Respawn: `48s` | Comportamento: `passive`
- **Atributos:** HP `1149` | ATK `98` | MATK `103` | DEF `54` | MDEF `59` | Vel. Mov `108` | CD Ataque `1300ms` | Alcance `42px` | Crit `5%` | Esquiva `0%` | EXP `180` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 18%, DebuffRes 20%, -20% Mágico
- **Regras / Debuffs / Mecânicas:** onTimer@5000ms: applyEffect(slow 5000ms) | onAttack@30%: applyEffect(silence 3500ms)
- **Descrição / Passiva:** Cão espectral ágil: -20% dano mágico recebido, aplica slow + reduz regeneração por 5s e chama outro Barghest ao morrer.
- **Skills:**
  - `skill1` **Chama Espectral**: fórmula `a.mat * 1.6 - b.mdf * 0.5` | CD `5000ms` | Alcance `65px` | Status: `slow` | VFX: `anim_Darkness3`

#### [Boss] Jenny dos Bosques (Boss) (`jenny_dos_bosques`)
- **Base:** Lv 20 | Escala: `0.46` | Spawns no mapa: `1` | Respawn: `80s` | Comportamento: `passive`
- **Atributos:** HP `12757` | ATK `81` | MATK `93` | DEF `52` | MDEF `52` | Vel. Mov `92` | CD Ataque `1450ms` | Alcance `52px` | Crit `5%` | Esquiva `0%` | EXP `552` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 28%, DebuffRes 30%
- **Regras / Debuffs / Mecânicas:** onAttack@35%: applyEffect(stun 2000ms) | onTimer@22000ms: clone | onHpBelow: shout + invisibility | onAttack@35%: applyEffect(silence 3500ms)
- **Descrição / Passiva:** BOSS 3: 35% de paralisar no ataque mágico, duplica-se dividindo HP e fica intangível por 10s abaixo de 30% de vida.
- **Skills:**
  - `skill1` **Lamento Paralisante**: fórmula `a.mat * 1.7 - b.mdf * 0.5` | CD `4500ms` | Alcance `90px` | Status: `stun` | VFX: `anim_Magic2`
  - `skill2` **Duplicação Espectral**: fórmula `a.mat * 1.4 - b.mdf * 0.5` | CD `22000ms` | Alcance `120px` | Status: `none` | VFX: `anim_Mist`

### Mapa: Ruínas Carbonizadas (`ruinascarbonizadas`)
- **Cap./Expansão:** Cap. 2 (Base) | **Faixa:** Lv 17–17 | **Resolução:** 1344x768 | **Spawns:** 27

#### [Normal] Harpia (`harpia`)
- **Base:** Lv 17 | Escala: `0.3` | Spawns no mapa: `18` | Respawn: `50s` | Comportamento: `passive`
- **Atributos:** HP `1074` | ATK `112` | MATK `73` | DEF `57` | MDEF `59` | Vel. Mov `112` | CD Ataque `1250ms` | Alcance `44px` | Crit `5%` | Esquiva `0%` | EXP `210` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 18%, DebuffRes 15%
- **Regras / Debuffs / Mecânicas:** onAttack@40%: applyEffect(bleed 5000ms) | onAttack@30%: applyEffect(atk_down 4500ms)
- **Descrição / Passiva:** Híbrido alado de HP baixo, altíssima velocidade/esquiva e golpe físico inevitável (ignora esquiva) com sangramento.
- **Skills:**
  - `skill1` **Rasante Inevitável**: fórmula `a.atk * 1.65 - b.def * 0.5` | CD `4500ms` | Alcance `60px` | Status: `bleed` | VFX: `anim_ClawPhoton`

#### [Normal] Carniçal (`carnical`)
- **Base:** Lv 20 | Escala: `0.27` | Spawns no mapa: `7` | Respawn: `52s` | Comportamento: `passive`
- **Atributos:** HP `1538` | ATK `122` | MATK `79` | DEF `70` | MDEF `67` | Vel. Mov `92` | CD Ataque `1350ms` | Alcance `40px` | Crit `5%` | Esquiva `0%` | EXP `252` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 18%, DebuffRes 20%
- **Regras / Debuffs / Mecânicas:** onAttack@35%: applyEffect(bleed 5000ms)
- **Descrição / Passiva:** Necrófago feroz que aplica sangramento e regenera 25% do dano causado.
- **Skills:**
  - `skill1` **Garras Vorazes**: fórmula `a.atk * 1.6 - b.def * 0.55` | CD `4500ms` | Alcance `48px` | Status: `bleed` | VFX: `anim_Claw`

#### [Boss] Cocatriz (Boss) (`cocatriz`)
- **Base:** Lv 28 | Escala: `0.5` | Spawns no mapa: `1` | Respawn: `90s` | Comportamento: `passive`
- **Atributos:** HP `13007` | ATK `144` | MATK `122` | DEF `66` | MDEF `66` | Vel. Mov `102` | CD Ataque `1450ms` | Alcance `52px` | Crit `5%` | Esquiva `0%` | EXP `816` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 30%, DebuffRes 35%
- **Regras / Debuffs / Mecânicas:** onTimer@10000ms: knockback | onAttack@45%: applyEffect(stun 2000ms) | onAttack@25%: applyEffect(petrify 2500ms)
- **Descrição / Passiva:** BOSS 4: Draconídeo ágil com investida perfurante, golpe de asa com knockback e 45% de stun (2s).
- **Skills:**
  - `skill1` **Investida Perfurante**: fórmula `a.atk * 2.3 - b.def * 0.25` | CD `6500ms` | Alcance `75px` | Status: `bleed` | VFX: `anim_SlashSpecial2`
  - `skill2` **Golpe de Asa e Cauda**: fórmula `a.atk * 1.9 - b.def * 0.45` | CD `10000ms` | Alcance `110px` | Status: `stun` | VFX: `anim_Wind4`

### Mapa: Lindenvale (`lindenvale`)
- **Cap./Expansão:** Cap. 2 (Base) | **Faixa:** Lv 25–25 | **Resolução:** 1344x768 | **Spawns:** 26

#### [Normal] Barroso (Mucknixer) (`barroso`)
- **Base:** Lv 25 | Escala: `1.45` | Spawns no mapa: `9` | Respawn: `55s` | Comportamento: `aggressive`
- **Atributos:** HP `1999` | ATK `157` | MATK `102` | DEF `79` | MDEF `80` | Vel. Mov `110` | CD Ataque `1250ms` | Alcance `40px` | Crit `5%` | Esquiva `0%` | EXP `372` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 15%, DebuffRes 18%
- **Regras / Debuffs / Mecânicas:** onAttack@45%: applyEffect(bleed 5000ms) | onAttack@35%: applyEffect(blind 5000ms)
- **Descrição / Passiva:** Rápido e agressivo; causa sangramento e +30% de dano contra alvos sangrando.
- **Skills:**
  - `skill1` **Corte Lamacento**: fórmula `a.atk * 1.55 - b.def * 0.5` | CD `4000ms` | Alcance `46px` | Status: `bleed` | VFX: `anim_Hit2`

#### [Normal] Carniçal Atroz (`carnical_atroz`)
- **Base:** Lv 30 | Escala: `0.33` | Spawns no mapa: `15` | Respawn: `60s` | Comportamento: `passive`
- **Atributos:** HP `1881` | ATK `245` | MATK `160` | DEF `106` | MDEF `98` | Vel. Mov `92` | CD Ataque `1400ms` | Alcance `42px` | Crit `5%` | Esquiva `0%` | EXP `468` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 22%, DebuffRes 25%
- **Regras / Debuffs / Mecânicas:** onAttack@40%: applyEffect(bleed 5000ms) | onAttack@35%: applyEffect(exhaustion 10000ms)
- **Descrição / Passiva:** Defesa alta, aplica sangramento e reflete 30% do dano físico recebido.
- **Skills:**
  - `skill1` **Garra Atroz**: fórmula `a.atk * 1.6 - b.def * 0.5` | CD `4500ms` | Alcance `50px` | Status: `bleed` | VFX: `anim_ClawSpecial1`

#### [Boss] Bruxa Sepulcral (Boss) (`bruxasepulcral`)
- **Base:** Lv 37 | Escala: `2.3` | Spawns no mapa: `1` | Respawn: `105s` | Comportamento: `passive`
- **Atributos:** HP `14072` | ATK `182` | MATK `155` | DEF `81` | MDEF `81` | Vel. Mov `96` | CD Ataque `1400ms` | Alcance `52px` | Crit `5%` | Esquiva `0%` | EXP `1380` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 32%, DebuffRes 40%
- **Regras / Debuffs / Mecânicas:** onTimer@10000ms: applyEffect(poison 6000ms) + applyEffect(stun 2000ms)
- **Descrição / Passiva:** BOSS 5: Golpe Duplo, Língua Venenosa (poison 6s + chance stun 2s) e dobra dano se enfrentar >1 oponente e algum já morreu na luta.
- **Skills:**
  - `skill1` **Golpe Duplo**: fórmula `a.atk * 2.1 - b.def * 0.45` | CD `5500ms` | Alcance `64px` | Status: `bleed` | VFX: `anim_ClawSpecial2`
  - `skill2` **Língua Venenosa**: fórmula `a.mat * 1.9 - b.mdf * 0.4` | CD `10000ms` | Alcance `95px` | Status: `poison` | VFX: `anim_StatePoison`

### Mapa: Byways (`byways`)
- **Cap./Expansão:** Cap. 2 (Base) | **Faixa:** Lv 33–33 | **Resolução:** 1344x768 | **Spawns:** 14

#### [Normal] Gárgula (`gargula`)
- **Base:** Lv 33 | Escala: `0.44` | Spawns no mapa: `9` | Respawn: `65s` | Comportamento: `passive`
- **Atributos:** HP `1771` | ATK `248` | MATK `161` | DEF `117` | MDEF `117` | Vel. Mov `58` | CD Ataque `1800ms` | Alcance `46px` | Crit `5%` | Esquiva `0%` | EXP `588` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 40%, DebuffRes 50%
- **Regras / Debuffs / Mecânicas:** onAttack@25%: applyEffect(petrify 2500ms)
- **Descrição / Passiva:** DEF e resistências muito altas; dano escala com a DEF do alvo e cura 100% se não for abatida em 160s.
- **Skills:**
  - `skill1` **Esmagar Armadura**: fórmula `a.atk * 1.5 + b.def * 0.8` | CD `5500ms` | Alcance `60px` | Status: `none` | VFX: `anim_Earth2`

#### [Normal] Golem (`golem`)
- **Base:** Lv 40 | Escala: `0.5` | Spawns no mapa: `3` | Respawn: `75s` | Comportamento: `passive`
- **Atributos:** HP `1608` | ATK `299` | MATK `194` | DEF `139` | MDEF `132` | Vel. Mov `52` | CD Ataque `1950ms` | Alcance `48px` | Crit `5%` | Esquiva `0%` | EXP `828` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 25%, DebuffRes 50%
- **Regras / Debuffs / Mecânicas:** onTimer@6000ms: applyEffect(stun 2000ms) | onAttack@30%: applyEffect(atk_down 4500ms)
- **Descrição / Passiva:** DEF altíssima, velocidade baixa, ataque mágico com stun e recebe metade (50%) de todo dano não-crítico.
- **Skills:**
  - `skill1` **Abalo Rúnico**: fórmula `a.mat * 1.8 - b.mdf * 0.45` | CD `6000ms` | Alcance `85px` | Status: `stun` | VFX: `anim_Earth3`

#### [Boss] Ekkimu (Boss) (`ekkimu`)
- **Base:** Lv 45 | Escala: `2.4` | Spawns no mapa: `1` | Respawn: `125s` | Comportamento: `passive`
- **Atributos:** HP `17185` | ATK `243` | MATK `206` | DEF `94` | MDEF `94` | Vel. Mov `112` | CD Ataque `1300ms` | Alcance `52px` | Crit `5%` | Esquiva `0%` | EXP `2016` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 25%, DebuffRes 45%
- **Regras / Debuffs / Mecânicas:** onAttack@45%: applyEffect(bleed 5000ms) | onAttack@35%: applyEffect(exhaustion 10000ms)
- **Descrição / Passiva:** BOSS 6: Bleed, dano bônus por velocidade do alvo e a cada 40s abre barra de 30s exigindo acerto crítico ou cura 100%.
- **Skills:**
  - `skill1` **Garra Sangrenta**: fórmula `a.atk * 1.8 - b.def * 0.45` | CD `5000ms` | Alcance `60px` | Status: `bleed` | VFX: `anim_ClawSpecial1`
  - `skill2` **Investida Sônica**: fórmula `a.atk * 2.2 - b.def * 0.4` | CD `9000ms` | Alcance `110px` | Status: `bleed` | VFX: `anim_SlashSpecial2`

### Mapa: Mina do Irmão Desaparecido (`minadoirmao`)
- **Cap./Expansão:** Cap. 2 (Base) | **Faixa:** Lv 38–38 | **Resolução:** 1344x768 | **Spawns:** 21

#### [Normal] Nekker (`nekker`)
- **Base:** Lv 38 | Escala: `1.15` | Spawns no mapa: `17` | Respawn: `48s` | Comportamento: `aggressive`
- **Atributos:** HP `2023` | ATK `320` | MATK `209` | DEF `113` | MDEF `114` | Vel. Mov `108` | CD Ataque `1250ms` | Alcance `40px` | Crit `5%` | Esquiva `0%` | EXP `672` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 18%, DebuffRes 22%
- **Regras / Debuffs / Mecânicas:** onAttack@30%: applyEffect(mark 5000ms) | onAttack@25%: applyEffect(atk_down 4500ms)
- **Descrição / Passiva:** +40% dano em alvos com HP cheio, 30% de bloqueio físico e chama outro Nekker próximo ao entrar em combate.
- **Skills:**
  - `skill1` **Emboscada de Bando**: fórmula `a.atk * 1.6 - b.def * 0.5` | CD `4000ms` | Alcance `48px` | Status: `none` | VFX: `anim_Claw`

#### [Mini-Boss] Aracna Quitinosa (Mini-Boss) (`aracnaquintinosa`)
- **Base:** Lv 44 | Escala: `2.15` | Spawns no mapa: `1` | Respawn: `115s` | Comportamento: `passive`
- **Atributos:** HP `13882` | ATK `316` | MATK `237` | DEF `93` | MDEF `93` | Vel. Mov `96` | CD Ataque `1450ms` | Alcance `54px` | Crit `5%` | Esquiva `0%` | EXP `1416` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 30%, DebuffRes 40%
- **Regras / Debuffs / Mecânicas:** onTimer@7000ms: applyEffect(paralyze 2500ms)
- **Descrição / Passiva:** MINI-BOSS: Teia à distância que paralisa, bônus de dano contra alvos com debuff, 40% contra-veneno e avança em alvos paralisados.
- **Skills:**
  - `skill1` **Teia Paralisante**: fórmula `a.atk * 1.3 - b.def * 0.4` | CD `7000ms` | Alcance `210px` | Status: `stun` | VFX: `anim_StateParalys`
  - `skill2` **Golpe Oportunista**: fórmula `a.atk * 2.1 - b.def * 0.4` | CD `6000ms` | Alcance `64px` | Status: `poison` | VFX: `anim_HitSpecial1`

#### [Mini-Boss] Aracna Venenosa (Mini-Boss) (`arachna`)
- **Base:** Lv 45 | Escala: `0.42` | Spawns no mapa: `1` | Respawn: `120s` | Comportamento: `passive`
- **Atributos:** HP `15317` | ATK `304` | MATK `228` | DEF `94` | MDEF `94` | Vel. Mov `96` | CD Ataque `1450ms` | Alcance `58px` | Crit `5%` | Esquiva `0%` | EXP `1512` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 30%, DebuffRes 42%
- **Regras / Debuffs / Mecânicas:** onTimer@11000ms: applyEffect(poison 7000ms) + explode
- **Descrição / Passiva:** MINI-BOSS: Jato de Ácido em linha, Névoa Tóxica com veneno longo e teia que puxa inimigos fugindo.
- **Skills:**
  - `skill1` **Jato de Ácido**: fórmula `a.mat * 1.9 - b.mdf * 0.4` | CD `7000ms` | Alcance `220px` | Status: `poison` | VFX: `anim_Water4`
  - `skill2` **Névoa Tóxica**: fórmula `a.mat * 1.7 - b.mdf * 0.4` | CD `11000ms` | Alcance `120px` | Status: `poison` | VFX: `anim_StatePoison`

#### [Boss] Harrisi (Boss) (`harrisi`)
- **Base:** Lv 47 | Escala: `0.52` | Spawns no mapa: `1` | Respawn: `130s` | Comportamento: `passive`
- **Atributos:** HP `18204` | ATK `271` | MATK `231` | DEF `98` | MDEF `98` | Vel. Mov `100` | CD Ataque `1380ms` | Alcance `60px` | Crit `5%` | Esquiva `0%` | EXP `2520` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 35%, DebuffRes 50%
- **Regras / Debuffs / Mecânicas:** onTimer@8500ms: applyEffect(paralyze 2200ms) + applyEffect(poison 6500ms) | onHpBelow: shout + explode
- **Descrição / Passiva:** BOSS 7: Combina todas as habilidades das Aracnas + Combustão Venenosa (<40% HP por 15s causando 3x dano).
- **Skills:**
  - `skill1` **Teia & Jato Ácido**: fórmula `a.atk * 2.0 - b.def * 0.35` | CD `7500ms` | Alcance `220px` | Status: `poison` | VFX: `anim_StateParalys`
  - `skill2` **Combustão Venenosa**: fórmula `a.mat * 2.4 - b.mdf * 0.35` | CD `12000ms` | Alcance `150px` | Status: `poison` | VFX: `anim_Explosion1`

### Mapa: Carvalho Ancestral (`carvalhoancestral`)
- **Cap./Expansão:** Cap. 2 (Base) | **Faixa:** Lv 40–40 | **Resolução:** 1344x768 | **Spawns:** 16

#### [Normal] Pantera Negra (`pantera`)
- **Base:** Lv 40 | Escala: `1.45` | Spawns no mapa: `13` | Respawn: `68s` | Comportamento: `passive`
- **Atributos:** HP `1503` | ATK `343` | MATK `223` | DEF `116` | MDEF `120` | Vel. Mov `118` | CD Ataque `1100ms` | Alcance `42px` | Crit `5%` | Esquiva `0%` | EXP `768` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 25%, DebuffRes 25%
- **Descrição / Passiva:** Predador furtivo ultrarrápido com 50% de chance de esquivar de golpes físicos.
- **Skills:**
  - `skill1` **Salto Felino**: fórmula `a.atk * 1.65 - b.def * 0.5` | CD `3500ms` | Alcance `52px` | Status: `bleed` | VFX: `anim_Claw`

#### [Normal] Súcubo (`sucubo`)
- **Base:** Lv 47 | Escala: `1.55` | Spawns no mapa: `1` | Respawn: `78s` | Comportamento: `passive`
- **Atributos:** HP `1839` | ATK `286` | MATK `320` | DEF `139` | MDEF `161` | Vel. Mov `118` | CD Ataque `1250ms` | Alcance `52px` | Crit `5%` | Esquiva `0%` | EXP `1128` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 100%, DebuffRes 100%
- **Regras / Debuffs / Mecânicas:** onAttack@30%: applyEffect(sleep 4000ms) | onTimer@14000ms: charm_ally_attack | onAttack@30%: applyEffect(mark 5000ms) | onAttack@30%: applyEffect(mana_drain 2000ms) | onAttack@30%: apply_random_debuff
- **Descrição / Passiva:** Imune a críticos e debuffs (100%); 30% chance de sleep (4s) e encanta alvo por 10s para atacar aliados se >1 oponente.
- **Skills:**
  - `skill1` **Toque Sonífero**: fórmula `a.atk * 1.7 - b.def * 0.45` | CD `6000ms` | Alcance `58px` | Status: `none` | VFX: `anim_StateSleep`
  - `skill2` **Encanto Mágico**: fórmula `a.mat * 1.6 - b.mdf * 0.4` | CD `14000ms` | Alcance `160px` | Status: `none` | VFX: `anim_StateChaos`

#### [Boss] Liche  (Boss) (`liche`)
- **Base:** Lv 55 | Escala: `0.54` | Spawns no mapa: `1` | Respawn: `140s` | Comportamento: `passive`
- **Atributos:** HP `18081` | ATK `301` | MATK `347` | DEF `111` | MDEF `111` | Vel. Mov `88` | CD Ataque `1450ms` | Alcance `72px` | Crit `5%` | Esquiva `0%` | EXP `3840` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 40%, DebuffRes 55%
- **Regras / Debuffs / Mecânicas:** onTimer@40%: increase_cooldown + explode | onHpBelow: shout + summon + teleport | onHpBelow: shout + intangible + teleport | onAttack@35%: applyEffect(mana_drain 2000ms) | onTimer@55%: applyEffect(root 4000ms)
- **Descrição / Passiva:** BOSS 8: +5% ATK/magia; 100-70% Raízes (40% dobra CD); 69-35% invoca 6 Lobos + TP; <34% intangível real 20s + TP + cura 50% se abater jogador nessa janela.
- **Skills:**
  - `skill1` **Raízes Emergentes**: fórmula `a.mat * 2.0 - b.mdf * 0.4` | CD `5000ms` | Alcance `180px` | Status: `none` | VFX: `default`
  - `skill2` **Sombra da Floresta Antiga**: fórmula `a.mat * 2.3 - b.mdf * 0.35` | CD `5000ms` | Alcance `200px` | Status: `none` | VFX: `default`

### Mapa: Pântano Retorcido (`pantanoretorcido`)
- **Cap./Expansão:** Cap. 2 (Base) | **Faixa:** Lv 48–48 | **Resolução:** 1344x768 | **Spawns:** 26

#### [Normal] Endriúga (`endriuga`)
- **Base:** Lv 48 | Escala: `0.34` | Spawns no mapa: `13` | Respawn: `72s` | Comportamento: `passive`
- **Atributos:** HP `2948` | ATK `310` | MATK `201` | DEF `154` | MDEF `145` | Vel. Mov `98` | CD Ataque `1350ms` | Alcance `44px` | Crit `5%` | Esquiva `0%` | EXP `1152` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 25%, DebuffRes 30%
- **Regras / Debuffs / Mecânicas:** onAttack@55%: applyEffect(poison 5000ms) | onAttack@35%: applyEffect(blind 5000ms)
- **Descrição / Passiva:** Insectoide de carapaça dura com 55% de chance de aplicar veneno nos ataques.
- **Skills:**
  - `skill1` **Ferrão Venenoso**: fórmula `a.atk * 1.65 - b.def * 0.5` | CD `4500ms` | Alcance `52px` | Status: `poison` | VFX: `anim_StatePoison`

#### [Normal] Bruxa Aquática (`bruxaquatica`)
- **Base:** Lv 51 | Escala: `0.31` | Spawns no mapa: `4` | Respawn: `82s` | Comportamento: `aggressive`
- **Atributos:** HP `2519` | ATK `316` | MATK `348` | DEF `151` | MDEF `173` | Vel. Mov `96` | CD Ataque `1350ms` | Alcance `52px` | Crit `5%` | Esquiva `0%` | EXP `1344` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 35%, DebuffRes 100%
- **Regras / Debuffs / Mecânicas:** onTimer@7500ms: applyEffect(blind 6000ms)
- **Descrição / Passiva:** Imune a debuffs (100%), aggro longo (320px) e arremessa Bola de Lama causando cegueira (50% MISS por 6s).
- **Skills:**
  - `skill1` **Bola de Lama**: fórmula `a.mat * 1.8 - b.mdf * 0.4` | CD `7500ms` | Alcance `260px` | Status: `none` | VFX: `anim_Earth1`

#### [Normal] Guerreiro Endriúga (`guerreiroendriuga`)
- **Base:** Lv 51 | Escala: `1.95` | Spawns no mapa: `7` | Respawn: `84s` | Comportamento: `passive`
- **Atributos:** HP `3085` | ATK `336` | MATK `218` | DEF `170` | MDEF `157` | Vel. Mov `96` | CD Ataque `1350ms` | Alcance `48px` | Crit `5%` | Esquiva `0%` | EXP `1416` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 30%, DebuffRes 35%
- **Regras / Debuffs / Mecânicas:** onTimer@5000ms: applyEffect(poison 5000ms)
- **Descrição / Passiva:** Aplica veneno e reduz dano físico do alvo por 5s; dobra chance crítica quando perto de morrer.
- **Skills:**
  - `skill1` **Pinça Debilitante**: fórmula `a.atk * 1.8 - b.def * 0.45` | CD `5000ms` | Alcance `56px` | Status: `poison` | VFX: `anim_SlashSpecial1`

#### [Boss] Demônio — Fiend (Boss) (`fiend`)
- **Base:** Lv 60 | Escala: `0.62` | Spawns no mapa: `1` | Respawn: `150s` | Comportamento: `passive`
- **Atributos:** HP `18392` | ATK `380` | MATK `323` | DEF `120` | MDEF `120` | Vel. Mov `96` | CD Ataque `1500ms` | Alcance `62px` | Crit `5%` | Esquiva `0%` | EXP `4920` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 45%, DebuffRes 100%
- **Regras / Debuffs / Mecânicas:** onAttack@35%: applyEffect(mana_drain 2000ms) | onAttack@30%: applyEffect(knockdown 2200ms)
- **Descrição / Passiva:** BOSS 9: Imune a debuffs (100%). Ciclo sequencial estrito 1->2->3 (8s): Hipnose (troca forçada + dobra CD) -> Regeneração 5%-20% -> Impacto Brutal (55% stun 4.5s).
- **Skills:**
  - `skill1` **Hipnose Mágica**: fórmula `a.mat * 1.5 - b.mdf * 0.4` | CD `9000ms` | Alcance `200px` | Status: `none` | VFX: `anim_StateChaos`
  - `skill2` **Impacto Brutal**: fórmula `a.atk * 2.5 - b.def * 0.35` | CD `10000ms` | Alcance `75px` | Status: `stun` | VFX: `anim_Earth5`

### Mapa: Poleiro do Corvo (`poleirodocorvo`)
- **Cap./Expansão:** Cap. 2 (Base) | **Faixa:** Lv 56–56 | **Resolução:** 1344x768 | **Spawns:** 19

#### [Normal] Necroso (`necroso`)
- **Base:** Lv 56 | Escala: `0.32` | Spawns no mapa: `13` | Respawn: `86s` | Comportamento: `passive`
- **Atributos:** HP `6817` | ATK `368` | MATK `239` | DEF `174` | MDEF `171` | Vel. Mov `88` | CD Ataque `1450ms` | Alcance `48px` | Crit `5%` | Esquiva `0%` | EXP `1656` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 25%, DebuffRes 35%
- **Regras / Debuffs / Mecânicas:** onAttack@50%: applyEffect(bleed 5000ms) + applyEffect(poison 5000ms)
- **Descrição / Passiva:** Aplica bleed, poison e reduz dano do alvo por 5s; explode ao morrer tirando 15% do HP atual do assassino e leva IK + explosão de fogo.
- **Skills:**
  - `skill1` **Miasma Necrótico**: fórmula `a.atk * 1.8 - b.def * 0.45` | CD `5000ms` | Alcance `58px` | Status: `poison` | VFX: `anim_StatePoison`

#### [Normal] Aparição Noturna (`aparicaonoturna`)
- **Base:** Lv 58 | Escala: `0.35` | Spawns no mapa: `4` | Respawn: `90s` | Comportamento: `passive`
- **Atributos:** HP `2390` | ATK `374` | MATK `419` | DEF `180` | MDEF `194` | Vel. Mov `104` | CD Ataque `1350ms` | Alcance `64px` | Crit `5%` | Esquiva `0%` | EXP `1872` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 35%, DebuffRes 45%
- **Regras / Debuffs / Mecânicas:** onTimer@5500ms: increase_cooldown | onTimer@16000ms: clone | onAttack@30%: applyEffect(confusion 3500ms) | onAttack@30%: applyEffect(fear 3000ms)
- **Descrição / Passiva:** 30% bloqueio físico; aumenta cooldown das skills atingidas e cria clone onde atacar o errado cura a Aparição Noturna.
- **Skills:**
  - `skill1` **Distorção Noturna**: fórmula `a.mat * 1.9 - b.mdf * 0.4` | CD `5500ms` | Alcance `110px` | Status: `none` | VFX: `anim_Darkness4`
  - `skill2` **Miragem Lunar**: fórmula `a.mat * 1.6 - b.mdf * 0.4` | CD `16000ms` | Alcance `120px` | Status: `none` | VFX: `anim_Mist`

#### [Boss] Fetulho (Boss) (`fetulho`)
- **Base:** Lv 66 | Escala: `0.55` | Spawns no mapa: `1` | Respawn: `165s` | Comportamento: `passive`
- **Atributos:** HP `20732` | ATK `378` | MATK `435` | DEF `130` | MDEF `130` | Vel. Mov `94` | CD Ataque `1450ms` | Alcance `68px` | Crit `5%` | Esquiva `0%` | EXP `7800` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 50%, DebuffRes 60%
- **Regras / Debuffs / Mecânicas:** onTimer@8000ms: necro_antiheal | onTimer@8000ms: retreat_grids + applyEffect(confusion_slow 5000ms) | onTimer@25000ms: summon | onTimer@7000ms: lifesteal_rng
- **Descrição / Passiva:** BOSS 10 (FINAL): 3 barras de fase (pula direto p/ Fase 3 se mapa limpo). Fase 1: reflete 35% + necro_antiheal; Fase 2: recua 3 grids + confusão/slow + invoca boss 30s (máx 2); Fase 3: dreno 5%–20%.
- **Skills:**
  - `skill1` **Maldição do Fetulho**: fórmula `a.mat * 2.2 - b.mdf * 0.35` | CD `8000ms` | Alcance `160px` | Status: `none` | VFX: `anim_StateDeath`
  - `skill2` **Invocação Abissal / Dreno Vital**: fórmula `a.mat * 2.5 - b.mdf * 0.35` | CD `12000ms` | Alcance `200px` | Status: `slow` | VFX: `anim_Absorb`

### Mapa: Apiário de Honeyfill (Arredores de Novigrad) (`apiario_de_honeyfill`)
- **Cap./Expansão:** Cap. 2 (Base) | **Faixa:** Lv 60–65 | **Resolução:** 1376x768 | **Spawns:** 6

#### [Normal] Javali Selvagem (`javali_selvagem`)
- **Base:** Lv 61 | Escala: `0.34` | Spawns no mapa: `4` | Respawn: `45s` | Comportamento: `aggressive`
- **Atributos:** HP `4150` | ATK `410` | MATK `120` | DEF `192` | MDEF `155` | Vel. Mov `112` | CD Ataque `1350ms` | Alcance `46px` | Crit `5%` | Esquiva `0%` | EXP `2180` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 15%, DebuffRes 18%
- **Regras / Debuffs / Mecânicas:** onAttack@25%: applyEffect(stun 1400ms)
- **Descrição / Passiva:** Corpo a corpo agressivo; Carga Selvagem com stun e Fúria Animal em HP baixo.
- **Skills:**
  - `skill1` **Carga Selvagem**: fórmula `a.atk * 1.65 - b.def * 0.4` | CD `5500ms` | Alcance `115px` | Status: `stun` | VFX: `anim_Earth2`

#### [Mini-Boss] Armored Hound (Mini-Boss) (`armored_hound`)
- **Base:** Lv 64 | Escala: `0.44` | Spawns no mapa: `1` | Respawn: `120s` | Comportamento: `aggressive`
- **Atributos:** HP `17400` | ATK `435` | MATK `220` | DEF `165` | MDEF `135` | Vel. Mov `108` | CD Ataque `1400ms` | Alcance `56px` | Crit `5%` | Esquiva `0%` | EXP `5200` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 32%, DebuffRes 35%
- **Regras / Debuffs / Mecânicas:** onAttack@30%: knockback
- **Descrição / Passiva:** MINI-BOSS: Armadura Natural (25% bloqueio físico) e Investida Blindada com knockback.
- **Skills:**
  - `skill1` **Investida Blindada**: fórmula `a.atk * 1.95 - b.def * 0.4` | CD `6000ms` | Alcance `115px` | Status: `knockback` | VFX: `anim_SlashSpecial2`

#### [Boss] O Fantasma Apiário — Cérbero da Caçada Selvagem (`o_fantasma_apiario`)
- **Base:** Lv 68 | Escala: `0.48` | Spawns no mapa: `1` | Respawn: `180s` | Comportamento: `aggressive`
- **Atributos:** HP `21800` | ATK `495` | MATK `520` | DEF `145` | MDEF `155` | Vel. Mov `112` | CD Ataque `1400ms` | Alcance `64px` | Crit `5%` | Esquiva `0%` | EXP `8900` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 38%, DebuffRes 45%
- **Regras / Debuffs / Mecânicas:** onAttack@30%: applyEffect(slow 3500ms) | onAttack@22%: applyEffect(freeze 2000ms)
- **Descrição / Passiva:** BOSS: Essência Espectral (-28% dano físico), teletransporte às costas e Investida Gélida.
- **Skills:**
  - `skill1` **Caçada Fantasmagórica**: fórmula `a.mat * 2.05 - b.mdf * 0.35` | CD `6500ms` | Alcance `160px` | Status: `fear` | VFX: `anim_Darkness4`
  - `skill2` **Investida Gélida**: fórmula `a.atk * 1.95 + a.mat * 0.4 - b.def * 0.35` | CD `9000ms` | Alcance `180px` | Status: `freeze` | VFX: `anim_Ice4`

### Mapa: Florestas de Flotsam (Teméria) (`florestas_de_flotsam`)
- **Cap./Expansão:** Cap. 2 (Base) | **Faixa:** Lv 60–65 | **Resolução:** 1376x768 | **Spawns:** 6

#### [Normal] Endriúga Macho (`endriuga_macho`)
- **Base:** Lv 62 | Escala: `0.34` | Spawns no mapa: `4` | Respawn: `45s` | Comportamento: `aggressive`
- **Atributos:** HP `4450` | ATK `405` | MATK `220` | DEF `215` | MDEF `175` | Vel. Mov `98` | CD Ataque `1400ms` | Alcance `48px` | Crit `5%` | Esquiva `0%` | EXP `2260` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 22%, DebuffRes 25%
- **Regras / Debuffs / Mecânicas:** onAttack@40%: applyEffect(poison 5000ms)
- **Descrição / Passiva:** Carapaça Natural (-18% dano físico) e Ferroada Venenosa contínua.
- **Skills:**
  - `skill1` **Ferroada Venenosa**: fórmula `a.atk * 1.55 - b.def * 0.4` | CD `5000ms` | Alcance `60px` | Status: `poison` | VFX: `anim_StatePoison`

#### [Mini-Boss] Nekker Warrior (Mini-Boss) (`nekker_warrior`)
- **Base:** Lv 64 | Escala: `0.44` | Spawns no mapa: `1` | Respawn: `120s` | Comportamento: `aggressive`
- **Atributos:** HP `16900` | ATK `455` | MATK `240` | DEF `145` | MDEF `130` | Vel. Mov `116` | CD Ataque `1250ms` | Alcance `52px` | Crit `5%` | Esquiva `0%` | EXP `5300` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 28%, DebuffRes 32%
- **Regras / Debuffs / Mecânicas:** onAttack@35%: applyEffect(bleed 4500ms)
- **Descrição / Passiva:** MINI-BOSS: Espírito de Matilha — chama aliados no aggro e fortalece o grupo com Grito de Guerra.
- **Skills:**
  - `skill1` **Grito de Guerra**: fórmula `a.atk * 1.85 - b.def * 0.4` | CD `6500ms` | Alcance `95px` | Status: `bleed` | VFX: `anim_ClawSpecial2`

#### [Boss] Rainha Endriúga (Boss) (`rainha_endriuga`)
- **Base:** Lv 68 | Escala: `0.48` | Spawns no mapa: `1` | Respawn: `180s` | Comportamento: `aggressive`
- **Atributos:** HP `22600` | ATK `515` | MATK `480` | DEF `160` | MDEF `140` | Vel. Mov `98` | CD Ataque `1450ms` | Alcance `68px` | Crit `5%` | Esquiva `0%` | EXP `9200` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 40%, DebuffRes 48%
- **Regras / Debuffs / Mecânicas:** onTimer@100%: summon | onAttack@45%: applyEffect(poison 5500ms) | onAttack@30%: applyEffect(armor_shred 4500ms)
- **Descrição / Passiva:** BOSS: Carapaça Real (-25% físico), invoca Endriúgas operárias, Nuvem Venenosa e Ferroada Real.
- **Skills:**
  - `skill1` **Chamado da Colônia**: fórmula `a.atk * 1.65 - b.def * 0.35` | CD `14000ms` | Alcance `140px` | Status: `none` | VFX: `anim_StatePoison`
  - `skill2` **Nuvem Venenosa**: fórmula `a.mat * 2.1 - b.mdf * 0.35` | CD `8500ms` | Alcance `150px` | Status: `poison` | VFX: `anim_StatePoison`
  - `skill3` **Ferroada Real**: fórmula `a.atk * 2.25 - b.def * 0.35` | CD `6500ms` | Alcance `85px` | Status: `armor_shred` | VFX: `anim_SlashSpecial2`

### Mapa: Margens do Rio Pontar (Teméria) (`margens_do_rio_pontar`)
- **Cap./Expansão:** Cap. 2 (Base) | **Faixa:** Lv 60–65 | **Resolução:** 1376x768 | **Spawns:** 6

#### [Normal] Afogador Mortal (`afogador_mortal`)
- **Base:** Lv 62 | Escala: `0.34` | Spawns no mapa: `4` | Respawn: `45s` | Comportamento: `aggressive`
- **Atributos:** HP `4200` | ATK `425` | MATK `180` | DEF `188` | MDEF `170` | Vel. Mov `122` | CD Ataque `1200ms` | Alcance `46px` | Crit `5%` | Esquiva `0%` | EXP `2290` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 18%, DebuffRes 20%
- **Regras / Debuffs / Mecânicas:** onAttack@28%: applyEffect(stun 1200ms)
- **Descrição / Passiva:** Predador Aquático ágil que salta no alvo interrompendo ações.
- **Skills:**
  - `skill1` **Investida das Profundezas**: fórmula `a.atk * 1.7 - b.def * 0.4` | CD `5000ms` | Alcance `130px` | Status: `stun` | VFX: `anim_Water2`

#### [Mini-Boss] Bloedzuiger (Mini-Boss) (`bloedzuiger`)
- **Base:** Lv 64 | Escala: `0.44` | Spawns no mapa: `1` | Respawn: `120s` | Comportamento: `aggressive`
- **Atributos:** HP `17600` | ATK `420` | MATK `445` | DEF `140` | MDEF `150` | Vel. Mov `96` | CD Ataque `1450ms` | Alcance `56px` | Crit `5%` | Esquiva `0%` | EXP `5400` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 30%, DebuffRes 38%
- **Regras / Debuffs / Mecânicas:** onAttack@45%: applyEffect(poison 5000ms)
- **Descrição / Passiva:** MINI-BOSS: Sangue Corrosivo em atacantes melee e Explosão de Sangue (22% HP máx + veneno) ao morrer.
- **Skills:**
  - `skill1` **Sangue Corrosivo**: fórmula `a.mat * 1.9 - b.mdf * 0.4` | CD `6000ms` | Alcance `90px` | Status: `poison` | VFX: `anim_StatePoison`

#### [Boss] Kayran (Boss) (`kayran`)
- **Base:** Lv 68 | Escala: `0.54` | Spawns no mapa: `1` | Respawn: `180s` | Comportamento: `aggressive`
- **Atributos:** HP `23800` | ATK `540` | MATK `505` | DEF `158` | MDEF `150` | Vel. Mov `86` | CD Ataque `1550ms` | Alcance `95px` | Crit `5%` | Esquiva `0%` | EXP `9600` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 42%, DebuffRes 50%
- **Regras / Debuffs / Mecânicas:** onAttack@32%: applyEffect(root 2200ms) | onAttack@38%: applyEffect(poison 5000ms)
- **Descrição / Passiva:** BOSS: Couraça Monstruosa (-22% dano físico), varredura de longo alcance, prisão com root e jato tóxico.
- **Skills:**
  - `skill1` **Varredura de Tentáculos**: fórmula `a.atk * 2.05 - b.def * 0.35` | CD `6500ms` | Alcance `185px` | Status: `knockback` | VFX: `anim_Water3`
  - `skill2` **Prisão de Tentáculo**: fórmula `a.atk * 1.9 - b.def * 0.35` | CD `9500ms` | Alcance `165px` | Status: `root` | VFX: `anim_StatePoison`
  - `skill3` **Jato Tóxico / Esmagamento de Arena**: fórmula `a.mat * 2.2 - b.mdf * 0.35` | CD `11000ms` | Alcance `200px` | Status: `poison` | VFX: `anim_Earth5`

### Mapa: Catacumbas da Ilha do Templo (Novigrad) (`catacumbas_da_ilha_do_templo`)
- **Cap./Expansão:** Cap. 2 (Base) | **Faixa:** Lv 66–75 | **Resolução:** 1376x768 | **Spawns:** 6

#### [Normal] Aracnomorfo (`aracnomorfo`)
- **Base:** Lv 69 | Escala: `0.34` | Spawns no mapa: `4` | Respawn: `50s` | Comportamento: `aggressive`
- **Atributos:** HP `5400` | ATK `510` | MATK `250` | DEF `216` | MDEF `210` | Vel. Mov `124` | CD Ataque `1200ms` | Alcance `54px` | Crit `5%` | Esquiva `0%` | EXP `3320` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 25%, DebuffRes 30%
- **Regras / Debuffs / Mecânicas:** onAttack@32%: applyEffect(root 2000ms)
- **Descrição / Passiva:** Escalador (+24% esquiva) e Teia Paralisante que enraíza com risco alto em alvo preso.
- **Skills:**
  - `skill1` **Teia Paralisante**: fórmula `a.atk * 1.65 - b.def * 0.4` | CD `6000ms` | Alcance `110px` | Status: `root` | VFX: `anim_StatePoison`

#### [Mini-Boss] Bruxa Lamuriosa (Mini-Boss) (`bruxa_lamuriosa`)
- **Base:** Lv 73 | Escala: `0.44` | Spawns no mapa: `1` | Respawn: `145s` | Comportamento: `aggressive`
- **Atributos:** HP `21600` | ATK `510` | MATK `585` | DEF `158` | MDEF `172` | Vel. Mov `108` | CD Ataque `1350ms` | Alcance `62px` | Crit `5%` | Esquiva `0%` | EXP `8500` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 35%, DebuffRes 42%
- **Regras / Debuffs / Mecânicas:** onAttack@35%: applyEffect(weaken 4000ms) | onAttack@28%: applyEffect(fear 2000ms)
- **Descrição / Passiva:** MINI-BOSS: Lamento Assombrado (Fraqueza/ATK reduzido) e Presença Aterrorizante (Medo).
- **Skills:**
  - `skill1` **Lamento Assombrado**: fórmula `a.mat * 2.1 - b.mdf * 0.35` | CD `6500ms` | Alcance `130px` | Status: `weaken` | VFX: `anim_StateDeath`

#### [Boss] Katakan (Boss) (`katakan`)
- **Base:** Lv 78 | Escala: `0.48` | Spawns no mapa: `1` | Respawn: `195s` | Comportamento: `aggressive`
- **Atributos:** HP `27600` | ATK `755` | MATK `580` | DEF `158` | MDEF `156` | Vel. Mov `124` | CD Ataque `1150ms` | Alcance `64px` | Crit `5%` | Esquiva `0%` | EXP `16000` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 40%, DebuffRes 48%
- **Regras / Debuffs / Mecânicas:** onTimer@7500ms: lifesteal_rng | onAttack@55%: applyEffect(bleed 6000ms)
- **Descrição / Passiva:** BOSS: Regeneração Vampírica (+240 HP/s + dreno vital), invisibilidade e Ataque Surpresa com sangramento grave.
- **Skills:**
  - `skill1` **Invisibilidade Vampírica**: fórmula `a.atk * 1.9 - b.def * 0.35` | CD `8500ms` | Alcance `110px` | Status: `none` | VFX: `anim_Darkness4`
  - `skill2` **Ataque Surpresa**: fórmula `a.atk * 2.45 - b.def * 0.3` | CD `6500ms` | Alcance `150px` | Status: `bleed` | VFX: `anim_ClawSpecial2`

### Mapa: Cripta Real de Vizima (Teméria) (`cripta_real_de_vizima`)
- **Cap./Expansão:** Cap. 2 (Base) | **Faixa:** Lv 66–70 | **Resolução:** 1376x768 | **Spawns:** 6

#### [Normal] Devoradora (`devoradora`)
- **Base:** Lv 67 | Escala: `0.34` | Spawns no mapa: `4` | Respawn: `50s` | Comportamento: `aggressive`
- **Atributos:** HP `5450` | ATK `485` | MATK `310` | DEF `224` | MDEF `210` | Vel. Mov `100` | CD Ataque `1350ms` | Alcance `48px` | Crit `5%` | Esquiva `0%` | EXP `2980` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 26%, DebuffRes 45%
- **Regras / Debuffs / Mecânicas:** onAttack@35%: applyEffect(slow 3500ms) | onAttack@25%: applyEffect(armor_shred 4000ms)
- **Descrição / Passiva:** Explosão Viscosa em área (lentidão/corrosão) e Resistência à Dor em HP baixo.
- **Skills:**
  - `skill1` **Explosão Viscosa**: fórmula `a.mat * 1.65 + a.atk * 0.4 - b.mdf * 0.4` | CD `5500ms` | Alcance `100px` | Status: `slow` | VFX: `anim_StatePoison`

#### [Mini-Boss] Bullvore (Mini-Boss) (`bullvore`)
- **Base:** Lv 69 | Escala: `0.44` | Spawns no mapa: `1` | Respawn: `135s` | Comportamento: `aggressive`
- **Atributos:** HP `20500` | ATK `525` | MATK `260` | DEF `185` | MDEF `145` | Vel. Mov `92` | CD Ataque `1550ms` | Alcance `60px` | Crit `5%` | Esquiva `0%` | EXP `7050` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 38%, DebuffRes 44%
- **Regras / Debuffs / Mecânicas:** onAttack@35%: applyEffect(stun 1800ms)
- **Descrição / Passiva:** MINI-BOSS: Couro Espesso (-25% dano físico) e Pisoteio Sísmico em área com atordoamento.
- **Skills:**
  - `skill1` **Pisoteio Sísmico**: fórmula `a.atk * 2.05 - b.def * 0.4` | CD `7000ms` | Alcance `110px` | Status: `stun` | VFX: `anim_Earth5`

#### [Boss] Estrige — Striga (Boss) (`striga`)
- **Base:** Lv 73 | Escala: `0.48` | Spawns no mapa: `1` | Respawn: `180s` | Comportamento: `aggressive`
- **Atributos:** HP `24900` | ATK `675` | MATK `490` | DEF `148` | MDEF `144` | Vel. Mov `122` | CD Ataque `1200ms` | Alcance `64px` | Crit `5%` | Esquiva `0%` | EXP `12600` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 38%, DebuffRes 45%
- **Regras / Debuffs / Mecânicas:** onAttack@48%: applyEffect(bleed 5500ms) | onAttack@28%: applyEffect(stun 1800ms)
- **Descrição / Passiva:** BOSS: Fúria da Maldição (acelera e aumenta dano abaixo de 50% HP), Frenesi Noturno e Salto Predatório.
- **Skills:**
  - `skill1` **Frenesi Noturno**: fórmula `a.atk * 2.1 - b.def * 0.35` | CD `7000ms` | Alcance `85px` | Status: `bleed` | VFX: `anim_ClawSpecial2`
  - `skill2` **Salto Predatório**: fórmula `a.atk * 2.35 - b.def * 0.35` | CD `9000ms` | Alcance `190px` | Status: `stun` | VFX: `anim_SlashSpecial3`

### Mapa: Esgotos de Vizima (Teméria) (`esgotos_de_vizima`)
- **Cap./Expansão:** Cap. 2 (Base) | **Faixa:** Lv 66–70 | **Resolução:** 1376x768 | **Spawns:** 6

#### [Normal] Perfuroso (`perfuroso`)
- **Base:** Lv 67 | Escala: `0.34` | Spawns no mapa: `4` | Respawn: `50s` | Comportamento: `aggressive`
- **Atributos:** HP `5100` | ATK `475` | MATK `260` | DEF `218` | MDEF `195` | Vel. Mov `96` | CD Ataque `1450ms` | Alcance `135px` | Crit `5%` | Esquiva `0%` | EXP `2920` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 20%, DebuffRes 24%
- **Regras / Debuffs / Mecânicas:** onAttack@38%: applyEffect(bleed 5000ms)
- **Descrição / Passiva:** Médio alcance com Rajada de Espinhos (sangramento) e Espinhos Defensivos (reflete 20%).
- **Skills:**
  - `skill1` **Rajada de Espinhos**: fórmula `a.atk * 1.75 - b.def * 0.4` | CD `4800ms` | Alcance `160px` | Status: `bleed` | VFX: `anim_Hit2`

#### [Mini-Boss] Tumulir (Mini-Boss) (`tumulir`)
- **Base:** Lv 69 | Escala: `0.44` | Spawns no mapa: `1` | Respawn: `135s` | Comportamento: `aggressive`
- **Atributos:** HP `19200` | ATK `465` | MATK `510` | DEF `175` | MDEF `160` | Vel. Mov `108` | CD Ataque `1400ms` | Alcance `60px` | Crit `5%` | Esquiva `0%` | EXP `6900` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 36%, DebuffRes 42%
- **Regras / Debuffs / Mecânicas:** onAttack@30%: applyEffect(fear 2000ms) | onAttack@35%: applyEffect(slow 3500ms)
- **Descrição / Passiva:** MINI-BOSS: Intangibilidade (-30% dano físico), teleporte e Investida Espectral com Medo/Lentidão.
- **Skills:**
  - `skill1` **Investida Espectral**: fórmula `a.mat * 1.95 - b.mdf * 0.35` | CD `6500ms` | Alcance `135px` | Status: `fear` | VFX: `anim_Darkness4`

#### [Boss] Zeugl (Boss) (`zeugl`)
- **Base:** Lv 73 | Escala: `0.52` | Spawns no mapa: `1` | Respawn: `180s` | Comportamento: `aggressive`
- **Atributos:** HP `25600` | ATK `615` | MATK `585` | DEF `158` | MDEF `162` | Vel. Mov `92` | CD Ataque `1450ms` | Alcance `80px` | Crit `5%` | Esquiva `0%` | EXP `12200` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 42%, DebuffRes 48%
- **Regras / Debuffs / Mecânicas:** onAttack@42%: applyEffect(poison 5000ms) | onAttack@35%: applyEffect(slow 3500ms)
- **Descrição / Passiva:** BOSS: Habitante das Profundezas (+220 HP/s regen), puxa alvos com Tentáculos e aplica Veneno + Lentidão.
- **Skills:**
  - `skill1` **Tentáculos Esmagadores**: fórmula `a.atk * 2.15 - b.def * 0.35` | CD `6500ms` | Alcance `175px` | Status: `knockback` | VFX: `anim_Water3`
  - `skill2` **Emboscada do Esgoto**: fórmula `a.mat * 2.05 - b.mdf * 0.35` | CD `9500ms` | Alcance `185px` | Status: `poison` | VFX: `anim_StatePoison`

### Mapa: Planície da Névoa (Kaedwen) (`planicie_da_nevoa_kaedwen`)
- **Cap./Expansão:** Cap. 2 (Base) | **Faixa:** Lv 66–75 | **Resolução:** 1376x768 | **Spawns:** 6

#### [Normal] Equinope (`equinope`)
- **Base:** Lv 70 | Escala: `0.34` | Spawns no mapa: `4` | Respawn: `50s` | Comportamento: `aggressive`
- **Atributos:** HP `5800` | ATK `530` | MATK `180` | DEF `230` | MDEF `205` | Vel. Mov `132` | CD Ataque `1250ms` | Alcance `52px` | Crit `5%` | Esquiva `0%` | EXP `3480` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 22%, DebuffRes 26%
- **Regras / Debuffs / Mecânicas:** onAttack@25%: knockback
- **Descrição / Passiva:** Mobilidade Selvagem elevada e Investida Violenta em linha reta com empurrão.
- **Skills:**
  - `skill1` **Investida Violenta**: fórmula `a.atk * 1.85 - b.def * 0.35` | CD `5000ms` | Alcance `130px` | Status: `knockback` | VFX: `anim_Wind3`

#### [Mini-Boss] Lobisomem (Mini-Boss) (`lobisomem_ch2`)
- **Base:** Lv 73 | Escala: `0.44` | Spawns no mapa: `1` | Respawn: `145s` | Comportamento: `aggressive`
- **Atributos:** HP `22100` | ATK `575` | MATK `300` | DEF `162` | MDEF `150` | Vel. Mov `120` | CD Ataque `1200ms` | Alcance `56px` | Crit `5%` | Esquiva `0%` | EXP `8600` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 32%, DebuffRes 38%
- **Regras / Debuffs / Mecânicas:** onAttack@45%: applyEffect(bleed 5000ms)
- **Descrição / Passiva:** MINI-BOSS: Regeneração Licantropa contínua (+160 HP/s), sangramento e Fúria Lunar.
- **Skills:**
  - `skill1` **Garras Licantropas**: fórmula `a.atk * 2.0 - b.def * 0.35` | CD `5500ms` | Alcance `70px` | Status: `bleed` | VFX: `anim_ClawSpecial2`

#### [Boss] Draugir — Draug (Boss) (`draugir`)
- **Base:** Lv 78 | Escala: `0.52` | Spawns no mapa: `1` | Respawn: `195s` | Comportamento: `aggressive`
- **Atributos:** HP `29800` | ATK `740` | MATK `690` | DEF `186` | MDEF `170` | Vel. Mov `96` | CD Ataque `1450ms` | Alcance `72px` | Crit `5%` | Esquiva `0%` | EXP `16500` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 44%, DebuffRes 52%
- **Regras / Debuffs / Mecânicas:** onTimer@100%: summon | onAttack@35%: applyEffect(armor_shred 4500ms)
- **Descrição / Passiva:** BOSS: Armadura Espectral (-28% dano físico), Tempestade de Guerra, Comando Espectral (invoca espectros) e Investida de Aço.
- **Skills:**
  - `skill1` **Tempestade de Guerra**: fórmula `a.mat * 2.25 - b.mdf * 0.35` | CD `8500ms` | Alcance `180px` | Status: `burn` | VFX: `anim_Fire4`
  - `skill2` **Comando Espectral**: fórmula `a.atk * 1.8 - b.def * 0.35` | CD `15000ms` | Alcance `150px` | Status: `none` | VFX: `anim_Darkness5`
  - `skill3` **Investida de Aço**: fórmula `a.atk * 2.35 - b.def * 0.3` | CD `7000ms` | Alcance `145px` | Status: `armor_shred` | VFX: `anim_SlashSpecial3`

### Mapa: Ruas e Esgotos de Oxenfurt (Redânia) (`ruas_e_esgotos_de_oxenfurt`)
- **Cap./Expansão:** Cap. 2 (Base) | **Faixa:** Lv 66–75 | **Resolução:** 1376x768 | **Spawns:** 6

#### [Normal] Nevoloso (`nevoloso`)
- **Base:** Lv 69 | Escala: `0.34` | Spawns no mapa: `4` | Respawn: `50s` | Comportamento: `aggressive`
- **Atributos:** HP `5300` | ATK `495` | MATK `440` | DEF `212` | MDEF `228` | Vel. Mov `118` | CD Ataque `1250ms` | Alcance `52px` | Crit `5%` | Esquiva `0%` | EXP `3250` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 24%, DebuffRes 28%
- **Regras / Debuffs / Mecânicas:** onAttack@25%: applyEffect(slow 3000ms)
- **Descrição / Passiva:** Camuflagem (+22% esquiva) e Névoa Ilusória com invisibilidade temporária.
- **Skills:**
  - `skill1` **Névoa Ilusória**: fórmula `a.mat * 1.75 - b.mdf * 0.35` | CD `5500ms` | Alcance `75px` | Status: `slow` | VFX: `anim_Ice2`

#### [Mini-Boss] Ignis Fatuus (Mini-Boss) (`ignis_fatuus`)
- **Base:** Lv 73 | Escala: `0.44` | Spawns no mapa: `1` | Respawn: `145s` | Comportamento: `aggressive`
- **Atributos:** HP `21200` | ATK `495` | MATK `575` | DEF `155` | MDEF `175` | Vel. Mov `116` | CD Ataque `1350ms` | Alcance `64px` | Crit `5%` | Esquiva `0%` | EXP `8400` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 34%, DebuffRes 40%
- **Regras / Debuffs / Mecânicas:** onAttack@35%: applyEffect(confusion_slow 3500ms)
- **Descrição / Passiva:** MINI-BOSS: Ilusão (+26% esquiva), invisibilidade, teleporte e confusão visual.
- **Skills:**
  - `skill1` **Desaparecimento & Clones**: fórmula `a.mat * 2.05 - b.mdf * 0.35` | CD `7000ms` | Alcance `140px` | Status: `confusion_slow` | VFX: `anim_StateChaos`

#### [Boss] Sapo Príncipe (Boss) (`sapo_principe`)
- **Base:** Lv 78 | Escala: `0.52` | Spawns no mapa: `1` | Respawn: `195s` | Comportamento: `aggressive`
- **Atributos:** HP `28400` | ATK `690` | MATK `710` | DEF `164` | MDEF `170` | Vel. Mov `108` | CD Ataque `1400ms` | Alcance `78px` | Crit `5%` | Esquiva `0%` | EXP `15600` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 42%, DebuffRes 50%
- **Regras / Debuffs / Mecânicas:** onAttack@45%: applyEffect(poison 5500ms)
- **Descrição / Passiva:** BOSS: Pele Venenosa (45% contra-veneno em melee), Chicote de Língua (puxa) e Cuspe Venenoso.
- **Skills:**
  - `skill1` **Salto Esmagador**: fórmula `a.atk * 2.2 - b.def * 0.35` | CD `7500ms` | Alcance `170px` | Status: `knockback` | VFX: `anim_Earth5`
  - `skill2` **Cuspe Venenoso**: fórmula `a.mat * 2.15 - b.mdf * 0.35` | CD `6000ms` | Alcance `210px` | Status: `poison` | VFX: `anim_StatePoison`
  - `skill3` **Chicote de Língua**: fórmula `a.atk * 2.0 - b.def * 0.35` | CD `9000ms` | Alcance `200px` | Status: `slow` | VFX: `anim_Hit2`

### Mapa: Undvik — Campo de Gelo (`undvik`)
- **Cap./Expansão:** Cap. 2 (Base) | **Faixa:** Lv 72–72 | **Resolução:** 1344x768 | **Spawns:** 2

#### [Boss] Nithral — Guerreiro da Caçada (Boss) (`nithral`)
- **Base:** Lv 72 | Escala: `0.52` | Spawns no mapa: `1` | Respawn: `180s` | Comportamento: `passive`
- **Atributos:** HP `22856` | ATK `684` | MATK `581` | DEF `140` | MDEF `140` | Vel. Mov `96` | CD Ataque `1900ms` | Alcance `64px` | Crit `5%` | Esquiva `0%` | EXP `11760` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 35%, DebuffRes 45%
- **Regras / Debuffs / Mecânicas:** onHpBelow: teleport_center + force_field + shout | onHpBelow: teleport_center + force_field + shout | onTimer@100%: shout + summon
- **Descrição / Passiva:** BOSS NITHRAL (LV 72): Golpes pesados 2M com knockback/vulnerability; aos 70% e 35% HP teleporta ao centro, ativa Campo de Força (-80% dano) e regenera por 10s (quebrável por dano acumulado); abre portais (24s) invocando 2-3 Cães da Caçada Selvagem (máx 3).
- **Skills:**
  - `skill1` **Esmagamento da Caçada**: fórmula `a.atk * 1.95 - b.def * 0.45` | CD `6500ms` | Alcance `95px` | Status: `vulnerability` | VFX: `anim_SlashSpecial3`
  - `skill2` **Impacto Abissal**: fórmula `a.atk * 2.2 - b.def * 0.4` | CD `11000ms` | Alcance `135px` | Status: `knockback` | VFX: `anim_Earth5`

### Mapa: Mundo Pintado da Mansão Von Everec (Redânia Oriental) (`mansao_von_everec`)
- **Cap./Expansão:** Cap. 2 (Base) | **Faixa:** Lv 75–80 | **Resolução:** 1376x768 | **Spawns:** 6

#### [Normal] Kikimore (`kikimore`)
- **Base:** Lv 76 | Escala: `0.34` | Spawns no mapa: `4` | Respawn: `55s` | Comportamento: `aggressive`
- **Atributos:** HP `6950` | ATK `595` | MATK `260` | DEF `248` | MDEF `232` | Vel. Mov `126` | CD Ataque `1100ms` | Alcance `48px` | Crit `5%` | Esquiva `0%` | EXP `4450` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 28%, DebuffRes 32%
- **Regras / Debuffs / Mecânicas:** onAttack@35%: applyEffect(bleed 4000ms)
- **Descrição / Passiva:** Instinto de Enxame: chama aliados próximos no aggro e ataca em alta velocidade.
- **Skills:**
  - `skill1` **Grito de Enxame**: fórmula `a.atk * 1.75 - b.def * 0.35` | CD `5000ms` | Alcance `85px` | Status: `bleed` | VFX: `anim_ClawSpecial2`

#### [Mini-Boss] Koshchey (Mini-Boss) (`koshchey`)
- **Base:** Lv 78 | Escala: `0.46` | Spawns no mapa: `1` | Respawn: `160s` | Comportamento: `aggressive`
- **Atributos:** HP `24900` | ATK `645` | MATK `420` | DEF `190` | MDEF `180` | Vel. Mov `112` | CD Ataque `1300ms` | Alcance `62px` | Crit `5%` | Esquiva `0%` | EXP `10500` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 42%, DebuffRes 55%
- **Regras / Debuffs / Mecânicas:** onAttack@48%: applyEffect(bleed 5000ms)
- **Descrição / Passiva:** MINI-BOSS: Resistência Sobrenatural a dano/debuffs e Investida Monstruosa com sangramento.
- **Skills:**
  - `skill1` **Investida Monstruosa**: fórmula `a.atk * 2.2 - b.def * 0.35` | CD `6500ms` | Alcance `115px` | Status: `bleed` | VFX: `anim_SlashSpecial3`

#### [Boss] Etéreo — O Maior Medo de Iris (Boss) (`etereo`)
- **Base:** Lv 85 | Escala: `0.52` | Spawns no mapa: `1` | Respawn: `220s` | Comportamento: `aggressive`
- **Atributos:** HP `34200` | ATK `745` | MATK `865` | DEF `180` | MDEF `198` | Vel. Mov `118` | CD Ataque `1300ms` | Alcance `90px` | Crit `5%` | Esquiva `0%` | EXP `23000` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 46%, DebuffRes 58%
- **Regras / Debuffs / Mecânicas:** onTimer@100%: summon | onAttack@35%: applyEffect(confusion_slow 3500ms) | onAttack@30%: applyEffect(fear 2200ms)
- **Descrição / Passiva:** BOSS FINAL CAP. 2: Existência Etérea (-25% físico + 24% esquiva), clones/ilusões, teletransporte sombrio e Explosão Etérea.
- **Skills:**
  - `skill1` **Pesadelo Manifestado**: fórmula `a.mat * 2.2 - b.mdf * 0.35` | CD `14000ms` | Alcance `180px` | Status: `none` | VFX: `anim_Darkness5`
  - `skill2` **Teletransporte Sombrio**: fórmula `a.mat * 2.35 - b.mdf * 0.35` | CD `7500ms` | Alcance `210px` | Status: `none` | VFX: `anim_StateChaos`
  - `skill3` **Explosão Etérea**: fórmula `a.mat * 2.5 - b.mdf * 0.3` | CD `9500ms` | Alcance `170px` | Status: `confusion_slow` | VFX: `anim_StateDeath`

### Mapa: Ruínas de Kaer Morhen / Montanhas de Kaedwen (`ruinas_de_kaer_morhen`)
- **Cap./Expansão:** Cap. 2 (Base) | **Faixa:** Lv 75–80 | **Resolução:** 1376x768 | **Spawns:** 6

#### [Normal] Elemental do Fogo (`elemental_do_fogo`)
- **Base:** Lv 76 | Escala: `0.34` | Spawns no mapa: `4` | Respawn: `55s` | Comportamento: `aggressive`
- **Atributos:** HP `7400` | ATK `520` | MATK `615` | DEF `255` | MDEF `285` | Vel. Mov `88` | CD Ataque `1550ms` | Alcance `54px` | Crit `5%` | Esquiva `0%` | EXP `4380` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 35%, DebuffRes 45%
- **Regras / Debuffs / Mecânicas:** onAttack@48%: applyEffect(burn 5000ms)
- **Descrição / Passiva:** Tanque mágico elemental imune a fogo com Corpo Incandescente e Onda Flamejante.
- **Skills:**
  - `skill1` **Onda Flamejante**: fórmula `a.mat * 1.85 - b.mdf * 0.35` | CD `5500ms` | Alcance `110px` | Status: `burn` | VFX: `anim_Fire4`

#### [Mini-Boss] Elemental da Terra (Mini-Boss) (`elemental_da_terra`)
- **Base:** Lv 78 | Escala: `0.46` | Spawns no mapa: `1` | Respawn: `160s` | Comportamento: `aggressive`
- **Atributos:** HP `25600` | ATK `615` | MATK `480` | DEF `235` | MDEF `195` | Vel. Mov `78` | CD Ataque `1700ms` | Alcance `64px` | Crit `5%` | Esquiva `0%` | EXP `10200` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 45%, DebuffRes 55%
- **Regras / Debuffs / Mecânicas:** onAttack@35%: applyEffect(stun 1800ms) | onAttack@40%: applyEffect(slow 3500ms)
- **Descrição / Passiva:** MINI-BOSS: Corpo Rochoso (DEF altíssima + imune a stun/knockback) e Terremoto em área.
- **Skills:**
  - `skill1` **Terremoto**: fórmula `a.atk * 2.15 - b.def * 0.35` | CD `7500ms` | Alcance `125px` | Status: `stun` | VFX: `anim_Earth5`

#### [Boss] Espanto — Frightener (Boss) (`frightener`)
- **Base:** Lv 83 | Escala: `0.56` | Spawns no mapa: `1` | Respawn: `210s` | Comportamento: `aggressive`
- **Atributos:** HP `35500` | ATK `820` | MATK `560` | DEF `215` | MDEF `175` | Vel. Mov `88` | CD Ataque `1600ms` | Alcance `76px` | Crit `5%` | Esquiva `0%` | EXP `20500` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 48%, DebuffRes 55%
- **Regras / Debuffs / Mecânicas:** onAttack@35%: applyEffect(fear 2200ms) | onAttack@32%: applyEffect(stun 2000ms) | onAttack@35%: applyEffect(weaken 4000ms)
- **Descrição / Passiva:** BOSS: Constituição Monstruosa (HP e DEF altíssimos), Rugido Aterrorizante (Medo/Fraqueza) e Esmagamento Brutal (stun).
- **Skills:**
  - `skill1` **Rugido Aterrorizante**: fórmula `a.mat * 2.1 - b.mdf * 0.35` | CD `8000ms` | Alcance `170px` | Status: `fear` | VFX: `anim_StateChaos`
  - `skill2` **Esmagamento Brutal**: fórmula `a.atk * 2.5 - b.def * 0.35` | CD `7000ms` | Alcance `120px` | Status: `stun` | VFX: `anim_Earth5`

### Mapa: Arena do Torneio de Beauclair (`arena_do_torneio_de_beauclair`)
- **Cap./Expansão:** Cap. 3 (Toussaint) | **Faixa:** Lv 80–85 | **Resolução:** 1376x768 | **Spawns:** 6

#### [Normal] Centopeia Gigante (`centopeia_gigante`)
- **Base:** Lv 81 | Escala: `0.34` | Spawns no mapa: `4` | Respawn: `40s` | Comportamento: `aggressive`
- **Atributos:** HP `8650` | ATK `690` | MATK `560` | DEF `276` | MDEF `260` | Vel. Mov `118` | CD Ataque `950ms` | Alcance `50px` | Crit `5%` | Esquiva `0%` | EXP `5650` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 22%, DebuffRes 28%
- **Regras / Debuffs / Mecânicas:** onAttack@45%: applyEffect(poison 4000ms)
- **Descrição / Passiva:** Ataques muito rápidos com Veneno (4s) e Submersão Rápida ao cair para 50% HP.
- **Skills:**
  - `skill1` **Picada Rápida**: fórmula `a.atk * 1.55 - b.def * 0.4` | CD `4500ms` | Alcance `65px` | Status: `poison` | VFX: `anim_StatePoison`

#### [Mini-Boss] Jackapace (Mini-Boss) (`jackapace`)
- **Base:** Lv 84 | Escala: `0.44` | Spawns no mapa: `1` | Respawn: `120s` | Comportamento: `aggressive`
- **Atributos:** HP `32100` | ATK `762` | MATK `340` | DEF `280` | MDEF `210` | Vel. Mov `108` | CD Ataque `1400ms` | Alcance `58px` | Crit `5%` | Esquiva `0%` | EXP `13650` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 38%, DebuffRes 42%
- **Regras / Debuffs / Mecânicas:** onAttack@35%: applyEffect(knockdown 1000ms)
- **Descrição / Passiva:** MINI-BOSS: Carapaça Espinhosa (reflete 15% do dano melee) e Bola de Ferro com Queda (1s).
- **Skills:**
  - `skill1` **Bola de Ferro**: fórmula `a.atk * 2.0 - b.def * 0.35` | CD `6000ms` | Alcance `165px` | Status: `knockdown` | VFX: `anim_Earth5`

#### [Boss] Shaelmaar (Boss) (`shaelmaar`)
- **Base:** Lv 87 | Escala: `0.52` | Spawns no mapa: `1` | Respawn: `180s` | Comportamento: `aggressive`
- **Atributos:** HP `41800` | ATK `915` | MATK `400` | DEF `255` | MDEF `195` | Vel. Mov `132` | CD Ataque `1450ms` | Alcance `76px` | Crit `5%` | Esquiva `0%` | EXP `25800` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 42%, DebuffRes 52%
- **Regras / Debuffs / Mecânicas:** onAttack@42%: applyEffect(bleed 4000ms) | onAttack@38%: applyEffect(slow 3000ms) | onAttack@35%: knockback
- **Descrição / Passiva:** BOSS: Couraça Cega (-50% dano em pé; +50% vulnerável ao tombar), Rolamento Demolidor e Tremor Sônico.
- **Skills:**
  - `skill1` **Rolamento Demolidor**: fórmula `a.atk * 2.2 - b.def * 0.35` | CD `6000ms` | Alcance `200px` | Status: `bleed` | VFX: `anim_SlashSpecial3`
  - `skill2` **Tremor Sônico**: fórmula `a.atk * 1.95 - b.def * 0.35` | CD `8000ms` | Alcance `175px` | Status: `slow` | VFX: `anim_Earth5`

### Mapa: Moinho de Dulcinea (`moinho_de_dulcinea`)
- **Cap./Expansão:** Cap. 3 (Toussaint) | **Faixa:** Lv 80–85 | **Resolução:** 1376x768 | **Spawns:** 6

#### [Normal] Javali de Toussaint (`javali_de_toussaint`)
- **Base:** Lv 79 | Escala: `0.34` | Spawns no mapa: `4` | Respawn: `40s` | Comportamento: `aggressive`
- **Atributos:** HP `8070` | ATK `710` | MATK `280` | DEF `268` | MDEF `230` | Vel. Mov `126` | CD Ataque `1250ms` | Alcance `48px` | Crit `5%` | Esquiva `0%` | EXP `5170` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 20%, DebuffRes 24%
- **Regras / Debuffs / Mecânicas:** onAttack@28%: applyEffect(stun 500ms) | onAttack@30%: knockback
- **Descrição / Passiva:** Fúria de Manada (acelera em corrida reta >2s) e investida com stun rápido (0.5s) ou empurrão.
- **Skills:**
  - `skill1` **Investida de Manada**: fórmula `a.atk * 1.65 - b.def * 0.4` | CD `4800ms` | Alcance `130px` | Status: `stun` | VFX: `anim_Earth2`

#### [Mini-Boss] Troll de Pedra (Mini-Boss) (`troll_de_pedra`)
- **Base:** Lv 83 | Escala: `0.44` | Spawns no mapa: `1` | Respawn: `120s` | Comportamento: `aggressive`
- **Atributos:** HP `33800` | ATK `740` | MATK `320` | DEF `255` | MDEF `195` | Vel. Mov `88` | CD Ataque `1550ms` | Alcance `60px` | Crit `5%` | Esquiva `0%` | EXP `13100` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 35%, DebuffRes 40%, -25% Costas
- **Regras / Debuffs / Mecânicas:** onAttack@40%: applyEffect(slow 3000ms)
- **Descrição / Passiva:** MINI-BOSS: Pele Rochosa (-25% dano pelas costas) e Arremesso de Pedregulho com Lentidão (3s).
- **Skills:**
  - `skill1` **Arremesso de Pedregulho**: fórmula `a.atk * 1.9 - b.def * 0.4` | CD `6000ms` | Alcance `190px` | Status: `slow` | VFX: `anim_Earth5`

#### [Boss] Golyat (Boss) (`golyat`)
- **Base:** Lv 86 | Escala: `0.52` | Spawns no mapa: `1` | Respawn: `180s` | Comportamento: `aggressive`
- **Atributos:** HP `44500` | ATK `980` | MATK `360` | DEF `196` | MDEF `175` | Vel. Mov `74` | CD Ataque `1650ms` | Alcance `78px` | Crit `5%` | Esquiva `0%` | EXP `24400` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 25%, DebuffRes 50%
- **Regras / Debuffs / Mecânicas:** onAttack@35%: applyEffect(stun 1500ms) | onAttack@40%: applyEffect(armor_shred 5000ms) | onAttack@35%: knockback
- **Descrição / Passiva:** BOSS: Elmo de Barril (imune a stun/slow; críticos causam 2x dano e interrompem golpe), Giro da Maça e Esmagamento Sísmico.
- **Skills:**
  - `skill1` **Giro da Maça**: fórmula `a.atk * 2.05 - b.def * 0.35` | CD `5500ms` | Alcance `130px` | Status: `knockback` | VFX: `anim_SlashSpecial3`
  - `skill2` **Esmagamento Sísmico**: fórmula `a.atk * 2.25 - b.def * 0.35` | CD `7500ms` | Alcance `175px` | Status: `stun` | VFX: `anim_Earth5`

### Mapa: Vinhedos de Coronata e Vermentino (`vinhedos_de_coronata_e_vermentino`)
- **Cap./Expansão:** Cap. 3 (Toussaint) | **Faixa:** Lv 80–85 | **Resolução:** 1376x768 | **Spawns:** 6

#### [Normal] Verme (`verme`)
- **Base:** Lv 82 | Escala: `0.34` | Spawns no mapa: `4` | Respawn: `40s` | Comportamento: `aggressive`
- **Atributos:** HP `8940` | ATK `420` | MATK `760` | DEF `260` | MDEF `305` | Vel. Mov `0` | CD Ataque `1400ms` | Alcance `210px` | Crit `5%` | Esquiva `0%` | EXP `5890` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 25%, DebuffRes 30%
- **Regras / Debuffs / Mecânicas:** onAttack@48%: applyEffect(acid_poison 4000ms)
- **Descrição / Passiva:** Criatura imóvel de ataque mágico à distância com Veneno Ácido e Brotamento.
- **Skills:**
  - `skill1` **Disparo Ácido**: fórmula `a.mat * 1.75 - b.mdf * 0.35` | CD `4500ms` | Alcance `210px` | Status: `acid_poison` | VFX: `anim_StatePoison`

#### [Mini-Boss] Arquespora (Mini-Boss) (`arquespora`)
- **Base:** Lv 85 | Escala: `0.44` | Spawns no mapa: `1` | Respawn: `120s` | Comportamento: `aggressive`
- **Atributos:** HP `33250` | ATK `520` | MATK `845` | DEF `215` | MDEF `265` | Vel. Mov `96` | CD Ataque `1350ms` | Alcance `220px` | Crit `5%` | Esquiva `0%` | EXP `14200` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 25%, DebuffRes 30%
- **Regras / Debuffs / Mecânicas:** onAttack@50%: applyEffect(acid_poison 5000ms)
- **Descrição / Passiva:** MINI-BOSS: Raízes Tóxicas (teleporte 10s) e Rajada de Esporos em leque (Veneno Forte 5s).
- **Skills:**
  - `skill1` **Rajada de Esporos**: fórmula `a.mat * 1.95 - b.mdf * 0.35` | CD `5800ms` | Alcance `220px` | Status: `acid_poison` | VFX: `anim_StatePoison`

#### [Boss] Gruteiro (Boss) (`gruteiro`)
- **Base:** Lv 88 | Escala: `0.52` | Spawns no mapa: `1` | Respawn: `180s` | Comportamento: `aggressive`
- **Atributos:** HP `42500` | ATK `520` | MATK `940` | DEF `205` | MDEF `245` | Vel. Mov `98` | CD Ataque `1400ms` | Alcance `140px` | Crit `5%` | Esquiva `0%` | EXP `27200` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 44%, DebuffRes 54%
- **Regras / Debuffs / Mecânicas:** onAttack@38%: applyEffect(root 1500ms) | onAttack@38%: applyEffect(bleed 4500ms) | onAttack@38%: applyEffect(blind 3000ms) | onAttack@45%: applyEffect(poison 5000ms)
- **Descrição / Passiva:** BOSS: Seiva da Floresta (+1% HP/s se não estiver em chamas), Raízes Perfurantes (root+bleed) e Nuvem Tóxica (blind+poison).
- **Skills:**
  - `skill1` **Raízes Perfurantes**: fórmula `a.mat * 2.1 - b.mdf * 0.35` | CD `6000ms` | Alcance `190px` | Status: `root` | VFX: `anim_Earth5`
  - `skill2` **Enxame e Nuvem Tóxica**: fórmula `a.mat * 2.0 - b.mdf * 0.35` | CD `7800ms` | Alcance `175px` | Status: `blind` | VFX: `anim_StatePoison`

### Mapa: Monte Gorgon (`monte_gorgon`)
- **Cap./Expansão:** Cap. 3 (Toussaint) | **Faixa:** Lv 85–90 | **Resolução:** 1376x768 | **Spawns:** 6

#### [Normal] Royal Wyvern (`royal_wyvern`)
- **Base:** Lv 85 | Escala: `0.34` | Spawns no mapa: `4` | Respawn: `45s` | Comportamento: `aggressive`
- **Atributos:** HP `9810` | ATK `830` | MATK `340` | DEF `295` | MDEF `265` | Vel. Mov `124` | CD Ataque `1200ms` | Alcance `64px` | Crit `5%` | Esquiva `0%` | EXP `6610` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 24%, DebuffRes 28%
- **Regras / Debuffs / Mecânicas:** onAttack@40%: applyEffect(poison 4000ms) | onAttack@32%: applyEffect(bleed 4000ms)
- **Descrição / Passiva:** Predador Aéreo com alto Ataque Físico, Crítico e Veneno (4s) + Sangramento.
- **Skills:**
  - `skill1` **Rasante Venenoso**: fórmula `a.atk * 1.7 - b.def * 0.35` | CD `4800ms` | Alcance `130px` | Status: `poison` | VFX: `anim_Wind3`

#### [Mini-Boss] Lagaz (Mini-Boss) (`lagaz`)
- **Base:** Lv 88 | Escala: `0.44` | Spawns no mapa: `1` | Respawn: `130s` | Comportamento: `aggressive`
- **Atributos:** HP `36700` | ATK `720` | MATK `890` | DEF `245` | MDEF `255` | Vel. Mov `108` | CD Ataque `1400ms` | Alcance `140px` | Crit `5%` | Esquiva `0%` | EXP `15850` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 38%, DebuffRes 44%
- **Regras / Debuffs / Mecânicas:** onAttack@50%: applyEffect(burn 4000ms)
- **Descrição / Passiva:** MINI-BOSS: Escamas Quentes (imune a Queimadura) e Sopro Incandescente em cone (4s).
- **Skills:**
  - `skill1` **Sopro Incandescente**: fórmula `a.mat * 2.05 - b.mdf * 0.35` | CD `6000ms` | Alcance `175px` | Status: `burn` | VFX: `anim_Fire4`

#### [Boss] Basilisco de Prata (Boss) (`basilisco_de_prata`)
- **Base:** Lv 92 | Escala: `0.52` | Spawns no mapa: `1` | Respawn: `190s` | Comportamento: `aggressive`
- **Atributos:** HP `47950` | ATK `1010` | MATK `680` | DEF `232` | MDEF `215` | Vel. Mov `134` | CD Ataque `1200ms` | Alcance `84px` | Crit `5%` | Esquiva `0%` | EXP `32800` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 42%, DebuffRes 50%
- **Regras / Debuffs / Mecânicas:** onAttack@32%: applyEffect(stun 1000ms) | onAttack@42%: applyEffect(deep_bleed 5000ms) | onAttack@42%: applyEffect(armor_shred 6000ms)
- **Descrição / Passiva:** BOSS: Sangue Corrosivo (contra-veneno melee), Mergulho Prateado (stun 1s + bleed) e Cuspe Corrosivo (armor_shred 6s).
- **Skills:**
  - `skill1` **Mergulho Prateado**: fórmula `a.atk * 2.2 - b.def * 0.35` | CD `6000ms` | Alcance `200px` | Status: `stun` | VFX: `anim_Wind4`
  - `skill2` **Cuspe de Veneno Corrosivo**: fórmula `a.mat * 2.05 + a.atk * 0.4 - b.mdf * 0.35` | CD `7500ms` | Alcance `195px` | Status: `acid_poison` | VFX: `anim_StatePoison`

### Mapa: Picos de Sansretour (`picos_de_sansretour`)
- **Cap./Expansão:** Cap. 3 (Toussaint) | **Faixa:** Lv 85–90 | **Resolução:** 1376x768 | **Spawns:** 6

#### [Normal] Basilisco (`basilisco`)
- **Base:** Lv 86 | Escala: `0.34` | Spawns no mapa: `4` | Respawn: `45s` | Comportamento: `aggressive`
- **Atributos:** HP `10100` | ATK `825` | MATK `580` | DEF `292` | MDEF `275` | Vel. Mov `128` | CD Ataque `950ms` | Alcance `56px` | Crit `5%` | Esquiva `0%` | EXP `6850` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 22%, DebuffRes 26%
- **Regras / Debuffs / Mecânicas:** onAttack@40%: applyEffect(poison 4000ms) | onAttack@25%: applyEffect(blind 1500ms)
- **Descrição / Passiva:** Mobilidade ágil e mordidas rápidas com Veneno (4s) ou Cegueira (1.5s).
- **Skills:**
  - `skill1` **Mordida Peçonhenta**: fórmula `a.atk * 1.6 - b.def * 0.4` | CD `4500ms` | Alcance `70px` | Status: `poison` | VFX: `anim_StatePoison`

#### [Mini-Boss] Opinicus (Mini-Boss) (`opinicus`)
- **Base:** Lv 89 | Escala: `0.44` | Spawns no mapa: `1` | Respawn: `130s` | Comportamento: `aggressive`
- **Atributos:** HP `37850` | ATK `910` | MATK `420` | DEF `245` | MDEF `225` | Vel. Mov `124` | CD Ataque `1250ms` | Alcance `85px` | Crit `5%` | Esquiva `0%` | EXP `16400` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 38%, DebuffRes 42%
- **Regras / Debuffs / Mecânicas:** onAttack@38%: knockback | onAttack@42%: applyEffect(bleed 4000ms)
- **Descrição / Passiva:** MINI-BOSS: Vento Cortante (alcance frontal estendido) e Rajada de Asas (empurrão + sangramento 4s).
- **Skills:**
  - `skill1` **Rajada de Asas**: fórmula `a.atk * 2.05 - b.def * 0.35` | CD `6000ms` | Alcance `155px` | Status: `knockback` | VFX: `anim_Wind4`

#### [Boss] Arquegrifo (Boss) (`arquegrifo`)
- **Base:** Lv 93 | Escala: `0.52` | Spawns no mapa: `1` | Respawn: `190s` | Comportamento: `aggressive`
- **Atributos:** HP `49800` | ATK `1060` | MATK `620` | DEF `238` | MDEF `220` | Vel. Mov `126` | CD Ataque `1250ms` | Alcance `88px` | Crit `5%` | Esquiva `0%` | EXP `34200` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 44%, DebuffRes 52%
- **Regras / Debuffs / Mecânicas:** onAttack@45%: applyEffect(deep_bleed 5000ms) | onAttack@40%: applyEffect(corrosion 5000ms)
- **Descrição / Passiva:** BOSS: Frenesi dos Picos (<35% HP acelera ataques e skills), Investida das Garras (deep_bleed) e Chuva Ácida (corrosion).
- **Skills:**
  - `skill1` **Investida das Garras**: fórmula `a.atk * 2.25 - b.def * 0.35` | CD `5800ms` | Alcance `185px` | Status: `deep_bleed` | VFX: `anim_SlashSpecial3`
  - `skill2` **Chuva Ácida**: fórmula `a.mat * 2.1 - b.mdf * 0.35` | CD `7800ms` | Alcance `200px` | Status: `corrosion` | VFX: `anim_StatePoison`

### Mapa: Ruínas de Trastamara (`ruinas_de_trastamara`)
- **Cap./Expansão:** Cap. 3 (Toussaint) | **Faixa:** Lv 85–90 | **Resolução:** 1376x768 | **Spawns:** 6

#### [Normal] Tordo / Banshee (`tordo`)
- **Base:** Lv 84 | Escala: `0.34` | Spawns no mapa: `4` | Respawn: `45s` | Comportamento: `aggressive`
- **Atributos:** HP `9520` | ATK `450` | MATK `810` | DEF `270` | MDEF `320` | Vel. Mov `120` | CD Ataque `1300ms` | Alcance `140px` | Crit `5%` | Esquiva `0%` | EXP `6370` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 25%, DebuffRes 30%
- **Regras / Debuffs / Mecânicas:** onAttack@30%: applyEffect(fear 1000ms) | onAttack@35%: applyEffect(slow 3000ms)
- **Descrição / Passiva:** Forma Etérea (20% esquiva física) e Grito Espectral com Medo (1s) ou Lentidão.
- **Skills:**
  - `skill1` **Grito Espectral**: fórmula `a.mat * 1.75 - b.mdf * 0.35` | CD `5000ms` | Alcance `165px` | Status: `fear` | VFX: `anim_StateDeath`

#### [Mini-Boss] Beann'shie (Mini-Boss) (`beannshie`)
- **Base:** Lv 87 | Escala: `0.44` | Spawns no mapa: `1` | Respawn: `130s` | Comportamento: `aggressive`
- **Atributos:** HP `35550` | ATK `520` | MATK `910` | DEF `215` | MDEF `265` | Vel. Mov `128` | CD Ataque `1250ms` | Alcance `120px` | Crit `5%` | Esquiva `0%` | EXP `15300` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 36%, DebuffRes 42%
- **Regras / Debuffs / Mecânicas:** onAttack@38%: applyEffect(silence 2000ms)
- **Descrição / Passiva:** MINI-BOSS: Passo Fantasma (1s invulnerável ao teleportar) e Lamento Cortante com Silêncio (2s).
- **Skills:**
  - `skill1` **Lamento Cortante**: fórmula `a.mat * 2.0 - b.mdf * 0.35` | CD `5800ms` | Alcance `150px` | Status: `silence` | VFX: `anim_Darkness4`

#### [Boss] Liche Ancião (Boss) (`liche_anciao`)
- **Base:** Lv 91 | Escala: `0.52` | Spawns no mapa: `1` | Respawn: `190s` | Comportamento: `aggressive`
- **Atributos:** HP `46100` | ATK `490` | MATK `1080` | DEF `185` | MDEF `280` | Vel. Mov `92` | CD Ataque `1400ms` | Alcance `200px` | Crit `5%` | Esquiva `0%` | EXP `31400` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 44%, DebuffRes 55%
- **Regras / Debuffs / Mecânicas:** onTimer@5000ms: necro_antiheal | onAttack@42%: applyEffect(curse 5000ms) | onAttack@38%: applyEffect(exhaustion 5000ms)
- **Descrição / Passiva:** BOSS: Aura Necrótica (-30% cura próxima), Lança de Almas (Maldição 5s) e Explosão do Abismo (Exaustão).
- **Skills:**
  - `skill1` **Lança de Almas**: fórmula `a.mat * 2.15 - b.mdf * 0.35` | CD `5500ms` | Alcance `230px` | Status: `curse` | VFX: `anim_Darkness5`
  - `skill2` **Explosão do Abismo**: fórmula `a.mat * 2.35 - b.mdf * 0.35` | CD `8000ms` | Alcance `210px` | Status: `exhaustion` | VFX: `anim_StateChaos`

### Mapa: Ruínas do Castelo de Zurbarrán (`ruinas_do_castelo_de_zurbarran`)
- **Cap./Expansão:** Cap. 3 (Toussaint) | **Faixa:** Lv 85–90 | **Resolução:** 1376x768 | **Spawns:** 6

#### [Normal] Barbegazi (`barbegazi`)
- **Base:** Lv 87 | Escala: `0.34` | Spawns no mapa: `4` | Respawn: `45s` | Comportamento: `aggressive`
- **Atributos:** HP `10650` | ATK `810` | MATK `490` | DEF `345` | MDEF `335` | Vel. Mov `104` | CD Ataque `1350ms` | Alcance `52px` | Crit `5%` | Esquiva `0%` | EXP `7090` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 30%, DebuffRes 38%
- **Regras / Debuffs / Mecânicas:** onAttack@40%: applyEffect(slow 3000ms)
- **Descrição / Passiva:** Defesa física e elemental altas; Emboscada Subterrânea com Lentidão glacial (3s).
- **Skills:**
  - `skill1` **Emboscada Glacial**: fórmula `a.atk * 1.65 - b.def * 0.35` | CD `5000ms` | Alcance `75px` | Status: `slow` | VFX: `anim_Ice2`

#### [Mini-Boss] Pryskirniks (Mini-Boss) (`pryskirniks`)
- **Base:** Lv 90 | Escala: `0.44` | Spawns no mapa: `1` | Respawn: `135s` | Comportamento: `aggressive`
- **Atributos:** HP `38800` | ATK `915` | MATK `540` | DEF `242` | MDEF `230` | Vel. Mov `126` | CD Ataque `1250ms` | Alcance `64px` | Crit `5%` | Esquiva `0%` | EXP `16950` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 38%, DebuffRes 44%
- **Regras / Debuffs / Mecânicas:** onAttack@42%: applyEffect(bleed 4500ms)
- **Descrição / Passiva:** MINI-BOSS: Corpo Volátil (explode ao morrer causando dano massivo + sangramento) e Salto Espinhoso 360°.
- **Skills:**
  - `skill1` **Salto Espinhoso**: fórmula `a.atk * 2.05 - b.def * 0.35` | CD `5800ms` | Alcance `165px` | Status: `bleed` | VFX: `anim_Earth5`

#### [Boss] Korrigan (Boss) (`korrigan`)
- **Base:** Lv 94 | Escala: `0.52` | Spawns no mapa: `1` | Respawn: `195s` | Comportamento: `aggressive`
- **Atributos:** HP `56500` | ATK `1055` | MATK `480` | DEF `295` | MDEF `230` | Vel. Mov `96` | CD Ataque `1500ms` | Alcance `76px` | Crit `5%` | Esquiva `0%` | EXP `35600` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 48%, DebuffRes 56%
- **Regras / Debuffs / Mecânicas:** onAttack@32%: applyEffect(stun 1500ms) | onAttack@35%: applyEffect(knockdown 1200ms) | onAttack@42%: applyEffect(def_down 5000ms)
- **Descrição / Passiva:** BOSS: Pele de Granito (escudo de absorção aos 75%, 50% e 25% HP), Aríete Brutal (stun 1.5s) e Fissura Sísmica (Queda + def_down).
- **Skills:**
  - `skill1` **Aríete Brutal**: fórmula `a.atk * 2.3 - b.def * 0.35` | CD `6500ms` | Alcance `185px` | Status: `stun` | VFX: `anim_SlashSpecial3`
  - `skill2` **Fissura Sísmica**: fórmula `a.atk * 2.15 - b.def * 0.35` | CD `8000ms` | Alcance `170px` | Status: `knockdown` | VFX: `anim_Earth5`

### Mapa: Caverna do Sonegado Ancião (`caverna_do_sonegado_anciao`)
- **Cap./Expansão:** Cap. 3 (Toussaint) | **Faixa:** Lv 90–95 | **Resolução:** 1376x768 | **Spawns:** 6

#### [Normal] Moola (`moola`)
- **Base:** Lv 91 | Escala: `0.34` | Spawns no mapa: `4` | Respawn: `45s` | Comportamento: `aggressive`
- **Atributos:** HP `11550` | ATK `915` | MATK `640` | DEF `300` | MDEF `295` | Vel. Mov `132` | CD Ataque `1050ms` | Alcance `56px` | Crit `5%` | Esquiva `0%` | EXP `8050` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 26%, DebuffRes 30%
- **Regras / Debuffs / Mecânicas:** onAttack@40%: applyEffect(bleed 4000ms) | onAttack@28%: applyEffect(slow 2500ms)
- **Descrição / Passiva:** Alta esquiva e crítico; Vulto Sombrio (invisibilidade 1.5s) e Sangramento (4s) + Lentidão.
- **Skills:**
  - `skill1` **Vulto Sombrio**: fórmula `a.atk * 1.7 - b.def * 0.35` | CD `4800ms` | Alcance `75px` | Status: `bleed` | VFX: `anim_Darkness4`

#### [Mini-Boss] Lâmia (Mini-Boss) (`lamia`)
- **Base:** Lv 94 | Escala: `0.44` | Spawns no mapa: `1` | Respawn: `140s` | Comportamento: `aggressive`
- **Atributos:** HP `42800` | ATK `720` | MATK `1020` | DEF `255` | MDEF `280` | Vel. Mov `126` | CD Ataque `1250ms` | Alcance `140px` | Crit `5%` | Esquiva `0%` | EXP `19150` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 42%, DebuffRes 48%
- **Regras / Debuffs / Mecânicas:** onTimer@7500ms: lifesteal_rng | onAttack@35%: applyEffect(silence 2000ms) | onAttack@35%: knockback
- **Descrição / Passiva:** MINI-BOSS: Voo Evasivo (recua após 5 golpes), Onda Sônica de Sangue (empurrão + Silêncio 2s) e roubo de vida.
- **Skills:**
  - `skill1` **Onda Sônica de Sangue**: fórmula `a.mat * 2.1 - b.mdf * 0.35` | CD `6000ms` | Alcance `165px` | Status: `silence` | VFX: `anim_StateDeath`

#### [Boss] Orianna (Boss) (`orianna`)
- **Base:** Lv 97 | Escala: `0.52` | Spawns no mapa: `1` | Respawn: `200s` | Comportamento: `aggressive`
- **Atributos:** HP `57200` | ATK `1080` | MATK `1060` | DEF `255` | MDEF `265` | Vel. Mov `142` | CD Ataque `1000ms` | Alcance `95px` | Crit `5%` | Esquiva `0%` | EXP `39800` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 46%, DebuffRes 55%
- **Regras / Debuffs / Mecânicas:** onTimer@6500ms: lifesteal_rng | onAttack@45%: applyEffect(bleed 4000ms) | onAttack@40%: applyEffect(antiheal 4000ms)
- **Descrição / Passiva:** BOSS: Vampira Superior (aos 20% HP ativa Névoa Rubra: 2s imune + +30% ATK), Dança das Sombras (bleed+antiheal 4s) e Grito Carmesim (dreno).
- **Skills:**
  - `skill1` **Dança das Sombras**: fórmula `a.atk * 2.25 + a.mat * 0.45 - b.def * 0.35` | CD `5500ms` | Alcance `175px` | Status: `antiheal` | VFX: `anim_SlashSpecial3`
  - `skill2` **Grito Carmesim**: fórmula `a.mat * 2.35 - b.mdf * 0.35` | CD `7500ms` | Alcance `205px` | Status: `bleed` | VFX: `anim_StateDeath`

### Mapa: Terra das Mil Fábulas (`terra_das_mil_fabulas`)
- **Cap./Expansão:** Cap. 3 (Toussaint) | **Faixa:** Lv 90–95 | **Resolução:** 1376x768 | **Spawns:** 6

#### [Normal] Lobo Mau (`lobo_mau`)
- **Base:** Lv 93 | Escala: `0.34` | Spawns no mapa: `4` | Respawn: `45s` | Comportamento: `aggressive`
- **Atributos:** HP `12130` | ATK `960` | MATK `420` | DEF `310` | MDEF `295` | Vel. Mov `136` | CD Ataque `1050ms` | Alcance `56px` | Crit `5%` | Esquiva `0%` | EXP `8530` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 26%, DebuffRes 30%
- **Regras / Debuffs / Mecânicas:** onAttack@42%: applyEffect(bleed 4000ms) | onAttack@32%: applyEffect(deep_bleed 4000ms)
- **Descrição / Passiva:** Caçador Implacável (+20% velocidade contra alvos <50% HP) com Sangramento (4s) e Ferida Profunda.
- **Skills:**
  - `skill1` **Mordida Dilacerante**: fórmula `a.atk * 1.75 - b.def * 0.35` | CD `4800ms` | Alcance `70px` | Status: `deep_bleed` | VFX: `anim_ClawSpecial2`

#### [Mini-Boss] Cachinhos Dourados (Mini-Boss) (`fantasma_da_cinderela`)
- **Base:** Lv 95 | Escala: `0.44` | Spawns no mapa: `1` | Respawn: `140s` | Comportamento: `aggressive`
- **Atributos:** HP `44750` | ATK `680` | MATK `1050` | DEF `255` | MDEF `295` | Vel. Mov `128` | CD Ataque `1250ms` | Alcance `175px` | Crit `5%` | Esquiva `0%` | EXP `19700` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 42%, DebuffRes 48%
- **Regras / Debuffs / Mecânicas:** onTimer@100%: summon | onAttack@42%: applyEffect(bleed 4000ms) | onAttack@40%: applyEffect(slow 3000ms)
- **Descrição / Passiva:** MINI-BOSS: Meia-Noite (clones ilusórios a cada 12s) e Chuva de Cacos de Cristal (Sangramento + Lentidão 3s).
- **Skills:**
  - `skill1` **Chuva de Cacos de Cristal**: fórmula `a.mat * 2.15 - b.mdf * 0.35` | CD `5800ms` | Alcance `190px` | Status: `bleed` | VFX: `anim_Ice4`

#### [Boss] Bruxa Má (Boss) (`bruxa_ma`)
- **Base:** Lv 98 | Escala: `0.52` | Spawns no mapa: `1` | Respawn: `210s` | Comportamento: `aggressive`
- **Atributos:** HP `59050` | ATK `620` | MATK `1240` | DEF `225` | MDEF `295` | Vel. Mov `132` | CD Ataque `1250ms` | Alcance `200px` | Crit `5%` | Esquiva `0%` | EXP `41200` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 48%, DebuffRes 58%
- **Regras / Debuffs / Mecânicas:** onAttack@48%: applyEffect(burn 5000ms) | onAttack@40%: applyEffect(curse 5000ms) | onAttack@42%: applyEffect(poison 5000ms)
- **Descrição / Passiva:** BOSS FINAL TOUSSAINT: Voo da Vassoura (alterna voo imune a slow com +35% esquiva), Rasante de Fogo (burn 5s + empurrão) e Caldeirão Amaldiçoado (curse + poison).
- **Skills:**
  - `skill1` **Rasante de Fogo**: fórmula `a.mat * 2.3 - b.mdf * 0.35` | CD `5800ms` | Alcance `210px` | Status: `burn` | VFX: `anim_Fire4`
  - `skill2` **Caldeirão Amaldiçoado**: fórmula `a.mat * 2.45 - b.mdf * 0.35` | CD `7800ms` | Alcance `220px` | Status: `curse` | VFX: `anim_StatePoison`

### Mapa: Tesham Mutna (`tesham_mutna`)
- **Cap./Expansão:** Cap. 3 (Toussaint) | **Faixa:** Lv 90–95 | **Resolução:** 1376x768 | **Spawns:** 6

#### [Normal] Plumard (`plumard`)
- **Base:** Lv 89 | Escala: `0.34` | Spawns no mapa: `4` | Respawn: `45s` | Comportamento: `aggressive`
- **Atributos:** HP `10970` | ATK `885` | MATK `520` | DEF `298` | MDEF `280` | Vel. Mov `124` | CD Ataque `950ms` | Alcance `54px` | Crit `5%` | Esquiva `0%` | EXP `7570` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 25%, DebuffRes 28%
- **Regras / Debuffs / Mecânicas:** onAttack@42%: applyEffect(bleed 3000ms) | onTimer@6000ms: lifesteal_rng
- **Descrição / Passiva:** Velocidade de ataque alta, Sangramento (3s) e Sede Menor (cura 10% do dano em alvos sangrando).
- **Skills:**
  - `skill1` **Garras Sanguinárias**: fórmula `a.atk * 1.65 - b.def * 0.4` | CD `4500ms` | Alcance `65px` | Status: `bleed` | VFX: `anim_ClawSpecial2`

#### [Mini-Boss] Garkain (Mini-Boss) (`garkain`)
- **Base:** Lv 92 | Escala: `0.44` | Spawns no mapa: `1` | Respawn: `135s` | Comportamento: `aggressive`
- **Atributos:** HP `41300` | ATK `965` | MATK `620` | DEF `255` | MDEF `245` | Vel. Mov `118` | CD Ataque `1250ms` | Alcance `64px` | Crit `5%` | Esquiva `0%` | EXP `18050` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 40%, DebuffRes 46%, -50% DoT Sangr/Veneno
- **Regras / Debuffs / Mecânicas:** onAttack@34%: applyEffect(stun 1500ms) | onAttack@40%: applyEffect(disorientation 3500ms)
- **Descrição / Passiva:** MINI-BOSS: Pele Vampírica (-50% dano de Sangramento/Veneno) e Grito Atordoante (stun 1.5s + Desorientação).
- **Skills:**
  - `skill1` **Grito Atordoante**: fórmula `a.atk * 2.05 - b.def * 0.35` | CD `6000ms` | Alcance `135px` | Status: `stun` | VFX: `anim_StateChaos`

#### [Boss] Protofleder (Boss) (`protofleder`)
- **Base:** Lv 96 | Escala: `0.52` | Spawns no mapa: `1` | Respawn: `200s` | Comportamento: `aggressive`
- **Atributos:** HP `52800` | ATK `1160` | MATK `740` | DEF `220` | MDEF `215` | Vel. Mov `140` | CD Ataque `950ms` | Alcance `72px` | Crit `5%` | Esquiva `0%` | EXP `38400` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 44%, DebuffRes 52%
- **Regras / Debuffs / Mecânicas:** onTimer@6500ms: lifesteal_rng | onAttack@50%: applyEffect(deep_bleed 5000ms) | onAttack@30%: applyEffect(stun 1000ms)
- **Descrição / Passiva:** BOSS: Frenesi de Sangue (cura e acelera ao atacar alvos sangrando), Corte Relâmpago (2 dashes + deep_bleed 5s) e Salto Predatório (stun 1s + dreno).
- **Skills:**
  - `skill1` **Corte Relâmpago**: fórmula `a.atk * 2.25 - b.def * 0.35` | CD `5200ms` | Alcance `180px` | Status: `deep_bleed` | VFX: `anim_SlashSpecial3`
  - `skill2` **Salto Predatório**: fórmula `a.atk * 2.35 - b.def * 0.35` | CD `7200ms` | Alcance `200px` | Status: `stun` | VFX: `anim_ClawSpecial2`

### Mapa: Altar Submerso de Skellige (`altar_submerso_de_skellige`)
- **Cap./Expansão:** Cap. 4 (Skellige) | **Faixa:** Lv 95–99 | **Resolução:** 1376x768 | **Spawns:** 5

#### [Normal] Guerreiro Vodyanoi (`guerreiro_vodyanoi`)
- **Base:** Lv 97 | Escala: `0.34` | Spawns no mapa: `3` | Respawn: `40s` | Comportamento: `aggressive`
- **Atributos:** HP `13290` | ATK `1032` | MATK `520` | DEF `322` | MDEF `300` | Vel. Mov `128` | CD Ataque `1100ms` | Alcance `62px` | Crit `5%` | Esquiva `0%` | EXP `9490` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 10%, DebuffRes 30%
- **Regras / Debuffs / Mecânicas:** onAttack@35%: applyEffect(bleed 3000ms) + applyEffect(slow 3000ms)
- **Descrição / Passiva:** Alta resistência a controle; chance de Sangramento e Lentidão (3s); sustenta o escudo de Dagon enquanto vivo na arena.
- **Skills:**
  - `skill1` **Lança Abissal**: fórmula `a.atk * 1.55` | CD `4600ms` | Alcance `75px` | Status: `bleed` | VFX: `pvfx:melee/quickdraw-slash`

#### [Mini-Boss] Kraken (Mini-Boss) (`kraken`)
- **Base:** Lv 99 | Escala: `0.44` | Spawns no mapa: `1` | Respawn: `150s` | Comportamento: `stationary`
- **Atributos:** HP `51500` | ATK `1154` | MATK `880` | DEF `281` | MDEF `270` | Vel. Mov `0` | CD Ataque `1350ms` | Alcance `380px` | Crit `5%` | Esquiva `0%` | EXP `21900` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 15%, DebuffRes 30%, -30% Físico, slowImmune, knockbackImmune
- **Regras / Debuffs / Mecânicas:** onTimer@5400ms: applyEffect(stun 1500ms)
- **Descrição / Passiva:** MINI-BOSS: Imóvel na água, ataca à distância na arena inteira; imune a Empurrão/Queda/Lentidão, -30% dano físico; Chicote de Tentáculos (Atordoamento 1.5s).
- **Skills:**
  - `skill1` **Chicote de Tentáculos**: fórmula `a.atk * 2.00` | CD `5200ms` | Alcance `380px` | Status: `stun` | VFX: `pvfx:impacts/ground-slam`

#### [Boss] Dagon (Boss) (`dagon`)
- **Base:** Lv 101 | Escala: `0.52` | Spawns no mapa: `1` | Respawn: `240s` | Comportamento: `aggressive`
- **Atributos:** HP `72000` | ATK `1309` | MATK `1350` | DEF `275` | MDEF `285` | Vel. Mov `118` | CD Ataque `1200ms` | Alcance `110px` | Crit `5%` | Esquiva `0%` | EXP `45400` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 20%, DebuffRes 100%, ccImmune
- **Regras / Debuffs / Mecânicas:** onAggro: summon | onTimer@5400ms: applyEffectArea(armor_break 5000ms) + applyEffectArea(poison 5000ms) | onTimer@6800ms: knockback + applyEffectArea(antiheal 5000ms)
- **Descrição / Passiva:** BOSS FINAL: Imune a todo controle de grupo; Culto das Profundezas (90% redução de dano enquanto houver Guerreiros Vodyanoi vivos; invoca 3 adoradores aos 70%/40%/10% HP; ao quebrar o escudo sofre +15% dano); Erupção Abissal (Corrosão/Quebra de Armadura 5s) e Maré do Abismo (Empurrão + Corta-Cura 5s).
- **Skills:**
  - `skill1` **Erupção Abissal**: fórmula `a.matk * 1.95` | CD `5200ms` | Alcance `240px` | Status: `armor_break` | VFX: `pvfx:status/poison-cloud`
  - `skill2` **Maré do Abismo**: fórmula `a.matk * 2.05` | CD `6400ms` | Alcance `280px` | Status: `antiheal` | VFX: `pvfx:wind/wind-slash-wave`

### Mapa: Costa de Ard Skellig (`costa_de_ard_skellig`)
- **Cap./Expansão:** Cap. 4 (Skellige) | **Faixa:** Lv 95–99 | **Resolução:** 1376x768 | **Spawns:** 6

#### [Normal] Sereia (`sereia`)
- **Base:** Lv 94 | Escala: `0.34` | Spawns no mapa: `4` | Respawn: `40s` | Comportamento: `aggressive`
- **Atributos:** HP `12420` | ATK `978` | MATK `540` | DEF `313` | MDEF `295` | Vel. Mov `146` | CD Ataque `1050ms` | Alcance `56px` | Crit `5%` | Esquiva `0%` | EXP `8770` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** Nenhuma
- **Regras / Debuffs / Mecânicas:** onAttack@35%: applyEffect(bleed 3000ms)
- **Descrição / Passiva:** Velocidade de movimento alta e chance de Sangramento Leve (3s).
- **Skills:**
  - `skill1` **Investida Aquática**: fórmula `a.atk * 1.45` | CD `4500ms` | Alcance `70px` | Status: `bleed` | VFX: `pvfx:melee/quickdraw-slash`

#### [Mini-Boss] Abaya (Mini-Boss) (`abaya`)
- **Base:** Lv 97 | Escala: `0.44` | Spawns no mapa: `1` | Respawn: `135s` | Comportamento: `aggressive`
- **Atributos:** HP `47050` | ATK `780` | MATK `1102` | DEF `273` | MDEF `295` | Vel. Mov `116` | CD Ataque `1300ms` | Alcance `64px` | Crit `5%` | Esquiva `0%` | EXP `20800` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 5%, DebuffRes 10%, -40% DoT Sangr/Veneno
- **Regras / Debuffs / Mecânicas:** onTimer@5500ms: applyEffect(blind 2500ms) + applyEffect(slow 3000ms)
- **Descrição / Passiva:** MINI-BOSS: -40% dano de Sangramento; Fuga na Lama (invisível 1.5s aos 50% HP e reaparece atrás do alvo); Jato de Lama (Cegueira 2.5s + Lentidão).
- **Skills:**
  - `skill1` **Jato de Lama**: fórmula `a.matk * 1.85` | CD `5200ms` | Alcance `220px` | Status: `blind` | VFX: `pvfx:status/poison-cloud`

#### [Boss] Ekhnidea (Boss) (`ekhnidea`)
- **Base:** Lv 99 | Escala: `0.52` | Spawns no mapa: `1` | Respawn: `200s` | Comportamento: `aggressive`
- **Atributos:** HP `60900` | ATK `1263` | MATK `820` | DEF `260` | MDEF `250` | Vel. Mov `144` | CD Ataque `1100ms` | Alcance `72px` | Crit `5%` | Esquiva `0%` | EXP `42600` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 10%, DebuffRes 25%, -25% À Distância
- **Regras / Debuffs / Mecânicas:** onAttack@45%: applyEffect(bleed 4000ms) | onTimer@6500ms: knockback + applyEffect(disorientation 1500ms)
- **Descrição / Passiva:** BOSS: Alta mobilidade, resistente a Lentidão; Predadora Costeira (-25% dano à distância); Investida Rasante (Sangramento 4s) e Grito das Ondas (Empurrão + Desorientação 1.5s).
- **Skills:**
  - `skill1` **Investida Rasante**: fórmula `a.atk * 1.95` | CD `4200ms` | Alcance `220px` | Status: `bleed` | VFX: `pvfx:melee/quickdraw-slash`
  - `skill2` **Grito das Ondas**: fórmula `a.matk * 1.85` | CD `5800ms` | Alcance `170px` | Status: `disorientation` | VFX: `pvfx:wind/wind-slash-wave`

### Mapa: Floresta de Fayrlund (`floresta_de_fayrlund`)
- **Cap./Expansão:** Cap. 4 (Skellige) | **Faixa:** Lv 95–99 | **Resolução:** 1376x768 | **Spawns:** 6

#### [Normal] Ulfhedinn (`ulfhedinn`)
- **Base:** Lv 95 | Escala: `0.34` | Spawns no mapa: `4` | Respawn: `40s` | Comportamento: `aggressive`
- **Atributos:** HP `12710` | ATK `1030` | MATK `420` | DEF `316` | MDEF `280` | Vel. Mov `132` | CD Ataque `1100ms` | Alcance `56px` | Crit `5%` | Esquiva `0%` | EXP `9010` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** Nenhuma
- **Regras / Debuffs / Mecânicas:** onAttack@35%: applyEffect(antiheal 4000ms) | onTimer@6000ms: lifesteal_rng
- **Descrição / Passiva:** Ataque físico alto, roubo de vida leve e chance de Ferida Profunda (-25% cura por 4s).
- **Skills:**
  - `skill1` **Mordida Feroz**: fórmula `a.atk * 1.55` | CD `4800ms` | Alcance `65px` | Status: `antiheal` | VFX: `pvfx:shadow/blood-slash`

#### [Mini-Boss] Berserker (Mini-Boss) (`berserker`)
- **Base:** Lv 98 | Escala: `0.44` | Spawns no mapa: `1` | Respawn: `135s` | Comportamento: `aggressive`
- **Atributos:** HP `48200` | ATK `1128` | MATK `480` | DEF `277` | MDEF `245` | Vel. Mov `128` | CD Ataque `1050ms` | Alcance `66px` | Crit `5%` | Esquiva `0%` | EXP `21350` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 10%, DebuffRes 25%, fearImmune
- **Regras / Debuffs / Mecânicas:** onAttack@45%: applyEffect(deep_bleed 4500ms)
- **Descrição / Passiva:** MINI-BOSS: Imune a Medo, -50% duração de Atordoamento; Fúria Sanguinária (até +35% vel. ataque com HP baixo); Frenesi de Garras (3 cortes + Sangramento Forte).
- **Skills:**
  - `skill1` **Frenesi de Garras**: fórmula `a.atk * 1.95` | CD `4800ms` | Alcance `120px` | Status: `deep_bleed` | VFX: `pvfx:shadow/blood-slash`

#### [Boss] Kernun (Boss) (`kernun`)
- **Base:** Lv 99 | Escala: `0.52` | Spawns no mapa: `1` | Respawn: `200s` | Comportamento: `aggressive`
- **Atributos:** HP `65000` | ATK `1200` | MATK `1263` | DEF `340` | MDEF `260` | Vel. Mov `86` | CD Ataque `1400ms` | Alcance `78px` | Crit `5%` | Esquiva `0%` | EXP `42600` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 15%, DebuffRes 20%, -35% Físico, +35% Vuln. Fogo
- **Regras / Debuffs / Mecânicas:** onTimer@5500ms: applyEffect(root 2000ms) + applyEffect(bleed 3500ms) | onTimer@6800ms: applyEffect(blind 2000ms) + applyEffect(antiheal 4000ms)
- **Descrição / Passiva:** BOSS: -35% dano físico, lento, vulnerável a Fogo; Senhor da Mata (aos 75%/50%/25% HP teleporta e invoca 2 Ulfhedinn); Raízes do Relíquia (Enraizamento 2s + Sangramento) e Revoada de Corvos (Cegueira 2s + Corta-Cura 4s).
- **Skills:**
  - `skill1` **Raízes do Relíquia**: fórmula `a.matk * 1.85` | CD `5200ms` | Alcance `210px` | Status: `root` | VFX: `pvfx:earth/stone-spikes`
  - `skill2` **Revoada de Corvos**: fórmula `a.matk * 1.95` | CD `6200ms` | Alcance `250px` | Status: `blind` | VFX: `pvfx:custom/crow-swarm`

### Mapa: Ilha de Eldberg (`ilha_de_eldberg`)
- **Cap./Expansão:** Cap. 4 (Skellige) | **Faixa:** Lv 95–99 | **Resolução:** 1376x768 | **Spawns:** 6

#### [Normal] Warg (`warg`)
- **Base:** Lv 96 | Escala: `0.34` | Spawns no mapa: `4` | Respawn: `40s` | Comportamento: `aggressive`
- **Atributos:** HP `13000` | ATK `1014` | MATK `420` | DEF `310` | MDEF `280` | Vel. Mov `142` | CD Ataque `900ms` | Alcance `56px` | Crit `26%` | Esquiva `0%` | EXP `9250` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** Nenhuma
- **Regras / Debuffs / Mecânicas:** onAttack@38%: applyEffect(bleed 4000ms)
- **Descrição / Passiva:** Velocidade de ataque e crítico altos, chance de Sangramento (4s).
- **Skills:**
  - `skill1` **Mordida Rápida**: fórmula `a.atk * 1.50` | CD `4200ms` | Alcance `65px` | Status: `bleed` | VFX: `pvfx:shadow/blood-slash`

#### [Mini-Boss] Penitente (Mini-Boss) (`penitente`)
- **Base:** Lv 99 | Escala: `0.44` | Spawns no mapa: `1` | Respawn: `135s` | Comportamento: `aggressive`
- **Atributos:** HP `49350` | ATK `880` | MATK `1154` | DEF `281` | MDEF `295` | Vel. Mov `126` | CD Ataque `1200ms` | Alcance `72px` | Crit `5%` | Esquiva `0%` | EXP `21900` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 10%, DebuffRes 20%, -40% Físico, poisonImmune, bleedImmune
- **Regras / Debuffs / Mecânicas:** onTimer@5600ms: pull + applyEffect(antiheal 4000ms)
- **Descrição / Passiva:** MINI-BOSS: -40% dano físico, imune a Veneno e Sangramento; Chicote Espectral (puxa o jogador e aplica Corta-Cura 4s).
- **Skills:**
  - `skill1` **Chicote Espectral**: fórmula `a.matk * 1.95` | CD `5400ms` | Alcance `210px` | Status: `antiheal` | VFX: `pvfx:shadow/shadow-bolt`

#### [Boss] Chernobog (Boss) (`chernobog`)
- **Base:** Lv 100 | Escala: `0.52` | Spawns no mapa: `1` | Respawn: `200s` | Comportamento: `aggressive`
- **Atributos:** HP `62750` | ATK `1340` | MATK `980` | DEF `265` | MDEF `265` | Vel. Mov `148` | CD Ataque `980ms` | Alcance `74px` | Crit `5%` | Esquiva `0%` | EXP `44000` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 15%, DebuffRes 60%, poisonImmune, burnImmune
- **Regras / Debuffs / Mecânicas:** onAttack@45%: applyEffect(deep_bleed 5000ms) + applyEffect(antiheal 5000ms) + stack_atk | onTimer@6200ms: applyEffectArea(vulnerability 5000ms) + stack_atk
- **Descrição / Passiva:** BOSS: Velocidade muito alta, imune a Queimadura e Veneno, -60% duração de CC; Marca do Abate (+10% dano acumulado até 30%); Rasgo Sombrio (Sangramento Profundo + Corta-Cura 5s) e Explosão de Maldição (+25% dano recebido 5s).
- **Skills:**
  - `skill1` **Rasgo Sombrio**: fórmula `a.atk * 2.05` | CD `4600ms` | Alcance `220px` | Status: `deep_bleed` | VFX: `pvfx:shadow/blood-slash`
  - `skill2` **Explosão de Maldição**: fórmula `a.matk * 1.95` | CD `6000ms` | Alcance `210px` | Status: `vulnerability` | VFX: `pvfx:arcane/rune-trap`

### Mapa: Jardim de Freya (`jardim_de_freya`)
- **Cap./Expansão:** Cap. 4 (Skellige) | **Faixa:** Lv 95–99 | **Resolução:** 1376x768 | **Spawns:** 6

#### [Normal] Rusalka (`rusalka`)
- **Base:** Lv 95 | Escala: `0.34` | Spawns no mapa: `4` | Respawn: `40s` | Comportamento: `aggressive`
- **Atributos:** HP `12710` | ATK `760` | MATK `996` | DEF `295` | MDEF `325` | Vel. Mov `126` | CD Ataque `1250ms` | Alcance `135px` | Crit `5%` | Esquiva `0%` | EXP `9010` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** Nenhuma
- **Regras / Debuffs / Mecânicas:** onAttack@38%: applyEffect(slow 3000ms)
- **Descrição / Passiva:** Suporte / Ataque Sombrio; chance de Lentidão (3s); Tributo Amaldiçoado (cura Morkvarg em 2% HP/s enquanto viva na arena).
- **Skills:**
  - `skill1` **Tributo Sombrio**: fórmula `a.matk * 1.45` | CD `4800ms` | Alcance `160px` | Status: `slow` | VFX: `pvfx:shadow/shadow-bolt`

#### [Mini-Boss] Sylvano (Mini-Boss) (`sylvano`)
- **Base:** Lv 98 | Escala: `0.44` | Spawns no mapa: `1` | Respawn: `135s` | Comportamento: `aggressive`
- **Atributos:** HP `48200` | ATK `1128` | MATK `620` | DEF `295` | MDEF `260` | Vel. Mov `114` | CD Ataque `1300ms` | Alcance `68px` | Crit `5%` | Esquiva `0%` | EXP `21350` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 10%, DebuffRes 25%, rootImmune
- **Regras / Debuffs / Mecânicas:** onTimer@5800ms: applyEffect(stun 1500ms)
- **Descrição / Passiva:** MINI-BOSS: Imune a Enraizamento; Pele Grossa (bloqueia 1 a cada 5 golpes); Cabeçada Brutal (Atordoamento 1.5s).
- **Skills:**
  - `skill1` **Cabeçada Brutal**: fórmula `a.atk * 1.95` | CD `5500ms` | Alcance `140px` | Status: `stun` | VFX: `pvfx:impacts/ground-slam`

#### [Boss] Morkvarg (Boss) (`morkvarg`)
- **Base:** Lv 100 | Escala: `0.52` | Spawns no mapa: `1` | Respawn: `200s` | Comportamento: `aggressive`
- **Atributos:** HP `62750` | ATK `1350` | MATK `680` | DEF `265` | MDEF `280` | Vel. Mov `144` | CD Ataque `1000ms` | Alcance `74px` | Crit `5%` | Esquiva `0%` | EXP `44000` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 10%, DebuffRes 15%, -25% Mágico
- **Regras / Debuffs / Mecânicas:** onAttack@45%: applyEffect(deep_bleed 5000ms) + lifesteal_rng | onTimer@7500ms: applyEffectArea(fear 1000ms) + applyEffectArea(armor_break 5000ms) | onTimer@20000ms: summon
- **Descrição / Passiva:** BOSS: -25% dano mágico/sinais; Fome Incurável (regen constante cortada pela metade por Corta-Cura/Veneno + Rusalkas a cada 20s); Estraçalhar (Sangramento Pesado 5s + dreno) e Uivo da Maldição (Medo 1s + Quebra de Defesa 5s).
- **Skills:**
  - `skill1` **Estraçalhar**: fórmula `a.atk * 1.95` | CD `4500ms` | Alcance `170px` | Status: `deep_bleed` | VFX: `pvfx:shadow/blood-slash`
  - `skill2` **Uivo da Maldição**: fórmula `a.atk * 1.75` | CD `7000ms` | Alcance `210px` | Status: `fear` | VFX: `pvfx:telegraphs/boss-roar-wave`

### Mapa: Montanha Careca — Ilha Sagrada (`montanha_careca_ilha_sagrada`)
- **Cap./Expansão:** Cap. 4 (Skellige) | **Faixa:** Lv 95–99 | **Resolução:** 1376x768 | **Spawns:** 7

#### [Normal] Fugas (`fugas`)
- **Base:** Lv 97 | Escala: `0.34` | Spawns no mapa: `4` | Respawn: `40s` | Comportamento: `aggressive`
- **Atributos:** HP `14500` | ATK `1120` | MATK `480` | DEF `335` | MDEF `295` | Vel. Mov `118` | CD Ataque `1250ms` | Alcance `64px` | Crit `5%` | Esquiva `0%` | EXP `9490` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 5%, DebuffRes 10%
- **Regras / Debuffs / Mecânicas:** onAttack@35%: knockback + applyEffect(armor_break 4000ms)
- **Descrição / Passiva:** Ataque físico pesado e HP alto; chance de Empurrão e Quebra de Armadura (4s).
- **Skills:**
  - `skill1` **Esmagamento Brutal**: fórmula `a.atk * 1.60` | CD `4800ms` | Alcance `70px` | Status: `armor_break` | VFX: `pvfx:melee/shield-bash`

#### [Boss] Sibilante — Moira (Boss) (`sibilante`)
- **Base:** Lv 101 | Escala: `0.52` | Spawns no mapa: `1` | Respawn: `220s` | Comportamento: `aggressive`
- **Atributos:** HP `64600` | ATK `1180` | MATK `1309` | DEF `255` | MDEF `280` | Vel. Mov `138` | CD Ataque `1100ms` | Alcance `180px` | Crit `5%` | Esquiva `25%` | EXP `45400` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 15%, DebuffRes 20%, -25% À Distância
- **Regras / Debuffs / Mecânicas:** onTimer@5200ms: applyEffect(blind 2000ms) | onAttack@40%: applyEffect(bleed 4000ms)
- **Descrição / Passiva:** BOSS TRIPLO (1/3): Alta esquiva (25%), -25% dano à distância; Ouvidos da Floresta; Nuvem de Corvos (Cegueira 2s) e Passo Sombrio (Sangramento 4s).
- **Skills:**
  - `skill1` **Nuvem de Corvos**: fórmula `a.matk * 1.90` | CD `5000ms` | Alcance `230px` | Status: `blind` | VFX: `pvfx:custom/crow-swarm`
  - `skill2` **Passo Sombrio**: fórmula `a.atk * 1.95` | CD `6200ms` | Alcance `200px` | Status: `bleed` | VFX: `pvfx:arcane/blink-out`

#### [Boss] Tecelã — Moira (Boss) (`tecela`)
- **Base:** Lv 101 | Escala: `0.52` | Spawns no mapa: `1` | Respawn: `220s` | Comportamento: `aggressive`
- **Atributos:** HP `64600` | ATK `980` | MATK `1350` | DEF `265` | MDEF `320` | Vel. Mov `122` | CD Ataque `1200ms` | Alcance `195px` | Crit `5%` | Esquiva `0%` | EXP `45400` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 15%, DebuffRes 25%, -40% Mágico
- **Regras / Debuffs / Mecânicas:** onTimer@5500ms: applyEffectArea(root 2000ms) + applyEffectArea(antiheal 4000ms) | onTimer@6600ms: applyEffectArea(silence 2000ms) + applyEffectArea(vulnerability 5000ms)
- **Descrição / Passiva:** BOSS TRIPLO (2/3): -40% dano mágico/sinais; Teia de Sangue (Enraizamento 2s + Corta-Cura 4s) e Selo da Ruína (Silêncio 2s + Maldição).
- **Skills:**
  - `skill1` **Teia de Sangue**: fórmula `a.matk * 1.85` | CD `5400ms` | Alcance `220px` | Status: `root` | VFX: `pvfx:arcane/rune-trap`
  - `skill2` **Selo da Ruína**: fórmula `a.matk * 1.95` | CD `6400ms` | Alcance `210px` | Status: `silence` | VFX: `pvfx:shadow/shadow-bolt`

#### [Boss] Alquimista — Moira (Boss) (`alquimista`)
- **Base:** Lv 101 | Escala: `0.52` | Spawns no mapa: `1` | Respawn: `220s` | Comportamento: `aggressive`
- **Atributos:** HP `68000` | ATK `1309` | MATK `1120` | DEF `315` | MDEF `270` | Vel. Mov `114` | CD Ataque `1300ms` | Alcance `76px` | Crit `5%` | Esquiva `0%` | EXP `45400` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 15%, DebuffRes 25%, -35% Físico, poisonImmune, bleedImmune
- **Regras / Debuffs / Mecânicas:** onTimer@8000ms: heal_sisters | onTimer@5800ms: applyEffectArea(poison 6000ms) + applyEffectArea(slow 4000ms) | onTimer@6200ms: applyEffect(stun 1500ms) + applyEffect(armor_break 5000ms)
- **Descrição / Passiva:** BOSS TRIPLO (3/3): -35% dano físico, imune a Veneno e Sangramento; Caldeirão de Carne (cura as irmãs a cada 8s); Poça de Caldo Podre (Veneno + Lentidão) e Esmagamento do Cutelo (Stun 1.5s + Quebra de Armadura 5s).
- **Skills:**
  - `skill1` **Poça de Caldo Podre**: fórmula `a.matk * 1.85` | CD `5600ms` | Alcance `200px` | Status: `poison` | VFX: `pvfx:status/poison-cloud`
  - `skill2` **Esmagamento do Cutelo**: fórmula `a.atk * 2.05` | CD `6000ms` | Alcance `150px` | Status: `stun` | VFX: `pvfx:impacts/ground-slam`

### Mapa: Montanhas de An Skellig (`montanhas_de_an_skellig`)
- **Cap./Expansão:** Cap. 4 (Skellige) | **Faixa:** Lv 95–99 | **Resolução:** 1376x768 | **Spawns:** 6

#### [Normal] Knocker (`knocker`)
- **Base:** Lv 95 | Escala: `0.34` | Spawns no mapa: `4` | Respawn: `40s` | Comportamento: `aggressive`
- **Atributos:** HP `12710` | ATK `996` | MATK `420` | DEF `360` | MDEF `280` | Vel. Mov `118` | CD Ataque `1200ms` | Alcance `58px` | Crit `5%` | Esquiva `0%` | EXP `9010` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 5%
- **Regras / Debuffs / Mecânicas:** onAttack@35%: applyEffect(armor_break 4000ms)
- **Descrição / Passiva:** Defesa física alta e chance de Quebra de Armadura (4s).
- **Skills:**
  - `skill1` **Golpe de Picareta**: fórmula `a.atk * 1.50` | CD `4800ms` | Alcance `65px` | Status: `armor_break` | VFX: `pvfx:melee/shield-bash`

#### [Mini-Boss] Ciclope (Mini-Boss) (`ciclope`)
- **Base:** Lv 98 | Escala: `0.44` | Spawns no mapa: `1` | Respawn: `135s` | Comportamento: `aggressive`
- **Atributos:** HP `48200` | ATK `1150` | MATK `420` | DEF `290` | MDEF `235` | Vel. Mov `102` | CD Ataque `1450ms` | Alcance `76px` | Crit `5%` | Esquiva `0%` | EXP `21350` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 10%, DebuffRes 15%, -30% Projétil
- **Regras / Debuffs / Mecânicas:** onAttack@30%: knockback | onTimer@6000ms: applyEffectArea(knockdown 1500ms)
- **Descrição / Passiva:** MINI-BOSS: -30% dano perfurante/projétil; Força Bruta (chance de Empurrão); Terremoto das Rochas (3 círculos de impacto com Queda 1.5s).
- **Skills:**
  - `skill1` **Terremoto das Rochas**: fórmula `a.atk * 2.00` | CD `5800ms` | Alcance `190px` | Status: `knockdown` | VFX: `pvfx:impacts/ground-slam`

#### [Boss] Morvudd (Boss) (`morvudd`)
- **Base:** Lv 100 | Escala: `0.52` | Spawns no mapa: `1` | Respawn: `200s` | Comportamento: `aggressive`
- **Atributos:** HP `68000` | ATK `1286` | MATK `980` | DEF `310` | MDEF `255` | Vel. Mov `118` | CD Ataque `1250ms` | Alcance `76px` | Crit `5%` | Esquiva `0%` | EXP `44000` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 15%, DebuffRes 20%, -30% Físico
- **Regras / Debuffs / Mecânicas:** onTimer@5500ms: applyEffect(stun 1500ms) + applyEffect(bleed 3500ms) | onTimer@6500ms: applyEffectArea(confusion 1500ms)
- **Descrição / Passiva:** BOSS: HP muito alto, -30% dano físico; Terceiro Olho (aos 70% e 35% HP escurece a tela por 6s via Hipnose e reposiciona); Investida do Demônio (Atordoamento 1.5s + Sangramento) e Onda Hipnótica (Confusão 1.5s ou Lentidão 3s).
- **Skills:**
  - `skill1` **Investida do Demônio**: fórmula `a.atk * 2.05` | CD `5200ms` | Alcance `240px` | Status: `stun` | VFX: `pvfx:impacts/ground-slam`
  - `skill2` **Onda Hipnótica**: fórmula `a.matk * 1.85` | CD `6200ms` | Alcance `210px` | Status: `confusion` | VFX: `pvfx:status/charm-hearts`

### Mapa: Penhascos de Spikeroog (`penhascos_de_spikeroog`)
- **Cap./Expansão:** Cap. 4 (Skellige) | **Faixa:** Lv 95–99 | **Resolução:** 1376x768 | **Spawns:** 6

#### [Normal] Erínia (`erinia`)
- **Base:** Lv 95 | Escala: `0.34` | Spawns no mapa: `4` | Respawn: `40s` | Comportamento: `aggressive`
- **Atributos:** HP `12710` | ATK `996` | MATK `520` | DEF `316` | MDEF `295` | Vel. Mov `136` | CD Ataque `1050ms` | Alcance `58px` | Crit `28%` | Esquiva `0%` | EXP `9010` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** Nenhuma
- **Regras / Debuffs / Mecânicas:** onAttack@38%: applyEffect(bleed 4000ms)
- **Descrição / Passiva:** Crítico elevado e chance de Sangramento (4s).
- **Skills:**
  - `skill1` **Garra Cortante**: fórmula `a.atk * 1.55` | CD `4500ms` | Alcance `70px` | Status: `bleed` | VFX: `pvfx:shadow/blood-slash`

#### [Mini-Boss] Harpia Celaeno (Mini-Boss) (`harpia_celaeno`)
- **Base:** Lv 97 | Escala: `0.44` | Spawns no mapa: `1` | Respawn: `135s` | Comportamento: `aggressive`
- **Atributos:** HP `47050` | ATK `1102` | MATK `680` | DEF `273` | MDEF `255` | Vel. Mov `132` | CD Ataque `1150ms` | Alcance `68px` | Crit `5%` | Esquiva `20%` | EXP `20800` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 10%, DebuffRes 10%
- **Regras / Debuffs / Mecânicas:** onTimer@6000ms: buff_speed + applyEffect(slow 3000ms)
- **Descrição / Passiva:** MINI-BOSS: 20% esquiva contra ataques básicos; Bando Irritado (+20% vel. ataque por 5s); Chuva de Penas (3 círculos com dano cortante e Lentidão).
- **Skills:**
  - `skill1` **Chuva de Penas**: fórmula `a.atk * 1.85` | CD `5400ms` | Alcance `190px` | Status: `slow` | VFX: `pvfx:wind/wind-slash-wave`

#### [Boss] Melusine (Boss) (`melusine`)
- **Base:** Lv 99 | Escala: `0.52` | Spawns no mapa: `1` | Respawn: `200s` | Comportamento: `aggressive`
- **Atributos:** HP `60900` | ATK `1263` | MATK `1050` | DEF `260` | MDEF `270` | Vel. Mov `134` | CD Ataque `1100ms` | Alcance `74px` | Crit `5%` | Esquiva `0%` | EXP `42600` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 15%, DebuffRes 20%, -20% Físico, knockbackImmune
- **Regras / Debuffs / Mecânicas:** onTimer@10000ms: deflect_projectiles | onTimer@5200ms: applyEffect(silence 2500ms) + applyEffect(bleed 3500ms) | onAttack@35%: applyEffect(armor_break 5000ms)
- **Descrição / Passiva:** BOSS: Imune a Empurrão, -20% dano físico; Vento dos Penhascos (a cada 10s desvia projéteis por 3s); Guincho Ensurdecedor (Silêncio 2.5s + Sangramento) e Bote em Zigue-Zague (Quebra de Armadura 5s).
- **Skills:**
  - `skill1` **Guincho Ensurdecedor**: fórmula `a.matk * 1.90` | CD `4800ms` | Alcance `190px` | Status: `silence` | VFX: `pvfx:telegraphs/boss-roar-wave`
  - `skill2` **Bote em Zigue-Zague**: fórmula `a.atk * 2.00` | CD `5500ms` | Alcance `210px` | Status: `armor_break` | VFX: `pvfx:melee/quickdraw-slash`

### Mapa: Slorvag (`slorvag`)
- **Cap./Expansão:** Cap. 4 (Skellige) | **Faixa:** Lv 95–99 | **Resolução:** 1376x768 | **Spawns:** 6

#### [Normal] Rotfiend (`rotfiend`)
- **Base:** Lv 96 | Escala: `0.34` | Spawns no mapa: `4` | Respawn: `40s` | Comportamento: `aggressive`
- **Atributos:** HP `13000` | ATK `1080` | MATK `620` | DEF `305` | MDEF `290` | Vel. Mov `130` | CD Ataque `1100ms` | Alcance `56px` | Crit `5%` | Esquiva `0%` | EXP `9250` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** Nenhuma
- **Regras / Debuffs / Mecânicas:** onAttack@38%: applyEffect(poison 4000ms) | onDeath: explode + applyEffectArea(antiheal 5000ms)
- **Descrição / Passiva:** Dano explosivo, chance de Veneno Necrótico (4s) e Ruptura Necrófaga (explode ao morrer causando dano e Corta-Cura).
- **Skills:**
  - `skill1` **Miasma Necrótico**: fórmula `a.atk * 1.55` | CD `4600ms` | Alcance `70px` | Status: `poison` | VFX: `pvfx:status/poison-cloud`

#### [Mini-Boss] Nocnica (Mini-Boss) (`nocnica`)
- **Base:** Lv 98 | Escala: `0.44` | Spawns no mapa: `1` | Respawn: `135s` | Comportamento: `aggressive`
- **Atributos:** HP `48200` | ATK `760` | MATK `1128` | DEF `255` | MDEF `295` | Vel. Mov `132` | CD Ataque `1150ms` | Alcance `66px` | Crit `5%` | Esquiva `0%` | EXP `21350` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 10%, DebuffRes 15%
- **Regras / Debuffs / Mecânicas:** onAttack@65%: drain_energy | onTimer@5600ms: applyEffect(silence 2000ms)
- **Descrição / Passiva:** MINI-BOSS: Forma Espectral (-50% dano físico se não estiver sob Lentidão/Queimadura/Atordoamento); Pesadelo (drena energia); Toque da Agonia (Silêncio 2s).
- **Skills:**
  - `skill1` **Toque da Agonia**: fórmula `a.matk * 1.95` | CD `5200ms` | Alcance `170px` | Status: `silence` | VFX: `pvfx:arcane/blink-out`

#### [Boss] Hym (Boss) (`hym`)
- **Base:** Lv 100 | Escala: `0.52` | Spawns no mapa: `1` | Respawn: `200s` | Comportamento: `aggressive`
- **Atributos:** HP `62750` | ATK `920` | MATK `1286` | DEF `245` | MDEF `270` | Vel. Mov `134` | CD Ataque `1150ms` | Alcance `74px` | Crit `5%` | Esquiva `18%` | EXP `44000` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 15%, DebuffRes 20%, -40% Físico, +30% Vuln. Mágica, +30% Vuln. Costas
- **Regras / Debuffs / Mecânicas:** onTimer@15000ms: summon | onAttack@45%: applyEffect(bleed 3500ms) + applyEffect(fear 1000ms) | onTimer@6000ms: drain_energy
- **Descrição / Passiva:** BOSS: -40% dano físico puro, alta esquiva, vulnerável a magia/costas; Sombra da Culpa (NPC Jarl Possesso na arena com HP visível + vultos a cada 15s); Garra da Penumbra (invisibilidade 0.5s + Sangramento + Medo 1s) e Sussurro Atormentador (drena stamina/mana).
- **Skills:**
  - `skill1` **Garra da Penumbra**: fórmula `a.matk * 1.95` | CD `5000ms` | Alcance `180px` | Status: `fear` | VFX: `pvfx:shadow/blood-slash`
  - `skill2` **Sussurro Atormentador**: fórmula `a.matk * 1.80` | CD `6200ms` | Alcance `210px` | Status: `mana_drain` | VFX: `pvfx:shadow/shadow-bolt`

### Mapa: Undvik (`undvik_skellige`)
- **Cap./Expansão:** Cap. 4 (Skellige) | **Faixa:** Lv 95–99 | **Resolução:** 1376x768 | **Spawns:** 6

#### [Normal] Troll do Gelo (`troll_do_gelo`)
- **Base:** Lv 96 | Escala: `0.34` | Spawns no mapa: `4` | Respawn: `40s` | Comportamento: `aggressive`
- **Atributos:** HP `14200` | ATK `1014` | MATK `420` | DEF `355` | MDEF `295` | Vel. Mov `108` | CD Ataque `1300ms` | Alcance `62px` | Crit `5%` | Esquiva `0%` | EXP `9250` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 5%, DebuffRes 10%
- **Regras / Debuffs / Mecânicas:** onAttack@38%: applyEffect(slow 3000ms)
- **Descrição / Passiva:** HP alto, defesa física alta e chance de Lentidão (3s).
- **Skills:**
  - `skill1` **Porrada Glacial**: fórmula `a.atk * 1.50` | CD `4800ms` | Alcance `70px` | Status: `slow` | VFX: `pvfx:ice/ice-shatter`

#### [Mini-Boss] Elemental de Gelo (Mini-Boss) (`elemental_de_gelo`)
- **Base:** Lv 98 | Escala: `0.44` | Spawns no mapa: `1` | Respawn: `135s` | Comportamento: `aggressive`
- **Atributos:** HP `48200` | ATK `980` | MATK `1128` | DEF `295` | MDEF `280` | Vel. Mov `106` | CD Ataque `1350ms` | Alcance `70px` | Crit `5%` | Esquiva `0%` | EXP `21350` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 10%, DebuffRes 25%, -35% Físico, slowImmune, poisonImmune, bleedImmune
- **Regras / Debuffs / Mecânicas:** onTimer@6000ms: applyEffectArea(freeze 1500ms)
- **Descrição / Passiva:** MINI-BOSS: Imune a Sangramento/Veneno/Lentidão, -35% dano físico; Carapaça Congelante (20% slow em atacantes corpo a corpo); Anel Ártico (Congelamento 1.5s).
- **Skills:**
  - `skill1` **Anel Ártico**: fórmula `a.matk * 1.95` | CD `5600ms` | Alcance `170px` | Status: `freeze` | VFX: `pvfx:ice/ice-shatter`

#### [Boss] Gigante de Gelo (Boss) (`gigante_de_gelo`)
- **Base:** Lv 100 | Escala: `0.52` | Spawns no mapa: `1` | Respawn: `200s` | Comportamento: `aggressive`
- **Atributos:** HP `70000` | ATK `1320` | MATK `680` | DEF `300` | MDEF `245` | Vel. Mov `102` | CD Ataque `1450ms` | Alcance `84px` | Crit `5%` | Esquiva `0%` | EXP `44000` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 15%, DebuffRes 35%, -25% Físico, stunImmune, slowImmune, knockbackImmune
- **Regras / Debuffs / Mecânicas:** onTimer@5800ms: applyEffectArea(knockdown 1500ms) + applyEffectArea(armor_break 6000ms) | onTimer@7000ms: slippery_floor + applyEffectArea(slow 4000ms)
- **Descrição / Passiva:** BOSS: HP extremo, imune a Atordoamento/Empurrão/Lentidão, -25% dano físico; Senhor de Undvik (chão escorregadio por 4s); Golpe da Âncora (Queda 1.5s + Quebra de Armadura 6s) e Destroços de Navio (Lentidão 4s).
- **Skills:**
  - `skill1` **Golpe da Âncora**: fórmula `a.atk * 2.15` | CD `5600ms` | Alcance `170px` | Status: `knockdown` | VFX: `pvfx:impacts/ground-slam`
  - `skill2` **Destroços de Navio**: fórmula `a.atk * 1.90` | CD `6400ms` | Alcance `230px` | Status: `slow` | VFX: `pvfx:ice/frost-breath`

### Mapa: Dunas da Costa de Ofieri (`dunas_da_costa_de_ofieri`)
- **Cap./Expansão:** Cap. 5 (Ofieri) | **Faixa:** Lv 100–115 | **Resolução:** 1376x768 | **Spawns:** 6

#### [Normal] Caranguejo das Dunas (`caranguejo_das_dunas`)
- **Base:** Lv 102 | Escala: `0.34` | Spawns no mapa: `4` | Respawn: `40s` | Comportamento: `aggressive`
- **Atributos:** HP `15140` | ATK `1154` | MATK `480` | DEF `395` | MDEF `325` | Vel. Mov `112` | CD Ataque `1200ms` | Alcance `58px` | Crit `5%` | Esquiva `0%` | EXP `11010` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 10%, DebuffRes 5%, -20% Físico
- **Regras / Debuffs / Mecânicas:** onAttack@35%: applyEffect(armor_break 4000ms) + applyEffect(slow 2000ms)
- **Descrição / Passiva:** Defesa Física alta, -20% dano cortante; chance de Quebra de Armadura (4s) e Lentidão (2s).
- **Skills:**
  - `skill1` **Pinça Esmagadora**: fórmula `a.atk * 1.50` | CD `4600ms` | Alcance `65px` | Status: `armor_break` | VFX: `pvfx:melee/shield-bash`

#### [Mini-Boss] Mosca da Zerrikânea (Mini-Boss) (`mosca_da_zerrikania`)
- **Base:** Lv 109 | Escala: `0.44` | Spawns no mapa: `1` | Respawn: `135s` | Comportamento: `aggressive`
- **Atributos:** HP `63250` | ATK `1462` | MATK `980` | DEF `333` | MDEF `320` | Vel. Mov `138` | CD Ataque `1050ms` | Alcance `70px` | Crit `5%` | Esquiva `25%` | EXP `28600` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 10%, DebuffRes 15%, slowImmune
- **Regras / Debuffs / Mecânicas:** onAttack@45%: applyEffect(poison 4000ms) + applyEffect(antiheal 4000ms) | onTimer@6500ms: buff_speed + applyEffectArea(corrosion 3000ms)
- **Descrição / Passiva:** MINI-BOSS: Esquiva alta (25%), imune a Lentidão; Zumbido Frenético (+25% vel. ataque); Picada Parasita (Veneno + Corta-Cura 4s) e Rajada de Ácido.
- **Skills:**
  - `skill1` **Picada Parasita**: fórmula `a.atk * 1.95` | CD `4800ms` | Alcance `190px` | Status: `poison` | VFX: `pvfx:status/poison-cloud`
  - `skill2` **Rajada de Ácido**: fórmula `a.matk * 1.85` | CD `6000ms` | Alcance `210px` | Status: `corrosion` | VFX: `pvfx:status/poison-cloud`

#### [Boss] Aeschna (Boss) (`aeschna`)
- **Base:** Lv 116 | Escala: `0.52` | Spawns no mapa: `1` | Respawn: `200s` | Comportamento: `aggressive`
- **Atributos:** HP `97600` | ATK `1729` | MATK `1200` | DEF `365` | MDEF `350` | Vel. Mov `142` | CD Ataque `1100ms` | Alcance `76px` | Crit `5%` | Esquiva `0%` | EXP `69400` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 15%, DebuffRes 25%, -25% Físico, -50% DoT Sangr/Veneno
- **Regras / Debuffs / Mecânicas:** onTimer@5200ms: pull + applyEffect(deep_bleed 5000ms) | onTimer@6500ms: knockback + applyEffectArea(armor_break 4500ms) | onTimer@18000ms: buff_speed + applyEffectArea(slow 4000ms)
- **Descrição / Passiva:** BOSS: -25% dano físico/cortante, -50% sangramento; Emboscada de Maré; Arpão de Mandíbulas (Puxão + Sangramento Pesado 5s) e Vórtice Costeiro (Empurrão + Quebra de Defesa).
- **Skills:**
  - `skill1` **Arpão de Mandíbulas**: fórmula `a.atk * 2.05` | CD `5000ms` | Alcance `220px` | Status: `deep_bleed` | VFX: `pvfx:melee/quickdraw-slash`
  - `skill2` **Vórtice Costeiro**: fórmula `a.matk * 1.90` | CD `6200ms` | Alcance `195px` | Status: `armor_break` | VFX: `pvfx:wind/wind-slash-wave`

### Mapa: Oásis de Zangvebar (`oasis_de_zangvebar`)
- **Cap./Expansão:** Cap. 5 (Ofieri) | **Faixa:** Lv 100–115 | **Resolução:** 1376x768 | **Spawns:** 6

#### [Normal] Víbora de Zerrikania (`vibora_de_zerrikania`)
- **Base:** Lv 105 | Escala: `0.34` | Spawns no mapa: `4` | Respawn: `40s` | Comportamento: `aggressive`
- **Atributos:** HP `16160` | ATK `1220` | MATK `620` | DEF `357` | MDEF `340` | Vel. Mov `138` | CD Ataque `900ms` | Alcance `58px` | Crit `5%` | Esquiva `0%` | EXP `11850` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 5%, DebuffRes 10%, poisonImmune
- **Regras / Debuffs / Mecânicas:** onAttack@55%: applyEffect(poison 3000ms)
- **Descrição / Passiva:** Velocidade de ataque alta, imune a Veneno; chance alta de Veneno Rápido (3s).
- **Skills:**
  - `skill1` **Picada Rápida**: fórmula `a.atk * 1.55` | CD `4200ms` | Alcance `65px` | Status: `poison` | VFX: `pvfx:status/poison-cloud`

#### [Mini-Boss] Anfisbena (Mini-Boss) (`anfisbena`)
- **Base:** Lv 112 | Escala: `0.44` | Spawns no mapa: `1` | Respawn: `135s` | Comportamento: `aggressive`
- **Atributos:** HP `67300` | ATK `1552` | MATK `980` | DEF `348` | MDEF `335` | Vel. Mov `126` | CD Ataque `1100ms` | Alcance `72px` | Crit `5%` | Esquiva `0%` | EXP `30550` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 15%, DebuffRes 20%, -50% Costas, poisonImmune
- **Regras / Debuffs / Mecânicas:** onAttack@45%: applyEffect(bleed 4000ms) + applyEffect(poison 4000ms) | onTimer@5800ms: applyEffectArea(armor_break 4000ms)
- **Descrição / Passiva:** MINI-BOSS: Imune a Veneno e sem bônus de flanqueamento pelas costas; Mordida Bilateral (Sangramento + Veneno) e Cuspe em Cruz (Quebra de Defesa 4s).
- **Skills:**
  - `skill1` **Mordida Bilateral**: fórmula `a.atk * 1.95` | CD `4800ms` | Alcance `140px` | Status: `bleed` | VFX: `pvfx:shadow/blood-slash`
  - `skill2` **Cuspe em Cruz**: fórmula `a.matk * 1.85` | CD `5800ms` | Alcance `200px` | Status: `armor_break` | VFX: `pvfx:status/poison-cloud`

#### [Boss] Armadilha Solar (Boss) (`armadilha_solar`)
- **Base:** Lv 117 | Escala: `0.52` | Spawns no mapa: `1` | Respawn: `200s` | Comportamento: `aggressive`
- **Atributos:** HP `99800` | ATK `1757` | MATK `1050` | DEF `371` | MDEF `345` | Vel. Mov `128` | CD Ataque `1200ms` | Alcance `78px` | Crit `5%` | Esquiva `0%` | EXP `71000` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 15%, DebuffRes 25%
- **Regras / Debuffs / Mecânicas:** onTimer@12000ms: submerge | onTimer@5600ms: applyEffect(stun 1500ms) + applyEffect(bleed 4000ms) | onTimer@7000ms: pull + applyEffectArea(slow 4500ms)
- **Descrição / Passiva:** BOSS: Submerso/invulnerável periodicamente; Erupção de Mandíbulas (Atordoamento 1.5s + Sangramento) e Funil de Areia Movediça (Puxão + Lentidão Extrema).
- **Skills:**
  - `skill1` **Erupção de Mandíbulas**: fórmula `a.atk * 2.15` | CD `5400ms` | Alcance `170px` | Status: `stun` | VFX: `pvfx:impacts/ground-slam`
  - `skill2` **Funil de Areia Movediça**: fórmula `a.atk * 1.85` | CD `6800ms` | Alcance `210px` | Status: `slow` | VFX: `pvfx:wind/wind-slash-wave`

### Mapa: Deserto de Korath (`deserto_de_korath`)
- **Cap./Expansão:** Cap. 5 (Ofieri) | **Faixa:** Lv 115–125 | **Resolução:** 1376x768 | **Spawns:** 6

#### [Normal] Tatterwing (`tatterwing`)
- **Base:** Lv 116 | Escala: `0.34` | Spawns no mapa: `4` | Respawn: `40s` | Comportamento: `aggressive`
- **Atributos:** HP `19900` | ATK `1462` | MATK `740` | DEF `401` | MDEF `375` | Vel. Mov `140` | CD Ataque `980ms` | Alcance `60px` | Crit `28%` | Esquiva `18%` | EXP `14930` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 10%, DebuffRes 10%, -20% Projétil
- **Regras / Debuffs / Mecânicas:** onAttack@38%: applyEffect(blind 1500ms) + applyEffect(bleed 3500ms)
- **Descrição / Passiva:** Crítico e esquiva altos, -20% dano de projéteis; chance de Cegueira (1.5s) e Sangramento.
- **Skills:**
  - `skill1` **Rasante das Dunas**: fórmula `a.atk * 1.55` | CD `4400ms` | Alcance `70px` | Status: `blind` | VFX: `pvfx:wind/wind-slash-wave`

#### [Mini-Boss] Gigaescorpião (Mini-Boss) (`gigaescorpiao`)
- **Base:** Lv 122 | Escala: `0.44` | Spawns no mapa: `1` | Respawn: `135s` | Comportamento: `aggressive`
- **Atributos:** HP `80800` | ATK `1852` | MATK `680` | DEF `418` | MDEF `365` | Vel. Mov `118` | CD Ataque `1200ms` | Alcance `74px` | Crit `5%` | Esquiva `0%` | EXP `37050` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 30%, DebuffRes 20%, -35% Físico, poisonImmune
- **Regras / Debuffs / Mecânicas:** onAttack@45%: applyEffect(poison 5000ms) + applyEffect(corrosion 5000ms) | onTimer@6000ms: applyEffect(stun 1500ms) + knockback
- **Descrição / Passiva:** MINI-BOSS: -35% dano físico, imune a Veneno, -30% dano crítico recebido; Ferroada Perfuro-Armadura (Veneno Corrosivo 5s) e Esmagamento de Pinças (Atordoamento 1.5s + Empurrão).
- **Skills:**
  - `skill1` **Ferroada Perfuro-Armadura**: fórmula `a.atk * 2.00` | CD `5000ms` | Alcance `135px` | Status: `poison` | VFX: `pvfx:status/poison-cloud`
  - `skill2` **Esmagamento de Pinças**: fórmula `a.atk * 1.95` | CD `5800ms` | Alcance `150px` | Status: `stun` | VFX: `pvfx:impacts/ground-slam`

#### [Boss] Verme de Areia (Boss) (`verme_de_areia`)
- **Base:** Lv 126 | Escala: `0.52` | Spawns no mapa: `1` | Respawn: `200s` | Comportamento: `aggressive`
- **Atributos:** HP `119600` | ATK `2009` | MATK `1100` | DEF `425` | MDEF `380` | Vel. Mov `122` | CD Ataque `1300ms` | Alcance `84px` | Crit `5%` | Esquiva `0%` | EXP `85400` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 20%, DebuffRes 35%, -25% Físico, slowImmune, knockbackImmune
- **Regras / Debuffs / Mecânicas:** onTimer@5800ms: applyEffectArea(knockdown 1500ms) + applyEffectArea(armor_break 6000ms) | onTimer@6600ms: applyEffectArea(corrosion 6000ms)
- **Descrição / Passiva:** BOSS: Imune a Empurrão/Queda/Lentidão, -25% dano físico; Sensor Sísmico (erupção em quem ficar parado >3s); Avanço do Colosso (Queda 1.5s + Quebra de Armadura 6s) e Regurgitação Ácida (Corrosão).
- **Skills:**
  - `skill1` **Avanço do Colosso**: fórmula `a.atk * 2.15` | CD `5600ms` | Alcance `260px` | Status: `knockdown` | VFX: `pvfx:impacts/ground-slam`
  - `skill2` **Regurgitação Ácida**: fórmula `a.matk * 1.90` | CD `6400ms` | Alcance `230px` | Status: `corrosion` | VFX: `pvfx:status/poison-cloud`

### Mapa: Ruínas do Templo Solar (`ruinas_do_templo_solar`)
- **Cap./Expansão:** Cap. 5 (Ofieri) | **Faixa:** Lv 115–125 | **Resolução:** 1376x768 | **Spawns:** 6

#### [Normal] Assassino da Salamandra (`assassino_da_salamandra`)
- **Base:** Lv 118 | Escala: `0.34` | Spawns no mapa: `4` | Respawn: `40s` | Comportamento: `aggressive`
- **Atributos:** HP `20580` | ATK `1506` | MATK `720` | DEF `390` | MDEF `375` | Vel. Mov `142` | CD Ataque `880ms` | Alcance `62px` | Crit `28%` | Esquiva `15%` | EXP `15490` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 5%, DebuffRes 10%
- **Regras / Debuffs / Mecânicas:** onAttack@42%: applyEffect(poison 4000ms) + applyEffect(antiheal 4000ms)
- **Descrição / Passiva:** Crítico e velocidade de ataque altos, esquiva 15%; Veneno Alquímico e Corta-Cura (4s).
- **Skills:**
  - `skill1` **Lâmina Tóxica**: fórmula `a.atk * 1.60` | CD `4200ms` | Alcance `70px` | Status: `poison` | VFX: `pvfx:shadow/blood-slash`

#### [Mini-Boss] Protego (Mini-Boss) (`protego`)
- **Base:** Lv 123 | Escala: `0.44` | Spawns no mapa: `1` | Respawn: `135s` | Comportamento: `aggressive`
- **Atributos:** HP `82150` | ATK `1320` | MATK `1882` | DEF `410` | MDEF `430` | Vel. Mov `112` | CD Ataque `1300ms` | Alcance `145px` | Crit `5%` | Esquiva `0%` | EXP `37700` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 15%, DebuffRes 25%, -40% Mágico, poisonImmune, bleedImmune
- **Regras / Debuffs / Mecânicas:** onTimer@15000ms: damage_shield | onTimer@5600ms: knockback + applyEffectArea(silence 2000ms) | onAttack@40%: applyEffect(armor_break 4000ms)
- **Descrição / Passiva:** MINI-BOSS: -40% dano mágico/sinais, imune a Veneno e Sangramento; Égide do Construto (escudo a cada 15s); Pulso de Contenção (Empurrão + Silêncio 2s) e Lança Rúnica (Quebra de Defesa 4s).
- **Skills:**
  - `skill1` **Pulso de Contenção**: fórmula `a.matk * 1.90` | CD `5400ms` | Alcance `175px` | Status: `silence` | VFX: `pvfx:holy/shield-bubble`
  - `skill2` **Lança Rúnica**: fórmula `a.matk * 2.00` | CD `6000ms` | Alcance `230px` | Status: `armor_break` | VFX: `pvfx:arcane/blink-dash`

#### [Boss] Ifrit (Boss) (`ifrit`)
- **Base:** Lv 127 | Escala: `0.52` | Spawns no mapa: `1` | Respawn: `200s` | Comportamento: `aggressive`
- **Atributos:** HP `121800` | ATK `1650` | MATK `2037` | DEF `410` | MDEF `440` | Vel. Mov `128` | CD Ataque `1150ms` | Alcance `140px` | Crit `5%` | Esquiva `0%` | EXP `87000` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 15%, DebuffRes 30%, -25% Físico, poisonImmune, bleedImmune, burnImmune
- **Regras / Debuffs / Mecânicas:** onAggro: damage_shield | onTimer@5400ms: applyEffectArea(burn 5000ms) + drain_energy
- **Descrição / Passiva:** BOSS: Imune a Queimadura/Veneno/Sangramento, -25% dano físico; Selos de Vinculação (3 Runas Ofieri dão +40% redução de dano enquanto intactas); Anel das Cinzas (Queimadura 5s + dreno de energia) e Translocação Ígnea.
- **Skills:**
  - `skill1` **Anel das Cinzas**: fórmula `a.matk * 1.95` | CD `5200ms` | Alcance `210px` | Status: `burn` | VFX: `pvfx:fire/fire-dash`
  - `skill2` **Translocação Ígnea**: fórmula `a.matk * 2.05` | CD `6200ms` | Alcance `250px` | Status: `burn` | VFX: `pvfx:fire/fire-dash`

### Mapa: Cânion das Sombras Escaldantes (`canion_das_sombras_escaldantes`)
- **Cap./Expansão:** Cap. 5 (Ofieri) | **Faixa:** Lv 125–135 | **Resolução:** 1376x768 | **Spawns:** 6

#### [Normal] Hirikka (`hirikka`)
- **Base:** Lv 126 | Escala: `0.34` | Spawns no mapa: `4` | Respawn: `40s` | Comportamento: `aggressive`
- **Atributos:** HP `23300` | ATK `1682` | MATK `820` | DEF `441` | MDEF `410` | Vel. Mov `148` | CD Ataque `1000ms` | Alcance `62px` | Crit `5%` | Esquiva `0%` | EXP `17730` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 5%, DebuffRes 10%
- **Regras / Debuffs / Mecânicas:** onAttack@35%: applyEffect(fear 1000ms) + applyEffect(armor_break 4000ms)
- **Descrição / Passiva:** Velocidade de movimento alta; chance de causar Medo (1s) e Ferida Profunda (-20% defesa física por 4s).
- **Skills:**
  - `skill1` **Investida Feral**: fórmula `a.atk * 1.55` | CD `4400ms` | Alcance `70px` | Status: `fear` | VFX: `pvfx:melee/quickdraw-slash`

#### [Mini-Boss] Esfinge (Mini-Boss) (`esfinge`)
- **Base:** Lv 132 | Escala: `0.44` | Spawns no mapa: `1` | Respawn: `135s` | Comportamento: `aggressive`
- **Atributos:** HP `94300` | ATK `2152` | MATK `1420` | DEF `448` | MDEF `465` | Vel. Mov `130` | CD Ataque `1100ms` | Alcance `74px` | Crit `5%` | Esquiva `0%` | EXP `43550` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 15%, DebuffRes 25%, -35% Mágico, fearImmune
- **Regras / Debuffs / Mecânicas:** onAttack@45%: applyEffect(deep_bleed 5000ms) | onTimer@6200ms: applyEffectArea(silence 2500ms) + applyEffectArea(slow 3000ms)
- **Descrição / Passiva:** MINI-BOSS: -35% dano mágico/sinais, imune a Medo e Confusão; Olhar Implacável (+25% dano frontal); Garras Soberanas (Sangramento Forte 5s) e Rugido do Enigma (Silêncio 2.5s + Lentidão 3s).
- **Skills:**
  - `skill1` **Garras Soberanas**: fórmula `a.atk * 2.05` | CD `4800ms` | Alcance `135px` | Status: `deep_bleed` | VFX: `pvfx:shadow/blood-slash`
  - `skill2` **Rugido do Enigma**: fórmula `a.matk * 1.90` | CD `6000ms` | Alcance `205px` | Status: `silence` | VFX: `pvfx:telegraphs/boss-roar-wave`

#### [Boss] Chorabash (Boss) (`chorabash`)
- **Base:** Lv 136 | Escala: `0.52` | Spawns no mapa: `1` | Respawn: `220s` | Comportamento: `aggressive`
- **Atributos:** HP `141600` | ATK `2850` | MATK `1200` | DEF `485` | MDEF `360` | Vel. Mov `140` | CD Ataque `980ms` | Alcance `82px` | Crit `5%` | Esquiva `0%` | EXP `101400` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 20%, DebuffRes 30%, stunImmune, fearImmune
- **Regras / Debuffs / Mecânicas:** onAttack@85%: stack_atk + applyEffect(fracture 6000ms) | onTimer@5800ms: applyEffect(deep_bleed 6000ms) + stack_atk
- **Descrição / Passiva:** BOSS LENDÁRIO: Maior ATK físico do jogo! Imune a Stun/Medo, 40% penetração de armadura; Sede de Carnificina (+15% dano físico por stack até +75%); Esmagamento do Predador (Fratura -40% DEF 6s) e Sequência de Abate (3 dashes + Sangramento Profundo 6s).
- **Skills:**
  - `skill1` **Esmagamento do Predador**: fórmula `a.atk * 2.25` | CD `5200ms` | Alcance `170px` | Status: `fracture` | VFX: `pvfx:impacts/ground-slam`
  - `skill2` **Sequência de Abate**: fórmula `a.atk * 2.15` | CD `6000ms` | Alcance `215px` | Status: `deep_bleed` | VFX: `pvfx:shadow/blood-slash`

### Mapa: Catacumbas dos Sultões Antigos (`catacumbas_dos_sultoes_antigos`)
- **Cap./Expansão:** Cap. 5 (Ofieri) | **Faixa:** Lv 125–135 | **Resolução:** 1376x768 | **Spawns:** 6

#### [Normal] Cavaleiro Amaldiçoado (`cavaleiro_amaldicoado`)
- **Base:** Lv 128 | Escala: `0.34` | Spawns no mapa: `4` | Respawn: `40s` | Comportamento: `aggressive`
- **Atributos:** HP `23980` | ATK `1726` | MATK `760` | DEF `475` | MDEF `425` | Vel. Mov `116` | CD Ataque `1180ms` | Alcance `64px` | Crit `5%` | Esquiva `0%` | EXP `18290` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 10%, DebuffRes 15%, -25% Físico
- **Regras / Debuffs / Mecânicas:** onAttack@38%: applyEffect(weakness 4000ms) + applyEffect(armor_break 4000ms)
- **Descrição / Passiva:** Defesa Física e bloqueio altos (-25% dano frontal); chance de Maldição (-15% dano por 4s) e Quebra de Armadura.
- **Skills:**
  - `skill1` **Golpe Maldito**: fórmula `a.atk * 1.55` | CD `4600ms` | Alcance `70px` | Status: `weakness` | VFX: `pvfx:melee/shield-bash`

#### [Mini-Boss] Aranha Gigante da Zerrikânea (Mini-Boss) (`aranha_gigante_da_zerrikania`)
- **Base:** Lv 133 | Escala: `0.44` | Spawns no mapa: `1` | Respawn: `135s` | Comportamento: `aggressive`
- **Atributos:** HP `95650` | ATK `2182` | MATK `1150` | DEF `453` | MDEF `430` | Vel. Mov `136` | CD Ataque `950ms` | Alcance `72px` | Crit `5%` | Esquiva `0%` | EXP `44200` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 15%, DebuffRes 25%, rootImmune, poisonImmune
- **Regras / Debuffs / Mecânicas:** onTimer@5200ms: applyEffectArea(root 2000ms) + applyEffectArea(antiheal 4000ms) | onAttack@45%: applyEffect(poison 5000ms)
- **Descrição / Passiva:** MINI-BOSS: Imune a Enraizamento e Veneno, alta velocidade de ataque; Teia Predatória (+30% dano em alvos lentos/enraizados); Casulo de Teia (Enraizamento 2s + Corta-Cura) e Bote Peçonhento (Veneno Forte 5s).
- **Skills:**
  - `skill1` **Casulo de Teia**: fórmula `a.atk * 1.90` | CD `5000ms` | Alcance `185px` | Status: `root` | VFX: `pvfx:arcane/rune-trap`
  - `skill2` **Bote Peçonhento**: fórmula `a.atk * 2.05` | CD `5600ms` | Alcance `220px` | Status: `poison` | VFX: `pvfx:status/poison-cloud`

#### [Boss] Therazane (Boss) (`therazane`)
- **Base:** Lv 137 | Escala: `0.52` | Spawns no mapa: `1` | Respawn: `220s` | Comportamento: `aggressive`
- **Atributos:** HP `143800` | ATK `2317` | MATK `1650` | DEF `680` | MDEF `650` | Vel. Mov `98` | CD Ataque `1400ms` | Alcance `84px` | Crit `5%` | Esquiva `0%` | EXP `103000` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 30%, DebuffRes 50%, -65% Físico, -65% Mágico, stunImmune, knockbackImmune, poisonImmune, bleedImmune, burnImmune
- **Regras / Debuffs / Mecânicas:** onTimer@20000ms: damage_shield | onTimer@5600ms: applyEffectArea(stun 2000ms) + applyEffectArea(armor_break 5000ms) | onTimer@6800ms: applyEffectArea(knockdown 1500ms) + knockback
- **Descrição / Passiva:** BOSS LENDÁRIO: Maior DEF e redução do jogo (65% base + 90% na Barreira Rúnica + 20% reflexão); imune a Sangramento/Veneno/Queimadura/Stun/Empurrão; Muralha Esmagadora (Stun 2s + Quebra de Defesa) e Impacto Tectônico (Queda 1.5s + Empurrão).
- **Skills:**
  - `skill1` **Muralha Esmagadora**: fórmula `a.atk * 2.05` | CD `5400ms` | Alcance `195px` | Status: `stun` | VFX: `pvfx:earth/stone-spikes`
  - `skill2` **Impacto Tectônico**: fórmula `a.atk * 1.95` | CD `6400ms` | Alcance `220px` | Status: `knockdown` | VFX: `pvfx:impacts/ground-slam`

### Mapa: Fortaleza de Obsidiana (`fortaleza_de_obsidiana`)
- **Cap./Expansão:** Cap. 5 (Ofieri) | **Faixa:** Lv 125–135 | **Resolução:** 1376x768 | **Spawns:** 6

#### [Normal] Bés (`bes`)
- **Base:** Lv 129 | Escala: `0.34` | Spawns no mapa: `4` | Respawn: `40s` | Comportamento: `aggressive`
- **Atributos:** HP `24320` | ATK `1748` | MATK `680` | DEF `453` | MDEF `415` | Vel. Mov `118` | CD Ataque `1250ms` | Alcance `64px` | Crit `5%` | Esquiva `0%` | EXP `18570` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 10%, DebuffRes 15%, -20% Físico
- **Regras / Debuffs / Mecânicas:** onAttack@35%: applyEffect(confusion 1000ms) + applyEffect(bleed 4000ms)
- **Descrição / Passiva:** HP alto e força física; -20% dano cortante; chance de Confusão (1s) e Sangramento.
- **Skills:**
  - `skill1` **Martelada Bruta**: fórmula `a.atk * 1.60` | CD `4800ms` | Alcance `70px` | Status: `confusion` | VFX: `pvfx:impacts/ground-slam`

#### [Mini-Boss] D'ao (Mini-Boss) (`dao`)
- **Base:** Lv 134 | Escala: `0.44` | Spawns no mapa: `1` | Respawn: `135s` | Comportamento: `aggressive`
- **Atributos:** HP `97000` | ATK `2212` | MATK `1250` | DEF `485` | MDEF `440` | Vel. Mov `108` | CD Ataque `1350ms` | Alcance `76px` | Crit `5%` | Esquiva `0%` | EXP `44850` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 35%, DebuffRes 30%, -50% Físico, poisonImmune, bleedImmune
- **Regras / Debuffs / Mecânicas:** onTimer@5400ms: applyEffectArea(knockdown 1000ms) | onTimer@6500ms: pull + applyEffectArea(slow 3000ms) + applyEffectArea(armor_break 4500ms)
- **Descrição / Passiva:** MINI-BOSS: -50% dano físico, imune a Veneno e Sangramento; Pele de Basalto (críticos reduzidos); Fissura de Granito (Queda 1s) e Pulso Gravitacional (Puxão + Lentidão 3s + Quebra de Armadura).
- **Skills:**
  - `skill1` **Fissura de Granito**: fórmula `a.atk * 2.00` | CD `5200ms` | Alcance `210px` | Status: `knockdown` | VFX: `pvfx:earth/stone-spikes`
  - `skill2` **Pulso Gravitacional**: fórmula `a.matk * 1.90` | CD `6200ms` | Alcance `200px` | Status: `armor_break` | VFX: `pvfx:impacts/ground-slam`

#### [Boss] Dragão Vermelho (Boss) (`dragao_vermelho`)
- **Base:** Lv 138 | Escala: `0.52` | Spawns no mapa: `1` | Respawn: `240s` | Comportamento: `aggressive`
- **Atributos:** HP `162000` | ATK `2480` | MATK `2480` | DEF `510` | MDEF `510` | Vel. Mov `124` | CD Ataque `1200ms` | Alcance `115px` | Crit `5%` | Esquiva `0%` | EXP `104600` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 25%, DebuffRes 100%, -40% Físico, -40% Mágico, ccImmune, fearImmune, poisonImmune, burnImmune
- **Regras / Debuffs / Mecânicas:** onTimer@5400ms: sweeping_cone + applyEffectArea(armor_break 6000ms) | onTimer@6500ms: knockback + applyEffectArea(fracture 5000ms) | onTimer@14000ms: cataclysm_breath
- **Descrição / Passiva:** BOSS DRACÔNICO: Escamas Dracônicas (-40% físico e -40% mágico); imune a Queimadura/Medo/Veneno e todo controle; Calor Sufocante (dreno + queimadura de perto); Sopro Cataclísmico aos 65% e 30% HP; Sopro do Dragão Ancião (Cone 180°) e Combo de Patada e Cauda (Fratura).
- **Skills:**
  - `skill1` **Sopro do Dragão Ancião**: fórmula `a.matk * 2.15` | CD `5400ms` | Alcance `230px` | Status: `burn` | VFX: `pvfx:fire/fire-dash`
  - `skill2` **Combo de Patada e Cauda**: fórmula `a.atk * 2.20` | CD `6200ms` | Alcance `190px` | Status: `fracture` | VFX: `pvfx:impacts/ground-slam`

### Mapa: Palácio Astral de Ofieri (`palacio_astral_de_ofieri`)
- **Cap./Expansão:** Cap. 5 (Ofieri) | **Faixa:** Lv 135–150 | **Resolução:** 1376x768 | **Spawns:** 6

#### [Normal] Miasma (`miasma`)
- **Base:** Lv 145 | Escala: `0.34` | Spawns no mapa: `4` | Respawn: `40s` | Comportamento: `aggressive`
- **Atributos:** HP `29760` | ATK `1450` | MATK `2100` | DEF `495` | MDEF `517` | Vel. Mov `132` | CD Ataque `1050ms` | Alcance `140px` | Crit `5%` | Esquiva `0%` | EXP `23050` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 10%, DebuffRes 20%, -35% Físico
- **Regras / Debuffs / Mecânicas:** onAttack@42%: drain_energy + applyEffect(antiheal 5000ms)
- **Descrição / Passiva:** Dano sombrio e dreno; -35% dano físico; chance de Exaustão e Corta-Cura (40% por 5s).
- **Skills:**
  - `skill1` **Névoa Sombria**: fórmula `a.matk * 1.60` | CD `4500ms` | Alcance `160px` | Status: `antiheal` | VFX: `pvfx:shadow/shadow-bolt`

#### [Mini-Boss] Mago de Ofieri (Mini-Boss) (`mago_de_ofieri`)
- **Base:** Lv 149 | Escala: `0.44` | Spawns no mapa: `1` | Respawn: `135s` | Comportamento: `aggressive`
- **Atributos:** HP `117250` | ATK `1550` | MATK `2662` | DEF `520` | MDEF `560` | Vel. Mov `124` | CD Ataque `1100ms` | Alcance `195px` | Crit `5%` | Esquiva `0%` | EXP `54600` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 15%, DebuffRes 30%, -45% Mágico
- **Regras / Debuffs / Mecânicas:** onTimer@8000ms: knockback + damage_shield | onAttack@45%: applyEffect(blind 1500ms) + applyEffect(armor_break 4000ms) | onTimer@6200ms: applyEffectArea(slow 3500ms)
- **Descrição / Passiva:** MINI-BOSS: -45% dano mágico/sinais, escudo arcano constante; Tornado Protetor (empurra a cada 8s); Lanças de Areia Dourada (Cegueira 1.5s + Quebra de Armadura) e Ciclone de Ofieri (Lentidão).
- **Skills:**
  - `skill1` **Lanças de Areia Dourada**: fórmula `a.matk * 2.05` | CD `5000ms` | Alcance `240px` | Status: `blind` | VFX: `pvfx:arcane/blink-dash`
  - `skill2` **Ciclone de Ofieri**: fórmula `a.matk * 1.95` | CD `6000ms` | Alcance `210px` | Status: `slow` | VFX: `pvfx:wind/wind-slash-wave`

#### [Boss] Gaunter O'Dimm — Senhor dos Desejos (Boss Final) (`gaunter_odimm_boss`)
- **Base:** Lv 155 | Escala: `0.52` | Spawns no mapa: `1` | Respawn: `300s` | Comportamento: `aggressive`
- **Atributos:** HP `210000` | ATK `2980` | MATK `2980` | DEF `620` | MDEF `620` | Vel. Mov `136` | CD Ataque `980ms` | Alcance `185px` | Crit `5%` | Esquiva `0%` | EXP `135000` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 30%, DebuffRes 100%, -50% Físico, -50% Mágico, ccImmune, fearImmune, poisonImmune, bleedImmune, burnImmune
- **Regras / Debuffs / Mecânicas:** onTimer@5600ms: cursed_pact | onTimer@9000ms: clone + applyEffectArea(silence 2000ms) | onTimer@12000ms: reverse_clock
- **Descrição / Passiva:** BOSS FINAL DO JOGO: Imune a todo controle/debuffs, -50% dano base; A Ampulheta (4 minutos — wipe ao zerar); Parar o Tempo aos 75%/50%/25% HP (P&B/sépia + freeze 3s); Marca do Contrato (Pacto Perverso 6s: cura vira dano); Salão de Reflexos (clones + Silêncio); Relógio Reverso (+5s cooldown); Enigma do Espelho aos 10% HP.
- **Skills:**
  - `skill1` **Marca do Contrato**: fórmula `a.matk * 2.25` | CD `5200ms` | Alcance `240px` | Status: `cursed_pact` | VFX: `pvfx:custom/shattered-mirror`
  - `skill2` **Salão de Reflexos**: fórmula `a.matk * 2.15` | CD `6400ms` | Alcance `250px` | Status: `silence` | VFX: `pvfx:shadow/shadow-bolt`
  - `skill3` **Relógio Reverso**: fórmula `a.matk * 2.40` | CD `8500ms` | Alcance `260px` | Status: `reverse_clock` | VFX: `pvfx:arcane/rune-trap`

### Mapa: Sea of Sands (`sea_of_sands`)
- **Cap./Expansão:** Cap. 5 (Ofieri) | **Faixa:** Lv 135–150 | **Resolução:** 1376x768 | **Spawns:** 6

#### [Normal] Vigilosaur (`vigilosaur`)
- **Base:** Lv 138 | Escala: `0.34` | Spawns no mapa: `4` | Respawn: `40s` | Comportamento: `aggressive`
- **Atributos:** HP `27380` | ATK `1946` | MATK `820` | DEF `489` | MDEF `450` | Vel. Mov `138` | CD Ataque `950ms` | Alcance `64px` | Crit `5%` | Esquiva `0%` | EXP `21090` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 10%, DebuffRes 15%, -40% DoT Sangr/Veneno
- **Regras / Debuffs / Mecânicas:** onAttack@38%: applyEffect(armor_break 5000ms)
- **Descrição / Passiva:** Ataque físico rápido, -40% dano de sangramento; chance de Quebra de Armadura (5s).
- **Skills:**
  - `skill1` **Investida Escamada**: fórmula `a.atk * 1.60` | CD `4400ms` | Alcance `70px` | Status: `armor_break` | VFX: `pvfx:melee/quickdraw-slash`

#### [Mini-Boss] Yghern (Mini-Boss) (`yghern`)
- **Base:** Lv 145 | Escala: `0.44` | Spawns no mapa: `1` | Respawn: `135s` | Comportamento: `aggressive`
- **Atributos:** HP `111850` | ATK `2542` | MATK `1200` | DEF `513` | MDEF `480` | Vel. Mov `124` | CD Ataque `1150ms` | Alcance `76px` | Crit `5%` | Esquiva `0%` | EXP `52000` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 20%, DebuffRes 30%, +45% Vuln. Costas, knockbackImmune
- **Regras / Debuffs / Mecânicas:** onTimer@5400ms: applyEffectArea(knockdown 1500ms) | onTimer@6000ms: applyEffectArea(deep_bleed 5000ms)
- **Descrição / Passiva:** MINI-BOSS: -60% dano frontal (exige atacar pelas costas/flancos), imune a Empurrão; Blindagem Quiitinosa (chance de stun 0.5s ao bater de frente); Investida Blindada (Queda 1.5s) e Chuva de Espinhos (Sangramento Pesado 5s).
- **Skills:**
  - `skill1` **Investida Blindada**: fórmula `a.atk * 2.10` | CD `5200ms` | Alcance `220px` | Status: `knockdown` | VFX: `pvfx:impacts/ground-slam`
  - `skill2` **Chuva de Espinhos**: fórmula `a.atk * 1.95` | CD `5800ms` | Alcance `210px` | Status: `deep_bleed` | VFX: `pvfx:shadow/blood-slash`

#### [Boss] Manticora (Boss) (`manticora`)
- **Base:** Lv 151 | Escala: `0.52` | Spawns no mapa: `1` | Respawn: `220s` | Comportamento: `aggressive`
- **Atributos:** HP `174600` | ATK `2709` | MATK `1950` | DEF `575` | MDEF `540` | Vel. Mov `144` | CD Ataque `880ms` | Alcance `84px` | Crit `5%` | Esquiva `0%` | EXP `125400` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 20%, DebuffRes 40%, -30% Mágico, slowImmune, poisonImmune, bleedImmune
- **Regras / Debuffs / Mecânicas:** onAttack@70%: manticore_poison | onTimer@5400ms: manticore_poison | onTimer@6200ms: applyEffectArea(antiheal 5000ms)
- **Descrição / Passiva:** BOSS LENDÁRIO: A criatura mais mortal! Imune a Veneno/Sangramento/Lentidão, -30% dano mágico; Toxina Letal (execução instantânea aos 5 stacks atravessando escudos); Ferroada Letal e Salva de Ferrões (Corta-Cura 50%).
- **Skills:**
  - `skill1` **Ferroada Letal**: fórmula `a.atk * 2.35` | CD `5200ms` | Alcance `230px` | Status: `manticore_poison` | VFX: `pvfx:shadow/blood-slash`
  - `skill2` **Salva de Ferrões e Bote**: fórmula `a.atk * 2.00` | CD `6000ms` | Alcance `240px` | Status: `antiheal` | VFX: `pvfx:status/poison-cloud`

### Mapa: Torre dos Ventos de Ofieri (`torre_dos_ventos_de_ofieri`)
- **Cap./Expansão:** Cap. 5 (Ofieri) | **Faixa:** Lv 135–150 | **Resolução:** 1376x768 | **Spawns:** 6

#### [Normal] Sílfide Arcana (`silfide_arcana`)
- **Base:** Lv 142 | Escala: `0.34` | Spawns no mapa: `4` | Respawn: `40s` | Comportamento: `aggressive`
- **Atributos:** HP `28740` | ATK `1200` | MATK `2034` | DEF `470` | MDEF `505` | Vel. Mov `150` | CD Ataque `950ms` | Alcance `145px` | Crit `5%` | Esquiva `30%` | EXP `22210` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 10%, DebuffRes 15%, -25% Físico
- **Regras / Debuffs / Mecânicas:** onAttack@35%: applyEffect(silence 1500ms) + knockback
- **Descrição / Passiva:** Esquiva 30% e velocidade alta; -25% dano físico; chance de Silêncio (1.5s) e Empurrão.
- **Skills:**
  - `skill1` **Rajada Arcana**: fórmula `a.matk * 1.60` | CD `4400ms` | Alcance `165px` | Status: `silence` | VFX: `pvfx:wind/wind-slash-wave`

#### [Mini-Boss] Peryton (Mini-Boss) (`peryton`)
- **Base:** Lv 147 | Escala: `0.44` | Spawns no mapa: `1` | Respawn: `135s` | Comportamento: `aggressive`
- **Atributos:** HP `114550` | ATK `2602` | MATK `1650` | DEF `523` | MDEF `505` | Vel. Mov `142` | CD Ataque `1050ms` | Alcance `76px` | Crit `5%` | Esquiva `25%` | EXP `53300` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 15%, DebuffRes 50%
- **Regras / Debuffs / Mecânicas:** onTimer@15000ms: clone | onAttack@40%: applyEffect(fear 1000ms) + applyEffect(bleed 4000ms) | onTimer@6000ms: applyEffect(vulnerability 5000ms)
- **Descrição / Passiva:** MINI-BOSS: Esquiva 25%, -50% duração de CC; Sombra Distorcida (gera clone a cada 15s); Galope Espectral (Medo 1s + Sangramento) e Investida Sombria (Maldição +20% dano 5s).
- **Skills:**
  - `skill1` **Galope Espectral**: fórmula `a.atk * 2.00` | CD `5000ms` | Alcance `210px` | Status: `fear` | VFX: `pvfx:shadow/blood-slash`
  - `skill2` **Investida Sombria**: fórmula `a.atk * 2.05` | CD `5800ms` | Alcance `200px` | Status: `vulnerability` | VFX: `pvfx:arcane/blink-dash`

#### [Boss] Djinn (Boss) (`djinn`)
- **Base:** Lv 152 | Escala: `0.52` | Spawns no mapa: `1` | Respawn: `220s` | Comportamento: `aggressive`
- **Atributos:** HP `176800` | ATK `1950` | MATK `2820` | DEF `560` | MDEF `581` | Vel. Mov `140` | CD Ataque `1050ms` | Alcance `195px` | Crit `5%` | Esquiva `0%` | EXP `127000` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 20%, DebuffRes 60%, -50% Físico, stunImmune, slowImmune, knockbackImmune, poisonImmune, bleedImmune
- **Regras / Debuffs / Mecânicas:** onTimer@5200ms: applyEffectArea(silence 2000ms) + drain_energy | onTimer@6500ms: pull
- **Descrição / Passiva:** BOSS LENDÁRIO: -50% dano físico puro, imune a Veneno/Sangramento/Stun/Lentidão/Empurrão; Teleporta a cada 6s; Barreira de Adaptação Dinâmica (75% res. ao último tipo); Tempestade dos Desejos (Silêncio 2s) e Vórtice Planar (Puxão).
- **Skills:**
  - `skill1` **Tempestade dos Desejos**: fórmula `a.matk * 2.15` | CD `5000ms` | Alcance `240px` | Status: `silence` | VFX: `pvfx:lightning/arc-discharge`
  - `skill2` **Vórtice Planar**: fórmula `a.matk * 2.05` | CD `6200ms` | Alcance `220px` | Status: `exhaustion` | VFX: `pvfx:wind/wind-slash-wave`

### Monstros / World Bosses Sem Spawn Fixo em Mapa

#### [Normal] Vaca (`vaca`)
- **Base:** Lv 1 | Escala: `1.45` | Spawns no mapa: `0` | Respawn: `40s` | Comportamento: `passive`
- **Atributos:** HP `200` | ATK `0` | MATK `10` | DEF `5` | MDEF `6` | Vel. Mov `35` | CD Ataque `3000ms` | Alcance `35px` | Crit `5%` | Esquiva `0%` | EXP `12` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 5%, DebuffRes 5%

#### [Normal] Porco (`porco`)
- **Base:** Lv 1 | Escala: `2.063` | Spawns no mapa: `0` | Respawn: `40s` | Comportamento: `passive`
- **Atributos:** HP `130` | ATK `0` | MATK `10` | DEF `3` | MDEF `6` | Vel. Mov `40` | CD Ataque `3000ms` | Alcance `35px` | Crit `5%` | Esquiva `0%` | EXP `10` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 5%, DebuffRes 5%

#### [Normal] Ovelha (`ovelha`)
- **Base:** Lv 1 | Escala: `2.063` | Spawns no mapa: `0` | Respawn: `40s` | Comportamento: `passive`
- **Atributos:** HP `110` | ATK `0` | MATK `10` | DEF `2` | MDEF `6` | Vel. Mov `40` | CD Ataque `3000ms` | Alcance `35px` | Crit `5%` | Esquiva `0%` | EXP `10` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 5%, DebuffRes 5%

#### [Normal] Cão da Caçada Selvagem (`cerberus_cacada`)
- **Base:** Lv 40 | Escala: `0.33` | Spawns no mapa: `0` | Respawn: `75s` | Comportamento: `passive`
- **Atributos:** HP `8861` | ATK `336` | MATK `218` | DEF `131` | MDEF `132` | Vel. Mov `106` | CD Ataque `1350ms` | Alcance `42px` | Crit `5%` | Esquiva `0%` | EXP `936` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 20%, DebuffRes 25%
- **Regras / Debuffs / Mecânicas:** onHit@35%: apply_status + shout
- **Descrição / Passiva:** Cão da Caçada Selvagem: 35% de chance ao sofrer ataque de contra-atacar com rajada gélida aplicando Congelamento (freeze).
- **Skills:**
  - `skill1` **Garra Gélida**: fórmula `a.atk * 1.45 - b.def * 0.6` | CD `4500ms` | Alcance `55px` | Status: `none` | VFX: `anim_Claw`
  - `skill2` **Sopro Gélido da Caçada**: fórmula `a.atk * 1.6 - b.mdf * 0.5` | CD `9500ms` | Alcance `130px` | Status: `freeze` | VFX: `anim_Ice3`

#### [Boss] Caseiro — Caretaker (World Boss) (`caseiro`)
- **Base:** Lv 80 | Escala: `0.85` | Spawns no mapa: `0` | Respawn: `3600s` | Comportamento: `aggressive`
- **Atributos:** HP `103660` | ATK `260` | MATK `210` | DEF `165` | MDEF `155` | Vel. Mov `98` | CD Ataque `1450ms` | Alcance `78px` | Crit `5%` | Esquiva `0%` | EXP `35000` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 55%, DebuffRes 65%
- **Regras / Debuffs / Mecânicas:** onTimer@8000ms: lifesteal_rng | onAttack@55%: applyEffect(bleed 5500ms) | onAttack@40%: applyEffect(armor_shred 4500ms) | onAttack@35%: applyEffect(weaken 4000ms) | onAttack@35%: knockback
- **Descrição / Passiva:** WORLD BOSS (5x Fetulho): Dano moderado com forte pressão de Sangramento, Quebra de Armadura, Fraqueza e Knockback.
- **Skills:**
  - `skill1` **Ceifa das Almas**: fórmula `a.atk * 1.15 - b.def * 0.4` | CD `7000ms` | Alcance `140px` | Status: `weaken` | VFX: `anim_Absorb`
  - `skill2` **Golpe do Jardineiro**: fórmula `a.atk * 1.25 - b.def * 0.4` | CD `8500ms` | Alcance `170px` | Status: `knockback` | VFX: `anim_Earth5`
  - `skill3` **Varredura da Pá**: fórmula `a.atk * 1.2 - b.def * 0.4` | CD `6000ms` | Alcance `150px` | Status: `bleed` | VFX: `anim_SlashSpecial3`

#### [Boss] Volet Meir — Mãe Imortal (World Boss) (`volet_meir`)
- **Base:** Lv 85 | Escala: `0.85` | Spawns no mapa: `0` | Respawn: `3600s` | Comportamento: `aggressive`
- **Atributos:** HP `310980` | ATK `230` | MATK `275` | DEF `170` | MDEF `195` | Vel. Mov `102` | CD Ataque `1400ms` | Alcance `110px` | Crit `5%` | Esquiva `0%` | EXP `65000` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 60%, DebuffRes 75%, -30% Mágico
- **Regras / Debuffs / Mecânicas:** onTimer@100%: summon | onAttack@55%: applyEffect(weaken 5000ms) | onAttack@40%: applyEffect(fear 2500ms) | onAttack@50%: applyEffect(slow 4000ms) | onAttack@40%: applyEffect(confusion_slow 3500ms)
- **Descrição / Passiva:** WORLD BOSS (15x Fetulho): Dano moderado com forte controle de grupo (Medo, Fraqueza, Lentidão, Confusão e invocações).
- **Skills:**
  - `skill1` **Influência Maligna**: fórmula `a.mat * 1.15 - b.mdf * 0.4` | CD `7500ms` | Alcance `220px` | Status: `weaken` | VFX: `anim_StateChaos`
  - `skill2` **Manifestação dos Pesadelos**: fórmula `a.mat * 1.15 - b.mdf * 0.4` | CD `14000ms` | Alcance `190px` | Status: `fear` | VFX: `anim_Darkness5`
  - `skill3` **Grito da Mãe Imortal**: fórmula `a.mat * 1.25 - b.mdf * 0.4` | CD `8500ms` | Alcance `210px` | Status: `confusion_slow` | VFX: `anim_StateDeath`

#### [Boss] Ruehin — Demônio Antigo (World Boss) (`ruehin`)
- **Base:** Lv 90 | Escala: `0.85` | Spawns no mapa: `0` | Respawn: `3600s` | Comportamento: `aggressive`
- **Atributos:** HP `621960` | ATK `295` | MATK `290` | DEF `190` | MDEF `185` | Vel. Mov `110` | CD Ataque `1300ms` | Alcance `88px` | Crit `5%` | Esquiva `0%` | EXP `110000` | Ouro Base `0 (via drop)`
- **Resistências / Imunidades:** CritRes 65%, DebuffRes 70%, -25% Mágico
- **Regras / Debuffs / Mecânicas:** onAttack@60%: applyEffect(burn 5500ms) | onAttack@50%: applyEffect(bleed 5500ms) | onAttack@45%: applyEffect(armor_shred 4500ms) | onAttack@35%: applyEffect(fear 2200ms) | onAttack@45%: knockback
- **Descrição / Passiva:** WORLD BOSS (30x Fetulho): Dano justo para grupos com intensa pressão de Queimadura, Sangramento, Quebra de Defesa, Medo e Knockback.
- **Skills:**
  - `skill1` **Ruptura Sobrenatural**: fórmula `a.mat * 1.25 - b.mdf * 0.4` | CD `7000ms` | Alcance `200px` | Status: `burn` | VFX: `anim_Fire4`
  - `skill2` **Fúria Demoníaca**: fórmula `a.atk * 1.2 - b.def * 0.4` | CD `9500ms` | Alcance `150px` | Status: `bleed` | VFX: `anim_ClawSpecial2`
  - `skill3` **Investida Abissal**: fórmula `a.atk * 1.3 - b.def * 0.4` | CD `8000ms` | Alcance `180px` | Status: `knockback` | VFX: `anim_Earth5`
