# Relatório de Auditoria Econômica, EXP e Drops (1 Hora de Farm)

**Parâmetros:** 210 abates/hora (faixa 180–240/h), 40 simulações Monte Carlo por faixa de nível, venda de drops a 40% de `items.value`.

## 1. Auditoria de `no_drop` e `drop_chance_percent >= 100`
- **Total de monstros:** 37
- **Regras com `drop_chance_percent >= 100`:** 0
- **Monstros com `P(no_drop) == 0`:** 0
- **Monstros sem nenhuma regra de loot:** 0
- **Ajuste aplicado:** `ovelha` (Nv. 1) tinha `mat_vitriol` a `38%` (gerava 18.8k ouro/h e ~82 raros/h no nível 1); rebalanceado para `3%` e `food_vinho` para `12%`.

## 2. Simulação de 1 Hora de Farm Contínuo (210 abates/h)

| Nível | Monstro (Nv.) | Ouro Bruto/h | Venda Drops/h | Ouro Total/h | Itens/h | Raros+/h | % Nada | EXP/Abate | EXP p/ Nível | Abates p/ Upar | Minutos p/ Upar |
|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | Ovelha (1) | 0 | 2069 | **2069** | 30.4 | 5.95 | 85.9% | 10 | 151 | 16 | 4.6m |
| 10 | Aparição (9) | 0 | 23372 | **23372** | 145.7 | 79.55 | 48.9% | 114 | 4403 | 39 | 11.1m |
| 20 | Carniçal (20) | 0 | 13950 | **13950** | 116.2 | 10.1 | 55.7% | 252 | 40786 | 162 | 46.3m |
| 35 | Gárgula (33) | 0 | 22082 | **22082** | 115.1 | 69.03 | 57.2% | 588 | 260307 | 443 | 126.6m |
| 50 | Bruxa Aquática (51) | 0 | 13214 | **13214** | 147.2 | 53.23 | 48.3% | 1344 | 878762 | 654 | 186.9m |

## 3. Referência de Preços (Sinks de Ouro & Missões)
- **Preço médio de poções/consumíveis:** 377 ouro
- **Equipamentos (`equip_slot`):** média 3368 ouro (faixa: 30 a 25000 ouro)
- **Missões (`game_quests`, 40):** média de 157865 EXP e 1410 ouro por missão.
