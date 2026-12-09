# Auditoria Extra de Sistemas MMO — The Witcher MMO 2D

*Auditoria 100% somente leitura cobrindo Game Design (23 Heróis), Equipamentos/Alquimia, Economia, Quests e Party/Social.*

---

## 1. IDENTIDADE & BALANCEAMENTO DOS 23 HERÓIS (GAME DESIGN)

### 1.1 Os 9 Heróis Presos nos Valores Genéricos (`800ms` / `10%` / `10%`) — ⚠️ PARCIAL
| ID | Herói | Atual (Vel. Atk / Res. Debuff / Res. Crít) | Sugerido | Justificativa de Arquétipo |
|---|---|---|---|---|
| `ciri` | Cirilla (Ciri) | `800ms` / `10%` / `10%` | **`600ms` / `20%` / `18%`** | Assassina Glass Cannon mais rápida do jogo (Zireael + Sangue Ancestral). |
| `dandelion` | Dandelion (Jaskier) | `800ms` / `10%` / `10%` | **`780ms` / `15%` / `12%`** | Bardo ágil de suporte; baixa resistência física. |
| `eskel` | Eskel | `800ms` / `10%` / `10%` | **`840ms` / `35%` / `30%`** | Bruxo Tanque/Alquimista de Kaer Morhen (alta tenacidade). |
| `geralt` | Geralt de Rívia | `800ms` / `10%` / `10%` | **`720ms` / `28%` / `22%`** | Bruxo da Escola do Lobo equilibrado (mutações dão alta resistência a toxinas). |
| `keira` | Keira Metz | `800ms` / `10%` / `10%` | **`880ms` / `22%` / `14%`** | Feiticeira da Loja (cast um pouco mais lento, boa resistência mágica/debuff). |
| `lambert` | Lambert | `800ms` / `10%` / `10%` | **`740ms` / `24%` / `20%`** | Bruxo ranged/armadilheiro veloz com besta. |
| `triss` | Triss Merigold | `800ms` / `10%` / `10%` | **`880ms` / `20%` / `14%`** | Piromante/Suporte — resistência moderada a debuffs. |
| `yennefer` | Yennefer de Vengerberg | `800ms` / `10%` / `10%` | **`900ms` / `28%` / `16%`** | Arquimaga do Caos (cast pesado, mente blindada contra debuffs). |
| `zoltan` | Zoltan Chivay | `800ms` / `10%` / `10%` | **`880ms` / `34%` / `28%`** | Guerreiro Anão Tanque de Mahakam (altíssima resistência a CC e críticos). |

### 1.2 Comparação das Curvas `stat_curves` por Papel (Lv 1 / 25 / 50 / 99)
#### Tanque
| Herói | HP (Lv 1 / 25 / 50 / 99) | ATK Fís (1 / 50 / 99) | ATK Mág (1 / 50 / 99) | DEF Fís (1 / 50 / 99) | Vel (1→99) |
|---|---|---|---|---|---|
| `eskel` | 540 / 1786 / 3177 / 6000 | 50 / 270 / 490 | 32 / 186 / 350 | 26 / 149 / 290 | 122→180 |
| `letho` | 710 / 2275 / 3905 / 7100 | 56 / 245 / 448 | 24 / 102 / 192 | 38 / 171 / 304 | 114→159 |
| `zoltan` | 580 / 1861 / 3388 / 6600 | 58 / 292 / 560 | 20 / 120 / 200 | 30 / 170 / 340 | 115→160 |
| `hjalmar` | 660 / 2115 / 3630 / 6600 | 64 / 280 / 512 | 16 / 68 / 128 | 28 / 126 / 224 | 120→168 |
| `cerys` | 480 / 1538 / 2640 / 4800 | 55 / 241 / 440 | 24 / 102 / 192 | 22 / 99 / 176 | 135→189 |

#### Bruxo / Híbrido
| Herói | HP (Lv 1 / 25 / 50 / 99) | ATK Fís (1 / 50 / 99) | ATK Mág (1 / 50 / 99) | DEF Fís (1 / 50 / 99) | Vel (1→99) |
|---|---|---|---|---|---|
| `geralt` | 520 / 1725 / 3070 / 5800 | 52 / 273 / 510 | 35 / 196 / 380 | 24 / 142 / 260 | 125→185 |
| `lambert` | 510 / 1757 / 3055 / 5600 | 54 / 279 / 520 | 36 / 201 / 390 | 23 / 137 / 250 | 128→190 |
| `olgierd` | 590 / 1890 / 3245 / 5900 | 60 / 263 / 480 | 30 / 128 / 240 | 26 / 117 / 208 | 128→179 |
| `vlodimir` | 480 / 1538 / 2640 / 4800 | 55 / 241 / 440 | 26 / 111 / 208 | 22 / 99 / 176 | 138→193 |
| `dettlaff` | 610 / 1954 / 3355 / 6100 | 70 / 307 / 560 | 40 / 171 / 320 | 24 / 108 / 192 | 142→198 |
| `morkvarg` | 630 / 2019 / 3465 / 6300 | 62 / 272 / 496 | 20 / 85 / 160 | 26 / 117 / 208 | 130→182 |

#### Assassino / Duelista
| Herói | HP (Lv 1 / 25 / 50 / 99) | ATK Fís (1 / 50 / 99) | ATK Mág (1 / 50 / 99) | DEF Fís (1 / 50 / 99) | Vel (1→99) |
|---|---|---|---|---|---|
| `ciri` | 460 / 1596 / 2780 / 5100 | 56 / 282 / 540 | 42 / 230 / 460 | 18 / 117 / 210 | 135→210 |
| `syanna` | 440 / 1410 / 2420 / 4400 | 66 / 289 / 528 | 20 / 85 / 160 | 18 / 81 / 144 | 148→207 |
| `dijkstra` | 570 / 1826 / 3135 / 5700 | 46 / 202 / 368 | 25 / 107 / 200 | 28 / 126 / 224 | 115→161 |

#### Mago / Feiticeira
| Herói | HP (Lv 1 / 25 / 50 / 99) | ATK Fís (1 / 50 / 99) | ATK Mág (1 / 50 / 99) | DEF Fís (1 / 50 / 99) | Vel (1→99) |
|---|---|---|---|---|---|
| `triss` | 410 / 1432 / 2424 / 4300 | 28 / 152 / 260 | 62 / 314 / 640 | 15 / 103 / 180 | 120→175 |
| `yennefer` | 430 / 1499 / 2537 / 4500 | 30 / 159 / 270 | 65 / 324 / 680 | 16 / 109 / 190 | 122→180 |
| `keira` | 420 / 1466 / 2480 / 4400 | 32 / 171 / 300 | 60 / 304 / 620 | 17 / 112 / 200 | 125→185 |
| `filippa` | 390 / 1250 / 2145 / 3900 | 22 / 96 / 176 | 72 / 307 / 576 | 14 / 63 / 112 | 120→168 |
| `fringilla` | 400 / 1282 / 2200 / 4000 | 22 / 96 / 176 | 70 / 299 / 560 | 16 / 72 / 128 | 122→170 |

#### Suporte / Bardo
| Herói | HP (Lv 1 / 25 / 50 / 99) | ATK Fís (1 / 50 / 99) | ATK Mág (1 / 50 / 99) | DEF Fís (1 / 50 / 99) | Vel (1→99) |
|---|---|---|---|---|---|
| `dandelion` | 440 / 1459 / 2520 / 4600 | 36 / 188 / 340 | 45 / 248 / 480 | 20 / 120 / 220 | 130→195 |
| `priscilla` | 410 / 1314 / 2255 / 4100 | 32 / 140 / 256 | 48 / 205 / 384 | 16 / 72 / 128 | 132→184 |
| `shani` | 420 / 1346 / 2310 / 4200 | 26 / 114 / 208 | 55 / 235 / 440 | 18 / 81 / 144 | 125→175 |
| `regis` | 570 / 1826 / 3135 / 5700 | 56 / 245 / 448 | 46 / 196 / 368 | 26 / 117 / 208 | 136→190 |

- **Análise de Balanceamento (Game Design):**
  - **Tanques:** `letho` (710→7100 HP) lidera em HP, enquanto `zoltan` (30→340 DEF) e `eskel` (26→290 DEF) têm maior escalonamento de DEF física no endgame (`gamma 1.1–1.15`). `cerys` está com curva de combatente ágil (480→4800 HP, 176 DEF), coerente com seu papel híbrido/escudo.
  - **Magos:** `yennefer` (65→680 MAT, `gamma 1.25`) e `triss` (62→640 MAT, `gamma 1.2`) escalam forte no endgame, enquanto `filippa` (576 MAT) e `fringilla` (560 MAT) têm `val1` maior no Lv 1 (70–72), mas terminam ~15% abaixo no Lv 99 — bom equilíbrio early vs late game.
  - **Ponto de atenção:** Os 9 heróis legados (`geralt`, `ciri`, `dandelion`, `eskel`, `keira`, `lambert`, `triss`, `yennefer`, `zoltan`) têm `val99` de ATK/DEF mais alto proporcionalmente (`gamma > 1.05`) do que os 14 heróis novos (`gamma = 1.0` linear, ex.: `cerys` 440 ATK vs `ciri` 540 ATK no Lv 99), e ainda carregam `10%/10%` nas resistências fixas.

---

## 2. EQUIPAMENTOS, ALQUIMIA, ÓLEOS & FRAQUEZAS DO BESTIÁRIO

| Mecânica | Status | Referência | Achado Técnico |
|---|---|---|---|
| Soma de atributos de equipamentos | **✅ REAL** | `src/game/Player.js:266` | `Player.recalculateStats()` percorre `inventory` com `equipped === 1`, faz parse de `stat_bonus` e soma ATK, MAT, DEF, MDF, HP, Energia, Velocidade e Resistências. Na troca de herói (`socketHandlers.js`), recarrega o inventário do novo personagem e chama `recalculateStats()`. |
| Poções, Decocções e Bombas | **✅ REAL** | `src/game/WitcherItemEffects.js:155` | `WitcherItemEffects.js` aplica buffs reais (Andorinha, Trovoada, Coruja Marrom, Decocções, Bombas AoE com `isFire` no Necroso). |
| Óleos de Espada contra Categoria de Monstro | **✅ REAL** | `src/game/WitcherItemEffects.js:323` | `blade_oil` verifica `monster.template.type` em `WitcherItemEffects.onDealDamage` (chamado em `CombatSystem.js`), aplica bônus percentual de dano e consome 1 das 25 cargas. |
| Fraquezas do Bestiário (Sinal/Bomba fora dos Óleos) | **⚠️ PARCIAL** | Sem leitura da tabela `bestiary` em `CombatSystem.js` | Óleos funcionam de verdade contra `monster.type`, mas as fraquezas listadas na tabela `bestiary` (ex.: "Sinal Igni", "Sinal Aard") são **apenas lore/texto visual** na UI do Bestiário (exceto o IK de fogo do Necroso). |

---

## 3. ECONOMIA, LOJAS & OURO (GAME DEV)

| Item Auditado | Status | Referência | Achado Técnico |
|---|---|---|---|
| Compra em NPC (`buy_item`) | **⚠️ PARCIAL** | Não encontrado | Lê preço oficial do item direto do banco/catálogo (não confia em preço enviado pelo cliente) e debita ouro via transação atômica (`src/db/persistence.js` (ausente)). |
| Venda em NPC (`sell_item`) | **⚠️ PARCIAL** | Não encontrado | Valida posse do item no inventário do personagem antes de creditar ouro atomicamente. |
| Gold Sinks (Escoamento de Ouro) | **⚠️ PARCIAL** | Sem sistema de reparo/durabilidade de equipamento. | Existem poções, equipamentos e apostas/mercado (`251` itens no catálogo), mas **não há custo de reparo de armadura/espada** nem taxa de teleporte, podendo acumular ouro sobrando no endgame. |

---

## 4. SISTEMA DE QUESTS & PROGRESSÃO DE CAMPANHA

| Item Auditado | Status | Referência | Achado Técnico |
|---|---|---|---|
| Aceite & Progresso no SQLite | **✅ REAL** | Não encontrado | Progresso de abates é salvo imediatamente em `character_quests` a cada morte de monstro (`GameEngine.js:697`) — **zero risco de perda ao desconectar**. Total de quests no banco: `33`. |
| Entrega & Anti-Duplicação | **⚠️ PARCIAL** | Não encontrado | Recomenda-se reforçar `WHERE status = 'active'` no `UPDATE` atômico para evitar duplo resgate por clique simultâneo. |

---

## 5. PARTY (GRUPO), CHAT & SOCIAL

| Item Auditado | Status | Referência | Achado Técnico |
|---|---|---|---|
| Criação / Convite de Grupo | **✅ REAL** | `src/network/socketHandlers.js:956` | Gerenciado autoritativamente em `gameEngine.parties` via Socket.io. |
| Divisão de EXP em Grupo | **⚠️ PARCIAL** | `src/game/GameEngine.js:662` | Compartilha EXP com todos os membros da Party no **mesmo mapa sem limite de distância** (`party.members.has(p.id) && p.mapId === monster.mapId`), permitindo um membro ficar AFK na entrada do mapa ganhando EXP (mitigado apenas pelo novo anti-farm de diferença de nível). |
| Cura/Escudo em Aliados (`target_mode: 'ally'`) | **⚠️ PARCIAL** | `src/game/CombatSystem.js:146` | `healAlliesInRadius` e `shieldAlliesInRadius` em `CombatSystem.js` curam/protegem **qualquer jogador vivo no raio** (mesmo fora da Party), sem checar `this.isFriendlyTarget(player, ally)` — bom para PvE aberto, mas se houver PvP futuro curaria inimigos. |
