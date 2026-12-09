# Auditoria Completa — NPCs do Pomar Branco, Forja do Hattori & Base do Arminho

> Documento gerado em modo 100% somente leitura a partir de `database/local.db`, `src/network/socketHandlers.js`, `src/game/GameEngine.js`, `src/game/Player.js`, `public/js/scenes/GameScene.js` e `public/js/ui/UIManager.js`.

## 1. Inventário Completo de Todos os NPCs do Pomar Branco

- **Total de NPCs ativos no spawn de `pomarbranco` (`maps.published_data`):** 11
- **Total de registros distintos em `pomarbranco` (`spawns` ∪ `npcs`):** 11

| ID | Nome | Título | Posição (x, y) | `sprite_key` | Quests | Loja |
|---|---|---|---|---|---:|---|
| `arminho` | Arminho | Druida de Skellige | (17, 4) | `arminho` | 13 | Não |
| `avalach` | Avallac'h | Sábio Aen Elle | (26, 2) | `avalach` | 1 | Não |
| `baraosangrento` | Barão Sanguinário | Governador de Velen | (31, 13) | `baraosangrento` | 0 | Não |
| `crach` | Crach an Craite | Jarl de Skellige | (20, 15) | `crach` | 0 | Não |
| `gaunter` | Gaunter O'Dimm | Mestre dos Espelhos | (24, 14) | `gaunter` | 0 | Não |
| `hathori` | Éibhear Hattori | Mestre Armeiro Élfico | (14, 13) | `hathori` | 2 | 43 itens |
| `tomira` | Tomira | Herborista de Pomar Branco | (10, 18) | `tomira` | 0 | 31 itens |
| `vernonroche` | Vernon Roche | Comandante dos Listras Azuis | (34, 8) | `vernonroche` | 11 | Não |
| `ves` | Ves | Tenente dos Listras Azuis | (1, 8) | `ves` | 3 | Não |
| `vesemir` | Vesemir | Mestre Bruxo de Kaer Morhen | (18, 15) | `vesemir` | 10 | Não |
| `vivaldi` | Vimme Vivaldi | Banqueiro de Novigrad | (9, 5) | `vivaldi` | 0 | Não |

### Detalhamento por NPC (Fluxo, Socket.io, Mecânicas & Limitações)

#### NPC: Arminho (`arminho`)
- **Posição em `pomarbranco`:** x=17, y=4 | **Sprite:** `arminho`
- **Quests vinculadas (13):** `q_arminho_01` (Caçada Rápida: Encruzilhada do Pomar (5x)), `q_arminho_03` (Caçada Rápida: Midcopse (5x)), `q_deliver_po_espectro_arminho` (Pó de Espectro para Rituais Druídicos), `q_deliver_prata_vesemir` (Cérebros de Afogador para Vesemir), `q_arminho_04` (Caçada Rápida: Ruínas Carbonizadas (5x)), `q_deliver_madeira_arminho` (Celidônia para o Ritual de Arminho), `q_arminho_05` (Caçada Rápida: Lindenvale (5x)), `q_arminho_06` (Caçada Rápida: Byways (5x)) ... (+5)
- **Loja (`shop_items`):** Não possui loja
- **Fluxo de Interação:**
  - **GameScene.js:** clique no NPC (`setupNpcs` / `handleWorldClick` -> `openNpcDialog` / evento `npc_interact`).
  - **socketHandlers.js:** `4055: socket.on("arminho_heal", () => { | 4058: return socket.emit("arminho_heal_result", { ok: false, text: "Que estranho... minha magia de cura recua diante de uma sombra de espelho sobr | 4063: socket.emit("arminho_heal_result", { ok: true, text: "Que a brisa de Skellige feche suas feridas, bruxo. Sua vitalidade e energia estão 100% | 4093: socket.on("arminho_collect_list", async () => { | 4095: const rs = await db.execute("SELECT id, title, description, map_id FROM game_quests WHERE id LIKE 'q_arminho_%' ORDER BY min_level ASC"); | 4096: socket.emit("arminho_collect_data", { quests: rs.rows || [] });`
- **Mecânica Ativa:** Possui 10 missões de caça (`q_arminho_01..10`) e 2 de entrega (`q_deliver_madeira_arminho`, `q_deliver_po_espectro_arminho`). **Não possui ainda UI nem eventos de Laboratório Alquímico** (apenas diálogo/quests padrão).

#### NPC: Avallac'h (`avalach`)
- **Posição em `pomarbranco`:** x=26, y=2 | **Sprite:** `avalach`
- **Quests vinculadas (1):** `q_avallach_wild_hunt` (O Exército da Caçada Selvagem)
- **Loja (`shop_items`):** Não possui loja
- **Fluxo de Interação:**
  - **GameScene.js:** clique no NPC (`setupNpcs` / `handleWorldClick` -> `openNpcDialog` / evento `npc_interact`).

#### NPC: Barão Sanguinário (`baraosangrento`)
- **Posição em `pomarbranco`:** x=31, y=13 | **Sprite:** `baraosangrento`
- **Quests vinculadas (0):** Nenhuma
- **Loja (`shop_items`):** Não possui loja
- **Fluxo de Interação:**
  - **GameScene.js:** clique no NPC (`setupNpcs` / `handleWorldClick` -> `openNpcDialog` / evento `npc_interact`).
  - **socketHandlers.js:** `2886: if (!npcKey && gq.id === "q_barao_world_boss") npcKey = "baraosangrento"; | 4000: sprite_key: "baraosangrento", | 4037: VALUES (?, 'cacadas', 'Cerco ao World Boss', 'Nv. 1+', 1, 99, 'Enfrente o World Boss em Kaer Morhen e retorne ao Barão Sanguinário.', 'Um te`

#### NPC: Crach an Craite (`crach`)
- **Posição em `pomarbranco`:** x=20, y=15 | **Sprite:** `crach`
- **Quests vinculadas (0):** Nenhuma
- **Loja (`shop_items`):** Não possui loja
- **Fluxo de Interação:**
  - **GameScene.js:** clique no NPC (`setupNpcs` / `handleWorldClick` -> `openNpcDialog` / evento `npc_interact`).
  - **socketHandlers.js:** `921: const tr = currentPlayer.flags?.crach_training; | 4100: socket.on("crach_train_info", async () => { | 4102: const rates = gameData.getSetting("crach_training_rates_json", { | 4112: socket.emit("crach_train_data", { | 4115: activeTraining: currentPlayer.flags?.crach_training || null | 4119: socket.on("crach_train_start", async ({ heroId, hours } = {}) => { | 4122: const rates = gameData.getSetting("crach_training_rates_json", { | 4129: if (!cfg) return socket.emit("crach_train_result", { ok: false, text: "Duração de treino inválida (escolha 2, 4, 8 ou 12 horas)." });`

#### NPC: Gaunter O'Dimm (`gaunter`)
- **Posição em `pomarbranco`:** x=24, y=14 | **Sprite:** `gaunter`
- **Quests vinculadas (0):** Nenhuma
- **Loja (`shop_items`):** Não possui loja
- **Fluxo de Interação:**
  - **GameScene.js:** clique no NPC (`setupNpcs` / `handleWorldClick` -> `openNpcDialog` / evento `npc_interact`).
  - **socketHandlers.js:** `3430: socket.on("gaunter_meta_inspect", async () => { | 3458: socket.emit("gaunter_meta_result", { text }); | 3464: socket.on("gaunter_riddle_get", () => { | 3468: if (f.gaunter_riddle_blocked_date === today) { | 3469: return socket.emit("gaunter_riddle_data", { | 3474: const riddles = gameData.getSetting("gaunter_riddles_json", []); | 3476: return socket.emit("gaunter_riddle_data", { blocked: true, message: "Nenhum enigma configurado no momento." }); | 3478: if (f.gaunter_riddle_date !== today) {`
- **Mecânica Ativa:** Pactos e troca de Cartas de Gwent / Fragmentos Élficos (`gaunter_*` em `socketHandlers.js` / `GameEngine.js`).

#### NPC: Éibhear Hattori (`hathori`)
- **Posição em `pomarbranco`:** x=14, y=13 | **Sprite:** `hathori`
- **Quests vinculadas (2):** `q_deliver_penas_hathori` (Penas de Harpia para Flechas Élficas), `q_deliver_ferro_hattori` (Ferro para a Forja de Hattori)
- **Loja (`shop_items`):** 43 itens configurados (ex.: mat_vermillion, mat_lingote_aco_negro, mat_vitriol, mat_rubedo, mat_eter)
- **Fluxo de Interação:**
  - **GameScene.js:** clique no NPC (`setupNpcs` / `handleWorldClick` -> `openNpcDialog` / evento `npc_interact`).
- **Mecânica Ativa:** Abre `#modal-hattori-forge` via `hattori_open` / `hattori_data`; permite Aprimorar (`hattori_upgrade_weapon`), Reparar (`hattori_repair_weapon`), Desmontar (`hattori_dismantle_weapon`), Vender (`hattori_sell_weapon`) e Loja de Equipamentos/Materiais (`npc_shop_open` -> `shop_buy`).

#### NPC: Tomira (`tomira`)
- **Posição em `pomarbranco`:** x=10, y=18 | **Sprite:** `tomira`
- **Quests vinculadas (0):** Nenhuma
- **Loja (`shop_items`):** 31 itens configurados (ex.: food_pao, food_baguete, food_carne, food_vinho, food_destilado_anao)
- **Fluxo de Interação:**
  - **GameScene.js:** clique no NPC (`setupNpcs` / `handleWorldClick` -> `openNpcDialog` / evento `npc_interact`).
- **Mecânica Ativa:** Loja de Alquimia/Consumíveis/Bombas (`npc_shop_open` -> `shop_buy` / `shop_sell`). 31 itens configurados.

#### NPC: Vernon Roche (`vernonroche`)
- **Posição em `pomarbranco`:** x=34, y=8 | **Sprite:** `vernonroche`
- **Quests vinculadas (11):** `q_roche_00` (Patrulha Inicial), `q_roche_01` (Caça aos Lobos), `q_roche_02` (Limpeza na Ilha), `q_roche_03` (Espectros de Midcopse), `q_roche_04` (Asas sobre as Ruínas), `q_roche_05` (Cemitério Profanado), `q_roche_06` (Fera de Byways), `q_roche_07` (Praga da Mina) ... (+3)
- **Loja (`shop_items`):** Não possui loja
- **Fluxo de Interação:**
  - **GameScene.js:** clique no NPC (`setupNpcs` / `handleWorldClick` -> `openNpcDialog` / evento `npc_interact`).

#### NPC: Ves (`ves`)
- **Posição em `pomarbranco`:** x=1, y=8 | **Sprite:** `ves`
- **Quests vinculadas (3):** `q_ves_daily_encruzilhadadopomar` (Treino em Encruzilhada do Pomar), `q_ves_daily_ilhatarrafa` (Treino em Ilha Tarrafa), `q_deliver_peles_ves` (Peles de Lobo para os Listras Azuis)
- **Loja (`shop_items`):** Não possui loja
- **Fluxo de Interação:**
  - **GameScene.js:** clique no NPC (`setupNpcs` / `handleWorldClick` -> `openNpcDialog` / evento `npc_interact`).
  - **socketHandlers.js:** `2885: if (!npcKey && String(gq.id || "").startsWith("q_ves_")) npcKey = "ves"; | 2907: if (f.ves_daily_date !== today && npcIndicators.ves !== "turn_in") { | 3076: } else if (String(questId).startsWith("q_ves_daily_")) { | 3078: currentPlayer.flags.ves_daily_date = getBrtResetKey(); | 3079: currentPlayer.flags.ves_daily_done = true; | 3357: socket.on("ves_daily_interact", async () => { | 3362: if (f.ves_daily_date === today && f.ves_daily_done) { | 3363: return socket.emit("ves_daily_result", {`
- **Mecânica Ativa:** NPC de missões/diálogo e entrega de contratos (`quest_accept`, `quest_turn_in`).

#### NPC: Vesemir (`vesemir`)
- **Posição em `pomarbranco`:** x=18, y=15 | **Sprite:** `vesemir`
- **Quests vinculadas (10):** `q_vesemir_01` (A Besta de Pomar Branco), `q_vesemir_03` (Jenny dos Bosques), `q_vesemir_04` (O Gritador), `q_vesemir_05` (A Viúva Alegre), `q_vesemir_06` (O Mistério dos Assassinatos de Byways), `q_vesemir_07` (O Irmão Desaparecido), `q_vesemir_08` (O Carvalho Sussurrante), `q_vesemir_09` (Retorno ao Pântano Retorcido) ... (+2)
- **Loja (`shop_items`):** Não possui loja
- **Fluxo de Interação:**
  - **GameScene.js:** clique no NPC (`setupNpcs` / `handleWorldClick` -> `openNpcDialog` / evento `npc_interact`).
  - **socketHandlers.js:** `3102: const VESEMIR_NEXT_MAP = { | 3103: q_vesemir_01: "ilhatarrafa", | 3104: q_vesemir_02: "midcopse", | 3105: q_vesemir_03: "ruinascarbonizadas", | 3106: q_vesemir_04: "lindenvale", | 3107: q_vesemir_05: "byways", | 3108: q_vesemir_06: "minadoirmao", | 3109: q_vesemir_07: "carvalhoancestral",`
- **Mecânica Ativa:** NPC de missões/diálogo e entrega de contratos (`quest_accept`, `quest_turn_in`).

#### NPC: Vimme Vivaldi (`vivaldi`)
- **Posição em `pomarbranco`:** x=9, y=5 | **Sprite:** `vivaldi`
- **Quests vinculadas (0):** Nenhuma
- **Loja (`shop_items`):** Não possui loja
- **Fluxo de Interação:**
  - **GameScene.js:** clique no NPC (`setupNpcs` / `handleWorldClick` -> `openNpcDialog` / evento `npc_interact`).

---

## 2. Raio-X Profundo da Forja do Hattori (`hattori_*`)

### 2.1 Resposta Objetiva sobre o Funcionamento Atual
- **Como funciona hoje:** O Hattori **ainda usa custo fixo automático por nível (`+1..+10`) e raridade (`common..legendary` = `1..8` materiais)** definido em `getHattoriUpgradeSpec` (`socketHandlers.js`), onde o tipo de equipamento escolhe automaticamente o material obrigatório (`Vitriol` 40% para botas, `Rubedo` 35% para amuletos, `Prata Meteórica` 40% para armaduras/gibões, `Lingote de Aço Negro` 25% ou checkbox `Lingote de Meteorito` 40% para armas) + um `<select>` opcional de catalisador (`Vermillion` +2% ou `Éter` +5%).
- **Ele NÃO possui ainda** uma janela/seletor onde o jogador escolhe livremente múltiplos materiais da mochila para somar a % de sucesso progressivamente até 100% (ou arriscar com % menor).

### 2.2 Os 7 Materiais Ligados no Código e seus `item_id` em `items`

| `item_id` | Nome em `items` | Raridade | Valor | Ligado em `socketHandlers.js`? |
|---|---|---|---:|---|
| `mat_eter` | Éter | `rare` | 650g | Sim |
| `mat_vermillion` | Vermillion | `uncommon` | 320g | Sim |
| `mat_vitriol` | Vitriol | `rare` | 540g | Sim |
| `mat_rubedo` | Rubedo | `rare` | 580g | Sim |
| `mat_prata_meteorica` | Prata Meteórica | `epic` | 950g | Sim |
| `mat_lingote_aco_negro` | Lingote de Aço Negro | `uncommon` | 420g | Sim |
| `mat_lingote_meteorito` | Lingote de Meteorito | `epic` | 1250g | Sim |

### 2.3 Código Real — `socketHandlers.js` (L4257–L4510)

```js
4257:     const HATTORI_FORGE_MATS = [
4258:       "mat_eter", "mat_vermillion", "mat_vitriol", "mat_rubedo",
4259:       "mat_prata_meteorica", "mat_lingote_aco_negro", "mat_lingote_meteorito"
4260:     ];
4261:     const HATTORI_UPGRADE_TIERS = [
4262:       null,
4263:       { gold: 180 }, { gold: 300 }, { gold: 480 }, { gold: 720 }, { gold: 1050 },
4264:       { gold: 1450 }, { gold: 1950 }, { gold: 2600 }, { gold: 3500 }, { gold: 4800 }
4265:     ];
4266:     const isHattoriWeapon = (it) => {
4267:       const sl = String(it?.equip_slot || "").toLowerCase();
4268:       const t = String(it?.type || "").toLowerCase();
4269:       return ["weapon", "armor", "boots", "accessory"].includes(t)
4270:         || ["weapon", "weapon_any", "mainhand", "offhand", "ranged", "arma_primaria", "arma_secundaria", "arma_alcance", "armor", "vestimenta", "boots", "botas", "acessorio_1", "acessorio_2", "accessory"].includes(sl)
4271:         || sl.includes("weapon") || sl.includes("arma") || sl.includes("sword") || sl.includes("espada");
4272:     };
4273:     const HATTORI_MAT_LABELS = {
4274:       mat_eter: "Éter (+5% sucesso)",
4275:       mat_vermillion: "Vermillion (+2% sucesso)",
4276:       mat_vitriol: "Vitriol",
4277:       mat_rubedo: "Rubedo",
4278:       mat_prata_meteorica: "Prata Meteórica",
4279:       mat_lingote_aco_negro: "Lingote de Aço Negro",
4280:       mat_lingote_meteorito: "Lingote de Meteorito"
4281:     };
4282:     const getForgeMatName = (matId) => {
4283:       const tplName = gameData.items.get(matId)?.name;
4284:       if (tplName && !String(tplName).startsWith("mat_")) return tplName;
4285:       return HATTORI_MAT_LABELS[matId] || String(matId || "Material").replace(/^mat_/, "").replace(/_/g, " ");
4286:     };
4287:     const HATTORI_RARITY_MATS = {
4288:       common: { matQty: 1, goldMult: 1.0 },
4289:       uncommon: { matQty: 2, goldMult: 1.25 },
4290:       rare: { matQty: 3, goldMult: 1.5 },
4291:       epic: { matQty: 5, goldMult: 1.85 },
4292:       legendary: { matQty: 8, goldMult: 2.25 }
4293:     };
4294:     const getHattoriUpgradeSpec = (weapon, targetLevel, inv = [], opts = {}) => {
4295:       const base = HATTORI_UPGRADE_TIERS[targetLevel];
4296:       if (!base) return null;
4297:       const rarKey = String(weapon?.rarity || "common").toLowerCase();
4298:       const rarSpec = HATTORI_RARITY_MATS[rarKey] || HATTORI_RARITY_MATS.common;
4299:       const sl = String(weapon?.equip_slot || "").toLowerCase();
4300:       const t = String(weapon?.type || "").toLowerCase();
4301:       let matId = "mat_lingote_aco_negro";
4302:       let baseChance = 25;
4303:       let isWeaponSlot = false;
4304:       if (t === "boots" || sl === "botas" || sl === "boots") {
4305:         matId = "mat_vitriol";
4306:         baseChance = 40;
4307:       } else if (t === "accessory" || sl.includes("acessorio") || sl.includes("amulet")) {
4308:         matId = "mat_rubedo";
4309:         baseChance = 35;
4310:       } else if (t === "armor" || sl === "vestimenta" || sl === "armor") {
4311:         matId = "mat_prata_meteorica";
4312:         baseChance = 40;
4313:       } else {
4314:         isWeaponSlot = true;
4315:         matId = opts.useMeteorite ? "mat_lingote_meteorito" : "mat_lingote_aco_negro";
4316:         baseChance = opts.useMeteorite ? 40 : 25;
4317:       }
4318:       const matOwned = inv.filter((i) => i.item_id === matId).reduce((acc, i) => acc + Number(i.quantity || 0), 0);
4319:       const meteoriteOwned = inv.filter((i) => i.item_id === "mat_lingote_meteorito").reduce((acc, i) => acc + Number(i.quantity || 0), 0);
4320:       const eterOwned = inv.filter((i) => i.item_id === "mat_eter").reduce((acc, i) => acc + Number(i.quantity || 0), 0);
4321:       const vermillionOwned = inv.filter((i) => i.item_id === "mat_vermillion").reduce((acc, i) => acc + Number(i.quantity || 0), 0);
4322:       return {
4323:         targetLevel,
4324:         rarity: rarKey,
4325:         gold: Math.round(base.gold * rarSpec.goldMult),
4326:         matId,
4327:         matName: getForgeMatName(matId),
4328:         matQty: rarSpec.matQty,
4329:         matOwned,
4330:         isWeaponSlot,
4331:         meteoriteOwned,
4332:         eterOwned,
4333:         vermillionOwned,
4334:         chance: baseChance,
4335:         bonusPreviewPct: targetLevel * 12
4336:       };
4337:     };
4338:     const buildHattoriPayload = (player) => {
4339:       const inv = player.inventory || [];
4340:       const weapons = inv.filter(isHattoriWeapon).map((w) => {
4341:         const dur = Number(w.durability ?? 100);
4342:         const maxDur = Number(w.max_durability ?? 100);
4343:         const upg = Math.max(0, Math.min(10, Number(w.upgrade_level || 0)));
4344:         const nextSpec = upg < 10 ? getHattoriUpgradeSpec(w, upg + 1, inv) : null;
4345:         const sellPrice = Math.max(15, Math.round(Number(w.value || 40) * 0.45) + upg * 20);
4346:         const repairCost = dur < maxDur ? Math.max(10, Math.round((maxDur - dur) * 1.5)) : 0;
4347:         const sl = String(w.equip_slot || "").toLowerCase();
4348:         const isArmorOrBoots = ["armor", "boots"].includes(String(w.type || "").toLowerCase()) || ["armor", "vestimenta", "boots", "botas"].includes(sl);
4349:         const tpl = gameData.items.get(w.item_id);
4350:         return {
4351:           inventoryId: w.id,
4352:           itemId: w.item_id,
```

### 2.4 Código Real — `hattori_upgrade_weapon` (`socketHandlers.js`)

```js
4445: 
4446:     socket.on("hattori_upgrade_weapon", async ({ inventoryId, catalystId = null, useMeteorite = false } = {}) => {
4447:       if (!currentPlayer || !inventoryId) return;
4448:       return withPlayerLock(currentPlayer.id, async () => {
4449:         const w = (currentPlayer.inventory || []).find((i) => i.id === inventoryId && isHattoriWeapon(i));
4450:         if (!w) return socket.emit("hattori_result", { ok: false, text: "Equipamento não encontrado." });
4451:         const curLvl = Math.max(0, Math.min(10, Number(w.upgrade_level || 0)));
4452:         if (curLvl >= 10) return socket.emit("hattori_result", { ok: false, text: "Este equipamento já atingiu o aprimoramento máximo (+10)!" });
4453:         const tier = getHattoriUpgradeSpec(w, curLvl + 1, currentPlayer.inventory || [], { useMeteorite: Boolean(useMeteorite) });
4454:         if (Number(currentPlayer.gold || 0) < tier.gold) {
4455:           return socket.emit("hattori_result", { ok: false, text: `Ouro insuficiente (${tier.gold} Coroas necessárias).` });
4456:         }
4457:         const matRow = (currentPlayer.inventory || []).find((i) => i.item_id === tier.matId && Number(i.quantity || 0) >= tier.matQty);
4458:         const matName = getForgeMatName(tier.matId);
4459:         if (!matRow) {
4460:           return socket.emit("hattori_result", { ok: false, text: `Material insuficiente: requer ${tier.matQty}x ${matName}.` });
4461:         }
4462:         // Catalisador opcional: Éter (+5%) ou Vermillion (+2%)
4463:         let catalystBonus = 0;
4464:         let catRow = null;
4465:         if (catalystId === "mat_eter" || catalystId === "mat_vermillion") {
4466:           catRow = (currentPlayer.inventory || []).find((i) => i.item_id === catalystId && Number(i.quantity || 0) >= 1);
4467:           if (!catRow) return socket.emit("hattori_result", { ok: false, text: `Você não possui ${getForgeMatName(catalystId)} para usar como catalisador.` });
4468:           catalystBonus = catalystId === "mat_eter" ? 5 : 2;
4469:         }
4470:         // Consome material atomicamente + catalisador + ouro
4471:         if (Number(matRow.quantity) > tier.matQty) {
4472:           const mUpd = await db.execute({ sql: "UPDATE inventory SET quantity = quantity - ? WHERE id = ? AND quantity >= ?", args: [tier.matQty, matRow.id, tier.matQty] });
4473:           if (Number(mUpd.rowsAffected || 0) !== 1) return socket.emit("hattori_result", { ok: false, text: "Material insuficiente." });
4474:         } else {
4475:           const mDel = await db.execute({ sql: "DELETE FROM inventory WHERE id = ? AND quantity >= ?", args: [matRow.id, tier.matQty] });
4476:           if (Number(mDel.rowsAffected || 0) !== 1) return socket.emit("hattori_result", { ok: false, text: "Material insuficiente." });
4477:         }
4478:         if (catRow) {
4479:           if (Number(catRow.quantity) > 1) {
4480:             await db.execute({ sql: "UPDATE inventory SET quantity = quantity - 1 WHERE id = ? AND quantity >= 1", args: [catRow.id] });
4481:           } else {
4482:             await db.execute({ sql: "DELETE FROM inventory WHERE id = ?", args: [catRow.id] });
4483:           }
4484:         }
4485:         currentPlayer.gold -= tier.gold;
4486:         currentPlayer.markDirty?.("gold");
4487: 
4488:         const finalChance = Math.min(95, tier.chance + catalystBonus);
4489:         const roll = Math.random() * 100;
4490:         const success = roll <= finalChance;
4491:         if (success) {
4492:           const nextLvl = curLvl + 1;
4493:           await db.execute({ sql: "UPDATE inventory SET upgrade_level = ? WHERE id = ? AND character_id = ?", args: [nextLvl, w.id, currentPlayer.id] });
4494:           w.upgrade_level = nextLvl;
4495:         }
4496:         await PersistenceManager.savePlayer(currentPlayer, { force: true });
4497:         currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
4498:         currentPlayer.recalculateStats();
4499:         socket.emit("self_stats", currentPlayer.toSelfStats());
4500:         socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
4501:         socket.emit("hattori_data", buildHattoriPayload(currentPlayer));
4502:         socket.emit("hattori_result", {
4503:           ok: success,
4504:           text: success
4505:             ? `🔥 Forja concluída (${finalChance}%)! "${w.name}" agora é +${curLvl + 1} (+${(curLvl + 1) * 12}% bônus)!`
4506:             : `💨 A forja falhou (${finalChance}% de chance). Os materiais foram consumidos, mas "${w.name}" permanece em +${curLvl}.`
4507:         });
4508:       });
4509:     });
4510: 
```

### 2.5 Código Real — `#modal-hattori-forge` (`UIManager.js` L3219–L3323)

```js
3219:     this.socket.on("hattori_data", (data = {}) => {
3220:       this.closeNpcDialog?.();
3221:       this._lastHattoriData = data;
3222:       let overlay = document.getElementById("modal-hattori-forge");
3223:       if (!overlay) {
3224:         overlay = document.createElement("div");
3225:         overlay.id = "modal-hattori-forge";
3226:         overlay.className = "modal-overlay";
3227:         overlay.style.cssText = "position:fixed; inset:0; background:rgba(0,0,0,0.78); z-index:9200; display:flex; align-items:center; justify-content:center; padding:10px;";
3228:         document.body.appendChild(overlay);
3229:       }
3230:       overlay.classList.remove("hidden");
3231:       overlay.style.display = "flex";
3232:       const weapons = data.weapons || [];
3233:       if (!this._selectedHattoriId || !weapons.some((w) => w.inventoryId === this._selectedHattoriId)) {
3234:         this._selectedHattoriId = weapons[0]?.inventoryId || null;
3235:       }
3236:       const renderHattori = () => {
3237:         const sel = weapons.find((w) => w.inventoryId === this._selectedHattoriId) || weapons[0] || null;
3238:         const coin = `<span class="tw-coin-dot"></span>`;
3239:         const leftHtml = weapons.length === 0
3240:           ? `<div style="padding:18px; text-align:center; color:#a0aec0; font-size:0.8rem;">Nenhum equipamento (arma, armadura ou bota) no alforje.</div>`
3241:           : weapons.map((w) => {
3242:               const active = sel && w.inventoryId === sel.inventoryId;
3243:               return `
3244:                 <button type="button" class="hattori-select-row" data-id="${escapeHtml(w.inventoryId)}" style="width:100%; display:flex; align-items:center; gap:9px; padding:7px 9px; margin-bottom:6px; border-radius:6px; text-align:left; cursor:pointer; background:${active ? "rgba(74,52,22,0.96)" : "rgba(18,14,10,0.9)"}; border:1.5px solid ${active ? "#f6e05e" : "#4a3828"};">
3245:                   ${this.renderItemIconHtml(w.iconUrl || "⚔️", w.name, 34)}
3246:                   <div style="min-width:0; flex:1;">
3247:                     <div style="color:#f5ebd6; font-size:0.78rem; font-weight:700; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(w.name)} ${w.upgradeLevel > 0 ? `<span style="color:#f6e05e;">+${w.upgradeLevel}</span>` : ""}</div>
3248:                     <div style="font-size:0.66rem; color:#a0aec0;">Dur: <b style="color:${w.durability <= 0 ? "#fc8181" : "#e2e8f0"};">${w.durability}/${w.maxDurability}</b> ${w.equipped ? `• <span style="color:#68d391;">Equipado</span>` : ""}</div>
3249:                   </div>
3250:                 </button>
3251:               `;
3252:             }).join("");
3253: 
3254:         let rightHtml = `<div style="padding:20px; text-align:center; color:#a0aec0; font-size:0.82rem;">Selecione um equipamento à esquerda para aprimorar, reparar, desmontar ou vender.</div>`;
3255:         if (sel) {
3256:           const statLbl = sel.isArmorOrBoots ? "DEF / HP" : "ATK / MAT";
3257:           const curPct = sel.upgradeLevel * 12;
3258:           const nu = sel.nextUpgrade;
3259:           const hasMat = nu ? Number(nu.matOwned || 0) >= Number(nu.matQty || 1) : false;
3260:           const hasGold = nu ? Number(data.gold || 0) >= Number(nu.gold || 0) : false;
3261:           rightHtml = `
3262:             <div style="display:flex; align-items:center; gap:12px; border-bottom:1px solid #3d2c1c; padding-bottom:10px; margin-bottom:10px;">
3263:               ${this.renderItemIconHtml(sel.iconUrl || "⚔️", sel.name, 48)}
3264:               <div>
3265:                 <div style="color:#f6e05e; font-size:0.95rem; font-weight:800;">${escapeHtml(sel.name)} ${sel.upgradeLevel > 0 ? `+${sel.upgradeLevel}` : ""}</div>
3266:                 <div style="font-size:0.72rem; color:#cbd5e0;">Raridade: <b>${escapeHtml(String(sel.rarity || "common").toUpperCase())}</b> • Durabilidade: <b>${sel.durability}/${sel.maxDurability}</b></div>
3267:               </div>
3268:             </div>
3269:             <div style="background:rgba(22,16,11,0.92); border:1px solid #4a3828; border-radius:6px; padding:10px; margin-bottom:12px; font-size:0.78rem; line-height:1.5;">
3270:               <div>Bônus atual: <b style="color:#68d391;">+${curPct}% ${statLbl}</b></div>
3271:               ${nu ? `
3272:                 <div>Próximo nível (+${nu.targetLevel}): <b style="color:#f6e05e;">+${nu.bonusPreviewPct}% ${statLbl}</b> (Chance base: <b>${nu.chance}%</b>)</div>
3273:                 <div style="margin-top:6px;">Custo: ${coin} <b style="color:${hasGold ? "#f6e05e" : "#fc8181"};">${nu.gold} Coroas</b></div>
3274:                 <div>Material: <b style="color:${hasMat ? "#68d391" : "#fc8181"};">${escapeHtml(nu.matName)}: ${nu.matOwned}/${nu.matQty}</b></div>
3275:                 ${nu.isWeaponSlot ? `
3276:                   <label style="display:flex;align-items:center;gap:6px;margin-top:6px;font-size:0.73rem;color:#90cdf4;cursor:pointer;">
3277:                     <input type="checkbox" id="hattori-use-meteorite" ${this._hattoriUseMeteorite ? "checked" : ""}>
3278:                     Usar Lingote de Meteorito (40% base · possui ${nu.meteoriteOwned || 0})
3279:                   </label>
3280:                 ` : ""}
3281:                 <div style="margin-top:6px;display:flex;align-items:center;gap:6px;font-size:0.73rem;">
3282:                   <span>Catalisador:</span>
3283:                   <select id="hattori-catalyst-select" style="background:#1c150f;color:#f6e05e;border:1px solid #6b4e2b;border-radius:4px;padding:2px 6px;font-size:0.73rem;">
3284:                     <option value="">Nenhum (+0%)</option>
3285:                     <option value="mat_vermillion" ${this._hattoriCatalyst === "mat_vermillion" ? "selected" : ""}>Vermillion (+2% · possui ${nu.vermillionOwned || 0})</option>
3286:                     <option value="mat_eter" ${this._hattoriCatalyst === "mat_eter" ? "selected" : ""}>Éter (+5% · possui ${nu.eterOwned || 0})</option>
3287:                   </select>
3288:                 </div>
3289:               ` : `<div style="color:#68d391; font-weight:700; margin-top:4px;">✨ Equipamento no nível máximo (+10)!</div>`}
3290:             </div>
3291:             <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
3292:               ${nu ? `<button type="button" class="hattori-act" data-act="upgrade" data-id="${escapeHtml(sel.inventoryId)}" style="padding:8px 10px; font-size:0.78rem; font-weight:700; background:#b7791f; color:#fff; border:1px solid #f6e05e; border-radius:5px; cursor:pointer;">🔥 Aprimorar (+${nu.targetLevel})</button>` : `<button type="button" disabled style="padding:8px 10px; font-size:0.78rem; background:#2d3748; color:#a0aec0; border:none; border-radius:5px;">✨ Máximo</button>`}
3293:               <button type="button" class="hattori-act" data-act="repair" data-id="${escapeHtml(sel.inventoryId)}" ${sel.repairCost <= 0 ? "disabled" : ""} style="padding:8px 10px; font-size:0.78rem; font-weight:700; background:#2b6cb0; color:#fff; border:none; border-radius:5px; cursor:pointer; opacity:${sel.repairCost > 0 ? 1 : 0.45};">🛠️ Reparar (${sel.repairCost}g)</button>
3294:               <button type="button" class="hattori-act" data-act="dismantle" data-id="${escapeHtml(sel.inventoryId)}" ${sel.equipped ? "disabled" : ""} style="padding:8px 10px; font-size:0.78rem; font-weight:700; background:#744210; color:#fff; border:none; border-radius:5px; cursor:pointer; opacity:${sel.equipped ? 0.45 : 1};">⚒️ Desmontar</button>
3295:               <button type="button" class="hattori-act" data-act="sell" data-id="${escapeHtml(sel.inventoryId)}" ${sel.equipped ? "disabled" : ""} style="padding:8px 10px; font-size:0.78rem; font-weight:700; background:#9b2c2c; color:#fff; border:none; border-radius:5px; cursor:pointer; opacity:${sel.equipped ? 0.45 : 1};">Vender (${sel.sellPrice}g)</button>
3296:             </div>
3297:           `;
3298:         }
3299: 
3300:         overlay.innerHTML = `
3301:           <div class="modal-window" style="width:96vw; max-width:740px; max-height:90dvh; overflow-y:auto; background:#14100c; border:2px solid #c89b3c; border-radius:8px; padding:14px; color:#f0e6d2;">
3302:             <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #3d2c1c; padding-bottom:8px; margin-bottom:10px;">
3303:               <div>
3304:                 <h3 style="margin:0; color:#ecc94b; font-size:1rem;">⚒️ Forja de Hattori — Mestre Ferreiro</h3>
3305:                 <div style="font-size:0.78rem; color:#f6e05e; margin-top:2px;">${coin} <b>${Number(data.gold || 0).toLocaleString()} Coroas</b></div>
3306:               </div>
3307:               <button type="button" id="btn-close-hattori" style="min-width:36px; min-height:36px; background:#2d2015; color:#f0e6d2; border:1px solid #c89b3c; border-radius:5px; cursor:pointer;">✕</button>
3308:             </div>
3309:             <div class="hattori-forge-split">
3310:               <div style="max-height:330px; overflow-y:auto; padding-right:4px;">${leftHtml}</div>
3311:               <div style="background:rgba(12,9,6,0.92); border:1px solid #5a4228; border-radius:6px; padding:12px;">${rightHtml}</div>
3312:             </div>
3313:           </div>
3314:         `;
3315:         overlay.querySelector("#btn-close-hattori")?.addEventListener("click", () => {
3316:           overlay.classList.add("hidden");
3317:           overlay.style.display = "none";
3318:         });
3319:         overlay.querySelectorAll(".hattori-select-row").forEach((rBtn) => {
3320:           rBtn.addEventListener("click", () => {
3321:             this._selectedHattoriId = rBtn.dataset.id;
3322:             renderHattori();
3323:           });
```

---

## 3. Raio-X do Arminho & Base para o Laboratório Alquímico

### 3.1 Estado Atual do NPC `arminho`
- **Quests de `arminho`:** `q_arminho_01` (Caçada Rápida: Encruzilhada do Pomar (5x)), `q_arminho_03` (Caçada Rápida: Midcopse (5x)), `q_deliver_po_espectro_arminho` (Pó de Espectro para Rituais Druídicos), `q_deliver_prata_vesemir` (Cérebros de Afogador para Vesemir), `q_arminho_04` (Caçada Rápida: Ruínas Carbonizadas (5x)), `q_deliver_madeira_arminho` (Celidônia para o Ritual de Arminho), `q_arminho_05` (Caçada Rápida: Lindenvale (5x)), `q_arminho_06` (Caçada Rápida: Byways (5x)), `q_arminho_07` (Caçada Rápida: Mina do Irmão Desaparecido (5x)), `q_arminho_08` (Caçada Rápida: Carvalho Ancestral (5x)), `q_arminho_09` (Caçada Rápida: Pântano Retorcido (5x)), `q_arminho_10` (Caçada Rápida: Poleiro do Corvo (5x)), `q_arminho_02` (Caçada Rápida: Ilha Tarrafa (5x))
- **Referências em `GameScene.js`:** 1019: const targetPx = cleanKey === "arminho" ? Math.round(TARGET_HUMAN_PX * 1.18) : TARGET_HUMAN_PX; | 2572: if (!qNpc && qid.startsWith("q_arminho_")) qNpc = "arminho"; | 3089: } else if (act === "arminho_heal") { | 3090: this.socket?.once("arminho_heal_result", (res) => { | 3097: options: [{ text: "Obrigado, Arminho.", action: "goto_page", target: "page_intro" }], | 3102: this.socket?.emit("arminho_heal"); | 3120: } else if (act === "arminho_collect") { | 3121: this.socket?.once("arminho_collect_data", ({ quests = [] } = {}) => { | 3162: this.socket?.emit("arminho_collect_list");
- **Referências em `UIManager.js`:** Nenhuma referência específica (usa modal genérico de NPC/quests)
- **Referências em `socketHandlers.js`:** 4054: // 5. ARMINHO: Cura 100% PV + Coleta nos 10 Mapas Desbloqueados | 4055: socket.on("arminho_heal", () => { | 4058: return socket.emit("arminho_heal_result", { ok: false, text: "Que estranho... minha magia de cura recua diante de uma sombra de espelho sobr | 4063: socket.emit("arminho_heal_result", { ok: true, text: "Que a brisa de Skellige feche suas feridas, bruxo. Sua vitalidade e energia estão 100% | 4093: socket.on("arminho_collect_list", async () => { | 4095: const rs = await db.execute("SELECT id, title, description, map_id FROM game_quests WHERE id LIKE 'q_arminho_%' ORDER BY min_level ASC"); | 4096: socket.emit("arminho_collect_data", { quests: rs.rows || [] });

### 3.2 Os 10 Materiais Alquímicos em `items`

| `item_id` | Nome | Raridade | Valor | `stat_bonus` |
|---|---|---|---:|---|
| `alch_coracao_monstro` | Coração de Monstro | `uncommon` | 160g | `{"alchemy_bonus":4}` |
| `alch_cerebro_monstro` | Cérebro de Monstro | `uncommon` | 130g | `{"alchemy_bonus":3}` |
| `alch_olho_monstro` | Olho de Monstro | `common` | 95g | `{"alchemy_bonus":2}` |
| `alch_sangue_monstro` | Sangue de Monstro | `common` | 65g | `{"alchemy_bonus":1}` |
| `alch_couro_monstro` | Couro de Monstro | `uncommon` | 190g | `{"alchemy_bonus":5}` |
| `alch_essencia_magica` | Essência Mágica | `rare` | 260g | `{"alchemy_bonus":6}` |
| `alch_trofeu_monstro` | Troféu de Monstro | `rare` | 420g | `{"alchemy_bonus":8}` |
| `alch_mutagenico_vermelho` | Mutagênico Vermelho | `epic` | 850g | `{"alchemy_bonus":12}` |
| `alch_mutagenico_azul` | Mutagênico Azul | `epic` | 980g | `{"alchemy_bonus":14}` |
| `alch_mutagenico_verde` | Mutagênico Verde | `legendary` | 1150g | `{"alchemy_bonus":15}` |

### 3.3 Suporte Técnico Atual para Mecânicas do Laboratório do Arminho
- **Item `Elixir Élfico`:** **NÃO existe em `items`** (precisará ser criado ao implementar o laboratório).
- **Aura/Brilho colorido temporário no sprite do jogador (`verde`, `azul`, `lilás`, `preta`):** Não existe sistema genérico de aura colorida no sprite do jogador ainda. Em `GameScene.js` há apenas `setTint` pontual de debuffs/Poção e `keira_dome` (`this.add.circle` pulsante); será simples adicionar um campo `activeAura` no snapshot do jogador e renderizar um halo/brilho em `GameScene.js`.
- **Invocação de mascote/monstro aliado (Aura de Necromancia):** `Monster.js` / `GameEngine.js` / `GameScene.js` já possuem a propriedade `ownerPlayerId` em monstros (usada em duelos/invocações para isolar alvo), mas **ainda não há IA de monstro aliado seguindo o `ownerPlayerId` e atacando os inimigos dele** — precisará ser adicionada na implementação do Arminho.
  - Achados no código (`Player.js`): `Nenhum`
  - Achados no código (`GameEngine.js`): `646: if (monster.isTemporarySummon && monster.summonExpiresAt > 0 && now >= monster.summonExpiresAt) { | 1169: if (monster.isTemporarySummon) { | 1382: const ownerSock = killerPlayer?.socketId || this.findPlayerById(monster.ownerPlayerId)?.socketId; | 1480: // Restaura Party automaticamente se o jogador reconectar dentro da carência de 90s (mobile) | 1716: if (mon.ownerPlayerId && mon.ownerPlayerId !== viewer.id) continue; | 2086: // Formata YYYY-MM-DD HH:MM no fuso de Brasília para não repetir após restart no mesmo minuto`
  - Achados no código (`GameScene.js`): `159: this.vfx?.playStanceAuraPulse(this.localPlayerSprite.x, this.localPlayerSprite.y, cfg.tint || 0xffd700); | 160: this.localPlayerSprite.setTint(cfg.tint || 0xffd700); | 419: this.vfx?.playStanceAuraPulse(other.x, other.y, stData.tint || 0xffd700); | 420: other.setTint(stData.tint || 0xffd700); | 956: const aura = this.add.circle(sprite.x, sprite.y - 16, 24, 0xffd700, 0.25).setDepth(sprite.depth - 1); | 958: targets: aura,`
