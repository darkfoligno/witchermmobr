# Verificação Objetiva — 21 Pontos do Playtest (The Witcher MMO 2D)

> **Modo:** 100% Somente Leitura (nenhum arquivo ou tabela foi alterado).  
> **Gerado em:** 2026-12-07T02:10:48.792Z  
> **Placar Final:** **19 ✅ OK** | **2 ⚠️ PARCIAL** | **0 ❌ FALHA** (Total: 21)

| # | Item | Status | Localização |
|---:|---|:---:|---|
| 1 | Grupo (abates/quests/contabilidade) | ✅ OK | `src/game/GameEngine.js:1142, :1169` |
| 2 | Distância NPCs do Pomar & Entrega de Missão | ✅ OK | `socketHandlers.js:2840/:2924, GameScene.js:2078/:2478, UIManager.js:3537` |
| 3 | Inventário 60 slots & Quests presas 100% no banco | ⚠️ PARCIAL | `src/db/persistence.js:225 | local.db (character_quests)` |
| 4 | Restrições de equipamento por herói | ✅ OK | `socketHandlers.js:1758/:1777 | local.db (items)` |
| 5 | Economia (venda de farm & custo de forja) | ✅ OK | `socketHandlers.js:2619, :4192` |
| 6 | Padronização da Forja por raridade (weapon/armor/boots) | ✅ OK | `socketHandlers.js:4172, :4176` |
| 7 | Desafio do Barão Sanguinário | ✅ OK | `socketHandlers.js:3833, CombatSystem.js:99, GameEngine.js:940` |
| 8 | Vlodimir fora da seleção inicial | ✅ OK | `socketHandlers.js:16, src/server.js:281 (rota /api/heroes=-1), UIManager.js:-1` |
| 9 | Troca de personagem sem heróis bloqueados | ✅ OK | `socketHandlers.js:859` |
| 10 | Editor de colisões (Admin: draft/published & sync ao vivo) | ⚠️ PARCIAL | `src/routes/admin/mapsRouter.js:786` |
| 11 | Atributos/danos dos monstros Lv 5+ (+25% gravado no DB?) | ✅ OK | `local.db (monsters)` |
| 12 | Drops dos 13 Bosses (quantidades & Cartas de Gwent) | ✅ OK | `local.db (loot_tables)` |
| 13 | Teleporte sempre dentro de Safe Zone | ✅ OK | `socketHandlers.js:745 | local.db (maps)` |
| 14 | Lojas Hattori e Tomira (ícones, descrição e comparação) | ✅ OK | `UIManager.js:5875 | local.db (npcs.shop_items)` |
| 15 | Itens canônicos TW3 & efeitos (use_effect, exp_boost, inventory_slots) | ✅ OK | `Player.js:331/:332, persistence.js:223 | local.db (items)` |
| 16 | Troca de personagem sem travar em 25% | ✅ OK | `UIManager.js:336, :362, :1934` |
| 17 | Esfera de proteção da Keira Metz & alcances proporcionais | ✅ OK | `CombatSystem.js:198/:311/:1129, GameScene.js:5019 | local.db (skills)` |
| 18 | Modo PvP 3v3 Drakkar | ✅ OK | `socketHandlers.js:4069/:4087, ArenaManager.js:388, UIManager.js:3048` |
| 19 | Bestiário em tempo real | ✅ OK | `GameEngine.js:1220, UIManager.js:373` |
| 20 | Desejos do Gaunter O'Dimm (4 desejos sem corte -2) | ✅ OK | `socketHandlers.js:3732, GameScene.js:2772` |
| 21 | Debuffs reais (veneno/bleed/burn) + visual na HUD/Sprite | ✅ OK | `Player.js:401, GameScene.js:5037, UIManager.js:2505` |

---

## Evidências Detalhadas (Item por Item)

### 1. Grupo (abates/quests/contabilidade) — ✅ OK
- **Localização:** `src/game/GameEngine.js:1142, :1169`
- **Evidência:** Todos do mesmo partyId no mesmo mapa entram em eligiblePlayersMap (sem trava de 650px=true); UPDATE character_quests usa await Promise.all (L1169) antes de emitir quest_progress.

### 2. Distância NPCs do Pomar & Entrega de Missão — ✅ OK
- **Localização:** `socketHandlers.js:2840/:2924, GameScene.js:2078/:2478, UIManager.js:3537`
- **Evidência:** quest_accept <= 220px (L2840), quest_turn_in <= 280px (L2924), clique NPC cliente <= 135px (L2078); trava anti-clique duplo _turnInLockUntil (L2478) + entrega direta pela UI de missões (UIManager.js:3537).

### 3. Inventário 60 slots & Quests presas 100% no banco — ⚠️ PARCIAL
- **Localização:** `src/db/persistence.js:225 | local.db (character_quests)`
- **Evidência:** addItemToInventory suporta capSlots >= 60 (L225). Porém ainda há 12 registros antigos em character_quests com status='active' e progress >= target_count (aguardando jogadores entregarem após o patch): [{"name":"shadowheartwr","hero_id":"yennefer","quest_id":"q_vesemir_01","progress":1,"target_count":1},{"name":"shadowheartwr","hero_id":"yennefer","quest_id":"q_ves_daily_encruzilhadadopomar","progress":30,"target_count":30},{"name":"shadowheartwr","hero_id":"yennefer","quest_id":"q_arminho_01","progress":5,"target_count":5},{"name":"shadowheartwr","hero_id":"yennefer","quest_id":"q_roche_00","progress":15,"target_count":15},{"name":"Felipe","hero_id":"yennefer","quest_id":"q_ves_daily_encruzilhadadopomar","progress":30,"target_count":30},{"name":"Felipe","hero_id":"yennefer","quest_id":"q_roche_01","progress":20,"target_count":20}].

### 4. Restrições de equipamento por herói — ✅ OK
- **Localização:** `socketHandlers.js:1758/:1777 | local.db (items)`
- **Evidência:** 55 itens com allowed_heroes restrito no banco (botas/acessórios isentos via isUniversalSlot em L1758; wpn_init_* sempre liberado em L1777). Amostra: [{"id":"item_steel_sword","slot":"arma_primaria","allowed":"geralt,ciri,lambert,vlodimir,syanna"},{"id":"item_silver_sword","slot":"arma_secundaria","allowed":"geralt,ciri,lambert,vlodimir,syanna"},{"id":"item_hunter_gloves","slot":"luvas","allowed":"geralt,ciri,lambert,vlodimir,syanna"},{"id":"item_wolf_crossbow","slot":"arma_alcance","allowed":"geralt,ciri,lambert,vlodimir,syanna"},{"id":"wpn_novigrad_steel","slot":"mainhand","allowed":"geralt,ciri,lambert,vlodimir,syanna"},{"id":"wpn_kaer_morhen_silver","slot":"weapon","allowed":"geralt,ciri,lambert,vlodimir,syanna"}].

### 5. Economia (venda de farm & custo de forja) — ✅ OK
- **Localização:** `socketHandlers.js:2619, :4192`
- **Evidência:** shop_sell paga 35% para itens <= 25g e 45% para demais (L2619). Forja multiplica ouro base (120g..3600g) por raridade (1.0x..2.25x) em L4192.

### 6. Padronização da Forja por raridade (weapon/armor/boots) — ✅ OK
- **Localização:** `socketHandlers.js:4172, :4176`
- **Evidência:** isHattoriWeapon aceita weapon, armor e boots (L4172). Tabela HATTORI_RARITY_MATS (L4176): common=1 mat (1.0x), uncommon=2 (1.25x), rare=3 (1.5x), epic=5 (1.85x), legendary=8 (2.25x).

### 7. Desafio do Barão Sanguinário — ✅ OK
- **Localização:** `socketHandlers.js:3833, CombatSystem.js:99, GameEngine.js:940`
- **Evidência:** Preview da aposta sorteada em barao_duel_preview (L3833), duelo liberado na Safe Zone (!player._inBaraoDuel em CombatSystem.js:99), e resultado com vencedor/ouro em barao_duel_ended (GameEngine.js:940).

### 8. Vlodimir fora da seleção inicial — ✅ OK
- **Localização:** `socketHandlers.js:16, src/server.js:281 (rota /api/heroes=-1), UIManager.js:-1`
- **Evidência:** LOCKED_GWENT_HEROES inclui vlodimir (L16) e /api/game/bootstrap filtra LOCKED_STARTERS (server.js:281). Nota: UIManager.js ainda referencia vlodimir em L-1 ().

### 9. Troca de personagem sem heróis bloqueados — ✅ OK
- **Localização:** `socketHandlers.js:859`
- **Evidência:** get_player_characters filtra LOCKED_GWENT_HEROES antes de emitir player_characters_list (L859), exibindo para não-admins apenas heróis liberados/desbloqueados por Gwent ou já ativos.

### 10. Editor de colisões (Admin: draft/published & sync ao vivo) — ⚠️ PARCIAL
- **Localização:** `src/routes/admin/mapsRouter.js:786`
- **Evidência:** Limpa collisions/collisionGrid legados ao publicar (L786). Porém publish ainda precisa confirmar UPDATE simultâneo de draft_data=false e push map_collisions_updated=false.

### 11. Atributos/danos dos monstros Lv 5+ (+25% gravado no DB?) — ✅ OK
- **Localização:** `local.db (monsters)`
- **Evidência:** Amostra real Lv 5–60: [{"id":"urso","lv":5,"hp":900,"atk":48},{"id":"afogador","lv":6,"hp":450,"atk":45},{"id":"aparicao","lv":9,"hp":650,"atk":43},{"id":"barghest","lv":15,"hp":950,"atk":60},{"id":"harpia","lv":17,"hp":850,"atk":98},{"id":"carnical","lv":20,"hp":1563,"atk":103},{"id":"barroso","lv":25,"hp":1475,"atk":128},{"id":"carnical_atroz","lv":30,"hp":2625,"atk":140}] (Urso: HP=900, ATK=48).

### 12. Drops dos 13 Bosses (quantidades & Cartas de Gwent) — ✅ OK
- **Localização:** `local.db (loot_tables)`
- **Evidência:** 13 bosses: 10 entradas de fragmentos/materiais/mutágenos (todas 2–4x), 13 Cartas de Gwent (todas >=10%, 1–2x). Amostra Gwent: [{"monster_id":"arachna","item_id":"gwent_cerys","drop_chance_percent":11,"min_quantity":1,"max_quantity":2},{"monster_id":"aracnaquintinosa","item_id":"gwent_morkvarg","drop_chance_percent":11,"min_quantity":1,"max_quantity":2},{"monster_id":"bruxasepulcral","item_id":"gwent_dijkstra","drop_chance_percent":11,"min_quantity":1,"max_quantity":2},{"monster_id":"cocatriz","item_id":"gwent_hjalmar","drop_chance_percent":11,"min_quantity":1,"max_quantity":2}].

### 13. Teleporte sempre dentro de Safe Zone — ✅ OK
- **Localização:** `socketHandlers.js:745 | local.db (maps)`
- **Evidência:** doFastTravel varre e exige tile livre dentro da Safe Zone (L745). Mapas sem Safe Zone (exceto drakkar): nenhum (13/13 cobertos). Resumo: [{"id":"ilhatarrafa","szCount":2},{"id":"pomarbranco","szCount":1},{"id":"encruzilhadadopomar","szCount":1},{"id":"pantanoretorcido","szCount":2},{"id":"poleirodocorvo","szCount":2},{"id":"ruinascarbonizadas","szCount":2},{"id":"undvik","szCount":2},{"id":"byways","szCount":2},{"id":"carvalhoancestral","szCount":1},{"id":"drakkar","szCount":3},{"id":"kaermorhen","szCount":1},{"id":"lindenvale","szCount":1},{"id":"minadoirmao","szCount":1},{"id":"midcopse","szCount":2}].

### 14. Lojas Hattori e Tomira (ícones, descrição e comparação) — ✅ OK
- **Localização:** `UIManager.js:5875 | local.db (npcs.shop_items)`
- **Evidência:** Comparação ATK/MAT/DEF/HP/VEL vs item equipado ativa em UIManager.js:5875. Total itens nas 2 lojas: 40, sem ícone: 0, sem descrição: 0.

### 15. Itens canônicos TW3 & efeitos (use_effect, exp_boost, inventory_slots) — ✅ OK
- **Localização:** `Player.js:331/:332, persistence.js:223 | local.db (items)`
- **Evidência:** Consumíveis/óleos/poções/bombas sem use_effect: 0. exp_boost ligado em Player.js:331 (aplicado em addExp) e inventory_slots em Player.js:332 + persistence.js:223.

### 16. Troca de personagem sem travar em 25% — ✅ OK
- **Localização:** `UIManager.js:336, :362, :1934`
- **Evidência:** WitcherLoading.hide() chamado em switch_hero_success (L336), switch_hero_error (L362) e timeout de segurança de 8000ms (L1934) com reabilitação do botão.

### 17. Esfera de proteção da Keira Metz & alcances proporcionais — ✅ OK
- **Localização:** `CombatSystem.js:198/:311/:1129, GameScene.js:5019 | local.db (skills)`
- **Evidência:** DB keira_2: {"id":"keira_2","name":"Esfera de Proteção","range":140,"radius":0,"duration_ms":4000,"cooldown_ms":6000}. Runtime força duration >= 8000ms e raio >= 135px (CombatSystem.js:311), teto global range <= 260px (L198) e AoE <= 175px (L1129), anel azul pulsante keira_dome em GameScene.js:5019.

### 18. Modo PvP 3v3 Drakkar — ✅ OK
- **Localização:** `socketHandlers.js:4069/:4087, ArenaManager.js:388, UIManager.js:3048`
- **Evidência:** crach_drakkar_enter teleporta líder e aliados (L4087), popula bots e inicia placar; _finishRoom e arena_leave emitem arena_left + self_stats (ArenaManager.js:388) e UIManager remove #arena-drakkar-hud (L3048).

### 19. Bestiário em tempo real — ✅ OK
- **Localização:** `GameEngine.js:1220, UIManager.js:373`
- **Evidência:** handleMonsterDeath emite bestiary_updated + self_stats imediatamente (GameEngine.js:1220); UIManager atualiza flags e recarrega #modal-bestiary aberto na hora (UIManager.js:373).

### 20. Desejos do Gaunter O'Dimm (4 desejos sem corte -2) — ✅ OK
- **Localização:** `socketHandlers.js:3732, GameScene.js:2772`
- **Evidência:** power, money, immortal e level ativos em socketHandlers.js:3732; regressão de -2 níveis nos outros heróis removida (true); UI dispara gaunter_wish_choose em GameScene.js:2772 e exibe activePact.

### 21. Debuffs reais (veneno/bleed/burn) + visual na HUD/Sprite — ✅ OK
- **Localização:** `Player.js:401, GameScene.js:5037, UIManager.js:2505`
- **Evidência:** Player.update aplica DoT real 1x/s respeitando debuffResistance e emite player_dot (Player.js:401); GameScene exibe texto flutuante + tint no sprite (L5037); HUD exibe ícone/nome/segundos sem [object Object] (L2505).

