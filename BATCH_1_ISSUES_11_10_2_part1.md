# Batch 1 — Problemas 11, 10 e 2

## 1. Arquivos Curtos Completos
```js
// FILE: public/js/ui/LoadingScreen.js (L1-L283)
export class LoadingScreen {
 constructor() {
 this.container = null;
 this.progressBarFill = null;
 this.progressPercent = null;
 this.titleEl = null;
 this.subtitleEl = null;
 this.tipEl = null;
 this.tips = [
 "DICA: O sinal de Igni é altamente eficaz contra monstros vulneráveis ao fogo.",
 "DICA: Lembre-se de aplicar óleos em suas espadas antes de enfrentar feras poderosas.",
 "DICA: O sinal de Quen absorve dano vital e pode salvar sua vida em momentos críticos.",
 "DICA: Monstros comuns são neutros e só atacam quando agredidos. Evite puxar muitos ao mesmo tempo.",
 "DICA: O Leiloeiro na vila permite comprar e vender itens raros entre jogadores.",
 "DICA: Verifique seu Correio na caixa vermelha para resgatar vendas do mercado e recompensas.",
 "DICA: Meditar restaura completamente sua vida e energia quando você estiver fora de combate.",
 "DICA: Ciri possui o Lampejo, permitindo atravessar obstáculos e surpreender inimigos."
 ];
 this.tipIndex = 0;
 this.tipTimer = null;
 this.failsafeTimer = null;
 this._showToken = 0;
 this.injectStyles();
 this.initDOM();
 }
 injectStyles() {
 if (document.getElementById("witcher-loading-styles")) return;
 const style = document.createElement("style");
 style.id = "witcher-loading-styles";
 style.textContent = /* [HTML/CSS] */;
 document.head.appendChild(style);
 }
 initDOM() {
 let el = document.getElementById("witcher-loading-screen");
 if (!el) {
 el = document.createElement("div");
 el.id = "witcher-loading-screen";
 el.className = "loading-screen-overlay hidden";
 el.innerHTML = /* [HTML/CSS] */;
 document.body.appendChild(el);
 }
 this.container = el;
 this.progressBarFill = el.querySelector("#loading-bar-fill");
 this.progressPercent = el.querySelector("#loading-percent");
 this.titleEl = el.querySelector("#loading-title");
 this.subtitleEl = el.querySelector("#loading-subtitle");
 this.tipEl = el.querySelector("#loading-tip-text");
 }
 show({ title = "Entrando em Pomar Branco...", subtitle = "Carregando o Mundo..." } = {}) {
 this._showToken = (this._showToken || 0) + 1;
 const token = this._showToken;
 if (this._hideTimer) {
 clearTimeout(this._hideTimer);
 this._hideTimer = null;
 }
 if (this.failsafeTimer) {
 clearTimeout(this.failsafeTimer);
 this.failsafeTimer = null;
 }
 this._shownAt = Date.now();
 if (this.titleEl) this.titleEl.innerText = title;
 if (this.subtitleEl) this.subtitleEl.innerText = subtitle;
 this.progress(0);
 this.container.classList.remove("hidden");
 if (this.tipTimer) clearInterval(this.tipTimer);
 this.tipTimer = setInterval(() => {
 this.tipIndex = (this.tipIndex + 1) % this.tips.length;
 if (this.tipEl) this.tipEl.innerText = this.tips[this.tipIndex];
 }, 4500);
 this.failsafeTimer = setTimeout(() => {
 if (this._showToken === token) {
 this.hide(true, token);
 }
 }, 20000);
 return token;
 }
 progress(percent) {
 const p = Math.max(0, Math.min(100, Math.round(percent)));
 if (this.progressBarFill) this.progressBarFill.style.width = `${p}%`;
 if (this.progressPercent) this.progressPercent.innerText = `${p}%`;
 }
 setText(title, subtitle) {
 if (this.titleEl && title) this.titleEl.innerText = title;
 if (this.subtitleEl && subtitle) this.subtitleEl.innerText = subtitle;
 }
 hide(force = false, expectedToken = null) {
 if (!force && expectedToken !== null && expectedToken !== undefined && expectedToken !== this._showToken) {
 return;
 }
 const hideToken = this._showToken;
 if (this._hideTimer) {
 clearTimeout(this._hideTimer);
 this._hideTimer = null;
 }
 if (this.failsafeTimer) {
 clearTimeout(this.failsafeTimer);
 this.failsafeTimer = null;
 }
 this.progress(100);
 const elapsed = Date.now() - (this._shownAt || 0);
 const waitMs = force ? 0 : Math.max(0, 600 - elapsed);
 const finishHide = () => {
 this._hideTimer = null;
 if (!force && hideToken !== this._showToken) return;
 this.container.classList.add("hidden");
 if (this.tipTimer) {
 clearInterval(this.tipTimer);
 this.tipTimer = null;
 }
 };
 if (waitMs > 0) {
 this._hideTimer = setTimeout(finishHide, waitMs);
 } else {
 finishHide();
 }
 }
}
window.WitcherLoading = new LoadingScreen();

// FILE: public/js/main.js (L1-L138)
try {
 const RESET_EPOCH = "20261206_zero_v1";
 if (localStorage.getItem("witcher_reset_epoch") !== RESET_EPOCH) {
 localStorage.clear();
 sessionStorage.clear();
 localStorage.setItem("witcher_reset_epoch", RESET_EPOCH);
 }
} catch {}
import { GAME_CONFIG } from "./config.js";
import { BootScene } from "./scenes/BootScene.js";
import { GameScene } from "./scenes/GameScene.js";
import { UIManager } from "./ui/UIManager.js";
import "./ui/LoadingScreen.js";
const socket = io(window.location.origin, {
 transports: ["websocket", "polling"],
 reconnection: true,
 reconnectionAttempts: Infinity,
 reconnectionDelay: 1000,
 reconnectionDelayMax: 5000,
 timeout: 20000
});
const uiManager = new UIManager(socket);
window.uiManager = uiManager;
try {
 const resp = await fetch("/api/sprites/manifest");
 window.SPRITES_MANIFEST = await resp.json();
} catch (e) {
 window.SPRITES_MANIFEST = {};
}
try {
 const respAnim = await fetch("/api/animations/manifest");
 window.ANIMATIONS_MANIFEST = await respAnim.json();
} catch (e) {
 window.ANIMATIONS_MANIFEST = {};
}
const config = {
 ...GAME_CONFIG,
 scene: [BootScene, GameScene]
};
const game = new Phaser.Game(config);
window.__witcherGame = game;
let _resizeDebounce = null;
const handleViewportResize = () => {
 if (_resizeDebounce) clearTimeout(_resizeDebounce);
 _resizeDebounce = setTimeout(() => {
 const w = Math.max(320, window.innerWidth || document.documentElement.clientWidth || 844);
 const h = Math.max(240, window.innerHeight || document.documentElement.clientHeight || 390);
 if (game?.scale?.resize) {
 game.scale.resize(w, h);
 }
 const gs = game?.scene?.getScene?.("GameScene");
 if (gs && gs._sceneCreated && gs.cameras?.main) {
 gs.cameras.main.setViewport(0, 0, w, h);
 if (gs.localPlayerSprite) {
 gs.cameras.main.startFollow(gs.localPlayerSprite, true, 0.12, 0.12);
 }
 }
 }, 150);
};
window.addEventListener("resize", handleViewportResize);
window.addEventListener("orientationchange", handleViewportResize);
socket.on("join_success", (data) => {
 if (uiManager._joinTimeout) {
 clearTimeout(uiManager._joinTimeout);
 uiManager._joinTimeout = null;
 }
 console.log(`[MMO] Entrada confirmada como ${data.player.name} (${data.player.heroId}).`);
 const regionElem = document.getElementById("minimap-region");
 if (regionElem) {
 regionElem.textContent = (data.map && data.map.name) ? data.map.name.toUpperCase() : "POMAR BRANCO";
 }
 uiManager.setupHotbar(data.skills, data.player.heroId);
 if (window.WitcherLoading) {
 window.WitcherLoading.show({
 title: `Entrando em ${(data.map && data.map.name) ? data.map.name : "Pomar Branco"}...`,
 subtitle: "Carregando mapa, eventos, NPCs e sprites..."
 });
 }
 window.__pendingJoinData = {
 socket,
 player: data.player,
 map: data.map,
 chests: data.chests || []
 };
 const gameScene = game.scene.getScene("GameScene");
 if (gameScene && gameScene._sceneCreated) {
 window.__pendingJoinData = null;
 gameScene.setSocket(socket, data.player, data.map, data.chests || []);
 game.scene.bringToTop("GameScene");
 } else {
 const bootScene = game.scene.getScene("BootScene");
 const bootRunning = Boolean(bootScene && bootScene.sys?.isActive?.());
 if (!bootRunning) {
 game.scene.start("GameScene");
 }
 }
 uiManager.localPlayerState = Object.assign(uiManager.localPlayerState || {}, data.player);
 uiManager.updatePlayerStats(data.player);
 uiManager.updateCharacterSheet(data.player);
 if (data.inventory) {
 uiManager.inventory = data.inventory;
 uiManager.renderInventory(data.inventory);
 }
 uiManager.characterQuestProgress = {};
 uiManager.initQuestSocketEvents?.();
 uiManager.renderMiniQuestTracker();
 socket.emit("quest_sync");
});

// FILE: src/game/shutdown.js (L1-L79)
import { closeDb } from "../db/client.js";
import { PersistenceManager } from "../db/persistence.js";
let shuttingDown = false;
export async function executeGracefulShutdown({
 signal = "SIGTERM",
 exitCode = 0,
 gameEngine,
 io = null,
 server = null,
 intervals = [],
 skipCloseDb = false,
 exitFn = (code) => process.exit(code)
}) {
 if (shuttingDown || gameEngine?.shuttingDown) return;
 shuttingDown = true;
 if (gameEngine) {
 gameEngine.shuttingDown = true;
 }
 const startedAt = Date.now();
 const envTimeout = Number(process.env.SHUTDOWN_TIMEOUT_MS) || 8000;
 const timeoutMs = signal === "uncaughtException" ? 3000 : envTimeout;
 let forced = false;
 const forceTimer = setTimeout(() => {
 forced = true;
 console.error(`[Shutdown] Timeout de ${timeoutMs}ms atingido (${signal}), forçando encerramento.`);
 exitFn(exitCode || 1);
 }, timeoutMs);
 forceTimer.unref?.();
 let saveResult = { writes: 0, totalPlayers: 0 };
 try {
 for (const iv of intervals) {
 if (iv) clearInterval(iv);
 }
 if (io) {
 try { io.close(); } catch {}
 }
 if (gameEngine && typeof gameEngine.stop === "function") {
 gameEngine.stop();
 }
 if (gameEngine?.players) {
 saveResult = await PersistenceManager.batchSavePlayers(gameEngine.players, { forceAll: true });
 }
 if (PersistenceManager.pendingSaves?.size > 0) {
 for (const charId of Array.from(PersistenceManager.pendingSaves.keys())) {
 await PersistenceManager.flushPendingSave(charId);
 }
 }
 await PersistenceManager.flushSecurityLogs({ forceAll: true });
 await PersistenceManager.resetAllOnlineFlags();
 if (server) {
 await new Promise((resolve) => {
 server.close(() => resolve());
 });
 }
 if (!skipCloseDb) {
 closeDb();
 }
 } catch (err) {
 console.error("[Shutdown] Erro durante encerramento gracioso:", err);
 exitCode = exitCode || 1;
 } finally {
 clearTimeout(forceTimer);
 }
 const elapsedMs = Date.now() - startedAt;
 if (!forced) {
 exitFn(exitCode);
 }
 return { elapsedMs, saveResult, exitCode };
}

// FILE: src/game/playerLock.js (L1-L66)
import { AsyncLocalStorage } from "node:async_hooks";
const playerLocks = new Map();
const lockContext = new AsyncLocalStorage();
export function withPlayerLock(playerId, fn, { timeoutMs = 15000 } = {}) {
 if (!playerId) return Promise.resolve().then(fn);
 const activeSet = lockContext.getStore();
 if (activeSet && activeSet.has(playerId)) {
 return Promise.resolve().then(fn);
 }
 const prev = playerLocks.get(playerId) || Promise.resolve();
 const nextSet = new Set(activeSet || []);
 nextSet.add(playerId);
 let releaseSelf;
 const selfGate = new Promise((resolve) => {
 releaseSelf = resolve;
 });
 playerLocks.set(playerId, selfGate);
 const runWithTimeout = async () => {
 let timer = null;
 try {
 const waitPrev = prev.catch(() => {});
 if (timeoutMs > 0) {
 await Promise.race([
 waitPrev,
 new Promise((_, reject) => {
 timer = setTimeout(() => reject(new Error(`[PlayerLock] Timeout (${timeoutMs}ms) aguardando lock de ${playerId}`)), timeoutMs);
 })
 ]);
 clearTimeout(timer);
 timer = null;
 } else {
 await waitPrev;
 }
 if (timeoutMs > 0) {
 return await Promise.race([
 lockContext.run(nextSet, () => Promise.resolve().then(fn)),
 new Promise((_, reject) => {
 timer = setTimeout(() => reject(new Error(`[PlayerLock] Timeout (${timeoutMs}ms) executando lock de ${playerId}`)), timeoutMs);
 })
 ]);
 }
 return await lockContext.run(nextSet, () => Promise.resolve().then(fn));
 } finally {
 if (timer) clearTimeout(timer);
 releaseSelf();
 if (playerLocks.get(playerId) === selfGate) {
 playerLocks.delete(playerId);
 }
 }
 };
 return runWithTimeout();
}

// FILE: src/game/rpgMakerCurves.js (L1-L154)
const expCurveCache = new Map();
export function rpgMakerExpForLevel(level, expParams = {}) {
 const lvl = Math.max(1, Math.min(99, Math.floor(level)));
 if (lvl <= 1) return 0;
 const base = Number(expParams.base ?? expParams.baseValue ?? 30);
 const extra = Number(expParams.extra ?? expParams.extraValue ?? 20);
 const accA = Number(expParams.accA ?? expParams.accelA ?? 30);
 const accB = Number(expParams.accB ?? expParams.accelB ?? 30);
 const cacheKey = `${base}:${extra}:${accA}:${accB}:${lvl}`;
 const cached = expCurveCache.get(cacheKey);
 if (cached !== undefined) return cached;
 let total = 0;
 for (let i = 1; i < lvl; i++) {
 let value;
 if (i === 1) {
 value = Math.max(150, Math.round(base * 4.5 + extra * 0.8));
 } else {
 value = Math.round(
 (base * Math.pow(i - 1, 0.9 + accA / 250) * i * (i + 1)) / (6 + extra * 0.1)
 );
 value += Math.round((value * (i - 1) * accB) / 2000);
 if (i <= 8) {
 const earlyFloor = Math.round(145 * Math.pow(i, 1.55));
 value = Math.max(value, earlyFloor);
 }
 }
 total += value;
 }
 expCurveCache.set(cacheKey, total);
 return total;
}
export function rpgMakerNextLevelExp(level, expParams = {}) {
 const currentLvl = Math.max(1, Math.min(98, Math.floor(level)));
 const expNext = rpgMakerExpForLevel(currentLvl + 1, expParams);
 const expCurrent = rpgMakerExpForLevel(currentLvl, expParams);
 return Math.max(10, expNext - expCurrent);
}
export function rpgMakerStatForLevel(level, statCurve, fallbackVal1 = 10, fallbackPerLevel = 2) {
 const lvl = Math.max(1, Math.min(99, Math.floor(level)));
 if (lvl === 1) {
 return Number(statCurve?.val1 ?? fallbackVal1);
 }
 if (statCurve && statCurve.val1 !== undefined && statCurve.val99 !== undefined) {
 const val1 = Number(statCurve.val1);
 const val99 = Number(statCurve.val99);
 const gamma = Number(statCurve.gamma ?? 1.0);
 const progress = Math.max(0, Math.min(1, (lvl - 1) / 98));
 const factor = Math.pow(progress, gamma);
 return Math.round(val1 + (val99 - val1) * factor);
 }
 return Math.round(fallbackVal1 + (lvl - 1) * fallbackPerLevel);
}
export function calculateHeroBaseStats(level, heroClass) {
 let statCurves = {};
 try {
 if (typeof heroClass?.stat_curves === "string") {
 statCurves = JSON.parse(heroClass.stat_curves);
 } else if (heroClass?.stat_curves) {
 statCurves = heroClass.stat_curves;
 }
 } catch (e) {
 statCurves = {};
 }
 const hp = rpgMakerStatForLevel(level, statCurves.hp, heroClass.base_hp || 500, heroClass.hp_per_level || 35);
 const energy = rpgMakerStatForLevel(level, statCurves.energy, heroClass.base_energy || 200, heroClass.energy_per_level || 15);
 const physAtk = rpgMakerStatForLevel(level, statCurves.physAtk, heroClass.base_attack || 50, heroClass.attack_per_level || 4);
 const magicAtk = rpgMakerStatForLevel(level, statCurves.magicAtk, heroClass.magic_attack || 35, 3);
 const physDef = rpgMakerStatForLevel(level, statCurves.physDef, heroClass.base_defense || 22, heroClass.defense_per_level || 2);
 const magicDef = rpgMakerStatForLevel(level, statCurves.magicDef, heroClass.magic_defense || 18, 2);
 const speed = rpgMakerStatForLevel(level, statCurves.speed, heroClass.move_speed || 125, 0.6);
 const debuffResistance = rpgMakerStatForLevel(level, statCurves.debuffResistance, heroClass.debuff_resistance ?? 18, 0.25);
 const critDamageResistance = rpgMakerStatForLevel(level, statCurves.critDamageResistance, heroClass.crit_resistance ?? 16, 0.25);
 const critChance = rpgMakerStatForLevel(level, statCurves.critChance, heroClass.crit_chance ?? 15, 0.15);
 const critDamage = rpgMakerStatForLevel(level, statCurves.critDamage, heroClass.crit_damage ?? 165, 0.35);
 const evasion = rpgMakerStatForLevel(level, statCurves.evasion, heroClass.evasion ?? 10, 0.15);
 const hpRegen = rpgMakerStatForLevel(level, statCurves.hpRegen, heroClass.hp_regen ?? 6, 0.3);
 const energyRegen = rpgMakerStatForLevel(level, statCurves.energyRegen, heroClass.energy_regen ?? 8, 0.25);
 const physResistance = rpgMakerStatForLevel(level, statCurves.physResistance, heroClass.phys_resistance ?? 12, 0.2);
 const elemResistance = rpgMakerStatForLevel(level, statCurves.elemResistance, heroClass.elem_resistance ?? 12, 0.2);
 return {
 hp,
 energy,
 physAtk,
 magicAtk,
 physDef,
 magicDef,
 speed,
 moveSpeed: speed,
 debuffResistance,
 critDamageResistance,
 critChance,
 critDamage,
 evasion,
 hpRegen,
 energyRegen,
 physResistance,
 elemResistance
 };
}
```
```json
// FILE: package.json (scripts & dependencies)
{
 "scripts": {
  "start": "node src/server.js",
  "dev": "node --watch src/server.js",
  "db:init": "node database/seed.js",
  "db:backup": "node scripts/backup_json.mjs",
  "check:data": "node scripts/validate_existing_data.js && node scripts/test_admin_roundtrip.mjs"
 },
 "dependencies": {
  "@libsql/client": "^0.14.0",
  "bcryptjs": "^2.4.3",
  "cookie-parser": "^1.4.7",
  "cors": "^2.8.5",
  "dotenv": "^16.4.7",
  "express": "^4.21.2",
  "helmet": "^8.3.0",
  "jsonwebtoken": "^9.0.2",
  "socket.io": "^4.8.1",
  "zod": "^4.6.7"
 }
}
```

## 2. Problema 11 — Loading, Mapas e Sprites Corrompidos
```js
// FILE: public/js/scenes/BootScene.js (L6-L148)
 preload() {
 this.load.maxParallelDownloads = 6;
 if (window.WitcherLoading) {
 window.WitcherLoading.show({
 title: "Carregando o Universo The Witcher...",
 subtitle: "Baixando mapas HD, spritesheets animados e magias arcanas..."
 });
 }
 const ASSET_VER = "20261206";
 this.load.image("pomarbranco", `/assets/maps/pomarbranco.png?v=${ASSET_VER}`);
 this.load.image("encruzilhadadopomar", `/assets/maps/encruzilhadadopomar.png?v=${ASSET_VER}`);
 this.load.spritesheet("system_weapons1", "/assets/system/Weapons1.png", {
 frameWidth: 96,
 frameHeight: 64
 });
 const weaponTypes = ["sword", "axe", "dagger", "lute", "bow", "arrow"];
 for (const wt of weaponTypes) {
 this.load.image(`weapon_${wt}`, `/assets/weapons/${wt}.png?v=${ASSET_VER}`);
 }
 const manifest = window.SPRITES_MANIFEST || {};
 const loadedKeys = new Set();
 const CORE_BOOT_KEYS = new Set([
 "geralt", "yennefer", "triss", "ciri", "dandelion", "lambert", "eskel", "zoltan", "shani", "keira", "cerys",
 "vesemir", "hathori", "gaunter", "avalach", "vivaldi", "tomira", "vernonroche", "ves", "arminho", "crach", "baraosangrento",
 "lobo", "afogador", "grifo", "rato", "ovelha"
 ]);
 for (const [key, s] of Object.entries(manifest)) {
 if (!s || !s.url) continue;
 const pureKey = key.replace(/^hero_/, "");
 if (!CORE_BOOT_KEYS.has(key) && !CORE_BOOT_KEYS.has(pureKey)) continue;
 if (key.startsWith("hero_") && manifest[pureKey]) continue;
 const fw = s.frameWidth || (s.cols === 3 ? 48 : 32);
 const fh = s.frameHeight || 48;
 this.load.spritesheet(key, `${s.url}?v=${ASSET_VER}`, {
 frameWidth: fw,
 frameHeight: fh
 });
 loadedKeys.add(key);
 }
 const defaultHeroKeys = [
 "geralt", "triss", "ciri", "yennefer", "keira",
 "dandelion", "lambert", "eskel", "zoltan", "shani"
 ];
 for (const key of defaultHeroKeys) {
 if (!loadedKeys.has(key)) {
 const isHd = ["geralt", "triss", "ciri", "yennefer", "keira", "dandelion", "lambert", "eskel", "zoltan", "shani"].includes(key);
 const fw = isHd ? 256 : 48;
 const fh = isHd ? 256 : 48;
 this.load.spritesheet(key, `/sprites_padronizados/${key}.png?v=${ASSET_VER}`, {
 frameWidth: fw,
 frameHeight: fh
 });
 this.load.spritesheet(`hero_${key}`, `/sprites_padronizados/${key}.png?v=${ASSET_VER}`, {
 frameWidth: fw,
 frameHeight: fh
 });
 }
 }
 const defaultMonsterKeys = [
 "endriuga", "canoleta", "liche", "aparicao", "damadapeste",
 "afogador", "lobo", "bruxaquatica", "urso", "grifo",
 "rato", "porco", "galinha", "ovelha", "gato", "vaca", "cachorro"
 ];
 for (const mKey of defaultMonsterKeys) {
 if (!loadedKeys.has(mKey)) {
 const meta = manifest[mKey];
 const fw = meta?.frameWidth || 256;
 const fh = meta?.frameHeight || 256;
 this.load.spritesheet(mKey, `/sprites_padronizados/${mKey}.png?v=${ASSET_VER}`, {
 frameWidth: fw,
 frameHeight: fh
 });
 loadedKeys.add(mKey);
 }
 }
 this.load.spritesheet("skeleton", "/assets/sprites/browserquest/skeleton.png", { frameWidth: 64, frameHeight: 64 });
 this.load.spritesheet("goblin", "/assets/sprites/browserquest/goblin.png", { frameWidth: 64, frameHeight: 64 });
 this.load.spritesheet("ogre", "/assets/sprites/browserquest/ogre.png", { frameWidth: 64, frameHeight: 64 });
 this.load.spritesheet("deathknight", "/assets/sprites/browserquest/deathknight.png", { frameWidth: 84, frameHeight: 84 });
 const BASE_ANIMATION_METRICS = {
 slash: { frameWidth: 192, frameHeight: 192, totalFrames: 5, scale: 0.38 },
 song: { frameWidth: 192, frameHeight: 192, totalFrames: 15, scale: 0.38 },
 lightning: { frameWidth: 96, frameHeight: 96, totalFrames: 10, scale: 0.65 },
 meditate: { frameWidth: 96, frameHeight: 96, totalFrames: 10, scale: 0.65 },
 arcane: { frameWidth: 96, frameHeight: 96, totalFrames: 10, scale: 0.65 }
 };
 const animManifest = window.ANIMATIONS_MANIFEST || {};
 const animMetrics = { ...BASE_ANIMATION_METRICS };
 for (const [key, meta] of Object.entries(animManifest)) {
 animMetrics[key] = {
 frameWidth: meta.frameWidth || meta.cell_w || 96,
 frameHeight: meta.frameHeight || meta.cell_h || 96,
 totalFrames: meta.totalFrames || meta.frame_count || 10,
 scale: meta.scale || ((meta.frameWidth || meta.cell_w) >= 192 ? 0.38 : 0.65)
 };
 }
 window.ANIMATION_METRICS = animMetrics;
 const animNames = ["slash", "song", "lightning", "meditate", "arcane"];
 for (const anim of animNames) {
 const metric = animMetrics[anim] || { frameWidth: 96, frameHeight: 96 };
 this.load.spritesheet(`anim_${anim}`, `/assets/animations/${anim}.png`, {
 frameWidth: metric.frameWidth,
 frameHeight: metric.frameHeight
 });
 }
 for (const [key, meta] of Object.entries(animManifest)) {
 if (!animNames.includes(key)) {
 this.load.spritesheet(`anim_${key}`, meta.url || meta.file || `/assets/animations/${key}.png`, {
 frameWidth: meta.frameWidth,
 frameHeight: meta.frameHeight
 });
 }
 }
 this.load.on("progress", (value) => {
 if (window.WitcherLoading) {
 window.WitcherLoading.progress(Math.round(value * 85));
 }
 });
 }

// FILE: public/js/scenes/GameScene.js (L386-L426)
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
 this._worldPlayersCache = new Map();
 this._worldMonstersCache = new Map();
 this._activeVfxCount = 0;
 this._maxActiveVfx = 24;
 this._activeAoECount = 0;
 this._maxActiveAoE = 4;
 this._maxStatusIcons = 4;
 if (typeof window.showAllDamageNumbers === "undefined") {
 window.showAllDamageNumbers = false;
 }
 this.socket.on("world_update", (data) => this.handleWorldUpdate(data));
 this.chestSprites = this.chestSprites || new Map();
 this.socket.on("map_chests", (data) => this.syncMapChests(data?.chests || []));
 this.socket.on("chest_spawned", (chest) => {
 if (chest && (!chest.mapId || chest.mapId === this.currentMapId)) {
 this.renderTreasureChest(chest);
 }
 });
 this.socket.on("chest_opened", (data) => {
 if (data?.chestId) this.removeTreasureChest(data.chestId);
 });
 this.escortSheepSprites = this.escortSheepSprites || new Map();
 this.socket.on("escort_sheep_update", (sheep) => this.renderOrUpdateEscortSheep(sheep));
 this.socket.on("escort_sheep_removed", (data) => this.removeEscortSheep(data?.ownerId, Boolean(data?.success)));
 this.socket.emit("request_map_chests");
 this.socket.emit("request_world_sync");
 this.socket.on("skill_executed", (data) => this.handleSkillExecuted(data));

// FILE: public/js/scenes/GameScene.js (L927-L985)
 const handleMapTransition = async (data) => {
 if (!data?.map) return;
 try {
 this.mobileMove = { normX: 0, normY: 0 };
 this.autoWalkTarget = null;
 this.followTargetId = null;
 this.isLocalMoving = false;
 this.syncMapChests([]);
 this.socket?.emit("request_map_chests");
 this.socket?.emit("request_world_sync");
 if (window.WitcherLoading) {
 window.WitcherLoading.show({
 title: `Viajando para: ${data.map.name || data.map.id}`,
 subtitle: "Carregando mapa e sprites..."
 });
 }
 this.selectedTargetId = null;
 if (this.targetSelectionSprite) this.targetSelectionSprite.setVisible(false);
 document.getElementById("target-hud")?.classList.add("hidden");
 this._lastInSafeZone = null;
 this.clearOtherEntities();
 const loadedOk = await this.loadAndRenderMap(data.map, { keepLoadingOpen: true });
 if (!loadedOk) return;
 this.renderSafeZonesOverlay();
 if (this.localPlayerSprite && data.player) {
 this.localPlayerSprite.x = data.player.x;
 this.localPlayerSprite.y = data.player.y;
 const targetWPx = (data.map.width && data.map.width > 200) ? data.map.width : ((data.map.width || 43) * 32);
 const targetHPx = (data.map.height && data.map.height > 200) ? data.map.height : ((data.map.height || 24) * 32);
 this.updateMapBounds(this.mapWidthPx || targetWPx, this.mapHeightPx || targetHPx);
 this.cameras.main.startFollow(this.localPlayerSprite, true, 0.075, 0.075);
 this.cameras.main.setFollowOffset(0, -35);
 this.cameras.main.setDeadzone(30, 24);
 this.cameras.main.centerOn(data.player.x, data.player.y);
 this.updateSafeZoneHud(data.player.x, data.player.y);
 this.showRespawnProtectionEffect(this.localPlayerSprite, 5);
 }
 const regionEl = document.getElementById("minimap-region");
 if (regionEl) regionEl.innerText = (data.map.name || "CONTINENTE").toUpperCase();
 await new Promise((r) => requestAnimationFrame(r));
 this.socket?.emit("request_world_sync");
 } finally {
 this._isLoadingMapAssets = false;
 if (window.WitcherLoading) {
 window.WitcherLoading.progress(100);
 window.WitcherLoading.hide();
 }
 }
 };

// FILE: public/js/scenes/GameScene.js (L1932-L2029)
 async loadMapAssets(map) {
 if (!map || !this.load) return;
 if (this.load.isLoading()) {
 await new Promise((r) => this.load.once("complete", r));
 }
 const isVizima = map.id === "vizima";
 const spriteKeys = new Set();
 if (Array.isArray(map.requiredSprites)) {
 for (const k of map.requiredSprites) {
 if (k && typeof k === "string") spriteKeys.add(k.trim());
 }
 }
 const mapSpawns = map.spawns || map.data?.spawns || [];
 for (const sp of mapSpawns) {
 if (!sp) continue;
 if (sp.sprite) spriteKeys.add(String(sp.sprite).trim());
 if (sp.npcId) spriteKeys.add(String(sp.npcId).trim());
 if (sp.monsterId) spriteKeys.add(String(sp.monsterId).trim());
 }
 if (this.localPlayer?.sprite) spriteKeys.add(String(this.localPlayer.sprite).trim());
 if (this._worldPlayersCache) {
 for (const p of this._worldPlayersCache.values()) {
 if (p?.sprite) spriteKeys.add(String(p.sprite).trim());
 }
 }
 if (this._worldMonstersCache) {
 for (const m of this._worldMonstersCache.values()) {
 if (m?.sprite) spriteKeys.add(String(m.sprite).trim());
 }
 }
 if (window.SPRITES_MANIFEST?.bau) spriteKeys.add("bau");
 if (window.SPRITES_MANIFEST?.chest) spriteKeys.add("chest");
 let bgUrl = map.bgImage || map.data?.bgImage || map.backgroundImage || map.data?.backgroundImage || map.imageUrl || (isVizima && this.textures.exists("vizima_full_map") ? "vizima_full_map" : null);
 if (map.id === "kaer_morhen" && !bgUrl) bgUrl = "/assets/maps/kaerm.jpeg";
 if (map.id === "vizima" && !bgUrl) bgUrl = "/assets/maps/vizima_full.png";
 if (map.id === "ilhatarrafa" && !bgUrl) bgUrl = "/assets/maps/ilhatarrafa.png";
 if (map.id === "pomarbranco" && !bgUrl) bgUrl = "/assets/maps/pomarbranco.png";
 if (map.id === "encruzilhadadopomar" && !bgUrl) bgUrl = "/assets/maps/encruzilhadadopomar.png";
 if (bgUrl && !bgUrl.startsWith("/") && !bgUrl.startsWith("data:") && !bgUrl.startsWith("http") && bgUrl !== "vizima_full_map") {
 bgUrl = "/assets/maps/" + bgUrl;
 }
 let queued = 0;
 const loadedSpriteKeys = [];
 if (bgUrl && bgUrl !== "vizima_full_map" && !String(bgUrl).startsWith("data:")) {
 const baseBgUrl = String(bgUrl).split("?")[0];
 const imgVer = map.imageVersion || map.image_version || map.data?.image_version || (String(bgUrl).includes("?v=") ? String(bgUrl).split("?v=")[1] : "");
 const finalBgUrl = imgVer ? `${baseBgUrl}?v=${imgVer}` : baseBgUrl;
 const bgKey = isVizima ? "vizima_full_map" : `map_bg_${map.id}${imgVer ? `_v${imgVer}` : ""}`;
 if (!isVizima) {
 if (!this._loadedMapTextureKeys) this._loadedMapTextureKeys = new Set();
 this._loadedMapTextureKeys.add(bgKey);
 }
 if (!this._hasValidTexture(bgKey)) {
 if (this.textures.exists(bgKey)) this.textures.remove(bgKey);
 this.load.image(bgKey, finalBgUrl);
 queued++;
 }
 }
 const manifest = window.SPRITES_MANIFEST || {};
 for (const rawKey of spriteKeys) {
 if (!rawKey) continue;
 const meta = manifest[rawKey];
 if (!meta || !meta.url) continue;
 if (this.isSlicedSpriteReady(rawKey) && this._hasValidTexture(rawKey)) {
 loadedSpriteKeys.push(rawKey);
 continue;
 }
 if (this.textures.exists(rawKey) && !this._hasValidTexture(rawKey)) {
 this.textures.remove(rawKey);
 }
 const fw = Number(meta.frameWidth || 256);
 const fh = Number(meta.frameHeight || 256);
 this.load.spritesheet(rawKey, `${meta.url}?v=20261206`, { frameWidth: fw, frameHeight: fh });
 loadedSpriteKeys.push(rawKey);
 queued++;
 }
 await this._awaitPhaserLoad(queued, "Carregando mapa e sprites");
 for (const k of loadedSpriteKeys) {
 if (this.isSlicedSpriteReady(k)) {
 if (window.enableHeroMipmap) window.enableHeroMipmap(k);
 this.ensureHeroAnimations(k);
 }
 }
 }

// FILE: public/js/scenes/GameScene.js (L2060-L2325)
 async buildMapFromData(map, token = null) {
 this._isLoadingMapAssets = true;
 if (this.mapTileLayers) {
 for (const t of this.mapTileLayers) {
 if (t && t.destroy) t.destroy();
 }
 }
 this.mapTileLayers = [];
 this._cleanupOldMapTextures(map.id);
 this._buildingMapId = map.id;
 await this.loadMapAssets(map);
 if (token !== null && token !== this._mapLoadToken) return false;
 const regionElem = document.getElementById("minimap-region");
 if (regionElem && map && map.name) {
 let displayName = map.name.trim().toUpperCase();
 if (map.id === "vizima" && !displayName.includes("CAPITAL")) {
 displayName = "VIZIMA — CAPITAL REAL";
 }
 regionElem.textContent = displayName;
 if (displayName.length > 22) {
 regionElem.style.fontSize = "0.58rem";
 } else if (displayName.length > 15) {
 regionElem.style.fontSize = "0.64rem";
 } else {
 regionElem.style.fontSize = "0.72rem";
 }
 }
 const isVizima = map.id === "vizima";
 const mapScale = Number(map.map_scale || map.mapScale || map.data?.map_scale) || 1.0;
 const { baseW, baseH } = this._resolveNativeMapDims(map);
 let initWPx = Math.round(baseW * mapScale);
 let initHPx = Math.round(baseH * mapScale);
 let tileW = Math.ceil(initWPx / 32);
 let tileH = Math.ceil(initHPx / 32);
 const w = tileW;
 const h = tileH;
 this.mapEvents = map.events || [];
 this._syncSafeZonesFromMap(map, mapScale);
 this._lastInSafeZone = null;
 this.currentMapId = map.id;
 this.currentMapScale = mapScale;
 this.currentMapWidth = tileW;
 this.currentMapHeight = tileH;
 this.collisionGridWidth = tileW;
 this.collisionGridHeight = tileH;
 const bgmTrack = map.bgm_url || map.bgm || map.data?.bgm_url || map.data?.bgm;
 this.playBgm(bgmTrack);
 this.mapWidthPx = initWPx;
 this.mapHeightPx = initHPx;
 this.buildMapCollisionGrid(map, mapScale);
 const renderMode = map.renderMode || map.data?.renderMode || (
 (map.tilemapData || map.tilemapUrl) ? "tilemap" : "parallax"
 );
 if (renderMode === "tilemap" && (map.tilemapData || map.tilemapUrl)) {
 const tilemapKey = `tiled_map_${map.id}`;
 const isBq = map.tilesetId === "bq_tilesheet";
 const tilesetKey = isBq ? "bq_tiles" : ((map.tilesetId === "witcher_base") ? "witcher_base_img" : "vizima_base_img");
 const buildTiled = () => {
 try {
 const tmap = this.make.tilemap({ key: tilemapKey });
 const tileset = tmap.addTilesetImage(map.tilesetName || "tileset", tilesetKey, 32, 32);
 if (tileset) {
 const groundL = tmap.createLayer("Ground", tileset, 0, 0)?.setDepth(1);
 if (groundL) this.mapTileLayers.push(groundL);
 const decorL = tmap.createLayer("Decor", tileset, 0, 0)?.setDepth(3);
 if (decorL) this.mapTileLayers.push(decorL);
 const overL = tmap.createLayer("Overlay", tileset, 0, 0)?.setDepth(50000);
 if (overL) this.mapTileLayers.push(overL);
 const collL = tmap.getLayer("Collision");
 if (collL && collL.data) {
 const grid = [];
 for (let y = 0; y < tmap.height; y++) {
 for (let x = 0; x < tmap.width; x++) {
 const tile = collL.data[y]?.[x];
 grid.push((tile && tile.index > 0) ? 1 : 0);
 }
 }
 this.collisionGrid = grid;
 }
 }
 } catch (tErr) {
 console.warn("[Tilemap Mode] Aviso ao renderizar Tiled JSON:", tErr);
 }
 };
 if (map.tilemapData) {
 if (!this.cache.tilemap.has(tilemapKey)) {
 this.cache.tilemap.add(tilemapKey, { format: 1, data: map.tilemapData });
 }
 buildTiled();
 } else if (map.tilemapUrl) {
 this.load.tilemapTiledJSON(tilemapKey, map.tilemapUrl);
 this.load.once(`filecomplete-tilemapJSON-${tilemapKey}`, buildTiled);
 this.load.start();
 }
 }
 let bgUrl = map.bgImage || map.data?.bgImage || map.backgroundImage || map.data?.backgroundImage || map.imageUrl || (isVizima && this.textures.exists("vizima_full_map") ? "vizima_full_map" : null);
 if (map.id === "kaer_morhen" && !bgUrl) bgUrl = "/assets/maps/kaerm.jpeg";
 if (map.id === "vizima" && !bgUrl) bgUrl = "/assets/maps/vizima_full.png";
 if (map.id === "ilhatarrafa" && !bgUrl) bgUrl = "/assets/maps/ilhatarrafa.png";
 if (map.id === "pomarbranco" && !bgUrl) bgUrl = "/assets/maps/pomarbranco.png";
 if (map.id === "encruzilhadadopomar" && !bgUrl) bgUrl = "/assets/maps/encruzilhadadopomar.png";
 if (bgUrl && !bgUrl.startsWith("/") && !bgUrl.startsWith("data:") && !bgUrl.startsWith("http") && bgUrl !== "vizima_full_map") {
 bgUrl = "/assets/maps/" + bgUrl;
 }
 let parallaxPromise = Promise.resolve();
 if (bgUrl) {
 const baseBgUrl = String(bgUrl).split("?")[0];
 const imgVer = map.imageVersion || map.image_version || map.data?.image_version || (String(bgUrl).includes("?v=") ? String(bgUrl).split("?v=")[1] : "");
 const finalBgUrl = (imgVer && bgUrl !== "vizima_full_map" && !String(bgUrl).startsWith("data:")) ? `${baseBgUrl}?v=${imgVer}` : bgUrl;
 const bgKey = isVizima ? "vizima_full_map" : `map_bg_${map.id}${imgVer ? `_v${imgVer}` : ""}`;
 this.currentMapImageVersion = String(imgVer || "");
 this.currentMapBaseImageUrl = baseBgUrl;
 this.currentMapBgKey = bgKey;
 parallaxPromise = this._renderParallaxLayer(bgKey, finalBgUrl, -1000, mapScale, token).then((dims) => {
 if (dims && dims.width > 0 && dims.height > 0) {
 this.updateMapBounds(Math.max(initWPx, dims.width), Math.max(initHPx, dims.height));
 }
 });
 }
 const isBq = map.tilesetId === "bq_tilesheet";
 const tilesetKey = isBq ? "bq_tiles" : ((map.tilesetId === "witcher_base") ? "witcher_base_img" : "vizima_base_img");
 if (map.layers) {
 if (map.layers.ground) {
 for (let y = 0; y < h; y++) {
 for (let x = 0; x < w; x++) {
 const idx = y * w + x;
 const tileIdx = map.layers.ground[idx];
 const shouldRender = bgUrl ? (tileIdx && tileIdx > 0) : (tileIdx !== undefined && tileIdx >= 0);
 if (shouldRender) {
 const tileImg = this.add.image(x * 32, y * 32, tilesetKey, tileIdx).setOrigin(0).setDepth(1);
 this.mapTileLayers.push(tileImg);
 }
 }
 }
 }
 if (map.layers.decor) {
 for (let y = 0; y < h; y++) {
 for (let x = 0; x < w; x++) {
 const idx = y * w + x;
 const decorIdx = map.layers.decor[idx];
 const shouldRender = bgUrl ? (decorIdx && decorIdx > 0) : (decorIdx !== undefined && decorIdx >= 0);
 if (shouldRender) {
 const decorImg = this.add.image(x * 32, y * 32, tilesetKey, decorIdx).setOrigin(0).setDepth(3);
 this.mapTileLayers.push(decorImg);
 }
 }
 }
 }
 if (map.layers.over) {
 for (let y = 0; y < h; y++) {
 for (let x = 0; x < w; x++) {
 const idx = y * w + x;
 const overIdx = map.layers.over[idx];
 const shouldRender = bgUrl ? (overIdx && overIdx > 0) : (overIdx !== undefined && overIdx >= 0);
 if (shouldRender) {
 const overImg = this.add.image(x * 32, y * 32, tilesetKey, overIdx).setOrigin(0).setDepth(50000);
 this.mapTileLayers.push(overImg);
 }
 }
 }
 }
 }
 this.updateMapBounds(this.mapWidthPx || (w * 32), this.mapHeightPx || (h * 32));
 if (this.localPlayerSprite) {
 this.cameras.main.startFollow(this.localPlayerSprite, true, 0.1, 0.1);
 this.cameras.main.setFollowOffset(0, -35);
 this.cameras.main.setDeadzone(30, 24);
 }
 const isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
 const isMobile = window.innerWidth <= 920 || window.innerHeight <= 500 || isTouch;
 const defaultZoom = isMobile ? 1.25 : 1.4;
 if (this.setGameZoom) {
 this.setGameZoom(defaultZoom, false);
 } else {
 this.cameras.main.setZoom(defaultZoom);
 this.currentZoom = defaultZoom;
 }
 if (this.eventMarks) {
 for (const m of this.eventMarks) {
 if (m && m.destroy) m.destroy();
 }
 }
 this.eventMarks = [];
 for (const ev of this.mapEvents) {
 if (!ev.isQuestGiver && !ev.showIndicator) continue;
 const rawX = ev.x > 100 ? ev.x : (ev.x * 32 + 16);
 const rawY = ev.y > 100 ? ev.y : (ev.y * 32 + 16 - 14);
 const ex = Math.round(rawX * mapScale);
 const ey = Math.round(rawY * mapScale);
 const mark = this.add.text(ex, ey, "!", {
 fontFamily: "Cinzel, serif",
 fontSize: "14px",
 fontStyle: "bold",
 color: "#f6e05e",
 stroke: "#000",
 strokeThickness: 3
 }).setOrigin(0.5).setDepth(22);
 this.eventMarks.push(mark);
 this.tweens.add({
 targets: mark,
 y: ey - 5,
 duration: 700,
 yoyo: true,
 repeat: -1
 });
 }
 await parallaxPromise;
 if (token !== null && token !== this._mapLoadToken) return false;
 this.setupWindowGlows(isVizima);
 this.setupNpcs(map);
 this._isLoadingMapAssets = false;
 if (this._pendingWorldData) {
 const pending = this._pendingWorldData;
 this._pendingWorldData = null;
 this.handleWorldUpdate(pending);
 }
 return true;
 }

// FILE: public/js/scenes/GameScene.js (L1520-L1639)
 _renderParallaxLayer(texKey, imgUrl, depth = 0, scale = 1.0, token = null) {
 return new Promise((resolve) => {
 const currentBuildingId = this.currentMapId;
 const doRender = () => {
 if ((token !== null && token !== this._mapLoadToken) || this.currentMapId !== currentBuildingId) {
 resolve(null);
 return;
 }
 if (!this.textures.exists(texKey)) {
 resolve(null);
 return;
 }
 const isPixelArtMap = texKey === "vizima_full_map";
 const filterMode = isPixelArtMap ? Phaser.Textures.FilterMode.NEAREST : Phaser.Textures.FilterMode.LINEAR;
 const tex = this.textures.get(texKey);
 if (tex) {
 tex.setFilter(filterMode);
 }
 const srcImg = tex?.getSourceImage();
 const realW = srcImg?.width || tex?.source?.[0]?.width || 0;
 const realH = srcImg?.height || tex?.source?.[0]?.height || 0;
 if (realW <= 0 || realH <= 0) {
 resolve(null);
 return;
 }
 const gl = this.renderer.gl;
 const maxTexSize = gl ? gl.getParameter(gl.MAX_TEXTURE_SIZE) : 4096;
 const safeLimit = Math.min(maxTexSize || 2048, 2048);
 if ((realW > safeLimit || realH > safeLimit) && srcImg) {
 console.log(`[Safe Parallax Chunking] Mapa '${texKey}' (${realW}x${realH}px) excede ${safeLimit}px. Renderizando em blocos de 1024x1024...`);
 const chunkSize = 1024;
 const cols = Math.ceil(realW / chunkSize);
 const rows = Math.ceil(realH / chunkSize);
 for (let r = 0; r < rows; r++) {
 for (let c = 0; c < cols; c++) {
 const sx = c * chunkSize;
 const sy = r * chunkSize;
 const sw = Math.min(chunkSize, realW - sx);
 const sh = Math.min(chunkSize, realH - sy);
 const chunkKey = `${texKey}_chk_${c}_${r}`;
 if (!this.textures.exists(chunkKey)) {
 const canvas = document.createElement("canvas");
 canvas.width = sw;
 canvas.height = sh;
 const ctx = canvas.getContext("2d");
 ctx.drawImage(srcImg, sx, sy, sw, sh, 0, 0, sw, sh);
 this.textures.addCanvas(chunkKey, canvas);
 this._loadedMapTextureKeys.add(chunkKey);
 }
 const chunkTex = this.textures.get(chunkKey);
 if (chunkTex) {
 chunkTex.setFilter(filterMode);
 }
 const chunkImg = this.add.image(sx * scale, sy * scale, chunkKey).setOrigin(0).setScale(scale).setDepth(depth);
 this.mapTileLayers.push(chunkImg);
 }
 }
 } else {
 if (tex) {
 tex.setFilter(filterMode);
 }
 const fullImg = this.add.image(0, 0, texKey).setOrigin(0).setScale(scale).setDepth(depth);
 this.mapTileLayers.push(fullImg);
 this._loadedMapTextureKeys.add(texKey);
 }
 resolve({ width: Math.round(realW * scale), height: Math.round(realH * scale) });
 };
 if (this._hasValidTexture(texKey)) {
 doRender();
 } else {
 let loadUrl = imgUrl;
 if (typeof loadUrl === "string" && !loadUrl.startsWith("/") && !loadUrl.startsWith("http") && !loadUrl.startsWith("data:")) {
 loadUrl = "/assets/maps/" + loadUrl;
 }
 const loadNativeImage = (url, triedFallback = false) => {
 const img = new Image();
 img.crossOrigin = "anonymous";
 img.onload = () => {
 if ((token !== null && token !== this._mapLoadToken) || this.currentMapId !== currentBuildingId) {
 resolve(null);
 return;
 }
 if (this.textures.exists(texKey)) {
 this.textures.remove(texKey);
 }
 this.textures.addImage(texKey, img);
 doRender();
 };
 img.onerror = () => {
 if (!triedFallback && typeof url === "string") {
 const altUrl = url.includes(".png")
 ? url.replace(/\.png(\?.*)?$/i, ".webp$1")
 : (url.includes(".webp") ? url.replace(/\.webp(\?.*)?$/i, ".png$1") : null);
 if (altUrl && altUrl !== url) {
 loadNativeImage(altUrl, true);
 return;
 }
 }
 resolve(null);
 };
 img.src = url;
 };
 loadNativeImage(loadUrl, false);
 }
 });
 }
