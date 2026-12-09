# AUDITORIA PADRÃO MMO, CAPACIDADE DE MAPAS & MOTOR DE EVENTOS
> Gerado por inspeção somente leitura de `database/local.db` (`maps.published_data`, `world_bosses`, `scheduler_runs`) e do código-fonte em 2026-12-06T05:41:43.464Z. **Zero alterações feitas no jogo.**

**Placar Geral:** ✅ REAL: **3** | ⚠️ PARCIAL: **4** | ❌ AUSENTE/RISCO: **4**

## 1. CAPACIDADE DOS MAPAS & TILES (LEVEL DESIGN + INFRA)

Cálculo fiel ao `MapManager.loadAllMaps()` (`src/game/MapManager.js:27-138`): dimensões reais = `nativeSize × map_scale`, tile = `32×32 px`, tiles caminháveis descontam `layers.collision`, caixas `collisions` e `waterZones`. Capacidade recomendada usa ~70 tiles caminháveis/jogador após descontar ~18 tiles de zona de combate por monstro (teto confortável de 45 jogadores/mapa).

| Mapa (`id`) | Nome | Escala | Dimensões Reais (px) | Tiles (`W×H`) | Total Tiles | Caminháveis (% bloq.) | Monstros | NPCs | Cap. Rec. |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `byways` | Byways | 1.35x | 1814×1037 | 57×33 | 1.881 | 857 (54%) | 14 | 0 | **9** |
| `carvalhoancestral` | Carvalho Ancestral | 1.35x | 1814×1037 | 57×33 | 1.881 | 1.055 (44%) | 16 | 0 | **11** |
| `drakkar` | Drakkar de Skellige | 1.35x | 1814×1037 | 57×33 | 1.881 | 1.541 (18%) | 1 | 0 | **22** |
| `encruzilhadadopomar` | Encruzilhada do Pomar | 1x | 1376×768 | 43×24 | 1.032 | 564 (45%) | 18 | 0 | **4** |
| `ilhatarrafa` | Ilha Tarrafa | 1.35x | 1858×1037 | 59×33 | 1.947 | 1.000 (49%) | 35 | 0 | **5** |
| `kaermorhen` | Kaer Morhen | 1.35x | 1814×1037 | 57×33 | 1.881 | 777 (59%) | 1 | 0 | **11** |
| `lindenvale` | Lindenvale | 1.35x | 1814×1037 | 57×33 | 1.881 | 812 (57%) | 26 | 0 | **5** |
| `midcopse` | Midcopse | 1.35x | 1814×1037 | 57×33 | 1.881 | 954 (49%) | 32 | 0 | **5** |
| `minadoirmao` | Mina do Irmão Desaparecido | 1.35x | 1814×1037 | 57×33 | 1.881 | 932 (50%) | 21 | 0 | **8** |
| `pantanoretorcido` | Pântano Retorcido | 1.35x | 1814×1037 | 57×33 | 1.881 | 1.139 (39%) | 26 | 0 | **10** |
| `poleirodocorvo` | Poleiro do Corvo | 1.35x | 1814×1037 | 57×33 | 1.881 | 647 (66%) | 19 | 0 | **4** |
| `pomarbranco` | Pomar Branco | 1.35x | 1858×1037 | 59×33 | 1.947 | 1.247 (36%) | 11 | 0 | **15** |
| `ruinascarbonizadas` | Ruínas Carbonizadas | 1.35x | 1814×1037 | 57×33 | 1.881 | 1.095 (42%) | 27 | 0 | **9** |
| `undvik` | Undvik — Campo de Gelo | 1.35x | 1814×1037 | 57×33 | 1.881 | 925 (51%) | 2 | 0 | **13** |

- **Média geral de tiles por mapa:** **1.830 tiles** (média de **968 tiles caminháveis**).
- **Totais do Mundo (14 mapas):** 25.617 tiles totais | 13.545 caminháveis | **249** instâncias de monstros | **0** entidades de NPC.
- **Capacidade estimada total:** **~131 jogadores simultâneos** distribuídos pelos 14 mapas (servidor configurado para **100 jogadores** em `src/server.js`, bem dimensionado para o espaço físico dos mapas).

## 2. AUDITORIA DE NPCs & MOTOR DE EVENTOS (PISO, CENA, TIMER E HORA)

Inventário de eventos em `published_data.events` nos 14 mapas: `event:player_interact_e` (1).

### 2.1 NPCs (Movimento, Diálogo, Loja, Quest & Distância no Servidor) — ⚠️ PARCIAL
- **Comportamento:** NPCs são estáticos em coordenadas fixas carregadas de `published_data.events` (`src/game/MapManager.js:185-235`); não há patrulha/roam de NPCs.
- **Validação de distância no servidor (`src/network/socketHandlers.js`):**
  - `shop_buy` (`src/network/socketHandlers.js:2020`): distância validada = **SIM**
  - `quest_accept` (`src/network/socketHandlers.js:2324`): distância validada = **NÃO**
  - `quest_turn_in` (`src/network/socketHandlers.js:2363`): distância validada = **SIM**
  - `trigger_event` (N/A): distância validada = **NÃO**
- **Diagnóstico:** Falta validar `Math.hypot(player.x - npc.x, player.y - npc.y) <= 220` no servidor em handlers de loja/quest; cliente adulterado pode interagir remotamente.

### 2.2 Eventos de Piso (Touch / Step / Portais / Trigger Zones) — ❌ AUSENTE/RISCO
- **Nos mapas:** **0** eventos de piso/portal/touch nos 14 mapas.
- **Fluxo Cliente → Servidor:** detectados no cliente em `public/js/scenes/GameScene.js:63`, `public/js/scenes/GameScene.js:64`, `public/js/scenes/GameScene.js:182` e processados no servidor em `src/network/socketHandlers.js:1212`, `src/network/socketHandlers.js:2443`, `src/network/socketHandlers.js:2453`.
- **Anti-spam:** há trava no cliente ao acionar portal/transição, mas falta um cooldown server-side dedicado por `eventId`/tile para evitar disparo repetido em pacotes simultâneos.

### 2.3 Eventos de Cena (Cutscenes / Diálogos / Câmera) — ⚠️ PARCIAL
- **Isolamento:** **100% locais no cliente** (`public/js/scenes/GameScene.js` / `public/js/ui/UIManager.js`); diálogos/cenas de um jogador nunca travam outros jogadores no mapa.
- **Proteção durante leitura:** **AUSENTE** — não existe flag `inCutscene`/`isInDialog` no servidor; fora de Safe Zone, um monstro pode atacar e matar o jogador enquanto ele lê o diálogo.

### 2.4 Eventos de Timer (Temporizadores / Contagens / Vazamentos) — ⚠️ PARCIAL
- **Timers globais no servidor:** 5 `setInterval` em `src/game/GameEngine.js` (`src/game/GameEngine.js:146`, `src/game/GameEngine.js:151`, `src/game/GameEngine.js:156`, `src/game/GameEngine.js:161`) com limpeza em `stop()` (`src/game/GameEngine.js:172`, `src/game/GameEngine.js:173`, `src/game/GameEngine.js:174`).
- **Timers por jogador:** 4 `setTimeout` em `src/network/socketHandlers.js` (ex.: `src/network/socketHandlers.js:341`, `src/network/socketHandlers.js:2849`, `src/network/socketHandlers.js:2860`); não há um registro `player.timers` cancelado automaticamente no `disconnect` (`src/network/socketHandlers.js:3163`).

### 2.5 Eventos de Hora / Relógio (Ciclo Dia/Noite & Horário Real) — ⚠️ PARCIAL
- **Agendador / World Bosses:** `scheduler_runs` = **0** registros; `world_bosses` = **0** registros; relógio de Brasília verificado em `src/game/GameEngine.js:165`, `src/game/GameEngine.js:1297`, `src/game/GameEngine.js:1303`.
- **Sincronização Dia/Noite:** Cliente (**AUSENTE**) — não há ciclo visual dia/noite sincronizado entre servidor e clientes nem NPCs/eventos condicionados por turno nos 14 mapas (0 eventos com horário).

## 3. TRAVAS DE SEGURANÇA DE BROWSER MMORPG (ANTI-EXPLOIT & SESSÃO)

| Mecanismo | Status | Evidência (`arquivo:linha`) & Diagnóstico |
| :--- | :---: | :--- |
| **Duplo Login / Multi-Aba** | ❌ AUSENTE/RISCO | `src/network/socketHandlers.js:180` — Não derruba a sessão antiga em `join_game`; 2 abas na mesma conta podem duplicar ações ou corromper estado. |
| **Anti-Combat-Log (Desconexão em Luta)** | ✅ REAL | `src/network/socketHandlers.js:3163` — Mantém personagem temporariamente vulnerável em combate. |
| **Chat & Inputs (Anti-XSS / Spam)** | ❌ AUSENTE/RISCO | `src/network/socketHandlers.js:0` — Sanitização server-side: **NÃO**; Rate-limit anti-flood server-side: **NÃO** (UI escapa com `escapeHtml`, mas backend deve filtrar e limitar flood). |
| **Rate-Limit Global & Payload Socket.io** | ✅ REAL | `src/server.js:80` / `src/network/socketHandlers.js:24` — `maxHttpBufferSize`: **CONFIGURADO**; Rate-limit global por socket: **SIM**. |
| **AFK / Idle Kick & Sessões Fantasma** | ❌ AUSENTE/RISCO | `src/server.js:78` / *(não encontrado)* — `pingTimeout`: **CONFIGURADO**; AFK/Idle kick automático: **NÃO**. |
| **SQLite em Produção (WAL + busy_timeout)** | ✅ REAL | `src/db/client.js:49`, `src/db/client.js:50` — `PRAGMA journal_mode = WAL` (ativo no banco: `wal`) e `PRAGMA busy_timeout = 5000` configurados em `src/db/client.js`. |

## 4. RESUMO FINAL DE GAPS (PRIORIZADO PARA PRODUÇÃO ONLINE)

### Prioridade P0 — Críticos (`❌ AUSENTE/RISCO`)
- **Eventos de Piso (Touch/Portais/Triggers) + cooldown anti-spam**
- **Duplo Login / Multi-Aba (derrubar sessão antiga em join_game)**
- **Chat & Inputs (Sanitização Anti-XSS + Rate-Limit no servidor)**
- **AFK / Idle Kick & Limpeza de Sessões Fantasma**

### Prioridade P1 — Parciais / Hardening (`⚠️ PARCIAL`)
- **NPCs: Validação de distância no servidor (loja/quest/diálogo)**
- **Eventos de Cena (Cutscenes/Diálogos) locais + proteção contra morte**
- **Eventos de Timer (Jobs/Skills) e limpeza segura no disconnect**
- **Eventos de Hora/Relógio (Ciclo Dia/Noite + Horário de Brasília + Sync)**
