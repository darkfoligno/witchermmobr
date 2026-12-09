# Diagnóstico Cirúrgico dos 5 Bugs de Gameplay

## 1. Bug 1 — Sprite do Personagem Bugando / "Do Avesso" ao Morrer
### GameScene.js — player_died & player_respawned
```js
onSock("player_died", (data) => {
 this.mobileMove = { normX: 0, normY: 0 };
 this.autoWalkTarget = null;
 this.followTargetId = null;
 this.isLocalMoving = false;
 this.isDead = true;
 if (this.localPlayerSprite) {
 this.localPlayerSprite.anims.stop();
 this.localPlayerSprite.setVisible(false);
 }
 if (this.localPlayerShadow) this.localPlayerShadow.setVisible(false);
 if (this.localNameTag) this.localNameTag.setVisible(false);
 window.dispatchEvent(new CustomEvent("local_player_died", { detail: data }));
 }

onSock("player_respawned", (data) => {
 this.isDead = false;
 const rx = Number(data.x ?? this.localPlayerSprite?.x ?? 464);
 const ry = Number(data.y ?? this.localPlayerSprite?.y ?? 144);
 if (this.localPlayer) {
 this.localPlayer.x = rx;
 this.localPlayer.y = ry;
 this.localPlayer.isDead = false;
 }
 const cachedSelf = this._worldPlayersCache?.get(this.localPlayer?.id || data.id);
 if (cachedSelf) {
 cachedSelf.isDead = false;
 cachedSelf.x = rx;
 cachedSelf.y = ry;
 }
 if (this.localPlayerSprite) {
 this.localPlayerSprite.clearTint();
 this.localPlayerSprite.setAlpha(1);
 this.localPlayerSprite.setVisible(true);
 this.localPlayerSprite.anims.stop();
 const sprKey = this.localPlayerSprite.texture?.key || this.localPlayer?.heroId || "geralt";
 this.localPlayerSprite.setFrame(this.getNeutralFrame(sprKey, "down"));
 this.localPlayerSprite.x = rx;
 this.localPlayerSprite.y = ry;
 this.localPlayerSprite.setDepth(100 + Math.floor(ry));
 if (this.localPlayerShadow) {
 this.localPlayerShadow.setPosition(rx, ry);
 this.localPlayerShadow.setDepth(99 + Math.floor(ry));
 this.localPlayerShadow.setVisible(true);
 }
 if (this.localNameTag) {
 this.localNameTag.setPosition(rx, ry - (this.localPlayerSprite.displayHeight || 48) - 6);
 this.localNameTag.setDepth(101 + Math.floor(ry));
 this.localNameTag.setVisible(true);
 }
 this.cameras?.main?.centerOn?.(rx, ry);
 this.showRespawnProtectionEffect(this.localPlayerSprite, data.protectionSeconds || 2);
 }
 window.dispatchEvent(new CustomEvent("local_player_respawned", { detail: data }));
 }

onSock("player_respawned_world", (data) => {
 const rx = Number(data.x ?? 464);
 const ry = Number(data.y ?? 144);
 const cached = this._worldPlayersCache?.get(data.playerId);
 if (cached) {
 cached.isDead = false;
 cached.x = rx;
 cached.y = ry;
 }
 const other = this.otherPlayers.get(data.playerId);
 if (other) {
 other.clearTint?.();
 other.setAlpha?.(1);
 other.setVisible?.(true);
 other.anims?.stop?.();
 const sprKey = other.texture?.key || other.heroKey || "geralt";
 other.setFrame?.(this.getNeutralFrame(sprKey, "down"));
 other.x = rx;
 other.y = ry;
 other._targetX = rx;
 other._targetY = ry;
 other.setDepth?.(100 + Math.floor(ry));
 if (other.shadow) {
 other.shadow.setPosition(rx, ry);
 other.shadow.setDepth(99 + Math.floor(ry));
 other.shadow.setVisible(true);
 }
 if (other.nameTag) {
 other.nameTag.setPosition(rx, ry - (other.displayHeight || 48) - 6);
 other.nameTag.setDepth(101 + Math.floor(ry));
 other.nameTag.setVisible(true);
 }
 this.showRespawnProtectionEffect(other, 2);
 }
 }
```
### GameScene.js — setRotation / angle / setFlipX / setFlipY em sprites de jogadores
```js
// L5362-L5363
onComplete: () => { this.localPlayerSprite.angle = 0; }
 });
---
// L5859-L5860
this.localPlayerSprite.angle = 0;
 this.localPlayerSprite._inBasicLunge = false;
```
### GameEngine.js — handlePlayerDeath & socketHandlers.js — respawn
```js
if (cRes.isDead) this.handlePlayerDeath(nearestAlly, `${p.name}

/* NOT FOUND: /safeOn\(["']player_respawn["']|socket\.on\(["']player_respawn["']|safeOn\(["']respawn["']/ */
```

## 2. Bug 2 — Conta `folao` / `Keira Metz` Nv. 11 no Mapa 3
- **Characters:** `[{"id":"char_usr_1796596950805_05db43_geralt","user_id":"usr_1796596950805_05db43","hero_id":"geralt","name":"folao","level":1,"experience":0,"current_hp":520,"max_hp":520,"current_energy":200,"max_energy":200,"map_id":"pomarbranco","pos_x":699,"pos_y":838,"gold":50},{"id":"char_usr_1796596950805_05db43_keira","user_id":"usr_1796596950805_05db43","hero_id":"keira","name":"Keira Metz","level":11,"experience":588,"current_hp":1079,"max_hp":1079,"current_energy":464,"max_energy":464,"map_id":"midcopse","pos_x":786,"pos_y":881,"gold":3231},{"id":"char_usr_1796596950805_05db43_yennefer","user_id":"usr_1796596950805_05db43","hero_id":"yennefer","name":"Yennefer de Vengerberg","level":1,"experience":0,"current_hp":460,"max_hp":460,"current_energy":265,"max_energy":265,"map_id":"encruzilhadadopomar","pos_x":288,"pos_y":122,"gold":50},{"id":"char_usr_1796596950805_05db43_zoltan","user_id":"usr_1796596950805_05db43","hero_id":"zoltan","name":"folao_ltan","level":1,"experience":0,"current_hp":450,"max_hp":450,"current_energy":185,"max_energy":185,"map_id":"pomarbranco","pos_x":371,"pos_y":264,"gold":50},{"id":"char_usr_1796596950805_05db43_eskel","user_id":"usr_1796596950805_05db43","hero_id":"eskel","name":"folao_skel","level":1,"experience":0,"current_hp":680,"max_hp":680,"current_energy":200,"max_energy":200,"map_id":"encruzilhadadopomar","pos_x":288,"pos_y":101,"gold":50},{"id":"char_usr_1796596950805_05db43_lambert","user_id":"usr_1796596950805_05db43","hero_id":"lambert","name":"folao_bert","level":1,"experience":0,"current_hp":475,"max_hp":475,"current_energy":195,"max_energy":195,"map_id":"encruzilhadadopomar","pos_x":288,"pos_y":101,"gold":50}]`
- **Equipados (15, +17 na mochila):** `[{"character_id":"char_usr_1796596950805_05db43_eskel","slot_index":0,"quantity":1,"equipped":1,"equipped_slot":"arma_primaria","durability":100,"upgrade_level":0,"item_id":"wpn_init_eskel","name":"Lâmina Pesada do Lobo","type":"weapon","equip_slot":"weapon","stat_bonus":"{\"attack\":8,\"defense\":5,\"hp\":20}"},{"character_id":"char_usr_1796596950805_05db43_geralt","slot_index":0,"quantity":1,"equipped":1,"equipped_slot":"arma_primaria","durability":94,"upgrade_level":0,"item_id":"wpn_init_geralt","name":"Espada de Aço do Lobo","type":"weapon","equip_slot":"weapon","stat_bonus":"{\"attack\":10,\"defense\":2}"},{"character_id":"char_usr_1796596950805_05db43_keira","slot_index":0,"quantity":1,"equipped":1,"equipped_slot":"arma_primaria","durability":99,"upgrade_level":0,"item_id":"wpn_init_keira","name":"Luva Arcana de Carreras","type":"weapon","equip_slot":"weapon","stat_bonus":"{\"atk\":0,\"magic_atk\":11,\"def\":0,\"magic_def\":3,\"hp\":0,\"energy\":0,\"res_debuff\":0,\"res_crit\":0}"},{"character_id":"char_usr_1796596950805_05db43_lambert","slot_index":0,"quantity":1,"equipped":1,"equipped_slot":"arma_primaria","durability":100,"upgrade_level":0,"item_id":"wpn_init_lambert","name":"Besta Ágil do Caçador","type":"weapon","equip_slot":"weapon","stat_bonus":"{\"attack\":10,\"speed\":3}"},{"character_id":"char_usr_1796596950805_05db43_yennefer","slot_index":0,"quantity":1,"equipped":1,"equipped_slot":"arma_primaria","durability":100,"upgrade_level":0,"item_id":"wpn_init_yennefer","name":"Foco Obsidiano de Vengerberg","type":"weapon","equip_slot":"weapon","stat_bonus":"{\"magic_atk\":12,\"energy\":10}"},{"character_id":"char_usr_1796596950805_05db43_zoltan","slot_index":0,"quantity":1,"equipped":1,"equipped_slot":"arma_primaria","durability":100,"upgrade_level":0,"item_id":"wpn_init_zoltan","name":"Machado de Batalha de Mahakam","type":"weapon","equip_slot":"weapon","stat_bonus":"{\"attack\":9,\"defense\":6,\"hp\":25}"},{"character_id":"char_usr_1796596950805_05db43_eskel","slot_index":1,"quantity":1,"equipped":1,"equipped_slot":"vestimenta","durability":100,"upgrade_level":0,"item_id":"arm_belhaven","name":"Armadura de Belhaven","type":"armor","equip_slot":"vestimenta","stat_bonus":"{\"defense\":18,\"hp\":110}"},{"character_id":"char_usr_1796596950805_05db43_geralt","slot_index":1,"quantity":1,"equipped":1,"equipped_slot":"vestimenta","durability":100,"upgrade_level":0,"item_id":"arm_belhaven","name":"Armadura de Belhaven","type":"armor","equip_slot":"vestimenta","stat_bonus":"{\"defense\":18,\"hp\":110}"},{"character_id":"char_usr_1796596950805_05db43_keira","slot_index":1,"quantity":1,"equipped":1,"equipped_slot":"none","durability":100,"upgrade_level":0,"item_id":"food_pao","name":"Pão","type":"consumable","equip_slot":"none","stat_bonus":"{}"},{"character_id":"char_usr_1796596950805_05db43_lambert","slot_index":1,"quantity":1,"equipped":1,"equipped_slot":"vestimenta","durability":100,"upgrade_level":0,"item_id":"arm_belhaven","name":"Armadura de Belhaven","type":"armor","equip_slot":"vestimenta","stat_bonus":"{\"defense\":18,\"hp\":110}"},{"character_id":"char_usr_1796596950805_05db43_yennefer","slot_index":1,"quantity":1,"equipped":1,"equipped_slot":"none","durability":100,"upgrade_level":0,"item_id":"food_pao","name":"Pão","type":"consumable","equip_slot":"none","stat_bonus":"{}"},{"character_id":"char_usr_1796596950805_05db43_zoltan","slot_index":1,"quantity":1,"equipped":1,"equipped_slot":"vestimenta","durability":100,"upgrade_level":0,"item_id":"arm_belhaven","name":"Armadura de Belhaven","type":"armor","equip_slot":"vestimenta","stat_bonus":"{\"defense\":18,\"hp\":110}"},{"character_id":"char_usr_1796596950805_05db43_geralt","slot_index":2,"quantity":1,"equipped":1,"equipped_slot":"none","durability":100,"upgrade_level":0,"item_id":"alch_trofeu_monstro","name":"Troféu de Monstro","type":"material","equip_slot":"none","stat_bonus":"{\"alchemy_bonus\":8}"},{"character_id":"char_usr_1796596950805_05db43_zoltan","slot_index":2,"quantity":1,"equipped":1,"equipped_slot":"acessorio_1","durability":100,"upgrade_level":0,"item_id":"amu_lebioda","name":"Amuleto de Lebioda","type":"accessory","equip_slot":"acessorio_1","stat_bonus":"{\"hp\":90,\"defense\":10,\"magic_def\":10}"},{"character_id":"char_usr_1796596950805_05db43_keira","slot_index":14,"quantity":2,"equipped":1,"equipped_slot":"vestimenta","durability":100,"upgrade_level":0,"item_id":"arm_belhaven","name":"Armadura de Belhaven","type":"armor","equip_slot":"vestimenta","stat_bonus":"{\"defense\":18,\"hp\":110}"}]`
- **Mapas (cols: `id,name,width,height,spawn_x,spawn_y,ambient_theme,draft_data,published_data,version,is_test_only,updated_at,is_default_spawn,bgm_url,map_scale`):** `[{"id":"byways","name":"Byways","scale":1.35,"spawns":["ekkimu","golem","gargula"]},{"id":"carvalhoancestral","name":"Carvalho Ancestral","scale":1.35,"spawns":["liche","sucubo","pantera"]},{"id":"drakkar","name":"Drakkar de Skellige","scale":1.35,"spawns":[]},{"id":"encruzilhadadopomar","name":"Encruzilhada do Pomar","scale":1,"spawns":["grifo","lobo","urso"]},{"id":"ilhatarrafa","name":"Ilha Tarrafa","scale":1.35,"spawns":["afogador","aparicao","rato","damadapeste"]},{"id":"kaermorhen","name":"Kaer Morhen","scale":1.35,"spawns":[]},{"id":"lindenvale","name":"Lindenvale","scale":1.35,"spawns":["bruxasepulcral","carnical_atroz","barroso"]},{"id":"midcopse","name":"Midcopse","scale":1.35,"spawns":["jenny_dos_bosques","barghest","aparicao"]},{"id":"minadoirmao","name":"Mina do Irmão Desaparecido","scale":1.35,"spawns":["harrisi","nekker","arachna","aracnaquintinosa"]},{"id":"pantanoretorcido","name":"Pântano Retorcido","scale":1.35,"spawns":["fiend","bruxaquatica","guerreiroendriuga","endriuga"]},{"id":"poleirodocorvo","name":"Poleiro do Corvo","scale":1.35,"spawns":["fetulho","aparicaonoturna","necroso"]},{"id":"pomarbranco","name":"Pomar Branco","scale":1.35,"spawns":[]},{"id":"ruinascarbonizadas","name":"Ruínas Carbonizadas","scale":1.35,"spawns":["cocatriz","harpia","carnical"]},{"id":"undvik","name":"Undvik — Campo de Gelo","scale":1.35,"spawns":["nithral"]}]`
- **Monstros Mapa 3/Keira (cols: `id,code,name,type,max_hp,attack_power,defense,move_speed,aggro_radius,attack_range,attack_cooldown_ms,exp_reward,sprite_key,behavior,frame_w,frame_h,scale,is_boss,icon_url,respawn_sec,level,skills,special_behaviors,magic_attack,magic_defense,crit_resistance,debuff_resistance`):** `[{"id":"lobo","name":"Lobo Selvagem","level":2,"max_hp":260,"attack_power":28,"magic_attack":8,"defense":8,"magic_defense":6,"attack_cooldown_ms":1200,"is_boss":0},{"id":"rato","name":"Rato","level":2,"max_hp":400,"attack_power":14,"magic_attack":6,"defense":4,"magic_defense":5,"attack_cooldown_ms":1300,"is_boss":0},{"id":"urso","name":"Urso","level":5,"max_hp":1107,"attack_power":74,"magic_attack":48,"defense":30,"magic_defense":28,"attack_cooldown_ms":1700,"is_boss":0},{"id":"afogador","name":"Afogador","level":6,"max_hp":1175,"attack_power":87,"magic_attack":57,"defense":31,"magic_defense":29,"attack_cooldown_ms":1400,"is_boss":0},{"id":"grifo","name":"Grifo (Boss)","level":7,"max_hp":6655,"attack_power":149,"magic_attack":127,"defense":46,"magic_defense":46,"attack_cooldown_ms":1500,"is_boss":1},{"id":"aparicao","name":"Aparição","level":9,"max_hp":706,"attack_power":129,"magic_attack":148,"defense":49,"magic_defense":57,"attack_cooldown_ms":1250,"is_boss":0},{"id":"damadapeste","name":"Dama da Peste (Boss)","level":13,"max_hp":12041,"attack_power":237,"magic_attack":273,"defense":68,"magic_defense":68,"attack_cooldown_ms":1550,"is_boss":1},{"id":"barghest","name":"Barghest","level":15,"max_hp":1149,"attack_power":179,"magic_attack":188,"defense":54,"magic_defense":59,"attack_cooldown_ms":1300,"is_boss":0},{"id":"jenny_dos_bosques","name":"Jenny dos Bosques (Boss)","level":20,"max_hp":19609,"attack_power":343,"magic_attack":394,"defense":95,"magic_defense":95,"attack_cooldown_ms":1450,"is_boss":1}]`

### rpgMakerCurves.js & Player.js
```js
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

this.recalculateStats();
 if (!Number.isFinite(this.hp) || this.hp <= 0) {
 this.hp = Math.max(1, Math.round(this.maxHp * 0.25));
 this.isDead = false;
 }

takeDamage(amount, isMagic = false, options = {}
```

## 3. Bug 3 — Limite de Máximo 3 Inimigos Atacando o Mesmo Jogador
### Monster.js — countMonstersTargetingPlayer, findTarget & update
```js
countMonstersTargetingPlayer(playerId, engMons = null) {
 const mons = engMons || this.gameEngine?.monsters;
 if (!mons || !playerId) return 0;
 let count = 0;
 for (const om of mons.values()) {
 if (om !== this && om.state !== "DEAD" && om.mapId === this.mapId && om.targetPlayerId === playerId) {
 count++;
 }
 }
 return count;
 }

/* NOT FOUND: /findTarget\(/ */

update(dt, playersMap, onMonsterAttack, spatialCtx = null) {
 const now = Date.now();

 if (this.state === "DEAD") {
 if (this.isWorldBoss) return;
 if (now >= this.respawnAt) {
 this.respawn();
 }
 return;
 }

 if (spatialCtx?.playerHash && this.state === "CHASE" && !this._scaledForEncounter) {
 this._baseMaxHp ??= this.maxHp;
 const enabled = gameData.getSetting("party_hp_scaling_enabled", false);
 if (enabled === true || enabled === "true") {
 const perPlayer = Number(gameData.getSetting("party_hp_scaling_per_player", 0.25)) || 0.25;
 const nearby = spatialCtx.playerHash.queryRadius(this.x, this.y, 420);
 const extraPlayers = Math.max(0, nearby.length - 1);
 if (extraPlayers > 0) {
 const mult = 1 + Math.min(2.0, extraPlayers * perPlayer);
 const baseMax = Number(this._baseMaxHp || this.template?.max_hp || this.maxHp);
 const newMax = Math.round(baseMax * mult);
 if (newMax > this.maxHp) {
 const ratio = this.hp / Math.max(1, this.maxHp);
 this.maxHp = newMax;
 this.hp = Math.round(newMax * ratio);
 }
 this._scaledForEncounter = true;
 }
 }
 }

 const dtSec = dt / 1000;

 if (this.specialBehaviors.regenPerSec && this.specialBehaviors.regenPerSec > 0 && this.hp < this.maxHp) {
 const antiHealMult = this.ccEffects.has("antiheal") ? 0.2 : 1.0;
 this.hp = Math.min(this.maxHp, this.hp + (this.specialBehaviors.regenPerSec * antiHealMult * dtSec));
 }

 if (this.forceFieldUntil && now < this.forceFieldUntil) {
 const antiHealMult = this.ccEffects.has("antiheal") ? 0.2 : 1.0;
 const regenPct = Number(this.forceFieldRegenPctPerSec || 1.8);
 this.hp = Math.min(this.maxHp, this.hp + ((this.maxHp * regenPct) / 100) * antiHealMult * dtSec);
 } else if (this.forceFieldUntil && now >= this.forceFieldUntil) {
 this.forceFieldUntil = 0;
 this.forceFieldBreakRemaining = 0;
 }

 const invisDur = this.specialBehaviors.invisibilityDurationMs || 0;
 const invisCd = this.specialBehaviors.invisibilityCooldownMs || 15000;
 if (this.intangibleUntil && now < this.intangibleUntil) {
 this.isInvisible = true;
 } else if (this.invisibleUntil && now < this.invisibleUntil) {
 this.isInvisible = true;
 } else {
 if (this.invisibleUntil && now >= this.invisibleUntil) {
 this.invisibleUntil = 0;
 }
 if (this.intangibleUntil && now >= this.intangibleUntil) {
 this.intangibleUntil = 0;
 this.healOnKillPct = 0;
 }
 if (invisDur > 0) {
 if (!this.lastInvisTime) this.lastInvisTime = now;
 const cycle = (now - this.lastInvisTime) % (invisDur + invisCd);
 this.isInvisible = cycle < invisDur;
 } else {
 this.isInvisible = false;
 }
 }

 for (const [effect, expiresAt] of this.ccEffects.entries()) {
 if (now >= expiresAt) {
 this.ccEffects.delete(effect);
 if (effect === "taunt") this.tauntedByPlayerId = null;
 }
 }
 for (const [dotKey, dotData] of this.dotEffects.entries()) {
 if (now >= dotData.expiresAt) {
 if ((dotData.accumMs || 0) >= 250 && this.state !== "DEAD") {
 const frac = Math.min(1, (dotData.accumMs || 0) / 1000);
 const resDmg = Math.max(1, Math.round(dotData.dps * frac));
 const dotRes = this.takeDamage(resDmg, dotData.attacker || null, dotKey === "burn", "dot", { isDot: true });
 if (spatialCtx?.onMonsterDotTick && dotRes.damageTaken > 0) {
 spatialCtx.onMonsterDotTick(this, dotRes.damageTaken, dotKey, dotRes.isDead, dotData.attacker || null);
 }
 if (dotRes.isDead) {
 this.dotEffects.delete(dotKey);
 return;
 }
 }
 this.dotEffects.delete(dotKey);
 } else {
 dotD
/* ... */
```
### GameEngine.js — tick() (monstros) & handleMonsterAttack
```js
armErr.message);
 }
 }

 const aggroCountByPlayer = new Map();
 for (const m of this.monsters.values()) {
 if (m.state !== "DEAD" && m.targetPlayerId) {
 aggroCountByPlayer.set(m.targetPlayerId, (aggroCountByPlayer.get(m.targetPlayerId) || 0) + 1);
 }
 }
 const onMonsterDotTick = (mon, dmg, dotKey, isDead, attacker) => {
 this.io?.to(mon.mapId).emit("combat_event", {
 type: "combat_hit",
 targetId: mon.instanceId,
 damage: dmg,
 isCrit: false,
 isDead,
 x: mon.x,
 y: mon.y,
 effect: dotKey
 });
 if (isDead && attacker) {
 this.handleMonsterDeath(mon, attacker).catch((err) => console.error("[DEATH ERR]", err));
 }
 };
 const spatialCtxByMap = new Map();
 for (const [mId, monster] of this.monsters.entries()) {
 try {
 if (!monster.gameEngine) monster.gameEngine = this;
 if (monster.isTemporarySummon && monster.summonExpiresAt > 0 && now >= monster.summonExpiresAt) {
 this.monsters.delete(mId);
 continue;
 }
 let spatialCtx = spatialCtxByMap.get(monster.mapId);
 if (!spatialCtx) {
 spatialCtx = {
 engine: this,
 aggroCountByPlayer,
 playerHash: this.playerHashByMap.get(monster.mapId) || null,
 monsterHash: this.monsterHashByMap.get(monster.mapId) || null,
 onMonsterDotTick
 };
 spatialCtxByMap.set(monster.mapId, spatialCtx);
 }
 monster.update(dt, this.players, (mon, targetPlayer, chosenSkill = null) => {
 this.handleMonsterAttack(mon, targetPlayer, chosenSkill);
 }, spatialCtx);
 } catch (err) {
 console.error(`[GameEngine] Erro no tick do monstro ${monster?.instanceId}:`, err.message);
 }
 }

 try {
 this.applySoftMonsterSeparation();
 } catch (err) {
 co

this.handleMonsterAttack(mon, targetPlayer, chosenSkill);
 }, spatialCtx);
 } catch (err) {
 console.error(`[GameEngine] Erro no tick do monstro ${monster?.instanceId}:`, err.message);
 }
```

## 4. Bug 4 — Habilidades Atingindo Inimigos Demais & `max_targets`
### CombatSystem.js
```js
handlePlayerSkillCast(player, slot, targetData = {}

const lineTargets = this.findMonstersInLineAll(player, impactX, impactY, effectiveRange, 52);
 if (lockedTarget && !lineTargets.includes(lockedTarget)) {
 const d = Math.hypot(lockedTarget.x - player.x, lockedTarget.y - player.y);
 if (d <= effectiveRange + 55) lineTargets.unshift(lockedTarget);
 }

const inLine = this.findMonstersInLine(player, impactX, impactY, effectiveRange);
 if (inLine.length > 0) return inLine;
 }
 const nearby = this.findMonstersInRange(player, effectiveRange);
 nearby.sort((a, b) => Math.hypot(a.x - player.x, a.y - player.y) - Math.hypot(b.x - player.x, b.y - player.y));
 return nearby.length > 0 ? [nearby[0]] : [];
 }

 movePlayerSafely(player, destX, destY, events) {
 if (!Number.isFinite(destX) || !Number.isFinite(destY)) return false;
 const dx = destX - player.x;
 const dy = destY - player.y;
 const dist = Math.hypot(dx, dy);
 if (!Number.isFinite(dist) || dist < 4) return false;

 let finalX = destX;
 let finalY = destY;
 const mm = this.engine?.mapManager;

 if (mm) {
 const curMap = mm.getMap(player.mapId);
 const maxW = (curMap && curMap.width && curMap.width > 200) ? curMap.width : ((curMap?.data?.width || 32) * 32);
 const maxH = (curMap && curMap.height && curMap.height > 200) ? curMap.height : ((curMap?.data?.height || 24) * 32);
 const clampX = (v) => Math.max(20, Math.min(maxW - 20, v));
 const clampY = (v) => Math.max(20, Math.min(maxH - 20, v));

 const steps = Math.min(64, Math.max(1, Math.ceil(dist / 8)));
 const stepX = dx / steps;
 const stepY = dy / steps;
 let curX = player.x;
 let curY = player.y;
 let moved = false;

 for (let i = 0; i < steps; i++) {
 const tryX = clampX(curX + stepX);
 const tryY = clampY(curY + stepY);
 if (!mm.isBlocked(player.mapId, tryX, tryY)) {
 curX = tryX;
 curY = tryY;
 moved = true;
 } else if (!mm.isBlocked(player.mapId, tryX, curY)) {
 curX = tryX;
 moved = true;
 } else if (!mm.isBlocked(player.mapId, curX, tryY)) {
 curY = tryY;
 moved = true;
 } else {
 break;
 }
 }

 if (!moved) return false;
 finalX = Math.round(curX);
 finalY = Math.round(curY);
 } else {
 finalX = Math.round(destX);
 finalY = Math.round(destY);
 }

 player.x = finalX;
 player.y = finalY;
 events.push({
 type: "teleport",
 playerId: player.id,
 x: finalX,
 y: finalY
 });
 return true;
 }

: this.findMonstersInRange(player, 105).slice(0, 1);
 let eskelDmg = 0;
 for (const mon of nearTargets) {
 eskelDmg += this.dealSkillDamageToMonster(player, mon, skill, stanceMods, events);
 }
```
- **`skills` cols:** `id,hero_id,slot,name,description,energy_cost,cooldown_ms,range,damage_multiplier,effect_type,duration_ms,icon,radius,target_mode,cast_anim,animation_id,buff_key,crit_bonus,icon_url,required_level,formula,state_id,damage_base,scaling_stat,effect_chance,aoe_radius,effect_duration_ms`
- **Area skills (25):** `[{"id":"cerys_3","hero_id":"cerys","slot":3,"name":"Brado do Clã an Craite","target_mode":"aoe_self","effect_type":"taunt","radius":140,"range":0},{"id":"cerys_4","hero_id":"cerys","slot":4,"name":"Parede de Escudos","target_mode":"aoe_self","effect_type":"shield","radius":140,"range":0},{"id":"cerys_5","hero_id":"cerys","slot":5,"name":"Investida de Ard Skellig","target_mode":"line","effect_type":"dash_stun","radius":0,"range":160},{"id":"cerys_8","hero_id":"cerys","slot":8,"name":"Fúria dos Mares do Norte","target_mode":"aoe_self","effect_type":"slow","radius":150,"range":0},{"id":"ciri_2","hero_id":"ciri","slot":2,"name":"Piscar (Blink)","target_mode":"line","effect_type":"blink","radius":0,"range":160},{"id":"ciri_5","hero_id":"ciri","slot":5,"name":"Ruptura de Lara Dorren","target_mode":"aoe_self","effect_type":"knockback","radius":110,"range":0},{"id":"ciri_7","hero_id":"ciri","slot":7,"name":"Grito da Fonte","target_mode":"aoe_self","effect_type":"stun","radius":130,"range":0},{"id":"ciri_8","hero_id":"ciri","slot":8,"name":"Senhora do Tempo e Espaço","target_mode":"area_target","effect_type":"multi_blink_crit","radius":130,"range":200},{"id":"dandelion_2","hero_id":"dandelion","slot":2,"name":"Trova do Lobo Branco","target_mode":"aoe_self","effect_type":"buff_atk_speed","radius":150,"range":0},{"id":"dandelion_4","hero_id":"dandelion","slot":4,"name":"Retirada Estratégica","target_mode":"line","effect_type":"retreat_slow","radius":0,"range":140},{"id":"dandelion_5","hero_id":"dandelion","slot":5,"name":"Crescendo do Camaleão","target_mode":"area_target","effect_type":"knockback","radius":110,"range":200},{"id":"dandelion_6","hero_id":"dandelion","slot":6,"name":"Canção da Taverna","target_mode":"aoe_self","effect_type":"heal_over_time","radius":150,"range":0},{"id":"dandelion_8","hero_id":"dandelion","slot":8,"name":"Balada Imortal","target_mode":"aoe_self","effect_type":"heal_and_aoe_damage","radius":180,"range":0},{"id":"dettlaff_2","hero_id":"dettlaff","slot":2,"name":"Passo de Névoa","target_mode":"line","effect_type":"dash","radius":0,"range":160},{"id":"dettlaff_3","hero_id":"dettlaff","slot":3,"name":"Nuvem de Morcegos","target_mode":"area_target","effect_type":"blind","radius":100,"range":200},{"id":"dettlaff_4","hero_id":"dettlaff","slot":4,"name":"Prisão de Sangue","target_mode":"area_target","effect_type":"root","radius":90,"range":200},{"id":"dettlaff_5","hero_id":"dettlaff","slot":5,"name":"Mergulho da Besta","target_mode":"aoe_self","effect_type":"knockback","radius":110,"range":0},{"id":"dettlaff_7","hero_id":"dettlaff","slot":7,"name":"Uivo de Beauclair","target_mode":"aoe_self","effect_type":"fear","radius":140,"range":0},{"id":"dettlaff_8","hero_id":"dettlaff","slot":8,"name":"Noite das Presas Longas","target_mode":"aoe_self","effect_type":"lifesteal_aoe","radius":160,"range":0},{"id":"dijkstra_3","hero_id":"dijkstra","slot":3,"name":"Pó Cegante de Novigrad","target_mode":"line","effect_type":"blind","radius":0,"range":120},{"id":"dijkstra_5","hero_id":"dijkstra","slot":5,"name":"Armadilha da Casa de Banhos","target_mode":"area_target","effect_type":"bleed","radius":100,"range":180},{"id":"dijkstra_8","hero_id":"dijkstra","slot":8,"name":"Xeque-Mate Redaniano","target_mode":"area_target","effect_type":"armor_shred","radius":130,"range":200},{"id":"eskel_2","hero_id":"eskel","slot":2,"name":"Sinal Igni: Fagulha","target_mode":"line","effect_type":"burn","radius":0,"range":140},{"id":"eskel_3","hero_id":"eskel","slot":3,"name":"Sinal Aard: Empurrão","target_mode":"line","effect_type":"knockback","radius":0,"range":140},{"id":"eskel_5","hero_id":"eskel","slot":5,"name":"Sinal Yrden: Armadilha","target_mode":"aoe_self","effect_type":"slow","radius":120,"range":0}]`

## 5. Bug 5 — Jenny dos Bosques (`midcopse`) & Todos os Bosses
### Monster.js — evaluateRules & executeActions
```js
this.evaluateRules("onTimer", { playersMap, dtSec, engine: spatialCtx?.engine || this.gameEngine }

this.executeActions([{ type: "pull" }
```
### GameEngine.js — clones / summons / phaseBars
```js
// L674-L677
if (monster.isTemporarySummon && monster.summonExpiresAt > 0 && now >= monster.summonExpiresAt) {
 this.monsters.delete(mId);
 continue;
 }
---
// L847-L850
const sb = monster.specialBehaviors || {};
 if (sb.magicHitStackAtkPct > 0 && monster.magicHitStacks > 0) {
 effectiveAtk = Math.round(effectiveAtk * (1 + (monster.magicHitStacks * sb.magicHitStackAtkPct) / 100));
 }
---
// L914-L918
if (monster.state !== "DEAD" && monster.specialBehaviors && monster.specialBehaviors.lifestealPercent > 0 && res.damageTaken > 0) {
 const healAmt = Math.round(res.damageTaken * (monster.specialBehaviors.lifestealPercent / 100));
 if (healAmt > 0) {
 monster.hp = Math.min(monster.maxHp, monster.hp + healAmt);
 }
---
// L1102-L1105
pet.isTemporarySummon = true;
 pet.summonExpiresAt = Date.now() + 360000;
 pet.moveSpeed = Math.max(Number(pet.moveSpeed || 100), Number(player.moveSpeed || 125));
 this.monsters.set(petId, pet);
---
// L1202-L1205
if (!monster || monster._deathHandled || monster._wrongClone || monster.isWrongClone) return;
 const nowDeath = Date.now();
 monster._deathHandled = true;
 monster.hp = 0;
---
// L1236-L1240
if (monster.specialBehaviors?.deathExplodeTargetHpPct > 0 && killerPlayer && !killerPlayer.isDead) {
 const pct = Number(monster.specialBehaviors.deathExplodeTargetHpPct) / 100;
 const expDmg = Math.max(1, Math.round(killerPlayer.hp * pct));
 const pRes = this.damagePlayer(killerPlayer, expDmg, { isMagic: true }, `${monster.template.name} (Explosão)`);
 this.io.to(monster.mapId).emit("combat_event", {
---
// L1252-L1255
if (monster.specialBehaviors?.assistNearbyOnDeath && killerPlayer && !killerPlayer.isDead) {
 for (const other of this.monsters.values()) {
 if (other === monster || other.state === "DEAD" || other.mapId !== monster.mapId) continue;
 if (other.templateId !== monster.templateId) continue;
---
// L1265-L1268
if (monster.isTemporarySummon) {
 this.monsters.delete(monster.instanceId);
 return;
 }
---
// L1270-L1274
if (monster.specialBehaviors && monster.specialBehaviors.explodeOnDeath) {
 const exp = monster.specialBehaviors.explodeOnDeath;
 const radius = exp.radius || 100;
 const dmg = exp.damage || 80;
 for (const p of this.players.values()) {
---
// L1625-L1628
} else if (!monster.isTemporarySummon && !String(monster.instanceId || "").startsWith("barao_duel_")) {
 if (!monster.respawnAt || monster.respawnAt <= nowDeath) {
 monster.respawnAt = nowDeath + Math.max(5, Number(monster.respawnSec || 20)) * 1000;
 }
---
// L1946-L1953
if (mon.critCheckWindowEnd > now && mon.specialBehaviors?.critCheckRegenBar) {
 const totalMs = (Number(mon.specialBehaviors.critCheckRegenBar.windowSec) || 30) * 1000;
 tmObj = { label: "CRÍTICO!", remainingMs: Math.ceil(Math.max(0, mon.critCheckWindowEnd - now) / 1000) * 1000, totalMs, type: "crit" };
 } else if (mon.specialBehaviors?.regenIfNotKilledSec > 0 && mon.combatStartTime > 0) {
 const totalMs = Number(mon.specialBehaviors.regenIfNotKilledSec) * 1000;
 tmObj = { label: "REGEN", remainingMs: Math.ceil(Math.max(0, totalMs - (now - mon.combatStartTime)) / 1000) * 1000, totalMs, type: "regen" };
 }
 }
---
// L2821-L2824
if (mon.mapId === mapId && !mon.isTemporarySummon && !mon.isBoss) {
 mapTemplates.add(mon.templateId);
 }
 }
---
// L2870-L2873
isTemporarySummon: true,
 summonExpiresAt: now + durationMs,
 gameEngine: this
 });
---
// L2905-L2908
if (!boss || boss.isTemporarySummon) return;

 let activeClones = 0;
 for (const m of this.monsters.values()) {
---
// L2912-L2915
const cfg = boss.specialBehaviors?.cloneMechanic || {};
 const splitHp = act.splitHp ?? cfg.splitHp ?? false;
 const wrongCloneHeals = act.wrongCloneHeals ?? cfg.wrongCloneHeals ?? false;
---
// L2923-L2928
isTemporarySummon: true,
 summonExpiresAt: now + ((Number(act.durationSec) || 25) * 1000),
 isWrongClone: Boolean(wrongCloneHeals),
 parentBossId: boss.instanceId,
 gameEngine: this
 });
```
- **Bosses / special_behaviors (33):** `[{"id":"lobo","name":"Lobo Selvagem","lvl":2,"boss":0,"hp":260,"sb":{"physDodgeChance":22,"lowHpDoubleCrit":true}},{"id":"rato","name":"Rato","lvl":2,"boss":0,"hp":400,"sb":{"rules":[{"trigger":"onAttack","chance":0.2,"actions":[{"type":"applyEffect","effect":"poison","durationMs":4000}]}]}},{"id":"afogador","name":"Afogador","lvl":6,"boss":0,"hp":1175,"sb":{"waterTerrainDmgMult":2,"rules":[{"trigger":"onAttack","chance":0.3,"actions":[{"type":"applyEffect","effect":"bleed","durationMs":4000}]}]}},{"id":"grifo","name":"Grifo (Boss)","lvl":7,"boss":1,"hp":6655,"sb":{"physDodgeChance":28}},{"id":"aparicao","name":"Aparição","lvl":9,"boss":0,"hp":706,"sb":{"physBlockChance":40,"rules":[{"trigger":"onTimer","intervalMs":5500,"actions":[{"type":"increase_cooldown","seconds":3}]}]}},{"id":"damadapeste","name":"Dama da Peste (Boss)","lvl":13,"boss":1,"hp":12041,"sb":{"physBlockChance":40,"rules":[{"trigger":"onTimer","intervalMs":11000,"actions":[{"type":"applyEffect","effect":"poison","durationMs":8000},{"type":"explode","radius":130,"damage":75}]}]}},{"id":"barghest","name":"Barghest","lvl":15,"boss":0,"hp":1149,"sb":{"physDodgeChance":26,"magicDmgReductionPct":20,"assistNearbyOnDeath":true,"rules":[{"trigger":"onTimer","intervalMs":5000,"actions":[{"type":"applyEffect","effect":"slow","durationMs":5000}]}]}},{"id":"harpia","name":"Harpia","lvl":17,"boss":0,"hp":1074,"sb":{"physDodgeChance":32,"ignoreDodge":true,"rules":[{"trigger":"onAttack","chance":0.4,"actions":[{"type":"applyEffect","effect":"bleed","durationMs":4000}]}]}},{"id":"carnical","name":"Carniçal","lvl":20,"boss":0,"hp":1538,"sb":{"lifestealPercent":25,"rules":[{"trigger":"onAttack","chance":0.35,"actions":[{"type":"applyEffect","effect":"bleed","durationMs":4000}]}]}},{"id":"jenny_dos_bosques","name":"Jenny dos Bosques (Boss)","lvl":20,"boss":1,"hp":19609,"sb":{"cloneMechanic":{"splitHp":true,"wrongCloneHeals":false},"rules":[{"trigger":"onAttack","chance":0.35,"actions":[{"type":"applyEffect","effect":"stun","durationMs":2000}]},{"trigger":"onTimer","intervalMs":22000,"actions":[{"type":"clone","splitHp":true,"durationSec":25}]},{"trigger":"onHpBelow","threshold":30,"once":true,"actions":[{"type":"shout","text":"Não pode tocar o que já morreu!"},{"type":"invisibility","durationMs":10000}]}]}},{"id":"barroso","name":"Barroso (Mucknixer)","lvl":25,"boss":0,"hp":1999,"sb":{"bleedBonusDmgPct":30,"rules":[{"trigger":"onAttack","chance":0.45,"actions":[{"type":"applyEffect","effect":"bleed","durationMs":4500}]}]}},{"id":"cocatriz","name":"Cocatriz (Boss)","lvl":28,"boss":1,"hp":29371,"sb":{"physDodgeChance":26,"rules":[{"trigger":"onTimer","intervalMs":10000,"actions":[{"type":"knockback"}]},{"trigger":"onAttack","chance":0.45,"actions":[{"type":"applyEffect","effect":"stun","durationMs":2000}]}]}},{"id":"carnical_atroz","name":"Carniçal Atroz","lvl":30,"boss":0,"hp":1881,"sb":{"reflectDamagePercent":30,"rules":[{"trigger":"onAttack","chance":0.4,"actions":[{"type":"applyEffect","effect":"bleed","durationMs":4500}]}]}},{"id":"gargula","name":"Gárgula","lvl":33,"boss":0,"hp":1771,"sb":{"defenseScaling":0.85,"regenIfNotKilledSec":160}},{"id":"bruxasepulcral","name":"Bruxa Sepulcral (Boss)","lvl":37,"boss":1,"hp":41796,"sb":{"multiTargetDeathDoubleDmg":true,"rules":[{"trigger":"onTimer","intervalMs":10000,"actions":[{"type":"applyEffect","effect":"poison","durationMs":6000},{"type":"applyEffect","effect":"stun","durationMs":2000}]}]}},{"id":"nekker","name":"Nekker","lvl":38,"boss":0,"hp":2023,"sb":{"fullHpBonusDmgPct":40,"physBlockChance":30,"assistNearbyOnAggro":true}},{"id":"cerberus_cacada","name":"Cão da Caçada Selvagem","lvl":40,"boss":0,"hp":8861,"sb":{"counterFreezeChance":0.35,"rules":[{"trigger":"onHit","chance":0.35,"cooldownMs":3500,"actions":[{"type":"apply_status","status":"freeze","durationMs":2200},{"type":"shout","text":"*Uivo gélido da Caçada!*"}]}]}},{"id":"golem","name":"Golem","lvl":40,"boss":0,"hp":1608,"sb":{"nonCritDmgMult":0.5,"rules":[{"trigger":"onTimer","intervalMs":6000,"actions":[{"type":"applyEffect","effect":"stun","durationMs":2000}]}]}},{"id":"pantera","name":"Pantera Negra","lvl":40,"boss":0,"hp":1503,"sb":{"physDodgeChance":50}},{"id":"aracnaquintinosa","name":"Aracna Quitinosa (Mini-Boss)","lvl":44,"boss":1,"hp":26592,"sb":{"debuffBonus":45,"counterPoisonChance":40,"rushParalyzedTarget":true,"rules":[{"trigger":"onTimer","intervalMs":7000,"actions":[{"type":"applyEffect","effect":"paralyze","durationMs":2500}]}]}},{"id":"arachna","name":"Aracna Venenosa (Mini-Boss)","lvl":45,"boss":1,"hp":27348,"sb":{"pullFleeingTarget":true,"rules":[{"trigger":"onTimer","intervalMs":11000,"actions":[{"type":"applyEffect","effect":"poison","durationMs":7000},{"type":"explode","radius":120,"damage":110}]}]}},{"id":"ekkimu","name":"Ekkimu (Boss)","lvl":45,"boss":1,"hp":54207,"sb":{"speedScaling":0.45,"critCheckRegenBar":{"intervalSec":40,"windowSec":30},"rules":[{"trigger":"onAttack","chance":0.45,"actions":[{"type":"applyEffect","effect":"bleed","durationMs":5000}]}]}},{"id":"harrisi","name":"Harrisi (Boss)","lvl":47,"boss":1,"hp":58274,"sb":{"debuffBonus":45,"counterPoisonChance":40,"rushParalyzedTarget":true,"pullFleeingTarget":true,"poisonCombustion":{"hpBelowPct":40,"durationMs":15000,"mult":3},"rules":[{"trigger":"onTimer","intervalMs":8500,"actions":[{"type":"applyEffect","effect":"paralyze","durationMs":2200},{"type":"applyEffect","effect":"poison","durationMs":6500}]},{"trigger":"onHpBelow","threshold":40,"once":true,"actions":[{"type":"shout","text":"COMBUSTÃO VENENOSA!"},{"type":"explode","radius":150,"damage":180}]}]}},{"id":"sucubo","name":"Súcubo","lvl":47,"boss":0,"hp":1839,"sb":{"rules":[{"trigger":"onAttack","chance":0.3,"actions":[{"type":"applyEffect","effect":"sleep","durationMs":4000}]},{"trigger":"onTimer","intervalMs":14000,"actions":[{"type":"charm_ally_attack","durationMs":10000}]}],"immunities":["crit","debuff"]}},{"id":"endriuga","name":"Endriúga","lvl":48,"boss":0,"hp":2948,"sb":{"rules":[{"trigger":"onAttack","chance":0.55,"actions":[{"type":"applyEffect","effect":"poison","durationMs":5000}]}]}},{"id":"bruxaquatica","name":"Bruxa Aquática","lvl":51,"boss":0,"hp":2519,"sb":{"rules":[{"trigger":"onTimer","intervalMs":7500,"actions":[{"type":"applyEffect","effect":"blind","durationMs":6000}]}],"immunities":["debuff"]}},{"id":"guerreiroendriuga","name":"Guerreiro Endriúga","lvl":51,"boss":0,"hp":3085,"sb":{"lowHpDoubleCrit":true,"rules":[{"trigger":"onTimer","intervalMs":5000,"actions":[{"type":"applyEffect","effect":"poison","durationMs":5000}]}]}},{"id":"liche","name":"Liche  (Boss)","lvl":55,"boss":1,"hp":72347,"sb":{"magicHitStackAtkPct":5,"rules":[{"trigger":"onTimer","intervalMs":9000,"chance":0.4,"actions":[{"type":"increase_cooldown","doubleOneSkill":true},{"type":"explode","radius":180,"damage":170}]},{"trigger":"onHpBelow","once":true,"threshold":69,"actions":[{"type":"shout","text":"A floresta responde ao meu chamado!"},{"type":"summon","durationSec":35,"templateId":"lobo","count":6,"maxActive":6},{"type":"teleport"}]},{"trigger":"onHpBelow","once":true,"threshold":34,"actions":[{"type":"shout","text":"Torne-se adubo das raízes antigas!"},{"type":"intangible","durationMs":20000,"healOnKillPct":50},{"type":"teleport"}]}]}},{"id":"necroso","name":"Necroso","lvl":56,"boss":0,"hp":6817,"sb":{"deathExplodeTargetHpPct":15,"fireInstantKillExplode":true,"rules":[{"trigger":"onAttack","chance":0.5,"actions":[{"type":"applyEffect","effect":"bleed","durationMs":5000},{"type":"applyEffect","effect":"poison","durationMs":5000}]}]}},{"id":"aparicaonoturna","name":"Aparição Noturna","lvl":58,"boss":0,"hp":2390,"sb":{"physBlockChance":30,"cloneMechanic":{"splitHp":false,"wrongCloneHeals":true},"rules":[{"trigger":"onTimer","intervalMs":5500,"actions":[{"type":"increase_cooldown","seconds":3}]},{"trigger":"onTimer","intervalMs":16000,"actions":[{"type":"clone","wrongCloneHeals":true,"durationSec":22}]}]}},{"id":"fiend","name":"Demônio — Fiend (Boss)","lvl":60,"boss":1,"hp":82280,"sb":{"sequentialCycle":{"intervalMs":8000,"steps":[{"actions":[{"type":"shout","text":"Olhe para o terceiro olho!"},{"type":"force_hero_switch"}]},{"actions":[{"type":"shout","text":"Regeneração demoníaca!"},{"type":"healPercent","minPct":5,"maxPct":20}]},{"chance":0.55,"actions":[{"type":"shout","text":"IMPACTO BRUTAL!"},{"type":"applyEffect","effect":"stun","durationMs":4500}]}]},"immunities":["debuff"]}},{"id":"fetulho","name":"Fetulho (Boss)","lvl":66,"boss":1,"hp":95436,"sb":{"phaseBars":3,"secretSkipToLastBarIfMapCleared":true,"reflectDamagePercent":35,"rules":[{"trigger":"onTimer","phaseBar":1,"intervalMs":8000,"actions":[{"type":"necro_antiheal"}]},{"trigger":"onTimer","phaseBar":2,"intervalMs":8000,"actions":[{"type":"retreat_grids","grids":3},{"type":"applyEffect","effect":"confusion_slow","durationMs":5000}]},{"trigger":"onTimer","phaseBar":2,"intervalMs":25000,"actions":[{"type":"summon","durationSec":30,"maxActive":2}]},{"trigger":"onTimer","phaseBar":3,"intervalMs":7000,"actions":[{"type":"lifesteal_rng","minPct":5,"maxPct":20}]}]}},{"id":"nithral","name":"Nithral — Guerreiro da Caçada (Boss)","lvl":72,"boss":1,"hp":106872,"sb":{"rules":[{"trigger":"onHpBelow","threshold":70,"once":true,"actions":[{"type":"teleport_center"},{"type":"force_field","durationMs":10000,"damageReductionPct":80,"regenPctPerSec":1.8,"breakDamage":1800,"vfx":"anim_30FPS_FA01_09_Barrier"},{"type":"shout","text":"A Geada Branca me restaura! Quebrem minha barreira se puderem!"}]},{"trigger":"onHpBelow","threshold":35,"once":true,"actions":[{"type":"teleport_center"},{"type":"force_field","durationMs":10000,"damageReductionPct":80,"regenPctPerSec":2,"breakDamage":2200,"vfx":"anim_30FPS_FA01_09_Barrier"},{"type":"shout","text":"A Caçada Selvagem não cai diante de mortais!"}]},{"trigger":"onTimer","intervalMs":24000,"chance":1,"actions":[{"type":"shout","text":"Portais do Gelo! Venham, cães da Caçada!"},{"type":"summon","templateId":"cerberus_cacada","count":2,"maxActive":3,"durationSec":65,"vfx":"anim_Darkness5"}]}]}}]`