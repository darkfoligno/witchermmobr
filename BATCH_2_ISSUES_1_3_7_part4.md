// FILE: public/js/ui/UIManager.js (L4024-L4095)
 selectNoticeContract(q) {
 if (!q) return;
 this.selectedNotice = q;
 const emptyState = document.getElementById("notice-empty-state");
 const activeView = document.getElementById("notice-active-view");
 if (emptyState) emptyState.classList.add("hidden");
 if (activeView) activeView.classList.remove("hidden");
 const lvlEl = document.getElementById("notice-view-level");
 const catEl = document.getElementById("notice-view-category");
 const titleEl = document.getElementById("notice-view-title");
 const loreEl = document.getElementById("notice-view-lore");
 const objEl = document.getElementById("notice-view-objectives");
 const rewEl = document.getElementById("notice-view-rewards");
 const trackBtn = document.getElementById("btn-track-notice");
 const cq = (this.characterQuestProgress || {})[q.id];
 const progress = Number(cq?.progress || 0);
 const targetCount = Math.max(1, Number(cq?.target_count || q.target_count || 1));
 const isAccepted = Boolean(cq && cq.status === "active");
 const isCompleted = Boolean(cq && cq.status === "completed");
 const canTurnIn = isAccepted && (progress >= targetCount || Boolean(q.target_item_id));
 const cleanLevel = String(q.level || 1).replace(/^nv\.?\s*/i, '');
 if (lvlEl) lvlEl.textContent = /* [HTML/CSS] */;
 if (catEl) catEl.textContent = q.category === "contratos" ? "🐺 CONTRATO DE BRUXO" : "📜 AVISO OFICIAL";
 if (titleEl) titleEl.textContent = q.title;
 if (loreEl) loreEl.textContent = /* [HTML/CSS] */;
 if (rewEl) rewEl.innerHTML = /* [HTML/CSS] */;
 if (objEl) {
 const progLine = isCompleted
 ? `<li style="color:#68d391;font-weight:bold;">✓ Missão concluída (${targetCount}/${targetCount})</li>`
 : (isAccepted
 ? `<li style="color:#ecc94b;font-weight:bold;">⚔️ Progresso atual: ${progress}/${targetCount}</li>`
 : `<li style="color:#a0aec0;">○ Ainda não aceita (Meta: ${targetCount})</li>`);
 objEl.innerHTML = (q.objectives || [{ text: q.desc }]).map(o => `
 <li>• ${escapeHtml(o.text || o)}</li>
 `).join('') + progLine;
 }
 if (trackBtn) {
 trackBtn.disabled = isCompleted;
 if (isCompleted) {
 trackBtn.textContent = "✓ MISSÃO CONCLUÍDA";
 trackBtn.onclick = null;
 } else if (canTurnIn) {
 trackBtn.textContent = /* [HTML/CSS] */;
 trackBtn.onclick = () => {
 if (trackBtn.disabled) return;
 trackBtn.disabled = true;
 this.socket?.emit("quest_turn_in", { questId: q.id, npcId: q.npc_id || null });
 setTimeout(() => { trackBtn.disabled = false; }, 1800);
 };
 } else if (isAccepted) {
 trackBtn.textContent = /* [HTML/CSS] */;
 trackBtn.onclick = () => {
 q.tracked = true;
 this.showQuestDetails(q);
 this.showGameToast(`Missão "${q.title}" fixada no HUD (${progress}/${targetCount}).`, "info");
 };
 } else {
 trackBtn.textContent = "⚔️ ACEITAR MISSÃO";
 trackBtn.onclick = () => {
 q.tracked = true;
 this.socket?.emit("quest_accept", { questId: q.id });
 this.showQuestDetails(q);
 };
 }
 }
 }

// FILE: public/js/ui/UIManager.js (L4880-L4985)
 this._questSocketBound = true;
 this.characterQuestProgress = this.characterQuestProgress || {};
 this.socket.off("quest_sync_data");
 this.socket.on("quest_sync_data", ({ quests, npcIndicators } = {}) => {
 this.characterQuestProgress = {};
 for (const row of (quests || [])) {
 this.characterQuestProgress[row.quest_id] = {
 status: row.status || "active",
 progress: Number(row.progress || 0),
 target_count: Number(row.target_count || 1),
 title: row.title || row.quest_id,
 description: row.description || "",
 npc_id: row.npc_id || ""
 };
 }
 const gs = window.__witcherGame?.scene?.getScene?.("GameScene");
 if (gs && npcIndicators) {
 gs.npcQuestIndicators = npcIndicators;
 gs.updateNpcQuestIndicators?.(npcIndicators);
 }
 this.renderMiniQuestTracker();
 if (!document.getElementById("modal-quests")?.classList.contains("hidden")) {
 this.renderQuestsList();
 }
 });
 this.socket.off("quest_accepted");
 this.socket.on("quest_accepted", (payload = {}) => {
 const { questId, targetCount, status, progress, title, description, levelReq, lore, rewardGold, rewardExp } = payload;
 if (!questId) return;
 this.characterQuestProgress = this.characterQuestProgress || {};
 if (!Array.isArray(this.noticeQuestsCache)) this.noticeQuestsCache = [];
 let existing = this.noticeQuestsCache.find((q) => q.id === questId);
 if (!existing && title) {
 existing = {
 id: questId,
 title,
 desc: description || title,
 level: levelReq || "1+",
 lore: lore || description || "",
 rewards: `${Number(rewardGold || 0)} Coroas • ${Number(rewardExp || 0)} EXP`,
 target_count: Number(targetCount || 1),
 objectives: [{ text: description || title }],
 tracked: true
 };
 this.noticeQuestsCache.unshift(existing);
 }
 const resolvedTitle = title || existing?.title || questId;
 const resolvedDesc = description || existing?.desc || "";
 this.characterQuestProgress[questId] = {
 status: status || "active",
 progress: Number(progress || 0),
 target_count: Number(targetCount || 1),
 title: resolvedTitle,
 description: resolvedDesc
 };
 if (existing) {
 existing.tracked = true;
 }
 this.renderMiniQuestTracker();
 this.showGameToast(`📜 Missão aceita: ${resolvedTitle}!`, "success");
 this.socket?.emit("quest_sync");
 if (!document.getElementById("modal-quests")?.classList.contains("hidden")) {
 this.renderQuestsList();
 }
 });
 this.socket.off("quest_progress");
 this.socket.on("quest_progress", ({ questId, progress, targetCount } = {}) => {
 if (!questId) return;
 this.characterQuestProgress = this.characterQuestProgress || {};
 const prev = this.characterQuestProgress[questId] || { status: "active" };
 this.characterQuestProgress[questId] = {
 ...prev,
 progress: Number(progress || 0),
 target_count: Number(targetCount || prev.target_count || 1)
 };
 this.renderMiniQuestTracker();
 if (Number(progress || 0) >= Number(targetCount || 1)) {
 this.socket?.emit("quest_sync");
 }
 if (this.selectedNotice?.id === questId && !document.getElementById("modal-quests")?.classList.contains("hidden")) {
 this.selectNoticeContract(this.selectedNotice);
 }
 });
 this.socket.off("quest_completed");
 this.socket.on("quest_completed", ({ questId, rewardGold, rewardExp } = {}) => {
 this.socket?.emit("quest_sync");
 if (!questId) return;
 this.characterQuestProgress = this.characterQuestProgress || {};
 const prev = this.characterQuestProgress[questId] || {};
 this.characterQuestProgress[questId] = {
 ...prev,
 status: "completed",
 progress: Number(prev.target_count || 1),
 target_count: Number(prev.target_count || 1)
 };
 this.renderMiniQuestTracker();
 this.showGameToast(`🎉 Missão entregue! +${Number(rewardGold || 0)} Coroas, +${Number(rewardExp || 0)} EXP`, "success");
 if (!document.getElementById("modal-quests")?.classList.contains("hidden")) {
 this.renderQuestsList();
 }
 });
 }
```
- `game_quests (5)` => `[{"id":"q_vesemir_01","category":"missoes","title":"A Besta de Pomar Branco","level_req":"Nv. 1-5","description":"Os camponeses da Encruzilhada do Pomar falam de uma sombra alada que rasga o céu ao amanhecer. Um Grifo Real — cujo par foi morto por soldados nilfgaardianos — perdeu o ninho e passou a caçar mercadores e sentinelas na estrada principal. Atravessa o portal de Avallac'h, abate a besta e retorna até mim.","lore":"Um grifo real tem atacado caravanas próximas à Encruzilhada do Pomar. Sua morte restaurará o primeiro registro do Bestiário apagado por Voleth Meir.","target_type":"kill_monster","target_count":1,"reward_gold":150,"reward_exp":570,"reward_item_id":"pot_andorinha","map_id":"encruzilhadadopomar","status":"active","created_at":"2026-12-03 23:17:34","npc_id":"vesemir","min_level":1,"max_level":5,"target_id":"grifo","target_monster_code":"grifo","reward_item_count":1,"prerequisite_quest_id":null,"target_item_id":null,"required_count":1},{"id":"q_vesemir_02","category":"missoes","title":"Uma Torre Cheia de Ratos","level_req":"Nv. 6-10","description":"Na solitária Ilha Tarrafa, ergue-se uma torre antiga onde a peste e a fome selaram uma tragédia terrível durante a revolta camponesa. Hoje, enxames de ratos e a Dama Bubônica — uma Pesta nascida do sofrimento de Annabelle — espalham podridão pela ilha. Purifica a torre e volta com a prova.","lore":"Uma ilha isolada com uma torre abandonada foi tomada por uma epidemia sombria. A Dama da Peste guarda a essência perdida.","target_type":"kill_monster","target_count":1,"reward_gold":300,"reward_exp":4050,"reward_item_id":"pot_trovoada","map_id":"ilhatarrafa","status":"active","created_at":"2026-12-03 23:17:34","npc_id":"vesemir","min_level":6,"max_level":10,"target_id":"damadapeste","target_monster_code":"damadapeste","reward_item_count":1,"prerequisite_quest_id":"q_vesemir_01","target_item_id":null,"required_count":1},{"id":"q_vesemir_03","category":"missoes","title":"Jenny dos Bosques","level_req":"Nv. 11-17","description":"Os aldeões de Midcopse trancam as portas ao cair da noite: jovens somem nos campos enevoados e só resta o lamento de Jenny dos Bosques, uma Aparição Noturna ligada a uma sepultura rasa e a um amor traído sob o luar. Prepara óleo contra espectros e Yrdem antes de cruzar o portal.","lore":"Os campos ao redor de Midcopse são assombrados por uma aparição nascida de uma sepultura rasa. Só a lâmina de prata pode libertar sua memória.","target_type":"kill_monster","target_count":1,"reward_gold":550,"reward_exp":16300,"reward_item_id":"pot_coruja_mato","map_id":"midcopse","status":"active","created_at":"2026-12-03 23:17:34","npc_id":"vesemir","min_level":11,"max_level":17,"target_id":"jenny_dos_bosques","target_monster_code":"jenny_dos_bosques","reward_item_count":1,"prerequisite_quest_id":"q_vesemir_02","target_item_id":null,"required_count":1},{"id":"q_vesemir_04","category":"missoes","title":"O Gritador","level_req":"Nv. 18-25","description":"Um monstro chamado de O Gritador aterroriza as Ruínas Carbonizadas ao redor do Poleiro do Corvo. Não é um dragão, mas uma Cocatriz feroz que aninhou nas cavernas enegrecidas pela guerra e ataca viajantes pelo silêncio letal de seu mergulho. Destrói o ninho e retorna vivo.","lore":"Entre ruínas deixadas pela guerra e cavernas sombrias, uma cocatriz feroz fez seu ninho e aterroriza os viajantes.","target_type":"kill_monster","target_count":1,"reward_gold":900,"reward_exp":49350,"reward_item_id":"pot_bosque_maribor","map_id":"ruinascarbonizadas","status":"active","created_at":"2026-12-03 23:17:34","npc_id":"vesemir","min_level":18,"max_level":25,"target_id":"cocatriz","target_monster_code":"cocatriz","reward_item_count":1,"prerequisite_quest_id":"q_vesemir_03","target_item_id":null,"required_count":1},{"id":"q_vesemir_05","category":"missoes","title":"A Viúva Alegre","level_req":"Nv. 26-33","description":"No cemitério de Lindenvale, covas recém-abertas amanhecem vazias e cães selvagens fogem uivando da cabana do coveiro. Trata-se de Mourntart, uma Bruxa Sepulcral anciã que devora os mortos e enfeitiça os vivos. Segue até lá pelo portal e põe fim ao banquete macabro.","lore":"O cemitério de Lindenvale, cercado por cães selvagens e uma cabana macabra, esconde Mourntart devorando restos profanados.","target_type":"kill_monster","target_count":1,"reward_gold":1400,"reward_exp":125600,"reward_item_id":"pot_andorinha","map_id":"lindenvale","status":"active","created_at":"2026-12-03 23:17:34","npc_id":"vesemir","min_level":26,"max_level":33,"target_id":"bruxasepulcral","target_monster_code":"bruxasepulcral","reward_item_count":1,"prerequisite_quest_id":"q_vesemir_04","target_item_id":null,"required_count":1}]`
- `character_quests (10)` => `[{"id":"cq_char_usr_1796596973976_b4cecb_lambert_q_vesemir_01","character_id":"char_usr_1796596973976_b4cecb_lambert","quest_id":"q_vesemir_01","status":"completed","progress":1,"target_count":1,"updated_at":"2026-12-07 00:06:53"},{"id":"cq_char_usr_1796596950805_05db43_geralt_q_vesemir_01","character_id":"char_usr_1796596950805_05db43_geralt","quest_id":"q_vesemir_01","status":"active","progress":0,"target_count":1,"updated_at":"2026-12-06 22:44:10"},{"id":"cq_char_usr_1796596950805_05db43_geralt_q_ves_daily_encruzilhadadopomar","character_id":"char_usr_1796596950805_05db43_geralt","quest_id":"q_ves_daily_encruzilhadadopomar","status":"active","progress":0,"target_count":30,"updated_at":"2026-12-06 22:44:27"},{"id":"cq_char_usr_1796596973976_b4cecb_lambert_q_roche_00","character_id":"char_usr_1796596973976_b4cecb_lambert","quest_id":"q_roche_00","status":"completed","progress":15,"target_count":15,"updated_at":"2026-12-07 00:08:52"},{"id":"cq_char_usr_1796596950805_05db43_geralt_q_roche_00","character_id":"char_usr_1796596950805_05db43_geralt","quest_id":"q_roche_00","status":"active","progress":0,"target_count":15,"updated_at":"2026-12-06 22:45:10"},{"id":"cq_char_usr_1796596950805_05db43_geralt_q_arminho_01","character_id":"char_usr_1796596950805_05db43_geralt","quest_id":"q_arminho_01","status":"active","progress":0,"target_count":5,"updated_at":"2026-12-06 22:45:45"},{"id":"cq_char_usr_1796596973976_b4cecb_lambert_q_arminho_01","character_id":"char_usr_1796596973976_b4cecb_lambert","quest_id":"q_arminho_01","status":"completed","progress":5,"target_count":5,"updated_at":"2026-12-07 00:07:44"},{"id":"cq_char_usr_1796597465145_14ebfb_ciri_q_vesemir_01","character_id":"char_usr_1796597465145_14ebfb_ciri","quest_id":"q_vesemir_01","status":"completed","progress":1,"target_count":1,"updated_at":"2026-12-06 23:04:35"},{"id":"cq_char_usr_1796596950805_05db43_keira_q_vesemir_01","character_id":"char_usr_1796596950805_05db43_keira","quest_id":"q_vesemir_01","status":"completed","progress":1,"target_count":1,"updated_at":"2026-12-06 23:03:27"},{"id":"cq_char_usr_1796596950805_05db43_keira_q_ves_daily_encruzilhadadopomar","character_id":"char_usr_1796596950805_05db43_keira","quest_id":"q_ves_daily_encruzilhadadopomar","status":"completed","progress":30,"target_count":30,"updated_at":"2026-12-06 23:03:50"}]`

## 3. Problema 3 — Mapas, Spawn & Escala vs. Encruzilhada do Pomar
```js
// FILE: src/routes/admin/mapsRouter.js (L690-L910)
 }
 });
 router.post("/maps/:id/publish", checkAdminAuth, async (req, res) => {
 try {
 const mapId = req.params.id;
 const mapRes = await db.execute({ sql: "SELECT draft_data, published_data, version, spawn_x, spawn_y FROM maps WHERE id = ? LIMIT 1", args: [mapId] });
 if (mapRes.rows.length === 0) return res.status(404).json({ ok: false, error: "Mapa não encontrado." });
 const row = mapRes.rows[0];
 let prevSpawnX = Number(row.spawn_x || 0);
 let prevSpawnY = Number(row.spawn_y || 0);
 try {
 const prevPub = JSON.parse(row.published_data || "{}");
 const ps = prevPub.playerSpawn || prevPub.spawn || null;
 if (ps) {
 if (Number.isFinite(Number(ps.x))) prevSpawnX = Math.round(Number(ps.x));
 else if (Number.isFinite(Number(ps.tileX))) prevSpawnX = Math.round(Number(ps.tileX) * 32 + 16);
 if (Number.isFinite(Number(ps.y))) prevSpawnY = Math.round(Number(ps.y));
 else if (Number.isFinite(Number(ps.tileY))) prevSpawnY = Math.round(Number(ps.tileY) * 32 + 16);
 }
 } catch (_) {}
 const maxVRes = await db.execute({ sql: "SELECT COALESCE(MAX(version), 0) as mv FROM map_versions WHERE map_id = ?", args: [mapId] });
 const newVersion = Math.max(Number(row.version || 0), Number(maxVRes.rows?.[0]?.mv || 0)) + 1;
 const imgVersion = Date.now();
 const draftCheck = validateWithSchema(MapDataSchema, row.draft_data || "{}", 4 * 1024 * 1024);
 if (!draftCheck.ok) {
 return res.status(400).json({ ok: false, error: `Rascunho inválido para publicação: ${draftCheck.error}` });
 }
 let widthPx = null;
 let heightPx = null;
 let spawnX = null;
 let spawnY = null;
 let publishedStr = row.draft_data || "{}";
 try {
 const dObj = JSON.parse(row.draft_data || "{}");
 if (dObj.width && dObj.height) {
 widthPx = dObj.width > 200 ? dObj.width : dObj.width * 32;
 heightPx = dObj.height > 200 ? dObj.height : dObj.height * 32;
 }
 const rawSpawn = dObj.playerSpawn || dObj.spawn || null;
 if (rawSpawn) {
 if (Number.isFinite(Number(rawSpawn.x))) {
 spawnX = Math.round(Number(rawSpawn.x));
 } else if (Number.isFinite(Number(rawSpawn.tileX))) {
 spawnX = Math.round(Number(rawSpawn.tileX) * 32 + 16);
 }
 if (Number.isFinite(Number(rawSpawn.y))) {
 spawnY = Math.round(Number(rawSpawn.y));
 } else if (Number.isFinite(Number(rawSpawn.tileY))) {
 spawnY = Math.round(Number(rawSpawn.tileY) * 32 + 16);
 }
 }
 if (widthPx && heightPx) {
 if (!spawnX || !spawnY || spawnX >= widthPx || spawnY >= heightPx || spawnX < 16 || spawnY < 16) {
 spawnX = Math.floor(widthPx / 2);
 spawnY = Math.floor(heightPx / 2);
 }
 }
 if (Number.isFinite(spawnX) && Number.isFinite(spawnY)) {
 const canonicalSpawn = { x: spawnX, y: spawnY, tileX: Math.floor(spawnX / 32), tileY: Math.floor(spawnY / 32) };
 dObj.playerSpawn = canonicalSpawn;
 dObj.spawn = { ...canonicalSpawn };
 }
 const rawBg = String(dObj.bgImage || dObj.backgroundImage || `/assets/maps/${mapId}.png`).split("?")[0];
 const versionedBg = `${rawBg}?v=${imgVersion}`;
 dObj.bgImage = versionedBg;
 dObj.backgroundImage = versionedBg;
 dObj.image_version = imgVersion;
 dObj.version = newVersion;
 if (dObj.layers && Array.isArray(dObj.layers.collision)) {
 delete dObj.collisions;
 delete dObj.collisionGrid;
 }
 publishedStr = JSON.stringify(dObj);
 } catch (e) {}
 await db.execute({
 sql: `UPDATE maps
 SET draft_data = ?,
 published_data = ?,
 width = COALESCE(?, width),
 height = COALESCE(?, height),
 spawn_x = COALESCE(?, spawn_x),
 spawn_y = COALESCE(?, spawn_y),
 version = ?,
 updated_at = CURRENT_TIMESTAMP
 WHERE id = ?`,
 args: [publishedStr, publishedStr, widthPx, heightPx, spawnX, spawnY, newVersion, mapId]
 });
 const versionId = `mv_${mapId}_v${newVersion}_${imgVersion}`;
 await db.execute({
 sql: `INSERT INTO map_versions (id, map_id, version, data, created_by) VALUES (?, ?, ?, ?, ?)`,
 args: [versionId, mapId, newVersion, publishedStr, req.adminUser?.username || "admin"]
 });
 await db.execute({
 sql: `DELETE FROM map_versions WHERE map_id = ? AND id NOT IN (
 SELECT id FROM map_versions WHERE map_id = ? ORDER BY version DESC, created_at DESC LIMIT 20
 )`,
 args: [mapId, mapId]
 });
 if (gameEngine && gameEngine.mapManager) {
 await gameEngine.mapManager.syncWorldDataFromDB("publish", mapId);
 }
 const updatedMap = gameEngine?.mapManager?.getMap(mapId);
 const cleanCollisionLayer = Array.isArray(updatedMap?.collisionGrid)
 ? Array.from(updatedMap.collisionGrid)
 : (Array.isArray(updatedMap?.data?.layers?.collision) ? updatedMap.data.layers.collision : null);
 if (cleanCollisionLayer && gameEngine?.io) {
 gameEngine.io.to(mapId).emit("map_collisions_updated", {
 mapId,
 collision: cleanCollisionLayer,
 width: updatedMap?.collisionGridWidth || null,
 height: updatedMap?.collisionGridHeight || null
 });
 }
 const spawnChanged = Number.isFinite(spawnX) && Number.isFinite(spawnY) && (spawnX !== prevSpawnX || spawnY !== prevSpawnY);
 let updatedCharactersCount = 0;
 if (spawnChanged && updatedMap) {
 const worldSpawnX = updatedMap.spawnX;
 const worldSpawnY = updatedMap.spawnY;
 const updRes = await db.execute({
 sql: "UPDATE characters SET pos_x = ?, pos_y = ? WHERE map_id = ?",
 args: [worldSpawnX, worldSpawnY, mapId]
 });
 updatedCharactersCount = Number(updRes?.rowsAffected || 0);
 if (gameEngine?.players) {
 for (const p of gameEngine.players.values()) {
 if (p.mapId === mapId) {
 p.x = worldSpawnX;
 p.y = worldSpawnY;
 p.resetMovementBudget?.();
 p.markDirty?.("position");
 if (gameEngine.io && p.socketId) {
 gameEngine.io.to(p.socketId).emit("correct_position", { x: worldSpawnX, y: worldSpawnY });
 }
 }
 }
 }
 }
 if (gameEngine?.io && updatedMap) {
 const livePayload = gameEngine.mapManager.buildLiveMapPayload(mapId);
 if (livePayload) {
 gameEngine.io.to(mapId).emit("map_live_updated", livePayload);
 }
 gameEngine.io.emit("map_collision_updated", {
 mapId,
 map: updatedMap.data,
 mapScale: updatedMap.mapScale || 1.0,
 nativeWidth: updatedMap.nativeWidth,
 nativeHeight: updatedMap.nativeHeight,
 safeZones: updatedMap.data?.safeZones || []
 });
 }
 res.json({
 ok: true,
 version: newVersion,
 imageVersion: imgVersion,
 versionId,
 spawnChanged,
 updatedCharactersCount,
 spawnX: updatedMap?.spawnX ?? spawnX,
 spawnY: updatedMap?.spawnY ?? spawnY,
 message: `Mapa publicado com sucesso na versão ${newVersion}!`
 });
 } catch (err) {
 res.status(500).json({ ok: false, error: err.message });
 }
 });
 router.get("/maps/:id/reachability", checkAdminAuth, (req, res) => {
 try {
 const report = gameEngine?.mapManager?.checkMapReachability(req.params.id);
 if (!report || !report.ok) {
 return res.status(404).json(report || { ok: false, error: "Mapa não encontrado." });
 }
 return res.json(report);
 } catch (err) {
 return res.status(500).json({ ok: false, error: err.message });
 }
 });
 router.get("/maps/:id/versions", checkAdminAuth, async (req, res) => {
 try {
 const rs = await db.execute({
 sql: "SELECT id, map_id, version, created_by, created_at FROM map_versions WHERE map_id = ? ORDER BY version DESC, created_at DESC LIMIT 20",
 args: [req.params.id]
 });
 res.json({ ok: true, versions: rs.rows });
 } catch (err) {
 res.status(500).json({ ok: false, error: err.message });
 }
 });
 router.post("/maps/:id/rollback", checkAdminAuth, async (req, res) => {
 try {
 const mapId = req.params.id;
 const { versionId, version } = req.body || {};
 const verRes = versionId
 ? await db.execute({ sql: "SELECT * FROM map_versions WHERE id = ? AND map_id = ? LIMIT 1", args: [versionId, mapId] })
 : await db.execute({ sql: "SELECT * FROM map_versions WHERE map_id = ? AND version = ? ORDER BY created_at DESC LIMIT 1", args: [mapId, Number(version)] });
 if (verRes.rows.length === 0) {
 return res.status(404).json({ ok: false, error: "Versão do mapa não encontrada para rollback." });
 }
 const snap = verRes.rows[0];
 const restoredDataStr = snap.data || "{}";
 let snapObj = {};
 try { snapObj = JSON.parse(restoredDataStr); } catch {}
 const maxVRes = await db.execute({ sql: "SELECT COALESCE(MAX(version), 0) as mv FROM map_versions WHERE map_id = ?", args: [mapId] });

// FILE: src/routes/admin/mapsRouter.js (L1010-L1140)
 router.put("/maps/:id/set-default-spawn", checkAdminAuth, async (req, res) => {
 try {
 const mapId = req.params.id;
 const exists = await db.execute({ sql: "SELECT id, name, spawn_x, spawn_y FROM maps WHERE id = ? LIMIT 1", args: [mapId] });
 if (exists.rows.length === 0) return res.status(404).json({ ok: false, error: "Mapa não encontrado." });
 await db.execute("UPDATE maps SET is_default_spawn = 0");
 await db.execute({ sql: "UPDATE maps SET is_default_spawn = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?", args: [mapId] });
 await gameEngine.mapManager.loadAllMaps();
 res.json({ ok: true, message: `O mapa '${exists.rows[0].name}' agora é o Ponto Inicial (Spawn Principal) do jogo!` });
 } catch (err) {
 res.status(500).json({ ok: false, error: err.message });
 }
 });
 router.post("/maps/:id/teleport-all", checkAdminAuth, async (req, res) => {
 try {
 const mapId = req.params.id;
 const targetMap = gameEngine.mapManager.getMapStrict(mapId);
 if (!targetMap) {
 return res.status(404).json({ ok: false, error: `Mapa '${mapId}' não encontrado.` });
 }
 const safeSpawn = gameEngine.mapManager.findNearestWalkableTile(
 targetMap.id,
 targetMap.spawnX || 400,
 targetMap.spawnY || 400,
 160
 );
 const spawnX = safeSpawn?.x || targetMap.spawnX || 400;
 const spawnY = safeSpawn?.y || targetMap.spawnY || 400;
 let count = 0;
 const dbBatch = [];
 if (gameEngine.players && gameEngine.players.size > 0) {
 for (const [socketId, player] of gameEngine.players.entries()) {
 const oldMapId = player.mapId;
 const socket = gameEngine.io ? gameEngine.io.sockets.sockets.get(socketId) : null;
 if (socket) {
 socket.leave(oldMapId);
 gameEngine.io.to(oldMapId).emit("player_left", { id: player.id });
 }
 player.mapId = targetMap.id;
 player.x = spawnX;
 player.y = spawnY;
 player.spawnProtectionUntil = Date.now() + 5000;
 if (socket) {
 socket.join(targetMap.id);
 socket.emit("fast_travel_success", {
 player: player.toSnapshot(),
 map: {
 id: targetMap.id,
 name: targetMap.name,
 version: targetMap.version,
 ...targetMap.data
 }
 });
 }
 dbBatch.push({
 sql: "UPDATE characters SET map_id = ?, pos_x = ?, pos_y = ? WHERE id = ?",
 args: [targetMap.id, spawnX, spawnY, player.id]
 });
 count++;
 }
 }
 if (dbBatch.length > 0) {
 await db.batch(dbBatch, "write");
 }
 if (gameEngine.io) {
 gameEngine.io.to(targetMap.id).emit("system_event", {
 category: "system",
 text: `⚡ Todos os jogadores foram reunidos e teletransportados para ${targetMap.name}!`
 });
 }
 res.json({
 ok: true,
 count,
 message: `${count} jogador(es) online foram teletransportados para o mapa '${targetMap.name}'!`
 });
 } catch (err) {
 console.error("[TeleportAll] Erro:", err);
 res.status(500).json({ ok: false, error: err.message });
 }
 });
}

// FILE: public/js/scenes/GameScene.js (L1102-L1126)
 applyMonsterScale(sprite, monsterData = {}) {
 if (!sprite) return 1;
 const TARGET_GERALT_PX = 60;
 const fh = sprite.frame?.realHeight || sprite.frame?.height || sprite.height || 64;
 const rawKey = String(monsterData.templateId || monsterData.code || monsterData.sprite || sprite.monsterCode || sprite.texture?.key || "").toLowerCase();
 const isBoss = Boolean(monsterData.isBoss || monsterData.is_boss === 1 || sprite._isBoss);
 const isSmall = ["rato", "ovelha", "porco", "vaca", "nekker"].some((k) => rawKey.includes(k));
 const isLarge = Boolean(monsterData.isMiniBoss || monsterData.is_mini_boss) || ["urso", "golem", "gargula", "aracnaquintinosa", "aracnavenenosa", "arachnavenenosa"].some((k) => rawKey.includes(k));
 let targetPx = TARGET_GERALT_PX * 1.10;
 if (isBoss) targetPx = TARGET_GERALT_PX * 1.75;
 else if (isLarge) targetPx = TARGET_GERALT_PX * 1.45;
 else if (isSmall) targetPx = TARGET_GERALT_PX * 0.80;
 const maxPx = TARGET_GERALT_PX * 2.0;
 targetPx = Math.min(targetPx, maxPx);
 let scale = targetPx / Math.max(1, fh);
 if (fh * scale > maxPx) {
 scale = maxPx / Math.max(1, fh);
 }
 sprite.setScale(scale);
 sprite._appliedMonsterScaleKey = sprite.texture?.key || rawKey;
 return scale;
 }

// FILE: public/js/scenes/GameScene.js (L1128-L1182)
 getNormalizedHumanScale(spriteKey, resolvedTexKey = null) {
 const cleanKey = String(spriteKey || "geralt").replace(/^hero_/, "").toLowerCase();
 const TARGET_GERALT_PX = 60;
 const targetPx = cleanKey === "zoltan"
 ? Math.round(TARGET_GERALT_PX * 0.80)
 : (cleanKey === "arminho" ? Math.round(TARGET_GERALT_PX * 1.18) : TARGET_GERALT_PX);
 let texKey = resolvedTexKey;
 if (!texKey || !this.textures.exists(texKey)) {
 if (this.textures.exists(spriteKey)) texKey = spriteKey;
 else if (this.textures.exists(`hero_${cleanKey}`)) texKey = `hero_${cleanKey}`;
 else if (this.textures.exists(cleanKey)) texKey = cleanKey;
 }
 if (!texKey || !this.textures.exists(texKey)) return 0.28;
 this._humanContentHeightCache = this._humanContentHeightCache || new Map();
 let contentH = this._humanContentHeightCache.get(texKey);
 if (!contentH) {
 try {
 const tex = this.textures.get(texKey);
 const frame = tex.get(0);
 const src = tex.getSourceImage();
 if (frame && src && frame.width > 0 && frame.height > 0) {
 const cv = document.createElement("canvas");
 cv.width = frame.width;
 cv.height = frame.height;
 const ctx = cv.getContext("2d", { willReadFrequently: true });
 ctx.drawImage(src, frame.cutX || 0, frame.cutY || 0, frame.width, frame.height, 0, 0, frame.width, frame.height);
 const data = ctx.getImageData(0, 0, frame.width, frame.height).data;
 let minY = frame.height;
 let maxY = -1;
 for (let y = 0; y < frame.height; y++) {
 const rowOff = y * frame.width * 4;
 let rowOpaque = 0;
 for (let x = 0; x < frame.width; x++) {
 if (data[rowOff + x * 4 + 3] > 24) rowOpaque++;
 }
 if (rowOpaque >= 4) {
 if (y < minY) minY = y;
 if (y > maxY) maxY = y;
 }
 }
 contentH = maxY >= minY ? (maxY - minY + 1) : frame.height;
 }
 } catch {
 contentH = 0;
 }
 if (!contentH || contentH < 12) {
 const meta = window.SPRITES_MANIFEST?.[spriteKey] || window.SPRITES_MANIFEST?.[`hero_${cleanKey}`] || window.SPRITES_MANIFEST?.[cleanKey];
 contentH = Number(meta?.frameHeight || meta?.frameWidth || 205);
 }
 this._humanContentHeightCache.set(texKey, contentH);
 }
 return Number((targetPx / contentH).toFixed(4));
 }
```
- `maps` => `[{"id":"ilhatarrafa","name":"Ilha Tarrafa","width":1376,"height":768,"map_scale":1.35,"spawn_x":176,"spawn_y":240,"is_default_spawn":0},{"id":"pomarbranco","name":"Pomar Branco","width":1376,"height":768,"map_scale":1.35,"spawn_x":720,"spawn_y":560,"is_default_spawn":1},{"id":"encruzilhadadopomar","name":"Encruzilhada do Pomar","width":1376,"height":768,"map_scale":1,"spawn_x":464,"spawn_y":144,"is_default_spawn":0},{"id":"pantanoretorcido","name":"Pântano Retorcido","width":1344,"height":768,"map_scale":1.35,"spawn_x":656,"spawn_y":688,"is_default_spawn":0},{"id":"poleirodocorvo","name":"Poleiro do Corvo","width":1344,"height":768,"map_scale":1.35,"spawn_x":656,"spawn_y":688,"is_default_spawn":0},{"id":"ruinascarbonizadas","name":"Ruínas Carbonizadas","width":1344,"height":768,"map_scale":1.35,"spawn_x":656,"spawn_y":656,"is_default_spawn":0},{"id":"undvik","name":"Undvik — Campo de Gelo","width":1344,"height":768,"map_scale":1.35,"spawn_x":688,"spawn_y":624,"is_default_spawn":0},{"id":"byways","name":"Byways","width":1344,"height":768,"map_scale":1.35,"spawn_x":592,"spawn_y":720,"is_default_spawn":0},{"id":"carvalhoancestral","name":"Carvalho Ancestral","width":1344,"height":768,"map_scale":1.35,"spawn_x":80,"spawn_y":400,"is_default_spawn":0},{"id":"drakkar","name":"Drakkar de Skellige","width":1344,"height":768,"map_scale":1.35,"spawn_x":272,"spawn_y":432,"is_default_spawn":0},{"id":"kaermorhen","name":"Kaer Morhen","width":1344,"height":768,"map_scale":1.35,"spawn_x":624,"spawn_y":496,"is_default_spawn":0},{"id":"lindenvale","name":"Lindenvale","width":1344,"height":768,"map_scale":1.35,"spawn_x":176,"spawn_y":656,"is_default_spawn":0},{"id":"minadoirmao","name":"Mina do Irmão Desaparecido","width":1344,"height":768,"map_scale":1.35,"spawn_x":672,"spawn_y":378,"is_default_spawn":0},{"id":"midcopse","name":"Midcopse","width":1344,"height":768,"map_scale":1.35,"spawn_x":688,"spawn_y":656,"is_default_spawn":0}]`
- `monsters (12)` => `[{"id":"afogador","name":"Afogador","sprite_key":"afogador","frame_w":256,"frame_h":256,"scale":0.27},{"id":"aparicao","name":"Aparição","sprite_key":"aparicao","frame_w":256,"frame_h":256,"scale":0.31},{"id":"aparicaonoturna","name":"Aparição Noturna","sprite_key":"aparicaonoturna","frame_w":256,"frame_h":256,"scale":0.35},{"id":"arachna","name":"Aracna Venenosa (Mini-Boss)","sprite_key":"arachnavenenosa","frame_w":256,"frame_h":256,"scale":0.42},{"id":"aracnaquintinosa","name":"Aracna Quitinosa (Mini-Boss)","sprite_key":"aracnaquintinosa","frame_w":32,"frame_h":48,"scale":2.15},{"id":"barghest","name":"Barghest","sprite_key":"barghest","frame_w":32,"frame_h":48,"scale":0.24},{"id":"barroso","name":"Barroso (Mucknixer)","sprite_key":"barroso","frame_w":32,"frame_h":48,"scale":1.45},{"id":"bruxaquatica","name":"Bruxa Aquática","sprite_key":"bruxaquatica","frame_w":256,"frame_h":256,"scale":0.31},{"id":"bruxasepulcral","name":"Bruxa Sepulcral (Boss)","sprite_key":"bruxasepulcral","frame_w":32,"frame_h":48,"scale":2.3},{"id":"carnical","name":"Carniçal","sprite_key":"carnical","frame_w":256,"frame_h":256,"scale":0.27},{"id":"carnical_atroz","name":"Carniçal Atroz","sprite_key":"carnicalatroz","frame_w":256,"frame_h":256,"scale":0.33},{"id":"cerberus_cacada","name":"Cão da Caçada Selvagem","sprite_key":"cerberus_cacada","frame_w":256,"frame_h":256,"scale":0.33}]`
- `npcs (12)` => `[{"id":"gaunter","name":"Gaunter O'Dimm","sprite":"gaunter","scale":0.24},{"id":"vesemir","name":"Vesemir","sprite":"vesemir","scale":0.24},{"id":"hathori","name":"Éibhear Hattori","sprite":"hathori","scale":0.24},{"id":"avalach","name":"Avallac'h","sprite":"avalach","scale":0.24},{"id":"vivaldi","name":"Vimme Vivaldi","sprite":"vivaldi","scale":0.2},{"id":"ves","name":"Ves","sprite":"ves","scale":0.24},{"id":"vernonroche","name":"Vernon Roche","sprite":"vernonroche","scale":0.24},{"id":"tomira","name":"Tomira","sprite":"tomira","scale":0.24},{"id":"arminho","name":"Arminho","sprite":"arminho","scale":0.24},{"id":"trololo","name":"Trololo","sprite":"trololo","scale":0.24},{"id":"damadolago","name":"Dama do Lago","sprite":"damadolago","scale":0.24},{"id":"sarah","name":"Sarah","sprite":"sarah","scale":0.24}]`

## 4. Problema 7 — Equipamentos Sem Aplicar Bônus
```js
// FILE: src/game/Player.js (L324-L354)
 getEquippedPassives() {
 if (this._equippedPassivesCache) {
 return this._equippedPassivesCache;
 }
 const ids = new Set((this.inventory || []).filter((i) => Number(i.equipped) === 1).map((i) => String(i.item_id || "").toLowerCase()));
 this._equippedPassivesCache = {
 shareExpDjinns: ids.has("amu_djinns"),
 dmgTakenMinus10: ids.has("amu_melitele"),
 cdMinus1s: ids.has("amu_freya"),
 critPlus10: ids.has("amu_grande_sol"),
 expPlus10: ids.has("amu_lebioda"),
 goldPlus10: ids.has("amu_kreve"),
 critTakenMinus10: ids.has("amu_coram_agh_tera"),
 critDmgPlus20NoHeal: ids.has("amu_moiras"),
 blocksHealItems: ids.has("amu_moiras"),
 dagonHitkill1Pct: ids.has("amu_dagon"),
 tlareg2PctHp: ids.has("sw_silver_tlareg"),
 pvpBonus: ids.has("sw_silver_moonblade") || ids.has("dag_florete_blaviken"),
 bossBonus: ids.has("sw_silver_ami") || ids.has("dag_florete_big_four"),
 fullHpBonus: ids.has("sw_silver_lamina_lunar") || ids.has("dag_adaga_salamandra"),
 aerondight: ids.has("sw_silver_aerondight"),
 bloodsword: ids.has("sw_steel_bloodsword"),
 iris: ids.has("sw_steel_iris"),
 solMaiorReflect: ids.has("arm_sol_maior"),
 ofieriZeroDmg5Pct: ids.has("arm_ofieri"),
 teshamDodgeHeal: ids.has("arm_tesham_mutna"),
 teshamCritHeal: ids.has("bot_tesham_mutna"),
 hasGauntlet: [...ids].some((id) => id.startsWith("gau_"))
 };
 return this._equippedPassivesCache;
 }

// FILE: src/game/Player.js (L356-L536)
 recalculateStats() {
 this.invalidatePassivesCache();
 const heroClass = gameData?.getHeroClass ? (gameData.getHeroClass(this.heroId) || this.hero) : this.hero;
 const baseStats = calculateHeroBaseStats(this.level, heroClass);
 let bonusAtk = 0;
 let bonusMagicAtk = 0;
 let bonusDef = 0;
 let bonusMagicDef = 0;
 let bonusHp = 0;
 let bonusEnergy = 0;
 let bonusSpeed = 0;
 let bonusResDebuff = 0;
 let bonusResCrit = 0;
 let bonusCritChance = 0;
 let bonusCritDamage = 0;
 let bonusEvasion = 0;
 let bonusHpRegen = 0;
 let bonusEnergyRegen = 0;
 let bonusPhysRes = 0;
 let bonusElemRes = 0;
 let bonusExpPct = 0;
 let bonusInvSlots = 0;
 const isWeaponItem = (it) => {
 const slot = String(it?.equip_slot || "").toLowerCase();
 const t = String(it?.type || "").toLowerCase();
 return t === "weapon" || slot.includes("weapon") || slot.includes("arma") || slot.includes("sword") || slot.includes("espada");
 };
 const seenEquipSlots = new Set();
 let equippedAccCount = 0;
 const resolveSlotGroup = (it) => {
 const raw = String(it?.equipped_slot || it?.equip_slot || "").trim().toLowerCase();
 const t = String(it?.type || "").trim().toLowerCase();
 if (["acessorio", "acessorio_1", "acessorio_2", "acessorio_3", "accessory", "helm", "medallion", "amulet", "trophy", "ring"].includes(raw) || t === "accessory") return "accessory";
 if (["arma_primaria", "mainhand", "weapon", "steel_sword"].includes(raw)) return "weapon_main";
 if (["arma_secundaria", "offhand", "silver_sword"].includes(raw)) return "weapon_off";
 if (["arma_alcance", "ranged", "crossbow"].includes(raw)) return "weapon_ranged";
 if (["vestimenta", "armor"].includes(raw) || t === "armor") return "armor";
 if (["luvas", "gloves"].includes(raw) || t === "gloves") return "gloves";
 if (["botas", "boots"].includes(raw) || t === "boots") return "boots";
 if (raw === "weapon_any" || t === "weapon") return seenEquipSlots.has("weapon_main") ? "weapon_off" : "weapon_main";
 return raw || "misc";
 };
 for (const item of (this.inventory || [])) {
 if (Number(item.equipped) === 1 && item.stat_bonus) {
 const slotGrp = resolveSlotGroup(item);
 if (slotGrp === "accessory") {
 if (equippedAccCount >= 2) continue;
 equippedAccCount++;
 } else {
 if (seenEquipSlots.has(slotGrp)) continue;
 seenEquipSlots.add(slotGrp);
 }
 try {
 const stats = typeof item.stat_bonus === "string" ? JSON.parse(item.stat_bonus) : item.stat_bonus;
 const isWeapon = isWeaponItem(item);
 const dur = Number(item.durability ?? 100);
 const brokenWeapon = isWeapon && dur <= 0;
 const upgLvl = Math.max(0, Math.min(10, Number(item.upgrade_level || 0)));
 const upgMult = 1 + upgLvl * 0.12;
 if (!brokenWeapon) {
 const rawAtk = Number(stats.attack || stats.atk || stats.physAtk || 0);
 const rawMag = Number(stats.magic_atk || stats.magicAtk || stats.matk || 0);
 if (rawAtk) bonusAtk += Math.round(rawAtk * upgMult);
 if (rawMag) bonusMagicAtk += Math.round(rawMag * upgMult);
 }
 if (stats.defense || stats.def) bonusDef += Math.round(Number(stats.defense || stats.def) * upgMult);
 if (stats.magic_def || stats.magicDef || stats.mdef) bonusMagicDef += Math.round(Number(stats.magic_def || stats.magicDef || stats.mdef) * upgMult);
 if (stats.hp) bonusHp += Math.round(Number(stats.hp) * upgMult);
 if (stats.energy) bonusEnergy += Math.round(Number(stats.energy) * upgMult);
 if (stats.speed) bonusSpeed += Number(stats.speed);
 if (stats.res_debuff || stats.debuff_resistance) bonusResDebuff += Number(stats.res_debuff || stats.debuff_resistance);
 if (stats.res_crit || stats.crit_resistance) bonusResCrit += Number(stats.res_crit || stats.crit_resistance);
 if (stats.crit_chance) bonusCritChance += Number(stats.crit_chance);
 if (stats.crit_damage) bonusCritDamage += Number(stats.crit_damage);
 if (stats.evasion) bonusEvasion += Number(stats.evasion);
 if (stats.hp_regen) bonusHpRegen += Number(stats.hp_regen);
 if (stats.energy_regen) bonusEnergyRegen += Number(stats.energy_regen);
 if (stats.phys_resistance) bonusPhysRes += Number(stats.phys_resistance);
 if (stats.elem_resistance) bonusElemRes += Number(stats.elem_resistance);
 if (stats.exp_boost) bonusExpPct += Number(stats.exp_boost);
 if (stats.inventory_slots) bonusInvSlots += Number(stats.inventory_slots);
 } catch (e) {}
 }
 }
 const passives = this.getEquippedPassives();
 if (passives.critPlus10) bonusCritChance += 10;
 if (passives.critDmgPlus20NoHeal) bonusCritDamage += 20;
 if (passives.critTakenMinus10) bonusResCrit += 10;
 if (passives.expPlus10) bonusExpPct += 10;
 const energyAscensions = Math.max(0, Number(this.flags?.energy_ascensions || 0));
 if (energyAscensions > 0) bonusAtk += energyAscensions * 2;
 const lodgeBuff = this.buffs.get("lodge_defense");
 const lodgeDefMult = lodgeBuff ? (1 + (Number(lodgeBuff.defPct || 25) / 100)) : 1;
 const nwBuff = this.buffs.get("nightwraith_kill_hp");
 const nwHpMult = nwBuff && nwBuff.stacks > 0 ? (1 + nwBuff.stacks * 0.10) : 1;
 const auraHpMult = this.buffs.has("aura_vitalidade") ? 1.50 : 1.0;
 const auraEnMult = this.buffs.has("aura_mana") ? 1.50 : 1.0;
 this.expBoostPct = Math.min(100, Math.max(0, bonusExpPct));
 this.maxInventorySlots = 60 + Math.min(40, Math.max(0, bonusInvSlots));
 const stanceMods = this.getStanceMods();
 const defMult = (Number(stanceMods.defMult) || 1) * lodgeDefMult;
 const speedMult = Number(stanceMods.speedMult) || 1;
 this.maxHp = Math.round((baseStats.hp + bonusHp) * nwHpMult * auraHpMult);
 this.hp = Math.min(Number.isFinite(this.hp) ? this.hp : this.maxHp, this.maxHp);
 this.maxEnergy = Math.round((baseStats.energy + bonusEnergy) * auraEnMult);
 this.energy = Math.min(Number.isFinite(this.energy) ? this.energy : this.maxEnergy, this.maxEnergy);
 this.attack = baseStats.physAtk + bonusAtk;
 this.defense = Math.round((baseStats.physDef + bonusDef) * defMult);
 this.physAtk = this.attack;
 this.magicAtk = baseStats.magicAtk + bonusMagicAtk;
 this.physDef = this.defense;
 this.magicDef = Math.round((baseStats.magicDef + bonusMagicDef) * defMult);
 this.debuffResistance = Math.min(90, Math.max(0, (baseStats.debuffResistance ?? 0) + bonusResDebuff));
 this.critDamageResistance = Math.min(90, Math.max(0, (baseStats.critDamageResistance ?? 0) + bonusResCrit));
 this.critResistance = this.critDamageResistance;
 this.critChance = Math.min(95, Math.max(1, (baseStats.critChance ?? 15) + bonusCritChance));
 this.critDamage = Math.min(350, Math.max(125, (baseStats.critDamage ?? 165) + bonusCritDamage));
 this.evasion = Math.min(65, Math.max(0, (baseStats.evasion ?? 8) + bonusEvasion + (lodgeBuff ? Number(lodgeBuff.evasionBonus || 15) : 0)));
 this.hpRegen = Math.max(1, (baseStats.hpRegen ?? 6) + bonusHpRegen);
 this.energyRegen = Math.max(2, (baseStats.energyRegen ?? 8) + bonusEnergyRegen);
 this.physResistance = Math.min(75, Math.max(0, (baseStats.physResistance ?? 10) + bonusPhysRes));
 this.elemResistance = Math.min(75, Math.max(0, (baseStats.elemResistance ?? 10) + bonusElemRes));
 this.moveSpeed = Math.round((baseStats.speed + bonusSpeed) * speedMult);
 this.baseSpeed = this.moveSpeed * this.speedScale;
 const arenaBuffs = Array.isArray(this.arenaBuffs) ? this.arenaBuffs : [];
 if (arenaBuffs.length > 0) {
 let atkPct = 0, hpPct = 0, spdPct = 0, defPct = 0, matPct = 0, cdPct = 0, critPct = 0, lsPct = 0;
 for (const c of arenaBuffs) {
 if (c.stat === "atkPct") atkPct += Number(c.value || 0);
 if (c.stat === "hpPct") hpPct += Number(c.value || 0);
 if (c.stat === "speedPct") spdPct += Number(c.value || 0);
 if (c.stat === "defPct") defPct += Number(c.value || 0);
 if (c.stat === "matPct") matPct += Number(c.value || 0);
 if (c.stat === "cdPct") cdPct += Number(c.value || 0);
 if (c.stat === "critPct") critPct += Number(c.value || 0);
 if (c.stat === "lifestealPct") lsPct += Number(c.value || 0);
 }
 const cAtk = Math.min(100, atkPct);
 const cMat = Math.min(100, matPct);
 const cHp = Math.min(100, hpPct);
 const cDef = Math.min(100, defPct);
 const cSpd = Math.min(60, spdPct);
 const cCd = Math.min(60, cdPct);
 const cCrit = Math.min(50, critPct);
 const cLs = Math.min(35, lsPct);
 if (cAtk > 0) {
 this.attack = Math.round(this.attack * (1 + cAtk / 100));
 this.physAtk = this.attack;
 }
 if (cMat > 0) this.magicAtk = Math.round(this.magicAtk * (1 + cMat / 100));
 if (cHp > 0) {
 this.maxHp = Math.round(this.maxHp * (1 + cHp / 100));
 this.hp = Math.min(this.maxHp, this.hp);
 }
 if (cDef > 0) {
 this.defense = Math.round(this.defense * (1 + cDef / 100));
 this.physDef = this.defense;
 this.magicDef = Math.round(this.magicDef * (1 + cDef / 100));
 }
 if (cSpd > 0) {
 this.moveSpeed = Math.round(this.moveSpeed * (1 + cSpd / 100));
 this.baseSpeed = this.moveSpeed * this.speedScale;
 }
 if (cCrit > 0) {
 this.critChance = Math.min(95, this.critChance + cCrit);
 }
 this._arenaMods = { cdPct: cCd, critPct: cCrit, lifestealPct: cLs };
 } else {
 this._arenaMods = { cdPct: 0, critPct: 0, lifestealPct: 0 };
 }
 }
