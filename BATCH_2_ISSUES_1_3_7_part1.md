# Batch 2 — Problemas 1, 3, 7 + Pendências do Lote 1

## 1. Pendências do Lote 1 (Fechamento 100% de 11, 10 e 2)
```js
// FILE: public/js/scenes/GameScene.js (L278-L398)
 this.setSocket(pending.socket, pending.player, pending.map, pending.chests || []);
 this.scene.bringToTop("GameScene");
 }
 }
 async setSocket(socket, localPlayerData, mapData = null, initialChests = []) {
 if (!this._sceneCreated) {
 window.__pendingJoinData = { socket, player: localPlayerData, map: mapData, chests: initialChests || [] };
 return;
 }
 this.socket = socket;
 this.localPlayer = localPlayerData;
 if (window.WitcherLoading) {
 window.WitcherLoading.show({
 title: `Carregando ${mapData?.name || "Continente"}...`,
 subtitle: "Carregando mapa e sprites..."
 });
 }
 if (mapData) {
 await this.loadAndRenderMap(mapData);
 } else {
 this.buildFallbackMap();
 }
 if (Array.isArray(initialChests) && initialChests.length > 0) {
 this.syncMapChests?.(initialChests);
 }
 document.getElementById("hud-overlay")?.classList.remove("hidden");
 await new Promise((r) => requestAnimationFrame(r));
 if (window.WitcherLoading) {
 window.WitcherLoading.progress(100);
 window.WitcherLoading.hide();
 }
 if (this.localPlayerSprite) {
 this.localPlayerSprite.destroy();
 this.localPlayerSprite = null;
 }
 if (this.localPlayerNameText) {
 this.localPlayerNameText.destroy();
 this.localPlayerNameText = null;
 }
 if (this.localPlayerShadow) {
 this.localPlayerShadow.destroy();
 this.localPlayerShadow = null;
 }
 const initialSprite = localPlayerData.sprite || "geralt";
 const initLocalDepth = 100 + Math.floor(localPlayerData.y);
 if (this.textures.exists(initialSprite)) {
 if (window.enableHeroMipmap) {
 window.enableHeroMipmap(initialSprite);
 } else {
 this.textures.get(initialSprite)?.setFilter(Phaser.Textures.FilterMode.LINEAR);
 }
 }
 this.localPlayerShadow = this.add.ellipse(localPlayerData.x, localPlayerData.y, 28, 10, 0x000000, 0.35);
 this.localPlayerShadow.setDepth(initLocalDepth - 1);
 this.localPlayerSprite = this.add.sprite(localPlayerData.x, localPlayerData.y, initialSprite, 0);
 this.applyHeroAppearance(this.localPlayerSprite, initialSprite, localPlayerData.facing || "down");
 this.localPlayerSprite.setDepth(initLocalDepth);
 if (this.cameras?.main) {
 this.cameras.main.startFollow(this.localPlayerSprite, true, 0.12, 0.12);
 }
 this.localPlayerNameText = this.add.text(localPlayerData.x, localPlayerData.y - this.localPlayerSprite.displayHeight - 6, localPlayerData.name, {
 fontFamily: '"Cinzel", "MedievalSharp", Georgia, serif',
 fontSize: "11px",
 fontStyle: "bold",
 color: "#f6e05e",
 stroke: "#000000",
 strokeThickness: 3,
 resolution: 3
 }).setOrigin(0.5).setDepth(initLocalDepth + 1);
 this.cameras.main.startFollow(this.localPlayerSprite, true, 0.075, 0.075);
 this.cameras.main.setFollowOffset(0, -35);
 this.cameras.main.setDeadzone(30, 24);
 this.camLookAhead = { x: 0, y: 0 };
 const isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
 const isMobile = window.innerWidth <= 920 || window.innerHeight <= 500 || isTouch;
 const defaultInitialZoom = isMobile ? 1.25 : 1.35;
 this.currentZoom = defaultInitialZoom;
 this.cameras.main.setZoom(defaultInitialZoom);
 this.setGameZoom = (targetZoom, animate = true) => {
 const minZ = this.calculateMinZoom();
 const maxZ = 2.5;
 this.currentZoom = Phaser.Math.Clamp(Math.round(targetZoom * 100) / 100, minZ, maxZ);
 if (animate) {
 this.cameras.main.zoomTo(this.currentZoom, 280, 'Cubic.easeOut');
 } else {
 this.cameras.main.setZoom(this.currentZoom);
 }
 window.dispatchEvent(new CustomEvent("game_zoom_updated", { detail: { zoom: this.currentZoom, minZoom: minZ, maxZoom: maxZ } }));
 };
 this.setGameZoom(defaultInitialZoom, false);
 [
 "world_update", "map_chests", "chest_spawned", "chest_opened",
 "escort_sheep_update", "escort_sheep_removed",
 "skill_executed", "combat_event", "event_actions", "correct_position",
 "player_died", "player_respawned", "player_respawned_world", "player_protection_ended",
 "player_unstuck_success", "monster_scale_updated", "npc_scale_updated", "npc_moved",
 "barao_duel_ended", "world_data_updated", "map_collisions_updated", "player_left",
 "fast_travel_success", "map_changed", "map_state",
 "map_collision_updated", "map_live_updated", "player_hero_switched", "player_stance_changed"
 ].forEach((evName) => this.socket.off(evName));

// FILE: public/js/scenes/GameScene.js (L1043-L1076)
 clearOtherEntities() {
 this.selectedTargetId = null;
 this.autoAttackTargetId = null;
 this.combatTargetId = null;
 if (this.targetSelectionSprite) {
 this.targetSelectionSprite.setVisible(false);
 }
 this.otherPlayers.forEach((p) => {
 if (p.shadow) p.shadow.destroy();
 if (p.nameTag) p.nameTag.destroy();
 if (p.sprite) p.sprite.destroy();
 if (p.nameText) p.nameText.destroy();
 if (p.hpBarBg) p.hpBarBg.destroy();
 if (p.hpBarFill) p.hpBarFill.destroy();
 if (typeof p.destroy === "function") p.destroy();
 });
 this.otherPlayers.clear();
 this.monsters.forEach((m) => {
 if (m.shadow) m.shadow.destroy();
 if (m.nameTag) m.nameTag.destroy();
 if (m.hpBar) m.hpBar.destroy();
 if (m.sprite) m.sprite.destroy();
 if (m.nameText) m.nameText.destroy();
 if (m.hpBarBg) m.hpBarBg.destroy();
 if (m.hpBarFill) m.hpBarFill.destroy();
 if (typeof m.destroy === "function") m.destroy();
 });
 this.monsters.clear();
 if (this._worldMonstersCache) this._worldMonstersCache.clear();
 if (this._worldPlayersCache) this._worldPlayersCache.clear();
 }

// FILE: public/js/scenes/GameScene.js (L1209-L1350)
 ensureHeroAnimations(key) {
 if (!key) return;
 const cleanKey = key.replace(/^hero_/, "");
 let validTex = null;
 if (this.textures.exists(key)) validTex = key;
 else if (this.textures.exists(`hero_${cleanKey}`)) validTex = `hero_${cleanKey}`;
 else if (this.textures.exists(cleanKey)) validTex = cleanKey;
 if (!validTex) return;
 const manifest = window.SPRITES_MANIFEST || {};
 const meta = manifest[key] || manifest[`hero_${cleanKey}`] || manifest[cleanKey] || {};
 const pattern = meta.pattern || (meta.cols === 3 ? "3x4" : (meta.cols === 1 ? "1x1" : "4x4"));
 const animPrefixes = [key];
 if (cleanKey !== key) animPrefixes.push(cleanKey);
 else animPrefixes.push(`hero_${cleanKey}`);
 if (pattern === "1x1") {
 const dirs = ["down", "left", "right", "up"];
 for (const pfx of animPrefixes) {
 for (const d of dirs) {
 if (!this.anims.exists(`${pfx}_walk_${d}`)) {
 this.anims.create({
 key: `${pfx}_walk_${d}`,
 frames: this.anims.generateFrameNumbers(validTex, { frames: [0] }),
 frameRate: 1,
 repeat: -1
 });
 }
 if (!this.anims.exists(`${pfx}_idle_${d}`)) {
 this.anims.create({
 key: `${pfx}_idle_${d}`,
 frames: this.anims.generateFrameNumbers(validTex, { frames: [0] }),
 frameRate: 1,
 repeat: -1
 });
 }
 }
 }
 return;
 }
 if (pattern === "3x4") {
 const dirs = [
 { name: "down", frames: [0, 1, 2, 1], idle: 1, atk: [0, 2, 1] },
 { name: "left", frames: [3, 4, 5, 4], idle: 4, atk: [3, 5, 4] },
 { name: "right", frames: [6, 7, 8, 7], idle: 7, atk: [6, 8, 7] },
 { name: "up", frames: [9, 10, 11, 10], idle: 10, atk: [9, 11, 10] }
 ];
 for (const pfx of animPrefixes) {
 for (const d of dirs) {
 if (!this.anims.exists(`${pfx}_walk_${d.name}`)) {
 this.anims.create({
 key: `${pfx}_walk_${d.name}`,
 frames: this.anims.generateFrameNumbers(validTex, { frames: d.frames }),
 frameRate: 10,
 repeat: -1
 });
 }
 if (!this.anims.exists(`${pfx}_idle_${d.name}`)) {
 this.anims.create({
 key: `${pfx}_idle_${d.name}`,
 frames: this.anims.generateFrameNumbers(validTex, { frames: [d.idle] }),
 frameRate: 1,
 repeat: -1
 });
 }
 }
 }
 } else {
 const cleanLow = String(cleanKey || "").toLowerCase();
 let dirs;
 if (cleanLow === "liche") {
 dirs = [
 { name: "down",  frames: [0, 1, 3],       idle: 1,  atk: [0, 1, 3] },
 { name: "left",  frames: [4, 6, 7],       idle: 4,  atk: [4, 6, 7] },
 { name: "right", frames: [9, 10, 11],     idle: 9,  atk: [9, 10, 11] },
 { name: "up",    frames: [12, 13, 14, 15], idle: 13, atk: [12, 13, 14] }
 ];
 if (!this.anims.exists("liche_teleport")) {
 this.anims.create({
 key: "liche_teleport",
 frames: this.anims.generateFrameNumbers(validTex, { frames: [2, 5, 8] }),
 frameRate: 8,
 repeat: 0
 });
 }
 } else if (cleanLow === "necroso") {
 dirs = [
 { name: "down",  frames: [0, 1, 2],    idle: 1,  atk: [0, 1, 2] },
 { name: "left",  frames: [4, 5, 6, 7], idle: 5,  atk: [4, 5, 6] },
 { name: "right", frames: [8, 9, 10],   idle: 9,  atk: [8, 9, 10] },
 { name: "up",    frames: [12, 13, 14], idle: 13, atk: [12, 13, 14] }
 ];
 if (!this.anims.exists("necroso_critical")) {
 this.anims.create({
 key: "necroso_critical",
 frames: this.anims.generateFrameNumbers(validTex, { frames: [3, 11, 15, 11] }),
 frameRate: 7,
 repeat: -1
 });
 }
 } else {
 const idleCol = 1;
 dirs = [
 { name: "down", frames: [0, 1, 2, 3], idle: 0 * 4 + idleCol, atk: [0, 1, 2, 0] },
 { name: "left", frames: [4, 5, 6, 7], idle: 1 * 4 + idleCol, atk: [4, 5, 6, 4] },
 { name: "right", frames: [8, 9, 10, 11], idle: 2 * 4 + idleCol, atk: [8, 9, 10, 8] },
 { name: "up", frames: [12, 13, 14, 15], idle: 3 * 4 + idleCol, atk: [12, 13, 14, 12] }
 ];
 }
 for (const pfx of animPrefixes) {
 for (const d of dirs) {
 if (!this.anims.exists(`${pfx}_walk_${d.name}`)) {
 this.anims.create({
 key: `${pfx}_walk_${d.name}`,
 frames: this.anims.generateFrameNumbers(validTex, { frames: d.frames }),
 frameRate: 10,
 repeat: -1
 });
 }
 if (!this.anims.exists(`${pfx}_idle_${d.name}`)) {
 this.anims.create({
 key: `${pfx}_idle_${d.name}`,
 frames: this.anims.generateFrameNumbers(validTex, { frames: [d.idle] }),
 frameRate: 1,
 repeat: -1
 });
 }
 if (!this.anims.exists(`${pfx}_atk_${d.name}`)) {
 this.anims.create({
 key: `${pfx}_atk_${d.name}`,
 frames: this.anims.generateFrameNumbers(validTex, { frames: d.atk }),
 frameRate: 12,
 repeat: 0
 });
 }
 }
 }
 }
 }

// FILE: public/js/scenes/GameScene.js (L1408-L1412)
 isSlicedSpriteReady(key) {
 if (!key || !this.textures.exists(key)) return false;
 const tex = this.textures.get(key);
 return Boolean(tex && tex.frameTotal > 1);
 }

// FILE: public/js/scenes/GameScene.js (L1562-L1587)
 _cleanupOldMapTextures(newMapId) {
 if (!this._loadedMapTextureKeys) this._loadedMapTextureKeys = new Set();
 const toRemove = [];
 const expectedPrefix = newMapId ? `map_bg_${newMapId}` : "";
 for (const key of this._loadedMapTextureKeys) {
 if (!this._isPermanentTexture(key)) {
 const isCurrentMapTex = Boolean(
 expectedPrefix &&
 (key === expectedPrefix || key.startsWith(`${expectedPrefix}_v`) || key.startsWith(`${expectedPrefix}_chk_`))
 );
 if (!isCurrentMapTex) {
 toRemove.push(key);
 }
 }
 }
 for (const key of toRemove) {
 try {
 if (this.textures.exists(key)) {
 this.textures.remove(key);
 }
 this._loadedMapTextureKeys.delete(key);
 } catch (err) {
 console.warn(`[AntiLeak] Erro ao descarregar textura ${key}:`, err);
 }
 }
 }

// FILE: public/js/scenes/GameScene.js (L1954-L1960)
 _hasValidTexture(key) {
 if (!key || !this.textures?.exists(key)) return false;
 const tex = this.textures.get(key);
 if (!tex || tex.key === "__MISSING") return false;
 const w = tex.source?.[0]?.width || tex.getSourceImage?.()?.width || 0;
 return w > 0;
 }

// FILE: public/js/scenes/GameScene.js (L1962-L1999)
 async _awaitPhaserLoad(totalQueued = 1, label = "Carregando cenário...") {
 if (totalQueued <= 0 && this.load.list.size === 0) {
 if (window.WitcherLoading) window.WitcherLoading.progress(100);
 return;
 }
 const denom = Math.max(1, totalQueued || this.load.list.size || 1);
 await new Promise((resolve) => {
 let finished = false;
 const onProgress = (v) => {
 if (window.WitcherLoading) {
 const pct = Math.round(v * 100);
 const doneCount = Math.min(denom, Math.round(v * denom));
 window.WitcherLoading.progress(pct);
 window.WitcherLoading.setText(null, `${label} (${doneCount}/${denom})`);
 }
 };
 const onError = (file) => {
 console.error(`[MapLoader] Erro ao carregar asset (404/rede): ${file?.key || "?"} -> ${file?.src || "?"}`);
 };
 const done = () => {
 if (finished) return;
 finished = true;
 clearTimeout(safetyTimer);
 this.load.off("progress", onProgress);
 this.load.off("loaderror", onError);
 this.load.off("complete", done);
 resolve();
 };
 const safetyTimer = setTimeout(() => {
 console.warn(`[MapLoader] Timeout de segurança (12s) em _awaitPhaserLoad (${label}). Prosseguindo.`);
 done();
 }, 12000);
 this.load.on("progress", onProgress);
 this.load.on("loaderror", onError);
 this.load.once("complete", done);
 this.load.start();
 });
 }

// FILE: public/js/scenes/GameScene.js (L2093-L2120)
 async loadAndRenderMap(mapData, { keepLoadingOpen = false } = {}) {
 if (!mapData) return false;
 const token = (this._mapLoadToken = (this._mapLoadToken || 0) + 1);
 this._isLoadingMapAssets = true;
 if (window.WitcherLoading) {
 window.WitcherLoading.show({
 title: `Carregando ${mapData.name || "Mapa"}...`,
 subtitle: "Carregando mapa e sprites..."
 });
 }
 try {
 await this.buildMapFromData(mapData, token);
 if (token !== this._mapLoadToken) return false;
 if (!keepLoadingOpen) {
 await new Promise((r) => requestAnimationFrame(r));
 if (token !== this._mapLoadToken) return false;
 }
 return true;
 } finally {
 if (!keepLoadingOpen && token === this._mapLoadToken) {
 this._isLoadingMapAssets = false;
 if (window.WitcherLoading) {
 window.WitcherLoading.progress(100);
 window.WitcherLoading.hide();
 }
 }
 }
 }

// FILE: public/js/scenes/BootScene.js (L155-L451)
 create() {
 const manifest = window.SPRITES_MANIFEST || {};
 const registerAnim = (key, pattern = "4x4") => {
 if (!this.textures.exists(key)) return;
 const cleanKey = key.replace(/^hero_/, "");
 const animPrefixes = [key];
 if (cleanKey !== key) animPrefixes.push(cleanKey);
 else animPrefixes.push(`hero_${cleanKey}`);
 if (pattern === "1x1") {
 const dirs = ["down", "left", "right", "up"];
 for (const pfx of animPrefixes) {
 for (const d of dirs) {
 if (!this.anims.exists(`${pfx}_idle_${d}`)) {
 this.anims.create({
 key: `${pfx}_idle_${d}`,
 frames: this.anims.generateFrameNumbers(key, { frames: [0] }),
 frameRate: 1,
 repeat: -1
 });
 }
 if (!this.anims.exists(`${pfx}_walk_${d}`)) {
 this.anims.create({
 key: `${pfx}_walk_${d}`,
 frames: this.anims.generateFrameNumbers(key, { frames: [0] }),
 frameRate: 1,
 repeat: -1
 });
 }
 }
 }
 return;
 }
 if (pattern === "3x4") {
 const dirs = [
 { name: "down", frames: [0, 1, 2, 1], idle: 1, atk: [0, 2, 1] },
 { name: "left", frames: [3, 4, 5, 4], idle: 4, atk: [3, 5, 4] },
 { name: "right", frames: [6, 7, 8, 7], idle: 7, atk: [6, 8, 7] },
 { name: "up", frames: [9, 10, 11, 10], idle: 10, atk: [9, 11, 10] }
 ];
 for (const pfx of animPrefixes) {
 for (const d of dirs) {
 if (!this.anims.exists(`${pfx}_walk_${d.name}`)) {
 this.anims.create({
 key: `${pfx}_walk_${d.name}`,
 frames: this.anims.generateFrameNumbers(key, { frames: d.frames }),
 frameRate: 7,
 repeat: -1
 });
 }
 if (!this.anims.exists(`${pfx}_idle_${d.name}`)) {
 this.anims.create({
 key: `${pfx}_idle_${d.name}`,
 frames: this.anims.generateFrameNumbers(key, { frames: [d.idle] }),
 frameRate: 1,
 repeat: -1
 });
 }
 if (!this.anims.exists(`${pfx}_atk_${d.name}`)) {
 this.anims.create({
 key: `${pfx}_atk_${d.name}`,
 frames: this.anims.generateFrameNumbers(key, { frames: d.atk }),
 frameRate: 12,
 repeat: 0
 });
 }
 }
 }
 } else {
 const cleanK = String(key || "").replace(/^hero_/, "").toLowerCase();
 let dirs;
 if (cleanK === "liche") {
 dirs = [
 { name: "down",  frames: [0, 1, 3],       idle: 1,  atk: [0, 1, 3] },
 { name: "left",  frames: [4, 6, 7],       idle: 4,  atk: [4, 6, 7] },
 { name: "right", frames: [9, 10, 11],     idle: 9,  atk: [9, 10, 11] },
 { name: "up",    frames: [12, 13, 14, 15], idle: 13, atk: [12, 13, 14] }
 ];
 if (!this.anims.exists("liche_teleport")) {
 this.anims.create({
 key: "liche_teleport",
 frames: this.anims.generateFrameNumbers(key, { frames: [2, 5, 8] }),
 frameRate: 8,
 repeat: 0
 });
 }
 } else if (cleanK === "necroso") {
 dirs = [
 { name: "down",  frames: [0, 1, 2],    idle: 1,  atk: [0, 1, 2] },
 { name: "left",  frames: [4, 5, 6, 7], idle: 5,  atk: [4, 5, 6] },
 { name: "right", frames: [8, 9, 10],   idle: 9,  atk: [8, 9, 10] },
 { name: "up",    frames: [12, 13, 14], idle: 13, atk: [12, 13, 14] }
 ];
 if (!this.anims.exists("necroso_critical")) {
 this.anims.create({
 key: "necroso_critical",
 frames: this.anims.generateFrameNumbers(key, { frames: [3, 11, 15, 11] }),
 frameRate: 7,
 repeat: -1
 });
 }
 } else {
 const idleCol = 1;
 dirs = [
 { name: "down", frames: [0, 1, 2, 3], idle: 0 * 4 + idleCol, atk: [0, 1, 2, 0] },
 { name: "left", frames: [4, 5, 6, 7], idle: 1 * 4 + idleCol, atk: [4, 5, 6, 4] },
 { name: "right", frames: [8, 9, 10, 11], idle: 2 * 4 + idleCol, atk: [8, 9, 10, 8] },
 { name: "up", frames: [12, 13, 14, 15], idle: 3 * 4 + idleCol, atk: [12, 13, 14, 12] }
 ];
 }
 for (const pfx of animPrefixes) {
 for (const d of dirs) {
 if (!this.anims.exists(`${pfx}_walk_${d.name}`)) {
 this.anims.create({
 key: `${pfx}_walk_${d.name}`,
 frames: this.anims.generateFrameNumbers(key, { frames: d.frames }),
 frameRate: 7,
 repeat: -1
 });
 }
 if (!this.anims.exists(`${pfx}_idle_${d.name}`)) {
 this.anims.create({
 key: `${pfx}_idle_${d.name}`,
 frames: this.anims.generateFrameNumbers(key, { frames: [d.idle] }),
 frameRate: 1,
 repeat: -1
 });
 }
 if (!this.anims.exists(`${pfx}_atk_${d.name}`)) {
 this.anims.create({
 key: `${pfx}_atk_${d.name}`,
 frames: this.anims.generateFrameNumbers(key, { frames: d.atk }),
 frameRate: 12,
 repeat: 0
 });
 }
 }
 }
 }
 };
 for (const [key, s] of Object.entries(manifest)) {
 registerAnim(key, s.pattern);
 if (s.category === "hero" || ["geralt", "triss", "ciri", "yennefer", "keira", "dandelion", "lambert", "eskel", "zoltan", "shani"].includes(key)) {
 registerAnim(`hero_${key.replace(/^hero_/, "")}`, s.pattern);
 }
 }
 const defaultHeroKeys = [
 "geralt", "triss", "ciri", "yennefer", "keira",
 "dandelion", "lambert", "eskel", "zoltan", "shani"
 ];
 for (const key of defaultHeroKeys) {
 registerAnim(key, manifest[key]?.pattern || "4x4");
 registerAnim(`hero_${key}`, manifest[key]?.pattern || "4x4");
 }
 const allMonsterKeys = [
 "endriuga", "canoleta", "liche", "aparicao", "damadapeste",
 "afogador", "lobo", "bruxaquatica", "urso", "grifo",
 "rato", "porco", "galinha", "ovelha", "gato", "vaca", "cachorro"
 ];
 for (const mKey of allMonsterKeys) {
 registerAnim(mKey, manifest[mKey]?.pattern || "4x4");
 }
 const enableHeroMipmap = (texKey) => {
 const game = window.game || this.game;
 if (!game || !game.textures || !game.textures.exists(texKey)) return;
 const tex = game.textures.get(texKey);
 if (!tex || !tex.source) return;
 if (window.SPRITES_MANIFEST?.[texKey]?.filter === "nearest") {
 tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
 return;
 }
 const gl = game.renderer?.gl;
 for (const src of tex.source) {
 if (!src) continue;
 const w = src.width;
 const h = src.height;
 const isPot = (w & (w - 1)) === 0 && (h & (h - 1)) === 0 && w > 0 && h > 0;
 if (gl && src.glTexture?.webGLTexture) {
 const prevTex = gl.getParameter(gl.TEXTURE_BINDING_2D);
 gl.bindTexture(gl.TEXTURE_2D, src.glTexture.webGLTexture);
 if (isPot) {
 gl.generateMipmap(gl.TEXTURE_2D);
 gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
 gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
 src.glTexture.minFilter = gl.LINEAR_MIPMAP_LINEAR;
 src.glTexture.magFilter = gl.LINEAR;
 } else {
 gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
 src.glTexture.minFilter = gl.LINEAR;
 src.glTexture.magFilter = gl.LINEAR;
 }
 gl.bindTexture(gl.TEXTURE_2D, prevTex || null);
 game.renderer?.resetTextures?.();
 } else {
 tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
 }
 }
 };
 window.enableHeroMipmap = enableHeroMipmap;
 const rpgMakerAnimals = new Set(["porco", "vaca", "rato", "galinha", "ovelha", "gato", "cachorro", "vizima_full_map"]);
 for (const [key, s] of Object.entries(manifest)) {
 if (rpgMakerAnimals.has(key)) {
 if (this.textures.exists(key)) this.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
 } else {
 enableHeroMipmap(key);
 const heroKey = `hero_${key.replace(/^hero_/, "")}`;
 enableHeroMipmap(heroKey);
 }
 }
 enableHeroMipmap("geralt");
 enableHeroMipmap("hero_geralt");
 const allTextures = this.textures.list || {};
 for (const [texKey, tex] of Object.entries(allTextures)) {
 if (!tex) continue;
 if (rpgMakerAnimals.has(texKey)) {
 tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
 } else if (!texKey.startsWith("__")) {
 tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
 }
 }
 const animMetrics = window.ANIMATION_METRICS || {};
 const registeredAnimKeys = new Set(Object.keys(animMetrics));
 for (const name of ["slash", "heavy_slash", "hit", "fire", "lightning", "heal", "aard", "quen", "yrden", "axii", "arrow", "blink", "whirl", "vines", "song", "ice", "meditate", "arcane"]) {
 registeredAnimKeys.add(name);
 }
 for (const anim of registeredAnimKeys) {
 const animKey = `anim_${anim}`;
 if (this.textures.exists(animKey)) {
 const metric = animMetrics[anim] || { totalFrames: 10 };
 const endFrame = Math.max(0, (metric.totalFrames || 10) - 1);
 if (!this.anims.exists(animKey)) {
 this.anims.create({
 key: animKey,
 frames: this.anims.generateFrameNumbers(animKey, { start: 0, end: endFrame }),
 frameRate: 16,
 repeat: 0
 });
 }
 }
 }
 if (this.textures.exists("system_weapons1")) {
 this.anims.create({
 key: "weapon_sword_swing",
 frames: this.anims.generateFrameNumbers("system_weapons1", { frames: [6, 7, 8] }),
 frameRate: 15,
 repeat: 0
 });
 this.anims.create({
 key: "weapon_axe_swing",
 frames: this.anims.generateFrameNumbers("system_weapons1", { frames: [18, 19, 20] }),
 frameRate: 15,
 repeat: 0
 });
 }
 if (window.WitcherLoading) {
 window.WitcherLoading.progress(100);
 setTimeout(() => {
 window.WitcherLoading.hide();
 }, 500);
 }
 console.log("[BootScene] Spritesheets universais (3x4 e 4x4) e animações carregadas com sucesso.");
 this.scene.start("GameScene");
 }

// MISSING: src/network/socketHandlers.js (/^function collectRequiredSpritesForMap\(/)

// FILE: src/network/socketHandlers.js (L769-L949)
 const doFastTravel = async (targetMapId, { bypassCombatCheck = false, bypassUnlockCheck = false } = {}) => {
 if (!currentPlayer) return;
 if (currentPlayer.hp <= 0 || currentPlayer.isDead) {
 socket.emit("fast_travel_error", "💀 Você não pode viajar enquanto estiver derrotado!");
 return;
 }
 if (currentPlayer.arenaRoomId && !bypassCombatCheck) {
 socket.emit("fast_travel_error", "⚔️ Não é possível usar Viagem Rápida durante uma partida na Arena!");
 return;
 }
 if (!bypassCombatCheck) {
 if (currentPlayer.buffs?.has("necro_antiheal")) {
 const msg = "☠️ Não é possível usar Viagem Rápida sob a maldição do Fetulho!";
 socket.emit("fast_travel_error", msg);
 socket.emit("system_event", { category: "combat", text: msg });
 return;
 }
 const combatRemainingSec = getCombatLockRemainingSec(currentPlayer);
 if (combatRemainingSec > 0) {
 const msg = `⚔️ Não é possível usar Viagem Rápida em combate! Aguarde ${combatRemainingSec}s.`;
 socket.emit("fast_travel_error", msg);
 socket.emit("system_event", { category: "combat", text: msg });
 return;
 }
 }
 const targetMap = gameEngine.mapManager.getMapStrict(targetMapId);
 if (!targetMap) {
 socket.emit("fast_travel_error", "Mapa de destino não encontrado no Continente.");
 return;
 }
 const isAdmin = Boolean(authenticatedUser?.isAdmin || currentPlayer?.isAdmin);
 if (targetMap.isTestOnly && !isAdmin) {
 socket.emit("fast_travel_error", "Este mapa é restrito à área de testes da administração.");
 return;
 }
 if (!isAdmin && !bypassUnlockCheck) {
 const baseOpen = new Set(["pomarbranco", "encruzilhadadopomar"]);
 const unlocked = new Set(Array.isArray(currentPlayer?.flags?.unlocked_maps) ? currentPlayer.flags.unlocked_maps : []);
 if (!baseOpen.has(targetMapId) && !unlocked.has(targetMapId)) {
 socket.emit("fast_travel_error", "🔒 Mapa bloqueado! Derrote o Boss anterior, entregue o contrato ao Vesemir e fale com Avallac'h em Pomar Branco.");
 return;
 }
 }
 const w = (targetMap.data && targetMap.data.width) || Math.ceil((targetMap.width || 1600) / 32);
 const h = (targetMap.data && targetMap.data.height) || Math.ceil((targetMap.height || 1280) / 32);
 const cols = (targetMap.data && targetMap.data.layers && targetMap.data.layers.collision) || [];
 let centerTx = Math.floor(w / 2);
 let centerTy = Math.floor(h / 2);
 let foundX = centerTx;
 let foundY = centerTy;
 let found = false;
 for (let r = 0; r < Math.max(w, h); r++) {
 for (let dx = -r; dx <= r; dx++) {
 for (let dy = -r; dy <= r; dy++) {
 const tx = centerTx + dx;
 const ty = centerTy + dy;
 if (tx >= 1 && tx < w - 1 && ty >= 1 && ty < h - 1) {
 const idx = ty * w + tx;
 if (cols[idx] === 0 || cols[idx] === undefined) {
 foundX = tx;
 foundY = ty;
 found = true;
 break;
 }
 }
 }
 if (found) break;
 }
 if (found) break;
 }
 const maxMapW = (targetMap.width && targetMap.width > 200) ? targetMap.width : (w * 32);
 const maxMapH = (targetMap.height && targetMap.height > 200) ? targetMap.height : (h * 32);
 const mapScale = Number(targetMap.mapScale || targetMap.data?.map_scale || 1.0);
 const safeZones = targetMap.safeZones || targetMap.data?.safeZones || targetMap.data?.safe_zones || [];
 let rawSpawnX = (targetMap.spawnX && targetMap.spawnX >= 16 && targetMap.spawnX < maxMapW) ? targetMap.spawnX : (foundX * 32 + 16);
 let rawSpawnY = (targetMap.spawnY && targetMap.spawnY >= 16 && targetMap.spawnY < maxMapH) ? targetMap.spawnY : (foundY * 32 + 16);
 let finalTravelPos = null;
 if (Array.isArray(safeZones) && safeZones.length > 0) {
 for (const sz of safeZones) {
 const rawX = Number(sz.x || 0);
 const rawY = Number(sz.y || 0);
 const rawW = Number(sz.w || sz.width || 0);
 const rawH = Number(sz.h || sz.height || 0);
 if (rawW <= 0 || rawH <= 0) continue;
 const isTileUnits = rawW <= 120 && rawH <= 120 && rawX <= 120 && rawY <= 120;
 const zx = isTileUnits ? Math.round(rawX * 32 * mapScale) : Math.round(rawX * mapScale);
 const zy = isTileUnits ? Math.round(rawY * 32 * mapScale) : Math.round(rawY * mapScale);
 const zw = isTileUnits ? Math.round(rawW * 32 * mapScale) : Math.round(rawW * mapScale);
 const zh = isTileUnits ? Math.round(rawH * 32 * mapScale) : Math.round(rawH * mapScale);
 const cx = Math.round(zx + zw * 0.5);
 const cy = Math.round(zy + zh * 0.5);
 if (!gameEngine.mapManager?.isBlocked?.(targetMap.id, cx, cy)) {
 finalTravelPos = { x: cx, y: cy };
 break;
 }
 const step = Math.max(16, Math.round(24 * mapScale));
 for (let py = zy + step; py < zy + zh - step && !finalTravelPos; py += step) {
 for (let px = zx + step; px < zx + zw - step; px += step) {
 if (!gameEngine.mapManager?.isBlocked?.(targetMap.id, px, py)) {
 finalTravelPos = { x: Math.round(px), y: Math.round(py) };
 break;
 }
 }
 }
 if (finalTravelPos) break;
 }
 }
 const rawFree = finalTravelPos || gameEngine.findFreeSpawnPoint(targetMap.id, rawSpawnX, rawSpawnY, currentPlayer.id);
 const freeTravelPos = gameEngine.mapManager?.findNearestWalkableTile
 ? gameEngine.mapManager.findNearestWalkableTile(targetMap.id, rawFree.x, rawFree.y)
 : rawFree;
 const spawnX = freeTravelPos.x;
 const spawnY = freeTravelPos.y;
 const oldMapId = currentPlayer.mapId;
 const duelMonId = `barao_duel_${currentPlayer.id}`;
 if (gameEngine.monsters.has(duelMonId)) {
 gameEngine.monsters.delete(duelMonId);
 socket.emit("monster_despawned", { instanceId: duelMonId });
 }
 currentPlayer._inBaraoDuel = false;
 currentPlayer._baraoBet = 0;
 currentPlayer._baraoCheated = false;
 currentPlayer.buffs?.delete("necro_antiheal");
 socket.leave(oldMapId);
 io.to(oldMapId).emit("player_left", currentPlayer.id);
 currentPlayer.mapId = targetMap.id;
 currentPlayer.x = spawnX;
 currentPlayer.y = spawnY;
 currentPlayer.spawnProtectionUntil = Date.now() + 5000;
 gameEngine.resetPlayerAoi(socket.id);
 try {
 if (!ev || !ev.id) return;
 await db.execute({
 sql: "UPDATE characters SET map_id = ?, pos_x = ?, pos_y = ? WHERE id = ?",
 args: [targetMap.id, spawnX, spawnY, currentPlayer.id]
 });
 } catch (err) {
 console.error("[FastTravel] Erro ao persistir mapa:", err);
 }
 socket.join(targetMap.id);
 socket.emit("fast_travel_success", {
 player: currentPlayer.toSnapshot(),
 map: {
 id: targetMap.id,
 name: targetMap.name,
 version: targetMap.version,
 nativeWidth: targetMap.nativeWidth,
 nativeHeight: targetMap.nativeHeight,
 mapScale: targetMap.mapScale,
 map_scale: targetMap.mapScale,
 imageUrl: targetMap.imageUrl,
 imageVersion: targetMap.imageVersion,
 requiredSprites: collectRequiredSpritesForMap(targetMap),
 ...targetMap.data
 }
 });
 if (targetMap.data?.events) {
 for (const ev of targetMap.data.events) {
 if (ev.trigger === "MAP_ENTER" || ev.trigger === "ON_MAP_ENTER") {
 handleAuthoritativeEvent(ev, "map_enter");
 }
 }
 }
 };

// FILE: src/server.js (L148-L185)
function computeClientBuildId(pubDir) {
 let maxMtime = 0;
 const walk = (p) => {
 try {
 const st = fs.statSync(p);
 if (st.isDirectory()) {
 for (const ent of fs.readdirSync(p)) {
 walk(path.join(p, ent));
 }
 } else if (st.mtimeMs > maxMtime) {
 maxMtime = st.mtimeMs;
 }
 } catch {}
 };
 walk(path.join(pubDir, "js"));
 walk(path.join(pubDir, "css"));
 walk(path.join(pubDir, "index.html"));
 return String(Math.floor(maxMtime || Date.now()));
}
const CLIENT_BUILD_ID = computeClientBuildId(path.join(rootDir, "public"));
app.use(express.static(path.join(rootDir, "public"), {
 setHeaders: (res, filePath) => {
 const norm = String(filePath || "").replace(/\\/g, "/");
 if (norm.includes("/assets/maps/") || norm.includes("/assets/uploads/")) {
 res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
 res.setHeader("Pragma", "no-cache");
 res.setHeader("Expires", "0");
 } else if (!norm.includes("/lib/") && (norm.endsWith(".html") || norm.endsWith(".js") || norm.endsWith(".css"))) {
 res.setHeader("Cache-Control", "no-cache");
 }
 }
}));

// FILE: src/server.js (L622-L666)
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
setRestartPerformer((sig, code) => gracefulShutdown(sig, code));
process.on("SIGTERM", () => gracefulShutdown("SIGTERM", 0));
process.on("SIGINT", () => gracefulShutdown("SIGINT", 0));
if (typeof process.send === "function") {
 process.on("message", (msg) => {
 if (msg === "SIGINT") process.emit("SIGINT");
 });
}
(async () => {
 try {
 await db.execute("CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username_nocase ON users(username COLLATE NOCASE)");
 await db.execute("CREATE UNIQUE INDEX IF NOT EXISTS idx_characters_name_nocase ON characters(name COLLATE NOCASE)");
 } catch (idxErr) {
 console.error("[Boot] Erro ao criar índices COLLATE NOCASE:", idxErr.message);
 }
 server.listen(CONFIG.PORT, () => {
 console.log("=================================================");
 console.log(`🐺 THE WITCHER MMO 2D - SERVIDOR ONLINE`);
 console.log(`📡 URL Local          : http://localhost:${CONFIG.PORT}`);
 console.log(`🎮 Capacidade Máxima  : ${CONFIG.MAX_PLAYERS} Jogadores Simultâneos`);
 console.log(`⚙️  Tick Rate          : ${CONFIG.TICK_RATE} Hz (Loop Autoritativo)`);
 console.log(`🛡️  Banco de Dados    : Turso / libSQL`);
 console.log("=================================================");
 });
})();

// FILE: src/routes/admin/helpers.js (L78-L113)
export function createAdminAuthMiddleware(ADMIN_KEY) {
 return async function checkAdminAuth(req, res, next) {
 const ip = req.ip || req.socket?.remoteAddress || "127.0.0.1";
 const now = Date.now();
 const rec = adminAuthFailures.get(ip);
 if (rec && rec.blockedUntil && now < rec.blockedUntil) {
 return res.status(429).json({ ok: false, error: "Muitas tentativas inválidas. Tente novamente mais tarde." });
 }
 const key = req.headers["x-admin-key"];
 if (key && timingSafeKeyEqual(String(key), String(ADMIN_KEY))) {
 adminAuthFailures.delete(ip);
 req.adminUser = req.adminUser || { username: "admin_key", userId: "admin_key", isAdmin: true };
 return next();
 }
 const authHeader = req.headers["authorization"];
 if (authHeader && authHeader.startsWith("Bearer ")) {
 const token = authHeader.slice(7);
 const user = await AuthManager.verifySession(token);
 if (user && user.isAdmin) {
 adminAuthFailures.delete(ip);
 req.adminUser = user;
 return next();
 }
 }
 const cur = (!rec || now - rec.windowStart > ADMIN_AUTH_WINDOW_MS)
 ? { count: 1, windowStart: now, blockedUntil: 0 }
 : { ...rec, count: rec.count + 1 };
 if (cur.count >= ADMIN_AUTH_MAX_FAILS) {
 cur.blockedUntil = now + ADMIN_AUTH_WINDOW_MS;
 }
 adminAuthFailures.set(ip, cur);
 return res.status(401).json({ ok: false, error: "Acesso negado: Chave Administrativa ou sessão de Admin inválida." });
 };
}

// FILE: src/game/Player.js (L140-L154)
 getSaveSnapshot() {
 return {
 x: Math.round(this.x),
 y: Math.round(this.y),
 hp: Math.round(this.hp),
 maxHp: Math.round(this.maxHp),
 energy: Math.round(this.energy),
 maxEnergy: Math.round(this.maxEnergy),
 level: this.level,
 exp: this.exp,
 gold: this.gold,
 mapId: this.mapId,
 flags: typeof this.flags === "object" ? JSON.stringify(this.flags) : (this.flags || "{}")
 };
 }

// FILE: src/game/Player.js (L156-L165)
 getDirtyFields(snap = this.getSaveSnapshot()) {
 if (!this._lastSaved) return Object.keys(snap);
 const dirty = [];
 for (const k of Object.keys(snap)) {
 if (snap[k] !== this._lastSaved[k]) {
 dirty.push(k);
 }
 }
 return dirty;
 }

// FILE: src/game/Player.js (L171-L176)
 markSaved(snap = this.getSaveSnapshot(), savedGold = false) {
 this._lastSaved = { ...snap };
 if (savedGold) {
 this._goldPersistedValue = snap.gold;
 }
 }

// FILE: src/db/persistence.js (L91-L134)
 static validatePlayerForSave(player, snap) {
 if (!player || !player.id || player._corrupted) {
 console.error(`[Persistência][CRÍTICO] Jogador inválido ou inconsistente ao validar save (${player?.id || "sem_id"}).`);
 return { ok: false, reason: "jogador marcado como inconsistente" };
 }
 if (!Number.isFinite(snap.x) || snap.x < 0 || snap.x > 50000) {
 console.error(`[Persistência][CRÍTICO] Clamp em pos_x fora de faixa para ${player.id}: ${snap.x}`);
 snap.x = Math.max(0, Math.min(50000, Number(player.x) || 680));
 }
 if (!Number.isFinite(snap.y) || snap.y < 0 || snap.y > 50000) {
 console.error(`[Persistência][CRÍTICO] Clamp em pos_y fora de faixa para ${player.id}: ${snap.y}`);
 snap.y = Math.max(0, Math.min(50000, Number(player.y) || 400));
 }
 if (!Number.isFinite(snap.maxHp) || snap.maxHp < 1 || snap.maxHp > 1000000) {
 console.error(`[Persistência][CRÍTICO] Clamp em maxHp fora de faixa para ${player.id}: ${snap.maxHp}`);
 snap.maxHp = Math.max(1, Math.min(1000000, Math.round(Number(player.maxHp) || 100)));
 }
 if (!Number.isFinite(snap.hp)) {
 console.error(`[Persistência][CRÍTICO] HP NaN normalizado para 1 (${player.id})`);
 snap.hp = 1;
 }
 snap.hp = Math.max(0, Math.min(Math.max(100000, snap.maxHp * 2), snap.hp));
 if (!Number.isFinite(snap.maxEnergy) || snap.maxEnergy < 1 || snap.maxEnergy > 1000000) {
 snap.maxEnergy = Math.max(1, Math.min(1000000, Math.round(Number(player.maxEnergy) || 100)));
 }
 if (!Number.isFinite(snap.energy)) snap.energy = 0;
 snap.energy = Math.max(0, Math.min(Math.max(100000, snap.maxEnergy * 2), snap.energy));
 const rawLvl = Number(snap.level);
 if (!Number.isFinite(rawLvl) || rawLvl < 1 || rawLvl > 99) {
 console.error(`[Persistência][CRÍTICO] Clamp em level fora de faixa para ${player.id}: ${snap.level}`);
 }
 snap.level = Math.max(1, Math.min(99, Math.floor(rawLvl || 1)));
 if (!Number.isFinite(snap.exp) || snap.exp < 0 || snap.exp > 1e12) snap.exp = Math.max(0, Math.min(1e12, Number(snap.exp) || 0));
 const rawGold = Number(snap.gold);
 if (!Number.isFinite(rawGold) || rawGold < 0 || rawGold > 1e9) {
 console.error(`[Persistência][CRÍTICO] Clamp em gold fora de faixa para ${player.id}: ${snap.gold}`);
 }
 snap.gold = Math.min(1e9, Math.max(0, Math.floor(rawGold || 0)));
 if (!snap.mapId || typeof snap.mapId !== "string" || snap.mapId.length > 100) {
 console.error(`[Persistência][CRÍTICO] mapId inválido normalizado para ${player.id}: ${snap.mapId}`);
 snap.mapId = "pomarbranco";
 }
 return { ok: true };
 }

// FILE: src/db/persistence.js (L225-L248)
 static async flushPendingSave(charId) {
 if (!charId) return { ok: true, skipped: true };
 const pending = this.pendingSaves.get(charId);
 if (!pending) return { ok: true, skipped: true };
 const backoffs = [100, 250, 500];
 for (let attempt = 0; attempt <= backoffs.length; attempt++) {
 try {
 await db.execute(pending.stmt);
 this.pendingSaves.delete(charId);
 this.metrics.totalWrites += 1;
 return { ok: true };
 } catch (err) {
 const isBusy = String(err?.code || err?.message || "").includes("SQLITE_BUSY");
 if (isBusy && attempt < backoffs.length) {
 await new Promise((r) => setTimeout(r, backoffs[attempt]));
 continue;
 }
 console.error(`[Persistência][CRÍTICO] Falha ao escoar pendingSave de ${charId}:`, err.message);
 return { ok: false, error: err.message };
 }
 }
 return { ok: false };
 }

// FILE: src/network/auth.js (L430-L455)
 static async loadCharacterWithInventory(characterId, userId) {
 const [charRes, invRes] = await db.batch([
 {
 sql: `SELECT c.*, h.name as hero_name, h.archetype, h.sprite_key, h.move_speed
 FROM characters c
 JOIN hero_classes h ON c.hero_id = h.id
 WHERE c.id = ? AND c.user_id = ?
 LIMIT 1`,
 args: [characterId, userId]
 },
 {
 sql: `SELECT inv.id, inv.slot_index, inv.quantity, COALESCE(inv.equipped, 0) as equipped,
 it.id as item_id, it.code, it.name, it.type, it.description, it.icon, it.value,
 it.stat_bonus, it.equip_slot, it.icon_url, it.rarity, it.use_effect, it.status
 FROM inventory inv
 JOIN items it ON inv.item_id = it.id
 WHERE inv.character_id = ?
 ORDER BY inv.slot_index ASC`,
 args: [characterId]
 }
 ], "read");
 const charRow = charRes.rows.length > 0 ? charRes.rows[0] : null;
 const inventory = invRes.rows || [];
 return { charRow, inventory };
 }
```

## 2. Problema 1 — Entrega e Conclusão de Quests
```js
