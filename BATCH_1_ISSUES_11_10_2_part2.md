// FILE: public/js/scenes/GameScene.js (L2327-L2474)
 setupNpcs(map) {
 if (!this.npcSprites) {
 this.npcSprites = new Map();
 } else {
 for (const [id, npc] of this.npcSprites.entries()) {
 if (npc.sprite) npc.sprite.destroy();
 if (npc.shadow) npc.shadow.destroy();
 if (npc.nameTag) npc.nameTag.destroy();
 if (npc.titleTag) npc.titleTag.destroy();
 if (npc.icon) npc.icon.destroy();
 }
 this.npcSprites.clear();
 }
 const mapSpawns = map.spawns || map.data?.spawns || [];
 const npcSpawns = mapSpawns.filter(sp => sp.type === "npc" || sp.npcId);
 const mapScale = Number(map.map_scale || map.mapScale || map.data?.map_scale) || 1.0;
 for (const n of npcSpawns) {
 const rawX = n.tileX !== undefined ? (n.tileX * 32 + 16) : (n.x > 100 ? n.x : (n.x * 32 + 16));
 const rawY = n.tileY !== undefined ? (n.tileY * 32 + 16) : (n.y > 100 ? n.y : (n.y * 32 + 16));
 const nx = Math.round(rawX * mapScale);
 const ny = Math.round(rawY * mapScale);
 const spriteKey = n.sprite || n.npcId || "gaunter";
 const npcScale = this.getNormalizedHumanScale(spriteKey);
 const depth = 100 + Math.floor(ny);
 if (window.enableHeroMipmap) window.enableHeroMipmap(spriteKey);
 const npcTexReady = this.isSlicedSpriteReady(spriteKey);
 const spr = this.add.sprite(nx, ny, npcTexReady ? spriteKey : "__placeholder_sprite", 0).setOrigin(0.5, 0.96).setScale(npcScale).setDepth(depth).setAlpha(1).setVisible(true);
 if (npcTexReady) {
 const neutralFrame = this.getNeutralFrame(spriteKey, n.facing || "down");
 spr.setFrame(neutralFrame);
 spr.setInteractive({ useHandCursor: true });
 } else {
 spr.setInteractive(new Phaser.Geom.Rectangle(-24, -56, 48, 60), Phaser.Geom.Rectangle.Contains);
 if (spr.input) spr.input.cursor = "pointer";
 }
 const initH = npcTexReady ? spr.displayHeight : 48;
 const initW = npcTexReady ? spr.displayWidth : 34;
 const shadowW = Math.round(Math.max(22, initW * 0.48));
 const shadowH = Math.round(Math.max(8, shadowW * 0.34));
 const shadow = this.add.ellipse(nx, ny, shadowW, shadowH, 0x000000, 0.35).setDepth(depth - 1);
 const nameTag = this.add.text(nx, ny - initH - 16, n.name || "NPC", {
 fontFamily: '"Cinzel", "MedievalSharp", Georgia, serif',
 fontSize: "11px",
 fontStyle: "bold",
 color: "#ffffff",
 stroke: "#000000",
 strokeThickness: 3,
 resolution: 3
 }).setOrigin(0.5).setDepth(depth + 1);
 let titleTag = null;
 if (n.title) {
 titleTag = this.add.text(nx, ny - initH - 4, `« ${n.title} »`, {
 fontFamily: '"Cinzel", "MedievalSharp", Georgia, serif',
 fontSize: "9px",
 fontStyle: "italic",
 color: "#ecc94b",
 stroke: "#000000",
 strokeThickness: 2,
 resolution: 3
 }).setOrigin(0.5).setDepth(depth + 1);
 }
 const icon = this.add.text(nx, ny - initH - (n.title ? 28 : 26), "💬", {
 fontSize: "14px"
 }).setOrigin(0.5).setDepth(depth + 2);
 const iconTween = this.tweens.add({
 targets: icon,
 y: icon.y - 4,
 duration: 800,
 yoyo: true,
 repeat: -1,
 ease: "Sine.easeInOut"
 });
 const openDialog = (pointer, localX, localY, event) => {
 event?.stopPropagation?.();
 pointer?.event?.stopPropagation?.();
 this._entityClickHandledAt = performance.now();
 if (this._hasOpenHtmlModal()) return;
 if (npcEntry.localHidden) return;
 const nowClick = Date.now();
 if (nowClick - (this._lastNpcClickMs || 0) < 220) return;
 this._lastNpcClickMs = nowClick;
 this.openNpcConversation(n);
 };
 spr.on("pointerdown", openDialog);
 nameTag.setInteractive({ useHandCursor: true }).on("pointerdown", openDialog);
 icon.setInteractive({ useHandCursor: true }).on("pointerdown", openDialog);
 if (!npcTexReady) {
 const meta = window.SPRITES_MANIFEST?.[spriteKey];
 if (meta && meta.url && this.load) {
 const fw = meta.frameWidth || (meta.cols === 3 ? 48 : 32);
 const fh = meta.frameHeight || 48;
 this.load.spritesheet(spriteKey, `${meta.url}?v=20261206`, { frameWidth: fw, frameHeight: fh });
 this.load.once(`filecomplete-spritesheet-${spriteKey}`, () => {
 if (!spr || !spr.active || !spr.scene) return;
 const nf = this.getNeutralFrame(spriteKey, n.facing || "down");
 spr.setTexture(spriteKey, nf);
 spr.setScale(this.getNormalizedHumanScale(spriteKey));
 spr.setOrigin(0.5, 0.96);
 spr.setVisible(true);
 spr.removeInteractive();
 spr.setInteractive({ useHandCursor: true });
 const hNow = spr.displayHeight || 48;
 if (nameTag?.active) nameTag.setY(ny - hNow - 16);
 if (titleTag?.active) titleTag.setY(ny - hNow - 4);
 if (icon?.active) icon.setY(ny - hNow - (n.title ? 28 : 26));
 });
 this.load.start();
 }
 }
 const npcId = n.id || n.npcId;
 const npcEntry = {
 sprite: spr,
 shadow: shadow,
 nameTag: nameTag,
 titleTag: titleTag,
 icon: icon,
 iconTween: iconTween,
 openDialog: openDialog,
 localHidden: false,
 data: n
 };
 this.npcSprites.set(npcId, npcEntry);
 }
 this.updateNpcQuestIndicators(this.npcQuestIndicators || {});
 this.socket?.emit("quest_sync");
 }

// FILE: public/js/scenes/GameScene.js (L4092-L4483)
 handleWorldUpdate(rawData) {
 let data = rawData;
 if (rawData && rawData.d === 1) {
 if (!this._worldPlayersCache) this._worldPlayersCache = new Map();
 if (!this._worldMonstersCache) this._worldMonstersCache = new Map();
 if (Array.isArray(rawData.rp)) {
 for (const id of rawData.rp) this._worldPlayersCache.delete(id);
 }
 if (Array.isArray(rawData.rm)) {
 for (const id of rawData.rm) {
 this._worldMonstersCache.delete(id);
 const ms = this.monsters.get(id);
 if (ms) {
 if (ms.shadow) ms.shadow.destroy();
 if (ms.nameTag) ms.nameTag.destroy();
 if (ms.hpBar) ms.hpBar.destroy();
 if (ms.timerTag) {
 ms.timerTag.destroy();
 ms.timerTag = null;
 }
 ms.destroy();
 this.monsters.delete(id);
 }
 }
 }
 if (Array.isArray(rawData.p)) {
 for (const cp of rawData.p) {
 const prev = this._worldPlayersCache.get(cp.i) || { id: cp.i };
 if (cp.n !== undefined) prev.name = cp.n;
 if (cp.s !== undefined) prev.sprite = cp.s;
 if (cp.x !== undefined) prev.x = cp.x;
 if (cp.y !== undefined) prev.y = cp.y;
 if (cp.f !== undefined) prev.facing = cp.f;
 if (cp.m !== undefined) prev.isMoving = Boolean(cp.m);
 if (cp.h !== undefined) prev.hp = cp.h;
 if (cp.mh !== undefined) prev.maxHp = cp.mh;
 if (cp.l !== undefined) prev.level = cp.l;
 if (cp.d !== undefined) prev.isDead = Boolean(cp.d);
 if (cp.au !== undefined) prev.activeAura = cp.au;
 this._worldPlayersCache.set(cp.i, prev);
 }
 }
 if (Array.isArray(rawData.m)) {
 for (const cm of rawData.m) {
 const prev = this._worldMonstersCache.get(cm.i) || { id: cm.i, instanceId: cm.i };
 if (cm.c !== undefined) prev.code = cm.c;
 if (cm.n !== undefined) prev.name = cm.n;
 if (cm.s !== undefined) prev.sprite = cm.s;
 if (cm.sc !== undefined) prev.scale = cm.sc;
 if (cm.x !== undefined) prev.x = cm.x;
 if (cm.y !== undefined) prev.y = cm.y;
 if (cm.f !== undefined) prev.facing = cm.f;
 if (cm.mv !== undefined) prev.isMoving = Boolean(cm.mv);
 if (cm.h !== undefined) prev.hp = cm.h;
 if (cm.mh !== undefined) prev.maxHp = cm.mh;
 if (cm.l !== undefined) prev.level = cm.l;
 if (cm.st !== undefined) prev.state = cm.st;
 if (cm.ib !== undefined) prev.isBoss = Boolean(cm.ib);
 if (cm.pb !== undefined) prev.phaseBar = cm.pb;
 if (cm.it !== undefined) prev.isIntangible = Boolean(cm.it);
 if (cm.tm !== undefined) prev.specialTimer = cm.tm;
 this._worldMonstersCache.set(cm.i, prev);
 }
 }
 data = {
 t: rawData.t,
 players: Array.from(this._worldPlayersCache.values()),
 monsters: Array.from(this._worldMonstersCache.values())
 };
 }
 if (!data || !Array.isArray(data.players) || !Array.isArray(data.monsters)) return;
 if (this._isLoadingMapAssets) {
 this._pendingWorldData = data;
 return;
 }
 window.dispatchEvent(new CustomEvent("world_entities_update", {
 detail: { players: data.players, monsters: data.monsters }
 }));
 const activePIds = new Set();
 for (const p of data.players) {
 const isLocal = this.localPlayer && (
 p.id === this.localPlayer.id ||
 (this.socket && p.socketId === this.socket.id) ||
 (p.userId && p.userId === this.localPlayer.userId)
 );
 if (isLocal) {
 window.dispatchEvent(new CustomEvent("local_player_update", { detail: p }));
 if (p.speed) this.localPlayer.speed = p.speed;
 if (p.moveSpeed) this.localPlayer.moveSpeed = p.moveSpeed;
 if (this.localPlayerSprite) {
 if (p.sprite && this.localPlayerSprite._currentAppliedHeroKey !== p.sprite) {
 this.localPlayer.sprite = p.sprite;
 this.applyHeroAppearance(this.localPlayerSprite, p.sprite, this.localPlayer.facing || "down");
 }
 this.syncPlayerAuraVisual?.(this.localPlayerSprite, p.activeAura);
 const drift = Math.hypot(p.x - this.localPlayerSprite.x, p.y - this.localPlayerSprite.y);
 const isMovingLocally = Boolean(this.mobileMove && (Math.abs(this.mobileMove.normX) > 0.05 || Math.abs(this.mobileMove.normY) > 0.05)) || Boolean(this.isLocalMoving);
 if (drift > 280) {
 this.localPlayerSprite.x = p.x;
 this.localPlayerSprite.y = p.y;
 } else if (drift > (isMovingLocally ? 95 : 38)) {
 this.localPlayerSprite.x = Phaser.Math.Linear(this.localPlayerSprite.x, p.x, 0.18);
 this.localPlayerSprite.y = Phaser.Math.Linear(this.localPlayerSprite.y, p.y, 0.18);
 }
 }
 continue;
 }
 activePIds.add(p.id);
 let pSprite = this.otherPlayers.get(p.id);
 if (!pSprite) {
 const pKey = p.sprite || "geralt";
 const initialPDepth = 100 + Math.floor(p.y);
 pSprite = this.add.sprite(p.x, p.y, pKey, 0);
 this.applyHeroAppearance(pSprite, pKey, p.facing || "down");
 pSprite.setDepth(initialPDepth);
 pSprite.shadow = this.add.ellipse(p.x, p.y, 28, 10, 0x000000, 0.35).setDepth(initialPDepth - 1);
 pSprite.nameTag = this.add.text(p.x, p.y - pSprite.displayHeight - 6, p.name, {
 fontFamily: '"Cinzel", "MedievalSharp", Georgia, serif',
 fontSize: "11px",
 fontStyle: "bold",
 color: "#ffffff",
 stroke: "#000000",
 strokeThickness: 3,
 resolution: 3
 }).setOrigin(0.5).setDepth(initialPDepth + 1);
 pSprite.setInteractive({ useHandCursor: true });
 pSprite.playerId = p.id;
 pSprite.playerName = p.name;
 pSprite._targetX = p.x;
 pSprite._targetY = p.y;
 this.otherPlayers.set(p.id, pSprite);
 }
 if (p.isDead) {
 pSprite.setVisible(false);
 if (pSprite.shadow) pSprite.shadow.setVisible(false);
 if (pSprite.nameTag) pSprite.nameTag.setVisible(false);
 continue;
 } else if (!pSprite.visible) {
 pSprite.setVisible(true);
 if (pSprite.shadow) pSprite.shadow.setVisible(true);
 if (pSprite.nameTag) pSprite.nameTag.setVisible(true);
 }
 pSprite._targetX = p.x;
 pSprite._targetY = p.y;
 if (Math.hypot(p.x - pSprite.x, p.y - pSprite.y) > 180) {
 pSprite.x = p.x;
 pSprite.y = p.y;
 }
 const pKey = p.sprite || "geralt";
 if (p.name && pSprite.nameTag && pSprite.playerName !== p.name) {
 pSprite.playerName = p.name;
 pSprite.nameTag.setText(p.name);
 }
 this.syncPlayerAuraVisual?.(pSprite, p.activeAura);
 if (pSprite._currentAppliedHeroKey !== pKey) {
 pSprite.heroKey = pKey;
 this.applyHeroAppearance(pSprite, pKey, p.facing || "down");
 }
 const actualPKey = pSprite.texture?.key || pKey;
 if (p.isMoving) {
 pSprite._lastMoveTime = Date.now();
 this.ensureHeroAnimations(actualPKey);
 const cleanPKey = actualPKey.replace(/^hero_/, "");
 const facing = p.facing || "down";
 const animCandidates = [
 `${actualPKey}_walk_${facing}`,
 `hero_${cleanPKey}_walk_${facing}`,
 `${cleanPKey}_walk_${facing}`
 ];
 const foundAnim = animCandidates.find(k => this.anims.exists(k));
 if (foundAnim) {
 pSprite.anims.play(foundAnim, true);
 }
 } else {
 const timeSinceMove = Date.now() - (pSprite._lastMoveTime || 0);
 if (timeSinceMove > 120) {
 if (pSprite.anims.isPlaying) {
 pSprite.anims.stop();
 }
 const neutralFrame = this.getNeutralFrame(actualPKey, p.facing || 'down');
 pSprite.setFrame(neutralFrame);
 }
 }
 }
 for (const [id, sprite] of this.otherPlayers.entries()) {
 if (!activePIds.has(id)) {
 this._destroyOtherPlayerSprite(sprite);
 this.otherPlayers.delete(id);
 }
 }
 for (const m of data.monsters) {
 let mSprite = this.monsters.get(m.instanceId);
 if (!mSprite) {
 const mKey = m.sprite;
 if (!mKey || !this.isSlicedSpriteReady(mKey)) continue;
 const initialMDepth = 100 + Math.floor(m.y);
 if (window.enableHeroMipmap) window.enableHeroMipmap(mKey);
 this.ensureHeroAnimations(mKey);
 const mMeta = window.SPRITES_MANIFEST?.[mKey];
 mSprite = this.add.sprite(m.x, m.y, mKey, 0).setOrigin(0.5, 0.96).setDepth(initialMDepth).setVisible(true);
 mSprite._isBoss = Boolean(m.isBoss || m.is_boss === 1);
 mSprite.monsterCode = m.templateId || m.code || m.name?.toLowerCase();
 this.applyMonsterScale(mSprite, m);
 const shadowW = Math.round(Math.max(24, mSprite.displayWidth * 0.48));
 const shadowH = Math.round(Math.max(8, shadowW * 0.34));
 mSprite.shadow = this.add.ellipse(m.x, m.y, shadowW, shadowH, 0x000000, 0.35).setDepth(initialMDepth - 1);
 mSprite.hpBar = this.add.graphics().setDepth(initialMDepth + 1);
 mSprite._targetX = m.x;
 mSprite._targetY = m.y;
 const monsterLevel = m.level || 1;
 const displayName = m.isBoss ? `👑 Nv. ${monsterLevel} · ${m.name}` : `Nv. ${monsterLevel} · ${m.name}`;
 mSprite.nameTag = this.add.text(m.x, m.y - mSprite.displayHeight - 14, displayName, {
 fontFamily: '"Cinzel", "MedievalSharp", Georgia, serif',
 fontSize: m.isBoss ? "12px" : "10px",
 fontStyle: "bold",
 color: m.isBoss ? "#f6e05e" : "#fc8181",
 stroke: "#000000",
 strokeThickness: 3,
 resolution: 3
 }).setOrigin(0.5).setDepth(initialMDepth + 1);
 mSprite.setInteractive({ useHandCursor: true });
 mSprite.instanceId = m.instanceId;
 mSprite.monsterCode = m.templateId || m.code || m.name?.toLowerCase();
 mSprite.on("pointerdown", (pointer, localX, localY, event) => {
 event?.stopPropagation?.();
 pointer?.event?.stopPropagation?.();
 this._entityClickHandledAt = performance.now();
 this.handleWorldClick(mSprite.x, mSprite.y - (mSprite.displayHeight * 0.4), pointer?.x || 0, pointer?.y || 0);
 });
 this.monsters.set(m.instanceId, mSprite);
 }
 if (m.state === "DEAD") {
 this.handleMonsterDeath(m.instanceId, mSprite);
 } else {
 if (mSprite.isDying) continue;
 const mTexKey = mSprite.texture?.key || m.sprite;
 mSprite.setVisible(this.isSlicedSpriteReady(mTexKey));
 if (!mSprite.input || !mSprite.input.enabled) {
 mSprite.setInteractive({ useHandCursor: true });
 }
 if (mSprite._appliedMonsterScaleKey !== mTexKey || mSprite.displayHeight > 120.5) {
 this.applyMonsterScale(mSprite, m);
 const shadowW = Math.round(Math.max(24, mSprite.displayWidth * 0.45));
 const shadowH = Math.round(Math.max(8, shadowW * 0.32));
 if (mSprite.shadow) {
 mSprite.shadow.setSize(shadowW, shadowH);
 }
 if (mSprite.nameTag) {
 mSprite.nameTag.setY(m.y - mSprite.displayHeight - (mSprite._isBoss ? 24 : 14));
 }
 }
 if (mSprite.shadow) {
 mSprite.shadow.setVisible(true);
 mSprite.shadow.setPosition(mSprite.x, mSprite.y + 1);
 }
 mSprite.hpBar.setVisible(true);
 mSprite.nameTag.setVisible(true);
 const monsterLevel = m.level || 1;
 const displayName = m.isBoss ? `👑 Nv. ${monsterLevel} · ${m.name}` : `Nv. ${monsterLevel} · ${m.name}`;
 if (mSprite.nameTag && mSprite.nameTag.text !== displayName) {
 mSprite.nameTag.setText(displayName);
 }
 const targetAlpha = m.isInvisible ? 0.22 : 1;
 mSprite.alpha = targetAlpha;
 if (mSprite.nameTag) mSprite.nameTag.alpha = targetAlpha;
 if (mSprite.hpBar) mSprite.hpBar.alpha = targetAlpha;
 const distToTarget = Math.hypot(mSprite.x - m.x, mSprite.y - m.y);
 if (m.teleported || distToTarget > 180) {
 mSprite.x = m.x;
 mSprite.y = m.y;
 mSprite._targetX = m.x;
 mSprite._targetY = m.y;
 if (m.teleported) {
 this.showFloatingText(m.x, m.y - 20, "TELEPORTE!", "#bd93f9", false);
 mSprite.setTint(0xbd93f9);
 this.time.delayedCall(220, () => mSprite.clearTint());
 }
 } else {
 mSprite._targetX = m.x;
 mSprite._targetY = m.y;
 }
 mSprite._hp = m.hp;
 mSprite._specialTimer = m.specialTimer || null;
 mSprite._maxHp = m.maxHp;
 mSprite._isBoss = !!m.isBoss;
 const mDepth = 100 + Math.floor(mSprite.y);
 mSprite.setDepth(mDepth);
 if (mSprite.shadow) {
 mSprite.shadow.setPosition(mSprite.x, mSprite.y);
 mSprite.shadow.setDepth(mDepth - 1);
 }
 const distToLocal = this.localPlayerSprite
 ? Math.hypot(mSprite.x - this.localPlayerSprite.x, mSprite.y - this.localPlayerSprite.y)
 : 0;
 const showOverhead = Boolean(
 mSprite._isBoss ||
 mSprite._isHovered ||
 m.id === this.selectedTargetId ||
 m.id === this.combatTargetId ||
 distToLocal <= 220
 );
 if (mSprite.nameTag) {
 mSprite.nameTag.setVisible(showOverhead);
 mSprite.nameTag.x = mSprite.x;
 mSprite.nameTag.y = mSprite.y - mSprite.displayHeight - (mSprite._isBoss ? 24 : 14);
 mSprite.nameTag.setDepth(mDepth + 1);
 }
 if (showOverhead) {
 this.drawMonsterHpBar(mSprite, m.hp, m.maxHp, mSprite._isBoss, mDepth);
 } else if (mSprite.hpBar) {
 mSprite.hpBar.clear();
 }
 const sKey = mSprite.texture?.key || m.sprite || "endriuga";
 const cleanMKey = String(sKey).replace(/^hero_/, "").toLowerCase();
 this.ensureHeroAnimations(sKey);
 if (cleanMKey === "necroso" && m.maxHp > 0 && (m.hp / m.maxHp) <= 0.20 && this.anims.exists("necroso_critical")) {
 mSprite.anims.play("necroso_critical", true);
 } else if (cleanMKey === "liche" && mSprite._inLicheTeleport) {
 } else if (cleanMKey === "liche" && mSprite._prevLicheX !== undefined && Math.hypot(m.x - mSprite._prevLicheX, m.y - mSprite._prevLicheY) > 75 && this.anims.exists("liche_teleport")) {
 mSprite._inLicheTeleport = true;
 mSprite.setAlpha(0.75);
 mSprite.anims.play("liche_teleport", true);
 mSprite.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
 if (mSprite && mSprite.active) {
 mSprite._inLicheTeleport = false;
 mSprite.setAlpha(1);
 }
 });
 } else if (m.isMoving) {
 mSprite._lastMoveTime = Date.now();
 const mFacing = m.facing || 'down';
 const animCandidates = [
 `${sKey}_walk_${mFacing}`,
 `hero_${cleanMKey}_walk_${mFacing}`,
 `${cleanMKey}_walk_${mFacing}`
 ];
 const foundAnim = animCandidates.find(k => this.anims.exists(k));
 if (foundAnim) {
 mSprite.anims.play(foundAnim, true);
 }
 } else {
 const timeSinceMove = Date.now() - (mSprite._lastMoveTime || 0);
 if (timeSinceMove > 150) {
 if (mSprite.anims.isPlaying) {
 mSprite.anims.stop();
 }
 const neutralFrame = this.getNeutralFrame(sKey, m.facing || 'down');
 mSprite.setFrame(neutralFrame);
 }
 }
 if (cleanMKey === "liche") {
 mSprite._prevLicheX = m.x;
 mSprite._prevLicheY = m.y;
 }
 }
 }
 }

// FILE: public/js/scenes/GameScene.js (L1089-L1113)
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

// FILE: src/game/MapManager.js (L13-L179)
 async loadAllMaps() {
 try {
 const res = await db.execute("SELECT * FROM maps");
 const nextMaps = new Map();
 for (const row of res.rows) {
 try {
 let parsed = null;
 try {
 parsed = row.published_data ? JSON.parse(row.published_data) : { spawns: [], events: [], collisions: [], safeZones: [] };
 } catch {
 parsed = { spawns: [], events: [], collisions: [], safeZones: [] };
 }
 const mapScale = Number(row.map_scale) || 1.0;
 let baseW = row.width > 200 ? row.width : (row.width * 32 || 1024);
 let baseH = row.height > 200 ? row.height : (row.height * 32 || 768);
 let wPx = Math.round(baseW * mapScale);
 let hPx = Math.round(baseH * mapScale);
 let nativeSpawnX = null;
 let nativeSpawnY = null;
 const jsonSpawn = parsed?.playerSpawn || parsed?.spawn || null;
 if (jsonSpawn) {
 if (Number.isFinite(Number(jsonSpawn.x))) {
 nativeSpawnX = Number(jsonSpawn.x);
 } else if (Number.isFinite(Number(jsonSpawn.tileX))) {
 nativeSpawnX = Number(jsonSpawn.tileX) * 32 + 16;
 }
 if (Number.isFinite(Number(jsonSpawn.y))) {
 nativeSpawnY = Number(jsonSpawn.y);
 } else if (Number.isFinite(Number(jsonSpawn.tileY))) {
 nativeSpawnY = Number(jsonSpawn.tileY) * 32 + 16;
 }
 }
 if (!Number.isFinite(nativeSpawnX) || nativeSpawnX < 16 || nativeSpawnX >= baseW) {
 nativeSpawnX = (row.spawn_x && row.spawn_x >= 16 && row.spawn_x < baseW) ? Number(row.spawn_x) : Math.floor(baseW / 2);
 }
 if (!Number.isFinite(nativeSpawnY) || nativeSpawnY < 16 || nativeSpawnY >= baseH) {
 nativeSpawnY = (row.spawn_y && row.spawn_y >= 16 && row.spawn_y < baseH) ? Number(row.spawn_y) : Math.floor(baseH / 2);
 }
 let sX = Math.round(nativeSpawnX * mapScale);
 let sY = Math.round(nativeSpawnY * mapScale);
 if (!sX || !sY || sX >= wPx || sY >= hPx || sX < 16 || sY < 16) {
 sX = Math.floor(wPx / 2);
 sY = Math.floor(hPx / 2);
 }
 const rawBg = String(parsed?.bgImage || parsed?.backgroundImage || `/assets/maps/${row.id}.png`);
 const baseImageUrl = rawBg.split("?")[0];
 const imageVersion = Number(parsed?.image_version) || Number(rawBg.includes("?v=") ? rawBg.split("?v=")[1] : 0) || Number(row.version) || 1;
 const versionedBg = `${baseImageUrl}?v=${imageVersion}`;
 if (parsed && typeof parsed === "object") {
 parsed.bgm = row.bgm_url || parsed.bgm || "";
 parsed.map_scale = mapScale;
 parsed.nativeWidth = baseW;
 parsed.nativeHeight = baseH;
 parsed.bgImage = versionedBg;
 parsed.backgroundImage = versionedBg;
 parsed.image_version = imageVersion;
 const canonicalSpawn = {
 x: Math.round(nativeSpawnX),
 y: Math.round(nativeSpawnY),
 tileX: Math.floor(nativeSpawnX / 32),
 tileY: Math.floor(nativeSpawnY / 32)
 };
 parsed.playerSpawn = canonicalSpawn;
 parsed.spawn = canonicalSpawn;
 }
 const rawSafeZones = Array.isArray(parsed?.safeZones) ? parsed.safeZones : [];
 const scaledSafeZones = rawSafeZones
 .filter((z) => z && Number.isFinite(Number(z.x)) && Number.isFinite(Number(z.y)) && Number(z.width) > 0 && Number(z.height) > 0)
 .map((z, idx) => ({
 id: z.id || `sz_${idx}`,
 name: z.name || "Zona Segura",
 x: Number(z.x) * mapScale,
 y: Number(z.y) * mapScale,
 width: Number(z.width) * mapScale,
 height: Number(z.height) * mapScale
 }));
 const mapBoxes = parsed?.collisions || [];
 const layerColl = parsed?.layers?.collision || parsed?.collision || [];
 const tileW = Math.ceil(wPx / 32);
 const tileH = Math.ceil(hPx / 32);
 const grid = new Array(tileW * tileH).fill(0);
 if (Array.isArray(layerColl) && layerColl.length > 0) {
 const srcTileW = (parsed?.width && parsed.width < 200) ? parsed.width : Math.ceil(baseW / 32);
 const srcTileH = (parsed?.height && parsed.height < 200) ? parsed.height : Math.ceil(baseH / 32);
 for (let ty = 0; ty < tileH; ty++) {
 for (let tx = 0; tx < tileW; tx++) {
 const srcX = Math.min(srcTileW - 1, Math.floor(tx / mapScale));
 const srcY = Math.min(srcTileH - 1, Math.floor(ty / mapScale));
 if (layerColl[srcY * srcTileW + srcX] === 1) {
 grid[ty * tileW + tx] = 1;
 }
 }
 }
 }
 if (Array.isArray(mapBoxes) && mapBoxes.length > 0) {
 for (const box of mapBoxes) {
 const bw = (box.w !== undefined ? box.w : (box.width !== undefined ? box.width : 32)) * mapScale;
 const bh = (box.h !== undefined ? box.h : (box.height !== undefined ? box.height : 32)) * mapScale;
 const bx = box.x * mapScale;
 const by = box.y * mapScale;
 const minTx = Math.max(0, Math.floor(bx / 32));
 const maxTx = Math.min(tileW - 1, Math.floor((bx + bw) / 32));
 const minTy = Math.max(0, Math.floor(by / 32));
 const maxTy = Math.min(tileH - 1, Math.floor((by + bh) / 32));
 for (let ty = minTy; ty <= maxTy; ty++) {
 for (let tx = minTx; tx <= maxTx; tx++) {
 grid[ty * tileW + tx] = 1;
 }
 }
 }
 }
 nextMaps.set(row.id, {
 id: row.id,
 name: row.name,
 width: wPx,
 height: hPx,
 nativeWidth: baseW,
 nativeHeight: baseH,
 mapScale: mapScale,
 map_scale: mapScale,
 spawnX: sX,
 spawnY: sY,
 nativeSpawnX,
 nativeSpawnY,
 imageUrl: baseImageUrl,
 imageVersion,
 ambientTheme: row.ambient_theme || "forest",
 bgmUrl: row.bgm_url || parsed?.bgm || null,
 version: row.version || 1,
 isTestOnly: !!row.is_test_only,
 isDefaultSpawn: !!row.is_default_spawn,
 collisionGrid: grid,
 collisionGridWidth: tileW,
 collisionGridHeight: tileH,
 safeZones: scaledSafeZones,
 data: parsed
 });
 } catch (mapErr) {
 console.error(`[MapManager] Erro ao processar mapa '${row?.id}':`, mapErr.message);
 }
 }
 this.maps = nextMaps;
 console.log(`[MapManager] ${this.maps.size} mapas carregados do banco Turso.`);
 this.populateMonstersFromMaps();
 await this.loadNpcsFromDB();
 } catch (err) {
 console.error("[MapManager] Erro ao carregar mapas:", err.message);
 }
 }

// FILE: src/game/MapManager.js (L221-L224)
 getMapStrict(mapId) {
 if (!mapId) return null;
 return this.maps.get(mapId) || null;
 }

// FILE: src/game/MapManager.js (L276-L333)
 populateMonstersFromMaps(onlyMapId = null) {
 for (const [mId, m] of this.engine.monsters.entries()) {
 if (onlyMapId && m.mapId !== onlyMapId) continue;
 if (m.isWorldBoss || m.isTemporarySummon || String(mId).startsWith("barao_duel_")) continue;
 this.engine.monsters.delete(mId);
 }
 let count = 1;
 const targetMaps = onlyMapId
 ? (this.maps.has(onlyMapId) ? [[onlyMapId, this.maps.get(onlyMapId)]] : [])
 : Array.from(this.maps.entries());
 for (const [mapId, mapInfo] of targetMaps) {
 if (!mapInfo.data || !Array.isArray(mapInfo.data.spawns) || mapInfo.data.spawns.length === 0) continue;
 const mapScale = mapInfo.mapScale || 1.0;
 for (const sp of mapInfo.data.spawns) {
 if (!sp || !sp.monsterId) continue;
 const template = gameData.monsters.get(sp.monsterId);
 if (!template) continue;
 const monCount = Math.max(1, Number(sp.count) || 1);
 const roamTiles = Math.max(0, Number(sp.roamRadius ?? sp.roam_radius ?? (sp.moveMode === "roam" ? (sp.radius ?? 0) : 0)) || 0);
 const moveMode = sp.moveMode || (roamTiles > 0 ? "roam" : "stationary");
 const roamRadiusPx = moveMode === "roam" ? Math.round(roamTiles * 32 * mapScale) : 0;
 const spawnBehavior = sp.behavior || null;
 const rawBaseX = Number.isFinite(Number(sp.tileX)) ? (Number(sp.tileX) * 32 + 16) : (Number(sp.x) > 100 ? Number(sp.x) : (Number(sp.x || 0) * 32 + 16));
 const rawBaseY = Number.isFinite(Number(sp.tileY)) ? (Number(sp.tileY) * 32 + 16) : (Number(sp.y) > 100 ? Number(sp.y) : (Number(sp.y || 0) * 32 + 16));
 const baseX = Math.round(rawBaseX * mapScale);
 const baseY = Math.round(rawBaseY * mapScale);
 for (let i = 0; i < monCount; i++) {
 const monId = `mon_${mapId}_${count++}`;
 let rawX = baseX;
 let rawY = baseY;
 if (monCount > 1 && i > 0) {
 const angle = (i / monCount) * Math.PI * 2;
 const spread = Math.max(24, Math.min(roamRadiusPx || 36, 48));
 rawX = Math.round(baseX + Math.cos(angle) * spread);
 rawY = Math.round(baseY + Math.sin(angle) * spread);
 }
 const freePos = this.findNearestWalkable(mapId, rawX, rawY, 12, { avoidSafeZone: true });
 const monster = new Monster(monId, sp.monsterId, freePos.x, freePos.y, mapId, template, this, {
 moveMode,
 roamRadiusPx,
 behavior: spawnBehavior
 });
 this.engine.monsters.set(monId, monster);
 }
 }
 }
 if (this.engine?.socketAoiState) {
 this.engine.socketAoiState.clear();
 }
 console.log(`[MapManager] ${this.engine.monsters.size} instâncias de monstros ativas nos mapas${onlyMapId ? ` (mapa ${onlyMapId})` : ""}.`);
 }

// FILE: src/game/MapManager.js (L365-L392)
 findNearestWalkableTile(mapId, x, y, maxRadiusPx = 512) {
 const map = this.getMap(mapId);
 if (!map || !map.collisionGrid) {
 return { x: Math.round(x), y: Math.round(y) };
 }
 const clampedX = Math.max(24, Math.min(map.width - 24, Number(x) || map.spawnX || 400));
 const clampedY = Math.max(24, Math.min(map.height - 24, Number(y) || map.spawnY || 400));
 const isSafeWithMargin = (px, py) => {
 if (this.isBlocked(mapId, px, py)) return false;
 const m = 14;
 return !this.isBlocked(mapId, px - m, py) && !this.isBlocked(mapId, px + m, py)
 && !this.isBlocked(mapId, px, py - m) && !this.isBlocked(mapId, px, py + m);
 };
 if (isSafeWithMargin(clampedX, clampedY)) {
 return { x: Math.round(clampedX), y: Math.round(clampedY) };
 }
 for (let r = 16; r <= maxRadiusPx; r += 16) {
 const steps = Math.max(8, Math.round((2 * Math.PI * r) / 16));
 for (let i = 0; i < steps; i++) {
 const ang = (i / steps) * Math.PI * 2;
 const nx = Math.round(clampedX + Math.cos(ang) * r);
 const ny = Math.round(clampedY + Math.sin(ang) * r);
 if (nx < 24 || nx > map.width - 24 || ny < 24 || ny > map.height - 24) continue;
 if (isSafeWithMargin(nx, ny)) return { x: nx, y: ny };
 }
 }
 return this.findNearestWalkable(mapId, clampedX, clampedY, 24);
 }

// FILE: src/game/MapManager.js (L354-L363)
 isInSafeZone(mapId, worldX, worldY) {
 const map = this.getMap(mapId);
 if (!map || !Array.isArray(map.safeZones) || map.safeZones.length === 0) return false;
 for (const z of map.safeZones) {
 if (worldX >= z.x && worldX <= z.x + z.width && worldY >= z.y && worldY <= z.y + z.height) {
 return true;
 }
 }
 return false;
 }

// FILE: src/game/MapManager.js (L448-L514)
 async loadNpcsFromDB() {
 try {
 const nextNpcs = new Map();
 const res = await db.execute("SELECT * FROM npcs WHERE is_active = 1");
 const npcDefs = new Map();
 for (const row of res.rows) {
 let shopItems = [];
 let dialogueData = {};
 try { shopItems = JSON.parse(row.shop_items || "[]"); } catch {}
 try { dialogueData = JSON.parse(row.dialogue_data || "{}"); } catch {}
 npcDefs.set(row.id, { ...row, shopItems, dialogueData });
 }
 for (const [mapId, mapInfo] of this.maps.entries()) {
 if (!Array.isArray(mapInfo.data?.spawns)) continue;
 const mapScale = mapInfo.mapScale || 1.0;
 let npcSeq = 1;
 for (const sp of mapInfo.data.spawns) {
 if (sp.type === "npc" || sp.npcId) {
 const defId = sp.npcId || sp.id;
 const def = npcDefs.get(defId) || null;
 const spawnId = sp.id || defId || `npc_${npcSeq++}`;
 const entityKey = `${mapId}:${spawnId}`;
 const rawSx = Number.isFinite(Number(sp.tileX)) ? (Number(sp.tileX) * 32 + 16) : (Number(sp.x) > 100 ? Number(sp.x) : (Number(sp.x || 15) * 32 + 16));
 const rawSy = Number.isFinite(Number(sp.tileY)) ? (Number(sp.tileY) * 32 + 16) : (Number(sp.y) > 100 ? Number(sp.y) : (Number(sp.y || 15) * 32 + 16));
 const sx = Math.round(rawSx * mapScale);
 const sy = Math.round(rawSy * mapScale);
 nextNpcs.set(entityKey, {
 id: entityKey,
 npcId: def ? def.id : defId,
 name: def?.name || sp.name || "NPC",
 title: def?.title || sp.title || "",
 sprite: def?.sprite || sp.sprite || "gaunter",
 avatarUrl: def?.avatar_url || null,
 scale: Number(sp.scale ?? def?.scale ?? 0.24) || 0.24,
 facing: sp.facing || def?.facing || "down",
 mapId: mapId,
 x: sx,
 y: sy,
 baseX: sx,
 baseY: sy,
 targetX: sx,
 targetY: sy,
 behavior: def?.behavior || sp.behavior || "fixed",
 roleType: def?.role_type || sp.role_type || "dialogue",
 interactionRadius: Number(def?.interaction_radius) || 60,
 hasCollision: def ? !!def.has_collision : true,
 wanderRadius: (sp.radius ? sp.radius * 32 : 96) * mapScale,
 moveSpeed: 35,
 nextMoveTime: Date.now() + 1500 + Math.random() * 3000,
 isMoving: false,
 shopItems: def?.shopItems || [],
 dialogueData: def?.dialogueData || {},
 questIds: def?.quest_ids || "[]"
 });
 }
 }
 }
 this.npcs = nextNpcs;
 console.log(`[MapManager] ${this.npcs.size} entidades de NPC ativas no motor autoritativo (colocação via JSON do mapa).`);
 } catch (err) {
 console.error("[MapManager] Erro ao carregar NPCs:", err.message);
 }
 }
```
```json
// FILE: public/sprites_padronizados/sprites_manifest.json (12 monstros)
{"canoleta":{"key":"canoleta","url":"/sprites_padronizados/canoleta.png","cols":4,"rows":4,"frameWidth":32,"frameHeight":48,"pattern":"4x4","scale":1,"category":"monster"},"endriuga":{"key":"endriuga","url":"/sprites_padronizados/endriuga.png","cols":4,"rows":4,"frameWidth":256,"frameHeight":256,"pattern":"4x4","scale":0.34,"filter":"linear","category":"monster"},"liche":{"key":"liche","url":"/sprites_padronizados/liche.png","cols":4,"rows":4,"frameWidth":256,"frameHeight":256,"pattern":"4x4","scale":0.54,"filter":"linear","category":"monster"},"test_ai_endriuga":{"key":"test_ai_endriuga","url":"/sprites_padronizados/test_ai_endriuga.png","cols":4,"rows":4,"frameWidth":32,"frameHeight":48,"pattern":"4x4","scale":1,"category":"monster"},"test_endriuga_proc":{"key":"test_endriuga_proc","url":"/sprites_padronizados/test_endriuga_proc.png","cols":4,"rows":4,"frameWidth":32,"frameHeight":48,"pattern":"4x4","scale":1,"category":"monster"},"enemyspritesheet2_p3":{"key":"enemyspritesheet2_p3","url":"/sprites_padronizados/enemyspritesheet2_p3.png","cols":3,"rows":4,"frameWidth":32,"frameHeight":32,"pattern":"3x4","scale":1,"category":"monster","totalW":96,"totalH":128,"updatedAt":"2026-11-21T05:02:17.967Z"},"m_canoleta":{"key":"m_canoleta","url":"/sprites_padronizados/m_canoleta.png","cols":4,"rows":4,"frameWidth":32,"frameHeight":48,"pattern":"4x4","scale":1,"category":"monster","totalW":128,"totalH":192,"updatedAt":"2026-11-21T07:13:19.845Z"},"m_enemyspritesheet2":{"key":"m_enemyspritesheet2","url":"/sprites_padronizados/m_enemyspritesheet2.png","cols":12,"rows":8,"frameWidth":32,"frameHeight":32,"pattern":"8chars_12x8","scale":1,"category":"monster","totalW":384,"totalH":256,"updatedAt":"2026-11-24T05:33:47.686Z"},"m_m_enemyspritesheet2":{"key":"m_m_enemyspritesheet2","url":"/sprites_padronizados/m_m_enemyspritesheet2.png","cols":12,"rows":8,"frameWidth":32,"frameHeight":32,"pattern":"8chars_12x8","scale":1,"category":"monster","totalW":384,"totalH":256,"updatedAt":"2026-11-24T05:33:59.100Z"},"m_rat_charset":{"key":"m_rat_charset","url":"/sprites_padronizados/m_rat_charset.png","cols":4,"rows":4,"frameWidth":71,"frameHeight":58,"pattern":"4x4","scale":1,"category":"monster","totalW":284,"totalH":232,"updatedAt":"2026-11-24T05:34:18.183Z"},"aparicao":{"key":"aparicao","url":"/sprites_padronizados/aparicao.png","cols":4,"rows":4,"frameWidth":256,"frameHeight":256,"pattern":"4x4","scale":0.31,"filter":"linear","category":"monster"},"bruxaquatica":{"key":"bruxaquatica","url":"/sprites_padronizados/bruxaquatica.png","cols":4,"rows":4,"frameWidth":256,"frameHeight":256,"pattern":"4x4","scale":0.31,"filter":"linear","category":"monster"}}
```
- `SELECT id, name, sprite_key, frame_w, frame_h, scale FROM monsters LIMIT 10;` => `[{"id":"aparicao","name":"Aparição","sprite_key":"aparicao","frame_w":256,"frame_h":256,"scale":0.31},{"id":"damadapeste","name":"Dama da Peste (Boss)","sprite_key":"damadapeste","frame_w":256,"frame_h":256,"scale":0.44},{"id":"afogador","name":"Afogador","sprite_key":"afogador","frame_w":256,"frame_h":256,"scale":0.27},{"id":"lobo","name":"Lobo Selvagem","sprite_key":"lobo","frame_w":256,"frame_h":256,"scale":0.25},{"id":"bruxaquatica","name":"Bruxa Aquática","sprite_key":"bruxaquatica","frame_w":256,"frame_h":256,"scale":0.31},{"id":"urso","name":"Urso","sprite_key":"urso","frame_w":256,"frame_h":256,"scale":0.42},{"id":"grifo","name":"Grifo (Boss)","sprite_key":"grifo","frame_w":256,"frame_h":256,"scale":0.58},{"id":"rato","name":"Rato","sprite_key":"rato","frame_w":32,"frame_h":32,"scale":0.72},{"id":"vaca","name":"Vaca","sprite_key":"vaca","frame_w":40,"frame_h":40,"scale":1.45},{"id":"porco","name":"Porco","sprite_key":"porco","frame_w":32,"frame_h":32,"scale":1.1}]`

## 3. Problema 10 — Atualização Atômica, Contagem Regressiva & Reconexão
```js
// FILE: src/server.js (L73-L105)
const io = new Server(server, {
 cors: {
 origin: true,
 methods: ["GET", "POST"],
 credentials: true
 },
 transports: ["websocket", "polling"],
 allowEIO3: true,
 perMessageDeflate: false,
 pingInterval: 15000,
 pingTimeout: 45000,
 maxHttpBufferSize: 1e5
});
const allowedCorsOrigins = new Set(
 String(process.env.CORS_ORIGINS || "")
 .split(",")
 .map((s) => s.trim())
 .filter(Boolean)
);
app.use(cors({
 origin: (origin, cb) => {
 if (!origin) return cb(null, true);
 if (allowedCorsOrigins.has(origin)) return cb(null, true);
 if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) return cb(null, true);
 return cb(new Error("Origem não permitida pelo CORS"), false);
 },
 credentials: true
}));
app.use(cookieParser());
const cspViolations = [];

// FILE: src/server.js (L185-L232)
app.get("/api/health", (_req, res) => {
 res.json({
 ok: true,
 status: "online",
 game: "The Witcher MMO 2D",
 version: "2.0.0",
 uptimeSec: Math.round(process.uptime()),
 players: gameEngine.players.size,
 monsters: gameEngine.monsters.size,
 maxPlayers: CONFIG.MAX_PLAYERS,
 storage: getStorageStatus().mode,
 autosaveWrites: PersistenceManager.metrics.totalWrites,
 timestamp: new Date().toISOString()
 });
});
const pngDimsCache = new Map();
function getPngDimensions(filePath) {
 if (pngDimsCache.has(filePath)) return pngDimsCache.get(filePath);
 try {
 const buf = Buffer.alloc(24);
 const fd = fs.openSync(filePath, "r");
 fs.readSync(fd, buf, 0, 24, 0);
 fs.closeSync(fd);
 if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4E && buf[3] === 0x47) {
 const dims = { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
 pngDimsCache.set(filePath, dims);
 return dims;
 }
 } catch (e) {}
 return null;
}
app.get("/api/sprites/manifest", (req, res) => {
 const manifestPath = path.join(rootDir, "public", "sprites_padronizados", "sprites_manifest.json");
 if (fs.existsSync(manifestPath)) {
 return res.sendFile(manifestPath);
 }
 res.json({});
});
app.get("/api/animations/manifest", async (req, res) => {
 try {
 const animDir = path.join(rootDir, "public", "assets", "animations");
 const rs = await db.execute("SELECT * FROM animations ORDER BY name ASC");

// FILE: src/server.js (L278-L340)
app.get("/api/status", (req, res) => {
 const mem = process.memoryUsage();
 res.json({
 ok: true,
 uptimeSec: Math.round(process.uptime()),
 onlinePlayers: gameEngine.players.size,
 monstersAlive: Array.from(gameEngine.monsters.values()).filter((m) => m.state !== "DEAD").length,
 tickRate: CONFIG.TICK_RATE,
 tickInterval: `${CONFIG.TICK_INTERVAL_MS}ms`,
 tickMs: gameEngine.getPerformanceStats(),
 entities: {
 players: gameEngine.players.size,
 monsters: gameEngine.monsters.size,
 npcs: gameEngine.mapManager.npcs.size,
 maps: gameEngine.mapManager.maps.size
 },
 memoryMb: {
 rss: Number((mem.rss / 1024 / 1024).toFixed(1)),
 heapUsed: Number((mem.heapUsed / 1024 / 1024).toFixed(1))
 }
 });
});
app.get("/api/game/bootstrap", async (req, res) => {
 try {
 const { gameData } = await import("./game/GameData.js");
 const LOCKED_STARTERS = new Set([
 "vlodimir", "cerys", "filippa", "priscilla", "shani", "syanna", "fringilla",
 "olgierd", "dijkstra", "dettlaff", "hjalmar", "letho", "morkvarg", "regis"
 ]);
 const allHeroes = Array.from(gameData.heroes.values());
 const heroes = allHeroes.filter((h) => !LOCKED_STARTERS.has(String(h.id || "").toLowerCase()));
 const skills = {};
 for (const h of heroes) {
 skills[h.id] = gameData.getSkillsForHero(h.id);
 }
 res.json({
 ok: true,
 heroes,
 skills,
 items: Array.from(gameData.items.values()),
 monsters: Array.from(gameData.monsters.values()),
 data: {
 settings: {
 move_speed_scale: gameData.getSetting("move_speed_scale", 0.62),
 loading_tips: gameData.getSetting("loading_tips", []),
 loading_background: gameData.getSetting("loading_background", "/assets/bg_loading.png"),
 login_background: gameData.getSetting("login_background", "/assets/bg_login.png"),
 motd: gameData.getSetting("motd", ""),
 quest_tracker: gameData.getSetting("quest_tracker", null)
 },
 heroes,
 skills,
 items: Array.from(gameData.items.values()),
 monsters: Array.from(gameData.monsters.values())
 }
 });
 } catch (err) {
 res.status(500).json({ ok: false, error: err.message });
 }
});

// FILE: src/server.js (L389-L515)
app.get("/api/maps/ready", async (req, res) => {
 try {
 const now = Date.now();
 if (!mapsReadyStaticCache || (now - mapsReadyCacheAt) >= MAPS_READY_CACHE_TTL_MS) {
 const result = await db.execute("SELECT id, name, width, height, ambient_theme, published_data, is_default_spawn, map_scale FROM maps");
 const monstersRes = await db.execute("SELECT id, code, name, level, respawn_sec, is_boss FROM monsters").catch(() => ({ rows: [] }));
 const lootRes = await db.execute(`
 SELECT lt.monster_id, lt.item_id, lt.drop_chance_percent, i.name AS item_name, i.rarity
 FROM loot_tables lt
 LEFT JOIN items i ON i.id = lt.item_id
 ORDER BY lt.drop_chance_percent DESC
 `).catch(() => ({ rows: [] }));
 const monsterByKey = new Map();
 for (const mon of monstersRes.rows) {
 monsterByKey.set(mon.id, mon);
 if (mon.code) monsterByKey.set(mon.code, mon);
 }
 const dropsByMonsterKey = new Map();
 for (const lr of lootRes.rows) {
 const mRec = monsterByKey.get(lr.monster_id);
 const keys = new Set([lr.monster_id]);
 if (mRec?.id) keys.add(mRec.id);
 if (mRec?.code) keys.add(mRec.code);
 const dropObj = {
 itemId: lr.item_id,
 name: lr.item_name || lr.item_id,
 chance: Math.round(Number(lr.drop_chance_percent || 0) * 10) / 10,
 rarity: lr.rarity || "common"
 };
 for (const k of keys) {
 if (!dropsByMonsterKey.has(k)) dropsByMonsterKey.set(k, []);
 const arr = dropsByMonsterKey.get(k);
 if (!arr.some((d) => d.itemId === dropObj.itemId)) arr.push(dropObj);
 }
 }
 const bossesRes = await db.execute("SELECT map_id, monster_id, interval_min FROM world_bosses WHERE enabled = 1").catch(() => ({ rows: [] }));
 mapsReadyStaticCache = { maps: result.rows, monsterByKey, dropsByMonsterKey, bosses: bossesRes.rows || [] };
 mapsReadyCacheAt = now;
 }
 const { maps: mapRows, monsterByKey, dropsByMonsterKey, bosses } = mapsReadyStaticCache;
 const seenIds = new Set();
 const seenNames = new Set();
 const uniqueMaps = [];
 for (const m of mapRows) {
 const normName = (m.name || "").toLowerCase().replace(/[^a-z0-9]/g, "");
 if (seenIds.has(m.id) || seenNames.has(normName)) continue;
 seenIds.add(m.id);
 seenNames.add(normName);
 let pData = {};
 try { pData = JSON.parse(m.published_data || "{}"); } catch (e) {}
 const rawSpawns = Array.isArray(pData.spawns) ? pData.spawns.filter((s) => s.monsterId) : [];
 const uniqueMonsterKeys = [...new Set(rawSpawns.map((s) => s.monsterId))];
 const uniqueMonsters = uniqueMonsterKeys.map((k) => monsterByKey.get(k)?.name || k);
 const liveInMap = [];
 for (const inst of gameEngine.monsters.values()) {
 if (inst.mapId === m.id && !inst.isTemporarySummon) liveInMap.push(inst);
 }
 const monsterDetails = uniqueMonsterKeys.map((k) => {
 const tpl = monsterByKey.get(k) || { id: k, code: k, name: k, level: 1, respawn_sec: 45, is_boss: 0 };
 const matching = liveInMap.filter((inst) => inst.templateId === k || inst.template?.code === k || inst.template?.id === tpl.id);
 const totalCount = matching.length || rawSpawns.filter((s) => s.monsterId === k).reduce((acc, s) => acc + Math.max(1, Number(s.count || 1)), 0);
 const aliveCount = matching.filter((inst) => inst.state !== "DEAD").length;
 let nextRespawnInSec = 0;
 const deadInsts = matching.filter((inst) => inst.state === "DEAD" && inst.respawnAt > now);
 if (deadInsts.length > 0) {
 const soonest = Math.min(...deadInsts.map((inst) => inst.respawnAt));
 nextRespawnInSec = Math.max(1, Math.ceil((soonest - now) / 1000));
 }
 const drops = dropsByMonsterKey.get(tpl.code) || dropsByMonsterKey.get(tpl.id) || dropsByMonsterKey.get(k) || [];
 return {
 code: tpl.code || k,
 name: tpl.name || k,
 level: Number(tpl.level || 1),
 isBoss: Boolean(tpl.is_boss),
 respawnSec: Number(tpl.respawn_sec || 45),
 aliveCount,
 totalCount,
 nextRespawnInSec,
 drops
 };
 }).sort((a, b) => (b.isBoss ? 1 : 0) - (a.isBoss ? 1 : 0) || a.level - b.level);
 const mapBoss = bosses.find((b) => b.map_id === m.id);
 uniqueMaps.push({
 id: m.id,
 name: m.name,
 width: m.width,
 height: m.height,
 ambient_theme: m.ambient_theme || "temeria_forest",
 is_default_spawn: m.is_default_spawn || 0,
 map_scale: Number(m.map_scale) || 1.0,
 bgImage: pData.bgImage || pData.backgroundImage || null,
 monsters: uniqueMonsters,
 monsterDetails,
 boss: mapBoss ? { name: monsterByKey.get(mapBoss.monster_id)?.name || mapBoss.monster_id, respawn_time: `${mapBoss.interval_min || 60}m` } : null
 });
 }
 res.json(uniqueMaps);
 } catch (err) {
 res.status(500).json({ ok: false, error: err.message });
 }
});
app.get("/api/maps/:id", async (req, res) => {
 try {
 const mapId = String(req.params.id || "").trim();
 const rs = await db.execute({
 sql: "SELECT id, name, width, height, spawn_x, spawn_y, map_scale, version, ambient_theme, bgm_url, published_data FROM maps WHERE id = ? LIMIT 1",
 args: [mapId]
 });
 if (rs.rows.length === 0) return res.status(404).json({ ok: false, error: "Mapa não encontrado." });
 res.json({ ok: true, data: rs.rows[0] });
 } catch (err) {
 res.status(500).json({ ok: false, error: err.message });
 }
});
