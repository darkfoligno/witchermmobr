// FILE: src/server.js (L590-L620)
 runScheduledBackupToDisk(7)
 .then((b) => console.log(`[Backup Automático] ${b.filename} (${b.tableCount} tabelas) salvo.`))
 .catch((err) => console.error("[Backup Automático] Falha:", err.message));
}, 6 * 60 * 60 * 1000);
let isShuttingDown = false;
async function gracefulShutdown(signal, exitCode = 0) {
 if (isShuttingDown) return;
 isShuttingDown = true;
 console.log(`[Shutdown] Sinal ${signal} recebido. Parando tick e salvando ${gameEngine.players.size} jogador(es)...`);
 await executeGracefulShutdown({
 signal,
 exitCode,
 gameEngine,
 io,
 server,
 intervals: [secFlushInterval, secPruneInterval, autoBackupInterval]
 });
}
shutdownHandler = gracefulShutdown;
process.on("SIGTERM", () => gracefulShutdown("SIGTERM", 0));
process.on("SIGINT", () => gracefulShutdown("SIGINT", 0));
if (typeof process.send === "function") {
 process.on("message", (msg) => {
 if (msg === "SIGINT") process.emit("SIGINT");
 });
}

// FILE: src/routes/admin/gmRouter.js (L1-L46)
import { db } from "../../db/client.js";
export function registerGmRoutes(router, { gameEngine, checkAdminAuth }) {
 router.get("/gm/online", checkAdminAuth, (_req, res) => {
 try {
 const players = gameEngine?.getOnlinePlayersSummary ? gameEngine.getOnlinePlayersSummary() : [];
 res.json({ ok: true, count: players.length, players });
 } catch (err) {
 console.error("[GM] Erro em /gm/online:", err.message);
 res.status(500).json({ ok: false, error: "Erro interno ao listar jogadores online." });
 }
 });
 router.post("/gm/action", checkAdminAuth, async (req, res) => {
 try {
 const { command, params } = req.body || {};
 const actor = {
 isAdmin: true,
 userId: req.adminUser?.userId || "admin_key",
 username: req.adminUser?.username || "admin_key",
 characterId: params?.actorCharacterId || req.adminUser?.characterId || null
 };
 const result = await gameEngine.executeGmAction({
 actor,
 command,
 params: params || {},
 ip: req.ip || "127.0.0.1"
 });
 return res.status(result.ok ? 200 : (result.status || 400)).json(result);
 } catch (err) {
 console.error("[GM] Erro em /gm/action:", err.message);
 return res.status(500).json({ ok: false, error: "Erro interno ao executar comando GM." });
 }
 });
 router.get("/gm/audit", checkAdminAuth, async (_req, res) => {
 try {
 const rs = await db.execute("SELECT * FROM admin_audit_log WHERE action LIKE 'GM:%' ORDER BY created_at DESC LIMIT 50");
 res.json({ ok: true, logs: rs.rows });
 } catch (err) {
 console.error("[GM] Erro em /gm/audit:", err.message);
 res.status(500).json({ ok: false, error: "Erro interno ao carregar auditoria GM." });
 }
 });
}

// FILE: src/routes/admin/systemRouter.js (L286-L330)
 router.put("/settings", checkAdminAuth, async (req, res) => {
 try {
 const { key, value } = req.body || {};
 if (!key || !Object.hasOwn(SETTING_RULES, key)) {
 return res.status(400).json({ ok: false, error: `Configuração não permitida ou desconhecida: '${key}'.` });
 }
 const rule = SETTING_RULES[key];
 let normalizedValue;
 if (rule.type === "int") {
 const n = Number(value);
 if (!Number.isInteger(n) || n < rule.min || n > rule.max) {
 return res.status(400).json({ ok: false, error: `'${key}' deve ser inteiro entre ${rule.min} e ${rule.max}.` });
 }
 normalizedValue = String(n);
 } else if (rule.type === "number") {
 const n = Number(value);
 if (!Number.isFinite(n) || n < rule.min || n > rule.max) {
 return res.status(400).json({ ok: false, error: `'${key}' deve ser número entre ${rule.min} e ${rule.max}.` });
 }
 normalizedValue = String(n);
 } else if (rule.type === "boolean") {
 const s = String(value).toLowerCase();
 if (s !== "true" && s !== "false" && s !== "1" && s !== "0") {
 return res.status(400).json({ ok: false, error: `'${key}' deve ser booleano (true/false).` });
 }
 normalizedValue = (s === "true" || s === "1") ? "true" : "false";
 } else if (rule.type === "map") {
 const mId = String(value || "").trim();
 const mRes = await db.execute({ sql: "SELECT id FROM maps WHERE id = ? LIMIT 1", args: [mId] });
 if (mRes.rows.length === 0) {
 return res.status(400).json({ ok: false, error: `Mapa '${mId}' não encontrado.` });
 }
 normalizedValue = mId;
 }
 await db.execute({
 sql: `INSERT INTO game_settings (key, value) VALUES (?, ?)
 ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
 args: [key, normalizedValue]
 });
 await gameData.loadAll();
 if (key === "base_speed_scale" && gameEngine?.players) {
 const newScale = Number(normalizedValue) || 1.1;
 for (const p of gameEngine.players.values()) {
 p.speedScale = newScale;

// FILE: src/routes/admin/systemRouter.js (L398-L410)
 router.post("/reload-cache", checkAdminAuth, async (req, res) => {
 try {
 await gameData.loadAll();
 await gameEngine.mapManager.loadAllMaps();
 if (gameEngine?.loot) await gameEngine.loot.init();
 res.json({ ok: true, message: "Cache recarregado com sucesso no servidor!" });
 } catch (err) {
 res.status(500).json({ ok: false, error: err.message });
 }
 });
}

// FILE: public/js/ui/UIManager.js (L895-L920)
 this.socket.on("auth_success", (data) => {
 clearError();
 this.userId = data.userId;
 this.username = data.username;
 this.token = data.token;
 if (data.token) localStorage.setItem("witcher_token", data.token);
 localStorage.setItem("witcher_cached_user", data.username);
 localStorage.removeItem("witcher_cached_pwd");
 this.fadeAmbientAudio();
 document.getElementById("auth-screen").classList.add("hidden");
 this.socket.emit("get_heroes");
 });
 this.socket.on("heroes_list", (heroes) => {
 this.renderHeroesSelection(heroes);
 });
 this.socket.on("join_error", (msg) => {
 if (this._joinTimeout) {
 clearTimeout(this._joinTimeout);
 this._joinTimeout = null;
 }

// FILE: public/js/ui/UIManager.js (L1410-L1445)
 this._joinTimeout = setTimeout(() => {
 if (window.WitcherLoading && !document.getElementById("witcher-loading-screen")?.classList.contains("hidden")) {
 window.WitcherLoading.hide();
 selectScreen.classList.remove("hidden");
 btnConfirm.disabled = false;
 btnConfirm.style.opacity = "1";
 const msg = "Tempo limite de resposta do servidor ao carregar o mundo. Tente novamente.";
 if (typeof this.showGameToast === "function") this.showGameToast(`⚠️ ${msg}`, "error");
 else if (typeof this.showAuthError === "function") this.showAuthError(msg);
 }
 }, 60000);
 const urlParams = new URLSearchParams(window.location.search);
 const testMapParam = urlParams.get("testMap") || urlParams.get("map") || undefined;
 const payload = {
 token: this.token || localStorage.getItem("witcher_token"),
 userId: this.userId,
 charName: this.username,
 heroId: this.selectedHeroId,
 testMap: testMapParam
 };
 const emitJoin = () => this.socket.emit("join_game", payload);
 if (this.socket.connected) {
 emitJoin();
 } else {
 this.socket.connect();
 this.socket.once("connect", emitJoin);
 }
 };
 }
 }
 setupHotbar(skills, heroId) {
 this.currentSkills = skills;
 this.hotbarItemBindings = this.hotbarItemBindings || {};

// FILE: public/js/ui/UIManager.js (L3214-L3232)
 container.scrollTop = container.scrollHeight;
 });
 this.socket.off("system_event");
 this.socket.on("system_event", (data) => {
 const msg = document.createElement("div");
 msg.className = `chat-msg ${data.category || "events"}`;
 msg.dataset.channel = "events";
 msg.innerText = `[Aviso] ${data.text}`;
 container.appendChild(msg);
 this.filterChatMessages();
 container.scrollTop = container.scrollHeight;
 if (data?.text && this.showGameToast) {
 const lower = String(data.text).toLowerCase();
 const isErr = /não pode|insuficiente|inválid|bloquead|erro|aproxime|desequipe|incompatível|volte até/.test(lower);
 const isOk = /equipou|desequipou|vendido|compra concluída|concluíd|recompensa|desbloquead/.test(lower);
 const tType = isErr ? "warning" : (isOk ? "success" : "info");
 this.showGameToast(data.text, tType, isErr ? 4200 : 2800);
 }

// FILE: public/js/ui/UIManager.js (L4775-L4815)
 if (namesToggle) {
 namesToggle.addEventListener("change", (e) => {
 const visible = e.target.checked;
 localStorage.setItem("witcher_show_names", visible ? "1" : "0");
 document.querySelectorAll(".player-name-tag, .monster-name-tag").forEach(el => {
 el.style.display = visible ? "block" : "none";
 });
 });
 }
 document.getElementById("btn-cfg-logout")?.addEventListener("click", async () => {
 const ok = await window.customConfirm("Deseja realmente sair do mundo e voltar à tela inicial?", "Desconectar do Continente");
 if (ok) {
 localStorage.removeItem("witcher_token");
 localStorage.removeItem("witcher_cached_user");
 localStorage.removeItem("witcher_cached_pwd");
 sessionStorage.clear();
 window.location.reload();
 }
 });
 document.querySelectorAll(".modal-backdrop").forEach((backdrop) => {
 backdrop.addEventListener("click", () => {
 document.querySelectorAll(".witcher-modal").forEach((m) => m.classList.add("hidden"));
 });
 });
 document.querySelectorAll(".market-tab-btn").forEach((btn) => {
 btn.addEventListener("click", () => {
 document.querySelectorAll(".market-tab-btn").forEach((b) => b.classList.remove("active"));
 btn.classList.add("active");
 const tab = btn.dataset.marketTab;
 if (tab === "browse") {
 document.getElementById("market-browse-content")?.classList.remove("hidden");
 document.getElementById("market-sell-content")?.classList.add("hidden");
 this.socket.emit("market_browse");
 } else {
 document.getElementById("market-browse-content")?.classList.add("hidden");
 document.getElementById("market-sell-content")?.classList.remove("hidden");
```

## 4. Problema 2 — Perda de Nível / Ouro ao Relogar
```js
// FILE: src/db/persistence.js (L139-L218)
 static _buildPlayerSaveStatement(player, { force = false } = {}) {
 if (!player || !player.id) return null;
 const snap = typeof player.getSaveSnapshot === "function" ? player.getSaveSnapshot() : {
 x: Math.round(player.x || 0),
 y: Math.round(player.y || 0),
 hp: Math.round(player.hp || 0),
 maxHp: player.maxHp || 100,
 energy: Math.round(player.energy || 0),
 maxEnergy: player.maxEnergy || 100,
 level: player.level || 1,
 exp: player.exp || 0,
 gold: player.gold ?? 0,
 mapId: player.mapId || "pomarbranco",
 flags: typeof player.flags === "object" ? JSON.stringify(player.flags) : (player.flags || "{}")
 };
 const maxUnlockedLvl = Number(player.flags?.max_unlocked_level || 1);
 if (Number(snap.level || 1) < maxUnlockedLvl) {
 snap.level = maxUnlockedLvl;
 player.level = maxUnlockedLvl;
 }
 const rangeCheck = this.validatePlayerForSave(player, snap);
 if (!rangeCheck.ok) {
 console.warn(`[Persistência] Save abortado para ${player.name || player.id}: ${rangeCheck.reason}`);
 return null;
 }
 const dirtyFields = typeof player.getDirtyFields === "function"
 ? player.getDirtyFields(snap)
 : null;
 if (!force && dirtyFields && dirtyFields.length === 0) {
 return null;
 }
 const ts = Date.now();
 const setClauses = [
 "pos_x = ?",
 "pos_y = ?",
 "current_hp = ?",
 "max_hp = ?",
 "current_energy = ?",
 "max_energy = ?",
 "level = ?",
 "experience = ?",
 "map_id = ?",
 "flags = ?",
 "save_ts = ?",
 "updated_at = CURRENT_TIMESTAMP"
 ];
 const args = [
 snap.x,
 snap.y,
 snap.hp,
 snap.maxHp,
 snap.energy,
 snap.maxEnergy,
 snap.level,
 snap.exp,
 snap.mapId,
 snap.flags,
 ts
 ];
 args.push(player.id, ts);
 return {
 stmt: {
 sql: `UPDATE characters SET ${setClauses.join(", ")} WHERE id = ? AND COALESCE(save_ts, 0) <= ?`,
 args
 },
 snap,
 ts,
 includeGold: false
 };
 }

// FILE: src/db/persistence.js (L248-L280)
 static async savePlayer(player, { force = false, skipLock = false } = {}) {
 if (!player || !player.id) return { ok: false, skipped: true };
 const run = async () => {
 const built = this._buildPlayerSaveStatement(player, { force });
 if (!built) return { ok: true, skipped: true };
 const backoffs = [100, 250, 500];
 for (let attempt = 0; attempt <= backoffs.length; attempt++) {
 try {
 await db.execute(built.stmt);
 this.pendingSaves.delete(player.id);
 if (typeof player.markSaved === "function") {
 player.markSaved(built.snap, built.includeGold);
 }
 this.metrics.totalWrites += 1;
 return { ok: true };
 } catch (err) {
 const isBusy = String(err?.code || err?.message || "").includes("SQLITE_BUSY");
 if (isBusy && attempt < backoffs.length) {
 await new Promise((r) => setTimeout(r, backoffs[attempt]));
 continue;
 }
 this.pendingSaves.set(player.id, { stmt: built.stmt, snap: built.snap, ts: built.ts });
 console.error(`[Persistência][ALERTA CRÍTICO] Falha ao salvar jogador ${player.name} (${player.id}) após ${attempt + 1} tentativa(s); enfileirado em pendingSaves:`, err.message);
 return { ok: false, error: err.message };
 }
 }
 return { ok: false };
 };
 return skipLock ? run() : withPlayerLock(player.id, run);
 }

// FILE: src/db/persistence.js (L285-L341)
 static async batchSavePlayers(playersMap, { forceAll = false } = {}) {
 if (!playersMap || playersMap.size === 0) {
 this.metrics.cycles += 1;
 this.metrics.lastCycleWrites = 0;
 return { writes: 0, totalPlayers: 0 };
 }
 const candidates = Array.from(playersMap.values());
 const prepared = [];
 for (const player of candidates) {
 const built = this._buildPlayerSaveStatement(player, { force: forceAll });
 if (built) {
 prepared.push({ player, ...built });
 }
 }
 this.metrics.cycles += 1;
 if (prepared.length === 0) {
 this.metrics.lastCycleWrites = 0;
 return { writes: 0, totalPlayers: candidates.length };
 }
 const CHUNK_SIZE = 50;
 let totalWrites = 0;
 let lastError = null;
 for (let i = 0; i < prepared.length; i += CHUNK_SIZE) {
 const chunk = prepared.slice(i, i + CHUNK_SIZE);
 try {
 await db.batch(chunk.map((c) => c.stmt), "write");
 for (const item of chunk) {
 this.pendingSaves.delete(item.player.id);
 if (typeof item.player.markSaved === "function") {
 item.player.markSaved(item.snap, item.includeGold);
 }
 }
 totalWrites += chunk.length;
 } catch (err) {
 lastError = err.message;
 console.warn(`[Persistência] Falha no chunk de autosave (${chunk.length} jogadores), executando fallback individual:`, err.message);
 for (const c of chunk) {
 const singleRes = await this.savePlayer(c.player, { force: true });
 if (singleRes?.ok && !singleRes?.skipped) {
 totalWrites += 1;
 }
 }
 }
 }
 this.metrics.totalWrites += totalWrites;
 this.metrics.lastCycleWrites = totalWrites;
 if (totalWrites > 0) {
 console.log(`[Persistência] Autosave batch: ${totalWrites} write(s) (${totalWrites}/${candidates.length} jogadores modificados).`);
 }
 return lastError ? { writes: totalWrites, totalPlayers: candidates.length, error: lastError } : { writes: totalWrites, totalPlayers: candidates.length };
 }

// FILE: src/db/persistence.js (L366-L388)
 static async earnGold(player, amount, reason = "earn", { skipLock = false } = {}) {
 if (!player || !player.id) return { ok: false, gold: 0 };
 const amt = Math.floor(Number(amount));
 if (!Number.isFinite(amt) || amt <= 0) return { ok: false, gold: Number(player.gold || 0) };
 const run = async () => {
 const res = await db.execute({
 sql: "UPDATE characters SET gold = MIN(1000000000, gold + ?) WHERE id = ? RETURNING gold",
 args: [amt, player.id]
 });
 if (!res.rows || res.rows.length === 0) {
 return { ok: false, gold: Number(player.gold || 0) };
 }
 const nextGold = Number(res.rows[0].gold);
 player.gold = nextGold;
 player._goldPersistedValue = nextGold;
 await db.execute({
 sql: "INSERT INTO audit_transactions (id, character_id, user_id, type, gold_delta, balance_after, ref) VALUES (?, ?, ?, ?, ?, ?, ?)",
 args: [`tx_earn_${crypto.randomUUID()}`, player.id, player.userId || null, String(reason || "earn"), amt, nextGold, String(reason || "earn")]
 }).catch(() => {});
 return { ok: true, gold: nextGold, delta: amt, reason };
 };
 return skipLock ? run() : withPlayerLock(player.id, run);
 }

// FILE: src/db/persistence.js (L393-L415)
 static async spendGold(player, amount, reason = "spend", { skipLock = false } = {}) {
 if (!player || !player.id) return { ok: false, reason: "INVALID_PLAYER", gold: 0 };
 const amt = Math.floor(Number(amount));
 if (!Number.isFinite(amt) || amt <= 0) return { ok: false, reason: "INVALID_AMOUNT", gold: Number(player.gold || 0) };
 const run = async () => {
 const res = await db.execute({
 sql: "UPDATE characters SET gold = gold - ? WHERE id = ? AND gold >= ? RETURNING gold",
 args: [amt, player.id, amt]
 });
 if (!res.rows || res.rows.length === 0) {
 return { ok: false, reason: "INSUFFICIENT_GOLD", gold: Number(player.gold || 0) };
 }
 const nextGold = Number(res.rows[0].gold);
 player.gold = nextGold;
 player._goldPersistedValue = nextGold;
 await db.execute({
 sql: "INSERT INTO audit_transactions (id, character_id, user_id, type, gold_delta, balance_after, ref) VALUES (?, ?, ?, ?, ?, ?, ?)",
 args: [`tx_spend_${crypto.randomUUID()}`, player.id, player.userId || null, String(reason || "spend"), -amt, nextGold, String(reason || "spend")]
 }).catch(() => {});
 return { ok: true, gold: nextGold, delta: -amt, reason };
 };
 return skipLock ? run() : withPlayerLock(player.id, run);
 }

// FILE: src/game/Player.js (L28-L138)
 constructor({ id, socketId, userId, name, heroId, x, y, mapId, hp, energy, level, exp, gold, flags, inventory, preloadedInventory, gameEngine }) {
 this.id = id;
 this.socketId = socketId;
 this.userId = userId;
 this.name = name;
 this.heroId = heroId;
 this.hero = HEROES_DATA[heroId] || HEROES_DATA.geralt;
 this.gameEngine = gameEngine || null;
 this.mapId = mapId || "pomarbranco";
 this.x = Number(x) || 680;
 this.y = Number(y) || 400;
 this.facing = "down";
 this.isMoving = false;
 this.level = level || 1;
 this.exp = exp || 0;
 this.gold = Number.isFinite(Number(gold)) ? Number(gold) : 50;
 this.flags = typeof flags === "string" ? JSON.parse(flags || "{}") : (flags || {});
 this.maxHp = this.hero.hp;
 this.hp = hp !== undefined && hp !== null ? Number(hp) : this.maxHp;
 this.maxEnergy = this.hero.energy;
 this.energy = energy !== undefined && energy !== null ? Number(energy) : this.maxEnergy;
 this.attack = this.hero.attack || 50;
 this.defense = this.hero.defense || 22;
 this.physAtk = this.attack;
 this.magicAtk = this.hero.magicAtk || 35;
 this.physDef = this.defense;
 this.magicDef = this.hero.magicDef || 18;
 this.moveSpeed = this.hero.moveSpeed || 125;
 this.attackSpeedMs = this.hero.attackSpeedMs || 800;
 this.debuffResistance = this.hero.debuffResistance || 15;
 this.critResistance = this.hero.critResistance || 15;
 const configuredScale = Number(gameData.settings?.get("base_speed_scale"));
 this.speedScale = Number.isFinite(configuredScale) && configuredScale > 0
 ? configuredScale
 : (CONFIG.MOVEMENT?.BASE_SPEED_SCALE || 1.1);
 this.baseSpeed = this.moveSpeed * this.speedScale;
 this.heroCooldowns = new Map();
 this.cooldowns = new Map();
 this.heroCooldowns.set(this.heroId, this.cooldowns);
 this.buffs = new Map();
 this._ccImmunity = new Map();
 this.isMeditating = false;
 this.meditateEndTime = 0;
 this.lastCombatTime = 0;
 this.transformedSprite = null;
 this.transformationExpiry = 0;
 this.transformationBonuses = null;
 this.activeStance = "mode_a";
 this.lastStanceToggle = 0;
 this.partyId = null;
 this.spawnProtectionUntil = 0;
 this.isDead = false;
 this.deathTime = 0;
 this.respawnAt = 0;
 this.inventory = Array.isArray(preloadedInventory)
 ? preloadedInventory
 : (Array.isArray(inventory) ? inventory : []);
 this._flagsDirty = true;
 this._lastSelfFlagsJson = null;
 this.lastMoveTime = Date.now();
 this.lastBudgetRefill = Date.now();
 this.moveBudget = this.baseSpeed * 1.2 + 96;
 this.movePacketCount = 0;
 this.skillPacketCount = 0;
 this.rateLimitResetTime = Date.now() + 1000;
 this.lastHeroSwitch = 0;
 this.isCombatLogging = false;
 this.lastActivityAt = Date.now();
 this.timers = new Set();
 this._floorEventCooldowns = new Map();
 this.combatLogTimer = null;
 if (!this.flags || typeof this.flags !== "object") {
 try {
 this.flags = typeof flags === "string" ? JSON.parse(flags || "{}") : (flags || {});
 } catch { this.flags = {}; }
 }
 const maxUnlocked = Number(this.flags.max_unlocked_level || 1);
 if (this.level < maxUnlocked) {
 this.level = maxUnlocked;
 }
 this.recalculateStats();
 if (!Number.isFinite(this.hp) || this.hp <= 0) {
 this.hp = Math.max(1, Math.round(this.maxHp * 0.25));
 this.isDead = false;
 }
 this._goldPersistedValue = this.gold;
 this._lastSaved = this.getSaveSnapshot();
 }

// FILE: src/game/Player.js (L1070-L1103)
 addExp(amount, { skipImmediateSave = false } = {}) {
 const expMult = 1 + (Math.max(0, Number(this.expBoostPct || 0)) / 100);
 const gain = Math.max(0, Math.round((Number(amount) || 0) * expMult));
 if (gain <= 0) return { leveledUp: false, newLevel: this.level };
 this.exp += gain;
 let leveledUp = false;
 let expNeeded = this.getExpRequired(this.level);
 while (this.exp >= expNeeded && this.level < 99) {
 this.exp -= expNeeded;
 this.level += 1;
 this.recalculateStats();
 this.hp = this.maxHp;
 this.energy = this.maxEnergy;
 leveledUp = true;
 expNeeded = this.getExpRequired(this.level);
 }
 this.flags = this.flags || {};
 const prevMaxLvl = Number(this.flags.max_unlocked_level || 1);
 if (this.level > prevMaxLvl) {
 this.flags.max_unlocked_level = this.level;
 this.markDirty?.("flags");
 }
 this.markDirty?.("experience");
 this.markDirty?.("level");
 if (!skipImmediateSave) {
 PersistenceManager.savePlayer(this).catch?.(() => {});
 }
 return { leveledUp, newLevel: this.level };
 }

// FILE: src/game/Player.js (L1138-L1195)
 toSnapshot() {
 return {
 id: this.id,
 userId: this.userId,
 socketId: this.socketId,
 isAdmin: !!this.isAdmin,
 gmGodMode: !!this.gmGodMode,
 gmInvisible: !!this.gmInvisible,
 name: this.name,
 heroName: this.hero?.name || this.name,
 heroId: this.heroId,
 mapId: this.mapId,
 title: this.hero?.title || "",
 archetype: this.hero?.archetype || "Herói de Teméria",
 description: this.hero?.description || "Personagem explorando os reinos do Continente.",
 sprite: this.transformedSprite || this.hero?.sprite_key || this.hero?.sprite || "geralt",
 isTransformed: !!this.transformedSprite,
 transformedSprite: this.transformedSprite,
 x: Math.round(this.x),
 y: Math.round(this.y),
 facing: this.facing,
 isMoving: this.isMoving,
 hp: Math.round(this.hp),
 maxHp: this.maxHp,
 isDead: !!this.isDead,
 energy: Math.round(this.energy),
 maxEnergy: this.maxEnergy,
 level: this.level,
 exp: this.exp || 0,
 expToNext: this.getExpRequired(this.level),
 gold: this.gold,
 attack: this.attack,
 defense: this.defense,
 physAtk: this.physAtk,
 magicAtk: this.magicAtk,
 physDef: this.physDef,
 magicDef: this.magicDef,
 moveSpeed: this.moveSpeed,
 attackSpeedMs: this.attackSpeedMs,
 debuffResistance: this.debuffResistance,
 critResistance: this.critResistance,
 critDamageResistance: this.critDamageResistance ?? this.critResistance,
 critChance: this.critChance ?? 15,
 critDamage: this.critDamage ?? 165,
 evasion: this.evasion ?? 8,
 hpRegen: this.hpRegen ?? 6,
 energyRegen: this.energyRegen ?? 8,
 physResistance: this.physResistance ?? 10,
 elemResistance: this.elemResistance ?? 10,
 speed: Math.round(this.baseSpeed),
 partyId: this.partyId,
 activeStance: this.activeStance || "mode_a",
 isStealthed: this.buffs.has("stealth"),
 isMeditating: this.isMeditating,
 activeAura: this.getActiveAura(),
 spawnProtectionUntil: this.spawnProtectionUntil || 0
 };
 }

// FILE: src/game/Player.js (L1197-L1277)
 toSelfStats() {
 const cooldownsObj = {};
 for (const [slot, time] of this.cooldowns.entries()) {
 cooldownsObj[slot] = Math.max(0, time - Date.now());
 }
 const BUFF_LABELS = {
 poison: { label: "Veneno", icon: "☠️" },
 bleed: { label: "Sangramento", icon: "🩸" },
 burn: { label: "Queimadura", icon: "🔥" },
 stun: { label: "Atordoado", icon: "💫" },
 slow: { label: "Lentidão", icon: "❄️" },
 shield: { label: "Escudo", icon: "🛡️" },
 cc_immune: { label: "Imune CC", icon: "⚡" },
 heal_over_time: { label: "Regeneração", icon: "💚" },
 stealth: { label: "Furtivo", icon: "👤" },
 reflect: { label: "Reflexão", icon: "🪞" },
 parry: { label: "Aparar", icon: "⚔️" }
 };
 const buffsArr = [];
 for (const [key, b] of this.buffs.entries()) {
 const meta = BUFF_LABELS[key] || { label: key, icon: PLAYER_DEBUFF_KEYS.has(key) ? "⚠️" : "✨" };
 buffsArr.push({
 key,
 name: meta.label,
 icon: meta.icon,
 isDebuff: PLAYER_DEBUFF_KEYS.has(key),
 icon_url: `/assets/icons/sk_meditate.png`,
 remainingMs: Math.max(0, b.expiresAt - Date.now())
 });
 }
 const now = Date.now();
 const fakeRich = this._gaunterFakeRichUntil && now < this._gaunterFakeRichUntil;
 const flagsJson = JSON.stringify(this.flags || {});
 const sendFlags = this._flagsDirty || flagsJson !== this._lastSelfFlagsJson;
 if (sendFlags) {
 this._flagsDirty = false;
 this._lastSelfFlagsJson = flagsJson;
 }
 const payload = {
 hp: Math.round(this.hp),
 maxHp: this.maxHp,
 isDead: !!this.isDead,
 energy: Math.round(this.energy),
 maxEnergy: this.maxEnergy,
 level: this.level,
 exp: this.exp,
 expToNext: this.getExpRequired(this.level),
 gold: fakeRich ? 99999999 : this.gold,
 gaunterFakeRichUntil: fakeRich ? this._gaunterFakeRichUntil : 0,
 attack: this.attack,
 defense: this.defense,
 physAtk: this.physAtk,
 magicAtk: this.magicAtk,
 physDef: this.physDef,
 magicDef: this.magicDef,
 moveSpeed: this.moveSpeed,
 attackSpeedMs: this.attackSpeedMs,
 debuffResistance: this.debuffResistance,
 critResistance: this.critResistance,
 critDamageResistance: this.critDamageResistance ?? this.critResistance,
 critChance: this.critChance ?? 15,
 critDamage: this.critDamage ?? 165,
 evasion: this.evasion ?? 8,
 hpRegen: this.hpRegen ?? 6,
 energyRegen: this.energyRegen ?? 8,
 physResistance: this.physResistance ?? 10,
 elemResistance: this.elemResistance ?? 10,
 speed: Math.round(this.baseSpeed),
 activeStance: this.activeStance || "mode_a",
 buffs: buffsArr,
 activeDebuffs: buffsArr.filter((b) => b.isDebuff),
 cooldowns: cooldownsObj
 };
 if (sendFlags) {
 payload.flags = this.flags || {};
 }
 return payload;
 }

// FILE: src/network/socketHandlers.js (L342-L764)
 socket.on("join_game", async (payload = {}) => {
 try {
 const { token, heroId, charName } = payload;
 let authPayload = token ? await AuthManager.verifySession(token) : null;
 if (!authPayload && authenticatedUser?.userId) {
 const checkRes = await db.execute({
 sql: "SELECT id, username, is_admin, is_banned, token_version FROM users WHERE id = ? LIMIT 1",
 args: [authenticatedUser.userId]
 });
 const u = checkRes.rows[0];
 if (u && !u.is_banned && Number(u.token_version || 1) === Number(authenticatedUser.tokenVersion || 1)) {
 authPayload = { userId: u.id, username: u.username, isAdmin: !!u.is_admin, tokenVersion: Number(u.token_version || 1) };
 }
 }
 if (!authPayload || !authPayload.userId) {
 return socket.emit("join_error", "Sessão inválida, revogada ou conta banida. Faça login novamente.");
 }
 authenticatedUser = authPayload;
 socket.data.userId = authPayload.userId;
 const hero = gameData.heroes.get(heroId);
 if (!hero) {
 return socket.emit("join_error", "Herói inválido! Selecione uma das lendas do universo The Witcher.");
 }
 const finalUserId = authPayload.userId;
 const normHeroId = String(heroId || "").toLowerCase();
 if (!authPayload.isAdmin && LOCKED_GWENT_HEROES.has(normHeroId)) {
 const unlockedSet = await getUnlockedGwentHeroesForUser(finalUserId);
 if (!unlockedSet.has(normHeroId)) {
 return socket.emit("join_error", `🔒 ${hero.name} está bloqueado! Desbloqueie trocando cartas de Gwent com Gaunter O'Dimm.`);
 }
 }
 const charId = `char_${finalUserId}_${heroId}`;
 const trainRes = await db.execute({ sql: "SELECT flags FROM characters WHERE user_id = ?", args: [finalUserId] });
 const inActiveTraining = (trainRes.rows || []).some((r) => {
 try {
 const fl = JSON.parse(r.flags || "{}");
 return fl.crach_training && fl.crach_training.heroId === heroId && Date.now() < Number(fl.crach_training.endsAt || 0);
 } catch { return false; }
 });
 if (inActiveTraining) {
 return socket.emit("join_error", `Este herói está em treinamento com Crach an Craite! Entre com outro herói para resgatá-lo ao término.`);
 }
 return await withPlayerLock(finalUserId, async () => {
 const buildJoinSuccess = (p, mInfo, { reconnected = false } = {}) => ({
 ...(reconnected ? { reconnected: true } : {}),
 player: p.toSnapshot(),
 movementConfig: {
 baseSpeedScale: Number(gameData.settings?.get("base_speed_scale")) || CONFIG.MOVEMENT?.BASE_SPEED_SCALE || 1.1,
 moveSpeed: p.moveSpeed,
 speed: Math.round(p.baseSpeed)
 },
 skills: gameData.getSkillsForHero(p.heroId || heroId),
 inventory: p.inventory || [],
 chests: gameEngine.getChestsForMap(p.mapId),
 map: {
 id: mInfo.id,
 name: mInfo.name,
 version: mInfo.version,
 nativeWidth: mInfo.nativeWidth,
 nativeHeight: mInfo.nativeHeight,
 mapScale: mInfo.mapScale,
 map_scale: mInfo.mapScale,
 imageUrl: mInfo.imageUrl,
 imageVersion: mInfo.imageVersion,
 requiredSprites: collectRequiredSpritesForMap(mInfo),
 ...mInfo.data
 }
 });
 await PersistenceManager.flushPendingSave(charId);
 let existingCombatLogEntry = null;
 for (const [oldSid, existingP] of gameEngine.players.entries()) {
 if (existingP.id === charId && existingP.isCombatLogging) {
 existingCombatLogEntry = { oldSid, player: existingP };
 break;
 }
 }
 if (existingCombatLogEntry) {
 const restored = existingCombatLogEntry.player;
 if (restored.combatLogTimer) {
 clearTimeout(restored.combatLogTimer);
 restored.combatLogTimer = null;
 }
 restored.isCombatLogging = false;
 gameEngine.players.delete(existingCombatLogEntry.oldSid);
 restored.socketId = socket.id;
 restored.isAdmin = !!authPayload.isAdmin;
 if (socket.disconnected) {
 await PersistenceManager.setCharacterOnline(charId, false).catch(() => {});
 return;
 }
 gameEngine.addPlayer(socket.id, restored);
 currentPlayer = restored;
 socket.join(restored.mapId);
 const restoredMap = gameEngine.mapManager.getMapStrict(restored.mapId) || gameEngine.mapManager.getDefaultMap();
 return socket.emit("join_success", buildJoinSuccess(restored, restoredMap, { reconnected: true }));
 }
 if (currentPlayer) {
 socket.leave(currentPlayer.mapId);
 await gameEngine.removePlayer(socket.id);
 currentPlayer = null;
 }
 for (const [oldSid, existingPlayer] of Array.from(gameEngine.players.entries())) {
 if (oldSid !== socket.id && (existingPlayer.userId === finalUserId || existingPlayer.id === charId)) {
 if (existingPlayer.combatLogTimer) {
 clearTimeout(existingPlayer.combatLogTimer);
 existingPlayer.combatLogTimer = null;
 existingPlayer.isCombatLogging = false;
 }
 clearPlayerTimers(existingPlayer);
 try {
 await PersistenceManager.savePlayer(existingPlayer, { force: true });
 } catch {}
 const oldSock = io.sockets.sockets.get(oldSid);
 if (oldSock) {
 const dupMsg = "Sua conta foi conectada em outra aba/dispositivo.";
 oldSock.emit("kicked", dupMsg);
 oldSock.emit("auth_error", dupMsg);
 oldSock.emit("force_disconnect", { reason: dupMsg });
 oldSock.emit("system_event", { category: "system", text: dupMsg });
 oldSock.emit("session_replaced", { reason: dupMsg });
 oldSock.disconnect(true);
 }
 await gameEngine.removePlayer(oldSid);
 }
 }
 const defaultMap = gameEngine.mapManager.getDefaultMap ? gameEngine.mapManager.getDefaultMap() : gameEngine.mapManager.getMapStrict("pomarbranco");
 const defaultMapId = defaultMap?.id || "pomarbranco";
 const loadedBundle = await AuthManager.loadCharacterWithInventory(charId, finalUserId);
 let charRow = loadedBundle.charRow;
 let preloadedInventory = loadedBundle.inventory;
 let targetMapId = (charRow && charRow.map_id && !charRow.map_id.startsWith("map_parallax") && gameEngine.mapManager.getMapStrict(charRow.map_id)) ? charRow.map_id : defaultMapId;
 const testMapObj = (payload.testMap && authPayload.isAdmin) ? gameEngine.mapManager.getMapStrict(payload.testMap) : null;
 const allowTestMap = Boolean(testMapObj);
 if (allowTestMap) {
 targetMapId = testMapObj.id;
 }
 const mapInfo = gameEngine.mapManager.getMapStrict(targetMapId) || defaultMap;
 const freeStart = gameEngine.findFreeSpawnPoint(targetMapId, mapInfo.spawnX, mapInfo.spawnY, charId);
 let startPosX = freeStart.x;
 let startPosY = freeStart.y;
 if (allowTestMap && mapInfo) {
 if (mapInfo.spawnX && mapInfo.spawnY) {
 startPosX = mapInfo.spawnX;
 startPosY = mapInfo.spawnY;
 } else {
 const w = (mapInfo.data && mapInfo.data.width) || Math.ceil((mapInfo.width || 1600) / 32);
 const h = (mapInfo.data && mapInfo.data.height) || Math.ceil((mapInfo.height || 1280) / 32);
 const cols = (mapInfo.data && mapInfo.data.layers && mapInfo.data.layers.collision) || [];
 let centerTx = Math.floor(w / 2);
 let centerTy = Math.floor(h / 2);
 let foundFree = false;
 if (cols.length > 0) {
 for (let r = 0; r < Math.max(w, h); r++) {
 for (let dy = -r; dy <= r; dy++) {
 for (let dx = -r; dx <= r; dx++) {
 const tx = centerTx + dx;
 const ty = centerTy + dy;
 if (tx >= 0 && tx < w && ty >= 0 && ty < h) {
 const idx = ty * w + tx;
 if (cols[idx] !== 1) {
 centerTx = tx;
 centerTy = ty;
 foundFree = true;
 break;
 }
 }
 }
 if (foundFree) break;
 }
 if (foundFree) break;
 }
 }
 startPosX = centerTx * 32 + 16;
 startPosY = centerTy * 32 + 16;
 }
 if (charRow) {
 charRow.map_id = targetMapId;
 charRow.pos_x = startPosX;
 charRow.pos_y = startPosY;
 await db.execute({
 sql: "UPDATE characters SET map_id = ?, pos_x = ?, pos_y = ? WHERE id = ?",
 args: [targetMapId, startPosX, startPosY, charId]
 }).catch(console.error);
 }
 }
 if (!charRow) {
 if (charName !== undefined && charName !== null && String(charName).trim() !== "" && !isValidDisplayName(charName)) {
 return socket.emit("join_error", "Nome de personagem inválido! Use de 3 a 30 caracteres (apenas letras, números, acentos e espaços).");
 }
 const initialCharName = (charName && isValidDisplayName(charName)) ? String(charName).trim() : (authPayload.username || hero.name);
 const normName = initialCharName.toLowerCase();
 const RESERVED_NAMES = new Set(["admin", "administrator", "gm", "gamemaster", "moderador", "moderator", "sistema", "system", "suporte", "support"]);
 const isNpcName = Array.from(gameEngine.mapManager?.npcs?.values() || []).some((n) => String(n?.name || "").trim().toLowerCase() === normName);
 if (RESERVED_NAMES.has(normName) || isNpcName) {
 return socket.emit("join_error", "Este nome é reservado e não pode ser utilizado.");
 }
 const dupNameRes = await db.execute({
 sql: "SELECT id FROM characters WHERE name = ? COLLATE NOCASE LIMIT 1",
 args: [initialCharName]
 });
 if (dupNameRes.rows?.length > 0) {
 return socket.emit("join_error", "Já existe um personagem com este nome no Continente.");
 }
 const createTx = await db.transaction("write");
 try {
 await createTx.execute({
 sql: `INSERT INTO characters
 (id, user_id, hero_id, name, level, experience, current_hp, max_hp, current_energy, max_energy, pos_x, pos_y, map_id, gold)
 VALUES (?, ?, ?, ?, 1, 0, ?, ?, ?, ?, ?, ?, ?, 50)`,
 args: [charId, finalUserId, heroId, initialCharName, hero.base_hp, hero.base_hp, hero.base_energy, hero.base_energy, startPosX, startPosY, targetMapId]
 });
 await createTx.commit();
 } catch (createErr) {
 await createTx.rollback().catch(() => {});
 throw createErr;
 }
 await PersistenceManager.grantInitialEquipment(charId, hero);
 preloadedInventory = await PersistenceManager.getInventory(charId);
 charRow = {
 id: charId,
 user_id: finalUserId,
 hero_id: heroId,
 name: initialCharName,
 level: 1,
 experience: 0,
 current_hp: hero.base_hp,
 max_hp: hero.base_hp,
 current_energy: hero.base_energy,
 max_energy: hero.base_energy,
 pos_x: startPosX,
 pos_y: startPosY,
 map_id: targetMapId,
 gold: 50
 };
 }
 if (!gameEngine.mapManager.getMapStrict(charRow.map_id)) {
 charRow.map_id = defaultMapId;
 charRow.pos_x = startPosX;
 charRow.pos_y = startPosY;
 await db.execute({
 sql: "UPDATE characters SET map_id = ?, pos_x = ?, pos_y = ? WHERE id = ?",
 args: [charRow.map_id, charRow.pos_x, charRow.pos_y, charRow.id]
 }).catch(() => {});
 }
 const activeMapInfo = gameEngine.mapManager.getMapStrict(charRow.map_id) || mapInfo;
 const mapMaxW = (activeMapInfo.width && activeMapInfo.width > 200) ? activeMapInfo.width : ((activeMapInfo.data?.width || 32) * 32);
 const mapMaxH = (activeMapInfo.height && activeMapInfo.height > 200) ? activeMapInfo.height : ((activeMapInfo.data?.height || 24) * 32);
 let finalPosX = Number(charRow.pos_x);
 let finalPosY = Number(charRow.pos_y);
 const posInvalid = !Number.isFinite(finalPosX) || !Number.isFinite(finalPosY)
 || finalPosX < 16 || finalPosX >= mapMaxW - 16 || finalPosY < 16 || finalPosY >= mapMaxH - 16
 || Boolean(gameEngine.mapManager?.isBlocked?.(charRow.map_id, finalPosX, finalPosY));
 if (posInvalid) {
 const safePos = gameEngine.findFreeSpawnPoint(charRow.map_id, activeMapInfo.spawnX || Math.floor(mapMaxW / 2), activeMapInfo.spawnY || Math.floor(mapMaxH / 2), charRow.id);
 finalPosX = safePos.x;
 finalPosY = safePos.y;
 charRow.pos_x = finalPosX;
 charRow.pos_y = finalPosY;
 await db.execute({
 sql: "UPDATE characters SET pos_x = ?, pos_y = ? WHERE id = ?",
 args: [finalPosX, finalPosY, charRow.id]
 }).catch(console.error);
 }
 if (socket.disconnected) {
 await PersistenceManager.setCharacterOnline(charId, false).catch(() => {});
 return;
 }
 const player = new Player({
 id: charRow.id,
 socketId: socket.id,
 userId: finalUserId,
 name: charRow.name,
 heroId: heroId,
 x: finalPosX,
 y: finalPosY,
 mapId: charRow.map_id,
 hp: charRow.current_hp,
 energy: charRow.current_energy,
 level: charRow.level,
 exp: charRow.experience,
 gold: Number.isFinite(Number(charRow.gold)) ? Number(charRow.gold) : 50,
 flags: charRow.flags || "{}",
 preloadedInventory: preloadedInventory || [],
 gameEngine: gameEngine
 });
 player.gameEngine = gameEngine;
 player.isAdmin = !!authPayload.isAdmin;
 player.spawnProtectionUntil = Date.now() + 5000;
 if (!Number.isFinite(player.hp) || player.hp <= 0) {
 const safeSpawn = gameEngine.findFreeSpawnPoint(player.mapId, activeMapInfo.spawnX || finalPosX, activeMapInfo.spawnY || finalPosY, player.id);
 player.x = safeSpawn.x;
 player.y = safeSpawn.y;
 player.hp = Math.max(1, Math.round(player.maxHp * 0.25));
 player.isDead = false;
 }
 const pendingDjinnExp = Number(player.flags?.pending_djinn_exp || 0);
 if (pendingDjinnExp > 0) {
 delete player.flags.pending_djinn_exp;
 player.addExp(pendingDjinnExp);
 }
 currentPlayer = player;
 gameEngine.addPlayer(socket.id, player);
 socket.join(player.mapId);
 PersistenceManager.setCharacterOnline(player.id, true).catch(() => {});
 socket.emit("join_success", buildJoinSuccess(player, mapInfo));
 });
 } catch (err) {
 console.error("[Join] Erro ao entrar no jogo:", err);
 socket.emit("join_error", "Erro ao carregar personagem no banco.");
 }
 });
 safeOn("player_move_input", (targetPos = {}) => {
 if (!currentPlayer || currentPlayer.hp <= 0) return;
 const { x, y, seq } = targetPos || {};
 const res = currentPlayer.validateAndMove(x, y);
 if (!res.valid) {
 const now = Date.now();
 if (!socket._lastCorrectPosAt || (now - socket._lastCorrectPosAt) >= 100) {
 socket._lastCorrectPosAt = now;
 socket.emit("correct_position", {
 x: currentPlayer.x,
 y: currentPlayer.y,
 ...(seq !== undefined ? { seq } : {})
 });
 }
 if (res.speedViolation && res.attemptedDist > (CONFIG.ANTI_CHEAT.TELEPORT_THRESHOLD || 180)) {
 PersistenceManager.logSecurityViolation(
 currentPlayer.userId,
 currentPlayer.id,
 "SPEED_VIOLATION",
 `Deslocamento inválido: ${res.attemptedDist.toFixed(1)}px (Orçamento: ${res.maxAllowed.toFixed(1)}px)`,
 clientIp
 );
 }
 }
 });
 safeOn("player_unstuck_jump", () => {
 if (!currentPlayer || currentPlayer.hp <= 0 || currentPlayer.isDead) return;
 if (
 currentPlayer.arenaRoomId ||
 currentPlayer._inBaraoDuel ||
 getCombatLockRemainingSec(currentPlayer) > 0 ||
 gameEngine.activeWorldBosses?.has(currentPlayer.mapId)
 ) {
 return socket.emit("system_event", { category: "system", text: "⛔ Não é possível usar Destravar durante combate, Arena, duelo ou World Boss." });
 }
 const now = Date.now();
 if (currentPlayer._lastUnstuckJump && now - currentPlayer._lastUnstuckJump < 10000) return;
 const safePos = gameEngine.mapManager?.findNearestWalkableTile(currentPlayer.mapId, currentPlayer.x, currentPlayer.y, 160);
 if (
 !safePos ||
 !Number.isFinite(safePos.x) ||
 !Number.isFinite(safePos.y) ||
 gameEngine.mapManager?.isBlocked?.(currentPlayer.mapId, safePos.x, safePos.y)
 ) {
 return;
 }
 currentPlayer._lastUnstuckJump = now;
 currentPlayer.x = safePos.x;
 currentPlayer.y = safePos.y;
 currentPlayer.lastMoveTime = now;
 socket.emit("correct_position", { x: safePos.x, y: safePos.y });
 });
 const getCombatLockRemainingSec = (player) => {
 if (!player) return 0;
 const now = Date.now();
 for (const mon of gameEngine.monsters.values()) {
 if (mon.mapId === player.mapId && mon.state !== "DEAD" && mon.targetPlayerId === player.id) {
 player.lastCombatTime = now;
 break;
 }
 }
 const elapsed = now - (player.lastCombatTime || 0);
 if (elapsed < 8000) {
 return Math.max(1, Math.ceil((8000 - elapsed) / 1000));
 }
 return 0;
 };

// FILE: src/network/socketHandlers.js (L983-L1020)
 safeOn("fast_travel_to_map", async ({ targetMapId } = {}) => {
 if (!targetMapId) return;
 await doFastTravel(targetMapId);
 });
 socket.on("get_player_characters", async () => {
 try {
 const uid = currentPlayer?.userId || authenticatedUser?.userId;
 if (!uid) return socket.emit("player_characters_error", "Usuário não autenticado.");
 const charsRes = await db.execute({
 sql: `SELECT c.id, c.hero_id, MAX(c.level) as level, c.current_hp, c.max_hp, c.experience,
 h.id as h_id, h.name as hero_name, h.archetype, h.sprite_key, h.portrait_url, h.description
 FROM hero_classes h
 LEFT JOIN characters c ON c.hero_id = h.id AND c.user_id = ?
 GROUP BY h.id
 ORDER BY h.id ASC`,
 args: [uid]
 });
 const isAdminUser = Boolean(authenticatedUser?.isAdmin || currentPlayer?.isAdmin);
 const unlockedGwent = isAdminUser ? null : await getUnlockedGwentHeroesForUser(uid);
 const characters = charsRes.rows
 .map(row => {
 const heroId = row.h_id || row.hero_id;
 return {
 heroId: heroId,
 heroName: row.hero_name,
 archetype: row.archetype,
 spriteKey: row.sprite_key,
 portraitUrl: row.portrait_url,
 description: row.description,
 level: row.level ? Number(row.level) : 1,
 hp: row.current_hp ? Number(row.current_hp) : null,
 maxHp: row.max_hp ? Number(row.max_hp) : null,
 isActive: currentPlayer?.heroId === heroId,
