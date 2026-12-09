## src/game/GameEngine.js (Parte 2)
```js
 async rollWeightedMonsterDrops(monster, recipient) {
 const monId = monster?.template?.id || monster?.code || "";
 const rules = this.loot?.lootTables?.get(monId) || [];
 if (!rules.length) return [];
 const goldRules = rules.filter((r) => r.item_id === "item_gold");
 const itemRules = rules.filter((r) => r.item_id !== "item_gold");
 const totalItemWeight = itemRules.reduce((acc, r) => acc + Number(r.drop_chance_percent || 0), 0);
 if (totalItemWeight > 100.5) {
 return this.loot.processMonsterDrop(monster, recipient);
 }
 const awardedDrops = [];
 const eqPassives = recipient.getEquippedPassives ? recipient.getEquippedPassives() : {};
 const hasAssassinoBoots = (recipient.inventory || []).some((i) => Number(i.equipped) === 1 && i.item_id === "bot_assassino");
 const hasMilFloresBoots = (recipient.inventory || []).some((i) => Number(i.equipped) === 1 && i.item_id === "bot_mil_flores");
 const isBoss = Boolean(monster.isBoss || monster.template?.is_boss);
 for (const gr of goldRules) {
 if (Math.random() * 100 <= Number(gr.drop_chance_percent || 0)) {
 const minQ = Number(gr.min_quantity || 1);
 const maxQ = Number(gr.max_quantity || minQ);
 let qty = Math.floor(Math.random() * (maxQ - minQ + 1)) + minQ;
 if (eqPassives.goldPlus10) qty = Math.round(qty * 1.10);
 if (hasAssassinoBoots) qty = Math.round(qty * 1.10);
 if (qty > 0) awardedDrops.push({ itemId: "item_gold", quantity: qty });
 }
 }
 if (itemRules.length > 0 && totalItemWeight > 0) {
 let dropBoost = 1.0;
 const dropBuff = recipient.buffs?.get?.("drop_rate_boost");
 if (dropBuff && dropBuff.bonusPct) dropBoost += Number(dropBuff.bonusPct) / 100;
 if (recipient.buffs?.has?.("tavern_luck")) dropBoost += 0.25;
 if (isBoss && hasMilFloresBoots) dropBoost += 0.04;
 const maxScale = totalItemWeight < 99.9 ? (98 / totalItemWeight) : 1.0;
 const effectiveScale = Math.min(maxScale, dropBoost);
 const roll = Math.random() * 100;
 let acc = 0;
 let chosenRule = null;
 for (const rule of itemRules) {
 acc += Number(rule.drop_chance_percent || 0) * effectiveScale;
 if (roll <= acc) {
 chosenRule = rule;
 break;
 }
 }
 if (chosenRule) {
 const item = this.loot.itemsCache.get(chosenRule.item_id) || gameData.items?.get(chosenRule.item_id);
 if (item && item.status !== "unimplemented") {
 const minQ = Number(chosenRule.min_quantity || 1);
 const maxQ = Number(chosenRule.max_quantity || minQ);
 const qty = Math.floor(Math.random() * (maxQ - minQ + 1)) + minQ;
 const res = await PersistenceManager.addItemToInventory(recipient.id, item.id, qty, recipient.maxInventorySlots || 60);
 if (res.success) {
 awardedDrops.push({
 itemId: item.id,
 name: item.name,
 code: item.code,
 type: item.type,
 icon: item.icon,
 quantity: qty,
 slotIndex: res.slotIndex
 });
 } else {
 const mailId = `mail_loot_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
 await db.execute({
 sql: "INSERT INTO mail (id, to_character_id, from_name, subject, body, gold, items) VALUES (?, ?, 'Espólio de Caça', ?, ?, 0, ?)",
 args: [mailId, recipient.id, `Mochila Cheia: ${item.name}`, `Sua mochila estava cheia. ${qty}x ${item.name} enviado ao correio.`, JSON.stringify([{ itemId: item.id, qty }])]
 }).catch(() => {});
 awardedDrops.push({ itemId: item.id, name: item.name, code: item.code, type: item.type, icon: item.icon, quantity: qty, sentToMail: true });
 }
 }
 }
 }
 return awardedDrops;
 }
 async handleMonsterDeath(monster, killerPlayer) {
 if (!monster || monster._deathHandled) return;
 const nowDeath = Date.now();
 monster._deathHandled = true;
 monster.hp = 0;
 monster.state = "DEAD";
 monster.isMoving = false;
 monster.targetPlayerId = null;
 if (killerPlayer) {
 WitcherItemEffects.onKill(killerPlayer, monster);
 if (!killerPlayer.killedTemplatesByMap) killerPlayer.killedTemplatesByMap = new Map();
 if (!killerPlayer.killedTemplatesByMap.has(monster.mapId)) killerPlayer.killedTemplatesByMap.set(monster.mapId, new Set());
 killerPlayer.killedTemplatesByMap.get(monster.mapId).add(monster.templateId);
 }
 this.onBossReset(monster);
 if (monster.specialBehaviors?.deathExplodeTargetHpPct > 0 && killerPlayer && !killerPlayer.isDead) {
 const pct = Number(monster.specialBehaviors.deathExplodeTargetHpPct) / 100;
 const expDmg = Math.max(1, Math.round(killerPlayer.hp * pct));
 const pRes = this.damagePlayer(killerPlayer, expDmg, { isMagic: true }, `${monster.template.name} (Explosão)`);
 this.io.to(monster.mapId).emit("combat_event", {
 type: "monster_attack",
 monsterId: monster.instanceId,
 monsterName: `${monster.template.name} (Explosão)`,
 targetPlayerId: killerPlayer.id,
 damage: pRes.damageTaken,
 absorbed: pRes.absorbed
 });
 if (pRes.isDead) this.handlePlayerDeath(killerPlayer, `${monster.template.name} (Explosão)`);
 }
 if (monster.specialBehaviors?.assistNearbyOnDeath && killerPlayer && !killerPlayer.isDead) {
 for (const other of this.monsters.values()) {
 if (other === monster || other.state === "DEAD" || other.mapId !== monster.mapId) continue;
 if (other.templateId !== monster.templateId) continue;
 if (Math.hypot(other.x - monster.x, other.y - monster.y) <= 360) {
 other.targetPlayerId = killerPlayer.id;
 other.state = "CHASE";
 other.combatStartTime = Date.now();
 }
 }
 }
 if (monster.isTemporarySummon) {
 this.monsters.delete(monster.instanceId);
 return;
 }
 if (monster.specialBehaviors && monster.specialBehaviors.explodeOnDeath) {
 const exp = monster.specialBehaviors.explodeOnDeath;
 const radius = exp.radius || 100;
 const dmg = exp.damage || 80;
 for (const p of this.players.values()) {
 if (p.mapId === monster.mapId && p.hp > 0 && !p.isDead) {
 if (p.spawnProtectionUntil && Date.now() < p.spawnProtectionUntil) continue;
 if (this.mapManager?.isInSafeZone(p.mapId, p.x, p.y)) continue;
 if (typeof monster.isPlayerEngagedInFight === "function" && !monster.isPlayerEngagedInFight(p, this.players)) continue;
 const d = Math.hypot(p.x - monster.x, p.y - monster.y);
 if (d <= radius) {
 const pRes = this.damagePlayer(p, dmg, {}, `${monster.template.name} (Explosão)`);
 this.io.to(monster.mapId).emit("combat_event", {
 type: "monster_attack",
 monsterId: monster.instanceId,
 monsterName: `${monster.template.name} (Explosão Mortal)`,
 targetPlayerId: p.id,
 damage: pRes.damageTaken,
 absorbed: pRes.absorbed
 });
 if (pRes.isDead) {
 this.handlePlayerDeath(p, `${monster.template.name} (Explosão)`, monster);
 }
 }
 }
 }
 }
 const eligiblePlayersMap = new Map();
 eligiblePlayersMap.set(killerPlayer.id, killerPlayer);
 if (!monster.damageContributors.has(killerPlayer.id)) {
 monster.damageContributors.set(killerPlayer.id, 1);
 }
 const minContribDmg = Math.max(1, (monster.maxHp || 1) * 0.03);
 const isPlayerQualified = (p) => {
 if (!p || p.mapId !== monster.mapId) return false;
 if (p.id === killerPlayer.id) return true;
 const dealt = Number(monster.damageContributors.get(p.id) || 0);
 if (dealt >= minContribDmg) return true;
 const distP = Math.hypot(p.x - monster.x, p.y - monster.y);
 const recentCombat = (nowDeath - Number(p.lastCombatTime || 0)) <= 20000;
 return distP <= 650 && recentCombat;
 };
 for (const pId of monster.damageContributors.keys()) {
 const p = this.findPlayerById(pId);
 if (p && isPlayerQualified(p)) {
 eligiblePlayersMap.set(p.id, p);
 }
 }
 for (const player of Array.from(eligiblePlayersMap.values())) {
 if (player.partyId && this.parties.has(player.partyId)) {
 const party = this.parties.get(player.partyId);
 for (const memId of party.members) {
 const p = this.findPlayerById(memId);
 if (p && isPlayerQualified(p)) {
 eligiblePlayersMap.set(p.id, p);
 }
 }
 }
 }
 const allEligible = Array.from(eligiblePlayersMap.values());
 const monLvl = Number(monster.level || monster.template?.level || 1);
 const partyBonus = allEligible.length > 1 ? 1 + Math.min(0.4, (allEligible.length - 1) * 0.1) : 1.0;
 const baseSplitExp = (monster.exp * partyBonus) / allEligible.length;
 let topDamagePlayer = killerPlayer;
 let topDamageVal = -1;
 for (const [pId, dmgVal] of monster.damageContributors.entries()) {
 if (dmgVal > topDamageVal && eligiblePlayersMap.has(pId)) {
 topDamageVal = dmgVal;
 topDamagePlayer = eligiblePlayersMap.get(pId);
 }
 }
 const monCodeForQuest = monster.template?.code || monster.code || "endriuga";
 const monIdForQuest = monster.template?.id || monCodeForQuest;
 await Promise.all(allEligible.map(async (p) => {
 try {
 await db.execute({
 sql: `UPDATE character_quests
 SET progress = MIN(target_count, progress + 1), updated_at = CURRENT_TIMESTAMP
 WHERE character_id = ? AND status = 'active'
 AND quest_id IN (
 SELECT id FROM game_quests
 WHERE target_monster_code IN (?, ?) OR target_id IN (?, ?) OR target_type IN (?, ?)
 OR (target_type = 'kill_any_in_map' AND map_id = ?)
 )`,
 args: [p.id, monCodeForQuest, monIdForQuest, monCodeForQuest, monIdForQuest, monCodeForQuest, monIdForQuest, monster.mapId]
 });
 const qRows = await db.execute({
 sql: "SELECT quest_id, progress, target_count FROM character_quests WHERE character_id = ? AND status = 'active'",
 args: [p.id]
 });
 for (const qr of qRows?.rows || []) {
 this.io.to(p.socketId).emit("quest_progress", {
 questId: qr.quest_id,
 progress: Number(qr.progress || 0),
 targetCount: Number(qr.target_count || 1)
 });
 }
 } catch (qErr) {
 console.warn("[Quest] Erro ao atualizar progresso de abate:", qErr.message);
 }
 }));
 this._lastLootOwner = topDamagePlayer;
 for (const p of allEligible) {
 const diff = Number(p.level || 1) - monLvl;
 const underLvlDiff = monLvl - Number(p.level || 1);
 let playerExpRatio = 1.0;
 if (diff >= 5) {
 playerExpRatio = Math.max(0.05, 1.0 - (diff - 4) * 0.15);
 } else if (underLvlDiff >= 15) {
 playerExpRatio = Math.max(0.10, 1.0 - (underLvlDiff - 14) * 0.10);
 }
 const eqPassives = p.getEquippedPassives ? p.getEquippedPassives() : {};
 const splitExp = Math.max(1, Math.round(baseSplitExp * playerExpRatio));
 const expRes = p.addExp(splitExp);
 if (eqPassives.shareExpDjinns && p.userId && splitExp >= 4) {
 const sharedAmt = Math.max(1, Math.round(splitExp * 0.25));
 db.execute({
 sql: "UPDATE characters SET experience = experience + ? WHERE user_id = ? AND id != ?",
 args: [sharedAmt, p.userId, p.id]
 }).catch(() => {});
 }
 const nwBuff = p.buffs?.get("nightwraith_kill_hp");
 if (nwBuff && nwBuff.stacks < (nwBuff.maxStacks || 5)) {
 nwBuff.stacks += 1;
 p.recalculateStats?.();
 }
 if (eqPassives.aerondight) {
 p.aerondightStacks = Math.min(20, Number(p.aerondightStacks || 0) + 1);
 }
 p.flags = p.flags || {};
 const monCode = monster.template?.code || monster.code || "endriuga";
 const killKey = `kills_${monCode}`;
 const wasLocked = Number(p.flags[killKey] || 0) < 1;
 p.flags[killKey] = Number(p.flags[killKey] || 0) + 1;
 p.markDirty?.("flags");
 this.io.to(p.socketId).emit("bestiary_updated", {
 monsterCode: monCode,
 kills: p.flags[killKey],
 flags: p.flags
 });
 if (wasLocked || monster.isBoss || monster.template?.is_boss) {
 db.execute({
 sql: "UPDATE characters SET flags = ? WHERE id = ?",
 args: [JSON.stringify(p.flags), p.id]
 }).catch(() => {});
 }
 this.io.to(p.socketId).emit("exp_gained", {
 amount: splitExp,
 totalMonsterExp: monster.exp,
 partySplit: allEligible.length > 1,
 partyMembersCount: allEligible.length,
 level: p.level,
 leveledUp: expRes.leveledUp
 });
 this.io.to(p.socketId).emit("self_stats", p.toSelfStats());
 this.io.to(p.socketId).emit("quest_progress_updated", {
 monsterCode: monCode,
 killCount: p.flags[killKey],
 partyShared: allEligible.length > 1,
 sharedBy: killerPlayer.name
 });
 this.onGaunterMonsterKill(p, monster);
 }
 const lootRecipients = allEligible.filter((p) => isPlayerQualified(p));
 for (const recipient of lootRecipients) {
 const drops = await this.rollWeightedMonsterDrops(monster, recipient);
 for (const drop of drops) {
 if (drop.itemId === "item_gold") {
 await PersistenceManager.earnGold(recipient, drop.quantity, "monster_drop");
 this.io.to(recipient.socketId).emit("gold_gained", { amount: drop.quantity });
 } else {
 this.io.to(recipient.socketId).emit("loot_collected", { item: drop });
 }
 }
 if (Math.random() < 0.20) {
 const keyDef = gameData.items?.get("key_bau");
 if (keyDef) {
 const addKey = await PersistenceManager.addItemToInventory(recipient.id, "key_bau", 1, recipient.maxInventorySlots || 60);
 if (addKey?.success) {
 recipient.inventory = await PersistenceManager.getInventory(recipient.id);
 this.io.to(recipient.socketId).emit("inventory_data", { items: recipient.inventory, gold: recipient.gold });
 this.io.to(recipient.socketId).emit("loot_collected", {
 item: { itemId: "key_bau", name: keyDef.name, rarity: keyDef.rarity, icon_url: keyDef.icon_url, quantity: 1 }
 });
 }
 }
 }
 }
 if (String(monster.instanceId || "").startsWith("barao_duel_")) {
 this.monsters.delete(monster.instanceId);
 const ownerSock = killerPlayer?.socketId || this.findPlayerById(monster.ownerPlayerId)?.socketId;
 let duelOutcomeText = "Você venceu o duelo contra o Barão Sanguinário!";
 let duelCheated = false;
 let duelBet = 0;
 if (killerPlayer && killerPlayer._inBaraoDuel) {
 duelBet = Number(killerPlayer._baraoBet || 0);
 duelCheated = Boolean(killerPlayer._baraoCheated);
 killerPlayer._inBaraoDuel = false;
 killerPlayer._baraoBet = 0;
 killerPlayer._baraoCheated = false;
 if (duelCheated) {
 duelOutcomeText = "<texto>";
 this.io.to(killerPlayer.socketId).emit("system_event", {
 category: "combat",
 text: `🩸 Barão Sanguinário: '${duelOutcomeText}'`
 });
 } else if (duelBet > 0) {
 await PersistenceManager.earnGold(killerPlayer, duelBet, "barao_duel_win");
 this.io.to(killerPlayer.socketId).emit("gold_gained", { amount: duelBet });
 duelOutcomeText = `Maldição, você me venceu limpo! Aqui estão suas ${duelBet} Coroas, como combinado.`;
 this.io.to(killerPlayer.socketId).emit("system_event", {
 category: "reward",
 text: `🩸 Barão Sanguinário: '${duelOutcomeText}'`
 });
 }
 }
 if (ownerSock) {
 this.io.to(ownerSock).emit("monster_despawned", { instanceId: monster.instanceId });
 this.io.to(ownerSock).emit("barao_duel_ended", {
 outcome: "win",
 cheated: duelCheated,
 bet: duelBet,
 text: duelOutcomeText
 });
 }
 return;
 }
 if (monster.isBoss || monster.template?.is_boss || monster.template?.is_world_boss) {
 const totalDmgDone = Array.from(monster.damageContributors.values()).reduce((a, b) => a + b, 0) || monster.maxHp;
 const ranking = [];
 for (const [playerId, dmg] of monster.damageContributors.entries()) {
 const p = Array.from(this.players.values()).find(pl => pl.id === playerId);
 const pName = p ? p.name : "Caçador";
 const pHero = p ? (p.hero?.name || p.heroId) : "Bruxo";
 const pSprite = p ? p.sprite : "geralt";
 const pct = Math.min(100, Math.round((dmg / totalDmgDone) * 100));
 const isLastHit = (killerPlayer.id === playerId);
 ranking.push({
 position: 0,
 playerId,
 name: pName,
 hero: pHero,
 sprite: pSprite,
 damage: dmg,
 percent: pct,
 isLastHit,
 loot: []
 });
 }
 ranking.sort((a, b) => b.damage - a.damage);
 ranking.forEach((r, idx) => { r.position = idx + 1; });
 this.io.to(monster.mapId).emit("boss_ranking_result", {
 bossName: monster.template?.name || "Chefe de Área",
 bossSprite: monster.sprite,
 totalDamage: totalDmgDone,
 killerName: killerPlayer.name,
 ranking
 });
 }
 const currentMap = this.mapManager.getMap(monster.mapId);
 if (currentMap && currentMap.data && Array.isArray(currentMap.data.events)) {
 for (const ev of currentMap.data.events) {
 if (ev.trigger === "BOSS_DEFEATED" || ev.trigger === "ON_MONSTER_DEATH" || ev.triggerType === "monster_death") {
 const target = (ev.triggerConfig?.targetMonster || ev.triggerConfig?.param || "").toLowerCase();
 const monCode = (monster.template?.code || monster.code || "").toLowerCase();
 const isBoss = !!(monster.isBoss || monster.template?.is_boss);
 if (!target || target === "any" || target === monCode || (isBoss && target === "boss")) {
 console.log(`<texto>`);
 this.executeEventActionsServerSide(ev, killerPlayer, monster.mapId);
 }
 }
 }
 }
 monster.damageContributors.clear();
 }
 findPlayerById(playerId) {
 if (!playerId) return null;
 const cached = this.playersById.get(playerId);
 if (cached && cached.id === playerId) return cached;
 for (const p of this.players.values()) {
 if (p && p.id === playerId) {
 this.playersById.set(p.id, p);
 return p;
 }
 }
 return null;
 }
 addPlayer(socketId, player) {
 this.players.set(socketId, player);
 if (player?.id) this.playersById.set(player.id, player);
 console.log(`<texto>`);
 const grace = this.partyReconnectTimers?.get(player.id);
 if (grace) {
 clearTimeout(grace.timer);
 this.partyReconnectTimers.delete(player.id);
 const party = this.parties.get(grace.partyId);
 if (party && party.members.has(player.id)) {
 player.partyId = grace.partyId;
 const memberSnapshots = [];
 for (const memId of party.members) {
 for (const p of this.players.values()) {
 if (p.id === memId) {
 memberSnapshots.push({
 id: p.id, name: p.name, heroName: p.hero?.name || "Bruxo",
 level: p.level, hp: p.hp, maxHp: p.maxHp,
 energy: p.energy, maxEnergy: p.maxEnergy, isLeader: memId === party.leaderId
 });
 }
 }
 }
 for (const memId of party.members) {
 for (const p of this.players.values()) {
 if (p.id === memId) {
 this.io?.to(p.socketId).emit("party_update", memberSnapshots);
 if (p.id !== player.id) {
 this.io?.to(p.socketId).emit("system_event", { category: "system", text: `✅ ${player.name} reconectou-se ao grupo!` });
 }
 }
 }
 }
 }
 }
 return player;
 }
 async removePlayer(socketId) {
 const player = this.players.get(socketId);
 if (player) {
 const duelMonId = `barao_duel_${player.id}`;
 if (this.monsters.has(duelMonId)) {
 this.monsters.delete(duelMonId);
 }
 for (const monster of this.monsters.values()) {
 if (monster.targetPlayerId === player.id) {
 monster.targetPlayerId = null;
 monster.state = "RETURNING";
 monster.isMoving = true;
 }
 monster.damageContributors.delete(player.id);
 }
 if (player.partyId && this.parties.has(player.partyId)) {
 const partyId = player.partyId;
 const playerId = player.id;
 const playerName = player.name;
 const party = this.parties.get(partyId);
 if (this.partyReconnectTimers.has(playerId)) {
 clearTimeout(this.partyReconnectTimers.get(playerId).timer);
 }
 for (const memId of party.members) {
 if (memId === playerId) continue;
 for (const p of this.players.values()) {
 if (p.id === memId) {
 this.io.to(p.socketId).emit("system_event", { category: "system", text: `${playerName} desconectou (90s de carência para reconectar ao grupo).` });
 }
 }
 }
 const timer = setTimeout(() => {
 this.partyReconnectTimers.delete(playerId);
 for (const p of this.players.values()) {
 if (p.id === playerId) return;
 }
 const curParty = this.parties.get(partyId);
 if (!curParty) return;
 curParty.members.delete(playerId);
 if (curParty.members.size <= 1) {
 for (const remainingId of curParty.members) {
 for (const p of this.players.values()) {
 if (p.id === remainingId) {
 p.partyId = null;
 this.io.to(p.socketId).emit("party_update", []);
 this.io.to(p.socketId).emit("system_event", { category: "system", text: "O grupo foi desfeito após expirar a carência de reconexão." });
 }
 }
 }
 this.parties.delete(partyId);
 } else {
 if (curParty.leaderId === playerId) {
 curParty.leaderId = Array.from(curParty.members)[0];
 }
 for (const memId of curParty.members) {
 for (const p of this.players.values()) {
 if (p.id === memId) {
 this.io.to(p.socketId).emit("system_event", { category: "system", text: `${playerName} foi removido do grupo após 90s offline.` });
 }
 }
 }
 }
 }, 90000);
 this.partyReconnectTimers.set(playerId, { partyId, timer });
 }
 this.players.delete(socketId);
 if (this.playersById.get(player.id) === player) {
 this.playersById.delete(player.id);
 }
 await PersistenceManager.savePlayer(player, { force: true }).catch((err) => {
 console.error(`[GameEngine] Erro ao salvar jogador ${player.name} no removePlayer:`, err.message);
 });
 console.log(`[GameEngine] Jogador ${player.name} desconectado e persistido no Turso.`);
 this.io.to(player.mapId).emit("player_left", { id: player.id });
 }
 }
 /**
 * Fase 5 (5.2): world_update por raio de interesse (AOI), apenas delta e campos compactos, mantendo 10 Hz sem compressão.
 */
 broadcastPartyStates() {
 if (!this.io || !this.parties || this.parties.size === 0) return;
 for (const party of this.parties.values()) {
 if (!party || !party.members || party.members.size === 0) continue;
 const memberSnapshots = [];
 const memberSockets = [];
 for (const memId of party.members) {
 const p = this.findPlayerById(memId);
 if (p) {
 memberSockets.push(p.socketId);
 memberSnapshots.push({
 id: p.id,
 name: p.name,
 hero: p.hero?.name || "Herói",
 heroId: p.heroId,
 sprite: p.hero?.sprite_key || p.heroId || "geralt",
 level: p.level,
 hp: Math.round(p.hp),
 maxHp: Math.round(p.maxHp),
 energy: Math.round(p.energy),
 maxEnergy: Math.round(p.maxEnergy),
 isLeader: memId === party.leaderId
 });
 }
 }
 if (memberSnapshots.length > 0) {
 for (const sid of memberSockets) {
 this.io.to(sid).emit("party_update", memberSnapshots);
 }
 }
 }
 }
 resetPlayerAoi(socketId) {
 if (socketId) this.socketAoiState.delete(socketId);
 }
 invalidatePlayerInAllAoi(playerId) {
 if (!playerId) return;
 for (const aoi of this.socketAoiState.values()) {
 aoi.players?.delete(playerId);
 }
 }
 broadcastWorldState() {
 if (!this.io) return;
 const now = Date.now();
 for (const sid of this.socketAoiState.keys()) {
 if (!this.players.has(sid)) this.socketAoiState.delete(sid);
 }
 for (const [socketId, viewer] of this.players.entries()) {
 let prev = this.socketAoiState.get(socketId);
 if (!prev || prev.mapId !== viewer.mapId) {
 if (prev && prev.mapId !== viewer.mapId) {
 viewer.buffs?.delete("necro_antiheal");
 }
 prev = { mapId: viewer.mapId, players: new Map(), monsters: new Map() };
 this.socketAoiState.set(socketId, prev);
 }
 const pHash = this.playerHashByMap.get(viewer.mapId);
 const mHash = this.monsterHashByMap.get(viewer.mapId);
 const visiblePlayers = pHash ? pHash.queryRadius(viewer.x, viewer.y, this.aoiRadius) : [viewer];
 const visibleMonsters = mHash ? mHash.queryRadius(viewer.x, viewer.y, this.aoiRadius) : [];
 const pDeltas = [];
 const seenP = new Set();
 for (let i = 0; i < visiblePlayers.length; i++) {
 const p = visiblePlayers[i];
 if (p.id !== viewer.id && p.userId && viewer.userId && p.userId === viewer.userId) continue;
 seenP.add(p.id);
 const rx = Math.round(p.x);
 const ry = Math.round(p.y);
 const rhp = Math.round(p.hp);
 const sp = p.transformedSprite || p.hero?.sprite_key || p.hero?.sprite || "geralt";
 const mov = p.isMoving ? 1 : 0;
 const dead = p.isDead ? 1 : 0;
 const au = p.getActiveAura ? p.getActiveAura() : null;
 const auSig = au ? `${au.type}:${au.color}` : "";
 const old = prev.players.get(p.id);
 if (!old) {
 pDeltas.push({
 i: p.id, n: p.name, s: sp, x: rx, y: ry,
 f: p.facing || "down", m: mov, h: rhp, mh: p.maxHp, l: p.level, d: dead, au
 });
 prev.players.set(p.id, { n: p.name, x: rx, y: ry, f: p.facing || "down", m: mov, h: rhp, mh: p.maxHp, l: p.level, d: dead, s: sp, auSig });
 } else {
 const diff = {};
 let changed = false;
 if (old.n !== p.name) { diff.n = p.name; old.n = p.name; changed = true; }
 if (old.x !== rx) { diff.x = rx; old.x = rx; changed = true; }
 if (old.y !== ry) { diff.y = ry; old.y = ry; changed = true; }
 if (old.f !== (p.facing || "down")) { diff.f = p.facing || "down"; old.f = diff.f; changed = true; }
 if (old.m !== mov) { diff.m = mov; old.m = mov; changed = true; }
 if (old.h !== rhp) { diff.h = rhp; old.h = rhp; changed = true; }
 if (old.mh !== p.maxHp) { diff.mh = p.maxHp; old.mh = p.maxHp; changed = true; }
 if (old.l !== p.level) { diff.l = p.level; old.l = p.level; changed = true; }
 if (old.d !== dead) { diff.d = dead; old.d = dead; changed = true; }
 if (old.s !== sp) { diff.s = sp; old.s = sp; changed = true; }
 if (old.auSig !== auSig) { diff.au = au; old.auSig = auSig; changed = true; }
 if (changed) {
 diff.i = p.id;
 pDeltas.push(diff);
 }
 }
 }
 const rp = [];
 for (const oldId of prev.players.keys()) {
 if (!seenP.has(oldId)) {
 prev.players.delete(oldId);
 rp.push(oldId);
 }
 }
 const mDeltas = [];
 const seenM = new Set();
 for (let i = 0; i < visibleMonsters.length; i++) {
 const mon = visibleMonsters[i];
 if (!mon.isAllyPet && mon.ownerPlayerId && mon.ownerPlayerId !== viewer.id) continue;
 const mid = mon.instanceId;
 seenM.add(mid);
 const rx = Math.round(mon.x);
 const ry = Math.round(mon.y);
 const rhp = Math.round(mon.hp);
 const mov = mon.isMoving ? 1 : 0;
 const pb = mon.currentPhaseBar || 1;
 const it = (mon.intangibleUntil && now < mon.intangibleUntil) ? 1 : 0;
 let tmObj = null;
 if (mon.state !== "DEAD" && mon.targetPlayerId) {
 if (mon.critCheckWindowEnd > now && mon.specialBehaviors?.critCheckRegenBar) {
 const totalMs = (Number(mon.specialBehaviors.critCheckRegenBar.windowSec) || 30) * 1000;
 tmObj = { label: "CRÍTICO!"<texto>"crit" };
 } else if (mon.specialBehaviors?.regenIfNotKilledSec > 0 && mon.combatStartTime > 0) {
 const totalMs = Number(mon.specialBehaviors.regenIfNotKilledSec) * 1000;
 tmObj = { label: "REGEN"<texto>"regen" };
 }
 }
 const tmSig = tmObj ? `${tmObj.type}:${tmObj.remainingMs}` : "";
 const old = prev.monsters.get(mid);
 if (!old) {
 mDeltas.push({
 i: mid, c: mon.code || mon.template?.code, n: mon.template?.name || mon.name || mon.code || "Monstro", s: mon.spriteKey || mon.template?.sprite_key || mon.code,
 sc: mon.scale || mon.template?.scale || 0.28, x: rx, y: ry, f: mon.facing || "down",
 mv: mov, h: rhp, mh: mon.maxHp, l: mon.level || mon.template?.level || 1, st: mon.state, ib: mon.isBoss ? 1 : 0,
 pb, it, tm: tmObj
 });
 prev.monsters.set(mid, { x: rx, y: ry, f: mon.facing || "down", mv: mov, h: rhp, mh: mon.maxHp, st: mon.state, pb, it, tmSig });
 } else {
 const diff = {};
 let changed = false;
 if (old.x !== rx) { diff.x = rx; old.x = rx; changed = true; }
 if (old.y !== ry) { diff.y = ry; old.y = ry; changed = true; }
 if (old.f !== (mon.facing || "down")) { diff.f = mon.facing || "down"; old.f = diff.f; changed = true; }
 if (old.mv !== mov) { diff.mv = mov; old.mv = mov; changed = true; }
 if (old.h !== rhp) { diff.h = rhp; old.h = rhp; changed = true; }
 if (old.mh !== mon.maxHp) { diff.mh = mon.maxHp; old.mh = mon.maxHp; changed = true; }
 if (old.st !== mon.state) { diff.st = mon.state; old.st = mon.state; changed = true; }
 if (old.pb !== pb) { diff.pb = pb; old.pb = pb; changed = true; }
 if (old.it !== it) { diff.it = it; old.it = it; changed = true; }
 if (old.tmSig !== tmSig) { diff.tm = tmObj; old.tmSig = tmSig; changed = true; }
 if (changed) {
 diff.i = mid;
 mDeltas.push(diff);
 }
 }
 }
 const rm = [];
 for (const oldId of prev.monsters.keys()) {
 if (!seenM.has(oldId)) {
 prev.monsters.delete(oldId);
 rm.push(oldId);
 }
 }
 if (pDeltas.length > 0 || mDeltas.length > 0 || rp.length > 0 || rm.length > 0) {
 const pkt = { t: now, d: 1 };
 if (pDeltas.length > 0) pkt.p = pDeltas;
 if (mDeltas.length > 0) pkt.m = mDeltas;
 if (rp.length > 0) pkt.rp = rp;
 if (rm.length > 0) pkt.rm = rm;
 this.io.to(socketId).emit("world_update", pkt);
 }
 }
 }
 broadcastSelfStats() {
 for (const player of this.players.values()) {
 this.io.to(player.socketId).emit("self_stats", player.toSelfStats());
 }
 }
 /**
 * Processa expiração e finalização de leilões no mercado
 */
 async processMarketSettlement() {
 try {
 const expiredRes = await db.execute({
 sql: "SELECT * FROM market_listings WHERE status = 'active' AND ends_at <= CURRENT_TIMESTAMP",
 args: []
 });
 for (const row of expiredRes.rows) {
 try {
 const winnerId = row.highest_bidder_id || row.bidder_character_id || null;
 const nextStatus = winnerId ? "sold" : "expired";
 let parsedMeta = null;
 if (row.item_meta) {
 try { parsedMeta = JSON.parse(row.item_meta); } catch {}
 }
 const itemPayload = JSON.stringify([{ itemId: row.item_id, qty: row.qty, ...(parsedMeta ? { meta: parsedMeta } : {}) }]);
 const tx = await db.transaction("write");
 try {
 const claimRes = await tx.execute({
 sql: "UPDATE market_listings SET status = ? WHERE id = ? AND status = 'active'",
 args: [nextStatus, row.id]
 });
 if (Number(claimRes.rowsAffected || 0) !== 1) {
 await tx.rollback();
 continue;
 }
 if (winnerId) {
 const tax = 0.05;
 const payout = Math.round(Number(row.current_bid || 0) * (1 - tax));
 await tx.execute({
 sql: `INSERT INTO mail (id, to_character_id, from_name, subject, body, gold, items, expires_at)
 VALUES (?, ?, 'Casa de Leilões', 'Item Arrematado no Leilão', 'Parabéns! Você venceu o leilão.', 0, ?, datetime('now', '+30 days'))`,
 args: [`mail_${crypto.randomUUID()}`, winnerId, itemPayload]
 });
 await tx.execute({
 sql: `INSERT INTO mail (id, to_character_id, from_name, subject, body, gold, items, expires_at)
 VALUES (?, ?, 'Casa de Leilões', 'Venda no Leilão Concluída', 'Seu item foi vendido. Segue o valor com dedução da taxa de 5%.', ?, '[]', datetime('now', '+30 days'))`,
 args: [`mail_${crypto.randomUUID()}`, row.seller_character_id, payout]
 });
 } else {
 await tx.execute({
 sql: `INSERT INTO mail (id, to_character_id, from_name, subject, body, gold, items, expires_at)
 VALUES (?, ?, 'Casa de Leilões', 'Leilão Expirado', 'Seu item não recebeu lances e foi devolvido ao seu alforje.', 0, ?, datetime('now', '+30 days'))`,
 args: [`mail_${crypto.randomUUID()}`, row.seller_character_id, itemPayload]
 });
 }
 await tx.commit();
 } catch (txErr) {
 await tx.rollback().catch(() => {});
 throw txErr;
 }
 } catch (rowErr) {
 console.error(`[MarketJob] Erro ao liquidar anúncio ${row?.id}:`, rowErr.message);
 }
 }
 } catch (err) {
 console.error("[MarketJob] Erro na liquidação do leilão:", err.message);
 }
 }
 /**
 * Verificação de spawn periódico de chefes mundiais com last_run persistido em scheduler_runs (Item 2.12)
 */
 async triggerWorldBoss(bossRowOrId, { manual = false } = {}) {
 try {
 let row = typeof bossRowOrId === "object" ? bossRowOrId : null;
 if (!row && bossRowOrId) {
 const rs = await db.execute({ sql: "SELECT * FROM world_bosses WHERE id = ? LIMIT 1", args: [String(bossRowOrId)] });
 row = rs.rows[0] || null;
 }
 if (!row) return { ok: false, error: "World Boss não encontrado." };
 const now = Date.now();
 const targetMapId = row.map_id || "kaermorhen";
 const template = gameData.getMonster(row.monster_id) || gameData.getMonster("grifo") || Array.from(gameData.monsters.values())[0];
 if (!template) return { ok: false, error: `Template de monstro '${row.monster_id}' não encontrado.` };
 const instId = `wb_${targetMapId}_${row.id}`;
 const existing = this.monsters.get(instId);
 const mapInfo = this.mapManager?.getMap(targetMapId);
 const spawnX = Number(row.x) || mapInfo?.spawnX || 640;
 const spawnY = Number(row.y) || mapInfo?.spawnY || 420;
 if (existing) {
 existing.x = spawnX;
 existing.y = spawnY;
 existing.spawnX = spawnX;
 existing.spawnY = spawnY;
 existing.hp = existing.maxHp;
 existing.state = "IDLE";
 existing.resetCombatState?.();
 } else {
 const wbMon = new Monster(instId, row.monster_id || template.id, spawnX, spawnY, targetMapId, template, this.mapManager);
 wbMon.gameEngine = this;
 wbMon.isBoss = true;
 wbMon.isWorldBoss = true;
 wbMon.worldBossId = row.id;
 this.monsters.set(instId, wbMon);
 }
 const durationMin = Math.max(5, Number(row.duration_min || 20));
 const bossName = template.name || row.monster_id;
 const announceText = row.announce_text && row.announce_text.trim()
 ? row.announce_text.trim()
 : `👑 WORLD BOSS ATIVO: ${bossName} surgiu em Kaer Morhen! Clique para entrar no combate!`;
 this.activeWorldBoss = {
 id: row.id,
 monsterId: row.monster_id,
 bossName,
 mapId: targetMapId,
 startedAt: now,
 expiresAt: now + durationMin * 60 * 1000
 };
 const jobKey = `world_boss:${row.id}`;
 await this._persistSchedulerRun(jobKey, new Date(now).toISOString(), { mapId: targetMapId, manual });
 await db.execute({ sql: "UPDATE world_bosses SET last_spawn_at = CURRENT_TIMESTAMP WHERE id = ?", args: [row.id] }).catch(() => {});
 this.io.emit("world_boss_announced", {
 bossId: row.id,
 bossName,
 mapId: targetMapId,
 durationMin,
 text: announceText,
 canTeleport: true,
 ts: now
 });
 this.io.emit("chat_broadcast", {
 channel: "general",
 sender: "⚔️ ARAUTO DO CONTINENTE",
 senderId: "system_world_boss",
 heroTitle: "Evento Global",
 text: announceText,
 ts: now
 });
 this.io.emit("system_event", {
 category: "boss",
 text: announceText,
 ts: now
 });
 return { ok: true, bossName, mapId: targetMapId, instanceId: instId };
 } catch (err) {
 console.error("[WorldBoss] Erro ao disparar World Boss:", err.message);
 return { ok: false, error: err.message };
 }
 }
 async checkWorldBossSpawns() {
 try {
 const now = Date.now();
 if (this.activeWorldBoss && now >= this.activeWorldBoss.expiresAt) {
 this.activeWorldBoss = null;
 }
 const brtNow = new Date(now - 3 * 3600 * 1000);
 const hh = String(brtNow.getUTCHours()).padStart(2, "0");
 const mm = String(brtNow.getUTCMinutes()).padStart(2, "0");
 const curHHMM = `${hh}:${mm}`;
 const todayKey = `<texto>`;
 const bossRes = await db.execute("SELECT * FROM world_bosses WHERE enabled = 1");
```
