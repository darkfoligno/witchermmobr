# Raio-X Arquitetural — The Witcher MMO 2D

## 1. Stack, Entrypoints e Fluxogramas do Sistema
- **Backend:** Node.js (ESM), Express 4, Socket.IO 4, SQLite/libSQL (`@libsql/client`), JWT (`HS256`), `bcryptjs`, `helmet`, `zod`.
- **Frontend:** Phaser 3 (`BootScene`, `GameScene`), HUD DOM (`UIManager`, `LoadingScreen`, `safeRender`), Painel Admin (`/admin`).
- **Integrações:** Cloudflare R2 (SigV4 em `mediaStorage.js` ou fallback local) e Gemini API (`aiAssistant.js`).
- **Entrypoints:** `src/server.js` (HTTP + Socket.IO + `GameEngine` 20 Hz) e `public/js/main.js`.

```mermaid
flowchart LR
  subgraph Login["1. Login & Sessão"]
    A1["HTTP /api/auth/login"] --> A2["JWT HS256"] --> A3["join_game + withPlayerLock"] --> A4["PersistenceManager.loadCharacter"] --> A5["GameEngine.addPlayer"]
  end
  subgraph Loop["2. Game Loop & Combate (20 Hz)"]
    B1["GameEngine.tick()"] --> B2["Player/Monster.update"] --> B3["CombatSystem / damagePlayer / handleMonsterDeath"] --> B4["broadcastWorldState (AOI)"]
  end
  subgraph Econ["3. Economia & Persistência"]
    C1["socketHandlers"] --> C2["withPlayerLock (ALS 15s)"] --> C3["db.transaction + earnGold/spendGold + uq_equip_slot"] --> C4["batchSavePlayers (sem gold)"]
  end
  subgraph Admin["4. Mapas, Assets & Admin"]
    D1["adminRoutes (ADMIN_KEY + Zod)"] --> D2["mapsRouter / aiAssistant"] --> D3["GameData + MapManager"] --> D4["GameScene + UIManager"]
  end
```

## 2. Árvore Completa de Pastas e Arquivos
- `.env.example` (43L): Template de env (NODE_ENV, PORT, TRUST_PROXY, JWT_SECRET, ADMIN_KEY, TURSO_*, R2_*, GEMINI_API_KEY).
- `database/seed.js` (846L): Seed inicial do banco SQLite/Turso.
- `eslint.config.mjs` (82L): Configuração ESLint (ES2022/Node/Browser).
- `package.json` (45L): Manifesto Node ESM, scripts e deps (express, socket.io, @libsql/client, zod, helmet, jwt).
- `public/admin.html` (4046L): HTML do Painel Administrativo (/admin).
- `public/css/admin.css` (2428L): Estilos do Painel Admin.
- `public/css/style.css` (9919L): Estilos responsivos desktop/mobile do cliente.
- `public/diagnostico.html` (632L): Recurso frontend.
- `public/hud_test.html` (132L): Recurso frontend.
- `public/index.html` (1767L): HTML principal do cliente (canvas Phaser, HUD, mochila, mapa, leilão, Hattori).
- `public/js/admin.js` (7754L): Controlador do Painel Admin.
- `public/js/config.js` (37L): Recurso frontend.
- `public/js/data/HeroStances.js` (529L): Recurso frontend.
- `public/js/i18n.js` (234L): Recurso frontend.
- `public/js/lib/phaser.min.js` (1L): Recurso frontend.
- `public/js/main.js` (138L): Bootstrap cliente: auth HTTP, Phaser 3 e Socket.IO.
- `public/js/scenes/BootScene.js` (448L): Pré-load enxuto (CORE_BOOT_KEYS, maxParallelDownloads=6).
- `public/js/scenes/GameScene.js` (6027L): Cena Phaser 3: mapas, lazy-load, entidades, cliques, câmera, VFX e minimapa.
- `public/js/ui/LoadingScreen.js` (283L): Loading com tokens, tempo mínimo 600ms e failsafe 20s.
- `public/js/ui/safeRender.js` (54L): Helpers escapeHtml, renderChatMessageHtml e renderPartyMemberRowHtml.
- `public/js/ui/UIManager.js` (6934L): HUD, atalhos (Esc/F/P), mochila 60 slots, Hattori, leilão, correio, quests, Arena, escapeHtml.
- `public/js/vfx/VFXManager.js` (1361L): Recurso frontend.
- `public/Map001.json` (1L): Recurso frontend.
- `public/Map006.json` (30L): Recurso frontend.
- `public/sprites_padronizados/sprites_manifest.json` (1608L): Manifesto JSON de spritesheets padronizados.
- `README.md` (121L): Documentação geral de setup e execução do projeto.
- `src/config/config.js` (50L): Arquivo de config/código. [E:CONFIG]
- `src/db/client.js` (84L): Cliente Turso/libSQL (@libsql/client) com PRAGMAs SQLite (WAL, busy_timeout).
- `src/db/migrations.js` (735L): Cria/migra tabelas e índices COLLATE NOCASE no boot. [I:client]
- `src/db/persistence.js` (642L): PersistenceManager: loadCharacter, savePlayer/batchSavePlayers (sem gold), earnGold/spendGold, addItemToInventory, uq_equip_slot. [I:client,playerLock]
- `src/game/ArenaManager.js` (456L): Salas 3v3 PvP/Bots, times A/B, cartas de deck, bots IA e placar. [I:persistence]
- `src/game/CombatSystem.js` (1600L): Combate: handlePlayerSkillCast, dano/crítico/armorPen, AoE/isFriendlyTarget, DR de CCs e meditação. [I:GameData,persistence,formulaParser]
- `src/game/data/heroes.js` (488L): Definições base dos 23 heróis jogáveis.
- `src/game/data/HeroStances.js` (2L): Arquivo de config/código.
- `src/game/data/items.js` (68L): Arquivo de config/código. [E:ITEMS_DATA]
- `src/game/data/monsters.js` (127L): Arquivo de config/código. [E:MONSTERS_DATA]
- `src/game/data/skills.js` (83L): Arquivo de config/código. [E:SKILLS_DATA]
- `src/game/GameData.js` (109L): Cache em memória de heróis, skills, monstros, itens, status_effects e settings. [I:client]
- `src/game/GameEngine.js` (2956L): Loop 20 Hz: tick, broadcastWorldState (AOI), handleMonsterDeath, World Bosses, baús, escolta e GM. [I:CombatSystem,ArenaManager,LootSystem]
- `src/game/LootSystem.js` (142L): Drops, processMonsterDrop (item_gold -> earnGold, correio se FULL) e reload() atômico. [I:client,persistence]
- `src/game/MapManager.js` (708L): Mapas publicados, spawn monstros/NPCs, colisão, safeZones, getMapStrict e findNearestWalkableTile. [I:client,Monster,GameData]
- `src/game/Monster.js` (1679L): Entidade Monster: IA, DoTs/CCs, clones, phaseBars, scaling em grupo e resetCombatState. [I:monsters,GameData]
- `src/game/Player.js` (1279L): Entidade Player: stats, inventário/passivas, takeDamage/heal anti-NaN, moveBudget e buffs. [I:heroes,config,persistence]
- `src/game/playerLock.js` (66L): withPlayerLock reentrante (AsyncLocalStorage, timeout 15s) para economia e saves.
- `src/game/rpgMakerCurves.js` (154L): Curvas de XP, stats por nível e progressão.
- `src/game/shutdown.js` (59L): Arquivo de config/código. [E:executeGracefulShutdown|I:client,persistence]
- `src/game/SpatialHash.js` (57L): Arquivo de config/código. [E:SpatialHash]
- `src/game/WitcherItemEffects.js` (640L): Efeitos passivos/ativos de itens especiais de The Witcher. [I:client]
- `src/network/auth.js` (474L): AuthManager: registro, login bcrypt, JWT HS256, e-mail, reset de senha e cache de sessão. [I:client,config]
- `src/network/bcryptWorker.js` (7L): Arquivo de config/código.
- `src/network/socketHandlers.js` (5508L): Handlers Socket.IO com safeOn, rate-limit, fast travel, loja, leilão, Hattori, correio, party, quests, Arena, GM. [I:auth,client,Player]
- `src/routes/admin/aiRouter.js` (108L): Rotas /ai/config, /ai/skill-effect, /ai/draft, /ai/apply e /ai/undo. [I:aiAssistant,client,GameData]
- `src/routes/admin/catalogRouter.js` (1000L): CRUD admin de heróis, skills, monstros, itens, loot_tables e status_effects. [I:client,GameData,mediaStorage]
- `src/routes/admin/entitiesRouter.js` (882L): CRUD admin de NPCs, bestiário, quests, patch-notes e world bosses. [I:client,GameData,schemas]
- `src/routes/admin/gmRouter.js` (46L): Rotas GM para spawn, teleporte, broadcasts e ações no GameEngine. [I:client]
- `src/routes/admin/helpers.js` (444L): Auth timingSafeEqual, anti-bruteforce, Zod fail-closed e admin_audit_log. [I:client,auth,schemas]
- `src/routes/admin/mapsRouter.js` (1104L): Mapas admin: draft PUT, publish/rollback MAX+1, BGM, upload-hd, patch-image, teleport-all. [I:client,mediaStorage,schemas]
- `src/routes/admin/mediaRouter.js` (475L): Upload/deleção de sprites/BGM e sprites_manifest.json atômico com mutex. [I:client,mediaStorage,uploadValidator]
- `src/routes/admin/systemRouter.js` (410L): Backup/export (sem hashes), usuários/admin, settings whitelist e CSP. [I:client,GameData,auth]
- `src/routes/adminRoutes.js` (46L): Monta /api/admin/*, exige ADMIN_KEY (>=8 chars) no boot, auth + Zod + auditoria. [I:helpers,mapsRouter,entitiesRouter]
- `src/security/formulaParser.js` (266L): Avaliador seguro (sem eval) de fórmulas de skills.
- `src/security/schemas.js` (808L): Schemas Zod para validação estrita de payloads admin, mapas e uploads.
- `src/security/uploadValidator.js` (207L): Valida base64/magic bytes, bloqueia SVG/scripts UTF-8 e limita <=8192px.
- `src/server.js` (640L): Entrypoint HTTP/Socket.IO: Helmet/CSP, CORS, rate-limit, /api/health, /api/maps/ready, /api/auth/*, adminRoutes. [I:config,client,migrations]
- `src/services/aiAssistant.js` (515L): Gemini API (timeout 20s), prefixo ai_, TTL 30m, adminUserId e apply/undo. [I:client,GameData,schemas]
- `src/storage/mediaStorage.js` (314L): Storage local (tmp+rename) ou Cloudflare R2 (SigV4). [I:client]
- **`public/js/admin/` (11 abas modulares do Admin):** aiAssistantTab.js(132L), animationsTab.js(691L), bestiaryQuestsTab.js(454L), gmTab.js(134L), mapClonePatchTool.js(503L), npcsTab.js(907L), spriteManagerTab.js(737L), statesTab.js(116L), switchesVarsTab.js(252L), ui.js(280L), worldBossesUsersTab.js(635L)
- **`database/` (9 scripts/dumps auxiliares):** backups/backup_20261202234053.json(1L), backups/backup_20261202234155.json(1L), backups/backup_20261203020921.json(1L), backups/backup_20261203044322.json(1L), backups/backup_20261203210022.json(1L), backups/backup_20261205232016.json(1L), backups/backup_20261208013503.json(1L), migrate.js(455L), schema.sql(166L)
- **`scripts/` (38 scripts CLI/validação/sprites):** archive/check_db.js(19L), archive/check_fk.js(9L), archive/check_old_maps.js(11L), archive/check_skills_schema.js(23L), archive/check_skills.js(9L), archive/clean_duplicate_chars.js(14L), archive/fix_ilhatarrafa.js(70L), archive/list_db_schema.js(22L), archive/migrate_animations_table.js(34L), archive/migrate_map_scale_and_dedup.js(46L), archive/register_fauna.js(207L), archive/register_monsters.js(178L), archive/register_npcs.js(403L), archive/seed_complete_witcher_items.js(1547L), archive/seed_exact_hero_skills.js(972L), archive/set_vizima.js(9L), archive/setup_rpg_maker_curves.js(147L), archive/sync_animations_db.js(124L), archive/test_combat_e2e.js(45L), archive/test_combat_unit.js(78L), archive/test_combat.js(19L), archive/test_tileset_scan.js(43L), archive/update_endriuga_db.js(15L), archive/update_npc_coords.js(12L), archive/update_pomarbranco_fauna.js(85L), archive/update_shani_skills.js(194L), backup_json.mjs(126L), benchmark_1200_ticks.mjs(114L), benchmark_latency_40ms.mjs(103L), benchmark_writes_10min.mjs(62L), bots.mjs(274L), migrate_assets_to_files.mjs(85L), migration_002_normalize_legacy.js(138L), migration_003_items_status_and_monsters.js(152L), restore_backup.mjs(98L), seed_184_skills.mjs(432L), test_admin_roundtrip.mjs(55L), validate_existing_data.js(141L)
- **`tests/` (16 testes automatizados):** bugfix_p1_server.test.mjs(167L), coords_rubberband_safezone.test.mjs(192L), e2e/game_and_admin.e2e.mjs(308L), final_correction.test.mjs(447L), golden_rule_and_stationary_ai.test.mjs(122L), limpeza_hd.test.mjs(218L), map_live_sync_and_spawn.test.mjs(173L), phase1_security.test.mjs(561L), phase2_integrity.test.mjs(477L), phase3_unification.test.mjs(164L), phase35_closure.test.mjs(407L), phase4_admin.test.mjs(175L), phase5_closure.test.mjs(271L), phase5_gameplay_network.test.mjs(267L), pomar_npcs_quests_shop.test.mjs(140L), qa_fixes_8bugs.test.mjs(262L)

**Assets/Mídia por pasta:** `./`(95), `database/`(3), `database/backups/`(30), `docs/`(7), `public/`(14), `public/assets/`(69), `public/assets/animations/`(153), `public/assets/audio/`(3), `public/assets/characters/`(30), `public/assets/icons/`(1437), `public/assets/icons_raw/`(1126), `public/assets/icons_witcher3/`(1124), `public/assets/larchrow-16x16-effects-projectiles/`(243), `public/assets/maps/`(60), `public/assets/portraits/`(69), `public/assets/sprites/`(456), `public/assets/system/`(14), `public/assets/tilesets/`(464), `public/assets/UI/`(280), `public/assets/uploads/`(2), `public/assets/weapons/`(172), `public/sprites_padronizados/`(136), `scripts/archive/`(63)

## 3. Índice de Eventos Socket.IO & Rotas HTTP
### 3.1 Cliente → Servidor (`socket.on` / `safeOn` em `src/network/socketHandlers.js`)
- **Auth/Sessão (7):** get_heroes, auth_login, auth_register, auth_forgot_password, auth_confirm_email, join_game, switch_hero_in_game
- **Movimento/Mapas (4):** player_move_input, player_unstuck_jump, player_unstuck, fast_travel_to_map
- **Outros (12):** get_player_characters, player_toggle_stance, send_chat, friends_list, get_inventory, request_world_sync, request_map_chests, tile_interact, player_step_event, roche_daily_interact, ves_daily_interact, disconnect
- **Combate/Skills (1):** player_cast_skill
- **Grupo/Amizade/Chat (8):** party_invite, party_accept, party_leave, party_transfer_item, party_teleport_to, friend_add, friend_accept, friend_reject
- **Inv/Loja/Forja/Lab (12):** use_item, equip_item, chest_open, unequip_item, drop_item, shop_buy, shop_sell, hattori_open, hattori_sell_weapon, hattori_repair_weapon, hattori_dismantle_weapon, hattori_upgrade_weapon
- **Leilão/Correio (8):** mail_list, mail_claim, market_browse, market_watch, market_list_item, market_buyout, market_bid, market_cancel
- **Quests/NPCs (30):** npc_shop_open, quest_sync, quest_accept, quest_turn_in, avallach_portal_list, avallach_wild_hunt_boss, gaunter_meta_inspect, gaunter_riddle_get, gaunter_riddle_answer, gaunter_quest_status, gaunter_request_quest, gaunter_abandon_quest, gaunter_turn_in, gaunter_wish_status, gaunter_wish_choose, gaunter_cards_list, gaunter_cards_trade, barao_duel_preview, barao_duel_start, barao_world_boss_check, arminho_heal, npc_support_heal, npc_teleport_pomar, arminho_collect_list, crach_train_info, crach_train_start, crach_train_claim, crach_drakkar_enter, arminho_lab_open, arminho_lab_craft
- **Arena 3v3 (4):** arena_list_rooms, arena_choose_card, arena_attack_bot, arena_leave
- **GM/WorldBoss (2):** world_boss_teleport, gm_command

### 3.2 Servidor → Cliente (`emit` em `src/`: 100; `[C]` = escutado em `public/js/`)
arena_choose_card_result[C], arena_left[C], arena_rooms_data, arminho_collect_data, arminho_heal_result, arminho_lab_data[C], arminho_lab_result[C], auth_error[C], auth_success[C], avallach_portal_list_data, avallach_wild_hunt_result, barao_duel_ended[C], barao_duel_preview_result, barao_duel_result, barao_world_boss_result, bestiary_updated[C], boss_ranking_result, change_map, chat_broadcast[C], chest_opened[C], combat_event[C], correct_position[C], crach_claim_result, crach_drakkar_result, crach_train_data, crach_train_result, email_confirmed_error[C], email_confirmed_success[C], escort_sheep_removed[C], event_actions[C], exp_gained[C], fast_travel_error[C], fast_travel_success[C], forgot_password_error[C], forgot_password_success[C], friend_request_received[C], friends_data, gaunter_cards_data, gaunter_cards_trade_result, gaunter_meta_result, gaunter_quest_result, gaunter_quest_status_result, gaunter_riddle_answer_result, gaunter_riddle_data, gaunter_wish_result, gaunter_wish_status_result, gm_command_result, gold_gained[C], hattori_data[C], hattori_result[C], heroes_list[C], inventory_data[C], join_error[C], join_success[C], loot_collected[C], mail_data[C], map_chests[C], map_collision_updated[C], map_collisions_updated[C], map_live_updated[C], market_data[C], monster_despawned, monster_scale_updated[C], npc_moved[C], npc_scale_updated[C], npc_shop_data[C], npc_support_heal_result, open_shop_ui, party_invite_received, party_update, play_vfx, player_characters_error, player_characters_list[C], player_died[C], player_hero_switched[C], player_left[C], player_protection_ended[C], player_respawned[C], player_respawned_world[C], player_stance_changed[C], player_unstuck_success[C], quest_accepted[C], quest_completed[C], quest_progress[C], quest_progress_updated[C], quest_sync_data[C], register_success[C], roche_daily_result, self_stats[C], shop_buy_success[C], skill_cast_failed, skill_executed[C], switch_hero_error[C], switch_hero_success[C], system_event[C], toast, ves_daily_result, world_boss_announced[C], world_data_updated[C], world_update[C]
- **Ouvintes extras no cliente (7):** arena_deck_offer, arena_match_ended, arena_state, chest_spawned, escort_sheep_update, map_changed, map_state

### 3.3 Rotas HTTP (rotas em `src/routes/admin/*` usam prefixo `/api/admin`)
- **`src/server.js` (14):** POST /api/csp-report, GET /api/csp-report, GET /api/health, GET /api/sprites/manifest, GET /api/animations/manifest, GET /api/status, GET /api/game/bootstrap, GET /api/quests, GET /api/bestiary, GET /api/patch-notes, GET /api/maps/ready, GET /api/maps/:id, GET /api/npcs/:id, GET /admin
- **`src/routes/admin/aiRouter.js` (6):** GET /ai/status, POST /ai/config, POST /ai/skill-effect, POST /ai/draft, POST /ai/apply, POST /ai/undo
- **`src/routes/admin/catalogRouter.js` (33):** GET /game-events, POST /game-events, DELETE /game-events/:id, GET /items, POST /items, DELETE /items/:id, GET /skills, POST /skills/:id, GET /patch-notes, POST /patch-notes, GET /switches, POST /switches/:id, GET /variables, POST /variables/:id, GET /heroes, GET /heroes/:id/skills, POST /heroes/:id/skills, POST /heroes, POST /bestiary/upload-icon, DELETE /heroes/:id, GET /animations, POST /animations, POST /animations/clone, DELETE /animations/:id, GET /bestiary, POST /bestiary, DELETE /bestiary/:id, GET /quests, POST /quests, DELETE /quests/:id, GET /status-effects, POST /status-effects, DELETE /status-effects/:id
- **`src/routes/admin/entitiesRouter.js` (16):** GET /npcs, GET /npcs/:id, POST /npcs, DELETE /npcs/:id, GET /monsters, POST /monsters, DELETE /monsters/:id, GET /loot-tables, POST /loot-tables, DELETE /loot-tables/:id, GET /world-bosses, POST /world-bosses, POST /world-bosses/:id/trigger, DELETE /world-bosses/:id, GET /ai-presets, POST /ai-presets/apply
- **`src/routes/admin/gmRouter.js` (3):** GET /gm/online, POST /gm/action, GET /gm/audit
- **`src/routes/admin/mapsRouter.js` (18):** GET /maps/files, POST /maps/:id/patch-image, POST /maps/upload-hd, GET /bgm/list, POST /bgm/upload, PUT /maps/:id/bgm, GET /maps, GET /maps/:id, POST /maps, PUT /maps/:id, PUT /maps/:id/draft, POST /maps/:id/publish, GET /maps/:id/reachability, GET /maps/:id/versions, POST /maps/:id/rollback, DELETE /maps/:id, PUT /maps/:id/set-default-spawn, POST /maps/:id/teleport-all
- **`src/routes/admin/mediaRouter.js` (6):** GET /media-manifest/missing, GET /storage-status, GET /sprites, POST /sprites/upload, DELETE /sprites/:key, GET /icons
- **`src/routes/admin/systemRouter.js` (13):** GET /audit-logs, GET /users, POST /users/:id/toggle-ban, POST /users/:id/toggle-admin, POST /users/:id/reset-password, DELETE /users/:id, GET /security-logs, GET /audit-transactions, GET /settings, PUT /settings, GET /characters/:id/assets, GET /backup/export, POST /reload-cache

## 4. Schema Completo do Banco de Dados (`database/local.db`, `*`=PK, `!`=NN, padrão=TEXT)
- **`admin_audit_log`** (id*, admin_user_id, action!, target, details, ip, created_at:DT) | Idx:idx_admin_audit_created
- **`animations`** (id*, name!, sheet_url!, cell_w:I, cell_h:I, columns:I, frame_count:I, fps:I, blend, anchor, procedural, tint, scale:R, range_px:I, origin, offset_x:I, offset_y:I, weapon_style, rotation:R, auto_rotate_to_target:I)
- **`audit_transactions`** (id*, character_id, user_id, type!, gold_delta:I, item_id, qty_delta:I, balance_after:I, ref, ip, created_at:DT) | Idx:idx_audit_tx_char_created
- **`bestiary`** (id*, name!, category!, danger, icon, sprite, quote, lore, weaknesses, created_at:DT, updated_at:DT)
- **`character_quests`** (id*, character_id!, quest_id!, status!, progress!:I, target_count!:I, updated_at:DT) | Idx:idx_char_quests_char
- **`character_switches`** (character_id*, switch_id*:I, is_active!:I, updated_at:DT)
- **`character_variables`** (character_id*, variable_id*:I, value!:R, updated_at:DT)
- **`characters`** (id*, user_id!, hero_id!, name!, level:I, experience:I, current_hp!:I, max_hp!:I, current_energy!:I, max_energy!:I, pos_x:R, pos_y:R, map_id, is_online:I, created_at:DT, updated_at:DT, gold:I, flags) | FK:hero_id->hero_classes.id,user_id->users.id | Idx:idx_chars_user
- **`friends`** (id*, character_id!, friend_id!, status, created_at:DT)
- **`game_events`** (id*, name!, type!, multiplier:R, starts_at:DT, ends_at:DT, message, enabled:I)
- **`game_quests`** (id*, category!, title!, level_req, description!, lore, target_type, target_count:I, reward_gold:I, reward_exp:I, reward_item_id, map_id, status, created_at:DT, npc_id, min_level:I, max_level:I, target_id, target_monster_code, reward_item_count:I, prerequisite_quest_id, target_item_id, required_count:I)
- **`game_settings`** (key*, value!)
- **`game_switches`** (id*:I, name!, value:I, updated_at:DT)
- **`game_variables`** (id*:I, name!, value:I, updated_at:DT)
- **`hero_classes`** (id*, name!, title, archetype, base_hp:I, base_energy:I, base_attack:I, base_defense:I, sprite_key, description, portrait_url, sprite_url, hp_per_level:I, energy_per_level:I, attack_per_level:I, defense_per_level:I, move_speed:I, attack_speed_ms:I, magic_attack:I, magic_defense:I, debuff_resistance:I, crit_resistance:I, subclass, initial_equipment, equip_restrictions, exp_curve, stat_curves, crit_chance:R, crit_damage:R, evasion:R, hp_regen:R, energy_regen:R, phys_resistance:R, elem_resistance:R)
- **`inventory`** (id*, character_id!, item_id!, slot_index!:I, quantity:I, equipped:I, durability:I, max_durability:I, upgrade_level:I, equipped_slot) | FK:item_id->items.id,character_id->characters.id | Idx:UQ:uq_equip_slot,UQ:idx_inventory_char_slot,idx_inventory_char_item
- **`items`** (id*, code!, name!, type!, description, value:I, stat_bonus, icon, rarity, equip_slot, use_effect, max_stack:I, tradeable:I, icon_url, allowed_heroes, status!)
- **`loot_tables`** (id*, monster_id!, item_id!, drop_chance_percent!:R, min_quantity:I, max_quantity:I) | FK:item_id->items.id,monster_id->monsters.id | Idx:idx_loot_monster
- **`mail`** (id*, to_character_id!, from_name!, subject!, body!, gold:I, items, read:I, claimed:I, created_at:DT, expires_at:DT) | Idx:idx_mail_to_created,idx_mail_to
- **`map_versions`** (id*, map_id!, version!:I, data!, created_by, created_at:DT) | Idx:idx_map_versions_map_ver
- **`maps`** (id*, name!, width!:I, height!:I, spawn_x!:R, spawn_y!:R, ambient_theme, draft_data, published_data, version:I, is_test_only:I, updated_at:DT, is_default_spawn:I, bgm_url, map_scale:R)
- **`market_bids`** (id*, listing_id!, bidder_character_id!, amount!:I, created_at:DT)
- **`market_listings`** (id*, seller_character_id!, seller_name!, item_id!, qty:I, min_price!:I, buyout_price:I, current_bid:I, bidder_character_id, duration_h:I, created_at:DT, ends_at!:DT, status, item_meta, highest_bidder_id, bid_count:I) | Idx:idx_market_status_ends,idx_market_status
- **`market_watchlist`** (character_id*, listing_id*, created_at:DT)
- **`media_manifest`** (id*, key!, category!, url!, storage!, width:I, height:I, frame_width:I, frame_height:I, updated_at:DT, status!)
- **`monsters`** (id*, code!, name!, type!, max_hp!:I, attack_power!:I, defense!:I, move_speed!:I, aggro_radius!:I, attack_range!:I, attack_cooldown_ms!:I, exp_reward!:I, sprite_key!, behavior, frame_w:I, frame_h:I, scale:R, is_boss:I, icon_url, respawn_sec:I, level:I, skills, special_behaviors, magic_attack!:I, magic_defense!:I, crit_resistance!:R, debuff_resistance!:R)
- **`npcs`** (id*, name!, title, sprite, scale:R, facing, avatar_url, interaction_radius:R, is_active:I, has_collision:I, role_type, behavior, dialogue_data, shop_items, quest_ids, created_at:DT, updated_at:DT)
- **`patch_notes`** (id*, version!, title!, body!, published:I, created_at:DT)
- **`scheduler_runs`** (job_key*, last_run_at!, meta)
- **`schema_migrations`** (version*, description, applied_at:DT)
- **`security_logs`** (id*, user_id, character_id, event_type!, details, ip_address, created_at:DT, count!:I, last_seen_at:DT) | Idx:idx_security_logs_type_created,idx_security_logs_created,idx_security_char
- **`skills`** (id*, hero_id!, slot!:I, name!, description, energy_cost:I, cooldown_ms:I, range:R, damage_multiplier:R, effect_type, duration_ms:I, icon, radius:R, target_mode, cast_anim, animation_id, buff_key, crit_bonus:R, icon_url, required_level:I, formula, state_id, damage_base:R, scaling_stat, effect_chance:R, aoe_radius:I, effect_duration_ms:I) | Idx:UQ:uq_skills_hero_slot,idx_skills_hero_slot
- **`status_effects`** (id*, name!, type!, icon, duration_ms!:I, tick_ms!:I, dot_damage!:R, hot_heal!:R, defense_flat!:R, defense_mult!:R, attack_mult!:R, speed_mult!:R, shield_reflect!:R, blocks_action!:I, stackable!:I, description, updated_at:DT)
- **`users`** (id*, username!, password_hash!, email, is_admin:I, is_banned:I, created_at:DT, last_login:DT, email_verified:I, reset_token, token_version!:I, reset_token_expires_at:DT) | Idx:UQ:idx_users_username_nocase
- **`world_bosses`** (id*, monster_id!, map_id!, x!:R, y!:R, interval_min:I, duration_min:I, announce_text, reward_gold:I, reward_item_id, enabled:I, last_spawn_at:DT, fixed_time_brt)
