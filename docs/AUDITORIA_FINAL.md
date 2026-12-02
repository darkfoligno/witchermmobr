# Auditoria Final Antes x Depois — The Witcher MMO 2D

Data da auditoria: `2026-12-02` | Commit HEAD: `e2062ca` (tag `fechamento`) | Ambiente: `100% localhost` (Windows + SQLite/libSQL local).
Base **ANTES**: métricas da auditoria original + backup `database/backups/local_pre_phase1_20261201_130227.db`.
Base **DEPOIS**: código atual e banco `database/local.db` medidos em modo somente leitura.

---

## 1. Tabela Antes x Depois

### 1.1 Linhas por arquivo e módulos novos

| Arquivo / Módulo | Antes | Depois | Delta / Observação |
| --- | ---: | ---: | --- |
| `src/routes/adminRoutes.js` | 5.080 | 42 | Orquestrador fino (−99,2%) |
| `src/routes/admin/*` (8 módulos novos) | 0 | 3.755 | `mapsRouter` (983), `entitiesRouter` (842), `catalogRouter` (807), `mediaRouter` (442), `helpers` (343), `systemRouter` (254), `gmRouter` (43), `aiRouter` (41) |
| `public/js/admin.js` | 12.950 | 9.023 | −3.927 linhas (−30,3%) |
| `public/js/admin/*` (10 módulos ES novos) | 0 | 4.040 | `npcsTab` (863), `spriteManagerTab` (737), `animationsTab` (664), `worldBossesUsersTab` (453), `bestiaryQuestsTab` (452), `ui` (280), `switchesVarsTab` (244), `gmTab` (134), `statesTab` (116), `aiAssistantTab` (97) |
| `public/admin.html` | 4.500 | 4.416 | −84 linhas (removeu pixel editor, IA espalhada, `modal-command-palette`; adicionou abas GM, Estados, Assistente IA) |
| `public/js/ui/UIManager.js` | 4.810 | 4.827 | +17 linhas (UI de amigos Aceitar/Recusar + `escapeHtml`) |
| `public/js/scenes/GameScene.js` | 3.205 | 3.384 | +179 linhas (delta AOI, limpeza visual/VFX, `socket.off`, overlay `F9`) |
| `src/network/socketHandlers.js` | não verificado | 2.198 | +`gm_command`, `market_bid`/`cancel`, `quest_accept`/`turn_in`, reconexão combat-log |
| `src/game/GameEngine.js` | não verificado | 1.401 | +SpatialHash, delta AOI 10Hz, `tickSamples`, `executeGmAction`, `executeEventActionsServerSide` |
| `src/game/SpatialHash.js` (novo) | 0 | 57 | Grade espacial 160px |
| `src/services/aiAssistant.js` (novo) | 0 | 398 | Assistente IA único (Gemini + contexto vivo + rascunho/Aplicar/Desfazer) |
| `src/security/schemas.js` + `formulaParser.js` | 0 | 826 | Schemas Zod estritos (562) + parser AST sem `eval` (264) |
| `src/storage/mediaStorage.js` (novo) | 0 | 312 | R2 opt-in + fallback local + `media_manifest` |
| `scripts/bots.mjs` (novo) | 0 | 274 | Simulador de bots reais `socket.io-client` |

### 1.2 Banco de dados, rotas, sockets, admin, testes e lint

| Métrica | Antes | Depois | Detalhe |
| --- | ---: | ---: | --- |
| Tabelas SQLite | 31 | 34 | **Criadas (5):** `character_quests`, `media_manifest`, `scheduler_runs`, `schema_migrations`, `status_effects`. **Removidas (2):** `assets`, `spawns`. |
| Colunas alteradas | — | +10 / −7 | **Removidas:** `hero_classes.base_speed`, `npcs.(map_id,x,y)`, `skills.(key_slot,hotkey)`, `tilesets.(passability,overhead,names)`. **Adicionadas:** `items.status`, `monsters.(magic_attack,magic_defense,crit_resistance,debuff_resistance)`, `security_logs.(count,last_seen_at)`, `skills.state_id`, `users.(token_version,reset_token_expires_at)`. |
| Índices explícitos (`sqlite_master`) | 8 | 14 | +6 índices em hot paths/logs/mercado/correio/quests (índices redundantes de escrita podados na migração 011). |
| Migrações versionadas | 0 | 14 | `001_phase1_security_user_columns` .. `014_phase5_extra_status_effects_and_skill_state_id` em `src/db/migrations.js`. |
| Tabelas com 0 linhas | 10 | 9 | `audit_transactions`, `character_quests`, `character_switches`, `character_variables`, `friends`, `game_events`, `market_listings`, `scheduler_runs`, `world_bosses` (todas usadas ativamente por código/testes; zeradas apenas por limpeza pós-teste). |
| `security_logs` (linhas) | 410 | 411 | Agregação de eventos repetidos ativa (`count`, `last_seen_at`). |
| Rotas `/api/admin/*` | 81 | 93 | Removeu 8 rotas de IA espalhada; adicionou GM, Estados, Assistente IA, Alcançabilidade, `audit-logs`, `media-manifest/missing`, `storage-status`, `backup/export`, `versions`/`rollback`. |
| Rotas públicas (`src/server.js`) | 12 | 13 | +`/api/csp-report`, `/api/health`, `/api/status` expandido. |
| Eventos Socket IN / OUT | 33 / 36 | 40 / 57 | +`gm_command`, `market_bid`, `market_cancel`, `quest_accept`, `quest_turn_in`, `friend_accept`, `friend_decline`, etc. |
| Admin HTML (abas / modais / botões) | 18 / 21 / 381 | 21 / 19 / 370 | +3 abas (GM, Estados, Assistente IA); −2 modais (`modal-command-palette`, `modal-ai-map-generator`); −11 botões. |
| Testes automatizados | 0 | 61 casos (7 arquivos) | `phase1_security` (15), `phase2_integrity` (11), `phase3_unification` (8), `phase35_closure` (9), `phase4_admin` (4), `phase5_gameplay_network` (7), `phase5_closure` (7). |
| ESLint (`src` + `public/js`) | não verificado (75 warnings na 3.5) | **0 erros / 73 warnings** | Todos warnings são `no-unused-vars`. |

---

## 2. Status por Problema da Auditoria Original

| Problema original | Status | Prova (arquivo:linha / teste) |
| --- | --- | --- |
| Disco efêmero em produção para uploads | **CORRIGIDO** (R2 pronto, não testado em nuvem) | `src/storage/mediaStorage.js` (R2 via `R2_*` + aviso explícito local + `media_manifest`). |
| `scryptSync` / hash bloqueando event loop | **CORRIGIDO** | `bcryptjs` assíncrono em `src/network/auth.js`; `tests/phase1_security.test.mjs` (`tickMs p95 <= 5ms` durante 20 logins). |
| Tabela `assets` com blobs no banco | **CORRIGIDO** | Blobs migrados para `public/assets/sprites/`, tabela removida na migração `010`, 0 referências ativas. |
| `security_logs` explodindo sem agregação | **CORRIGIDO** | Colunas `count`/`last_seen_at` + agregação em `src/db/persistence.js`; teste em `tests/phase2_integrity.test.mjs`. |
| `spawns` e `npcs.(map_id,x,y)` duplicados | **CORRIGIDO** | Migração `005` removeu tabela `spawns` e colunas de posição de `npcs`; colocação 100% no JSON do mapa (`tests/phase3_unification.test.mjs`). |
| Colunas duplicadas em `tilesets`, `skills`, `hero_classes` | **CORRIGIDO** | Migrações `006`, `007`, `008` unificaram colunas (`tests/phase3_unification.test.mjs`). |
| Tabelas zumbis (`assets`, `spawns`, etc.) | **CORRIGIDO** | `assets` e `spawns` removidas; todas as 34 tabelas atuais têm leitura e escrita em `src/`. |
| Pixel editor no `/admin` | **CORRIGIDO** | Removido na 4A-1 (`public/admin.html`, `public/js/admin/spriteManagerTab.js`), mantendo upload/recorte/chroma-key/resize. |
| Botões "Gerar com IA" espalhados + chave hardcoded | **CORRIGIDO** | 8 rotas removidas + chave Gemini hardcoded removida na 4A-1; consolidado em `src/services/aiAssistant.js` (`AI_ENABLED=false`). |
| Dois sistemas de eventos (`modal-command-palette` vs `modal-event-editor`) | **CORRIGIDO** | `modal-command-palette` removido na 4A-1; handlers server-side completos em `GameEngine.executeEventActionsServerSide` (`tests/phase35_closure.test.mjs`). |
| Stacking total de monstros | **CORRIGIDO** | `Monster.applySoftMonsterSeparation` em `src/game/Monster.js:496` respeitando paredes (`tests/phase5_gameplay_network.test.mjs` 5.1). |
| Broadcast `world_update` 10 Hz gigante (`333 KB/s` com 50 bots) | **CORRIGIDO** | AOI `950px` + delta compacto em `GameEngine.broadcastWorldState` (`src/game/GameEngine.js:600`): **−96,3%** (`135.405 → 5.060 B/s` 20 bots; `333.593 → 12.181 B/s` 50 bots; `307 B/s` em 10 min). |
| Poluição visual em combate de grupo | **CORRIGIDO** | Cap de 24 VFX, 4 AoE, dano só do jogador/alvo atual, nametag/HP por alvo/hover/220px, `"X ALVOS"` só caster `X>=3` (`public/js/scenes/GameScene.js`). |
| `eval` / `new Function` em fórmulas de skill | **CORRIGIDO** | Substituído por `src/security/formulaParser.js`; `tests/phase1_security.test.mjs` Critério (a)/(b). |
| `shop_buy` sem validação / ouro sobrescrito por autosave | **CORRIGIDO** | Memória do `Player` é fonte da verdade sob `withPlayerLock` (`src/game/playerLock.js`); `tests/phase2_integrity.test.mjs` 2.1. |
| XSS em chat/UI | **PARCIAL** | `safeRender.js` + `escapeHtml` em chat/amigos/painéis novos; ainda há blocos `.innerHTML` legados sem `escapeHtml` (ver seção 5). |
| Ban sem desconectar jogador online | **CORRIGIDO** | `token_version` + `GameEngine.disconnectUser` desconecta em `<= 1s` (`tests/phase1_security.test.mjs` Critério e). |
| `validateAndMove` checando só o ponto final | **CORRIGIDO** | Varredura de trajeto + token bucket + `correct_position` (`tests/phase2_integrity.test.mjs` 2.5/2.6). |
| Shutdown sem salvar jogadores / `is_online` preso | **CORRIGIDO** | `executeGracefulShutdown` (`src/game/shutdown.js`) + `UPDATE characters SET is_online=0` no boot (`tests/phase2_integrity.test.mjs`, `phase35_closure.test.mjs`). |

---

## 3. Descrição do Sistema Atual

- **Arquitetura:** Servidor Node 24 + Express + Socket.io (`transports: ["websocket"]`) + libSQL/SQLite (`database/local.db` em WAL mode, pronto para Turso remoto via `TURSO_DATABASE_URL`). Cliente Phaser 3 (`GameScene.js`) + HUD HTML/JS (`UIManager.js`).
- **Fluxo de dados (Fonte Única da Verdade):**
  - *Definições* vivem no banco (`hero_classes`, `skills`, `monsters`, `npcs`, `items`, `status_effects`, `animations`, `game_quests`, `bestiary`) carregadas em RAM por `GameData.loadAll()`.
  - *Colocações* vivem apenas no JSON do mapa (`maps.published_data` / `draft_data`, versionado em `map_versions`).
  - *Estado de jogador online* vive em RAM (`Player`) protegido por `withPlayerLock` e persistido em batch com dirty-flag (`PersistenceManager.batchSavePlayers`).
- **Módulos do servidor:** `src/server.js` (Express, Helmet CSP report-only, rotas públicas, `/api/health`, `/api/status`), `src/network/socketHandlers.js` (40 eventos IN), `src/game/` (`GameEngine`, `CombatSystem`, `Monster`, `Player`, `MapManager`, `LootSystem`, `SpatialHash`, `shutdown`), `src/routes/admin/` (8 sub-routers), `src/services/aiAssistant.js`, `src/storage/mediaStorage.js`, `src/db/` (`client`, `migrations`, `persistence`).
- **Admin (`/admin`):** `public/admin.html` (21 abas) + entrypoint ES module `public/js/admin.js` importando 10 módulos em `public/js/admin/`.
- **Segurança & Auditoria:** `checkAdminAuth` global em `/api/admin/*`, Zod estrito nas rotas de cadastro, `formulaParser` sem `eval`, rate limits por socket, `admin_audit_log` com redação de segredos e limite de 2 KB, `audit_transactions` para economia/loot/leilão/quests, backup JSON sem hashes/tokens (`scripts/backup_json.mjs`).
- **Rede & Combate:** loop autoritativo 20 Hz, `SpatialHash` 160px, `world_update` 10 Hz por AOI + delta compacto, separação suave entre monstros, `status_effects` (13 estados) com `skills.state_id`, grupo com divisão de XP + bônus + loot por maior dano + HP dinâmico opcional, reconexão dentro de `combat_log_seconds` sem duplicação.
- **IA & GM:** Assistente IA único (`AI_ENABLED=false` por padrão, Gemini com contexto vivo do banco, rascunho validado → Aplicar → Desfazer) e 9 comandos GM autoritativos exigindo `is_admin` + auditoria.

---

## 4. Estado Real do Plano da Fase 4 (4.5, 4.6, 4.7, 4.8)

| Item do plano | Status | O que existe hoje vs o que falta |
| --- | --- | --- |
| **4.5** (`game_settings`, `game_events`, inventário e correio de um personagem no admin) | **PARCIAL** | Backend tem `GET/POST/DELETE /game-events` e `game_settings` no banco; **faltam** UI no `/admin` para editar `game_settings`, UI para `game_events` e visualizador/editor de inventário e correio de um personagem específico na aba Usuários. |
| **4.6** (limite configurável de switches/variáveis, nome, busca) | **PARCIAL** | Abas `tab-switches` e `tab-variables` listam e editam nomes/valores de `0001..0100`; **faltam** campo de busca/filtro na tabela e limite configurável (hoje fixo em 100 em `ensureSwitchesAndVariables`). |
| **4.7** (colisão: retângulo, polígono, `F9`, alcançabilidade) | **PARCIAL** | Retângulo de colisão (`#btn-rect-collision-tool` + ferramenta `R`), `F9` (só `isAdmin`) e BFS de alcançabilidade (com detecção de NPC preso em parede) **feitos**; **faltam** editor de polígonos livres e refresh contínuo frame-a-frame do HUD `F9`. |
| **4.8** (menu agrupado, busca global, confirmação destrutiva, aviso de alterações não salvas) | **PARCIAL** | Menu agrupado (`5` abas principais + dropdown `⚙️ Avançado ▾`) e confirmação destrutiva (`customConfirm` em todos os botões Excluir) **feitos**; **faltam** busca global unificada no `/admin` (`Ctrl+K`) e aviso de alterações não salvas ao trocar de aba (`beforeunload` / dirty form guard). |

---

## 5. Caça a Inconsistências (Achados Medidos)

1. **Eventos Socket IN sem emissor no cliente (`7`):** `market_bid`, `market_cancel`, `quest_accept`, `quest_turn_in`, `gm_command` (backend pronto, sem botões dedicados na UI do cliente; `gm_command` tem painel no `/admin`), `party_teleport_to` e `shop_buy` (verificar emissão dinâmica; **0** eventos emitidos pelo cliente sem handler no servidor).
2. **Tabelas nunca lidas ou nunca escritas em `src/`:** **0** (todas as 34 tabelas possuem leitura e escrita em `src/`).
3. **Dados de catálogo sem handler no motor:**
   - **52 itens** marcados como `status = 'unimplemented'` (não dropam no `LootSystem`, preservados no banco).
   - **Ações do `modal-event-editor`:** todas as 7 ações suportadas (`show_message`/`show_dialog`, `give_gold`, `heal`, `set_switch`, `teleport`, `give_item`, `set_variable`) possuem handler server-side.
   - **Buffs hardcoded fora de `status_effects` (`8`):** `dwarf_frenzy`, `shield`, `speed_boost`, `crit_boost`, `tavern_luck`, `heal_over_time`, `quen_reflect`, `death_prevention` (em `CombatSystem.js` / `Player.js`).
4. **Queries `await db.` dentro de `GameEngine.tick()`:** **0** ocorrências.
5. **`.innerHTML` com interpolação `${...}` sem `escapeHtml` no bloco imediato:** `34/72` em `public/js/ui/UIManager.js` e `70/97` em `public/js/admin.js` (grande parte são números/ícones internos, mas nomes vindos do banco merecem higienização gradual).
6. **Rotas `/api/admin/*` sem `is_admin`, sem auditoria ou sem Zod:**
   - Sem `is_admin`: **0** (`router.use(checkAdminAuth)` cobre 100%).
   - Sem auditoria em mutações: **0** (`router.use(createAdminValidationAndAuditMiddleware())` cobre 100%).
   - Mutações sem schema em `ADMIN_MUTATION_SCHEMAS`: **36** (maioria `DELETE` e uploads com `validateBase64Upload`; rotas POST/PUT de payload que ainda validam manualmente e merecem Zod: `POST /ai/*`, `POST /status-effects`, `POST /gm/action`, `POST /game-events`, `POST /heroes/:id/skills`, `PUT /maps/:id`, `PUT /maps/:id/draft`).
7. **Listeners `socket.on` sem `socket.off`:**
   - `public/js/scenes/GameScene.js`: **3** (`map_collision_updated`, `player_hero_switched`, `fast_travel_success`) de 16.
   - `public/js/ui/UIManager.js`: **22** de 22 (singleton criado 1x no boot; sem risco hoje, mas recomendável guardar flag de inicialização).
8. **Arquivos acima de 1.500 linhas (`6`):** `public/js/admin.js` (9.023), `public/js/ui/UIManager.js` (4.827), `public/admin.html` (4.416), `public/js/scenes/GameScene.js` (3.384), `src/network/socketHandlers.js` (2.198), `public/index.html` (1.762).
9. **Itens em `docs/PENDENCIAS.md` e `docs/DEPLOY_PENDENTE.md`:**
   - `PENDENCIAS.md`: modularização restante de `admin.js`, DoTs/CCs de monstros via `status_effects`, atualização contínua do HUD `F9`.
   - `DEPLOY_PENDENTE.md`: `db.batch` remoto e contagem real de writes no Turso, `SIGTERM` real em container Linux, Cloudflare R2 (buckets de mídia + backup), CSP em modo bloqueante + WSS/TLS.

---

## 6. Classificação do que Sobra (4 Listas)

### A) A IA ainda precisa programar ou corrigir (ordenado por risco ao jogador)
1. **Risco Alto — `socket.on` sem `off` em `GameScene.js` (`3` eventos):** `fast_travel_success`, `map_collision_updated`, `player_hero_switched` podem duplicar após várias trocas de mapa.
2. **Risco Médio — UI cliente para `market_bid`, `market_cancel`, `quest_accept`, `quest_turn_in` e tab `Amigos Online`:** handlers já existem no servidor, mas a aba `Amigos Online` ficou em `"Buscando amigos online..."` no teste de 3 abas e leilão/quests precisam de botões na UI do cliente.
3. **Risco Médio — `innerHTML` sem `escapeHtml` em `UIManager.js` (34) e `admin.js` (70):** sanitizar campos de texto editáveis por admin/usuário.
4. **Risco Médio — Zod nas 7 rotas POST/PUT novas do `/admin`:** adicionar schemas em `ADMIN_MUTATION_SCHEMAS` para `/status-effects`, `/gm/action`, `/ai/*`, `/game-events`, `/heroes/:id/skills`, `PUT /maps/:id`.
5. **Risco Baixo — Itens 4.5/4.6/4.8 pendentes no `/admin`:** UI de `game_settings`/`game_events`/inventário+correio de personagem, busca em switches/variáveis, busca global (`Ctrl+K`) e aviso de alterações não salvas.
6. **Risco Baixo — Migrar os 8 buffs restantes para `status_effects`** e fatiar `admin.js` / `UIManager.js` / `socketHandlers.js`.

### B) Só se confirma em teste manual
- Fluidez visual de combate em grupo, legibilidade de nametags/VFX e uso real de `F9` no navegador.
- Fluxo completo de 2 abas (party, troca de mapa, correio, loja, leilão, reconexão após queda) — roteiro na Seção 7.
- Geração de evento pela IA usando **chave real** do Gemini (`AI_ENABLED=true` + `GEMINI_API_KEY`).

### C) Depende de hospedagem ou conta externa
- Turso remoto (`libsql://...`): latência real de `db.batch` e consumo mensal de `rows written` (< 25% do plano gratuito).
- Cloudflare R2: `R2_*` + `R2_BACKUP_BUCKET`, carregamento direto por `R2_PUBLIC_URL` e retenção de 7 backups.
- Linux PaaS (`Render`/`Fly`/`Railway`): `kill -TERM` salvando online em `< 5s` + WSS atrás de proxy TLS.
- CSP bloqueante (`reportOnly: false`) após zerar violações em `/api/csp-report`.
- Chave real `GEMINI_API_KEY` para o Assistente de IA.

### D) Decisão do dono do projeto
- Quais dos 52 itens `unimplemented` ativar ou remover definitivamente (ex.: `tool_torch`).
- Balanceamento de monstros com ataque mágico, curvas de XP/ouro, taxa padrão do leilão (`5%`) e se `party_hp_scaling_enabled` entra ligado ou desligado em produção.
- Escopo futuro (torneios, PvP, polígonos livres de colisão vs grade 32px atual).

---

## 7. Roteiro de Teste Manual (Localhost)

1. **Subir servidor:** rode `node src/server.js` → *esperado:* log `SERVIDOR ONLINE` em `http://localhost:3000`, `13 estados`, `3 mapas`.
2. **Login e andar:** abra `http://localhost:3000`, entre com `bruxo` (ou `ADM`) em `Pomar Branco`, ande com `WASD` → *esperado:* movimento suave, 0 erros no console, sem `correct_position` em linha reta.
3. **Trocar de mapa:** abra `Mapa` e viaje `Pomar Branco → Ilha Tarrafa → Pomar Branco` → *esperado:* transição limpa, monstros e NPCs corretos.
4. **Combate e skills 1 a 8:** selecione um monstro e use skills `1` a `8` → *esperado:* exatamente **1** número de dano por golpe, cooldown funcionando, VFX sem poluição.
5. **Party com 2 abas:** abra 2ª aba com outra conta, pressione `F`, convide o 2º personagem e aceite → *esperado:* ambos aparecem no HUD de party; ao matar um monstro juntos, ambos recebem XP dividido.
6. **Loja e Correio:** fale com um NPC mercador, compre 1 item; abra o **Correio** (`M`/ícone) e colete anexos → *esperado:* ouro debitado/creditado corretamente sem voltar ao valor antigo após 30s.
7. **Leilão e Amigos:** abra Mercado e anuncie 1 item (confirme taxa de `5%`); na aba Amigos envie/aceite pedido → *esperado:* anúncio listado e ouro descontado; registrar se `Amigos Online` travar em carregando.
8. **Missões:** aceite uma missão do Quadro de Avisos, abata o monstro alvo e entregue → *esperado:* progresso atualizado e recompensa entregue.
9. **Evento (teleporte + `give_item`):** no `/admin` (ou via Assistente IA com `AI_ENABLED=true` + `GEMINI_API_KEY`), crie/aplique evento com `teleport` para `ilhatarrafa` + `give_item` de 1 poção, interaja no jogo e depois clique **Desfazer** → *esperado:* teleporta e entrega poção; Desfazer remove o evento do mapa.
10. **Estado novo ligado a skill:** em `/admin` → `✨ Estados`, crie estado novo (`attack_mult: 2.0`), atribua `state_id` em uma skill e conjure no jogo → *esperado:* dano dobra sem editar código.
11. **Colisão, `F9` e Alcançabilidade:** em `/admin` → `tab-map-editor`, clique **🧱 Retângulo Colisão**, pinte um bloco, clique **🧭 Alcançabilidade**; no jogo (como `ADM`) pressione **`F9`** → *esperado:* BFS reporta `43x24` e `0` NPCs inalcançáveis; `F9` desenha grade vermelha de colisão.
12. **GM e Backup:** em `/admin` → `⚡ Ferramentas GM`, cure o jogador online e envie anúncio global; baixe `/api/admin/backup/export` → *esperado:* anúncio aparece no chat, ação gravada em `Auditoria Recente de GM`, JSON baixado sem `password_hash`.
13. **Reinício (persistência):** anote posição `(X,Y)` e ouro, feche o servidor (`Ctrl+C`), suba novamente e faça login → *esperado:* personagem reaparece exatamente na mesma posição e com o mesmo ouro.
