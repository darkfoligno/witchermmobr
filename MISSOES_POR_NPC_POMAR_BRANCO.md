# Missões por NPC — Pomar Branco (`game_quests` & `npcs`)

## 1. Resumo Geral

- **Total de NPCs cadastrados em `npcs`:** 15
- **Total de NPCs detectados no JSON de `pomarbranco`:** 0
- **Total de missões estáticas em `game_quests`:** 39
- **Missões Dinâmicas (Sistema Extra):** Gaunter O'Dimm (`gaunter`) possui gerador infinito de missões aleatórias ("Me dê uma missão nova": Caçada 10/20/50, Troféu de Boss, Sem Morrer, Sem Se Curar, Rosto Único, Escolta da Ovelha).

## 2. Tabela Completa Agrupada por NPC

### Arminho (`arminho`)
- **No mapa `pomarbranco`:** ℹ️ Apenas na tabela `npcs` / outro mapa
- **Papel no fluxo atual:** Caçadas curtas (5 abates por mapa) + entregas de ervas/pós druídicos
- **Missões estáticas em `game_quests`:** 12

| ID | Título | Tipo | Alvo / Item | Qtd | Nível | Pré-Requisito | Recompensa |
|---|---|---|---|---:|---|---|---|
| `q_arminho_01` | Coleta em Encruzilhada do Pomar | `kill_monster` | `lobo` (Lobo Selvagem) | 5 | Nv. 1+ | — | 175g / 70 EXP + `pot_swallow` |
| `q_arminho_02` | Coleta em Ilha Tarrafa | `kill_monster` | `afogador` (Afogador) | 5 | Nv. 6+ | — | 300g / 190 EXP + `pot_swallow` |
| `q_arminho_03` | Coleta em Midcopse | `kill_monster` | `aparicao` (Aparição) | 5 | Nv. 11+ | — | 425g / 690 EXP + `pot_swallow` |
| `q_deliver_po_espectro_arminho` | Pó de Espectro para Rituais Druídicos | `deliver_item` | `drop_specter_dust` (Pó Espectral) | 4 | Nv. 11-17 | — | 380g / 2850 EXP + `oil_specter` |
| `q_arminho_04` | Coleta em Ruínas Carbonizadas | `kill_monster` | `harpia` (Harpia) | 5 | Nv. 18+ | — | 600g / 5300 EXP + `pot_swallow` |
| `q_deliver_madeira_arminho` | Celidônia para o Ritual de Arminho | `deliver_item` | `herb_celandine` (Celandina) | 6 | Nv. 25+ | — | 750g / 40 EXP |
| `q_arminho_05` | Coleta em Lindenvale | `kill_monster` | `carnical` (Carniçal) | 5 | Nv. 26+ | — | 800g / 8950 EXP + `pot_swallow` |
| `q_arminho_06` | Coleta em Byways | `kill_monster` | `carnical_atroz` (Carniçal Atroz) | 5 | Nv. 34+ | — | 1000g / 34150 EXP + `pot_swallow` |
| `q_arminho_07` | Coleta em Mina do Irmão Desaparecido | `kill_monster` | `arachna` (Aracna Venenosa (Mini-Boss)) | 5 | Nv. 41+ | — | 1175g / 134550 EXP + `pot_swallow` |
| `q_arminho_08` | Coleta em Carvalho Ancestral | `kill_monster` | `endriuga` (Endriúga) | 5 | Nv. 46+ | — | 1300g / 167950 EXP + `pot_swallow` |
| `q_arminho_09` | Coleta em Pântano Retorcido | `kill_monster` | `bruxaquatica` (Bruxa Aquática) | 5 | Nv. 51+ | — | 1425g / 207000 EXP + `pot_swallow` |
| `q_arminho_10` | Coleta em Poleiro do Corvo | `kill_monster` | `necroso` (Necroso) | 5 | Nv. 56+ | — | 1550g / 286400 EXP + `pot_swallow` |

### Avallac'h (`avalach`)
- **No mapa `pomarbranco`:** ℹ️ Apenas na tabela `npcs` / outro mapa
- **Papel no fluxo atual:** Portais & Desbloqueio oficial de mapas no Atlas [M] + contrato final da Caçada Selvagem (Nithral)
- **Missões estáticas em `game_quests`:** 1

| ID | Título | Tipo | Alvo / Item | Qtd | Nível | Pré-Requisito | Recompensa |
|---|---|---|---|---:|---|---|---|
| `q_avallach_wild_hunt` | O Exército da Caçada Selvagem | `kill_monster` | `nithral` (Nithral — Guerreiro da Caçada (Boss)) | 1 | Nv. 50-60 | — | 8500g / 1258800 EXP + `item_fragmento_elfico` |

### Barão Sanguinário (`baraosangrento`)
- **No mapa `pomarbranco`:** ℹ️ Apenas na tabela `npcs` / outro mapa
- **Papel no fluxo atual:** Duelo diário de Gwent (Barão Sangrento)
- **Missões estáticas em `game_quests`:** 0

### Crach an Craite (`crach`)
- **No mapa `pomarbranco`:** ℹ️ Apenas na tabela `npcs` / outro mapa
- **Papel no fluxo atual:** Arena 3v3 & Treinamento Offline de Heróis
- **Missões estáticas em `game_quests`:** 0

### Dama do Lago (`damadolago`)
- **No mapa `pomarbranco`:** ℹ️ Apenas na tabela `npcs` / outro mapa
- **Papel no fluxo atual:** NPC de Diálogo / Lore / Serviço
- **Missões estáticas em `game_quests`:** 0

### Gaunter O'Dimm (`gaunter`)
- **No mapa `pomarbranco`:** ℹ️ Apenas na tabela `npcs` / outro mapa
- **Papel no fluxo atual:** Missões Dinâmicas Aleatórias ('Me dê uma missão nova': Caçada 10/20/50, Troféu de Boss, 4 Pactos + Ovelha) + Charadas/Desejos/Heróis Gwent
- **Missões estáticas em `game_quests`:** 0

### Éibhear Hattori (`hathori`)
- **No mapa `pomarbranco`:** ℹ️ Apenas na tabela `npcs` / outro mapa
- **Papel no fluxo atual:** Forja/Crafting + entregas de materiais (minério de ferro e penas)
- **Missões estáticas em `game_quests`:** 2

| ID | Título | Tipo | Alvo / Item | Qtd | Nível | Pré-Requisito | Recompensa |
|---|---|---|---|---:|---|---|---|
| `q_deliver_penas_hathori` | Penas de Harpia para Flechas Élficas | `deliver_item` | `drop_monster_feather` (Pena de Monstro) | 4 | Nv. 18-25 | — | 560g / 10500 EXP + `tool_repair_weapon` |
| `q_deliver_ferro_hattori` | Ferro para a Forja de Hattori | `deliver_item` | `ore_iron` (Minério de Ferro) | 5 | Nv. 33-38 | — | 250g / 63000 EXP |

### Johnny (`johnny`)
- **No mapa `pomarbranco`:** ℹ️ Apenas na tabela `npcs` / outro mapa
- **Papel no fluxo atual:** NPC de Diálogo / Lore / Serviço
- **Missões estáticas em `game_quests`:** 0

### Sarah (`sarah`)
- **No mapa `pomarbranco`:** ℹ️ Apenas na tabela `npcs` / outro mapa
- **Papel no fluxo atual:** NPC de Diálogo / Lore / Serviço
- **Missões estáticas em `game_quests`:** 0

### Tomira (`tomira`)
- **No mapa `pomarbranco`:** ℹ️ Apenas na tabela `npcs` / outro mapa
- **Papel no fluxo atual:** Herbalista / Loja de Alquimia
- **Missões estáticas em `game_quests`:** 0

### Trololo (`trololo`)
- **No mapa `pomarbranco`:** ℹ️ Apenas na tabela `npcs` / outro mapa
- **Papel no fluxo atual:** NPC de Diálogo / Lore / Serviço
- **Missões estáticas em `game_quests`:** 0

### Vernon Roche (`vernonroche`)
- **No mapa `pomarbranco`:** ℹ️ Apenas na tabela `npcs` / outro mapa
- **Papel no fluxo atual:** Contratos longos (15–25 abates por mapa) + diária dos Listras Azuis
- **Missões estáticas em `game_quests`:** 11

| ID | Título | Tipo | Alvo / Item | Qtd | Nível | Pré-Requisito | Recompensa |
|---|---|---|---|---:|---|---|---|
| `q_roche_00` | Patrulha Inicial | `kill_monster` | `lobo` (Lobo Selvagem) | 15 | Diária | — | 180g / 70 EXP |
| `q_roche_01` | Caça aos Lobos | `kill_monster` | `lobo` (Lobo Selvagem) | 20 | Diária | — | 260g / 70 EXP |
| `q_roche_02` | Limpeza na Ilha | `kill_monster` | `afogador` (Afogador) | 25 | Diária | — | 380g / 310 EXP |
| `q_roche_03` | Espectros de Midcopse | `kill_monster` | `aparicao` (Aparição) | 20 | Diária | — | 520g / 1100 EXP |
| `q_roche_04` | Asas sobre as Ruínas | `kill_monster` | `harpia` (Harpia) | 25 | Diária | — | 720g / 8400 EXP |
| `q_roche_05` | Cemitério Profanado | `kill_monster` | `carnical` (Carniçal) | 20 | Diária | — | 950g / 14300 EXP |
| `q_roche_06` | Fera de Byways | `kill_monster` | `carnical_atroz` (Carniçal Atroz) | 25 | Diária | — | 1250g / 54350 EXP |
| `q_roche_07` | Praga da Mina | `kill_monster` | `arachna` (Aracna Venenosa (Mini-Boss)) | 20 | Diária | — | 1600g / 214050 EXP |
| `q_roche_08` | Enxame do Carvalho | `kill_monster` | `endriuga` (Endriúga) | 25 | Diária | — | 2000g / 267200 EXP |
| `q_roche_09` | Bruxas do Pântano | `kill_monster` | `bruxaquatica` (Bruxa Aquática) | 20 | Diária | — | 2500g / 329350 EXP |
| `q_roche_10` | Fronteira do Poleiro | `kill_monster` | `necroso` (Necroso) | 25 | Diária | — | 3200g / 455600 EXP |

### Ves (`ves`)
- **No mapa `pomarbranco`:** ℹ️ Apenas na tabela `npcs` / outro mapa
- **Papel no fluxo atual:** Diária de abates no mapa (30 monstros) + entrega de peles iniciais
- **Missões estáticas em `game_quests`:** 2

| ID | Título | Tipo | Alvo / Item | Qtd | Nível | Pré-Requisito | Recompensa |
|---|---|---|---|---:|---|---|---|
| `q_deliver_peles_ves` | Peles de Lobo para os Listras Azuis | `deliver_item` | `loot_wolf_pelt` (Pele de Lobo) | 5 | Nv. 1-5 | — | 160g / 70 EXP + `pot_swallow` |
| `q_ves_daily_encruzilhadadopomar` | Treino em Encruzilhada do Pomar | `kill_any_in_map` | Qualquer monstro em `encruzilhadadopomar` | 30 | Nv. 1+ | — | 350g / 140 EXP |

### Vesemir (`vesemir`)
- **No mapa `pomarbranco`:** ℹ️ Apenas na tabela `npcs` / outro mapa
- **Papel no fluxo atual:** Contratos de Boss (linha principal q_vesemir_01..10, libera mapas no Avallac'h) + 1 entrega de drop
- **Missões estáticas em `game_quests`:** 11

| ID | Título | Tipo | Alvo / Item | Qtd | Nível | Pré-Requisito | Recompensa |
|---|---|---|---|---:|---|---|---|
| `q_vesemir_01` | A Besta de Pomar Branco | `kill_monster` | `grifo` (Grifo (Boss)) | 1 | Nv. 1-5 | — | 150g / 570 EXP + `pot_swallow` |
| `q_vesemir_02` | Uma Torre Cheia de Ratos | `kill_monster` | `damadapeste` (Dama da Peste (Boss)) | 1 | Nv. 6-10 | `q_vesemir_01` | 300g / 4050 EXP + `pot_thunderbolt` |
| `q_vesemir_03` | Jenny dos Bosques | `kill_monster` | `jenny_dos_bosques` (Jenny dos Bosques (Boss)) | 1 | Nv. 11-17 | `q_vesemir_02` | 550g / 16300 EXP + `pot_tawny_owl` |
| `q_deliver_prata_vesemir` | Cérebros de Afogador para Vesemir | `deliver_item` | `drop_drowner_brain` (Cérebro de Afogador) | 4 | Nv. 15+ | — | 480g / 4350 EXP |
| `q_vesemir_04` | O Gritador | `kill_monster` | `cocatriz` (Cocatriz (Boss)) | 1 | Nv. 18-25 | `q_vesemir_03` | 900g / 49350 EXP + `pot_maribor_forest` |
| `q_vesemir_05` | A Viúva Alegre | `kill_monster` | `bruxasepulcral` (Bruxa Sepulcral (Boss)) | 1 | Nv. 26-33 | `q_vesemir_04` | 1400g / 125600 EXP + `pot_white_raffard` |
| `q_vesemir_06` | O Mistério dos Assassinatos de Byways | `kill_monster` | `ekkimu` (Ekkimu (Boss)) | 1 | Nv. 34-40 | `q_vesemir_05` | 2100g / 244600 EXP + `decoct_ekimmara` |
| `q_vesemir_07` | O Irmão Desaparecido | `kill_monster` | `harrisi` (Harrisi (Boss)) | 1 | Nv. 41-45 | `q_vesemir_06` | 2800g / 284000 EXP + `decoct_arachas` |
| `q_vesemir_08` | O Carvalho Sussurrante | `kill_monster` | `liche` (Liche  (Boss)) | 1 | Nv. 46-50 | `q_vesemir_07` | 3600g / 489050 EXP + `decoct_ancient_leshen` |
| `q_vesemir_09` | Retorno ao Pântano Retorcido | `kill_monster` | `fiend` (Demônio — Fiend (Boss)) | 1 | Nv. 51-55 | `q_vesemir_08` | 4500g / 662450 EXP + `decoct_ekhidna` |
| `q_vesemir_10` | Assuntos de Família | `kill_monster` | `fetulho` (Fetulho (Boss)) | 1 | Nv. 56-60 | `q_vesemir_09` | 6000g / 925650 EXP + `item_fragmento_elfico` |

### Vimme Vivaldi (`vivaldi`)
- **No mapa `pomarbranco`:** ℹ️ Apenas na tabela `npcs` / outro mapa
- **Papel no fluxo atual:** Banco / Casa de Leilões / Correio
- **Missões estáticas em `game_quests`:** 0

## 3. Diagnóstico de Clareza & Sobreposição

1. **Sobreposição de Caçadas de Monstros Comuns (Arminho vs. Vernon Roche):**
   - Tanto **Arminho** (`q_arminho_01..10`, 5 abates) quanto **Vernon Roche** (`q_roche_00..10`, 15–25 abates) pedem exatamente os **mesmos monstros comuns** em cada mapa (ex.: `lobo`, `afogador`, `aparicao`, `harpia`, `carnical`, `carnical_atroz`, `arachna`, `endriuga`, `bruxaquatica`, `necroso`). Isso é bom para acumular grind, mas pode confundir iniciantes sem um subtítulo claro diferenciando *Caçada Rápida (Arminho)* vs *Contrato Pesado (Roche)*.
2. **Sobreposição de Entregas de Drops (`deliver_item`):**
   - As 6 missões de entrega de itens estão espalhadas por 4 NPCs diferentes (`ves`, `vesemir`, `arminho`, `hathori`), enquanto o jogador costuma associar **Vesemir** exclusivamente a contratos de Bosses e **Hattori** exclusivamente a forja/materiais.
3. **Fluxo de Desbloqueio de Mapas (Vesemir → Avallac'h):**
   - **Vesemir** entrega o contrato do Boss e libera `unlock_ready_<mapa>`, mas quem efetiva o desbloqueio no Atlas `[M]` é **Avallac'h**. O aviso no chat explica o passo a passo, mas um ícone/marcador visual acima do Avallac'h quando há portal pendente ajudaria ainda mais.
4. **NPCs sem Missão Estática em `game_quests` (Serviços / Dinâmicas):**
   - `baraosangrento`, `crach`, `damadolago`, `gaunter`, `johnny`, `sarah`, `tomira`, `trololo`, `vivaldi` — destaque para **Gaunter O'Dimm** (`gaunter`), que usa o sistema dinâmico infinito ("Me dê uma missão nova") em vez de registros fixos em `game_quests`.
5. **Conflitos de Referência (NPCs órfãos em `game_quests`):** ✅ Nenhum conflito — 100% das missões apontam para NPCs existentes em `npcs`.
