# Auditoria de Escalas, Dimensões e Proporções Atuais

> Referência base no `GameScene.js`: `TARGET_GERALT_PX = 60` (Geralt = **100%**).  
> Nota técnica: Heróis usam `getNormalizedHumanScale` com `HERO_CANON_SCALE`. Monstros usam `applyMonsterScale` com `canon_scale_pct` (teto absoluto `168px` = `280%` do Geralt).

## 1. Todos os Heróis Jogáveis (26 heróis)

| ID | Nome | Raça / Porte | Resolução do Frame (px) | `scale` Atual | Tamanho Renderizado Final (LxA px) | Hitbox Atual |
|---|---|---|---:|---:|---:|---|
| `cerys` | Cerys an Craite | Humano (60px) | 256x256 | 0.2828 | 72x72 | Tile 32x32 (colisão) / Sprite 72x72px (clique) |
| `ciri` | Cirilla (Ciri) | Humana / Sangue Ancestral (60px) | 256x256 | 0.2835 | 73x73 | Tile 32x32 (colisão) / Sprite 73x73px (clique) |
| `dandelion` | Dandelion (Jaskier) | Humano (60px) | 256x256 | 0.2921 | 75x75 | Tile 32x32 (colisão) / Sprite 75x75px (clique) |
| `dettlaff` | Dettlaff van der Eretein | Vampiro Superior (60px) | 256x256 | 0.3249 | 83x83 | Tile 32x32 (colisão) / Sprite 83x83px (clique) |
| `dijkstra` | Sigismund Dijkstra | Humano (60px) | 256x256 | 0.325 | 83x83 | Tile 32x32 (colisão) / Sprite 83x83px (clique) |
| `eskel` | Eskel | Bruxo (Mutante, 60px) | 256x256 | 0.2976 | 76x76 | Tile 32x32 (colisão) / Sprite 76x76px (clique) |
| `filippa` | Filippa Eilhart | Humana / Feiticeira (60px) | 256x256 | 0.2836 | 73x73 | Tile 32x32 (colisão) / Sprite 73x73px (clique) |
| `fringilla` | Fringilla Vigo | Humana / Feiticeira (60px) | 256x256 | 0.2822 | 72x72 | Tile 32x32 (colisão) / Sprite 72x72px (clique) |
| `geralt` | Geralt de Rívia | Bruxo (Mutante, 60px) | 256x256 | 0.2941 | 75x75 | Tile 32x32 (colisão) / Sprite 75x75px (clique) |
| `hjalmar` | Hjalmar an Craite | Humano (60px) | 256x256 | 0.3249 | 83x83 | Tile 32x32 (colisão) / Sprite 83x83px (clique) |
| `iorveth` | Iorveth | Elfo (Aen Seidhe, 60px) | 256x256 | 0.2995 | 77x77 | Tile 32x32 (colisão) / Sprite 77x77px (clique) |
| `keira` | Keira Metz | Humana / Feiticeira (60px) | 256x256 | 0.2828 | 72x72 | Tile 32x32 (colisão) / Sprite 72x72px (clique) |
| `lambert` | Lambert | Bruxo (Mutante, 60px) | 256x256 | 0.3015 | 77x77 | Tile 32x32 (colisão) / Sprite 77x77px (clique) |
| `letho` | Letho de Gulet | Bruxo (Mutante, 60px) | 256x256 | 0.3385 | 87x87 | Tile 32x32 (colisão) / Sprite 87x87px (clique) |
| `morkvarg` | Morkvarg | Amaldiçoado / Lobisomem (60px) | 256x256 | 0.3472 | 89x89 | Tile 32x32 (colisão) / Sprite 89x89px (clique) |
| `olgierd` | Olgierd von Everec | Humano (60px) | 256x256 | 0.302 | 77x77 | Tile 32x32 (colisão) / Sprite 77x77px (clique) |
| `priscilla` | Priscilla | Humano (60px) | 256x256 | 0.2865 | 73x73 | Tile 32x32 (colisão) / Sprite 73x73px (clique) |
| `regis` | Régis | Vampiro Superior (60px) | 256x256 | 0.301 | 77x77 | Tile 32x32 (colisão) / Sprite 77x77px (clique) |
| `saskia` | Saskia | Humana / Dragão (Forma Humana, 60px) | 256x256 | 0.2944 | 75x75 | Tile 32x32 (colisão) / Sprite 75x75px (clique) |
| `shani` | Shani | Humano (60px) | 256x256 | 0.2683 | 69x69 | Tile 32x32 (colisão) / Sprite 69x69px (clique) |
| `syanna` | Syanna | Humano (60px) | 256x256 | 0.2879 | 74x74 | Tile 32x32 (colisão) / Sprite 74x74px (clique) |
| `triss` | Triss Merigold | Humana / Feiticeira (60px) | 256x256 | 0.2814 | 72x72 | Tile 32x32 (colisão) / Sprite 72x72px (clique) |
| `vivienne` | Vivienne de Tabris | Humana / Amaldiçoada (Oriole, 60px) | 256x256 | 0.2857 | 73x73 | Tile 32x32 (colisão) / Sprite 73x73px (clique) |
| `vlodimir` | Vlodimir von Everec | Espectro / Nobre (60px) | 256x256 | 0.3026 | 77x77 | Tile 32x32 (colisão) / Sprite 77x77px (clique) |
| `yennefer` | Yennefer de Vengerberg | Humana / Feiticeira (60px) | 256x256 | 0.2879 | 74x74 | Tile 32x32 (colisão) / Sprite 74x74px (clique) |
| `zoltan` | Zoltan Chivay | Anão (0.80× = 48px) | 256x256 | 0.2297 | 59x59 | Tile 32x32 (colisão) / Sprite 59x59px (clique) |

## 2. Todas as Criaturas por Tier (198 criaturas)

### Monstro Normal (77)

| ID | Nome | Capítulo / Mapa | Tier | Resolução Frame (px) | `scale` Atual (Runtime / DB) | Tamanho Renderizado Final (LxA px) | % vs Geralt (60px = 100%) |
|---|---|---|---|---:|---:|---:|---:|
| `ovelha` | Ovelha | Sem Mapa | Monstro Normal | 24x32 | 1.4063 (DB: 1.4063) | 34x45 | 75% |
| `porco` | Porco | Sem Mapa | Monstro Normal | 24x32 | 1.4625 (DB: 1.4625) | 35x47 | 78% |
| `vaca` | Vaca | Sem Mapa | Monstro Normal | 30x40 | 1.575 (DB: 1.575) | 47x63 | 105% |
| `lobo` | Lobo Selvagem | Outro — Encruzilhada do Pomar | Monstro Normal | 256x256 | 0.2391 (DB: 0.2391) | 61x61 | 102% |
| `rato` | Rato | Outro — Ilha Tarrafa | Monstro Normal | 71x58 | 0.6724 (DB: 1.2188) | 48x39 | 65% |
| `urso` | Urso | Outro — Encruzilhada do Pomar | Monstro Normal | 256x256 | 0.3094 (DB: 0.3094) | 79x79 | 132% |
| `afogador` | Afogador | Outro — Ilha Tarrafa | Monstro Normal | 256x256 | 0.2578 (DB: 0.2578) | 66x66 | 110% |
| `aparicao` | Aparição | Outro — Ilha Tarrafa, Midcopse | Monstro Normal | 256x256 | 0.2625 (DB: 0.2625) | 67x67 | 112% |
| `barghest` | Barghest | Outro — Midcopse | Monstro Normal | 256x256 | 0.2578 (DB: 1.375) | 66x66 | 110% |
| `harpia` | Harpia | Outro — Ruínas Carbonizadas | Monstro Normal | 256x256 | 0.2531 (DB: 0.2531) | 65x65 | 108% |
| `lugubre` | Lúgubre | Cap. 1 (Pomar/Velen) — Pomar Branco | Monstro Normal | 256x256 | 0.293 (DB: 0.293) | 75x75 | 125% |
| `carnical` | Carniçal | Outro — Ruínas Carbonizadas | Monstro Normal | 256x256 | 0.2578 (DB: 0.2578) | 66x66 | 110% |
| `verdum` | Verdum | Cap. 1 (Pomar/Velen) — Pomar Branco | Monstro Normal | 256x256 | 0.2813 (DB: 0.2813) | 72x72 | 120% |
| `barroso` | Barroso (Mucknixer) | Outro — Lindenvale | Monstro Normal | 256x256 | 0.2625 (DB: 1.4) | 67x67 | 112% |
| `carnical_atroz` | Carniçal Atroz | Outro — Lindenvale | Monstro Normal | 256x256 | 0.2695 (DB: 0.2695) | 69x69 | 115% |
| `gargula` | Gárgula | Outro — Byways | Monstro Normal | 256x256 | 0.3094 (DB: 0.3094) | 79x79 | 132% |
| `nekker` | Nekker | Outro — Mina do Irmão Desaparecido | Monstro Normal | 256x256 | 0.1875 (DB: 1) | 48x48 | 80% |
| `cerberus_cacada` | Cão da Caçada Selvagem | Sem Mapa | Monstro Normal | 256x256 | 0.293 (DB: 0.293) | 75x75 | 125% |
| `golem` | Golem | Outro — Byways | Monstro Normal | 256x256 | 0.3281 (DB: 0.3281) | 84x84 | 140% |
| `pantera` | Pantera Negra | Outro — Carvalho Ancestral | Monstro Normal | 256x256 | 0.2531 (DB: 1.35) | 65x65 | 108% |
| `sucubo` | Súcubo | Outro — Carvalho Ancestral | Monstro Normal | 256x256 | 0.2484 (DB: 1.325) | 64x64 | 107% |
| `endriuga` | Endriúga | Outro — Pântano Retorcido | Monstro Normal | 256x256 | 0.2625 (DB: 0.2625) | 67x67 | 112% |
| `dlc_grigori` | Grigori | Cap. 6 (DLC) — Daevon — Kaedwen | Monstro Normal | 256x256 | 0.1758 (DB: 0.1758) | 45x45 | 75% |
| `bruxaquatica` | Bruxa Aquática | Outro — Pântano Retorcido | Monstro Normal | 256x256 | 0.2906 (DB: 0.2906) | 74x74 | 123% |
| `guerreiroendriuga` | Guerreiro Endriúga | Outro — Pântano Retorcido | Monstro Normal | 256x256 | 0.3047 (DB: 1.625) | 78x78 | 130% |
| `dlc_jagruma` | Jagruma | Cap. 6 (DLC) — Vattweir — Templo de Baltazar | Monstro Normal | 256x256 | 0.2695 (DB: 0.2695) | 69x69 | 115% |
| `dlc_alex_tauren` | Alex de Tauren | Cap. 6 (DLC) — Tauren — Terra Independente de Sodden | Monstro Normal | 256x256 | 0.2461 (DB: 0.2461) | 63x63 | 105% |
| `dlc_aspidochelone` | Aspidochelone | Cap. 6 (DLC) — Callejan — Ilha de Inis Porhoet | Monstro Normal | 256x256 | 0.3188 (DB: 0.3188) | 82x82 | 137% |
| `dlc_obake` | Obake | Cap. 6 (DLC) — Casa das Lágrimas — Tir Tochair | Monstro Normal | 256x256 | 0.2672 (DB: 0.2672) | 68x68 | 113% |
| `dlc_bassalto` | Bassalto | Cap. 6 (DLC) — Kaer Levr — Fortaleza da Ordem Primordial | Monstro Normal | 256x256 | 0.3281 (DB: 0.3281) | 84x84 | 140% |
| `dlc_corvino` | Corvino | Cap. 6 (DLC) — Castelo Rhys | Monstro Normal | 256x256 | 0.1758 (DB: 0.1758) | 45x45 | 75% |
| `necroso` | Necroso | Cap. 1 (Pomar/Velen) — Poleiro do Corvo | Monstro Normal | 256x256 | 0.2719 (DB: 0.2719) | 70x70 | 117% |
| `dlc_asper` | Ásper | Cap. 6 (DLC) — Caed Myrkvid — Terras de Edengarden | Monstro Normal | 256x256 | 0.3047 (DB: 0.3047) | 78x78 | 130% |
| `aparicaonoturna` | Aparição Noturna | Cap. 1 (Pomar/Velen) — Poleiro do Corvo | Monstro Normal | 256x256 | 0.2695 (DB: 0.2695) | 69x69 | 115% |
| `dlc_chortor` | Chortor | Cap. 6 (DLC) — Gruta do Diabo | Monstro Normal | 256x256 | 0.2719 (DB: 0.2719) | 70x70 | 117% |
| `dlc_karkan` | Karkan | Cap. 6 (DLC) — Fortaleza Primordial — Castell Graupian | Monstro Normal | 256x256 | 0.3188 (DB: 0.3188) | 82x82 | 137% |
| `javali_selvagem` | Javali Selvagem | Outro — Apiário de Honeyfill (Arredores de Novigrad) | Monstro Normal | 256x256 | 0.2461 (DB: 0.2461) | 63x63 | 105% |
| `afogador_mortal` | Afogador Mortal | Outro — Margens do Rio Pontar (Teméria) | Monstro Normal | 256x256 | 0.2672 (DB: 0.2672) | 68x68 | 113% |
| `endriuga_macho` | Endriúga Macho | Outro — Florestas de Flotsam (Teméria) | Monstro Normal | 256x256 | 0.2953 (DB: 0.2953) | 76x76 | 127% |
| `devoradora` | Devoradora | Outro — Cripta Real de Vizima (Teméria) | Monstro Normal | 256x256 | 0.2625 (DB: 0.2625) | 67x67 | 112% |
| `perfuroso` | Perfuroso | Outro — Esgotos de Vizima (Teméria) | Monstro Normal | 256x256 | 0.2625 (DB: 0.2625) | 67x67 | 112% |
| `aracnomorfo` | Aracnomorfo | Outro — Catacumbas da Ilha do Templo (Novigrad) | Monstro Normal | 256x256 | 0.2672 (DB: 0.2672) | 68x68 | 113% |
| `nevoloso` | Nevoloso | Outro — Ruas e Esgotos de Oxenfurt (Redânia) | Monstro Normal | 256x256 | 0.2672 (DB: 0.2672) | 68x68 | 113% |
| `equinope` | Equinope | Outro — Planície da Névoa (Kaedwen) | Monstro Normal | 256x256 | 0.2953 (DB: 0.2953) | 76x76 | 127% |
| `elemental_do_fogo` | Elemental do Fogo | Outro — Ruínas de Kaer Morhen / Montanhas de Kaedwen | Monstro Normal | 256x256 | 0.3164 (DB: 0.3164) | 81x81 | 135% |
| `kikimore` | Kikimore | Outro — Mundo Pintado da Mansão Von Everec (Redânia Oriental) | Monstro Normal | 256x256 | 0.2625 (DB: 0.2625) | 67x67 | 112% |
| `javali_de_toussaint` | Javali de Toussaint | Cap. 3 (Toussaint) — Moinho de Dulcinea | Monstro Normal | 256x256 | 0.2461 (DB: 0.2461) | 63x63 | 105% |
| `centopeia_gigante` | Centopeia Gigante | Outro — Arena do Torneio de Beauclair | Monstro Normal | 256x256 | 0.3094 (DB: 0.3094) | 79x79 | 132% |
| `verme` | Verme | Outro — Vinhedos de Coronata e Vermentino | Monstro Normal | 256x256 | 0.2672 (DB: 0.2672) | 68x68 | 113% |
| `tordo` | Tordo / Banshee | Outro — Ruínas de Trastamara | Monstro Normal | 256x256 | 0.2531 (DB: 0.2531) | 65x65 | 108% |
| `royal_wyvern` | Royal Wyvern | Outro — Monte Gorgon | Monstro Normal | 256x256 | 0.3164 (DB: 0.3164) | 81x81 | 135% |
| `basilisco` | Basilisco | Outro — Picos de Sansretour | Monstro Normal | 256x256 | 0.3094 (DB: 0.3094) | 79x79 | 132% |
| `barbegazi` | Barbegazi | Outro — Ruínas do Castelo de Zurbarrán | Monstro Normal | 256x256 | 0.1992 (DB: 0.1992) | 51x51 | 85% |
| `plumard` | Plumard | Cap. 3 (Toussaint) — Tesham Mutna | Monstro Normal | 256x256 | 0.2625 (DB: 0.2625) | 67x67 | 112% |
| `moola` | Moola | Outro — Caverna do Sonegado Ancião | Monstro Normal | 256x256 | 0.2484 (DB: 0.2484) | 64x64 | 107% |
| `lobo_mau` | Lobo Mau | Outro — Terra das Mil Fábulas | Monstro Normal | 256x256 | 0.2953 (DB: 0.2953) | 76x76 | 127% |
| `sereia` | Sereia | Outro — Costa de Ard Skellig | Monstro Normal | 256x256 | 0.2461 (DB: 0.2461) | 63x63 | 105% |
| `erinia` | Erínia | Outro — Penhascos de Spikeroog | Monstro Normal | 256x256 | 0.2531 (DB: 0.2531) | 65x65 | 108% |
| `knocker` | Knocker | Outro — Montanhas de An Skellig | Monstro Normal | 256x256 | 0.1922 (DB: 0.1922) | 49x49 | 82% |
| `rusalka` | Rusalka | Cap. 4 (Skellige) — Jardim de Freya | Monstro Normal | 256x256 | 0.2461 (DB: 0.2461) | 63x63 | 105% |
| `ulfhedinn` | Ulfhedinn | Outro — Floresta de Fayrlund | Monstro Normal | 256x256 | 0.3 (DB: 0.3) | 77x77 | 128% |
| `rotfiend` | Rotfiend | Outro — Slorvag | Monstro Normal | 256x256 | 0.2672 (DB: 0.2672) | 68x68 | 113% |
| `troll_do_gelo` | Troll do Gelo | Outro — Undvik | Monstro Normal | 256x256 | 0.3281 (DB: 0.3281) | 84x84 | 140% |
| `warg` | Warg | Outro — Ilha de Eldberg | Monstro Normal | 256x256 | 0.2484 (DB: 0.2484) | 64x64 | 107% |
| `fugas` | Fugas | Outro — Montanha Careca — Ilha Sagrada | Monstro Normal | 256x256 | 0.3141 (DB: 0.3141) | 80x80 | 133% |
| `guerreiro_vodyanoi` | Guerreiro Vodyanoi | Outro — Altar Submerso de Skellige | Monstro Normal | 256x256 | 0.2625 (DB: 0.2625) | 67x67 | 112% |
| `caranguejo_das_dunas` | Caranguejo das Dunas | Outro — Dunas da Costa de Ofieri | Monstro Normal | 256x256 | 0.2672 (DB: 0.2672) | 68x68 | 113% |
| `vibora_de_zerrikania` | Víbora de Zerrikania | Outro — Oásis de Zangvebar | Monstro Normal | 256x256 | 0.2578 (DB: 0.2578) | 66x66 | 110% |
| `tatterwing` | Tatterwing | Outro — Deserto de Korath | Monstro Normal | 256x256 | 0.2625 (DB: 0.2625) | 67x67 | 112% |
| `assassino_da_salamandra` | Assassino da Salamandra | Outro — Ruínas do Templo Solar | Monstro Normal | 256x256 | 0.2461 (DB: 0.2461) | 63x63 | 105% |
| `hirikka` | Hirikka | Outro — Cânion das Sombras Escaldantes | Monstro Normal | 256x256 | 0.2695 (DB: 0.2695) | 69x69 | 115% |
| `cavaleiro_amaldicoado` | Cavaleiro Amaldiçoado | Outro — Catacumbas dos Sultões Antigos | Monstro Normal | 256x256 | 0.2578 (DB: 0.2578) | 66x66 | 110% |
| `bes` | Bés | Outro — Fortaleza de Obsidiana | Monstro Normal | 256x256 | 0.3188 (DB: 0.3188) | 82x82 | 137% |
| `vigilosaur` | Vigilosaur | Cap. 5 (Ofieri) — Sea of Sands | Monstro Normal | 256x256 | 0.2766 (DB: 0.2766) | 71x71 | 118% |
| `silfide_arcana` | Sílfide Arcana | Outro — Torre dos Ventos de Ofieri | Monstro Normal | 256x256 | 0.2461 (DB: 0.2461) | 63x63 | 105% |
| `miasma` | Miasma | Outro — Palácio Astral de Ofieri | Monstro Normal | 256x256 | 0.2695 (DB: 0.2695) | 69x69 | 115% |
| `geels_reflexo` | Reflexo Ancestral | Sem Mapa | Monstro Normal | 256x256 | 0.2578 (DB: 0.2578) | 66x66 | 110% |

### Mini-Boss (51)

| ID | Nome | Capítulo / Mapa | Tier | Resolução Frame (px) | `scale` Atual (Runtime / DB) | Tamanho Renderizado Final (LxA px) | % vs Geralt (60px = 100%) |
|---|---|---|---|---:|---:|---:|---:|
| `aracnaquintinosa` | Aracna Quitinosa (Mini-Boss) | Outro — Mina do Irmão Desaparecido | Mini-Boss | 256x256 | 0.3516 (DB: 1.875) | 90x90 | 150% |
| `arachna` | Aracna Venenosa (Mini-Boss) | Outro — Mina do Irmão Desaparecido | Mini-Boss | 256x256 | 0.3516 (DB: 0.3516) | 90x90 | 150% |
| `dlc_sussurrador` | Sussurrador (Mini-Boss) | Cap. 6 (DLC) — Daevon — Kaedwen | Mini-Boss | 256x256 | 0.3281 (DB: 0.3281) | 84x84 | 140% |
| `dlc_denvis` | Denvis, Vampiro Superior (Mini-Boss) | Cap. 6 (DLC) — Vattweir — Templo de Baltazar | Mini-Boss | 256x256 | 0.3047 (DB: 0.3047) | 78x78 | 130% |
| `dlc_matinta_pereira` | Matinta Pereira (Mini-Boss) | Cap. 6 (DLC) — Tauren — Terra Independente de Sodden | Mini-Boss | 256x256 | 0.3047 (DB: 0.3047) | 78x78 | 130% |
| `dlc_mabel` | Feiticeira Mabel (Mini-Boss) | Cap. 6 (DLC) — Callejan — Ilha de Inis Porhoet | Mini-Boss | 256x256 | 0.3 (DB: 0.3) | 77x77 | 128% |
| `dlc_prestcha` | Prestcha (Mini-Boss) | Cap. 6 (DLC) — Casa das Lágrimas — Tir Tochair | Mini-Boss | 256x256 | 0.3141 (DB: 0.3141) | 80x80 | 133% |
| `dlc_thalorien` | Thalorien (Mini-Boss) | Cap. 6 (DLC) — Kaer Levr — Fortaleza da Ordem Primordial | Mini-Boss | 256x256 | 0.3141 (DB: 0.3141) | 80x80 | 133% |
| `dlc_etereo_darko` | Etéreo do Darko (Mini-Boss) | Cap. 6 (DLC) — Castelo Rhys | Mini-Boss | 256x256 | 0.3234 (DB: 0.3234) | 83x83 | 138% |
| `dlc_schatten` | Schatten (Mini-Boss) | Cap. 6 (DLC) — Caed Myrkvid — Terras de Edengarden | Mini-Boss | 256x256 | 0.3234 (DB: 0.3234) | 83x83 | 138% |
| `dlc_venfayla` | Venfayla (Mini-Boss) | Cap. 6 (DLC) — Gruta do Diabo | Mini-Boss | 256x256 | 0.3234 (DB: 0.3234) | 83x83 | 138% |
| `dlc_soldados_ordem` | Soldado da Ordem (Falange) | Cap. 6 (DLC) — Fortaleza Primordial — Castell Graupian | Mini-Boss | 256x256 | 0.3 (DB: 0.3) | 77x77 | 128% |
| `armored_hound` | Armored Hound (Mini-Boss) | Outro — Apiário de Honeyfill (Arredores de Novigrad) | Mini-Boss | 256x256 | 0.3164 (DB: 0.3164) | 81x81 | 135% |
| `bloedzuiger` | Bloedzuiger (Mini-Boss) | Outro — Margens do Rio Pontar (Teméria) | Mini-Boss | 256x256 | 0.3047 (DB: 0.3047) | 78x78 | 130% |
| `nekker_warrior` | Nekker Warrior (Mini-Boss) | Outro — Florestas de Flotsam (Teméria) | Mini-Boss | 256x256 | 0.2906 (DB: 0.2906) | 74x74 | 123% |
| `bullvore` | Bullvore (Mini-Boss) | Outro — Cripta Real de Vizima (Teméria) | Mini-Boss | 256x256 | 0.3563 (DB: 0.3563) | 91x91 | 152% |
| `tumulir` | Tumulir (Mini-Boss) | Outro — Esgotos de Vizima (Teméria) | Mini-Boss | 256x256 | 0.3188 (DB: 0.3188) | 82x82 | 137% |
| `bruxa_lamuriosa` | Bruxa Lamuriosa (Mini-Boss) | Outro — Catacumbas da Ilha do Templo (Novigrad) | Mini-Boss | 256x256 | 0.3094 (DB: 0.3094) | 79x79 | 132% |
| `ignis_fatuus` | Ignis Fatuus (Mini-Boss) | Outro — Ruas e Esgotos de Oxenfurt (Redânia) | Mini-Boss | 256x256 | 0.3094 (DB: 0.3094) | 79x79 | 132% |
| `lobisomem_ch2` | Lobisomem (Mini-Boss) | Outro — Planície da Névoa (Kaedwen) | Mini-Boss | 256x256 | 0.3422 (DB: 0.3422) | 88x88 | 147% |
| `elemental_da_terra` | Elemental da Terra (Mini-Boss) | Outro — Ruínas de Kaer Morhen / Montanhas de Kaedwen | Mini-Boss | 256x256 | 0.3703 (DB: 0.3703) | 95x95 | 158% |
| `koshchey` | Koshchey (Mini-Boss) | Outro — Mundo Pintado da Mansão Von Everec (Redânia Oriental) | Mini-Boss | 256x256 | 0.3703 (DB: 0.3703) | 95x95 | 158% |
| `troll_de_pedra` | Troll de Pedra (Mini-Boss) | Cap. 3 (Toussaint) — Moinho de Dulcinea | Mini-Boss | 256x256 | 0.3703 (DB: 0.3703) | 95x95 | 158% |
| `jackapace` | Jackapace (Mini-Boss) | Outro — Arena do Torneio de Beauclair | Mini-Boss | 256x256 | 0.3469 (DB: 0.3469) | 89x89 | 148% |
| `arquespora` | Arquespora (Mini-Boss) | Outro — Vinhedos de Coronata e Vermentino | Mini-Boss | 256x256 | 0.3422 (DB: 0.3422) | 88x88 | 147% |
| `beannshie` | Beann'shie (Mini-Boss) | Outro — Ruínas de Trastamara | Mini-Boss | 256x256 | 0.3094 (DB: 0.3094) | 79x79 | 132% |
| `lagaz` | Lagaz (Mini-Boss) | Outro — Monte Gorgon | Mini-Boss | 256x256 | 0.3563 (DB: 0.3563) | 91x91 | 152% |
| `opinicus` | Opinicus (Mini-Boss) | Outro — Picos de Sansretour | Mini-Boss | 256x256 | 0.3563 (DB: 0.3563) | 91x91 | 152% |
| `pryskirniks` | Pryskirniks (Mini-Boss) | Outro — Ruínas do Castelo de Zurbarrán | Mini-Boss | 256x256 | 0.3094 (DB: 0.3094) | 79x79 | 132% |
| `garkain` | Garkain (Mini-Boss) | Cap. 3 (Toussaint) — Tesham Mutna | Mini-Boss | 256x256 | 0.3188 (DB: 0.3188) | 82x82 | 137% |
| `lamia` | Lâmia (Mini-Boss) | Outro — Caverna do Sonegado Ancião | Mini-Boss | 256x256 | 0.3094 (DB: 0.3094) | 79x79 | 132% |
| `fantasma_da_cinderela` | Cachinhos Dourados (Mini-Boss) | Outro — Terra das Mil Fábulas | Mini-Boss | 256x256 | 0.293 (DB: 0.293) | 75x75 | 125% |
| `abaya` | Abaya (Mini-Boss) | Outro — Costa de Ard Skellig | Mini-Boss | 256x256 | 0.3141 (DB: 0.3141) | 80x80 | 133% |
| `harpia_celaeno` | Harpia Celaeno (Mini-Boss) | Outro — Penhascos de Spikeroog | Mini-Boss | 256x256 | 0.3094 (DB: 0.3094) | 79x79 | 132% |
| `berserker` | Berserker (Mini-Boss) | Outro — Floresta de Fayrlund | Mini-Boss | 256x256 | 0.3234 (DB: 0.3234) | 83x83 | 138% |
| `ciclope` | Ciclope (Mini-Boss) | Outro — Montanhas de An Skellig | Mini-Boss | 256x256 | 0.3867 (DB: 0.3867) | 99x99 | 165% |
| `elemental_de_gelo` | Elemental de Gelo (Mini-Boss) | Outro — Undvik | Mini-Boss | 256x256 | 0.3703 (DB: 0.3703) | 95x95 | 158% |
| `nocnica` | Nocnica (Mini-Boss) | Outro — Slorvag | Mini-Boss | 256x256 | 0.3164 (DB: 0.3164) | 81x81 | 135% |
| `sylvano` | Sylvano (Mini-Boss) | Cap. 4 (Skellige) — Jardim de Freya | Mini-Boss | 256x256 | 0.3469 (DB: 0.3469) | 89x89 | 148% |
| `kraken` | Kraken (Mini-Boss) | Outro — Altar Submerso de Skellige | Mini-Boss | 256x256 | 0.3937 (DB: 0.3937) | 101x101 | 168% |
| `penitente` | Penitente (Mini-Boss) | Outro — Ilha de Eldberg | Mini-Boss | 256x256 | 0.3188 (DB: 0.3188) | 82x82 | 137% |
| `mosca_da_zerrikania` | Mosca da Zerrikânea (Mini-Boss) | Outro — Dunas da Costa de Ofieri | Mini-Boss | 256x256 | 0.3141 (DB: 0.3141) | 80x80 | 133% |
| `anfisbena` | Anfisbena (Mini-Boss) | Outro — Oásis de Zangvebar | Mini-Boss | 256x256 | 0.3234 (DB: 0.3234) | 83x83 | 138% |
| `gigaescorpiao` | Gigaescorpião (Mini-Boss) | Outro — Deserto de Korath | Mini-Boss | 256x256 | 0.3703 (DB: 0.3703) | 95x95 | 158% |
| `protego` | Protego (Mini-Boss) | Outro — Ruínas do Templo Solar | Mini-Boss | 256x256 | 0.3469 (DB: 0.3469) | 89x89 | 148% |
| `esfinge` | Esfinge (Mini-Boss) | Outro — Cânion das Sombras Escaldantes | Mini-Boss | 256x256 | 0.3633 (DB: 0.3633) | 93x93 | 155% |
| `aranha_gigante_da_zerrikania` | Aranha Gigante da Zerrikânea (Mini-Boss) | Outro — Catacumbas dos Sultões Antigos | Mini-Boss | 256x256 | 0.3703 (DB: 0.3703) | 95x95 | 158% |
| `dao` | D'ao (Mini-Boss) | Outro — Fortaleza de Obsidiana | Mini-Boss | 256x256 | 0.375 (DB: 0.375) | 96x96 | 160% |
| `yghern` | Yghern (Mini-Boss) | Cap. 5 (Ofieri) — Sea of Sands | Mini-Boss | 256x256 | 0.375 (DB: 0.375) | 96x96 | 160% |
| `peryton` | Peryton (Mini-Boss) | Outro — Torre dos Ventos de Ofieri | Mini-Boss | 256x256 | 0.3563 (DB: 0.3563) | 91x91 | 152% |
| `mago_de_ofieri` | Mago de Ofieri (Mini-Boss) | Outro — Palácio Astral de Ofieri | Mini-Boss | 256x256 | 0.3047 (DB: 0.3047) | 78x78 | 130% |

### Boss (67)

| ID | Nome | Capítulo / Mapa | Tier | Resolução Frame (px) | `scale` Atual (Runtime / DB) | Tamanho Renderizado Final (LxA px) | % vs Geralt (60px = 100%) |
|---|---|---|---|---:|---:|---:|---:|
| `grifo` | Grifo (Boss) | Outro — Encruzilhada do Pomar | Boss | 256x256 | 0.4406 (DB: 0.4406) | 113x113 | 188% |
| `damadapeste` | Dama da Peste (Boss) | Outro — Ilha Tarrafa | Boss | 256x256 | 0.3633 (DB: 0.3633) | 93x93 | 155% |
| `jenny_dos_bosques` | Jenny dos Bosques (Boss) | Outro — Midcopse | Boss | 256x256 | 0.3633 (DB: 0.3633) | 93x93 | 155% |
| `cocatriz` | Cocatriz (Boss) | Outro — Ruínas Carbonizadas | Boss | 256x256 | 0.4336 (DB: 0.4336) | 111x111 | 185% |
| `bruxasepulcral` | Bruxa Sepulcral (Boss) | Outro — Lindenvale | Boss | 256x256 | 0.3703 (DB: 1.975) | 95x95 | 158% |
| `ekkimu` | Ekkimu (Boss) | Outro — Byways | Boss | 256x256 | 0.375 (DB: 2) | 96x96 | 160% |
| `harrisi` | Harrisi (Boss) | Outro — Mina do Irmão Desaparecido | Boss | 256x256 | 0.4406 (DB: 0.4406) | 113x113 | 188% |
| `dlc_boss_lugubre` | Lúgubre, o Dullahan (Boss) | Cap. 6 (DLC) — Daevon — Kaedwen | Boss | 256x256 | 0.3891 (DB: 0.3891) | 100x100 | 167% |
| `dlc_escuridao_templo` | Escuridão do Templo (Boss) | Cap. 6 (DLC) — Vattweir — Templo de Baltazar | Boss | 256x256 | 0.4688 (DB: 0.4688) | 120x120 | 200% |
| `dlc_rainha_branca` | Rainha Branca, Moira Superior (Boss) | Cap. 6 (DLC) — Tauren — Terra Independente de Sodden | Boss | 256x256 | 0.3891 (DB: 0.3891) | 100x100 | 167% |
| `liche` | Liche  (Boss) | Outro — Carvalho Ancestral | Boss | 256x256 | 0.3844 (DB: 0.3844) | 98x98 | 163% |
| `dlc_shaw_okami` | Shaw Okami (Boss) | Cap. 6 (DLC) — Callejan — Ilha de Inis Porhoet | Boss | 256x256 | 0.3797 (DB: 0.3797) | 97x97 | 162% |
| `dlc_helel` | Helel (Boss) | Cap. 6 (DLC) — Casa das Lágrimas — Tir Tochair | Boss | 256x256 | 0.3891 (DB: 0.3891) | 100x100 | 167% |
| `dlc_boss_nargor` | Nargor (Boss) | Cap. 6 (DLC) — Kaer Levr — Fortaleza da Ordem Primordial | Boss | 256x256 | 0.4172 (DB: 0.4172) | 107x107 | 178% |
| `dlc_boss_darko` | Darko, o Sombrio (Boss) | Cap. 6 (DLC) — Castelo Rhys | Boss | 256x256 | 0.3844 (DB: 0.3844) | 98x98 | 163% |
| `dlc_nightfall` | Nightfall (Boss) | Cap. 6 (DLC) — Caed Myrkvid — Terras de Edengarden | Boss | 256x256 | 0.3984 (DB: 0.3984) | 102x102 | 170% |
| `fiend` | Demônio — Fiend (Boss) | Outro — Pântano Retorcido | Boss | 256x256 | 0.5109 (DB: 0.5109) | 131x131 | 218% |
| `dlc_boss_verdum` | Verdum, o Corruptor (Boss) | Cap. 6 (DLC) — Gruta do Diabo | Boss | 256x256 | 0.4688 (DB: 0.4688) | 120x120 | 200% |
| `dlc_boss_lysandro` | Lysandro, o Primordial (Boss Final) | Cap. 6 (DLC) — Fortaleza Primordial — Castell Graupian | Boss | 256x256 | 0.3984 (DB: 0.3984) | 102x102 | 170% |
| `fetulho` | Fetulho (Boss) | Cap. 1 (Pomar/Velen) — Poleiro do Corvo | Boss | 256x256 | 0.4336 (DB: 0.4336) | 111x111 | 185% |
| `kayran` | Kayran (Boss) | Outro — Margens do Rio Pontar (Teméria) | Boss | 256x256 | 0.5508 (DB: 0.5508) | 141x141 | 235% |
| `o_fantasma_apiario` | O Fantasma Apiário — Cérbero da Caçada Selvagem | Outro — Apiário de Honeyfill (Arredores de Novigrad) | Boss | 256x256 | 0.4336 (DB: 0.4336) | 111x111 | 185% |
| `rainha_endriuga` | Rainha Endriúga (Boss) | Outro — Florestas de Flotsam (Teméria) | Boss | 256x256 | 0.4406 (DB: 0.4406) | 113x113 | 188% |
| `nithral` | Nithral — Guerreiro da Caçada (Boss) | Cap. 4 (Skellige) — Undvik — Campo de Gelo | Boss | 256x256 | 0.3937 (DB: 0.3937) | 101x101 | 168% |
| `striga` | Estrige — Striga (Boss) | Outro — Cripta Real de Vizima (Teméria) | Boss | 256x256 | 0.3703 (DB: 0.3703) | 95x95 | 158% |
| `zeugl` | Zeugl (Boss) | Outro — Esgotos de Vizima (Teméria) | Boss | 256x256 | 0.5109 (DB: 0.5109) | 131x131 | 218% |
| `draugir` | Draugir — Draug (Boss) | Outro — Planície da Névoa (Kaedwen) | Boss | 256x256 | 0.45 (DB: 0.45) | 115x115 | 192% |
| `katakan` | Katakan (Boss) | Outro — Catacumbas da Ilha do Templo (Novigrad) | Boss | 256x256 | 0.3703 (DB: 0.3703) | 95x95 | 158% |
| `sapo_principe` | Sapo Príncipe (Boss) | Outro — Ruas e Esgotos de Oxenfurt (Redânia) | Boss | 256x256 | 0.4406 (DB: 0.4406) | 113x113 | 188% |
| `frightener` | Espanto — Frightener (Boss) | Outro — Ruínas de Kaer Morhen / Montanhas de Kaedwen | Boss | 256x256 | 0.5109 (DB: 0.5109) | 131x131 | 218% |
| `etereo` | Etéreo — O Maior Medo de Iris (Boss) | Outro — Mundo Pintado da Mansão Von Everec (Redânia Oriental) | Boss | 256x256 | 0.375 (DB: 0.375) | 96x96 | 160% |
| `golyat` | Golyat (Boss) | Cap. 3 (Toussaint) — Moinho de Dulcinea | Boss | 256x256 | 0.5273 (DB: 0.5273) | 135x135 | 225% |
| `shaelmaar` | Shaelmaar (Boss) | Outro — Arena do Torneio de Beauclair | Boss | 256x256 | 0.45 (DB: 0.45) | 115x115 | 192% |
| `gruteiro` | Gruteiro (Boss) | Outro — Vinhedos de Coronata e Vermentino | Boss | 256x256 | 0.45 (DB: 0.45) | 115x115 | 192% |
| `boss_imlerith` | Imlerith — General da Caçada Selvagem (Boss) | Caçada Selvagem — Arena da Caçada — Imlerith (Lv 90) | Boss | 256x256 | 0.4125 (DB: 0.4125) | 106x106 | 177% |
| `liche_anciao` | Liche Ancião (Boss) | Outro — Ruínas de Trastamara | Boss | 256x256 | 0.3891 (DB: 0.3891) | 100x100 | 167% |
| `basilisco_de_prata` | Basilisco de Prata (Boss) | Outro — Monte Gorgon | Boss | 256x256 | 0.4547 (DB: 0.4547) | 116x116 | 193% |
| `arquegrifo` | Arquegrifo (Boss) | Outro — Picos de Sansretour | Boss | 256x256 | 0.4641 (DB: 0.4641) | 119x119 | 198% |
| `korrigan` | Korrigan (Boss) | Outro — Ruínas do Castelo de Zurbarrán | Boss | 256x256 | 0.4406 (DB: 0.4406) | 113x113 | 188% |
| `protofleder` | Protofleder (Boss) | Cap. 3 (Toussaint) — Tesham Mutna | Boss | 256x256 | 0.3891 (DB: 0.3891) | 100x100 | 167% |
| `orianna` | Orianna (Boss) | Outro — Caverna do Sonegado Ancião | Boss | 256x256 | 0.3703 (DB: 0.3703) | 95x95 | 158% |
| `bruxa_ma` | Bruxa Má (Boss) | Outro — Terra das Mil Fábulas | Boss | 256x256 | 0.3703 (DB: 0.3703) | 95x95 | 158% |
| `ekhnidea` | Ekhnidea (Boss) | Outro — Costa de Ard Skellig | Boss | 256x256 | 0.3844 (DB: 0.3844) | 98x98 | 163% |
| `kernun` | Kernun (Boss) | Outro — Floresta de Fayrlund | Boss | 256x256 | 0.4641 (DB: 0.4641) | 119x119 | 198% |
| `melusine` | Melusine (Boss) | Outro — Penhascos de Spikeroog | Boss | 256x256 | 0.3891 (DB: 0.3891) | 100x100 | 167% |
| `chernobog` | Chernobog (Boss) | Outro — Ilha de Eldberg | Boss | 256x256 | 0.4641 (DB: 0.4641) | 119x119 | 198% |
| `gigante_de_gelo` | Gigante de Gelo (Boss) | Outro — Undvik | Boss | 256x256 | 0.5578 (DB: 0.5578) | 143x143 | 238% |
| `hym` | Hym (Boss) | Outro — Slorvag | Boss | 256x256 | 0.3844 (DB: 0.3844) | 98x98 | 163% |
| `boss_morkvarg` | Morkvarg (Boss) | Cap. 4 (Skellige) — Jardim de Freya | Boss | 256x256 | 0.3797 (DB: 0.3797) | 97x97 | 162% |
| `morvudd` | Morvudd (Boss) | Outro — Montanhas de An Skellig | Boss | 256x256 | 0.5203 (DB: 0.5203) | 133x133 | 222% |
| `alquimista` | Alquimista — Moira (Boss) | Outro — Montanha Careca — Ilha Sagrada | Boss | 256x256 | 0.375 (DB: 0.375) | 96x96 | 160% |
| `dagon` | Dagon (Boss) | Outro — Altar Submerso de Skellige | Boss | 256x256 | 0.5742 (DB: 0.5742) | 147x147 | 245% |
| `sibilante` | Sibilante — Moira (Boss) | Outro — Montanha Careca — Ilha Sagrada | Boss | 256x256 | 0.3703 (DB: 0.3703) | 95x95 | 158% |
| `tecela` | Tecelã — Moira (Boss) | Outro — Montanha Careca — Ilha Sagrada | Boss | 256x256 | 0.3703 (DB: 0.3703) | 95x95 | 158% |
| `boss_caranthir` | Caranthir — Navegador da Caçada Selvagem (Boss) | Caçada Selvagem — Arena da Caçada — Caranthir (Lv 105) | Boss | 256x256 | 0.3891 (DB: 0.3891) | 100x100 | 167% |
| `boss_eredin` | Eredin — Rei da Caçada Selvagem (Boss) | Caçada Selvagem — Arena da Caçada — Eredin (Lv 110) | Boss | 256x256 | 0.3984 (DB: 0.3984) | 102x102 | 170% |
| `aeschna` | Aeschna (Boss) | Outro — Dunas da Costa de Ofieri | Boss | 256x256 | 0.4547 (DB: 0.4547) | 116x116 | 193% |
| `armadilha_solar` | Armadilha Solar (Boss) | Outro — Oásis de Zangvebar | Boss | 256x256 | 0.4547 (DB: 0.4547) | 116x116 | 193% |
| `verme_de_areia` | Verme de Areia (Boss) | Outro — Deserto de Korath | Boss | 256x256 | 0.5578 (DB: 0.5578) | 143x143 | 238% |
| `ifrit` | Ifrit (Boss) | Outro — Ruínas do Templo Solar | Boss | 256x256 | 0.3891 (DB: 0.3891) | 100x100 | 167% |
| `chorabash` | Chorabash (Boss) | Outro — Cânion das Sombras Escaldantes | Boss | 256x256 | 0.5344 (DB: 0.5344) | 137x137 | 228% |
| `therazane` | Therazane (Boss) | Outro — Catacumbas dos Sultões Antigos | Boss | 256x256 | 0.5508 (DB: 0.5508) | 141x141 | 235% |
| `dragao_vermelho` | Dragão Vermelho (Boss) | Outro — Fortaleza de Obsidiana | Boss | 256x256 | 0.6094 (DB: 0.6094) | 156x156 | 260% |
| `manticora` | Manticora (Boss) | Cap. 5 (Ofieri) — Sea of Sands | Boss | 256x256 | 0.4688 (DB: 0.4688) | 120x120 | 200% |
| `djinn` | Djinn (Boss) | Outro — Torre dos Ventos de Ofieri | Boss | 256x256 | 0.457 (DB: 0.457) | 117x117 | 195% |
| `gaunter_odimm_boss` | Gaunter O'Dimm — Senhor dos Desejos (Boss Final) | Outro — Palácio Astral de Ofieri | Boss | 256x256 | 0.3703 (DB: 0.3703) | 95x95 | 158% |
| `boss_geels` | Ge'els — Conselheiro da Caçada Selvagem (Boss) | Caçada Selvagem — Arena da Caçada — Ge'els (Lv 160) | Boss | 256x256 | 0.3844 (DB: 0.3844) | 98x98 | 163% |

### World Boss (3)

| ID | Nome | Capítulo / Mapa | Tier | Resolução Frame (px) | `scale` Atual (Runtime / DB) | Tamanho Renderizado Final (LxA px) | % vs Geralt (60px = 100%) |
|---|---|---|---|---:|---:|---:|---:|
| `caseiro` | Caseiro — Caretaker (World Boss) | Cap. 1 (Pomar/Velen) — Kaer Morhen | World Boss | 256x256 | 0.5273 (DB: 0.5273) | 135x135 | 225% |
| `volet_meir` | Volet Meir — Mãe Imortal (World Boss) | Cap. 1 (Pomar/Velen) — Kaer Morhen | World Boss | 256x256 | 0.5578 (DB: 0.5578) | 143x143 | 238% |
| `ruehin` | Ruehin — Demônio Antigo (World Boss) | Cap. 1 (Pomar/Velen) — Kaer Morhen | World Boss | 256x256 | 0.5906 (DB: 0.5906) | 151x151 | 252% |

