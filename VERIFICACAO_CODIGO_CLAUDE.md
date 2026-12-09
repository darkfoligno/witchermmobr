# VERIFICAÇÃO TÉCNICA DE CÓDIGO — AUDITORIA CLAUDE
> Inspeção 100% somente leitura direta no código-fonte e `database/local.db` em 2026-12-06T07:12:08.565Z. **Zero alterações no jogo.**

**Placar Final (7 itens):** ✅ BUG REAL CONFIRMADO: **3** | 🛡️ JÁ PROTEGIDO NO CÓDIGO: **2** | ⚠️ MELHORIA / SEM BUG: **2**

## 1. `onHpBelow` dispara uma vez só ou repete/pula fases? — ⚠️ MELHORIA / SEM BUG
- **Local:** `src/game/Monster.js:1213` e reset em `src/game/Monster.js:1291`.
- **O que acontece de verdade:** `evaluateRules()` checa `if (rule._executedOnce && rule.once) continue;`, seta `rule._executedOnce = true` ao disparar e `resetCombatState()` zera `r._executedOnce = false` no respawn/leash. Se um único golpe massivo derrubar o HP de 80% direto para 20%, o loop percorre todas as regras `onHpBelow` satisfeitas no mesmo tick (disparando 70% e 35% juntos, sem repetir nos ticks seguintes).
```js
    for (const rule of rules) {
      if (rule.trigger !== trigger) continue;
      if (rule.phaseBar && Number(rule.phaseBar) !== this.currentPhaseBar) continue;
      if (rule._executedOnce && rule.once) continue;

      if (rule.trigger === "onHpBelow") {
        const threshold = rule.threshold || rule.condition?.hpPercentBelow || 30;
        if ((this.hp / this.maxHp) * 100 > threshold) continue;
      }
      if (rule.trigger === "onTimer") {
        const interval = rule.intervalMs || rule.condition?.intervalMs || 8000;
        if (!rule._lastTriggerTime) rule._lastTriggerTime = now;
        if (now - rule._lastTriggerTime < interval) continue;
        rule._lastTriggerTime = now;
      }
      if (rule.trigger === "onHit") {
        const chance = rule.chance || rule.condition?.chance || 1.0;
        if (Math.random() > chance) continue;
      }
      if (rule.trigger === "onAttack") {
        const chance = rule.chance || rule.condition?.chance || 1.0;
        if (Math.random() > chance) continue;
      }
      if (rule.trigger === "onTargetDistance") {
        const tgt = context?.player || this.resolveTargetPlayer(context?.playersMap);
        if (!tgt) continue;
        const d = Math.hypot(tgt.x - this.x, tgt.y - this.y);
        if (rule.condition?.distanceAbove && d <= rule.condition.distanceAbove) continue;
```

## 2. `b.mdef` vs `b.mdf` na fórmula do Cerberus — ✅ BUG REAL CONFIRMADO
- **Local:** `src/game/GameEngine.js:412` + `cerberus_cacada.skills` no `local.db`.
- **O que acontece de verdade:** `cerberus_cacada` usa `"formula": "a.atk * 1.6 - b.mdef * 0.5"`. No avaliador do ataque de monstro, as chaves passadas no contexto `b` são `def` e `mdf` (suporte a `mdef` no contexto: **NÃO**). Como `b.mdef` é `undefined`, `evaluateSafeFormula` resulta em `NaN` ou 0 para o termo de defesa mágica (ou cai no fallback de dano bruto), devendo ser padronizado para `b.mdf` ou expor alias `mdef: b.mdf`.
```js
    let baseAtkValue = monster.attack;
    let isMagicAttack = false;
    if (chosenSkill) {
      isMagicAttack = /a\.mat|magic|darkness|curse|fire|thunder|ice|earth|poison|absorb/i.test(`${chosenSkill.formula || ""} ${chosenSkill.vfx || ""}`);
      if (chosenSkill.formula) {
        try {
          const calc = evaluateSafeFormula(chosenSkill.formula, monster, player);
          if (Number.isFinite(calc) && calc > 0) baseAtkValue = calc;
        } catch {}
      }
      if (chosenSkill.status && chosenSkill.status !== "none") {
        player.applyCC?.(chosenSkill.status, 3500);
      }
    }
    let effectiveAtk = Math.max(1, Math.round(baseAtkValue * lvlMult * weakenMult));

    // Mecânicas Condicionais de Dano de Monstros / Bosses
    const sb = monster.specialBehaviors || {};
    if (sb.magicHitStackAtkPct > 0 && monster.magicHitStacks > 0) {
```

## 3. Contra-ataque duplicado do Cerberus (`counterFreezeChance` + `onHit`) — 🛡️ JÁ PROTEGIDO NO CÓDIGO
- **Local:** `src/game/Monster.js:953`.
- **O que acontece de verdade:** `Monster.js` **NÃO** lê a propriedade solta `specialBehaviors.counterFreezeChance` em nenhum lugar — apenas a regra `rules` com `trigger: "onHit"` (35%) é executada! Portanto **NÃO há contra-ataque duplicado** (apenas 1 caminho ativo). 

## 4. `invisibility` vs `intangible` + `teleport` em parede/Safe Zone — ✅ BUG REAL CONFIRMADO
- **Local:** `src/game/Monster.js:1006` e `src/game/Monster.js:965`.
- **O que acontece de verdade:**
  - `case "invisibility"`: declara `const dur = act.durationMs || 3000;` mas **não usa `dur`** (não existe `invisUntil`), apenas seta `this.isInvisible = true` (que é imediatamente sobrescrito no próximo tick em `update()` se `invisDur === 0`).
  - `case "teleport"`: calcula `this.x = tgt.x + Math.cos(angle) * 45; this.y = tgt.y + Math.sin(angle) * 45;` **sem chamar `isPositionBlocked(nx, ny)` nem `isInSafeZone`**, podendo jogar o boss dentro de uma parede ou borda de Safe Zone.
  - `case "teleport_center"`: retorna para `(this.spawnX, this.spawnY)`, que já é válido.
```js
        case "teleport": {
          const tgt = player || this.resolveTargetPlayer(playersMap);
          if (tgt) {
            const angle = Math.random() * Math.PI * 2;
            const offset = 45;
            this.x = tgt.x + Math.cos(angle) * offset;
            this.y = tgt.y + Math.sin(angle) * offset;
            this.teleported = true;
          }
          break;
        }
        case "teleport_center": {
          this.x = this.spawnX;
          this.y = this.spawnY;
          this.teleported = true;
          break;
        }
        case "force_field": {
          const dur = Number(act.durationMs) || 10000;
```

## 5. Summons temporários dão EXP, loot ou contam para quest? — 🛡️ JÁ PROTEGIDO NO CÓDIGO
- **Local:** `src/game/GameEngine.js:684`.
- **O que acontece de verdade:** Em `GameEngine.handleMonsterDeath`, **antes** de quests, EXP, bestiário e loot, existe o retorno antecipado explícito `if (monster.isTemporarySummon) { this.monsters.delete(monster.instanceId); return; }`. Portanto summons temporários (Lobos do Liche / Cerberus do Nithral) **NUNCA** dão EXP, loot ou contagem de quest!
```js

    // Remove invocações temporárias instantaneamente ao morrer (sem respawn)
    if (monster.isTemporarySummon) {
      this.monsters.delete(monster.instanceId);
      return;
    }
    // 0. Passiva de Explosão Mortal ao Morrer
    if (monster.specialBehaviors && monster.specialBehaviors.explodeOnDeath) {
      const exp = monster.specialBehaviors.explodeOnDeath;
```

## 6. Arena 3v3 (`ArenaManager.js` + `CombatSystem.js` + `use_skill`) — ✅ BUG REAL CONFIRMADO
- **Local:** `src/game/ArenaManager.js:162` e `src/game/CombatSystem.js:254`.
- **O que acontece de verdade:**
  - **Stats permanentes vs temporários (🛡️ PROTEGIDO):** `applyArenaBuffsToPlayer` parte sempre de `player.recalculateStats()` e soma os bônus de `player.arenaBuffs` apenas em memória; ao sair ou desconectar, `leaveRoom()` limpa `arenaBuffs = []` e chama `recalculateStats()`.
  - **Origem `x, y` em `use_skill` (🛡️ PROTEGIDO):** o servidor usa `player.x, player.y` como origem; o `targetData.x, y` do cliente serve apenas como direção/alvo e é limitado por `Math.min(baseSkillRange, dist)` (confirmado).
  - **Bug real encontrado nas cartas de Arena (✅ BUG REAL):** `cdPct` tem teto `Math.min(50, cdPct)` e está conectado em `CombatSystem.js`, porém `_arenaMods.critPct` e `_arenaMods.lifestealPct` **não têm teto explícito** e `_arenaMods.critPct` **ainda não é somado** na rolagem de crítico em `CombatSystem.js` (e `lifestealPct` só roda em `arena_attack_bot`, não em skills PvP). Buffs externos (`player.buffs`) também não são limpos ao entrar na sala.

## 7. Slot 1 com CC / Diminishing Returns & Durabilidade no SQLite — ⚠️ MELHORIA / SEM BUG
- **Local:** `src/game/CombatSystem.js:146`.
- **O que acontece de verdade:**
  - **Slot 1 com CC:** encontrados **3** skills de Slot 1 com CC (`cerys_1` (stun, CD 1000ms), `dijkstra_1` (slow, CD 1050ms), `fringilla_1` (blind, CD 1000ms)).
  - **Diminishing Returns (DR):** **Ausente** — não há DR para CCs repetidos (mas bosses/monstros já usam `debuff_resistance` para reduzir duração ou dar imunidade com 100%).
  - **Durabilidade no SQLite:** em `CombatSystem.js`, o desgaste ocorre com **25% de chance por skill** (não em 100% dos golpes), porém quando dispara executa um `UPDATE inventory SET durability = ?` imediato no SQLite em vez de marcar `dirty` para o autosave em lote de 30s — funciona bem para dezenas de jogadores com WAL, mas em escala maior (100 jogadores) vale mover para batch save.
