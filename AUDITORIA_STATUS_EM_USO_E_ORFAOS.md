# Auditoria de Status, Buffs e Debuffs: Em Uso vs. Órfãos

## 1. Resumo Geral
- **Total de status cadastrados em `status_effects`:** 70
- **Status em uso ativo:** **61**
- **Status órfãos (0 referências em skills, monstros, itens ou motor):** **9**

## 2. Status em Uso (61)

| ID | Nome | Categoria | Duração (ms) | Potência (%) | Heróis & Skills | Monstros & Bosses | Itens / Sistemas |
|---|---|---|---:|---:|---|---|---|
| `atk_buff` | Fúria de Combate | buff | 12000 | 20% | — | — | Item: Poção Trovoada; Item: Essência do Dagon; Motor: CombatSystem.js; Motor: WitcherItemEffects.js; Motor: Player.js |
| `atk_speed_up` | Velocidade de Ataque | buff | 15000 | 20% | Dandelion (Jaskier) [2] Trova do Lobo Branco; Shani [7] Adrenalina Cirúrgica; Vlodimir von Everec [6] Brinde do Finado | — | Motor: Player.js |
| `atk_up` | Força | buff | 20000 | 15% | Geralt de Rívia [6] Andorinha e Trovoada | — | Motor: Player.js |
| `bard_damage_boost` | Balada do Bardo | buff | 6000 | 0% | — | — | Motor: CombatSystem.js |
| `cc_immune` | Imunidade | buff | 6000 | 100% | Hjalmar an Craite [5] Ciclone de Aço; Letho de Gulet [4] Sinal Quen: Couraça de Obsidiana; Morkvarg [8] Maldição Imortal; Shani [8] Milagre de Brenna; Zoltan Chivay [6] Aguardente de Mahakam | — | Motor: CombatSystem.js; Motor: Player.js |
| `chaos_channeling` | Canalização do Caos | buff | 6000 | 0% | — | — | Item: Tônico da Loja de Feiticeiras; Motor: CombatSystem.js |
| `crit_boost` | Golpe Certeiro | buff | 6000 | 0% | — | — | Motor: CombatSystem.js |
| `crit_chance_up` | Chance Crítica | buff | 20000 | 15% | Cirilla (Ciri) [6] Foco de Kaer Morhen; Cirilla (Ciri) [8] Senhora do Tempo e Espaço; Dandelion (Jaskier) [7] Punhal na Manga; Sigismund Dijkstra [7] Adaga nas Costas; Geralt de Rívia [8] Dilacerar (Rend); Olgierd von Everec [8] Fúria da Iris; Syanna [7] Golpe Traiçoeiro | — | Motor: Player.js |
| `crit_dmg_up` | Dano Crítico | buff | 20000 | 25% | — | — | Motor: Player.js |
| `death_prevention` | Último Suspiro | buff | 6000 | 0% | — | — | Motor: Player.js |
| `def_up` | Defesa | buff | 20000 | 15% | — | — | Motor: Player.js |
| `dwarf_fury` | Fúria Anã | buff | 6000 | 0% | — | — | Motor: CombatSystem.js; Motor: Player.js |
| `elem_res` | Resistência Elemental | buff | 20000 | 20% | — | — | Motor: Player.js |
| `evasion_up` | Esquiva | buff | 15000 | 15% | — | — | Motor: Player.js |
| `haste` | Aceleração | buff | 6000 | 25% | — | — | Motor: WitcherItemEffects.js |
| `heal_over_time` | Regeneração Contínua | buff | 6000 | 10% | Dandelion (Jaskier) [6] Canção da Taverna; Eskel [6] Decocção de Troll; Priscilla [2] A Tempestade do Lobo; Shani [6] Tenda de Socorros | — | Motor: CombatSystem.js; Motor: Player.js; Motor: socketHandlers.js |
| `hp_regen` | Regeneração HP | buff | 15000 | 4% | — | — | Item: Amuleto de Melitele; Item: Manopla da Cura; Item: Armadura de Hen Gaidth; Item: Gibão de Beauclair |
| `int_up` | Inteligência | buff | 20000 | 15% | — | — | Motor: Player.js |
| `invisibility` | Invisibilidade | buff | 8000 | 0% | Fringilla Vigo [4] Véu da Ilusionista; Syanna [4] Névoa das Mil Fábulas | Jenny dos Bosques (Boss) (Nv.20) | Motor: Player.js |
| `iron_skin` | Pele de Ferro | buff | 6000 | 25% | — | — | Motor: CombatSystem.js; Motor: Player.js |
| `lifesteal` | Drenagem de Vida | buff | 8000 | 20% | Dettlaff van der Eretein [8] Noite das Presas Longas; Hjalmar an Craite [6] Sangue de Skellige; Régis [8] Frenesi de Tesham Mutna | — | — |
| `parry` | Aparar | buff | 8000 | 50% | Eskel [7] Aparar de Mestre; Olgierd von Everec [6] Aparar Imortal | — | Motor: CombatSystem.js; Motor: Player.js |
| `quen_reflect` | Reflexão de Quen | buff | 6000 | 0% | — | — | Motor: Player.js |
| `reflect` | Reflexão | buff | 8000 | 25% | Cerys an Craite [6] Postura da Rainha | Carniçal Atroz (Nv.30); Fetulho (Boss) (Nv.66) | Motor: CombatSystem.js; Motor: Player.js |
| `regen` | Cura Contínua | buff | 12000 | 5% | Dandelion (Jaskier) [6] Canção da Taverna; Eskel [6] Decocção de Troll; Priscilla [2] A Tempestade do Lobo; Shani [6] Tenda de Socorros | — | Motor: WitcherItemEffects.js |
| `shield` | Escudo | buff | 10000 | 25% | Cerys an Craite [4] Parede de Escudos; Eskel [4] Sinal Quen: Égide; Filippa Eilhart [6] Proteção de Rubi; Fringilla Vigo [6] Amuleto de Fringilla; Geralt de Rívia [4] Sinal Quen: Escudo Explosivo; Keira Metz [4] Esfera de Proteção; Lambert [4] Sinal Quen: Guarda Cínica; Priscilla [4] Valsa do Palco; Syanna [6] Fita Encantada; Triss Merigold [4] Escudo de Brasas; Yennefer de Vengerberg [6] Cúpula Arcana | Nithral — Guerreiro da Caçada (Boss) (Nv.72) | Item: Essência da Dama do Lago; Motor: CombatSystem.js; Motor: WitcherItemEffects.js; Motor: Player.js |
| `speed_boost` | Impulso de Velocidade | buff | 6000 | 25% | — | — | Item: Tônico de Morgring; Motor: Player.js |
| `speed_up` | Velocidade | buff | 20000 | 20% | Morkvarg [6] Faro de Sangue; Priscilla [6] Harmonia de Novigrad | — | Motor: Player.js |
| `stealth` | Furtivo | buff | 10000 | 0% | Fringilla Vigo [4] Véu da Ilusionista; Syanna [4] Névoa das Mil Fábulas | — | Item: Feromônios de Afogador; Motor: CombatSystem.js; Motor: WitcherItemEffects.js; Motor: Player.js |
| `tavern_luck` | Sorte de Taberna | buff | 6000 | 0% | — | — | Motor: CombatSystem.js |
| `transform` | Transformação | buff | 12000 | 15% | — | — | Motor: CombatSystem.js |
| `transformation` | Transformação Bestial | buff | 6000 | 0% | — | — | Motor: CombatSystem.js; Motor: Player.js |
| `undying` | Último Suspiro | buff | 8000 | 0% | Morkvarg [8] Maldição Imortal | — | Motor: CombatSystem.js; Motor: Player.js |
| `fear` | Medo | cc | 3000 | 0% | Dettlaff van der Eretein [7] Uivo de Beauclair; Vlodimir von Everec [8] Assombração dos Von Everec | — | Motor: CombatSystem.js; Motor: Player.js |
| `freeze` | Congelamento | cc | 2500 | 0% | Lambert [8] Bomba Vento do Norte | Cão da Caçada Selvagem (Nv.40) | Motor: CombatSystem.js; Motor: WitcherItemEffects.js; Motor: Player.js |
| `paralyze` | Paralisia | cc | 3500 | 0% | — | Aracna Quitinosa (Mini-Boss) (Nv.44); Harrisi (Boss) (Nv.47) | Motor: CombatSystem.js; Motor: Player.js |
| `root` | Enraizamento | cc | 4000 | 0% | Dettlaff van der Eretein [4] Prisão de Sangue; Filippa Eilhart [3] Prisão de Cristal; Lambert [5] Sinal Yrden: Armadilha; Syanna [3] Virote Oculto | — | Motor: CombatSystem.js; Motor: WitcherItemEffects.js; Motor: Player.js |
| `silence` | Silêncio | cc | 3500 | 0% | Filippa Eilhart [8] Ira da Loja das Feiticeiras; Priscilla [7] Silêncio do Teatro | — | Motor: CombatSystem.js; Motor: WitcherItemEffects.js; Motor: Player.js |
| `sleep` | Sono | cc | 4000 | 0% | — | Súcubo (Nv.47) | Motor: CombatSystem.js; Motor: Player.js |
| `stun` | Atordoamento | cc | 2000 | 0% | Cerys an Craite [5] Investida de Ard Skellig; Cirilla (Ciri) [7] Grito da Fonte; Sigismund Dijkstra [4] Suborno Tático; Geralt de Rívia [7] Sinal Yrden & Axii; Keira Metz [8] Tempestade da Torre dos Ratos; Morkvarg [4] Salto Predatório; Triss Merigold [5] Explosão de Sodden; Yennefer de Vengerberg [8] Fúria da Estrela de Obsidiana; Zoltan Chivay [4] Investida Anã | Jenny dos Bosques (Boss) (Nv.20); Cocatriz (Boss) (Nv.28); Bruxa Sepulcral (Boss) (Nv.37); Golem (Nv.40); Aracna Quitinosa (Mini-Boss) (Nv.44); Harrisi (Boss) (Nv.47) | Motor: CombatSystem.js; Motor: WitcherItemEffects.js; Motor: Player.js |
| `taunt` | Provocação | cc | 4000 | 0% | Cerys an Craite [3] Brado do Clã an Craite; Eskel [8] Sinal Axii: Domínio da Batalha; Hjalmar an Craite [3] Arremesso de Machadinha; Olgierd von Everec [3] Zombaria do Imortal; Vlodimir von Everec [3] Galanteio Provocador; Zoltan Chivay [3] Brado de Mahakam | — | Motor: CombatSystem.js |
| `antiheal` | Anti-Cura | debuff | 8000 | 50% | — | — | Motor: CombatSystem.js; Motor: Player.js |
| `atk_down` | Redução de Ataque | debuff | 8000 | 20% | — | — | Motor: Player.js |
| `blind` | Cegueira | debuff | 5000 | 35% | Dettlaff van der Eretein [3] Nuvem de Morcegos; Sigismund Dijkstra [3] Pó Cegante de Novigrad; Filippa Eilhart [7] Rasante Cegante; Fringilla Vigo [3] Miragem de Stygga; Régis [3] Fumaça Alquímica; Yennefer de Vengerberg [2] Corvo de Obsidiana | Bruxa Aquática (Nv.51) | Motor: CombatSystem.js; Motor: Player.js |
| `confusion_slow` | Confusão Lenta | debuff | 6000 | 30% | — | Fetulho (Boss) (Nv.66) | Motor: Player.js |
| `curse` | Maldição | debuff | 12000 | 12% | — | Fetulho (Boss) (Nv.66) | Motor: Player.js |
| `def_down` | Redução de Defesa | debuff | 8000 | 25% | Cerys an Craite [7] Quebra-Elmo; Dandelion (Jaskier) [3] Sátira de Oxenfurt; Sigismund Dijkstra [8] Xeque-Mate Redaniano; Letho de Gulet [5] Sinal Igni: Fogo de Nilfgaard; Olgierd von Everec [2] Estocada da Companhia Livre; Régis [1] Frasco Corrosivo; Yennefer de Vengerberg [3] Maldição de Vengerberg; Zoltan Chivay [2] Quebra-Escudos | — | Motor: Player.js |
| `exhaustion` | Exaustão | debuff | 10000 | 50% | — | — | Motor: Player.js |
| `mark` | Marca | debuff | 15000 | 15% | — | — | Motor: Player.js |
| `necro_antiheal` | Maldição Necrótica | debuff | 8000 | 100% | — | Fetulho (Boss) (Nv.66) | Motor: Player.js; Motor: socketHandlers.js |
| `revealed` | Revelado | debuff | 8000 | 0% | Keira Metz [3] Luz da Lâmpada Mágica | — | Motor: WitcherItemEffects.js; Motor: Player.js |
| `slow` | Lentidão | debuff | 5000 | 30% | Cerys an Craite [2] Pancada de Escudo; Cerys an Craite [8] Fúria dos Mares do Norte; Dandelion (Jaskier) [4] Retirada Estratégica; Sigismund Dijkstra [1] Golpe de Bengala; Eskel [5] Sinal Yrden: Armadilha; Fringilla Vigo [5] Estilhaços de Toussaint; Fringilla Vigo [8] Labirinto de Espelhos; Hjalmar an Craite [4] Salto de Undvik; Priscilla [3] Acorde Dissonante; Shani [3] Frasco de Éter; Zoltan Chivay [7] Arremesso de Machadinha | Aparição (Nv.9); Barghest (Nv.15); Jenny dos Bosques (Boss) (Nv.20); Bruxa Sepulcral (Boss) (Nv.37); Liche  (Boss) (Nv.55); Aparição Noturna (Nv.58); Fetulho (Boss) (Nv.66); Nithral — Guerreiro da Caçada (Boss) (Nv.72) | Motor: CombatSystem.js; Motor: WitcherItemEffects.js; Motor: Player.js |
| `vulnerability` | Vulnerabilidade | debuff | 8000 | 20% | Sigismund Dijkstra [2] Marca da Inteligência; Letho de Gulet [7] Marca do Regicida | — | Motor: CombatSystem.js; Motor: Player.js |
| `weakness` | Fraqueza | debuff | 8000 | 20% | Morkvarg [3] Uivo do Jardim de Freya; Vlodimir von Everec [7] Sopro do Além | — | Motor: Player.js |
| `bleed` | Sangramento | dot | 10000 | 3% | Cirilla (Ciri) [3] Corte de Sangue Ancestral; Dettlaff van der Eretein [1] Garras Carmesim; Sigismund Dijkstra [5] Armadilha da Casa de Banhos; Hjalmar an Craite [2] Quebra-Crânio; Lambert [1] Disparo de Besta; Morkvarg [1] Garra de Hindarsfjall; Morkvarg [5] Dilaceração Selvagem; Morkvarg [7] Frenesi Amaldiçoado; Shani [1] Corte de Bisturi; Syanna [1] Punhal de Beauclair; Syanna [5] Chuva de Adagas; Zoltan Chivay [5] Giro da Sihil | Lobo Selvagem (Nv.2); Urso (Nv.5); Afogador (Nv.6); Grifo (Boss) (Nv.7); Barghest (Nv.15); Harpia (Nv.17); Carniçal (Nv.20); Barroso (Mucknixer) (Nv.25); Cocatriz (Boss) (Nv.28); Carniçal Atroz (Nv.30); Ekkimu (Boss) (Nv.45); Necroso (Nv.56); Demônio — Fiend (Boss) (Nv.60); Fetulho (Boss) (Nv.66) | Item: Pergaminho do Pacto Sombrio; Motor: CombatSystem.js; Motor: WitcherItemEffects.js; Motor: Player.js |
| `burn` | Queimadura | dot | 8000 | 4% | Eskel [2] Sinal Igni: Fagulha; Filippa Eilhart [2] Chama de Montecalvo; Fringilla Vigo [2] Chama Negra de Nilfgaard; Geralt de Rívia [2] Sinal Igni: Jato de Fogo; Lambert [2] Bomba Metralha; Triss Merigold [2] Labareda de Teméria; Triss Merigold [8] Granizo de Merigold | — | Item: Estilhaço do Senhor Espelho; Motor: CombatSystem.js; Motor: WitcherItemEffects.js; Motor: Player.js |
| `poison` | Veneno | dot | 10000 | 3% | Lambert [6] Óleo de Enforcado; Letho de Gulet [1] Corte da Víbora; Letho de Gulet [2] Lâminas Ofídicas; Shani [5] Toxina de Oxenfurt; Syanna [2] Lâmina Envenenada; Syanna [8] Vingança do Sol Negro | Rato (Nv.2); Afogador (Nv.6); Dama da Peste (Boss) (Nv.13); Carniçal (Nv.20); Carniçal Atroz (Nv.30); Bruxa Sepulcral (Boss) (Nv.37); Aracna Quitinosa (Mini-Boss) (Nv.44); Aracna Venenosa (Mini-Boss) (Nv.45); Harrisi (Boss) (Nv.47); Endriúga (Nv.48); Bruxa Aquática (Nv.51); Guerreiro Endriúga (Nv.51); Necroso (Nv.56) | Motor: CombatSystem.js; Motor: WitcherItemEffects.js; Motor: Player.js |
| `cleanse` | Purificação | utility | 500 | 0% | Sigismund Dijkstra [6] Fumaça de Fuga; Letho de Gulet [6] Elixir da Víbora; Priscilla [8] Serenata Eterna; Régis [6] Destilado de Mandrágora; Shani [2] Curativo de Campo; Shani [4] Recuo de Triagem; Triss Merigold [6] Cauterização Arcana | — | Motor: Player.js |
| `dispel` | Dissipação | utility | 500 | 0% | — | — | Motor: Player.js |
| `knockback` | Knockback | utility | 600 | 0% | Cirilla (Ciri) [5] Ruptura de Lara Dorren; Dandelion (Jaskier) [5] Crescendo do Camaleão; Dettlaff van der Eretein [5] Mergulho da Besta; Eskel [3] Sinal Aard: Empurrão; Geralt de Rívia [3] Sinal Aard: Rajada; Lambert [3] Sinal Aard: Recuo Tático; Letho de Gulet [3] Sinal Aard: Onda Sísmica; Régis [5] Revoada de Morcegos; Triss Merigold [3] Onda Incendiária; Yennefer de Vengerberg [5] Onda Telecinética; Zoltan Chivay [8] Linha de Frente da Companhia Livre | — | Motor: CombatSystem.js; Motor: Player.js |
| `mana_drain` | Drenagem de Mana | utility | 1000 | 15% | — | — | Motor: Player.js |

## 3. Status Órfãos (9)

| ID | Nome | Categoria | O que faz | Sugestão de Aproveitamento |
|---|---|---|---|---|
| `accuracy_up` | Precisão | buff | +20% acerto | Skills de precisão para arqueiros/besteiros (Lambert) ou poção Olho de Gato. |
| `dwarf_frenzy` | Frenesi Anão | buff | Aumenta o dano conforme a vida perdida (até +85%). | Aproveitar em novas skills, bombas ou regras de boss. |
| `fury` | Fúria | buff | +25% dano causado temporário | Aproveitar em novas skills, bombas ou regras de boss. |
| `igni_burn` | Queimadura de Igni | buff | Causa dano de fogo contínuo a cada segundo. | Aproveitar em novas skills, bombas ou regras de boss. |
| `mp_regen` | Regeneração MP | buff | Recupera energia a cada 1s | Poção Coruja Marrom / meditação ou auras de suporte mágico (Priscilla/Shani). |
| `quen_shield` | Escudo Quen | buff | Absorve dano e reflete 35% ao atacante. | Aproveitar em novas skills, bombas ou regras de boss. |
| `knockdown` | Knockdown | cc | Derruba e incapacita brevemente | Investida pesada de Urso, Golem, Fiend ou golpe de martelo/escudo (Zoltan/Hjalmar). |
| `petrify` | Petrificação | cc | Impede ações e movimento | Habilidade assinatura de Cocatriz, Gárgula ou Basilisco. |
| `confusion` | Confusão | debuff | Desorientação e lentidão | Aproveitar em novas skills, bombas ou regras de boss. |

## 4. Integridade
- **Problemas encontrados:** 0
- 100% das **184** skills e **37** monstros resolvem para status válidos e todos possuem ícone SVG existente em `public/assets/icons/status/`.
