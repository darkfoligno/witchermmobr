# CATÁLOGO COMPLETO DE ITENS & ESCALA VISUAL DE HERÓIS, MONSTROS E FAUNA
> Gerado diretamente de `database/local.db` e `public/sprites_padronizados/sprites_manifest.json` em 2026-12-06T16:45:19.496Z.

## 1. ESCALA VISUAL PADRÃO DOS 23 HERÓIS

> No cliente (`GameScene.js` / `sprites_manifest.json`), a escala padrão de spritesheets HD (256×256 por quadro) para heróis é **`0.32`** (~82 px na tela), podendo variar conforme `sprites_manifest.json`.

| ID | Herói | Arquétipo | `sprite_key` | Escala Visual (`sprites_manifest`) | Tamanho Aprox. na Tela (frame 256px) |
| :--- | :--- | :--- | :--- | :---: | :---: |
| `cerys` | **Cerys an Craite** | Bruxo Combatente | `cerys` | **`0.28`** | ~72×72 px |
| `ciri` | **Cirilla (Ciri)** | Assassina Glass Cannon | `ciri` | **`0.28`** | ~72×72 px |
| `dandelion` | **Dandelion (Jaskier)** | Bardo de Buffs / Suporte | `dandelion` | **`0.28`** | ~72×72 px |
| `dettlaff` | **Dettlaff van der Eretein** | Vampiro Superior | `dettlaff` | **`0.28`** | ~72×72 px |
| `dijkstra` | **Sigismund Dijkstra** | Estrategista e Sabotador | `dijkstra` | **`0.28`** | ~72×72 px |
| `eskel` | **Eskel** | Bruxo Tanque / Defensivo | `eskel` | **`0.28`** | ~72×72 px |
| `filippa` | **Filippa Eilhart** | Feiticeira de Controle | `filippa` | **`0.28`** | ~72×72 px |
| `fringilla` | **Fringilla Vigo** | Feiticeira de Encantamentos | `fringilla` | **`0.28`** | ~72×72 px |
| `geralt` | **Geralt de Rívia** | Bruxo Combatente | `geralt` | **`0.28`** | ~72×72 px |
| `hjalmar` | **Hjalmar an Craite** | Guerreiro Berserker | `hjalmar` | **`0.28`** | ~72×72 px |
| `keira` | **Keira Metz** | Feiticeira do Conselho / Estada das Feiticeiras | `keira` | **`0.28`** | ~72×72 px |
| `lambert` | **Lambert** | Bruxo Ranged / Armadilheiro | `lambert` | **`0.28`** | ~72×72 px |
| `letho` | **Letho de Gulet** | Tanque e Destruidor | `letho` | **`0.28`** | ~72×72 px |
| `morkvarg` | **Morkvarg** | Predador Amaldiçoado | `morkvarg` | **`0.28`** | ~72×72 px |
| `olgierd` | **Olgierd von Everec** | Espadachim Implacável | `olgierd` | **`0.28`** | ~72×72 px |
| `priscilla` | **Priscilla** | Trovadora de Suporte | `priscilla` | **`0.28`** | ~72×72 px |
| `regis` | **Régis** | Vampiro Superior e Alquimista | `regis` | **`0.28`** | ~72×72 px |
| `shani` | **Shani** | Médica de Campo / Suporte | `shani` | **`0.28`** | ~72×72 px |
| `syanna` | **Syanna** | Duelista Ardilosa | `syanna` | **`0.28`** | ~72×72 px |
| `triss` | **Triss Merigold** | Maga Piromante / Suporte | `triss` | **`0.28`** | ~72×72 px |
| `vlodimir` | **Vlodimir von Everec** | Duelista Aristocrático | `vlodimir` | **`0.28`** | ~72×72 px |
| `yennefer` | **Yennefer de Vengerberg** | Arquimaga Canônica | `yennefer` | **`0.28`** | ~72×72 px |
| `zoltan` | **Zoltan Chivay** | Guerreiro Anão Tanque | `zoltan` | **`0.24`** | ~61×61 px |

## 2. ESCALA VISUAL DOS 37 MONSTROS, BOSSES E FAUNA

| ID / Código | Nome | Nv | Tipo | Boss? | Escala no Banco (`monsters.scale`) | Escala Manifesto | Frame (`W×H`) | Tamanho Aprox. na Tela |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `grifo` | 👑 Grifo (Boss) | 7 | `hybrid` | Sim | **`0.59`** | `0.48` | 256×256 | ~151×151 px |
| `damadapeste` | 👑 Dama da Peste (Boss) | 13 | `specter` | Sim | **`0.48`** | `0.48` | 256×256 | ~123×123 px |
| `jenny_dos_bosques` | 👑 Jenny dos Bosques (Boss) | 20 | `specter` | Sim | **`0.52`** | `0.52` | 256×256 | ~133×133 px |
| `cocatriz` | 👑 Cocatriz (Boss) | 28 | `draconid` | Sim | **`0.52`** | `0.52` | 256×256 | ~133×133 px |
| `bruxasepulcral` | 👑 Bruxa Sepulcral (Boss) | 37 | `necrophage` | Sim | **`0.52`** | `0.52` | 32×48 | ~17×25 px |
| `aracnaquintinosa` | 👑 Aracna Quitinosa (Mini-Boss) | 44 | `insectoid` | Sim | **`0.36`** | `0.34` | 32×48 | ~12×17 px |
| `arachna` | 👑 Aracna Venenosa (Mini-Boss) | 45 | `insectoid` | Sim | **`0.34`** | `0.34` | 256×256 | ~87×87 px |
| `ekkimu` | 👑 Ekkimu (Boss) | 45 | `vampire` | Sim | **`0.52`** | `0.52` | 32×48 | ~17×25 px |
| `harrisi` | 👑 Harrisi (Boss) | 47 | `insectoid` | Sim | **`0.52`** | `0.52` | 256×256 | ~133×133 px |
| `liche` | 👑 Liche  (Boss) | 55 | `relict` | Sim | **`0.52`** | `0.52` | 256×256 | ~133×133 px |
| `fiend` | 👑 Demônio — Fiend (Boss) | 60 | `relict` | Sim | **`0.52`** | `0.52` | 256×256 | ~133×133 px |
| `fetulho` | 👑 Fetulho (Boss) | 66 | `necrophage` | Sim | **`0.52`** | `0.52` | 256×256 | ~133×133 px |
| `nithral` | 👑 Nithral — Guerreiro da Caçada (Boss) | 72 | `elementa` | Sim | **`0.56`** | `0.56` | 256×256 | ~143×143 px |
| `ovelha` | Ovelha | 1 | `beast` | Não | **`1`** | `1` | 32×32 | ~32×32 px |
| `porco` | Porco | 1 | `beast` | Não | **`1`** | `1` | 32×32 | ~32×32 px |
| `vaca` | Vaca | 1 | `beast` | Não | **`1`** | `1` | 40×40 | ~40×40 px |
| `lobo` | Lobo Selvagem | 2 | `beast` | Não | **`0.31`** | `0.34` | 256×256 | ~79×79 px |
| `rato` | Rato | 2 | `beast` | Não | **`0.85`** | `0.45` | 32×32 | ~27×27 px |
| `urso` | Urso | 5 | `beast` | Não | **`0.42`** | `0.42` | 256×256 | ~108×108 px |
| `afogador` | Afogador | 6 | `necrophage` | Não | **`0.27`** | `0.34` | 256×256 | ~69×69 px |
| `aparicao` | Aparição | 9 | `specter` | Não | **`0.31`** | `0.34` | 256×256 | ~79×79 px |
| `barghest` | Barghest | 15 | `specter` | Não | **`0.34`** | `0.34` | 32×48 | ~11×16 px |
| `harpia` | Harpia | 17 | `hybrid` | Não | **`0.34`** | `0.34` | 256×256 | ~87×87 px |
| `carnical` | Carniçal | 20 | `necrophage` | Não | **`0.34`** | `0.34` | 256×256 | ~87×87 px |
| `barroso` | Barroso (Mucknixer) | 25 | `necrophage` | Não | **`0.34`** | `0.34` | 32×48 | ~11×16 px |
| `carnical_atroz` | Carniçal Atroz | 30 | `necrophage` | Não | **`0.36`** | `0.34` | 256×256 | ~92×92 px |
| `gargula` | Gárgula | 33 | `construct` | Não | **`0.44`** | `0.44` | 256×256 | ~113×113 px |
| `nekker` | Nekker | 38 | `ogroid` | Não | **`0.32`** | `0.34` | 32×48 | ~10×15 px |
| `cerberus_cacada` | Cão da Caçada Selvagem | 40 | `elementa` | Não | **`0.36`** | `0.36` | 256×256 | ~92×92 px |
| `golem` | Golem | 40 | `construct` | Não | **`0.5`** | `0.5` | 256×256 | ~128×128 px |
| `pantera` | Pantera Negra | 40 | `beast` | Não | **`0.34`** | `0.34` | 32×48 | ~11×16 px |
| `sucubo` | Súcubo | 47 | `relict` | Não | **`0.5`** | `0.52` | 32×48 | ~16×24 px |
| `endriuga` | Endriúga | 48 | `insectoid` | Não | **`0.38`** | `0.34` | 256×256 | ~97×97 px |
| `bruxaquatica` | Bruxa Aquática | 51 | `necrophage` | Não | **`0.34`** | `0.34` | 256×256 | ~87×87 px |
| `guerreiroendriuga` | Guerreiro Endriúga | 51 | `insectoid` | Não | **`0.36`** | `0.34` | 32×48 | ~12×17 px |
| `necroso` | Necroso | 56 | `necrophage` | Não | **`0.34`** | `0.34` | 256×256 | ~87×87 px |
| `aparicaonoturna` | Aparição Noturna | 58 | `specter` | Não | **`0.4`** | `0.4` | 256×256 | ~102×102 px |

## 3. LISTA COMPLETA DE TODOS OS 274 ITENS DO BANCO DE DADOS (`items`)

| # | ID | Nome | Tipo | Slot (`equip_slot`) | Raridade | Valor | Bônus (`stat_bonus`) | Ícone |
| :---: | :--- | :--- | :---: | :---: | :---: | :---: | :--- | :--- |
| 1 | `acc_cat_medallion` | **Medalhão da Escola do Gato** | `accessory` | `accessory` | `epic` | 320 | `{"crit_chance":15,"crit_damage":25}` | `/assets/icons/witcher3/icon_tw3_joya_003.png` |
| 2 | `acc_dandelion_luck` | **Amuleto da Sorte de Dandelion** | `accessory` | `accessory` | `epic` | 450 | `{"evasion":15,"drop_rarity":25}` | `/assets/icons/witcher3/icon_tw3_joya_015.png` |
| 3 | `acc_griffin_medallion` | **Medalhão da Escola do Grifo** | `accessory` | `accessory` | `epic` | 320 | `{"matk":20,"energy_regen":8}` | `/assets/icons/witcher3/icon_tw3_joya_018.png` |
| 4 | `acc_wolf_medallion` | **Medalhão da Escola do Lobo** | `accessory` | `accessory` | `epic` | 350 | `{"atk":12,"matk":12,"detect_range":200}` | `/assets/icons/witcher3/icon_tw3_joya_013.png` |
| 5 | `acc_beauclair_gold_pendant` | **Pingente de Ouro de Beauclair** | `accessory` | `accessory` | `legendary` | 750 | `{"atk":10,"matk":10,"def":10,"hp_regen":15}` | `/assets/icons/witcher3/icon_tw3_joya_013.png` |
| 6 | `acc_obsidian_star` | **Estrela de Obsidiana** | `accessory` | `accessory` | `legendary` | 950 | `{"matk":40,"energy":80,"magic_pierce":20}` | `/assets/icons/witcher3/icon_tw3_joya_018.png` |
| 7 | `acc_aretuza_sapphire` | **Colar de Safira de Aretuza** | `accessory` | `accessory` | `rare` | 380 | `{"energy_regen":12,"magicDef":25}` | `/assets/icons/witcher3/icon_tw3_joya_004.png` |
| 8 | `acc_charm_ring_novigrad` | **Anel de Charme de Novigrad** | `accessory` | `accessory` | `rare` | 270 | `{"vendor_discount":15,"energy_regen":6}` | `/assets/icons/witcher3/icon_tw3_joya_019.png` |
| 9 | `acc_dimeritium_ring` | **Anel de Dimétrio Selado** | `accessory` | `accessory` | `rare` | 310 | `{"magicDef":35}` | `/assets/icons/witcher3/icon_tw3_joya_008.png` |
| 10 | `acc_eye_nehaleni` | **Olho de Nehaleni** | `accessory` | `accessory` | `rare` | 400 | `{"dispel_illusion":true,"detect_range":250}` | `/assets/icons/witcher3/icon_tw3_joya_024.png` |
| 11 | `acc_flaming_rose_brooch` | **Broche da Ordem da Rosa Flamejante** | `accessory` | `accessory` | `rare` | 260 | `{"def":15,"burn_resist":40}` | `/assets/icons/witcher3/icon_tw3_joya_007.png` |
| 12 | `acc_heron_feather` | **Broche de Pena de Garça** | `accessory` | `accessory` | `rare` | 310 | `{"buff_potency":25}` | `/assets/icons/witcher3/icon_tw3_joya_010.png` |
| 13 | `acc_mahakam_iron_charm` | **Amuleto de Ferro de Mahakam** | `accessory` | `accessory` | `rare` | 290 | `{"hp":140,"debuffResistance":20}` | `/assets/icons/witcher3/icon_tw3_joya_005.png` |
| 14 | `acc_skellige_talisman` | **Talismã de Guerra de Skellige** | `accessory` | `accessory` | `rare` | 280 | `{"low_hp_damage":35}` | `/assets/icons/witcher3/icon_tw3_joya_016.png` |
| 15 | `acc_temeria_signet` | **Anel de Sinete de Teméria** | `accessory` | `accessory` | `rare` | 250 | `{"physAtk":10,"gold_boost":25}` | `/assets/icons/witcher3/icon_tw3_joya_013.png` |
| 16 | `mount_saddlebags` | **Alforjes de Carpeado** | `accessory` | `accessory` | `rare` | 180 | `{"inventory_slots":20}` | `/assets/icons/witcher3/icon_tw3_joya_017.png` |
| 17 | `trophy_griffin` | **Troféu de Grifo** | `accessory` | `accessory` | `rare` | 200 | `{"exp_boost":10,"dismember_chance":10}` | `/assets/icons/witcher3/icon_tw3_joya_016.png` |
| 18 | `trophy_leshen` | **Troféu de Leshen** | `accessory` | `accessory` | `rare` | 220 | `{"herb_find":15}` | `/assets/icons/witcher3/icon_tw3_joya_002.png` |
| 19 | `trophy_wyvern` | **Troféu de Wyvern** | `accessory` | `accessory` | `rare` | 210 | `{"gold_boost":10}` | `/assets/icons/witcher3/icon_tw3_joya_007.png` |
| 20 | `arm_ban_ard_tunic` | **Túnica de Ban Ard** | `armor` | `armor` | `common` | 160 | `{"def":14,"magicDef":22,"energy":40}` | `/assets/icons/witcher3/icon_tw3_coraza_001.png` |
| 21 | `arm_hunter_leather` | **Gibão de Couro de Caçador** | `armor` | `armor` | `common` | 90 | `{"def":12,"hp":40}` | `/assets/icons/witcher3/icon_tw3_coraza_034.png` |
| 22 | `arm_traveling_bard` | **Casaco de Bardo Viajante** | `armor` | `armor` | `common` | 150 | `{"def":15,"energy_regen":12,"moveSpeed":10}` | `/assets/icons/witcher3/icon_tw3_coraza_009.png` |
| 23 | `arm_aretuza_silk` | **Vestes de Seda de Aretuza** | `armor` | `armor` | `epic` | 420 | `{"def":20,"matk":35,"magicDef":35}` | `/assets/icons/witcher3/icon_tw3_coraza_031.png` |
| 24 | `arm_bear_school` | **Armadura da Escola do Urso** | `armor` | `armor` | `epic` | 520 | `{"def":55,"hp":280,"debuffResistance":25}` | `/assets/icons/witcher3/icon_tw3_coraza_055.png` |
| 25 | `arm_beauclair_gala` | **Traje de Gala de Beauclair** | `armor` | `armor` | `epic` | 720 | `{"def":26,"aggro_reduction":40,"group_buff":20}` | `/assets/icons/witcher3/icon_tw3_coraza_029.png` |
| 26 | `arm_cat_school` | **Armadura da Escola do Gato** | `armor` | `armor` | `epic` | 450 | `{"def":25,"crit_chance":20,"energy_regen":10,"atk":22}` | `/assets/icons/witcher3/icon_tw3_coraza_012.png` |
| 27 | `arm_griffin_school` | **Armadura da Escola do Grifo** | `armor` | `armor` | `epic` | 460 | `{"def":32,"matk":30,"energy":50}` | `/assets/icons/witcher3/icon_tw3_coraza_056.png` |
| 28 | `arm_vengerberg_velvet` | **Manto de Veludo de Vengerberg** | `armor` | `armor` | `epic` | 780 | `{"def":28,"matk":55,"crit_magic":25,"magicDef":45}` | `/assets/icons/witcher3/icon_tw3_coraza_036.png` |
| 29 | `arm_wolf_school` | **Armadura da Escola do Lobo** | `armor` | `armor` | `epic` | 480 | `{"def":35,"atk":15,"matk":15,"hp":120}` | `/assets/icons/witcher3/icon_tw3_coraza_006.png` |
| 30 | `item_witcher_armor` | **Vestimenta Encantada de Batalha** | `armor` | `vestimenta` | `epic` | 400 | `{"defense": 18, "hp": 120}` | `/assets/icons/witcher3/icon_tw3_coraza_001.png` |
| 31 | `arm_toussaint_knight` | **Armadura de Cavaleiro de Toussaint** | `armor` | `armor` | `legendary` | 950 | `{"def":65,"hp":350,"magicDef":25}` | `/assets/icons/witcher3/icon_tw3_coraza_039.png` |
| 32 | `item_wolf_amulet` | **Amuleto de Safira Antiga** | `armor` | `acessorio_2` | `legendary` | 800 | `{"defense": 8, "attack": 10, "energy": 50}` | `/assets/icons/witcher3/icon_tw3_joya_006.png` |
| 33 | `arm_nilfgaard_black` | **Armadura Negra Nilfgaardiana** | `armor` | `armor` | `rare` | 290 | `{"def":42,"hp":140,"knockback_resist":30}` | `/assets/icons/witcher3/icon_tw3_coraza_043.png` |
| 34 | `arm_novigrad_alchemist` | **Vestes de Alquimista de Novigrad** | `armor` | `armor` | `rare` | 230 | `{"def":20,"poison_resist":40,"potion_duration":30}` | `/assets/icons/witcher3/icon_tw3_coraza_048.png` |
| 35 | `arm_oxenfurt_doublet` | **Gibão de Veludo de Oxenfurt** | `armor` | `armor` | `rare` | 340 | `{"def":22,"evasion":15,"aura_range":25}` | `/assets/icons/witcher3/icon_tw3_coraza_015.png` |
| 36 | `arm_temerian_chainmail` | **Cota de Malha Temeriana** | `armor` | `armor` | `rare` | 180 | `{"def":24,"hp":80}` | `/assets/icons/witcher3/icon_tw3_coraza_026.png` |
| 37 | `item_griffin_trophy` | **Talismã de Fênix Dourada** | `armor` | `acessorio_3` | `rare` | 250 | `{"attack":10,"defense":10}` | `/assets/icons/witcher3/icon_tw3_joya_008.png` |
| 38 | `item_hunter_boots` | **Botas de Andarilho dos Reinos** | `armor` | `botas` | `rare` | 55 | `{"defense":8,"hp":50}` | `/assets/icons/witcher3/icon_tw3_botas_027.png` |
| 39 | `item_hunter_gloves` | **Luvas de Couro & Seda Arcana** | `armor` | `luvas` | `rare` | 50 | `{"attack":5,"defense":4}` | `/assets/icons/witcher3/icon_tw3_guantes_005.png` |
| 40 | `item_leather_helm` | **Diadema Místico de Ametista** | `armor` | `acessorio_1` | `rare` | 45 | `{"defense":6,"hp":40}` | `/assets/icons/witcher3/icon_tw3_gema_004.png` |
| 41 | `item_silver_ring` | **Anel de Rubi de Kaedwen** | `armor` | `acessorio_1` | `rare` | 250 | `{"energy": 40}` | `/assets/icons/witcher3/icon_tw3_joya_021.png` |
| 42 | `bomb_grapeshot` | **Metralha** | `bomb` | `consumable` | `common` | 100 | `{"phys_burst":220}` | `/assets/icons/witcher3/icon_tw3_bomba_009.png` |
| 43 | `bomb_dimeritium` | **Bomba de Dimétrio** | `bomb` | `consumable` | `epic` | 160 | `{"silence_duration":5000}` | `/assets/icons/witcher3/icon_tw3_bomba_014.png` |
| 44 | `bomb_northern_wind` | **Vento do Norte** | `bomb` | `consumable` | `epic` | 150 | `{"freeze_duration":4000,"crit_vuln":50}` | `/assets/icons/witcher3/icon_tw3_bomba_005.png` |
| 45 | `bomb_dancing_star` | **Estrela Dançante** | `bomb` | `consumable` | `rare` | 120 | `{"area_damage":180,"burn_dot":35}` | `/assets/icons/witcher3/icon_tw3_bomba_001.png` |
| 46 | `bomb_devils_puffball` | **Peido-do-Diabo** | `bomb` | `consumable` | `rare` | 120 | `{"poison_dot":40}` | `/assets/icons/witcher3/icon_tw3_bomba_006.png` |
| 47 | `bomb_dragons_dream` | **Sonho do Dragão** | `bomb` | `consumable` | `rare` | 130 | `{"gas_burst":250}` | `/assets/icons/witcher3/icon_tw3_bomba_006.png` |
| 48 | `bomb_moon_dust` | **Poeira Lunar** | `bomb` | `consumable` | `rare` | 140 | `{"anti_invisibility":true}` | `/assets/icons/witcher3/icon_tw3_bomba_004.png` |
| 49 | `bomb_samum` | **Samum** | `bomb` | `consumable` | `rare` | 110 | `{"stun_duration":3500}` | `/assets/icons/witcher3/icon_tw3_bomba_002.png` |
| 50 | `boot_smuggler_novigrad` | **Botas de Contrabandista de Novigrad** | `boots` | `boots` | `common` | 130 | `{"def":9,"out_combat_speed":25,"fall_resist":50}` | `/assets/icons/witcher3/icon_tw3_botas_007.png` |
| 51 | `boot_worn_leather` | **Botas de Couro Gastas** | `boots` | `boots` | `common` | 40 | `{"def":4,"moveSpeed":5}` | `/assets/icons/witcher3/icon_tw3_botas_016.png` |
| 52 | `boot_cat_school` | **Botas da Escola do Gato** | `boots` | `boots` | `epic` | 230 | `{"def":10,"moveSpeed":25,"backstab":20}` | `/assets/icons/witcher3/icon_tw3_botas_009.png` |
| 53 | `boot_obsidian` | **Botas de Obsidiana** | `boots` | `boots` | `epic` | 480 | `{"def":15,"matk":22,"electric_dodge":true}` | `/assets/icons/witcher3/icon_tw3_botas_010.png` |
| 54 | `boot_toussaint_dance` | **Sapatos de Dança de Toussaint** | `boots` | `boots` | `epic` | 310 | `{"def":10,"channel_moveSpeed":30}` | `/assets/icons/witcher3/icon_tw3_botas_005.png` |
| 55 | `boot_wolf_school` | **Botas da Escola do Lobo** | `boots` | `boots` | `epic` | 240 | `{"def":14,"moveSpeed":15,"dodge_cost_reduction":20}` | `/assets/icons/witcher3/icon_tw3_botas_017.png` |
| 56 | `boot_arcane_traveler` | **Botas de Viajante Arcano** | `boots` | `boots` | `rare` | 230 | `{"def":9,"magicDef":20,"spell_speed_boost":15}` | `/assets/icons/witcher3/icon_tw3_botas_005.png` |
| 57 | `boot_aretuza_heels` | **Botas de Salto de Aretuza** | `boots` | `boots` | `rare` | 260 | `{"def":8,"energy_regen":10,"teleport_cd":-15}` | `/assets/icons/witcher3/icon_tw3_botas_024.png` |
| 58 | `boot_enchanted_silk` | **Sapatos de Seda Encantados** | `boots` | `boots` | `rare` | 210 | `{"def":7,"cast_speed":15}` | `/assets/icons/witcher3/icon_tw3_botas_029.png` |
| 59 | `boot_mahakam_heavy` | **Botas Pesadas de Mahakam** | `boots` | `boots` | `rare` | 180 | `{"def":20,"knockback_resist":40}` | `/assets/icons/witcher3/icon_tw3_botas_029.png` |
| 60 | `boot_nilfgaard_cavalry` | **Botas de Cavalaria Nilfgaardiana** | `boots` | `boots` | `rare` | 170 | `{"def":14,"sprint_speed":20}` | `/assets/icons/witcher3/icon_tw3_botas_004.png` |
| 61 | `boot_oxenfurt_suede` | **Botas de Camurça de Oxenfurt** | `boots` | `boots` | `rare` | 150 | `{"def":8,"evasion":18}` | `/assets/icons/witcher3/icon_tw3_botas_021.png` |
| 62 | `boot_redanian_steel` | **Grevas de Aço Redanianas** | `boots` | `boots` | `rare` | 160 | `{"def":16,"hp":60}` | `/assets/icons/witcher3/icon_tw3_botas_023.png` |
| 63 | `boot_skellige_clan` | **Botas de Clã de Skellige** | `boots` | `boots` | `rare` | 150 | `{"def":12,"frost_resist":30}` | `/assets/icons/witcher3/icon_tw3_botas_006.png` |
| 64 | `boot_viper_school` | **Botas da Escola da Víbora** | `boots` | `boots` | `rare` | 220 | `{"def":12,"poison_resist":35,"terrain_immune":true}` | `/assets/icons/witcher3/icon_tw3_botas_023.png` |
| 65 | `ammo_bolt_common` | **Virote Comum de Besta** | `consumable` | `consumable` | `common` | 2 | `{}` | `/assets/icons/witcher3/icon_tw3_comida_061.png` |
| 66 | `food_bread` | **Pão** | `consumable` | `consumable` | `common` | 4 | `{}` | `/assets/icons/witcher3/icon_tw3_comida_011.png` |
| 67 | `food_water` | **Água** | `consumable` | `consumable` | `common` | 2 | `{}` | `/assets/icons/witcher3/icon_tw3_comida_057.png` |
| 68 | `tool_repair_armor` | **Kit de Reparo de Armadura (Oficial)** | `consumable` | `consumable` | `common` | 60 | `{}` | `/assets/icons/witcher3/icon_tw3_comida_021.png` |
| 69 | `tool_repair_weapon` | **Kit de Reparo de Arma (Oficial)** | `consumable` | `consumable` | `common` | 60 | `{}` | `/assets/icons/witcher3/icon_tw3_comida_030.png` |
| 70 | `tool_torch` | **Tocha de Caverna** | `consumable` | `consumable` | `common` | 10 | `{}` | `/assets/icons/witcher3/icon_tw3_comida_045.png` |
| 71 | `item_do_gaunter_01` | **Pacto da Lâmina Carmesim (Pacto)** | `consumable` | `consumable` | `epic` | 120 | `{}` | `/assets/icons/witcher3/icon_tw3_pocion_002.png` |
| 72 | `item_do_gaunter_02` | **Ampulheta de Areia Negra (Pacto)** | `consumable` | `consumable` | `epic` | 120 | `{}` | `/assets/icons/witcher3/icon_tw3_pocion_002.png` |
| 73 | `item_do_gaunter_03` | **Cálice da Lua Sangrenta (Pacto)** | `consumable` | `consumable` | `epic` | 120 | `{}` | `/assets/icons/witcher3/icon_tw3_pocion_002.png` |
| 74 | `item_do_gaunter_04` | **Espelho Partido de O'Dimm (Pacto)** | `consumable` | `consumable` | `epic` | 120 | `{}` | `/assets/icons/witcher3/icon_tw3_pocion_002.png` |
| 75 | `item_do_gaunter_05` | **Moeda de Prata Amaldiçoada (Pacto)** | `consumable` | `consumable` | `epic` | 120 | `{}` | `/assets/icons/witcher3/icon_tw3_pocion_002.png` |
| 76 | `item_do_gaunter_06` | **Vela de Sebo Espectral (Pacto)** | `consumable` | `consumable` | `epic` | 120 | `{}` | `/assets/icons/witcher3/icon_tw3_pocion_002.png` |
| 77 | `item_do_gaunter_07` | **Chave do Sótão Esquecido (Pacto)** | `consumable` | `consumable` | `epic` | 120 | `{}` | `/assets/icons/witcher3/icon_tw3_pocion_002.png` |
| 78 | `item_do_gaunter_08` | **Rosa Seca de Oxenfurt (Pacto)** | `consumable` | `consumable` | `epic` | 120 | `{}` | `/assets/icons/witcher3/icon_tw3_pocion_002.png` |
| 79 | `item_do_gaunter_09` | **Dado Viciado de Mercador (Pacto)** | `consumable` | `consumable` | `epic` | 120 | `{}` | `/assets/icons/witcher3/icon_tw3_pocion_002.png` |
| 80 | `item_do_gaunter_10` | **Pena de Corvo Albino (Pacto)** | `consumable` | `consumable` | `epic` | 120 | `{}` | `/assets/icons/witcher3/icon_tw3_pocion_002.png` |
| 81 | `item_do_gaunter_11` | **Sinete do Pacto Quebrado (Pacto)** | `consumable` | `consumable` | `epic` | 120 | `{}` | `/assets/icons/witcher3/icon_tw3_pocion_002.png` |
| 82 | `item_do_gaunter_12` | **Fragmento de Sino Quebrado (Pacto)** | `consumable` | `consumable` | `epic` | 120 | `{}` | `/assets/icons/witcher3/icon_tw3_pocion_002.png` |
| 83 | `item_do_gaunter_13` | **Retrato Sem Rosto (Pacto)** | `consumable` | `consumable` | `epic` | 120 | `{}` | `/assets/icons/witcher3/icon_tw3_pocion_002.png` |
| 84 | `item_do_gaunter_14` | **Frasco de Sussurros (Pacto)** | `consumable` | `consumable` | `epic` | 120 | `{}` | `/assets/icons/witcher3/icon_tw3_pocion_002.png` |
| 85 | `item_do_gaunter_15` | **Anel de Cinzas Frias (Pacto)** | `consumable` | `consumable` | `epic` | 120 | `{}` | `/assets/icons/witcher3/icon_tw3_pocion_002.png` |
| 86 | `item_do_gaunter_16` | **Bússola Que Aponta Para Trás (Pacto)** | `consumable` | `consumable` | `epic` | 120 | `{}` | `/assets/icons/witcher3/icon_tw3_pocion_002.png` |
| 87 | `item_do_gaunter_17` | **Colher de Pau de O'Dimm (Pacto)** | `consumable` | `consumable` | `epic` | 120 | `{}` | `/assets/icons/witcher3/icon_tw3_pocion_002.png` |
| 88 | `item_do_gaunter_18` | **Contrato em Pergaminho Vivo (Pacto)** | `consumable` | `consumable` | `epic` | 120 | `{}` | `/assets/icons/witcher3/icon_tw3_pocion_002.png` |
| 89 | `item_do_gaunter_19` | **Lágrima Cristalizada (Pacto)** | `consumable` | `consumable` | `epic` | 120 | `{}` | `/assets/icons/witcher3/icon_tw3_pocion_002.png` |
| 90 | `item_do_gaunter_20` | **Relógio de Bolso Parado (Pacto)** | `consumable` | `consumable` | `epic` | 120 | `{}` | `/assets/icons/witcher3/icon_tw3_pocion_002.png` |
| 91 | `ammo_bolt_explosive` | **Virote Explosivo** | `consumable` | `consumable` | `rare` | 18 | `{"explosive_damage":60}` | `/assets/icons/witcher3/icon_tw3_comida_035.png` |
| 92 | `food_wine_toussaint` | **Vinho de Toussaint** | `consumable` | `consumable` | `rare` | 22 | `{}` | `/assets/icons/witcher3/icon_tw3_alcohol_005.png` |
| 93 | `item_gold` | **Coroa Temeriana** | `currency` | `-` | `common` | 1 | `{}` | `/assets/icons/it_gold.png` |
| 94 | `decoct_chort` | **Decocção de Chort** | `elixir` | `consumable` | `epic` | 210 | `{"stun_immunity":true}` | `/assets/icons/witcher3/icon_tw3_pocion_011.png` |
| 95 | `decoct_ekhidna` | **Decocção de Ekhidna** | `elixir` | `consumable` | `epic` | 200 | `{"vigor_heal_convert":15}` | `/assets/icons/witcher3/icon_tw3_pocion_021.png` |
| 96 | `decoct_ekimmara` | **Decocção de Ekimmara** | `elixir` | `consumable` | `epic` | 220 | `{"lifesteal":12}` | `/assets/icons/witcher3/icon_tw3_pocion_019.png` |
| 97 | `decoct_griffin` | **Decocção de Grifo** | `elixir` | `consumable` | `epic` | 210 | `{"stacking_defense":5}` | `/assets/icons/witcher3/icon_tw3_pocion_038.png` |
| 98 | `decoct_succubus` | **Decocção de Súcubo** | `elixir` | `consumable` | `epic` | 240 | `{"progressive_atk":30}` | `/assets/icons/witcher3/icon_tw3_pocion_029.png` |
| 99 | `decoct_troll` | **Decocção de Troll** | `elixir` | `consumable` | `epic` | 250 | `{"hp_regen_constant":20}` | `/assets/icons/witcher3/icon_tw3_pocion_022.png` |
| 100 | `decoct_water_hag` | **Decocção de Bruxa Aquática** | `elixir` | `consumable` | `epic` | 230 | `{"full_hp_damage":50}` | `/assets/icons/witcher3/icon_tw3_pocion_004.png` |
| 101 | `decoct_ancient_leshen` | **Decocção de Leshen Antigo** | `elixir` | `consumable` | `legendary` | 260 | `{"spell_vigor_ramp":8}` | `/assets/icons/witcher3/icon_tw3_pocion_034.png` |
| 102 | `decoct_archgriffin` | **Decocção de Arquigrifo** | `elixir` | `consumable` | `legendary` | 280 | `{"percent_execute":10}` | `/assets/icons/witcher3/icon_tw3_pocion_009.png` |
| 103 | `decoct_arachas` | **Decocção de Arachas** | `elixir` | `consumable` | `rare` | 190 | `{"weight_defense":20}` | `/assets/icons/witcher3/icon_tw3_pocion_004.png` |
| 104 | `decoct_werewolf` | **Decocção de Lobisomem** | `elixir` | `consumable` | `rare` | 180 | `{"sprint_no_cost":true}` | `/assets/icons/witcher3/icon_tw3_pocion_024.png` |
| 105 | `decoct_wyvern` | **Decocção de Wyvern** | `elixir` | `consumable` | `rare` | 220 | `{"streak_attack":25}` | `/assets/icons/witcher3/icon_tw3_pocion_011.png` |
| 106 | `alch_alcohest` | **Alcohest** | `material` | `none` | `common` | 22 | `{}` | `/assets/icons/witcher3/icon_tw3_monstruoso_086.png` |
| 107 | `alch_dwarven_spirit` | **Destilado Anão** | `material` | `none` | `common` | 25 | `{}` | `/assets/icons/witcher3/icon_tw3_monstruoso_091.png` |
| 108 | `alch_saltpeter` | **Salitre** | `material` | `none` | `common` | 30 | `{}` | `/assets/icons/witcher3/icon_tw3_monstruoso_038.png` |
| 109 | `craft_hardened_leather` | **Couro Endurecido** | `material` | `none` | `common` | 28 | `{}` | `/assets/icons/witcher3/icon_tw3_cuero_020.png` |
| 110 | `craft_hardwood` | **Madeira de Lei** | `material` | `none` | `common` | 18 | `{}` | `/assets/icons/witcher3/icon_tw3_monstruoso_010.png` |
| 111 | `craft_linen` | **Fio de Linho** | `material` | `none` | `common` | 8 | `{}` | `/assets/icons/witcher3/icon_tw3_monstruoso_043.png` |
| 112 | `craft_steel_plate` | **Placa de Aço** | `material` | `none` | `common` | 55 | `{}` | `/assets/icons/witcher3/icon_tw3_metal_044.png` |
| 113 | `drop_drowner_brain` | **Cérebro de Afogador** | `material` | `none` | `common` | 18 | `{}` | `/assets/icons/witcher3/icon_tw3_monstruoso_081.png` |
| 114 | `drop_ghoul_blood` | **Sangue de Carniçal** | `material` | `none` | `common` | 22 | `{}` | `/assets/icons/witcher3/icon_tw3_monstruoso_060.png` |
| 115 | `drop_monster_blood` | **Sangue de Monstro** | `material` | `none` | `common` | 35 | `{}` | `/assets/icons/witcher3/icon_tw3_monstruoso_051.png` |
| 116 | `drop_monster_feather` | **Pena de Monstro** | `material` | `none` | `common` | 28 | `{}` | `/assets/icons/witcher3/icon_tw3_monstruoso_060.png` |
| 117 | `drop_nekker_heart` | **Coração de Nekker** | `material` | `none` | `common` | 25 | `{}` | `/assets/icons/witcher3/icon_tw3_monstruoso_029.png` |
| 118 | `drop_poison_gland` | **Glândula de Veneno** | `material` | `none` | `common` | 30 | `{}` | `/assets/icons/witcher3/icon_tw3_monstruoso_028.png` |
| 119 | `herb_arenaria` | **Arenária** | `material` | `none` | `common` | 8 | `{}` | `/assets/icons/witcher3/icon_tw3_monstruoso_084.png` |
| 120 | `herb_blowball` | **Dente-de-Leão Selvagem** | `material` | `none` | `common` | 10 | `{}` | `/assets/icons/witcher3/icon_tw3_monstruoso_044.png` |
| 121 | `herb_buckthorn` | **Sopro-de-Baleia (Buckthorn)** | `material` | `none` | `common` | 15 | `{}` | `/assets/icons/witcher3/icon_tw3_monstruoso_084.png` |
| 122 | `herb_celandine` | **Celandina** | `material` | `none` | `common` | 6 | `{}` | `/assets/icons/witcher3/icon_tw3_monstruoso_041.png` |
| 123 | `herb_ergot` | **Semente de Ergot** | `material` | `none` | `common` | 10 | `{}` | `/assets/icons/witcher3/icon_tw3_hierba_036.png` |
| 124 | `herb_verbena` | **Verbena** | `material` | `none` | `common` | 12 | `{}` | `/assets/icons/witcher3/icon_tw3_monstruoso_014.png` |
| 125 | `herb_white_myrtle` | **Pétalas de Murta Branca** | `material` | `none` | `common` | 12 | `{}` | `/assets/icons/witcher3/icon_tw3_monstruoso_039.png` |
| 126 | `item_drowner_brain` | **Cérebro de Afogador** | `material` | `none` | `common` | 25 | `{}` | `/assets/icons/witcher3/icon_tw3_monstruoso_095.png` |
| 127 | `loot_broken_shovel` | **Pá Quebrada** | `material` | `none` | `common` | 5 | `{}` | `/assets/icons/witcher3/icon_tw3_monstruoso_035.png` |
| 128 | `loot_wolf_pelt` | **Pele de Lobo** | `material` | `none` | `common` | 18 | `{}` | `/assets/icons/witcher3/icon_tw3_monstruoso_012.png` |
| 129 | `ore_iron` | **Minério de Ferro** | `material` | `none` | `common` | 15 | `{}` | `/assets/icons/witcher3/icon_tw3_metal_007.png` |
| 130 | `alch_albedo` | **Albedo** | `material` | `none` | `epic` | 85 | `{}` | `/assets/icons/witcher3/icon_tw3_monstruoso_036.png` |
| 131 | `alch_hydragenum` | **Hydragenum** | `material` | `none` | `epic` | 75 | `{}` | `/assets/icons/witcher3/icon_tw3_monstruoso_045.png` |
| 132 | `alch_nigredo` | **Nigredo** | `material` | `none` | `epic` | 85 | `{}` | `/assets/icons/witcher3/icon_tw3_monstruoso_017.png` |
| 133 | `alch_quebrith` | **Quebrith** | `material` | `none` | `epic` | 70 | `{}` | `/assets/icons/witcher3/icon_tw3_monstruoso_006.png` |
| 134 | `alch_rebis` | **Rebis** | `material` | `none` | `epic` | 70 | `{}` | `/assets/icons/witcher3/icon_tw3_monstruoso_021.png` |
| 135 | `alch_rubedo` | **Rubedo** | `material` | `none` | `epic` | 90 | `{}` | `/assets/icons/witcher3/icon_tw3_monstruoso_067.png` |
| 136 | `alch_vermilion` | **Vermilion** | `material` | `none` | `epic` | 80 | `{}` | `/assets/icons/witcher3/icon_tw3_monstruoso_056.png` |
| 137 | `ingot_meteorite` | **Lingote de Meteorito** | `material` | `none` | `epic` | 110 | `{}` | `/assets/icons/witcher3/icon_tw3_metal_007.png` |
| 138 | `item_fragmento_elfico` | **Fragmento Élfico** | `material` | `none` | `epic` | 30 | `{}` | `/assets/icons/witcher3/icon_tw3_joya_006.png` |
| 139 | `mutagen_blue` | **Mutagênico Azul** | `material` | `accessory` | `epic` | 260 | `{"matk":18}` | `/assets/icons/witcher3/icon_tw3_monstruoso_070.png` |
| 140 | `mutagen_green` | **Mutagênico Verde** | `material` | `accessory` | `epic` | 260 | `{"hp":120}` | `/assets/icons/witcher3/icon_tw3_monstruoso_060.png` |
| 141 | `mutagen_red` | **Mutagênico Vermelho** | `material` | `accessory` | `epic` | 260 | `{"atk":18}` | `/assets/icons/witcher3/icon_tw3_monstruoso_096.png` |
| 142 | `ore_dimeritium` | **Minério de Dimétrio** | `material` | `none` | `epic` | 165 | `{}` | `/assets/icons/witcher3/icon_tw3_metal_028.png` |
| 143 | `ingot_meteoric_silver` | **Prata Meteórica** | `material` | `none` | `legendary` | 280 | `{}` | `/assets/icons/witcher3/icon_tw3_metal_002.png` |
| 144 | `ingot_orichalcum` | **Lingote de Oricalco** | `material` | `none` | `legendary` | 340 | `{}` | `/assets/icons/witcher3/icon_tw3_metal_036.png` |
| 145 | `plate_enriched_dimeritium` | **Placa de Dimerítio Enriquecida** | `material` | `none` | `legendary` | 400 | `{}` | `/assets/icons/witcher3/icon_tw3_metal_009.png` |
| 146 | `alch_aether` | **Éter** | `material` | `none` | `rare` | 45 | `{}` | `/assets/icons/witcher3/icon_tw3_monstruoso_080.png` |
| 147 | `alch_vitriol` | **Vitriol** | `material` | `none` | `rare` | 50 | `{}` | `/assets/icons/witcher3/icon_tw3_monstruoso_065.png` |
| 148 | `alch_white_gull` | **Gaivota Branca** | `material` | `none` | `rare` | 130 | `{}` | `/assets/icons/witcher3/icon_tw3_monstruoso_093.png` |
| 149 | `craft_ruby_dust` | **Pó de Rubi** | `material` | `none` | `rare` | 75 | `{}` | `/assets/icons/witcher3/icon_tw3_monstruoso_049.png` |
| 150 | `craft_silk` | **Seda** | `material` | `none` | `rare` | 40 | `{}` | `/assets/icons/witcher3/icon_tw3_cuero_017.png` |
| 151 | `drop_griffin_eye` | **Olho de Grifo** | `material` | `none` | `rare` | 120 | `{}` | `/assets/icons/witcher3/icon_tw3_monstruoso_081.png` |
| 152 | `drop_monster_heart` | **Coração de Monstro** | `material` | `none` | `rare` | 60 | `{}` | `/assets/icons/witcher3/icon_tw3_monstruoso_055.png` |
| 153 | `drop_specter_dust` | **Pó Espectral** | `material` | `none` | `rare` | 35 | `{}` | `/assets/icons/witcher3/icon_tw3_monstruoso_043.png` |
| 154 | `essence_air` | **Essência de Ar** | `material` | `none` | `rare` | 75 | `{}` | `/assets/icons/witcher3/icon_tw3_joya_004.png` |
| 155 | `essence_darkness` | **Essência de Trevas** | `material` | `none` | `rare` | 85 | `{}` | `/assets/icons/witcher3/icon_tw3_joya_022.png` |
| 156 | `essence_fire` | **Essência de Fogo** | `material` | `none` | `rare` | 80 | `{}` | `/assets/icons/witcher3/icon_tw3_joya_010.png` |
| 157 | `essence_poison` | **Essência de Veneno** | `material` | `none` | `rare` | 65 | `{}` | `/assets/icons/witcher3/icon_tw3_joya_002.png` |
| 158 | `essence_water` | **Essência de Água** | `material` | `none` | `rare` | 70 | `{}` | `/assets/icons/witcher3/icon_tw3_joya_010.png` |
| 159 | `herb_mandrake` | **Folha de Mandrágora** | `material` | `none` | `rare` | 45 | `{}` | `/assets/icons/witcher3/icon_tw3_hierba_024.png` |
| 160 | `ingot_dark_steel` | **Lingote de Aço Negro** | `material` | `none` | `rare` | 70 | `{}` | `/assets/icons/witcher3/icon_tw3_metal_016.png` |
| 161 | `item_ghoul_blood` | **Sangue de Ghoul** | `material` | `none` | `rare` | 35 | `{}` | `/assets/icons/witcher3/icon_tw3_monstruoso_052.png` |
| 162 | `item_werewolf_pelt` | **Pele de Lobisomem** | `material` | `none` | `rare` | 150 | `{}` | `/assets/icons/witcher3/icon_tw3_monstruoso_053.png` |
| 163 | `loot_silver_candelabrum` | **Candelabro de Prata** | `material` | `none` | `rare` | 85 | `{}` | `/assets/icons/witcher3/icon_tw3_metal_045.png` |
| 164 | `ore_silver` | **Minério de Prata** | `material` | `none` | `rare` | 40 | `{}` | `/assets/icons/witcher3/icon_tw3_metal_045.png` |
| 165 | `oil_beast` | **Óleo contra Feras** | `oil` | `consumable` | `common` | 45 | `{"beast_damage":25}` | `/assets/icons/witcher3/icon_tw3_aceite_014.png` |
| 166 | `oil_hanged_man` | **Óleo do Enforcado** | `oil` | `consumable` | `common` | 50 | `{"humanoid_damage":25}` | `/assets/icons/witcher3/icon_tw3_aceite_029.png` |
| 167 | `oil_necrophage` | **Óleo contra Necrófagos** | `oil` | `consumable` | `common` | 60 | `{"necro_damage":25}` | `/assets/icons/witcher3/icon_tw3_aceite_013.png` |
| 168 | `oil_ogroid` | **Óleo contra Ogroides** | `oil` | `consumable` | `common` | 65 | `{"ogroid_damage":25}` | `/assets/icons/witcher3/icon_tw3_aceite_002.png` |
| 169 | `oil_relict` | **Óleo contra Relictos** | `oil` | `consumable` | `epic` | 90 | `{"relict_damage":35}` | `/assets/icons/witcher3/icon_tw3_aceite_003.png` |
| 170 | `item_necro_oil` | **Óleo contra Necrófagos** | `oil` | `consumable` | `rare` | 75 | `{"vs_necro": 35}` | `/assets/icons/witcher3/icon_tw3_aceite_001.png` |
| 171 | `oil_cursed` | **Óleo contra Amaldiçoados** | `oil` | `consumable` | `rare` | 75 | `{"cursed_damage":30}` | `/assets/icons/witcher3/icon_tw3_aceite_003.png` |
| 172 | `oil_draconid` | **Óleo contra Draconídeos** | `oil` | `consumable` | `rare` | 85 | `{"draconid_damage":30}` | `/assets/icons/witcher3/icon_tw3_aceite_023.png` |
| 173 | `oil_elemental` | **Óleo contra Elementais** | `oil` | `consumable` | `rare` | 85 | `{"elemental_damage":30}` | `/assets/icons/witcher3/icon_tw3_aceite_013.png` |
| 174 | `oil_hybrid` | **Óleo contra Híbridos** | `oil` | `consumable` | `rare` | 75 | `{"hybrid_damage":30}` | `/assets/icons/witcher3/icon_tw3_aceite_020.png` |
| 175 | `oil_insectoid` | **Óleo contra Insectoides** | `oil` | `consumable` | `rare` | 70 | `{"insectoid_damage":30}` | `/assets/icons/witcher3/icon_tw3_aceite_009.png` |
| 176 | `oil_specter` | **Óleo contra Espectros** | `oil` | `consumable` | `rare` | 70 | `{"specter_damage":30}` | `/assets/icons/witcher3/icon_tw3_aceite_025.png` |
| 177 | `oil_vampire` | **Óleo contra Vampiros** | `oil` | `consumable` | `rare` | 80 | `{"vampire_damage":30}` | `/assets/icons/witcher3/icon_tw3_aceite_017.png` |
| 178 | `pot_cat` | **Gato** | `potion` | `consumable` | `common` | 40 | `{"night_vision":true}` | `/assets/icons/witcher3/icon_tw3_pocion_004.png` |
| 179 | `pot_swallow` | **Andorinha** | `potion` | `consumable` | `common` | 45 | `{"hp_regen":25}` | `/assets/icons/witcher3/icon_tw3_pocion_001.png` |
| 180 | `pot_tawny_owl` | **Coruja-do-Pantanal** | `potion` | `consumable` | `common` | 50 | `{"energy_regen":15}` | `/assets/icons/witcher3/icon_tw3_pocion_003.png` |
| 181 | `pot_white_honey` | **Mel Branco** | `potion` | `consumable` | `common` | 35 | `{"cleanse_toxicity":true}` | `/assets/icons/witcher3/icon_tw3_pocion_006.png` |
| 182 | `pot_wives_tears` | **Lágrimas de Esposas** | `potion` | `consumable` | `common` | 45 | `{}` | `/assets/icons/witcher3/icon_tw3_pocion_005.png` |
| 183 | `pot_blizzard` | **Nevasca** | `potion` | `consumable` | `epic` | 85 | `{"atk_speed":25,"evasion":15}` | `/assets/icons/witcher3/icon_tw3_pocion_025.png` |
| 184 | `pot_full_moon` | **Lua Cheia** | `potion` | `consumable` | `epic` | 90 | `{"max_hp_bonus":300}` | `/assets/icons/witcher3/icon_tw3_pocion_006.png` |
| 185 | `pot_white_raffard` | **Raffard Branco** | `potion` | `consumable` | `epic` | 80 | `{"instant_heal_pct":60}` | `/assets/icons/witcher3/icon_tw3_pocion_001.png` |
| 186 | `pot_clearance` | **Poção da Limpeza** | `potion` | `consumable` | `legendary` | 1000 | `{"skill_reset":true}` | `/assets/icons/witcher3/icon_tw3_pocion_039.png` |
| 187 | `item_energy_pot` | **Floresta de Maribor** | `potion` | `consumable` | `rare` | 55 | `{"energy": 100}` | `/assets/icons/witcher3/icon_tw3_pocion_005.png` |
| 188 | `item_swallow` | **Poção Andorinha** | `potion` | `consumable` | `rare` | 45 | `{"heal": 180}` | `/assets/icons/witcher3/icon_tw3_pocion_001.png` |
| 189 | `item_thunderbolt` | **Poção Trovoada** | `potion` | `consumable` | `rare` | 65 | `{"attack_bonus": 15}` | `/assets/icons/witcher3/icon_tw3_pocion_002.png` |
| 190 | `pot_black_blood` | **Sangue Negro** | `potion` | `consumable` | `rare` | 75 | `{"necro_retaliation":45}` | `/assets/icons/witcher3/icon_tw3_pocion_010.png` |
| 191 | `pot_golden_oriole` | **Oriole Dourado** | `potion` | `consumable` | `rare` | 70 | `{"poison_immunity":true}` | `/assets/icons/witcher3/icon_tw3_pocion_014.png` |
| 192 | `pot_killer_whale` | **Baleia Assassina** | `potion` | `consumable` | `rare` | 50 | `{"underwater_breathing":true}` | `/assets/icons/witcher3/icon_tw3_pocion_022.png` |
| 193 | `pot_maribor_forest` | **Floresta de Maribor** | `potion` | `consumable` | `rare` | 65 | `{"adrenaline_gain":35}` | `/assets/icons/witcher3/icon_tw3_pocion_005.png` |
| 194 | `pot_petris_philter` | **Fórmula de Petri** | `potion` | `consumable` | `rare` | 80 | `{"magic_intensity":35}` | `/assets/icons/witcher3/icon_tw3_pocion_030.png` |
| 195 | `pot_thunderbolt` | **Trovão** | `potion` | `consumable` | `rare` | 60 | `{"attack_percent":25}` | `/assets/icons/witcher3/icon_tw3_pocion_002.png` |
| 196 | `diag_bear_school` | **Diagrama da Escola do Urso** | `quest` | `none` | `epic` | 300 | `{}` | `/assets/icons/witcher3/icon_tw3_libro_036.png` |
| 197 | `diag_cat_school` | **Diagrama da Escola do Gato** | `quest` | `none` | `epic` | 300 | `{}` | `/assets/icons/witcher3/icon_tw3_libro_026.png` |
| 198 | `diag_griffin_school` | **Diagrama da Escola do Grifo** | `quest` | `none` | `epic` | 300 | `{}` | `/assets/icons/witcher3/icon_tw3_libro_013.png` |
| 199 | `diag_viper_school` | **Diagrama da Escola da Víbora** | `quest` | `none` | `epic` | 350 | `{}` | `/assets/icons/witcher3/icon_tw3_libro_031.png` |
| 200 | `diag_wolf_school` | **Diagrama da Escola do Lobo** | `quest` | `none` | `epic` | 300 | `{}` | `/assets/icons/witcher3/icon_tw3_libro_001.png` |
| 201 | `gwent_cerys` | **Carta de Gwent da Cerys** | `quest` | `none` | `epic` | 500 | `{}` | `/assets/icons/witcher3/icon_tw3_carta_008.png` |
| 202 | `gwent_dettlaff` | **Carta de Gwent do Dettlaff** | `quest` | `none` | `epic` | 500 | `{}` | `/assets/icons/witcher3/icon_tw3_carta_001.png` |
| 203 | `gwent_fringilla` | **Carta de Gwent de Fringilla Vigo** | `quest` | `none` | `epic` | 500 | `{}` | `/assets/icons/witcher3/icon_tw3_carta_006.png` |
| 204 | `gwent_letho` | **Carta de Gwent do Letho** | `quest` | `none` | `epic` | 550 | `{}` | `/assets/icons/witcher3/icon_tw3_carta_009.png` |
| 205 | `gwent_philippa` | **Carta de Gwent da Filippa Eilhart** | `quest` | `none` | `epic` | 550 | `{}` | `/assets/icons/witcher3/icon_tw3_carta_002.png` |
| 206 | `gwent_regis` | **Carta de Gwent do Régis** | `quest` | `none` | `epic` | 500 | `{}` | `/assets/icons/witcher3/icon_tw3_carta_012.png` |
| 207 | `gwent_vernon_roche` | **Carta de Gwent do Vernon Roche** | `quest` | `none` | `epic` | 450 | `{}` | `/assets/icons/witcher3/icon_tw3_carta_010.png` |
| 208 | `gwent_von_everec` | **Carta de Gwent de Olgierd von Everec** | `quest` | `none` | `epic` | 550 | `{}` | `/assets/icons/witcher3/icon_tw3_carta_011.png` |
| 209 | `recipe_superior_full_moon` | **Receita Lua Cheia Superior** | `quest` | `none` | `epic` | 350 | `{}` | `/assets/icons/witcher3/icon_tw3_carta_010.png` |
| 210 | `recipe_superior_swallow` | **Receita Andorinha Superior** | `quest` | `none` | `epic` | 350 | `{}` | `/assets/icons/witcher3/icon_tw3_carta_008.png` |
| 211 | `recipe_superior_thunderbolt` | **Receita Trovoada Superior** | `quest` | `none` | `epic` | 350 | `{}` | `/assets/icons/witcher3/icon_tw3_carta_011.png` |
| 212 | `rune_delirium_axii` | **Runa do Axii Delírio** | `quest` | `none` | `epic` | 450 | `{"axii_delirium":true}` | `/assets/icons/witcher3/icon_tw3_carta_012.png` |
| 213 | `rune_firestream_igni` | **Runa do Igni Fluxo de Fogo** | `quest` | `none` | `epic` | 450 | `{"igni_stream":true}` | `/assets/icons/witcher3/icon_tw3_carta_005.png` |
| 214 | `rune_freezing_aard` | **Runa do Aard Congelante** | `quest` | `none` | `epic` | 450 | `{"aard_freeze":true}` | `/assets/icons/witcher3/icon_tw3_carta_010.png` |
| 215 | `rune_magic_trap_yrden` | **Runa do Yrden Armadilha Mágica** | `quest` | `none` | `epic` | 450 | `{"yrden_shoot_projectiles":true}` | `/assets/icons/witcher3/icon_tw3_carta_006.png` |
| 216 | `rune_passive_quen` | **Runa do Quen Escudo Passivo** | `quest` | `none` | `epic` | 450 | `{"quen_heal":true}` | `/assets/icons/witcher3/icon_tw3_carta_004.png` |
| 217 | `diag_manticore_school` | **Diagrama da Escola da Mantícora** | `quest` | `none` | `legendary` | 400 | `{}` | `/assets/icons/witcher3/icon_tw3_libro_003.png` |
| 218 | `diag_tesham_mutna` | **Diagrama de Tesham Mutna** | `quest` | `none` | `legendary` | 500 | `{}` | `/assets/icons/witcher3/icon_tw3_libro_009.png` |
| 219 | `frag_elfico_gaunter` | **Fragmento Élfico do Gaunter O'Dimm** | `quest` | `none` | `legendary` | 500 | `{}` | `/assets/icons/witcher3/icon_tw3_joya_006.png` |
| 220 | `frag_energy_ancestral_ciri` | **Fragmento de Energia Ancestral (Ciri)** | `quest` | `none` | `legendary` | 800 | `{}` | `/assets/icons/witcher3/icon_tw3_carta_009.png` |
| 221 | `frag_energy_chaos_yennefer` | **Fragmento de Energia do Caos (Yennefer)** | `quest` | `none` | `legendary` | 800 | `{}` | `/assets/icons/witcher3/icon_tw3_carta_012.png` |
| 222 | `frag_energy_fire_triss` | **Fragmento de Energia do Fogo (Triss)** | `quest` | `none` | `legendary` | 800 | `{}` | `/assets/icons/witcher3/icon_tw3_carta_007.png` |
| 223 | `frag_energy_kinetic_keira` | **Fragmento de Energia Cinética (Keira)** | `quest` | `none` | `legendary` | 800 | `{}` | `/assets/icons/witcher3/icon_tw3_carta_002.png` |
| 224 | `frag_energy_sound_dandelion` | **Fragmento de Energia do Som (Dandelion)** | `quest` | `none` | `legendary` | 800 | `{}` | `/assets/icons/witcher3/icon_tw3_carta_008.png` |
| 225 | `gwent_vesemir` | **Carta de Gwent do Vesemir** | `quest` | `none` | `legendary` | 600 | `{}` | `/assets/icons/witcher3/icon_tw3_carta_011.png` |
| 226 | `gwent_dijkstra` | **Carta de Gwent de Sigismund Dijkstra** | `quest` | `none` | `rare` | 450 | `{}` | `/assets/icons/witcher3/icon_tw3_carta_002.png` |
| 227 | `gwent_hjalmar` | **Carta de Gwent do Hjalmar** | `quest` | `none` | `rare` | 450 | `{}` | `/assets/icons/witcher3/icon_tw3_carta_004.png` |
| 228 | `gwent_morkvarg` | **Carta de Gwent do Morkvarg** | `quest` | `none` | `rare` | 400 | `{}` | `/assets/icons/witcher3/icon_tw3_carta_003.png` |
| 229 | `gwent_priscilla` | **Carta de Gwent da Priscilla** | `quest` | `none` | `rare` | 400 | `{}` | `/assets/icons/witcher3/icon_tw3_carta_011.png` |
| 230 | `gwent_shani` | **Carta de Gwent da Shani** | `quest` | `none` | `rare` | 450 | `{}` | `/assets/icons/witcher3/icon_tw3_carta_007.png` |
| 231 | `gwent_syanna` | **Carta de Gwent da Syanna** | `quest` | `none` | `rare` | 400 | `{}` | `/assets/icons/witcher3/icon_tw3_carta_009.png` |
| 232 | `wpn_ban_ard_staff` | **Cajado de Aprendiz de Ban Ard** | `weapon` | `mainhand` | `common` | 150 | `{"matk":24,"energy_regen":5}` | `/assets/icons/witcher3/icon_tw3_arma_219.png` |
| 233 | `wpn_novigrad_steel` | **Espada de Aço de Novigrad** | `weapon` | `mainhand` | `common` | 120 | `{"atk":15,"physAtk":18}` | `/assets/icons/witcher3/icon_tw3_arma_042.png` |
| 234 | `wpn_oxenfurt_lute` | **Alaúde de Oxenfurt** | `weapon` | `mainhand` | `common` | 140 | `{"atk":18,"matk":20,"buff_duration":15}` | `/assets/icons/witcher3/icon_tw3_arma_001.png` |
| 235 | `item_silver_sword` | **Lâmina Rúnica Lunar** | `weapon` | `arma_secundaria` | `epic` | 450 | `{"attack": 25}` | `/assets/icons/witcher3/icon_tw3_arma_127.png` |
| 236 | `wpn_aretuza_staff` | **Cajado de Aretuza** | `weapon` | `mainhand` | `epic` | 450 | `{"matk":45,"cooldown_reduction":15,"elemental_dmg":20}` | `/assets/icons/witcher3/icon_tw3_arma_142.png` |
| 237 | `wpn_feline_sword` | **Espada da Escola do Gato** | `weapon` | `mainhand` | `epic` | 320 | `{"atk":35,"attackSpeedMs":-120,"bleed_chance":20}` | `/assets/icons/witcher3/icon_tw3_arma_042.png` |
| 238 | `wpn_obsidian_scepter` | **Cetro de Obsidiana** | `weapon` | `mainhand` | `epic` | 650 | `{"matk":58,"magic_penetration":25}` | `/assets/icons/witcher3/icon_tw3_arma_004.png` |
| 239 | `wpn_aerondight` | **Aerondight** | `weapon` | `weapon` | `legendary` | 1200 | `{"atk":55,"physAtk":60,"crit_chance":35}` | `/assets/icons/witcher3/icon_tw3_arma_023.png` |
| 240 | `wpn_dandelion_lute` | **Alaúde de Dandelion** | `weapon` | `mainhand` | `legendary` | 850 | `{"atk":35,"matk":50,"buff_potency":40,"confusion_chance":25}` | `/assets/icons/witcher3/icon_tw3_arma_018.png` |
| 241 | `item_steel_sword` | **Espada de Aço Forjada** | `weapon` | `arma_primaria` | `rare` | 180 | `{"attack": 12}` | `/assets/icons/witcher3/icon_tw3_arma_208.png` |
| 242 | `item_wolf_crossbow` | **Arco Longo Élfico** | `weapon` | `arma_alcance` | `rare` | 120 | `{"attack":18}` | `/assets/icons/witcher3/icon_tw3_ballesta_001.png` |
| 243 | `wpn_beauclair_rapier` | **Florete de Duelista de Beauclair** | `weapon` | `mainhand` | `rare` | 360 | `{"atk":32,"crit_chance":25,"moveSpeed":15}` | `/assets/icons/witcher3/icon_tw3_arma_001.png` |
| 244 | `wpn_elven_crystal_orb` | **Orbe de Cristal Élfico** | `weapon` | `offhand` | `rare` | 380 | `{"matk":35,"energy":60,"shield_potency":25}` | `/assets/icons/witcher3/icon_tw3_arma_127.png` |
| 245 | `wpn_hattori_elfica` | **Espada Élfica de Hattori** | `weapon` | `weapon` | `rare` | 850 | `{"atk":34,"crit":6}` | `/assets/icons/witcher3/icon_tw3_arma_003.png` |
| 246 | `wpn_kaer_morhen_silver` | **Espada de Prata de Kaer Morhen** | `weapon` | `weapon` | `rare` | 160 | `{"atk":22,"physAtk":25,"monster_dmg":15}` | `/assets/icons/witcher3/icon_tw3_arma_231.png` |
| 247 | `wpn_mahakam_runica` | **Lâmina Rúnica de Mahakam** | `weapon` | `weapon` | `rare` | 920 | `{"atk":38,"crit":5}` | `/assets/icons/witcher3/icon_tw3_arma_226.png` |
| 248 | `wpn_mahakam_waraxe` | **Machado de Guerra de Mahakam** | `weapon` | `mainhand` | `rare` | 280 | `{"atk":42,"physAtk":48,"armor_shred":25}` | `/assets/icons/witcher3/icon_tw3_arma_032.png` |
| 249 | `wpn_nilfgaard_longsword` | **Espada Longa Nilfgaardiana** | `weapon` | `mainhand` | `rare` | 240 | `{"atk":28,"physAtk":32,"armor_pierce":15}` | `/assets/icons/witcher3/icon_tw3_arma_014.png` |
| 250 | `wpn_redanian_halberd` | **Alabarda Redaniana** | `weapon` | `mainhand` | `rare` | 260 | `{"atk":34,"range_bonus":30,"cleave":20}` | `/assets/icons/witcher3/icon_tw3_arma_111.png` |
| 251 | `wpn_velen_crossbow` | **Besta de Caçador de Velen** | `weapon` | `ranged` | `rare` | 210 | `{"atk":30,"range":240,"flying_down":true}` | `/assets/icons/witcher3/icon_tw3_ballesta_009.png` |
| 252 | `wpn_init_cerys` | **Machadinha de Ard Skellig** | `weapon` | `weapon` | `uncommon` | 60 | `{"attack":10,"speed":3,"defense":2}` | `/assets/icons/witcher3/icon_tw3_arma_006.png` |
| 253 | `wpn_init_ciri` | **Zireael (Lâmina de Andorinha)** | `weapon` | `weapon` | `uncommon` | 60 | `{"attack":11,"speed":4}` | `/assets/icons/it_silver_sword.png` |
| 254 | `wpn_init_dandelion` | **Alaúde Encantado de Oxenfurt** | `weapon` | `weapon` | `uncommon` | 60 | `{"magic_atk":10,"energy":15}` | `/assets/icons/sk_lute.png` |
| 255 | `wpn_init_dettlaff` | **Garras Carmesim de Beauclair** | `weapon` | `weapon` | `uncommon` | 60 | `{"attack":12,"speed":4}` | `/assets/icons/witcher3/icon_tw3_arma_010.png` |
| 256 | `wpn_init_dijkstra` | **Bastão Cravejado de Redânia** | `weapon` | `weapon` | `uncommon` | 60 | `{"attack":9,"defense":5,"hp":20}` | `/assets/icons/witcher3/icon_tw3_arma_017.png` |
| 257 | `wpn_init_eskel` | **Lâmina Pesada do Lobo** | `weapon` | `weapon` | `uncommon` | 60 | `{"attack":8,"defense":5,"hp":20}` | `/assets/icons/witcher3/icon_tw3_arma_004.png` |
| 258 | `wpn_init_filippa` | **Orbe da Coruja de Montecalvo** | `weapon` | `weapon` | `uncommon` | 60 | `{"magic_atk":13,"energy":12}` | `/assets/icons/witcher3/icon_tw3_arma_013.png` |
| 259 | `wpn_init_fringilla` | **Cajado Imperial de Nilfgaard** | `weapon` | `weapon` | `uncommon` | 60 | `{"magic_atk":12,"magic_def":4}` | `/assets/icons/witcher3/icon_tw3_arma_014.png` |
| 260 | `wpn_init_geralt` | **Espada de Aço do Lobo** | `weapon` | `weapon` | `uncommon` | 60 | `{"attack":10,"defense":2}` | `/assets/icons/it_steel_sword.png` |
| 261 | `wpn_init_hjalmar` | **Machado de Guerra de Undvik** | `weapon` | `weapon` | `uncommon` | 60 | `{"attack":11,"hp":20}` | `/assets/icons/witcher3/icon_tw3_arma_007.png` |
| 262 | `wpn_init_keira` | **Cetro Arcano de Carreras** | `weapon` | `weapon` | `uncommon` | 60 | `{"magic_atk":11,"magic_def":3}` | `/assets/icons/witcher3/icon_tw3_arma_005.png` |
| 263 | `wpn_init_lambert` | **Besta Ágil do Caçador** | `weapon` | `weapon` | `uncommon` | 60 | `{"attack":10,"speed":3}` | `/assets/icons/sk_crossbow.png` |
| 264 | `wpn_init_letho` | **Adagas Gêmeas da Escola da Víbora** | `weapon` | `weapon` | `uncommon` | 60 | `{"attack":12,"speed":3}` | `/assets/icons/sk_dagger.png` |
| 265 | `wpn_init_morkvarg` | **Cutelo Amaldiçoado de Hindarsfjall** | `weapon` | `weapon` | `uncommon` | 60 | `{"attack":11,"hp":15}` | `/assets/icons/witcher3/icon_tw3_arma_008.png` |
| 266 | `wpn_init_olgierd` | **Sabre Íris de Von Everec** | `weapon` | `weapon` | `uncommon` | 60 | `{"attack":11,"hp":15}` | `/assets/icons/witcher3/icon_tw3_arma_009.png` |
| 267 | `wpn_init_priscilla` | **Alaúde Lírico de Novigrad** | `weapon` | `weapon` | `uncommon` | 60 | `{"magic_atk":10,"energy":15,"hp":10}` | `/assets/icons/witcher3/icon_tw3_arma_015.png` |
| 268 | `wpn_init_regis` | **Lâmina Alquímica de Emiel** | `weapon` | `weapon` | `uncommon` | 60 | `{"magic_atk":10,"attack":6,"hp":15}` | `/assets/icons/witcher3/icon_tw3_arma_011.png` |
| 269 | `wpn_init_shani` | **Bisturi de Campo de Oxenfurt** | `weapon` | `weapon` | `uncommon` | 60 | `{"magic_atk":10,"hp":20,"energy":10}` | `/assets/icons/witcher3/icon_tw3_arma_016.png` |
| 270 | `wpn_init_syanna` | **Estilete Sombrio de Toussaint** | `weapon` | `weapon` | `uncommon` | 60 | `{"attack":11,"speed":4}` | `/assets/icons/witcher3/icon_tw3_arma_012.png` |
| 271 | `wpn_init_triss` | **Cajado das Chamas de Maribor** | `weapon` | `weapon` | `uncommon` | 60 | `{"magic_atk":12,"hp":15}` | `/assets/icons/witcher3/icon_tw3_arma_002.png` |
| 272 | `wpn_init_vesemir` | **Espada Veterana de Kaer Morhen** | `weapon` | `weapon` | `uncommon` | 60 | `{"attack":9,"defense":4}` | `/assets/icons/witcher3/icon_tw3_arma_003.png` |
| 273 | `wpn_init_yennefer` | **Foco Obsidiano de Vengerberg** | `weapon` | `weapon` | `uncommon` | 60 | `{"magic_atk":12,"energy":10}` | `/assets/icons/witcher3/icon_tw3_arma_001.png` |
| 274 | `wpn_init_zoltan` | **Machado de Batalha de Mahakam** | `weapon` | `weapon` | `uncommon` | 60 | `{"attack":9,"defense":6,"hp":25}` | `/assets/icons/sk_axe.png` |
