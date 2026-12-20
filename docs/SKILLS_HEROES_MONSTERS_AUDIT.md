# Auditoria de Habilidades — Heróis, Monstros & Bosses

> Gerado automaticamente em modo somente leitura a partir de `database/local.db`, `src/game/Monster.js`, `src/game/CombatSystem.js` e `src/game/GameEngine.js`.

## Seção A — Todas as Skills dos 26 Heróis (208 skills)

### cerys

| hero_class | slot | code | name | description | target_mode | range | aoe_radius | effect_type / status | animation_id atual | USA_SPRITE_GEMINI_CUSTOM? |
|---|---|---|---|---|---|---|---|---|---|---|
| cerys | 1 | cerys_1 | Talho de Kaer Trolde | Golpe corpo a corpo de espada. Dano: (a.atk * 1.0) - (b.def * 0.4). | single | 65 | 0 | damage | `pvfx:melee/dagger-slash` | NAO |
| cerys | 2 | cerys_2 | Pancada de Escudo | Impacto com o escudo que aplica 30% de lentidão por 2.5s. | nearest | 65 | 0 | slow / slow | `pvfx:melee/shield-bash` | NAO |
| cerys | 3 | cerys_3 | Brado do Clã an Craite | Aura de 140px que provoca inimigos por 3.0s e reduz a.atk em 15% no PvP. | aoe_self | 0 | 0 | taunt / taunt | `pvfx:telegraphs/boss-roar-wave` | NAO |
| cerys | 4 | cerys_4 | Parede de Escudos | Aura de 140px que concede escudo absorvedor aos aliados por 5.0s. | aoe_self | 0 | 0 | shield / shield | `pvfx:holy/shield-bubble` | NAO |
| cerys | 5 | cerys_5 | Investida de Ard Skellig | Avança em linha reta até 160px causando dano físico e atordoando por 1.5s. | line | 160 | 0 | dash_stun / stun | `pvfx:movement/air-dash-burst` | NAO |
| cerys | 6 | cerys_6 | Postura da Rainha | Postura defensiva que reflete 25% do dano recebido e concede +20% res. a debuffs por 4.0s. | self | 0 | 0 | reflect / reflect | `pvfx:impacts/block-guard` | NAO |
| cerys | 7 | cerys_7 | Quebra-Elmo | Golpe devastador (x1.35 contra Boss) que reduz a defesa do alvo em 25% por 5.0s. | nearest | 65 | 0 | armor_shred / def_down | `pvfx:ui/guard-break` | NAO |
| cerys | 8 | cerys_8 | Fúria dos Mares do Norte | DPS single target (85px) escalando com ATK+DEF (+25% dano se bloqueou/refletiu nos últimos 5s). | nearest | 85 | 0 | damage | `pvfx:impacts/ground-slam` | NAO |

### ciri

| hero_class | slot | code | name | description | target_mode | range | aoe_radius | effect_type / status | animation_id atual | USA_SPRITE_GEMINI_CUSTOM? |
|---|---|---|---|---|---|---|---|---|---|---|
| ciri | 1 | ciri_1 | Golpe da Andorinha | Corte ágil híbrido de espada e energia ancestral. | single | 65 | 0 | damage | `pvfx:melee/dagger-slash` | NAO |
| ciri | 2 | ciri_2 | Piscar (Blink) | Teleporta em linha reta até 160px golpeando inimigos no trajeto. | line | 160 | 0 | blink | `pvfx:arcane/blink-dash` | NAO |
| ciri | 3 | ciri_3 | Corte de Sangue Ancestral | Corte profundo (+25% dano se mais veloz que o alvo) que aplica sangramento por 4.0s. | nearest | 65 | 0 | bleed / bleed | `pvfx:shadow/blood-slash` | NAO |
| ciri | 4 | ciri_4 | Passos Espelhados | Teletransporta para o alvo desferindo 3 golpes espelhados e ganhando reflexos evasivos. | area_target | 200 | 0 | evasion_up / evasion_up | `pvfx:arcane/blink-out` | NAO |
| ciri | 5 | ciri_5 | Ruptura de Lara Dorren | Ruptura de Lara Dorren ao redor (110px) que empurra inimigos e concede +20% evasão por 2.0s. | aoe_self | 0 | 0 | knockback / knockback | `pvfx:explosions/arcane-burst` | NAO |
| ciri | 6 | ciri_6 | Foco de Kaer Morhen | Concede +15% chance crítica e reduz em 50% o cooldown do Piscar por 6.0s. | self | 0 | 0 | buff_crit_cd / crit_chance_up | `pvfx:status/power-up-aura` | NAO |
| ciri | 7 | ciri_7 | Grito da Fonte | Onda sônica de 130px (dano x2 se HP < 40%) que atordoa inimigos por 2.0s. | aoe_self | 0 | 0 | stun / stun | `pvfx:wind/sonic-boom` | NAO |
| ciri | 8 | ciri_8 | Senhora do Tempo e Espaço | Ultimate: 5 golpes em blink na área (130px) ignorando 30% da res. crítica em PvP. | area_target | 200 | 0 | multi_blink_crit / crit_chance_up | `pvfx:arcane/time-stop` | NAO |

### dandelion

| hero_class | slot | code | name | description | target_mode | range | aoe_radius | effect_type / status | animation_id atual | USA_SPRITE_GEMINI_CUSTOM? |
|---|---|---|---|---|---|---|---|---|---|---|
| dandelion | 1 | dandelion_1 | Acorde Desafinado | Nota musical ofensiva à distância (200px) causando dano mágico. | single | 200 | 0 | damage | `pvfx:emotes/music-notes` | NAO |
| dandelion | 2 | dandelion_2 | Trova do Lobo Branco | Aura de 150px que concede +15% vel. de combate e +10% ATK ao grupo por 6.0s. | aoe_self | 0 | 0 | buff_atk_speed / atk_speed_up | `pvfx:status/haste` | NAO |
| dandelion | 3 | dandelion_3 | Sátira de Oxenfurt | Verso mordaz que causa dano mágico e reduz DEF e MDEF do alvo em 20% por 5.0s. | nearest | 200 | 0 | armor_shred / def_down | `pvfx:ui/debuff-arrow` | NAO |
| dandelion | 4 | dandelion_4 | Retirada Estratégica | Recua em linha reta (140px) aplicando 40% de lentidão por 2.5s. | line | 140 | 0 | retreat_slow / slow | `pvfx:movement/dodge-roll-whoosh` | NAO |
| dandelion | 5 | dandelion_5 | Crescendo do Camaleão | Onda sonora em área (110px) que causa dano mágico e empurra inimigos. | area_target | 200 | 0 | knockback / knockback | `pvfx:wind/sonic-boom` | NAO |
| dandelion | 6 | dandelion_6 | Canção da Taverna | Aura de 150px que regenera HP/s e aumenta em +30% a regeneração de energia por 6.0s. | aoe_self | 0 | 0 | heal_over_time / mp_regen / mp_regen | `pvfx:holy/regen-aura` | NAO |
| dandelion | 7 | dandelion_7 | Punhal na Manga | Estocada surpresa corpo a corpo com acerto crítico garantido em alvos com debuff. | nearest | 65 | 0 | crit_if_debuffed / crit_chance_up | `pvfx:melee/dagger-slash` | NAO |
| dandelion | 8 | dandelion_8 | Balada Imortal | Ultimate em aura de 180px: cura aliados (a.mat*2.8 + 150) + limpa 1 debuff e causa dano mágico aos inimigos. | aoe_self | 0 | 0 | heal_and_aoe_damage | `pvfx:holy/holy-nova` | NAO |

### dettlaff

| hero_class | slot | code | name | description | target_mode | range | aoe_radius | effect_type / status | animation_id atual | USA_SPRITE_GEMINI_CUSTOM? |
|---|---|---|---|---|---|---|---|---|---|---|
| dettlaff | 1 | dettlaff_1 | Garras Carmesim | Golpe de garras que aplica sangramento acumulável até 3x por 3.0s. | single | 65 | 0 | bleed / bleed | `pvfx:melee/shadow-claw` | NAO |
| dettlaff | 2 | dettlaff_2 | Passo de Névoa | Avança como névoa em linha reta até 160px rasgando inimigos no caminho. | line | 160 | 0 | dash | `pvfx:shadow/shadow-step` | NAO |
| dettlaff | 3 | dettlaff_3 | Nuvem de Morcegos | Enxame em área (100px) que causa dano híbrido e cega inimigos por 2.5s. | area_target | 200 | 0 | mark / mark | `pvfx:custom/bat-swarm` | SIM |
| dettlaff | 4 | dettlaff_4 | Prisão de Sangue | Prende inimigos em área (90px) causando dano mágico e imobilizando por 2.0s. | area_target | 200 | 0 | root / root | `pvfx:shadow/spectral-chains` | NAO |
| dettlaff | 5 | dettlaff_5 | Mergulho da Besta | Mergulho burst single target (140px) com 40% de roubo de vida e dano x1.35 em alvos sangrando. | nearest | 140 | 0 | drain | `pvfx:shadow/blood-nova` | NAO |
| dettlaff | 6 | dettlaff_6 | Sede do Ancião | Golpe vampírico corpo a corpo que cura 60% do dano causado. | nearest | 65 | 0 | drain | `pvfx:shadow/soul-drain` | NAO |
| dettlaff | 7 | dettlaff_7 | Uivo de Beauclair | Aura de 140px (x1.4 se alvo sangrando) que causa terror por 1.5s. | aoe_self | 0 | 0 | fear / fear | `pvfx:telegraphs/boss-roar-wave` | NAO |
| dettlaff | 8 | dettlaff_8 | Forma Bestial de Beauclair | Ultimate burst single target (110px) com 40% de roubo de vida e dano x1.35 em alvos sangrando. | nearest | 110 | 0 | drain | `pvfx:status/berserk` | NAO |

### dijkstra

| hero_class | slot | code | name | description | target_mode | range | aoe_radius | effect_type / status | animation_id atual | USA_SPRITE_GEMINI_CUSTOM? |
|---|---|---|---|---|---|---|---|---|---|---|
| dijkstra | 1 | dijkstra_1 | Golpe de Bengala | Golpe firme de bengala que aplica 15% de lentidão por 1.5s. | single | 65 | 0 | slow / slow | `pvfx:impacts/punch-hit` | NAO |
| dijkstra | 2 | dijkstra_2 | Marca da Inteligência | 8 ou 80 tático: dano x1.7 se alvo tiver buff, HP > 75% ou 2+ debuffs (senão x0.75). Aplica vulnerability. | nearest | 200 | 0 | vulnerability / vulnerability | `pvfx:status/target-mark` | NAO |
| dijkstra | 3 | dijkstra_3 | Pó Cegante de Novigrad | Arremessa pó em linha reta (120px) causando dano e cegando por 2.5s. | line | 120 | 0 | blind / blind | `pvfx:smoke/soot-burst` | NAO |
| dijkstra | 4 | dijkstra_4 | Suborno Tático | 8 ou 80 tático: dano x1.7 se alvo tiver buff, HP > 75% ou 2+ debuffs (senão x0.75). Atordoa por 2.0s. | nearest | 180 | 0 | stun / stun | `pvfx:status/stun-stars` | NAO |
| dijkstra | 5 | dijkstra_5 | Armadilha da Casa de Banhos | Aciona armadilha em área (100px) causando dano físico e sangramento por 4.0s. | area_target | 180 | 0 | bleed / bleed | `pvfx:explosions/shrapnel-blast` | NAO |
| dijkstra | 6 | dijkstra_6 | Concentração Tática | Postura de concentração por 5s que aumenta em +50% o dano da próxima habilidade. | self | 0 | 0 | buff / fury / dijkstra_focus | `pvfx:status/power-up-aura` | NAO |
| dijkstra | 7 | dijkstra_7 | Pacto de Guarda-Costas | Pacto tático 8 ou 80: dano x1.7 se alvo tiver buff, HP > 75% ou 2+ debuffs (senão x0.75). | ally | 200 | 0 | bodyguard_pact / shield / bodyguard_pact | `pvfx:holy/shield-bubble` | NAO |
| dijkstra | 8 | dijkstra_8 | Xeque-Mate Redaniano | Xeque-Mate 8 ou 80: dano x1.7 se alvo tiver buff, HP > 75% ou 2+ debuffs (senão x0.75) e def_down. | area_target | 200 | 0 | armor_shred / def_down | `pvfx:ui/guard-break` | NAO |

### eskel

| hero_class | slot | code | name | description | target_mode | range | aoe_radius | effect_type / status | animation_id atual | USA_SPRITE_GEMINI_CUSTOM? |
|---|---|---|---|---|---|---|---|---|---|---|
| eskel | 1 | eskel_1 | Corte do Lobo | Golpe sólido de espada da Escola do Lobo. | single | 65 | 0 | damage | `pvfx:melee/dagger-slash` | NAO |
| eskel | 2 | eskel_2 | Sinal Igni: Fagulha | Jato de fogo em linha reta (140px) que aplica queimadura e reduz o ATK dos alvos em 15% por 4.0s. | line | 140 | 0 | burn / burn | `pvfx:fire/flamethrower` | NAO |
| eskel | 3 | eskel_3 | Sinal Aard: Empurrão | Onda telecinética em linha reta (140px) que empurra inimigos. | line | 140 | 0 | knockback / knockback | `pvfx:wind/shock-cone` | NAO |
| eskel | 4 | eskel_4 | Sinal Quen: Égide | O melhor Quen defensivo: concede escudo reforçado, limpa debuffs (cleanse) e garante imunidade a controle (CC) por 4.5s. | self | 0 | 0 | shield_cc_immune / cc_immune | `pvfx:holy/shield-bubble` | NAO |
| eskel | 5 | eskel_5 | Sinal Yrden: Armadilha | Círculo defensivo de 120px que aplica 40% de slow nos inimigos e reduz o dano recebido por aliados na área em 15% por 5.0s. | aoe_self | 0 | 0 | slow / slow | `pvfx:arcane/rune-trap` | NAO |
| eskel | 6 | eskel_6 | Vigor do Grifo | Respiração controlada da Escola do Lobo que regenera HP e fortalece a guarda. | self | 0 | 0 | heal_over_time / regen | `pvfx:holy/regen-aura` | NAO |
| eskel | 7 | eskel_7 | Aparar de Mestre | Anula 1 golpe (2.0s), contra-ataca e enfraquece o atacante (-20% ATK por 4.0s). | self | 0 | 0 | parry / parry | `pvfx:impacts/parry` | NAO |
| eskel | 8 | eskel_8 | Sinal Axii: Domínio da Batalha | Ultimate em aura de 150px: provoca monstros por 3.5s (stun 2.0s em PvP) e aumenta DEF. | aoe_self | 0 | 0 | taunt / taunt | `pvfx:arcane/magic-circle` | NAO |

### filippa

| hero_class | slot | code | name | description | target_mode | range | aoe_radius | effect_type / status | animation_id atual | USA_SPRITE_GEMINI_CUSTOM? |
|---|---|---|---|---|---|---|---|---|---|---|
| filippa | 1 | filippa_1 | Centelha de Megascópio | Disparo arcano de longo alcance (240px). | single | 240 | 0 | damage | `pvfx:projectiles/arcane-bolt-flight` | NAO |
| filippa | 2 | filippa_2 | Mergulho da Coruja Mágica | Ataque direto à distância da coruja (240px) que causa dano mágico e cega (blind) o alvo. | nearest | 240 | 0 | blind / blind | `pvfx:custom/arcane-owl` | SIM |
| filippa | 3 | filippa_3 | Prisão de Cristal | Armadilha Arcana no chão (100px) que causa dano e imobiliza (root) inimigos por 2.5s. | area_target | 200 | 0 | root / root | `pvfx:arcane/rune-trap` | NAO |
| filippa | 4 | filippa_4 | Forma de Coruja | Avança em linha reta (160px) e ganha +30% velocidade por 2.5s. | line | 160 | 0 | dash | `pvfx:wind/wind-gust` | NAO |
| filippa | 5 | filippa_5 | Conjurar Coruja Arcana | Invoca um Familiar Coruja Arcana aliado por 25s. | self | 0 | 0 | summon_ally | `pvfx:custom/arcane-owl` | SIM |
| filippa | 6 | filippa_6 | Proteção de Rubi | Barreira de rubi com +20% resistência elemental por 4.5s. | self | 0 | 0 | evasion_up / evasion_up / evasion_up | `pvfx:arcane/mana-shield` | NAO |
| filippa | 7 | filippa_7 | Dominação da Loja | Encanta monstros não-boss por 4.0s para lutarem ao seu lado, ou silencia Bosses/jogadores por 2.0s. | nearest | 220 | 0 | silence / silence | `pvfx:status/charm-hearts` | NAO |
| filippa | 8 | filippa_8 | Ira da Loja das Feiticeiras | Ultimate de longo alcance (240px, raio 130px): dano mágico massivo e silêncio por 2.5s. | area_target | 240 | 0 | silence / silence | `pvfx:arcane/arcane-rain` | NAO |

### fringilla

| hero_class | slot | code | name | description | target_mode | range | aoe_radius | effect_type / status | animation_id atual | USA_SPRITE_GEMINI_CUSTOM? |
|---|---|---|---|---|---|---|---|---|---|---|
| fringilla | 1 | fringilla_1 | Dardo Ilusório | Projétil ilusório de longo alcance (240px). | single | 240 | 0 | damage | `pvfx:projectiles/shadow-bolt-flight` | NAO |
| fringilla | 2 | fringilla_2 | Chama Negra de Nilfgaard | Fogo sombrio que queima por 3.0s e reduz regeneração de HP em 40%. | nearest | 240 | 0 | burn / burn | `pvfx:shadow/shadow-burst` | NAO |
| fringilla | 3 | fringilla_3 | Miragem de Stygga | Ilusão que cega o alvo por 2.0s e reduz sua chance crítica em 15%. | nearest | 200 | 0 | blind / blind | `pvfx:shadow/hex-sigil` | NAO |
| fringilla | 4 | fringilla_4 | Véu da Ilusionista | Furtividade por 2.5s, +25% esquiva e bônus de a.mat*1.2 no próximo golpe. | self | 0 | 0 | stealth / stealth | `pvfx:smoke/smoke-bomb` | NAO |
| fringilla | 5 | fringilla_5 | Estilhaços de Toussaint | Chuva de fragmentos arcanos (100px) que aplicam 35% de lentidão por 2.5s. | area_target | 200 | 0 | atk_down / atk_down | `pvfx:custom/shattering-mirror` | SIM |
| fringilla | 6 | fringilla_6 | Ressonância Sombria | Golpe híbrido (ATK+MATK) que aplica vulnerabilidade e causa +25% de dano por debuff ativo no alvo. | nearest | 200 | 0 | vulnerability / vulnerability | `pvfx:arcane/mana-shield` | NAO |
| fringilla | 7 | fringilla_7 | Distorção Espacial | Teleporte ofensivo em linha reta (160px) com dano x1.35 em stealth ou alvo com HP > 70%. | line | 160 | 0 | blink | `pvfx:arcane/blink-dash` | NAO |
| fringilla | 8 | fringilla_8 | Labirinto de Espelhos | Ultimate em área (130px): 4 impactos de espelho, 50% de lentidão e -25% MDEF por 4.0s. | area_target | 220 | 0 | slow / slow | `pvfx:custom/shattering-mirror` | SIM |

### geralt

| hero_class | slot | code | name | description | target_mode | range | aoe_radius | effect_type / status | animation_id atual | USA_SPRITE_GEMINI_CUSTOM? |
|---|---|---|---|---|---|---|---|---|---|---|
| geralt | 1 | geralt_1 | Corte do Lobo Branco | Corte preciso de espada com leve toque de Sinal. | single | 65 | 0 | damage | `pvfx:melee/dagger-slash` | NAO |
| geralt | 2 | geralt_2 | Sinal Igni: Jato de Fogo | Chamas em linha reta (140px) que queimam inimigos por 3.5s. | line | 140 | 0 | burn / burn | `pvfx:fire/fire-breath` | NAO |
| geralt | 3 | geralt_3 | Sinal Aard: Rajada | Melhor Aard: rajada telecinética em linha reta (140px) que empurra inimigos e tem 35% de chance de congelar por 2.0s. | line | 140 | 0 | knockback / knockback | `pvfx:wind/shock-cone` | NAO |
| geralt | 4 | geralt_4 | Sinal Quen: Escudo Explosivo | Escudo Quen por 5.0s que limpa debuffs (cleanse) ao ativar e explode em raio de 95px ao quebrar. | self | 0 | 0 | cleanse_and_shield / cleanse | `pvfx:holy/shield-bubble` | NAO |
| geralt | 5 | geralt_5 | Sinal Yrden: Círculo Arcano | Círculo mágico de Yrden no chão (100px) que causa dano arcano, aplica 40% de slow, imobiliza (root) por 2.0s e reduz o ATK inimigo. | area_target | 180 | 0 | root / root | `pvfx:arcane/rune-trap` | NAO |
| geralt | 6 | geralt_6 | Postura do Lobo Caçador | Técnica de esgrima e foco de bruxo que restaura vigor e amplia o ataque. | self | 0 | 0 | heal_and_atk_buff / atk_up | `pvfx:status/power-up-aura` | NAO |
| geralt | 7 | geralt_7 | Sinal Axii: Subjugação Mental | Zona arcana (95px): atordoa por 1.5s (2.5s não-boss), aplica 40% slow e -20% ATK em Boss. | nearest | 190 | 0 | stun / stun | `pvfx:status/confused` | NAO |
| geralt | 8 | geralt_8 | Dilacerar (Rend) | Ultimate devastador: ignora 40% DEF, +30% crit (crítico garantido em alvos com slow/stun). | nearest | 75 | 0 | pierce_crit / crit_chance_up | `pvfx:melee/greatsword-sweep` | NAO |

### hjalmar

| hero_class | slot | code | name | description | target_mode | range | aoe_radius | effect_type / status | animation_id atual | USA_SPRITE_GEMINI_CUSTOM? |
|---|---|---|---|---|---|---|---|---|---|---|
| hjalmar | 1 | hjalmar_1 | Talho de Undvik | Golpe pesado de lâmina nórdica. | single | 65 | 0 | damage | `pvfx:melee/axe-smear` | NAO |
| hjalmar | 2 | hjalmar_2 | Quebra-Crânio | Golpe brutal que aplica sangramento por 3.5s. | nearest | 65 | 0 | bleed / bleed | `pvfx:melee/hammer-smash` | NAO |
| hjalmar | 3 | hjalmar_3 | Arremesso de Machadinha | Arremesso de machadinha (200px) que aplica sangramento e reduz a defesa do alvo (def_down). | nearest | 200 | 0 | bleed / bleed | `pvfx:custom/throwing-axe` | SIM |
| hjalmar | 4 | hjalmar_4 | Salto de Undvik | Investida single target glass-cannon (130px) que escala com o HP perdido de Hjalmar. | nearest | 130 | 0 | damage | `pvfx:impacts/crater-impact` | NAO |
| hjalmar | 5 | hjalmar_5 | Ciclone de Aço | Execução single target glass-cannon (85px) que causa mais dano quanto menor o HP de Hjalmar. | nearest | 85 | 0 | damage | `pvfx:melee/spin-slash` | NAO |
| hjalmar | 6 | hjalmar_6 | Sangue de Skellige | Purifica debuffs e concede 25% de roubo de vida e +20% vel. de combate por 5.0s. | self | 0 | 0 | lifesteal_buff / lifesteal | `pvfx:status/berserk` | NAO |
| hjalmar | 7 | hjalmar_7 | Ímpeto Temerário | Golpe feroz corpo a corpo com dano x1.6 se Hjalmar estiver abaixo de 35% HP. | nearest | 65 | 0 | fury / fury | `pvfx:impacts/crit-hit` | NAO |
| hjalmar | 8 | hjalmar_8 | Matador de Gigantes | Ultimate: golpe colossal que escala com 12% do HP máximo do alvo e atordoa por 2.0s. | nearest | 80 | 0 | giant_slayer | `pvfx:impacts/ground-slam` | NAO |

### iorveth

| hero_class | slot | code | name | description | target_mode | range | aoe_radius | effect_type / status | animation_id atual | USA_SPRITE_GEMINI_CUSTOM? |
|---|---|---|---|---|---|---|---|---|---|---|
| iorveth | 1 | iorveth_1 | Flecha Precisa | Disparo único de alto dano físico à distância. | single | 255 | 0 | damage | `pvfx:projectiles/arrow-flight` | NAO |
| iorveth | 2 | iorveth_2 | Rajada de Flechas | Dispara 3 flechas rápidas consecutivas. | projectile | 250 | 120 | damage / bleed / bleed | `pvfx:projectiles/arrow-flight` | NAO |
| iorveth | 3 | iorveth_3 | Flecha Perfurante | Projétil em linha reta que atravessa múltiplos inimigos. | line | 270 | 120 | damage / armor_break / armor_break | `pvfx:projectiles/arrow-flight` | NAO |
| iorveth | 4 | iorveth_4 | Passo do Batedor | Recuo/salto lateral rápido com bônus temporário de Esquiva. | dash | 170 | 120 | damage / evasion_up / evasion_up | `pvfx:movement/air-dash-burst` | NAO |
| iorveth | 5 | iorveth_5 | Armadilha Scoia'tael | Coloca armadilha no solo com dano e Enraizamento (Lentidão em bosses). | area_target | 220 | 120 | damage / root / root | `pvfx:arcane/rune-trap` | NAO |
| iorveth | 6 | iorveth_6 | Marca do Alvo | Marca o inimigo aumentando dano crítico recebido. | single | 250 | 120 | damage / vulnerability / vulnerability | `pvfx:status/target-mark` | NAO |
| iorveth | 7 | iorveth_7 | Chuva Verde | Chuva de flechas em área selecionada. | area_target | 245 | 120 | damage / bleed / bleed | `pvfx:nature/leaf-storm` | NAO |
| iorveth | 8 | iorveth_8 | Disparo do Comandante | Disparo carregado perfurante de altíssimo dano atravessando inimigos. | line | 290 | 120 | damage / bleed / bleed | `pvfx:projectiles/holy-lance-flight` | NAO |

### keira

| hero_class | slot | code | name | description | target_mode | range | aoe_radius | effect_type / status | animation_id atual | USA_SPRITE_GEMINI_CUSTOM? |
|---|---|---|---|---|---|---|---|---|---|---|
| keira | 1 | keira_1 | Centelha de Velen | Raio arcano rápido de longo alcance (240px). | single | 240 | 0 | damage | `pvfx:projectiles/lightning-bolt-flight` | NAO |
| keira | 2 | keira_2 | Barreira Repulsora | Onda arcana ao redor (115px) que empurra inimigos próximos e gera um escudo leve. | aoe_self | 0 | 0 | knockback / knockback | `pvfx:impacts/shockwave-ring` | NAO |
| keira | 3 | keira_3 | Luz da Lâmpada Mágica | Revela inimigos ocultos em 110px e reduz sua MDEF em 25% por 4.0s. | area_target | 200 | 0 | reveal_and_shred / revealed | `pvfx:holy/holy-cast` | NAO |
| keira | 4 | keira_4 | Esfera de Proteção | Aura de 150px que protege aliados com escudo por 5.0s e limpa 1 debuff. | aoe_self | 0 | 0 | cleanse_and_shield / shield | `pvfx:arcane/mana-shield` | NAO |
| keira | 5 | keira_5 | Onda de Repulsão Arcana | Relâmpago encadeado (até 4 alvos em 110px) que aplica 30% de lentidão por 2.0s. | aoe_self | 0 | 0 | knockback / knockback | `pvfx:lightning/static-burst` | NAO |
| keira | 6 | keira_6 | Bênção de Aretuza | Onda de cura arcana em área que também regenera aliados próximos. | aoe_self | 0 | 0 | heal / regen | `pvfx:holy/holy-heal` | NAO |
| keira | 7 | keira_7 | Conjurar Aparição Aliada | Conjura uma Aparição aliada por 25s para atacar inimigos próximos. | self | 0 | 0 | summon_ally | `pvfx:shadow/ghost-wisp` | NAO |
| keira | 8 | keira_8 | Tempestade da Torre dos Ratos | Ultimate elétrico (240px, raio 130px): dano massivo, atordoamento 2.0s e veneno 3.0s. | area_target | 240 | 0 | stun / stun | `pvfx:lightning/thunderclap` | NAO |

### lambert

| hero_class | slot | code | name | description | target_mode | range | aoe_radius | effect_type / status | animation_id atual | USA_SPRITE_GEMINI_CUSTOM? |
|---|---|---|---|---|---|---|---|---|---|---|
| lambert | 1 | lambert_1 | Disparo de Besta | Virote preciso a 200px que aplica sangramento por 2.5s. | single | 240 | 0 | bleed / bleed | `pvfx:projectiles/arrow-flight` | NAO |
| lambert | 2 | lambert_2 | Virote Explosivo de Besta | Disparo especial de besta com ponta incendiária em área. | area_target | 200 | 0 | burn / burn | `pvfx:explosions/small-explosion` | NAO |
| lambert | 3 | lambert_3 | Sinal Aard: Recuo Tático | Onda frontal (130px) que empurra inimigos enquanto Lambert recua. | line | 130 | 0 | knockback_and_retreat / knockback | `pvfx:wind/shock-cone` | NAO |
| lambert | 4 | lambert_4 | Sinal Quen: Guarda Cínica | Escudo Quen híbrido que concede +20% de velocidade por 4.0s. | self | 0 | 0 | shield / accuracy_up / accuracy_up | `pvfx:holy/shield-bubble` | NAO |
| lambert | 5 | lambert_5 | Sinal Yrden: Armadilha | Armadilha mágica (100px) que imobiliza inimigos por 2.0s. | area_target | 170 | 0 | root / root | `pvfx:arcane/rune-trap` | NAO |
| lambert | 6 | lambert_6 | Sinal Axii: Isca Mental | Sinal estratégico de caçador que atordoa o alvo à distância. | nearest | 230 | 0 | stun / stun | `pvfx:status/stun-stars` | NAO |
| lambert | 7 | lambert_7 | Sinal Igni: Estopim | Detona área de 100px com dano x1.5 em alvos afetados por Yrden (root), Virote Explosivo (burn), slow ou poison. | area_target | 200 | 0 | detonate_traps | `pvfx:explosions/fire-nova` | NAO |
| lambert | 8 | lambert_8 | Saraivada Glacial de Besta | Rajada múltipla de virotes rúnicos que congela inimigos na área. | area_target | 220 | 0 | freeze / freeze | `pvfx:ice/icicle-rain` | NAO |

### letho

| hero_class | slot | code | name | description | target_mode | range | aoe_radius | effect_type / status | animation_id atual | USA_SPRITE_GEMINI_CUSTOM? |
|---|---|---|---|---|---|---|---|---|---|---|
| letho | 1 | letho_1 | Corte da Víbora | Golpe rápido da Escola da Víbora que aplica veneno por 2.5s. | single | 65 | 0 | poison / poison | `pvfx:melee/dagger-slash` | NAO |
| letho | 2 | letho_2 | Sinal Yrden: Sombra da Víbora | Sinal Yrden concentrado em alvo único (190px) com maior multiplicador dos bruxos e imobilização (root) por 3.0s. | nearest | 190 | 0 | root / root | `pvfx:arcane/rune-trap` | NAO |
| letho | 3 | letho_3 | Sinal Aard: Onda Sísmica | Sinal Aard focado em alvo único (190px) com dano massivo, empurrão e slow. | nearest | 190 | 0 | knockback / knockback | `pvfx:impacts/shockwave-ring` | NAO |
| letho | 4 | letho_4 | Sinal Quen: Couraça de Obsidiana | Escudo Quen de Obsidiana por 5.0s que reflete 35% do dano recebido de volta ao atacante. | self | 0 | 0 | shield / quen_reflect | `pvfx:holy/barrier-block` | NAO |
| letho | 5 | letho_5 | Sinal Igni: Fogo de Nilfgaard | Sinal Igni concentrado em alvo único (190px) com dano explosivo que derrete armaduras (-25% DEF por 4.0s). | nearest | 190 | 0 | armor_shred / def_down | `pvfx:fire/flamethrower` | NAO |
| letho | 6 | letho_6 | Respiração da Víbora | Técnica da Escola da Víbora que purifica efeitos negativos e recupera vida. | self | 0 | 0 | cleanse_and_heal / cleanse | `pvfx:holy/purify` | NAO |
| letho | 7 | letho_7 | Sinal Axii: Domínio do Regicida | Sinal Axii de alvo único (190px) com o maior multiplicador dos bruxos, atordoando e marcando o alvo. | nearest | 190 | 0 | stun / stun | `pvfx:shadow/doom-mark` | NAO |
| letho | 8 | letho_8 | Execução do Regicida | Ultimate letal: dano x1.6 se alvo < 35% HP e reduz o CD em 10s ao abater. | nearest | 75 | 0 | execute | `pvfx:melee/scythe-reap` | NAO |

### morkvarg

| hero_class | slot | code | name | description | target_mode | range | aoe_radius | effect_type / status | animation_id atual | USA_SPRITE_GEMINI_CUSTOM? |
|---|---|---|---|---|---|---|---|---|---|---|
| morkvarg | 1 | morkvarg_1 | Garra de Hindarsfjall | Rasgo de garra lupina que aplica sangramento por 3.0s. | single | 65 | 0 | bleed / bleed | `pvfx:melee/shadow-claw` | NAO |
| morkvarg | 2 | morkvarg_2 | Mordida Voraz | Mordida feroz que cura 45% do dano causado. | nearest | 65 | 0 | drain | `pvfx:impacts/blood-splat` | NAO |
| morkvarg | 3 | morkvarg_3 | Uivo do Jardim de Freya | Golpe rápido de clérigo profano single target (90px): anti-cura, def_down e 30% de dreno em cura. | nearest | 90 | 0 | drain / antiheal | `pvfx:telegraphs/boss-roar-wave` | NAO |
| morkvarg | 4 | morkvarg_4 | Salto Predatório | Salto rápido até 160px causando dano físico e atordoando por 1.0s. | line | 160 | 0 | dash_stun / stun | `pvfx:movement/air-dash-burst` | NAO |
| morkvarg | 5 | morkvarg_5 | Dilaceração Selvagem | Golpe profano single target (90px) que aplica anti-cura, def_down e drena 30% do dano em cura. | nearest | 90 | 0 | drain / def_down | `pvfx:shadow/blood-nova` | NAO |
| morkvarg | 6 | morkvarg_6 | Faro de Sangue | Concede +35% velocidade de movimento e +25% velocidade de combate por 4.5s. | self | 0 | 0 | speed_buff / speed_up | `pvfx:status/haste` | NAO |
| morkvarg | 7 | morkvarg_7 | Frenesi Amaldiçoado | Golpe brutal com dano x1.5 e +30% crit se o alvo sangra ou Morkvarg tem HP < 50%. | nearest | 70 | 0 | bleed_amp / bleed | `pvfx:shadow/blood-slash` | NAO |
| morkvarg | 8 | morkvarg_8 | Transformação: Lobisomem | Ultimate em aura de 120px: +30% lifesteal e impede a morte (HP >= 1) por 5.0s. | self | 0 | 0 | transform / transform | `pvfx:status/berserk` | NAO |

### olgierd

| hero_class | slot | code | name | description | target_mode | range | aoe_radius | effect_type / status | animation_id atual | USA_SPRITE_GEMINI_CUSTOM? |
|---|---|---|---|---|---|---|---|---|---|---|
| olgierd | 1 | olgierd_1 | Corte de Sabre Redaniano | Corte refinado de sabre redaniano. | single | 65 | 0 | damage | `pvfx:melee/dagger-slash` | NAO |
| olgierd | 2 | olgierd_2 | Corte Ígneo de Iris | Corte de sabre flamejante single target (95px) que escala com ATK+MATK e aplica queimadura. | nearest | 95 | 0 | burn / burn | `pvfx:fire/fire-dash` | NAO |
| olgierd | 3 | olgierd_3 | Corte Glacial de Iris | Corte de sabre gélido single target (110px) que aplica slow e reduz a defesa do alvo. | nearest | 110 | 0 | slow / slow | `pvfx:ice/ice-shatter` | NAO |
| olgierd | 4 | olgierd_4 | Corte Trovejante de Iris | Corte elétrico single target (120px) que escala com ATK+MATK e atordoa por 1.0s. | nearest | 120 | 0 | stun / stun | `pvfx:lightning/arc-discharge` | NAO |
| olgierd | 5 | olgierd_5 | Corte Etéreo de Iris | Corte sombrio single target (130px) que aplica sangramento e ignora 25% da DEF. | nearest | 130 | 0 | bleed / bleed | `pvfx:shadow/blood-slash` | NAO |
| olgierd | 6 | olgierd_6 | Aparar Imortal | Bloqueia 1 golpe (1.8s), restaura 25% de energia e limpa 1 debuff. | self | 0 | 0 | parry / parry | `pvfx:impacts/parry` | NAO |
| olgierd | 7 | olgierd_7 | Coração de Pedra | Coração de Pedra: concede Imortalidade real (HP não cai abaixo de 1) e +DEF por 4.5s. | self | 0 | 0 | undying / undying | `pvfx:status/petrified` | NAO |
| olgierd | 8 | olgierd_8 | Fúria da Iris | Ultimate em linha reta (160px): ignora 50% da DEF e aplica sangramento por 4.0s. | line | 160 | 0 | pierce_crit / crit_chance_up | `pvfx:fire/fire-dash` | NAO |

### priscilla

| hero_class | slot | code | name | description | target_mode | range | aoe_radius | effect_type / status | animation_id atual | USA_SPRITE_GEMINI_CUSTOM? |
|---|---|---|---|---|---|---|---|---|---|---|
| priscilla | 1 | priscilla_1 | Nota Cristalina | Nota harmônica à distância (220px) causando dano mágico. | single | 220 | 0 | damage | `pvfx:emotes/music-notes` | NAO |
| priscilla | 2 | priscilla_2 | A Tempestade do Lobo | Aura de 150px que cura aliados continuamente por segundo durante 5.0s. | aoe_self | 0 | 0 | heal_over_time / heal_over_time | `pvfx:holy/regen-aura` | NAO |
| priscilla | 3 | priscilla_3 | Acorde Dissonante | Acorde em área (100px) que causa dano mágico e 35% de lentidão por 3.0s. | area_target | 200 | 0 | slow / slow | `pvfx:wind/sonic-boom` | NAO |
| priscilla | 4 | priscilla_4 | Valsa do Palco | Deslocamento elegante (140px) que aplica escudo protetor por 3.5s. | line | 140 | 0 | dash_shield / shield | `pvfx:wind/petal-gust` | NAO |
| priscilla | 5 | priscilla_5 | Eco Melancólico | Área de 110px que causa dano mágico a inimigos e cura aliados (a.mat*1.1 + 50). | area_target | 200 | 0 | heal_and_aoe_damage | `pvfx:holy/holy-nova` | NAO |
| priscilla | 6 | priscilla_6 | Harmonia de Novigrad | Escudo musical em área (150px) que reduz seus cooldowns ativos em 15%. | aoe_self | 0 | 0 | shield / shield / def_up | `pvfx:status/blessed` | NAO |
| priscilla | 7 | priscilla_7 | Silêncio do Teatro | Silencia o alvo por 2.0s com dano x1.4 em PvP ou alvos de alta MAT. | nearest | 220 | 0 | silence / silence | `pvfx:status/silenced` | NAO |
| priscilla | 8 | priscilla_8 | Serenata Eterna | Ultimate em aura de 180px: grande cura em área, purificação e +20% res. debuff por 6.0s. | aoe_self | 0 | 0 | cleanse_heal_aoe / cleanse | `pvfx:holy/sanctuary` | NAO |

### regis

| hero_class | slot | code | name | description | target_mode | range | aoe_radius | effect_type / status | animation_id atual | USA_SPRITE_GEMINI_CUSTOM? |
|---|---|---|---|---|---|---|---|---|---|---|
| regis | 1 | regis_1 | Toque Corrosivo | Golpe vampírico ácido que corrói a armadura do alvo. | single | 200 | 0 | armor_shred / def_down | `pvfx:nature/acid-spit` | NAO |
| regis | 2 | regis_2 | Garras do Ancião | Golpe vampírico (70px) que drena 40% do dano causado como cura. | nearest | 70 | 0 | drain | `pvfx:melee/shadow-claw` | NAO |
| regis | 3 | regis_3 | Contra-Ataque Vampírico | Postura vampírica (2.5s): anula o próximo golpe, contra-ataca e cura 50% do dano. | self | 0 | 0 | parry / parry | `pvfx:impacts/parry` | NAO |
| regis | 4 | regis_4 | Forma Etérea | Avança intangível em linha reta até 160px atravessando inimigos. | line | 160 | 0 | dash | `pvfx:shadow/shadow-step` | NAO |
| regis | 5 | regis_5 | Revoada de Morcegos | Revoada de morcegos em área (110px) que causa dano, empurra e atordoa (stun) por 1.8s. | area_target | 220 | 0 | knockback / knockback | `pvfx:custom/bat-swarm` | SIM |
| regis | 6 | regis_6 | Transmutação Sanguínea | Manipulação vampírica que purifica e restaura a vitalidade. | nearest | 200 | 0 | cleanse_and_heal / cleanse | `pvfx:holy/purify` | NAO |
| regis | 7 | regis_7 | Transfusão Sanguínea | Causa dano mágico (+45% se bleed/não-boss) e cura aliado próximo em 80% do dano. | nearest | 180 | 0 | blood_transfusion / mark / mark | `pvfx:shadow/soul-drain` | NAO |
| regis | 8 | regis_8 | Frenesi de Tesham Mutna | Ultimate em aura de 160px: alto dano mágico e +25% lifesteal + 20% vel. combate ao grupo por 5.0s. | aoe_self | 0 | 0 | lifesteal_party_aoe / lifesteal | `pvfx:shadow/blood-nova` | NAO |

### saskia

| hero_class | slot | code | name | description | target_mode | range | aoe_radius | effect_type / status | animation_id atual | USA_SPRITE_GEMINI_CUSTOM? |
|---|---|---|---|---|---|---|---|---|---|---|
| saskia | 1 | saskia_1 | Corte Dracônico | Golpe frontal pesado de espada (dano físico alto). Recarga dobrada. | single | 80 | 0 | damage | `pvfx:melee/dagger-slash` | NAO |
| saskia | 2 | saskia_2 | Sopro Flamejante | Cone de fogo causando dano e Queimadura. | cone | 155 | 120 | damage / burn / burn | `pvfx:fire/fire-breath` | NAO |
| saskia | 3 | saskia_3 | Investida da Serpe | Dash linear com dano físico e Empurrão. | line | 185 | 120 | damage / knockback / knockback | `pvfx:fire/fire-dash` | NAO |
| saskia | 4 | saskia_4 | Golpe de Cauda | Área circular ao redor causando dano e Queda/Atordoamento. | aoe_self | 145 | 120 | damage / stun / stun | `pvfx:impacts/ground-slam` | NAO |
| saskia | 5 | saskia_5 | Escamas Ancestrais | Buff temporário de DEF física e resistência elemental. | self | 0 | 120 | damage / iron_skin / iron_skin | `pvfx:holy/shield-bubble` | NAO |
| saskia | 6 | saskia_6 | Rugido da Dragonesa | Rugido em área reduzindo ATK dos inimigos próximos. | aoe_self | 175 | 120 | damage / atk_down / atk_down | `pvfx:telegraphs/boss-roar-wave` | NAO |
| saskia | 7 | saskia_7 | Chuva de Brasas | Sequência de projéteis flamejantes em área. | area_target | 220 | 120 | damage / burn / burn | `pvfx:fire/meteor-strike` | NAO |
| saskia | 8 | saskia_8 | Fúria de Saesenthessis | Explosão devastadora em área (dano físico + elemental). | aoe_self | 210 | 120 | damage / burn / burn | `pvfx:explosions/holy-explosion` | NAO |

### shani

| hero_class | slot | code | name | description | target_mode | range | aoe_radius | effect_type / status | animation_id atual | USA_SPRITE_GEMINI_CUSTOM? |
|---|---|---|---|---|---|---|---|---|---|---|
| shani | 1 | shani_1 | Incisão Venenosa | Incisão cirúrgica precisa que aplica sangramento por 2.5s. | single | 80 | 0 | poison / poison | `pvfx:melee/dagger-slash` | NAO |
| shani | 2 | shani_2 | Curativo de Campo | Cura imediata no alvo/aliado e remove sangramento e veneno. | nearest | 220 | 0 | cleanse_and_heal / cleanse | `pvfx:holy/holy-heal` | NAO |
| shani | 3 | shani_3 | Golpe Arterial | Golpe arterial single target (85px) que aplica sangramento e veneno (dano x1.35 se já envenenado). | nearest | 85 | 0 | bleed / bleed | `pvfx:impacts/blood-splat` | NAO |
| shani | 4 | shani_4 | Tenda de Socorros | Salta para trás (140px), limpa slow/root e ganha +30% velocidade por 2.5s. | aoe_self | 0 | 0 | heal_over_time / regen | `pvfx:nature/bloom-heal` | NAO |
| shani | 5 | shani_5 | Lâmina Tóxica | Corte cirúrgico single target (90px) que aplica veneno e anti-cura por 6.0s. | nearest | 90 | 0 | poison_and_antiheal / poison | `pvfx:melee/dagger-slash` | NAO |
| shani | 6 | shani_6 | Sutura de Emergência | Sutura de Emergência: cura pesada que dobra de potência se o alvo estiver abaixo de 40% de HP. | nearest | 220 | 0 | heal | `pvfx:ui/heal-plus` | NAO |
| shani | 7 | shani_7 | Execução Cirúrgica | Golpe letal single target (90px) que consome veneno do alvo para causar dano bônus x1.5. | nearest | 90 | 0 | damage | `pvfx:impacts/crit-hit` | NAO |
| shani | 8 | shani_8 | Milagre de Brenna | Ultimate em aura de 180px: cura massiva, purifica, imune a CC e -25% dano recebido por 4.0s. | aoe_self | 0 | 0 | mass_heal_immunity / cc_immune | `pvfx:holy/sanctuary` | NAO |

### syanna

| hero_class | slot | code | name | description | target_mode | range | aoe_radius | effect_type / status | animation_id atual | USA_SPRITE_GEMINI_CUSTOM? |
|---|---|---|---|---|---|---|---|---|---|---|
| syanna | 1 | syanna_1 | Punhal de Beauclair | Golpe ágil de punhal que aplica sangramento por 2.5s. | single | 65 | 0 | bleed / bleed | `pvfx:melee/dagger-slash` | NAO |
| syanna | 2 | syanna_2 | Lâmina Envenenada | Lâmina híbrida que aplica veneno e reduz a defesa do alvo (def_down) por 4.0s. | nearest | 65 | 0 | poison / poison | `pvfx:status/poisoned` | NAO |
| syanna | 3 | syanna_3 | Virote Oculto | Disparo oculto (200px) híbrido que imobiliza (root) e cega (blind) o alvo. | nearest | 200 | 0 | root / root | `pvfx:projectiles/poison-dart` | NAO |
| syanna | 4 | syanna_4 | Névoa das Mil Fábulas | Entra em furtividade por 2.5s com +30% velocidade de movimento. | self | 0 | 0 | stealth / stealth | `pvfx:smoke/smoke-bomb` | NAO |
| syanna | 5 | syanna_5 | Chuva de Adagas | Chuva de adagas híbrida ao redor (105px) aplicando anti-cura e maldição (curse). | aoe_self | 0 | 0 | poison_and_antiheal / bleed | `pvfx:melee/rapier-flurry` | NAO |
| syanna | 6 | syanna_6 | Fita Encantada | Purifica debuffs, cria escudo protetor e concede +35% esquiva por 3.5s. | self | 0 | 0 | cleanse_and_shield / mp_regen / mp_regen | `pvfx:holy/purify` | NAO |
| syanna | 7 | syanna_7 | Golpe Traiçoeiro | Avanço híbrido de 150px com crítico garantido e silenciamento (silence) por 2.5s. | line | 150 | 0 | dash_crit_ready / crit_dmg_up / crit_dmg_up | `pvfx:shadow/shadow-step` | NAO |
| syanna | 8 | syanna_8 | Vingança do Sol Negro | Ultimate híbrida em área (125px): +15% dano por debuff no alvo e aplica vulnerabilidade + veneno. | area_target | 200 | 0 | crit_bonus_poisoned / poison | `pvfx:explosions/toxic-explosion` | NAO |

### triss

| hero_class | slot | code | name | description | target_mode | range | aoe_radius | effect_type / status | animation_id atual | USA_SPRITE_GEMINI_CUSTOM? |
|---|---|---|---|---|---|---|---|---|---|---|
| triss | 1 | triss_1 | Centelha Ígnea | Projétil de fogo de longo alcance (240px). | single | 240 | 0 | damage | `pvfx:projectiles/fireball-flight` | NAO |
| triss | 2 | triss_2 | Labareda de Teméria | Chama intensa a 240px que aplica queimadura por 3.5s. | nearest | 240 | 0 | burn / burn | `pvfx:fire/fireball-impact` | NAO |
| triss | 3 | triss_3 | Onda Incendiária | Onda de fogo em linha reta (150px) que empurra e aplica 30% slow por 2.0s. | line | 150 | 0 | knockback / knockback | `pvfx:fire/fire-breath` | NAO |
| triss | 4 | triss_4 | Escudo de Brasas | Escudo flamejante por 4.5s que queima atacantes (a.mat * 0.4). | self | 0 | 0 | shield / shield | `pvfx:fire/flame-ring` | NAO |
| triss | 5 | triss_5 | Explosão de Sodden | Detonação flamejante (110px) que atordoa inimigos por 1.0s. | area_target | 220 | 0 | stun / stun | `pvfx:explosions/fire-nova` | NAO |
| triss | 6 | triss_6 | Cauterização Arcana | Purifica debuffs, cura o alvo e aplica um escudo de brasas leve por 4.5s. | nearest | 200 | 0 | cleanse_and_heal / cleanse / regen | `pvfx:holy/holy-heal` | NAO |
| triss | 7 | triss_7 | Passo de Cinzas | Teleporte ígneo (160px, raio 95px); reduz em 50% o CD do Escudo se atingir 2+ alvos ou Boss. | line | 160 | 0 | blink | `pvfx:fire/fire-dash` | NAO |
| triss | 8 | triss_8 | Granizo de Merigold | Ultimate em área (240px, raio 135px): chuva devastadora com burn 4.0s e 45% slow 3.0s. | area_target | 240 | 0 | burn / burn | `pvfx:fire/meteor-strike` | NAO |

### vivienne

| hero_class | slot | code | name | description | target_mode | range | aoe_radius | effect_type / status | animation_id atual | USA_SPRITE_GEMINI_CUSTOM? |
|---|---|---|---|---|---|---|---|---|---|---|
| vivienne | 1 | vivienne_1 | Lâmina de Brisa | Projétil de vento em meia-lua em linha reta (dano mágico). | single | 230 | 0 | damage | `pvfx:wind/wind-blade` | NAO |
| vivienne | 2 | vivienne_2 | Rajada de Toussaint | Explosão de vento em cone frontal com dano e Empurrão. | cone | 175 | 120 | damage / knockback / knockback | `pvfx:wind/wind-gust` | NAO |
| vivienne | 3 | vivienne_3 | Dança dos Ventos | Dash rápido atravessando inimigos deixando rajada de dano. | line | 200 | 120 | damage / slow / slow | `pvfx:movement/air-dash-burst` | NAO |
| vivienne | 4 | vivienne_4 | Encanto da Dama | Charme/desorientação em comuns; reduz ATK e MDEF em bosses. | single | 220 | 120 | damage / charm / charm | `pvfx:status/charm-hearts` | NAO |
| vivienne | 5 | vivienne_5 | Maldição do Oriol | Marca o alvo causando dano mágico contínuo e Lentidão. | single | 230 | 120 | damage / slow / slow | `pvfx:holy/holy-cast` | NAO |
| vivienne | 6 | vivienne_6 | Plumas Cortantes | Dispara sequência rápida de penas mágicas douradas. | projectile | 240 | 120 | damage / bleed / bleed | `pvfx:wind/wind-slash-wave` | NAO |
| vivienne | 7 | vivienne_7 | Véu da Brisa | Barreira giratória de vento que reduz dano e desvia projéteis. | self | 0 | 120 | damage / shield / shield | `pvfx:holy/shield-bubble` | NAO |
| vivienne | 8 | vivienne_8 | Tempestade Dourada | Grande tornado dourado causando dano mágico contínuo em área. | area_target | 240 | 120 | damage / slow / slow | `pvfx:wind/tornado` | NAO |

### vlodimir

| hero_class | slot | code | name | description | target_mode | range | aoe_radius | effect_type / status | animation_id atual | USA_SPRITE_GEMINI_CUSTOM? |
|---|---|---|---|---|---|---|---|---|---|---|
| vlodimir | 1 | vlodimir_1 | Estocada Espectral | Golpe híbrido físico e espectral. | single | 65 | 0 | damage | `pvfx:melee/spear-thrust` | NAO |
| vlodimir | 2 | vlodimir_2 | Atravessar Corpos | Avanço fantasmagórico (150px) que aplica 30% de lentidão por 2.5s. | line | 150 | 0 | dash | `pvfx:shadow/shadow-step` | NAO |
| vlodimir | 3 | vlodimir_3 | Galanteio Provocador | Aura de 140px que provoca monstros por 2.5s e reduz a defesa em 20%. | aoe_self | 0 | 0 | taunt / taunt | `pvfx:shadow/hex-sigil` | NAO |
| vlodimir | 4 | vlodimir_4 | Forma Espectral | Concede invisibilidade (5s), intangibilidade física (3s) e regeneração de energia. | self | 0 | 0 | spectral_form / invisibility / mp_regen | `pvfx:shadow/ghost-wisp` | NAO |
| vlodimir | 5 | vlodimir_5 | Dança das Bodas | 3 golpes giratórios híbridos ao redor (110px). | aoe_self | 0 | 0 | multi_hit | `pvfx:melee/spin-slash` | NAO |
| vlodimir | 6 | vlodimir_6 | Lâmina Fantasma | Golpe espectral ofensivo single target (110px) que atravessa 50% da defesa inimiga. | nearest | 110 | 0 | damage / vlodimir_cdr | `pvfx:melee/rapier-flurry` | NAO |
| vlodimir | 7 | vlodimir_7 | Sopro do Além | Sopro gélido (95px) que reduz ATK/MAT em 25% por 4.0s e drena 20% energia em PvP. | area_target | 180 | 0 | weaken / weakness | `pvfx:ice/frost-breath` | NAO |
| vlodimir | 8 | vlodimir_8 | Assombração dos Von Everec | Ultimate em aura de 150px: alto dano híbrido, terror 2.0s e +35% esquiva por 5.0s. | aoe_self | 0 | 0 | fear / fear | `pvfx:shadow/soul-harvest` | NAO |

### yennefer

| hero_class | slot | code | name | description | target_mode | range | aoe_radius | effect_type / status | animation_id atual | USA_SPRITE_GEMINI_CUSTOM? |
|---|---|---|---|---|---|---|---|---|---|---|
| yennefer | 1 | yennefer_1 | Raio de Obsidiana | Raio preciso de longo alcance (240px). | single | 240 | 0 | damage | `pvfx:projectiles/lightning-bolt-flight` | NAO |
| yennefer | 2 | yennefer_2 | Corvo de Obsidiana | Corvo sombrio a 240px que cega o alvo por 1.5s. | nearest | 240 | 0 | blind / blind | `pvfx:custom/obsidian-raven` | SIM |
| yennefer | 3 | yennefer_3 | Maldição de Vengerberg | Reduz MDEF em 25% e resistência elemental em 20% por 5.0s. | nearest | 200 | 0 | dispel / dispel | `pvfx:arcane/dispel` | NAO |
| yennefer | 4 | yennefer_4 | Portal de Aretuza | Teleporte por portal até 160px causando dano arcano em raio de 90px. | line | 160 | 0 | blink | `pvfx:arcane/portal-summon` | NAO |
| yennefer | 5 | yennefer_5 | Onda Telecinética | Onda ao redor (115px) que empurra inimigos e aplica 35% slow por 2.5s. | aoe_self | 0 | 0 | knockback / knockback | `pvfx:impacts/shockwave-ring` | NAO |
| yennefer | 6 | yennefer_6 | Explosão do Caos | Explosão de caos e necromancia em área (220px) com alto dano mágico que ignora 25% da MDEF. | area_target | 220 | 0 | damage / crit_dmg_up | `pvfx:shadow/void-implosion` | NAO |
| yennefer | 7 | yennefer_7 | Rito Necromântico | Drena vida (cura 50% do dano; 100% se HP < 45% ou alvo com debuff). | nearest | 200 | 0 | drain | `pvfx:shadow/soul-drain` | NAO |
| yennefer | 8 | yennefer_8 | Fúria da Estrela de Obsidiana | Ultimate de longo alcance (240px, raio 135px): dano massivo, stun 2.0s e zera CD do Portal de Aretuza. | area_target | 240 | 0 | stun / stun | `pvfx:lightning/lightning-strike` | NAO |

### zoltan

| hero_class | slot | code | name | description | target_mode | range | aoe_radius | effect_type / status | animation_id atual | USA_SPRITE_GEMINI_CUSTOM? |
|---|---|---|---|---|---|---|---|---|---|---|
| zoltan | 1 | zoltan_1 | Machadada de Mahakam | Golpe pesado de machado anão. | single | 65 | 0 | damage | `pvfx:melee/axe-smear` | NAO |
| zoltan | 2 | zoltan_2 | Quebra-Escudos | Destrói escudos ativos e reduz a defesa do alvo em 25% por 4.5s. | nearest | 65 | 0 | armor_shred / def_down | `pvfx:ui/guard-break` | NAO |
| zoltan | 3 | zoltan_3 | Brado de Mahakam | Aura de 140px que provoca monstros por 3.0s e aplica 30% slow por 2.5s. | aoe_self | 0 | 0 | taunt / taunt | `pvfx:telegraphs/boss-roar-wave` | NAO |
| zoltan | 4 | zoltan_4 | Investida Anã | Avanço robusto (150px) que atordoa inimigos no caminho por 1.5s. | line | 150 | 0 | dash_stun / stun | `pvfx:movement/air-dash-burst` | NAO |
| zoltan | 5 | zoltan_5 | Giro da Sihil | Giro cortante ao redor (105px) que aplica sangramento por 3.5s. | aoe_self | 0 | 0 | bleed / bleed | `pvfx:melee/spin-slash` | NAO |
| zoltan | 6 | zoltan_6 | Juramento de Mahakam | Juramento de Mahakam: cura, imunidade a CC e +15% dano em Frenesi após Quebra-Escudos ou Brado. | self | 0 | 0 | heal_and_cc_immune / dwarf_frenzy / dwarf_frenzy | `pvfx:status/berserk` | NAO |
| zoltan | 7 | zoltan_7 | Arremesso de Machadinha | Arremesso a 200px com 40% slow (3.0s); +root 1.5s e +35% dano em PvP ou alvos mais rápidos. | nearest | 200 | 0 | slow / slow | `pvfx:custom/throwing-axe` | SIM |
| zoltan | 8 | zoltan_8 | Linha de Frente da Companhia Livre | Ultimate em aura de 160px: dano + empurrão e concede escudo + 30% res. fis/elem aos aliados por 5.0s. | aoe_self | 0 | 0 | knockback_and_party_def / knockback | `pvfx:impacts/ground-slam` | NAO |

## Seção B — Monstros e Bosses com Skills (814 entradas)

| monster_code | monster_name | is_boss | skill_id / nome | tipo | alcance / raio | vfx_key / animation_id atual | onde está definido |
|---|---|---|---|---|---|---|---|
| grifo | Grifo | SIM | skill1: Golpe Físico Perfurante | melee/skill | 64 | `anim_SlashSpecial1` | DB (`monsters.skills`) |
| damadapeste | Dama da Peste | SIM | skill1: Maldição Pestilenta | melee/skill | 85 | `anim_Curse` | DB (`monsters.skills`) |
| damadapeste | Dama da Peste | SIM | skill2: Nuvem de Veneno | melee/skill | 130 | `anim_StatePoison` | DB (`monsters.skills`) |
| damadapeste | Dama da Peste | SIM | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| damadapeste | Dama da Peste | SIM | explode (onTimer) | AoE | 130 | `-` | DB (`monsters.special_behaviors`) |
| damadapeste | Dama da Peste | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| jenny_dos_bosques | Jenny dos Bosques | SIM | skill1: Lamento Paralisante | melee/skill | 90 | `anim_Magic2` | DB (`monsters.skills`) |
| jenny_dos_bosques | Jenny dos Bosques | SIM | skill2: Duplicação Espectral | melee/skill | 120 | `anim_Mist` | DB (`monsters.skills`) |
| jenny_dos_bosques | Jenny dos Bosques | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| jenny_dos_bosques | Jenny dos Bosques | SIM | clone (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| jenny_dos_bosques | Jenny dos Bosques | SIM | shout (onHpBelow) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| jenny_dos_bosques | Jenny dos Bosques | SIM | invisibility (onHpBelow) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| jenny_dos_bosques | Jenny dos Bosques | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| cocatriz | Cocatriz | SIM | skill1: Investida Perfurante | melee/skill | 75 | `anim_SlashSpecial2` | DB (`monsters.skills`) |
| cocatriz | Cocatriz | SIM | skill2: Golpe de Asa e Cauda | melee/skill | 110 | `anim_Wind4` | DB (`monsters.skills`) |
| cocatriz | Cocatriz | SIM | knockback (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| cocatriz | Cocatriz | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| cocatriz | Cocatriz | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| bruxasepulcral | Bruxa Sepulcral | SIM | skill1: Golpe Duplo | melee/skill | 64 | `anim_ClawSpecial2` | DB (`monsters.skills`) |
| bruxasepulcral | Bruxa Sepulcral | SIM | skill2: Língua Venenosa | melee/skill | 95 | `anim_StatePoison` | DB (`monsters.skills`) |
| bruxasepulcral | Bruxa Sepulcral | SIM | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| bruxasepulcral | Bruxa Sepulcral | SIM | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| aracnaquintinosa | Aracna Quitinosa | SIM | skill1: Teia Paralisante | melee/skill | 210 | `anim_StateParalys` | DB (`monsters.skills`) |
| aracnaquintinosa | Aracna Quitinosa | SIM | skill2: Golpe Oportunista | melee/skill | 64 | `anim_HitSpecial1` | DB (`monsters.skills`) |
| aracnaquintinosa | Aracna Quitinosa | SIM | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| arachna | Aracna Venenosa | SIM | skill1: Jato de Ácido | melee/skill | 220 | `anim_Water4` | DB (`monsters.skills`) |
| arachna | Aracna Venenosa | SIM | skill2: Névoa Tóxica | melee/skill | 120 | `anim_StatePoison` | DB (`monsters.skills`) |
| arachna | Aracna Venenosa | SIM | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| arachna | Aracna Venenosa | SIM | explode (onTimer) | AoE | 120 | `-` | DB (`monsters.special_behaviors`) |
| ekkimu | Ekkimu | SIM | skill1: Garra Sangrenta | melee/skill | 60 | `anim_ClawSpecial1` | DB (`monsters.skills`) |
| ekkimu | Ekkimu | SIM | skill2: Investida Sônica | melee/skill | 110 | `anim_SlashSpecial2` | DB (`monsters.skills`) |
| ekkimu | Ekkimu | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| ekkimu | Ekkimu | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| harrisi | Harrisi | SIM | skill1: Teia & Jato Ácido | melee/skill | 220 | `anim_StateParalys` | DB (`monsters.skills`) |
| harrisi | Harrisi | SIM | skill2: Combustão Venenosa | melee/skill | 150 | `anim_Explosion1` | DB (`monsters.skills`) |
| harrisi | Harrisi | SIM | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| harrisi | Harrisi | SIM | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| harrisi | Harrisi | SIM | shout (onHpBelow) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| harrisi | Harrisi | SIM | explode (onHpBelow) | AoE | 150 | `-` | DB (`monsters.special_behaviors`) |
| dlc_sussurrador | Sussurrador | SIM | skill1: Sufocamento de Esporos | melee/skill | 170 | `pvfx:status/poison-cloud` | DB (`monsters.skills`) |
| dlc_sussurrador | Sussurrador | SIM | skill2: Onda Micótica | melee/skill | 200 | `pvfx:ground/fungal-bloom` | DB (`monsters.skills`) |
| dlc_sussurrador | Sussurrador | SIM | applyEffectArea (onAggro) | AoE | 130 | `-` | DB (`monsters.special_behaviors`) |
| dlc_sussurrador | Sussurrador | SIM | applyEffectArea (onAggro) | AoE | 130 | `-` | DB (`monsters.special_behaviors`) |
| dlc_sussurrador | Sussurrador | SIM | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dlc_sussurrador | Sussurrador | SIM | applyEffectArea (onTimer) | AoE | 175 | `-` | DB (`monsters.special_behaviors`) |
| dlc_sussurrador | Sussurrador | SIM | applyEffectArea (onTimer) | AoE | 175 | `-` | DB (`monsters.special_behaviors`) |
| dlc_boss_lugubre | Lúgubre | SIM | skill1: Arremesso da Cabeça | melee/skill | 230 | `pvfx:proj/boomerang-head` | DB (`monsters.skills`) |
| dlc_boss_lugubre | Lúgubre | SIM | skill2: Sentença do Machado | melee/skill | 170 | `pvfx:ground/dark-pool` | DB (`monsters.skills`) |
| dlc_boss_lugubre | Lúgubre | SIM | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dlc_boss_lugubre | Lúgubre | SIM | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dlc_boss_lugubre | Lúgubre | SIM | applyEffectArea (onTimer) | AoE | 165 | `-` | DB (`monsters.special_behaviors`) |
| dlc_boss_lugubre | Lúgubre | SIM | applyEffectArea (onTimer) | AoE | 165 | `-` | DB (`monsters.special_behaviors`) |
| dlc_denvis | Denvis | SIM | skill1: Investida Carmesim | melee/skill | 210 | `pvfx:shadow/blood-slash` | DB (`monsters.skills`) |
| dlc_denvis | Denvis | SIM | skill2: Coro Espectral | melee/skill | 195 | `pvfx:shadow/shadow-bolt` | DB (`monsters.skills`) |
| dlc_denvis | Denvis | SIM | summon (onTimer) | summon | - | `-` | DB (`monsters.special_behaviors`) |
| dlc_denvis | Denvis | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dlc_denvis | Denvis | SIM | lifesteal_rng (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dlc_denvis | Denvis | SIM | applyEffectArea (onTimer) | AoE | 180 | `-` | DB (`monsters.special_behaviors`) |
| dlc_escuridao_templo | Escuridão do Templo | SIM | skill1: Manto Devorador | melee/skill | 230 | `pvfx:shadow/shadow-bolt` | DB (`monsters.skills`) |
| dlc_escuridao_templo | Escuridão do Templo | SIM | skill2: Garras do Vazio | melee/skill | 210 | `pvfx:ground/dark-pool` | DB (`monsters.skills`) |
| dlc_escuridao_templo | Escuridão do Templo | SIM | applyEffectArea (onTimer) | AoE | 210 | `-` | DB (`monsters.special_behaviors`) |
| dlc_escuridao_templo | Escuridão do Templo | SIM | applyEffectArea (onTimer) | AoE | 210 | `-` | DB (`monsters.special_behaviors`) |
| dlc_escuridao_templo | Escuridão do Templo | SIM | applyEffectArea (onTimer) | AoE | 190 | `-` | DB (`monsters.special_behaviors`) |
| dlc_escuridao_templo | Escuridão do Templo | SIM | drain_energy (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dlc_matinta_pereira | Matinta Pereira | SIM | skill1: Assobio do Transe | melee/skill | 200 | `pvfx:telegraphs/boss-roar-wave` | DB (`monsters.skills`) |
| dlc_matinta_pereira | Matinta Pereira | SIM | skill2: Agonia Psíquica | melee/skill | 230 | `pvfx:shadow/shadow-bolt` | DB (`monsters.skills`) |
| dlc_matinta_pereira | Matinta Pereira | SIM | applyEffectArea (onTimer) | AoE | 190 | `-` | DB (`monsters.special_behaviors`) |
| dlc_matinta_pereira | Matinta Pereira | SIM | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dlc_mabel | Feiticeira Mabel | SIM | skill1: Selo do Silêncio | melee/skill | 210 | `pvfx:arcane/rune-trap` | DB (`monsters.skills`) |
| dlc_mabel | Feiticeira Mabel | SIM | skill2: Correntes de Paralisia | melee/skill | 230 | `pvfx:lightning/arc-discharge` | DB (`monsters.skills`) |
| dlc_mabel | Feiticeira Mabel | SIM | damage_shield (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dlc_mabel | Feiticeira Mabel | SIM | applyEffectArea (onTimer) | AoE | 175 | `-` | DB (`monsters.special_behaviors`) |
| dlc_mabel | Feiticeira Mabel | SIM | applyEffectArea (onTimer) | AoE | 175 | `-` | DB (`monsters.special_behaviors`) |
| dlc_mabel | Feiticeira Mabel | SIM | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dlc_rainha_branca | Rainha Branca | SIM | skill1: Fios de Osso e Sangue | melee/skill | 220 | `pvfx:arcane/rune-trap` | DB (`monsters.skills`) |
| dlc_rainha_branca | Rainha Branca | SIM | skill2: Grito da Soberana | melee/skill | 210 | `pvfx:telegraphs/boss-roar-wave` | DB (`monsters.skills`) |
| dlc_rainha_branca | Rainha Branca | SIM | royal_decree (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dlc_rainha_branca | Rainha Branca | SIM | applyEffectArea (onTimer) | AoE | 195 | `-` | DB (`monsters.special_behaviors`) |
| dlc_rainha_branca | Rainha Branca | SIM | applyEffectArea (onTimer) | AoE | 195 | `-` | DB (`monsters.special_behaviors`) |
| dlc_rainha_branca | Rainha Branca | SIM | applyEffectArea (onTimer) | AoE | 200 | `-` | DB (`monsters.special_behaviors`) |
| liche | Liche | SIM | skill1: Raízes Emergentes | anim_Darkness5 | 180 | `anim_Darkness5` | DB (`monsters.skills`) |
| liche | Liche | SIM | skill2: Sombra da Floresta Antiga | anim_StateChaos | 200 | `anim_StateChaos` | DB (`monsters.skills`) |
| liche | Liche | SIM | increase_cooldown (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| liche | Liche | SIM | explode (onTimer) | AoE | 180 | `-` | DB (`monsters.special_behaviors`) |
| liche | Liche | SIM | shout (onHpBelow) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| liche | Liche | SIM | summon (onHpBelow) | summon | - | `-` | DB (`monsters.special_behaviors`) |
| liche | Liche | SIM | teleport (onHpBelow) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| liche | Liche | SIM | shout (onHpBelow) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| liche | Liche | SIM | intangible (onHpBelow) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| liche | Liche | SIM | teleport (onHpBelow) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| liche | Liche | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| liche | Liche | SIM | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dlc_prestcha | Prestcha | SIM | skill1: Lâmina do Inverno | melee/skill | 165 | `pvfx:ice/ice-shatter` | DB (`monsters.skills`) |
| dlc_prestcha | Prestcha | SIM | skill2: Fúria das Estações | melee/skill | 210 | `pvfx:ground/ice-patch` | DB (`monsters.skills`) |
| dlc_prestcha | Prestcha | SIM | submerge (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dlc_prestcha | Prestcha | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dlc_prestcha | Prestcha | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dlc_prestcha | Prestcha | SIM | knockback (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dlc_prestcha | Prestcha | SIM | applyEffectArea (onTimer) | AoE | 190 | `-` | DB (`monsters.special_behaviors`) |
| dlc_shaw_okami | Shaw Okami | SIM | skill1: Convergência Arcana | melee/skill | 210 | `pvfx:fire/fire-dash` | DB (`monsters.skills`) |
| dlc_shaw_okami | Shaw Okami | SIM | skill2: Cataclisma dos 4 Ventos | melee/skill | 240 | `pvfx:lightning/arc-discharge` | DB (`monsters.skills`) |
| dlc_shaw_okami | Shaw Okami | SIM | stack_atk (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dlc_shaw_okami | Shaw Okami | SIM | applyEffectArea (onTimer) | AoE | 190 | `-` | DB (`monsters.special_behaviors`) |
| dlc_shaw_okami | Shaw Okami | SIM | applyEffectArea (onTimer) | AoE | 210 | `-` | DB (`monsters.special_behaviors`) |
| dlc_helel | Helel | SIM | skill1: Sifão Glacial | melee/skill | 195 | `pvfx:ice/ice-shatter` | DB (`monsters.skills`) |
| dlc_helel | Helel | SIM | skill2: Lança Necrogélida | melee/skill | 230 | `pvfx:ground/dark-pool` | DB (`monsters.skills`) |
| dlc_helel | Helel | SIM | force_hero_switch (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dlc_helel | Helel | SIM | drain_energy (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dlc_helel | Helel | SIM | applyEffectArea (onTimer) | AoE | 175 | `-` | DB (`monsters.special_behaviors`) |
| dlc_helel | Helel | SIM | applyEffectArea (onTimer) | AoE | 200 | `-` | DB (`monsters.special_behaviors`) |
| dlc_thalorien | Thalorien | SIM | skill1: Golpe de Escudo | melee/skill | 140 | `pvfx:melee/shield-bash` | DB (`monsters.skills`) |
| dlc_thalorien | Thalorien | SIM | skill2: Estocada Disciplinada | melee/skill | 175 | `pvfx:melee/quickdraw-slash` | DB (`monsters.skills`) |
| dlc_thalorien | Thalorien | SIM | damage_shield (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dlc_thalorien | Thalorien | SIM | knockback (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dlc_thalorien | Thalorien | SIM | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dlc_thalorien | Thalorien | SIM | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dlc_thalorien | Thalorien | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dlc_etereo_darko | Etéreo do Darko | SIM | skill1: Espelho das Trevas | melee/skill | 185 | `pvfx:shadow/blood-slash` | DB (`monsters.skills`) |
| dlc_etereo_darko | Etéreo do Darko | SIM | skill2: Eco Sombrio | melee/skill | 210 | `pvfx:arcane/rune-trap` | DB (`monsters.skills`) |
| dlc_etereo_darko | Etéreo do Darko | SIM | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dlc_etereo_darko | Etéreo do Darko | SIM | applyEffectArea (onTimer) | AoE | 170 | `-` | DB (`monsters.special_behaviors`) |
| dlc_boss_nargor | Nargor | SIM | skill1: Tríade do Colosso | melee/skill | 170 | `pvfx:impacts/ground-slam` | DB (`monsters.skills`) |
| dlc_boss_nargor | Nargor | SIM | skill2: Investida de Rompimento | melee/skill | 230 | `pvfx:melee/quickdraw-slash` | DB (`monsters.skills`) |
| dlc_boss_nargor | Nargor | SIM | stack_atk (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dlc_boss_nargor | Nargor | SIM | applyEffectArea (onTimer) | AoE | 165 | `-` | DB (`monsters.special_behaviors`) |
| dlc_boss_nargor | Nargor | SIM | applyEffectArea (onTimer) | AoE | 165 | `-` | DB (`monsters.special_behaviors`) |
| dlc_boss_nargor | Nargor | SIM | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dlc_boss_darko | Darko | SIM | skill1: Julgamento da Névoa | melee/skill | 230 | `pvfx:shadow/blood-slash` | DB (`monsters.skills`) |
| dlc_boss_darko | Darko | SIM | skill2: Prisão Umbral | melee/skill | 210 | `pvfx:arcane/rune-trap` | DB (`monsters.skills`) |
| dlc_boss_darko | Darko | SIM | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dlc_boss_darko | Darko | SIM | applyEffectArea (onTimer) | AoE | 180 | `-` | DB (`monsters.special_behaviors`) |
| dlc_schatten | Schatten | SIM | skill1: Lâmina da Penumbra | melee/skill | 140 | `pvfx:shadow/blood-slash` | DB (`monsters.skills`) |
| dlc_schatten | Schatten | SIM | skill2: Véu Cegante | melee/skill | 200 | `pvfx:arcane/blink-dash` | DB (`monsters.skills`) |
| dlc_schatten | Schatten | SIM | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dlc_schatten | Schatten | SIM | applyEffectArea (onTimer) | AoE | 170 | `-` | DB (`monsters.special_behaviors`) |
| dlc_nightfall | Nightfall | SIM | skill1: Eclipse Carmesim | melee/skill | 230 | `pvfx:shadow/blood-slash` | DB (`monsters.skills`) |
| dlc_nightfall | Nightfall | SIM | skill2: Mortalha da Noite | melee/skill | 220 | `pvfx:status/poison-cloud` | DB (`monsters.skills`) |
| dlc_nightfall | Nightfall | SIM | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dlc_nightfall | Nightfall | SIM | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dlc_nightfall | Nightfall | SIM | applyEffectArea (onTimer) | AoE | 190 | `-` | DB (`monsters.special_behaviors`) |
| dlc_venfayla | Venfayla | SIM | skill1: Chuva Desintegradora | melee/skill | 190 | `pvfx:proj/acid-spray` | DB (`monsters.skills`) |
| dlc_venfayla | Venfayla | SIM | skill2: Raízes Peçonhentas | melee/skill | 200 | `pvfx:ground/acid-puddle` | DB (`monsters.skills`) |
| dlc_venfayla | Venfayla | SIM | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dlc_venfayla | Venfayla | SIM | applyEffectArea (onTimer) | AoE | 175 | `-` | DB (`monsters.special_behaviors`) |
| fiend | Demônio | SIM | skill1: Hipnose Mágica | melee/skill | 200 | `anim_StateChaos` | DB (`monsters.skills`) |
| fiend | Demônio | SIM | skill2: Impacto Brutal | melee/skill | 75 | `anim_Earth5` | DB (`monsters.skills`) |
| fiend | Demônio | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| fiend | Demônio | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dlc_soldados_ordem | Soldado da Ordem | SIM | skill1: Estocada de Falange | melee/skill | 130 | `pvfx:melee/quickdraw-slash` | DB (`monsters.skills`) |
| dlc_soldados_ordem | Soldado da Ordem | SIM | skill2: Impacto de Escudo | melee/skill | 110 | `pvfx:melee/shield-bash` | DB (`monsters.skills`) |
| dlc_soldados_ordem | Soldado da Ordem | SIM | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dlc_soldados_ordem | Soldado da Ordem | SIM | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dlc_boss_verdum | Verdum | SIM | skill1: Pântano Tóxico | melee/skill | 220 | `pvfx:status/poison-cloud` | DB (`monsters.skills`) |
| dlc_boss_verdum | Verdum | SIM | skill2: Raízes Profanas | melee/skill | 200 | `pvfx:earth/stone-spikes` | DB (`monsters.skills`) |
| dlc_boss_verdum | Verdum | SIM | applyEffectArea (onTimer) | AoE | 185 | `-` | DB (`monsters.special_behaviors`) |
| dlc_boss_verdum | Verdum | SIM | applyEffectArea (onTimer) | AoE | 185 | `-` | DB (`monsters.special_behaviors`) |
| dlc_boss_verdum | Verdum | SIM | applyEffectArea (onTimer) | AoE | 185 | `-` | DB (`monsters.special_behaviors`) |
| dlc_boss_lysandro | Lysandro | SIM | skill1: Corte Incurável | melee/skill | 180 | `pvfx:shadow/blood-slash` | DB (`monsters.skills`) |
| dlc_boss_lysandro | Lysandro | SIM | skill2: Julgamento Primordial | melee/skill | 240 | `pvfx:holy/judgment-beam` | DB (`monsters.skills`) |
| dlc_boss_lysandro | Lysandro | SIM | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dlc_boss_lysandro | Lysandro | SIM | applyEffectArea (onTimer) | AoE | 200 | `-` | DB (`monsters.special_behaviors`) |
| armored_hound | Armored Hound | SIM | skill1: Investida Blindada | melee/skill | 115 | `anim_SlashSpecial2` | DB (`monsters.skills`) |
| armored_hound | Armored Hound | SIM | knockback (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| bloedzuiger | Bloedzuiger | SIM | skill1: Sangue Corrosivo | melee/skill | 90 | `anim_StatePoison` | DB (`monsters.skills`) |
| bloedzuiger | Bloedzuiger | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| nekker_warrior | Nekker Warrior | SIM | skill1: Grito de Guerra | melee/skill | 95 | `anim_ClawSpecial2` | DB (`monsters.skills`) |
| nekker_warrior | Nekker Warrior | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| fetulho | Fetulho | SIM | skill1: Maldição do Fetulho | melee/skill | 160 | `anim_StateDeath` | DB (`monsters.skills`) |
| fetulho | Fetulho | SIM | skill2: Invocação Abissal / Dreno Vital | melee/skill | 200 | `anim_Absorb` | DB (`monsters.skills`) |
| fetulho | Fetulho | SIM | necro_antiheal (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| fetulho | Fetulho | SIM | retreat_grids (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| fetulho | Fetulho | SIM | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| fetulho | Fetulho | SIM | summon (onTimer) | summon | - | `-` | DB (`monsters.special_behaviors`) |
| fetulho | Fetulho | SIM | lifesteal_rng (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| kayran | Kayran | SIM | skill1: Varredura de Tentáculos | melee/skill | 185 | `anim_Water3` | DB (`monsters.skills`) |
| kayran | Kayran | SIM | skill2: Prisão de Tentáculo | melee/skill | 165 | `anim_StatePoison` | DB (`monsters.skills`) |
| kayran | Kayran | SIM | skill3: Jato Tóxico / Esmagamento de Arena | melee/skill | 200 | `anim_Earth5` | DB (`monsters.skills`) |
| kayran | Kayran | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| kayran | Kayran | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| o_fantasma_apiario | O Fantasma Apiário | SIM | skill1: Caçada Fantasmagórica | melee/skill | 160 | `anim_Darkness4` | DB (`monsters.skills`) |
| o_fantasma_apiario | O Fantasma Apiário | SIM | skill2: Investida Gélida | melee/skill | 180 | `anim_Ice4` | DB (`monsters.skills`) |
| o_fantasma_apiario | O Fantasma Apiário | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| o_fantasma_apiario | O Fantasma Apiário | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| rainha_endriuga | Rainha Endriúga | SIM | skill1: Chamado da Colônia | melee/skill | 140 | `anim_StatePoison` | DB (`monsters.skills`) |
| rainha_endriuga | Rainha Endriúga | SIM | skill2: Nuvem Venenosa | melee/skill | 150 | `anim_StatePoison` | DB (`monsters.skills`) |
| rainha_endriuga | Rainha Endriúga | SIM | skill3: Ferroada Real | melee/skill | 85 | `anim_SlashSpecial2` | DB (`monsters.skills`) |
| rainha_endriuga | Rainha Endriúga | SIM | summon (onTimer) | summon | - | `anim_StatePoison` | DB (`monsters.special_behaviors`) |
| rainha_endriuga | Rainha Endriúga | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| rainha_endriuga | Rainha Endriúga | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| bullvore | Bullvore | SIM | skill1: Pisoteio Sísmico | melee/skill | 110 | `anim_Earth5` | DB (`monsters.skills`) |
| bullvore | Bullvore | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| tumulir | Tumulir | SIM | skill1: Investida Espectral | melee/skill | 135 | `anim_Darkness4` | DB (`monsters.skills`) |
| tumulir | Tumulir | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| tumulir | Tumulir | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| nithral | Nithral | SIM | skill1: Esmagamento da Caçada | melee/skill | 95 | `anim_SlashSpecial3` | DB (`monsters.skills`) |
| nithral | Nithral | SIM | skill2: Impacto Abissal | melee/skill | 135 | `anim_Earth5` | DB (`monsters.skills`) |
| nithral | Nithral | SIM | teleport_center (onHpBelow) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| nithral | Nithral | SIM | force_field (onHpBelow) | especial | - | `anim_30FPS_FA01_09_Barrier` | DB (`monsters.special_behaviors`) |
| nithral | Nithral | SIM | shout (onHpBelow) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| nithral | Nithral | SIM | teleport_center (onHpBelow) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| nithral | Nithral | SIM | force_field (onHpBelow) | especial | - | `anim_30FPS_FA01_09_Barrier` | DB (`monsters.special_behaviors`) |
| nithral | Nithral | SIM | shout (onHpBelow) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| nithral | Nithral | SIM | shout (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| nithral | Nithral | SIM | summon (onTimer) | summon | - | `anim_Darkness5` | DB (`monsters.special_behaviors`) |
| bruxa_lamuriosa | Bruxa Lamuriosa | SIM | skill1: Lamento Assombrado | melee/skill | 130 | `anim_StateDeath` | DB (`monsters.skills`) |
| bruxa_lamuriosa | Bruxa Lamuriosa | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| bruxa_lamuriosa | Bruxa Lamuriosa | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| striga | Estrige | SIM | skill1: Frenesi Noturno | melee/skill | 85 | `anim_ClawSpecial2` | DB (`monsters.skills`) |
| striga | Estrige | SIM | skill2: Salto Predatório | melee/skill | 190 | `anim_SlashSpecial3` | DB (`monsters.skills`) |
| striga | Estrige | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| striga | Estrige | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| ignis_fatuus | Ignis Fatuus | SIM | skill1: Desaparecimento & Clones | melee/skill | 140 | `anim_StateChaos` | DB (`monsters.skills`) |
| ignis_fatuus | Ignis Fatuus | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| lobisomem_ch2 | Lobisomem | SIM | skill1: Garras Licantropas | melee/skill | 70 | `anim_ClawSpecial2` | DB (`monsters.skills`) |
| lobisomem_ch2 | Lobisomem | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| zeugl | Zeugl | SIM | skill1: Tentáculos Esmagadores | melee/skill | 175 | `anim_Water3` | DB (`monsters.skills`) |
| zeugl | Zeugl | SIM | skill2: Emboscada do Esgoto | melee/skill | 185 | `anim_StatePoison` | DB (`monsters.skills`) |
| zeugl | Zeugl | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| zeugl | Zeugl | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| draugir | Draugir | SIM | skill1: Tempestade de Guerra | melee/skill | 180 | `anim_Fire4` | DB (`monsters.skills`) |
| draugir | Draugir | SIM | skill2: Comando Espectral | melee/skill | 150 | `anim_Darkness5` | DB (`monsters.skills`) |
| draugir | Draugir | SIM | skill3: Investida de Aço | melee/skill | 145 | `anim_SlashSpecial3` | DB (`monsters.skills`) |
| draugir | Draugir | SIM | summon (onTimer) | summon | - | `anim_Darkness5` | DB (`monsters.special_behaviors`) |
| draugir | Draugir | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| elemental_da_terra | Elemental da Terra | SIM | skill1: Terremoto | melee/skill | 125 | `anim_Earth5` | DB (`monsters.skills`) |
| elemental_da_terra | Elemental da Terra | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| elemental_da_terra | Elemental da Terra | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| katakan | Katakan | SIM | skill1: Invisibilidade Vampírica | melee/skill | 110 | `anim_Darkness4` | DB (`monsters.skills`) |
| katakan | Katakan | SIM | skill2: Ataque Surpresa | melee/skill | 150 | `anim_ClawSpecial2` | DB (`monsters.skills`) |
| katakan | Katakan | SIM | lifesteal_rng (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| katakan | Katakan | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| koshchey | Koshchey | SIM | skill1: Investida Monstruosa | melee/skill | 115 | `anim_SlashSpecial3` | DB (`monsters.skills`) |
| koshchey | Koshchey | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| sapo_principe | Sapo Príncipe | SIM | skill1: Salto Esmagador | melee/skill | 170 | `anim_Earth5` | DB (`monsters.skills`) |
| sapo_principe | Sapo Príncipe | SIM | skill2: Cuspe Venenoso | melee/skill | 210 | `anim_StatePoison` | DB (`monsters.skills`) |
| sapo_principe | Sapo Príncipe | SIM | skill3: Chicote de Língua | melee/skill | 200 | `anim_Hit2` | DB (`monsters.skills`) |
| sapo_principe | Sapo Príncipe | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| caseiro | Caseiro | SIM | skill1: Ceifa das Almas | melee/skill | 140 | `anim_Absorb` | DB (`monsters.skills`) |
| caseiro | Caseiro | SIM | skill2: Golpe do Jardineiro | melee/skill | 170 | `anim_Earth5` | DB (`monsters.skills`) |
| caseiro | Caseiro | SIM | skill3: Varredura da Pá | melee/skill | 150 | `anim_SlashSpecial3` | DB (`monsters.skills`) |
| caseiro | Caseiro | SIM | lifesteal_rng (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| caseiro | Caseiro | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| caseiro | Caseiro | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| caseiro | Caseiro | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| caseiro | Caseiro | SIM | knockback (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| frightener | Espanto | SIM | skill1: Rugido Aterrorizante | melee/skill | 170 | `anim_StateChaos` | DB (`monsters.skills`) |
| frightener | Espanto | SIM | skill2: Esmagamento Brutal | melee/skill | 120 | `anim_Earth5` | DB (`monsters.skills`) |
| frightener | Espanto | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| frightener | Espanto | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| frightener | Espanto | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| troll_de_pedra | Troll de Pedra | SIM | skill1: Arremesso de Pedregulho | melee/skill | 190 | `anim_Earth5` | DB (`monsters.skills`) |
| troll_de_pedra | Troll de Pedra | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| jackapace | Jackapace | SIM | skill1: Bola de Ferro | melee/skill | 165 | `anim_Earth5` | DB (`monsters.skills`) |
| jackapace | Jackapace | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| arquespora | Arquespora | SIM | skill1: Rajada de Esporos | melee/skill | 220 | `anim_StatePoison` | DB (`monsters.skills`) |
| arquespora | Arquespora | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| etereo | Etéreo | SIM | skill1: Pesadelo Manifestado | melee/skill | 180 | `anim_Darkness5` | DB (`monsters.skills`) |
| etereo | Etéreo | SIM | skill2: Teletransporte Sombrio | melee/skill | 210 | `anim_StateChaos` | DB (`monsters.skills`) |
| etereo | Etéreo | SIM | skill3: Explosão Etérea | melee/skill | 170 | `anim_StateDeath` | DB (`monsters.skills`) |
| etereo | Etéreo | SIM | summon (onTimer) | summon | - | `anim_Darkness5` | DB (`monsters.special_behaviors`) |
| etereo | Etéreo | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| etereo | Etéreo | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| volet_meir | Volet Meir | SIM | skill1: Influência Maligna | melee/skill | 220 | `anim_StateChaos` | DB (`monsters.skills`) |
| volet_meir | Volet Meir | SIM | skill2: Manifestação dos Pesadelos | melee/skill | 190 | `anim_Darkness5` | DB (`monsters.skills`) |
| volet_meir | Volet Meir | SIM | skill3: Grito da Mãe Imortal | melee/skill | 210 | `anim_StateDeath` | DB (`monsters.skills`) |
| volet_meir | Volet Meir | SIM | summon (onTimer) | summon | - | `anim_Darkness5` | DB (`monsters.special_behaviors`) |
| volet_meir | Volet Meir | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| volet_meir | Volet Meir | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| volet_meir | Volet Meir | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| volet_meir | Volet Meir | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| golyat | Golyat | SIM | skill1: Giro da Maça | melee/skill | 130 | `anim_SlashSpecial3` | DB (`monsters.skills`) |
| golyat | Golyat | SIM | skill2: Esmagamento Sísmico | melee/skill | 175 | `anim_Earth5` | DB (`monsters.skills`) |
| golyat | Golyat | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| golyat | Golyat | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| golyat | Golyat | SIM | knockback (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| beannshie | Beann'shie | SIM | skill1: Lamento Cortante | melee/skill | 150 | `anim_Darkness4` | DB (`monsters.skills`) |
| beannshie | Beann'shie | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| shaelmaar | Shaelmaar | SIM | skill1: Rolamento Demolidor | melee/skill | 200 | `anim_SlashSpecial3` | DB (`monsters.skills`) |
| shaelmaar | Shaelmaar | SIM | skill2: Tremor Sônico | melee/skill | 175 | `anim_Earth5` | DB (`monsters.skills`) |
| shaelmaar | Shaelmaar | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| shaelmaar | Shaelmaar | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| shaelmaar | Shaelmaar | SIM | knockback (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| gruteiro | Gruteiro | SIM | skill1: Raízes Perfurantes | melee/skill | 190 | `anim_Earth5` | DB (`monsters.skills`) |
| gruteiro | Gruteiro | SIM | skill2: Enxame e Nuvem Tóxica | melee/skill | 175 | `anim_StatePoison` | DB (`monsters.skills`) |
| gruteiro | Gruteiro | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| gruteiro | Gruteiro | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| gruteiro | Gruteiro | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| gruteiro | Gruteiro | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| lagaz | Lagaz | SIM | skill1: Sopro Incandescente | melee/skill | 175 | `anim_Fire4` | DB (`monsters.skills`) |
| lagaz | Lagaz | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| opinicus | Opinicus | SIM | skill1: Rajada de Asas | melee/skill | 155 | `anim_Wind4` | DB (`monsters.skills`) |
| opinicus | Opinicus | SIM | knockback (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| opinicus | Opinicus | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| boss_imlerith | Imlerith | SIM | skill1: Investida Devastadora | melee/skill | 140 | `pvfx:melee/heavy-charge` | DB (`monsters.skills`) |
| boss_imlerith | Imlerith | SIM | skill2: Ruptura Glacial | melee/skill | 165 | `pvfx:earth/stone-spikes` | DB (`monsters.skills`) |
| boss_imlerith | Imlerith | SIM | applyEffectArea (onTimer) | AoE | 150 | `-` | DB (`monsters.special_behaviors`) |
| pryskirniks | Pryskirniks | SIM | skill1: Salto Espinhoso | melee/skill | 165 | `anim_Earth5` | DB (`monsters.skills`) |
| pryskirniks | Pryskirniks | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| ruehin | Ruehin | SIM | skill1: Ruptura Sobrenatural | melee/skill | 200 | `anim_Fire4` | DB (`monsters.skills`) |
| ruehin | Ruehin | SIM | skill2: Fúria Demoníaca | melee/skill | 150 | `anim_ClawSpecial2` | DB (`monsters.skills`) |
| ruehin | Ruehin | SIM | skill3: Investida Abissal | melee/skill | 180 | `anim_Earth5` | DB (`monsters.skills`) |
| ruehin | Ruehin | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| ruehin | Ruehin | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| ruehin | Ruehin | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| ruehin | Ruehin | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| ruehin | Ruehin | SIM | knockback (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| liche_anciao | Liche Ancião | SIM | skill1: Lança de Almas | melee/skill | 230 | `anim_Darkness5` | DB (`monsters.skills`) |
| liche_anciao | Liche Ancião | SIM | skill2: Explosão do Abismo | melee/skill | 210 | `anim_StateChaos` | DB (`monsters.skills`) |
| liche_anciao | Liche Ancião | SIM | necro_antiheal (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| liche_anciao | Liche Ancião | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| liche_anciao | Liche Ancião | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| basilisco_de_prata | Basilisco de Prata | SIM | skill1: Mergulho Prateado | melee/skill | 200 | `anim_Wind4` | DB (`monsters.skills`) |
| basilisco_de_prata | Basilisco de Prata | SIM | skill2: Cuspe de Veneno Corrosivo | melee/skill | 195 | `anim_StatePoison` | DB (`monsters.skills`) |
| basilisco_de_prata | Basilisco de Prata | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| basilisco_de_prata | Basilisco de Prata | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| basilisco_de_prata | Basilisco de Prata | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| garkain | Garkain | SIM | skill1: Grito Atordoante | melee/skill | 135 | `anim_StateChaos` | DB (`monsters.skills`) |
| garkain | Garkain | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| garkain | Garkain | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| arquegrifo | Arquegrifo | SIM | skill1: Investida das Garras | melee/skill | 185 | `anim_SlashSpecial3` | DB (`monsters.skills`) |
| arquegrifo | Arquegrifo | SIM | skill2: Chuva Ácida | melee/skill | 200 | `anim_StatePoison` | DB (`monsters.skills`) |
| arquegrifo | Arquegrifo | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| arquegrifo | Arquegrifo | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| korrigan | Korrigan | SIM | skill1: Aríete Brutal | melee/skill | 185 | `anim_SlashSpecial3` | DB (`monsters.skills`) |
| korrigan | Korrigan | SIM | skill2: Fissura Sísmica | melee/skill | 170 | `anim_Earth5` | DB (`monsters.skills`) |
| korrigan | Korrigan | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| korrigan | Korrigan | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| korrigan | Korrigan | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| lamia | Lâmia | SIM | skill1: Onda Sônica de Sangue | melee/skill | 165 | `anim_StateDeath` | DB (`monsters.skills`) |
| lamia | Lâmia | SIM | lifesteal_rng (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| lamia | Lâmia | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| lamia | Lâmia | SIM | knockback (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| fantasma_da_cinderela | Cachinhos Dourados | SIM | skill1: Chuva de Cacos de Cristal | melee/skill | 190 | `anim_Ice4` | DB (`monsters.skills`) |
| fantasma_da_cinderela | Cachinhos Dourados | SIM | summon (onTimer) | summon | - | `anim_Darkness5` | DB (`monsters.special_behaviors`) |
| fantasma_da_cinderela | Cachinhos Dourados | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| fantasma_da_cinderela | Cachinhos Dourados | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| protofleder | Protofleder | SIM | skill1: Corte Relâmpago | melee/skill | 180 | `anim_SlashSpecial3` | DB (`monsters.skills`) |
| protofleder | Protofleder | SIM | skill2: Salto Predatório | melee/skill | 200 | `anim_ClawSpecial2` | DB (`monsters.skills`) |
| protofleder | Protofleder | SIM | lifesteal_rng (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| protofleder | Protofleder | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| protofleder | Protofleder | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| abaya | Abaya | SIM | skill1: Jato de Lama | melee/skill | 220 | `pvfx:proj/mud-glob` | DB (`monsters.skills`) |
| abaya | Abaya | SIM | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| abaya | Abaya | SIM | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| harpia_celaeno | Harpia Celaeno | SIM | skill1: Chuva de Penas | melee/skill | 190 | `pvfx:wind/wind-slash-wave` | DB (`monsters.skills`) |
| harpia_celaeno | Harpia Celaeno | SIM | buff_speed (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| harpia_celaeno | Harpia Celaeno | SIM | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| orianna | Orianna | SIM | skill1: Dança das Sombras | melee/skill | 175 | `anim_SlashSpecial3` | DB (`monsters.skills`) |
| orianna | Orianna | SIM | skill2: Grito Carmesim | melee/skill | 205 | `anim_StateDeath` | DB (`monsters.skills`) |
| orianna | Orianna | SIM | lifesteal_rng (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| orianna | Orianna | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| orianna | Orianna | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| berserker | Berserker | SIM | skill1: Frenesi de Garras | melee/skill | 120 | `pvfx:shadow/blood-slash` | DB (`monsters.skills`) |
| berserker | Berserker | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| bruxa_ma | Bruxa Má | SIM | skill1: Rasante de Fogo | melee/skill | 210 | `anim_Fire4` | DB (`monsters.skills`) |
| bruxa_ma | Bruxa Má | SIM | skill2: Caldeirão Amaldiçoado | melee/skill | 220 | `anim_StatePoison` | DB (`monsters.skills`) |
| bruxa_ma | Bruxa Má | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| bruxa_ma | Bruxa Má | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| bruxa_ma | Bruxa Má | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| ciclope | Ciclope | SIM | skill1: Terremoto das Rochas | melee/skill | 190 | `pvfx:impacts/ground-slam` | DB (`monsters.skills`) |
| ciclope | Ciclope | SIM | knockback (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| ciclope | Ciclope | SIM | applyEffectArea (onTimer) | AoE | 170 | `-` | DB (`monsters.special_behaviors`) |
| elemental_de_gelo | Elemental de Gelo | SIM | skill1: Anel Ártico | melee/skill | 170 | `pvfx:ice/ice-shatter` | DB (`monsters.skills`) |
| elemental_de_gelo | Elemental de Gelo | SIM | applyEffectArea (onTimer) | AoE | 165 | `-` | DB (`monsters.special_behaviors`) |
| nocnica | Nocnica | SIM | skill1: Toque da Agonia | melee/skill | 170 | `pvfx:arcane/blink-out` | DB (`monsters.skills`) |
| nocnica | Nocnica | SIM | drain_energy (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| nocnica | Nocnica | SIM | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| sylvano | Sylvano | SIM | skill1: Cabeçada Brutal | melee/skill | 140 | `pvfx:impacts/ground-slam` | DB (`monsters.skills`) |
| sylvano | Sylvano | SIM | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| ekhnidea | Ekhnidea | SIM | skill1: Investida Rasante | melee/skill | 220 | `pvfx:melee/quickdraw-slash` | DB (`monsters.skills`) |
| ekhnidea | Ekhnidea | SIM | skill2: Grito das Ondas | melee/skill | 170 | `pvfx:wind/wind-slash-wave` | DB (`monsters.skills`) |
| ekhnidea | Ekhnidea | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| ekhnidea | Ekhnidea | SIM | knockback (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| ekhnidea | Ekhnidea | SIM | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| kernun | Kernun | SIM | skill1: Raízes do Relíquia | melee/skill | 210 | `pvfx:earth/stone-spikes` | DB (`monsters.skills`) |
| kernun | Kernun | SIM | skill2: Revoada de Corvos | melee/skill | 250 | `pvfx:custom/crow-swarm` | DB (`monsters.skills`) |
| kernun | Kernun | SIM | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| kernun | Kernun | SIM | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| kernun | Kernun | SIM | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| kernun | Kernun | SIM | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| kraken | Kraken | SIM | skill1: Chicote de Tentáculos | melee/skill | 380 | `pvfx:water/geyser-eruption` | DB (`monsters.skills`) |
| kraken | Kraken | SIM | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| melusine | Melusine | SIM | skill1: Guincho Ensurdecedor | melee/skill | 190 | `pvfx:telegraphs/boss-roar-wave` | DB (`monsters.skills`) |
| melusine | Melusine | SIM | skill2: Bote em Zigue-Zague | melee/skill | 210 | `pvfx:melee/quickdraw-slash` | DB (`monsters.skills`) |
| melusine | Melusine | SIM | deflect_projectiles (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| melusine | Melusine | SIM | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| melusine | Melusine | SIM | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| melusine | Melusine | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| penitente | Penitente | SIM | skill1: Chicote Espectral | melee/skill | 210 | `pvfx:shadow/shadow-bolt` | DB (`monsters.skills`) |
| penitente | Penitente | SIM | pull (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| penitente | Penitente | SIM | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| chernobog | Chernobog | SIM | skill1: Rasgo Sombrio | melee/skill | 220 | `pvfx:shadow/blood-slash` | DB (`monsters.skills`) |
| chernobog | Chernobog | SIM | skill2: Explosão de Maldição | melee/skill | 210 | `pvfx:arcane/rune-trap` | DB (`monsters.skills`) |
| chernobog | Chernobog | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| chernobog | Chernobog | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| chernobog | Chernobog | SIM | stack_atk (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| chernobog | Chernobog | SIM | applyEffectArea (onTimer) | AoE | 195 | `-` | DB (`monsters.special_behaviors`) |
| chernobog | Chernobog | SIM | stack_atk (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| gigante_de_gelo | Gigante de Gelo | SIM | skill1: Golpe da Âncora | melee/skill | 170 | `pvfx:impacts/ground-slam` | DB (`monsters.skills`) |
| gigante_de_gelo | Gigante de Gelo | SIM | skill2: Destroços de Navio | melee/skill | 230 | `pvfx:ground/ice-patch` | DB (`monsters.skills`) |
| gigante_de_gelo | Gigante de Gelo | SIM | applyEffectArea (onTimer) | AoE | 160 | `-` | DB (`monsters.special_behaviors`) |
| gigante_de_gelo | Gigante de Gelo | SIM | applyEffectArea (onTimer) | AoE | 160 | `-` | DB (`monsters.special_behaviors`) |
| gigante_de_gelo | Gigante de Gelo | SIM | slippery_floor (onTimer) | AoE | 190 | `-` | DB (`monsters.special_behaviors`) |
| gigante_de_gelo | Gigante de Gelo | SIM | applyEffectArea (onTimer) | AoE | 190 | `-` | DB (`monsters.special_behaviors`) |
| hym | Hym | SIM | skill1: Garra da Penumbra | melee/skill | 180 | `pvfx:shadow/blood-slash` | DB (`monsters.skills`) |
| hym | Hym | SIM | skill2: Sussurro Atormentador | melee/skill | 210 | `pvfx:ground/dark-pool` | DB (`monsters.skills`) |
| hym | Hym | SIM | summon (onTimer) | summon | - | `-` | DB (`monsters.special_behaviors`) |
| hym | Hym | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| hym | Hym | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| hym | Hym | SIM | drain_energy (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| boss_morkvarg | Morkvarg | SIM | skill1: Estraçalhar | melee/skill | 170 | `pvfx:shadow/blood-slash` | DB (`monsters.skills`) |
| boss_morkvarg | Morkvarg | SIM | skill2: Uivo da Maldição | melee/skill | 210 | `pvfx:telegraphs/boss-roar-wave` | DB (`monsters.skills`) |
| boss_morkvarg | Morkvarg | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| boss_morkvarg | Morkvarg | SIM | lifesteal_rng (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| boss_morkvarg | Morkvarg | SIM | applyEffectArea (onTimer) | AoE | 200 | `-` | DB (`monsters.special_behaviors`) |
| boss_morkvarg | Morkvarg | SIM | applyEffectArea (onTimer) | AoE | 200 | `-` | DB (`monsters.special_behaviors`) |
| boss_morkvarg | Morkvarg | SIM | summon (onTimer) | summon | - | `-` | DB (`monsters.special_behaviors`) |
| morvudd | Morvudd | SIM | skill1: Investida do Demônio | melee/skill | 240 | `pvfx:impacts/ground-slam` | DB (`monsters.skills`) |
| morvudd | Morvudd | SIM | skill2: Onda Hipnótica | melee/skill | 210 | `pvfx:shadow/hypnotic-spiral` | DB (`monsters.skills`) |
| morvudd | Morvudd | SIM | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| morvudd | Morvudd | SIM | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| morvudd | Morvudd | SIM | applyEffectArea (onTimer) | AoE | 200 | `-` | DB (`monsters.special_behaviors`) |
| alquimista | Alquimista | SIM | skill1: Poça de Caldo Podre | melee/skill | 200 | `pvfx:ground/acid-puddle` | DB (`monsters.skills`) |
| alquimista | Alquimista | SIM | skill2: Esmagamento do Cutelo | melee/skill | 150 | `pvfx:impacts/ground-slam` | DB (`monsters.skills`) |
| alquimista | Alquimista | SIM | heal_sisters (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| alquimista | Alquimista | SIM | applyEffectArea (onTimer) | AoE | 175 | `-` | DB (`monsters.special_behaviors`) |
| alquimista | Alquimista | SIM | applyEffectArea (onTimer) | AoE | 175 | `-` | DB (`monsters.special_behaviors`) |
| alquimista | Alquimista | SIM | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| alquimista | Alquimista | SIM | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dagon | Dagon | SIM | skill1: Erupção Abissal | melee/skill | 240 | `pvfx:water/geyser-eruption` | DB (`monsters.skills`) |
| dagon | Dagon | SIM | skill2: Maré do Abismo | melee/skill | 280 | `pvfx:water/abyssal-wave` | DB (`monsters.skills`) |
| dagon | Dagon | SIM | summon (onAggro) | summon | - | `-` | DB (`monsters.special_behaviors`) |
| dagon | Dagon | SIM | applyEffectArea (onTimer) | AoE | 200 | `-` | DB (`monsters.special_behaviors`) |
| dagon | Dagon | SIM | applyEffectArea (onTimer) | AoE | 200 | `-` | DB (`monsters.special_behaviors`) |
| dagon | Dagon | SIM | knockback (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dagon | Dagon | SIM | applyEffectArea (onTimer) | AoE | 240 | `-` | DB (`monsters.special_behaviors`) |
| sibilante | Sibilante | SIM | skill1: Nuvem de Corvos | melee/skill | 230 | `pvfx:custom/crow-swarm` | DB (`monsters.skills`) |
| sibilante | Sibilante | SIM | skill2: Passo Sombrio | melee/skill | 200 | `pvfx:arcane/blink-out` | DB (`monsters.skills`) |
| sibilante | Sibilante | SIM | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| sibilante | Sibilante | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| tecela | Tecelã | SIM | skill1: Teia de Sangue | melee/skill | 220 | `pvfx:arcane/rune-trap` | DB (`monsters.skills`) |
| tecela | Tecelã | SIM | skill2: Selo da Ruína | melee/skill | 210 | `pvfx:shadow/shadow-bolt` | DB (`monsters.skills`) |
| tecela | Tecelã | SIM | applyEffectArea (onTimer) | AoE | 170 | `-` | DB (`monsters.special_behaviors`) |
| tecela | Tecelã | SIM | applyEffectArea (onTimer) | AoE | 170 | `-` | DB (`monsters.special_behaviors`) |
| tecela | Tecelã | SIM | applyEffectArea (onTimer) | AoE | 190 | `-` | DB (`monsters.special_behaviors`) |
| tecela | Tecelã | SIM | applyEffectArea (onTimer) | AoE | 190 | `-` | DB (`monsters.special_behaviors`) |
| boss_caranthir | Caranthir | SIM | skill1: Lança Glacial | melee/skill | 250 | `pvfx:ice/ice-shatter` | DB (`monsters.skills`) |
| boss_caranthir | Caranthir | SIM | skill2: Ruptura Espacial | melee/skill | 210 | `pvfx:arcane/blink-dash` | DB (`monsters.skills`) |
| boss_caranthir | Caranthir | SIM | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| boss_caranthir | Caranthir | SIM | applyEffectArea (onTimer) | AoE | 195 | `-` | DB (`monsters.special_behaviors`) |
| mosca_da_zerrikania | Mosca da Zerrikânea | SIM | skill1: Picada Parasita | melee/skill | 190 | `pvfx:proj/acid-spray` | DB (`monsters.skills`) |
| mosca_da_zerrikania | Mosca da Zerrikânea | SIM | skill2: Rajada de Ácido | melee/skill | 210 | `pvfx:ground/acid-puddle` | DB (`monsters.skills`) |
| mosca_da_zerrikania | Mosca da Zerrikânea | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| mosca_da_zerrikania | Mosca da Zerrikânea | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| mosca_da_zerrikania | Mosca da Zerrikânea | SIM | buff_speed (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| mosca_da_zerrikania | Mosca da Zerrikânea | SIM | applyEffectArea (onTimer) | AoE | 150 | `-` | DB (`monsters.special_behaviors`) |
| boss_eredin | Eredin | SIM | skill1: Corte Espectral | melee/skill | 160 | `pvfx:melee/quickdraw-slash` | DB (`monsters.skills`) |
| boss_eredin | Eredin | SIM | skill2: Passagem da Caçada | melee/skill | 220 | `pvfx:arcane/blink-dash` | DB (`monsters.skills`) |
| boss_eredin | Eredin | SIM | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| anfisbena | Anfisbena | SIM | skill1: Mordida Bilateral | melee/skill | 140 | `pvfx:shadow/blood-slash` | DB (`monsters.skills`) |
| anfisbena | Anfisbena | SIM | skill2: Cuspe em Cruz | melee/skill | 200 | `pvfx:proj/acid-spray` | DB (`monsters.skills`) |
| anfisbena | Anfisbena | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| anfisbena | Anfisbena | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| anfisbena | Anfisbena | SIM | applyEffectArea (onTimer) | AoE | 185 | `-` | DB (`monsters.special_behaviors`) |
| aeschna | Aeschna | SIM | skill1: Arpão de Mandíbulas | melee/skill | 220 | `pvfx:melee/quickdraw-slash` | DB (`monsters.skills`) |
| aeschna | Aeschna | SIM | skill2: Vórtice Costeiro | melee/skill | 195 | `pvfx:water/abyssal-wave` | DB (`monsters.skills`) |
| aeschna | Aeschna | SIM | pull (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| aeschna | Aeschna | SIM | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| aeschna | Aeschna | SIM | knockback (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| aeschna | Aeschna | SIM | applyEffectArea (onTimer) | AoE | 185 | `-` | DB (`monsters.special_behaviors`) |
| aeschna | Aeschna | SIM | buff_speed (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| aeschna | Aeschna | SIM | applyEffectArea (onTimer) | AoE | 220 | `-` | DB (`monsters.special_behaviors`) |
| armadilha_solar | Armadilha Solar | SIM | skill1: Erupção de Mandíbulas | melee/skill | 170 | `pvfx:impacts/ground-slam` | DB (`monsters.skills`) |
| armadilha_solar | Armadilha Solar | SIM | skill2: Funil de Areia Movediça | melee/skill | 210 | `pvfx:ground/quicksand-vortex` | DB (`monsters.skills`) |
| armadilha_solar | Armadilha Solar | SIM | submerge (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| armadilha_solar | Armadilha Solar | SIM | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| armadilha_solar | Armadilha Solar | SIM | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| armadilha_solar | Armadilha Solar | SIM | pull (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| armadilha_solar | Armadilha Solar | SIM | applyEffectArea (onTimer) | AoE | 195 | `-` | DB (`monsters.special_behaviors`) |
| gigaescorpiao | Gigaescorpião | SIM | skill1: Ferroada Perfuro-Armadura | melee/skill | 135 | `pvfx:status/poison-cloud` | DB (`monsters.skills`) |
| gigaescorpiao | Gigaescorpião | SIM | skill2: Esmagamento de Pinças | melee/skill | 150 | `pvfx:impacts/ground-slam` | DB (`monsters.skills`) |
| gigaescorpiao | Gigaescorpião | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| gigaescorpiao | Gigaescorpião | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| gigaescorpiao | Gigaescorpião | SIM | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| gigaescorpiao | Gigaescorpião | SIM | knockback (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| protego | Protego | SIM | skill1: Pulso de Contenção | melee/skill | 175 | `pvfx:holy/shield-bubble` | DB (`monsters.skills`) |
| protego | Protego | SIM | skill2: Lança Rúnica | melee/skill | 230 | `pvfx:arcane/blink-dash` | DB (`monsters.skills`) |
| protego | Protego | SIM | damage_shield (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| protego | Protego | SIM | knockback (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| protego | Protego | SIM | applyEffectArea (onTimer) | AoE | 170 | `-` | DB (`monsters.special_behaviors`) |
| protego | Protego | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| verme_de_areia | Verme de Areia | SIM | skill1: Avanço do Colosso | melee/skill | 260 | `pvfx:impacts/ground-slam` | DB (`monsters.skills`) |
| verme_de_areia | Verme de Areia | SIM | skill2: Regurgitação Ácida | melee/skill | 230 | `pvfx:ground/acid-puddle` | DB (`monsters.skills`) |
| verme_de_areia | Verme de Areia | SIM | applyEffectArea (onTimer) | AoE | 190 | `-` | DB (`monsters.special_behaviors`) |
| verme_de_areia | Verme de Areia | SIM | applyEffectArea (onTimer) | AoE | 190 | `-` | DB (`monsters.special_behaviors`) |
| verme_de_areia | Verme de Areia | SIM | applyEffectArea (onTimer) | AoE | 210 | `-` | DB (`monsters.special_behaviors`) |
| ifrit | Ifrit | SIM | skill1: Anel das Cinzas | melee/skill | 210 | `pvfx:fire/ash-rings` | DB (`monsters.skills`) |
| ifrit | Ifrit | SIM | skill2: Translocação Ígnea | melee/skill | 250 | `pvfx:ground/fire-trail` | DB (`monsters.skills`) |
| ifrit | Ifrit | SIM | damage_shield (onAggro) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| ifrit | Ifrit | SIM | applyEffectArea (onTimer) | AoE | 195 | `-` | DB (`monsters.special_behaviors`) |
| ifrit | Ifrit | SIM | drain_energy (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| esfinge | Esfinge | SIM | skill1: Garras Soberanas | melee/skill | 135 | `pvfx:shadow/blood-slash` | DB (`monsters.skills`) |
| esfinge | Esfinge | SIM | skill2: Rugido do Enigma | melee/skill | 205 | `pvfx:telegraphs/boss-roar-wave` | DB (`monsters.skills`) |
| esfinge | Esfinge | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| esfinge | Esfinge | SIM | applyEffectArea (onTimer) | AoE | 195 | `-` | DB (`monsters.special_behaviors`) |
| esfinge | Esfinge | SIM | applyEffectArea (onTimer) | AoE | 195 | `-` | DB (`monsters.special_behaviors`) |
| aranha_gigante_da_zerrikania | Aranha Gigante da Zerrikânea | SIM | skill1: Casulo de Teia | melee/skill | 185 | `pvfx:arcane/rune-trap` | DB (`monsters.skills`) |
| aranha_gigante_da_zerrikania | Aranha Gigante da Zerrikânea | SIM | skill2: Bote Peçonhento | melee/skill | 220 | `pvfx:status/poison-cloud` | DB (`monsters.skills`) |
| aranha_gigante_da_zerrikania | Aranha Gigante da Zerrikânea | SIM | applyEffectArea (onTimer) | AoE | 170 | `-` | DB (`monsters.special_behaviors`) |
| aranha_gigante_da_zerrikania | Aranha Gigante da Zerrikânea | SIM | applyEffectArea (onTimer) | AoE | 170 | `-` | DB (`monsters.special_behaviors`) |
| aranha_gigante_da_zerrikania | Aranha Gigante da Zerrikânea | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dao | D'ao | SIM | skill1: Fissura de Granito | melee/skill | 210 | `pvfx:earth/stone-spikes` | DB (`monsters.skills`) |
| dao | D'ao | SIM | skill2: Pulso Gravitacional | melee/skill | 200 | `pvfx:impacts/ground-slam` | DB (`monsters.skills`) |
| dao | D'ao | SIM | applyEffectArea (onTimer) | AoE | 185 | `-` | DB (`monsters.special_behaviors`) |
| dao | D'ao | SIM | pull (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dao | D'ao | SIM | applyEffectArea (onTimer) | AoE | 180 | `-` | DB (`monsters.special_behaviors`) |
| dao | D'ao | SIM | applyEffectArea (onTimer) | AoE | 180 | `-` | DB (`monsters.special_behaviors`) |
| chorabash | Chorabash | SIM | skill1: Esmagamento do Predador | melee/skill | 170 | `pvfx:impacts/ground-slam` | DB (`monsters.skills`) |
| chorabash | Chorabash | SIM | skill2: Sequência de Abate | melee/skill | 215 | `pvfx:shadow/blood-slash` | DB (`monsters.skills`) |
| chorabash | Chorabash | SIM | stack_atk (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| chorabash | Chorabash | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| chorabash | Chorabash | SIM | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| chorabash | Chorabash | SIM | stack_atk (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| therazane | Therazane | SIM | skill1: Muralha Esmagadora | melee/skill | 195 | `pvfx:earth/stone-spikes` | DB (`monsters.skills`) |
| therazane | Therazane | SIM | skill2: Impacto Tectônico | melee/skill | 220 | `pvfx:impacts/ground-slam` | DB (`monsters.skills`) |
| therazane | Therazane | SIM | damage_shield (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| therazane | Therazane | SIM | applyEffectArea (onTimer) | AoE | 175 | `-` | DB (`monsters.special_behaviors`) |
| therazane | Therazane | SIM | applyEffectArea (onTimer) | AoE | 175 | `-` | DB (`monsters.special_behaviors`) |
| therazane | Therazane | SIM | applyEffectArea (onTimer) | AoE | 205 | `-` | DB (`monsters.special_behaviors`) |
| therazane | Therazane | SIM | knockback (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dragao_vermelho | Dragão Vermelho | SIM | skill1: Sopro do Dragão Ancião | melee/skill | 230 | `pvfx:fire/dragon-breath-cone` | DB (`monsters.skills`) |
| dragao_vermelho | Dragão Vermelho | SIM | skill2: Combo de Patada e Cauda | melee/skill | 190 | `pvfx:impacts/ground-slam` | DB (`monsters.skills`) |
| dragao_vermelho | Dragão Vermelho | SIM | sweeping_cone (onTimer) | AoE | 215 | `-` | DB (`monsters.special_behaviors`) |
| dragao_vermelho | Dragão Vermelho | SIM | applyEffectArea (onTimer) | AoE | 215 | `-` | DB (`monsters.special_behaviors`) |
| dragao_vermelho | Dragão Vermelho | SIM | knockback (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dragao_vermelho | Dragão Vermelho | SIM | applyEffectArea (onTimer) | AoE | 185 | `-` | DB (`monsters.special_behaviors`) |
| dragao_vermelho | Dragão Vermelho | SIM | cataclysm_breath (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| yghern | Yghern | SIM | skill1: Investida Blindada | melee/skill | 220 | `pvfx:impacts/ground-slam` | DB (`monsters.skills`) |
| yghern | Yghern | SIM | skill2: Chuva de Espinhos | melee/skill | 210 | `pvfx:proj/venom-needles` | DB (`monsters.skills`) |
| yghern | Yghern | SIM | applyEffectArea (onTimer) | AoE | 185 | `-` | DB (`monsters.special_behaviors`) |
| yghern | Yghern | SIM | applyEffectArea (onTimer) | AoE | 200 | `-` | DB (`monsters.special_behaviors`) |
| peryton | Peryton | SIM | skill1: Galope Espectral | melee/skill | 210 | `pvfx:shadow/blood-slash` | DB (`monsters.skills`) |
| peryton | Peryton | SIM | skill2: Investida Sombria | melee/skill | 200 | `pvfx:arcane/blink-dash` | DB (`monsters.skills`) |
| peryton | Peryton | SIM | clone (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| peryton | Peryton | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| peryton | Peryton | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| peryton | Peryton | SIM | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| mago_de_ofieri | Mago de Ofieri | SIM | skill1: Lanças de Areia Dourada | melee/skill | 240 | `pvfx:arcane/blink-dash` | DB (`monsters.skills`) |
| mago_de_ofieri | Mago de Ofieri | SIM | skill2: Ciclone de Ofieri | melee/skill | 210 | `pvfx:wind/wind-slash-wave` | DB (`monsters.skills`) |
| mago_de_ofieri | Mago de Ofieri | SIM | knockback (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| mago_de_ofieri | Mago de Ofieri | SIM | damage_shield (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| mago_de_ofieri | Mago de Ofieri | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| mago_de_ofieri | Mago de Ofieri | SIM | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| mago_de_ofieri | Mago de Ofieri | SIM | applyEffectArea (onTimer) | AoE | 190 | `-` | DB (`monsters.special_behaviors`) |
| manticora | Manticora | SIM | skill1: Ferroada Letal | melee/skill | 230 | `pvfx:shadow/blood-slash` | DB (`monsters.skills`) |
| manticora | Manticora | SIM | skill2: Salva de Ferrões e Bote | melee/skill | 240 | `pvfx:proj/venom-needles` | DB (`monsters.skills`) |
| manticora | Manticora | SIM | manticore_poison (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| manticora | Manticora | SIM | manticore_poison (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| manticora | Manticora | SIM | applyEffectArea (onTimer) | AoE | 210 | `-` | DB (`monsters.special_behaviors`) |
| djinn | Djinn | SIM | skill1: Tempestade dos Desejos | melee/skill | 240 | `pvfx:lightning/arc-discharge` | DB (`monsters.skills`) |
| djinn | Djinn | SIM | skill2: Vórtice Planar | melee/skill | 220 | `pvfx:wind/wind-slash-wave` | DB (`monsters.skills`) |
| djinn | Djinn | SIM | applyEffectArea (onTimer) | AoE | 200 | `-` | DB (`monsters.special_behaviors`) |
| djinn | Djinn | SIM | drain_energy (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| djinn | Djinn | SIM | pull (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| gaunter_odimm_boss | Gaunter O'Dimm | SIM | skill1: Marca do Contrato | melee/skill | 240 | `pvfx:custom/shattered-mirror` | DB (`monsters.skills`) |
| gaunter_odimm_boss | Gaunter O'Dimm | SIM | skill2: Salão de Reflexos | melee/skill | 250 | `pvfx:shadow/shadow-bolt` | DB (`monsters.skills`) |
| gaunter_odimm_boss | Gaunter O'Dimm | SIM | skill3: Relógio Reverso | melee/skill | 260 | `pvfx:arcane/rune-trap` | DB (`monsters.skills`) |
| gaunter_odimm_boss | Gaunter O'Dimm | SIM | cursed_pact (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| gaunter_odimm_boss | Gaunter O'Dimm | SIM | clone (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| gaunter_odimm_boss | Gaunter O'Dimm | SIM | applyEffectArea (onTimer) | AoE | 220 | `-` | DB (`monsters.special_behaviors`) |
| gaunter_odimm_boss | Gaunter O'Dimm | SIM | reverse_clock (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| boss_geels | Ge'els | SIM | skill1: Distorção Arcana | melee/skill | 250 | `pvfx:holy/judgment-beam` | DB (`monsters.skills`) |
| boss_geels | Ge'els | SIM | skill2: Reflexo Ancestral | melee/skill | 220 | `pvfx:arcane/rune-trap` | DB (`monsters.skills`) |
| boss_geels | Ge'els | SIM | applyEffectArea (onTimer) | AoE | 210 | `-` | DB (`monsters.special_behaviors`) |
| boss_geels | Ge'els | SIM | summon (onTimer) | summon | - | `pvfx:holy/shield-bubble` | DB (`monsters.special_behaviors`) |
| lobo | Lobo Selvagem | NAO | skill1: Mordida | melee/skill | 44 | `anim_Claw` | DB (`monsters.skills`) |
| rato | Rato | NAO | skill1: Mordida Séptica | melee/skill | 35 | `anim_Hit1` | DB (`monsters.skills`) |
| rato | Rato | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| urso | Urso | NAO | skill1: Golpe Físico Pesado | melee/skill | 50 | `anim_30FPS_FA01_03_Punch` | DB (`monsters.skills`) |
| urso | Urso | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| afogador | Afogador | NAO | skill1: Garras de Lodo | melee/skill | 45 | `anim_Claw` | DB (`monsters.skills`) |
| afogador | Afogador | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| aparicao | Aparição | NAO | skill1: Toque Maldito | melee/skill | 60 | `anim_Darkness2` | DB (`monsters.skills`) |
| aparicao | Aparição | NAO | increase_cooldown (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| aparicao | Aparição | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| barghest | Barghest | NAO | skill1: Chama Espectral | melee/skill | 65 | `anim_Darkness3` | DB (`monsters.skills`) |
| barghest | Barghest | NAO | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| barghest | Barghest | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| harpia | Harpia | NAO | skill1: Rasante Inevitável | melee/skill | 60 | `anim_ClawPhoton` | DB (`monsters.skills`) |
| harpia | Harpia | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| harpia | Harpia | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| carnical | Carniçal | NAO | skill1: Garras Vorazes | melee/skill | 48 | `anim_Claw` | DB (`monsters.skills`) |
| carnical | Carniçal | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| barroso | Barroso | NAO | skill1: Corte Lamacento | melee/skill | 46 | `anim_Hit2` | DB (`monsters.skills`) |
| barroso | Barroso | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| barroso | Barroso | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| carnical_atroz | Carniçal Atroz | NAO | skill1: Garra Atroz | melee/skill | 50 | `anim_ClawSpecial1` | DB (`monsters.skills`) |
| carnical_atroz | Carniçal Atroz | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| carnical_atroz | Carniçal Atroz | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| gargula | Gárgula | NAO | skill1: Esmagar Armadura | melee/skill | 60 | `anim_Earth2` | DB (`monsters.skills`) |
| gargula | Gárgula | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| nekker | Nekker | NAO | skill1: Emboscada de Bando | melee/skill | 48 | `anim_Claw` | DB (`monsters.skills`) |
| nekker | Nekker | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| nekker | Nekker | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| cerberus_cacada | Cão da Caçada Selvagem | NAO | skill1: Garra Gélida | melee/skill | 55 | `anim_Claw` | DB (`monsters.skills`) |
| cerberus_cacada | Cão da Caçada Selvagem | NAO | skill2: Sopro Gélido da Caçada | melee/skill | 130 | `anim_Ice3` | DB (`monsters.skills`) |
| cerberus_cacada | Cão da Caçada Selvagem | NAO | apply_status (onHit) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| cerberus_cacada | Cão da Caçada Selvagem | NAO | shout (onHit) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| golem | Golem | NAO | skill1: Abalo Rúnico | melee/skill | 85 | `anim_Earth3` | DB (`monsters.skills`) |
| golem | Golem | NAO | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| golem | Golem | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| pantera | Pantera Negra | NAO | skill1: Salto Felino | melee/skill | 52 | `anim_Claw` | DB (`monsters.skills`) |
| sucubo | Súcubo | NAO | skill1: Toque Sonífero | melee/skill | 58 | `anim_StateSleep` | DB (`monsters.skills`) |
| sucubo | Súcubo | NAO | skill2: Encanto Mágico | melee/skill | 160 | `anim_StateChaos` | DB (`monsters.skills`) |
| sucubo | Súcubo | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| sucubo | Súcubo | NAO | charm_ally_attack (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| sucubo | Súcubo | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| sucubo | Súcubo | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| sucubo | Súcubo | NAO | apply_random_debuff (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| endriuga | Endriúga | NAO | skill1: Ferrão Venenoso | melee/skill | 52 | `anim_StatePoison` | DB (`monsters.skills`) |
| endriuga | Endriúga | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| endriuga | Endriúga | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dlc_grigori | Grigori | NAO | skill1: Picada Nervosa | melee/skill | 60 | `pvfx:status/poison-cloud` | DB (`monsters.skills`) |
| dlc_grigori | Grigori | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dlc_grigori | Grigori | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dlc_grigori | Grigori | NAO | applyEffectArea (onDeath) | AoE | 95 | `-` | DB (`monsters.special_behaviors`) |
| bruxaquatica | Bruxa Aquática | NAO | skill1: Bola de Lama | melee/skill | 260 | `pvfx:proj/mud-glob` | DB (`monsters.skills`) |
| bruxaquatica | Bruxa Aquática | NAO | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| guerreiroendriuga | Guerreiro Endriúga | NAO | skill1: Pinça Debilitante | melee/skill | 56 | `anim_SlashSpecial1` | DB (`monsters.skills`) |
| guerreiroendriuga | Guerreiro Endriúga | NAO | applyEffect (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dlc_jagruma | Jagruma | NAO | skill1: Toque Drenante | melee/skill | 130 | `pvfx:shadow/shadow-bolt` | DB (`monsters.skills`) |
| dlc_jagruma | Jagruma | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dlc_jagruma | Jagruma | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dlc_jagruma | Jagruma | NAO | lifesteal_rng (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dlc_jagruma | Jagruma | NAO | summon (onDeath) | summon | - | `-` | DB (`monsters.special_behaviors`) |
| dlc_alex_tauren | Alex de Tauren | NAO | skill1: Lâmina Verdadeira | melee/skill | 70 | `pvfx:melee/quickdraw-slash` | DB (`monsters.skills`) |
| dlc_alex_tauren | Alex de Tauren | NAO | summon (onAggro) | summon | - | `-` | DB (`monsters.special_behaviors`) |
| dlc_alex_tauren | Alex de Tauren | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dlc_aspidochelone | Aspidochelone | NAO | skill1: Cuspe Ácido | melee/skill | 150 | `pvfx:proj/acid-spray` | DB (`monsters.skills`) |
| dlc_aspidochelone | Aspidochelone | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dlc_aspidochelone | Aspidochelone | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dlc_aspidochelone | Aspidochelone | NAO | applyEffectArea (onTimer) | AoE | 110 | `-` | DB (`monsters.special_behaviors`) |
| dlc_obake | Obake | NAO | skill1: Língua Sombria | melee/skill | 80 | `pvfx:arcane/blink-out` | DB (`monsters.skills`) |
| dlc_obake | Obake | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dlc_obake | Obake | NAO | knockback (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dlc_bassalto | Bassalto | NAO | skill1: Investida Rochosa | melee/skill | 130 | `pvfx:impacts/ground-slam` | DB (`monsters.skills`) |
| dlc_bassalto | Bassalto | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dlc_corvino | Corvino | NAO | skill1: Mergulho Explosivo | melee/skill | 90 | `pvfx:explode/ember-feathers` | DB (`monsters.skills`) |
| dlc_corvino | Corvino | NAO | applyEffectArea (onDeath) | AoE | 95 | `-` | DB (`monsters.special_behaviors`) |
| dlc_corvino | Corvino | NAO | applyEffectArea (onDeath) | AoE | 95 | `-` | DB (`monsters.special_behaviors`) |
| necroso | Necroso | NAO | skill1: Miasma Necrótico | melee/skill | 58 | `anim_StatePoison` | DB (`monsters.skills`) |
| necroso | Necroso | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| necroso | Necroso | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dlc_asper | Ásper | NAO | skill1: Espinhos Venenosos | melee/skill | 85 | `pvfx:status/poison-cloud` | DB (`monsters.skills`) |
| dlc_asper | Ásper | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dlc_asper | Ásper | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| aparicaonoturna | Aparição Noturna | NAO | skill1: Distorção Noturna | melee/skill | 110 | `anim_Darkness4` | DB (`monsters.skills`) |
| aparicaonoturna | Aparição Noturna | NAO | skill2: Miragem Lunar | melee/skill | 120 | `anim_Mist` | DB (`monsters.skills`) |
| aparicaonoturna | Aparição Noturna | NAO | increase_cooldown (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| aparicaonoturna | Aparição Noturna | NAO | clone (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| aparicaonoturna | Aparição Noturna | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| aparicaonoturna | Aparição Noturna | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dlc_chortor | Chortor | NAO | skill1: Investida Bruta | melee/skill | 95 | `pvfx:impacts/ground-slam` | DB (`monsters.skills`) |
| dlc_chortor | Chortor | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dlc_karkan | Karkan | NAO | skill1: Golpe Quebra-Aço | melee/skill | 90 | `pvfx:impacts/ground-slam` | DB (`monsters.skills`) |
| dlc_karkan | Karkan | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| dlc_karkan | Karkan | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| javali_selvagem | Javali Selvagem | NAO | skill1: Carga Selvagem | melee/skill | 115 | `anim_Earth2` | DB (`monsters.skills`) |
| javali_selvagem | Javali Selvagem | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| afogador_mortal | Afogador Mortal | NAO | skill1: Investida das Profundezas | melee/skill | 130 | `anim_Water2` | DB (`monsters.skills`) |
| afogador_mortal | Afogador Mortal | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| endriuga_macho | Endriúga Macho | NAO | skill1: Ferroada Venenosa | melee/skill | 60 | `anim_StatePoison` | DB (`monsters.skills`) |
| endriuga_macho | Endriúga Macho | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| devoradora | Devoradora | NAO | skill1: Explosão Viscosa | melee/skill | 100 | `anim_StatePoison` | DB (`monsters.skills`) |
| devoradora | Devoradora | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| devoradora | Devoradora | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| perfuroso | Perfuroso | NAO | skill1: Rajada de Espinhos | melee/skill | 160 | `anim_Hit2` | DB (`monsters.skills`) |
| perfuroso | Perfuroso | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| aracnomorfo | Aracnomorfo | NAO | skill1: Teia Paralisante | melee/skill | 110 | `anim_StatePoison` | DB (`monsters.skills`) |
| aracnomorfo | Aracnomorfo | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| nevoloso | Nevoloso | NAO | skill1: Névoa Ilusória | melee/skill | 75 | `anim_Ice2` | DB (`monsters.skills`) |
| nevoloso | Nevoloso | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| equinope | Equinope | NAO | skill1: Investida Violenta | melee/skill | 130 | `anim_Wind3` | DB (`monsters.skills`) |
| equinope | Equinope | NAO | knockback (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| elemental_do_fogo | Elemental do Fogo | NAO | skill1: Onda Flamejante | melee/skill | 110 | `anim_Fire4` | DB (`monsters.skills`) |
| elemental_do_fogo | Elemental do Fogo | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| kikimore | Kikimore | NAO | skill1: Grito de Enxame | melee/skill | 85 | `anim_ClawSpecial2` | DB (`monsters.skills`) |
| kikimore | Kikimore | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| javali_de_toussaint | Javali de Toussaint | NAO | skill1: Investida de Manada | melee/skill | 130 | `anim_Earth2` | DB (`monsters.skills`) |
| javali_de_toussaint | Javali de Toussaint | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| javali_de_toussaint | Javali de Toussaint | NAO | knockback (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| centopeia_gigante | Centopeia Gigante | NAO | skill1: Picada Rápida | melee/skill | 65 | `anim_StatePoison` | DB (`monsters.skills`) |
| centopeia_gigante | Centopeia Gigante | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| verme | Verme | NAO | skill1: Disparo Ácido | melee/skill | 210 | `anim_StatePoison` | DB (`monsters.skills`) |
| verme | Verme | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| tordo | Tordo | NAO | skill1: Grito Espectral | melee/skill | 165 | `anim_StateDeath` | DB (`monsters.skills`) |
| tordo | Tordo | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| tordo | Tordo | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| royal_wyvern | Royal Wyvern | NAO | skill1: Rasante Venenoso | melee/skill | 130 | `anim_Wind3` | DB (`monsters.skills`) |
| royal_wyvern | Royal Wyvern | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| royal_wyvern | Royal Wyvern | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| basilisco | Basilisco | NAO | skill1: Mordida Peçonhenta | melee/skill | 70 | `anim_StatePoison` | DB (`monsters.skills`) |
| basilisco | Basilisco | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| basilisco | Basilisco | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| barbegazi | Barbegazi | NAO | skill1: Emboscada Glacial | melee/skill | 75 | `anim_Ice2` | DB (`monsters.skills`) |
| barbegazi | Barbegazi | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| plumard | Plumard | NAO | skill1: Garras Sanguinárias | melee/skill | 65 | `anim_ClawSpecial2` | DB (`monsters.skills`) |
| plumard | Plumard | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| plumard | Plumard | NAO | lifesteal_rng (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| moola | Moola | NAO | skill1: Vulto Sombrio | melee/skill | 75 | `anim_Darkness4` | DB (`monsters.skills`) |
| moola | Moola | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| moola | Moola | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| lobo_mau | Lobo Mau | NAO | skill1: Mordida Dilacerante | melee/skill | 70 | `anim_ClawSpecial2` | DB (`monsters.skills`) |
| lobo_mau | Lobo Mau | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| lobo_mau | Lobo Mau | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| sereia | Sereia | NAO | skill1: Investida Aquática | melee/skill | 70 | `pvfx:melee/quickdraw-slash` | DB (`monsters.skills`) |
| sereia | Sereia | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| erinia | Erínia | NAO | skill1: Garra Cortante | melee/skill | 70 | `pvfx:shadow/blood-slash` | DB (`monsters.skills`) |
| erinia | Erínia | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| knocker | Knocker | NAO | skill1: Golpe de Picareta | melee/skill | 65 | `pvfx:melee/shield-bash` | DB (`monsters.skills`) |
| knocker | Knocker | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| rusalka | Rusalka | NAO | skill1: Tributo Sombrio | melee/skill | 160 | `pvfx:shadow/shadow-bolt` | DB (`monsters.skills`) |
| rusalka | Rusalka | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| ulfhedinn | Ulfhedinn | NAO | skill1: Mordida Feroz | melee/skill | 65 | `pvfx:shadow/blood-slash` | DB (`monsters.skills`) |
| ulfhedinn | Ulfhedinn | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| ulfhedinn | Ulfhedinn | NAO | lifesteal_rng (onTimer) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| rotfiend | Rotfiend | NAO | skill1: Miasma Necrótico | melee/skill | 70 | `pvfx:status/poison-cloud` | DB (`monsters.skills`) |
| rotfiend | Rotfiend | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| rotfiend | Rotfiend | NAO | explode (onDeath) | AoE | 135 | `-` | DB (`monsters.special_behaviors`) |
| rotfiend | Rotfiend | NAO | applyEffectArea (onDeath) | AoE | 135 | `-` | DB (`monsters.special_behaviors`) |
| troll_do_gelo | Troll do Gelo | NAO | skill1: Porrada Glacial | melee/skill | 70 | `pvfx:ice/ice-shatter` | DB (`monsters.skills`) |
| troll_do_gelo | Troll do Gelo | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| warg | Warg | NAO | skill1: Mordida Rápida | melee/skill | 65 | `pvfx:shadow/blood-slash` | DB (`monsters.skills`) |
| warg | Warg | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| fugas | Fugas | NAO | skill1: Esmagamento Brutal | melee/skill | 70 | `pvfx:melee/shield-bash` | DB (`monsters.skills`) |
| fugas | Fugas | NAO | knockback (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| fugas | Fugas | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| guerreiro_vodyanoi | Guerreiro Vodyanoi | NAO | skill1: Lança Abissal | melee/skill | 75 | `pvfx:melee/quickdraw-slash` | DB (`monsters.skills`) |
| guerreiro_vodyanoi | Guerreiro Vodyanoi | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| guerreiro_vodyanoi | Guerreiro Vodyanoi | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| caranguejo_das_dunas | Caranguejo das Dunas | NAO | skill1: Pinça Esmagadora | melee/skill | 65 | `pvfx:melee/shield-bash` | DB (`monsters.skills`) |
| caranguejo_das_dunas | Caranguejo das Dunas | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| caranguejo_das_dunas | Caranguejo das Dunas | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| vibora_de_zerrikania | Víbora de Zerrikania | NAO | skill1: Picada Rápida | melee/skill | 65 | `pvfx:status/poison-cloud` | DB (`monsters.skills`) |
| vibora_de_zerrikania | Víbora de Zerrikania | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| tatterwing | Tatterwing | NAO | skill1: Rasante das Dunas | melee/skill | 70 | `pvfx:wind/wind-slash-wave` | DB (`monsters.skills`) |
| tatterwing | Tatterwing | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| tatterwing | Tatterwing | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| assassino_da_salamandra | Assassino da Salamandra | NAO | skill1: Lâmina Tóxica | melee/skill | 70 | `pvfx:shadow/blood-slash` | DB (`monsters.skills`) |
| assassino_da_salamandra | Assassino da Salamandra | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| assassino_da_salamandra | Assassino da Salamandra | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| hirikka | Hirikka | NAO | skill1: Investida Feral | melee/skill | 70 | `pvfx:melee/quickdraw-slash` | DB (`monsters.skills`) |
| hirikka | Hirikka | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| hirikka | Hirikka | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| cavaleiro_amaldicoado | Cavaleiro Amaldiçoado | NAO | skill1: Golpe Maldito | melee/skill | 70 | `pvfx:melee/shield-bash` | DB (`monsters.skills`) |
| cavaleiro_amaldicoado | Cavaleiro Amaldiçoado | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| cavaleiro_amaldicoado | Cavaleiro Amaldiçoado | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| bes | Bés | NAO | skill1: Martelada Bruta | melee/skill | 70 | `pvfx:impacts/ground-slam` | DB (`monsters.skills`) |
| bes | Bés | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| bes | Bés | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| vigilosaur | Vigilosaur | NAO | skill1: Investida Escamada | melee/skill | 70 | `pvfx:melee/quickdraw-slash` | DB (`monsters.skills`) |
| vigilosaur | Vigilosaur | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| silfide_arcana | Sílfide Arcana | NAO | skill1: Rajada Arcana | melee/skill | 165 | `pvfx:wind/wind-slash-wave` | DB (`monsters.skills`) |
| silfide_arcana | Sílfide Arcana | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| silfide_arcana | Sílfide Arcana | NAO | knockback (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| miasma | Miasma | NAO | skill1: Névoa Sombria | melee/skill | 160 | `pvfx:shadow/shadow-bolt` | DB (`monsters.skills`) |
| miasma | Miasma | NAO | drain_energy (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| miasma | Miasma | NAO | applyEffect (onAttack) | especial | - | `-` | DB (`monsters.special_behaviors`) |
| geels_reflexo | Reflexo Ancestral | NAO | skill1: Raio Ilusório | melee/skill | 190 | `pvfx:shadow/shadow-bolt` | DB (`monsters.skills`) |
| hardcoded_vfx | Hardcoded Combat/Hazard | SIM | vfx: trail.vfx \|\| "pvfx:ground/slime-trail", | AoE/Hazard | - | `pvfx:ground/slime-trail` | src/game/Monster.js:1319 |
| hardcoded_vfx | Hardcoded Combat/Hazard | SIM | vfx_key: "pvfx:impacts/ground-slam", x: this.x,  | AoE/Hazard | - | `pvfx:impacts/ground-slam` | src/game/Monster.js:1672 |
| special_behavior_engine | Motor IA (Special Behaviors) | SIM | teleport | especial | - | `-` | src/game/Monster.js:1982 |
| special_behavior_engine | Motor IA (Special Behaviors) | SIM | teleport_center | especial | - | `-` | src/game/Monster.js:2013 |
| special_behavior_engine | Motor IA (Special Behaviors) | SIM | force_field | especial | - | `-` | src/game/Monster.js:2028 |
| special_behavior_engine | Motor IA (Special Behaviors) | SIM | apply_status | especial | - | `-` | src/game/Monster.js:2045 |
| special_behavior_engine | Motor IA (Special Behaviors) | SIM | invisibility | especial | - | `-` | src/game/Monster.js:2052 |
| special_behavior_engine | Motor IA (Special Behaviors) | SIM | intangible | especial | - | `-` | src/game/Monster.js:2059 |
| special_behavior_engine | Motor IA (Special Behaviors) | SIM | retreat_grids | especial | - | `-` | src/game/Monster.js:2066 |
| special_behavior_engine | Motor IA (Special Behaviors) | SIM | flee | especial | - | `-` | src/game/Monster.js:2076 |
| special_behavior_engine | Motor IA (Special Behaviors) | SIM | healPercent | especial | - | `-` | src/game/Monster.js:2081 |
| special_behavior_engine | Motor IA (Special Behaviors) | SIM | shout | especial | - | `-` | src/game/Monster.js:2090 |
| special_behavior_engine | Motor IA (Special Behaviors) | SIM | applyEffect | especial | - | `-` | src/game/Monster.js:2094 |
| special_behavior_engine | Motor IA (Special Behaviors) | SIM | apply_random_debuff | especial | - | `-` | src/game/Monster.js:2106 |
| special_behavior_engine | Motor IA (Special Behaviors) | SIM | buff_speed | especial | - | `-` | src/game/Monster.js:2126 |
| special_behavior_engine | Motor IA (Special Behaviors) | SIM | buff_defense | especial | - | `-` | src/game/Monster.js:2130 |
| special_behavior_engine | Motor IA (Special Behaviors) | SIM | explode | especial | - | `-` | src/game/Monster.js:2134 |
| special_behavior_engine | Motor IA (Special Behaviors) | SIM | increase_cooldown | especial | - | `-` | src/game/Monster.js:2156 |
| special_behavior_engine | Motor IA (Special Behaviors) | SIM | force_hero_switch | especial | - | `-` | src/game/Monster.js:2163 |
| special_behavior_engine | Motor IA (Special Behaviors) | SIM | charm_ally_attack | especial | - | `-` | src/game/Monster.js:2171 |
| special_behavior_engine | Motor IA (Special Behaviors) | SIM | necro_antiheal | especial | - | `-` | src/game/Monster.js:2181 |
| special_behavior_engine | Motor IA (Special Behaviors) | SIM | pull | especial | - | `-` | src/game/Monster.js:2188 |
| special_behavior_engine | Motor IA (Special Behaviors) | SIM | knockback | especial | - | `-` | src/game/Monster.js:2204 |
| special_behavior_engine | Motor IA (Special Behaviors) | SIM | lifesteal_rng | especial | - | `-` | src/game/Monster.js:2220 |
| special_behavior_engine | Motor IA (Special Behaviors) | SIM | summon | especial | - | `-` | src/game/Monster.js:2237 |
| special_behavior_engine | Motor IA (Special Behaviors) | SIM | clone | especial | - | `-` | src/game/Monster.js:2248 |
| special_behavior_engine | Motor IA (Special Behaviors) | SIM | damage_shield | especial | - | `-` | src/game/Monster.js:2255 |
| special_behavior_engine | Motor IA (Special Behaviors) | SIM | deflect_projectiles | especial | - | `-` | src/game/Monster.js:2262 |
| special_behavior_engine | Motor IA (Special Behaviors) | SIM | drain_energy | especial | - | `-` | src/game/Monster.js:2266 |
| special_behavior_engine | Motor IA (Special Behaviors) | SIM | mana_drain | especial | - | `-` | src/game/Monster.js:2267 |
| special_behavior_engine | Motor IA (Special Behaviors) | SIM | slippery_floor | especial | - | `-` | src/game/Monster.js:2282 |
| special_behavior_engine | Motor IA (Special Behaviors) | SIM | applyEffectArea | especial | - | `-` | src/game/Monster.js:2298 |
| special_behavior_engine | Motor IA (Special Behaviors) | SIM | stack_atk | especial | - | `-` | src/game/Monster.js:2315 |
| special_behavior_engine | Motor IA (Special Behaviors) | SIM | heal_sisters | especial | - | `-` | src/game/Monster.js:2322 |
| special_behavior_engine | Motor IA (Special Behaviors) | SIM | submerge | especial | - | `-` | src/game/Monster.js:2334 |
| special_behavior_engine | Motor IA (Special Behaviors) | SIM | cataclysm_breath | especial | - | `-` | src/game/Monster.js:2338 |
| special_behavior_engine | Motor IA (Special Behaviors) | SIM | sweeping_cone | cone | - | `-` | src/game/Monster.js:2356 |
| special_behavior_engine | Motor IA (Special Behaviors) | SIM | manticore_poison | especial | - | `-` | src/game/Monster.js:2371 |
| special_behavior_engine | Motor IA (Special Behaviors) | SIM | time_stop | especial | - | `-` | src/game/Monster.js:2393 |
| special_behavior_engine | Motor IA (Special Behaviors) | SIM | cursed_pact | especial | - | `-` | src/game/Monster.js:2405 |
| special_behavior_engine | Motor IA (Special Behaviors) | SIM | reverse_clock | especial | - | `-` | src/game/Monster.js:2424 |
| special_behavior_engine | Motor IA (Special Behaviors) | SIM | royal_decree | especial | - | `-` | src/game/Monster.js:2433 |
| special_behavior_engine | Motor IA (Special Behaviors) | SIM | incurable_cut | especial | - | `-` | src/game/Monster.js:2447 |
| special_behavior_engine | Motor IA (Special Behaviors) | SIM | clairvoyance_window | especial | - | `-` | src/game/Monster.js:2457 |
| hardcoded_vfx | Hardcoded Combat/Hazard | SIM | if (skVfx.startsWith("pvfx:ground/")) { | AoE/Hazard | - | `pvfx:ground/` | src/game/GameEngine.js:1588 |
