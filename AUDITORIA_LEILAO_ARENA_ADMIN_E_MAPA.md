# AUDITORIA COMPLETA: LEILÃO/MERCADO, ARENA 3v3, PAINEL `/admin` & MAPA/MINIMAPA
> Inspeção 100% somente leitura em 2026-12-06T15:57:32.227Z. **Zero alterações no jogo.**

## 1. SISTEMA DE LEILÃO / MERCADO (MECÂNICAS & CÓDIGO)

- **Tabelas SQLite:**
  - `market_listings` (0 anúncios ativos): colunas `id, seller_character_id, seller_name, item_id, qty, min_price, buyout_price, current_bid, bidder_character_id, duration_h, created_at, ends_at, status`.
  - `mail`: colunas `id, to_character_id, from_name, subject, body, gold, items, read, claimed, created_at, expires_at` (entrega offline de ouro de vendas, devolução de itens cancelados/expirados e reembolso de lances superados).
- **Handlers & Jobs Autoritativos:**
  - `market_browse` (`src/network/socketHandlers.js:1855`): lista anúncios `status = 'active'` ordenados por data.
  - `market_list_item` (`src/network/socketHandlers.js:1872`): valida posse, item não equipado (**NÃO**), preço e duração; remove do inventário atomicamente e cria registro `active`.
  - `market_buyout` (`src/network/socketHandlers.js:1929`): compra imediata com taxa de mercado (**5% gold sink**), `withPlayerLock` (**SIM**), trava anti-autocompra (**SIM**), `UPDATE market_listings SET status = 'sold' WHERE id = ? AND status = 'active'` (`rowsAffected === 1`) e envio do pagamento líquido ao vendedor via `mail`.
  - `market_bid` (`src/network/socketHandlers.js:2393`): debita lance, executa `UPDATE ... WHERE id = ? AND status = 'active' AND COALESCE(current_bid, 0) < ?` (com estorno automático em conflito) e reembolsa o lance anterior superado via `mail`.
  - `market_cancel` (`src/network/socketHandlers.js:2450`): executa `UPDATE ... SET status = 'cancelled' WHERE id = ? AND status = 'active'` (`rowsAffected === 1`) antes de reembolsar o maior licitante e devolver o item ao vendedor via `mail`.
  - `processMarketSettlement` (`src/game/GameEngine.js:1241`, chamado a cada 30s por `marketJobInterval` em `src/game/GameEngine.js:159`): liquida anúncios vencidos (`ends_at <= CURRENT_TIMESTAMP`) com claim atômico `WHERE id = ? AND status = 'active'`, envia item ao `highest_bidder_id` e ouro (-5% taxa) ao vendedor, ou devolve item se não houve lances.
```js
  async processMarketSettlement() {
    try {
      const expiredRes = await db.execute({
        sql: "SELECT * FROM market_listings WHERE status = 'active' AND ends_at <= CURRENT_TIMESTAMP",
        args: []
      });

      for (const row of expiredRes.rows) {
        const winnerId = row.highest_bidder_id || row.bidder_character_id || null;
        const nextStatus = winnerId ? "sold" : "expired";
        const claimRes = await db.execute({
          sql: "UPDATE market_listings SET status = ? WHERE id = ? AND status = 'active'",
          args: [nextStatus, row.id]
        });
        if (Number(claimRes.rowsAffected || 0) !== 1) continue;

        if (winnerId) {
          // Venda concluída com lances
          const tax = 0.05;
          const payout = Math.round(Number(row.current_bid || 0) * (1 - tax));

          // Envia item ao comprador via correio
          const itemPayload = JSON.stringify([{ itemId: row.item_id, qty: row.qty }]);
          const mailBuyId = `mail_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
          await db.execute({
            sql: `INSERT INTO mail (id, to_character_id, from_name, subject, body, gold, items, expires_at)
                  VALUES (?, ?, 'Casa de Leilões', 'Item Arrematado no Leilão', 'Parabéns! Você venceu o leilão.', 0, ?, datetime('now', '+30 days'))`,
            args: [mailBuyId, winnerId, itemPayload]
          });
```

## 2. SISTEMA DE ARENA 3v3 — DRAKKAR DE SKELLIGE (MECÂNICAS & CÓDIGO)

- **Fluxo & Referências:**
  - **Entrada via Crach / Grupo até 3:** `crach_drakkar_enter` (`src/network/socketHandlers.js:3405`) aceita solo ou grupo de até 3 jogadores (`vsBots: true/false`, `roomId`), chama `arenaManager.createOrJoinRoom()` e teleporta para `drakkar`.
  - **Salas & Bots IA:** `arena_list_rooms` (`src/network/socketHandlers.js:3427`), `_populateBots()` (`src/game/ArenaManager.js:101`) preenche vagas vazias nos 2 times (3v3) com bots que se movem, atacam/usam skill e revivem em 5s no loop `ArenaManager.update(dt)` (`src/game/ArenaManager.js:269`); `arena_attack_bot` (`src/network/socketHandlers.js:3437`) e `arena_leave` (`src/network/socketHandlers.js:3447`).
  - **Cronômetro 10 min (`600s`) & Placar:** sala termina aos `600s` ou `30 abates` em `_finishRoom()` (`src/game/ArenaManager.js:338`), separando vitórias/derrotas de PvP (`arena_wins`/`arena_losses`) das partidas contra bots (`arena_bot_wins`/`arena_bot_losses`).
  - **Travas da Arena:** troca de herói bloqueada em `switch_hero_in_game` (`src/network/socketHandlers.js:830`) e fogo amigo bloqueado em `CombatSystem.isFriendlyTarget()` (`src/game/CombatSystem.js:59`).
  - **Deck Builder (3 Cartas):** pool de **8 cartas** (`ARENA_DECK_CARDS`), oferecidas ao entrar na sala e a cada respawn (`onPlayerRespawnInArena`), aplicadas em `applyArenaBuffsToPlayer()` (`src/game/ArenaManager.js:162`) com tetos `cdPct <= 60%`, `critPct <= 50%`, `lifestealPct <= 35%`, `speedPct <= 60%`, e limpas ao sair/desconectar (`leaveRoom`). UI ao vivo em `arena_state` (`public/js/ui/UIManager.js:2878`) e `arena_deck_offer` (`public/js/ui/UIManager.js:2902`).

## 3. PAINEL `/admin` — MECÂNICAS, SISTEMAS & CÓDIGO ABA POR ABA

Módulos frontend em `public/js/admin/`: `aiAssistantTab.js`, `animationsTab.js`, `bestiaryQuestsTab.js`, `gmTab.js`, `mapClonePatchTool.js`, `npcsTab.js`, `spriteManagerTab.js`, `statesTab.js`, `switchesVarsTab.js`, `ui.js`, `worldBossesUsersTab.js`.
Rotas backend em `src/routes/admin/`: `aiRouter.js`, `catalogRouter.js`, `entitiesRouter.js`, `gmRouter.js`, `helpers.js`, `mapsRouter.js`, `mediaRouter.js`, `systemRouter.js`.

| Aba (`admin.html`) | Módulo JS | Rota Backend | Banco (`local.db`) | Ações em Tempo Real |
| :--- | :--- | :--- | :--- | :--- |
| `tab-map-editor` (`L106`) | `public/js/admin.js` + `mapClonePatchTool.js` | `mapsRouter.js` | `maps` (`draft_data`, `published_data`, `map_scale`, `safeZones`, colisões, spawns) | Publicação ao vivo (`map_live_updated` / `map_collision_updated`), criar/mover/redimensionar Safe Zones e recarga no `MapManager`. |
| `tab-switches` (`L289`) | `switchesVarsTab.js` | `contentRouter.js` | `game_settings` / catálogo de switches | Referência de flags/switches para eventos. |
| `tab-variables` (`L325`) | `switchesVarsTab.js` | `contentRouter.js` | `game_settings` / catálogo de variáveis | Referência de variáveis para eventos. |
| `tab-ai-presets` (`L361`) | `public/js/admin.js` | `entitiesRouter.js` (`/ai-presets`) | Somente leitura (presets em memória) | Pré-preenche formulário de IA de monstros no editor (auxiliar visual). |
| `tab-sprite-manager` (`L381`) | `spriteManagerTab.js` | `assetsRouter.js` | Disco `public/` / R2 + `sprites_manifest.json` | Upload e gerenciamento de sprites, tilesets, ícones e BGM. |
| `tab-animations` (`L652`) | `animationsTab.js` | `contentRouter.js` (`/animations`) | `animations` | Edita catálogo de VFX/spritesheets de efeitos usados nas skills. |
| `tab-npcs` (`L827`) | `npcsTab.js` | `entitiesRouter.js` (`/npcs`) | `npcs` | Edita diálogos, lojas (`shop_items`), quests e comportamento; sincroniza com `MapManager`. |
| `tab-monsters` (`L1081`) | `public/js/admin.js` | `entitiesRouter.js` (`/monsters`) | `monsters` + `loot_tables` | Edita HP/ATK/DEF/EXP/respawn/skills/IA e drops; recarrega `GameData` cache. |
| `tab-witcher-bestiary` (`L1571`) | `bestiaryQuestsTab.js` | `contentRouter.js` (`/bestiary`) | `bestiary` | Edita lore, citações e fraquezas exibidas no Bestiário do jogador. |
| `tab-notice-board-quests` (`L1681`) | `bestiaryQuestsTab.js` | `contentRouter.js` (`/quests`) | `game_quests` | Cria/edita missões, NPCs, objetivos e recompensas lidas por `quest_sync`/`quest_accept`. |
| `tab-skills` (`L1823`) | `public/js/admin.js` | `contentRouter.js` (`/skills`) | `skills` | Edita fórmulas, custo, CD, alcance, `effect_type` e VFX das 184 skills; recarrega `GameData`. |
| `tab-bosses` (`L2030`) | `worldBossesUsersTab.js` | `entitiesRouter.js` (`/world-bosses`, `/world-bosses/:id/trigger`) | `world_bosses` + `scheduler_runs` | Agenda horário fixo BRT e **dispara World Boss ao vivo** em `kaermorhen` com banner + chat global. |
| `tab-users` (`L2120`) | `worldBossesUsersTab.js` | `usersRouter.js` (`/users`) | `users`, `characters`, `audit_transactions` | Banir/desbanir contas (`disconnectUser` imediato), promover Admin e inspecionar personagens. |
| `tab-items` (`L2203`) | `public/js/admin.js` | `entitiesRouter.js` (`/items`) | `items` | Cria/edita armas, armaduras, materiais de forja, poções e bônus; recarrega `GameData`. |
| `tab-classes` (`L2515`) | `public/js/admin.js` | `entitiesRouter.js` (`/heroes`) | `hero_classes` (`stat_curves`, `exp_curve`, `initial_equipment`) | Edita os 23 heróis, curvas RPG Maker e equipamentos iniciais `{weapon, armor, amulet}`. |
| `tab-security` (`L2816`) | `worldBossesUsersTab.js` | `securityRouter.js` | `security_violations`, `audit_transactions` | Consulta alertas anti-cheat e auditoria de economia em tempo real. |
| `tab-gm-tools` (`L2903`) | `gmTab.js` | `gmRouter.js` / socket `gm_command` | `characters`, `inventory`, `gm_audit_logs` | Ações ao vivo: teleportar, dar ouro/item, spawnar monstro, kickar jogador, broadcast global. |
| `tab-states` (`L2968`) | `statesTab.js` | `contentRouter.js` (`/states`) | `status_effects` | Edita multiplicadores/durações de buffs e debuffs carregados em `GameData`. |
| `tab-ai-assistant` (`L3022`) | `aiAssistantTab.js` | Frontend auxiliar | Não grava direto | Assistente auxiliar de design/fórmulas no painel (auxiliar visual). |

## 4. MAPA `[M]` & MINIMAPA — NAVEGAÇÃO E GUIA DE MISSÃO ACEITA

- **Mapa / Atlas `[M]`** (`src/server.js:348` + `public/js/ui/UIManager.js:4968`):
  - `✅ REAL`: Lista os 14 mapas agrupados por arco (Cidade Hub, Arco 1 Velen, End-Game), preview visual, nível recomendado, **monstros do mapa**, **tempo de respawn + contagem regressiva ao vivo** quando morto, **drops de `loot_tables`** e botão de teleporte restrito exclusivamente a Admins.
- **Minimapa / Radar Circular** (`public/js/ui/UIManager.js:2522`):
  - `✅ REAL`: Exibe posição do jogador no centro, **Safe Zones** em esmeralda com ícone `🛡️` (**SIM**), monstros próximos (**SIM**) e NPCs (**SIM**).
- **Foco em Missões Aceitas (Guia de Navegação para o Jogador):**
  - **Indicador visual sobre a cabeça do NPC no mapa** (`!` disponível / `?` entregar via `npcIndicators` em `quest_sync`): **✅ REAL** (`public/js/scenes/GameScene.js:37`).
  - **Destaque automático no Atlas `[M]` indicando para qual mapa o jogador deve ir pela quest ativa:** **❌ AUSENTE** — o Atlas `[M]` atualmente NÃO cruza `this.characterQuestProgress` / `this.cachedQuestsList` para exibir badge `📜 Missão Ativa` no mapa de destino.
  - **Marcador / Seta direcional no Minimapa apontando para o NPC de entrega ou área do monstro da quest ativa:** **✅ REAL** — o radar `updateMinimap()` desenha pontos genéricos de monstros/NPCs, mas NÃO destaca em dourado o monstro alvo da quest nem desenha seta/bússola na borda do radar para o NPC de entrega.
