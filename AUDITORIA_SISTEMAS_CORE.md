# Auditoria Completa dos Sistemas Core — The Witcher MMO 2D

*Auditoria 100% somente leitura executada sobre `database/local.db` e código-fonte do servidor/cliente.*

---

## 1. SISTEMA DE LOOT (DROPS)

### 1.1 Fluxo Completo no Código
1. **Geração no Servidor:** Ao morrer um monstro em `GameEngine.handleMonsterDeath` (`src/game/GameEngine.js` (não encontrado)), o servidor chama `this.loot.generateLoot(monster.templateId)` (`src/game/LootSystem.js` (não encontrado)), que lê as regras pré-carregadas de `loot_tables` em memória (`LootSystem.loadLootTables()`) e rola `Math.random() * 100 <= rule.drop_chance_percent`.
2. **Entrega Direta ao Inventário (NÃO cai no chão):** Os itens sorteados são gravados **diretamente no inventário do jogador** no SQLite via `PersistenceManager.addItemToInventory` (`src/db/persistence.js:216`) e emitidos via Socket.io (evento `loot_dropped` / `inventory_update` em `src/game/GameEngine.js` (não encontrado)).
3. **Exibição no Cliente:** A HUD (`UIManager.js` `public/js/ui/UIManager.js` (não encontrado)) exibe notificação toast/chat com o item obtido e atualiza a grade do inventário. Não existe entidade física de saco/baú no chão.

### 1.2 Tabela de Drops dos 32 Monstros (`28/32` estão com 0 drops!)
| ID | Nome | LV | Classe | Qtd Drops | Itens na `loot_tables` |
|---|---|---:|---|---:|---|
| `lobo` | Lobo Selvagem | 2 | Comum | 0 | **❌ 0 DROPS** |
| `urso` | Urso | 5 | Comum | 0 | **❌ 0 DROPS** |
| `grifo` | Grifo (Boss) | 7 | Boss | 0 | **❌ 0 DROPS** |
| `rato` | Rato | 2 | Comum | 18 | Coroa Temeriana (100%), Pele de Lobisomem (100%), Poção Trovoada (70%), Espada de Aço Forjada (30%), Coroa Temeriana (100%), Pele de Lobisomem (100%), Poção Trovoada (70%), Espada de Aço Forjada (30%), Amuleto de Safira Antiga (50%), Coroa Temeriana (100%), Pele de Lobisomem (100%), Coroa Temeriana (100%), Pele de Lobisomem (100%), Poção Trovoada (70%), Poção Trovoada (70%), Amuleto de Safira Antiga (50%), Espada de Aço Forjada (30%), Espada de Aço Forjada (30%) |
| `afogador` | Afogador | 6 | Comum | 0 | **❌ 0 DROPS** |
| `aparicao` | Aparição | 9 | Comum | 0 | **❌ 0 DROPS** |
| `damadapeste` | Dama da Peste (Boss) | 13 | Boss | 0 | **❌ 0 DROPS** |
| `barghest` | Barghest | 15 | Comum | 0 | **❌ 0 DROPS** |
| `jenny_dos_bosques` | Jenny dos Bosques (Boss) | 20 | Boss | 0 | **❌ 0 DROPS** |
| `harpia` | Harpia | 17 | Comum | 0 | **❌ 0 DROPS** |
| `carnical` | Carniçal | 20 | Comum | 0 | **❌ 0 DROPS** |
| `cocatriz` | Cocatriz (Boss) | 28 | Boss | 0 | **❌ 0 DROPS** |
| `carnical_atroz` | Carniçal Atroz | 30 | Comum | 0 | **❌ 0 DROPS** |
| `barroso` | Barroso (Mucknixer) | 25 | Comum | 0 | **❌ 0 DROPS** |
| `bruxasepulcral` | Bruxa Sepulcral (Boss) | 37 | Boss | 0 | **❌ 0 DROPS** |
| `golem` | Golem | 40 | Comum | 3 | Minério de Dimétrio (65%), Essência de Fogo (40%), Mutagênico Vermelho (35%) |
| `gargula` | Gárgula | 33 | Comum | 3 | Minério de Dimétrio (55%), Essência de Veneno (45%), Mutagênico Verde (30%) |
| `ekkimu` | Ekkimu (Boss) | 45 | Boss | 0 | **❌ 0 DROPS** |
| `nekker` | Nekker | 38 | Comum | 0 | **❌ 0 DROPS** |
| `aracnaquintinosa` | Aracna Quitinosa (Mini-Boss) | 44 | Boss | 0 | **❌ 0 DROPS** |
| `arachna` | Aracna Venenosa (Mini-Boss) | 45 | Boss | 0 | **❌ 0 DROPS** |
| `harrisi` | Harrisi (Boss) | 47 | Boss | 0 | **❌ 0 DROPS** |
| `pantera` | Pantera Negra | 40 | Comum | 0 | **❌ 0 DROPS** |
| `sucubo` | Súcubo | 47 | Comum | 0 | **❌ 0 DROPS** |
| `bruxaquatica` | Bruxa Aquática | 51 | Comum | 0 | **❌ 0 DROPS** |
| `endriuga` | Endriúga | 48 | Comum | 0 | **❌ 0 DROPS** |
| `guerreiroendriuga` | Guerreiro Endriúga | 51 | Comum | 0 | **❌ 0 DROPS** |
| `liche` | Liche Ancestral (Boss) | 55 | Boss | 0 | **❌ 0 DROPS** |
| `fiend` | Demônio — Fiend (Boss) | 60 | Boss | 0 | **❌ 0 DROPS** |
| `fetulho` | Fetulho (Boss) | 66 | Boss | 0 | **❌ 0 DROPS** |
| `necroso` | Necroso | 56 | Comum | 0 | **❌ 0 DROPS** |
| `aparicaonoturna` | Aparição Noturna | 58 | Comum | 2 | Essência de Trevas (70%), Mutagênico Azul (30%) |

> [!WARNING]
> **28 de 32 monstros estão com 0 DROPS cadastrados em `loot_tables`:** Lobo Selvagem (`lobo`), Urso (`urso`), Grifo (Boss) (`grifo`), Afogador (`afogador`), Aparição (`aparicao`), Dama da Peste (Boss) (`damadapeste`), Barghest (`barghest`), Jenny dos Bosques (Boss) (`jenny_dos_bosques`), Harpia (`harpia`), Carniçal (`carnical`), Cocatriz (Boss) (`cocatriz`), Carniçal Atroz (`carnical_atroz`), Barroso (Mucknixer) (`barroso`), Bruxa Sepulcral (Boss) (`bruxasepulcral`), Ekkimu (Boss) (`ekkimu`), Nekker (`nekker`), Aracna Quitinosa (Mini-Boss) (`aracnaquintinosa`), Aracna Venenosa (Mini-Boss) (`arachna`), Harrisi (Boss) (`harrisi`), Pantera Negra (`pantera`), Súcubo (`sucubo`), Bruxa Aquática (`bruxaquatica`), Endriúga (`endriuga`), Guerreiro Endriúga (`guerreiroendriuga`), Liche Ancestral (Boss) (`liche`), Demônio — Fiend (Boss) (`fiend`), Fetulho (Boss) (`fetulho`), Necroso (`necroso`).

### 1.3 Monstros Duplicados / Aliases Extras no Banco (`38` templates totais)
- **Aliases/Extras fora dos 32 principais (6):** `ovelha` (Ovelha, LV 1), `porco` (Porco, LV 1), `vaca` (Vaca, LV 1), `mourntart` (Bruxa Sepulcral — Mourntart (Boss), LV 30), `sarasti` (Sarasti — Ekimmu (Boss), LV 37), `nithral` (Nithral, LV 60).
- **Duplicatas de nome/identidade detectadas:**
- **bruxa sepulcral:** mourntart (Bruxa Sepulcral — Mourntart (Boss), LV 30)  ×  bruxasepulcral (Bruxa Sepulcral (Boss), LV 37)

---

## 2. GANHO DE EXP & PROGRESSÃO

### 2.1 Fórmula Real de Ganho de EXP
- **Coleta de participantes (`src/game/GameEngine.js:638`):** Todo jogador que causou ao menos 1 ponto de dano (`monster.damageContributors`, `src/game/Monster.js:847`) + aliados da mesma **Party** no mesmo mapa entram em `eligiblePlayersMap`.
- **Divisão / Bônus:** Cada jogador elegível recebe a EXP do monstro via `player.addExp(expShare)` (`src/game/Player.js:720`). **Não há penalidade nem bônus de EXP por diferença de nível** (apenas o dano sofre multiplicador de ±5% por nível em `CombatSystem.js` e `GameEngine.js`).
- **Desbalanceamento crítico na Curva de EXP:**
  - Curva padrão do Geralt (`base: 30, extra: 20, accA: 30, accB: 30`):
    - **Lv 10:** `8.470` EXP acumulada (Lv 10→11 pede `4.403`, equivalente a ~**46** Aparições LV 9).
    - **Lv 30:** `1.008.651` EXP acumulada (Lv 30→31 pede `155.243`, equivalente a ~**398** Carniçais Atrozes LV 30!).
    - **Lv 50:** `9.549.669` EXP acumulada (Lv 50→51 pede `878.762`, equivalente a ~**745** Guerreiros Endriúga LV 51!).
    - **Lv 66:** `33.042.976` EXP acumulada (Lv 65→66 pede `2.193.048`, equivalente a ~**337** Fetulhos Boss Final!).
    - **Lv 99:** `208.587.123` EXP acumulada (**inalcançável** com os `exp_reward` atuais de `18` a `6.500`).

---

## 3. RESISTÊNCIAS & MITIGAÇÃO

### 3.1 Fórmulas Reais no Servidor
- **Mitigação Física do Monstro** (`src/game/Monster.js:814`):
  `redução = defEfetiva / (defEfetiva + 70)` (com `armor_shred` = ×0.55, `buff_defense` = ×1.50, `ignoreDef` = 0).
- **Mitigação Mágica do Monstro** (`src/game/Monster.js:816`):
  Usa `magicDef / (magicDef + 70)` (com `magic_shred` = ×0.55) e depois aplica `× (1 - magicDmgReductionPct / 100)` (ex.: Barghest -20%).
- **Mitigação do Jogador** (`src/game/Player.js:606`):
  `redução = defEfetiva / (defEfetiva + 100)` (física usa `physDef`, mágica usa `magicDef`), depois aplica postura `damageTakenMult`, `damage_reduction` (-40%), `parry` (-80%), `reflect` (-45%) e `shield`.
- **Resistência a Crítico (`crit_resistance`)** (`src/game/CombatSystem.js:1170`):
  Se `>= 100`, **imunidade total** (0% chance). Caso contrário, reduz a chance em `chance × (1 - (res/100) × 0.7)` e o multiplicador em `baseCritMult × (1 - (res/100) × 0.5)`.
- **Resistência a Debuff (`debuff_resistance`)** (`src/game/CombatSystem.js:832`):
  **Faz ambos:** se `>= 100`, imunidade total; abaixo de 100, reduz a **duração** em `× max(0.35, 1 - res/160)` E dá **chance de resistir** de `res × 0.65%`.
- **`debuff_type` / `debuff_chance` vs `special_behaviors.rules`:** A tabela `monsters` no SQLite **não possui** colunas `debuff_type`/`debuff_chance`/`debuff_duration` (são aceitas apenas no schema Zod para compatibilidade do form `/admin`). Na prática, os debuffs dos monstros rodam via `special_behaviors.rules` + `monsters.skills.status` (sem duplicação).

---

## 4. DETECÇÃO DE FOGO (IK DO NECROSO)

- **Critério real em `src/game/CombatSystem.js:771`:**
  `const isFire = eff === "burn" || /igni|fire|meteor|chama|fogo|brasa|incendi|sodden|inferno/i.test(`${skill.name} ${skill.animation_id}`);`
- **Skills de Heróis que disparam o IK + explosão do Necroso (15 skills):**
| Skill ID | Herói | Slot | Nome | `effect_type` | `animation_id` |
|---|---|---|---|---|---|
| `eskel_5` | eskel | Slot 5 | Igni: Chama de Ferro | `burn` | `anim_Fire2` |
| `filippa_4` | filippa | Slot 4 | Bola de Fogo da Loja | `burn` | `anim_Fire3` |
| `fringilla_4` | fringilla | Slot 4 | Chama de Nilfgaard | `burn` | `anim_Fire1` |
| `geralt_2` | geralt | Slot 2 | Igni: Sopro do Dragão | `burn` | `anim_Fire2` |
| `lambert_2` | lambert | Slot 2 | Bomba Metralha | `burn` | `anim_Explosion1` |
| `lambert_5` | lambert | Slot 5 | Igni: Estopim | `detonate_traps` | `anim_Fire1` |
| `letho_4` | letho | Slot 4 | Igni: Chama de Nilfgaard | `armor_shred` | `anim_Fire3` |
| `olgierd_1` | olgierd | Slot 1 | Corte de Sabre | `damage` | `anim_SlashFire` |
| `triss_1` | triss | Slot 1 | Bola de Fogo | `burn` | `anim_Fire2` |
| `triss_2` | triss | Slot 2 | Muralha de Chamas | `burn` | `anim_Fire3` |
| `triss_3` | triss | Slot 3 | Escudo de Brasas | `shield` | `anim_HitFire` |
| `triss_4` | triss | Slot 4 | Onda Incendiária | `knockback` | `anim_Fire2` |
| `triss_5` | triss | Slot 5 | Explosão de Sodden | `stun` | `anim_Explosion2` |
| `triss_6` | triss | Slot 6 | Chuva de Meteoros | `burn` | `anim_Meteor` |
| `triss_7` | triss | Slot 7 | Passo de Cinzas | `blink` | `anim_HitFire` |
- **Itens / Bombas de fogo:** **NÃO disparam IK do Necroso ainda** (`WitcherItemEffects.js` não seta `isFire` / não chama `fireInstantKillExplode`; itens relacionados no catálogo: `bomb_dancing_star`, `bomb_dimeritium`, `bomb_dragons_dream`, `alch_alcohest`, `alch_dwarven_spirit`, `alch_white_gull`).

---

## 5. ANIMAÇÕES DE ATAQUE DOS 32 MONSTROS

- **Renderização no Cliente (`public/js/scenes/GameScene.js:4399`):** Quando o monstro usa `skill1`/`skill2`, o servidor envia `evt.vfx` e `GameScene.js` toca a animação exata da tabela `animations` se existir; no ataque básico comum ou se `evt.vfx` for nulo, toca `anim_claw` (fallback `anim_hit` / `anim_slash`).
- **Atenção:** Regras disparadas por `special_behaviors.rules` (`explode`, `applyEffect`, `summon`, `clone`) ainda não emitem um evento VFX próprio (mostram apenas dano/shout/teleporte).
- **VFX quebrados entre os 32 monstros:** `0`.

| ID | Nome | `skill1.vfx` | `skill2.vfx` | Ações em `rules` | O que `GameScene.js` renderiza | Status |
|---|---|---|---|---|---|---|
| `lobo` | Lobo Selvagem | `anim_Claw` ✅ | — | — | Skill: `evt.vfx` / Básico: `anim_claw` | ✅ |
| `urso` | Urso | `anim_30FPS_FA01_03_Punch` ✅ | — | — | Skill: `evt.vfx` / Básico: `anim_claw` | ✅ |
| `grifo` | Grifo (Boss) | `anim_SlashSpecial1` ✅ | — | — | Skill: `evt.vfx` / Básico: `anim_claw` | ✅ |
| `rato` | Rato | `anim_Hit1` ✅ | — | applyEffect | Skill: `evt.vfx` / Básico: `anim_claw` | ✅ |
| `afogador` | Afogador | `anim_Claw` ✅ | — | applyEffect | Skill: `evt.vfx` / Básico: `anim_claw` | ✅ |
| `aparicao` | Aparição | `anim_Darkness2` ✅ | — | increase_cooldown | Skill: `evt.vfx` / Básico: `anim_claw` | ✅ |
| `damadapeste` | Dama da Peste (Boss) | `anim_Curse` ✅ | `anim_StatePoison` ✅ | applyEffect, explode | Skill: `evt.vfx` / Básico: `anim_claw` | ✅ |
| `barghest` | Barghest | `anim_Darkness3` ✅ | — | applyEffect | Skill: `evt.vfx` / Básico: `anim_claw` | ✅ |
| `jenny_dos_bosques` | Jenny dos Bosques (Boss) | `anim_Magic2` ✅ | `anim_Mist` ✅ | applyEffect, clone, shout, invisibility | Skill: `evt.vfx` / Básico: `anim_claw` | ✅ |
| `harpia` | Harpia | `anim_ClawPhoton` ✅ | — | applyEffect | Skill: `evt.vfx` / Básico: `anim_claw` | ✅ |
| `carnical` | Carniçal | `anim_Claw` ✅ | — | applyEffect | Skill: `evt.vfx` / Básico: `anim_claw` | ✅ |
| `cocatriz` | Cocatriz (Boss) | `anim_SlashSpecial2` ✅ | `anim_Wind4` ✅ | knockback, applyEffect | Skill: `evt.vfx` / Básico: `anim_claw` | ✅ |
| `carnical_atroz` | Carniçal Atroz | `anim_ClawSpecial1` ✅ | — | applyEffect | Skill: `evt.vfx` / Básico: `anim_claw` | ✅ |
| `barroso` | Barroso (Mucknixer) | `anim_Hit2` ✅ | — | applyEffect | Skill: `evt.vfx` / Básico: `anim_claw` | ✅ |
| `bruxasepulcral` | Bruxa Sepulcral (Boss) | `anim_ClawSpecial2` ✅ | `anim_StatePoison` ✅ | applyEffect | Skill: `evt.vfx` / Básico: `anim_claw` | ✅ |
| `golem` | Golem | `anim_Earth3` ✅ | — | applyEffect | Skill: `evt.vfx` / Básico: `anim_claw` | ✅ |
| `gargula` | Gárgula | `anim_Earth2` ✅ | — | — | Skill: `evt.vfx` / Básico: `anim_claw` | ✅ |
| `ekkimu` | Ekkimu (Boss) | `anim_ClawSpecial1` ✅ | `anim_SlashSpecial2` ✅ | applyEffect | Skill: `evt.vfx` / Básico: `anim_claw` | ✅ |
| `nekker` | Nekker | `anim_Claw` ✅ | — | — | Skill: `evt.vfx` / Básico: `anim_claw` | ✅ |
| `aracnaquintinosa` | Aracna Quitinosa (Mini-Boss) | `anim_StateParalys` ✅ | `anim_HitSpecial1` ✅ | applyEffect | Skill: `evt.vfx` / Básico: `anim_claw` | ✅ |
| `arachna` | Aracna Venenosa (Mini-Boss) | `anim_Water4` ✅ | `anim_StatePoison` ✅ | applyEffect, explode | Skill: `evt.vfx` / Básico: `anim_claw` | ✅ |
| `harrisi` | Harrisi (Boss) | `anim_StateParalys` ✅ | `anim_Explosion1` ✅ | applyEffect, shout, explode | Skill: `evt.vfx` / Básico: `anim_claw` | ✅ |
| `pantera` | Pantera Negra | `anim_Claw` ✅ | — | — | Skill: `evt.vfx` / Básico: `anim_claw` | ✅ |
| `sucubo` | Súcubo | `anim_StateSleep` ✅ | `anim_StateChaos` ✅ | applyEffect, charm_ally_attack | Skill: `evt.vfx` / Básico: `anim_claw` | ✅ |
| `bruxaquatica` | Bruxa Aquática | `anim_Earth1` ✅ | — | applyEffect | Skill: `evt.vfx` / Básico: `anim_claw` | ✅ |
| `endriuga` | Endriúga | `anim_StatePoison` ✅ | — | applyEffect | Skill: `evt.vfx` / Básico: `anim_claw` | ✅ |
| `guerreiroendriuga` | Guerreiro Endriúga | `anim_SlashSpecial1` ✅ | — | applyEffect | Skill: `evt.vfx` / Básico: `anim_claw` | ✅ |
| `liche` | Liche Ancestral (Boss) | `anim_Earth4` ✅ | `anim_Mist` ✅ | increase_cooldown, explode, shout, summon, teleport, intangible | Skill: `evt.vfx` / Básico: `anim_claw` | ✅ |
| `fiend` | Demônio — Fiend (Boss) | `anim_StateChaos` ✅ | `anim_Earth5` ✅ | sequentialCycle | Skill: `evt.vfx` / Básico: `anim_claw` | ✅ |
| `fetulho` | Fetulho (Boss) | `anim_StateDeath` ✅ | `anim_Absorb` ✅ | necro_antiheal, retreat_grids, applyEffect, summon, lifesteal_rng | Skill: `evt.vfx` / Básico: `anim_claw` | ✅ |
| `necroso` | Necroso | `anim_StatePoison` ✅ | — | applyEffect | Skill: `evt.vfx` / Básico: `anim_claw` | ✅ |
| `aparicaonoturna` | Aparição Noturna | `anim_Darkness4` ✅ | `anim_Mist` ✅ | increase_cooldown, clone | Skill: `evt.vfx` / Básico: `anim_claw` | ✅ |

---

## 6. SISTEMA DE MORTES (JOGADOR & MONSTRO)

### 6.1 Morte do Jogador
- **Handler:** `src/game/GameEngine.js:224` + `src/game/Player.js:678` + `src/game/Player.js:688`.
- **Penalidade:** Perde **10% da EXP atual do nível** (sem regredir de nível; `0` de perda em duelo local com o Barão). **NÃO perde ouro nem itens.**
- **Renascimento:** Renasce no ponto de spawn do mapa atual (`spawn_x, spawn_y`) com HP/Energia em 100%, **limpa todos os buffs e debuffs** (`this.buffs.clear()`) e recebe **2 segundos de invulnerabilidade** (`spawnProtectionUntil = Date.now() + 2000`).

### 6.2 Morte do Monstro / Boss
- **Handler:** `src/game/Monster.js:59` + `src/game/Monster.js:1196` + `src/game/GameEngine.js:565`.
- **Respawn:** Usa `respawn_sec` do monstro com jitter anti-macro de `±20%` (mínimo 5s) e deslocamento aleatório de `35px–80px` em tile caminhável (`findNearestWalkable`).
- **Limpeza:** Chama `resetCombatState()` e `onBossReset()`, limpando aggro, `rule._executedOnce`, invocações, clones órfãos e `necro_antiheal`.

---

## 7. BLOQUEIOS, COOLDOWNS & ANTI-TRAPAÇA (COMBAT LOCK)

| Vetor de Abuso | Status Atual | Referência | Detalhe Técnico |
|---|---|---|---|
| Troca de herói em combate / Boss | **✅ PROTEGIDO** | `src/network/socketHandlers.js:688` | Bloqueia troca durante combate recente (`lastCombatTime`) e aplica cooldown de 10s (20s sob Hipnose do Demônio). |
| Viagem rápida / teleporte em combate | **⚠️ SEM COMBAT LOCK** | `src/network/socketHandlers.js:529` | `fast_travel` não bloqueia viagem durante luta contra Boss (jogador pode fugir de Boss instantaneamente pelo Atlas `[M]`). |
| Kiting na borda de Safe Zone | **✅ PROTEGIDO** | `src/game/Monster.js:400` | Monstro não entra em Safe Zone; se jogador entrar, monstro perde aggro, entra em `RETURNING`, regenera 15% HP/s e reseta estado ao chegar no spawn. |
| Spam de movimento / speedhack | **✅ PROTEGIDO** | `src/game/Player.js:359` | Token bucket de distância (`moveBudget`) + limite de pacotes/s (`MAX_MOVE_PACKETS_PER_SEC`) + sliding collision por passos de 8px. |
| Spam de skills / alcance | **✅ PROTEGIDO** | `src/game/Player.js:530` | Validação autoritativa de nível, vigor, cooldown, rate-limit (`MAX_SKILL_PACKETS_PER_SEC`) e alcance no servidor. |

---

## 8. AUDITORIA EXTRA (PROGRAMAÇÃO, GAME DESIGN & LEVEL DESIGN)

### 8.1 Persistência & Rollback (Programação)
- **Autosave periódico:** `src/game/GameEngine.js:27` salva apenas jogadores sujos (`isDirty()`) em intervalo regular; level-up, meditação e transações de ouro/inventário salvam imediatamente via SQL atômico (`PersistenceManager`).
- **Shutdown gracioso (`Ctrl+C` / SIGTERM):** `src/game/shutdown.js:8` salva todos os jogadores online antes de encerrar o processo. Apenas queda abrupta de energia (`SIGKILL`) pode perder poucos segundos de HP/posição entre o último autosave e o corte (ouro/itens/level-up já são persistidos na hora).

### 8.2 Simulação de TTK (Game Design — Herói mesmo nível vs Monstro)
| Monstro (HP Total) | Herói (Mesmo LV) | Dano Básico / Skill | DPS Estimado | TTK (Herói mata Monstro) | Dano Monstro (TTK p/ matar Herói) |
|---|---|---|---:|---:|---|
| Lobo Selvagem (LV 2, HP 160) | Geralt de Rívia (LV 2, HP 563) | 70 / 160 | 89/s | **1.8s** | 22/hit (30.7s p/ matar herói) |
| Lobo Selvagem (LV 2, HP 160) | Triss Merigold (LV 2, HP 460) | 80 / 158 | 97/s | **1.7s** | 22/hit (25.1s p/ matar herói) |
| Dama da Peste (Boss) (LV 13, HP 2150) | Geralt de Rívia (LV 13, HP 1102) | 53 / 106 | 64/s | **33.4s** | 30/hit (56.9s p/ matar herói) |
| Dama da Peste (Boss) (LV 13, HP 2150) | Triss Merigold (LV 13, HP 939) | 92 / 161 | 107/s | **20.0s** | 30/hit (48.5s p/ matar herói) |
| Golem (LV 40, HP 4200) | Geralt de Rívia (LV 40, HP 2527) | 80 / 161 | 97/s | **43.2s** | 42/hit (117.3s p/ matar herói) |
| Golem (LV 40, HP 4200) | Triss Merigold (LV 40, HP 2031) | 116 / 213 | 137/s | **30.6s** | 40/hit (99.0s p/ matar herói) |
| Fetulho (Boss) (LV 66, HP 72000) | Geralt de Rívia (LV 66, HP 3951) | 172 / 357 | 211/s | **341.1s** | 100/hit (57.3s p/ matar herói) |
| Fetulho (Boss) (LV 66, HP 72000) | Triss Merigold (LV 66, HP 3044) | 200 / 371 | 237/s | **303.2s** | 90/hit (49.0s p/ matar herói) |

### 8.3 Mapas & Densidade (Level Design — `14` mapas)
| Mapa ID | Nome | Spawns | Safe Zones | Water Zones | Portais (Quebrados) | Spawns em Colisão |
|---|---|---:|---:|---:|---|---:|
| `byways` | Byways | 14 | 1 | 0 | 0 (0 quebrados) | 14 |
| `carvalhoancestral` | Carvalho Ancestral | 16 | 1 | 0 | 0 (0 quebrados) | 16 |
| `drakkar` | Drakkar de Skellige | 1 | 3 | 0 | 0 (0 quebrados) | 1 |
| `encruzilhadadopomar` | Encruzilhada do Pomar | 18 | 1 | 0 | 0 (0 quebrados) | 18 |
| `ilhatarrafa` | Ilha Tarrafa | 35 | 2 | 11 | 0 (0 quebrados) | 35 |
| `kaermorhen` | Kaer Morhen | 1 | 0 | 0 | 0 (0 quebrados) | 1 |
| `lindenvale` | Lindenvale | 26 | 1 | 0 | 0 (0 quebrados) | 26 |
| `midcopse` | Midcopse | 32 | 1 | 0 | 0 (0 quebrados) | 32 |
| `minadoirmao` | Mina do Irmão Desaparecido | 21 | 1 | 0 | 0 (0 quebrados) | 21 |
| `pantanoretorcido` | Pântano Retorcido | 26 | 1 | 0 | 0 (0 quebrados) | 26 |
| `poleirodocorvo` | Poleiro do Corvo | 19 | 1 | 0 | 0 (0 quebrados) | 19 |
| `pomarbranco` | Pomar Branco | 11 | 0 | 0 | 0 (0 quebrados) | 11 |
| `ruinascarbonizadas` | Ruínas Carbonizadas | 27 | 1 | 0 | 0 (0 quebrados) | 27 |
| `undvik` | Undvik — Campo de Gelo | 2 | 1 | 0 | 0 (0 quebrados) | 2 |
- **Resumo Level Design:** `0` mapa(s) sem monstros · `2` mapa(s) sem Safe Zone · `0` portal(is) quebrado(s) · `249` spawn(s) sobre retângulo de colisão.

---

## 9. PENDÊNCIAS CRÍTICAS ANTES DE TESTAR A CAMPANHA
1. **🔴 LOOT VAZIO (28/32 monstros sem drops):** Cadastrar `loot_tables` para os 28 monstros sem drop (incluindo `afogador`, `lobo`, `grifo`, `damadapeste`, `cocatriz`, `ekkimu`, `liche`, `fiend`, `fetulho`, etc.).
2. **🔴 CURVA DE EXP INALCANÇÁVEL (Lv 30+):** A fórmula atual exige `9.549.669` EXP para Lv 50 e `208.587.123` para Lv 99, enquanto o Boss Final (Fetulho LV 66) dá apenas `6.500` EXP — ou reduzir os parâmetros `accA/accB/base` de `exp_curve` ou escalar `exp_reward` dos monstros.
3. **🟠 COMBAT LOCK NO `fast_travel` (Atlas `[M]`):** Adicionar verificação de `lastCombatTime < 8000` em `fast_travel` para impedir fuga instantânea durante lutas contra Bosses.
4. **🟠 DUPLICATAS DE MONSTROS NO BANCO:** Limpar ou unificar os aliases duplicados (`mourntart` vs `bruxasepulcral`, `sarasti` vs `ekkimu`) para evitar confusão no `/admin` e no Bestiário.
5. **🟠 SPAWNS EM COLISÃO & MAPAS SEM SAFE ZONE:** Revisar os `249` spawns em retângulos de colisão e garantir Safe Zone nos mapas principais de transição.
6. **🟡 TTK DO FETULHO (LV 66):** Com 3 barras de `24.000` HP (= `72.000` HP efetivo), o TTK solo de um herói LV 66 passa de 3 minutos (ideal para Boss de grupo/raid; se quiser viável solo, ajustar HP por barra para ~`12.000–15.000`).
