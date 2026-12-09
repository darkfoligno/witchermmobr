# AUDITORIA COMPLETA: QUESTS, PARTY & CURVA DE PROGRESSÃO (LV 1 → 70)
> Inspeção 100% somente leitura de `database/local.db` e código do servidor em 2026-12-06T15:20:20.580Z. **Zero alterações no jogo.**

## 1. SISTEMA DE QUESTS COMPLETO (MECÂNICAS, BANCO & CÓDIGO)

- **Tabelas:** `game_quests` (**33** missões cadastradas) e `character_quests` (**4** registros de progresso por personagem).
- **Tipos de objetivo:** `kill_monster` (32), `kill_any_in_map` (1).
- **Fluxo Autoritativo no Código:**
  - `quest_sync` (`src/network/socketHandlers.js:2431`): sincroniza missões ativas/concluídas e indicadores de NPC (inclui diária da Ves `ves_daily_date` e World Boss `q_barao_world_boss`).
  - `quest_accept` (`src/network/socketHandlers.js:2481`): valida `min_level`/`max_level`, valida **mesmo mapa + distância `<= 220px` do NPC** e insere com `INSERT OR IGNORE`.
  - **Contagem de abates Solo vs Party** (`src/game/GameEngine.js:774`): ao matar um monstro, `GameEngine.handleMonsterDeath` atualiza `progress = MIN(target_count, progress + 1)` para **todos os jogadores elegíveis** (quem causou dano + aliados do mesmo `partyId` no mesmo mapa a até `650px`) e emite `quest_progress` em tempo real.
  - `quest_turn_in` (`src/network/socketHandlers.js:2536`): protegido por `withPlayerLock(player.id)`, consome itens de entrega (se houver), executa `UPDATE character_quests SET status = 'completed' ... WHERE id = ? AND status = 'active'` e **exige `rowsAffected === 1`** antes de creditar ouro/EXP/item (blindado contra clique duplo/duplicação), gravando log em `audit_transactions`.
- **Verificação de Integridade das 33 Quests:**
  - ⚠️ **2 quest(s) com alertas de integridade:**
    - `q_vesemir_05` (**A Viúva Alegre**): Monstro `mourntart` não existe em `monsters`.
    - `q_vesemir_06` (**O Mistério dos Assassinatos de Byways**): Monstro `sarasti` não existe em `monsters`.

## 2. SISTEMA DE GRUPOS (PARTY) COMPLETO (MECÂNICAS & CÓDIGO)

| Mecânica | Referência (`arquivo:linha`) | Comportamento Real no Servidor |
| :--- | :--- | :--- |
| **Convite & Aceite** | `src/network/socketHandlers.js:1110` / `src/network/socketHandlers.js:1139` | Cria grupo em `gameEngine.parties` (Mapa em memória) com líder e membros; emite `party_updated`. |
| **Saída / Expulsão / Disconnect** | `src/network/socketHandlers.js:1202` / `src/game/GameEngine.js:210` | Remove jogador do `party.members`; transfere liderança ou dissolve o grupo se ficar vazio. |
| **Divisão de EXP + Trava 650px** | `src/game/GameEngine.js:737` | Compartilha EXP com membros do mesmo `partyId` no mesmo mapa que causaram dano OU estão a `<= 650px` do monstro; aplica penalidade anti-farm (`-15%/nível` a partir de `diff >= 5`, piso `5%`). |
| **Quests & Bestiário em Grupo** | `src/game/GameEngine.js:815` | Todos os membros elegíveis no alcance recebem `+1` em `character_quests.progress` e `+1` em `flags.kills_<monCode>`. |
| **Regra de Loot (`topDamagePlayer`)** | `src/game/GameEngine.js:800` | O dono do loot é quem causou maior dano total (`topDamagePlayer`), evitando furto de drop por golpe único. |
| **Transferência de Itens** | `src/network/socketHandlers.js:1260` | Protegido por `withPlayerLock` + `UPDATE/DELETE inventory ... WHERE quantity >= 1` (`rowsAffected`), transferindo item entre membros do grupo. |
| **Cura / Escudo & Fogo Amigo** | `src/game/CombatSystem.js:55` / `src/game/CombatSystem.js:179` | `isFriendlyTarget` bloqueia fogo amigo entre aliados de `partyId` (e `arenaTeam`); curas/escudos AoE priorizam membros do mesmo grupo. |

## 3. SIMULAÇÃO DE BATALHA, LEVEL UP & CURVA DE PROGRESSÃO (LV 1 → 70)

### Tabela A — Evolução de Atributos & EXP (`geralt`, `yennefer`, `zoltan` com set inicial)
| Herói | Nv | HP | Vigor | ATK | MATK | DEF | MDEF | EXP Próx. Nv | EXP Acumulada |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Geralt de Rívia** | 1 | 660 | 200 | 72 | 35 | 36 | 20 | 123 | 0 |
| **Geralt de Rívia** | 10 | 1.090 | 347 | 109 | 60 | 55 | 39 | 1.777 | 3.788 |
| **Geralt de Rívia** | 20 | 1.603 | 510 | 154 | 92 | 77 | 61 | 13.440 | 62.148 |
| **Geralt de Rívia** | 30 | 2.130 | 673 | 200 | 125 | 98 | 82 | 43.908 | 314.551 |
| **Geralt de Rívia** | 40 | 2.667 | 837 | 246 | 160 | 120 | 104 | 101.828 | 988.087 |
| **Geralt de Rívia** | 50 | 3.210 | 1.000 | 293 | 196 | 142 | 125 | 195.748 | 2.395.794 |
| **Geralt de Rívia** | 60 | 3.759 | 1.163 | 341 | 232 | 163 | 146 | 334.187 | 4.936.013 |
| **Geralt de Rívia** | 70 | 4.313 | 1.327 | 389 | 270 | 185 | 168 | 525.666 | 9.092.256 |
| **Yennefer de Vengerberg** | 1 | 780 | 290 | 30 | 77 | 81 | 55 | 118 | 0 |
| **Yennefer de Vengerberg** | 10 | 1.201 | 452 | 58 | 108 | 101 | 73 | 1.726 | 3.673 |
| **Yennefer de Vengerberg** | 20 | 1.637 | 672 | 85 | 156 | 121 | 98 | 13.088 | 60.446 |
| **Yennefer de Vengerberg** | 30 | 2.060 | 911 | 110 | 211 | 139 | 127 | 42.830 | 306.481 |
| **Yennefer de Vengerberg** | 40 | 2.476 | 1.163 | 135 | 271 | 157 | 158 | 99.446 | 963.908 |
| **Yennefer de Vengerberg** | 50 | 2.887 | 1.426 | 159 | 336 | 174 | 190 | 191.345 | 2.339.347 |
| **Yennefer de Vengerberg** | 60 | 3.293 | 1.696 | 182 | 403 | 191 | 224 | 326.912 | 4.823.365 |
| **Yennefer de Vengerberg** | 70 | 3.696 | 1.973 | 205 | 474 | 208 | 258 | 514.546 | 8.890.409 |
| **Zoltan Chivay** | 1 | 645 | 180 | 67 | 20 | 42 | 18 | 127 | 0 |
| **Zoltan Chivay** | 10 | 1.080 | 317 | 103 | 44 | 62 | 39 | 1.881 | 4.008 |
| **Zoltan Chivay** | 20 | 1.636 | 458 | 150 | 65 | 89 | 60 | 14.229 | 65.787 |
| **Zoltan Chivay** | 30 | 2.222 | 595 | 199 | 84 | 118 | 79 | 46.482 | 332.992 |
| **Zoltan Chivay** | 40 | 2.830 | 730 | 249 | 102 | 149 | 97 | 107.800 | 1.046.025 |
| **Zoltan Chivay** | 50 | 3.453 | 863 | 301 | 120 | 182 | 116 | 207.229 | 2.536.288 |
| **Zoltan Chivay** | 60 | 4.090 | 995 | 354 | 137 | 215 | 133 | 353.786 | 5.225.480 |
| **Zoltan Chivay** | 70 | 4.737 | 1.126 | 408 | 154 | 249 | 151 | 556.495 | 9.625.474 |

### Tabela B — Hits Médios & Tempo (s) para Matar Cada Monstro (Herói no Mesmo Nível do Monstro)
| Monstro | Nv | Tipo | HP | EXP | Geralt (S1 / Rot / TTK) | Yennefer (S1 / Rot / TTK) | Zoltan (S1 / Rot / TTK) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Ovelha | 1 | Comum | 110 | 8 | 2h / 1h (1s) | 2h / 1h (1s) | 2h / 1h (1s) |
| Porco | 1 | Comum | 130 | 8 | 2h / 1h (1s) | 2h / 1h (1s) | 2h / 1h (1s) |
| Vaca | 1 | Comum | 200 | 10 | 3h / 2h (3s) | 2h / 2h (3s) | 3h / 2h (3s) |
| Lobo Selvagem | 2 | Comum | 340 | 22 | 4h / 3h (4s) | 4h / 2h (3s) | 4h / 3h (4s) |
| Rato | 2 | Comum | 160 | 12 | 2h / 1h (1s) | 2h / 1h (1s) | 2h / 2h (3s) |
| Urso | 5 | Comum | 720 | 48 | 8h / 6h (8s) | 7h / 5h (7s) | 9h / 6h (9s) |
| Afogador | 6 | Comum | 360 | 62 | 4h / 3h (4s) | 4h / 2h (3s) | 4h / 3h (4s) |
| 👑 Grifo (Boss) | 7 | Boss | 1.350 | 190 | 13h / 9h (13s) | 12h / 8h (11s) | 14h / 10h (14s) |
| Aparição | 9 | Comum | 520 | 95 | 5h / 4h (6s) | 5h / 3h (4s) | 6h / 4h (6s) |
| 👑 Dama da Peste (Boss) | 13 | Boss | 2.150 | 310 | 20h / 15h (21s) | 20h / 13h (18s) | 22h / 14h (20s) |
| Barghest | 15 | Comum | 760 | 150 | 7h / 5h (7s) | 6h / 4h (6s) | 7h / 4h (6s) |
| Harpia | 17 | Comum | 680 | 175 | 5h / 3h (4s) | 5h / 3h (4s) | 5h / 3h (4s) |
| Carniçal | 20 | Comum | 1.250 | 210 | 8h / 6h (8s) | 8h / 5h (7s) | 9h / 6h (9s) |
| 👑 Jenny dos Bosques (Boss) | 20 | Boss | 3.100 | 460 | 24h / 17h (24s) | 24h / 16h (22s) | 26h / 15h (21s) |
| Barroso (Mucknixer) | 25 | Comum | 1.180 | 310 | 6h / 4h (6s) | 6h / 4h (6s) | 7h / 5h (7s) |
| 👑 Cocatriz (Boss) | 28 | Boss | 4.600 | 680 | 26h / 18h (25s) | 25h / 16h (22s) | 28h / 19h (27s) |
| Carniçal Atroz | 30 | Comum | 2.100 | 390 | 12h / 8h (11s) | 11h / 7h (10s) | 12h / 10h (14s) |
| Gárgula | 33 | Comum | 2.950 | 490 | 21h / 16h (22s) | 19h / 13h (18s) | 23h / 17h (24s) |
| 👑 Bruxa Sepulcral (Boss) | 37 | Boss | 6.800 | 1.150 | 36h / 25h (35s) | 33h / 21h (29s) | 38h / 25h (36s) |
| Nekker | 38 | Comum | 2.150 | 560 | 10h / 7h (10s) | 9h / 6h (8s) | 10h / 7h (10s) |
| Cão da Caçada Selvagem | 40 | Comum | 3.400 | 780 | 19h / 13h (18s) | 17h / 11h (15s) | 20h / 13h (19s) |
| Golem | 40 | Comum | 4.200 | 690 | 25h / 19h (27s) | 22h / 14h (20s) | 26h / 21h (30s) |
| Pantera Negra | 40 | Comum | 2.250 | 640 | 10h / 7h (10s) | 9h / 6h (8s) | 11h / 7h (10s) |
| 👑 Aracna Quitinosa (Mini-Boss) | 44 | Boss | 6.200 | 1.180 | 30h / 21h (29s) | 26h / 17h (24s) | 31h / 23h (33s) |
| 👑 Aracna Venenosa (Mini-Boss) | 45 | Boss | 6.500 | 1.260 | 32h / 22h (31s) | 29h / 18h (25s) | 34h / 23h (33s) |
| 👑 Ekkimu (Boss) | 45 | Boss | 9.400 | 1.680 | 46h / 32h (45s) | 41h / 26h (36s) | 48h / 33h (47s) |
| Súcubo | 47 | Comum | 3.650 | 940 | 20h / 14h (20s) | 18h / 11h (15s) | 21h / 12h (17s) |
| 👑 Harrisi (Boss) | 47 | Boss | 11.200 | 2.100 | 57h / 40h (56s) | 51h / 32h (45s) | 60h / 42h (60s) |
| Endriúga | 48 | Comum | 3.450 | 960 | 15h / 10h (14s) | 13h / 8h (11s) | 16h / 12h (17s) |
| Bruxa Aquática | 51 | Comum | 4.100 | 1.120 | 20h / 14h (20s) | 18h / 11h (15s) | 21h / 13h (19s) |
| Guerreiro Endriúga | 51 | Comum | 4.350 | 1.180 | 19h / 13h (18s) | 17h / 11h (15s) | 20h / 15h (21s) |
| 👑 Liche Ancestral (Boss) | 55 | Boss | 15.800 | 3.200 | 89h / 64h (90s) | 78h / 50h (70s) | 92h / 52h (74s) |
| Necroso | 56 | Comum | 4.600 | 1.380 | 20h / 13h (18s) | 17h / 11h (15s) | 20h / 14h (20s) |
| Aparição Noturna | 58 | Comum | 5.100 | 1.560 | 27h / 20h (28s) | 24h / 15h (21s) | 28h / 16h (23s) |
| 👑 Demônio — Fiend (Boss) | 60 | Boss | 19.500 | 4.100 | 93h / 66h (92s) | 79h / 50h (70s) | 97h / 68h (97s) |
| 👑 Fetulho (Boss) | 66 | Boss | 24.000 | 6.500 | 121h / 87h (122s) | 103h / 65h (91s) | 126h / 81h (115s) |
| 👑 Nithral — Guerreiro da Caçada (Boss) | 72 | Boss | 42.000 | 9.800 | 213h / 155h (217s) | 176h / 112h (157s) | 222h / 149h (212s) |

- **Alertas `<= 2 hits` (fácil demais):** Ovelha (Lv 1, 110 HP — ~1 hits), Porco (Lv 1, 130 HP — ~1 hits), Vaca (Lv 1, 200 HP — ~2 hits), Rato (Lv 2, 160 HP — ~1 hits).
- **Alertas `> 40 hits` em monstro comum (esponja de HP):** nenhum.

### Tabela C — Monstros Médios para Upar do Lv 1 ao Lv 70 (Com Penalidade Anti-Farm)
| Faixa | Monstro Alvo Natural | EXP Base → Efetiva | Geralt (EXP / Kills) | Yennefer (EXP / Kills) | Zoltan (EXP / Kills) |
| :---: | :--- | :---: | :---: | :---: | :---: |
| **1→10** | Afogador (Lv 6) | 62 → 62 (100%) | 3.788 / **62** | 3.673 / **60** | 4.008 / **65** |
| **10→20** | Barghest (Lv 15) | 150 → 150 (100%) | 58.360 / **390** | 56.773 / **379** | 61.779 / **412** |
| **20→30** | Barroso (Mucknixer) (Lv 25) | 310 → 310 (100%) | 252.403 / **815** | 246.035 / **794** | 267.205 / **862** |
| **30→40** | Gárgula (Lv 33) | 490 → 490 (100%) | 673.536 / **1.375** | 657.427 / **1.342** | 713.033 / **1.456** |
| **40→50** | Súcubo (Lv 47) | 940 → 940 (100%) | 1.407.707 / **1.498** | 1.375.439 / **1.464** | 1.490.263 / **1.586** |
| **50→60** | Necroso (Lv 56) | 1380 → 1380 (100%) | 2.540.219 / **1.841** | 2.484.018 / **1.801** | 2.689.192 / **1.949** |
| **60→70** | Fetulho (Boss) (Lv 66) | 6500 → 6500 (100%) | 4.156.243 / **640** | 4.067.044 / **626** | 4.399.994 / **677** |
| **TOTAL 1→70** | **Acumulado** | — | **6.621 monstros** | **6.466 monstros** | **7.007 monstros** |

- **Média geral entre os 3 arquétipos (Lv 1 → 70 apenas por grind de monstros, sem contar EXP de quests):** **~6.698 monstros**.
