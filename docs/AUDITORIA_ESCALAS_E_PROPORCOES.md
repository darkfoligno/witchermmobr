# Auditoria de Escalas, Dimensões e Proporções Atuais

> Referência base no `GameScene.js`: `TARGET_GERALT_PX = 60` (Geralt = **100%**).  
> Nota técnica: Heróis usam `getNormalizedHumanScale` (escala pela altura opaca do frame 0). Monstros usam `applyMonsterScale` (escala pela altura total `frame_h` do frame, com teto absoluto de `120px` = `200%` do Geralt, ignorando `monsters.scale` do banco).

## 1. Todos os Heróis Jogáveis (26 heróis)

| ID | Nome | Raça / Porte | Resolução do Frame (px) | `scale` Atual | Tamanho Renderizado Final (LxA px) | Hitbox Atual |
|---|---|---|---:|---:|---:|---|
| `cerys` | Cerys an Craite | Humano (60px) | 256x256 | 0.303 | 78x78 | Tile 32x32 (colisão) / Sprite 78x78px (clique) |
| `ciri` | Cirilla (Ciri) | Humana / Sangue Ancestral (60px) | 256x256 | 0.3093 | 79x79 | Tile 32x32 (colisão) / Sprite 79x79px (clique) |
| `dandelion` | Dandelion (Jaskier) | Humano (60px) | 256x256 | 0.297 | 76x76 | Tile 32x32 (colisão) / Sprite 76x76px (clique) |
| `dettlaff` | Dettlaff van der Eretein | Vampiro Superior (60px) | 256x256 | 0.3046 | 78x78 | Tile 32x32 (colisão) / Sprite 78x78px (clique) |
| `dijkstra` | Sigismund Dijkstra | Humano (60px) | 256x256 | 0.3 | 77x77 | Tile 32x32 (colisão) / Sprite 77x77px (clique) |
| `eskel` | Eskel | Bruxo (Mutante, 60px) | 256x256 | 0.2927 | 75x75 | Tile 32x32 (colisão) / Sprite 75x75px (clique) |
| `filippa` | Filippa Eilhart | Humana / Feiticeira (60px) | 256x256 | 0.2985 | 76x76 | Tile 32x32 (colisão) / Sprite 76x76px (clique) |
| `fringilla` | Fringilla Vigo | Humana / Feiticeira (60px) | 256x256 | 0.297 | 76x76 | Tile 32x32 (colisão) / Sprite 76x76px (clique) |
| `geralt` | Geralt de Rívia | Bruxo (Mutante, 60px) | 256x256 | 0.2941 | 75x75 | Tile 32x32 (colisão) / Sprite 75x75px (clique) |
| `hjalmar` | Hjalmar an Craite | Humano (60px) | 256x256 | 0.3046 | 78x78 | Tile 32x32 (colisão) / Sprite 78x78px (clique) |
| `iorveth` | Iorveth | Elfo (Aen Seidhe, 60px) | 256x256 | 0.3046 | 78x78 | Tile 32x32 (colisão) / Sprite 78x78px (clique) |
| `keira` | Keira Metz | Humana / Feiticeira (60px) | 256x256 | 0.303 | 78x78 | Tile 32x32 (colisão) / Sprite 78x78px (clique) |
| `lambert` | Lambert | Bruxo (Mutante, 60px) | 256x256 | 0.3015 | 77x77 | Tile 32x32 (colisão) / Sprite 77x77px (clique) |
| `letho` | Letho de Gulet | Bruxo (Mutante, 60px) | 256x256 | 0.3077 | 79x79 | Tile 32x32 (colisão) / Sprite 79x79px (clique) |
| `morkvarg` | Morkvarg | Amaldiçoado / Lobisomem (60px) | 256x256 | 0.3109 | 80x80 | Tile 32x32 (colisão) / Sprite 80x80px (clique) |
| `olgierd` | Olgierd von Everec | Humano (60px) | 256x256 | 0.297 | 76x76 | Tile 32x32 (colisão) / Sprite 76x76px (clique) |
| `priscilla` | Priscilla | Humano (60px) | 256x256 | 0.3125 | 80x80 | Tile 32x32 (colisão) / Sprite 80x80px (clique) |
| `regis` | Régis | Vampiro Superior (60px) | 256x256 | 0.3061 | 78x78 | Tile 32x32 (colisão) / Sprite 78x78px (clique) |
| `saskia` | Saskia | Humana / Dragão (Forma Humana, 60px) | 256x256 | 0.3046 | 78x78 | Tile 32x32 (colisão) / Sprite 78x78px (clique) |
| `shani` | Shani | Humano (60px) | 256x256 | 0.2927 | 75x75 | Tile 32x32 (colisão) / Sprite 75x75px (clique) |
| `syanna` | Syanna | Humano (60px) | 256x256 | 0.303 | 78x78 | Tile 32x32 (colisão) / Sprite 78x78px (clique) |
| `triss` | Triss Merigold | Humana / Feiticeira (60px) | 256x256 | 0.3015 | 77x77 | Tile 32x32 (colisão) / Sprite 77x77px (clique) |
| `vivienne` | Vivienne de Tabris | Humana / Amaldiçoada (Oriole, 60px) | 256x256 | 0.3061 | 78x78 | Tile 32x32 (colisão) / Sprite 78x78px (clique) |
| `vlodimir` | Vlodimir von Everec | Espectro / Nobre (60px) | 256x256 | 0.3077 | 79x79 | Tile 32x32 (colisão) / Sprite 79x79px (clique) |
| `yennefer` | Yennefer de Vengerberg | Humana / Feiticeira (60px) | 256x256 | 0.303 | 78x78 | Tile 32x32 (colisão) / Sprite 78x78px (clique) |
| `zoltan` | Zoltan Chivay | Anão (0.80× = 48px) | 256x256 | 0.2297 | 59x59 | Tile 32x32 (colisão) / Sprite 59x59px (clique) |

## 2. Todas as Criaturas por Tier (199 criaturas)

### Monstro Normal (77)

| ID | Nome | Capítulo / Mapa | Tier | Resolução Frame (px) | `scale` Atual (Runtime / DB) | Tamanho Renderizado Final (LxA px) | % vs Geralt (60px = 100%) |
|---|---|---|---|---:|---:|---:|---:|
| `ovelha` | Ovelha | Sem Mapa | Monstro Normal | 24x32 | 1.5 (DB: 2.063) | 36x48 | 80% |
| `porco` | Porco | Sem Mapa | Monstro Normal | 24x32 | 1.5 (DB: 2.063) | 36x48 | 80% |
| `vaca` | Vaca | Sem Mapa | Monstro Normal | 30x40 | 1.2 (DB: 1.45) | 36x48 | 80% |
| `lobo` | Lobo Selvagem | Outro — Encruzilhada do Pomar | Monstro Normal | 256x256 | 0.2578 (DB: 0.25) | 66x66 | 110% |
| `rato` | Rato | Outro — Ilha Tarrafa | Monstro Normal | 71x58 | 0.8276 (DB: 2.063) | 59x48 | 80% |
| `urso` | Urso | Outro — Encruzilhada do Pomar | Monstro Normal | 256x256 | 0.3398 (DB: 0.42) | 87x87 | 145% |
| `afogador` | Afogador | Outro — Ilha Tarrafa | Monstro Normal | 256x256 | 0.2578 (DB: 0.27) | 66x66 | 110% |
| `aparicao` | Aparição | Outro — Ilha Tarrafa, Midcopse | Monstro Normal | 256x256 | 0.2578 (DB: 0.31) | 66x66 | 110% |
| `barghest` | Barghest | Outro — Midcopse | Monstro Normal | 256x256 | 0.2578 (DB: 1.375) | 66x66 | 110% |
| `harpia` | Harpia | Outro — Ruínas Carbonizadas | Monstro Normal | 256x256 | 0.2578 (DB: 0.3) | 66x66 | 110% |
| `lugubre` | Lúgubre | Cap. 1 (Pomar/Velen) — Pomar Branco | Monstro Normal | 256x256 | 0.3398 (DB: 0.48) | 87x87 | 145% |
| `carnical` | Carniçal | Outro — Ruínas Carbonizadas | Monstro Normal | 256x256 | 0.2578 (DB: 0.27) | 66x66 | 110% |
| `verdum` | Verdum | Cap. 1 (Pomar/Velen) — Pomar Branco | Monstro Normal | 256x256 | 0.2578 (DB: 0.34) | 66x66 | 110% |
| `barroso` | Barroso (Mucknixer) | Outro — Lindenvale | Monstro Normal | 256x256 | 0.2578 (DB: 1.45) | 66x66 | 110% |
| `carnical_atroz` | Carniçal Atroz | Outro — Lindenvale | Monstro Normal | 256x256 | 0.2578 (DB: 0.33) | 66x66 | 110% |
| `gargula` | Gárgula | Outro — Byways | Monstro Normal | 256x256 | 0.3398 (DB: 0.44) | 87x87 | 145% |
| `nekker` | Nekker | Outro — Mina do Irmão Desaparecido | Monstro Normal | 256x256 | 0.1875 (DB: 1.15) | 48x48 | 80% |
| `cerberus_cacada` | Cão da Caçada Selvagem | Sem Mapa | Monstro Normal | 256x256 | 0.2578 (DB: 0.33) | 66x66 | 110% |
| `golem` | Golem | Outro — Byways | Monstro Normal | 256x256 | 0.3398 (DB: 0.5) | 87x87 | 145% |
| `pantera` | Pantera Negra | Outro — Carvalho Ancestral | Monstro Normal | 256x256 | 0.2578 (DB: 1.45) | 66x66 | 110% |
| `sucubo` | Súcubo | Outro — Carvalho Ancestral | Monstro Normal | 256x256 | 0.2578 (DB: 1.55) | 66x66 | 110% |
| `endriuga` | Endriúga | Outro — Pântano Retorcido | Monstro Normal | 256x256 | 0.2578 (DB: 0.34) | 66x66 | 110% |
| `dlc_grigori` | Grigori | Cap. 6 (DLC) — Daevon — Kaedwen | Monstro Normal | 256x256 | 0.2578 (DB: 0.34) | 66x66 | 110% |
| `bruxaquatica` | Bruxa Aquática | Outro — Pântano Retorcido | Monstro Normal | 256x256 | 0.2578 (DB: 0.31) | 66x66 | 110% |
| `guerreiroendriuga` | Guerreiro Endriúga | Outro — Pântano Retorcido | Monstro Normal | 256x256 | 0.2578 (DB: 1.95) | 66x66 | 110% |
| `dlc_jagruma` | Jagruma | Cap. 6 (DLC) — Vattweir — Templo de Baltazar | Monstro Normal | 256x256 | 0.2578 (DB: 0.34) | 66x66 | 110% |
| `dlc_alex_tauren` | Alex de Tauren | Cap. 6 (DLC) — Tauren — Terra Independente de Sodden | Monstro Normal | 256x256 | 0.2578 (DB: 0.34) | 66x66 | 110% |
| `dlc_aspidochelone` | Aspidochelone | Cap. 6 (DLC) — Callejan — Ilha de Inis Porhoet | Monstro Normal | 256x256 | 0.2578 (DB: 0.34) | 66x66 | 110% |
| `dlc_obake` | Obake | Cap. 6 (DLC) — Casa das Lágrimas — Tir Tochair | Monstro Normal | 256x256 | 0.2578 (DB: 0.34) | 66x66 | 110% |
| `dlc_bassalto` | Bassalto | Cap. 6 (DLC) — Kaer Levr — Fortaleza da Ordem Primordial | Monstro Normal | 256x256 | 0.2578 (DB: 0.34) | 66x66 | 110% |
| `dlc_corvino` | Corvino | Cap. 6 (DLC) — Castelo Rhys | Monstro Normal | 256x256 | 0.2578 (DB: 0.34) | 66x66 | 110% |
| `necroso` | Necroso | Cap. 1 (Pomar/Velen) — Poleiro do Corvo | Monstro Normal | 256x256 | 0.2578 (DB: 0.32) | 66x66 | 110% |
| `dlc_asper` | Ásper | Cap. 6 (DLC) — Caed Myrkvid — Terras de Edengarden | Monstro Normal | 256x256 | 0.2578 (DB: 0.34) | 66x66 | 110% |
| `aparicaonoturna` | Aparição Noturna | Cap. 1 (Pomar/Velen) — Poleiro do Corvo | Monstro Normal | 256x256 | 0.2578 (DB: 0.35) | 66x66 | 110% |
| `dlc_chortor` | Chortor | Cap. 6 (DLC) — Gruta do Diabo | Monstro Normal | 256x256 | 0.2578 (DB: 0.34) | 66x66 | 110% |
| `dlc_karkan` | Karkan | Cap. 6 (DLC) — Fortaleza Primordial — Castell Graupian | Monstro Normal | 256x256 | 0.2578 (DB: 0.34) | 66x66 | 110% |
| `javali_selvagem` | Javali Selvagem | Outro — Apiário de Honeyfill (Arredores de Novigrad) | Monstro Normal | 256x256 | 0.2578 (DB: 0.34) | 66x66 | 110% |
| `afogador_mortal` | Afogador Mortal | Outro — Margens do Rio Pontar (Teméria) | Monstro Normal | 256x256 | 0.2578 (DB: 0.34) | 66x66 | 110% |
| `endriuga_macho` | Endriúga Macho | Outro — Florestas de Flotsam (Teméria) | Monstro Normal | 256x256 | 0.2578 (DB: 0.34) | 66x66 | 110% |
| `devoradora` | Devoradora | Outro — Cripta Real de Vizima (Teméria) | Monstro Normal | 256x256 | 0.2578 (DB: 0.34) | 66x66 | 110% |
| `perfuroso` | Perfuroso | Outro — Esgotos de Vizima (Teméria) | Monstro Normal | 256x256 | 0.2578 (DB: 0.34) | 66x66 | 110% |
| `aracnomorfo` | Aracnomorfo | Outro — Catacumbas da Ilha do Templo (Novigrad) | Monstro Normal | 256x256 | 0.2578 (DB: 0.34) | 66x66 | 110% |
| `nevoloso` | Nevoloso | Outro — Ruas e Esgotos de Oxenfurt (Redânia) | Monstro Normal | 256x256 | 0.2578 (DB: 0.34) | 66x66 | 110% |
| `equinope` | Equinope | Outro — Planície da Névoa (Kaedwen) | Monstro Normal | 256x256 | 0.2578 (DB: 0.34) | 66x66 | 110% |
| `elemental_do_fogo` | Elemental do Fogo | Outro — Ruínas de Kaer Morhen / Montanhas de Kaedwen | Monstro Normal | 256x256 | 0.2578 (DB: 0.34) | 66x66 | 110% |
| `kikimore` | Kikimore | Outro — Mundo Pintado da Mansão Von Everec (Redânia Oriental) | Monstro Normal | 256x256 | 0.2578 (DB: 0.34) | 66x66 | 110% |
| `javali_de_toussaint` | Javali de Toussaint | Cap. 3 (Toussaint) — Moinho de Dulcinea | Monstro Normal | 256x256 | 0.2578 (DB: 0.34) | 66x66 | 110% |
| `centopeia_gigante` | Centopeia Gigante | Outro — Arena do Torneio de Beauclair | Monstro Normal | 256x256 | 0.2578 (DB: 0.34) | 66x66 | 110% |
| `verme` | Verme | Outro — Vinhedos de Coronata e Vermentino | Monstro Normal | 256x256 | 0.2578 (DB: 0.34) | 66x66 | 110% |
| `tordo` | Tordo / Banshee | Outro — Ruínas de Trastamara | Monstro Normal | 256x256 | 0.2578 (DB: 0.34) | 66x66 | 110% |
| `royal_wyvern` | Royal Wyvern | Outro — Monte Gorgon | Monstro Normal | 256x256 | 0.2578 (DB: 0.34) | 66x66 | 110% |
| `basilisco` | Basilisco | Outro — Picos de Sansretour | Monstro Normal | 256x256 | 0.2578 (DB: 0.34) | 66x66 | 110% |
| `barbegazi` | Barbegazi | Outro — Ruínas do Castelo de Zurbarrán | Monstro Normal | 256x256 | 0.2578 (DB: 0.34) | 66x66 | 110% |
| `plumard` | Plumard | Cap. 3 (Toussaint) — Tesham Mutna | Monstro Normal | 256x256 | 0.2578 (DB: 0.34) | 66x66 | 110% |
| `moola` | Moola | Outro — Caverna do Sonegado Ancião | Monstro Normal | 256x256 | 0.2578 (DB: 0.34) | 66x66 | 110% |
| `lobo_mau` | Lobo Mau | Outro — Terra das Mil Fábulas | Monstro Normal | 256x256 | 0.2578 (DB: 0.34) | 66x66 | 110% |
| `sereia` | Sereia | Outro — Costa de Ard Skellig | Monstro Normal | 256x256 | 0.2578 (DB: 0.34) | 66x66 | 110% |
| `erinia` | Erínia | Outro — Penhascos de Spikeroog | Monstro Normal | 256x256 | 0.2578 (DB: 0.34) | 66x66 | 110% |
| `knocker` | Knocker | Outro — Montanhas de An Skellig | Monstro Normal | 256x256 | 0.2578 (DB: 0.34) | 66x66 | 110% |
| `rusalka` | Rusalka | Cap. 4 (Skellige) — Jardim de Freya | Monstro Normal | 256x256 | 0.2578 (DB: 0.34) | 66x66 | 110% |
| `ulfhedinn` | Ulfhedinn | Outro — Floresta de Fayrlund | Monstro Normal | 256x256 | 0.2578 (DB: 0.34) | 66x66 | 110% |
| `rotfiend` | Rotfiend | Outro — Slorvag | Monstro Normal | 256x256 | 0.2578 (DB: 0.34) | 66x66 | 110% |
| `troll_do_gelo` | Troll do Gelo | Outro — Undvik | Monstro Normal | 256x256 | 0.2578 (DB: 0.34) | 66x66 | 110% |
| `warg` | Warg | Outro — Ilha de Eldberg | Monstro Normal | 256x256 | 0.2578 (DB: 0.34) | 66x66 | 110% |
| `fugas` | Fugas | Outro — Montanha Careca — Ilha Sagrada | Monstro Normal | 256x256 | 0.2578 (DB: 0.34) | 66x66 | 110% |
| `guerreiro_vodyanoi` | Guerreiro Vodyanoi | Outro — Altar Submerso de Skellige | Monstro Normal | 256x256 | 0.2578 (DB: 0.34) | 66x66 | 110% |
| `caranguejo_das_dunas` | Caranguejo das Dunas | Outro — Dunas da Costa de Ofieri | Monstro Normal | 256x256 | 0.2578 (DB: 0.34) | 66x66 | 110% |
| `vibora_de_zerrikania` | Víbora de Zerrikania | Outro — Oásis de Zangvebar | Monstro Normal | 256x256 | 0.2578 (DB: 0.34) | 66x66 | 110% |
| `tatterwing` | Tatterwing | Outro — Deserto de Korath | Monstro Normal | 256x256 | 0.2578 (DB: 0.34) | 66x66 | 110% |
| `assassino_da_salamandra` | Assassino da Salamandra | Outro — Ruínas do Templo Solar | Monstro Normal | 256x256 | 0.2578 (DB: 0.34) | 66x66 | 110% |
| `hirikka` | Hirikka | Outro — Cânion das Sombras Escaldantes | Monstro Normal | 256x256 | 0.2578 (DB: 0.34) | 66x66 | 110% |
| `cavaleiro_amaldicoado` | Cavaleiro Amaldiçoado | Outro — Catacumbas dos Sultões Antigos | Monstro Normal | 256x256 | 0.2578 (DB: 0.34) | 66x66 | 110% |
| `bes` | Bés | Outro — Fortaleza de Obsidiana | Monstro Normal | 256x256 | 0.2578 (DB: 0.34) | 66x66 | 110% |
| `vigilosaur` | Vigilosaur | Cap. 5 (Ofieri) — Sea of Sands | Monstro Normal | 256x256 | 0.2578 (DB: 0.34) | 66x66 | 110% |
| `silfide_arcana` | Sílfide Arcana | Outro — Torre dos Ventos de Ofieri | Monstro Normal | 256x256 | 0.2578 (DB: 0.34) | 66x66 | 110% |
| `miasma` | Miasma | Outro — Palácio Astral de Ofieri | Monstro Normal | 256x256 | 0.2578 (DB: 0.34) | 66x66 | 110% |
| `geels_reflexo` | Reflexo Ancestral | Sem Mapa | Monstro Normal | 256x256 | 0.2578 (DB: 0.42) | 66x66 | 110% |

### Mini-Boss (0)

| ID | Nome | Capítulo / Mapa | Tier | Resolução Frame (px) | `scale` Atual (Runtime / DB) | Tamanho Renderizado Final (LxA px) | % vs Geralt (60px = 100%) |
|---|---|---|---|---:|---:|---:|---:|

### Boss (119)

| ID | Nome | Capítulo / Mapa | Tier | Resolução Frame (px) | `scale` Atual (Runtime / DB) | Tamanho Renderizado Final (LxA px) | % vs Geralt (60px = 100%) |
|---|---|---|---|---:|---:|---:|---:|
| `grifo` | Grifo (Boss) | Outro — Encruzilhada do Pomar | Boss | 256x256 | 0.4102 (DB: 0.58) | 105x105 | 175% |
| `damadapeste` | Dama da Peste (Boss) | Outro — Ilha Tarrafa | Boss | 256x256 | 0.4102 (DB: 0.44) | 105x105 | 175% |
| `jenny_dos_bosques` | Jenny dos Bosques (Boss) | Outro — Midcopse | Boss | 256x256 | 0.4102 (DB: 0.46) | 105x105 | 175% |
| `cocatriz` | Cocatriz (Boss) | Outro — Ruínas Carbonizadas | Boss | 256x256 | 0.4102 (DB: 0.5) | 105x105 | 175% |
| `bruxasepulcral` | Bruxa Sepulcral (Boss) | Outro — Lindenvale | Boss | 256x256 | 0.4102 (DB: 2.3) | 105x105 | 175% |
| `aracnaquintinosa` | Aracna Quitinosa (Mini-Boss) | Outro — Mina do Irmão Desaparecido | Boss | 256x256 | 0.4102 (DB: 2.15) | 105x105 | 175% |
| `arachna` | Aracna Venenosa (Mini-Boss) | Outro — Mina do Irmão Desaparecido | Boss | 256x256 | 0.4102 (DB: 0.42) | 105x105 | 175% |
| `ekkimu` | Ekkimu (Boss) | Outro — Byways | Boss | 256x256 | 0.4102 (DB: 2.4) | 105x105 | 175% |
| `harrisi` | Harrisi (Boss) | Outro — Mina do Irmão Desaparecido | Boss | 256x256 | 0.4102 (DB: 0.52) | 105x105 | 175% |
| `dlc_sussurrador` | Sussurrador (Mini-Boss) | Cap. 6 (DLC) — Daevon — Kaedwen | Boss | 256x256 | 0.4102 (DB: 0.44) | 105x105 | 175% |
| `dlc_boss_lugubre` | Lúgubre, o Dullahan (Boss) | Cap. 6 (DLC) — Daevon — Kaedwen | Boss | 256x256 | 0.4102 (DB: 0.52) | 105x105 | 175% |
| `dlc_denvis` | Denvis, Vampiro Superior (Mini-Boss) | Cap. 6 (DLC) — Vattweir — Templo de Baltazar | Boss | 256x256 | 0.4102 (DB: 0.44) | 105x105 | 175% |
| `dlc_escuridao_templo` | Escuridão do Templo (Boss) | Cap. 6 (DLC) — Vattweir — Templo de Baltazar | Boss | 256x256 | 0.4102 (DB: 0.52) | 105x105 | 175% |
| `dlc_matinta_pereira` | Matinta Pereira (Mini-Boss) | Cap. 6 (DLC) — Tauren — Terra Independente de Sodden | Boss | 256x256 | 0.4102 (DB: 0.44) | 105x105 | 175% |
| `dlc_mabel` | Feiticeira Mabel (Mini-Boss) | Cap. 6 (DLC) — Callejan — Ilha de Inis Porhoet | Boss | 256x256 | 0.4102 (DB: 0.44) | 105x105 | 175% |
| `dlc_rainha_branca` | Rainha Branca, Moira Superior (Boss) | Cap. 6 (DLC) — Tauren — Terra Independente de Sodden | Boss | 256x256 | 0.4102 (DB: 0.52) | 105x105 | 175% |
| `liche` | Liche  (Boss) | Outro — Carvalho Ancestral | Boss | 256x256 | 0.4102 (DB: 0.54) | 105x105 | 175% |
| `dlc_prestcha` | Prestcha (Mini-Boss) | Cap. 6 (DLC) — Casa das Lágrimas — Tir Tochair | Boss | 256x256 | 0.4102 (DB: 0.44) | 105x105 | 175% |
| `dlc_shaw_okami` | Shaw Okami (Boss) | Cap. 6 (DLC) — Callejan — Ilha de Inis Porhoet | Boss | 256x256 | 0.4102 (DB: 0.52) | 105x105 | 175% |
| `dlc_helel` | Helel (Boss) | Cap. 6 (DLC) — Casa das Lágrimas — Tir Tochair | Boss | 256x256 | 0.4102 (DB: 0.52) | 105x105 | 175% |
| `dlc_thalorien` | Thalorien (Mini-Boss) | Cap. 6 (DLC) — Kaer Levr — Fortaleza da Ordem Primordial | Boss | 256x256 | 0.4102 (DB: 0.44) | 105x105 | 175% |
| `dlc_etereo_darko` | Etéreo do Darko (Mini-Boss) | Cap. 6 (DLC) — Castelo Rhys | Boss | 256x256 | 0.4102 (DB: 0.44) | 105x105 | 175% |
| `dlc_boss_nargor` | Nargor (Boss) | Cap. 6 (DLC) — Kaer Levr — Fortaleza da Ordem Primordial | Boss | 64x64 | 1.6406 (DB: 0.52) | 105x105 | 175% |
| `dlc_boss_darko` | Darko, o Sombrio (Boss) | Cap. 6 (DLC) — Castelo Rhys | Boss | 64x64 | 1.6406 (DB: 0.52) | 105x105 | 175% |
| `dlc_schatten` | Schatten (Mini-Boss) | Cap. 6 (DLC) — Caed Myrkvid — Terras de Edengarden | Boss | 256x256 | 0.4102 (DB: 0.44) | 105x105 | 175% |
| `dlc_nightfall` | Nightfall (Boss) | Cap. 6 (DLC) — Caed Myrkvid — Terras de Edengarden | Boss | 256x256 | 0.4102 (DB: 0.52) | 105x105 | 175% |
| `dlc_venfayla` | Venfayla (Mini-Boss) | Cap. 6 (DLC) — Gruta do Diabo | Boss | 256x256 | 0.4102 (DB: 0.44) | 105x105 | 175% |
| `fiend` | Demônio — Fiend (Boss) | Outro — Pântano Retorcido | Boss | 256x256 | 0.4102 (DB: 0.62) | 105x105 | 175% |
| `dlc_soldados_ordem` | Soldado da Ordem (Falange) | Cap. 6 (DLC) — Fortaleza Primordial — Castell Graupian | Boss | 256x256 | 0.4102 (DB: 0.44) | 105x105 | 175% |
| `dlc_boss_verdum` | Verdum, o Corruptor (Boss) | Cap. 6 (DLC) — Gruta do Diabo | Boss | 256x256 | 0.4102 (DB: 0.52) | 105x105 | 175% |
| `dlc_boss_lysandro` | Lysandro, o Primordial (Boss Final) | Cap. 6 (DLC) — Fortaleza Primordial — Castell Graupian | Boss | 64x64 | 1.6406 (DB: 0.52) | 105x105 | 175% |
| `armored_hound` | Armored Hound (Mini-Boss) | Outro — Apiário de Honeyfill (Arredores de Novigrad) | Boss | 256x256 | 0.4102 (DB: 0.44) | 105x105 | 175% |
| `bloedzuiger` | Bloedzuiger (Mini-Boss) | Outro — Margens do Rio Pontar (Teméria) | Boss | 256x256 | 0.4102 (DB: 0.44) | 105x105 | 175% |
| `nekker_warrior` | Nekker Warrior (Mini-Boss) | Outro — Florestas de Flotsam (Teméria) | Boss | 256x256 | 0.4102 (DB: 0.44) | 105x105 | 175% |
| `fetulho` | Fetulho (Boss) | Cap. 1 (Pomar/Velen) — Poleiro do Corvo | Boss | 256x256 | 0.4102 (DB: 0.55) | 105x105 | 175% |
| `kayran` | Kayran (Boss) | Outro — Margens do Rio Pontar (Teméria) | Boss | 256x256 | 0.4102 (DB: 0.54) | 105x105 | 175% |
| `o_fantasma_apiario` | O Fantasma Apiário — Cérbero da Caçada Selvagem | Outro — Apiário de Honeyfill (Arredores de Novigrad) | Boss | 256x256 | 0.4102 (DB: 0.48) | 105x105 | 175% |
| `rainha_endriuga` | Rainha Endriúga (Boss) | Outro — Florestas de Flotsam (Teméria) | Boss | 256x256 | 0.4102 (DB: 0.48) | 105x105 | 175% |
| `bullvore` | Bullvore (Mini-Boss) | Outro — Cripta Real de Vizima (Teméria) | Boss | 256x256 | 0.4102 (DB: 0.44) | 105x105 | 175% |
| `tumulir` | Tumulir (Mini-Boss) | Outro — Esgotos de Vizima (Teméria) | Boss | 256x256 | 0.4102 (DB: 0.44) | 105x105 | 175% |
| `nithral` | Nithral — Guerreiro da Caçada (Boss) | Cap. 4 (Skellige) — Undvik — Campo de Gelo | Boss | 256x256 | 0.4102 (DB: 0.52) | 105x105 | 175% |
| `bruxa_lamuriosa` | Bruxa Lamuriosa (Mini-Boss) | Outro — Catacumbas da Ilha do Templo (Novigrad) | Boss | 256x256 | 0.4102 (DB: 0.44) | 105x105 | 175% |
| `striga` | Estrige — Striga (Boss) | Outro — Cripta Real de Vizima (Teméria) | Boss | 256x256 | 0.4102 (DB: 0.48) | 105x105 | 175% |
| `ignis_fatuus` | Ignis Fatuus (Mini-Boss) | Outro — Ruas e Esgotos de Oxenfurt (Redânia) | Boss | 256x256 | 0.4102 (DB: 0.44) | 105x105 | 175% |
| `lobisomem_ch2` | Lobisomem (Mini-Boss) | Outro — Planície da Névoa (Kaedwen) | Boss | 256x256 | 0.4102 (DB: 0.44) | 105x105 | 175% |
| `zeugl` | Zeugl (Boss) | Outro — Esgotos de Vizima (Teméria) | Boss | 256x256 | 0.4102 (DB: 0.52) | 105x105 | 175% |
| `draugir` | Draugir — Draug (Boss) | Outro — Planície da Névoa (Kaedwen) | Boss | 256x256 | 0.4102 (DB: 0.52) | 105x105 | 175% |
| `elemental_da_terra` | Elemental da Terra (Mini-Boss) | Outro — Ruínas de Kaer Morhen / Montanhas de Kaedwen | Boss | 256x256 | 0.4102 (DB: 0.46) | 105x105 | 175% |
| `katakan` | Katakan (Boss) | Outro — Catacumbas da Ilha do Templo (Novigrad) | Boss | 256x256 | 0.4102 (DB: 0.48) | 105x105 | 175% |
| `koshchey` | Koshchey (Mini-Boss) | Outro — Mundo Pintado da Mansão Von Everec (Redânia Oriental) | Boss | 256x256 | 0.4102 (DB: 0.46) | 105x105 | 175% |
| `sapo_principe` | Sapo Príncipe (Boss) | Outro — Ruas e Esgotos de Oxenfurt (Redânia) | Boss | 256x256 | 0.4102 (DB: 0.52) | 105x105 | 175% |
| `frightener` | Espanto — Frightener (Boss) | Outro — Ruínas de Kaer Morhen / Montanhas de Kaedwen | Boss | 256x256 | 0.4102 (DB: 0.56) | 105x105 | 175% |
| `troll_de_pedra` | Troll de Pedra (Mini-Boss) | Cap. 3 (Toussaint) — Moinho de Dulcinea | Boss | 256x256 | 0.4102 (DB: 0.44) | 105x105 | 175% |
| `jackapace` | Jackapace (Mini-Boss) | Outro — Arena do Torneio de Beauclair | Boss | 256x256 | 0.4102 (DB: 0.44) | 105x105 | 175% |
| `arquespora` | Arquespora (Mini-Boss) | Outro — Vinhedos de Coronata e Vermentino | Boss | 256x256 | 0.4102 (DB: 0.44) | 105x105 | 175% |
| `etereo` | Etéreo — O Maior Medo de Iris (Boss) | Outro — Mundo Pintado da Mansão Von Everec (Redânia Oriental) | Boss | 256x256 | 0.4102 (DB: 0.52) | 105x105 | 175% |
| `golyat` | Golyat (Boss) | Cap. 3 (Toussaint) — Moinho de Dulcinea | Boss | 256x256 | 0.4102 (DB: 0.52) | 105x105 | 175% |
| `beannshie` | Beann'shie (Mini-Boss) | Outro — Ruínas de Trastamara | Boss | 256x256 | 0.4102 (DB: 0.44) | 105x105 | 175% |
| `shaelmaar` | Shaelmaar (Boss) | Outro — Arena do Torneio de Beauclair | Boss | 256x256 | 0.4102 (DB: 0.52) | 105x105 | 175% |
| `gruteiro` | Gruteiro (Boss) | Outro — Vinhedos de Coronata e Vermentino | Boss | 256x256 | 0.4102 (DB: 0.52) | 105x105 | 175% |
| `lagaz` | Lagaz (Mini-Boss) | Outro — Monte Gorgon | Boss | 256x256 | 0.4102 (DB: 0.44) | 105x105 | 175% |
| `opinicus` | Opinicus (Mini-Boss) | Outro — Picos de Sansretour | Boss | 256x256 | 0.4102 (DB: 0.44) | 105x105 | 175% |
| `boss_imlerith` | Imlerith — General da Caçada Selvagem (Boss) | Caçada Selvagem — Arena da Caçada — Imlerith (Lv 90) | Boss | 256x256 | 0.4102 (DB: 0.52) | 105x105 | 175% |
| `pryskirniks` | Pryskirniks (Mini-Boss) | Outro — Ruínas do Castelo de Zurbarrán | Boss | 256x256 | 0.4102 (DB: 0.44) | 105x105 | 175% |
| `liche_anciao` | Liche Ancião (Boss) | Outro — Ruínas de Trastamara | Boss | 256x256 | 0.4102 (DB: 0.52) | 105x105 | 175% |
| `basilisco_de_prata` | Basilisco de Prata (Boss) | Outro — Monte Gorgon | Boss | 256x256 | 0.4102 (DB: 0.52) | 105x105 | 175% |
| `garkain` | Garkain (Mini-Boss) | Cap. 3 (Toussaint) — Tesham Mutna | Boss | 256x256 | 0.4102 (DB: 0.44) | 105x105 | 175% |
| `arquegrifo` | Arquegrifo (Boss) | Outro — Picos de Sansretour | Boss | 256x256 | 0.4102 (DB: 0.52) | 105x105 | 175% |
| `korrigan` | Korrigan (Boss) | Outro — Ruínas do Castelo de Zurbarrán | Boss | 256x256 | 0.4102 (DB: 0.52) | 105x105 | 175% |
| `lamia` | Lâmia (Mini-Boss) | Outro — Caverna do Sonegado Ancião | Boss | 256x256 | 0.4102 (DB: 0.44) | 105x105 | 175% |
| `fantasma_da_cinderela` | Cachinhos Dourados (Mini-Boss) | Outro — Terra das Mil Fábulas | Boss | 256x256 | 0.4102 (DB: 0.44) | 105x105 | 175% |
| `protofleder` | Protofleder (Boss) | Cap. 3 (Toussaint) — Tesham Mutna | Boss | 256x256 | 0.4102 (DB: 0.52) | 105x105 | 175% |
| `abaya` | Abaya (Mini-Boss) | Outro — Costa de Ard Skellig | Boss | 256x256 | 0.4102 (DB: 0.44) | 105x105 | 175% |
| `harpia_celaeno` | Harpia Celaeno (Mini-Boss) | Outro — Penhascos de Spikeroog | Boss | 256x256 | 0.4102 (DB: 0.44) | 105x105 | 175% |
| `orianna` | Orianna (Boss) | Outro — Caverna do Sonegado Ancião | Boss | 256x256 | 0.4102 (DB: 0.52) | 105x105 | 175% |
| `berserker` | Berserker (Mini-Boss) | Outro — Floresta de Fayrlund | Boss | 256x256 | 0.4102 (DB: 0.44) | 105x105 | 175% |
| `bruxa_ma` | Bruxa Má (Boss) | Outro — Terra das Mil Fábulas | Boss | 256x256 | 0.4102 (DB: 0.52) | 105x105 | 175% |
| `ciclope` | Ciclope (Mini-Boss) | Outro — Montanhas de An Skellig | Boss | 256x256 | 0.4102 (DB: 0.44) | 105x105 | 175% |
| `elemental_de_gelo` | Elemental de Gelo (Mini-Boss) | Outro — Undvik | Boss | 256x256 | 0.4102 (DB: 0.44) | 105x105 | 175% |
| `nocnica` | Nocnica (Mini-Boss) | Outro — Slorvag | Boss | 256x256 | 0.4102 (DB: 0.44) | 105x105 | 175% |
| `sylvano` | Sylvano (Mini-Boss) | Cap. 4 (Skellige) — Jardim de Freya | Boss | 256x256 | 0.4102 (DB: 0.44) | 105x105 | 175% |
| `ekhnidea` | Ekhnidea (Boss) | Outro — Costa de Ard Skellig | Boss | 256x256 | 0.4102 (DB: 0.52) | 105x105 | 175% |
| `kernun` | Kernun (Boss) | Outro — Floresta de Fayrlund | Boss | 256x256 | 0.4102 (DB: 0.52) | 105x105 | 175% |
| `kraken` | Kraken (Mini-Boss) | Outro — Altar Submerso de Skellige | Boss | 256x256 | 0.4102 (DB: 0.44) | 105x105 | 175% |
| `melusine` | Melusine (Boss) | Outro — Penhascos de Spikeroog | Boss | 256x256 | 0.4102 (DB: 0.52) | 105x105 | 175% |
| `penitente` | Penitente (Mini-Boss) | Outro — Ilha de Eldberg | Boss | 256x256 | 0.4102 (DB: 0.44) | 105x105 | 175% |
| `chernobog` | Chernobog (Boss) | Outro — Ilha de Eldberg | Boss | 256x256 | 0.4102 (DB: 0.52) | 105x105 | 175% |
| `gigante_de_gelo` | Gigante de Gelo (Boss) | Outro — Undvik | Boss | 256x256 | 0.4102 (DB: 0.52) | 105x105 | 175% |
| `hym` | Hym (Boss) | Outro — Slorvag | Boss | 256x256 | 0.4102 (DB: 0.52) | 105x105 | 175% |
| `morkvarg` | Morkvarg (Boss) | Cap. 4 (Skellige) — Jardim de Freya | Boss | 256x256 | 0.4102 (DB: 0.52) | 105x105 | 175% |
| `boss_morkvarg` | Morkvarg (Boss) | Cap. 4 (Skellige) — Jardim de Freya | Boss | 256x256 | 0.4102 (DB: 0.52) | 105x105 | 175% |
| `morvudd` | Morvudd (Boss) | Outro — Montanhas de An Skellig | Boss | 256x256 | 0.4102 (DB: 0.52) | 105x105 | 175% |
| `alquimista` | Alquimista — Moira (Boss) | Outro — Montanha Careca — Ilha Sagrada | Boss | 256x256 | 0.4102 (DB: 0.52) | 105x105 | 175% |
| `dagon` | Dagon (Boss) | Outro — Altar Submerso de Skellige | Boss | 256x256 | 0.4102 (DB: 0.52) | 105x105 | 175% |
| `sibilante` | Sibilante — Moira (Boss) | Outro — Montanha Careca — Ilha Sagrada | Boss | 256x256 | 0.4102 (DB: 0.52) | 105x105 | 175% |
| `tecela` | Tecelã — Moira (Boss) | Outro — Montanha Careca — Ilha Sagrada | Boss | 256x256 | 0.4102 (DB: 0.52) | 105x105 | 175% |
| `boss_caranthir` | Caranthir — Navegador da Caçada Selvagem (Boss) | Caçada Selvagem — Arena da Caçada — Caranthir (Lv 105) | Boss | 256x256 | 0.4102 (DB: 0.52) | 105x105 | 175% |
| `mosca_da_zerrikania` | Mosca da Zerrikânea (Mini-Boss) | Outro — Dunas da Costa de Ofieri | Boss | 256x256 | 0.4102 (DB: 0.44) | 105x105 | 175% |
| `boss_eredin` | Eredin — Rei da Caçada Selvagem (Boss) | Caçada Selvagem — Arena da Caçada — Eredin (Lv 110) | Boss | 256x256 | 0.4102 (DB: 0.52) | 105x105 | 175% |
| `anfisbena` | Anfisbena (Mini-Boss) | Outro — Oásis de Zangvebar | Boss | 256x256 | 0.4102 (DB: 0.44) | 105x105 | 175% |
| `aeschna` | Aeschna (Boss) | Outro — Dunas da Costa de Ofieri | Boss | 256x256 | 0.4102 (DB: 0.52) | 105x105 | 175% |
| `armadilha_solar` | Armadilha Solar (Boss) | Outro — Oásis de Zangvebar | Boss | 256x256 | 0.4102 (DB: 0.52) | 105x105 | 175% |
| `gigaescorpiao` | Gigaescorpião (Mini-Boss) | Outro — Deserto de Korath | Boss | 256x256 | 0.4102 (DB: 0.44) | 105x105 | 175% |
| `protego` | Protego (Mini-Boss) | Outro — Ruínas do Templo Solar | Boss | 256x256 | 0.4102 (DB: 0.44) | 105x105 | 175% |
| `verme_de_areia` | Verme de Areia (Boss) | Outro — Deserto de Korath | Boss | 256x256 | 0.4102 (DB: 0.52) | 105x105 | 175% |
| `ifrit` | Ifrit (Boss) | Outro — Ruínas do Templo Solar | Boss | 256x256 | 0.4102 (DB: 0.52) | 105x105 | 175% |
| `esfinge` | Esfinge (Mini-Boss) | Outro — Cânion das Sombras Escaldantes | Boss | 256x256 | 0.4102 (DB: 0.44) | 105x105 | 175% |
| `aranha_gigante_da_zerrikania` | Aranha Gigante da Zerrikânea (Mini-Boss) | Outro — Catacumbas dos Sultões Antigos | Boss | 256x256 | 0.4102 (DB: 0.44) | 105x105 | 175% |
| `dao` | D'ao (Mini-Boss) | Outro — Fortaleza de Obsidiana | Boss | 256x256 | 0.4102 (DB: 0.44) | 105x105 | 175% |
| `chorabash` | Chorabash (Boss) | Outro — Cânion das Sombras Escaldantes | Boss | 256x256 | 0.4102 (DB: 0.52) | 105x105 | 175% |
| `therazane` | Therazane (Boss) | Outro — Catacumbas dos Sultões Antigos | Boss | 256x256 | 0.4102 (DB: 0.52) | 105x105 | 175% |
| `dragao_vermelho` | Dragão Vermelho (Boss) | Outro — Fortaleza de Obsidiana | Boss | 256x256 | 0.4102 (DB: 0.52) | 105x105 | 175% |
| `yghern` | Yghern (Mini-Boss) | Cap. 5 (Ofieri) — Sea of Sands | Boss | 256x256 | 0.4102 (DB: 0.44) | 105x105 | 175% |
| `peryton` | Peryton (Mini-Boss) | Outro — Torre dos Ventos de Ofieri | Boss | 256x256 | 0.4102 (DB: 0.44) | 105x105 | 175% |
| `mago_de_ofieri` | Mago de Ofieri (Mini-Boss) | Outro — Palácio Astral de Ofieri | Boss | 256x256 | 0.4102 (DB: 0.44) | 105x105 | 175% |
| `manticora` | Manticora (Boss) | Cap. 5 (Ofieri) — Sea of Sands | Boss | 256x256 | 0.4102 (DB: 0.52) | 105x105 | 175% |
| `djinn` | Djinn (Boss) | Outro — Torre dos Ventos de Ofieri | Boss | 256x256 | 0.4102 (DB: 0.52) | 105x105 | 175% |
| `gaunter_odimm_boss` | Gaunter O'Dimm — Senhor dos Desejos (Boss Final) | Outro — Palácio Astral de Ofieri | Boss | 256x256 | 0.4102 (DB: 0.52) | 105x105 | 175% |
| `boss_geels` | Ge'els — Conselheiro da Caçada Selvagem (Boss) | Caçada Selvagem — Arena da Caçada — Ge'els (Lv 160) | Boss | 256x256 | 0.4102 (DB: 0.52) | 105x105 | 175% |

### World Boss (3)

| ID | Nome | Capítulo / Mapa | Tier | Resolução Frame (px) | `scale` Atual (Runtime / DB) | Tamanho Renderizado Final (LxA px) | % vs Geralt (60px = 100%) |
|---|---|---|---|---:|---:|---:|---:|
| `caseiro` | Caseiro — Caretaker (World Boss) | Cap. 1 (Pomar/Velen) — Kaer Morhen | World Boss | 256x256 | 0.4102 (DB: 0.85) | 105x105 | 175% |
| `volet_meir` | Volet Meir — Mãe Imortal (World Boss) | Cap. 1 (Pomar/Velen) — Kaer Morhen | World Boss | 256x256 | 0.4102 (DB: 0.85) | 105x105 | 175% |
| `ruehin` | Ruehin — Demônio Antigo (World Boss) | Cap. 1 (Pomar/Velen) — Kaer Morhen | World Boss | 256x256 | 0.4102 (DB: 0.85) | 105x105 | 175% |

