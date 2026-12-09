# Guia Mecânico Real de Status, Buffs e Debuffs — The Witcher MMO

- **Total de linhas em `status_effects`:** 68 (52 canônicos + 16 aliases legados mapeados em `STATUS_ALIASES`)
- **Aliases ativos em `STATUS_ALIASES`:** 38
- **Status canônicos órfãos:** 1

## Catálogo Mecânico Completo

| ID | Nome | Categoria | Duração Padrão | Potência (%) | Bloqueios (Move/Atk/Skill) | Onde Atua no Código | Fontes (Skills / Monstros / Itens) |
|---|---|---|---:|---:|---|---|---|
| `accuracy_up` | Precisão | buff | 20000ms | 20% | Nenhum | CombatSystem.js | Skills(1): lambert_4 (Sinal Quen: Guarda Cínica) |
| `atk_speed_up` | Velocidade de Ataque | buff | 15000ms | 20% | Nenhum | Player.js | Skills(3): dandelion_2 (Trova do Lobo Branco), shani_7 (Adrenalina Cirúrgica), vlodimir_6 (Brinde do Finado) |
| `atk_up` | Força | buff | 20000ms | 15% | Nenhum | Player.js | Skills(1): geralt_6 (Andorinha e Trovoada) |
| `cc_immune` | Imunidade | buff | 6000ms | 100% | Nenhum | Player.js, CombatSystem.js | Skills(5): hjalmar_5 (Ciclone de Aço), letho_4 (Sinal Quen: Couraça de Obsidiana), morkvarg_8 (Maldição Imortal), shani_8 (Milagre de Brenna)... |
| `crit_chance_up` | Chance Crítica | buff | 20000ms | 15% | Nenhum | Player.js | Skills(6): ciri_6 (Foco de Kaer Morhen), ciri_8 (Senhora do Tempo e Espaço), dandelion_7 (Punhal na Manga), dijkstra_7 (Adaga nas Costas)... |
| `crit_dmg_up` | Dano Crítico | buff | 20000ms | 25% | Nenhum | Player.js, CombatSystem.js | Skills(2): syanna_7 (Golpe Traiçoeiro), yennefer_6 (Cúpula Arcana) |
| `def_up` | Defesa | buff | 20000ms | 15% | Nenhum | Player.js, Monster.js, CombatSystem.js | Skills(1): priscilla_6 (Harmonia de Novigrad) |
| `dwarf_frenzy` | Frenesi Anão | buff | 6000ms | 0% | Nenhum | Player.js, CombatSystem.js | Skills(1): zoltan_6 (Aguardente de Mahakam) |
| `elem_res` | Resistência Elemental | buff | 20000ms | 20% | Nenhum | Player.js | Via alias / engine |
| `evasion_up` | Esquiva | buff | 15000ms | 15% | Nenhum | Player.js, CombatSystem.js | Skills(1): filippa_6 (Proteção de Rubi) |
| `fury` | Fúria | buff | 10000ms | 25% | Nenhum | Player.js | Via alias / engine |
| `hp_regen` | Regeneração HP | buff | 15000ms | 4% | Nenhum | Base | Via alias / engine |
| `int_up` | Poder Arcano | buff | 20000ms | 15% | Nenhum | Player.js | Via alias / engine |
| `invisibility` | Invisibilidade | buff | 8000ms | 0% | Nenhum | Player.js, Monster.js | Skills(2): fringilla_4 (Véu da Ilusionista), syanna_4 (Névoa das Mil Fábulas) • Monstros(1): jenny_dos_bosques (Jenny dos Bosques (Boss)) |
| `lifesteal` | Drenagem de Vida | buff | 8000ms | 20% | Nenhum | Base | Skills(3): dettlaff_8 (Noite das Presas Longas), hjalmar_6 (Sangue de Skellige), regis_8 (Frenesi de Tesham Mutna) |
| `mp_regen` | Regeneração MP | buff | 15000ms | 6% | Nenhum | Player.js, CombatSystem.js | Skills(2): dandelion_6 (Canção da Taverna), syanna_6 (Fita Encantada) |
| `parry` | Aparar | buff | 8000ms | 50% | Nenhum | Player.js, CombatSystem.js, GameEngine.js | Skills(2): eskel_7 (Aparar de Mestre), olgierd_6 (Aparar Imortal) |
| `quen_reflect` | Reflexão de Quen | buff | 6000ms | 0% | Nenhum | Player.js | Via alias / engine |
| `reflect` | Reflexão | buff | 8000ms | 25% | Nenhum | Player.js, CombatSystem.js, GameEngine.js | Skills(1): cerys_6 (Postura da Rainha) |
| `regen` | Cura Contínua | buff | 12000ms | 5% | Nenhum | Player.js, Monster.js, CombatSystem.js, GameEngine.js, WitcherItemEffects.js | Skills(5): dandelion_6 (Canção da Taverna), eskel_6 (Decocção de Troll), priscilla_2 (A Tempestade do Lobo), shani_6 (Tenda de Socorros)... |
| `shield` | Escudo | buff | 10000ms | 25% | Nenhum | Player.js, CombatSystem.js, WitcherItemEffects.js | Skills(10): cerys_4 (Parede de Escudos), eskel_4 (Sinal Quen: Égide), fringilla_6 (Amuleto de Fringilla), geralt_4 (Sinal Quen: Escudo Explosivo)... |
| `speed_boost` | Impulso de Velocidade | buff | 6000ms | 25% | Nenhum | Player.js | Via alias / engine |
| `speed_up` | Velocidade | buff | 20000ms | 20% | Nenhum | Player.js | Skills(1): morkvarg_6 (Faro de Sangue) |
| `tavern_luck` | Sorte de Taberna | buff | 6000ms | 0% | Nenhum | CombatSystem.js, GameEngine.js, LootSystem.js | Via alias / engine |
| `transform` | Transformação | buff | 12000ms | 15% | Nenhum | CombatSystem.js | Via alias / engine |
| `fear` | Medo | cc | 3000ms | 0% | Move/Atk/Skill | Player.js, Monster.js, CombatSystem.js | Skills(2): dettlaff_7 (Uivo de Beauclair), vlodimir_8 (Assombração dos Von Everec) |
| `freeze` | Congelamento | cc | 2500ms | 0% | Move/Atk/Skill | Player.js, Monster.js, CombatSystem.js, WitcherItemEffects.js | Skills(1): lambert_8 (Bomba Vento do Norte) • Monstros(1): cerberus_cacada (Cão da Caçada Selvagem) |
| `knockdown` | Knockdown | cc | 1500ms | 0% | Move/Atk/Skill | Base | Monstros(2): urso (Urso), fiend (Demônio — Fiend (Boss)) |
| `petrify` | Petrificação | cc | 2500ms | 0% | Move/Atk/Skill | Base | Monstros(2): cocatriz (Cocatriz (Boss)), gargula (Gárgula) |
| `root` | Enraizamento | cc | 4000ms | 0% | Move | Player.js, Monster.js, CombatSystem.js, WitcherItemEffects.js | Skills(4): dettlaff_4 (Prisão de Sangue), filippa_3 (Prisão de Cristal), lambert_5 (Sinal Yrden: Armadilha), syanna_3 (Virote Oculto) |
| `silence` | Silêncio | cc | 3500ms | 0% | Skill | Player.js, Monster.js, CombatSystem.js, WitcherItemEffects.js | Skills(2): filippa_8 (Ira da Loja das Feiticeiras), priscilla_7 (Silêncio do Teatro) |
| `sleep` | Sono | cc | 4000ms | 0% | Move/Atk/Skill | Player.js, Monster.js, CombatSystem.js | Monstros(1): sucubo (Súcubo) |
| `stun` | Atordoamento | cc | 2000ms | 0% | Move/Atk/Skill | Player.js, Monster.js, CombatSystem.js, WitcherItemEffects.js | Skills(9): cerys_5 (Investida de Ard Skellig), ciri_7 (Grito da Fonte), dijkstra_4 (Suborno Tático), geralt_7 (Sinal Yrden & Axii)... • Monstros(7): jenny_dos_bosques (Jenny dos Bosques (Boss)), cocatriz (Cocatriz (Boss)), harrisi (Harrisi (Boss)), fiend (Demônio — Fiend (Boss))... |
| `taunt` | Provocação | cc | 4000ms | 0% | Nenhum | Monster.js, CombatSystem.js | Skills(6): cerys_3 (Brado do Clã an Craite), eskel_8 (Sinal Axii: Domínio da Batalha), hjalmar_3 (Arremesso de Machadinha), olgierd_3 (Zombaria do Imortal)... |
| `atk_down` | Redução de Ataque | debuff | 8000ms | 20% | Nenhum | Player.js, CombatSystem.js, GameEngine.js | Skills(1): fringilla_5 (Estilhaços de Toussaint) • Monstros(3): harpia (Harpia), nekker (Nekker), golem (Golem) |
| `blind` | Cegueira | debuff | 5000ms | 35% | Nenhum | Player.js, Monster.js, CombatSystem.js, GameEngine.js | Skills(5): dijkstra_3 (Pó Cegante de Novigrad), filippa_7 (Rasante Cegante), fringilla_3 (Miragem de Stygga), regis_3 (Fumaça Alquímica)... • Monstros(1): bruxaquatica (Bruxa Aquática) |
| `confusion` | Confusão | debuff | 6000ms | 25% | Nenhum | Base | Monstros(2): aparicao (Aparição), aparicaonoturna (Aparição Noturna) |
| `curse` | Maldição | debuff | 12000ms | 12% | Nenhum | Player.js, Monster.js | Monstros(1): fetulho (Fetulho (Boss)) |
| `def_down` | Redução de Defesa | debuff | 8000ms | 25% | Nenhum | Player.js, Monster.js | Skills(7): cerys_7 (Quebra-Elmo), dandelion_3 (Sátira de Oxenfurt), dijkstra_8 (Xeque-Mate Redaniano), letho_5 (Sinal Igni: Fogo de Nilfgaard)... |
| `exhaustion` | Exaustão | debuff | 10000ms | 50% | Nenhum | Player.js | Monstros(1): damadapeste (Dama da Peste (Boss)) |
| `mark` | Marca | debuff | 15000ms | 15% | Nenhum | Player.js, Monster.js, CombatSystem.js | Skills(3): dettlaff_3 (Nuvem de Morcegos), morkvarg_3 (Uivo do Jardim de Freya), regis_7 (Transfusão Sanguínea) • Monstros(2): nekker (Nekker), sucubo (Súcubo) |
| `revealed` | Revelado | debuff | 8000ms | 0% | Nenhum | Player.js, Monster.js, WitcherItemEffects.js | Skills(1): keira_3 (Luz da Lâmpada Mágica) |
| `slow` | Lentidão | debuff | 5000ms | 30% | Nenhum | Player.js, Monster.js, CombatSystem.js, WitcherItemEffects.js | Skills(10): cerys_2 (Pancada de Escudo), cerys_8 (Fúria dos Mares do Norte), dandelion_4 (Retirada Estratégica), dijkstra_1 (Golpe de Bengala)... • Monstros(2): fetulho (Fetulho (Boss)), barghest (Barghest) |
| `vulnerability` | Vulnerabilidade | debuff | 8000ms | 20% | Nenhum | Player.js, Monster.js, CombatSystem.js | Skills(2): dijkstra_2 (Marca da Inteligência), letho_7 (Marca do Regicida) |
| `weakness` | Fraqueza | debuff | 8000ms | 20% | Nenhum | Player.js, GameEngine.js | Skills(1): vlodimir_7 (Sopro do Além) |
| `bleed` | Sangramento | dot | 10000ms | 3% | Nenhum | Player.js, Monster.js, CombatSystem.js, GameEngine.js, WitcherItemEffects.js | Skills(12): ciri_3 (Corte de Sangue Ancestral), dettlaff_1 (Garras Carmesim), dijkstra_5 (Armadilha da Casa de Banhos), hjalmar_2 (Quebra-Crânio)... • Monstros(7): afogador (Afogador), harpia (Harpia), carnical (Carniçal), carnical_atroz (Carniçal Atroz)... |
| `burn` | Queimadura | dot | 8000ms | 4% | Nenhum | Player.js, Monster.js, CombatSystem.js, WitcherItemEffects.js | Skills(7): eskel_2 (Sinal Igni: Fagulha), filippa_2 (Chama de Montecalvo), fringilla_2 (Chama Negra de Nilfgaard), geralt_2 (Sinal Igni: Jato de Fogo)... |
| `poison` | Veneno | dot | 10000ms | 3% | Nenhum | Player.js, Monster.js, CombatSystem.js, WitcherItemEffects.js | Skills(6): lambert_6 (Óleo de Enforcado), letho_1 (Corte da Víbora), letho_2 (Lâminas Ofídicas), shani_5 (Toxina de Oxenfurt)... • Monstros(8): damadapeste (Dama da Peste (Boss)), rato (Rato), harrisi (Harrisi (Boss)), arachna (Aracna Venenosa (Mini-Boss))... |
| `cleanse` | Purificação | utility | 500ms | 0% | Nenhum | Player.js, Monster.js | Skills(7): dijkstra_6 (Fumaça de Fuga), letho_6 (Elixir da Víbora), priscilla_8 (Serenata Eterna), regis_6 (Destilado de Mandrágora)... |
| `dispel` | Dissipação | utility | 500ms | 0% | Nenhum | Player.js, Monster.js, CombatSystem.js | Skills(1): yennefer_3 (Maldição de Vengerberg) • Monstros(13): damadapeste (Dama da Peste (Boss) - 15% Boss), grifo (Grifo (Boss) - 15% Boss), nithral (Nithral — Guerreiro da Caçada (Boss) - 15% Boss), jenny_dos_bosques (Jenny dos Bosques (Boss) - 15% Boss)... |
| `knockback` | Knockback | utility | 600ms | 0% | Nenhum | Player.js, Monster.js, CombatSystem.js, GameEngine.js | Skills(11): ciri_5 (Ruptura de Lara Dorren), dandelion_5 (Crescendo do Camaleão), dettlaff_5 (Mergulho da Besta), eskel_3 (Sinal Aard: Empurrão)... • Monstros(1): cocatriz (Cocatriz (Boss)) |
| `mana_drain` | Drenagem de Mana | utility | 1000ms | 15% | Nenhum | Player.js | Monstros(3): liche (Liche  (Boss)), fiend (Demônio — Fiend (Boss)), sucubo (Súcubo) |