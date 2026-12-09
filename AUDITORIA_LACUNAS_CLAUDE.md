# AUDITORIA DE LACUNAS & PRONTIDÃO DE PRODUÇÃO (MMO)
> Gerado por inspeção 100% somente leitura de `database/local.db` e código-fonte em 2026-12-06T06:42:26.052Z. **Zero alterações no jogo.**

**Placar Consolidado (19 itens):** ✅ REAL: **6** | ⚠️ PARCIAL: **7** | ❌ AUSENTE: **6**

## Tabela Geral de Auditoria
| Bloco | Item | Status | Referência | Diagnóstico |
| :--- | :--- | :---: | :--- | :--- |
| 1. Arena 3v3 | **Sala 3v3 Drakkar (10 min, placar vitórias/derrotas, trava troca herói)** | ⚠️ PARCIAL | `src/network/socketHandlers.js:3224` | Existe `crach_drakkar_enter` para entrar no mapa `drakkar`, mas sem matchmaker/sala cronometrada de 10 min, placar de vitórias/derrotas ou fila 3v3. |
| 1. Arena 3v3 | **Bloqueio de Fogo Amigo (Grupo/Time)** | ✅ REAL | `src/game/CombatSystem.js:55` | `CombatSystem.isFriendlyTarget()` impede dano entre aliados do mesmo `partyId`. |
| 1. Arena 3v3 | **Deck Builder (3 cartas de buff/passiva ao iniciar/reviver)** | ⚠️ PARCIAL | `public/js/ui/UIManager.js:4904` | Não há sistema de escolha de 3 cartas temporárias ao iniciar/reviver na Arena. |
| 1. Arena 3v3 | **Bots IA para completar sala 3v3** | ❌ AUSENTE | *(não encontrado)* | Não há bots IA controlando heróis aliados/inimigos na Arena 3v3. |
| 2. Equip & Alquimia | **Set Inicial dos 23 Heróis (`hero_classes.initial_equipment`)** | ⚠️ PARCIAL | `src/db/persistence.js:289` + `local.db` | **1/23** heróis têm `initial_equipment` preenchido (**0/23** com arma inicial). |
| 2. Equip & Alquimia | **Slots de Equipamento + Durabilidade + Upgrade +1..+10** | ✅ REAL | `src/network/socketHandlers.js:1599` | Armas, armadura, luvas, botas + 3 acessórios simultâneos; durabilidade e upgrade +1..+10 ativos em `Player.js`/`CombatSystem.js`/Hattori. |
| 2. Equip & Alquimia | **Bônus de Conjunto (Set Bonus 2p/4p)** | ❌ AUSENTE | *(não encontrado)* | `Player.recalculateStats()` soma `stat_bonus` item a item, mas não calcula bônus progressivo por peças do mesmo conjunto (ex.: Escola do Lobo 2/4). |
| 2. Equip & Alquimia | **Sistema de Toxicidade (Poções / Decocções)** | ❌ AUSENTE | *(não encontrado)* | Poções funcionam por cooldown/consumo direto, sem barra de toxicidade (0–100) ou penalidade por overdose. |
| 3. Social & Retenção | **Guildas / Ordens de Bruxos** | ⚠️ PARCIAL | `public/js/ui/UIManager.js:423` | Botão/modal placeholder (`"Sistema de Guildas em breve!"`); sem criação, banco de guilda ou ranking no servidor. |
| 3. Social & Retenção | **Lista de Amigos Online** | ✅ REAL | `src/network/socketHandlers.js:1383` | `friends_list` e gestão de solicitações de amizade ativos no SQLite (`friends`). |
| 3. Social & Retenção | **Perfil Público / Inspecionar Jogador** | ❌ AUSENTE | *(não encontrado)* | Sem modal de inspeção de equipamento/estatísticas públicas de outros jogadores. |
| 3. Social & Retenção | **PvP Extra (Duelos 1v1 entre jogadores, Elo, Bounty)** | ⚠️ PARCIAL | `src/network/socketHandlers.js:340` | Existe duelo PvE contra o Barão Sanguinário, mas não há desafio 1v1 entre jogadores, rating Elo ou sistema de recompensa (bounty). |
| 3. Social & Retenção | **Missões Diárias & Semanais** | ⚠️ PARCIAL | `src/network/socketHandlers.js:2461` | Existe missão diária da Ves (`ves_daily_date`) + duelo diário do Barão + desejo diário do Gaunter, mas sem painel de missões semanais. |
| 3. Social & Retenção | **Login Diário (Streak de Recompensas)** | ❌ AUSENTE | *(não encontrado)* | Não há tabela/calendário de recompensas por dias consecutivos de login. |
| 3. Social & Retenção | **Respec (Reset de Build / Atributos)** | ❌ AUSENTE | *(não encontrado)* | Atributos são automáticos por `stat_curves` (não há pontos manuais distribuíveis nem poção de respec). |
| 4. Infra & Banco | **Auditoria de Economia / Transações (`audit_transactions`)** | ✅ REAL | `src/network/socketHandlers.js:1835` | 4 pontos gravando na tabela `audit_transactions` (mercado, quests, compras, transferências). |
| 4. Infra & Banco | **Rotina Automatizada de Backup / Rollback do SQLite** | ⚠️ PARCIAL | `scripts/backup_json.mjs` | Script encontrado: backup_json.mjs, restore_backup.mjs. |
| 4. Infra & Banco | **Índices SQLite (`inventory`, `market_listings`, `character_quests`)** | ✅ REAL | `database/local.db` | `inventory`: 2 índice(s) (idx_inventory_char_item, sqlite_autoindex_inventory_1); `market_listings`: 2 (idx_market_status, sqlite_autoindex_market_listings_1); `character_quests`: 3 (idx_char_quests_char, sqlite_autoindex_character_quests_1, sqlite_autoindex_character_quests_2). |
| 5. UX Mobile | **Controles Touch >= 44px, Modais 90dvh, Seleção Empilhada, Quest Colapsada & DPR <= 2** | ✅ REAL | `public/css/style.css:9101`, `UIManager.js:2997`, `GameScene.js:65` | Touch >=44px: **OK** | Modais 90dvh: **OK** | Seleção empilhada: **OK** | Quest colapsada: **OK** | DPR <= 2: **OK** | Cache-bust v3.1: **OK**. |

## Detalhamento — Set Inicial dos 23 Heróis (`hero_classes.initial_equipment`)
| Herói (`id`) | Nome | Qtd Itens | Arma Inicial? | Itens Configurados |
| :--- | :--- | :---: | :---: | :--- |
| `cerys` | Cerys an Craite | 3 | ❌ | `wp_iron_sword` *(item inexistente!)*, `arm_kaer_morhen` *(item inexistente!)*, `am_wolf` *(item inexistente!)* |
| `ciri` | Cirilla (Ciri) | 0 | ❌ | *(vazio)* |
| `dandelion` | Dandelion (Jaskier) | 0 | ❌ | *(vazio)* |
| `dettlaff` | Dettlaff van der Eretein | 0 | ❌ | *(vazio)* |
| `dijkstra` | Sigismund Dijkstra | 0 | ❌ | *(vazio)* |
| `eskel` | Eskel | 0 | ❌ | *(vazio)* |
| `filippa` | Filippa Eilhart | 0 | ❌ | *(vazio)* |
| `fringilla` | Fringilla Vigo | 0 | ❌ | *(vazio)* |
| `geralt` | Geralt de Rívia | 0 | ❌ | *(vazio)* |
| `hjalmar` | Hjalmar an Craite | 0 | ❌ | *(vazio)* |
| `keira` | Keira Metz | 0 | ❌ | *(vazio)* |
| `lambert` | Lambert | 0 | ❌ | *(vazio)* |
| `letho` | Letho de Gulet | 0 | ❌ | *(vazio)* |
| `morkvarg` | Morkvarg | 0 | ❌ | *(vazio)* |
| `olgierd` | Olgierd von Everec | 0 | ❌ | *(vazio)* |
| `priscilla` | Priscilla | 0 | ❌ | *(vazio)* |
| `regis` | Régis | 0 | ❌ | *(vazio)* |
| `shani` | Shani | 0 | ❌ | *(vazio)* |
| `syanna` | Syanna | 0 | ❌ | *(vazio)* |
| `triss` | Triss Merigold | 0 | ❌ | *(vazio)* |
| `vlodimir` | Vlodimir von Everec | 0 | ❌ | *(vazio)* |
| `yennefer` | Yennefer de Vengerberg | 0 | ❌ | *(vazio)* |
| `zoltan` | Zoltan Chivay | 0 | ❌ | *(vazio)* |

## Top Lacunas Prioritárias
- ⚠️ PARCIAL **Sala 3v3 Drakkar (10 min, placar vitórias/derrotas, trava troca herói)** — Existe `crach_drakkar_enter` para entrar no mapa `drakkar`, mas sem matchmaker/sala cronometrada de 10 min, placar de vitórias/derrotas ou fila 3v3.
- ⚠️ PARCIAL **Deck Builder (3 cartas de buff/passiva ao iniciar/reviver)** — Não há sistema de escolha de 3 cartas temporárias ao iniciar/reviver na Arena.
- ❌ AUSENTE **Bots IA para completar sala 3v3** — Não há bots IA controlando heróis aliados/inimigos na Arena 3v3.
- ⚠️ PARCIAL **Set Inicial dos 23 Heróis (`hero_classes.initial_equipment`)** — **1/23** heróis têm `initial_equipment` preenchido (**0/23** com arma inicial).
- ❌ AUSENTE **Bônus de Conjunto (Set Bonus 2p/4p)** — `Player.recalculateStats()` soma `stat_bonus` item a item, mas não calcula bônus progressivo por peças do mesmo conjunto (ex.: Escola do Lobo 2/4).
- ❌ AUSENTE **Sistema de Toxicidade (Poções / Decocções)** — Poções funcionam por cooldown/consumo direto, sem barra de toxicidade (0–100) ou penalidade por overdose.
- ⚠️ PARCIAL **Guildas / Ordens de Bruxos** — Botão/modal placeholder (`"Sistema de Guildas em breve!"`); sem criação, banco de guilda ou ranking no servidor.
- ❌ AUSENTE **Perfil Público / Inspecionar Jogador** — Sem modal de inspeção de equipamento/estatísticas públicas de outros jogadores.
- ⚠️ PARCIAL **PvP Extra (Duelos 1v1 entre jogadores, Elo, Bounty)** — Existe duelo PvE contra o Barão Sanguinário, mas não há desafio 1v1 entre jogadores, rating Elo ou sistema de recompensa (bounty).
- ⚠️ PARCIAL **Missões Diárias & Semanais** — Existe missão diária da Ves (`ves_daily_date`) + duelo diário do Barão + desejo diário do Gaunter, mas sem painel de missões semanais.
- ❌ AUSENTE **Login Diário (Streak de Recompensas)** — Não há tabela/calendário de recompensas por dias consecutivos de login.
- ❌ AUSENTE **Respec (Reset de Build / Atributos)** — Atributos são automáticos por `stat_curves` (não há pontos manuais distribuíveis nem poção de respec).
- ⚠️ PARCIAL **Rotina Automatizada de Backup / Rollback do SQLite** — Script encontrado: backup_json.mjs, restore_backup.mjs.
