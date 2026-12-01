# WITCHER MMO 2D — CONTRATO TÉCNICO v2 (fonte única da verdade)

Todos os agentes DEVEM seguir este contrato. Se algo não estiver aqui, decida de forma
compatível e documente no fim do seu arquivo de relatório. NÃO mude nomes de eventos/campos.

Stack: Node 20 ESM (`"type":"module"`), Express 4, Socket.io 4, @libsql/client (Turso), Phaser 3.87 (local em `/js/lib/phaser.min.js`).
PROIBIDO: Supabase, Render, scripts inline em HTML (`<script>` com código) e atributos `onclick=""` (CSP bloqueia). Todo JS em arquivos `.js`.
Idioma de toda UI: português do Brasil.

---------------------------------------------------------------------------------------------------
## 1. Padrão fixo de spritesheets (estilo RPG Maker XP)

### 1.1 Personagens / NPCs / monstros normais
- Grade 4 colunas × 4 linhas. Frame padrão 32×48 (folha 128×192).
- Linha 0 = baixo, 1 = esquerda, 2 = direita, 3 = cima. Colunas 0..3 = ciclo de caminhada. Parado = coluna 0.
- Origem de desenho: (0.5, 0.85) — pés do personagem.
- Animação de andar: 6 fps base (escala com velocidade), parado = frame 0 da direção.

### 1.2 Chefes / monstros grandes
- MESMO layout 4×4, porém frame livre (`frame_w`,`frame_h`, ex. 64×64, 96×96).
- Campos do monstro: `frame_w` (default 32), `frame_h` (default 48), `scale` (default 1; chefe default 2), `is_boss` (0/1).
- Cliente: chefe ganha nome dourado, barra de vida maior, sombra maior e aura.

### 1.3 Animações de habilidade (estilo RPG Maker "Animations")
- Folha em grade, células `cell_w`×`cell_h` (padrão 96×96), `columns` (padrão 5), `frame_count`, `fps` (padrão 15).
- Lidas da esquerda→direita, cima→baixo.
- `blend`: "normal" | "add". `scale` (1). `anchor`: "target" | "caster" | "ground" | "projectile".
- `sheet_url`: caminho estático (`/assets/animations/slash.png`) ou `/assets/db/<assetId>`.
- `procedural` (fallback se `sheet_url` vazio): "slash" | "heavy_slash" | "burst" | "fire" | "lightning" | "heal" | "wave" | "shield" | "arrow" | "bolt" | "whirl" | "vines" | "song" | "ice" | "blink" | "hit". `tint` "#rrggbb".
- IDs padrão semeados (o seed e o gerador de folhas usam estes nomes):
  `anim_slash, anim_heavy_slash, anim_hit, anim_fire, anim_lightning, anim_heal, anim_aard, anim_quen, anim_yrden, anim_axii, anim_arrow, anim_blink, anim_whirl, anim_vines, anim_song, anim_ice, anim_meditate, anim_arcane`
  arquivos estáticos: `/assets/animations/<nome sem "anim_">.png` (ex.: `/assets/animations/slash.png`).

### 1.4 Tilesets
- Tile 32×32, imagem com 8 colunas (largura 256). Índice = linha*8 + coluna. `-1` = vazio.
- Tileset padrão: `/assets/tilesets/witcher_base.png` (256×512, 16 linhas) + `/assets/tilesets/witcher_base.json`:
  `{ "id":"witcher_base","image":"/assets/tilesets/witcher_base.png","tileSize":32,"columns":8,"count":128,"names":{ "0":"Grama", ...},"passability":[0|1 ... 128 itens, 1 = bloqueado],"overhead":[índices desenhados acima do jogador] }`
- Layout FIXO dos índices (o gerador e o seed dependem disso):
  - Linha 0: 0 grama, 1 grama 2, 2 grama com flores, 3 grama alta, 4 terra, 5 terra 2, 6 estrada de pedra, 7 estrada de pedra 2
  - Linha 1: 8 água funda (bloq), 9 água rasa, 10 areia, 11 lama, 12 piso de madeira, 13 piso de pedra, 14 paralelepípedo, 15 neve
  - Linha 2: 16 arbusto (bloq), 17 rocha (bloq), 18 toco (bloq), 19 cerca horizontal (bloq), 20 cerca vertical (bloq), 21 flores vermelhas, 22 flores amarelas, 23 cogumelos
  - Linha 3: 24 copa árvore sup-esq (overhead), 25 copa sup-dir (overhead), 26 pinheiro sup-esq (overhead), 27 pinheiro sup-dir (overhead), 28 muro de pedra (bloq), 29 parede de madeira (bloq), 30 telhado vermelho (bloq), 31 telhado de palha (bloq)
  - Linha 4: 32 tronco árvore inf-esq (bloq), 33 tronco inf-dir (bloq), 34 pinheiro inf-esq (bloq), 35 pinheiro inf-dir (bloq), 36 porta, 37 parede com janela (bloq), 38 poço (bloq), 39 barril (bloq)
  - Linha 5: 40 caixote (bloq), 41 carroça (bloq), 42 fogueira (bloq), 43 placa (bloq), 44 túmulo (bloq), 45 pilar em ruínas (bloq), 46 ponte horizontal, 47 ponte vertical
  - Linha 6: 48 balcão de leilão (bloq), 49 caixa de correio (bloq), 50 quadro de avisos (bloq), 51 tenda (bloq), 52 lanterna (bloq), 53 feno (bloq), 54 bigorna (bloq), 55 baú (bloq)
  - Linhas 7–15: variações livres (gerador pode preencher, passáveis por padrão).

---------------------------------------------------------------------------------------------------
## 2. Formato de mapa (JSON em `maps.draft_data` e `maps.published_data`)
```json
{
  "width": 64, "height": 50, "tileSize": 32, "tilesetId": "witcher_base",
  "layers": { "ground": [..w*h ints..], "decor": [..], "over": [..] },
  "collision": [..w*h 0/1..],            // bloqueio manual extra (OR com passability do tileset)
  "playerSpawn": { "x": 15, "y": 14 },   // em TILES
  "spawns": [ { "id":"sp_1","monsterId":"m_drowner","x":10,"y":12,"radius":3,"count":3,"respawnSec":20 } ],
  "events": [ {
     "id":"ev_1","name":"Leiloeiro","x":20,"y":10,          // TILES
     "graphic": { "sprite": "canoleta", "frame": 0 } | null, // sprite padrão 4x4 opcional
     "trigger": "click" | "touch",
     "once": false,
     "commands": [ { "type":"show_text","speaker":"Leiloeiro","text":"..." }, { "type":"open_market" } ]
  } ],
  "ambient": "forest" | "night" | "snow" | "rain" | "none",
  "bgm": null
}
```
- Conversão tile→pixel no servidor e cliente: `px = tile*32 + 16`.
- Bloqueado se `collision[i]==1` OU tile de qualquer camada for `passability==1`.
- **Comandos de evento (DSL segura, sem eval)**: `show_text{speaker,text}`, `open_market`, `open_mail`, `teleport{mapId,x,y}`,
  `give_item{itemId,qty}`, `give_gold{amount}`, `heal_full`, `play_animation{animationId}`, `notice{text}`,
  `set_flag{flag}`, `if_flag{flag, then:[commands], else:[commands]}`, `wait{ms}` (máx 5000).
  Recompensas (`give_*`) só executam 1×/personagem quando `once:true` (flag `ev_<mapId>_<eventId>`).
- Servidor valida distância: jogador a ≤ 1.6 tiles (≈52px do centro) do tile do evento para `click`; `touch` dispara ao pisar.

---------------------------------------------------------------------------------------------------
## 3. Banco (Turso) — tabelas novas / colunas novas (dono: backend)
Migração idempotente em `database/migrate.js` (CREATE IF NOT EXISTS + ALTER ADD COLUMN protegido). `npm run db:migrate`. `npm run db:init` = migrate + seed (seed idempotente, `INSERT OR IGNORE` para não apagar edições do admin; `--reset` força).
- `hero_classes` + `portrait_url`, `sprite_url`, `hp_per_level`, `energy_per_level`, `attack_per_level`, `defense_per_level`
- `skills` (8 por herói) + `slot` INT 1..8, `hotkey` TEXT, `icon_url`, `animation_id`, `cast_anim` ("lunge"|"cast"|"shoot"|"spin"|"none"), `radius`, `crit_bonus`, `target_mode` ("self"|"nearest"|"point"|"area_self"), `buff_key`
- `monsters` + `behavior` ("passive" default | "aggressive"), `frame_w`, `frame_h`, `scale`, `is_boss`, `icon_url`, `respawn_sec`, `level`
- `items` + `rarity` ("comum"|"incomum"|"raro"|"épico"|"lendário"), `equip_slot` (null|"weapon"|"armor"|"amulet"|"ring"), `use_effect` JSON (`{"heal":180}` / `{"energy":100}` / `{"buff":"thunderbolt","ms":30000,"attack":15}`), `max_stack`, `tradeable` 0/1, `icon_url`
- `characters` + `gold` INT default 50, `flags` JSON default '{}'
- `inventory` + `equipped` INT 0/1
- `maps` + `draft_data` TEXT, `published_data` TEXT, `version` INT, `updated_at`, `is_test_only` 0/1
- novas: `map_versions(id,map_id,version,data,created_by,created_at)`, `animations(...§1.3)`, `assets(id,name,category,mime,data BLOB/base64 TEXT,size,width,height,created_at)`,
  `tilesets(id,name,image_url,columns,tile_size,passability JSON,overhead JSON,names JSON)`, `world_bosses(id,monster_id,map_id,x,y,interval_min,duration_min,announce_text,reward_gold,reward_item_id,enabled,last_spawn_at)`,
  `game_events(id,name,type:"exp_rate"|"drop_rate"|"gold_rate"|"notice",multiplier,starts_at,ends_at,message,enabled)`,
  `patch_notes(id,version,title,body,published,created_at)`, `friends(id,character_id,friend_id,status:"pending"|"accepted",created_at)`,
  `mail(id,to_character_id,from_name,subject,body,gold,items JSON [{itemId,qty}],read,claimed,created_at,expires_at)`,
  `market_listings(id,seller_character_id,seller_name,item_id,qty,min_price,buyout_price,current_bid,bidder_character_id,duration_h,created_at,ends_at,status:"active"|"sold"|"expired"|"cancelled")`,
  `audit_transactions(id,character_id,user_id,type,gold_delta,item_id,qty_delta,balance_after,ref,ip,created_at)`,
  `admin_audit_log(id,admin_user_id,action,target,details,ip,created_at)`, `game_settings(key PRIMARY KEY,value JSON)`.
- `game_settings` chaves: `move_speed_scale`(0.62), `exp_rate`(1), `drop_rate`(1), `gold_rate`(1), `market_tax`(0.05), `auction_durations`([4,8,12,24]),
  `max_level`(50), `start_map`("pomar_branco"), `maintenance`(false), `motd`, `loading_tips`([..]), `loading_background`(url), `login_background`(url), `default_hotkeys`(["1".."8"]), `quest_tracker` (JSON exibido no painel de missões).
- Tipos de `audit_transactions.type`: `loot, monster_gold, market_list, market_bid_escrow, market_bid_refund, market_sale, market_buy, market_return, mail_claim, item_use, event_reward, admin_grant, equip, party_share`.

---------------------------------------------------------------------------------------------------
## 4. HTTP

### 4.1 Público
- `GET /api/game/bootstrap` → `{ ok, data: { settings:{move_speed_scale,loading_tips,loading_background,login_background,motd,auction_durations,quest_tracker}, heroes:[{id,name,title,archetype,description,hp,energy,attack,defense,speed,portrait_url,sprite_url}], skills:{ [heroId]: [ {id,slot,hotkey,name,description,icon_url,animation_id,cast_anim,energy_cost,cooldown_ms,range,radius,effect_type,target_mode} x8 ] }, animations:[...§1.3], items:[{id,name,type,rarity,icon_url,description,equip_slot,max_stack,tradeable,value}], tilesets:[...], monsters:[{id,name,sprite,frame_w,frame_h,scale,is_boss}], patchNotes:[{version,title,body,created_at}] (5 últimas publicadas) } }`
- `GET /api/game/map/:id` → `{ ok, data:{ id,name,version, ...JSON publicado } }` (para clientes; rascunho NUNCA público).
- `GET /assets/db/:id` → imagem do banco (Content-Type correto, `Cache-Control: public,max-age=86400`).
- `GET /api/health`, `GET /api/status` (já existem).

### 4.2 Admin (prefixo `/api/admin`) — segurança máxima
- Login: `POST /api/admin/auth/login {username,password,totp?}` → só `users.is_admin=1`; bcrypt; bloqueio 5 falhas/15min por IP+usuário; TOTP obrigatório se `ADMIN_TOTP_SECRET` definido; `ADMIN_IP_ALLOWLIST` (CSV) opcional.
  Sucesso → cookie `wmmo_admin` httpOnly, SameSite=Strict, Secure em produção, JWT (segredo `ADMIN_JWT_SECRET` separado) 2h; resposta `{ok:true,data:{username,csrfToken}}`.
- `GET /api/admin/auth/me` → `{ok,data:{username,csrfToken}}` ou 401. `POST /api/admin/auth/logout`.
- TODA requisição mutável (POST/PUT/PATCH/DELETE) exige header `X-CSRF-Token` = csrfToken. Todas as ações gravam `admin_audit_log`.
- Em produção, login admin recusado se a senha for a padrão `witcher123`.
- Formato: sucesso `{ok:true,data}`; erro `{ok:false,error:"mensagem"}` com status 4xx/5xx.
- CRUD genérico `GET /api/admin/<res>`, `GET /api/admin/<res>/:id`, `POST /api/admin/<res>`, `PUT /api/admin/<res>/:id`, `DELETE /api/admin/<res>/:id` para:
  `heroes` (sem POST/DELETE — 9 fixos), `skills` (filtro `?hero=`), `items`, `monsters` (inclui `loot:[{item_id,drop_chance_percent,min_quantity,max_quantity}]` no GET/:id e PUT), `loot`, `animations`, `tilesets`, `maps`, `world_bosses`, `game_events`, `patch_notes`, `assets` (POST `{name,category,mime,dataBase64}`; categorias `icon|portrait|character|boss|tileset|animation|background|ui`; PNG/JPEG/WEBP/GIF por magic bytes; máx 3 MB; GET lista sem binário; resposta inclui `url:"/assets/db/<id>"`).
- Mapas: `PUT /api/admin/maps/:id` salva **rascunho** (`{name, draft_data}`); `POST /api/admin/maps/:id/publish` (copia rascunho→publicado, versão+1, grava `map_versions`, recarrega no servidor ao vivo); `GET /api/admin/maps/:id/versions`; `POST /api/admin/maps/:id/rollback {version}` (vira rascunho); `POST /api/admin/maps/:id/test-token` → `{ok,data:{url:"/?testMap=<id>&tt=<token 10min>"}}`.
- Configurações: `GET/PUT /api/admin/settings` (objeto chave→valor).
- Jogadores: `GET /api/admin/players?q=`, `GET /api/admin/players/:characterId` (personagem+inventário+ouro+flags), `POST /api/admin/players/:characterId/ban|unban|kick|reset-position`, `POST /api/admin/players/:characterId/grant {gold?,itemId?,qty?}` (via correio).
- Correio: `POST /api/admin/mail {to:"all"|characterId, subject, body, gold, items:[{itemId,qty}]}`.
- Mercado: `GET /api/admin/market`, `POST /api/admin/market/:id/cancel` (devolve item por correio, reembolsa lance).
- Auditoria: `GET /api/admin/audit/transactions?characterId=&type=&limit=&before=`, `GET /api/admin/audit/anomalies` (ouro/h, loot/h, violações), `GET /api/admin/audit/economy` (ouro em circulação, criado/destruído 24h/7d), `GET /api/admin/security-logs`, `GET /api/admin/admin-log`.
- Servidor: `GET /api/admin/server` (online, mapas, monstros, uptime, memória), `POST /api/admin/server/broadcast {text}`, `POST /api/admin/server/reload` (recarrega todos os caches do banco), `POST /api/admin/server/maintenance {enabled}`.
- Página `GET /admin` serve `public/admin.html` (login dentro da página). Headers: CSP (`script-src 'self'`; `style-src 'self' 'unsafe-inline' https://fonts.googleapis.com`; `font-src 'self' https://fonts.gstatic.com`; `img-src 'self' data: blob:`; `connect-src 'self' ws: wss:`), X-Frame-Options DENY, nosniff, Referrer-Policy.

---------------------------------------------------------------------------------------------------
## 5. Socket.io (nomes EXATOS)

### Autenticação
- C→S `auth_login {username,password}` → S→C `auth_success {token,userId,username,isAdmin}` | `auth_error "msg"`
- C→S `auth_register {username,password}` → `register_success "msg"` | `auth_error`
- C→S `get_heroes` → `heroes_list [...]` (mesmo formato de bootstrap.heroes)
- C→S `join_game {heroId, testMapId?, testToken?}` — servidor exige socket autenticado (login no mesmo socket ou `socket.handshake.auth.token`). NUNCA confiar em `userId` do cliente.
  → S→C `join_success { player:<self snapshot>, skills:[8 skills], inventory:[...], map:{id,name,version,...json}, isTestMode }` | `join_error "msg"`

### Mundo
- S→C `world_update { t, players:[{id,name,heroId,sprite,x,y,facing,isMoving,hp,maxHp,level,partyId,isMeditating}], monsters:[{instanceId,templateId,name,sprite,frameW,frameH,scale,isBoss,x,y,facing,isMoving,hp,maxHp,state,level}] }` (10 Hz, por sala de mapa).
- S→C `self_stats { hp,maxHp,energy,maxEnergy,level,exp,expToNext,gold,attack,defense,speed,buffs:[{key,name,icon_url,remainingMs}],cooldowns:{ "1":ms,..."8":ms } }` (5 Hz, só ao dono). `speed` = px/s EFETIVO já com `move_speed_scale`.
- C→S `player_move_input {x,y}` (≤ 20/s). Servidor valida velocidade e COLISÃO de tiles. S→C `correct_position {x,y}`.
- S→C `map_change { map:{...}, x, y }` (teleporte/publicação ao vivo) — cliente mostra tela de carregamento.
- S→C `player_left {id}`.

### Combate
- C→S `player_cast_skill { slot: 1..8, targetData:{x,y,targetId?} }`
- S→C (sala) `skill_executed { playerId, slot, skillId, animationId, castAnim, x, y, targetX, targetY, events:[{type:"combat_hit",targetId,damage,isCrit,isDead,x,y}|{type:"heal",playerId,amount}|{type:"buff_applied",playerId,buffKey}|{type:"crowd_control",targetId,effect,duration}] }`
- S→C `skill_cast_failed { slot, reason }`
- S→C (sala) `combat_event { type:"monster_attack", monsterId, targetPlayerId, damage, absorbed }`
- S→C `player_died {killer,message}`, `player_respawned <self snapshot>`

### Chat (abas do cliente: Geral | Grupo | Guilda | Eventos | Loot & EXP)
- C→S `send_chat { text, channel:"general"|"party"|"whisper", to? }` (texto ≤120, servidor sanitiza; CLIENTE SEMPRE RENDERIZA COM textContent).
- S→C `chat_broadcast { channel:"general"|"party"|"whisper", sender, senderId, heroId, heroTitle, text, ts }`
- S→C `system_event { category:"event"|"notice"|"system"|"boss", text, ts }` → aba Eventos.
- S→C `loot_collected { item:{itemId,name,icon_url,rarity,quantity} }`, `gold_gained {amount}`, `exp_gained {amount,level,leveledUp}` → aba Loot & EXP.

### Inventário / equipamento
- C→S `get_inventory` → S→C `inventory_data { items:[{id,item_id,slot_index,quantity,equipped,name,type,rarity,icon_url,description,equip_slot,value,tradeable}], gold }`
- C→S `use_item {inventoryId}`, `equip_item {inventoryId}`, `unequip_item {inventoryId}`, `drop_item {inventoryId}` → `inventory_data` + `self_stats`; erro em `system_event{category:"system"}`.

### Social
- C→S `player_inspect {characterId}` → `player_profile {id,name,heroId,heroName,level,portrait_url,isFriend,friendPending,inParty,partyId}`
- C→S `friends_list` → `friends_data [{characterId,name,heroId,level,online,status:"accepted"|"pending_in"|"pending_out",requestId}]`
- C→S `friend_request {characterId}` / `friend_respond {requestId,accept}` / `friend_remove {characterId}` → `friends_data` (para ambos) + `system_event`.
- C→S `party_invite {characterId}` → alvo recebe `party_invite_received {partyId,fromId,fromName}`; C→S `party_respond {partyId,accept}`, `party_leave`, `party_kick {characterId}`
- S→C `party_update { partyId, leaderId, members:[{id,name,heroId,level,hp,maxHp,energy,maxEnergy,online}] } | null` (em mudanças + 2 Hz enquanto em grupo). Máx 5 membros. EXP dividida com membros a ≤ 600px.

### Correio
- C→S `mail_list` → `mail_data [{id,from_name,subject,body,gold,items:[{itemId,name,icon_url,qty}],read,claimed,created_at,expires_at}]`
- C→S `mail_read {mailId}`, `mail_claim {mailId}`, `mail_delete {mailId}` (só se resgatado ou sem anexos) → `mail_data` (+ `inventory_data`).
- C→S `mail_send {toName, subject, body}` (jogador→jogador SÓ TEXTO, anti-RMT, 1/10s).
- S→C `mail_new {unread}` (badge).

### Mercado (leilão)
- C→S `market_browse {q?, type?, page?}` → `market_data {listings:[{id,seller_name,item_id,name,icon_url,rarity,qty,min_price,buyout_price,current_bid,is_my_bid,ends_at}], myListings:[...], canTrade:boolean}` (navegar: em qualquer lugar).
- Ações exigem `canTrade` (jogador acionou um evento `open_market` há ≤ 5 min e está a ≤ 6 tiles dele): `market_list_item {inventoryId, qty, minPrice, buyoutPrice?, durationHours:4|8|12|24}`, `market_bid {listingId, amount}` (≥ max(min_price, current_bid*1.05)), `market_buyout {listingId}`, `market_cancel {listingId}` (só sem lances).
- S→C `market_result {ok, message}` + `market_data` atualizado. Ouro do lance fica em custódia; lance superado → reembolso por correio. Fim do leilão (job 30s): vencedor recebe item por correio; vendedor recebe ouro − taxa por correio; sem lances → item volta por correio.

### Eventos de mapa
- C→S `tile_interact {tileX, tileY}` (clique em tile/NPC).
- S→C `event_actions { eventId, actions:[ {type:"show_text",speaker,text} | {type:"open_market"} | {type:"open_mail"} | {type:"play_animation",animationId,x,y} | {type:"notice",text} ] }`

---------------------------------------------------------------------------------------------------
## 6. Ponte cliente (window) — contratos entre `GameScene` (Phaser) e `UIManager` (DOM)
- `window.WitcherLoading.show({title, subtitle})`, `.progress(0..100)`, `.setText(title, subtitle)`, `.hide()` — implementado pela UI (`public/js/ui/LoadingScreen.js`), usado por todos.
- Eventos `window.dispatchEvent(new CustomEvent(nome,{detail}))`:
  - Phaser→UI: `local_player_update` (snapshot do jogador local vindo de world_update), `world_entities_update {players,monsters}`, `player_clicked {id,name,screenX,screenY}` (clique em outro jogador → menu de contexto), `scene_ready`, `map_loaded {map}`.
  - UI→Phaser: `cast_skill_intent {slot}`, `mobile_joystick_move {normX,normY}`, `ui_focus {active:boolean}` (quando input/modal ativo, Phaser ignora teclado).
- Atalhos reservados (não podem ser hotkey de skill): W A S D, setas, Enter, Escape, Tab, I, C, K, J, M, L (amigos), P (grupo), N (correio), B (mercado), O (configurações), Espaço.
- Hotkeys de skill padrão: "1".."8" (configuráveis por skill no admin; cliente lê `skill.hotkey`).

## 7. Velocidade / sensação
- Velocidade efetiva = `hero.speed * move_speed_scale(0.62) * buffs` → ~70–100 px/s. Câmera zoom 2 (desktop) / 1.6 (mobile).
- Monstros: patrulha a 25% da velocidade com pausas de 2–6 s; perseguição a 75%.
- Monstros "passive" NUNCA iniciam combate: só ao receber dano. Se o alvo sair do leash (aggro_radius*2.5 do ninho) ou morrer → voltam e regeneram.
- Respawn: ponto ALEATÓRIO dentro do raio do spawn, nunca igual ao anterior (≥ 1 tile de diferença), nunca em tile bloqueado; tempo `respawnSec ± 20%`.
- Cliente interpola entidades remotas com buffer de 120 ms (sem "teleporte" nem tremedeira).

---------------------------------------------------------------------------------------------------
## 8. Ícones padrão (arquivos estáticos PNG 64×64 pixel art em `/assets/icons/<nome>.png`)
Produzidos pelo coordenador (arte gerada + redução nearest-neighbor). Até existirem, a UI deve ter fallback visual (moldura vazia com inicial), NUNCA emoji.
- Menu/sistemas: `menu_character, menu_inventory, menu_skills, menu_quests, menu_map, menu_friends, menu_party, menu_mail, menu_market, menu_settings, menu_guild, menu_achievements`
- Habilidades: `sk_sword, sk_heavy_slash, sk_aard, sk_igni, sk_quen, sk_yrden, sk_axii, sk_meditate, sk_fireball, sk_meteor, sk_heal, sk_lightning, sk_ravens, sk_portal, sk_arcane, sk_vines, sk_illusion, sk_lute, sk_satire, sk_crossbow, sk_bolt_rain, sk_ice_bomb, sk_potion, sk_taunt, sk_axe, sk_war_cry, sk_luck, sk_whirl, sk_blink, sk_time, sk_dimension, sk_dagger`
- Itens: `it_gold, it_potion_red, it_potion_blue, it_oil, it_brain, it_blood, it_pelt, it_silver_sword, it_steel_sword, it_armor, it_amulet, it_ring`
- Buffs: usam os ícones de habilidade correspondentes.
- `icon_url` no banco = `/assets/icons/<nome>.png` ou `/assets/db/<assetId>` (upload do admin).
