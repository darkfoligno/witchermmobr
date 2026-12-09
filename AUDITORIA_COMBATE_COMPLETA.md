# Auditoria Completa de Combate — The Witcher MMO 2D

*Gerado automaticamente por inspeção direta do banco `database/local.db` e do código-fonte do servidor/cliente (somente leitura).*

---

## SEÇÃO 1 — RESUMO EXECUTIVO

| Bloco Auditado | Esperado | Encontrado | ✅ REAL | ⚠️ PARCIAL | ❌ FAKE / SÓ JSON | ❌ AUSENTE |
|---|---:|---:|---:|---:|---:|---:|
| Monstros & Bosses (Lotes 1–3) | 32 | 32 | 25 | 7 | 0 | 0 |
| Checklist de Mecânicas Complexas de Monstros | 19 | 19 | 12 | 6 | 1 | 0 |
| Heróis (184 Skills Slots 1–8 + 23 Modos `[Z]`) | 23 (184 skills, 0 Slot 9) | 23 (184 skills, 0 Slot 9) | 23 | 0 | 0 | 0 |
| `effect_type` Únicos nas 184 Skills | 73 | 73 | 73 | 0 | 0 | 0 |
| **TOTAL GERAL AUDITADO** | — | — | **133** | **13** | **1** | **0** |

- **Fórmulas das 184 skills:** `184/184` válidas (sem erro/NaN em Lv 1 e Lv 50).
- **Animações das 184 skills:** `184/184` existem na tabela `animations` (138 entradas) e `86/184` têm ponte direta em `SKILL_PROCEDURAL_VFX` (`VFXManager.js`).
- **Modos Exclusivos `[Z]`:** `23/23` heróis cadastrados em `HeroStances.js`, integrados na HUD (`UIManager.js:1408`), Socket (`socketHandlers.js:857`) e aplicados no servidor (`Player.js:181` + `CombatSystem.js:101`).

---

## SEÇÃO 2 — AUDITORIA DOS 32 MONSTROS & 10 BOSSES (BANCO × CÓDIGO REAL)

### 2.1 Tabela Completa dos 32 Monstros
| ID | Nome | LV | Behavior | Boss | HP | ATK | DEF | Skills (CD) | Special Behaviors (Chaves) | Spawns Mapas | Status |
|---|---|---:|---|---|---:|---:|---:|---|---|---:|---|
| `lobo` | Lobo Selvagem | 2 | `aggressive` | Não | 160 | 28 | 6 | Mordida (4000ms) | physDodgeChance, lowHpDoubleCrit | 23 | ✅ REAL |
| `urso` | Urso | 5 | `passive` | Não | 580 | 38 | 26 | Golpe Físico Pesado (5000ms) | sem passiva | 4 | ✅ REAL |
| `grifo` | Grifo (Boss) | 7 | `passive` | Sim | 1350 | 56 | 22 | Golpe Físico Perfurante (6000ms) | physDodgeChance | 1 | ✅ REAL |
| `rato` | Rato | 2 | `aggressive` | Não | 65 | 14 | 3 | Mordida Séptica (4000ms) | rules | 15 | ✅ REAL |
| `afogador` | Afogador | 6 | `aggressive` | Não | 360 | 36 | 14 | Garras de Lodo (4500ms) | waterTerrainDmgMult, rules | 11 | ⚠️ PARCIAL |
| `aparicao` | Aparição | 9 | `passive` | Não | 520 | 34 | 38 | Toque Maldito (5500ms) | physBlockChance, rules | 14 | ✅ REAL |
| `damadapeste` | Dama da Peste (Boss) | 13 | `passive` | Sim | 2150 | 46 | 36 | Maldição Pestilenta (4500ms); Nuvem de Veneno (11000ms) | physBlockChance, rules | 1 | ✅ REAL |
| `barghest` | Barghest | 15 | `passive` | Não | 760 | 48 | 24 | Chama Espectral (5000ms) | physDodgeChance, magicDmgReductionPct, assistNearbyOnDeath, rules | 12 | ✅ REAL |
| `jenny_dos_bosques` | Jenny dos Bosques (Boss) | 20 | `passive` | Sim | 3100 | 60 | 34 | Lamento Paralisante (4500ms); Duplicação Espectral (22000ms) | cloneMechanic, rules | 1 | ✅ REAL |
| `harpia` | Harpia | 17 | `passive` | Não | 680 | 78 | 20 | Rasante Inevitável (4500ms) | physDodgeChance, rules | 18 | ⚠️ PARCIAL |
| `carnical` | Carniçal | 20 | `passive` | Não | 1250 | 82 | 32 | Garras Vorazes (4500ms) | lifestealPercent, rules | 7 | ✅ REAL |
| `cocatriz` | Cocatriz (Boss) | 28 | `passive` | Sim | 4600 | 126 | 46 | Investida Perfurante (6500ms); Golpe de Asa e Cauda (10000ms) | physDodgeChance, rules | 1 | ✅ REAL |
| `carnical_atroz` | Carniçal Atroz | 30 | `passive` | Não | 2100 | 112 | 64 | Garra Atroz (4500ms) | reflectDamagePercent, rules | 15 | ✅ REAL |
| `barroso` | Barroso (Mucknixer) | 25 | `aggressive` | Não | 1180 | 102 | 26 | Corte Lamacento (4000ms) | bleedBonusDmgPct, rules | 9 | ✅ REAL |
| `bruxasepulcral` | Bruxa Sepulcral (Boss) | 37 | `passive` | Sim | 6800 | 155 | 58 | Golpe Duplo (5500ms); Língua Venenosa (10000ms) | multiTargetDeathDoubleDmg, rules | 1 | ✅ REAL |
| `golem` | Golem | 40 | `passive` | Não | 4200 | 92 | 110 | Abalo Rúnico (6000ms) | nonCritDmgMult, rules | 0 | ✅ REAL |
| `gargula` | Gárgula | 33 | `passive` | Não | 2950 | 88 | 96 | Esmagar Armadura (5500ms) | defenseScaling, regenIfNotKilledSec | 0 | ⚠️ PARCIAL |
| `ekkimu` | Ekkimu (Boss) | 45 | `passive` | Sim | 9400 | 185 | 72 | Garra Sangrenta (5000ms); Investida Sônica (9000ms) | speedScaling, critCheckRegenBar, rules | 1 | ⚠️ PARCIAL |
| `nekker` | Nekker | 38 | `aggressive` | Não | 2150 | 140 | 50 | Emboscada de Bando (4000ms) | fullHpBonusDmgPct, physBlockChance, assistNearbyOnAggro | 17 | ✅ REAL |
| `aracnaquintinosa` | Aracna Quitinosa (Mini-Boss) | 44 | `passive` | Sim | 6200 | 168 | 82 | Teia Paralisante (7000ms); Golpe Oportunista (6000ms) | debuffBonus, counterPoisonChance, rushParalyzedTarget, rules | 1 | ✅ REAL |
| `arachna` | Aracna Venenosa (Mini-Boss) | 45 | `passive` | Sim | 6500 | 164 | 74 | Jato de Ácido (7000ms); Névoa Tóxica (11000ms) | pullFleeingTarget, rules | 1 | ✅ REAL |
| `harrisi` | Harrisi (Boss) | 47 | `passive` | Sim | 11200 | 196 | 88 | Teia & Jato Ácido (7500ms); Combustão Venenosa (12000ms) | debuffBonus, counterPoisonChance, rushParalyzedTarget, pullFleeingTarget, poisonCombustion, rules | 1 | ✅ REAL |
| `pantera` | Pantera Negra | 40 | `passive` | Não | 2250 | 162 | 48 | Salto Felino (3500ms) | physDodgeChance | 0 | ✅ REAL |
| `sucubo` | Súcubo | 47 | `passive` | Não | 3650 | 164 | 60 | Toque Sonífero (6000ms); Encanto Mágico (14000ms) | rules | 0 | ✅ REAL |
| `bruxaquatica` | Bruxa Aquática | 51 | `aggressive` | Não | 4100 | 178 | 68 | Bola de Lama (7500ms) | rules | 0 | ✅ REAL |
| `endriuga` | Endriúga | 48 | `passive` | Não | 3450 | 175 | 76 | Ferrão Venenoso (4500ms) | rules | 0 | ✅ REAL |
| `guerreiroendriuga` | Guerreiro Endriúga | 51 | `passive` | Não | 4350 | 192 | 90 | Pinça Debilitante (5000ms) | lowHpDoubleCrit, rules | 0 | ✅ REAL |
| `liche` | Liche Ancestral (Boss) | 55 | `passive` | Sim | 15800 | 168 | 86 | Raízes Emergentes (9000ms); Sombra da Floresta Antiga (22000ms) | magicHitStackAtkPct, rules | 0 | ⚠️ PARCIAL |
| `fiend` | Demônio — Fiend (Boss) | 60 | `passive` | Sim | 19500 | 265 | 112 | Hipnose Mágica (9000ms); Impacto Brutal (10000ms) | rules | 0 | ⚠️ PARCIAL |
| `fetulho` | Fetulho (Boss) | 66 | `passive` | Sim | 24000 | 280 | 120 | Maldição do Fetulho (8000ms); Invocação Abissal / Dreno Vital (12000ms) | phaseBars, secretSkipToLastBarIfMapCleared, reflectDamagePercent, rules | 0 | ⚠️ PARCIAL |
| `necroso` | Necroso | 56 | `passive` | Não | 4600 | 210 | 80 | Miasma Necrótico (5000ms) | deathExplodeTargetHpPct, fireInstantKillExplode, rules | 0 | ✅ REAL |
| `aparicaonoturna` | Aparição Noturna | 58 | `passive` | Não | 5100 | 165 | 84 | Distorção Noturna (5500ms); Miragem Lunar (16000ms) | physBlockChance, cloneMechanic, rules | 0 | ✅ REAL |

### 2.2 Checklist Rigoroso das Mecânicas Complexas
| Mecânica | Status | Referência no Código | Observação Honesta |
|---|---|---|---|
| `physBlockChance` (Aparição, Dama da Peste, Nekker, Aparição Noturna) | ✅ REAL | `src/game/Monster.js:730`, `src/game/CombatSystem.js:784` | Anula dano físico/arma no servidor com chance configurada e emite `blocked: true`. |
| `physDodgeChance` (Pantera Negra, Lobo, Grifo, Barghest, Harpia, Cocatriz) + Ataque Inevitável (Harpia) | ⚠️ PARCIAL | `src/game/Monster.js:730`, `src/game/Player.js:588` | `physDodgeChance` é REAL no monstro. Porém o 'ataque físico inevitável' da Harpia NÃO possui flag para ignorar `dodgeChance` do jogador em `Player.takeDamage`. |
| `magicDmgReductionPct` (Barghest) e `nonCritDmgMult` (Golem 50% não-crítico) | ✅ REAL | `src/game/Monster.js:757`, `src/game/Monster.js:760`, `src/game/CombatSystem.js:775` | Ambos aplicados diretamente em `Monster.takeDamage` recebendo `isMagic` e `options.isCrit` do `CombatSystem`. |
| `waterTerrainDmgMult` (Afogador 2.0x em água) | ⚠️ PARCIAL | `src/game/GameEngine.js:371` | Código em `GameEngine.js` lê `mData.waterZones`, porém **0 mapas** no banco possuem `waterZones` demarcadas (nunca ativa em jogo até cadastrar zonas de água nos mapas). |
| `bleedBonusDmgPct` (Barroso), `fullHpBonusDmgPct` (Nekker), `debuffBonus` (Aracna Quitinosa/Harrisi) | ✅ REAL | `src/game/GameEngine.js:376`, `src/game/GameEngine.js:379`, `src/game/GameEngine.js:388` | Todos calculados em `GameEngine.handleMonsterAttack` consultando `player.buffs` e `player.hp >= player.maxHp`. |
| `defenseScaling` (Gárgula) e `speedScaling` (Ekkimu) | ✅ REAL | `src/game/GameEngine.js:382`, `src/game/GameEngine.js:385` | Adicionam bônus escalado pela DEF e velocidade do jogador em `GameEngine.handleMonsterAttack`. |
| `increase_cooldown` (Aparição, Aparição Noturna, Liche Ancestral) | ✅ REAL | `src/game/Monster.js:907`, `src/game/Player.js:205` | Aumenta cooldown das skills 2..8 em X segundos ou dobra 1 skill aleatória (`doubleOneSkill`). |
| `force_hero_switch` + Ciclo Sequencial de 3 Golpes (Demônio — Fiend) | ⚠️ PARCIAL | `src/game/GameEngine.js:1781`, `src/game/Monster.js:914` | `force_hero_switch` (troca forçada + dobra CD de troca p/ 20s) e `debuff_resistance: 100` são REAIS. Porém o ciclo no banco usa 3 timers independentes (`9s/18s/27s`) com cura fixa de `14%` (não RNG 5%–20% nem fila estrita `1→2→3`). |
| `charm_ally_attack` (Súcubo — ataca aliado no automático por 10s) | ✅ REAL | `src/game/Monster.js:922`, `src/game/GameEngine.js:197` | Aplica buff quando `damageContributors.size > 1` e o loop em `GameEngine.update` golpeia o aliado mais próximo a cada 1.2s por 10s. |
| `cloneMechanic` (Jenny divide HP; Aparição Noturna cura ao bater no clone errado) | ✅ REAL | `src/game/GameEngine.js:1748`, `src/game/Monster.js:114` | Jenny divide `boss.hp / 2` com o clone; clone errado da Aparição Noturna cura 15% do boss pai e se dissolve ao sofrer ataque. |
| `regenIfNotKilledSec` (Gárgula 160s) e `critCheckRegenBar` (Ekkimu 40s / janela 30s) | ⚠️ PARCIAL | `src/game/Monster.js:424`, `src/game/Monster.js:431` | Lógica autoritativa 100% REAL no servidor (timer 160s e janela 40s/30s com detecção de `options.isCrit` e `latestShout`). Parcial apenas porque não há barra visual dedicada na HUD do cliente (apenas grito flutuante). |
| `assistNearbyOnAggro` (Nekker) e `assistNearbyOnDeath` (Barghest) | ✅ REAL | `src/game/Monster.js:396`, `src/game/GameEngine.js:566` | Ambos puxam monstros vivos da mesma espécie no raio (`320px` / `360px`) para o combate. |
| `pullFleeingTarget`, `counterPoisonChance`, `rushParalyzedTarget`, `poisonCombustion` (Aracnas & Harrisi) | ✅ REAL | `src/game/Monster.js:452`, `src/game/Monster.js:777`, `src/game/Monster.js:552`, `src/game/Monster.js:112` | Todos ativos no servidor: puxão com `correct_position`, contra-veneno, corrida `1.85x` em paralisados e janela `3x` de combustão tóxica em `GameEngine.handleMonsterAttack`. |
| `multiTargetDeathDoubleDmg` (Bruxa Sepulcral) e `magicHitStackAtkPct` (Liche +5% cumulativo) | ✅ REAL | `src/game/GameEngine.js:391`, `src/game/Monster.js:767` | `combatDeathsCount` incrementa em `handlePlayerDeath` e `magicHitStacks` acumula até 20 stacks (+100%) ao levar dano mágico. |
| `Liche Ancestral`: 3 faixas de HP (100–70% raízes, 69–35% 6 Lobos + TP, <34% intangível 20s + cura 50% se matar) | ⚠️ PARCIAL | `src/game/Monster.js:985`, `src/game/GameEngine.js:1710` | Raízes + dobra CD, invocação de 6 Lobos + teleporte e invisibilidade 20s são REAIS. Porém `healPercent: 50` na regra `<34%` cura imediatamente ao ativar a faixa, em vez de condicionar a abater um jogador durante os 20s; e `invisibility` do monstro não bloqueia dano (apenas oculta). |
| `Fetulho`: `phaseBars: 3`, `necro_antiheal`, Fase 2 (recuo + confusão/slow + boss máx. 2), Fase 3 (dreno 5–20%), `secretSkipToLastBarIfMapCleared` | ⚠️ PARCIAL | `src/game/Monster.js:815`, `src/game/GameEngine.js:1684`, `src/game/Player.js:200` | 3 barras, `necro_antiheal` (limpo ao morrer), trava de máx. 2 bosses invocados por 30s, `lifesteal_rng` 5–20% e `secretSkipToLastBarIfMapCleared` são REAIS. Porém as regras em `special_behaviors.rules` não filtram por `currentPhaseBar` (disparam em todas as fases) e a Fase 2 não executa recuo de grids. |
| `Necroso`: `fireInstantKillExplode` e `deathExplodeTargetHpPct` (15% HP atual) | ✅ REAL | `src/game/Monster.js:717`, `src/game/GameEngine.js:550` | Golpes de fogo detectados em `CombatSystem.js` (`isFire`) causam IK instantâneo e `handleMonsterDeath` explode retirando 15% do HP atual do matador. |
| `Bruxa Aquática`: `blind` (50% miss 20s) e `Guerreiro Endriuga`: `lowHpDoubleCrit` | ✅ REAL | `src/game/CombatSystem.js:676`, `src/game/GameEngine.js:397` | `blind` gera 50% de miss no `CombatSystem` e `lowHpDoubleCrit` aplica golpe crítico `1.85x` abaixo de 40% HP. |
| Coluna `monsters.skills` (`skill1` / `skill2` com fórmula/VFX próprios) | ❌ FAKE / SÓ JSON | `src/game/Monster.js:410` | A coluna `monsters.skills` (`skill1`/`skill2`) é salva no banco e exibida no `/admin`, mas **nenhum código em `Monster.js` ou `GameEngine.js` lê ou executa `template.skills`** — o combate dos monstros executa apenas o ataque básico + `special_behaviors.rules`. |

---

## SEÇÃO 3 — AUDITORIA DAS 184 HABILIDADES DOS 23 HERÓIS

### 3.1 Matriz dos 23 Heróis
| Herói | Slots (1–8 / Sem 9) | Fórmulas (Lv1 & Lv50) | Anims na Tabela | Ponte `SKILL_PROCEDURAL_VFX` | 2 Modos Exclusivos `[Z]` | Status |
|---|---|---|---|---|---|---|
| `cerys` | 8 (1–8 ok, sem 9) | 8/8 | 8/8 | 2/8 | ✅ ESCUDO / FÚRIA | ✅ REAL |
| `ciri` | 8 (1–8 ok, sem 9) | 8/8 | 8/8 | 6/8 | ✅ ZIREAEL / ANCESTRAL | ✅ REAL |
| `dandelion` | 8 (1–8 ok, sem 9) | 8/8 | 8/8 | 6/8 | ✅ BALADA / SÁTIRA | ✅ REAL |
| `dettlaff` | 8 (1–8 ok, sem 9) | 8/8 | 8/8 | 1/8 | ✅ NOBRE / BESTA | ✅ REAL |
| `dijkstra` | 8 (1–8 ok, sem 9) | 8/8 | 8/8 | 2/8 | ✅ REDE / SUJO | ✅ REAL |
| `eskel` | 8 (1–8 ok, sem 9) | 8/8 | 8/8 | 7/8 | ✅ GUARDA / SINAIS | ✅ REAL |
| `filippa` | 8 (1–8 ok, sem 9) | 8/8 | 8/8 | 3/8 | ✅ ARQUIMAGA / CORUJA | ✅ REAL |
| `fringilla` | 8 (1–8 ok, sem 9) | 8/8 | 8/8 | 2/8 | ✅ ILUSÃO / TOUSSAINT | ✅ REAL |
| `geralt` | 8 (1–8 ok, sem 9) | 8/8 | 8/8 | 8/8 | ✅ RÁPIDO / FORTE | ✅ REAL |
| `hjalmar` | 8 (1–8 ok, sem 9) | 8/8 | 8/8 | 5/8 | ✅ GIGANTES / FRENESI | ✅ REAL |
| `keira` | 8 (1–8 ok, sem 9) | 8/8 | 8/8 | 5/8 | ✅ TROVÃO / LÂMPADA | ✅ REAL |
| `lambert` | 8 (1–8 ok, sem 9) | 8/8 | 8/8 | 7/8 | ✅ BOMBAS / LÂMINA | ✅ REAL |
| `letho` | 8 (1–8 ok, sem 9) | 8/8 | 8/8 | 6/8 | ✅ REGICIDA / COLOSSO | ✅ REAL |
| `morkvarg` | 8 (1–8 ok, sem 9) | 8/8 | 8/8 | 0/8 | ✅ FOME / FERA | ✅ REAL |
| `olgierd` | 8 (1–8 ok, sem 9) | 8/8 | 8/8 | 3/8 | ✅ REDÂNIA / PEDRA | ✅ REAL |
| `priscilla` | 8 (1–8 ok, sem 9) | 8/8 | 8/8 | 5/8 | ✅ CANÇÃO / ACORDE | ✅ REAL |
| `regis` | 8 (1–8 ok, sem 9) | 8/8 | 8/8 | 2/8 | ✅ CIRURGIÃO / SANGUE | ✅ REAL |
| `shani` | 8 (1–8 ok, sem 9) | 8/8 | 8/8 | 3/8 | ✅ TRIAGEM / TOXINAS | ✅ REAL |
| `syanna` | 8 (1–8 ok, sem 9) | 8/8 | 8/8 | 1/8 | ✅ INTRIGA / FÁBULAS | ✅ REAL |
| `triss` | 8 (1–8 ok, sem 9) | 8/8 | 8/8 | 4/8 | ✅ SODDEN / METEORO | ✅ REAL |
| `vlodimir` | 8 (1–8 ok, sem 9) | 8/8 | 8/8 | 0/8 | ✅ GALANTE / FANTASMA | ✅ REAL |
| `yennefer` | 8 (1–8 ok, sem 9) | 8/8 | 8/8 | 4/8 | ✅ ARETUZA / PROIBIDA | ✅ REAL |
| `zoltan` | 8 (1–8 ok, sem 9) | 8/8 | 8/8 | 4/8 | ✅ MAHAKAM / SIHIL | ✅ REAL |

### 3.2 Tabela de Todos os `effect_type` Únicos (73 tipos)
| `effect_type` | Qtd Skills | Exemplo | Referência no Servidor | Status | Observação |
|---|---:|---|---|---|---|
| `armor_shred` | 7 | `cerys_6` | `src/game/CombatSystem.js:652` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `bleed` | 9 | `ciri_2` | `src/game/CombatSystem.js:655` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `bleed_amp` | 1 | `morkvarg_5` | `src/game/CombatSystem.js:732` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `blind` | 6 | `dettlaff_3` | `src/game/CombatSystem.js:666` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `blink` | 6 | `ciri_1` | `src/game/CombatSystem.js:37` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `blood_transfusion` | 1 | `regis_8` | `src/game/CombatSystem.js:25` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `buff_atk_speed` | 3 | `dandelion_2` | `src/game/CombatSystem.js:26` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `burn` | 8 | `eskel_5` | `src/game/CombatSystem.js:738` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `chain_lightning` | 1 | `keira_1` | `src/game/CombatSystem.js:552` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `chain_lightning_4` | 1 | `keira_4` | `src/game/CombatSystem.js:552` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `cleanse_and_atk_buff` | 1 | `hjalmar_3` | `src/game/CombatSystem.js:22` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `cleanse_and_energy` | 1 | `olgierd_8` | `src/game/CombatSystem.js:23` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `cleanse_and_heal` | 3 | `regis_3` | `src/game/CombatSystem.js:17` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `cleanse_and_shield` | 1 | `fringilla_5` | `src/game/CombatSystem.js:9` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `cleanse_heal_aoe` | 1 | `priscilla_6` | `src/game/CombatSystem.js:18` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `crit_bonus_poisoned` | 1 | `syanna_6` | `src/game/CombatSystem.js:655` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `crit_if_debuffed` | 1 | `dandelion_7` | `src/game/CombatSystem.js:651` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `crit_if_marked` | 1 | `dijkstra_8` | `src/game/CombatSystem.js:652` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `damage` | 10 | `cerys_8` | `src/game/CombatSystem.js:83` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `damage_reduction` | 1 | `olgierd_6` | `src/game/CombatSystem.js:441` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `dash` | 5 | `ciri_4` | `src/game/CombatSystem.js:38` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `dash_crit_ready` | 1 | `syanna_2` | `src/game/CombatSystem.js:39` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `decoy_explosion` | 1 | `fringilla_2` | `src/game/CombatSystem.js:573` | ✅ REAL | Aplica dano inicial + 2 pulsos agendados em área (`setTimeout`) + VFX procedural em `VFXManager.js`. |
| `detonate_traps` | 1 | `lambert_5` | `src/game/CombatSystem.js:738` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `drain` | 4 | `dettlaff_7` | `src/game/CombatSystem.js:603` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `execute` | 1 | `letho_6` | `src/game/CombatSystem.js:729` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `fear` | 2 | `dettlaff_8` | `src/game/CombatSystem.js:868` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `freeze` | 2 | `lambert_7` | `src/game/CombatSystem.js:851` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `giant_slayer` | 1 | `hjalmar_6` | `src/game/CombatSystem.js:726` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `heal` | 1 | `keira_7` | `src/game/CombatSystem.js:14` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `heal_and_aoe_damage` | 2 | `dandelion_6` | `src/game/CombatSystem.js:514` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `heal_and_atk_buff` | 1 | `geralt_8` | `src/game/CombatSystem.js:20` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `heal_and_cc_immune` | 1 | `zoltan_7` | `src/game/CombatSystem.js:21` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `heal_over_time` | 4 | `dandelion_8` | `src/game/CombatSystem.js:16` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `invulnerable` | 2 | `ciri_3` | `src/game/CombatSystem.js:109` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `knockback` | 9 | `ciri_5` | `src/game/CombatSystem.js:915` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `knockback_and_party_def` | 1 | `zoltan_6` | `src/game/CombatSystem.js:454` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `knockback_and_retreat` | 1 | `lambert_3` | `src/game/CombatSystem.js:43` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `leap_slow` | 1 | `hjalmar_2` | `src/game/CombatSystem.js:40` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `lifesteal_aoe` | 1 | `dettlaff_6` | `src/game/CombatSystem.js:604` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `lifesteal_buff` | 1 | `hjalmar_7` | `src/game/CombatSystem.js:24` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `lifesteal_party_aoe` | 1 | `regis_6` | `src/game/CombatSystem.js:608` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `magic_shred` | 1 | `yennefer_8` | `src/game/CombatSystem.js:840` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `magic_weapon_buff` | 1 | `ciri_7` | `src/game/CombatSystem.js:28` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `mass_heal_immunity` | 1 | `shani_6` | `src/game/CombatSystem.js:19` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `multi_blink_crit` | 1 | `ciri_6` | `src/game/CombatSystem.js:501` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `multi_hit` | 2 | `olgierd_5` | `src/game/CombatSystem.js:535` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `parry` | 2 | `eskel_7` | `src/game/CombatSystem.js:11` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `pierce_crit` | 3 | `geralt_6` | `src/game/CombatSystem.js:647` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `poison` | 3 | `lambert_8` | `src/game/CombatSystem.js:655` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `poison_and_antiheal` | 1 | `shani_5` | `src/game/CombatSystem.js:909` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `poison_and_slow` | 1 | `keira_5` | `src/game/CombatSystem.js:903` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `poison_weapon_buff` | 1 | `syanna_3` | `src/game/CombatSystem.js:29` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `pull` | 1 | `filippa_5` | `src/game/CombatSystem.js:922` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `reflect` | 1 | `cerys_7` | `src/game/CombatSystem.js:10` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `retreat_cleanse` | 1 | `shani_7` | `src/game/CombatSystem.js:42` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `retreat_slow` | 1 | `dandelion_4` | `src/game/CombatSystem.js:41` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `reveal_and_shred` | 1 | `keira_3` | `src/game/CombatSystem.js:641` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `root` | 4 | `dettlaff_4` | `src/game/CombatSystem.js:738` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `shield` | 8 | `cerys_3` | `src/game/CombatSystem.js:7` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `shield_and_stun` | 1 | `lambert_6` | `src/game/CombatSystem.js:444` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `shield_cc_immune` | 1 | `letho_2` | `src/game/CombatSystem.js:8` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `silence` | 2 | `filippa_6` | `src/game/CombatSystem.js:865` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `slow` | 9 | `cerys_2` | `src/game/CombatSystem.js:738` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `speed_buff` | 1 | `morkvarg_7` | `src/game/CombatSystem.js:27` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `spin_cc_immune` | 1 | `hjalmar_5` | `src/game/CombatSystem.js:438` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `stealth` | 2 | `fringilla_3` | `src/game/CombatSystem.js:13` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `stun` | 13 | `cerys_1` | `src/game/CombatSystem.js:834` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `summon_minions` | 1 | `dijkstra_3` | `src/game/CombatSystem.js:573` | ✅ REAL | Aplica dano inicial + 2 pulsos agendados em área (`setTimeout`) + VFX procedural em `VFXManager.js`. |
| `taunt` | 5 | `cerys_5` | `src/game/CombatSystem.js:840` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `undying` | 1 | `morkvarg_6` | `src/game/CombatSystem.js:12` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `vulnerability` | 2 | `dijkstra_2` | `src/game/CombatSystem.js:652` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |
| `weaken` | 3 | `eskel_2` | `src/game/CombatSystem.js:874` | ✅ REAL | Handler autoritativo presente em `CombatSystem.js`. |

---

## SEÇÃO 4 — ITENS PENDENTES REAIS (GAPS IDENTIFICADOS NA AUDITORIA)
1. **`monsters.skills` (`skill1`/`skill2`) não é lida em combate** (`❌ FAKE / SÓ JSON`): hoje o servidor só dispara ataque básico + `special_behaviors.rules`.
2. **`waterZones` ausente nos JSONs de mapas** (`⚠️ PARCIAL`): o código de `waterTerrainDmgMult` em `GameEngine.js` está pronto, mas nenhum mapa tem `waterZones` demarcado.
3. **Fetulho (`phaseBars: 3`)** (`⚠️ PARCIAL`): as regras de `special_behaviors.rules` não filtram por `currentPhaseBar` e a Fase 2 não executa recuo de grids.
4. **Liche Ancestral (<34% HP)** (`⚠️ PARCIAL`): a cura de 50% dispara imediatamente ao cruzar 34% em vez de exigir abate durante os 20s, e `invisibility` não torna o monstro intangível a dano.
5. **Demônio (ciclo fixo 1→2→3)** (`⚠️ PARCIAL`): os 3 timers (`9s/18s/27s`) podem coincidir em vez de fila estrita, e a cura está fixa em 14% em vez de RNG 5%–20%.
6. **Harpia (ataque inevitável)** (`⚠️ PARCIAL`): falta flag para ignorar `dodgeChance` do jogador em `Player.takeDamage`.
7. **Gárgula / Ekkimu (UI de contador/barra)** (`⚠️ PARCIAL`): lógica 100% real no servidor, mas feedback no cliente é apenas texto flutuante (`latestShout`), sem barra visual dedicada na HUD.
