# Auditoria Focada no Painel `/admin` (Fluxo HD vs. Legado RPG Maker)

**Data:** 2026-12-02 • **Escopo:** Somente leitura (nenhuma alteração em código ou banco) • **Base:** `master` (`86c55a7`, tag `correcao_final`).

---

## 0. Pipeline HD Real (Referência de "Essencial")

Todos os 3 mapas ativos no banco (`pomarbranco`, `ilhatarrafa`, `encruzilhadadopomar`) são **mapas HD de imagem única** (`1376×768 px`, escala `map_scale`). Nenhum mapa atual usa tiles visuais.

### Passo a passo real (Upload → Disco/DB → Servidor → Cliente)
1. **UI no `/admin`:**
   - Botão `#btn-open-upload-hd-map` ([admin.html:148](file:///d:/witchermmo/public/admin.html#L148)) abre `#modal-upload-hd-map` ([admin.html:3257-3292](file:///d:/witchermmo/public/admin.html#L3257-L3292)).
   - Handler em [npcsTab.js:775-846](file:///d:/witchermmo/public/js/admin/npcsTab.js#L775-L846) (fora de domínio — acoplado ao módulo de NPCs) lê o arquivo em base64 e envia `POST /api/admin/maps/upload-hd` com `{ filename, base64Data, mapId, mapName }`.
2. **Backend & Processamento Python:**
   - Rota `POST /api/admin/maps/upload-hd` ([mapsRouter.js:168-215](file:///d:/witchermmo/src/routes/admin/mapsRouter.js#L168-L215)) valida magic bytes/MIME/tamanho (`validateBase64Upload`, máx. 15 MB), grava temporário `public/assets/maps/raw_<id><ext>` e executa `scripts/process_map.py` via `execFileAsync` em fila (`runHeavyTask`, timeout 60s).
   - [process_map.py:17-180](file:///d:/witchermmo/scripts/process_map.py#L17-L180) abre a imagem em RGB (sem chroma key), salva `<id>.png`, `<id>.webp` (quality 95) e `<id>.json` em `public/assets/maps/`, gera 4 caixas de colisão de borda (`collisions`) e `playerSpawn` central, e faz `INSERT ... ON CONFLICT DO UPDATE` na tabela `maps` de `database/local.db`.
   - **Achado de risco no pipeline atual:** `process_map.py:154-174` grava diretamente em `database/local.db` (SQLite local, ignorando `TURSO_DATABASE_URL` em produção), grava apenas `published_data` (deixa `draft_data = NULL`) e salva `width = cols` (ex.: `43`) em vez de pixels (`1376`), compensado por `MapManager.js:27` (`row.width > 200 ? row.width : row.width * 32`).
   - Após o Python terminar, `mapsRouter.js:200` chama `gameEngine.mapManager.loadAllMaps()` e o cliente recarrega `loadMapsList()` + `loadMapData(mapId)`.
3. **Campos gravados em `maps` (SQLite):**
   - Colunas da tabela `maps`: `id`, `name`, `width`, `height`, `spawn_x`, `spawn_y`, `ambient_theme`, `draft_data`, `published_data`, `version`, `is_test_only`, `updated_at`, `is_default_spawn`, `bgm_url`, `map_scale`.
   - Campos efetivamente usados dentro do JSON (`draft_data` / `published_data`): `bgImage` / `backgroundImage`, `overlayImage` (opcional), `map_scale`, `playerSpawn`, `collisions` (retângulos `{x, y, w, h}`), `layers.collision` (células pintadas 32×32 — usado só em `ilhatarrafa`), `spawns` (NPCs e monstros), `events` (gatilhos/ações), `bgm`.
4. **Servidor (`MapManager.js`):**
   - [MapManager.js:13-103](file:///d:/witchermmo/src/game/MapManager.js#L13-L103) lê `SELECT * FROM maps`, parseia `published_data || draft_data`, constrói `collisionGrid` unificando `layers.collision` (L51-63) + `collisions` (L66-82) em grade 32×32, instancia monstros (`populateMonstersFromMaps`, L174) e NPCs (`loadNpcsFromDB`, L107). **Nunca lê `tilesets` nem `layers.ground/decor/over`.**
5. **Cliente (`GameScene.js`):**
   - [GameScene.js:1149](file:///d:/witchermmo/public/js/scenes/GameScene.js#L1149) chama `buildMapCollisionGrid(map, mapScale)` (unifica `collisions` + `layers.collision`).
   - [GameScene.js:1206-1230](file:///d:/witchermmo/public/js/scenes/GameScene.js#L1206-L1230) resolve `bgUrl = map.backgroundImage || map.bgImage` e renderiza via `_renderParallaxLayer()` ([GameScene.js:950-1031](file:///d:/witchermmo/public/js/scenes/GameScene.js#L950-L1031)), tentando `.webp` com fallback `.png` e fatiando automaticamente em chunks `1024×1024` se `> 2048px`. Se houver `overlayImage`, renderiza com `depth = 50000`.

---

## 1. Inventário do Editor de Mapas (`tab-map-editor` e correlatos)

Legenda: **ESSENCIAL HD** • **ÚTIL** • **LEGADO** (RPG Maker / tiles) • **REDUNDANTE** • **MORTO**.

### 1.1 Toolbar, Menus e Controles de `tab-map-editor` (`public/admin.html`)

| Elemento / ID | Arquivo:Linha | Quem chama / Handler | Classe | Observação |
|---|---|---|---|---|
| `#tb-save`, `#tb-publish` | `admin.html:85-86` | `admin.js:440-445` (`saveMapDraft`, `publishMapLive`) | **ESSENCIAL HD** | Salva rascunho e publica mapa |
| `#menu-save-draft`, `#menu-publish-map` | `admin.html:26-27` | `admin.js:415-420` | **REDUNDANTE** | Duplica `#tb-save` e `#tb-publish` |
| `#menu-sync-server` | `admin.html:29` | `admin.js:421` (`syncServerCache`) | **ÚTIL** | Recarrega cache do servidor |
| `#tb-undo`, `#tb-redo` | `admin.html:88-89` | `admin.js:3748-3761` (`triggerUndo`/`Redo`) | **ÚTIL** | Undo/Redo de edição de mapa |
| `#btn-mode-events` (F6), `#btn-mode-spawn` (F7) | `admin.html:95-96` | `admin.js:1346` (`setEditorMode`) | **ESSENCIAL HD** | Colocar eventos/spawns e definir spawn inicial |
| `#btn-mode-tiles` (F5) / `#menu-mode-tiles` | `admin.html:94`, `36` | `admin.js:1346`, `337` | **LEGADO** *(compartilhado c/ colisão)* | Hoje só serve para pintar camada `collision` no HD |
| `#menu-mode-events` | `admin.html:37` | `admin.js:422` | **REDUNDANTE** | Duplica `#btn-mode-events` |
| `#draw-tools-group` (`pencil`, `rect`, `fill`, `eraser`, `area-select`, `#sel-brush-size`) | `admin.html:100-112` | `admin.js:3004-3740` | **LEGADO** *(parcial)* | `pencil`/`eraser`/`rect`/`area-select` usados em `collision`; `fill` e pintura visual de tiles são legado |
| `#layers-group`: `1: Chão`, `2: Decor`, `3: Cobertura` | `admin.html:116-118` | `admin.js:3406` (`setLayer`) | **LEGADO** | 0 tiles não-zero nos 3 mapas |
| `#layers-group`: `🚫 Colisão` | `admin.html:119` | `admin.js:3406` (`setLayer("collision")`) | **ESSENCIAL HD** | Pinta grade `layers.collision` (usado em `ilhatarrafa`) |
| `#btn-rect-collision-tool` | `admin.html:143` | `admin.js:3293` (`saveMapWithCollisionLive`) | **ESSENCIAL HD** | Editor manual de retângulos `collisions` HD |
| `#btn-test-reachability` | `admin.html:144` | `admin.js` → `GET /maps/:id/reachability` | **ESSENCIAL HD** | Teste BFS de alcançabilidade (Fase 4D) |
| `#btn-auto-detect-collision` | `admin.html:142` | `admin.js:3450` (`autoDetectCollisions`) | **ÚTIL** | Heurística de cor em imagem HD |
| `#btn-open-upload-hd-map` | `admin.html:148` | `npcsTab.js:775` → `POST /maps/upload-hd` | **ESSENCIAL HD** | Entrada principal do pipeline HD |
| `#btn-open-map-bgm` | `admin.html:149` | `admin.js:8832` (`modal-map-bgm`) | **ESSENCIAL HD** | Define trilha sonora do mapa |
| `#btn-quick-playtest-map`, `#map-quick-name-input` | `admin.html:160-161` | `admin.js:460-475` | **ESSENCIAL HD** | Renomear e testar mapa no jogo |
| `#tb-toggle-xray` + painel `#map-xray-content` | `admin.html:166`, `325-366` | `admin.js:4253` (`renderMapXRaySidebar`) | **ESSENCIAL HD** | Lista/edita NPCs, monstros e eventos do mapa |
| `#btn-toggle-xray` | `admin.html:327` | `admin.js:4447` | **REDUNDANTE** | Duplica `#tb-toggle-xray` (L166) |
| `#chk-grid` | `admin.html:168` | `admin.js:3951` (`renderMapGrid`) | **ÚTIL** | Grade visual 32×32 sobre o HD |
| `#btn-zoom-25/50/100/200` + `#slider-zoom` + `#sel-zoom` + `#canvas-floating-zoom` (6 botões) | `admin.html:124-136`, `298-304` | `admin.js:1405` (`setCanvasZoom`) | **REDUNDANTE** | **12 controles em 3 locais** para a mesma função |
| `#btn-import-rpgmaker-map`, `#input-rpgmaker-json-file` | `admin.html:145-146` | `admin.js:3527` (`importRpgMakerMap`) | **LEGADO** | Importa JSON `MapXXX.json` do RPG Maker |
| `#btn-load-full-map-bg`, `#input-full-bg-image-file` | `admin.html:147`, `152` | `admin.js:576` (`modal-full-map-bg`) | **LEGADO / REDUNDANTE** | Fluxo antigo de Parallax/Chão+Overlay (substituído por `upload-hd`, exceto troca manual de overlay) |
| `#btn-open-resize-active-map` | `admin.html:150` | `admin.js:660` (`smartLosslessResizeCanvas`) | **LEGADO** | Redimensiona arrays de tiles sem perda |
| `#btn-toggle-overlay-layer` | `admin.html:151` | `admin.js:430` | **ÚTIL** | Liga/desliga preview de `overlayImage` (0 mapas usam hoje) |
| `#btn-fill-entire-layer` | `admin.html:153` | `admin.js:527` | **LEGADO** | Preenche camada inteira com tile selecionado |
| Paleta esquerda: `#select-active-tileset`, `#btn-refresh-tilesets`, `#input-import-tileset-file`, `#select-flag-mode-dropdown`, `#btn-open-tileset-library`, `#btn-open-map-templates`, abas `A..E/R`, sub-abas `A1..A5`, `#tileset-palette-canvas` | `admin.html:184-245` | `admin.js:1451-2125` | **LEGADO** | 100% RPG Maker (tilesets, auto-tiles A1..A5, flags 16-bit, templates de tile) |
| Árvore de mapas (`#map-tree-list`, `#btn-new-map-modal`, `#btn-edit-map-props`, `#btn-duplicate-map`) | `admin.html:255-266` | `admin.js:2334-2857` | **ESSENCIAL HD** | Navegação, propriedades, duplicação e ponto inicial |
| Popup `#area-select-popup` (`#btn-area-apply-collision`, `#btn-area-remove-collision`, `#btn-area-bind-event`) | `admin.html:284-294` | `admin.js:3150-3210` | **ÚTIL** | Aplica/remove colisão ou vincula evento em bloco |

### 1.2 Modais de Mapa (`public/admin.html`)

| Modal | Linha | Classe | Motivo |
|---|---|---|---|
| `#modal-upload-hd-map` | `admin.html:3257` | **ESSENCIAL HD** | Pipeline oficial de mapa HD |
| `#modal-map-bgm` | `admin.html:3294` | **ESSENCIAL HD** | BGM do mapa |
| `#modal-event-editor` | `admin.html:3334` | **ESSENCIAL HD** | Editor de eventos/portais/diálogos |
| `#modal-map-entity-picker` | `admin.html:3469` | **ESSENCIAL HD** | Escolhe NPC/Monstro/Evento no canvas |
| `#modal-spawn-monster`, `#modal-spawn-npc` | `admin.html:3511`, `3559` | **ESSENCIAL HD** | Posiciona spawns no mapa HD |
| `#modal-quick-shop-editor` | `admin.html:3638` | **ÚTIL** | Atalho para editar loja de NPC no mapa |
| `#modal-map-props` | `admin.html:3695` | **ESSENCIAL HD** | Nome, escala (`map_scale`), tema, spawn |
| `#modal-tileset-library` | `admin.html:3777` | **LEGADO** | Biblioteca de 419 PNGs de tilesets RPG Maker |
| `#modal-map-templates` | `admin.html:3805` | **LEGADO** | Templates de mapa em tiles |
| `#modal-resize-active-map` | `admin.html:3862` | **LEGADO** | Redimensionamento de grade de tiles |
| `#modal-full-map-bg` | `admin.html:3899` | **LEGADO / REDUNDANTE** | Fluxo antigo Parallax (166 linhas no HTML + 770L no JS) |

### 1.3 Atalhos de Teclado (`public/js/admin.js:331-411`)

| Atalho | Linha | Efeito | Classe |
|---|---|---|---|
| `Ctrl+S` | `admin.js:390` | `saveMapDraft()` | **ESSENCIAL HD** |
| `Ctrl+Z`, `Ctrl+Y` / `Ctrl+Shift+Z` | `admin.js:395-403` | `triggerUndo` / `triggerRedo` | **ÚTIL** |
| `Delete`/`Backspace`, `Ctrl+C/X/V` | `admin.js:362-388` | Apagar/copiar/cortar/colar entidade no mapa | **ESSENCIAL HD** |
| `F6` (Eventos), `F7` (Spawn), `F8` (NPCs), `F9` (Monstros) | `admin.js:341-360` | Troca modo/aba | **ÚTIL** |
| `F5` (Modo Tiles) | `admin.js:337` | `setEditorMode("tiles")` | **LEGADO** *(usado hoje p/ colisão pintada)* |
| `P` (pencil), `R` (rect), `B` (fill), `E` (eraser) | `admin.js:405-408` | `setDrawTool(...)` | **LEGADO** *(parcial: `B` flood fill só faz sentido em tiles)* |

### 1.4 Rotas de Mapa & Tileset (`src/routes/admin/mapsRouter.js`, 22 rotas)

| Rota | Linha | Quem chama | Classe |
|---|---|---|---|
| `POST /maps/upload-hd` | `mapsRouter.js:168` | `npcsTab.js:817` | **ESSENCIAL HD** |
| `GET /maps`, `GET /maps/:id`, `POST /maps`, `PUT /maps/:id`, `PUT /maps/:id/draft`, `POST /maps/:id/publish`, `DELETE /maps/:id` | `mapsRouter.js:317-745` | `admin.js`, `check:data`, testes | **ESSENCIAL HD** |
| `GET /maps/:id/reachability` | `mapsRouter.js:611` | `admin.js`, `phase4_admin.test.mjs`, `phase5_closure.test.mjs` | **ESSENCIAL HD** |
| `GET /maps/:id/versions`, `POST /maps/:id/rollback` | `mapsRouter.js:623-713` | `admin.js`, `phase2_integrity.test.mjs`, `phase35_closure.test.mjs` | **ESSENCIAL HD** |
| `PUT /maps/:id/set-default-spawn`, `PUT /maps/:id/bgm`, `GET /bgm/list`, `POST /bgm/upload` | `mapsRouter.js:218-315`, `746` | `admin.js`, `phase1_security.test.mjs` | **ESSENCIAL HD** |
| `POST /maps/:id/teleport-all` | `mapsRouter.js:763` | `admin.js:2280` (`tab-world-maps`) | **ÚTIL** |
| `GET /maps/files` | `mapsRouter.js:63` | `admin.js:578` (`loadParallaxFilesList`) | **LEGADO / ÚTIL** |
| `POST /maps/upload-parallax` | `mapsRouter.js:106` | `admin.js:730` (`modal-full-map-bg`) | **LEGADO / REDUNDANTE** |
| `GET /tilesets/rpgmaker-definitions`, `PUT /tilesets/:id/flags`, `GET /tilesets`, `POST /tilesets/upload` | `mapsRouter.js:869-982` | `admin.js:1453, 1509, 2055, 2112` (só painel) | **LEGADO** |

---

## 2. Dados de Tile (Banco, JSONs dos Mapas, Cliente e Servidor)

### 2.1 Tabela `tilesets` (8 linhas no banco)
- **Conteúdo:** `witcher_base`, `vizima_base`, `rmmv_mundo`, `rmmv_exterior`, `rmmv_interior`, `rmmv_calabou_o`, `rmmv_sci_fi_exterior`, `rmmv_sci_fi_interior`.
- **Quem lê:**
  - `MapManager.js` (servidor): **NÃO lê `tilesets`** (0 referências).
  - `BootScene.js:18-27` (cliente): **NÃO consulta a tabela**, mas **ainda faz preload hardcoded** de 3 spritesheets legados (`bq_tiles`, `vizima_base_img`, `witcher_base_img`) e `vizima_collision.json` em todo login — peso morto de rede/RAM para os 3 mapas HD.
  - `GameScene.js:1157-1281`: mantém código de renderização de `Tiled JSON` e loop de `map.layers.ground/decor/over`, mas com `bgUrl` presente e todos os tiles `=== 0`, **0 tiles são renderizados**.
  - Único consumidor real da tabela `tilesets`: `src/routes/admin/mapsRouter.js:869-982` ↔ `public/js/admin.js:1453-2112`.

### 2.2 Tamanho medido de `draft_data` e `published_data` (3 mapas atuais)

| Mapa | `draft_data` | `published_data` | `layers.ground` + `decor` + `over` | `layers.collision` | `collisions` (HD rects) | % do JSON em tiles vazios (`0`) |
|---|---:|---:|---:|---:|---:|---:|
| `ilhatarrafa` | 12,55 KB | 12,50 KB | **8,06 KB** (3.096 células, **0 não-zero**) | 2,02 KB (**9 células = 1**) | — | **64,5%** |
| `pomarbranco` | 12,63 KB | 12,63 KB | **8,06 KB** (3.096 células, **0 não-zero**) | 2,02 KB (**0 células = 1**) | 0,21 KB (4 rects) | **80,1%** *(incl. collision zerada)* |
| `encruzilhadadopomar` | 1,55 KB | 1,55 KB | **0 KB** (chave `layers` ausente) | **0 KB** | 0,21 KB (4 rects) | **0%** |

- **Conclusão sobre colisão HD:** A colisão HD (`collisions: [{x,y,w,h}]`) **NÃO depende** de `tilesets` nem de `layers.ground/decor/over`. **Porém**, `ilhatarrafa` ainda possui **9 células pintadas** em `layers.collision` (lidas por `MapManager.js:51-63` e `GameScene.js:1054`). Portanto, `layers.collision` **ainda está ativo** até que essas 9 células sejam migradas para `collisions` (retângulos) ou que se mantenha a pintura de colisão 32×32 como ferramenta HD.
- **Rotas `/tilesets` e `/maps/files`:** `/tilesets*` (4 rotas em `mapsRouter.js:869-982`) são chamadas apenas por `admin.js:1453, 1509, 2055, 2112` (nenhum código do jogo). Não existe rota `/maps/files/templates` no servidor (os templates em `#modal-map-templates` são gerados no cliente em `admin.js:1713-1790`). `/maps/files` (`mapsRouter.js:63`) é chamada só por `admin.js:578`.

---

## 3. Dependências Compartilhadas (Impacto de Remoção do Legado)

| Item LEGADO | O que quebra se remover sem refatoração | Seguro remover isolado? | Pré-requisito de refatoração |
|---|---|---|---|
| Paleta de tiles (`A..E/R`, `A1..A5`, `#tileset-palette-canvas`, `rmmvSheets`, flags 16-bit, `loadTilesetsList..saveActiveTilesetFlags`, `mapsRouter` `/tilesets*`) | `admin.js:2916` (`loadMapData` chama `changeActiveTileset`); `admin.js:3762` (`renderFullMapCanvas` chama `drawTile` para `ground/decor/over`); `tests/phase3_unification.test.mjs` (checa ausência de tilesets legados — verificar assert) | **NÃO (precisa limpeza leve)** | Remover chamada `changeActiveTileset` em `loadMapData` e pular `drawTile` quando mapa tem `bgImage` |
| Camadas `1: Chão`, `2: Decor`, `3: Cobertura` + `#btn-fill-entire-layer` | `activeLayer` inicializa em `"ground"` (`admin.js:147`). `saveMapDraft` persiste `layers.ground/decor/over`. `pushUndoState` faz snapshot de `layers` | **NÃO** | Trocar `activeLayer` padrão para `"collision"` e manter preservação de `layers` ao carregar snapshots antigos de `map_versions` |
| Ferramentas `pencil`/`rect`/`eraser` + modo `F5` (`tiles`) | **QUEBRA pintura de colisão** (`layers.collision`) usada em `ilhatarrafa` e testada em `tests/phase5_closure.test.mjs` | **NÃO** | Renomear modo F5 de "Tiles" para "Colisão HD" mantendo `pencil`/`eraser`/`rect` só para `collision` (e remover `fill`/balde) |
| `#modal-map-templates`, `#btn-import-rpgmaker-map` (`importRpgMakerMap`) | **Nada fora do admin** (0 referências em `src/`, `tests/`, `check:data`) | **SIM** | Nenhum |
| `#modal-tileset-library`, `#modal-resize-active-map` (`smartLosslessResizeCanvas`) | **Nada fora do admin** (0 referências em `src/`, `tests/`, `check:data`) | **SIM** | Nenhum (verificar se `btn-import-tileset-file` é removido junto) |
| `#modal-full-map-bg` (`loadParallaxFilesList`, `POST /maps/upload-parallax`) | Apenas troca manual de `overlayImage` se algum dia quiser telhado separado sem re-upload | **SIM (se não usar overlay)** | Decisão do usuário (item 7) |
| Snapshots antigos em `map_versions` (20 linhas no banco, 12,9 KB cada) | `POST /maps/:id/rollback` restaura JSON antigo com `layers.*`. Testado em `phase2_integrity.test.mjs` e `phase35_closure.test.mjs` | **NÃO apagar `map_versions`** | Manter leitura compatível de `layers.collision` em `MapManager` e `GameScene` |
| `BootScene.js:18-27` (preload `bq_tiles`, `vizima_base_img`, `witcher_base_img`) | Apenas se existir mapa sem `bgImage` (0 mapas hoje) | **SIM (em etapa separada)** | Confirmar que nenhum teste de cliente depende dessas 3 chaves |

---

## 4. Outras Abas (Fora do Mapa) — Redundâncias, Mortos e Campos Não Lidos

### 4.1 Abas redundantes ou mortas (das 21 abas e 20 modais)
- **MORTO — `tab-map-events` (`admin.html:2239-2261`, 29L):** Tabela `#map-events-table` tem **0 referências em todo o JS**. Ao abrir `⚙️ Avançado → 🗺️ Lista Global de Eventos`, exibe tabela eternamente vazia. O Raio-X do mapa (`#xray-list-events`) já lista e edita todos os eventos.
- **REDUNDANTE — `tab-world-maps` (`admin.html:369-424`, 56L + `admin.js:2126-2333`, 208L):** Duplica a árvore de mapas (`#map-tree-list`), adicionando apenas o botão `Teleportar Todos` (`POST /maps/:id/teleport-all`), que caberia na árvore ou em `tab-gm-tools`.
- **REDUNDANTE — Barra de menu superior (`admin.html:24-68`):** Duplica **12 links de abas** que já existem na barra principal / dropdown `⚙️ Avançado ▾` (`admin.html:3217-3247`) e duplica Salvar/Publicar/Modos da toolbar.
- **REDUNDANTE — Botões de acesso a `tab-sprite-manager`:** 4 botões diferentes levam à mesma aba (`L47`, `L1281`, `L2707`, `L3237`).
- **REDUNDANTE — `tab-skills` (`admin.html:1955`) vs. árvore de skills em `tab-classes` (`admin.html:2890`):** Duas telas editam a mesma tabela `skills`.
- **COSMÉTICO / ENGANOSO — `tab-ai-presets` (`admin.html:497-516` + `switchesVarsTab.js:160-243` + `entitiesRouter.js:801-839`):** Promete "18 comportamentos FSM" (`pack_hunter`, `summoner_necromancer`, `suicide_bomber`, etc.), mas `POST /ai-presets/apply` só sobrescreve 7 colunas numéricas (`behavior`, `aggro_radius`, `attack_range`, `attack_cooldown_ms`, `move_speed`, `scale`, `is_boss`). `Monster.js` nunca lê nomes de presets; lê apenas `behavior` (`passive`/`aggressive`) e `special_behaviors` JSON.
- **MANUAL DESATUALIZADO — `#modal-admin-help` (`admin.html:4065-4200`):** Menciona mapa `Vizima` inexistente (`L4092`), "72 habilidades" em vez de 139 (`L4105`), ferramentas do pixel editor removidas na 4A-1 (`L4154`: Lápis/Borracha/Balde/Conta-gotas/Substituição de Cores) e botão "IA Gemini" removido do Sprite Manager (`L4155`).
- **ACOPLAMENTO FORA DE DOMÍNIO:** O handler de `#modal-upload-hd-map` está dentro de `public/js/admin/npcsTab.js:775-846` em vez do módulo de mapas.

### 4.2 Campos editáveis no `/admin` que o motor (`src/` fora de `routes/admin`) NUNCA lê (0 referências)
Medição por grep em todos os arquivos de `src/` excluindo `src/routes/admin/`:
- **`items`:** `auction_min` (`0`), `auction_max` (`0`), `req_level` (`0`), `magic_atk` (`0`), `magic_def` (`0`), `res_debuff` (`0`), `res_crit` (`0`). *(Nota: `use_effect` = 27 refs, `equip_slot` = 8, `rarity` = 7 — estes SÃO lidos.)*
- **`monsters`:** `ai_preset` (`0`), `ai_behavior` (`0`), `aggro_range` (`0` — motor usa `aggro_radius`), `weakness` (`0`), `drop_table` (`0` — drops vêm da tabela `loot_tables`), `magic_atk` (`0`), `magic_def` (`0` — fórmula usa `b.mdf`).
- **`skills`:** `damage_formula` (`0` — motor usa `formula`), `aoe_radius` (`0`).
- **`hero_classes`:** `initial_equip` (`0`).

---

## 5. Métricas por Classe e por Arquivo

| Arquivo | Total Linhas | Funções / Rotas | ESSENCIAL HD | ÚTIL | LEGADO | REDUNDANTE | MORTO |
|---|---:|---:|---:|---:|---:|---:|---:|
| `public/admin.html` | 4.477 | 244 botões id | ~2.380 L (136 btns) | ~720 L (42 btns) | ~890 L (38 btns) | ~458 L (26 btns) | ~29 L (2 ids*) |
| `public/js/admin.js` | 9.023 | 133 funcs | ~4.780 L (65 f) | ~1.710 L (29 f) | ~2.290 L (34 f) | ~243 L (5 f) | 0 L (0 f) |
| `public/js/admin/*.js` (10 arq.) | 4.219 | 74 funcs | ~3.625 L (62 f) | ~510 L (10 f) | ~84 L (2 f — AI presets) | 0 L | 0 L |
| `src/routes/admin/mapsRouter.js` | 983 | 22 rotas | ~730 L (15 r) | ~82 L (2 r) | ~171 L (5 r) | 0 L | 0 L |
| `src/routes/admin/*.js` (7 outros) | 2.848 | 74 rotas | ~2.550 L (66 r) | ~259 L (6 r) | ~39 L (2 r — AI presets) | 0 L | 0 L |
| **TOTAL PAINEL `/admin`** | **21.550** | **207 f / 96 r** | **~14.065 L (65,3%)** | **~3.281 L (15,2%)** | **~3.474 L (16,1%)** | **~701 L (3,3%)** | **~29 L (0,1%)** |

*\*Nota: Os 2 `<button id>` sem referência direta por ID em JS são `#btn-tool-area-select` (usado via `data-tool`) e `#btn-save-state` (`type="submit"` de `#state-form`); o item efetivamente morto é a aba `tab-map-events` (`#map-events-table`, 29L).*

- **Potencial de remoção (`LEGADO + MORTO`):** **~3.503 linhas** (**16,3%** do painel `/admin`), sendo **~2.290 linhas só em `public/js/admin.js`** (-25,4% do arquivo) e **~919 linhas em `public/admin.html`** (-20,5%).
- **Se incluir `REDUNDANTE` (zoom 3×, menubar duplicado, `tab-world-maps`):** economia total sobe para **~4.204 linhas** (**19,5%**).

---

## 6. Proposta de Remoção Segura (NÃO EXECUTAR — Apenas Plano)

Cada etapa deve ter **backup do DB + commit + tag** antes (`pre_clean_N`) e depois (`clean_N`), permitindo rollback imediato via `git reset --hard pre_clean_N` + restauração do backup.

1. **Etapa 1 — Risco Mínimo (Morto & Texto desatualizado):**
   - **Sai:** aba morta `tab-map-events` (`admin.html:2239-2261` + entrada no menu `L3230` + `admin.js:265`), atualização do texto de `#modal-admin-help` (`L4091-4155`).
   - **Refatoração prévia:** nenhuma.
   - **Validação:** `npm run check:data`, `npx eslint src public/js --quiet`, abrir `/admin` sem erros no console.
2. **Etapa 2 — Risco Baixo (Modais e importadores 100% isolados):**
   - **Sai:** `#modal-map-templates`, `#modal-tileset-library`, `#modal-resize-active-map`, `#btn-import-rpgmaker-map` (`importRpgMakerMap`), `#btn-fill-entire-layer`, `#modal-select-rpgmaker-char` (se não usar folhas 8-chars).
   - **Refatoração prévia:** nenhuma (0 referências fora de `admin.html`/`admin.js`).
   - **Validação:** `check:data`, abrir/salvar/publicar os 3 mapas, `tests/phase4_admin.test.mjs`, `tests/final_correction.test.mjs`.
3. **Etapa 3 — Risco Baixo/Médio (Redundâncias de UI):**
   - **Sai:** controles duplicados de zoom (manter só barra flutuante ou só seletor da toolbar), botão duplicado `#btn-toggle-xray`, itens duplicados do menubar superior (`L26-57`).
   - **Refatoração prévia:** mover handler de `#modal-upload-hd-map` de `npcsTab.js:775-846` para `admin.js` (ou módulo de mapas).
   - **Validação:** teste manual de zoom, salvar/publicar, upload HD e Raio-X + `check:data`.
4. **Etapa 4 — Risco Médio (Paleta RPG Maker, Camadas de Tile e Rotas `/tilesets`):**
   - **Sai:** painel esquerdo de paleta de tilesets (`A..E/R`, `A1..A5`, flags 16-bit), camadas `1: Chão`/`2: Decor`/`3: Cobertura`, `rmmvSheets`, `loadTilesetsList..saveActiveTilesetFlags`, `applyFloodFill`, `drawTile` para mapas HD, 4 rotas `/tilesets*` em `mapsRouter.js`.
   - **Refatoração prévia obrigatória:** fixar `activeLayer = "collision"` por padrão; renomear F5 para "Colisão HD" mantendo `pencil`/`eraser`/`rect`; manter compatibilidade de leitura/preservação de `layers.collision` em `MapManager.js`, `GameScene.js` e `POST /maps/:id/rollback`.
   - **Validação:** `check:data`, rollback de snapshot antigo (`tests/phase2_integrity.test.mjs` + `tests/phase35_closure.test.mjs`), alcançabilidade BFS (`tests/phase4_admin.test.mjs`), tecla `F9` (debug colisão no jogo), abrir/editar colisão/publicar cada um dos 3 mapas.
5. **Etapa 5 — Risco Médio (Limpeza de Dados & BootScene — Opcional):**
   - **Sai:** arrays vazios `layers.ground/decor/over` dos JSONs de `pomarbranco` e `ilhatarrafa` (-16 KB no banco), preload dos 3 tilesets legados em `BootScene.js:18-27`, e (opcional) tabela `tilesets` via migração 016.
   - **Refatoração prévia:** migrar as 9 células de `layers.collision` de `ilhatarrafa` (ou manter só `layers.collision`).
   - **Validação:** suíte completa (59/59 testes) + login real nos 3 mapas + `F9` + `check:data`.

---

## 7. Itens que Dependem de Decisão do Usuário

1. **Importador de mapa RPG Maker (`#btn-import-rpgmaker-map`) e Modelos (`#modal-map-templates`):** remover agora ou manter "por precaução"?
2. **`#modal-full-map-bg` e `overlayImage` (Telhados separados):** pretende usar imagem de overlay (telhados/copas acima do personagem) nos mapas HD? Se sim, manter apenas o seletor de `overlayImage` dentro de `#modal-upload-hd-map` ou `#modal-map-props` e remover o restante de `#modal-full-map-bg` e `POST /maps/upload-parallax`.
3. **Colisão pintada 32×32 (`layers.collision`, usada em 9 células de `ilhatarrafa`):** manter a pintura por pincel 32×32 lado a lado com o editor de retângulos (`collisions`), ou migrar `ilhatarrafa` para retângulos puros e usar só retângulos?
4. **Tabela `tilesets` (8 linhas) e snapshots antigos em `map_versions`:** manter a tabela `tilesets` intacta no banco (removendo só UI/rotas) ou dropar via migração 016? Recomenda-se **manter `map_versions` intacta** para não perder histórico de rollback.
5. **`tab-world-maps` e `tab-ai-presets`:** absorver "Teleportar Todos" na árvore de mapas/GM e remover `tab-world-maps`? Esconder/remover `tab-ai-presets` ou renomear para "Presets Numéricos de Monstro"?
6. **Bug encontrado em `scripts/process_map.py` (Item 0):** ele grava em `database/local.db` diretamente (não usa Turso) e deixa `draft_data = NULL`. Deseja corrigir isso junto na etapa de limpeza do fluxo HD?
