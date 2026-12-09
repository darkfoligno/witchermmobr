# Relatório Comparativo — 23 Heróis vs 32 Monstros

*Leitura direta de `database/local.db`, `src/game/Player.js` e `src/game/rpgMakerCurves.js` (somente leitura).*

---

## 1. TABELA COMPLETA DOS 23 HERÓIS (ESTADO ATUAL NO BANCO)

### 1.1 Atributos Fixos, Velocidade e Curvas de EXP (`23/23` compartilham curva idêntica em `5` grupos)
| ID | Herói | Vel. Atk | Res. Debuff | Res. Crít | Dodge | Vel. Mov (1→99) | `exp_curve` (base/extra/accA/accB) | EXP (1→2 / Lv10 / Lv30 / Lv50 / Lv99) |
|---|---|---:|---:|---:|---|---|---|---:|
| `cerys` | Cerys an Craite | 720ms | 25% | 20% | 0% base (só postura/stealth) | 135→189 | `19/34/2/1` ⚠️ Igual a 12 (ciri, dettlaff, dijkstra…) | 113 / 3.502 / 290.646 / 2.213.733 / 33.185.864 |
| `ciri` | Cirilla (Ciri) | 800ms | 10% | 10% | 0% base (só postura/stealth) | 135→210 | `19/34/2/1` ⚠️ Igual a 12 (cerys, dettlaff, dijkstra…) | 113 / 3.502 / 290.646 / 2.213.733 / 33.185.864 |
| `dandelion` | Dandelion (Jaskier) | 800ms | 10% | 10% | 0% base (só postura/stealth) | 130→195 | `18/34/2/0` ⚠️ Igual a 2 (priscilla, shani) | 108 / 3.307 / 272.294 / 2.057.715 / 30.267.531 |
| `dettlaff` | Dettlaff van der Eretein | 650ms | 30% | 25% | 0% base (só postura/stealth) | 142→198 | `19/34/2/1` ⚠️ Igual a 12 (cerys, ciri, dijkstra…) | 113 / 3.502 / 290.646 / 2.213.733 / 33.185.864 |
| `dijkstra` | Sigismund Dijkstra | 850ms | 25% | 20% | 0% base (só postura/stealth) | 115→161 | `19/34/2/1` ⚠️ Igual a 12 (cerys, ciri, dettlaff…) | 113 / 3.502 / 290.646 / 2.213.733 / 33.185.864 |
| `eskel` | Eskel | 800ms | 10% | 10% | 0% base (só postura/stealth) | 122→180 | `20/34/2/1` ⚠️ Igual a 1 (hjalmar) | 117 / 3.682 / 305.943 / 2.330.247 / 34.932.492 |
| `filippa` | Filippa Eilhart | 950ms | 25% | 15% | 0% base (só postura/stealth) | 120→168 | `19/34/2/1` ⚠️ Igual a 12 (cerys, ciri, dettlaff…) | 113 / 3.502 / 290.646 / 2.213.733 / 33.185.864 |
| `fringilla` | Fringilla Vigo | 920ms | 22% | 14% | 0% base (só postura/stealth) | 122→170 | `19/34/2/0` ⚠️ Igual a 2 (keira, triss) | 113 / 3.491 / 287.419 / 2.172.027 / 31.949.054 |
| `geralt` | Geralt de Rívia | 800ms | 10% | 10% | 0% base (só postura/stealth) | 125→185 | `19/34/2/1` ⚠️ Igual a 12 (cerys, ciri, dettlaff…) | 113 / 3.502 / 290.646 / 2.213.733 / 33.185.864 |
| `hjalmar` | Hjalmar an Craite | 800ms | 30% | 25% | 0% base (só postura/stealth) | 120→168 | `20/34/2/1` ⚠️ Igual a 1 (eskel) | 117 / 3.682 / 305.943 / 2.330.247 / 34.932.492 |
| `keira` | Keira Metz | 800ms | 10% | 10% | 0% base (só postura/stealth) | 125→185 | `19/34/2/0` ⚠️ Igual a 2 (fringilla, triss) | 113 / 3.491 / 287.419 / 2.172.027 / 31.949.054 |
| `lambert` | Lambert | 800ms | 10% | 10% | 0% base (só postura/stealth) | 128→190 | `19/34/2/1` ⚠️ Igual a 12 (cerys, ciri, dettlaff…) | 113 / 3.502 / 290.646 / 2.213.733 / 33.185.864 |
| `letho` | Letho de Gulet | 820ms | 35% | 30% | 0% base (só postura/stealth) | 114→159 | `20/34/2/2` ⚠️ Igual a 1 (zoltan) | 117 / 3.694 / 309.344 / 2.374.154 / 36.234.398 |
| `morkvarg` | Morkvarg | 720ms | 30% | 25% | 0% base (só postura/stealth) | 130→182 | `19/34/2/1` ⚠️ Igual a 12 (cerys, ciri, dettlaff…) | 113 / 3.502 / 290.646 / 2.213.733 / 33.185.864 |
| `olgierd` | Olgierd von Everec | 730ms | 30% | 25% | 0% base (só postura/stealth) | 128→179 | `19/34/2/1` ⚠️ Igual a 12 (cerys, ciri, dettlaff…) | 113 / 3.502 / 290.646 / 2.213.733 / 33.185.864 |
| `priscilla` | Priscilla | 820ms | 18% | 12% | 0% base (só postura/stealth) | 132→184 | `18/34/2/0` ⚠️ Igual a 2 (dandelion, shani) | 108 / 3.307 / 272.294 / 2.057.715 / 30.267.531 |
| `regis` | Régis | 740ms | 30% | 25% | 0% base (só postura/stealth) | 136→190 | `19/34/2/1` ⚠️ Igual a 12 (cerys, ciri, dettlaff…) | 113 / 3.502 / 290.646 / 2.213.733 / 33.185.864 |
| `shani` | Shani | 880ms | 22% | 14% | 0% base (só postura/stealth) | 125→175 | `18/34/2/0` ⚠️ Igual a 2 (dandelion, priscilla) | 108 / 3.307 / 272.294 / 2.057.715 / 30.267.531 |
| `syanna` | Syanna | 630ms | 20% | 18% | 0% base (só postura/stealth) | 148→207 | `19/34/2/1` ⚠️ Igual a 12 (cerys, ciri, dettlaff…) | 113 / 3.502 / 290.646 / 2.213.733 / 33.185.864 |
| `triss` | Triss Merigold | 800ms | 10% | 10% | 0% base (só postura/stealth) | 120→175 | `19/34/2/0` ⚠️ Igual a 2 (fringilla, keira) | 113 / 3.491 / 287.419 / 2.172.027 / 31.949.054 |
| `vlodimir` | Vlodimir von Everec | 700ms | 25% | 20% | 0% base (só postura/stealth) | 138→193 | `19/34/2/1` ⚠️ Igual a 12 (cerys, ciri, dettlaff…) | 113 / 3.502 / 290.646 / 2.213.733 / 33.185.864 |
| `yennefer` | Yennefer de Vengerberg | 800ms | 10% | 10% | 0% base (só postura/stealth) | 122→180 | `19/34/2/1` ⚠️ Igual a 12 (cerys, ciri, dettlaff…) | 113 / 3.502 / 290.646 / 2.213.733 / 33.185.864 |
| `zoltan` | Zoltan Chivay | 800ms | 10% | 10% | 0% base (só postura/stealth) | 115→160 | `20/34/2/2` ⚠️ Igual a 1 (letho) | 117 / 3.694 / 309.344 / 2.374.154 / 36.234.398 |

### 1.2 Curvas de Atributos (`stat_curves`: `val1→val99 (γ)`)
| ID | HP | Energia | ATK Físico | ATK Mágico | DEF Física | DEF Mágica | Velocidade |
|---|---|---|---|---|---|---|---|
| `cerys` | 480→4800 (γ1) | 220→1760 (γ1) | 55→440 (γ1.05) | 24→192 (γ1.1) | 22→176 (γ1) | 20→160 (γ1) | 135→189 (γ0.95) |
| `ciri` | 460→5100 (γ1) | 220→2100 (γ1) | 56→540 (γ1.1) | 42→460 (γ1.15) | 18→210 (γ0.95) | 22→260 (γ1.05) | 135→210 (γ1) |
| `dandelion` | 440→4600 (γ1) | 240→2200 (γ1.05) | 36→340 (γ1) | 45→480 (γ1.1) | 20→220 (γ1) | 24→280 (γ1.05) | 130→195 (γ1) |
| `dettlaff` | 610→6100 (γ1) | 260→2080 (γ1) | 70→560 (γ1.05) | 40→320 (γ1.1) | 24→192 (γ1) | 26→208 (γ1) | 142→198 (γ0.95) |
| `dijkstra` | 570→5700 (γ1) | 220→1760 (γ1) | 46→368 (γ1.05) | 25→200 (γ1.1) | 28→224 (γ1) | 22→176 (γ1) | 115→161 (γ0.95) |
| `eskel` | 540→6000 (γ1.05) | 190→1700 (γ1) | 50→490 (γ1) | 32→350 (γ1.05) | 26→290 (γ1.1) | 22→240 (γ1.05) | 122→180 (γ0.95) |
| `filippa` | 390→3900 (γ1) | 370→2960 (γ1) | 22→176 (γ1.05) | 72→576 (γ1.1) | 14→112 (γ1) | 36→288 (γ1) | 120→168 (γ0.95) |
| `fringilla` | 400→4000 (γ1) | 360→2880 (γ1) | 22→176 (γ1.05) | 70→560 (γ1.1) | 16→128 (γ1) | 35→280 (γ1) | 122→170 (γ0.95) |
| `geralt` | 520→5800 (γ1.05) | 200→1800 (γ1) | 52→510 (γ1.05) | 35→380 (γ1.1) | 24→260 (γ1) | 20→230 (γ1) | 125→185 (γ0.95) |
| `hjalmar` | 660→6600 (γ1) | 180→1440 (γ1) | 64→512 (γ1.05) | 16→128 (γ1.1) | 28→224 (γ1) | 20→160 (γ1) | 120→168 (γ0.95) |
| `keira` | 420→4400 (γ0.95) | 270→2700 (γ1.15) | 32→300 (γ0.95) | 60→620 (γ1.2) | 17→200 (γ0.95) | 29→330 (γ1.15) | 125→185 (γ1) |
| `lambert` | 510→5600 (γ1) | 210→1900 (γ1.05) | 54→520 (γ1.05) | 36→390 (γ1.1) | 23→250 (γ1) | 21→235 (γ1) | 128→190 (γ1) |
| `letho` | 710→7100 (γ1) | 170→1360 (γ1) | 56→448 (γ1.05) | 24→192 (γ1.1) | 38→304 (γ1) | 26→208 (γ1) | 114→159 (γ0.95) |
| `morkvarg` | 630→6300 (γ1) | 210→1680 (γ1) | 62→496 (γ1.05) | 20→160 (γ1.1) | 26→208 (γ1) | 22→176 (γ1) | 130→182 (γ0.95) |
| `olgierd` | 590→5900 (γ1) | 210→1680 (γ1) | 60→480 (γ1.05) | 30→240 (γ1.1) | 26→208 (γ1) | 22→176 (γ1) | 128→179 (γ0.95) |
| `priscilla` | 410→4100 (γ1) | 320→2560 (γ1) | 32→256 (γ1.05) | 48→384 (γ1.1) | 16→128 (γ1) | 28→224 (γ1) | 132→184 (γ0.95) |
| `regis` | 570→5700 (γ1) | 290→2320 (γ1) | 56→448 (γ1.05) | 46→368 (γ1.1) | 26→208 (γ1) | 32→256 (γ1) | 136→190 (γ0.95) |
| `shani` | 420→4200 (γ1) | 340→2720 (γ1) | 26→208 (γ1.05) | 55→440 (γ1.1) | 18→144 (γ1) | 30→240 (γ1) | 125→175 (γ0.95) |
| `syanna` | 440→4400 (γ1) | 230→1840 (γ1) | 66→528 (γ1.05) | 20→160 (γ1.1) | 18→144 (γ1) | 20→160 (γ1) | 148→207 (γ0.95) |
| `triss` | 410→4300 (γ0.95) | 260→2600 (γ1.1) | 28→260 (γ0.9) | 62→640 (γ1.2) | 15→180 (γ0.9) | 28→320 (γ1.15) | 120→175 (γ0.95) |
| `vlodimir` | 480→4800 (γ1) | 240→1920 (γ1) | 55→440 (γ1.05) | 26→208 (γ1.1) | 22→176 (γ1) | 22→176 (γ1) | 138→193 (γ0.95) |
| `yennefer` | 430→4500 (γ0.95) | 280→2800 (γ1.15) | 30→270 (γ0.9) | 65→680 (γ1.25) | 16→190 (γ0.9) | 30→340 (γ1.2) | 122→180 (γ0.95) |
| `zoltan` | 580→6600 (γ1.1) | 180→1500 (γ0.95) | 58→560 (γ1.1) | 20→200 (γ0.85) | 30→340 (γ1.15) | 18→200 (γ0.9) | 115→160 (γ0.9) |

---

## 2. TABELA DE REFERÊNCIA DOS 32 MONSTROS (ORDENADOS POR NÍVEL)

| ID | Nome | LV | Boss | Behavior | HP | ATK | DEF | MDF | Vel | Aggro | Respawn | EXP | Alerta Respawn |
|---|---|---:|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| `lobo` | Lobo Selvagem | 2 | Não | `aggressive` | 160 | 28 | 6 | 6 | 105 | 190 | 18s | 35 | ✅ OK |
| `rato` | Rato | 2 | Não | `aggressive` | 65 | 14 | 3 | 4 | 92 | 150 | 14s | 18 | ⚠️ Comum fora de 15–60s (14s) |
| `urso` | Urso | 5 | Não | `passive` | 580 | 38 | 26 | 16 | 72 | 150 | 25s | 65 | ✅ OK |
| `afogador` | Afogador | 6 | Não | `aggressive` | 360 | 36 | 14 | 12 | 88 | 180 | 20s | 62 | ✅ OK |
| `grifo` | Grifo (Boss) | 7 | Sim | `passive` | 1350 | 56 | 22 | 18 | 98 | 210 | 90s | 190 | ⚠️ Boss <180s (90s) |
| `aparicao` | Aparição | 9 | Não | `passive` | 520 | 34 | 38 | 26 | 86 | 180 | 28s | 95 | ✅ OK |
| `damadapeste` | Dama da Peste (Boss) | 13 | Sim | `passive` | 2150 | 46 | 36 | 40 | 82 | 210 | 110s | 310 | ⚠️ Boss <180s (110s) |
| `barghest` | Barghest | 15 | Não | `passive` | 760 | 48 | 24 | 36 | 108 | 200 | 30s | 150 | ✅ OK |
| `harpia` | Harpia | 17 | Não | `passive` | 680 | 78 | 20 | 20 | 112 | 210 | 28s | 175 | ✅ OK |
| `carnical` | Carniçal | 20 | Não | `passive` | 1250 | 82 | 32 | 24 | 92 | 190 | 30s | 210 | ✅ OK |
| `jenny_dos_bosques` | Jenny dos Bosques (Boss) | 20 | Sim | `passive` | 3100 | 60 | 34 | 50 | 92 | 220 | 120s | 460 | ⚠️ Boss <180s (120s) |
| `barroso` | Barroso (Mucknixer) | 25 | Não | `aggressive` | 1180 | 102 | 26 | 22 | 110 | 210 | 28s | 310 | ✅ OK |
| `cocatriz` | Cocatriz (Boss) | 28 | Sim | `passive` | 4600 | 126 | 46 | 38 | 102 | 220 | 140s | 680 | ⚠️ Boss <180s (140s) |
| `carnical_atroz` | Carniçal Atroz | 30 | Não | `passive` | 2100 | 112 | 64 | 36 | 92 | 190 | 35s | 390 | ✅ OK |
| `gargula` | Gárgula | 33 | Não | `passive` | 2950 | 88 | 96 | 78 | 58 | 180 | 55s | 490 | ✅ OK |
| `bruxasepulcral` | Bruxa Sepulcral (Boss) | 37 | Sim | `passive` | 6800 | 155 | 58 | 54 | 96 | 230 | 160s | 1150 | ⚠️ Boss <180s (160s) |
| `nekker` | Nekker | 38 | Não | `aggressive` | 2150 | 140 | 50 | 36 | 108 | 220 | 30s | 560 | ✅ OK |
| `golem` | Golem | 40 | Não | `passive` | 4200 | 92 | 110 | 72 | 52 | 170 | 60s | 690 | ✅ OK |
| `pantera` | Pantera Negra | 40 | Não | `passive` | 2250 | 162 | 48 | 40 | 118 | 210 | 32s | 640 | ✅ OK |
| `aracnaquintinosa` | Aracna Quitinosa (Mini-Boss) | 44 | Sim | `passive` | 6200 | 168 | 82 | 58 | 96 | 220 | 120s | 1180 | ⚠️ Boss <180s (120s) |
| `arachna` | Aracna Venenosa (Mini-Boss) | 45 | Sim | `passive` | 6500 | 164 | 74 | 64 | 96 | 230 | 120s | 1260 | ⚠️ Boss <180s (120s) |
| `ekkimu` | Ekkimu (Boss) | 45 | Sim | `passive` | 9400 | 185 | 72 | 64 | 112 | 230 | 180s | 1680 | ✅ OK |
| `harrisi` | Harrisi (Boss) | 47 | Sim | `passive` | 11200 | 196 | 88 | 74 | 100 | 240 | 180s | 2100 | ✅ OK |
| `sucubo` | Súcubo | 47 | Não | `passive` | 3650 | 164 | 60 | 82 | 118 | 220 | 55s | 940 | ✅ OK |
| `endriuga` | Endriúga | 48 | Não | `passive` | 3450 | 175 | 76 | 54 | 98 | 200 | 40s | 960 | ✅ OK |
| `bruxaquatica` | Bruxa Aquática | 51 | Não | `aggressive` | 4100 | 178 | 68 | 78 | 96 | 320 | 45s | 1120 | ✅ OK |
| `guerreiroendriuga` | Guerreiro Endriúga | 51 | Não | `passive` | 4350 | 192 | 90 | 62 | 96 | 210 | 45s | 1180 | ✅ OK |
| `liche` | Liche Ancestral (Boss) | 55 | Sim | `passive` | 15800 | 168 | 86 | 112 | 88 | 250 | 210s | 3200 | ✅ OK |
| `necroso` | Necroso | 56 | Não | `passive` | 4600 | 210 | 80 | 68 | 88 | 210 | 42s | 1380 | ✅ OK |
| `aparicaonoturna` | Aparição Noturna | 58 | Não | `passive` | 5100 | 165 | 84 | 110 | 104 | 230 | 48s | 1560 | ✅ OK |
| `fiend` | Demônio — Fiend (Boss) | 60 | Sim | `passive` | 19500 | 265 | 112 | 95 | 96 | 260 | 240s | 4100 | ✅ OK |
| `fetulho` | Fetulho (Boss) | 66 | Sim | `passive` | 24000 | 280 | 120 | 120 | 94 | 280 | 300s | 6500 | ✅ OK |

### Alertas de `respawn_sec` (8)
- **Comum fora do padrão (15–60s):** `rato` (Rato, LV 2) está com `respawn_sec = 14s`.
- **Boss com respawn curto:** `grifo` (Grifo (Boss), LV 7) está com `respawn_sec = 90s` (< 180s).
- **Boss com respawn curto:** `damadapeste` (Dama da Peste (Boss), LV 13) está com `respawn_sec = 110s` (< 180s).
- **Boss com respawn curto:** `jenny_dos_bosques` (Jenny dos Bosques (Boss), LV 20) está com `respawn_sec = 120s` (< 180s).
- **Boss com respawn curto:** `cocatriz` (Cocatriz (Boss), LV 28) está com `respawn_sec = 140s` (< 180s).
- **Boss com respawn curto:** `bruxasepulcral` (Bruxa Sepulcral (Boss), LV 37) está com `respawn_sec = 160s` (< 180s).
- **Boss com respawn curto:** `aracnaquintinosa` (Aracna Quitinosa (Mini-Boss), LV 44) está com `respawn_sec = 120s` (< 180s).
- **Boss com respawn curto:** `arachna` (Aracna Venenosa (Mini-Boss), LV 45) está com `respawn_sec = 120s` (< 180s).

---

## 3. DIAGNÓSTICO DE ARQUÉTIPOS & VELOCIDADE NO SERVIDOR

- **`move_speed` realmente altera a velocidade no servidor?** **SIM** (`src/game/Player.js:298` e `Player.js:51`): `this.moveSpeed` vem direto de `calculateHeroBaseStats(this.level, heroClass).speed` multiplicado por `stanceMods.speedMult`, e `this.baseSpeed = this.moveSpeed * this.speedScale` alimenta o `moveBudget` em `validateAndMove`. **Não existe teto fixo igualando todos os heróis** — Ciri (`210`) e Syanna (`207`) andam ~32% mais rápido que Letho (`159`) e Zoltan (`160`) no Lv 99.
- **Atributo `dodge` em `Player.js`:** Não existe coluna `base_dodge` no banco. A esquiva é `0%` por padrão e vem exclusivamente de `stanceMods.dodgeChance` (Filippa Coruja, Fringilla Ilusão, Syanna Intriga, Vlodimir Galante = `20%`) + `stealth` (`+35%`, teto `60%`) em `src/game/Player.js:589`.
- **Top 5 HP no Lv 99:** `letho` (7100), `hjalmar` (6600), `zoltan` (6600), `morkvarg` (6300), `dettlaff` (6100). **Ponto fora do papel:** `morkvarg` (6300 HP) e `dettlaff` (6100 HP) têm mais HP no Lv 99 que o tanque `eskel` (6000 HP), e `cerys` (4800 HP, 176 DEF) tem menos HP que `ciri` (5100 HP, 210 DEF) — Ciri está mais resistente que Cerys no Lv 99!
- **Top 5 DEF Física no Lv 99:** `zoltan` (340), `letho` (304), `eskel` (290), `geralt` (260), `lambert` (250). **Ponto fora do papel:** `geralt` (260) e `lambert` (250) superam os tanques `hjalmar` (224), `dijkstra` (224) e `cerys` (176) por causa do `gamma` mais alto nos 9 heróis legados.
- **Top 5 Velocidade no Lv 99:** `ciri` (210), `syanna` (207), `dettlaff` (198), `dandelion` (195), `vlodimir` (193). **Mais lentos:** `hjalmar` (168), `dijkstra` (161), `zoltan` (160), `letho` (159) (coerente com tanques/estrategista).
- **9 heróis legados ainda com atributos fixos genéricos (`800ms / 10% / 10%`):** `ciri`, `dandelion`, `eskel`, `geralt`, `keira`, `lambert`, `triss`, `yennefer`, `zoltan`.
- **Agrupamento de `exp_curve`:** Os 23 heróis compartilham apenas **5 curvas distintas** (`19/34/2/1` (13 heróis) · `18/34/2/0` (3 heróis) · `20/34/2/1` (2 heróis) · `19/34/2/0` (3 heróis) · `20/34/2/2` (2 heróis)).
