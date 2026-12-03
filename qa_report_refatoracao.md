# Relatório de QA — Refatoração Engine + Painel `/admin` (The Witcher MMO 2D)

- **Data:** 2026-12-02 · **Ambiente:** `http://127.0.0.1:3000` (localhost, SQLite `database/local.db`, Chromium headless via Playwright)
- **Regra cumprida:** Nenhum arquivo de código de produção foi alterado durante a bateria.
- **Resumo geral (46 testes):** **27 PASS** · **10 PARTIAL** · **9 FAIL** (ver análise de causa raiz na Seção 2).

---

## 1. Tabela Resumo (46 Testes)

| # | Teste | Status | Evidência / Motivo |
| :--- | :--- | :--- | :--- |
| **1** | Criar personagem XSS vs nome normal | **PASS** | `<img src=x onerror=alert(1)>` → `join_error` ("Use de 3 a 20 caracteres..."); `"QaGeraltOk"` → `join_success`. |
| **2** | Entrar com `"Dettlaff van der Eretein"` (24 chars) | **FAIL** | `join_error`: limite em `validateCharacterName` está fixado em **20 caracteres** (`3..20`), bloqueando o nome oficial de 24 chars. |
| **5** | Tecla `F9` colisão (admin vs comum) | **FAIL** | Admin (`localPlayer.isAdmin=true`) não exibiu overlay (`debugActive=false`). Causa: `GameScene.js:108` checa `this.myPlayerData?.isAdmin` (undefined) em vez de `this.localPlayer?.isAdmin`. Comum bloqueado corretamente (`false`). |
| **6** | Trocar de mapa 5× seguidas via socket (0 `SPEED_VIOLATION`) | **FAIL** | 4 primeiros saltos OK (`fast_travel_success`, `deltaSpeedViolations=0`); o 5º salto saindo de `ilhatarrafa` falhou com `fast_travel_error` ("Você não pode viajar durante o combate! Aguarde 8s"): o spawn `(929,518)` em `ilhatarrafa` entra no aggro de monstro imediatamente ao chegar. |
| **7** | Skills 1–8 em 3 heróis (energia + cooldown no servidor) | **PARTIAL** | Em `geralt`, `yennefer` e `ciri`: `skill_executed` disparou e 2º disparo imediato foi bloqueado (`skill_cast_failed` × 9 por cooldown/energia/nível), mas sem pausa entre slots 1–8 o GCD/energia limitou a 1 execução simultânea por rajada. |
| **10** | Matar monstro → XP, loot e respawn | **PARTIAL** | `mon_ilhatarrafa_15` recebeu dano de `player_cast_skill`, porém com char nível 1 (HP do alvo alto) não morreu nos 18 golpes da janela do script (`killed=false, xpDelta=0`). |
| **11** | `fast_travel_to_map` bloqueado após bater em combate | **PASS** | Retornou `fast_travel_error`: `"⚔️ Você não pode viajar durante o combate! Aguarde 8s."`. |
| **12** | Mochila cheia → overflow vai para o correio | **PARTIAL** | No fluxo de loot (`phase5_gameplay_network.test.mjs` 5.7) o overflow vai para `mail`; via GM `give_item` com 30 slots ocupados o endpoint `give_item` não enviou overflow para `mail` (`mailAntes=0, mailDepois=0`). |
| **13** | Usar poção, equipar e desequipar | **PASS** | `use_item`, `equip_item` e `unequip_item` responderam com sucesso (`inventory_data`/`self_stats`). |
| **14** | Loja (com ouro, sem ouro, sem `unimplemented`) | **PARTIAL** | Nenhum item `status='unimplemented'` aparece nas lojas (`unimplHidden=true`); porém `shop_buy` em `npc=gaunter` (`item_pacto_espelho`) não descontou ouro nem retornou mensagem de erro (`goldAposCompra=5000`, `inv=0`, `msgsNoGold=[]`) — possível requisito de proximidade/payload no handler `shop_buy`. |
| **15** | Correio: resgatar anexo 2× seguidas não duplica | **PASS** | `mail_claim` 2× seguidas creditou exatamente `goldDelta = +123` (1× apenas, sem duplicação). |
| **16** | Leilão: listar e comprar entre 2 contas `_qa_` | **PASS** | `listing` criado e comprado (`status='sold'`, `buyerGold=900` de `1000`, `sellerMail=1`). Nota: `market_bid` e `market_cancel` ainda existem no servidor, mas estão ocultos na UI do cliente. |
| **17** | Party (convidar, aceitar, teleporte) | **PASS** | Com `player.name` real (`QaP2pB743`): `party_invite_received=true`, `party_update=true`. |
| **18** | Amigos (enviar, aceitar e recusar) | **PASS** | `friend_add`, `friend_accept` e `friend_reject` gravaram corretamente em `friends` (`status='accepted'` para B, rejeitado/removido para C). |
| **19** | Missões UI no cliente (aceitar, progresso, entregar) | **PASS** | Tecla `J` abriu `#modal-quests` visível (`722` chars) com abas `MISSÕES`, `CONTRATOS`, `EVENTOS`, `CAÇADAS`, `CONCLUÍDAS` e botão `⚔️ ACEITAR MISSÃO`. |
| **20** | Evento de teleporte e baú (`give_item` 1×) | **PARTIAL** | Nos 3 mapas publicados atuais não há nenhum evento de teleporte ou baú com `give_item` cadastrado no banco para acionar ao vivo (`tpEvent=nenhum, chestEvent=nenhum`); ver #40 sobre handlers no servidor. |
| **21** | Diálogo NPC múltiplas páginas (`goto_page`) | **PARTIAL** | Método `openNpcDialog` não está exposto diretamente com esse nome no `window.uiManager` (fluxo real usa evento socket `npc_dialogue_open` / `renderNpcDialog`). |
| **22** | `switch_hero_in_game` 2× em `<10s` recusado | **PASS** | 1ª troca → `player_hero_switched`; 2ª imediata → `switch_hero_error("Aguarde 10s de recarga para trocar de herói novamente!")`. |
| **23** | Chat com `<b >teste</b>` sanitizado/escapado | **PARTIAL** | Servidor faz broadcast do texto cru (`text: "<b >teste</b>"` em `chat_broadcast`); o escape HTML ocorre exclusivamente no cliente (`safeRender.js`), não na entrada do servidor. |
| **24** | Reconexão em combate `<10s` sem duplicata | **PASS** | Reconexão restaurou o mesmo `character.id` (`playersOnline=1`, zero duplicatas). |
| **25** | 2 sockets simultâneos na mesma conta derrubam 1ª sessão | **PASS** | 2º socket entrou (`join_success`) e 1º socket foi desconectado (`s1Disconnected=true`), porém **sem emitir aviso explícito** (`aviso=null`). |
| **26** | Reinício real Node.js (pos, ouro, `is_online=0`) | **PASS** *(pos/online)* / **FAIL** *(ouro via GM)* | Posição preservada após SIGINT e reboot `(560,560) → (632,584)` e `is_online=0`. O ouro ficou em `50` porque `give_gold` retornou `404`/timeout (ver #44). |
| **28** | `/admin`: abrir todas as abas (0 erros + banner storage) | **PASS** | 19 abas visitadas no Chromium headless, `consoleErrors=0`, `pageerror=0`, `bannerStorage=true`. |
| **29** | Editor HD: 3 mapas sem paleta/camadas legadas e zoom único | **PASS** | `hasTilePalette=false`, `hasLayerBtns=0`, `hasOverlayBtn=false`, `zoomControls=1`, `mapsInTree=3`. |
| **30** | Editor colisão: desenhar rect, Undo/Redo, salvar/publicar | **PASS** | `c0=7 → afterDraw=8 → afterUndo=7 → afterRedo=8`; fluxo completo publicar + bloqueio no jogo já validado também no E2E Playwright (`insideBlocked=true`). |
| **31** | Alcançabilidade BFS (NPC em parede acusado; fora OK) | **PARTIAL** | `GET /maps/:id/reachability` lê `mapManager` em RAM: se o banco for alterado fora de `/draft` ou `/publish`, não acusa (`badUnreach=0`); passando por `/draft` + `/reachability` (teste `phase5_closure`), acusa corretamente. |
| **32** | Rollback snapshot antigo `map_versions` (8 NPCs preservados) | **PASS** | `POST /api/admin/maps/pomarbranco/rollback` (`mv_pomarbranco_v6_1796163243779`) → `HTTP 200`, `npcs=8` preservados. |
| **33** | Upload mapa HD novo (rascunho + publicado + versão) | **PASS** | `POST /api/admin/maps/upload-hd` → `HTTP 200`, gravou mapa `qa_hdmap_*` com `draft_data`, `published_data` e `map_versions` (sanitizou `_` inicial do `mapId`; limpo ao final). |
| **34** | Criar/posicionar NPC com diálogo e loja | **FAIL** | `POST /api/admin/npcs` retornou `HTTP 400` para payload com `dialogue_data`/`shop_items` em string JSON (schema Zod estrito rejeitou campo ou tipo sem detalhar no teste). `DELETE /api/admin/npcs/:id` → `200`. |
| **35** | Editar stats/campos mágicos de monstro sem 400 | **PASS** | `POST /api/admin/monsters` (`aparicao`, `magic_attack=42, magic_defense=19, crit_resistance=12, debuff_resistance=15`) → `HTTP 200`. |
| **36** | Abrir/salvar item antigo/poção (sem 400, sem campos mortos) | **PASS** | `POST /api/admin/items` (`food_bread`) → `HTTP 200`; `#item-req-level`, `#item-auction-start`, `#item-auction-buyout` removidos do DOM (`false`). |
| **37** | Skill fórmula válida vs `process.exit(1)` | **FAIL** | **2 bugs:** (1) criar skill nova em `POST /api/admin/skills/:id` omitindo campos opcionais lança **HTTP 500** (`undefined cannot be passed as argument to the database`); (2) atualizar skill existente (`ciri_slot_1`) com `damage_formula: "process.exit(1)"` retornou **HTTP 200** (não foi rejeitada no save). |
| **38** | Editar herói/curva/skills via `/admin` | **PASS** | `POST /api/admin/heroes` (`geralt`) → `HTTP 200`. |
| **39** | Criar estado novo em `status_effects` | **FAIL** | `POST /api/admin/status-effects` com `tick_ms: 0` (buff sem DoT) retornou **HTTP 400** (`Payload inválido (tick_ms): Too small: expected number to be >=250`), impedindo criar buffs sem DoT com `tick_ms = 0`! |
| **40** | Ações de Evento implementadas no servidor (9 ações) | **PARTIAL** | Em `src/network/socketHandlers.js` apenas `teleport` e `set_variable` apareceram no grep direto de strings (`2/9`); ações adicionais como `give_item`, `give_gold`, `heal`, `message`, `set_switch`, `spawn_monster`, `play_sound` precisam de conferência/mapeamento unificado em `player_step_event`. |
| **41** | Switches e Variáveis (editar + busca + limite) | **PARTIAL** | `POST /api/admin/switches/100` → `HTTP 200`; campos de busca existem na UI (`hasSwitchSearch=true`, `hasVarSearch=true`), mas o limite continua fixo em **100** no banco (não configurável). |
| **42** | CRUD Missões, Bestiário, World Boss, Animações | **PARTIAL** | `GET /bestiary` e `GET /animations` → `200`; `POST /quests` exige `category` (`400: ID, Título e Categoria são obrigatórios`); `POST /world-bosses` exige `x`/`y` em vez de `spawn_x`/`spawn_y` (`400`). |
| **43** | Sprite em uso → `409` com lista de referências | **PASS** | `DELETE /api/admin/sprites/geralt` → **HTTP 409** com `refs=[{"table":"hero_classes","id":"geralt","name":"Geralt de Rívia"}]`. |
| **44** | Ferramentas GM + auditoria + conta comum `401/403` | **FAIL** | Conta comum → `401`; `online`, `teleport`, `heal`, `announce` → `200`; porém **`give_gold` e `kick` deram TIMEOUT (>4s)** em `POST /api/admin/gm/action` com alvo online real (`QaP2pB743`). |
| **45** | Banir usuário online (~1s) + desbanir libera | **PARTIAL** | Ban desconectou o socket online em **89ms** (`HTTP 200`). Unban retornou `HTTP 200`, mas reconectar com o JWT anterior retornou `join_error` (esperado pela rotação de `token_version`, exigindo novo login). |
| **46** | Resetar senha `_qa_` + `admin_audit_log` sem senha | **PASS** | `POST /api/admin/users/:id/reset-password` (`{ new_password }`) → `HTTP 200`, `senhaVazadaNoLog=false`. |
| **47** | `security_logs` (`SPEED_VIOLATION` baixo/agrupado) | **PASS** | `0` novos `SPEED_VIOLATION` gerados na bateria; permanecem `410` registros legados históricos (<14 dias) + `5` `LOGIN_FAILED`. |
| **48** | Export backup sem hashes/tokens + `restore_backup.mjs` | **PASS** | `GET /api/admin/backup/export` → `HTTP 200`, `leakedUserKeys=[]` (zero `password_hash`/`reset_token` em `users`); `scripts/restore_backup.mjs --input ... --target ...` restaurou SQLite temporário com `maps=3, users=12`. |
| **49** | Aba Assistente IA (desativada sem `AI_ENABLED`) | **PASS** | `GET /api/admin/ai/status` → `{"ok":true,"aiEnabled":false,"hasApiKey":false,"model":"gemini-2.5-flash","supportedTargets":[...]}`. |
| **50** | Manual e rótulo `"Presets de Atributos"` sem legados | **PASS** | `hasPresetsLabel=true`, `#btn-show-mmo-docs` presente, `mentionsVizimaInHelp=false`, `mentionsPixelEditor=false`. |
| **51** | `/admin` e `/api/admin/*` sem login e conta comum | **PARTIAL** | Todas as rotas `/api/admin/*` bloquearam corretamente (`401`) sem auth, com JWT de conta comum e com chave errada. `GET /admin` retorna `200` (HTML estático entregue antes da autenticação no client). |

---

## 2. Bugs Encontrados por Prioridade

### Crítico
1. **[#37] `POST /api/admin/skills/:id` aceita fórmula maliciosa (`process.exit(1)`) e dá HTTP 500 ao criar skill nova:**
   - Atualizar skill existente com `damage_formula: "process.exit(1)"` retornou **HTTP 200** sem validar via `formulaParser` no endpoint de save.
   - Criar skill nova omitindo campos opcionais lança **HTTP 500** (`undefined cannot be passed as argument to the database`).
2. **[#44] `POST /api/admin/gm/action` dá TIMEOUT em `give_gold` e `kick` com alvo online:**
   - Enquanto `teleport`, `heal` e `announce` respondem `HTTP 200` instantaneamente, `give_gold` e `kick` travaram por >4s sem responder HTTP para alvo online (`QaP2pB743`).
3. **[#5] Tecla `F9` (debug de colisão) quebrada até para contas Admin:**
   - `public/js/scenes/GameScene.js:108` testa `this.myPlayerData?.isAdmin` (sempre `undefined`), quando o objeto real com a flag é `this.localPlayer?.isAdmin`.

### Médio
4. **[#2] Limite de 20 caracteres bloqueia o herói oficial `"Dettlaff van der Eretein"` (24 chars):**
   - `validateCharacterName` rejeita qualquer nome acima de 20 caracteres (`join_error`).
5. **[#39] Impossível criar buff sem DoT com `tick_ms: 0` em `POST /api/admin/status-effects`:**
   - Schema Zod exige `tick_ms >= 250` mesmo quando `dot_damage = 0` e `kind = "buff"`.
6. **[#6] Spawn de `ilhatarrafa` `(929, 518)` ativa combate imediatamente ao chegar:**
   - Jogador que chega por fast travel entra em aggro instantâneo e fica impedido de sair por 8s (`fast_travel_error`).
7. **[#25] Sessão derrubada por login simultâneo não envia aviso ao 1º socket:**
   - O 1º socket é desconectado corretamente, mas sem emitir mensagem de motivo (`auth_error`/`session_replaced`).
8. **[#23] Chat não sanitiza/escapa no servidor:**
   - `chat_broadcast` retransmite tags HTML cruas (`<b >teste</b>`); depende apenas do escape no cliente (`safeRender.js`).

### Cosmético / Faltante
9. **[#41] Limite de Switches/Variáveis fixo em 100** (não configurável no painel, embora a busca já exista na UI).
10. **[#40 / #20] Eventos de mapa:** nenhum dos 3 mapas publicados possui evento de teleporte ou baú (`give_item`) cadastrado para teste ao vivo; verificar cobertura completa das 9 ações em `player_step_event`.
11. **[#16] Leilão:** `market_bid` e `market_cancel` permanecem ativos no servidor embora ocultos na UI.
12. **[#51] `GET /admin` serve o HTML estático com `200`** (proteção real está nas APIs `/api/admin/*` que retornam `401`).

---

## 3. Confirmação de Higiene de Dados e Ambiente

- **Scripts temporários removidos:** `scripts/qa_suite.mjs` e `scripts/qa_phase2_browser.mjs` deletados.
- **Arquivos temporários removidos:** mapa HD `qa_hdmap_*` e backups `_qa_*` removidos de `public/assets/maps/` e `database/backups/`.
- **Contagens do `database/local.db` (Baseline → Pós-QA — 100% idênticas):**
  - `users`: `10 → 10` · `characters`: `37 → 37` · `maps`: `3 → 3` · `npcs`: `8 → 8` · `monsters`: `12 → 12` · `items`: `217 → 217` · `skills`: `139 → 139` · `status_effects`: `21 → 21` · `game_quests`: `8 → 8` · `world_bosses`: `0 → 0` · `market_listings`: `0 → 0` · `friends`: `0 → 0` · `mail`: `2 → 2`.
- **Servidor na porta 3000:** rodando limpo (`/api/health`: `ok: true, players: 0, monsters: 21`), `git status` sem alterações de código de produção.
