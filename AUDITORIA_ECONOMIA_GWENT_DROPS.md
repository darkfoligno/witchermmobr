# Auditoria Econômica (Venda 10%), Drops Raros e Cartas de Gwent

## 1. Regra `no_drop` e Drops Raros (`<= 5%`)
- **Monstros com `P(no_drop) == 0`:** 0 / 37 (**100%** possuem chance real de não dropar nada).
- **Menor chance de `no_drop`:** 38.29% | **Maior:** 85.36%

| Monstro | Boss | % Nada | Qtd Raros (<=5%) | Drop Mais Raro (Chance / Abates Médios) |
|---|---|---:|---:|---|
| Ovelha (`ovelha`) | Não | 85.36% | 1 | Vitriol (3% / ~33 abates) |
| Porco (`porco`) | Não | 51.46% | 0 | — |
| Vaca (`vaca`) | Não | 51% | 0 | — |
| Lobo Selvagem (`lobo`) | Não | 54.28% | 12 | Mutagênico Vermelho (0.7143% / ~140 abates) |
| Rato (`rato`) | Não | 52.22% | 1 | Lingote de Aço Negro (4% / ~25 abates) |
| Urso (`urso`) | Não | 56.53% | 12 | Mutagênico Vermelho (0.7143% / ~140 abates) |
| Afogador (`afogador`) | Não | 56.53% | 5 | Mutagênico Vermelho (1% / ~100 abates) |
| Aparição (`aparicao`) | Não | 48.71% | 19 | Carta de Gwent do Vlodimir (0.3571% / ~280 abates) |
| Barghest (`barghest`) | Não | 48.71% | 19 | Carta de Gwent do Vlodimir (0.3571% / ~280 abates) |
| Harpia (`harpia`) | Não | 56.91% | 12 | Mutagênico Vermelho (0.7143% / ~140 abates) |
| Carniçal (`carnical`) | Não | 55.84% | 7 | Mutagênico Vermelho (0.7143% / ~140 abates) |
| Barroso (Mucknixer) (`barroso`) | Não | 48.07% | 5 | Mutagênico Vermelho (1% / ~100 abates) |
| Carniçal Atroz (`carnical_atroz`) | Não | 48.07% | 5 | Mutagênico Vermelho (1% / ~100 abates) |
| Gárgula (`gargula`) | Não | 56.85% | 21 | Carta de Gwent do Vlodimir (0.3571% / ~280 abates) |
| Nekker (`nekker`) | Não | 48.4% | 8 | Coração de Monstro (2.8571% / ~35 abates) |
| Cão da Caçada Selvagem (`cerberus_cacada`) | Não | 51.94% | 1 | Mutagênico Azul (3% / ~33 abates) |
| Golem (`golem`) | Não | 56.03% | 19 | Carta de Gwent do Vlodimir (0.3571% / ~280 abates) |
| Pantera Negra (`pantera`) | Não | 54.28% | 12 | Mutagênico Vermelho (0.7143% / ~140 abates) |
| Súcubo (`sucubo`) | Não | 57.31% | 26 | Carta de Gwent do Vlodimir (1.4286% / ~70 abates) |
| Endriúga (`endriuga`) | Não | 56.53% | 5 | Mutagênico Vermelho (1% / ~100 abates) |
| Bruxa Aquática (`bruxaquatica`) | Não | 48.08% | 14 | Carta de Gwent do Vlodimir (0.3571% / ~280 abates) |
| Guerreiro Endriúga (`guerreiroendriuga`) | Não | 56.53% | 12 | Mutagênico Vermelho (0.7143% / ~140 abates) |
| Necroso (`necroso`) | Não | 48.4% | 8 | Mutagênico Vermelho (2.8571% / ~35 abates) |
| Aparição Noturna (`aparicaonoturna`) | Não | 43.68% | 21 | Carta de Gwent do Vlodimir (0.3571% / ~280 abates) |
| Grifo (Boss) (`grifo`) | Sim | 43.4% | 21 | Carta de Gwent da Syanna (0.7143% / ~140 abates) |
| Dama da Peste (Boss) (`damadapeste`) | Sim | 41.26% | 29 | Carta de Gwent da Syanna (0.5556% / ~180 abates) |
| Jenny dos Bosques (Boss) (`jenny_dos_bosques`) | Sim | 41.22% | 23 | Carta de Gwent da Syanna (1.25% / ~80 abates) |
| Cocatriz (Boss) (`cocatriz`) | Sim | 46.75% | 35 | Amuleto de Melitele (1.25% / ~80 abates) |
| Bruxa Sepulcral (Boss) (`bruxasepulcral`) | Sim | 44.36% | 29 | Carta de Gwent da Syanna (2% / ~50 abates) |
| Aracna Quitinosa (Mini-Boss) (`aracnaquintinosa`) | Sim | 43.68% | 21 | Carta de Gwent do Vlodimir (0.3571% / ~280 abates) |
| Aracna Venenosa (Mini-Boss) (`arachna`) | Sim | 43.68% | 21 | Carta de Gwent do Vlodimir (0.3571% / ~280 abates) |
| Ekkimu (Boss) (`ekkimu`) | Sim | 44.48% | 55 | Fragmento Élfico (0.5% / ~200 abates) |
| Harrisi (Boss) (`harrisi`) | Sim | 44.41% | 53 | Fragmento Élfico (0.5% / ~200 abates) |
| Liche  (Boss) (`liche`) | Sim | 42.27% | 61 | Fragmento Élfico (0.2941% / ~340 abates) |
| Demônio — Fiend (Boss) (`fiend`) | Sim | 42.32% | 61 | Fragmento Élfico (0.2941% / ~340 abates) |
| Fetulho (Boss) (`fetulho`) | Sim | 38.29% | 61 | Fragmento Élfico (0.8824% / ~113 abates) |
| Nithral — Guerreiro da Caçada (Boss) (`nithral`) | Sim | 40.26% | 0 | — |

## 2. Cartas de Gwent & Gaunter O'Dimm
- **Problemas detectados (4):**
  - ⚠️ gwent_von_everec (Carta de Gwent de Olgierd von Everec): dropa em loot_tables mas NÃO está em CARD_TO_HERO
  - ⚠️ gwent_philippa (Carta de Gwent da Filippa Eilhart): dropa em loot_tables mas NÃO está em CARD_TO_HERO
  - ⚠️ CARD_TO_HERO['gwent_filippa' -> 'filippa']: item_id 'gwent_filippa' NÃO existe na tabela items
  - ⚠️ CARD_TO_HERO['gwent_olgierd' -> 'olgierd']: item_id 'gwent_olgierd' NÃO existe na tabela items

| Item ID | Nome | Em `CARD_TO_HERO`? | Herói | Fontes | Chance |
|---|---|---|---|---:|---|
| `gwent_regis` | Carta de Gwent do Régis | Sim | regis | 22 | 0.2941%–2.8571% |
| `gwent_dettlaff` | Carta de Gwent do Dettlaff | Sim | dettlaff | 23 | 0.2941%–11% |
| `gwent_syanna` | Carta de Gwent da Syanna | Sim | syanna | 22 | 0.2941%–2.8571% |
| `gwent_priscilla` | Carta de Gwent da Priscilla | Sim | priscilla | 24 | 0.2941%–3.5% |
| `gwent_morkvarg` | Carta de Gwent do Morkvarg | Sim | morkvarg | 24 | 0.2941%–3.5% |
| `gwent_hjalmar` | Carta de Gwent do Hjalmar | Sim | hjalmar | 24 | 0.2941%–3.5% |
| `gwent_cerys` | Carta de Gwent da Cerys | Sim | cerys | 24 | 0.2941%–3.5% |
| `gwent_letho` | Carta de Gwent do Letho | Sim | letho | 22 | 0.2941%–2.8571% |
| `gwent_von_everec` | Carta de Gwent de Olgierd von Everec | **NÃO** | — | 22 | 0.2941%–2.8571% |
| `gwent_shani` | Carta de Gwent da Shani | Sim | shani | 24 | 0.2941%–3.5% |
| `gwent_dijkstra` | Carta de Gwent de Sigismund Dijkstra | Sim | dijkstra | 24 | 0.2941%–3.5% |
| `gwent_philippa` | Carta de Gwent da Filippa Eilhart | **NÃO** | — | 22 | 0.2941%–2.8571% |
| `gwent_fringilla` | Carta de Gwent de Fringilla Vigo | Sim | fringilla | 22 | 0.2941%–2.8571% |
| `gwent_vlodimir` | Carta de Gwent do Vlodimir | Sim | vlodimir | 24 | 0.2941%–3.5% |

## 3. Simulação 1h (Venda 10% do `value`) vs. Custos Reais
- **Itens com risco de ouro infinito (`sell10 >= value`):** 0

| Faixa | Monstro Base | Ouro Direto/h | Venda 10%/h | Total/h |
|---|---|---:|---:|---:|
| Iniciante (Nv.1-10) | Rato (Nv.2) | 0 | 2478 | **2478** |
| Intermediário (Nv.15-30) | Carniçal (Nv.20) | 0 | 3499 | **3499** |
| Avançado (Nv.35-60) | Endriúga (Nv.48) | 0 | 3147 | **3147** |
