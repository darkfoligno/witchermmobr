# VERIFICAÇÃO RESTANTE — AUDITORIA CLAUDE
> Inspeção 100% somente leitura em 2026-12-06T07:18:47.133Z. **Zero alterações no jogo.**

**Placar (5 itens):** ✅ CONFIRMADO / REAL: **1** | 🛡️ JÁ SEGURO / OK: **0** | ⚠️ PRECISA DE AJUSTE: **4**

## 1. Enums de Tipo/Comportamento de Monstros & Óleos — ⚠️ PRECISA DE AJUSTE
- **Valores distintos de `monsters.type`:** `beast` (7), `necrophage` (6), `insectoid` (5), `relict` (3), `specter` (2), `construct` (2), `boss` (2), `Espectros` (2), `vampire` (1), `ogroid` (1), `hybrid` (1), `elementa` (1), `cursed` (1), `Necrófagos` (1), `Híbridos` (1), `Draconídeos` (1).
- **Valores distintos de `monsters.behavior`:** `passive` (31), `aggressive` (6).
- **Óleos / bônus por tipo (`src/game/WitcherItemEffects.js`):** checagem de `monster.type` encontrada = **NÃO**.
- **Diagnóstico:** Há mistura de idioma/capitalização nos tipos de monstros no banco (ex.: português/inglês ou maiúscula/minúscula), exigindo normalização (`toLowerCase()`) ou enum único para óleos baterem 100%. 
- **Evidências:** `src/game/WitcherItemEffects.js:3: const OIL_MAP = {` | `src/game/WitcherItemEffects.js:4: OIL_BEAST: { targetCat: "beast", bonusPct: 25, label: "Feras" },` | `src/game/WitcherItemEffects.js:5: OIL_NECROPHAGE: { targetCat: "necrophage", bonusPct: 25, label: "Necrófagos" },` | `src/game/WitcherItemEffects.js:6: ITEM_NECRO_OIL: { targetCat: "necrophage", bonusPct: 25, label: "Necrófagos" },` | `src/game/WitcherItemEffects.js:7: OIL_OGROID: { targetCat: "ogroid", bonusPct: 25, label: "Ogroides" },` | `src/game/WitcherItemEffects.js:8: OIL_HANGED_MAN: { targetCat: "humanoid", bonusPct: 25, label: "Humanoides" },`

## 2. Multiplicadores Empilhados, Teto de Dano & `giant_slayer` — ⚠️ PRECISA DE AJUSTE
- **Local:** `src/game/CombatSystem.js:798` (`if (eff === "giant_slayer" && (mon.isBoss || mon.template?.is_boss || mon.maxHp >= 600)) {`).
- **Empilhamento:** `rawDmg` multiplica em sequência: `hitScale × lvlMult × stanceMods × eff (giant_slayer 1.5x / execute 1.75x / bleed_amp 1.5x / detonate_traps 1.55x) × buffs (atk_buff 1.25x / chaos 1.5x / transform 1.5x) × crit (1.85x+)`. **Não há teto global de multiplicador ou dano máximo** em `CombatSystem.js`.
- **`giant_slayer` (`maxHp >= 600`):** no banco atual existem **17 monstros comuns** (não-bosses) com `max_hp >= 600`, portanto `giant_slayer` ativa contra quase todo monstro mid/end-game (Lv 5+) em vez de apenas Bosses/Elites. Em PvP contra jogadores, `dealSkillDamageToMonster` só roda em monstros (não afeta jogadores).

## 3. Unidades de `%` / Frações & Arena vs Bots — ⚠️ PRECISA DE AJUSTE
- **Local:** `src/game/ArenaManager.js:338`.
- **Convenção de unidades:** `HeroStances.js` usa frações decimais (`0.12`, `1.15`), `ArenaManager.js` usa inteiros percentuais (`18`, `50`, divididos por `100` ao aplicar), e `Monster.js` usa tanto frações (`chance: 0.35`) quanto percentuais inteiros (`damageReductionPct: 80`, `regenPctPerSec: 1.8`). Cada consumidor converte corretamente sua própria unidade, mas a convenção mista aumenta risco de erro humano ao editar JSONs futuros.
- **Arena Bots vs PvP:** em `ArenaManager._finishRoom()`, partidas com `room.vsBots === true` gravam no mesmo contador `player.flags.arena_wins` / `arena_losses` das partidas PvP reais (não há separação `arena_bot_wins` vs `arena_pvp_wins`).

## 4. Slot 1 com CC & Imunidades de Heróis — ⚠️ PRECISA DE AJUSTE
- **Skills de Slot 1 com efeito especial/CC (15):** `cerys_1` (Golpe de Escudo: `stun`, CD 1000ms), `ciri_1` (Passo Relâmpago: `blink`, CD 1100ms), `dettlaff_1` (Garras Carmesim: `bleed`, CD 950ms), `dijkstra_1` (Golpe de Bengala: `slow`, CD 1050ms), `eskel_1` (Quen: Égide do Lobo: `shield`, CD 1200ms), `fringilla_1` (Seta Ilusória: `blind`, CD 1000ms), `keira_1` (Faísca de Velen: `chain_lightning`, CD 1000ms), `lambert_1` (Disparo de Besta Rápido: `bleed`, CD 1000ms), `letho_1` (Adagas da Víbora: `poison`, CD 1000ms), `morkvarg_1` (Rasgo Lupino: `bleed`, CD 950ms), `regis_1` (Frasco Corrosivo: `armor_shred`, CD 1000ms), `shani_1` (Corte Preciso: `bleed`, CD 950ms), `syanna_1` (Facas de Arremesso: `bleed`, CD 1000ms), `triss_1` (Bola de Fogo: `burn`, CD 1050ms), `vlodimir_1` (Estocada Fantasma: `pierce_crit`, CD 950ms).
- **Skills de Imunidade (`invulnerable`, `undying`, `shield_cc_immune`) (4):**
  - `letho_2` (**Quen: Armadura de Obsidiana**): `shield_cc_immune` | Duração `3000ms` / CD `6500ms` (uptime teórico: **46%**).
  - `ciri_3` (**Fuga Dimensional**): `invulnerable` | Duração `2000ms` / CD `8000ms` (uptime teórico: **25%**).
  - `vlodimir_7` (**Aparar Fantasmagórico**): `invulnerable` | Duração `2000ms` / CD `12000ms` (uptime teórico: **17%**).
  - `morkvarg_6` (**Maldição Imortal**): `undying` | Duração `5000ms` / CD `25000ms` (uptime teórico: **20%**).
- **Diagnóstico:** Existem 1 skill(s) com uptime >= 45% (com cartas de -60% CD na Arena podem ficar quase permanentes). 

## 5. Escala de Stats dos 23 Heróis & Faixa Lv 73–99 — ✅ CONFIRMADO / REAL
- **Nível máximo de monstros cadastrados no banco:** **Lv 72** (Nithral Lv 72). Monstros acima do Lv 72: **0** — confirmado que a faixa **Lv 73–99** atualmente não tem monstros dedicados (progressão até Lv 99 depende de repetir Nithral/World Bosses/quests).
- **Resumo de crescimento Nv. 1 → Nv. 99 (extremos entre os 23 heróis):**
  - Maior HP Lv 99: **Letho de Gulet** (`710 → 7100`) | Menor HP Lv 99: **Filippa Eilhart** (`390 → 3900`).
  - Maior ATK Lv 99: **Dettlaff van der Eretein** (`70 → 560`) | Maior MATK Lv 99: **Yennefer de Vengerberg** (`65 → 680`).
