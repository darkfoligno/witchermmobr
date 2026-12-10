# Balanceamento de Bosses e Heróis (Dados Reais)

> Gerado automaticamente a partir de `database/local.db`, `src/game/CombatSystem.js`, `src/game/Monster.js` e `src/game/Player.js`.
> **Fórmula real de mitigação:** `dano_liquido = dano_bruto * (1 - DEF_efetiva / (DEF_efetiva + 70))`.

## 1. Tabela de Bosses por Mapa

| Mapa | Nome do Boss | Nível | HP | ATK | MATK | DEF | MDEF |
|---|---|---:|---:|---:|---:|---:|---:|
| Encruzilhada do Pomar (encruzilhadadopomar) | **Grifo (Boss)** (`grifo`) | 7 | 6655 | 10 | 10 | 46 | 46 |
| Ilha Tarrafa (ilhatarrafa) | **Dama da Peste (Boss)** (`damadapeste`) | 13 | 12041 | 10 | 10 | 68 | 68 |
| Midcopse (midcopse) | **Jenny dos Bosques (Boss)** (`jenny_dos_bosques`) | 20 | 19609 | 10 | 10 | 95 | 95 |
| Ruínas Carbonizadas (ruinascarbonizadas) | **Cocatriz (Boss)** (`cocatriz`) | 28 | 29371 | 10 | 10 | 124 | 124 |
| Lindenvale (lindenvale) | **Bruxa Sepulcral (Boss)** (`bruxasepulcral`) | 37 | 41796 | 10 | 10 | 159 | 159 |
| Mina do Irmão Desaparecido (minadoirmao) | **Aracna Quitinosa (Mini-Boss)** (`aracnaquintinosa`) | 44 | 26592 | 10 | 10 | 171 | 171 |
| Mina do Irmão Desaparecido (minadoirmao) | **Aracna Venenosa (Mini-Boss)** (`arachna`) | 45 | 27348 | 10 | 10 | 175 | 175 |
| Byways (byways) | **Ekkimu (Boss)** (`ekkimu`) | 45 | 54207 | 10 | 10 | 189 | 189 |
| Mina do Irmão Desaparecido (minadoirmao) | **Harrisi (Boss)** (`harrisi`) | 47 | 58274 | 10 | 10 | 197 | 197 |
| Carvalho Ancestral (carvalhoancestral) | **Liche  (Boss)** (`liche`) | 55 | 72347 | 10 | 10 | 227 | 227 |
| Pântano Retorcido (pantanoretorcido) | **Demônio — Fiend (Boss)** (`fiend`) | 60 | 82280 | 10 | 10 | 246 | 246 |
| Poleiro do Corvo (poleirodocorvo) | **Fetulho (Boss)** (`fetulho`) | 66 | 95436 | 10 | 10 | 269 | 269 |
| Undvik — Campo de Gelo (undvik) | **Nithral — Guerreiro da Caçada (Boss)** (`nithral`) | 72 | 106872 | 10 | 10 | 292 | 292 |

## 2. Status Recomendados para Abater Cada Boss (Solo)

| Mapa / Boss | Nível Recomendado | HP Mínimo | ATK / MATK Recomendado | DEF Recomendada | Tempo Estimado de Luta |
|---|---:|---:|---:|---:|---:|
| **Grifo (Boss)** (Encruzilhada do Pomar (encruzilhadadopomar)) | Lv. 7 | 500 | 331 | 15 | ~30s |
| **Dama da Peste (Boss)** (Ilha Tarrafa (ilhatarrafa)) | Lv. 13 | 500 | 562 | 15 | ~38s |
| **Jenny dos Bosques (Boss)** (Midcopse (midcopse)) | Lv. 20 | 500 | 867 | 15 | ~48s |
| **Cocatriz (Boss)** (Ruínas Carbonizadas (ruinascarbonizadas)) | Lv. 28 | 500 | 1242 | 15 | ~59s |
| **Bruxa Sepulcral (Boss)** (Lindenvale (lindenvale)) | Lv. 37 | 500 | 1709 | 15 | ~72s |
| **Aracna Quitinosa (Mini-Boss)** (Mina do Irmão Desaparecido (minadoirmao)) | Lv. 44 | 500 | 1005 | 15 | ~82s |
| **Aracna Venenosa (Mini-Boss)** (Mina do Irmão Desaparecido (minadoirmao)) | Lv. 45 | 500 | 1038 | 15 | ~83s |
| **Ekkimu (Boss)** (Byways (byways)) | Lv. 45 | 500 | 2175 | 15 | ~83s |
| **Harrisi (Boss)** (Mina do Irmão Desaparecido (minadoirmao)) | Lv. 47 | 500 | 2326 | 15 | ~86s |
| **Liche  (Boss)** (Carvalho Ancestral (carvalhoancestral)) | Lv. 55 | 500 | 3070 | 15 | ~90s |
| **Demônio — Fiend (Boss)** (Pântano Retorcido (pantanoretorcido)) | Lv. 60 | 500 | 3714 | 15 | ~90s |
| **Fetulho (Boss)** (Poleiro do Corvo (poleirodocorvo)) | Lv. 66 | 500 | 4622 | 15 | ~90s |
| **Nithral — Guerreiro da Caçada (Boss)** (Undvik — Campo de Gelo (undvik)) | Lv. 72 | 500 | 5527 | 15 | ~90s |

## 3. Auditoria de Balanceamento dos 23 Heróis

Critério: simula cada herói solo (sem poções externas) contra o boss mais próximo de cada nível-chave (5, 10, 15, 20, 30).

| Herói | Lv.5 (HP/ATK/DEF) | Lv.10 (HP/ATK/DEF) | Lv.15 (HP/ATK/DEF) | Lv.20 (HP/ATK/DEF) | Lv.30 (HP/ATK/DEF) | Bosses Abatidos no Nível | Diagnóstico |
|---|---|---|---|---|---|---|---|
| **Geralt de Rívia** (`geralt`) | 764/72/36 | 1028/96/47 | 1294/120/59 | 1562/144/71 | 2102/193/95 | Lv.5 (Grifo (Boss)), Lv.10 (Grifo (Boss)), Lv.15 (Dama da Peste (Boss)), Lv.20 (Jenny dos Bosques (Boss)), Lv.30 (Cocatriz (Boss)) | 🟠 MUITO FORTE (Quebrado) |
| **Triss Merigold** (`triss`) | 820/67/33 | 1103/89/44 | 1390/111/55 | 1679/133/66 | 2261/179/89 | Lv.5 (Grifo (Boss)), Lv.10 (Grifo (Boss)), Lv.15 (Dama da Peste (Boss)), Lv.20 (Jenny dos Bosques (Boss)), Lv.30 (Cocatriz (Boss)) | 🟠 MUITO FORTE (Quebrado) |
| **Cirilla (Ciri)** (`ciri`) | 729/80/22 | 977/107/29 | 1226/134/36 | 1474/160/44 | 1971/215/58 | Lv.5 (Grifo (Boss)), Lv.10 (Grifo (Boss)), Lv.15 (Dama da Peste (Boss)), Lv.20 (Jenny dos Bosques (Boss)), Lv.30 (Cocatriz (Boss)) | 🟠 MUITO FORTE (Quebrado) |
| **Yennefer de Vengerberg** (`yennefer`) | 631/89/22 | 845/118/30 | 1059/147/37 | 1272/177/45 | 1700/236/60 | Lv.5 (Grifo (Boss)), Lv.10 (Grifo (Boss)), Lv.15 (Dama da Peste (Boss)), Lv.20 (Jenny dos Bosques (Boss)), Lv.30 (Cocatriz (Boss)) | ✅ Equilibrado |
| **Keira Metz** (`keira`) | 688/64/28 | 922/85/37 | 1157/106/46 | 1392/127/56 | 1861/170/75 | Lv.5 (Grifo (Boss)), Lv.10 (Grifo (Boss)), Lv.15 (Dama da Peste (Boss)), Lv.20 (Jenny dos Bosques (Boss)), Lv.30 (Cocatriz (Boss)) | ✅ Equilibrado |
| **Dandelion (Jaskier)** (`dandelion`) | 672/60/25 | 900/79/33 | 1127/99/41 | 1355/119/49 | 1810/158/66 | Lv.5 (Grifo (Boss)), Lv.10 (Grifo (Boss)), Lv.15 (Dama da Peste (Boss)), Lv.20 (Jenny dos Bosques (Boss)), Lv.30 (Cocatriz (Boss)) | ✅ Equilibrado |
| **Lambert** (`lambert`) | 647/79/17 | 863/105/22 | 1079/131/28 | 1294/158/33 | 1725/211/44 | Lv.5 (Grifo (Boss)), Lv.10 (Grifo (Boss)), Lv.15 (Dama da Peste (Boss)), Lv.20 (Jenny dos Bosques (Boss)), Lv.30 (Cocatriz (Boss)) | ✅ Equilibrado |
| **Eskel** (`eskel`) | 945/70/31 | 1286/93/41 | 1631/116/51 | 1978/139/62 | 2678/186/82 | Lv.5 (Grifo (Boss)), Lv.10 (Grifo (Boss)), Lv.15 (Dama da Peste (Boss)), Lv.20 (Jenny dos Bosques (Boss)), Lv.30 (Cocatriz (Boss)) | 🟠 MUITO FORTE (Quebrado) |
| **Zoltan Chivay** (`zoltan`) | 613/99/25 | 817/131/33 | 1021/163/41 | 1226/197/50 | 1634/263/66 | Lv.5 (Grifo (Boss)), Lv.10 (Grifo (Boss)), Lv.15 (Dama da Peste (Boss)), Lv.20 (Jenny dos Bosques (Boss)), Lv.30 (Cocatriz (Boss)) | 🟠 MUITO FORTE (Quebrado) |
| **Cerys an Craite** (`cerys`) | 747/62/55 | 1005/83/74 | 1263/104/94 | 1521/125/112 | 2037/167/150 | Lv.5 (Grifo (Boss)), Lv.10 (Grifo (Boss)), Lv.15 (Dama da Peste (Boss)), Lv.20 (Jenny dos Bosques (Boss)), Lv.30 (Cocatriz (Boss)) | 🟠 MUITO FORTE (Quebrado) |
| **Filippa Eilhart** (`filippa`) | 647/66/19 | 868/88/26 | 1089/110/32 | 1309/132/38 | 1751/176/51 | Lv.5 (Grifo (Boss)), Lv.10 (Grifo (Boss)), Lv.15 (Dama da Peste (Boss)), Lv.20 (Jenny dos Bosques (Boss)), Lv.30 (Cocatriz (Boss)) | ✅ Equilibrado |
| **Priscilla** (`priscilla`) | 812/49/25 | 1090/65/33 | 1372/82/42 | 1656/98/50 | 2228/130/67 | Lv.5 (Grifo (Boss)), Lv.10 (Grifo (Boss)), Lv.15 (Dama da Peste (Boss)), Lv.20 (Jenny dos Bosques (Boss)), Lv.30 (Cocatriz (Boss)) | ✅ Equilibrado |
| **Shani** (`shani`) | 805/52/26 | 1081/69/35 | 1361/86/43 | 1643/103/52 | 2210/138/70 | Lv.5 (Grifo (Boss)), Lv.10 (Grifo (Boss)), Lv.15 (Dama da Peste (Boss)), Lv.20 (Jenny dos Bosques (Boss)), Lv.30 (Cocatriz (Boss)) | ✅ Equilibrado |
| **Syanna** (`syanna`) | 708/71/24 | 950/95/32 | 1191/118/40 | 1433/142/48 | 1916/189/65 | Lv.5 (Grifo (Boss)), Lv.10 (Grifo (Boss)), Lv.15 (Dama da Peste (Boss)), Lv.20 (Jenny dos Bosques (Boss)), Lv.30 (Cocatriz (Boss)) | 🟠 MUITO FORTE (Quebrado) |
| **Fringilla Vigo** (`fringilla`) | 593/64/22 | 790/85/29 | 987/106/37 | 1184/128/44 | 1579/172/59 | Lv.5 (Grifo (Boss)), Lv.10 (Grifo (Boss)), Lv.15 (Dama da Peste (Boss)), Lv.20 (Jenny dos Bosques (Boss)), Lv.30 (Cocatriz (Boss)) | ✅ Equilibrado |
| **Olgierd von Everec** (`olgierd`) | 990/113/36 | 1397/158/51 | 1770/199/65 | 2122/238/77 | 2789/313/101 | Lv.5 (Grifo (Boss)), Lv.10 (Grifo (Boss)), Lv.15 (Dama da Peste (Boss)), Lv.20 (Jenny dos Bosques (Boss)), Lv.30 (Cocatriz (Boss)) | 🟠 MUITO FORTE (Quebrado) |
| **Sigismund Dijkstra** (`dijkstra`) | 654/60/34 | 872/79/46 | 1090/99/57 | 1308/119/69 | 1744/158/92 | Lv.5 (Grifo (Boss)), Lv.10 (Grifo (Boss)), Lv.15 (Dama da Peste (Boss)), Lv.20 (Jenny dos Bosques (Boss)), Lv.30 (Cocatriz (Boss)) | ✅ Equilibrado |
| **Dettlaff van der Eretein** (`dettlaff`) | 717/60/27 | 964/80/37 | 1210/101/46 | 1456/120/55 | 1949/161/73 | Lv.5 (Grifo (Boss)), Lv.10 (Grifo (Boss)), Lv.15 (Dama da Peste (Boss)), Lv.20 (Jenny dos Bosques (Boss)), Lv.30 (Cocatriz (Boss)) | 🟠 MUITO FORTE (Quebrado) |
| **Hjalmar an Craite** (`hjalmar`) | 600/91/21 | 799/122/27 | 999/152/34 | 1198/183/41 | 1597/245/55 | Lv.5 (Grifo (Boss)), Lv.10 (Grifo (Boss)), Lv.15 (Dama da Peste (Boss)), Lv.20 (Jenny dos Bosques (Boss)), Lv.30 (Cocatriz (Boss)) | 🟠 MUITO FORTE (Quebrado) |
| **Letho de Gulet** (`letho`) | 901/78/49 | 1223/103/66 | 1550/129/83 | 1879/155/100 | 2542/207/133 | Lv.5 (Grifo (Boss)), Lv.10 (Grifo (Boss)), Lv.15 (Dama da Peste (Boss)), Lv.20 (Jenny dos Bosques (Boss)), Lv.30 (Cocatriz (Boss)) | 🟠 MUITO FORTE (Quebrado) |
| **Morkvarg** (`morkvarg`) | 636/42/22 | 849/55/29 | 1063/69/37 | 1276/83/44 | 1703/111/59 | Lv.10 (Grifo (Boss)), Lv.15 (Dama da Peste (Boss)), Lv.30 (Cocatriz (Boss)) | ✅ Equilibrado |
| **Régis** (`regis`) | 572/63/25 | 681/74/29 | 808/88/35 | 946/103/41 | 1250/135/54 | Lv.5 (Grifo (Boss)), Lv.10 (Grifo (Boss)), Lv.15 (Dama da Peste (Boss)), Lv.20 (Jenny dos Bosques (Boss)), Lv.30 (Cocatriz (Boss)) | ✅ Equilibrado |
| **Vlodimir von Everec** (`vlodimir`) | 663/60/27 | 886/80/37 | 1109/100/46 | 1331/120/55 | 1777/160/73 | Lv.5 (Grifo (Boss)), Lv.10 (Grifo (Boss)), Lv.15 (Dama da Peste (Boss)), Lv.20 (Jenny dos Bosques (Boss)), Lv.30 (Cocatriz (Boss)) | ✅ Equilibrado |
