# Auditoria Final Pré-Teste — The Witcher MMO 2D

- **Data da auditoria:** 2026-12-06T17:46:08.176Z
- **Modo:** 100% Somente Leitura (nenhuma alteração feita no banco ou código)

## Placar Geral de Integridade

| Bloco | Status | Resumo |
|---|---|---|
| 1. NPCs do Pomar Branco | ✅ OK | 16 NPCs auditados; 0 receitas quebradas |
| 2. Sincronia Banco (Itens, Quests, Spawns, Baús, Eventos) | ✅ OK | 274 itens (0 ícones quebrados), 36 quests (0 erros), 0 spawns, Baús 4/mapa OK |
| 3. Habilidades dos 23 Heróis (184 skills) | ✅ OK | Pipeline completo verificado; 73 `effect_type` mapeados (0 em fallback) |
| 4. Inimigos (Sprites, Mecânicas & Anti-Stuck) | ❌ ALERTA (1) | 37/37 escalas sincronizadas (0 divergências); 12/12 mecânicas verificadas |

## 1. Todos os NPCs do Pomar Branco (Comportamento, Sistema & Código)

| ID | Nome | Posição | Sprite / Escala | Função / Vínculos | Handlers (`arquivo:linha`) | Status |
|---|---|---|---|---|---|---|
| `gaunter` | Gaunter O'Dimm | (-, -) | gaunter (scale 0.24) | interação | `socketHandlers.js:?, gaunter:?` | ✅ OK |
| `vesemir` | Vesemir | (-, -) | vesemir (scale 0.24) | interação • 11 quests | `socketHandlers.js:?, quest:2702/2770` | ✅ OK |
| `hathori` | Éibhear Hattori | (-, -) | hathori (scale 0.24) | interação • 20 itens loja | `socketHandlers.js:?, craft:2398` | ✅ OK |
| `avalach` | Avallac'h | (-, -) | avalach (scale 0.24) | interação • 1 quests | `socketHandlers.js:?, quest:2702/2770` | ✅ OK |
| `vivaldi` | Vimme Vivaldi | (-, -) | vivaldi (scale 0.2) | interação | `socketHandlers.js:?, market:1998, mail:?` | ✅ OK |
| `ves` | Ves | (-, -) | ves (scale 0.24) | interação • 1 quests | `socketHandlers.js:?, quest:2702/2770` | ✅ OK |
| `vernonroche` | Vernon Roche | (-, -) | vernonroche (scale 0.24) | interação • 11 quests | `socketHandlers.js:?, quest:2702/2770` | ✅ OK |
| `tomira` | Tomira | (-, -) | tomira (scale 0.24) | interação • 20 itens loja | `socketHandlers.js:?, shop:2398` | ✅ OK |
| `arminho` | Arminho | (-, -) | arminho (scale 0.24) | interação • 11 quests | `socketHandlers.js:?, quest:2702/2770` | ✅ OK |
| `trololo` | Trololo | (-, -) | trololo (scale 0.24) | interação | `socketHandlers.js:?` | ✅ OK |
| `damadolago` | Dama do Lago | (-, -) | damadolago (scale 0.24) | interação | `socketHandlers.js:?` | ✅ OK |
| `sarah` | Sarah | (-, -) | sarah (scale 0.24) | interação | `socketHandlers.js:?` | ✅ OK |
| `johnny` | Johnny | (-, -) | johnny (scale 0.24) | interação | `socketHandlers.js:?` | ✅ OK |
| `crach` | Crach an Craite | (-, -) | crach (scale 0.24) | interação | `socketHandlers.js:?, arena:?` | ✅ OK |
| `baraosangrento` | Barão Sanguinário | (-, -) | baraosangrento (scale 0.24) | interação | `socketHandlers.js:?` | ✅ OK |
| `hattori` | Hattori | (-, -) | npc_ferreiro (scale 0.34) | interação • 1 quests | `socketHandlers.js:?, craft:2398` | ✅ OK |

- **Receitas de Forja/Alquimia (`crafting_recipes`):** 0 receitas auditadas — **✅ 100% válidas**.

## 2. Sincronia Geral com o Banco de Dados

- **Itens (`items`):** **274 itens** cadastrados; **0** caminhos quebrados/vazios (✅ OK).
- **Heróis (`hero_classes`):** **23 heróis** com `archetype`/`subclass` (✅ 23/23 completos) e equipamentos iniciais (✅ 100% válidos).
- **Quests (`game_quests`):** **36 missões** validadas — **✅ 0 erros**.
- **Baús de Tesouro (4/mapa a cada 30 min):**
  - Timer 30 min (`1800000ms`): `GameEngine.js:184` (✅ OK)
  - Abertura atômica + `withPlayerLock` + distância `<= 90px`: `socketHandlers.js:1756` (✅ OK)
  - Itens estáticos da tabela RNG válidos em `items`: **21/21** (✅ OK)
  - Renderização pixel-art (`chest.png`): `GameScene.js:357` (✅ asset presente)
- **Eventos & Safe Zones:**
  - `isInSafeZone`: definido em `MapManager.js:335`, checado em `GameEngine.js` (L235, L322, L455, L778), `Monster.js` (L173, L174, L175, L419, L440, L1049, L1057, L1073, L1075, L1172), `CombatSystem.js` (nenhum).
  - **Arena 3v3:** `ArenaManager.js:17` (✅ OK).
  - **World Bosses (`scheduler_runs`):** 0 registros salvos no banco.

### Respawns por Mapa (`maps`)

| Mapa (`id`) | Nome | Spawns | Safe Zones | Spawns em Safe Zone |
|---|---|---:|---:|---:|
| `ilhatarrafa` | Ilha Tarrafa | 0 | 0 | 0 |
| `pomarbranco` | Pomar Branco | 0 | 0 | 0 |
| `encruzilhadadopomar` | Encruzilhada do Pomar | 0 | 0 | 0 |
| `pantanoretorcido` | Pântano Retorcido | 0 | 0 | 0 |
| `poleirodocorvo` | Poleiro do Corvo | 0 | 0 | 0 |
| `ruinascarbonizadas` | Ruínas Carbonizadas | 0 | 0 | 0 |
| `undvik` | Undvik — Campo de Gelo | 0 | 0 | 0 |
| `byways` | Byways | 0 | 0 | 0 |
| `carvalhoancestral` | Carvalho Ancestral | 0 | 0 | 0 |
| `drakkar` | Drakkar de Skellige | 0 | 0 | 0 |
| `kaermorhen` | Kaer Morhen | 0 | 0 | 0 |
| `lindenvale` | Lindenvale | 0 | 0 | 0 |
| `minadoirmao` | Mina do Irmão Desaparecido | 0 | 0 | 0 |
| `midcopse` | Midcopse | 0 | 0 | 0 |

## 3. Comportamento & Código das Habilidades dos 23 Heróis

### Pipeline do `CombatSystem.js`
- `handlePlayerSkillCast`: `CombatSystem.js:71`
- Validação de Energia / Cooldown: `CombatSystem.js:82` / `CombatSystem.js:83`
- Teto combinado de `4.5×`: `CombatSystem.js:886`
- Ponderação híbrida `0.55x`: `CombatSystem.js:658`
- Diminishing Returns de CC: `CombatSystem.js:971`
- Escala dinâmica de grupo (2–4+ jogadores): `Monster.js:824`
- Alvos aliados (`isFriendlyTarget`): `CombatSystem.js:55`

### Catálogo de `effect_type` nas 184 Skills

| `effect_type` | Qtd Skills | Handler | Status |
|---|---:|---|---|
| `stun` | 12 | `CombatSystem.js:960` | ✅ OK |
| `damage` | 11 | `CombatSystem.js:87` | ✅ OK |
| `slow` | 9 | `CombatSystem.js:829` | ✅ OK |
| `bleed` | 9 | `CombatSystem.js:727` | ✅ OK |
| `knockback` | 9 | `CombatSystem.js:1057` | ✅ OK |
| `shield` | 8 | `CombatSystem.js:7` | ✅ OK |
| `burn` | 8 | `CombatSystem.js:829` | ✅ OK |
| `armor_shred` | 7 | `CombatSystem.js:724` | ✅ OK |
| `blink` | 6 | `CombatSystem.js:37` | ✅ OK |
| `blind` | 6 | `CombatSystem.js:741` | ✅ OK |
| `taunt` | 5 | `CombatSystem.js:967` | ✅ OK |
| `dash` | 5 | `CombatSystem.js:38` | ✅ OK |
| `heal_over_time` | 4 | `CombatSystem.js:16` | ✅ OK |
| `root` | 4 | `CombatSystem.js:829` | ✅ OK |
| `drain` | 4 | `CombatSystem.js:675` | ✅ OK |
| `buff_atk_speed` | 3 | `CombatSystem.js:26` | ✅ OK |
| `weaken` | 3 | `CombatSystem.js:1016` | ✅ OK |
| `pierce_crit` | 3 | `CombatSystem.js:719` | ✅ OK |
| `poison` | 3 | `CombatSystem.js:727` | ✅ OK |
| `cleanse_and_heal` | 3 | `CombatSystem.js:17` | ✅ OK |
| `invulnerable` | 2 | `CombatSystem.js:113` | ✅ OK |
| `heal_and_aoe_damage` | 2 | `CombatSystem.js:586` | ✅ OK |
| `fear` | 2 | `CombatSystem.js:965` | ✅ OK |
| `vulnerability` | 2 | `CombatSystem.js:724` | ✅ OK |
| `parry` | 2 | `CombatSystem.js:11` | ✅ OK |
| `silence` | 2 | `CombatSystem.js:965` | ✅ OK |
| `stealth` | 2 | `CombatSystem.js:13` | ✅ OK |
| `freeze` | 2 | `CombatSystem.js:965` | ✅ OK |
| `multi_hit` | 2 | `CombatSystem.js:607` | ✅ OK |
| `reflect` | 1 | `CombatSystem.js:10` | ✅ OK |
| `multi_blink_crit` | 1 | `CombatSystem.js:573` | ✅ OK |
| `magic_weapon_buff` | 1 | `CombatSystem.js:28` | ✅ OK |
| `retreat_slow` | 1 | `CombatSystem.js:41` | ✅ OK |
| `crit_if_debuffed` | 1 | `CombatSystem.js:723` | ✅ OK |
| `lifesteal_aoe` | 1 | `CombatSystem.js:676` | ✅ OK |
| `summon_minions` | 1 | `CombatSystem.js:645` | ✅ OK |
| `crit_if_marked` | 1 | `CombatSystem.js:724` | ✅ OK |
| `pull` | 1 | `CombatSystem.js:1064` | ✅ OK |
| `decoy_explosion` | 1 | `CombatSystem.js:645` | ✅ OK |
| `cleanse_and_shield` | 1 | `CombatSystem.js:9` | ✅ OK |
| `heal_and_atk_buff` | 1 | `CombatSystem.js:20` | ✅ OK |
| `leap_slow` | 1 | `CombatSystem.js:40` | ✅ OK |
| `cleanse_and_atk_buff` | 1 | `CombatSystem.js:22` | ✅ OK |
| `spin_cc_immune` | 1 | `CombatSystem.js:510` | ✅ OK |
| `giant_slayer` | 1 | `CombatSystem.js:817` | ✅ OK |
| `lifesteal_buff` | 1 | `CombatSystem.js:24` | ✅ OK |
| `chain_lightning` | 1 | `CombatSystem.js:624` | ✅ OK |
| `reveal_and_shred` | 1 | `CombatSystem.js:713` | ✅ OK |
| `chain_lightning_4` | 1 | `CombatSystem.js:624` | ✅ OK |
| `poison_and_slow` | 1 | `CombatSystem.js:1045` | ✅ OK |
| `heal` | 1 | `CombatSystem.js:14` | ✅ OK |
| `knockback_and_retreat` | 1 | `CombatSystem.js:43` | ✅ OK |
| `detonate_traps` | 1 | `CombatSystem.js:829` | ✅ OK |
| `shield_and_stun` | 1 | `CombatSystem.js:516` | ✅ OK |
| `shield_cc_immune` | 1 | `CombatSystem.js:8` | ✅ OK |
| `execute` | 1 | `CombatSystem.js:820` | ✅ OK |
| `bleed_amp` | 1 | `CombatSystem.js:823` | ✅ OK |
| `undying` | 1 | `CombatSystem.js:12` | ✅ OK |
| `speed_buff` | 1 | `CombatSystem.js:27` | ✅ OK |
| `damage_reduction` | 1 | `CombatSystem.js:513` | ✅ OK |
| `cleanse_and_energy` | 1 | `CombatSystem.js:23` | ✅ OK |
| `cleanse_heal_aoe` | 1 | `CombatSystem.js:18` | ✅ OK |
| `lifesteal_party_aoe` | 1 | `CombatSystem.js:680` | ✅ OK |
| `blood_transfusion` | 1 | `CombatSystem.js:25` | ✅ OK |
| `poison_and_antiheal` | 1 | `CombatSystem.js:1051` | ✅ OK |
| `mass_heal_immunity` | 1 | `CombatSystem.js:19` | ✅ OK |
| `retreat_cleanse` | 1 | `CombatSystem.js:42` | ✅ OK |
| `dash_crit_ready` | 1 | `CombatSystem.js:39` | ✅ OK |
| `poison_weapon_buff` | 1 | `CombatSystem.js:29` | ✅ OK |
| `crit_bonus_poisoned` | 1 | `CombatSystem.js:727` | ✅ OK |
| `magic_shred` | 1 | `CombatSystem.js:967` | ✅ OK |
| `knockback_and_party_def` | 1 | `CombatSystem.js:526` | ✅ OK |
| `heal_and_cc_immune` | 1 | `CombatSystem.js:21` | ✅ OK |

## 4. Inimigos: Sprites, Mecânicas & Segurança Anti-Travamento / Anti-Mob-Stacking

- **Sprites & Escalas (37 monstros):** ✅ 37/37 sincronizados entre `monsters.scale` e `sprites_manifest.json` | Monstros `32×48` com escala `< 1.0`: **0** (✅ nenhum).

### Mecânicas Especiais em `Monster.js`

| Mecânica / Ação | Localização | Status |
|---|---|---|
| `teleport` | `Monster.js:1039` | ✅ OK |
| `teleport_center` | `Monster.js:1070` | ✅ OK |
| `force_field` | `Monster.js:1085` | ✅ OK |
| `intangible` | `Monster.js:854` | ✅ OK |
| `invisibility` | `Monster.js:1109` | ✅ OK |
| `explode` | `Monster.js:1165` | ✅ OK |
| `summon` | `Monster.js:1005` | ✅ OK |
| `clone` | `Monster.js:882` | ✅ OK |
| `retreat_grids` | `Monster.js:1123` | ✅ OK |
| `increase_cooldown` | `Monster.js:1181` | ✅ OK |
| `applyEffect` | `Monster.js:1151` | ✅ OK |
| `immunities` | `Monster.js:869` | ✅ OK |

### Segurança Anti-Bloqueio de Colisão & Anti-Acúmulo de Oponentes

- **`moveWithSliding`:** `Monster.js:184`
- **`checkAntiStuck`:** `Monster.js:239`
- **`applySoftMonsterSeparation`:** `GameEngine.js:N/A`
- **Cap de Aggro Simultâneo:** Linha 444
- **Leash / Retorno ao Spawn:** `Monster.js:55`
- **Proteção contra Safe Zone:** `Monster.js:173` + `GameEngine.js:235`

```js
// Monster.js — moveWithSliding
184:   moveWithSliding(dx, dy, step) {
185:     const dist = Math.hypot(dx, dy);
186:     if (dist < 0.001 || step <= 0) return 0;
187: 
188:     const mx = (dx / dist) * step;
189:     const my = (dy / dist) * step;
190:     const oldX = this.x;
191:     const oldY = this.y;
192: 
193:     // Eixo X independente
194:     const candX = this.x + mx;
```
```js
// Monster.js — checkAntiStuck
239:   checkAntiStuck(dt) {
240:     if (!this.isMoving) {
241:       this._stuckTimer = 0;
242:       this._stuckCheckX = this.x;
243:       this._stuckCheckY = this.y;
244:       return;
245:     }
246:     const movedSinceCheck = Math.hypot(this.x - this._stuckCheckX, this.y - this._stuckCheckY);
247:     if (movedSinceCheck >= 6) {
248:       this._stuckTimer = 0;
249:       this._stuckCheckX = this.x;
```
