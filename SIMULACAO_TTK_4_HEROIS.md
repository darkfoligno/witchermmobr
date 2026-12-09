# Simulação de TTK e Sobrevivência — 4 Heróis no Mesmo Nível do Inimigo

**Heróis simulados:** geralt, yennefer, letho, ciri (nível igual ao `monster.level` em cada combate).

## 1. Anomalias Sinalizadas (6 de 37)

| Inimigo | Nv. | Tipo | Mapas | Flags |
|---|---:|---|---|---|
| Ovelha (`ovelha`) | 1 | Comum | Instância/Evento | FÁCIL_DEMAIS(<=2 hits) |
| Porco (`porco`) | 1 | Comum | Instância/Evento | FÁCIL_DEMAIS(<=2 hits) |
| Lobo Selvagem (`lobo`) | 2 | Comum | Instância/Evento | FÁCIL_DEMAIS(<=2 hits), DISPARIDADE_10.6x |
| Rato (`rato`) | 2 | Comum | Instância/Evento | FÁCIL_DEMAIS(<=2 hits), DISPARIDADE_10.6x |
| Cão da Caçada Selvagem (`cerberus_cacada`) | 40 | Comum | Instância/Evento | FÁCIL_DEMAIS(<=2 hits) |
| Necroso (`necroso`) | 56 | Comum | Instância/Evento | DISPARIDADE_120x |

## 2. Tabela Completa por Inimigo/Boss

| Inimigo (Nv.) | Tipo | Mapas | geralt (HTK / TTK / Sobrev) | yennefer (HTK / TTK / Sobrev) | letho (HTK / TTK / Sobrev) | ciri (HTK / TTK / Sobrev) | Disp. |
|---|---|---|---|---|---|---|---|
| Ovelha (1) | Comum | Instância/Evento | 2h / 1s / 45h | 2h / 1.3s / 33h | 2h / 1.3s / 61h | 2h / 1.3s / 46h | 1.3x |
| Porco (1) | Comum | Instância/Evento | 2h / 1s / 48h | 2h / 1.3s / 37h | 2h / 1.3s / 59h | 2h / 1.3s / 42h | 1.3x |
| Vaca (1) | Comum | Instância/Evento | 4h / 2.5s / 43h | 3h / 2.3s / 30h | 4h / 3.3s / 59h | 3h / 2.3s / 45h | 1.43x |
| Lobo Selvagem (2) | Comum | Instância/Evento | 5h / 2.8s / 40h | 2h / 0.5s / 24h | 4h / 2.5s / 51h | 7h / 5.3s / 32h | 10.6x |
| Rato (2) | Comum | Instância/Evento | 2h / 0.5s / 76h | 2h / 0.5s / 56h | 2h / 0.5s / 100h | 7h / 5.3s / 73h | 10.6x |
| Urso (5) | Comum | Instância/Evento | 10h / 120s / 20h | 10h / 120s / 13h | 10h / 120s / 27h | 10h / 120s / 18h | 1x |
| Afogador (6) | Comum | Instância/Evento | 10h / 120s / 19h | 10h / 120s / 16h | 10h / 120s / 23h | 10h / 120s / 19h | 1x |
| Aparição (9) | Comum | Instância/Evento | 10h / 120s / 13h | 10h / 120s / 9h | 10h / 120s / 22h | 10h / 120s / 19h | 1x |
| Barghest (15) | Comum | Instância/Evento | 10h / 120s / 16h | 10h / 120s / 12h | 10h / 120s / 33h | 10h / 120s / 17h | 1x |
| Harpia (17) | Comum | Instância/Evento | 10h / 120s / 19h | 10h / 120s / 11h | 10h / 120s / 29h | 10h / 120s / 18h | 1x |
| Carniçal (20) | Comum | Instância/Evento | 10h / 120s / 15h | 10h / 120s / 10h | 10h / 120s / 32h | 10h / 120s / 15h | 1x |
| Barroso (Mucknixer) (25) | Comum | Instância/Evento | 10h / 120s / 17h | 10h / 120s / 11h | 10h / 120s / 31h | 10h / 120s / 16h | 1x |
| Carniçal Atroz (30) | Comum | Instância/Evento | 10h / 120s / 17h | 10h / 120s / 11h | 10h / 120s / 31h | 10h / 120s / 22h | 1x |
| Gárgula (33) | Comum | Instância/Evento | 10h / 120s / 20h | 10h / 120s / 13h | 10h / 120s / 41h | 10h / 120s / 22h | 1x |
| Nekker (38) | Comum | Instância/Evento | 10h / 120s / 18h | 10h / 120s / 11h | 10h / 120s / 36h | 10h / 120s / 27h | 1x |
| Cão da Caçada Selvagem (40) | Comum | Instância/Evento | 2h / 120s / 22h | 10h / 120s / 13h | 10h / 120s / 36h | 7h / 120s / 16h | 1x |
| Golem (40) | Comum | Instância/Evento | 10h / 120s / 22h | 10h / 120s / 13h | 10h / 120s / 39h | 10h / 120s / 22h | 1x |
| Pantera Negra (40) | Comum | Instância/Evento | 10h / 120s / 20h | 10h / 120s / 12h | 10h / 120s / 35h | 10h / 120s / 19h | 1x |
| Súcubo (47) | Comum | Instância/Evento | 10h / 120s / 23h | 10h / 120s / 13h | 10h / 120s / 45h | 10h / 120s / 23h | 1x |
| Endriúga (48) | Comum | Instância/Evento | 10h / 120s / 20h | 10h / 120s / 12h | 10h / 120s / 41h | 10h / 120s / 22h | 1x |
| Bruxa Aquática (51) | Comum | Instância/Evento | 10h / 120s / 25h | 10h / 120s / 12h | 10h / 120s / 43h | 10h / 120s / 26h | 1x |
| Guerreiro Endriúga (51) | Comum | Instância/Evento | 10h / 120s / 27h | 10h / 120s / 14h | 10h / 120s / 42h | 10h / 120s / 19h | 1x |
| Necroso (56) | Comum | Instância/Evento | 6h / 1.5s / 22h | 10h / 120s / 13h | 4h / 1s / 42h | 10h / 120s / 28h | 120x |
| Aparição Noturna (58) | Comum | Instância/Evento | 10h / 120s / 25h | 10h / 120s / 15h | 10h / 120s / 43h | 10h / 120s / 21h | 1x |
| Grifo (Boss) (7) | BOSS | Instância/Evento | 10h / 120s / 10h | 10h / 120s / 8h | 10h / 120s / 15h | 10h / 120s / 10h | 1x |
| Dama da Peste (Boss) (13) | BOSS | Instância/Evento | 10h / 120s / 11h | 10h / 120s / 8h | 10h / 120s / 14h | 10h / 120s / 9h | 1x |
| Jenny dos Bosques (Boss) (20) | BOSS | Instância/Evento | 10h / 120s / 15h | 10h / 120s / 8h | 10h / 120s / 18h | 10h / 120s / 15h | 1x |
| Cocatriz (Boss) (28) | BOSS | Instância/Evento | 10h / 120s / 13h | 10h / 120s / 9h | 10h / 120s / 23h | 10h / 120s / 11h | 1x |
| Bruxa Sepulcral (Boss) (37) | BOSS | Instância/Evento | 10h / 120s / 15h | 10h / 120s / 9h | 10h / 120s / 21h | 10h / 120s / 10h | 1x |
| Aracna Quitinosa (Mini-Boss) (44) | BOSS | Instância/Evento | 10h / 120s / 15h | 10h / 120s / 10h | 10h / 120s / 33h | 10h / 120s / 15h | 1x |
| Aracna Venenosa (Mini-Boss) (45) | BOSS | Instância/Evento | 10h / 120s / 16h | 10h / 120s / 8h | 10h / 120s / 31h | 10h / 120s / 12h | 1x |
| Ekkimu (Boss) (45) | BOSS | Instância/Evento | 10h / 120s / 14h | 10h / 120s / 8h | 10h / 120s / 31h | 10h / 120s / 13h | 1x |
| Harrisi (Boss) (47) | BOSS | Instância/Evento | 10h / 120s / 14h | 10h / 120s / 9h | 10h / 120s / 27h | 10h / 120s / 15h | 1x |
| Liche  (Boss) (55) | BOSS | Instância/Evento | 10h / 120s / 15h | 10h / 120s / 9h | 10h / 120s / 28h | 10h / 120s / 17h | 1x |
| Demônio — Fiend (Boss) (60) | BOSS | Instância/Evento | 10h / 120s / 22h | 10h / 120s / 9h | 10h / 120s / 33h | 10h / 120s / 19h | 1x |
| Fetulho (Boss) (66) | BOSS | Instância/Evento | 10h / 120s / 18h | 10h / 120s / 9h | 10h / 120s / 36h | 10h / 120s / 12h | 1x |
| Nithral — Guerreiro da Caçada (Boss) (72) | BOSS | Instância/Evento | 10h / 120s / 18h | 10h / 120s / 10h | 10h / 120s / 33h | 10h / 120s / 18h | 1x |
