# AUDITORIA DE NPCs COMPLEXOS & GUIA DO PAINEL `/admin`
> Gerado por inspeção 100% somente leitura em 2026-12-06T06:05:21.167Z. **Zero alterações feitas no jogo.**

## 1. RAIO-X DOS NPCs COMPLEXOS & DEMAIS NPCs

### 1.1 Handlers de NPCs / Interações no Servidor (`src/network/socketHandlers.js`)
- `shop_buy` (`src/network/socketHandlers.js:2077`)
- `shop_sell` (`src/network/socketHandlers.js:2165`)
- `quest_sync` (`src/network/socketHandlers.js:2331`)
- `quest_accept` (`src/network/socketHandlers.js:2381`)
- `quest_turn_in` (`src/network/socketHandlers.js:2436`)
- `avallach_portal_list` (`src/network/socketHandlers.js:2516`)
- `avallach_wild_hunt_boss` (`src/network/socketHandlers.js:2556`)
- `ves_daily_interact` (`src/network/socketHandlers.js:2689`)
- `gaunter_meta_inspect` (`src/network/socketHandlers.js:2762`)
- `gaunter_riddle_get` (`src/network/socketHandlers.js:2796`)
- `gaunter_riddle_answer` (`src/network/socketHandlers.js:2833`)
- `gaunter_wish_status` (`src/network/socketHandlers.js:2882`)
- `gaunter_wish_choose` (`src/network/socketHandlers.js:2892`)
- `gaunter_cards_list` (`src/network/socketHandlers.js:2963`)
- `gaunter_cards_trade` (`src/network/socketHandlers.js:2972`)
- `barao_duel_start` (`src/network/socketHandlers.js:2995`)
- `barao_world_boss_check` (`src/network/socketHandlers.js:3052`)
- `npc_support_heal` (`src/network/socketHandlers.js:3096`)
- `npc_teleport_pomar` (`src/network/socketHandlers.js:3117`)
- `crach_train_info` (`src/network/socketHandlers.js:3129`)
- `crach_train_start` (`src/network/socketHandlers.js:3148`)
- `crach_train_claim` (`src/network/socketHandlers.js:3181`)
- `crach_drakkar_enter` (`src/network/socketHandlers.js:3205`)

### 1.2 Gaunter O'Dimm — Raio-X Completo
- **Referências no código:** Servidor (50 linhas, início em `src/network/socketHandlers.js:2120`) | Cliente (1 linhas, início em `public/js/ui/UIManager.js:5114`).
- **Eventos Socket registrados:** `gaunter_meta_inspect` (L2762), `gaunter_riddle_get` (L2796), `gaunter_riddle_answer` (L2833), `gaunter_wish_status` (L2882), `gaunter_wish_choose` (L2892), `gaunter_cards_list` (L2963), `gaunter_cards_trade` (L2972).
- **Cartas de Gwent cadastradas no banco (`items`):** 15 itens (`gwent_cerys` (Carta de Gwent da Cerys), `gwent_dettlaff` (Carta de Gwent do Dettlaff), `gwent_dijkstra` (Carta de Gwent de Sigismund Dijkstra), `gwent_fringilla` (Carta de Gwent de Fringilla Vigo), `gwent_hjalmar` (Carta de Gwent do Hjalmar), `gwent_letho` (Carta de Gwent do Letho), `gwent_morkvarg` (Carta de Gwent do Morkvarg), `gwent_philippa` (Carta de Gwent da Filippa Eilhart), `gwent_priscilla` (Carta de Gwent da Priscilla), `gwent_regis` (Carta de Gwent do Régis), `gwent_shani` (Carta de Gwent da Shani), `gwent_syanna` (Carta de Gwent da Syanna), ...).
- **Trecho-chave de mecânicas do Gaunter no servidor:**
  - `src/network/socketHandlers.js:2120`: `const fakeRichActive = currentPlayer._gaunterFakeRichUntil && Date.now() < currentPlayer._gaunterFakeRichUntil;`
  - `src/network/socketHandlers.js:2761`: `// 3. GAUNTER O'DIMM: Metagame (4ª parede), 30 Enigmas Canônicos e Troca de Cartas Gwent`
  - `src/network/socketHandlers.js:2762`: `socket.on("gaunter_meta_inspect", async () => {`
  - `src/network/socketHandlers.js:2796`: `socket.on("gaunter_riddle_get", () => {`
  - `src/network/socketHandlers.js:2833`: `socket.on("gaunter_riddle_answer", async ({ optionIndex } = {}) => {`
  - `src/network/socketHandlers.js:2882`: `socket.on("gaunter_wish_status", async () => {`
  - `src/network/socketHandlers.js:2887`: `try { return JSON.parse(row.flags || "{}").gaunter_wish_date === today; } catch { return false; }`
  - `src/network/socketHandlers.js:2889`: `socket.emit("gaunter_wish_status_result", { usedToday });`
  - `src/network/socketHandlers.js:2892`: `socket.on("gaunter_wish_choose", async ({ wish } = {}) => {`
  - `src/network/socketHandlers.js:2898`: `try { return JSON.parse(row.flags || "{}").gaunter_wish_date === today; } catch { return false; }`
  - `src/network/socketHandlers.js:2901`: `return socket.emit("gaunter_wish_result", {`
  - `src/network/socketHandlers.js:2908`: `currentPlayer.flags.gaunter_wish_date = today;`
  - `src/network/socketHandlers.js:2915`: `currentPlayer._gaunterNoHealUntil = Date.now() + 5 * 60 * 1000;`
  - `src/network/socketHandlers.js:2920`: `currentPlayer._gaunterFakeRichUntil = expiresAt;`
  - `src/network/socketHandlers.js:2924`: `currentPlayer._gaunterFakeRichUntil = 0;`
- **Diagnóstico Gaunter O'Dimm:**
  - **✅ REAL:** Sistema de **Desejos / Pactos do Espelho** (`gaunter_wish` / efeitos de maldição como `_gaunterFakeRichUntil` de ouro ilusório e `_gaunterNoHealUntil` em `Player.js`) + interações via socket registradas acima.
  - **✅ REAL:** Troca de cartas de Gwent por desbloqueio de heróis: há lógica no servidor ligada a cartas/heróis. 

### 1.3 Crach an Craite — Raio-X Completo
- **Referências no código:** Servidor (26 linhas, início em `src/network/socketHandlers.js:742`) | Cliente (0 linhas, início em `public/js/ui/UIManager.js:?`).
- **Eventos Socket registrados:** `crach_train_info` (L3129), `crach_train_start` (L3148), `crach_train_claim` (L3181), `crach_drakkar_enter` (L3205).
  - `src/network/socketHandlers.js:742`: `// Bloqueia troca para herói em treinamento offline com Crach an Craite`
  - `src/network/socketHandlers.js:743`: `const tr = currentPlayer.flags?.crach_training;`
  - `src/network/socketHandlers.js:745`: `return socket.emit("switch_hero_error", `Este herói está em treinamento com Crach an Craite! Resgate-o ao término.``
  - `src/network/socketHandlers.js:3128`: `// 6. CRACH AN CRAITE: Treino Offline (2, 4, 8, 12h) + Resgatar + Drakkar 3v3`
  - `src/network/socketHandlers.js:3129`: `socket.on("crach_train_info", async () => {`
  - `src/network/socketHandlers.js:3131`: `const rates = gameData.getSetting("crach_training_rates_json", {`
  - `src/network/socketHandlers.js:3141`: `socket.emit("crach_train_data", {`
  - `src/network/socketHandlers.js:3144`: `activeTraining: currentPlayer.flags?.crach_training || null`
  - `src/network/socketHandlers.js:3148`: `socket.on("crach_train_start", async ({ heroId, hours } = {}) => {`
  - `src/network/socketHandlers.js:3151`: `const rates = gameData.getSetting("crach_training_rates_json", {`
- **Status:** ✅ REAL (handlers ativos no servidor).

### 1.4 Barão Sanguinário — Raio-X Completo
- **Referências no código:** Servidor (25 linhas, início em `src/network/socketHandlers.js:876`) | Cliente (0 linhas, início em `public/js/ui/UIManager.js:?`).
- **Eventos Socket registrados:** `barao_duel_start` (L2995), `barao_world_boss_check` (L3052).
  - `src/network/socketHandlers.js:876`: `if (result.success && currentPlayer._inBaraoDuel && Number(slot) > 1) {`
  - `src/network/socketHandlers.js:877`: `currentPlayer._baraoCheated = true;`
  - `src/network/socketHandlers.js:2347`: `if (!npcKey && gq.id === "q_barao_world_boss") npcKey = "baraosangrento";`
  - `src/network/socketHandlers.js:2371`: `if (!progMap.has("q_barao_world_boss") && npcIndicators.baraosangrento !== "turn_in") {`
  - `src/network/socketHandlers.js:2995`: `socket.on("barao_duel_start", async () => {`
  - `src/network/socketHandlers.js:2999`: `return socket.emit("barao_duel_result", {`
  - `src/network/socketHandlers.js:3006`: `if (f.barao_duel_date === today) {`
  - `src/network/socketHandlers.js:3007`: `return socket.emit("barao_duel_result", {`
  - `src/network/socketHandlers.js:3015`: `const duelMonId = `barao_duel_${currentPlayer.id}`;`
  - `src/network/socketHandlers.js:3017`: `id: "barao_duel",`
- **Status:** ✅ REAL — possui **Duelo com Aposta de Coroas** (`_inBaraoDuel`, `_baraoBet`, instância exclusiva `barao_duel_<playerId>`, detecção de trapaça/resultado em `GameEngine.js:491-508`) + quest de World Boss (`q_barao_world_boss`).

### 1.5 Avallac'h, Ves, Ferreiros, Mercadores, Quadros de Avisos & Portais
- **Avallac'h:** 8 referências (`avallach_portal_list` L2516, `avallach_wild_hunt_boss` L2556) — ✅ REAL: lista portais desbloqueados por missões + portal de boss de Undvik (exige 10 abates de Fetulho + 200 Fragmentos Élficos).
- **Ves:** 9 referências em `socketHandlers.js` — ✅ REAL: missão diária (`ves_daily_date`).
- **Lojas / Mercadores / Ferreiros:** `shop_buy` (autoritativo com checagem de distância, catálogo `npc.shopItems` e preço real) + `craft_item` / alquimia se registrados.
- **Quests cadastradas em `game_quests`:** **33** missões vinculadas aos NPCs: arminho, avalach, vernonroche, ves, vesemir.

#### Tabela de NPCs & Eventos Interativos nos 14 Mapas (`published_data.events`)
| Mapa | ID | Nome | Tipo | Trigger | Sprite | Loja (itens) | Comandos |
| :--- | :--- | :--- | :---: | :---: | :--- | :---: | :--- |
| `midcopse` | `ev_1796520876239` | EV_001_Evento | `-` | `PLAYER_INTERACT_E` | `-` | 0 | - |

## 2. GUIA SIMPLES DO PAINEL `/admin` (O QUE SERVE vs. O QUE É REDUNDANTE/SEM USO)

Módulos JS em `public/js/admin/`: `aiAssistantTab.js`, `animationsTab.js`, `bestiaryQuestsTab.js`, `gmTab.js`, `mapClonePatchTool.js`, `npcsTab.js`, `spriteManagerTab.js`, `statesTab.js`, `switchesVarsTab.js`, `ui.js`, `worldBossesUsersTab.js`.

### 2.1 Abas e Submenus Detectados em `public/admin.html`
| Aba / Seção (`admin.html:linha`) | Para que serve & Quando usar | Status Real |
| :--- | :--- | :---: |
| **tab-map-editor** (`tab-map-editor` — `public/admin.html:106`) | Edição visual de mapas, colisões, safe zones, água, spawns e eventos (`published_data`). Usar ao ajustar mapas. | ✅ USADO NO JOGO |
| **tab-switches** (`tab-switches` — `public/admin.html:289`) | Flags booleanas globais/jogador estilo RPG Maker (0001–0100) para condicionar eventos. | ✅ USADO NO JOGO |
| **tab-variables** (`tab-variables` — `public/admin.html:325`) | Variáveis numéricas estilo RPG Maker para contadores de eventos. | ✅ USADO NO JOGO |
| **tab-ai-presets** (`tab-ai-presets` — `public/admin.html:361`) | Modelos prontos de atributos para acelerar criação de monstros no editor. | ⚠️ SÓ VISUAL/FRONTEND |
| **tab-sprite-manager** (`tab-sprite-manager` — `public/admin.html:381`) | Upload e catálogo de sprites, tilesets, ícones e músicas (BGM). | ✅ USADO NO JOGO |
| **tab-animations** (`tab-animations` — `public/admin.html:652`) | Subseção auxiliar do painel administrativo. | ⚠️ SÓ VISUAL/FRONTEND |
| **tab-npcs** (`tab-npcs` — `public/admin.html:827`) | Configura NPCs, diálogos e catálogos de loja nos mapas. | ✅ USADO NO JOGO |
| **tab-monsters** (`tab-monsters` — `public/admin.html:1081`) | Edita `monster_templates` (HP, ATK, EXP, respawn, skills, AI). Usar para balancear criaturas. | ⚠️ SÓ VISUAL/FRONTEND |
| **tab-witcher-bestiary** (`tab-witcher-bestiary` — `public/admin.html:1571`) | Edita `monster_templates` (HP, ATK, EXP, respawn, skills, AI). Usar para balancear criaturas. | ⚠️ SÓ VISUAL/FRONTEND |
| **tab-notice-board-quests** (`tab-notice-board-quests` — `public/admin.html:1681`) | Edita `game_quests` (objetivos, NPC, recompensas). Usar para criar/ajustar missões. | ✅ USADO NO JOGO |
| **tab-skills** (`tab-skills` — `public/admin.html:1823`) | Edita `skills` (dano, custo, cooldown, alcance, VFX). Usar para ajustar habilidades. | ✅ USADO NO JOGO |
| **tab-bosses** (`tab-bosses` — `public/admin.html:2030`) | Agenda spawn periódico de chefes mundiais (`world_bosses` / `scheduler_runs`). Usar para eventos de World Boss. | ✅ USADO NO JOGO |
| **tab-users** (`tab-users` — `public/admin.html:2120`) | Gestão de jogadores online, contas, banimentos, comandos GM e auditoria de transações. | ✅ USADO NO JOGO |
| **tab-items** (`tab-items` — `public/admin.html:2203`) | Edita `items` (armas, armaduras, consumíveis, cartas, bônus). Usar para cadastrar/ajustar itens. | ✅ USADO NO JOGO |
| **tab-classes** (`tab-classes` — `public/admin.html:2515`) | Edita `hero_classes` (stats, `stat_curves`, `exp_curve`, velocidades). Usar para balancear os 23 heróis. | ✅ USADO NO JOGO |
| **tab-security** (`tab-security` — `public/admin.html:2816`) | Subseção auxiliar do painel administrativo. | ⚠️ SÓ VISUAL/FRONTEND |
| **tab-gm-tools** (`tab-gm-tools` — `public/admin.html:2903`) | Gestão de jogadores online, contas, banimentos, comandos GM e auditoria de transações. | ✅ USADO NO JOGO |
| **tab-states** (`tab-states` — `public/admin.html:2968`) | Subseção auxiliar do painel administrativo. | ⚠️ SÓ VISUAL/FRONTEND |
| **tab-ai-assistant** (`tab-ai-assistant` — `public/admin.html:3022`) | Subseção auxiliar do painel administrativo. | ⚠️ SÓ VISUAL/FRONTEND |
| **panel-curve-exp** (`panel-curve-exp` — `public/admin.html:3900`) | Subseção auxiliar do painel administrativo. | ⚠️ SÓ VISUAL/FRONTEND |
| **panel-curve-stat** (`panel-curve-stat` — `public/admin.html:3945`) | Subseção auxiliar do painel administrativo. | ⚠️ SÓ VISUAL/FRONTEND |
| **panel-stat-title** (`panel-stat-title` — `public/admin.html:3946`) | Subseção auxiliar do painel administrativo. | ⚠️ SÓ VISUAL/FRONTEND |

### 2.2 Verificação Direta de Sub-recursos Específicos do Editor
- **Switches (0001–0100)** (`public/admin.html:287`): ✅ USADO NO JOGO — o motor atual usa `player.flags` (JSON livre por personagem) em vez de array numérico 0001–0100.
- **Variáveis Numéricas** (`public/admin.html:323`): ✅ USADO NO JOGO — contadores reais ficam em `player.flags` (ex.: `kills_<monstro>`, `deaths_by_<monstro>`) e `character_quests.progress`.
- **Presets de Monstros** (`public/admin.html:359`): ⚠️ SÓ VISUAL/FRONTEND — serve apenas para pré-preencher o formulário ao criar um monstro novo; o jogo lê somente a tabela `monster_templates`.
- **World Bosses** (`src/game/GameEngine.js:1172`): ✅ USADO NO JOGO — `checkWorldBossSpawns()` lê a tabela `world_bosses` a cada 60s (atualmente vazia no banco; basta cadastrar um chefe para ativar).

**Resumo `/admin`:** 22 abas/seções mapeadas — **12** `✅ USADO NO JOGO`, **10** `⚠️ SÓ VISUAL/FRONTEND`, **0** `❌ SEM USO / REDUNDANTE`.
