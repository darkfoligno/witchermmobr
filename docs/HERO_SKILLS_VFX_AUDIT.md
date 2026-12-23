# Auditoria de VFX das Habilidades dos 26 Heróis (Slots 2–8)

Total de habilidades analisadas (slots 2 a 8): **182**

| Herói | Slot | Habilidade | Tema Esperado | animation_id Atual | Categoria do VFX | Override | Status |
|---|---|---|---|---|---|---|---|
| Cerys an Craite | 2 | Pancada de Escudo | `heal_buff` | `anim_30FPS_FA01_03_Punch` | `slash_physical` | — | REVISAR (heal_buff vs slash_physical) |
| Cerys an Craite | 3 | Brado do Clã an Craite | `heal_buff` | `anim_Howl` | `arcane_magic` | — | REVISAR (heal_buff vs arcane_magic) |
| Cerys an Craite | 4 | Parede de Escudos | `heal_buff` | `anim_30FPS_FA01_08_Shield` | `heal_buff` | — | OK |
| Cerys an Craite | 5 | Investida de Ard Skellig | `slash_physical` | `anim_SlashSpecial1` | `slash_physical` | — | OK |
| Cerys an Craite | 6 | Postura da Rainha | `other` | `anim_30FPS_FA01_09_Barrier` | `heal_buff` | — | OK |
| Cerys an Craite | 7 | Quebra-Elmo | `slash_physical` | `anim_HitSpecial2` | `slash_physical` | — | OK |
| Cerys an Craite | 8 | Fúria dos Mares do Norte | `slash_physical` | `anim_SlashSpecial3` | `slash_physical` | — | OK |
| Cirilla (Ciri) | 2 | Piscar (Blink) | `slash_physical` | `anim_SlashPhoton` | `slash_physical` | — | OK |
| Cirilla (Ciri) | 3 | Corte de Sangue Ancestral | `dark_blood` | `anim_SlashSpecial2` | `slash_physical` | — | REVISAR (dark_blood vs slash_physical) |
| Cirilla (Ciri) | 4 | Passos Espelhados | `slash_physical` | `anim_30FPS_FA01_06_Shimmer` | `other` | — | REVISAR (slash_physical vs other) |
| Cirilla (Ciri) | 5 | Ruptura de Lara Dorren | `other` | `anim_30FPS_FA01_10_Burst` | `other` | — | OK |
| Cirilla (Ciri) | 6 | Foco de Kaer Morhen | `other` | `anim_30FPS_FA01_04_Buff` | `heal_buff` | — | OK |
| Cirilla (Ciri) | 7 | Grito da Fonte | `slash_physical` | `anim_Sonic` | `other` | — | REVISAR (slash_physical vs other) |
| Cirilla (Ciri) | 8 | Senhora do Tempo e Espaço | `slash_physical` | `anim_Special3` | `other` | — | REVISAR (slash_physical vs other) |
| Dandelion (Jaskier) | 2 | Trova do Lobo Branco | `heal_buff` | `anim_StateUp1` | `other` | — | REVISAR (heal_buff vs other) |
| Dandelion (Jaskier) | 3 | Sátira de Oxenfurt | `other` | `anim_30FPS_FA01_05_Debuff` | `heal_buff` | — | OK |
| Dandelion (Jaskier) | 4 | Retirada Estratégica | `other` | `anim_Wind2` | `other` | — | OK |
| Dandelion (Jaskier) | 5 | Crescendo do Camaleão | `arcane_magic` | `anim_Sonic` | `other` | — | REVISAR (arcane_magic vs other) |
| Dandelion (Jaskier) | 6 | Canção da Taverna | `heal_buff` | `anim_Recovery2` | `other` | — | REVISAR (heal_buff vs other) |
| Dandelion (Jaskier) | 7 | Punhal na Manga | `slash_physical` | `anim_30FPS_FA01_02_Thrust` | `slash_physical` | — | OK |
| Dandelion (Jaskier) | 8 | Balada Imortal | `heal_buff` | `anim_Holy3` | `heal_buff` | — | OK |
| Dettlaff van der Eretein | 2 | Passo de Névoa | `other` | `anim_Mist` | `other` | — | OK |
| Dettlaff van der Eretein | 3 | Nuvem de Morcegos | `dark_blood` | `pvfx:custom/bat-swarm` | `dark_blood` | — | OK |
| Dettlaff van der Eretein | 4 | Prisão de Sangue | `dark_blood` | `anim_Darkness3` | `dark_blood` | — | OK |
| Dettlaff van der Eretein | 5 | Mergulho da Besta | `projectiles` | `anim_ClawSpecial1` | `slash_physical` | — | REVISAR (projectiles vs slash_physical) |
| Dettlaff van der Eretein | 6 | Sede do Ancião | `heal_buff` | `anim_Absorb` | `other` | — | REVISAR (heal_buff vs other) |
| Dettlaff van der Eretein | 7 | Uivo de Beauclair | `heal_buff` | `anim_Howl` | `arcane_magic` | — | REVISAR (heal_buff vs arcane_magic) |
| Dettlaff van der Eretein | 8 | Forma Bestial de Beauclair | `other` | `anim_ClawSpecial2` | `slash_physical` | — | OK |
| Eskel | 2 | Sinal Igni: Fagulha | `fire` | `anim_Fire1` | `fire` | — | OK |
| Eskel | 3 | Sinal Aard: Empurrão | `arcane_magic` | `anim_Wind3` | `other` | — | REVISAR (arcane_magic vs other) |
| Eskel | 4 | Sinal Quen: Égide | `heal_buff` | `anim_30FPS_FA01_08_Shield` | `heal_buff` | — | OK |
| Eskel | 5 | Sinal Yrden: Armadilha | `arcane_magic` | `anim_Magic1` | `arcane_magic` | — | OK |
| Eskel | 6 | Vigor do Grifo | `heal_buff` | `anim_Recovery1` | `other` | — | REVISAR (heal_buff vs other) |
| Eskel | 7 | Aparar de Mestre | `slash_physical` | `anim_30FPS_FA01_09_Barrier` | `heal_buff` | — | REVISAR (slash_physical vs heal_buff) |
| Eskel | 8 | Sinal Axii: Domínio da Batalha | `heal_buff` | `anim_StateChaos` | `other` | — | REVISAR (heal_buff vs other) |
| Filippa Eilhart | 2 | Mergulho da Coruja Mágica | `arcane_magic` | `pvfx:custom/arcane-owl` | `arcane_magic` | — | OK |
| Filippa Eilhart | 3 | Prisão de Cristal | `other` | `anim_Magic2` | `arcane_magic` | — | OK |
| Filippa Eilhart | 4 | Forma de Coruja | `arcane_magic` | `anim_Wind2` | `other` | — | REVISAR (arcane_magic vs other) |
| Filippa Eilhart | 5 | Conjurar Coruja Arcana | `arcane_magic` | `pvfx:custom/arcane-owl` | `arcane_magic` | — | OK |
| Filippa Eilhart | 6 | Proteção de Rubi | `heal_buff` | `anim_30FPS_FA01_09_Barrier` | `heal_buff` | — | OK |
| Filippa Eilhart | 7 | Dominação da Loja | `other` | `anim_StateSilent` | `other` | — | OK |
| Filippa Eilhart | 8 | Ira da Loja das Feiticeiras | `lightning` | `anim_Light4` | `heal_buff` | — | REVISAR (lightning vs heal_buff) |
| Fringilla Vigo | 2 | Chama Negra de Nilfgaard | `fire` | `anim_Darkness2` | `dark_blood` | — | REVISAR (fire vs dark_blood) |
| Fringilla Vigo | 3 | Miragem de Stygga | `arcane_magic` | `anim_StateDark` | `dark_blood` | — | REVISAR (arcane_magic vs dark_blood) |
| Fringilla Vigo | 4 | Véu da Ilusionista | `slash_physical` | `anim_Mist` | `other` | — | REVISAR (slash_physical vs other) |
| Fringilla Vigo | 5 | Estilhaços de Toussaint | `arcane_magic` | `pvfx:custom/shattering-mirror` | `other` | — | REVISAR (arcane_magic vs other) |
| Fringilla Vigo | 6 | Ressonância Sombria | `slash_physical` | `anim_Curse` | `dark_blood` | — | REVISAR (slash_physical vs dark_blood) |
| Fringilla Vigo | 7 | Distorção Espacial | `arcane_magic` | `anim_Darkness4` | `dark_blood` | — | REVISAR (arcane_magic vs dark_blood) |
| Fringilla Vigo | 8 | Labirinto de Espelhos | `other` | `pvfx:custom/shattering-mirror` | `other` | — | OK |
| Geralt de Rívia | 2 | Sinal Igni: Jato de Fogo | `fire` | `anim_Breath` | `other` | — | REVISAR (fire vs other) |
| Geralt de Rívia | 3 | Sinal Aard: Rajada | `ice` | `anim_Wind4` | `other` | — | REVISAR (ice vs other) |
| Geralt de Rívia | 4 | Sinal Quen: Escudo Explosivo | `fire` | `anim_30FPS_FA01_08_Shield` | `heal_buff` | — | REVISAR (fire vs heal_buff) |
| Geralt de Rívia | 5 | Sinal Yrden: Círculo Arcano | `arcane_magic` | `anim_Magic1` | `arcane_magic` | — | OK |
| Geralt de Rívia | 6 | Postura do Lobo Caçador | `heal_buff` | `anim_StateUp1` | `other` | — | REVISAR (heal_buff vs other) |
| Geralt de Rívia | 7 | Sinal Axii: Subjugação Mental | `slash_physical` | `anim_StateChaos` | `other` | — | REVISAR (slash_physical vs other) |
| Geralt de Rívia | 8 | Dilacerar (Rend) | `other` | `anim_SlashSpecial3` | `slash_physical` | — | OK |
| Hjalmar an Craite | 2 | Quebra-Crânio | `slash_physical` | `anim_HitSpecial1` | `slash_physical` | — | OK |
| Hjalmar an Craite | 3 | Arremesso de Machadinha | `other` | `pvfx:custom/throwing-axe` | `slash_physical` | — | OK |
| Hjalmar an Craite | 4 | Salto de Undvik | `slash_physical` | `anim_Earth3` | `other` | — | REVISAR (slash_physical vs other) |
| Hjalmar an Craite | 5 | Ciclone de Aço | `other` | `anim_SlashSpecial2` | `slash_physical` | — | OK |
| Hjalmar an Craite | 6 | Sangue de Skellige | `dark_blood` | `anim_StateUp2` | `other` | — | REVISAR (dark_blood vs other) |
| Hjalmar an Craite | 7 | Ímpeto Temerário | `slash_physical` | `anim_HitSpecial2` | `slash_physical` | — | OK |
| Hjalmar an Craite | 8 | Matador de Gigantes | `slash_physical` | `anim_Earth5` | `other` | — | REVISAR (slash_physical vs other) |
| Iorveth | 2 | Rajada de Flechas | `projectiles` | `pvfx:projectiles/arrow-flight` | `heal_buff` | — | REVISAR (projectiles vs heal_buff) |
| Iorveth | 3 | Flecha Perfurante | `projectiles` | `anim_30FPS_FA01_02_Thrust` | `slash_physical` | — | REVISAR (projectiles vs slash_physical) |
| Iorveth | 4 | Passo do Batedor | `other` | `anim_Wind2` | `other` | — | OK |
| Iorveth | 5 | Armadilha Scoia'tael | `other` | `anim_Earth2` | `other` | — | OK |
| Iorveth | 6 | Marca do Alvo | `other` | `anim_StateDown1` | `other` | — | OK |
| Iorveth | 7 | Chuva Verde | `projectiles` | `anim_Pollen` | `other` | — | REVISAR (projectiles vs other) |
| Iorveth | 8 | Disparo do Comandante | `projectiles` | `anim_Light3` | `heal_buff` | — | REVISAR (projectiles vs heal_buff) |
| Keira Metz | 2 | Barreira Repulsora | `heal_buff` | `anim_30FPS_FA01_10_Burst` | `other` | — | REVISAR (heal_buff vs other) |
| Keira Metz | 3 | Luz da Lâmpada Mágica | `other` | `anim_Flash` | `other` | — | OK |
| Keira Metz | 4 | Esfera de Proteção | `heal_buff` | `anim_30FPS_FA01_09_Barrier` | `heal_buff` | — | OK |
| Keira Metz | 5 | Onda de Repulsão Arcana | `lightning` | `anim_Thunder3` | `lightning` | — | OK |
| Keira Metz | 6 | Bênção de Aretuza | `heal_buff` | `anim_Cure2` | `heal_buff` | — | OK |
| Keira Metz | 7 | Conjurar Aparição Aliada | `other` | `anim_Mist` | `other` | — | OK |
| Keira Metz | 8 | Tempestade da Torre dos Ratos | `lightning` | `anim_Thunder5` | `lightning` | — | OK |
| Lambert | 2 | Virote Explosivo de Besta | `fire` | `anim_Explosion1` | `fire` | — | OK |
| Lambert | 3 | Sinal Aard: Recuo Tático | `arcane_magic` | `anim_Wind3` | `other` | — | REVISAR (arcane_magic vs other) |
| Lambert | 4 | Sinal Quen: Guarda Cínica | `heal_buff` | `anim_30FPS_FA01_08_Shield` | `heal_buff` | — | OK |
| Lambert | 5 | Sinal Yrden: Armadilha | `arcane_magic` | `anim_Magic1` | `arcane_magic` | — | OK |
| Lambert | 6 | Sinal Axii: Isca Mental | `slash_physical` | `anim_StateParalys` | `other` | — | REVISAR (slash_physical vs other) |
| Lambert | 7 | Sinal Igni: Estopim | `fire` | `anim_Fire3` | `fire` | — | OK |
| Lambert | 8 | Saraivada Glacial de Besta | `ice` | `anim_Ice5` | `ice` | — | OK |
| Letho de Gulet | 2 | Sinal Yrden: Sombra da Víbora | `dark_blood` | `anim_Darkness3` | `dark_blood` | — | OK |
| Letho de Gulet | 3 | Sinal Aard: Onda Sísmica | `arcane_magic` | `anim_Earth4` | `other` | — | REVISAR (arcane_magic vs other) |
| Letho de Gulet | 4 | Sinal Quen: Couraça de Obsidiana | `heal_buff` | `anim_30FPS_FA01_09_Barrier` | `heal_buff` | — | OK |
| Letho de Gulet | 5 | Sinal Igni: Fogo de Nilfgaard | `fire` | `anim_Fire2` | `fire` | — | OK |
| Letho de Gulet | 6 | Respiração da Víbora | `heal_buff` | `anim_Recovery1` | `other` | — | REVISAR (heal_buff vs other) |
| Letho de Gulet | 7 | Sinal Axii: Domínio do Regicida | `slash_physical` | `anim_Curse` | `dark_blood` | — | REVISAR (slash_physical vs dark_blood) |
| Letho de Gulet | 8 | Execução do Regicida | `other` | `anim_StateDeath` | `dark_blood` | — | OK |
| Morkvarg | 2 | Mordida Voraz | `heal_buff` | `anim_ClawSpecial1` | `slash_physical` | — | REVISAR (heal_buff vs slash_physical) |
| Morkvarg | 3 | Uivo do Jardim de Freya | `dark_blood` | `anim_Howl` | `arcane_magic` | — | REVISAR (dark_blood vs arcane_magic) |
| Morkvarg | 4 | Salto Predatório | `slash_physical` | `anim_HitSpecial1` | `slash_physical` | — | OK |
| Morkvarg | 5 | Dilaceração Selvagem | `dark_blood` | `anim_ClawSpecial2` | `slash_physical` | — | REVISAR (dark_blood vs slash_physical) |
| Morkvarg | 6 | Faro de Sangue | `dark_blood` | `anim_30FPS_FA01_04_Buff` | `heal_buff` | — | REVISAR (dark_blood vs heal_buff) |
| Morkvarg | 7 | Frenesi Amaldiçoado | `dark_blood` | `anim_SlashSpecial2` | `slash_physical` | — | REVISAR (dark_blood vs slash_physical) |
| Morkvarg | 8 | Transformação: Lobisomem | `heal_buff` | `anim_StateUp2` | `other` | — | REVISAR (heal_buff vs other) |
| Olgierd von Everec | 2 | Corte Ígneo de Iris | `fire` | `anim_SlashFire` | `fire` | — | OK |
| Olgierd von Everec | 3 | Corte Glacial de Iris | `ice` | `anim_SlashIce` | `ice` | — | OK |
| Olgierd von Everec | 4 | Corte Trovejante de Iris | `lightning` | `anim_SlashThunder` | `lightning` | — | OK |
| Olgierd von Everec | 5 | Corte Etéreo de Iris | `slash_physical` | `anim_SlashSpecial2` | `slash_physical` | — | OK |
| Olgierd von Everec | 6 | Aparar Imortal | `heal_buff` | `anim_30FPS_FA01_09_Barrier` | `heal_buff` | — | OK |
| Olgierd von Everec | 7 | Coração de Pedra | `other` | `anim_Earth3` | `other` | — | OK |
| Olgierd von Everec | 8 | Fúria da Iris | `slash_physical` | `anim_SlashSpecial3` | `slash_physical` | — | OK |
| Priscilla | 2 | A Tempestade do Lobo | `lightning` | `anim_Recovery3` | `other` | — | REVISAR (lightning vs other) |
| Priscilla | 3 | Acorde Dissonante | `other` | `anim_Sonic` | `other` | — | OK |
| Priscilla | 4 | Valsa do Palco | `heal_buff` | `anim_30FPS_FA01_06_Shimmer` | `other` | — | REVISAR (heal_buff vs other) |
| Priscilla | 5 | Eco Melancólico | `heal_buff` | `anim_Holy2` | `heal_buff` | — | OK |
| Priscilla | 6 | Harmonia de Novigrad | `heal_buff` | `anim_30FPS_FA01_08_Shield` | `heal_buff` | — | OK |
| Priscilla | 7 | Silêncio do Teatro | `other` | `anim_StateSilent` | `other` | — | OK |
| Priscilla | 8 | Serenata Eterna | `heal_buff` | `anim_Revival2` | `other` | — | REVISAR (heal_buff vs other) |
| Régis | 2 | Garras do Ancião | `dark_blood` | `anim_Claw` | `slash_physical` | — | REVISAR (dark_blood vs slash_physical) |
| Régis | 3 | Contra-Ataque Vampírico | `heal_buff` | `anim_30FPS_FA01_09_Barrier` | `heal_buff` | — | OK |
| Régis | 4 | Forma Etérea | `other` | `anim_Mist` | `other` | — | OK |
| Régis | 5 | Revoada de Morcegos | `dark_blood` | `pvfx:custom/bat-swarm` | `dark_blood` | — | OK |
| Régis | 6 | Transmutação Sanguínea | `heal_buff` | `anim_Recovery2` | `other` | — | REVISAR (heal_buff vs other) |
| Régis | 7 | Transfusão Sanguínea | `heal_buff` | `anim_Absorb` | `other` | — | REVISAR (heal_buff vs other) |
| Régis | 8 | Frenesi de Tesham Mutna | `heal_buff` | `anim_Darkness5` | `dark_blood` | — | REVISAR (heal_buff vs dark_blood) |
| Saskia | 2 | Sopro Flamejante | `fire` | `anim_Breath` | `other` | — | REVISAR (fire vs other) |
| Saskia | 3 | Investida da Serpe | `slash_physical` | `anim_SlashFire` | `fire` | — | REVISAR (slash_physical vs fire) |
| Saskia | 4 | Golpe de Cauda | `slash_physical` | `anim_Earth4` | `other` | — | REVISAR (slash_physical vs other) |
| Saskia | 5 | Escamas Ancestrais | `other` | `anim_30FPS_FA01_08_Shield` | `heal_buff` | — | OK |
| Saskia | 6 | Rugido da Dragonesa | `other` | `anim_Howl` | `arcane_magic` | — | OK |
| Saskia | 7 | Chuva de Brasas | `fire` | `anim_Fire3` | `fire` | — | OK |
| Saskia | 8 | Fúria de Saesenthessis | `fire` | `anim_Explosion2` | `fire` | — | OK |
| Shani | 2 | Curativo de Campo | `poison` | `anim_30FPS_FA01_07_Cure` | `heal_buff` | — | REVISAR (poison vs heal_buff) |
| Shani | 3 | Golpe Arterial | `poison` | `anim_HitSpecial1` | `slash_physical` | — | REVISAR (poison vs slash_physical) |
| Shani | 4 | Tenda de Socorros | `other` | `anim_Cure3` | `heal_buff` | — | OK |
| Shani | 5 | Lâmina Tóxica | `poison` | `anim_StatePoison` | `poison` | — | OK |
| Shani | 6 | Sutura de Emergência | `heal_buff` | `anim_Cure4` | `heal_buff` | — | OK |
| Shani | 7 | Execução Cirúrgica | `poison` | `anim_SlashSpecial1` | `slash_physical` | — | REVISAR (poison vs slash_physical) |
| Shani | 8 | Milagre de Brenna | `heal_buff` | `anim_Holy5` | `heal_buff` | — | OK |
| Sigismund Dijkstra | 2 | Marca da Inteligência | `other` | `anim_StateDown1` | `other` | — | OK |
| Sigismund Dijkstra | 3 | Pó Cegante de Novigrad | `other` | `anim_StateDark` | `dark_blood` | — | OK |
| Sigismund Dijkstra | 4 | Suborno Tático | `slash_physical` | `anim_StateChaos` | `other` | — | REVISAR (slash_physical vs other) |
| Sigismund Dijkstra | 5 | Armadilha da Casa de Banhos | `other` | `anim_Explosion1` | `fire` | — | OK |
| Sigismund Dijkstra | 6 | Concentração Tática | `other` | `anim_30FPS_FA01_04_Buff` | `heal_buff` | — | OK |
| Sigismund Dijkstra | 7 | Pacto de Guarda-Costas | `other` | `anim_30FPS_FA01_08_Shield` | `heal_buff` | — | OK |
| Sigismund Dijkstra | 8 | Xeque-Mate Redaniano | `other` | `anim_StickSpecial3` | `other` | — | OK |
| Syanna | 2 | Lâmina Envenenada | `poison` | `anim_StatePoison` | `poison` | — | OK |
| Syanna | 3 | Virote Oculto | `projectiles` | `pvfx:projectiles/poison-dart` | `poison` | — | REVISAR (projectiles vs poison) |
| Syanna | 4 | Névoa das Mil Fábulas | `other` | `anim_Mist` | `other` | — | OK |
| Syanna | 5 | Chuva de Adagas | `dark_blood` | `anim_SlashSpecial1` | `slash_physical` | — | REVISAR (dark_blood vs slash_physical) |
| Syanna | 6 | Fita Encantada | `heal_buff` | `anim_30FPS_FA01_06_Shimmer` | `other` | — | REVISAR (heal_buff vs other) |
| Syanna | 7 | Golpe Traiçoeiro | `slash_physical` | `anim_Darkness3` | `dark_blood` | — | REVISAR (slash_physical vs dark_blood) |
| Syanna | 8 | Vingança do Sol Negro | `poison` | `anim_Darkness5` | `dark_blood` | — | REVISAR (poison vs dark_blood) |
| Triss Merigold | 2 | Labareda de Teméria | `fire` | `anim_HitFire` | `fire` | — | OK |
| Triss Merigold | 3 | Onda Incendiária | `fire` | `anim_Breath` | `other` | — | REVISAR (fire vs other) |
| Triss Merigold | 4 | Escudo de Brasas | `fire` | `anim_30FPS_FA01_08_Shield` | `heal_buff` | — | REVISAR (fire vs heal_buff) |
| Triss Merigold | 5 | Explosão de Sodden | `fire` | `anim_Explosion2` | `fire` | — | OK |
| Triss Merigold | 6 | Cauterização Arcana | `fire` | `anim_Cure1` | `heal_buff` | — | REVISAR (fire vs heal_buff) |
| Triss Merigold | 7 | Passo de Cinzas | `lightning` | `anim_Fire2` | `fire` | — | REVISAR (lightning vs fire) |
| Triss Merigold | 8 | Granizo de Merigold | `lightning` | `anim_Meteor` | `fire` | — | REVISAR (lightning vs fire) |
| Vivienne de Tabris | 2 | Rajada de Toussaint | `fire` | `anim_Wind3` | `other` | — | REVISAR (fire vs other) |
| Vivienne de Tabris | 3 | Dança dos Ventos | `other` | `anim_Wind4` | `other` | — | OK |
| Vivienne de Tabris | 4 | Encanto da Dama | `other` | `anim_Pollen` | `other` | — | OK |
| Vivienne de Tabris | 5 | Maldição do Oriol | `dark_blood` | `anim_Holy1` | `heal_buff` | — | REVISAR (dark_blood vs heal_buff) |
| Vivienne de Tabris | 6 | Plumas Cortantes | `other` | `anim_Light2` | `heal_buff` | — | OK |
| Vivienne de Tabris | 7 | Véu da Brisa | `heal_buff` | `anim_30FPS_FA01_09_Barrier` | `heal_buff` | — | OK |
| Vivienne de Tabris | 8 | Tempestade Dourada | `lightning` | `anim_Wind5` | `other` | — | REVISAR (lightning vs other) |
| Vlodimir von Everec | 2 | Atravessar Corpos | `other` | `anim_Mist` | `other` | — | OK |
| Vlodimir von Everec | 3 | Galanteio Provocador | `heal_buff` | `anim_StateDown2` | `other` | — | REVISAR (heal_buff vs other) |
| Vlodimir von Everec | 4 | Forma Espectral | `dark_blood` | `anim_30FPS_FA01_06_Shimmer` | `other` | — | REVISAR (dark_blood vs other) |
| Vlodimir von Everec | 5 | Dança das Bodas | `slash_physical` | `anim_SlashPhoton` | `slash_physical` | — | OK |
| Vlodimir von Everec | 6 | Lâmina Fantasma | `dark_blood` | `anim_SlashSpecial1` | `slash_physical` | — | REVISAR (dark_blood vs slash_physical) |
| Vlodimir von Everec | 7 | Sopro do Além | `dark_blood` | `anim_Ice3` | `ice` | — | REVISAR (dark_blood vs ice) |
| Vlodimir von Everec | 8 | Assombração dos Von Everec | `dark_blood` | `anim_Darkness5` | `dark_blood` | — | OK |
| Yennefer de Vengerberg | 2 | Corvo de Obsidiana | `dark_blood` | `pvfx:custom/obsidian-raven` | `dark_blood` | — | OK |
| Yennefer de Vengerberg | 3 | Maldição de Vengerberg | `dark_blood` | `anim_Curse` | `dark_blood` | — | OK |
| Yennefer de Vengerberg | 4 | Portal de Aretuza | `lightning` | `anim_Magic2` | `arcane_magic` | — | REVISAR (lightning vs arcane_magic) |
| Yennefer de Vengerberg | 5 | Onda Telecinética | `arcane_magic` | `anim_30FPS_FA01_10_Burst` | `other` | — | REVISAR (arcane_magic vs other) |
| Yennefer de Vengerberg | 6 | Explosão do Caos | `fire` | `anim_Darkness4` | `dark_blood` | — | REVISAR (fire vs dark_blood) |
| Yennefer de Vengerberg | 7 | Rito Necromântico | `dark_blood` | `anim_Absorb` | `other` | — | REVISAR (dark_blood vs other) |
| Yennefer de Vengerberg | 8 | Fúria da Estrela de Obsidiana | `lightning` | `anim_Thunder5` | `lightning` | — | OK |
| Zoltan Chivay | 2 | Quebra-Escudos | `heal_buff` | `anim_HitSpecial2` | `slash_physical` | — | REVISAR (heal_buff vs slash_physical) |
| Zoltan Chivay | 3 | Brado de Mahakam | `heal_buff` | `anim_Howl` | `arcane_magic` | — | REVISAR (heal_buff vs arcane_magic) |
| Zoltan Chivay | 4 | Investida Anã | `slash_physical` | `anim_HitSpecial1` | `slash_physical` | — | OK |
| Zoltan Chivay | 5 | Giro da Sihil | `slash_physical` | `anim_SlashSpecial2` | `slash_physical` | — | OK |
| Zoltan Chivay | 6 | Juramento de Mahakam | `heal_buff` | `anim_StateUp2` | `other` | — | REVISAR (heal_buff vs other) |
| Zoltan Chivay | 7 | Arremesso de Machadinha | `other` | `pvfx:custom/throwing-axe` | `slash_physical` | — | OK |
| Zoltan Chivay | 8 | Linha de Frente da Companhia Livre | `heal_buff` | `anim_Earth5` | `other` | — | REVISAR (heal_buff vs other) |

**Resumo:** 95 alinhadas / 87 para revisar.
