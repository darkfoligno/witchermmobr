# Análise Técnica — Feedback de 6 Horas de Playtest (The Witcher MMO 2D)

> **Modo:** 100% Somente Leitura (nenhum arquivo, mapa, sprite ou tabela do banco foi alterado).  
> **Gerado em:** 2026-12-07T01:31:51.137Z  
> **Base auditada:** `database/local.db` (23 heróis, 184 habilidades, 274 itens, 14 mapas, 15 NPCs, 40 missões) + código fonte servidor/cliente.

---

## 1. GRUPO, QUESTS, BESTIÁRIO, BARÃO & GAUNTER O'DIMM

### 1.1 Contagem de Abates, Quests e Bestiário em Grupo vs Solo
- **Elegibilidade de grupo** — `src/game/GameEngine.js:1118`:
  - Coleta `killerPlayer`, todos em `monster.damageContributors` no mesmo mapa e aliados do mesmo `partyId` dentro de **650px** com atividade recente (`lastActivityAt <= 45s` ou `lastCombatTime <= 20s`).
  - **Furo real #1 (alcance de 650px e morte do aliado):** Se um membro do grupo estiver a >650px (ex.: acabou de dar respawn no início do mapa enquanto o grupo finaliza o boss/monstro), ele **não entra** em `eligiblePlayersMap` e perde o crédito do abate/quest/bestiário.
- **Progresso de Quest (`character_quests`)** — `src/game/GameEngine.js:1177`:
  - Executa `UPDATE character_quests SET progress = MIN(target_count, progress + 1) ...` de forma assíncrona (`.then(...)`) sem `await` dentro de `handleMonsterDeath` para cada jogador elegível.
  - Em seguida emite `quest_progress` individualmente.
  - **Furo real #2 (Bestiário não sincronizado com tabela `bestiary`):** Em `src/game/GameEngine.js:1222`, o abate incrementa `p.flags[`kills_${monCode}`]` em memória (e só persiste no autosave/savePlayer), mas **não** atualiza a tabela relacional `bestiary` se algum painel ler dela; além disso, o cliente depende do payload de `self_stats` / evento dedicado para atualizar o modal em tempo real.
- **Distância estranha ao falar/entregar em NPCs do Pomar Branco:**
  - Cliente (`public/js/scenes/GameScene.js`) usa `dist > 135` no clique do NPC, enquanto o servidor valida `Math.hypot(currentPlayer.x - npc.x, currentPlayer.y - npc.y) > 360` em `quest_turn_in` (`src/network/socketHandlers.js:2853`) e `> 220` em `quest_accept` (`src/network/socketHandlers.js:2784`). Como o cliente interpola posição e `pomarbranco` usa `map_scale`, a dessincronização entre `npc.x/y` em pixels escalados e a posição autoritativa do servidor gerou rejeições de alcance.

### 1.2 Fluxo Completo de Completar / Entregar Missão (`quest_turn_in` e UI)
- **Servidor:** `src/network/socketHandlers.js:2853`
  - Valida `currentPlayer`, busca `character_quests` com `status = 'active'`, valida `npcId` normalizado, verifica `progress >= target_count` (ou item de entrega), executa `UPDATE character_quests SET status = 'completed'`, credita ouro/EXP/item, registra `audit_transactions` e emite `quest_completed`, `inventory_data` e `self_stats`.
- **Estado atual no banco (`character_quests` com 100% ainda `active`):** 12 registros encontrados:
```json
[
  {
    "name": "shadowheartwr",
    "hero_id": "yennefer",
    "quest_id": "q_vesemir_01",
    "status": "active",
    "progress": 1,
    "target_count": 1
  },
  {
    "name": "shadowheartwr",
    "hero_id": "yennefer",
    "quest_id": "q_ves_daily_encruzilhadadopomar",
    "status": "active",
    "progress": 30,
    "target_count": 30
  },
  {
    "name": "shadowheartwr",
    "hero_id": "yennefer",
    "quest_id": "q_arminho_01",
    "status": "active",
    "progress": 5,
    "target_count": 5
  },
  {
    "name": "shadowheartwr",
    "hero_id": "yennefer",
    "quest_id": "q_roche_00",
    "status": "active",
    "progress": 15,
    "target_count": 15
  },
  {
    "name": "Felipe",
    "hero_id": "yennefer",
    "quest_id": "q_ves_daily_encruzilhadadopomar",
    "status": "active",
    "progress": 30,
    "target_count": 30
  },
  {
    "name": "Felipe",
    "hero_id": "yennefer",
    "quest_id": "q_roche_01",
    "status": "active",
    "progress": 20,
    "target_count": 20
  },
  {
    "name": "shadowheartwr",
    "hero_id": "lambert",
    "quest_id": "q_arminho_02",
    "status": "active",
    "progress": 5,
    "target_count": 5
  },
  {
    "name": "Felipe",
    "hero_id": "yennefer",
    "quest_id": "q_vesemir_02",
    "status": "active",
    "progress": 1,
    "target_count": 1
  },
  {
    "name": "Heythan",
    "hero_id": "vlodimir",
    "quest_id": "q_roche_02",
    "status": "active",
    "progress": 25,
    "target_count": 25
  },
  {
    "name": "Heythan",
    "hero_id": "vlodimir",
    "quest_id": "q_arminho_02",
    "status": "active",
    "progress": 5,
    "target_count": 5
  },
  {
    "name": "Heythan",
    "hero_id": "vlodimir",
    "quest_id": "q_ves_daily_encruzilhadadopomar",
    "status": "active",
    "progress": 30,
    "target_count": 30
  },
  {
    "name": "EventualPoppy33",
    "hero_id": "ciri",
    "quest_id": "q_arminho_02",
    "status": "active",
    "progress": 5,
    "target_count": 5
  }
]
```
- **Furos reais no fluxo de entrega:**
  1. **Quadro de Avisos (`#modal-quests`) não entrega:** em `public/js/ui/UIManager.js`, o botão quando `canTurnIn` só mostra um toast ("Fale com o NPC") — não chama `quest_turn_in`.
  2. **Missões diárias (`roche_daily` / `ves_daily`):** `q_ves_daily_*` tem `npc_id = 'ves'`, e o jogador pode trocar de herói no meio do dia mantendo `character_quests` separado por `character_id`, mas `flags` de diária são por personagem.
  3. **Duplo clique / race na UI:** `GameScene.js` usa `this.socket.once("quest_completed", ...)` sem trava de botão em voo; se o jogador clicar 2x rápido, a segunda chamada cai em `"Esta missão não está ativa"` ou `"já foi concluída"`.
  4. **Inventário cheio na recompensa (`PersistenceManager.addItemToInventory`):** `src/db/persistence.js:223` percorre apenas slots `0..19` (20 slots!), enquanto a UI mostra `60` slots (`maxSlots = 60`). Se o jogador tiver 20 itens, o item de recompensa da quest **é silenciosamente descartado** (`{ success: false, reason: "Inventário cheio!" }`) sem erro nem devolução!

### 1.3 Desafio do Barão Sanguinário & Desejos do Gaunter O'Dimm
- **Barão Sanguinário (`barao_duel_start`):** `src/network/socketHandlers.js:3787` e `public/js/scenes/GameScene.js:2863`.
```js
3787:     socket.on("barao_duel_start", async () => {
3788:       if (!currentPlayer || currentPlayer.isDead) return;
3789:       const FEMALE_HEROES = new Set(["ciri", "yennefer", "triss", "keira", "filippa", "fringilla", "cerys", "syanna", "shani", "priscilla"]);
3790:       if (FEMALE_HEROES.has(String(currentPlayer.heroId || "").toLowerCase())) {
3791:         return socket.emit("barao_duel_result", {
3792:           ok: false,
3793:           text: "Escute aqui, moça: eu posso ser um bêbado e um bruto, mas tenho uma regra que nunca quebro — não bato em mulher!"
3794:         });
3795:       }
3796:       const today = getBrtResetKey();
3797:       const f = currentPlayer.flags || {};
3798:       if (f.barao_duel_date === today) {
3799:         return socket.emit("barao_duel_result", {
3800:           ok: false,
3801:           text: "Já nos enfrentamos hoje com este herói! Volte amanhã após 00:01 BRT para outra aposta."
3802:         });
3803:       }
3804:       const bet = 10 + Math.floor(Math.random() * 991); // 10 a 1000 coroas
3805:       const lvl = Math.max(1, Number(currentPlayer.level || 1));
3806:       const { Monster } = await import("../game/Monster.js");
3807:       const duelMonId = `barao_duel_${currentPlayer.id}`;
3808:       const tpl = {
3809:         id: "barao_duel",
3810:         code: "barao_duel",
3811:         name: `Barão Sanguinário (Nv.${lvl})`,
3812:         level: lvl,
3813:         max_hp: Math.round(currentPlayer.maxHp * 1.15),
3814:         attack_power: Math.max(18, Math.round((currentPlayer.atk || 25) * 0.95)),
3815:         defense: Math.max(8, Math.round((currentPlayer.def || 10) * 0.85)),
3816:         move_speed: 80,
3817:         aggro_radius: 260,
3818:         attack_range: 55,
3819:         attack_cooldown_ms: 1400,
3820:         exp_reward: 0,
3821:         sprite_key: "baraosangrento",
3822:         behavior: "aggressive",
3823:         scale: 0.3046
3824:       };
3825:       const mon = new Monster(duelMonId, "barao_duel", currentPlayer.x + 64, currentPlayer.y, currentPlayer.mapId, tpl, gameEngine.mapManager);
3826:       mon.ownerPlayerId = currentPlayer.id;
3827:       mon.targetPlayerId = currentPlayer.id;
3828:       mon.state = "CHASE";
3829:       gameEngine.monsters.set(duelMonId, mon);
3830: 
3831:       currentPlayer._inBaraoDuel = true;
3832:       currentPlayer._baraoBet = bet;
3833:       currentPlayer._baraoCheated = false;
3834:       currentPlayer.flags.barao_duel_date = today;
3835:       currentPlayer.markDirty?.("flags");
3836: 
3837:       socket.emit("barao_duel_result", {
3838:         ok: true,
3839:         bet,
3840:         text: `Ha! Aceito seu desafio valendo ${bet} Coroas! Só ataque básico e aço limpo — se usar magia ou skills de bruxo, não pago um centavo!`
3841:       });
3842:     });
3843: 
3844:     socket.on("barao_world_boss_check", async () => {
3845:       if (!currentPlayer) return;
3846:       try {
3847:         const wbRes = await db.execute("SELECT * FROM world_bosses WHERE enabled = 1 LIMIT 1");
3848:         if (wbRes.rows.length === 0) {
3849:           return socket.emit("barao_world_boss_result", {
```
  - **Furos reais no Barão:**
    1. **Clareza de regras/valor da aposta:** O diálogo não explica previamente quanto será apostado nem o valor exato do prêmio/perda antes de iniciar o duelo; o monstro `barao_duel` nasce instantaneamente a `x + 64` dentro do Pomar Branco (Safe Zone!), podendo confundir jogadores ou ser bloqueado por regras de Safe Zone se o jogador tentar atacar sem exceção de duelo.
    2. **Desconexão / morte:** Se o jogador relogar no meio do duelo, `setNpcLocalHidden("baraosangrento", true)` reseta no cliente mas `barao_duel_date` já foi gasto no dia.
- **Gaunter O'Dimm (`gaunter_wish_choose` e missões dinâmicas):** `src/network/socketHandlers.js:3684` (desejos), `src/network/socketHandlers.js:3415` (missões dinâmicas) e `public/js/scenes/GameScene.js:2718`.
```js
3684:     socket.on("gaunter_wish_choose", async ({ wish } = {}) => {
3685:       if (!currentPlayer) return;
3686:       return withPlayerLock(currentPlayer.id, async () => {
3687:         const today = getBrtResetKey();
3688:         const rs = await db.execute({ sql: "SELECT flags FROM characters WHERE user_id = ?", args: [currentPlayer.userId] });
3689:         const usedToday = (rs.rows || []).some((row) => {
3690:           try { return JSON.parse(row.flags || "{}").gaunter_wish_date === today; } catch { return false; }
3691:         });
3692:         if (usedToday) {
3693:           return socket.emit("gaunter_wish_result", {
3694:             ok: false,
3695:             text: "Apenas um pacto por dia nesta conta, mortal. Volte após 00:01 BRT se quiser assinar outra página do meu livro."
3696:           });
3697:         }
3698: 
3699:         currentPlayer.flags = currentPlayer.flags || {};
3700:         currentPlayer.flags.gaunter_wish_date = today;
3701:         currentPlayer.markDirty?.("flags");
3702:         await db.execute({ sql: "UPDATE characters SET flags = ? WHERE id = ?", args: [JSON.stringify(currentPlayer.flags), currentPlayer.id] });
3703: 
3704:         let text = "Desejo realizado...";
3705:         if (wish === "power") {
3706:           currentPlayer.hp = 1;
3707:           currentPlayer._gaunterNoHealUntil = Date.now() + 5 * 60 * 1000;
3708:           socket.emit("self_stats", currentPlayer.toSelfStats());
3709:           text = "Desejo realizado... Poder absoluto exige sacrifício! Sua vida caiu para 1 PV e nenhuma cura — poções ou druidas — tocará você pelos próximos 5 minutos!";
3710:         } else if (wish === "money") {
3711:           const expiresAt = Date.now() + 3 * 60 * 1000;
3712:           currentPlayer._gaunterFakeRichUntil = expiresAt;
3713:           socket.emit("self_stats", currentPlayer.toSelfStats());
3714:           setTimeout(() => {
3715:             if (currentPlayer && currentPlayer.socketId) {
3716:               currentPlayer._gaunterFakeRichUntil = 0;
3717:               gameEngine.io?.to(currentPlayer.socketId).emit("self_stats", currentPlayer.toSelfStats());
3718:               gameEngine.io?.to(currentPlayer.socketId).emit("system_event", { category: "system", text: "🪞 A ilusão de 99.999.999 Coroas de Gaunter O'Dimm se desfez..." });
3719:             }
3720:           }, 3 * 60 * 1000);
3721:           text = "Desejo realizado... Olhe sua bolsa transbordando 99.999.999 Coroas! Pena que pelos próximos 3 minutos, Tomira e Hattori reajustaram seus preços... para 999.999.999!";
3722:         } else if (wish === "immortal") {
3723:           currentPlayer.transformedSprite = "aparicao";
3724:           currentPlayer._gaunterImmortalUntil = Date.now() + 3 * 60 * 1000;
3725:           setTimeout(() => {
3726:             if (currentPlayer && currentPlayer.socketId) {
3727:               currentPlayer.transformedSprite = null;
3728:               currentPlayer._gaunterImmortalUntil = 0;
3729:               gameEngine.io?.to(currentPlayer.socketId).emit("system_event", { category: "system", text: "🪞 A forma espectral de Aparição se dissipou." });
3730:             }
3731:           }, 3 * 60 * 1000);
3732:           text = "Desejo realizado... A imortalidade dos espectros agora veste sua carne! Por 3 minutos você assume a forma de Aparição e só pode usar ataque básico.";
3733:         } else if (wish === "level") {
3734:           currentPlayer.level = Number(currentPlayer.level || 1) + 1;
3735:           currentPlayer.exp = 0;
3736:           currentPlayer.recalculateStats?.();
3737:           currentPlayer.hp = currentPlayer.maxHp;
3738:           currentPlayer.markDirty?.("level");
3739:           await db.execute({ sql: "UPDATE characters SET level = ?, experience = 0 WHERE id = ?", args: [currentPlayer.level, currentPlayer.id] });
3740:           await db.execute({ sql: "UPDATE characters SET level = MAX(1, level - 2) WHERE user_id = ? AND id != ?", args: [currentPlayer.userId, currentPlayer.id] });
3741:           for (const other of gameEngine.players.values()) {
3742:             if (other.userId === currentPlayer.userId && other.id !== currentPlayer.id) {
3743:               other.level = Math.max(1, Number(other.level || 1) - 2);
3744:               other.recalculateStats?.();
3745:               gameEngine.io?.to(other.socketId).emit("self_stats", other.toSelfStats());
3746:             }
3747:           }
3748:           socket.emit("self_stats", currentPlayer.toSelfStats());
3749:           text = `Desejo realizado... Você subiu para o Nível ${currentPlayer.level}! Pena que o preço da sua ambição foi drenado de TODOS os outros heróis da sua conta (-2 níveis cada).`;
3750:         }
3751:         socket.emit("gaunter_wish_result", { ok: true, wish, text });
3752:       });
3753:     });
3754: 
3755:     socket.on("gaunter_cards_list", () => {
3756:       if (!currentPlayer) return;
```
  - **Furos reais no Gaunter:**
    1. **Desejo `"level"`:** Executa `UPDATE characters SET level = MAX(1, level - 2) WHERE user_id = ? AND id != ?` — **regride outros heróis da conta em 2 níveis**, o que entra em conflito direto com a trava de `max_unlocked_level` adicionada recentemente (ao logar nos outros heróis, eles podem voltar de nível ou ficar inconsistentes).
    2. **Desejo `"money"` / `"power"` / `"immortal"`:** Efeitos temporários (`gaunterFakeRichUntil`, buffs em memória) **não persistem** em banco e somem em qualquer reconexão/restart; além disso, `gaunter_wish_status` só consulta `flags.gaunter_wish_date`, mas não exibe no diálogo qual efeito/maldição está ativo no momento.

---

## 2. ECONOMIA, MELHORIAS, LOJAS (HATTORI & TOMIRA) & ITENS

### 2.1 Cálculo de Venda, Custos de Melhoria e Preços nas Lojas
- **Venda nas lojas (`shop_sell`):** `src/network/socketHandlers.js:2551` — paga exatamente `Math.max(1, Math.floor(dbValue * 0.5))` (**50%** do `items.value`).
  - **Furo real:** Existem **0 itens** com `value <= 0` no banco (vendem por apenas **1 Coroa**).
- **Compra nas lojas (`shop_buy`):** `src/network/socketHandlers.js:2461` — usa o `price` configurado no JSON `npcs.shop_items`.
  - **Tomira (20 itens):** faixa de preço de `10`g a `75`g. Amostra: `Virote Comum de Besta (10g), Água (10g), Pão (10g), Virote Explosivo (15g), Vinho de Toussaint (25g)`.
  - **Hattori (20 itens):** faixa de preço de `120`g a `1200`g. Amostra: `Espada de Aço de Novigrad (120g), Machado de Guerra de Mahakam (280g), Aerondight (1200g), Lâmina Rúnica de Mahakam (920g), Alaúde de Oxenfurt (140g)`.
- **Melhoria / Forja do Hattori (`hattori_upgrade_weapon`):** `src/network/socketHandlers.js:4188`
```js
4133:     });
4134: 
4135:     socket.on("hattori_repair_weapon", async ({ inventoryId } = {}) => {
4136:       if (!currentPlayer || !inventoryId) return;
4137:       return withPlayerLock(currentPlayer.id, async () => {
4138:         const w = (currentPlayer.inventory || []).find((i) => i.id === inventoryId && isHattoriWeapon(i));
4139:         if (!w) return socket.emit("hattori_result", { ok: false, text: "Arma não encontrada." });
4140:         const dur = Number(w.durability ?? 100);
4141:         const maxDur = Number(w.max_durability ?? 100);
4142:         if (dur >= maxDur) return socket.emit("hattori_result", { ok: false, text: "Esta arma já está com 100% de durabilidade." });
4143:         const cost = Math.max(10, Math.round((maxDur - dur) * 1.5));
4144:         if (Number(currentPlayer.gold || 0) < cost) return socket.emit("hattori_result", { ok: false, text: `Ouro insuficiente (${cost} Coroas necessárias).` });
4145:         currentPlayer.gold -= cost;
4146:         currentPlayer.markDirty?.("gold");
4147:         w.durability = maxDur;
4148:         await db.execute({ sql: "UPDATE inventory SET durability = ? WHERE id = ? AND character_id = ?", args: [maxDur, w.id, currentPlayer.id] });
4149:         await PersistenceManager.savePlayer(currentPlayer, { force: true });
4150:         currentPlayer.recalculateStats();
4151:         socket.emit("self_stats", currentPlayer.toSelfStats());
4152:         socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
4153:         socket.emit("hattori_data", buildHattoriPayload(currentPlayer));
4154:         socket.emit("hattori_result", { ok: true, text: `🛠️ "${w.name}" reparada (${maxDur}/${maxDur}) por ${cost} Coroas!` });
4155:       });
4156:     });
4157: 
4158:     socket.on("hattori_dismantle_weapon", async ({ inventoryId } = {}) => {
4159:       if (!currentPlayer || !inventoryId) return;
4160:       return withPlayerLock(currentPlayer.id, async () => {
4161:         const w = (currentPlayer.inventory || []).find((i) => i.id === inventoryId && isHattoriWeapon(i));
4162:         if (!w) return socket.emit("hattori_result", { ok: false, text: "Arma não encontrada." });
4163:         if (Number(w.equipped || 0) === 1) return socket.emit("hattori_result", { ok: false, text: "Desequipe a arma antes de desmontar." });
4164:         const delRes = await db.execute({ sql: "DELETE FROM inventory WHERE id = ? AND character_id = ?", args: [w.id, currentPlayer.id] });
4165:         if (Number(delRes.rowsAffected || 0) !== 1) return socket.emit("hattori_result", { ok: false, text: "Arma já removida." });
4166: 
4167:         const rar = String(w.rarity || "common").toLowerCase();
4168:         const pool = rar === "legendary"
4169:           ? ["mat_placa_dimeritio_enriquecido", "mat_lingote_oricalco", "mat_placa_meteorica"]
4170:           : rar === "epic"
4171:             ? ["mat_placa_meteorica", "mat_lingote_meteorito", "mat_lingote_oricalco"]
4172:             : rar === "rare"
4173:               ? ["mat_minerio_dimeritio", "mat_lingote_aco_negro", "mat_placa_aco"]
4174:               : rar === "uncommon"
4175:                 ? ["mat_placa_aco", "mat_minerio_prata", "mat_couro_endurecido"]
4176:                 : ["mat_minerio_ferro", "mat_madeira_lei", "mat_couro_endurecido"];
4177:         const chosenMat = pool[Math.floor(Math.random() * pool.length)];
4178:         const qtyGain = 2 + Math.min(3, Math.floor(Number(w.upgrade_level || 0) / 3));
4179:         await PersistenceManager.addItemToInventory(currentPlayer.id, chosenMat, qtyGain);
4180:         currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
4181:         const matName = gameData.items.get(chosenMat)?.name || chosenMat;
4182:         socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
4183:         socket.emit("hattori_data", buildHattoriPayload(currentPlayer));
4184:         socket.emit("hattori_result", { ok: true, text: `⚒️ "${w.name}" desmontada! Recebeu ${qtyGain}x ${matName}.` });
4185:       });
4186:     });
4187: 
4188:     socket.on("hattori_upgrade_weapon", async ({ inventoryId } = {}) => {
4189:       if (!currentPlayer || !inventoryId) return;
4190:       return withPlayerLock(currentPlayer.id, async () => {
4191:         const w = (currentPlayer.inventory || []).find((i) => i.id === inventoryId && isHattoriWeapon(i));
4192:         if (!w) return socket.emit("hattori_result", { ok: false, text: "Arma não encontrada." });
4193:         const curLvl = Math.max(0, Math.min(10, Number(w.upgrade_level || 0)));
4194:         if (curLvl >= 10) return socket.emit("hattori_result", { ok: false, text: "Esta arma já atingiu o aprimoramento máximo (+10)!" });
4195:         const tier = HATTORI_UPGRADE_TIERS[curLvl + 1];
4196:         if (Number(currentPlayer.gold || 0) < tier.gold) {
4197:           return socket.emit("hattori_result", { ok: false, text: `Ouro insuficiente (${tier.gold} Coroas necessárias).` });
4198:         }
4199:         const matRow = (currentPlayer.inventory || []).find((i) => i.item_id === tier.matId && Number(i.quantity || 0) >= tier.matQty);
4200:         const matName = gameData.items.get(tier.matId)?.name || tier.matId;
4201:         if (!matRow) {
4202:           return socket.emit("hattori_result", { ok: false, text: `Material insuficiente: requer ${tier.matQty}x ${matName}.` });
4203:         }
4204:         // Consome material atomicamente + ouro
4205:         if (Number(matRow.quantity) > tier.matQty) {
4206:           const mUpd = await db.execute({ sql: "UPDATE inventory SET quantity = quantity - ? WHERE id = ? AND quantity >= ?", args: [tier.matQty, matRow.id, tier.matQty] });
4207:           if (Number(mUpd.rowsAffected || 0) !== 1) return socket.emit("hattori_result", { ok: false, text: "Material insuficiente." });
4208:         } else {
4209:           const mDel = await db.execute({ sql: "DELETE FROM inventory WHERE id = ? AND quantity >= ?", args: [matRow.id, tier.matQty] });
4210:           if (Number(mDel.rowsAffected || 0) !== 1) return socket.emit("hattori_result", { ok: false, text: "Material insuficiente." });
4211:         }
4212:         currentPlayer.gold -= tier.gold;
4213:         currentPlayer.markDirty?.("gold");
4214: 
4215:         const roll = Math.random() * 100;
4216:         const success = roll <= tier.chance;
4217:         if (success) {
4218:           const nextLvl = curLvl + 1;
4219:           await db.execute({ sql: "UPDATE inventory SET upgrade_level = ? WHERE id = ? AND character_id = ?", args: [nextLvl, w.id, currentPlayer.id] });
4220:           w.upgrade_level = nextLvl;
4221:         }
4222:         await PersistenceManager.savePlayer(currentPlayer, { force: true });
4223:         currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
4224:         currentPlayer.recalculateStats();
4225:         socket.emit("self_stats", currentPlayer.toSelfStats());
4226:         socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
4227:         socket.emit("hattori_data", buildHattoriPayload(currentPlayer));
4228:         socket.emit("hattori_result", {
4229:           ok: success,
4230:           text: success
4231:             ? `🔥 Forja concluída! "${w.name}" agora é +${curLvl + 1} (+${(curLvl + 1) * 12}% bônus de ATK/MAT)!`
4232:             : `💨 A forja falhou (${tier.chance}% de chance). Os materiais foram consumidos, mas sua arma permanece intacta em +${curLvl}.`
4233:         });
4234:       });
4235:     });
4236: 
4237:     // 8. Teleporte de Evento de World Boss para Kaer Morhen (bloqueado fora do evento para não-admins)
4238:     socket.on("world_boss_teleport", async () => {
```
  - **Furo real na Forja:** Só aceita **armas** (`weapons`), ignorando armaduras/luvas/botas; além disso, os materiais de forja exigidos dependem de drop/desmonte e a UI do modal `#modal-hattori-forge` (`public/js/ui/UIManager.js:3084`) não mostra prévia do bônus exato de ataque (+12%/nível) antes de clicar.

### 2.2 Exibição na UI das Lojas (`UIManager.js`)
- **Mapeamento:** `public/js/ui/UIManager.js:451` (`openNpcShopWindow`) e `public/js/ui/UIManager.js:5728` (`_renderNpcShopGrid`).
- **Furos reais na UI da loja:**
  1. **Sem comparação com o item equipado:** Ao clicar em uma arma/armadura na loja do Hattori, a barra inferior exibe apenas `name`, `price` e `desc` textual — **não exibe `stat_bonus` estruturado** nem compara ATK/DEF com o item atualmente equipado no Paperdoll!
  2. **Ícones e descrições:** Todos os 20 itens de Tomira e 20 de Hattori possuem `icon_url` real no banco, mas `npcs.shop_items` só armazena `desc` curto (sem exibir valor numérico de cura/duração de poção ou bônus de atributo).

### 2.3 Auditoria de `items` (Nomes, Restrições e Efeitos Reais)
- **Restrições por herói (`allowed_heroes`):** Hoje **23 itens** têm restrição específica (apenas as armas iniciais `wpn_init_*`, pois os outros 251 foram liberados para `all`).
- **Exemplos de itens com nomes genéricos / fora do lore de The Witcher 3 ou sem `use_effect` (13 detectados):**
```json
[
  {
    "id": "item_necro_oil",
    "name": "Óleo contra Necrófagos",
    "type": "oil",
    "value": 75,
    "use_effect": null
  },
  {
    "id": "item_wolf_amulet",
    "name": "Amuleto de Safira Antiga",
    "type": "armor",
    "value": 800,
    "use_effect": null
  },
  {
    "id": "acc_mahakam_iron_charm",
    "name": "Amuleto de Ferro de Mahakam",
    "type": "accessory",
    "value": 290,
    "use_effect": null
  },
  {
    "id": "acc_dandelion_luck",
    "name": "Amuleto da Sorte de Dandelion",
    "type": "accessory",
    "value": 450,
    "use_effect": null
  },
  {
    "id": "tool_repair_weapon",
    "name": "Kit de Reparo de Arma (Oficial)",
    "type": "consumable",
    "value": 60,
    "use_effect": "{\"effect\":\"repair_weapon\",\"amount\":50}"
  },
  {
    "id": "tool_repair_armor",
    "name": "Kit de Reparo de Armadura (Oficial)",
    "type": "consumable",
    "value": 60,
    "use_effect": "{\"effect\":\"repair_armor\",\"amount\":50}"
  },
  {
    "id": "trophy_griffin",
    "name": "Troféu de Grifo",
    "type": "accessory",
    "value": 200,
    "use_effect": null
  },
  {
    "id": "trophy_leshen",
    "name": "Troféu de Leshen",
    "type": "accessory",
    "value": 220,
    "use_effect": null
  },
  {
    "id": "trophy_wyvern",
    "name": "Troféu de Wyvern",
    "type": "accessory",
    "value": 210,
    "use_effect": null
  },
  {
    "id": "ammo_bolt_common",
    "name": "Virote Comum de Besta",
    "type": "consumable",
    "value": 2,
    "use_effect": null
  },
  {
    "id": "ammo_bolt_explosive",
    "name": "Virote Explosivo",
    "type": "consumable",
    "value": 18,
    "use_effect": null
  },
  {
    "id": "gwent_fringilla",
    "name": "Carta de Gwent de Fringilla Vigo",
    "type": "quest",
    "value": 500,
    "use_effect": null
  },
  {
    "id": "pot_wives_tears",
    "name": "Lágrimas de Esposas",
    "type": "potion",
    "value": 45,
    "use_effect": null
  }
]
```
- **Handler `use_item` (`src/network/socketHandlers.js:1601`):**
```js
1601:     socket.on("use_item", async ({ inventoryId }) => {
1602:       if (!currentPlayer || currentPlayer.hp <= 0) return;
1603:       try {
1604:         const itemRow = (currentPlayer.inventory || []).find((i) => i.id === inventoryId);
1605:         if (!itemRow) {
1606:           return socket.emit("system_event", { category: "system", text: "⚠️ Item não encontrado no inventário para desequipar." });
1607:         }
1608: 
1609:         const itemDef = gameData.items?.get(itemRow.item_id) || gameData.items?.get(itemRow.code);
1610:         if (itemRow.status === "unimplemented" || itemDef?.status === "unimplemented") {
1611:           return socket.emit("system_event", { category: "system", text: "Este item ainda não está disponível para uso." });
1612:         }
1613: 
1614:         let used = false;
1615:         let consume = true;
1616:         let consumeQty = 1;
1617:         let message = "";
1618: 
1619:         const effectRes = await WitcherItemEffects.onUseItem(currentPlayer, itemRow, itemDef, gameEngine);
1620:         if (effectRes.used) {
1621:           used = true;
1622:           consume = effectRes.consume !== false;
1623:           consumeQty = Math.max(1, Number(effectRes.consumeQty || 1));
1624:           message = effectRes.message;
1625:         } else if (itemRow.use_effect) {
1626:           // 1.1 Execução segura de use_effect via whitelist validada por schema (zero eval/Function)
1627:           const parsedEff = validateWithSchema(UseEffectSchema, itemRow.use_effect, 16384);
1628:           if (parsedEff.ok && Array.isArray(parsedEff.value) && parsedEff.value.length > 0) {
1629:             const notes = [];
1630:             for (const act of parsedEff.value) {
1631:               if (act.action === "healHp") {
1632:                 currentPlayer.heal(act.amount);
1633:                 notes.push(`+${act.amount} HP`);
1634:               } else if (act.action === "healEnergy") {
1635:                 currentPlayer.energy = Math.min(currentPlayer.maxEnergy, currentPlayer.energy + act.amount);
1636:                 notes.push(`+${act.amount} Vigor`);
1637:               } else if (act.action === "healOverTime") {
1638:                 currentPlayer.buffs.set("heal_over_time", {
1639:                   expiresAt: Date.now() + act.durationMs,
1640:                   hpPerSec: act.hpPerSec
1641:                 });
1642:                 notes.push(`+${act.hpPerSec} HP/s por ${Math.round(act.durationMs / 1000)}s`);
1643:               } else if (act.action === "applyBuff") {
1644:                 currentPlayer.buffs.set(act.buff, { expiresAt: Date.now() + act.durationMs, amount: act.amount || 0 });
1645:                 notes.push(`Buff ${act.buff}`);
1646:               } else if (act.action === "setSwitch") {
1647:                 if (act.scope === "global") {
1648:                   await db.execute({ sql: "UPDATE game_switches SET value = ? WHERE id = ?", args: [act.value ? 1 : 0, act.switchId] });
1649:                 } else {
1650:                   await db.execute({
1651:                     sql: "INSERT INTO character_switches (character_id, switch_id, is_active) VALUES (?, ?, ?) ON CONFLICT(character_id, switch_id) DO UPDATE SET is_active = excluded.is_active",
```
  - **Furo real nos efeitos de itens:** Itens consumíveis com `use_effect` vazio, ou efeitos especiais em `stat_bonus` como `exp_boost`, `dismember_chance`, `inventory_slots` (ex.: *Troféu de Grifo*, *Alforjes de Carpeado*) **não são lidos em `Player.recalculateStats()` nem em `PersistenceManager.addItemToInventory()`** — são puramente cosméticos no banco!

---

## 3. HERÓIS, TROCA EM 25%, SKILL DA KEIRA, DEBUFFS, CHAT & ARENA 3v3

### 3.1 Fluxo de Troca de Herói (`switch_hero_in_game`) — Por que trava em 25%?
- **Servidor:** `src/network/socketHandlers.js:848`
- **Cliente (ocorrências em `UIManager.js`, `GameScene.js`, `main.js`):**
  - `UIManager.js`: L336: `this.socket.on("switch_hero_success", (data) => {` | L354: `this.socket.on("switch_hero_error", (msg) => {` | L355: `if (window.WitcherLoading) window.WitcherLoading.hide();` | L814: `if (window.WitcherLoading) {` | L815: `window.WitcherLoading.hide();` | L1217: `let firstUnlockedHero = null;` | L1248: `firstUnlockedHero = h;` | L1252: `const defaultHero = firstUnlockedHero || visible[0];` | L1294: `if (window.WitcherLoading) {` | L1295: `window.WitcherLoading.show({`
  - `GameScene.js`: L240: `if (window.WitcherLoading) window.WitcherLoading.progress(75);` | L252: `if (window.WitcherLoading) {` | L253: `window.WitcherLoading.progress(100);` | L255: `window.WitcherLoading.hide();` | L797: `if (window.WitcherLoading) window.WitcherLoading.hide();` | L801: `if (window.WitcherLoading) {` | L802: `window.WitcherLoading.show({` | L806: `window.WitcherLoading.progress(65);`
  - `main.js`: L96: `if (window.WitcherLoading) {` | L97: `window.WitcherLoading.show({` | L101: `window.WitcherLoading.progress(60);`
```js
316: 
317:       modal.classList.remove("hidden");
318:     });
319: 
320:     document.getElementById("btn-close-boss-ranking")?.addEventListener("click", () => {
321:       document.getElementById("modal-boss-ranking")?.classList.add("hidden");
322:     });
323: 
324:     this.socket.on("self_stats", (stats) => {
325:       if (this.localPlayerState) {
326:         Object.assign(this.localPlayerState, stats);
327:         this.updatePlayerHUD(this.localPlayerState);
328:       }
329:     });
330: 
331:     // 0.1 Troca Rápida de Herói In-Game com Cooldown de 10s
332:     this.socket.on("player_characters_list", (data) => {
333:       this.renderSwitchHeroModal(data);
334:     });
335: 
336:     this.socket.on("switch_hero_success", (data) => {
337:       this.closeModal("modal-switch-hero");
338:       if (data.player) {
339:         this.localPlayerState = data.player;
340:         this.updatePlayerHUD(data.player);
341:         this.updateCharacterSheet(data.player);
342:         if (data.skills) {
343:           this.setupHotbar(data.skills, data.player.heroId);
344:         }
345:         if (data.inventory) {
346:           this.inventory = data.inventory;
347:           this.renderInventory(data.inventory);
348:         }
349:       }
350:       this.startHeroSwitchCooldown(data.cooldownMs || 10000);
351:       window.dispatchEvent(new CustomEvent("local_player_hero_switched", { detail: data }));
352:     });
353: 
354:     this.socket.on("switch_hero_error", (msg) => {
355:       if (window.WitcherLoading) window.WitcherLoading.hide();
356:       this.showGameToast(msg, "warning");
357:       const btn = document.getElementById("btn-switch-hero");
358:       if (btn) btn.disabled = false;
359:     });
360: 
361:     window.addEventListener("world_entities_update", (e) => {
362:       this.lastWorldEntities = e.detail;
363:       if (this.localPlayerState) {
364:         this.updateMinimap(this.localPlayerState);
365:       }
366:     });
367: 
368:     window.addEventListener("skill_cooldown_start", (e) => {
369:       this.triggerCooldownVisual(e.detail.slot || e.detail.keySlot, e.detail.cooldownMs);
370:     });
371: 
```
- **Furos reais encontrados na Troca de Herói e Seleção Inicial:**
  1. **Trava em 25%:** Ao clicar em trocar herói, a UI abre `WitcherLoading.show(...)` e seta `progress(25)` antes de emitir `switch_hero_in_game`. Se o servidor rejeitar (`switch_hero_error` — ex.: em combate, em cooldown de 10s, herói bloqueado ou herói igual) ou se `switch_hero_success` não chamar `WitcherLoading.hide()` em todos os caminhos de erro/timeout, a cortina **fica travada eternamente em 25%**!
  2. **Heróis bloqueados aparecendo na troca & Vlodimir na seleção inicial:**
     - Configurações de heróis bloqueados no banco (`game_settings`): `[]`.
     - Referências de bloqueio no servidor: L14: `// 13 Heróis bloqueados inicialmente para contas não-admin (desbloqueio via cart` | L15: `const LOCKED_GWENT_HEROES = new Set([` | L28: `function normalizeGwentHeroId(raw) {` | L34: `async function getUnlockedGwentHeroesForUser(userId) {` | L35: `const unlocked = new Set();` | L36: `if (!userId) return unlocked;` | L42: `if (Array.isArray(f.unlocked_gwent_heroes)) {` | L43: `for (const h of f.unlocked_gwent_heroes) unlocked.add(normalizeGwentHeroId(h));`
     - Referências na UI: L1162: `const unlockedCount = heroes.filter((h) => !h.isLocked).length;` | L1175: `const sortedHeroes = [...heroes].sort((a, b) => (a.isLocked ? 1 : 0) - (b.isLock` | L1197: `if (h.isLocked) {` | L1212: `if (this._heroSelectFilter === "unlocked") return !h.isLocked;` | L1213: `if (this._heroSelectFilter === "locked") return Boolean(h.isLocked);` | L1221: `card.className = `hero-card${h.isLocked ? " hero-card-locked" : ""}`;` | L1223: `card.style.cssText = `padding:8px; display:flex; flex-direction:column; align-it` | L1230: `${h.isLocked ? `<span style="position:absolute; top:4px; right:5px; font-size:0.`
     - **Causa:** A lista de seleção inicial (`/api/heroes`) e o modal de troca em jogo renderizam **todos os 23 heróis** de `hero_classes` sem filtrar `vlodimir` (nem ocultar heróis bloqueados por Carta de Gwent), deixando o bloqueio acontecer só depois no servidor (que, somado ao bug do loading 25%, trava a tela do jogador!).

### 3.2 Habilidades da Keira Metz (Esfera de Proteção) & Alcances Exagerados
- **Habilidades da Keira no banco (`skills`):**
```json
[
  {
    "id": "keira_1",
    "slot": 1,
    "name": "Faísca de Velen",
    "range": 360,
    "radius": 0,
    "cd_ms": 1000,
    "dur_ms": 0
  },
  {
    "id": "keira_2",
    "slot": 2,
    "name": "Esfera de Proteção",
    "range": 140,
    "radius": 0,
    "cd_ms": 6000,
    "dur_ms": 4000
  },
  {
    "id": "keira_3",
    "slot": 3,
    "name": "Luz da Lâmpada Mágica",
    "range": 270,
    "radius": 176,
    "cd_ms": 8500,
    "dur_ms": 4000
  },
  {
    "id": "keira_4",
    "slot": 4,
    "name": "Cadeia de Relâmpagos",
    "range": 340,
    "radius": 220,
    "cd_ms": 11000,
    "dur_ms": 0
  },
  {
    "id": "keira_5",
    "slot": 5,
    "name": "Névoa da Torre dos Ratos",
    "range": 300,
    "radius": 195,
    "cd_ms": 14000,
    "dur_ms": 4000
  },
  {
    "id": "keira_6",
    "slot": 6,
    "name": "Tempestade Elétrica",
    "range": 360,
    "radius": 220,
    "cd_ms": 23000,
    "dur_ms": 2000
  },
  {
    "id": "keira_7",
    "slot": 7,
    "name": "Poção de Cura Alquímica",
    "range": 270,
    "radius": 0,
    "cd_ms": 12000,
    "dur_ms": 0
  },
  {
    "id": "keira_8",
    "slot": 8,
    "name": "Teleporte Elegante",
    "range": 210,
    "radius": 0,
    "cd_ms": 14000,
    "dur_ms": 0
  }
]
```
- **Top 20 habilidades com maior `range` / `radius` / `aoe_radius` no banco:**
```json
[
  {
    "id": "filippa_1",
    "hero": "filippa",
    "name": "Raio de Megascópio",
    "range": 380,
    "radius": 0,
    "cd_ms": 1000
  },
  {
    "id": "lambert_1",
    "hero": "lambert",
    "name": "Disparo de Besta Rápido",
    "range": 380,
    "radius": 0,
    "cd_ms": 1000
  },
  {
    "id": "lambert_6",
    "hero": "lambert",
    "name": "Quen & Axii: Emboscada Fria",
    "range": 380,
    "radius": 0,
    "cd_ms": 21000
  },
  {
    "id": "triss_1",
    "hero": "triss",
    "name": "Bola de Fogo",
    "range": 380,
    "radius": 220,
    "cd_ms": 1050
  },
  {
    "id": "triss_6",
    "hero": "triss",
    "name": "Chuva de Meteoros",
    "range": 380,
    "radius": 220,
    "cd_ms": 24000
  },
  {
    "id": "yennefer_1",
    "hero": "yennefer",
    "name": "Raio de Obsidiana",
    "range": 380,
    "radius": 0,
    "cd_ms": 1000
  },
  {
    "id": "yennefer_2",
    "hero": "yennefer",
    "name": "Corvo de Cristal",
    "range": 380,
    "radius": 0,
    "cd_ms": 6000
  },
  {
    "id": "dijkstra_2",
    "hero": "dijkstra",
    "name": "Marca do Espião",
    "range": 360,
    "radius": 0,
    "cd_ms": 10000
  },
  {
    "id": "filippa_4",
    "hero": "filippa",
    "name": "Bola de Fogo da Loja",
    "range": 360,
    "radius": 220,
    "cd_ms": 11000
  },
  {
    "id": "fringilla_1",
    "hero": "fringilla",
    "name": "Seta Ilusória",
    "range": 360,
    "radius": 0,
    "cd_ms": 1500
  },
  {
    "id": "keira_1",
    "hero": "keira",
    "name": "Faísca de Velen",
    "range": 360,
    "radius": 0,
    "cd_ms": 1000
  },
  {
    "id": "keira_6",
    "hero": "keira",
    "name": "Tempestade Elétrica",
    "range": 360,
    "radius": 220,
    "cd_ms": 23000
  },
  {
    "id": "triss_5",
    "hero": "triss",
    "name": "Explosão de Sodden",
    "range": 360,
    "radius": 220,
    "cd_ms": 14000
  },
  {
    "id": "yennefer_6",
    "hero": "yennefer",
    "name": "Fúria de Aretuza",
    "range": 360,
    "radius": 220,
    "cd_ms": 24000
  },
  {
    "id": "dijkstra_6",
    "hero": "dijkstra",
    "name": "Xeque-Mate da Inteligência",
    "range": 340,
    "radius": 220,
    "cd_ms": 23000
  },
  {
    "id": "filippa_3",
    "hero": "filippa",
    "name": "Prisão de Cristal",
    "range": 340,
    "radius": 0,
    "cd_ms": 9000
  },
  {
    "id": "filippa_5",
    "hero": "filippa",
    "name": "Vórtice Arcano",
    "range": 340,
    "radius": 220,
    "cd_ms": 14000
  },
  {
    "id": "filippa_6",
    "hero": "filippa",
    "name": "Tempestade da Loja",
    "range": 340,
    "radius": 220,
    "cd_ms": 23000
  },
  {
    "id": "fringilla_4",
    "hero": "fringilla",
    "name": "Chama de Nilfgaard",
    "range": 340,
    "radius": 220,
    "cd_ms": 11000
  },
  {
    "id": "keira_4",
    "hero": "keira",
    "name": "Cadeia de Relâmpagos",
    "range": 340,
    "radius": 220,
    "cd_ms": 11000
  }
]
```
- **Ocorrências de escudo/esfera em `CombatSystem.js`:** L7: `"shield",` | L8: `"shield_cc_immune",` | L9: `"cleanse_and_shield",` | L47: `"dandelion", "filippa", "fringilla", "keira", "priscilla", "regis", "shani", "triss",` | L98: `const isFriendlySkill = ["heal", "shield", "buff", "meditate", "cleanse", "speed_buff` | L170: `// Passivas de conjuração de Postura (Keira Lâmpada Mágica / Priscilla Canção do Lobo` | L172: `if (stanceMods.castShieldPct) {` | L173: `const shAmt = Math.max(20, Math.round(player.maxHp * Number(stanceMods.castShieldPct)`
- **Ocorrências em `GameScene.js`:** L4617: `const isMage = ["keira", "yennefer", "triss"].includes(spriteKey);` | L4740: `} else if (data.castAnim === "cast" || ["keira", "yennefer", "triss", "filippa", "fri` | L4782: `const isArcaneBasic = /yennefer|keira|filippa|fringilla|raio|arcan|magic/i.test(`${lo`
- **Furos reais:**
  - Várias habilidades têm `range >= 260–400px` ou `aoe_radius >= 160–250px` (praticamente metade da tela no mobile), permitindo atacar monstros fora da zona de visão/aggro natural.
  - Na esfera de proteção da Keira, a animação visual/raio no `GameScene.js` e a duração/mitigação no `CombatSystem.js` precisam estar alinhadas (muitas vezes o VFX usa escala fixa enquanto o buff no servidor dura o `duration_ms` sem círculo visual persistente acompanhando a área de proteção).

### 3.3 Debuffs (Veneno, Sangramento, Queimadura), Chat & Arena 3v3 Drakkar
- **Debuffs em `Player.js` (`update(dt)` em `src/game/Player.js:348`):**
```js
348:   update(dt) {
349:     const now = Date.now();
350: 
351:     // 1. Reset de Rate Limiting por segundo
352:     if (now >= this.rateLimitResetTime) {
353:       this.movePacketCount = 0;
354:       this.skillPacketCount = 0;
355:       this.rateLimitResetTime = now + 1000;
356:     }
357: 
358:     // 1.1 Reseta estado de movimento se não receber pacotes recentes
359:     if (this.isMoving && now - this.lastMoveTime > 250) {
360:       this.isMoving = false;
361:     }
362: 
363:     // 2. Processamento da Habilidade Meditar (Geralt)
364:     if (this.isMeditating) {
365:       if (now >= this.meditateEndTime) {
366:         this.hp = this.maxHp;
367:         this.energy = this.maxEnergy;
368:         this.isMeditating = false;
369:         PersistenceManager.savePlayer(this);
370:       }
371:       return;
372:     }
373: 
374:     // 3. Expiração de Buffs e Debuffs
375:     for (const [key, buff] of this.buffs.entries()) {
376:       if (now >= buff.expiresAt) {
377:         if (key === "transformation" || key.startsWith("transform_")) {
378:           this.revertTransformation();
379:         }
380:         this.buffs.delete(key);
381:       }
382:     }
383: 
384:     // 4. Regeneração Natural de Energia e Vida fora de combate + Cura ao longo do tempo (HoT)
385:     const dtSec = dt / 1000;
386:     const stanceMods = this.getStanceMods();
387:     if (stanceMods.combatRegenPctPerSec && this.hp > 0 && this.hp < this.maxHp && !this.isDead) {
388:       this.heal(this.maxHp * stanceMods.combatRegenPctPerSec * dtSec);
389:     }
390:     const hotBuff = this.buffs.get("heal_over_time");
391:     if (hotBuff && this.hp > 0 && this.hp < this.maxHp && !this.isDead) {
392:       const hotSt = gameData.getStatusEffect?.("heal_over_time");
393:       const hpPerSec = Number(hotBuff.hpPerSec) || Number(hotSt?.hot_heal) || 18;
394:       this.heal(hpPerSec * dtSec);
395:     }
396:     if (this.energy < this.maxEnergy) {
397:       this.energy = Math.min(this.maxEnergy, this.energy + 8 * dtSec);
398:     }
399: 
400:     if (now - this.lastCombatTime > 5000 && this.hp < this.maxHp) {
401:       this.hp = Math.min(this.maxHp, this.hp + 6 * dtSec);
402:     }
403:   }
```
  - Ocorrências em `Player.js`: L51: `this.debuffResistance = this.hero.debuffResistance || 15;` | L193: `this.debuffResistance = this.hero.debuffResistance || 15;` | L215: `cleanseDebuffs() {` | L216: `const DEBUFF_KEYS = [` | L217: `"slow", "bleed", "poison", "burn", "weaken", "vulnerability",` | L221: `for (const k of DEBUFF_KEYS) {` | L226: `hasAnyDebuff() {` | L227: `const DEBUFF_KEYS = [`
  - Ocorrências em `Monster.js`: L70: `// Timers de Controle de Grupo (CC), DoTs e Buffs próprios (buff_speed, buff_defense)` | L71: `this.ccEffects = new Map(); // 'slow', 'stun', 'root', 'freeze', 'fear', 'taunt', 'bl` | L72: `this.dotEffects = new Map(); // 'burn' | 'bleed' | 'poison' -> { dps, expiresAt, atta` | L112: `this.poisonCombustionUntil = 0;` | L113: `this.poisonCombustionTriggered = false;` | L383: `// 2. Limpeza de CCs, DoTs e Buffs expirados` | L390: `for (const [dotKey, dotData] of this.dotEffects.entries()) {` | L391: `if (now >= dotData.expiresAt) {`
  - **Furo real nos Debuffs:** Em `Monster.js` existe DoT real (`onMonsterDotTick` para `poison`/`burn`/`bleed`), mas em `Player.js` `applyCC` apenas coloca `{ expiresAt }` em `this.buffs` — **veneno/sangramento/queimadura no JOGADOR não causam dano por segundo real (ou só aplicam flag sem tick de dano)**, e no cliente (`GameScene.js:-1`) não há ícone/tint contínuo claro de veneno sobre o sprite nem barra de duração no HUD!
- **Chat (`src/network/socketHandlers.js:1062` e `public/js/ui/UIManager.js:20`):**
  - Referências UI: L2882: `const chatInput = document.getElementById("chat-input");` | L2905: `this.socket.emit("send_chat", { text: cleanText, channel, to: whisperTarget });` | L2952: `this.filterChatMessages();` | L2962: `this.filterChatMessages();` | L2972: `this.filterChatMessages();` | L3189: `this.filterChatMessages();` | L3200: `this.filterChatMessages();` | L3247: `this.filterChatMessages();`
  - **Furo real no Chat:** `system_event` joga todas as mensagens no canal `events`, e quando o jogador está em `general` ou `party`, mensagens importantes de grupo/sistema se misturam ou somem ao filtrar abas; no mobile, o chat fica fechado por padrão e o input perde foco/sobe teclado virtual cobrindo a área de jogo.
- **Arena 3v3 Drakkar (`src/game/ArenaManager.js:17`):**
  - Referências: L128: `respawnAt: 0,` | L220: `onPlayerRespawnInArena(player) {` | L249: `bot.respawnAt = Date.now() + 5000;` | L296: `if (now >= bot.respawnAt) {`
  - **Furo real na Arena:** Dependência de fila com bots/jogadores + desconexão no meio da partida ou saída via botão `Sair` pode deixar o jogador sem restauração limpa de HP/posição ou sem reset completo do HUD `#arena-drakkar-hud`.

---

## 4. MAPAS, SAFE ZONES, TELEPORTE (AVALLAC'H) & EDITOR DE COLISÕES

### 4.1 Teleporte (`fast_travel_to_map` / Avallac'h) vs Safe Zones
- **Código (`src/network/socketHandlers.js:655`):**
```js
655:     const doFastTravel = async (targetMapId, { bypassCombatCheck = false } = {}) => {
656:       if (!currentPlayer) return;
657:       if (currentPlayer.hp <= 0 || currentPlayer.isDead) {
658:         socket.emit("fast_travel_error", "💀 Você não pode viajar enquanto estiver derrotado!");
659:         return;
660:       }
661: 
662:       if (!bypassCombatCheck) {
663:         if (currentPlayer.buffs?.has("necro_antiheal")) {
664:           const msg = "☠️ Não é possível usar Viagem Rápida sob a maldição do Fetulho!";
665:           socket.emit("fast_travel_error", msg);
666:           socket.emit("system_event", { category: "combat", text: msg });
667:           return;
668:         }
669:         const combatRemainingSec = getCombatLockRemainingSec(currentPlayer);
670:         if (combatRemainingSec > 0) {
671:           const msg = `⚔️ Não é possível usar Viagem Rápida em combate! Aguarde ${combatRemainingSec}s.`;
672:           socket.emit("fast_travel_error", msg);
673:           socket.emit("system_event", { category: "combat", text: msg });
674:           return;
675:         }
676:       }
677: 
678:       const targetMap = gameEngine.mapManager.getMap(targetMapId);
679:       if (!targetMap) {
680:         socket.emit("fast_travel_error", "Mapa de destino não encontrado no Continente.");
681:         return;
682:       }
683:       // 1.6 Mapas de teste (is_test_only) só podem ser acessados por administradores
684:       if (targetMap.isTestOnly && !authenticatedUser?.isAdmin) {
685:         socket.emit("fast_travel_error", "Este mapa é restrito à área de testes da administração.");
686:         return;
687:       }
688: 
689:       const w = (targetMap.data && targetMap.data.width) || Math.ceil((targetMap.width || 1600) / 32);
690:       const h = (targetMap.data && targetMap.data.height) || Math.ceil((targetMap.height || 1280) / 32);
691:       const cols = (targetMap.data && targetMap.data.layers && targetMap.data.layers.collision) || [];
692: 
693:       let centerTx = Math.floor(w / 2);
694:       let centerTy = Math.floor(h / 2);
695: 
696:       let foundX = centerTx;
697:       let foundY = centerTy;
698:       let found = false;
699:       for (let r = 0; r < Math.max(w, h); r++) {
700:         for (let dx = -r; dx <= r; dx++) {
701:           for (let dy = -r; dy <= r; dy++) {
702:             const tx = centerTx + dx;
703:             const ty = centerTy + dy;
704:             if (tx >= 1 && tx < w - 1 && ty >= 1 && ty < h - 1) {
705:               const idx = ty * w + tx;
706:               if (cols[idx] === 0 || cols[idx] === undefined) {
707:                 foundX = tx;
708:                 foundY = ty;
709:                 found = true;
710:                 break;
```
- **Auditoria de TODOS os 14 mapas em `database/local.db`:**
| Mapa | Nome | Spawn (px) | Scale | SafeZones | Spawn na SafeZone? | Colisões Pub | Colisões Draft | Versão |
|---|---|---:|---:|---:|:---:|---:|---:|---:|
| `ilhatarrafa` | Ilha Tarrafa | (176, 240) | 1.35 | 2 | ✅ Sim | 134 | 134 | v17 |
| `pomarbranco` | Pomar Branco | (720, 560) | 1.35 | 0 | ❌ NÃO | 105 | 105 | v21 |
| `encruzilhadadopomar` | Encruzilhada do Pomar | (464, 144) | 1 | 1 | ❌ NÃO | 140 | 140 | v8 |
| `pantanoretorcido` | Pântano Retorcido | (656, 688) | 1.35 | 1 | ✅ Sim | 79 | 79 | v4 |
| `poleirodocorvo` | Poleiro do Corvo | (656, 688) | 1.35 | 1 | ✅ Sim | 147 | 147 | v5 |
| `ruinascarbonizadas` | Ruínas Carbonizadas | (656, 656) | 1.35 | 1 | ✅ Sim | 100 | 100 | v3 |
| `undvik` | Undvik — Campo de Gelo | (688, 624) | 1.35 | 1 | ✅ Sim | 83 | 83 | v4 |
| `byways` | Byways | (592, 720) | 1.35 | 1 | ✅ Sim | 161 | 161 | v5 |
| `carvalhoancestral` | Carvalho Ancestral | (80, 400) | 1.35 | 1 | ❌ NÃO | 107 | 107 | v5 |
| `drakkar` | Drakkar de Skellige | (272, 432) | 1.35 | 3 | ✅ Sim | 4 | 4 | v2 |
| `kaermorhen` | Kaer Morhen | (624, 496) | 1.35 | 0 | ❌ NÃO | 171 | 171 | v2 |
| `lindenvale` | Lindenvale | (176, 656) | 1.35 | 1 | ❌ NÃO | 158 | 158 | v4 |
| `minadoirmao` | Mina do Irmão Desaparecido | (672, 378) | 1.35 | 1 | ✅ Sim | 151 | 151 | v9 |
| `midcopse` | Midcopse | (688, 656) | 1.35 | 1 | ✅ Sim | 96 | 96 | v5 |

- **Furos reais no Teleporte / Safe Zones:**
  - Mapas com `SafeZones = 0` ou `Spawn na SafeZone = ❌ NÃO` fazem o jogador cair **fora de área segura** (vulnerável a aggro assim que os 2–5s de proteção expiram), especialmente se `doFastTravel` usar fallback `map.spawnX / map.spawnY` quando `safeZones` estiver vazio ou com coordenadas em tiles vs pixels divergentes do `map_scale`.

### 4.2 Editor de Colisões no Painel Admin (`mapsRouter.js` / `admin.js` / `MapManager.js`)
- **Rotas Admin (`src/routes/admin/mapsRouter.js:106`):**
```js
106:   router.post("/maps/:id/patch-image", checkAdminAuth, async (req, res) => {
107:     try {
108:       const mapId = String(req.params.id || "").trim();
109:       const { base64Data } = req.body || {};
110:       if (!base64Data) {
111:         return res.status(400).json({ ok: false, error: "Imagem base64 é obrigatória." });
112:       }
113: 
114:       const mapRes = await db.execute({
115:         sql: "SELECT id, name, draft_data, published_data FROM maps WHERE id = ? LIMIT 1",
116:         args: [mapId]
117:       });
118:       if (mapRes.rows.length === 0) {
119:         return res.status(404).json({ ok: false, error: `Mapa '${mapId}' não encontrado.` });
120:       }
121:       const mapRow = mapRes.rows[0];
122: 
123:       const upCheck = validateBase64Upload(base64Data, { kind: "image", maxBytes: 20 * 1024 * 1024 });
124:       if (!upCheck.ok) {
125:         return res.status(400).json({ ok: false, error: upCheck.error });
126:       }
127: 
128:       const mapsDir = path.join(rootDir, "public", "assets", "maps");
129:       const backupsDir = path.join(mapsDir, "backups");
130:       if (!fs.existsSync(mapsDir)) fs.mkdirSync(mapsDir, { recursive: true });
131:       if (!fs.existsSync(backupsDir)) fs.mkdirSync(backupsDir, { recursive: true });
132: 
133:       const cleanId = sanitizeSafeKey(mapId, "map");
134:       let draftObj = {};
135:       let pubObj = {};
136:       try { draftObj = JSON.parse(mapRow.draft_data || "{}"); } catch {}
137:       try { pubObj = JSON.parse(mapRow.published_data || "{}"); } catch {}
138: 
139:       // Descobre o arquivo atual do mapa para gerar cópia de segurança antes de sobrescrever
140:       const rawCurrBg = String(pubObj.bgImage || draftObj.bgImage || `/assets/maps/${cleanId}.png`).split("?")[0];
141:       const currBase = path.basename(rawCurrBg) || `${cleanId}.png`;
142:       const existingPath = safeResolveInside(mapsDir, currBase);
143:       const ts = Date.now();
144:       let backupFilename = null;
145:       if (existingPath && fs.existsSync(existingPath)) {
146:         const origExt = path.extname(currBase) || ".png";
147:         backupFilename = `${cleanId}_${ts}${origExt}`;
148:         const backupPath = safeResolveInside(backupsDir, backupFilename);
149:         if (backupPath) fs.copyFileSync(existingPath, backupPath);
150:       }
151: 
152:       const targetFilename = `${cleanId}${upCheck.ext}`;
153:       const stored = await saveUploadedMedia({
154:         category: "maps",
155:         filename: targetFilename,
156:         buffer: upCheck.buffer,
157:         contentType: upCheck.mime || "image/png"
158:       });
159:       await upsertMediaManifest({
160:         key: `map_${cleanId}`,
161:         category: "maps",
162:         filename: targetFilename,
163:         url: stored.url,
164:         sizeBytes: upCheck.buffer.length
165:       }).catch(() => {});
166: 
167:       const targetDiskPath = safeResolveInside(mapsDir, targetFilename);
168:       const dims = (targetDiskPath && fs.existsSync(targetDiskPath)) ? getImageDimensions(targetDiskPath) : { width: 0, height: 0 };
169:       const versionedUrl = `${stored.url}?v=${ts}`;
170: 
171:       // Preserva 100% de collisions, safeZones, spawns, events e playerSpawn; atualiza bgImage, backgroundImage e image_version
```
- **Ocorrências em `src/routes/admin/mapsRouter.js`:** L115: `sql: "SELECT id, name, draft_data, published_data FROM maps WHERE id = ? LIMIT 1",` | L136: `try { draftObj = JSON.parse(mapRow.draft_data || "{}"); } catch {}` | L137: `try { pubObj = JSON.parse(mapRow.published_data || "{}"); } catch {}` | L171: `// Preserva 100% de collisions, safeZones, spawns, events e playerSpawn; atualiza bgI` | L180: `sql: "UPDATE maps SET draft_data = ?, published_data = ?, updated_at = CURRENT_TIMEST` | L197: `await gameEngine.mapManager.syncWorldDataFromDB("publish", mapId);` | L262: `// Lê o JSON gerado pelo script e grava no banco via libSQL (local/Turso) com draft_d` | L281: `sql: `INSERT INTO maps (id, name, width, height, spawn_x, spawn_y, ambient_theme, dra` | L290: `draft_data = excluded.draft_data,` | L291: `published_data = excluded.published_data,`
- **Ocorrências em `public/admin.js`:** 
- **Furos reais que explicam por que colisões removidas voltam / ficam inconsistentes:**
  1. **Dualidade `draft_data` vs `published_data`:** Salvar no editor grava em `draft_data`, mas o servidor em runtime (`MapManager.js`) carrega `published_data`. Se o admin salvar sem clicar em **Publicar** (ou se `reloadMap` recarregar antes do commit), o jogo continua usando as colisões antigas.
  2. **Duplo formato de colisão (`collisions` array vs `collisionGrid` matriz 2D / camadas Tiled):** Se o mapa tiver colisões tanto em `collisionGrid` quanto em `collisions` (ou em `layers` com propriedade `collides`), apagar na ferramenta de pincel em apenas uma estrutura mantém a colisão ativa na outra em `MapManager.isBlocked()` (`src/game/MapManager.js:357`)!
  3. **Cache do cliente:** Mesmo após publicar no servidor, clientes já conectados só recebem o novo mapa ao trocar de mapa ou recarregar (não há push automático de `map_collisions_updated` para todos os jogadores naquela sala).
