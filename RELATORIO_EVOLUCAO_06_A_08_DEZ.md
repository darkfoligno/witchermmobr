# Relatório de Evolução e Auditoria Técnica (06/12/2026 a 08/12/2026)

**Base comparada:** Commit `d153e20` (`2026-12-05 21:26:39 -0300`) até o estado atual do workspace em `2026-12-08` (**45 arquivos modificados**, `+14.033 / -3.780` linhas, além da adição de `src/game/ArenaManager.js` e novos mapas/sprites).

---

## 1. Resumo Executivo (06/12 → 08/12)

Entre os dias **06/12/2026 e 08/12/2026**, o projeto passou de um protótipo funcional com gargalos de concorrência e brechas de validação para uma arquitetura **autoritativa, transacional e blindada**:

- **Estabilidade do Servidor Node.js:** eliminação de crashes por `NaN`, TDZ (`ReferenceError`), `TypeError` em mortes sem `killerPlayer`, pacotes de socket malformados (`safeOn`), rejeições não tratadas em locks (`await withPlayerLock`) e deadlocks em cadeia (`AsyncLocalStorage` reentrante + timeout de 15s).
- **Blindagem de Economia & Anti-Cheat:** remoção da escrita absoluta de ouro no autosave (`batchSavePlayers`), adoção de `earnGold`/`spendGold` com `RETURNING gold`, transações reais `db.transaction("write")` na Casa de Leilões, loja, baús, correio e missões, além de índice único `uq_equip_slot` contra stack de armas/equipamentos.
- **Sincronização de Mapas, Sprites & Loading:** carregamento inicial reduzido com lazy-load no cliente, `loadAllMaps()` atômico no servidor sem apagar monstros em combate, fim de sprites gigantes e personagens fantasmas, correção do loop de monstros (`return` → `continue`), destravamento (`findNearestWalkableTile`) e `LoadingScreen` com token e failsafe de 20s.
- **Segurança do Painel Admin & Infraestrutura:** remoção de backdoors (`"witcher123"` e fallback `"bruxo123"`), `ADMIN_KEY` obrigatória no boot com `crypto.timingSafeEqual`, validação Zod fail-closed, proteção contra path traversal e XSS (`escapeHtml`), além de publicação/rollback versionados de mapas e proteção na IA.

---

## 2. Comparativo Direto: Como Estava vs. Como Ficou Agora

### 2.1. Motor de Combate, Skills, Morte & World Bosses

| Sistema / Problema | Como Estava (Antes) | Como Ficou Agora (Depois) | Arquivos Alterados |
| :--- | :--- | :--- | :--- |
| **Imortalidade / Crash por `NaN` e Login com HP 0** | `takeDamage`/`heal` aceitavam `NaN`/`<= 0`, podendo corromper `this.hp` para `NaN`; login com `current_hp = 0` ou sem inventário pré-carregado gerava soft-lock. | `takeDamage` e `heal` validam `Number.isFinite` e `> 0`; construtor aceita `preloadedInventory`, recalcula stats e restaura `hp` inválido/`<= 0` para `25%` do `maxHp` (mín. `1`). | `src/game/Player.js`, `src/network/socketHandlers.js` |
| **TDZ da Armadura do Sol Maior (`arm_sol_maior`)** | `solMaiorReflect` tentava somar em `reflectedDamage` antes da declaração `let reflectedDamage = 0`, disparando `ReferenceError` (TDZ). | `reflectedDamage` é inicializada antes das passivas; `getEquippedPassives()` cacheia e resolve `solMaiorReflect` com segurança. | `src/game/Player.js` |
| **Idempotência da Morte & `nowDeath` / `killerPlayer` nulo** | `handleMonsterDeath` podia rodar mais de uma vez para o mesmo monstro, falhava se `killerPlayer` fosse `null` (DoT/reflexo/pet) e não guardava `nowDeath` consistente. | Marca `monster._deathHandled = true` no topo, usa `const nowDeath = Date.now()`, resolve maior contribuidor de `damageContributors` quando `!killerPlayer` e isola erros por jogador. | `src/game/GameEngine.js` |
| **`new Monster` com assinatura invertida (Pet/Clone)** | Invocações de pet de necromancia ou clones de boss arriscavam passar argumentos fora da ordem esperada pelo construtor de `Monster`. | `spawnNecromancyPet` e `spawnBossClone` usam a assinatura canônica `(id, templateId, x, y, mapId, template, mapManager, spawnOpts)`. | `src/game/GameEngine.js`, `src/game/Monster.js` |
| **`damageContributors.clear()` no meio da luta** | Ao perder alvo momentaneamente ou transicionar estado, `damageContributors` era limpo, apagando o mérito de quem bateu no boss. | `damageContributors` só é limpo em `resetCombatState()` (retorno completo/reset), preservando contribuidores durante a luta. | `src/game/Monster.js`, `src/game/GameEngine.js` |
| **DoT zerando `accumMs` antes de tickar** | Reaplicar um DoT sobrescrevia `accumMs: 0`, impedindo que DoTs continuamente renovados causassem dano; expiração descartava dano residual. | `applyCC` preserva `Math.max(expiresAt)` e `existingDot.accumMs`; ao expirar com `accumMs >= 250ms`, aplica o dano residual proporcional. | `src/game/Monster.js` |
| **Penetração de Armadura (`olgierd_8` / `geralt_8`)** | Valores em escala `0..100` (`40`, `50`) não eram normalizados para fração antes de `takeDamage`, distorcendo o cálculo de defesa. | `armorPenPct` faz fallback `{ olgierd_8: 50, geralt_8: 40 }` e normaliza `if (armorPenPct > 1) armorPenPct /= 100`. | `src/game/CombatSystem.js` |
| **Clones Errados (`wrongClone`) & `ekimmu_hit_cd`** | Atacar clone errado podia disparar morte/loot; `ekimmu_hit_cd` precisava garantir redução de cooldown apenas quando houvesse dano real. | `wrongClone` cura o boss em `15%`, dissolve o clone e retorna `{ wrongClone: true }`, bloqueando `diedNow`; `ekimmu_hit_cd` só ativa com `totalDamageDealt > 0`. | `src/game/Monster.js`, `src/game/CombatSystem.js` |
| **Meditação, CC & Proteção de Spawn / Zona Segura** | Meditação podia ser usada em combate ou fora de ordem; CCs permitiam stun-lock infinito; ataques atingiam alvos em Zona Segura ou sob proteção de spawn. | Bloqueia meditação com `< 5s` do último combate; aplica Diminishing Returns (`_ccDrHistory` em janela de 10s) e `debuffRes >= 100`; respeita `isInSafeZone` e `spawnProtectionUntil` (cancelada ao mover/atacar). | `src/game/CombatSystem.js`, `src/game/Player.js`, `src/game/GameEngine.js` |
| **Reset de `_deathHandled` e `_baseMaxHp` em Bosses** | Bosses com HP escalado em grupo acumulavam multiplicadores em respawns/resets ou permaneciam com `_deathHandled = true`. | `this._baseMaxHp ??= this.maxHp` preserva o HP base antes do scaling; `resetCombatState()` restaura `maxHp = _baseMaxHp`, `_scaledForEncounter = false` e `_deathHandled = false`. | `src/game/Monster.js` |

---

### 2.2. Economia, Ouro, Inventário, Leilão, Forja & Baús

| Sistema / Problema | Como Estava (Antes) | Como Ficou Agora (Depois) | Arquivos Alterados |
| :--- | :--- | :--- | :--- |
| **Deadlock no `withPlayerLock`** | Lock simples em cadeia travava se uma função sob lock chamasse outra operação usando `withPlayerLock` no mesmo `playerId` (Hattori, leilão, autosave). | `AsyncLocalStorage` (`lockContext`) torna o lock **reentrante** para o mesmo `playerId`, com `timeoutMs = 15000` para evitar travamentos eternos. | `src/game/playerLock.js` |
| **Fonte Única de Ouro & Autosave** | `savePlayer` / `batchSavePlayers` podiam sobrescrever `gold` no banco com o valor em memória, gerando corrida com compras/vendas/leilão. | Autosave nunca grava `gold` (`includeGold: false`); toda movimentação passa por `PersistenceManager.earnGold` / `spendGold` com `WHERE gold >= ? RETURNING gold`. | `src/db/persistence.js` |
| **Transações Reais (`db.transaction("write")`)** | Operações multi-etapa executavam queries isoladas, podendo falhar pela metade (perda/duplicação de item ou ouro). | Transferências, leilão, loja, correio, missões e equipar itens usam `await db.transaction("write")` com `commit()`/`rollback()` explícitos. | `src/db/persistence.js`, `src/network/socketHandlers.js` |
| **`addItemToInventory` Tudo-ou-Nada & `item_gold`** | Adição parcial deixava restos inconsistentes; `item_gold` podia cair na mochila ou ser pago em duplicidade no loot. | `addItemToInventory` valida espaço antes de inserir tudo-ou-nada (enviando ao correio se `FULL` no drop); `LootSystem.processMonsterDrop` converte `item_gold` direto em `earnGold` e `reload()` é atômico. | `src/db/persistence.js`, `src/game/LootSystem.js` |
| **Stack de Espadas & Persistência de `equipped_slot`** | Múltiplas armas/itens podiam ficar com `equipped = 1` no mesmo slot no banco ou serem somados no recálculo de stats. | Coluna `equipped_slot` normalizada + índice único `uq_equip_slot ON inventory(character_id, equipped_slot) WHERE equipped = 1`; `recalculateStats()` aplica deduplicação por grupo de slot. | `src/db/persistence.js`, `src/game/Player.js` |
| **Casa de Leilões (`market_bid` / `market_buyout` / `market_cancel`)** | Corridas no lance/buyout permitiam reembolso duplicado ou perda de `upgrade_level`/`durability` ao entregar o item via correio/transferência. | `market_bid`, `market_buyout` e `market_cancel` são transacionais, validam status/tempo no SQL e preservam `durability`, `max_durability` e `upgrade_level` no metadata/transferência. | `src/network/socketHandlers.js` |
| **Forja do Hattori, `shop_sell`, `chest_open` e `arminho_heal`** | `hattori_*`, venda em loja e baús tinham riscos de lock/ouro desincronizado; `arminho_heal` podia curar em combate/Arena ou burlar maldição. | Hattori serializado com `withPlayerLock` e persistência de `upgrade_level`/`durability`; `shop_sell` e `chest_open` usam `earnGold(..., { skipLock: true })`; `arminho_heal` exige fora de combate/Arena, cooldown de 180s e respeita `canHeal(false)`. | `src/network/socketHandlers.js` |

---

### 2.3. Mapas, Carregamento (Loading), Câmera, Cliques & Sprites

| Sistema / Problema | Como Estava (Antes) | Como Ficou Agora (Depois) | Arquivos Alterados |
| :--- | :--- | :--- | :--- |
| **`loadAllMaps()` e `getMapStrict()`** | Recarregar mapas limpava `this.engine.monsters.clear()` (incluindo World Bosses/summons) e `getMap` podia aceitar fallbacks silenciosos. | `populateMonstersFromMaps(onlyMapId)` preserva World Bosses, summons temporários e duelos do Barão; `getMapStrict(mapId)` valida existência real do mapa publicado. | `src/game/MapManager.js` |
| **Boot Pesado vs. Lazy-Load & Cache** | `BootScene` baixava todos os sprites (~47 MB) com `?v=${Date.now()}`, impedindo cache e travando conexões lentas. | `BootScene` limita `maxParallelDownloads = 6`, usa versão fixa `ASSET_VER = "20261206"` e pré-carrega apenas `CORE_BOOT_KEYS`; demais sprites carregam sob demanda no `GameScene`. | `public/js/scenes/BootScene.js` |
| **Fantasmas, Vazamento de GPU & Loop de Monstros** | Troca de mapa/herói deixava sprites/sombras/barras órfãos na cena; um sprite não pronto executava `return` no loop, ocultando todos os monstros seguintes. | `_destroyOtherPlayerSprite(sp)` destrói sombra, tag e barras; `clearOtherEntities()` e `textures.remove` evitam vazamentos; loop de monstros corrigido para `continue`. | `public/js/scenes/GameScene.js` |
| **Escala dos Monstros (Sprites Gigantes)** | `setScale(data.scale)` direto produzia monstros desproporcionais quando o spritesheet HD tinha resolução diferente. | `applyMonsterScale(sprite, monsterData)` padroniza a escala considerando dimensões reais do frame e flag `isBoss`. | `public/js/scenes/GameScene.js` |
| **Cliques Duplicados & Câmera** | Clique em entidade propagava para o chão (`pointerdown`), gerando movimento indesejado; `resize` e `startFollow` eram re-registrados em transições. | `_entityClickHandledAt` (janela de 80ms), checagem de canvas e `_hasOpenHtmlModal()` filtram cliques espúrios; `scale.on("resize")` único e câmera centralizada após transição. | `public/js/scenes/GameScene.js` |
| **Destravamento & `LoadingScreen` com Watchdog** | Jogadores presos em colisão não tinham saída; `LoadingScreen` podia fechar cedo demais ou ficar travada para sempre em falha de rede. | `findNearestWalkableTile` no servidor + evento `player_unstuck_jump` (cooldown 10s) + botão Destravar na HUD; `LoadingScreen` usa `_showToken`, tempo mínimo de 600ms e failsafe automático de 20s. | `src/game/MapManager.js`, `src/network/socketHandlers.js`, `public/js/ui/LoadingScreen.js` |

---

### 2.4. Autenticação, Social, Quests & Arena 3v3

| Sistema / Problema | Como Estava (Antes) | Como Ficou Agora (Depois) | Arquivos Alterados |
| :--- | :--- | :--- | :--- |
| **Pacotes Malformados & Backdoor `"witcher123"`** | Eventos de socket sem default `{}` quebravam com `TypeError` ao receber `null`/primitivos; `auth.js` aceitava senha `"witcher123"` quando `password_hash` estava ausente. | Wrapper `safeOn` + desestruturação `= {}` em todos os handlers; `auth.js` trava `algorithms: ["HS256"]`, remove o backdoor `"witcher123"` e invalida cache de sessão ao resetar senha. | `src/network/socketHandlers.js`, `src/network/auth.js` |
| **Lock no `join_game` & Viagem Rápida (`/map`)** | `join_game` sem `await withPlayerLock` deixava rejeições escaparem; fast travel era duplicado sem checagem uniforme de Arena/combate/mapa de teste. | `join_game` aguarda lock e transação atômica na criação de personagem; `doFastTravel` centraliza bloqueio de morte, Arena, `necro_antiheal`, combate, `isTestOnly` e progressão de mapas (fechando `/map`). | `src/network/socketHandlers.js`, `src/server.js` |
| **Social (`party_accept`, `friend_accept`, Troca de Herói)** | Aceites sociais não validavam convites pendentes de forma estrita; `switch_hero_in_game` deixava `party.members` apontando para o `oldId`. | `party_accept` e `friend_accept` exigem convite válido; `switch_hero_in_game` atualiza `party.members`, emite `player_left` do `oldCharId` e notifica o grupo. | `src/network/socketHandlers.js`, `src/game/GameEngine.js` |
| **Arena 3v3 & Fogo Amigo** | Skills/curas em área e ataques a bots precisavam distinguir aliados e inimigos na Arena 3v3. | `ArenaManager` gerencia times A/B e bots; `arena_attack_bot` valida distância (`<= 240`), rate-limit e cooldown; `CombatSystem.isFriendlyTarget(player, ally)` impede curar/proteger inimigos na Arena. | `src/game/ArenaManager.js`, `src/game/CombatSystem.js`, `src/network/socketHandlers.js` |
| **Quests & Eventos (Barão, Gaunter, Avallac'h, Crach)** | `quest_turn_in` podia duplicar entregas; heróis bloqueados, treinamento no Crach e portais de Avallac'h tinham brechas de estado. | `quest_turn_in` atômico com `earnGold` e fluxo canônico Boss → Vesemir → Avallac'h; travas em `LOCKED_GWENT_HEROES` (Gaunter), `crach_training` ativo, duelo do Barão limpo ao trocar de mapa e `avallach_wild_hunt` bloqueado em combate/Arena. | `src/network/socketHandlers.js` |

---

### 2.5. Interface do Jogador (HUD, Mochila, Correio & Atalhos)

| Sistema / Problema | Como Estava (Antes) | Como Ficou Agora (Depois) | Arquivos Alterados |
| :--- | :--- | :--- | :--- |
| **Segurança no Cliente (`localStorage` e XSS)** | Senha era salva em texto claro em `localStorage` (`witcher_cached_pwd`); vários trechos de HTML usavam strings sem sanitização. | Remoção ativa de `witcher_cached_pwd` (`localStorage.removeItem`); uso sistemático de `escapeHtml` (de `safeRender.js`) em cards de heróis, correio, leilão, Hattori, loja, tooltips e notificações. | `public/js/ui/UIManager.js`, `public/js/ui/safeRender.js` |
| **Mochila, Correio & HUD** | Mochila, correio e HUD tinham inconsistências visuais (incluindo exibição de cartas/valores não reais e contagem de slots limitada). | Grade completa de **60 slots** sincronizada com o servidor, remoção de dados fictícios no correio e exibição fiel dos atributos reais enviados pelo backend. | `public/js/ui/UIManager.js`, `public/index.html` |
| **Atalhos (`Esc`, `F`, `P`) & Minimapa** | `Esc` não fechava corretamente o diálogo de NPC (`modal-npc-dialog`); tecla `F` colidia entre Grupo e poção/hotbar; minimapa redesenhava a cada frame sem throttle. | `Esc` chama `this.closeNpcDialog()` prioritariamente; `F` aciona slot 8 / poção rápida e `P` abre Grupo (`modal-party`); minimapa limitado via `_lastMinimapDrawAt` (intervalo de 100ms). | `public/js/ui/UIManager.js` |
| **Ressincronização de Quests na Troca de Herói** | Ao trocar de herói em jogo, o rastreador mantinha progresso de missões do personagem anterior. | `switch_hero_success` limpa `this.characterQuestProgress = {}` e emite `quest_sync` imediatamente. | `public/js/ui/UIManager.js` |

---

### 2.6. Painel Admin, Uploads/R2, Backups & Assistente de IA

| Sistema / Problema | Como Estava (Antes) | Como Ficou Agora (Depois) | Arquivos Alterados |
| :--- | :--- | :--- | :--- |
| **Autenticação Admin & Zod Fail-Closed** | `ADMIN_KEY` usava fallback `"bruxo123"` e aceitava `?key=` na URL; rotas sem schema passavam sem validação e auditoria ignorava falhas. | Boot **aborta (`process.exit(1)`)** sem `ADMIN_KEY` (`>= 8` chars); comparação via `crypto.timingSafeEqual` apenas por header `x-admin-key` ou sessão admin; Zod fail-closed em mutações e log em `admin_audit_log` incluindo `>= 400`. | `src/routes/adminRoutes.js`, `src/routes/admin/helpers.js`, `src/security/schemas.js` |
| **Mapas Admin (BGM, Publicação, Rollback, Teleport-All)** | `PUT /maps/:id/bgm` era vulnerável a path traversal; `PUT /maps/:id` podia sobrescrever mapa publicado; rollback/teleport-all não garantiam tile caminhável nem versionamento `MAX(version) + 1`. | `:id` validado por `SafeIdParamSchema` + `safeResolveInside`; `PUT /maps/:id` salva só `draft_data`; `publish` e `rollback` versionam com `MAX(version) + 1` e snapshots completos; `teleport-all` usa `getMapStrict`, `findNearestWalkableTile` e `db.batch`. | `src/routes/admin/mapsRouter.js` |
| **Uploads, Manifesto & Cabeçalho de Imagem** | Manifesto `sprites_manifest.json` sofria corrida e podia ser sobrescrito com `{}`; `readFileSync` lia imagens inteiras para medir dimensões; SVG/scripts podiam passar após 2 KB. | `withManifestLock` + escrita atômica (`tmp` + `renameSync`) sem sobrescrever JSON corrompido; leitura apenas dos primeiros `65.536` bytes (`openSync`/`readSync`); varredura UTF-8 completa contra SVG/scripts e limite `<= 8192x8192`. | `src/routes/admin/mediaRouter.js`, `src/storage/mediaStorage.js`, `src/security/uploadValidator.js`, `src/routes/admin/mapsRouter.js` |
| **Backups, Usuários & Settings** | `GET /backup/export` expunha hashes/tokens de `users` e usava nome previsível; `GET /settings` podia expor `gemini_api_key`; `DELETE /users/:id` aceitava excluir admin. | Export remove `password_hash`, `reset_token` e `reset_token_expires_at` e usa UUID; `toggle-admin` revoga `token_version`/sessão; `DELETE /users/:id` bloqueia autoexclusão/admin e usa `db.batch`; `/settings` aplica whitelist `SETTING_RULES`. | `src/routes/admin/systemRouter.js` |
| **Catálogo & Assistente de IA** | IA podia colidir IDs com conteúdo vivo, aplicar campos inválidos (`price`/`respawn_sec`), vazar `err.message` ou ficar sem timeout; catálogo podia deletar itens em uso. | `callGeminiJson` com timeout de `20s` e validação do modelo; `generateAiDraft` impõe prefixo `ai_`, TTL de 30 min e vínculo a `adminUserId`; `applyAiDraft` usa `value` e `use_effect` em array JSON sem vazar `err.message`. | `src/routes/admin/aiRouter.js`, `src/services/aiAssistant.js`, `src/routes/admin/catalogRouter.js` |

---

## 3. O Que Esperar na Prática (Impacto Real no Jogo)

### Para os Jogadores
- **Carregamento e fluidez muito maiores:** o jogo entra rápido sem baixar ~47 MB de uma vez, a `LoadingScreen` não trava mais em tela infinita (failsafe de 20s) e o minimapa consome muito menos CPU (10 FPS).
- **Combate mais justo e previsível:** habilidades de área não curam inimigos na Arena 3v3, stun-lock infinito foi cortado pelo Diminishing Returns, DoTs causam o dano esperado mesmo quando reaplicados e bosses não bugam ao resetar ou invocar clones.
- **Menos bugs de usabilidade:** botão **Destravar** na HUD para sair de colisões, `Esc` fecha diálogos de NPC corretamente, `F` não abre mais a janela de Grupo por acidente, troca de herói atualiza quests e grupo na hora, e todos os 60 slots da mochila funcionam de ponta a ponta.

### Para a Economia & Anti-Cheat
- **Fim das principais brechas de dupe e ouro infinito:** o autosave não sobrescreve mais `gold`, lances e compras na Casa de Leilões usam transações reais do banco com `RETURNING gold`, e não é mais possível empilhar duas armas no mesmo slot (`uq_equip_slot`).
- **Progressão e teleporte autoritativos:** `/map` e viagem rápida respeitam combate, Arena, maldição do Fetulho, mapas de teste e desbloqueio canônico via Vesemir/Avallac'h.
- **Proteção contra pacotes maliciosos e XSS:** entradas inválidas de socket são bloqueadas por `safeOn` e renderizações HTML no cliente passam por `escapeHtml`.

### Para Você (Administração & Deploy)
- **Painel Admin mais seguro:** autenticação só por header `x-admin-key` ou sessão admin real, comparação em tempo constante (`timingSafeEqual`), publicação de mapas separada de rascunho (`draft_data` vs `published_data`) e rollback versionado.
- **Checklist obrigatório do `.env` / ambiente antes de subir o servidor:**
  1. **`ADMIN_KEY`** *(obrigatória em qualquer ambiente)*: o servidor **recusa iniciar (`process.exit(1)`)** se estiver ausente ou tiver menos de 8 caracteres. Em `NODE_ENV=production`, use **pelo menos 32 caracteres aleatórios** (hoje `.env` local ainda não possui `ADMIN_KEY` declarada).
  2. **`JWT_SECRET`**: em `NODE_ENV=production`, precisa ser aleatória e ter **no mínimo 32 caracteres** (nunca deixar valor padrão).
  3. **`TURSO_DATABASE_URL` e `TURSO_AUTH_TOKEN`**: apontando para `libsql://...` e token válido em produção (ou `file:./database/local.db` em dev).
  4. **`NODE_ENV` e `TRUST_PROXY`**: definir `NODE_ENV=production` e `TRUST_PROXY=1` atrás de Render/Cloudflare/Nginx para rate-limit e IPs reais funcionarem corretamente.
  5. **`R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `R2_PUBLIC_URL` e `R2_BACKUP_BUCKET`** *(recomendado em produção)*: sem as 5 variáveis principais do R2, uploads do `/admin` ficam no disco local e são perdidos em deploys efêmeros; use `R2_BACKUP_BUCKET` separado para nunca expor backups em bucket público.
  6. **`GEMINI_API_KEY`** *(opcional)*: necessária caso utilize os geradores de IA do `/admin`.
