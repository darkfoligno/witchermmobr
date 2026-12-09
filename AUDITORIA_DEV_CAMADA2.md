# Auditoria DEV — Camada 2 (Code Review & Análise Estática)

*Inspeção estática somente leitura de `Monster.js`, `GameEngine.js`, `Player.js`, `CombatSystem.js`, `HeroStances.js`, `socketHandlers.js`, `MapManager.js`, `GameScene.js`, `VFXManager.js` e `database/local.db`.*

---

## Resumo por Severidade
| Severidade | Quantidade |
|---|---:|
| 🔴 CRÍTICO (crash / quebra severa / estado permanente) | **2** |
| 🟠 ALTO (mecânica quebrada em combate real / vazamento) | **8** |
| 🟡 MÉDIO (polimento / edge case / performance) | **3** |
| **Total de Achados Reais** | **13** |

---

## 1. Reset, Leash e Vazamento de Estado (Bosses & Monstros)
- **🔴 CRÍTICO** `src/game/Monster.js:1162` — **`rule._executedOnce` nunca é resetado em `respawn()` nem no Leash**: Regras `once: true` (Liche `<69%` 6 Lobos e `<34%` intangível, Jenny `<30%` invisível, Harrisi `<40%` combustão, Golem/Gárgula) ficam permanentemente marcadas como `_executedOnce = true` no objeto `this.specialBehaviors.rules`. Após o boss morrer e renascer, nenhuma dessas fases volta a disparar até reiniciar o servidor.
- **🟠 ALTO** `src/game/Monster.js:627` — **Leash / retorno ao spawn (`RETURNING -> IDLE`) não zera estados customizados do boss**: Ao voltar ao spawn (`dist < 10`), apenas `hp`, `state`, `targetPlayerId` e `damageContributors` são limpos. `currentPhaseBar`, `magicHitStacks`, `combatStartTime`, `critCheckNextAt/WindowEnd`, `intangibleUntil`, `healOnKillPct`, `sequenceIndex`, `combatDeathsCount`, `poisonCombustionTriggered`, `skillCooldowns` e `rule._executedOnce` vazam para o próximo combate.
- **🟠 ALTO** `src/game/GameEngine.js:562` — **Invocações e clones órfãos não são removidos quando o boss pai morre ou reseta**: `handleMonsterDeath` e o leash em `Monster.js` não limpam `monster.activeSummonIds` (6 Lobos do Liche / até 2 Bosses do Fetulho) nem clones com `parentBossId === monster.instanceId` (Jenny / Aparição Noturna). Além disso, `spawnBossClone` (`GameEngine.js:1775`) não impõe limite máximo de clones simultâneos.
- **🟠 ALTO** `src/game/Monster.js:1011` — **`necro_antiheal` (Fetulho Fase 1) não é removido ao dar leash/fugir ou trocar de mapa**: O debuff tem duração de `300000ms` (5 min) e só é limpo quando o Fetulho morre no mesmo mapa (`GameEngine.js:471`) ou quando o jogador morre. Se o jogador fugir, trocar de mapa ou o Fetulho resetar por leash, o jogador fica sem poder se curar por até 5 minutos.

---

## 2. Casos de Borda & Race Conditions nos 10 Bosses & Monstros Complexos
- **🔴 CRÍTICO** `src/game/GameEngine.js:388` — **`waterTerrainDmgMult` (Afogador) nunca ativa: `MapManager` não expõe `mData.waterZones`**: `GameEngine.js:388` lê `mData?.waterZones`, mas `MapManager.js` armazena o JSON do mapa dentro de `mData.data` (`mData.data?.waterZones`) e nunca copia `waterZones` para o topo de `mData`. Resultado: `isWater` é sempre `false`.
- **🟠 ALTO** `src/game/Monster.js:743` — **Liche Ancestral: DoTs (`bleed`/`burn`/`poison`) atravessam a intangibilidade de 20s**: A checagem `if (this.intangibleUntil && Date.now() < this.intangibleUntil && !options.isDot)` permite que ticks de DoT continuem causando dano e até matem o Liche enquanto ele deveria estar 100% intangível.
- **🟠 ALTO** `src/game/GameEngine.js:198` — **Súcubo (`charm_ally_attack`) permite atacar aliados dentro de Safe Zone**: O loop de ataque automático do jogador encantado verifica `other.mapId === p.mapId && !other.isDead`, mas não verifica `this.mapManager?.isInSafeZone(...)` nem `spawnProtectionUntil`, podendo matar aliados em área segura.
- **🟠 ALTO** `src/game/Player.js:205` — **`increaseSkillCooldowns` sem teto máximo pode escalar cooldowns exponencialmente**: O Slot 1 está protegido (`s = 2..8`), mas `doubleOneSkill` multiplica `rem * 2` e `increase_cooldown` soma `addMs` sem limite superior (`cap`), podendo travar skills por minutos se vários espectros ou o Liche acertarem em sequência.
- **🟡 MÉDIO** `src/game/GameEngine.js:1808` — **Demônio (`force_hero_switch`): se jogador tiver apenas 1 herói, não aplica penalidade e `lastHeroSwitch` no futuro altera cálculo de `remaining`**: Com 1 herói na conta, `res.rows.length === 0` retorna com segurança (sem crash). Com 2+ heróis, `player.lastHeroSwitch = Date.now() + 10000` dobra efetivamente o CD para 20s, mas `player.switchHero` na linha anterior já zera buffs/cooldowns e `forcePlayerHeroSwitch` não verifica se o jogador está em treinamento com Crach an Craite.
- **✅ VERIFICADO SEGURO (sem bug):**
  - **Fetulho (`phaseBar` & `retreat_grids`):** Node.js processa hits sequencialmente (sem race condition de thread); `retreat_grids` usa `moveWithSliding` com colisão e clamp de bordas; `secretSkipToLastBarIfMapCleared` funciona para solo e party (`GameEngine.js:1711`).
  - **Necroso (`fireInstantKillExplode` & `deathExplodeTargetHpPct`):** `isFire` detecta `burn`, `Fireball`, `Igni`, `Meteor` e afins (`CombatSystem.js:771`); explosão de 15% chama `handlePlayerDeath` se `pRes.isDead`.
  - **Harpia (`ignoreDodge`):** `ignoreDodge` funciona tanto no ataque básico quanto na `skill1` (`GameEngine.js:419`).
  - **Loop de `reflect`:** `Monster.takeDamage` chama `Player.takeDamage`, que não chama `Monster.takeDamage` de volta — zero risco de recursão infinita.

---

## 3. Auditoria DEV dos 23 Heróis (184 Skills + 23 Modos `[Z]`)
- **🟡 MÉDIO** `src/game/Player.js:154` — **`Player.switchHero` chama `recalculateStats()` antes de resetar `activeStance = 'mode_a'`**: Na troca normal via `socketHandlers.js`, `recalculateStats()` é chamado novamente após carregar inventário (mascarando o problema), mas em qualquer chamada direta a `switchHero` os stats iniciais são calculados com a postura do herói anterior.
- **🟡 MÉDIO** `src/game/CombatSystem.js:578` — **`setTimeout` de `summon_minions`/`decoy_explosion` não valida se o jogador ainda está conectado**: Valida `!player || player.isDead || player.mapId !== mapAtCast`, mas não checa `this.engine.players.has(player.socketId)`. Se o jogador desconectar nos 2.3s seguintes, ainda aplica 1–2 pulsos de dano no mapa.
- **✅ VERIFICADO SEGURO (sem bug):**
  - **Conflitos de Defesas (`undying` / `invulnerable` / `parry` / `reflect` / `shield` / `necro_antiheal`):** Ordem de resolução em `Player.takeDamage` (`Player.js:565`) evita HP negativo ou `NaN`; `necro_antiheal` bloqueia `Player.heal()` sem afetar escudos.
  - **Dashes/Blinks dos 13 heróis de mobilidade:** Todos passam por `CombatSystem.movePlayerSafely` (`CombatSystem.js:413`), com passo de `8px`, verificação `mm.isBlocked` e clamp de bordas do mapa.

---

## 4. Integridade Servidor ↔ Cliente (VFX, Snapshots e Performance)
- **🟠 ALTO** `public/js/scenes/GameScene.js:3253` — **Vazamento visual de `mSprite.timerTag` (Gárgula/Ekkimu) ao morrer ou sair do AOI**: `mSprite.timerTag` é criado dinamicamente em `drawMonsterHpBar`, mas nunca é destruído em `handleMonsterDeath` nem quando o monstro sai do AOI (`rm`). O texto `⏱ XXs CRÍTICO!/REGEN` pode ficar congelado no mapa até recarregar.
- **🟠 ALTO** `src/game/GameEngine.js:274` — **`broadcastWorldState` (delta AOI `d === 1`) pode omitir `specialTimer` / `phaseBar` se não incluídos no diff**: O snapshot `Monster.toSnapshot()` já retorna `specialTimer`, `phaseBar` e `isIntangible`, mas o compactador de delta em `broadcastWorldState` precisa propagar `specialTimer` no diff de monstros para o contador regressivo atualizar a cada segundo no cliente.
- **✅ VERIFICADO SEGURO (Performance):** Com 224 monstros, o loop em `GameEngine.update` usa `SpatialHash` para aggro/separação e o check de `waterZones` só roda dentro de `handleMonsterAttack` (não a 20 Hz por tick).

---

## 5. Plano de Ação Priorizado (Somente 🔴 CRÍTICO e 🟠 ALTO — 1 Prompt Cirúrgico)
1. **🔴 CRÍTICO** `src/game/Monster.js:1162` — **`rule._executedOnce` nunca é resetado em `respawn()` nem no Leash**
2. **🟠 ALTO** `src/game/Monster.js:627` — **Leash / retorno ao spawn (`RETURNING -> IDLE`) não zera estados customizados do boss**
3. **🟠 ALTO** `src/game/GameEngine.js:562` — **Invocações e clones órfãos não são removidos quando o boss pai morre ou reseta**
4. **🟠 ALTO** `src/game/Monster.js:1011` — **`necro_antiheal` (Fetulho Fase 1) não é removido ao dar leash/fugir ou trocar de mapa**
5. **🔴 CRÍTICO** `src/game/GameEngine.js:388` — **`waterTerrainDmgMult` (Afogador) nunca ativa: `MapManager` não expõe `mData.waterZones`**
6. **🟠 ALTO** `src/game/Monster.js:743` — **Liche Ancestral: DoTs (`bleed`/`burn`/`poison`) atravessam a intangibilidade de 20s**
7. **🟠 ALTO** `src/game/GameEngine.js:198` — **Súcubo (`charm_ally_attack`) permite atacar aliados dentro de Safe Zone**
8. **🟠 ALTO** `src/game/Player.js:205` — **`increaseSkillCooldowns` sem teto máximo pode escalar cooldowns exponencialmente**
9. **🟠 ALTO** `public/js/scenes/GameScene.js:3253` — **Vazamento visual de `mSprite.timerTag` (Gárgula/Ekkimu) ao morrer ou sair do AOI**
10. **🟠 ALTO** `src/game/GameEngine.js:274` — **`broadcastWorldState` (delta AOI `d === 1`) pode omitir `specialTimer` / `phaseBar` se não incluídos no diff**
