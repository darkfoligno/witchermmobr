# Auditoria Técnica de VFX — The Witcher MMO 2D

Gerado em: 2026-12-19T00:29:15.443Z (Auditoria somente leitura em `database/local.db`, `public/js/`, `src/game/CombatSystem.js` e `public/assets/vfx/`).

## 1. Mapa do Pipeline Completo de Execução

### Fluxo de um evento `skill_executed` (e ataque básico Slot 1)
1. **Cliente (`castSkill` — `public/js/scenes/GameScene.js:7095–7144`):**
   - Toca animação de ataque do sprite do herói (`${spriteKey}_atk_${facing}`).
   - Se `Number(slot) === 1`: chama imediatamente `this.playWeaponSwing(...)` (`GameScene.js:7124–7130`), que aplica um pulso de escala no herói (`8109–8127`) e desenha arco de corte (`sword/saber/axe/dagger`), flecha (`bow`), nota musical (`lute`), garra (`claw`) ou traço arcano (`magic`, `8265–8276`).
   - Emite `player_cast_skill` ao servidor.
2. **Servidor (`CombatSystem.js:273–1180` & `2278–2309` `buildSkillResult`):**
   - Calcula `fromX = player.x`, `fromY = player.y`, `baseSkillRange = clamp(range, 65, 240)` (`CombatSystem.js:374`), resolve `resolvedTargetId`, `impactX`, `impactY`, `aimAngle = Math.atan2(impactY - fromY, impactX - fromX)` (`1017`).
   - Monta e envia `skill_executed` com `vfx_key: skill.animation_id || 'anim_slash'`, `vfx_config`, `range`, `targetMode`, `aoeRadius`, `fromX/Y`, `targetX/Y`, `targetId`, `angle`, `facing`.
3. **Cliente (`handleSkillExecuted` — `public/js/scenes/GameScene.js:7146–7610`):**
   - Inicia cooldown (`7149`), executa tween de dash/blink se `movedPlayer` (`7155–7180`), ou pulso de escala em `lunge`/`cast`, ou arco `slashG` em `spin` (`7181–7210`).
   - Se `otherPlayers` e `slot === 1`, chama `playWeaponSwing` (`7211–7219`).
   - Resolve `rawAnimKey = PVFX_ALIASES[vfx_key] || vfx_key`, `hasProceduralPvfx` e `pvfxEntry` (`7226–7228`).
   - **Camada Procedural (`VFXManager.playSkillEffect` — `7230–7232`):** roda **apenas** quando `!isBasicAttack && !hasProceduralPvfx && !pvfxEntry` (após correção de disparo duplo do commit `a375cf3`).
   - **Camada `pvfx:` Procedural (`VFXManager.playProceduralCustomPvfx` — `7259–7262`):** para chaves `pvfx:explode/*`, `pvfx:proj/*`, `pvfx:water/*`, `pvfx:fire/*`, `pvfx:shadow/*`.
   - **Camada `pvfx:` Spritesheet (`GameScene.js:7264–7480`):** carrega/toca spritesheet do catálogo `pvfx_catalog.json` em 5 ramos (`projétil`, `line`, `aoe_self/area_target`, `self`, `melee single/nearest`).
   - **Camada `anim_*` RPG Maker (`GameScene.js:7482–7610`):** se não for `pvfx:`, instancia sprite `anim_${animCleanKey}`.

### Chamadas restantes de círculos/bolinhas durante habilidades
- **`VFXManager.js`:** **0** chamadas (`add.circle`, `add.ellipse`, `fillCircle`, `strokeCircle`, `fillEllipse`, `add.particles`, `createEmitter` = **0** após commit `a375cf3`; `createHitSparks` está vazio/no-op).
- **`GameScene.js` (zonas/cúpulas persistentes de combate, fora do `skill_executed`):**
  - `keira_dome` (`GameScene.js:7683`): `this.add.circle(cx, cy - 12, r, 0x63b3ed, 0.14)` (cúpula protetora da Keira).
  - `ground_zone_spawn` fallback (`GameScene.js:7705, 7707`): `this.add.circle(cx, cy, r, 0x9f7aea, 0.18)` e `inner` (armadilha Yrden / zona mágica no chão sem `pvfx:ground/`).
  - `showAoETelegraph` (`GameScene.js:6773`): `circle.strokeCircle(x, y, radius)` (aviso de fora de alcance ao tentar conjurar).
  - `playWeaponSwing` (`GameScene.js:8159–8190`): usa `slashGfx.arc(...)` para corte de lâmina (não é círculo fechado).

## 2. Inventário Técnico das Spritesheets `pvfx:`

Total de efeitos no `pvfx_catalog.json`: **358**

| vfx_key | arquivo | dimensão total | frameW×frameH | frames | FPS | duração (ms) | originX/Y | depth | blendMode | rotaciona com atan2? |
|---|---|---|---|---:|---:|---:|---|---|---|---|
| `pvfx:ambient/broken-wire-sparks` | `assets/vfx/pvfx/ambient/broken-wire-sparks.png` | 320×168 (PNG) | 40×56 | 20 | 14 | 1429 | 20 / 4 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:ambient/candle-flame` | `assets/vfx/pvfx/ambient/candle-flame.png` | 96×40 (PNG) | 12×20 | 16 | 13 | 1231 | 6 / 18 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:ambient/cloud-drift` | `assets/vfx/pvfx/ambient/cloud-drift.png` | 1024×1536 (PNG) | 128×128 | 96 | 13 | 7385 | 64 / 64 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:ambient/crystal-glow` | `assets/vfx/pvfx/ambient/crystal-glow.png` | 256×120 (PNG) | 32×40 | 24 | 13 | 1846 | 16 / 36 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:ambient/dust-motes` | `assets/vfx/pvfx/ambient/dust-motes.png` | 768×384 (PNG) | 96×96 | 32 | 13 | 2462 | 48 / 48 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:ambient/falling-leaves` | `assets/vfx/pvfx/ambient/falling-leaves.png` | 1024×1536 (PNG) | 128×128 | 96 | 14 | 6857 | 64 / 64 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:ambient/fireflies` | `assets/vfx/pvfx/ambient/fireflies.png` | 768×320 (PNG) | 96×64 | 40 | 13 | 3077 | 48 / 32 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:ambient/fog-bank` | `assets/vfx/pvfx/ambient/fog-bank.png` | 1280×840 (PNG) | 160×56 | 120 | 10 | 12000 | 80 / 28 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:ambient/lantern-glow` | `assets/vfx/pvfx/ambient/lantern-glow.png` | 384×180 (PNG) | 48×60 | 24 | 13 | 1846 | 24 / 30 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:ambient/lava-bubbles` | `assets/vfx/pvfx/ambient/lava-bubbles.png` | 512×96 (PNG) | 64×32 | 20 | 13 | 1538 | 32 / 20 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:ambient/magic-motes` | `assets/vfx/pvfx/ambient/magic-motes.png` | 512×192 (PNG) | 64×64 | 24 | 13 | 1846 | 32 / 32 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:ambient/portal-idle` | `assets/vfx/pvfx/ambient/portal-idle.png` | 512×240 (PNG) | 64×80 | 24 | 13 | 1846 | 32 / 76 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:ambient/rain` | `assets/vfx/pvfx/ambient/rain.png` | 1024×384 (PNG) | 128×128 | 24 | 17 | 1412 | 64 / 64 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:ambient/rising-embers` | `assets/vfx/pvfx/ambient/rising-embers.png` | 512×384 (PNG) | 64×96 | 30 | 13 | 2308 | 32 / 96 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:ambient/sandstorm` | `assets/vfx/pvfx/ambient/sandstorm.png` | 1280×360 (PNG) | 160×120 | 24 | 17 | 1412 | 80 / 60 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:ambient/snowfall` | `assets/vfx/pvfx/ambient/snowfall.png` | 1024×1536 (PNG) | 128×128 | 96 | 14 | 6857 | 64 / 64 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:ambient/sunbeams` | `assets/vfx/pvfx/ambient/sunbeams.png` | 1024×384 (PNG) | 128×96 | 30 | 13 | 2308 | 64 / 48 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:ambient/underwater-caustics` | `assets/vfx/pvfx/ambient/underwater-caustics.png` | 1024×384 (PNG) | 128×128 | 24 | 13 | 1846 | 64 / 64 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:ambient/wall-torch` | `assets/vfx/pvfx/ambient/wall-torch.png` | 192×80 (PNG) | 24×40 | 12 | 13 | 923 | 12 / 32 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:ambient/water-sparkle` | `assets/vfx/pvfx/ambient/water-sparkle.png` | 768×144 (PNG) | 96×48 | 24 | 13 | 1846 | 48 / 24 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:ambient/waterfall` | `assets/vfx/pvfx/ambient/waterfall.png` | 384×192 (PNG) | 48×96 | 16 | 13 | 1231 | 24 / 88 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:arcane/arcane-beam` | `assets/vfx/pvfx/arcane/arcane-beam.png` | 1344×64 (PNG) | 168×64 | 8 | 13 | 615 | 18 / 32 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:arcane/arcane-cast` | `assets/vfx/pvfx/arcane/arcane-cast.png` | 512×128 (PNG) | 64×64 | 13 | 14 | 929 | 32 / 34 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:arcane/arcane-orb-projectile` | `assets/vfx/pvfx/arcane/arcane-orb-projectile.png` | 1024×208 (PNG) | 128×52 | 27 | 17 | 1588 | 104 / 26 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:arcane/arcane-rain` | `assets/vfx/pvfx/arcane/arcane-rain.png` | 1024×354 (PNG) | 128×118 | 24 | 17 | 1412 | 64 / 94 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:arcane/blink-dash` | `assets/vfx/pvfx/arcane/blink-dash.png` | 1024×144 (PNG) | 128×48 | 22 | 17 | 1294 | 64 / 24 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:arcane/blink-out` | `assets/vfx/pvfx/arcane/blink-out.png` | 512×240 (PNG) | 64×80 | 19 | 17 | 1118 | 32 / 72 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:arcane/dispel` | `assets/vfx/pvfx/arcane/dispel.png` | 704×300 (PNG) | 88×100 | 17 | 17 | 1000 | 44 / 44 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:arcane/gravity-well` | `assets/vfx/pvfx/arcane/gravity-well.png` | 896×300 (PNG) | 112×100 | 24 | 14 | 1714 | 56 / 50 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:arcane/magic-circle` | `assets/vfx/pvfx/arcane/magic-circle.png` | 768×192 (PNG) | 96×64 | 20 | 13 | 1538 | 48 / 47 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:arcane/mana-shield` | `assets/vfx/pvfx/arcane/mana-shield.png` | 640×228 (PNG) | 80×76 | 20 | 14 | 1429 | 40 / 66 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:arcane/polymorph-poof` | `assets/vfx/pvfx/arcane/polymorph-poof.png` | 512×128 (PNG) | 64×64 | 16 | 17 | 941 | 32 / 34 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:arcane/portal-summon` | `assets/vfx/pvfx/arcane/portal-summon.png` | 864×384 (PNG) | 108×128 | 22 | 13 | 1692 | 54 / 108 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:arcane/rune-trap` | `assets/vfx/pvfx/arcane/rune-trap.png` | 512×144 (PNG) | 64×48 | 19 | 15 | 1267 | 32 / 39 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:arcane/shield-shatter` | `assets/vfx/pvfx/arcane/shield-shatter.png` | 512×192 (PNG) | 64×64 | 17 | 17 | 1000 | 0 / 0 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:arcane/teleport-in` | `assets/vfx/pvfx/arcane/teleport-in.png` | 320×192 (PNG) | 40×64 | 19 | 17 | 1118 | 20 / 57 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:arcane/time-stop` | `assets/vfx/pvfx/arcane/time-stop.png` | 1152×576 (PNG) | 144×144 | 28 | 17 | 1647 | 72 / 68 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:crafting/alchemy-bubbles` | `assets/vfx/pvfx/crafting/alchemy-bubbles.png` | 384×156 (PNG) | 48×52 | 20 | 13 | 1538 | 24 / 43 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:crafting/campfire-sparks` | `assets/vfx/pvfx/crafting/campfire-sparks.png` | 384×162 (PNG) | 48×54 | 20 | 13 | 1538 | 24 / 45 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:crafting/cooking-simmer` | `assets/vfx/pvfx/crafting/cooking-simmer.png` | 384×156 (PNG) | 48×52 | 20 | 13 | 1538 | 24 / 45 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:crafting/craft-complete` | `assets/vfx/pvfx/crafting/craft-complete.png` | 512×192 (PNG) | 64×64 | 18 | 14 | 1286 | 32 / 38 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:crafting/craft-fail-puff` | `assets/vfx/pvfx/crafting/craft-fail-puff.png` | 384×104 (PNG) | 48×52 | 16 | 13 | 1231 | 24 / 38 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:crafting/crop-harvest-pop` | `assets/vfx/pvfx/crafting/crop-harvest-pop.png` | 384×96 (PNG) | 48×48 | 14 | 17 | 824 | 24 / 34 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:crafting/dig-dirt-clods` | `assets/vfx/pvfx/crafting/dig-dirt-clods.png` | 416×96 (PNG) | 52×48 | 14 | 14 | 1000 | 18 / 38 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:crafting/fishing-bobber-splash` | `assets/vfx/pvfx/crafting/fishing-bobber-splash.png` | 432×96 (PNG) | 54×48 | 16 | 17 | 941 | 27 / 36 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:crafting/forge-sparks` | `assets/vfx/pvfx/crafting/forge-sparks.png` | 544×112 (PNG) | 68×56 | 14 | 17 | 824 | 34 / 42 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:crafting/mining-chip` | `assets/vfx/pvfx/crafting/mining-chip.png` | 384×88 (PNG) | 48×44 | 14 | 17 | 824 | 24 / 30 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:crafting/quench-steam` | `assets/vfx/pvfx/crafting/quench-steam.png` | 448×136 (PNG) | 56×68 | 16 | 14 | 1143 | 28 / 56 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:crafting/sickle-grass-cut` | `assets/vfx/pvfx/crafting/sickle-grass-cut.png` | 464×92 (PNG) | 58×46 | 15 | 15 | 1000 | 29 / 32 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:crafting/tree-chop-chips` | `assets/vfx/pvfx/crafting/tree-chop-chips.png` | 512×168 (PNG) | 64×56 | 18 | 17 | 1059 | 20 / 34 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:crafting/watering-splash` | `assets/vfx/pvfx/crafting/watering-splash.png` | 416×138 (PNG) | 52×46 | 18 | 17 | 1059 | 26 / 38 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:emotes/alert-exclaim` | `assets/vfx/pvfx/emotes/alert-exclaim.png` | 288×72 (PNG) | 36×36 | 13 | 14 | 929 | 18 / 32 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:emotes/anger-vein` | `assets/vfx/pvfx/emotes/anger-vein.png` | 272×68 (PNG) | 34×34 | 12 | 14 | 857 | 17 / 17 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:emotes/gloom-cloud` | `assets/vfx/pvfx/emotes/gloom-cloud.png` | 384×144 (PNG) | 48×48 | 24 | 13 | 1846 | 24 / 18 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:emotes/happy-sparkles` | `assets/vfx/pvfx/emotes/happy-sparkles.png` | 384×144 (PNG) | 48×48 | 20 | 13 | 1538 | 24 / 27 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:emotes/heart-break` | `assets/vfx/pvfx/emotes/heart-break.png` | 288×72 (PNG) | 36×36 | 10 | 13 | 769 | 18 / 19 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:emotes/heart-pop` | `assets/vfx/pvfx/emotes/heart-pop.png` | 288×72 (PNG) | 36×36 | 10 | 14 | 714 | 18 / 28 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:emotes/lightbulb-idea` | `assets/vfx/pvfx/emotes/lightbulb-idea.png` | 288×72 (PNG) | 36×36 | 14 | 14 | 1000 | 18 / 31 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:emotes/music-notes` | `assets/vfx/pvfx/emotes/music-notes.png` | 384×144 (PNG) | 48×48 | 24 | 13 | 1846 | 24 / 42 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:emotes/question-mark` | `assets/vfx/pvfx/emotes/question-mark.png` | 288×72 (PNG) | 36×36 | 13 | 13 | 1000 | 18 / 32 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:emotes/shock-lines` | `assets/vfx/pvfx/emotes/shock-lines.png` | 384×96 (PNG) | 48×48 | 9 | 15 | 600 | 24 / 30 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:emotes/sweat-drop` | `assets/vfx/pvfx/emotes/sweat-drop.png` | 272×72 (PNG) | 34×36 | 13 | 14 | 929 | 17 / 27 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:emotes/thinking-dots` | `assets/vfx/pvfx/emotes/thinking-dots.png` | 288×108 (PNG) | 36×36 | 18 | 13 | 1385 | 18 / 31 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:explosions/arcane-burst` | `assets/vfx/pvfx/explosions/arcane-burst.png` | 576×216 (PNG) | 72×72 | 20 | 15 | 1333 | 36 / 38 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:explosions/barrel-explosion` | `assets/vfx/pvfx/explosions/barrel-explosion.png` | 1024×384 (PNG) | 128×128 | 23 | 14 | 1643 | 64 / 116 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:explosions/big-explosion` | `assets/vfx/pvfx/explosions/big-explosion.png` | 1024×384 (PNG) | 128×128 | 18 | 14 | 1286 | 64 / 113 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:explosions/cluster-bomb` | `assets/vfx/pvfx/explosions/cluster-bomb.png` | 1408×544 (PNG) | 176×136 | 31 | 14 | 2214 | 88 / 108 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:explosions/fire-nova` | `assets/vfx/pvfx/explosions/fire-nova.png` | 768×192 (PNG) | 96×64 | 19 | 17 | 1118 | 48 / 44 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:explosions/firework-burst` | `assets/vfx/pvfx/explosions/firework-burst.png` | 512×240 (PNG) | 64×80 | 23 | 15 | 1533 | 32 / 30 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:explosions/frost-explosion` | `assets/vfx/pvfx/explosions/frost-explosion.png` | 1088×416 (PNG) | 136×104 | 25 | 14 | 1786 | 68 / 80 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:explosions/holy-explosion` | `assets/vfx/pvfx/explosions/holy-explosion.png` | 896×336 (PNG) | 112×112 | 18 | 14 | 1286 | 56 / 80 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:explosions/implosion` | `assets/vfx/pvfx/explosions/implosion.png` | 768×384 (PNG) | 96×96 | 28 | 14 | 2000 | 48 / 48 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:explosions/lightning-explosion` | `assets/vfx/pvfx/explosions/lightning-explosion.png` | 896×224 (PNG) | 112×112 | 15 | 17 | 882 | 56 / 56 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:explosions/shadow-explosion` | `assets/vfx/pvfx/explosions/shadow-explosion.png` | 896×336 (PNG) | 112×112 | 17 | 14 | 1214 | 56 / 58 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:explosions/shrapnel-blast` | `assets/vfx/pvfx/explosions/shrapnel-blast.png` | 896×336 (PNG) | 112×112 | 19 | 15 | 1267 | 56 / 82 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:explosions/small-explosion` | `assets/vfx/pvfx/explosions/small-explosion.png` | 512×128 (PNG) | 64×64 | 14 | 17 | 824 | 32 / 57 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:explosions/toxic-explosion` | `assets/vfx/pvfx/explosions/toxic-explosion.png` | 1024×384 (PNG) | 128×96 | 27 | 14 | 1929 | 64 / 82 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:fire/campfire` | `assets/vfx/pvfx/fire/campfire.png` | 320×112 (PNG) | 40×56 | 12 | 13 | 923 | 20 / 50 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:fire/fire-breath` | `assets/vfx/pvfx/fire/fire-breath.png` | 1280×288 (PNG) | 160×96 | 24 | 17 | 1412 | 8 / 50 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:fire/fire-cast` | `assets/vfx/pvfx/fire/fire-cast.png` | 512×128 (PNG) | 64×64 | 15 | 17 | 882 | 32 / 38 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:fire/fire-dash` | `assets/vfx/pvfx/fire/fire-dash.png` | 1024×168 (PNG) | 128×56 | 18 | 14 | 1286 | 64 / 46 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:fire/fire-pillar` | `assets/vfx/pvfx/fire/fire-pillar.png` | 512×336 (PNG) | 64×112 | 24 | 14 | 1714 | 32 / 102 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:fire/fire-tornado` | `assets/vfx/pvfx/fire/fire-tornado.png` | 384×160 (PNG) | 48×80 | 16 | 14 | 1143 | 24 / 74 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:fire/fire-wall` | `assets/vfx/pvfx/fire/fire-wall.png` | 1024×152 (PNG) | 128×76 | 16 | 13 | 1231 | 64 / 68 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:fire/fireball-impact` | `assets/vfx/pvfx/fire/fireball-impact.png` | 768×128 (PNG) | 96×64 | 15 | 14 | 1071 | 72 / 38 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:fire/flame-ring` | `assets/vfx/pvfx/fire/flame-ring.png` | 896×240 (PNG) | 112×80 | 17 | 14 | 1214 | 56 / 60 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:fire/flamethrower` | `assets/vfx/pvfx/fire/flamethrower.png` | 1024×96 (PNG) | 128×48 | 16 | 17 | 941 | 6 / 32 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:fire/ground-flames` | `assets/vfx/pvfx/fire/ground-flames.png` | 512×80 (PNG) | 64×40 | 16 | 13 | 1231 | 32 / 33 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:fire/incinerate` | `assets/vfx/pvfx/fire/incinerate.png` | 512×192 (PNG) | 64×64 | 19 | 14 | 1357 | 22 / 60 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:fire/lava-burst` | `assets/vfx/pvfx/fire/lava-burst.png` | 512×216 (PNG) | 64×72 | 23 | 14 | 1643 | 32 / 62 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:fire/meteor-strike` | `assets/vfx/pvfx/fire/meteor-strike.png` | 768×384 (PNG) | 96×96 | 26 | 17 | 1529 | 47 / 82 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:fire/phoenix-burst` | `assets/vfx/pvfx/fire/phoenix-burst.png` | 1024×336 (PNG) | 128×112 | 22 | 14 | 1571 | 64 / 84 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:holy/angel-feathers` | `assets/vfx/pvfx/holy/angel-feathers.png` | 448×216 (PNG) | 56×72 | 21 | 14 | 1500 | 28 / 17 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:holy/barrier-block` | `assets/vfx/pvfx/holy/barrier-block.png` | 320×112 (PNG) | 40×56 | 16 | 18 | 889 | 0 / 0 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:holy/divine-beam` | `assets/vfx/pvfx/holy/divine-beam.png` | 384×288 (PNG) | 48×96 | 19 | 14 | 1357 | 24 / 88 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:holy/halo-crown` | `assets/vfx/pvfx/holy/halo-crown.png` | 352×150 (PNG) | 44×50 | 24 | 13 | 1846 | 22 / 16 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:holy/holy-cast` | `assets/vfx/pvfx/holy/holy-cast.png` | 512×128 (PNG) | 64×64 | 16 | 17 | 941 | 32 / 28 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:holy/holy-heal` | `assets/vfx/pvfx/holy/holy-heal.png` | 512×288 (PNG) | 64×96 | 21 | 13 | 1615 | 32 / 86 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:holy/holy-nova` | `assets/vfx/pvfx/holy/holy-nova.png` | 1024×432 (PNG) | 128×108 | 25 | 14 | 1786 | 64 / 48 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:holy/holy-smite` | `assets/vfx/pvfx/holy/holy-smite.png` | 640×240 (PNG) | 80×120 | 14 | 13 | 1077 | 40 / 108 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:holy/holy-sword-fall` | `assets/vfx/pvfx/holy/holy-sword-fall.png` | 832×224 (PNG) | 104×112 | 14 | 17 | 824 | 52 / 100 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:holy/purify` | `assets/vfx/pvfx/holy/purify.png` | 480×176 (PNG) | 60×88 | 16 | 14 | 1143 | 30 / 76 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:holy/regen-aura` | `assets/vfx/pvfx/holy/regen-aura.png` | 384×128 (PNG) | 48×64 | 16 | 13 | 1231 | 24 / 57 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:holy/resurrect` | `assets/vfx/pvfx/holy/resurrect.png` | 384×240 (PNG) | 48×80 | 21 | 14 | 1500 | 24 / 72 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:holy/sanctuary` | `assets/vfx/pvfx/holy/sanctuary.png` | 1056×570 (PNG) | 132×114 | 40 | 17 | 2353 | 66 / 80 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:holy/shield-bubble` | `assets/vfx/pvfx/holy/shield-bubble.png` | 576×176 (PNG) | 72×88 | 16 | 13 | 1231 | 36 / 84 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:ice/blizzard` | `assets/vfx/pvfx/ice/blizzard.png` | 640×112 (PNG) | 80×56 | 16 | 14 | 1143 | 40 / 50 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:ice/freeze-encase` | `assets/vfx/pvfx/ice/freeze-encase.png` | 448×192 (PNG) | 56×64 | 20 | 14 | 1429 | 28 / 57 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:ice/frost-armor` | `assets/vfx/pvfx/ice/frost-armor.png` | 480×128 (PNG) | 60×64 | 16 | 13 | 1231 | 30 / 60 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:ice/frost-breath` | `assets/vfx/pvfx/ice/frost-breath.png` | 768×80 (PNG) | 96×40 | 14 | 15 | 933 | 4 / 21 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:ice/frost-nova` | `assets/vfx/pvfx/ice/frost-nova.png` | 960×228 (PNG) | 120×76 | 18 | 13 | 1385 | 60 / 50 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:ice/frozen-ground` | `assets/vfx/pvfx/ice/frozen-ground.png` | 1024×192 (PNG) | 128×64 | 24 | 13 | 1846 | 64 / 32 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:ice/ice-cast` | `assets/vfx/pvfx/ice/ice-cast.png` | 512×128 (PNG) | 64×64 | 16 | 17 | 941 | 32 / 28 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:ice/ice-shatter` | `assets/vfx/pvfx/ice/ice-shatter.png` | 800×192 (PNG) | 100×64 | 23 | 14 | 1643 | 50 / 54 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:ice/ice-spike` | `assets/vfx/pvfx/ice/ice-spike.png` | 768×320 (PNG) | 96×80 | 26 | 14 | 1857 | 46 / 68 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:ice/ice-wall` | `assets/vfx/pvfx/ice/ice-wall.png` | 640×168 (PNG) | 80×56 | 21 | 14 | 1500 | 40 / 48 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:ice/icicle-rain` | `assets/vfx/pvfx/ice/icicle-rain.png` | 1280×416 (PNG) | 160×104 | 25 | 14 | 1786 | 80 / 92 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:ice/snowball-impact` | `assets/vfx/pvfx/ice/snowball-impact.png` | 640×144 (PNG) | 80×48 | 20 | 15 | 1333 | 62 / 26 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:impacts/block-guard` | `assets/vfx/pvfx/impacts/block-guard.png` | 384×120 (PNG) | 48×60 | 10 | 17 | 588 | 22 / 26 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:impacts/blood-splat` | `assets/vfx/pvfx/impacts/blood-splat.png` | 1024×240 (PNG) | 128×120 | 16 | 14 | 1143 | 28 / 62 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:impacts/crater-impact` | `assets/vfx/pvfx/impacts/crater-impact.png` | 768×192 (PNG) | 96×64 | 17 | 14 | 1214 | 48 / 40 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:impacts/crit-hit` | `assets/vfx/pvfx/impacts/crit-hit.png` | 768×160 (PNG) | 96×80 | 11 | 14 | 786 | 48 / 40 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:impacts/death-poof` | `assets/vfx/pvfx/impacts/death-poof.png` | 384×96 (PNG) | 48×48 | 13 | 14 | 929 | 24 / 28 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:impacts/ground-slam` | `assets/vfx/pvfx/impacts/ground-slam.png` | 1024×192 (PNG) | 128×64 | 19 | 14 | 1357 | 64 / 44 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:impacts/hit-spark` | `assets/vfx/pvfx/impacts/hit-spark.png` | 512×64 (PNG) | 64×64 | 8 | 13 | 615 | 32 / 32 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:impacts/magic-hit` | `assets/vfx/pvfx/impacts/magic-hit.png` | 384×96 (PNG) | 48×48 | 14 | 17 | 824 | 24 / 24 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:impacts/metal-clang` | `assets/vfx/pvfx/impacts/metal-clang.png` | 464×88 (PNG) | 58×44 | 13 | 17 | 765 | 24 / 26 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:impacts/parry` | `assets/vfx/pvfx/impacts/parry.png` | 768×160 (PNG) | 96×80 | 13 | 17 | 765 | 48 / 38 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:impacts/punch-hit` | `assets/vfx/pvfx/impacts/punch-hit.png` | 384×80 (PNG) | 48×40 | 11 | 17 | 647 | 17 / 21 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:impacts/rock-shatter` | `assets/vfx/pvfx/impacts/rock-shatter.png` | 512×168 (PNG) | 64×56 | 18 | 17 | 1059 | 30 / 44 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:impacts/shockwave-ring` | `assets/vfx/pvfx/impacts/shockwave-ring.png` | 960×104 (PNG) | 120×52 | 16 | 14 | 1143 | 60 / 30 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:impacts/slime-splat` | `assets/vfx/pvfx/impacts/slime-splat.png` | 512×88 (PNG) | 64×44 | 16 | 14 | 1143 | 32 / 36 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:impacts/wood-splinter` | `assets/vfx/pvfx/impacts/wood-splinter.png` | 400×80 (PNG) | 50×40 | 14 | 17 | 824 | 22 / 26 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:lightning/arc-discharge` | `assets/vfx/pvfx/lightning/arc-discharge.png` | 800×132 (PNG) | 100×66 | 14 | 17 | 824 | 50 / 36 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:lightning/ball-lightning` | `assets/vfx/pvfx/lightning/ball-lightning.png` | 768×144 (PNG) | 96×48 | 20 | 17 | 1176 | 0 / 24 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:lightning/chain-lightning` | `assets/vfx/pvfx/lightning/chain-lightning.png` | 1440×144 (PNG) | 180×72 | 14 | 14 | 1000 | 10 / 40 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:lightning/lightning-cast` | `assets/vfx/pvfx/lightning/lightning-cast.png` | 512×128 (PNG) | 64×64 | 15 | 17 | 882 | 32 / 32 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:lightning/lightning-dash` | `assets/vfx/pvfx/lightning/lightning-dash.png` | 1008×120 (PNG) | 126×60 | 11 | 17 | 647 | 12 / 32 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:lightning/lightning-strike` | `assets/vfx/pvfx/lightning/lightning-strike.png` | 768×384 (PNG) | 96×128 | 18 | 13 | 1385 | 38 / 118 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:lightning/lightning-whip` | `assets/vfx/pvfx/lightning/lightning-whip.png` | 1104×176 (PNG) | 138×88 | 14 | 17 | 824 | 14 / 44 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:lightning/static-burst` | `assets/vfx/pvfx/lightning/static-burst.png` | 896×224 (PNG) | 112×112 | 13 | 17 | 765 | 56 / 58 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:lightning/storm-field` | `assets/vfx/pvfx/lightning/storm-field.png` | 992×387 (PNG) | 124×129 | 24 | 17 | 1412 | 62 / 95 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:lightning/thunder-cloud` | `assets/vfx/pvfx/lightning/thunder-cloud.png` | 448×216 (PNG) | 56×72 | 24 | 14 | 1714 | 28 / 69 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:lightning/thunderclap` | `assets/vfx/pvfx/lightning/thunderclap.png` | 1024×224 (PNG) | 128×112 | 11 | 17 | 647 | 64 / 72 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:melee/axe-smear` | `assets/vfx/pvfx/melee/axe-smear.png` | 1024×208 (PNG) | 128×104 | 9 | 13 | 692 | 66 / 50 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:melee/dagger-slash` | `assets/vfx/pvfx/melee/dagger-slash.png` | 336×40 (PNG) | 48×40 | 7 | 17 | 412 | 22 / 20 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:melee/greatsword-sweep` | `assets/vfx/pvfx/melee/greatsword-sweep.png` | 832×128 (PNG) | 104×64 | 15 | 14 | 1071 | 52 / 34 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:melee/hammer-smash` | `assets/vfx/pvfx/melee/hammer-smash.png` | 672×112 (PNG) | 84×56 | 15 | 17 | 882 | 44 / 44 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:melee/quickdraw-slash` | `assets/vfx/pvfx/melee/quickdraw-slash.png` | 832×128 (PNG) | 104×64 | 11 | 14 | 786 | 52 / 32 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:melee/rapier-flurry` | `assets/vfx/pvfx/melee/rapier-flurry.png` | 512×96 (PNG) | 64×48 | 16 | 17 | 941 | 6 / 24 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:melee/scythe-reap` | `assets/vfx/pvfx/melee/scythe-reap.png` | 768×184 (PNG) | 96×92 | 16 | 14 | 1143 | 44 / 58 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:melee/shadow-claw` | `assets/vfx/pvfx/melee/shadow-claw.png` | 448×112 (PNG) | 56×56 | 12 | 20 | 600 | 28 / 28 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:melee/shield-bash` | `assets/vfx/pvfx/melee/shield-bash.png` | 576×104 (PNG) | 72×52 | 16 | 17 | 941 | 14 / 28 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:melee/spear-thrust` | `assets/vfx/pvfx/melee/spear-thrust.png` | 576×64 (PNG) | 72×32 | 10 | 17 | 588 | 12 / 16 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:melee/spin-slash` | `assets/vfx/pvfx/melee/spin-slash.png` | 960×144 (PNG) | 120×72 | 14 | 17 | 824 | 60 / 34 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:melee/sword-combo` | `assets/vfx/pvfx/melee/sword-combo.png` | 832×128 (PNG) | 104×64 | 14 | 14 | 1000 | 52 / 30 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:melee/uppercut` | `assets/vfx/pvfx/melee/uppercut.png` | 384×152 (PNG) | 48×76 | 10 | 17 | 588 | 24 / 62 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:melee/whip-crack` | `assets/vfx/pvfx/melee/whip-crack.png` | 768×40 (PNG) | 96×40 | 8 | 17 | 471 | 5 / 22 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:movement/air-dash-burst` | `assets/vfx/pvfx/movement/air-dash-burst.png` | 608×112 (PNG) | 76×56 | 9 | 17 | 529 | 20 / 28 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:movement/dodge-roll-whoosh` | `assets/vfx/pvfx/movement/dodge-roll-whoosh.png` | 624×116 (PNG) | 78×58 | 10 | 17 | 588 | 39 / 46 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:movement/double-jump-ring` | `assets/vfx/pvfx/movement/double-jump-ring.png` | 448×72 (PNG) | 56×36 | 9 | 17 | 529 | 28 / 21 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:movement/footstep-puff` | `assets/vfx/pvfx/movement/footstep-puff.png` | 304×56 (PNG) | 38×28 | 9 | 17 | 529 | 28 / 23 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:movement/grapple-snap` | `assets/vfx/pvfx/movement/grapple-snap.png` | 432×108 (PNG) | 54×54 | 10 | 18 | 556 | 27 / 27 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:movement/ground-slide-trail` | `assets/vfx/pvfx/movement/ground-slide-trail.png` | 592×84 (PNG) | 74×42 | 16 | 17 | 941 | 60 / 36 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:movement/knockback-trail` | `assets/vfx/pvfx/movement/knockback-trail.png` | 464×84 (PNG) | 58×42 | 16 | 18 | 889 | 42 / 21 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:movement/ledge-grab-puff` | `assets/vfx/pvfx/movement/ledge-grab-puff.png` | 304×72 (PNG) | 38×36 | 9 | 17 | 529 | 19 / 14 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:movement/skid-dust` | `assets/vfx/pvfx/movement/skid-dust.png` | 464×72 (PNG) | 58×36 | 12 | 17 | 706 | 44 / 30 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:movement/speed-lines` | `assets/vfx/pvfx/movement/speed-lines.png` | 624×112 (PNG) | 78×56 | 12 | 20 | 600 | 39 / 28 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:movement/super-jump-launch` | `assets/vfx/pvfx/movement/super-jump-launch.png` | 480×156 (PNG) | 60×78 | 11 | 17 | 647 | 30 / 66 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:movement/swim-kick-bubbles` | `assets/vfx/pvfx/movement/swim-kick-bubbles.png` | 416×112 (PNG) | 52×56 | 15 | 15 | 1000 | 26 / 44 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:movement/wall-jump-kick` | `assets/vfx/pvfx/movement/wall-jump-kick.png` | 432×108 (PNG) | 54×54 | 10 | 17 | 588 | 10 / 35 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:movement/wall-slide-sparks` | `assets/vfx/pvfx/movement/wall-slide-sparks.png` | 256×80 (PNG) | 32×40 | 12 | 17 | 706 | 26 / 18 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:movement/water-dive-splash` | `assets/vfx/pvfx/movement/water-dive-splash.png` | 608×132 (PNG) | 76×66 | 16 | 15 | 1067 | 38 / 52 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:movement/water-surface-ripples` | `assets/vfx/pvfx/movement/water-surface-ripples.png` | 448×72 (PNG) | 56×36 | 16 | 13 | 1231 | 28 / 19 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:nature/acid-spit` | `assets/vfx/pvfx/nature/acid-spit.png` | 640×120 (PNG) | 80×40 | 20 | 17 | 1176 | 74 / 26 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:nature/acid-splash` | `assets/vfx/pvfx/nature/acid-splash.png` | 768×288 (PNG) | 96×72 | 27 | 14 | 1929 | 48 / 64 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:nature/bloom-heal` | `assets/vfx/pvfx/nature/bloom-heal.png` | 448×192 (PNG) | 56×64 | 22 | 14 | 1571 | 28 / 55 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:nature/boulder-toss` | `assets/vfx/pvfx/nature/boulder-toss.png` | 640×168 (PNG) | 80×56 | 22 | 15 | 1467 | 50 / 46 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:nature/earth-spike` | `assets/vfx/pvfx/nature/earth-spike.png` | 1024×192 (PNG) | 128×64 | 22 | 14 | 1571 | 62 / 54 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:nature/fissure` | `assets/vfx/pvfx/nature/fissure.png` | 896×120 (PNG) | 112×40 | 21 | 17 | 1235 | 8 / 27 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:nature/leaf-storm` | `assets/vfx/pvfx/nature/leaf-storm.png` | 640×168 (PNG) | 80×56 | 18 | 15 | 1200 | 0 / 0 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:nature/mud-splash` | `assets/vfx/pvfx/nature/mud-splash.png` | 640×256 (PNG) | 80×64 | 26 | 14 | 1857 | 40 / 50 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:nature/nature-cast` | `assets/vfx/pvfx/nature/nature-cast.png` | 512×128 (PNG) | 64×64 | 13 | 14 | 929 | 32 / 36 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:nature/poison-cloud` | `assets/vfx/pvfx/nature/poison-cloud.png` | 512×144 (PNG) | 64×48 | 24 | 13 | 1846 | 32 / 45 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:nature/pollen-drift` | `assets/vfx/pvfx/nature/pollen-drift.png` | 512×384 (PNG) | 64×96 | 32 | 13 | 2462 | 32 / 92 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:nature/quicksand` | `assets/vfx/pvfx/nature/quicksand.png` | 896×180 (PNG) | 112×60 | 24 | 13 | 1846 | 56 / 28 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:nature/rockfall` | `assets/vfx/pvfx/nature/rockfall.png` | 1024×536 (PNG) | 128×134 | 31 | 14 | 2214 | 64 / 122 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:nature/spore-burst` | `assets/vfx/pvfx/nature/spore-burst.png` | 512×168 (PNG) | 64×56 | 20 | 14 | 1429 | 32 / 52 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:nature/sprout-burst` | `assets/vfx/pvfx/nature/sprout-burst.png` | 512×224 (PNG) | 64×56 | 30 | 14 | 2143 | 32 / 48 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:nature/thorn-wall` | `assets/vfx/pvfx/nature/thorn-wall.png` | 1024×280 (PNG) | 128×70 | 27 | 14 | 1929 | 64 / 60 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:nature/vine-snare` | `assets/vfx/pvfx/nature/vine-snare.png` | 448×168 (PNG) | 56×56 | 19 | 14 | 1357 | 28 / 46 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:projectiles/acid-glob-flight` | `assets/vfx/pvfx/projectiles/acid-glob-flight.png` | 416×38 (PNG) | 52×38 | 8 | 14 | 571 | 38 / 16 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:projectiles/acid-glob-impact` | `assets/vfx/pvfx/projectiles/acid-glob-impact.png` | 640×180 (PNG) | 80×60 | 21 | 14 | 1500 | 38 / 48 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:projectiles/arcane-bolt-flight` | `assets/vfx/pvfx/projectiles/arcane-bolt-flight.png` | 544×32 (PNG) | 68×32 | 8 | 17 | 471 | 50 / 16 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:projectiles/arcane-bolt-impact` | `assets/vfx/pvfx/projectiles/arcane-bolt-impact.png` | 528×128 (PNG) | 66×64 | 15 | 17 | 882 | 40 / 32 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:projectiles/arrow-flight` | `assets/vfx/pvfx/projectiles/arrow-flight.png` | 408×15 (PNG) | 51×15 | 8 | 17 | 471 | 45 / 7 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:projectiles/arrow-impact` | `assets/vfx/pvfx/projectiles/arrow-impact.png` | 512×96 (PNG) | 64×32 | 17 | 17 | 1000 | 50 / 17 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:projectiles/bone-spear-flight` | `assets/vfx/pvfx/projectiles/bone-spear-flight.png` | 560×32 (PNG) | 70×32 | 8 | 14 | 571 | 50 / 16 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:projectiles/bone-spear-impact` | `assets/vfx/pvfx/projectiles/bone-spear-impact.png` | 576×136 (PNG) | 72×68 | 15 | 14 | 1071 | 49 / 31 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:projectiles/fireball-flight` | `assets/vfx/pvfx/projectiles/fireball-flight.png` | 432×32 (PNG) | 72×32 | 6 | 14 | 429 | 58 / 16 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:projectiles/fireball-impact` | `assets/vfx/pvfx/projectiles/fireball-impact.png` | 512×112 (PNG) | 64×56 | 13 | 14 | 929 | 42 / 32 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:projectiles/holy-lance-flight` | `assets/vfx/pvfx/projectiles/holy-lance-flight.png` | 576×28 (PNG) | 72×28 | 8 | 14 | 571 | 64 / 14 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:projectiles/holy-lance-impact` | `assets/vfx/pvfx/projectiles/holy-lance-impact.png` | 576×216 (PNG) | 72×72 | 17 | 14 | 1214 | 46 / 34 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:projectiles/ice-shard` | `assets/vfx/pvfx/projectiles/ice-shard.png` | 896×144 (PNG) | 112×48 | 19 | 14 | 1357 | 92 / 24 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:projectiles/ice-shard-flight` | `assets/vfx/pvfx/projectiles/ice-shard-flight.png` | 408×32 (PNG) | 68×32 | 6 | 14 | 429 | 50 / 16 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:projectiles/ice-shard-impact` | `assets/vfx/pvfx/projectiles/ice-shard-impact.png` | 560×132 (PNG) | 70×66 | 14 | 14 | 1000 | 48 / 31 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:projectiles/lightning-bolt-flight` | `assets/vfx/pvfx/projectiles/lightning-bolt-flight.png` | 576×64 (PNG) | 72×32 | 10 | 17 | 588 | 58 / 16 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:projectiles/lightning-bolt-impact` | `assets/vfx/pvfx/projectiles/lightning-bolt-impact.png` | 512×128 (PNG) | 64×64 | 12 | 17 | 706 | 42 / 32 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:projectiles/magic-missile` | `assets/vfx/pvfx/projectiles/magic-missile.png` | 1248×240 (PNG) | 156×60 | 28 | 14 | 2000 | 128 / 30 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:projectiles/poison-dart` | `assets/vfx/pvfx/projectiles/poison-dart.png` | 768×120 (PNG) | 96×40 | 18 | 17 | 1059 | 80 / 18 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:projectiles/shadow-bolt-flight` | `assets/vfx/pvfx/projectiles/shadow-bolt-flight.png` | 408×32 (PNG) | 68×32 | 6 | 14 | 429 | 50 / 16 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:projectiles/shadow-bolt-impact` | `assets/vfx/pvfx/projectiles/shadow-bolt-impact.png` | 528×124 (PNG) | 66×62 | 14 | 14 | 1000 | 42 / 31 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:projectiles/shuriken-flight` | `assets/vfx/pvfx/projectiles/shuriken-flight.png` | 288×24 (PNG) | 36×24 | 8 | 17 | 471 | 22 / 12 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:projectiles/shuriken-impact` | `assets/vfx/pvfx/projectiles/shuriken-impact.png` | 368×96 (PNG) | 46×48 | 12 | 17 | 706 | 34 / 18 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:projectiles/thorn-shot-flight` | `assets/vfx/pvfx/projectiles/thorn-shot-flight.png` | 512×28 (PNG) | 64×28 | 8 | 14 | 571 | 46 / 14 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:projectiles/thorn-shot-impact` | `assets/vfx/pvfx/projectiles/thorn-shot-impact.png` | 512×120 (PNG) | 64×40 | 17 | 14 | 1214 | 46 / 16 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:projectiles/water-bolt-flight` | `assets/vfx/pvfx/projectiles/water-bolt-flight.png` | 336×28 (PNG) | 56×28 | 6 | 14 | 429 | 40 / 14 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:projectiles/water-bolt-impact` | `assets/vfx/pvfx/projectiles/water-bolt-impact.png` | 576×156 (PNG) | 72×52 | 18 | 14 | 1286 | 50 / 26 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:scifi/bullet-impact` | `assets/vfx/pvfx/scifi/bullet-impact.png` | 448×96 (PNG) | 56×48 | 13 | 17 | 765 | 42 / 26 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:scifi/bullet-tracer` | `assets/vfx/pvfx/scifi/bullet-tracer.png` | 448×16 (PNG) | 56×16 | 8 | 17 | 471 | 46 / 8 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:scifi/cloak-shimmer` | `assets/vfx/pvfx/scifi/cloak-shimmer.png` | 384×216 (PNG) | 48×72 | 24 | 14 | 1714 | 22 / 69 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:scifi/drone-thruster` | `assets/vfx/pvfx/scifi/drone-thruster.png` | 192×80 (PNG) | 24×40 | 12 | 17 | 706 | 12 / 9 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:scifi/emp-pulse` | `assets/vfx/pvfx/scifi/emp-pulse.png` | 960×240 (PNG) | 120×120 | 14 | 17 | 824 | 60 / 60 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:scifi/energy-shield` | `assets/vfx/pvfx/scifi/energy-shield.png` | 704×128 (PNG) | 88×64 | 16 | 13 | 1231 | 44 / 57 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:scifi/hologram-glitch` | `assets/vfx/pvfx/scifi/hologram-glitch.png` | 384×128 (PNG) | 48×64 | 16 | 13 | 1231 | 24 / 60 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:scifi/laser-beam` | `assets/vfx/pvfx/scifi/laser-beam.png` | 1024×24 (PNG) | 128×24 | 8 | 17 | 471 | 12 / 12 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:scifi/laser-impact` | `assets/vfx/pvfx/scifi/laser-impact.png` | 640×168 (PNG) | 80×56 | 18 | 17 | 1059 | 64 / 30 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:scifi/laser-sword-slash` | `assets/vfx/pvfx/scifi/laser-sword-slash.png` | 768×160 (PNG) | 96×80 | 10 | 17 | 588 | 48 / 37 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:scifi/mech-explosion` | `assets/vfx/pvfx/scifi/mech-explosion.png` | 960×384 (PNG) | 120×128 | 19 | 14 | 1357 | 60 / 119 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:scifi/muzzle-flash` | `assets/vfx/pvfx/scifi/muzzle-flash.png` | 320×56 (PNG) | 40×28 | 10 | 17 | 588 | 3 / 15 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:scifi/plasma-bolt-flight` | `assets/vfx/pvfx/scifi/plasma-bolt-flight.png` | 576×28 (PNG) | 72×28 | 8 | 17 | 471 | 65 / 14 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:scifi/plasma-impact` | `assets/vfx/pvfx/scifi/plasma-impact.png` | 704×192 (PNG) | 88×64 | 18 | 17 | 1059 | 54 / 32 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:scifi/railgun-shot` | `assets/vfx/pvfx/scifi/railgun-shot.png` | 1280×64 (PNG) | 160×32 | 15 | 17 | 882 | 9 / 16 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:scifi/rocket-exhaust` | `assets/vfx/pvfx/scifi/rocket-exhaust.png` | 768×40 (PNG) | 96×40 | 8 | 17 | 471 | 90 / 20 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:scifi/scanner-sweep` | `assets/vfx/pvfx/scifi/scanner-sweep.png` | 832×192 (PNG) | 104×64 | 24 | 14 | 1714 | 52 / 30 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:scifi/shield-hit` | `assets/vfx/pvfx/scifi/shield-hit.png` | 704×128 (PNG) | 88×64 | 12 | 17 | 706 | 44 / 57 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:scifi/shotgun-blast` | `assets/vfx/pvfx/scifi/shotgun-blast.png` | 576×88 (PNG) | 72×44 | 15 | 17 | 882 | 3 / 25 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:scifi/teleport-beam` | `assets/vfx/pvfx/scifi/teleport-beam.png` | 384×144 (PNG) | 48×72 | 13 | 17 | 765 | 24 / 66 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:scifi/warp-jump` | `assets/vfx/pvfx/scifi/warp-jump.png` | 512×192 (PNG) | 64×96 | 13 | 17 | 765 | 32 / 88 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:shadow/blood-nova` | `assets/vfx/pvfx/shadow/blood-nova.png` | 768×192 (PNG) | 96×96 | 16 | 14 | 1143 | 48 / 48 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:shadow/blood-slash` | `assets/vfx/pvfx/shadow/blood-slash.png` | 640×160 (PNG) | 80×80 | 15 | 15 | 1000 | 40 / 42 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:shadow/bone-shatter` | `assets/vfx/pvfx/shadow/bone-shatter.png` | 512×128 (PNG) | 64×64 | 16 | 14 | 1143 | 32 / 34 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:shadow/bone-spike-erupt` | `assets/vfx/pvfx/shadow/bone-spike-erupt.png` | 512×128 (PNG) | 64×64 | 16 | 14 | 1143 | 32 / 52 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:shadow/crimson-mist` | `assets/vfx/pvfx/shadow/crimson-mist.png` | 1024×260 (PNG) | 128×52 | 36 | 13 | 2769 | 0 / 50 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:shadow/curse` | `assets/vfx/pvfx/shadow/curse.png` | 768×448 (PNG) | 96×112 | 28 | 13 | 2154 | 48 / 66 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:shadow/dark-mist` | `assets/vfx/pvfx/shadow/dark-mist.png` | 1024×260 (PNG) | 128×52 | 36 | 13 | 2769 | 0 / 50 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:shadow/doom-mark` | `assets/vfx/pvfx/shadow/doom-mark.png` | 352×201 (PNG) | 44×67 | 20 | 13 | 1538 | 22 / 24 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:shadow/ghost-wisp` | `assets/vfx/pvfx/shadow/ghost-wisp.png` | 384×96 (PNG) | 48×48 | 16 | 13 | 1231 | 24 / 30 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:shadow/grave-rise` | `assets/vfx/pvfx/shadow/grave-rise.png` | 512×192 (PNG) | 64×64 | 17 | 14 | 1214 | 32 / 52 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:shadow/hex-sigil` | `assets/vfx/pvfx/shadow/hex-sigil.png` | 512×198 (PNG) | 64×66 | 22 | 14 | 1571 | 32 / 36 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:shadow/necro-summon-circle` | `assets/vfx/pvfx/shadow/necro-summon-circle.png` | 768×240 (PNG) | 96×80 | 19 | 13 | 1462 | 48 / 60 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:shadow/shadow-bolt` | `assets/vfx/pvfx/shadow/shadow-bolt.png` | 896×168 (PNG) | 112×56 | 19 | 14 | 1357 | 86 / 30 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:shadow/shadow-burst` | `assets/vfx/pvfx/shadow/shadow-burst.png` | 896×216 (PNG) | 112×108 | 14 | 14 | 1000 | 56 / 54 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:shadow/shadow-cast` | `assets/vfx/pvfx/shadow/shadow-cast.png` | 512×128 (PNG) | 64×64 | 13 | 14 | 929 | 32 / 36 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:shadow/shadow-spikes` | `assets/vfx/pvfx/shadow/shadow-spikes.png` | 1088×192 (PNG) | 136×64 | 22 | 14 | 1571 | 68 / 56 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:shadow/shadow-step` | `assets/vfx/pvfx/shadow/shadow-step.png` | 768×180 (PNG) | 96×60 | 22 | 14 | 1571 | 48 / 50 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:shadow/shadow-tendrils` | `assets/vfx/pvfx/shadow/shadow-tendrils.png` | 512×168 (PNG) | 64×56 | 21 | 14 | 1500 | 32 / 46 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:shadow/soul-drain` | `assets/vfx/pvfx/shadow/soul-drain.png` | 768×144 (PNG) | 96×48 | 23 | 15 | 1533 | 0 / 0 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:shadow/soul-harvest` | `assets/vfx/pvfx/shadow/soul-harvest.png` | 640×240 (PNG) | 80×80 | 17 | 15 | 1133 | 40 / 40 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:shadow/spectral-chains` | `assets/vfx/pvfx/shadow/spectral-chains.png` | 640×240 (PNG) | 80×80 | 17 | 14 | 1214 | 40 / 40 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:shadow/void-implosion` | `assets/vfx/pvfx/shadow/void-implosion.png` | 768×288 (PNG) | 96×96 | 21 | 14 | 1500 | 48 / 48 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:shadow/void-rift` | `assets/vfx/pvfx/shadow/void-rift.png` | 512×282 (PNG) | 64×94 | 24 | 13 | 1846 | 32 / 47 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:smoke/ash-drift` | `assets/vfx/pvfx/smoke/ash-drift.png` | 1024×1024 (PNG) | 128×128 | 64 | 14 | 4571 | 64 / 64 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:smoke/chimney-smoke` | `assets/vfx/pvfx/smoke/chimney-smoke.png` | 488×192 (PNG) | 61×64 | 24 | 13 | 1846 | 12 / 61 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:smoke/dash-dust` | `assets/vfx/pvfx/smoke/dash-dust.png` | 544×64 (PNG) | 68×32 | 13 | 17 | 765 | 24 / 28 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:smoke/dust-puff` | `assets/vfx/pvfx/smoke/dust-puff.png` | 576×80 (PNG) | 72×40 | 14 | 14 | 1000 | 36 / 33 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:smoke/gunpowder-smoke` | `assets/vfx/pvfx/smoke/gunpowder-smoke.png` | 512×112 (PNG) | 64×56 | 15 | 17 | 882 | 10 / 30 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:smoke/landing-dust` | `assets/vfx/pvfx/smoke/landing-dust.png` | 704×92 (PNG) | 88×46 | 12 | 14 | 857 | 44 / 40 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:smoke/oil-smoke` | `assets/vfx/pvfx/smoke/oil-smoke.png` | 512×240 (PNG) | 64×80 | 24 | 13 | 1846 | 32 / 74 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:smoke/smoke-bomb` | `assets/vfx/pvfx/smoke/smoke-bomb.png` | 512×168 (PNG) | 64×56 | 21 | 14 | 1500 | 32 / 50 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:smoke/smoke-screen` | `assets/vfx/pvfx/smoke/smoke-screen.png` | 1344×252 (PNG) | 168×84 | 22 | 13 | 1692 | 84 / 80 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:smoke/soot-burst` | `assets/vfx/pvfx/smoke/soot-burst.png` | 592×124 (PNG) | 74×62 | 13 | 14 | 929 | 19 / 33 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:smoke/steam-burst` | `assets/vfx/pvfx/smoke/steam-burst.png` | 544×112 (PNG) | 68×56 | 15 | 17 | 882 | 8 / 29 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:smoke/steam-vent` | `assets/vfx/pvfx/smoke/steam-vent.png` | 384×288 (PNG) | 48×72 | 30 | 13 | 2308 | 14 / 68 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:status/berserk` | `assets/vfx/pvfx/status/berserk.png` | 448×128 (PNG) | 56×64 | 16 | 14 | 1143 | 28 / 61 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:status/bleeding` | `assets/vfx/pvfx/status/bleeding.png` | 320×168 (PNG) | 40×56 | 20 | 13 | 1538 | 20 / 49 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:status/blessed` | `assets/vfx/pvfx/status/blessed.png` | 384×128 (PNG) | 48×64 | 16 | 13 | 1231 | 24 / 58 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:status/burning-aura` | `assets/vfx/pvfx/status/burning-aura.png` | 384×128 (PNG) | 48×64 | 12 | 13 | 923 | 24 / 54 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:status/charm-hearts` | `assets/vfx/pvfx/status/charm-hearts.png` | 320×120 (PNG) | 40×40 | 20 | 13 | 1538 | 20 / 23 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:status/confused` | `assets/vfx/pvfx/status/confused.png` | 400×104 (PNG) | 50×52 | 16 | 13 | 1231 | 25 / 48 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:status/electrified` | `assets/vfx/pvfx/status/electrified.png` | 384×112 (PNG) | 48×56 | 14 | 15 | 933 | 24 / 47 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:status/frozen-chill` | `assets/vfx/pvfx/status/frozen-chill.png` | 320×96 (PNG) | 40×48 | 14 | 14 | 1000 | 20 / 42 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:status/haste` | `assets/vfx/pvfx/status/haste.png` | 576×104 (PNG) | 72×52 | 16 | 17 | 941 | 48 / 47 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:status/petrified` | `assets/vfx/pvfx/status/petrified.png` | 576×162 (PNG) | 72×54 | 17 | 14 | 1214 | 36 / 48 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:status/poisoned` | `assets/vfx/pvfx/status/poisoned.png` | 512×240 (PNG) | 64×80 | 18 | 13 | 1385 | 32 / 72 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:status/power-up-aura` | `assets/vfx/pvfx/status/power-up-aura.png` | 448×112 (PNG) | 56×56 | 14 | 14 | 1000 | 28 / 50 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:status/silenced` | `assets/vfx/pvfx/status/silenced.png` | 416×92 (PNG) | 52×46 | 16 | 13 | 1231 | 26 / 22 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:status/sleep` | `assets/vfx/pvfx/status/sleep.png` | 320×192 (PNG) | 40×48 | 30 | 13 | 2308 | 12 / 46 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:status/slowed` | `assets/vfx/pvfx/status/slowed.png` | 384×112 (PNG) | 48×56 | 16 | 13 | 1231 | 24 / 50 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:status/soaked` | `assets/vfx/pvfx/status/soaked.png` | 384×112 (PNG) | 48×56 | 16 | 13 | 1231 | 24 / 50 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:status/stun-stars` | `assets/vfx/pvfx/status/stun-stars.png` | 384×64 (PNG) | 48×32 | 16 | 13 | 1231 | 24 / 16 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:status/target-mark` | `assets/vfx/pvfx/status/target-mark.png` | 544×136 (PNG) | 68×68 | 16 | 17 | 941 | 34 / 34 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:telegraphs/aoe-circle-loop` | `assets/vfx/pvfx/telegraphs/aoe-circle-loop.png` | 768×186 (PNG) | 96×62 | 24 | 14 | 1714 | 48 / 31 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:telegraphs/aoe-circle-warn` | `assets/vfx/pvfx/telegraphs/aoe-circle-warn.png` | 768×192 (PNG) | 96×64 | 19 | 15 | 1267 | 48 / 32 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:telegraphs/aoe-cone-warn` | `assets/vfx/pvfx/telegraphs/aoe-cone-warn.png` | 768×294 (PNG) | 96×98 | 19 | 15 | 1267 | 14 / 49 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:telegraphs/aoe-cross-warn` | `assets/vfx/pvfx/telegraphs/aoe-cross-warn.png` | 896×228 (PNG) | 112×76 | 19 | 15 | 1267 | 56 / 38 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:telegraphs/aoe-line-warn` | `assets/vfx/pvfx/telegraphs/aoe-line-warn.png` | 1024×192 (PNG) | 128×64 | 19 | 15 | 1267 | 14 / 32 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:telegraphs/aoe-ring-donut` | `assets/vfx/pvfx/telegraphs/aoe-ring-donut.png` | 896×216 (PNG) | 112×72 | 19 | 15 | 1267 | 56 / 36 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:telegraphs/attack-glint` | `assets/vfx/pvfx/telegraphs/attack-glint.png` | 384×96 (PNG) | 48×48 | 12 | 17 | 706 | 24 / 24 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:telegraphs/boss-roar-wave` | `assets/vfx/pvfx/telegraphs/boss-roar-wave.png` | 1024×208 (PNG) | 128×104 | 15 | 14 | 1071 | 64 / 58 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:telegraphs/danger-exclamation` | `assets/vfx/pvfx/telegraphs/danger-exclamation.png` | 384×96 (PNG) | 48×48 | 12 | 17 | 706 | 24 / 28 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:telegraphs/enrage-flare` | `assets/vfx/pvfx/telegraphs/enrage-flare.png` | 512×128 (PNG) | 64×64 | 12 | 13 | 923 | 32 / 54 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:telegraphs/ground-crack-warn` | `assets/vfx/pvfx/telegraphs/ground-crack-warn.png` | 672×112 (PNG) | 84×56 | 16 | 14 | 1143 | 42 / 34 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:telegraphs/laser-sightline` | `assets/vfx/pvfx/telegraphs/laser-sightline.png` | 1024×64 (PNG) | 128×32 | 12 | 17 | 706 | 14 / 16 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:telegraphs/lock-on-reticle` | `assets/vfx/pvfx/telegraphs/lock-on-reticle.png` | 384×96 (PNG) | 48×48 | 12 | 17 | 706 | 24 / 24 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:telegraphs/meteor-shadow` | `assets/vfx/pvfx/telegraphs/meteor-shadow.png` | 512×132 (PNG) | 64×44 | 19 | 15 | 1267 | 32 / 22 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:ui/buff-arrow` | `assets/vfx/pvfx/ui/buff-arrow.png` | 320×96 (PNG) | 40×48 | 13 | 17 | 765 | 20 / 42 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:ui/card-reveal-flash` | `assets/vfx/pvfx/ui/card-reveal-flash.png` | 448×144 (PNG) | 56×72 | 14 | 17 | 824 | 28 / 36 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:ui/checkpoint-lit` | `assets/vfx/pvfx/ui/checkpoint-lit.png` | 512×144 (PNG) | 64×72 | 15 | 14 | 1071 | 32 / 58 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:ui/chest-open` | `assets/vfx/pvfx/ui/chest-open.png` | 576×240 (PNG) | 72×80 | 18 | 14 | 1286 | 36 / 58 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:ui/click-ripple` | `assets/vfx/pvfx/ui/click-ripple.png` | 296×37 (PNG) | 37×37 | 8 | 17 | 471 | 18 / 18 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:ui/coin-pickup` | `assets/vfx/pvfx/ui/coin-pickup.png` | 256×64 (PNG) | 32×32 | 10 | 17 | 588 | 16 / 16 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:ui/combo-flash` | `assets/vfx/pvfx/ui/combo-flash.png` | 384×96 (PNG) | 48×48 | 11 | 20 | 550 | 24 / 24 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:ui/debuff-arrow` | `assets/vfx/pvfx/ui/debuff-arrow.png` | 352×120 (PNG) | 44×60 | 13 | 13 | 1000 | 22 / 47 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:ui/gem-pickup` | `assets/vfx/pvfx/ui/gem-pickup.png` | 320×96 (PNG) | 40×48 | 15 | 17 | 882 | 20 / 32 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:ui/guard-break` | `assets/vfx/pvfx/ui/guard-break.png` | 512×128 (PNG) | 64×64 | 13 | 17 | 765 | 32 / 32 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:ui/heal-plus` | `assets/vfx/pvfx/ui/heal-plus.png` | 368×96 (PNG) | 46×48 | 13 | 14 | 929 | 23 / 38 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:ui/heart-pickup` | `assets/vfx/pvfx/ui/heart-pickup.png` | 256×80 (PNG) | 32×40 | 10 | 14 | 714 | 16 / 27 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:ui/interact-prompt-pulse` | `assets/vfx/pvfx/ui/interact-prompt-pulse.png` | 256×64 (PNG) | 32×32 | 16 | 13 | 1231 | 16 / 16 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:ui/key-pickup` | `assets/vfx/pvfx/ui/key-pickup.png` | 384×96 (PNG) | 48×48 | 15 | 17 | 882 | 24 / 24 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:ui/level-up` | `assets/vfx/pvfx/ui/level-up.png` | 512×288 (PNG) | 64×96 | 20 | 14 | 1429 | 32 / 88 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:ui/lock-unlock` | `assets/vfx/pvfx/ui/lock-unlock.png` | 384×96 (PNG) | 48×48 | 14 | 17 | 824 | 24 / 24 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:ui/loot-beam` | `assets/vfx/pvfx/ui/loot-beam.png` | 416×192 (PNG) | 52×96 | 12 | 13 | 923 | 26 / 84 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:ui/mana-pickup` | `assets/vfx/pvfx/ui/mana-pickup.png` | 352×88 (PNG) | 44×44 | 13 | 17 | 765 | 22 / 22 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:ui/quest-complete` | `assets/vfx/pvfx/ui/quest-complete.png` | 640×160 (PNG) | 80×80 | 15 | 14 | 1071 | 40 / 42 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:ui/respawn-shimmer` | `assets/vfx/pvfx/ui/respawn-shimmer.png` | 512×128 (PNG) | 64×64 | 15 | 15 | 1000 | 32 / 54 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:ui/star-burst-pickup` | `assets/vfx/pvfx/ui/star-burst-pickup.png` | 320×80 (PNG) | 40×40 | 13 | 17 | 765 | 20 / 26 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:ui/treasure-glint` | `assets/vfx/pvfx/ui/treasure-glint.png` | 384×96 (PNG) | 48×48 | 16 | 13 | 1231 | 24 / 24 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:ui/waypoint-beacon` | `assets/vfx/pvfx/ui/waypoint-beacon.png` | 384×160 (PNG) | 48×80 | 16 | 13 | 1231 | 24 / 68 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:ui/xp-orb-absorb` | `assets/vfx/pvfx/ui/xp-orb-absorb.png` | 384×96 (PNG) | 48×48 | 15 | 17 | 882 | 24 / 24 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:water/bubble-burst` | `assets/vfx/pvfx/water/bubble-burst.png` | 384×96 (PNG) | 48×48 | 12 | 17 | 706 | 24 / 24 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:water/bubble-shield` | `assets/vfx/pvfx/water/bubble-shield.png` | 560×152 (PNG) | 70×76 | 16 | 13 | 1231 | 35 / 70 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:water/drip-splash` | `assets/vfx/pvfx/water/drip-splash.png` | 432×144 (PNG) | 54×48 | 20 | 17 | 1176 | 27 / 40 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:water/ripple` | `assets/vfx/pvfx/water/ripple.png` | 768×156 (PNG) | 96×52 | 24 | 13 | 1846 | 48 / 30 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:water/tidal-wave` | `assets/vfx/pvfx/water/tidal-wave.png` | 768×168 (PNG) | 96×56 | 20 | 14 | 1429 | 48 / 47 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:water/water-cast` | `assets/vfx/pvfx/water/water-cast.png` | 512×128 (PNG) | 64×64 | 13 | 14 | 929 | 32 / 28 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:water/water-geyser` | `assets/vfx/pvfx/water/water-geyser.png` | 384×264 (PNG) | 48×88 | 21 | 15 | 1400 | 24 / 80 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:water/water-jet` | `assets/vfx/pvfx/water/water-jet.png` | 1088×186 (PNG) | 136×62 | 20 | 17 | 1176 | 8 / 20 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:water/water-splash` | `assets/vfx/pvfx/water/water-splash.png` | 896×240 (PNG) | 112×80 | 22 | 14 | 1571 | 56 / 66 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:water/water-whip` | `assets/vfx/pvfx/water/water-whip.png` | 1184×300 (PNG) | 148×100 | 18 | 14 | 1286 | 18 / 67 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:water/whirlpool` | `assets/vfx/pvfx/water/whirlpool.png` | 576×144 (PNG) | 72×48 | 20 | 14 | 1429 | 36 / 25 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:wind/air-burst` | `assets/vfx/pvfx/wind/air-burst.png` | 896×222 (PNG) | 112×74 | 17 | 17 | 1000 | 8 / 44 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:wind/gale-tunnel` | `assets/vfx/pvfx/wind/gale-tunnel.png` | 1024×144 (PNG) | 128×48 | 24 | 17 | 1412 | 64 / 24 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:wind/petal-gust` | `assets/vfx/pvfx/wind/petal-gust.png` | 768×128 (PNG) | 96×64 | 15 | 14 | 1071 | 48 / 32 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:wind/shock-cone` | `assets/vfx/pvfx/wind/shock-cone.png` | 672×136 (PNG) | 84×68 | 13 | 17 | 765 | 12 / 34 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:wind/sonic-boom` | `assets/vfx/pvfx/wind/sonic-boom.png` | 1024×192 (PNG) | 128×96 | 16 | 17 | 941 | 44 / 48 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:wind/tornado` | `assets/vfx/pvfx/wind/tornado.png` | 672×224 (PNG) | 84×112 | 16 | 14 | 1143 | 42 / 102 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:wind/updraft` | `assets/vfx/pvfx/wind/updraft.png` | 448×160 (PNG) | 56×80 | 16 | 13 | 1231 | 28 / 74 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:wind/vacuum-pull` | `assets/vfx/pvfx/wind/vacuum-pull.png` | 896×270 (PNG) | 112×90 | 17 | 17 | 1000 | 56 / 49 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:wind/whirlwind` | `assets/vfx/pvfx/wind/whirlwind.png` | 384×144 (PNG) | 48×72 | 14 | 15 | 933 | 24 / 68 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:wind/wind-blade` | `assets/vfx/pvfx/wind/wind-blade.png` | 768×88 (PNG) | 96×44 | 16 | 17 | 941 | 0 / 22 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:wind/wind-gust` | `assets/vfx/pvfx/wind/wind-gust.png` | 768×96 (PNG) | 96×48 | 13 | 14 | 929 | 48 / 24 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:wind/wind-slash-wave` | `assets/vfx/pvfx/wind/wind-slash-wave.png` | 672×128 (PNG) | 84×64 | 14 | 17 | 824 | 14 / 32 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:custom/arcane-owl` | `assets/vfx/pvfx/custom/arcane-owl.png` | 768×96 (PNG) | 96×96 | 8 | 15 | 533 | 48 / 48 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:custom/throwing-axe` | `assets/vfx/pvfx/custom/throwing-axe.png` | 768×96 (PNG) | 96×96 | 8 | 15 | 533 | 48 / 48 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:custom/shattering-mirror` | `assets/vfx/pvfx/custom/shattering-mirror.png` | 768×96 (PNG) | 96×96 | 8 | 15 | 533 | 48 / 48 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:custom/obsidian-raven` | `assets/vfx/pvfx/custom/obsidian-raven.png` | 768×96 (PNG) | 96×96 | 8 | 15 | 533 | 48 / 48 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |
| `pvfx:custom/bat-swarm` | `assets/vfx/pvfx/custom/bat-swarm.png` | 768×96 (PNG) | 96×96 | 8 | 15 | 533 | 48 / 48 | 120–130 + y | NORMAL | line / projectile / melee (when travelDist > 8) |

## 3. Inventário dos Templates Procedurais do `VFXManager.js`

Total de métodos `play*` encontrados: **39**

| Função | Linha | Duração (ms) | Ponto inicial | Ponto final | Elementos | Usa círculo/faísca? |
|---|---:|---|---|---|---|---|
| `playModernPackVFX(key, x, y, options = {})` | 220 | N/A | `fromX, fromY` | `toX, toY` | Sprite | Círculo:Não / Spark:Não |
| `playSkillEffect(data)` | 377 | N/A | `fromX, fromY` | `toX, toY` | Delega | Círculo:Não / Spark:Não |
| `playSwordSlash(fromX, fromY, toX, toY, isZireael = false)` | 590 | 130 | `fromX, fromY` | `toX, toY` | Graphics | Círculo:Não / Spark:Sim(no-op) |
| `playFireball(fromX, fromY, toX, toY)` | 633 | duration | `fromX, fromY` | `toX, toY` | Graphics | Círculo:Não / Spark:Não |
| `playMeteorRain(centerX, centerY)` | 660 | N/A | `fromX, fromY` | `toX, toY` | Delega | Círculo:Não / Spark:Não |
| `playAlchemicalInferno(centerX, centerY)` | 670 | N/A | `fromX, fromY` | `toX, toY` | Delega | Círculo:Não / Spark:Não |
| `playChainLightning(fromX, fromY, toX, toY)` | 677 | 140 | `fromX, fromY` | `toX, toY` | Graphics | Círculo:Não / Spark:Sim(no-op) |
| `playElectricStorm(centerX, centerY)` | 716 | N/A | `fromX, fromY` | `toX, toY` | Delega | Círculo:Não / Spark:Não |
| `playChaosPortal(centerX, centerY)` | 726 | 500 | `fromX, fromY` | `toX, toY` | Graphics | Círculo:Sim / Spark:Não |
| `playChaosRavens(fromX, fromY, toX, toY)` | 744 | N/A | `fromX, fromY` | `toX, toY` | Delega | Círculo:Não / Spark:Não |
| `playBlinkWithAfterImage(fromX, fromY, toX, toY)` | 751 | 250 / 160 | `fromX, fromY` | `toX, toY` | Graphics | Círculo:Não / Spark:Sim(no-op) |
| `playZireaelSlash(fromX, fromY, toX, toY)` | 779 | N/A | `fromX, fromY` | `toX, toY` | Delega | Círculo:Não / Spark:Não |
| `playDimensionalSlaughter(centerX, centerY)` | 783 | N/A | `fromX, fromY` | `toX, toY` | Delega | Círculo:Não / Spark:Não |
| `playTimeDistortion(centerX, centerY)` | 793 | 300 | `fromX, fromY` | `toX, toY` | Graphics | Círculo:Não / Spark:Não |
| `playQuenShield(targetX, targetY)` | 813 | 420 | `fromX, fromY` | `toX, toY` | Graphics | Círculo:Não / Spark:Não |
| `playIgniBurst(fromX, fromY, toX, toY)` | 836 | 220 | `fromX, fromY` | `toX, toY` | Image | Círculo:Não / Spark:Sim(no-op) |
| `playAardWave(fromX, fromY, toX, toY)` | 857 | 200 | `fromX, fromY` | `toX, toY` | Graphics | Círculo:Não / Spark:Não |
| `playYrdenTrap(centerX, centerY)` | 879 | 900 | `fromX, fromY` | `toX, toY` | Graphics | Círculo:Não / Spark:Não |
| `playAxiiHypnosis(fromX, fromY, toX, toY)` | 905 | 280 | `fromX, fromY` | `toX, toY` | Graphics | Círculo:Não / Spark:Não |
| `playMeditationAura(x, y)` | 923 | 400 | `fromX, fromY` | `toX, toY` | Image | Círculo:Não / Spark:Não |
| `playMahakamGroundSlam(centerX, centerY)` | 944 | 280 / 300 | `fromX, fromY` | `toX, toY` | Graphics+Image | Círculo:Não / Spark:Não |
| `playHeavyAxeSlam(toX, toY)` | 978 | N/A | `fromX, fromY` | `toX, toY` | Delega | Círculo:Não / Spark:Sim(no-op) |
| `playAxeWhirlwind(centerX, centerY)` | 983 | 260 | `fromX, fromY` | `toX, toY` | Graphics | Círculo:Não / Spark:Não |
| `playCrossbowBolt(fromX, fromY, toX, toY)` | 1005 | N/A | `fromX, fromY` | `toX, toY` | Graphics | Círculo:Não / Spark:Sim(no-op) |
| `playBoltRain(centerX, centerY)` | 1036 | N/A | `fromX, fromY` | `toX, toY` | Delega | Círculo:Não / Spark:Não |
| `playNorthernWindBomb(centerX, centerY)` | 1046 | 500 | `fromX, fromY` | `toX, toY` | Graphics | Círculo:Não / Spark:Não |
| `playBardMusicAura(centerX, centerY)` | 1069 | 380 | `fromX, fromY` | `toX, toY` | Image | Círculo:Não / Spark:Não |
| `playSonicBlade(fromX, fromY, toX, toY)` | 1091 | 200 | `fromX, fromY` | `toX, toY` | Graphics | Círculo:Não / Spark:Não |
| `playBardSoundwaveBurst(toX, toY)` | 1114 | 350 | `fromX, fromY` | `toX, toY` | Image | Círculo:Não / Spark:Não |
| `playBardConeChords(fromX, fromY, toX, toY)` | 1132 | 250 | `fromX, fromY` | `toX, toY` | Graphics | Círculo:Não / Spark:Não |
| `playBardNotesBarrage(fromX, fromY, toX, toY)` | 1157 | 300 | `fromX, fromY` | `toX, toY` | Image | Círculo:Não / Spark:Sim(no-op) |
| `playGrandOperaClimax(fromX, fromY)` | 1183 | 600 / 500 | `fromX, fromY` | `toX, toY` | Image | Círculo:Não / Spark:Não |
| `playHealingAura(targetX, targetY)` | 1215 | 350 | `fromX, fromY` | `toX, toY` | Image | Círculo:Não / Spark:Não |
| `playShieldBash(fromX, fromY, toX, toY)` | 1237 | N/A | `fromX, fromY` | `toX, toY` | Delega | Círculo:Não / Spark:Sim(no-op) |
| `playExplosion(x, y, color = 0xff5500, radius = 22)` | 1248 | 150 | `fromX, fromY` | `toX, toY` | Graphics | Círculo:Não / Spark:Não |
| `playSummonMinions(centerX, centerY)` | 1273 | 2100 | `fromX, fromY` | `toX, toY` | Graphics | Círculo:Não / Spark:Não |
| `playDecoyExplosion(centerX, centerY)` | 1291 | 650 | `fromX, fromY` | `toX, toY` | Graphics | Círculo:Não / Spark:Não |
| `playStanceAuraPulse(x, y, tintColor = 0xffd700)` | 1310 | 340 | `fromX, fromY` | `toX, toY` | Graphics | Círculo:Sim / Spark:Sim(no-op) |
| `playProceduralCustomPvfx(rawKey, opts = {})` | 1464 | 800 / 460 / 240 / 320 / 260 / 240 / 420 / 420 / 480 / 380 / 500 | `fromX, fromY` | `toX, toY` | Graphics | Círculo:Não / Spark:Sim(no-op) |

## 4. Catálogo Completo das Skills do Banco (`skills`) Agrupadas por Herói

Total de skills no banco: **208** | Disparam 2+ camadas: **26** | Sem `pvfx:` nem `anim_`: **0**

| hero_class | slot | code | name | type/target | range (px) | aoe_radius | vfx_key | camadas que disparam juntas | classificação sugerida |
|---|---:|---|---|---|---:|---:|---|---|---|
| `cerys` | 1 | `cerys_1` | Talho de Kaer Trolde | `single` | 65 | 0 | `pvfx:melee/quickdraw-slash` | playWeaponSwing (Slot 1) + pvfx (pvfx:melee/quickdraw-slash) | Melee |
| `cerys` | 2 | `cerys_2` | Pancada de Escudo | `nearest` | 65 | 0 | `pvfx:melee/shield-bash` | pvfx (pvfx:melee/shield-bash) | Melee |
| `cerys` | 3 | `cerys_3` | Brado do Clã an Craite | `aoe_self` | 0 | 140 | `pvfx:telegraphs/boss-roar-wave` | pvfx (pvfx:telegraphs/boss-roar-wave) | AoE Chão |
| `cerys` | 4 | `cerys_4` | Parede de Escudos | `aoe_self` | 0 | 140 | `pvfx:holy/shield-bubble` | pvfx (pvfx:holy/shield-bubble) | AoE Chão |
| `cerys` | 5 | `cerys_5` | Investida de Ard Skellig | `line` | 160 | 0 | `pvfx:movement/air-dash-burst` | pvfx (pvfx:movement/air-dash-burst) | Projétil |
| `cerys` | 6 | `cerys_6` | Postura da Rainha | `self` | 0 | 0 | `pvfx:impacts/block-guard` | pvfx (pvfx:impacts/block-guard) | Buff |
| `cerys` | 7 | `cerys_7` | Quebra-Elmo | `nearest` | 65 | 0 | `pvfx:ui/guard-break` | pvfx (pvfx:ui/guard-break) | Melee |
| `cerys` | 8 | `cerys_8` | Fúria dos Mares do Norte | `nearest` | 85 | 0 | `pvfx:impacts/ground-slam` | pvfx (pvfx:impacts/ground-slam) | Melee |
| `ciri` | 1 | `ciri_1` | Golpe da Andorinha | `single` | 65 | 0 | `pvfx:melee/quickdraw-slash` | playWeaponSwing (Slot 1) + pvfx (pvfx:melee/quickdraw-slash) | Melee |
| `ciri` | 2 | `ciri_2` | Piscar (Blink) | `line` | 160 | 0 | `pvfx:arcane/blink-dash` | pvfx (pvfx:arcane/blink-dash) | Projétil |
| `ciri` | 3 | `ciri_3` | Corte de Sangue Ancestral | `nearest` | 65 | 0 | `pvfx:shadow/blood-slash` | pvfx (pvfx:shadow/blood-slash) | Melee |
| `ciri` | 4 | `ciri_4` | Passos Espelhados | `area_target` | 200 | 100 | `pvfx:arcane/blink-out` | pvfx (pvfx:arcane/blink-out) | AoE Chão |
| `ciri` | 5 | `ciri_5` | Ruptura de Lara Dorren | `aoe_self` | 0 | 110 | `pvfx:explosions/arcane-burst` | pvfx (pvfx:explosions/arcane-burst) | AoE Chão |
| `ciri` | 6 | `ciri_6` | Foco de Kaer Morhen | `self` | 0 | 0 | `pvfx:status/power-up-aura` | pvfx (pvfx:status/power-up-aura) | Buff |
| `ciri` | 7 | `ciri_7` | Grito da Fonte | `aoe_self` | 0 | 130 | `pvfx:wind/sonic-boom` | pvfx (pvfx:wind/sonic-boom) | AoE Chão |
| `ciri` | 8 | `ciri_8` | Senhora do Tempo e Espaço | `area_target` | 200 | 130 | `pvfx:arcane/time-stop` | pvfx (pvfx:arcane/time-stop) | AoE Chão |
| `dandelion` | 1 | `dandelion_1` | Acorde Desafinado | `single` | 200 | 0 | `pvfx:emotes/music-notes` | playWeaponSwing (Slot 1) + pvfx (pvfx:emotes/music-notes) | Projétil |
| `dandelion` | 2 | `dandelion_2` | Trova do Lobo Branco | `aoe_self` | 0 | 150 | `pvfx:status/haste` | pvfx (pvfx:status/haste) | AoE Chão |
| `dandelion` | 3 | `dandelion_3` | Sátira de Oxenfurt | `nearest` | 200 | 0 | `pvfx:ui/debuff-arrow` | pvfx (pvfx:ui/debuff-arrow) | Projétil |
| `dandelion` | 4 | `dandelion_4` | Retirada Estratégica | `line` | 140 | 0 | `pvfx:movement/dodge-roll-whoosh` | pvfx (pvfx:movement/dodge-roll-whoosh) | Projétil |
| `dandelion` | 5 | `dandelion_5` | Crescendo do Camaleão | `area_target` | 200 | 110 | `pvfx:wind/sonic-boom` | pvfx (pvfx:wind/sonic-boom) | AoE Chão |
| `dandelion` | 6 | `dandelion_6` | Canção da Taverna | `aoe_self` | 0 | 150 | `pvfx:holy/regen-aura` | pvfx (pvfx:holy/regen-aura) | AoE Chão |
| `dandelion` | 7 | `dandelion_7` | Punhal na Manga | `nearest` | 65 | 0 | `pvfx:melee/dagger-slash` | pvfx (pvfx:melee/dagger-slash) | Melee |
| `dandelion` | 8 | `dandelion_8` | Balada Imortal | `aoe_self` | 0 | 180 | `pvfx:holy/holy-nova` | pvfx (pvfx:holy/holy-nova) | AoE Chão |
| `dettlaff` | 1 | `dettlaff_1` | Garras Carmesim | `single` | 65 | 0 | `pvfx:melee/shadow-claw` | playWeaponSwing (Slot 1) + pvfx (pvfx:melee/shadow-claw) | Melee |
| `dettlaff` | 2 | `dettlaff_2` | Passo de Névoa | `line` | 160 | 0 | `pvfx:shadow/shadow-step` | pvfx (pvfx:shadow/shadow-step) | Projétil |
| `dettlaff` | 3 | `dettlaff_3` | Nuvem de Morcegos | `area_target` | 200 | 100 | `pvfx:custom/bat-swarm` | pvfx (pvfx:custom/bat-swarm) | AoE Chão |
| `dettlaff` | 4 | `dettlaff_4` | Prisão de Sangue | `area_target` | 200 | 90 | `pvfx:shadow/spectral-chains` | pvfx (pvfx:shadow/spectral-chains) | AoE Chão |
| `dettlaff` | 5 | `dettlaff_5` | Mergulho da Besta | `nearest` | 140 | 0 | `pvfx:shadow/blood-nova` | pvfx (pvfx:shadow/blood-nova) | Projétil |
| `dettlaff` | 6 | `dettlaff_6` | Sede do Ancião | `nearest` | 65 | 0 | `pvfx:shadow/soul-drain` | pvfx (pvfx:shadow/soul-drain) | Melee |
| `dettlaff` | 7 | `dettlaff_7` | Uivo de Beauclair | `aoe_self` | 0 | 140 | `pvfx:telegraphs/boss-roar-wave` | pvfx (pvfx:telegraphs/boss-roar-wave) | AoE Chão |
| `dettlaff` | 8 | `dettlaff_8` | Forma Bestial de Beauclair | `nearest` | 110 | 0 | `pvfx:status/berserk` | pvfx (pvfx:status/berserk) | Impacto |
| `dijkstra` | 1 | `dijkstra_1` | Golpe de Bengala | `single` | 65 | 0 | `pvfx:impacts/punch-hit` | playWeaponSwing (Slot 1) + pvfx (pvfx:impacts/punch-hit) | Melee |
| `dijkstra` | 2 | `dijkstra_2` | Marca da Inteligência | `nearest` | 200 | 0 | `pvfx:status/target-mark` | pvfx (pvfx:status/target-mark) | Projétil |
| `dijkstra` | 3 | `dijkstra_3` | Pó Cegante de Novigrad | `line` | 120 | 0 | `pvfx:smoke/soot-burst` | pvfx (pvfx:smoke/soot-burst) | Melee |
| `dijkstra` | 4 | `dijkstra_4` | Suborno Tático | `nearest` | 180 | 0 | `pvfx:status/stun-stars` | pvfx (pvfx:status/stun-stars) | Projétil |
| `dijkstra` | 5 | `dijkstra_5` | Armadilha da Casa de Banhos | `area_target` | 180 | 100 | `pvfx:explosions/shrapnel-blast` | pvfx (pvfx:explosions/shrapnel-blast) | AoE Chão |
| `dijkstra` | 6 | `dijkstra_6` | Concentração Tática | `self` | 0 | 0 | `pvfx:status/power-up-aura` | pvfx (pvfx:status/power-up-aura) | Buff |
| `dijkstra` | 7 | `dijkstra_7` | Pacto de Guarda-Costas | `ally` | 200 | 0 | `pvfx:holy/shield-bubble` | pvfx (pvfx:holy/shield-bubble) | Projétil |
| `dijkstra` | 8 | `dijkstra_8` | Xeque-Mate Redaniano | `area_target` | 200 | 130 | `pvfx:ui/guard-break` | pvfx (pvfx:ui/guard-break) | AoE Chão |
| `eskel` | 1 | `eskel_1` | Corte do Lobo | `single` | 65 | 0 | `pvfx:melee/sword-combo` | playWeaponSwing (Slot 1) + pvfx (pvfx:melee/sword-combo) | Melee |
| `eskel` | 2 | `eskel_2` | Sinal Igni: Fagulha | `line` | 140 | 0 | `pvfx:fire/flamethrower` | pvfx (pvfx:fire/flamethrower) | Projétil |
| `eskel` | 3 | `eskel_3` | Sinal Aard: Empurrão | `line` | 140 | 0 | `pvfx:wind/shock-cone` | pvfx (pvfx:wind/shock-cone) | Projétil |
| `eskel` | 4 | `eskel_4` | Sinal Quen: Égide | `self` | 0 | 0 | `pvfx:holy/shield-bubble` | pvfx (pvfx:holy/shield-bubble) | Buff |
| `eskel` | 5 | `eskel_5` | Sinal Yrden: Armadilha | `aoe_self` | 0 | 120 | `pvfx:arcane/rune-trap` | pvfx (pvfx:arcane/rune-trap) | AoE Chão |
| `eskel` | 6 | `eskel_6` | Vigor do Grifo | `self` | 0 | 0 | `pvfx:holy/regen-aura` | pvfx (pvfx:holy/regen-aura) | Buff |
| `eskel` | 7 | `eskel_7` | Aparar de Mestre | `self` | 0 | 0 | `pvfx:impacts/parry` | pvfx (pvfx:impacts/parry) | Buff |
| `eskel` | 8 | `eskel_8` | Sinal Axii: Domínio da Batalha | `aoe_self` | 0 | 150 | `pvfx:arcane/magic-circle` | pvfx (pvfx:arcane/magic-circle) | AoE Chão |
| `filippa` | 1 | `filippa_1` | Centelha de Megascópio | `single` | 240 | 0 | `pvfx:projectiles/arcane-bolt-flight` | playWeaponSwing (Slot 1) + pvfx (pvfx:projectiles/arcane-bolt-flight) | Projétil |
| `filippa` | 2 | `filippa_2` | Mergulho da Coruja Mágica | `nearest` | 240 | 0 | `pvfx:custom/arcane-owl` | pvfx (pvfx:custom/arcane-owl) | Projétil |
| `filippa` | 3 | `filippa_3` | Prisão de Cristal | `area_target` | 200 | 100 | `pvfx:arcane/rune-trap` | pvfx (pvfx:arcane/rune-trap) | AoE Chão |
| `filippa` | 4 | `filippa_4` | Forma de Coruja | `line` | 160 | 0 | `pvfx:wind/wind-gust` | pvfx (pvfx:wind/wind-gust) | Projétil |
| `filippa` | 5 | `filippa_5` | Conjurar Coruja Arcana | `self` | 0 | 0 | `pvfx:custom/arcane-owl` | pvfx (pvfx:custom/arcane-owl) | Buff |
| `filippa` | 6 | `filippa_6` | Proteção de Rubi | `self` | 0 | 0 | `pvfx:arcane/mana-shield` | pvfx (pvfx:arcane/mana-shield) | Buff |
| `filippa` | 7 | `filippa_7` | Dominação da Loja | `nearest` | 220 | 0 | `pvfx:status/charm-hearts` | pvfx (pvfx:status/charm-hearts) | Projétil |
| `filippa` | 8 | `filippa_8` | Ira da Loja das Feiticeiras | `area_target` | 240 | 130 | `pvfx:arcane/arcane-rain` | pvfx (pvfx:arcane/arcane-rain) | AoE Chão |
| `fringilla` | 1 | `fringilla_1` | Dardo Ilusório | `single` | 240 | 0 | `pvfx:projectiles/shadow-bolt-flight` | playWeaponSwing (Slot 1) + pvfx (pvfx:projectiles/shadow-bolt-flight) | Projétil |
| `fringilla` | 2 | `fringilla_2` | Chama Negra de Nilfgaard | `nearest` | 240 | 0 | `pvfx:shadow/shadow-burst` | pvfx (pvfx:shadow/shadow-burst) | Projétil |
| `fringilla` | 3 | `fringilla_3` | Miragem de Stygga | `nearest` | 200 | 0 | `pvfx:shadow/hex-sigil` | pvfx (pvfx:shadow/hex-sigil) | Projétil |
| `fringilla` | 4 | `fringilla_4` | Véu da Ilusionista | `self` | 0 | 0 | `pvfx:smoke/smoke-bomb` | pvfx (pvfx:smoke/smoke-bomb) | Buff |
| `fringilla` | 5 | `fringilla_5` | Estilhaços de Toussaint | `area_target` | 200 | 100 | `pvfx:custom/shattering-mirror` | pvfx (pvfx:custom/shattering-mirror) | AoE Chão |
| `fringilla` | 6 | `fringilla_6` | Ressonância Sombria | `nearest` | 200 | 0 | `pvfx:arcane/mana-shield` | pvfx (pvfx:arcane/mana-shield) | Projétil |
| `fringilla` | 7 | `fringilla_7` | Distorção Espacial | `line` | 160 | 0 | `pvfx:arcane/blink-dash` | pvfx (pvfx:arcane/blink-dash) | Projétil |
| `fringilla` | 8 | `fringilla_8` | Labirinto de Espelhos | `area_target` | 220 | 130 | `pvfx:custom/shattering-mirror` | pvfx (pvfx:custom/shattering-mirror) | AoE Chão |
| `geralt` | 1 | `geralt_1` | Corte do Lobo Branco | `single` | 65 | 0 | `pvfx:melee/sword-combo` | playWeaponSwing (Slot 1) + pvfx (pvfx:melee/sword-combo) | Melee |
| `geralt` | 2 | `geralt_2` | Sinal Igni: Jato de Fogo | `line` | 140 | 0 | `pvfx:fire/fire-breath` | pvfx (pvfx:fire/fire-breath) | Projétil |
| `geralt` | 3 | `geralt_3` | Sinal Aard: Rajada | `line` | 140 | 0 | `pvfx:ice/frost-breath` | pvfx (pvfx:ice/frost-breath) | Projétil |
| `geralt` | 4 | `geralt_4` | Sinal Quen: Escudo Explosivo | `self` | 0 | 0 | `pvfx:holy/shield-bubble` | pvfx (pvfx:holy/shield-bubble) | Buff |
| `geralt` | 5 | `geralt_5` | Sinal Yrden: Círculo Arcano | `area_target` | 180 | 100 | `pvfx:arcane/rune-trap` | pvfx (pvfx:arcane/rune-trap) | AoE Chão |
| `geralt` | 6 | `geralt_6` | Postura do Lobo Caçador | `self` | 0 | 0 | `pvfx:status/power-up-aura` | pvfx (pvfx:status/power-up-aura) | Buff |
| `geralt` | 7 | `geralt_7` | Sinal Axii: Subjugação Mental | `nearest` | 190 | 0 | `pvfx:status/confused` | pvfx (pvfx:status/confused) | Projétil |
| `geralt` | 8 | `geralt_8` | Dilacerar (Rend) | `nearest` | 75 | 0 | `pvfx:melee/greatsword-sweep` | pvfx (pvfx:melee/greatsword-sweep) | Melee |
| `hjalmar` | 1 | `hjalmar_1` | Talho de Undvik | `single` | 65 | 0 | `pvfx:melee/axe-smear` | playWeaponSwing (Slot 1) + pvfx (pvfx:melee/axe-smear) | Melee |
| `hjalmar` | 2 | `hjalmar_2` | Quebra-Crânio | `nearest` | 65 | 0 | `pvfx:melee/hammer-smash` | pvfx (pvfx:melee/hammer-smash) | Melee |
| `hjalmar` | 3 | `hjalmar_3` | Arremesso de Machadinha | `nearest` | 200 | 0 | `pvfx:custom/throwing-axe` | pvfx (pvfx:custom/throwing-axe) | Projétil |
| `hjalmar` | 4 | `hjalmar_4` | Salto de Undvik | `nearest` | 130 | 0 | `pvfx:impacts/crater-impact` | pvfx (pvfx:impacts/crater-impact) | Impacto |
| `hjalmar` | 5 | `hjalmar_5` | Ciclone de Aço | `nearest` | 85 | 0 | `pvfx:melee/spin-slash` | pvfx (pvfx:melee/spin-slash) | Melee |
| `hjalmar` | 6 | `hjalmar_6` | Sangue de Skellige | `self` | 0 | 0 | `pvfx:status/berserk` | pvfx (pvfx:status/berserk) | Buff |
| `hjalmar` | 7 | `hjalmar_7` | Ímpeto Temerário | `nearest` | 65 | 0 | `pvfx:impacts/crit-hit` | pvfx (pvfx:impacts/crit-hit) | Melee |
| `hjalmar` | 8 | `hjalmar_8` | Matador de Gigantes | `nearest` | 80 | 0 | `pvfx:impacts/ground-slam` | pvfx (pvfx:impacts/ground-slam) | Melee |
| `iorveth` | 1 | `iorveth_1` | Flecha Precisa | `single` | 255 | 0 | `pvfx:wind/wind-slash-wave` | playWeaponSwing (Slot 1) + pvfx (pvfx:wind/wind-slash-wave) | Projétil |
| `iorveth` | 2 | `iorveth_2` | Rajada de Flechas | `projectile` | 250 | 100 | `pvfx:wind/wind-slash-wave` | pvfx (pvfx:wind/wind-slash-wave) | AoE Chão |
| `iorveth` | 3 | `iorveth_3` | Flecha Perfurante | `line` | 270 | 100 | `pvfx:melee/quickdraw-slash` | pvfx (pvfx:melee/quickdraw-slash) | AoE Chão |
| `iorveth` | 4 | `iorveth_4` | Passo do Batedor | `dash` | 170 | 100 | `pvfx:movement/air-dash-burst` | pvfx (pvfx:movement/air-dash-burst) | AoE Chão |
| `iorveth` | 5 | `iorveth_5` | Armadilha Scoia'tael | `area_target` | 220 | 100 | `pvfx:arcane/rune-trap` | pvfx (pvfx:arcane/rune-trap) | AoE Chão |
| `iorveth` | 6 | `iorveth_6` | Marca do Alvo | `single` | 250 | 100 | `pvfx:status/poison-cloud` | pvfx (pvfx:status/poison-cloud) | AoE Chão |
| `iorveth` | 7 | `iorveth_7` | Chuva Verde | `area_target` | 245 | 100 | `pvfx:earth/stone-spikes` | pvfx (pvfx:earth/stone-spikes) | AoE Chão |
| `iorveth` | 8 | `iorveth_8` | Disparo do Comandante | `line` | 290 | 100 | `pvfx:holy/judgment-beam` | pvfx (pvfx:holy/judgment-beam) | AoE Chão |
| `keira` | 1 | `keira_1` | Centelha de Velen | `single` | 240 | 0 | `pvfx:projectiles/lightning-bolt-flight` | playWeaponSwing (Slot 1) + pvfx (pvfx:projectiles/lightning-bolt-flight) | Projétil |
| `keira` | 2 | `keira_2` | Barreira Repulsora | `aoe_self` | 0 | 115 | `pvfx:impacts/shockwave-ring` | pvfx (pvfx:impacts/shockwave-ring) | AoE Chão |
| `keira` | 3 | `keira_3` | Luz da Lâmpada Mágica | `area_target` | 200 | 110 | `pvfx:holy/holy-cast` | pvfx (pvfx:holy/holy-cast) | AoE Chão |
| `keira` | 4 | `keira_4` | Esfera de Proteção | `aoe_self` | 0 | 150 | `pvfx:arcane/mana-shield` | pvfx (pvfx:arcane/mana-shield) | AoE Chão |
| `keira` | 5 | `keira_5` | Onda de Repulsão Arcana | `aoe_self` | 0 | 120 | `pvfx:lightning/static-burst` | pvfx (pvfx:lightning/static-burst) | AoE Chão |
| `keira` | 6 | `keira_6` | Bênção de Aretuza | `aoe_self` | 0 | 140 | `pvfx:holy/holy-heal` | pvfx (pvfx:holy/holy-heal) | AoE Chão |
| `keira` | 7 | `keira_7` | Conjurar Aparição Aliada | `self` | 0 | 0 | `pvfx:shadow/ghost-wisp` | pvfx (pvfx:shadow/ghost-wisp) | Buff |
| `keira` | 8 | `keira_8` | Tempestade da Torre dos Ratos | `area_target` | 240 | 130 | `pvfx:lightning/thunderclap` | pvfx (pvfx:lightning/thunderclap) | AoE Chão |
| `lambert` | 1 | `lambert_1` | Disparo de Besta | `single` | 240 | 0 | `pvfx:projectiles/arrow-flight` | playWeaponSwing (Slot 1) + pvfx (pvfx:projectiles/arrow-flight) | Projétil |
| `lambert` | 2 | `lambert_2` | Virote Explosivo de Besta | `area_target` | 200 | 95 | `pvfx:explosions/small-explosion` | pvfx (pvfx:explosions/small-explosion) | AoE Chão |
| `lambert` | 3 | `lambert_3` | Sinal Aard: Recuo Tático | `line` | 130 | 0 | `pvfx:wind/shock-cone` | pvfx (pvfx:wind/shock-cone) | Melee |
| `lambert` | 4 | `lambert_4` | Sinal Quen: Guarda Cínica | `self` | 0 | 0 | `pvfx:holy/shield-bubble` | pvfx (pvfx:holy/shield-bubble) | Buff |
| `lambert` | 5 | `lambert_5` | Sinal Yrden: Armadilha | `area_target` | 170 | 105 | `pvfx:arcane/rune-trap` | pvfx (pvfx:arcane/rune-trap) | AoE Chão |
| `lambert` | 6 | `lambert_6` | Sinal Axii: Isca Mental | `nearest` | 230 | 0 | `pvfx:status/stun-stars` | pvfx (pvfx:status/stun-stars) | Projétil |
| `lambert` | 7 | `lambert_7` | Sinal Igni: Estopim | `area_target` | 200 | 100 | `pvfx:explosions/fire-nova` | pvfx (pvfx:explosions/fire-nova) | AoE Chão |
| `lambert` | 8 | `lambert_8` | Saraivada Glacial de Besta | `area_target` | 220 | 130 | `pvfx:ice/icicle-rain` | pvfx (pvfx:ice/icicle-rain) | AoE Chão |
| `letho` | 1 | `letho_1` | Corte da Víbora | `single` | 65 | 0 | `pvfx:melee/dagger-slash` | playWeaponSwing (Slot 1) + pvfx (pvfx:melee/dagger-slash) | Melee |
| `letho` | 2 | `letho_2` | Sinal Yrden: Sombra da Víbora | `nearest` | 190 | 0 | `pvfx:arcane/rune-trap` | pvfx (pvfx:arcane/rune-trap) | Projétil |
| `letho` | 3 | `letho_3` | Sinal Aard: Onda Sísmica | `nearest` | 190 | 0 | `pvfx:impacts/shockwave-ring` | pvfx (pvfx:impacts/shockwave-ring) | Projétil |
| `letho` | 4 | `letho_4` | Sinal Quen: Couraça de Obsidiana | `self` | 0 | 0 | `pvfx:holy/barrier-block` | pvfx (pvfx:holy/barrier-block) | Buff |
| `letho` | 5 | `letho_5` | Sinal Igni: Fogo de Nilfgaard | `nearest` | 190 | 0 | `pvfx:fire/flamethrower` | pvfx (pvfx:fire/flamethrower) | Projétil |
| `letho` | 6 | `letho_6` | Respiração da Víbora | `self` | 0 | 0 | `pvfx:holy/purify` | pvfx (pvfx:holy/purify) | Buff |
| `letho` | 7 | `letho_7` | Sinal Axii: Domínio do Regicida | `nearest` | 190 | 0 | `pvfx:shadow/doom-mark` | pvfx (pvfx:shadow/doom-mark) | Projétil |
| `letho` | 8 | `letho_8` | Execução do Regicida | `nearest` | 75 | 0 | `pvfx:melee/scythe-reap` | pvfx (pvfx:melee/scythe-reap) | Melee |
| `morkvarg` | 1 | `morkvarg_1` | Garra de Hindarsfjall | `single` | 65 | 0 | `pvfx:melee/shadow-claw` | playWeaponSwing (Slot 1) + pvfx (pvfx:melee/shadow-claw) | Melee |
| `morkvarg` | 2 | `morkvarg_2` | Mordida Voraz | `nearest` | 65 | 0 | `pvfx:impacts/blood-splat` | pvfx (pvfx:impacts/blood-splat) | Melee |
| `morkvarg` | 3 | `morkvarg_3` | Uivo do Jardim de Freya | `nearest` | 90 | 0 | `pvfx:telegraphs/boss-roar-wave` | pvfx (pvfx:telegraphs/boss-roar-wave) | Melee |
| `morkvarg` | 4 | `morkvarg_4` | Salto Predatório | `line` | 160 | 0 | `pvfx:movement/air-dash-burst` | pvfx (pvfx:movement/air-dash-burst) | Projétil |
| `morkvarg` | 5 | `morkvarg_5` | Dilaceração Selvagem | `nearest` | 90 | 0 | `pvfx:shadow/blood-nova` | pvfx (pvfx:shadow/blood-nova) | Melee |
| `morkvarg` | 6 | `morkvarg_6` | Faro de Sangue | `self` | 0 | 0 | `pvfx:status/haste` | pvfx (pvfx:status/haste) | Buff |
| `morkvarg` | 7 | `morkvarg_7` | Frenesi Amaldiçoado | `nearest` | 70 | 0 | `pvfx:shadow/blood-slash` | pvfx (pvfx:shadow/blood-slash) | Melee |
| `morkvarg` | 8 | `morkvarg_8` | Transformação: Lobisomem | `self` | 0 | 0 | `pvfx:status/berserk` | pvfx (pvfx:status/berserk) | Buff |
| `olgierd` | 1 | `olgierd_1` | Corte de Sabre Redaniano | `single` | 65 | 0 | `pvfx:melee/quickdraw-slash` | playWeaponSwing (Slot 1) + pvfx (pvfx:melee/quickdraw-slash) | Melee |
| `olgierd` | 2 | `olgierd_2` | Corte Ígneo de Iris | `nearest` | 95 | 0 | `pvfx:fire/fire-dash` | pvfx (pvfx:fire/fire-dash) | Melee |
| `olgierd` | 3 | `olgierd_3` | Corte Glacial de Iris | `nearest` | 110 | 0 | `pvfx:ice/ice-shatter` | pvfx (pvfx:ice/ice-shatter) | Impacto |
| `olgierd` | 4 | `olgierd_4` | Corte Trovejante de Iris | `nearest` | 120 | 0 | `pvfx:lightning/arc-discharge` | pvfx (pvfx:lightning/arc-discharge) | Impacto |
| `olgierd` | 5 | `olgierd_5` | Corte Etéreo de Iris | `nearest` | 130 | 0 | `pvfx:shadow/blood-slash` | pvfx (pvfx:shadow/blood-slash) | Impacto |
| `olgierd` | 6 | `olgierd_6` | Aparar Imortal | `self` | 0 | 0 | `pvfx:impacts/parry` | pvfx (pvfx:impacts/parry) | Buff |
| `olgierd` | 7 | `olgierd_7` | Coração de Pedra | `self` | 0 | 0 | `pvfx:status/petrified` | pvfx (pvfx:status/petrified) | Buff |
| `olgierd` | 8 | `olgierd_8` | Fúria da Iris | `line` | 160 | 0 | `pvfx:fire/fire-dash` | pvfx (pvfx:fire/fire-dash) | Projétil |
| `priscilla` | 1 | `priscilla_1` | Nota Cristalina | `single` | 220 | 0 | `pvfx:emotes/music-notes` | playWeaponSwing (Slot 1) + pvfx (pvfx:emotes/music-notes) | Projétil |
| `priscilla` | 2 | `priscilla_2` | A Tempestade do Lobo | `aoe_self` | 0 | 150 | `pvfx:holy/regen-aura` | pvfx (pvfx:holy/regen-aura) | AoE Chão |
| `priscilla` | 3 | `priscilla_3` | Acorde Dissonante | `area_target` | 200 | 100 | `pvfx:wind/sonic-boom` | pvfx (pvfx:wind/sonic-boom) | AoE Chão |
| `priscilla` | 4 | `priscilla_4` | Valsa do Palco | `line` | 140 | 0 | `pvfx:wind/petal-gust` | pvfx (pvfx:wind/petal-gust) | Projétil |
| `priscilla` | 5 | `priscilla_5` | Eco Melancólico | `area_target` | 200 | 110 | `pvfx:holy/holy-nova` | pvfx (pvfx:holy/holy-nova) | AoE Chão |
| `priscilla` | 6 | `priscilla_6` | Harmonia de Novigrad | `aoe_self` | 0 | 150 | `pvfx:status/blessed` | pvfx (pvfx:status/blessed) | AoE Chão |
| `priscilla` | 7 | `priscilla_7` | Silêncio do Teatro | `nearest` | 220 | 0 | `pvfx:status/silenced` | pvfx (pvfx:status/silenced) | Projétil |
| `priscilla` | 8 | `priscilla_8` | Serenata Eterna | `aoe_self` | 0 | 180 | `pvfx:holy/sanctuary` | pvfx (pvfx:holy/sanctuary) | AoE Chão |
| `regis` | 1 | `regis_1` | Toque Corrosivo | `single` | 200 | 0 | `pvfx:nature/acid-spit` | playWeaponSwing (Slot 1) + pvfx (pvfx:nature/acid-spit) | Projétil |
| `regis` | 2 | `regis_2` | Garras do Ancião | `nearest` | 70 | 0 | `pvfx:melee/shadow-claw` | pvfx (pvfx:melee/shadow-claw) | Melee |
| `regis` | 3 | `regis_3` | Contra-Ataque Vampírico | `self` | 0 | 0 | `pvfx:impacts/parry` | pvfx (pvfx:impacts/parry) | Buff |
| `regis` | 4 | `regis_4` | Forma Etérea | `line` | 160 | 0 | `pvfx:shadow/shadow-step` | pvfx (pvfx:shadow/shadow-step) | Projétil |
| `regis` | 5 | `regis_5` | Revoada de Morcegos | `area_target` | 220 | 110 | `pvfx:custom/bat-swarm` | pvfx (pvfx:custom/bat-swarm) | AoE Chão |
| `regis` | 6 | `regis_6` | Transmutação Sanguínea | `nearest` | 200 | 0 | `pvfx:holy/purify` | pvfx (pvfx:holy/purify) | Projétil |
| `regis` | 7 | `regis_7` | Transfusão Sanguínea | `nearest` | 180 | 0 | `pvfx:shadow/soul-drain` | pvfx (pvfx:shadow/soul-drain) | Projétil |
| `regis` | 8 | `regis_8` | Frenesi de Tesham Mutna | `aoe_self` | 0 | 160 | `pvfx:shadow/blood-nova` | pvfx (pvfx:shadow/blood-nova) | AoE Chão |
| `saskia` | 1 | `saskia_1` | Corte Dracônico | `single` | 80 | 0 | `pvfx:melee/quickdraw-slash` | playWeaponSwing (Slot 1) + pvfx (pvfx:melee/quickdraw-slash) | Melee |
| `saskia` | 2 | `saskia_2` | Sopro Flamejante | `cone` | 155 | 100 | `pvfx:fire/flame-cone` | pvfx (pvfx:fire/flame-cone) | AoE Chão |
| `saskia` | 3 | `saskia_3` | Investida da Serpe | `line` | 185 | 100 | `pvfx:fire/fire-dash` | pvfx (pvfx:fire/fire-dash) | AoE Chão |
| `saskia` | 4 | `saskia_4` | Golpe de Cauda | `aoe_self` | 145 | 100 | `pvfx:impacts/ground-slam` | pvfx (pvfx:impacts/ground-slam) | AoE Chão |
| `saskia` | 5 | `saskia_5` | Escamas Ancestrais | `self` | 0 | 100 | `pvfx:holy/shield-bubble` | pvfx (pvfx:holy/shield-bubble) | Buff |
| `saskia` | 6 | `saskia_6` | Rugido da Dragonesa | `aoe_self` | 175 | 100 | `pvfx:telegraphs/boss-roar-wave` | pvfx (pvfx:telegraphs/boss-roar-wave) | AoE Chão |
| `saskia` | 7 | `saskia_7` | Chuva de Brasas | `area_target` | 220 | 100 | `pvfx:explosions/fire-explosion` | pvfx (pvfx:explosions/fire-explosion) | AoE Chão |
| `saskia` | 8 | `saskia_8` | Fúria de Saesenthessis | `aoe_self` | 210 | 100 | `pvfx:explosions/holy-explosion` | pvfx (pvfx:explosions/holy-explosion) | AoE Chão |
| `shani` | 1 | `shani_1` | Incisão Venenosa | `single` | 80 | 0 | `pvfx:melee/dagger-slash` | playWeaponSwing (Slot 1) + pvfx (pvfx:melee/dagger-slash) | Melee |
| `shani` | 2 | `shani_2` | Curativo de Campo | `nearest` | 220 | 0 | `pvfx:holy/holy-heal` | pvfx (pvfx:holy/holy-heal) | Projétil |
| `shani` | 3 | `shani_3` | Golpe Arterial | `nearest` | 85 | 0 | `pvfx:impacts/blood-splat` | pvfx (pvfx:impacts/blood-splat) | Melee |
| `shani` | 4 | `shani_4` | Tenda de Socorros | `aoe_self` | 0 | 160 | `pvfx:nature/bloom-heal` | pvfx (pvfx:nature/bloom-heal) | AoE Chão |
| `shani` | 5 | `shani_5` | Lâmina Tóxica | `nearest` | 90 | 0 | `pvfx:melee/dagger-slash` | pvfx (pvfx:melee/dagger-slash) | Melee |
| `shani` | 6 | `shani_6` | Sutura de Emergência | `nearest` | 220 | 0 | `pvfx:ui/heal-plus` | pvfx (pvfx:ui/heal-plus) | Projétil |
| `shani` | 7 | `shani_7` | Execução Cirúrgica | `nearest` | 90 | 0 | `pvfx:impacts/crit-hit` | pvfx (pvfx:impacts/crit-hit) | Melee |
| `shani` | 8 | `shani_8` | Milagre de Brenna | `aoe_self` | 0 | 190 | `pvfx:holy/sanctuary` | pvfx (pvfx:holy/sanctuary) | AoE Chão |
| `syanna` | 1 | `syanna_1` | Punhal de Beauclair | `single` | 65 | 0 | `pvfx:melee/dagger-slash` | playWeaponSwing (Slot 1) + pvfx (pvfx:melee/dagger-slash) | Melee |
| `syanna` | 2 | `syanna_2` | Lâmina Envenenada | `nearest` | 65 | 0 | `pvfx:status/poisoned` | pvfx (pvfx:status/poisoned) | Melee |
| `syanna` | 3 | `syanna_3` | Virote Oculto | `nearest` | 200 | 0 | `pvfx:projectiles/poison-dart` | pvfx (pvfx:projectiles/poison-dart) | Projétil |
| `syanna` | 4 | `syanna_4` | Névoa das Mil Fábulas | `self` | 0 | 0 | `pvfx:smoke/smoke-bomb` | pvfx (pvfx:smoke/smoke-bomb) | Buff |
| `syanna` | 5 | `syanna_5` | Chuva de Adagas | `aoe_self` | 0 | 105 | `pvfx:melee/rapier-flurry` | pvfx (pvfx:melee/rapier-flurry) | AoE Chão |
| `syanna` | 6 | `syanna_6` | Fita Encantada | `self` | 0 | 0 | `pvfx:holy/purify` | pvfx (pvfx:holy/purify) | Buff |
| `syanna` | 7 | `syanna_7` | Golpe Traiçoeiro | `line` | 150 | 0 | `pvfx:shadow/shadow-step` | pvfx (pvfx:shadow/shadow-step) | Projétil |
| `syanna` | 8 | `syanna_8` | Vingança do Sol Negro | `area_target` | 200 | 125 | `pvfx:explosions/toxic-explosion` | pvfx (pvfx:explosions/toxic-explosion) | AoE Chão |
| `triss` | 1 | `triss_1` | Centelha Ígnea | `single` | 240 | 0 | `pvfx:projectiles/fireball-flight` | playWeaponSwing (Slot 1) + pvfx (pvfx:projectiles/fireball-flight) | Projétil |
| `triss` | 2 | `triss_2` | Labareda de Teméria | `nearest` | 240 | 0 | `pvfx:fire/fireball-impact` | pvfx (pvfx:fire/fireball-impact) | Projétil |
| `triss` | 3 | `triss_3` | Onda Incendiária | `line` | 150 | 0 | `pvfx:fire/fire-breath` | pvfx (pvfx:fire/fire-breath) | Projétil |
| `triss` | 4 | `triss_4` | Escudo de Brasas | `self` | 0 | 0 | `pvfx:fire/flame-ring` | pvfx (pvfx:fire/flame-ring) | Buff |
| `triss` | 5 | `triss_5` | Explosão de Sodden | `area_target` | 220 | 110 | `pvfx:explosions/fire-nova` | pvfx (pvfx:explosions/fire-nova) | AoE Chão |
| `triss` | 6 | `triss_6` | Cauterização Arcana | `nearest` | 200 | 0 | `pvfx:holy/holy-heal` | pvfx (pvfx:holy/holy-heal) | Projétil |
| `triss` | 7 | `triss_7` | Passo de Cinzas | `line` | 160 | 95 | `pvfx:fire/fire-dash` | pvfx (pvfx:fire/fire-dash) | AoE Chão |
| `triss` | 8 | `triss_8` | Granizo de Merigold | `area_target` | 240 | 135 | `pvfx:fire/meteor-strike` | pvfx (pvfx:fire/meteor-strike) | AoE Chão |
| `vivienne` | 1 | `vivienne_1` | Lâmina de Brisa | `single` | 230 | 0 | `pvfx:wind/wind-slash-wave` | playWeaponSwing (Slot 1) + pvfx (pvfx:wind/wind-slash-wave) | Projétil |
| `vivienne` | 2 | `vivienne_2` | Rajada de Toussaint | `cone` | 175 | 100 | `pvfx:wind/wind-gust` | pvfx (pvfx:wind/wind-gust) | AoE Chão |
| `vivienne` | 3 | `vivienne_3` | Dança dos Ventos | `line` | 200 | 100 | `pvfx:movement/air-dash-burst` | pvfx (pvfx:movement/air-dash-burst) | AoE Chão |
| `vivienne` | 4 | `vivienne_4` | Encanto da Dama | `single` | 220 | 100 | `pvfx:status/charm-pulse` | pvfx (pvfx:status/charm-pulse) | AoE Chão |
| `vivienne` | 5 | `vivienne_5` | Maldição do Oriol | `single` | 230 | 100 | `pvfx:holy/golden-spark` | pvfx (pvfx:holy/golden-spark) | AoE Chão |
| `vivienne` | 6 | `vivienne_6` | Plumas Cortantes | `projectile` | 240 | 100 | `pvfx:wind/wind-slash-wave` | pvfx (pvfx:wind/wind-slash-wave) | AoE Chão |
| `vivienne` | 7 | `vivienne_7` | Véu da Brisa | `self` | 0 | 100 | `pvfx:holy/shield-bubble` | pvfx (pvfx:holy/shield-bubble) | Buff |
| `vivienne` | 8 | `vivienne_8` | Tempestade Dourada | `area_target` | 240 | 100 | `pvfx:wind/tornado-vortex` | pvfx (pvfx:wind/tornado-vortex) | AoE Chão |
| `vlodimir` | 1 | `vlodimir_1` | Estocada Espectral | `single` | 65 | 0 | `pvfx:melee/rapier-flurry` | playWeaponSwing (Slot 1) + pvfx (pvfx:melee/rapier-flurry) | Melee |
| `vlodimir` | 2 | `vlodimir_2` | Atravessar Corpos | `line` | 150 | 0 | `pvfx:shadow/shadow-step` | pvfx (pvfx:shadow/shadow-step) | Projétil |
| `vlodimir` | 3 | `vlodimir_3` | Galanteio Provocador | `aoe_self` | 0 | 140 | `pvfx:shadow/hex-sigil` | pvfx (pvfx:shadow/hex-sigil) | AoE Chão |
| `vlodimir` | 4 | `vlodimir_4` | Forma Espectral | `self` | 0 | 0 | `pvfx:shadow/ghost-wisp` | pvfx (pvfx:shadow/ghost-wisp) | Buff |
| `vlodimir` | 5 | `vlodimir_5` | Dança das Bodas | `aoe_self` | 0 | 110 | `pvfx:melee/spin-slash` | pvfx (pvfx:melee/spin-slash) | AoE Chão |
| `vlodimir` | 6 | `vlodimir_6` | Lâmina Fantasma | `nearest` | 110 | 0 | `pvfx:melee/rapier-flurry` | pvfx (pvfx:melee/rapier-flurry) | Impacto |
| `vlodimir` | 7 | `vlodimir_7` | Sopro do Além | `area_target` | 180 | 95 | `pvfx:ice/frost-breath` | pvfx (pvfx:ice/frost-breath) | AoE Chão |
| `vlodimir` | 8 | `vlodimir_8` | Assombração dos Von Everec | `aoe_self` | 0 | 150 | `pvfx:shadow/soul-harvest` | pvfx (pvfx:shadow/soul-harvest) | AoE Chão |
| `yennefer` | 1 | `yennefer_1` | Raio de Obsidiana | `single` | 240 | 0 | `pvfx:projectiles/lightning-bolt-flight` | playWeaponSwing (Slot 1) + pvfx (pvfx:projectiles/lightning-bolt-flight) | Projétil |
| `yennefer` | 2 | `yennefer_2` | Corvo de Obsidiana | `nearest` | 240 | 0 | `pvfx:custom/obsidian-raven` | pvfx (pvfx:custom/obsidian-raven) | Projétil |
| `yennefer` | 3 | `yennefer_3` | Maldição de Vengerberg | `nearest` | 200 | 0 | `pvfx:arcane/dispel` | pvfx (pvfx:arcane/dispel) | Projétil |
| `yennefer` | 4 | `yennefer_4` | Portal de Aretuza | `line` | 160 | 90 | `pvfx:arcane/portal-summon` | pvfx (pvfx:arcane/portal-summon) | AoE Chão |
| `yennefer` | 5 | `yennefer_5` | Onda Telecinética | `aoe_self` | 0 | 115 | `pvfx:impacts/shockwave-ring` | pvfx (pvfx:impacts/shockwave-ring) | AoE Chão |
| `yennefer` | 6 | `yennefer_6` | Explosão do Caos | `area_target` | 220 | 120 | `pvfx:shadow/void-implosion` | pvfx (pvfx:shadow/void-implosion) | AoE Chão |
| `yennefer` | 7 | `yennefer_7` | Rito Necromântico | `nearest` | 200 | 0 | `pvfx:shadow/soul-drain` | pvfx (pvfx:shadow/soul-drain) | Projétil |
| `yennefer` | 8 | `yennefer_8` | Fúria da Estrela de Obsidiana | `area_target` | 240 | 135 | `pvfx:lightning/lightning-strike` | pvfx (pvfx:lightning/lightning-strike) | AoE Chão |
| `zoltan` | 1 | `zoltan_1` | Machadada de Mahakam | `single` | 65 | 0 | `pvfx:melee/axe-smear` | playWeaponSwing (Slot 1) + pvfx (pvfx:melee/axe-smear) | Melee |
| `zoltan` | 2 | `zoltan_2` | Quebra-Escudos | `nearest` | 65 | 0 | `pvfx:ui/guard-break` | pvfx (pvfx:ui/guard-break) | Melee |
| `zoltan` | 3 | `zoltan_3` | Brado de Mahakam | `aoe_self` | 0 | 140 | `pvfx:telegraphs/boss-roar-wave` | pvfx (pvfx:telegraphs/boss-roar-wave) | AoE Chão |
| `zoltan` | 4 | `zoltan_4` | Investida Anã | `line` | 150 | 0 | `pvfx:movement/air-dash-burst` | pvfx (pvfx:movement/air-dash-burst) | Projétil |
| `zoltan` | 5 | `zoltan_5` | Giro da Sihil | `aoe_self` | 0 | 105 | `pvfx:melee/spin-slash` | pvfx (pvfx:melee/spin-slash) | AoE Chão |
| `zoltan` | 6 | `zoltan_6` | Juramento de Mahakam | `self` | 0 | 0 | `pvfx:status/berserk` | pvfx (pvfx:status/berserk) | Buff |
| `zoltan` | 7 | `zoltan_7` | Arremesso de Machadinha | `nearest` | 200 | 0 | `pvfx:custom/throwing-axe` | pvfx (pvfx:custom/throwing-axe) | Projétil |
| `zoltan` | 8 | `zoltan_8` | Linha de Frente da Companhia Livre | `aoe_self` | 0 | 160 | `pvfx:impacts/ground-slam` | pvfx (pvfx:impacts/ground-slam) | AoE Chão |

## 5. Diagnóstico Objetivo dos Padrões Quebrados (Números Reais)

1. **Animações rápidas demais (< 250ms ou FPS >= 20):** **3** de 358 spritesheets `pvfx:` estão abaixo de 250ms ou com FPS >= 20:
   - `pvfx:melee/shadow-claw`: 12 frames @ 20 FPS = **600ms**
   - `pvfx:movement/speed-lines`: 12 frames @ 20 FPS = **600ms**
   - `pvfx:ui/combo-flash`: 11 frames @ 20 FPS = **550ms**

2. **Rotação `atan2` em spritesheets que NÃO deveriam rotacionar:**
   - Em `GameScene.js:7377` (`line`) e `GameScene.js:7456` (`single/nearest` com `travelDist > 8`), `spr.setRotation(aimAngle)` é aplicado indistintamente a qualquer `pvfx:`, inclusive **45** efeitos simétricos/circulares/de chão (`pvfx:arcane/mana-shield`, `pvfx:arcane/shield-shatter`, `pvfx:crafting/watering-splash`, `pvfx:explosions/arcane-burst`, `pvfx:explosions/fire-nova`, `pvfx:explosions/firework-burst`, `pvfx:fire/flame-ring`, `pvfx:fire/ground-flames`...).
3. **Divergência de ponto inicial (`fromX/Y`) e ponto de impacto (`toX/Y`):**
   - `CombatSystem.js:273` envia `fromX = player.x`, `fromY = player.y` (pés do personagem) e `targetX/Y` nos pés do alvo.
   - `GameScene.js:7301–7303` subtrai `-24px` fixo (`casterY = fromY - 24`, `impactY = rawImpactY - 24`), o que desloca o VFX em sprites menores (Zoltan 80%) ou maiores (bosses 120–180px).
   - `playWeaponSwing` (`GameScene.js:8131`) usa `originY = heroSprite.y - 24` e `ty = tgt.y - displayHeight * 0.45`.
4. **Escala distorcida frente a sprites `32×32` / `60px`:**
   - **51** spritesheets possuem `frameWidth >= 128px`, e quando `targetMode === 'aoe_self'` / `'area_target'` (`GameScene.js:7395`), a fórmula `Clamp((aoeRadius * 1.6) / frameW, 0.8, 1.8)` força escala mínima `0.8`, gerando VFX de **102px a 345px** em volta de um herói de `60px`.
5. **Skills disparando 2+ camadas ao mesmo tempo:**
   - Hoje **26** skills disparam mais de uma camada (todas as **Slot 1** que possuem `playWeaponSwing` + `pvfx:`/`anim_*` ao mesmo tempo).

## 6. Estrutura de Automação Viável

Sim — os metadados atuais da tabela `skills` (`hero_id`, `slot`, `target_mode`, `range`, `radius`, `animation_id`, `effect_type`) combinados com `pvfx_catalog.json` permitem classificar e normalizar **100% das 208 skills** automaticamente por regras de arquétipo sem edição manual no `/admin`:
- **Regra 1 (Slot 1 Básico):** manter `playWeaponSwing` apenas para armas/arcos/garras sem `pvfx:`, ou desligar `pvfx:` no Slot 1 quando já há `playWeaponSwing` limpo.
- **Regra 2 (Classificação automática em 5 arquétipos):** `Buff` (`target_mode = 'self'`), `AoE Chão` (`aoe_self`/`area_target`/`pvfx:ground/`), `Projétil` (`-flight`/`arrow`/`bolt`/`range >= 140`), `Melee` (`range <= 95`/`cone`/`line`), `Impacto` (restante).
- **Regra 3 (Lock de rotação por categoria):** só aplicar `atan2` em `Projétil`, `line` e cortes direcionais (`slash`/`thrust`); travar rotação em `0` para `Buff`, `AoE Chão` e `Impacto` simétricos.
- **Regra 4 (Duração mínima legível):** normalizar `FPS` / `timeScale` para que nenhuma skill dure menos que `260ms` (melee) ou `320ms` (impacto/AoE).
- **Regra 5 (Escala por altura do alvo/raio real):** usar `40–48px` em melee single, `aoeRadius * 1.1` (máx `144px`) em AoE, e `originY` proporcional a `displayHeight * 0.45`.
