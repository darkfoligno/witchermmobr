export const BESTIARY_CATEGORIES = [
  "Necrófago",
  "Constructo",
  "Relicto",
  "Vampiro",
  "Draconídeo",
  "Insectóide",
  "Híbrido",
  "Amaldiçoado",
  "Ogroide",
  "Fera",
  "Espectral",
  "Outros"
];

export const EXCLUDED_BESTIARY_CODES = new Set([
  "ovelha",
  "porco",
  "vaca",
  "verdum",
  "lugubre",
  "geels_reflexo"
]);

export const CAP15_MAP_IDS = [
  // Capítulo 1 (10)
  "encruzilhadadopomar", "ilhatarrafa", "midcopse", "ruinascarbonizadas", "lindenvale",
  "byways", "minadoirmao", "carvalhoancestral", "pantanoretorcido", "poleirodocorvo",
  // Capítulo 2 (10)
  "apiario_de_honeyfill", "florestas_de_flotsam", "margens_do_rio_pontar", "catacumbas_da_ilha_do_templo",
  "cripta_real_de_vizima", "esgotos_de_vizima", "planicie_da_nevoa_kaedwen", "ruas_e_esgotos_de_oxenfurt",
  "mansao_von_everec", "ruinas_de_kaer_morhen",
  // Capítulo 3 (10)
  "arena_do_torneio_de_beauclair", "moinho_de_dulcinea", "vinhedos_de_coronata_e_vermentino",
  "monte_gorgon", "picos_de_sansretour", "ruinas_de_trastamara", "ruinas_do_castelo_de_zurbarran",
  "caverna_do_sonegado_anciao", "terra_das_mil_fabulas", "tesham_mutna",
  // Capítulo 4 (10)
  "altar_submerso_de_skellige", "costa_de_ard_skellig", "floresta_de_fayrlund", "ilha_de_eldberg",
  "jardim_de_freya", "montanha_careca_ilha_sagrada", "montanhas_de_an_skellig", "penhascos_de_spikeroog",
  "slorvag", "undvik_skellige",
  // Capítulo 5 (10)
  "dunas_da_costa_de_ofieri", "oasis_de_zangvebar", "deserto_de_korath", "ruinas_do_templo_solar",
  "canion_das_sombras_escaldantes", "catacumbas_dos_sultoes_antigos", "fortaleza_de_obsidiana",
  "palacio_astral_de_ofieri", "sea_of_sands", "torre_dos_ventos_de_ofieri"
];

const CAP15_MAP_SET = new Set(CAP15_MAP_IDS);
const FAUNA_RE = /^(vaca|ovelha|coelho|cervo|veado|galinha|gato|cachorro|cao|porco|cavalo|cabra|pato|corvo_pacifico)/i;
const WILD_HUNT_RE = /^(nithral|imlerith|caranthir|eredin|geels|cao_cacada|guerreiro_cacada|caes_cacada|boss_imlerith|boss_caranthir|boss_eredin|boss_geels|cacada_)/i;
const WORLD_BOSS_RE = /^(volet_meir|caseiro|caretaker|ruehin|wb_)/i;

export function getEligibleCap15BestiaryCodes(gameData) {
  const cap15Spawned = new Set();
  const mapsIter = gameData?.maps?.values ? gameData.maps.values() : [];
  for (const m of mapsIter) {
    if (!m || !CAP15_MAP_SET.has(String(m.id || ""))) continue;
    const spawns = [...(m.spawns || []), ...(m.monsters || [])];
    for (const sp of spawns) {
      const k = String(sp?.monsterId || sp?.code || sp?.id || "").toLowerCase();
      if (k) cap15Spawned.add(k);
    }
  }

  const valid = new Set();
  const monIter = gameData?.monsters?.values ? gameData.monsters.values() : [];
  for (const mon of monIter) {
    const code = String(mon?.code || mon?.id || "").toLowerCase();
    const idLow = String(mon?.id || "").toLowerCase();
    if (!code) continue;
    if (cap15Spawned.size > 0 && !cap15Spawned.has(code) && !cap15Spawned.has(idLow)) continue;
    if (EXCLUDED_BESTIARY_CODES.has(code)) continue;
    if (FAUNA_RE.test(code) || String(mon?.behavior || "").toLowerCase() === "passive_fauna" || String(mon?.type || "").toLowerCase() === "fauna") continue;
    if (WORLD_BOSS_RE.test(code) || /world boss/i.test(String(mon?.name || ""))) continue;
    if (WILD_HUNT_RE.test(code) || /caçada selvagem|cacada selvagem/i.test(String(mon?.name || ""))) continue;
    valid.add(code);
  }
  return valid;
}

const CATEGORY_BY_CODE = {
  // Necrófago
  afogador: "Necrófago",
  afogador_mortal: "Necrófago",
  carnical: "Necrófago",
  carnical_atroz: "Necrófago",
  barroso: "Necrófago",
  rotfiend: "Necrófago",
  necroso: "Necrófago",
  devoradora: "Necrófago",
  bloedzuiger: "Necrófago",
  bruxaquatica: "Necrófago",
  bruxasepulcral: "Necrófago",
  bruxa_lamuriosa: "Necrófago",
  abaya: "Necrófago",
  tumulir: "Necrófago",
  fetulho: "Necrófago",
  moola: "Necrófago",

  // Constructo
  gargula: "Constructo",
  golem: "Constructo",
  elemental_do_fogo: "Constructo",
  elemental_da_terra: "Constructo",
  elemental_de_gelo: "Constructo",
  protego: "Constructo",
  dao: "Constructo",
  therazane: "Constructo",
  djinn: "Constructo",
  ifrit: "Constructo",

  // Relicto
  liche: "Relicto",
  liche_anciao: "Relicto",
  fiend: "Relicto",
  morvudd: "Relicto",
  chernobog: "Relicto",
  kernun: "Relicto",
  gruteiro: "Relicto",
  sylvano: "Relicto",
  shaelmaar: "Relicto",
  caseiro: "Relicto",
  volet_meir: "Relicto",
  ruehin: "Relicto",
  korrigan: "Relicto",
  arquespora: "Relicto",
  sibilante: "Relicto",
  tecela: "Relicto",
  alquimista: "Relicto",
  dlc_rainha_branca: "Relicto",
  dlc_sussurrador: "Relicto",
  dlc_prestcha: "Relicto",
  dlc_venfayla: "Relicto",
  dlc_escuridao_templo: "Relicto",
  dlc_boss_verdum: "Relicto",

  // Vampiro
  ekkimu: "Vampiro",
  katakan: "Vampiro",
  garkain: "Vampiro",
  plumard: "Vampiro",
  protofleder: "Vampiro",
  orianna: "Vampiro",
  lamia: "Vampiro",
  dlc_denvis: "Vampiro",
  dlc_nightfall: "Vampiro",

  // Draconídeo
  cocatriz: "Draconídeo",
  royal_wyvern: "Draconídeo",
  basilisco: "Draconídeo",
  basilisco_de_prata: "Draconídeo",
  dragao_vermelho: "Draconídeo",
  lagaz: "Draconídeo",

  // Insectóide
  endriuga: "Insectóide",
  guerreiroendriuga: "Insectóide",
  endriuga_macho: "Insectóide",
  rainha_endriuga: "Insectóide",
  arachna: "Insectóide",
  aracnaquintinosa: "Insectóide",
  harrisi: "Insectóide",
  aracnomorfo: "Insectóide",
  kikimore: "Insectóide",
  centopeia_gigante: "Insectóide",
  verme: "Insectóide",
  verme_de_areia: "Insectóide",
  armadilha_solar: "Insectóide",
  gigaescorpiao: "Insectóide",
  aranha_gigante_da_zerrikania: "Insectóide",
  yghern: "Insectóide",
  mosca_da_zerrikania: "Insectóide",
  caranguejo_das_dunas: "Insectóide",
  koshchey: "Insectóide",
  frightener: "Insectóide",
  jackapace: "Insectóide",
  pryskirniks: "Insectóide",
  aeschna: "Insectóide",
  dlc_aspidochelone: "Insectóide",

  // Híbrido
  grifo: "Híbrido",
  arquegrifo: "Híbrido",
  harpia: "Híbrido",
  harpia_celaeno: "Híbrido",
  erinia: "Híbrido",
  sereia: "Híbrido",
  melusine: "Híbrido",
  ekhnidea: "Híbrido",
  sucubo: "Híbrido",
  manticora: "Híbrido",
  opinicus: "Híbrido",
  esfinge: "Híbrido",
  peryton: "Híbrido",
  tatterwing: "Híbrido",
  hirikka: "Híbrido",

  // Amaldiçoado
  striga: "Amaldiçoado",
  lobisomem_ch2: "Amaldiçoado",
  ulfhedinn: "Amaldiçoado",
  berserker: "Amaldiçoado",
  boss_morkvarg: "Amaldiçoado",
  sapo_principe: "Amaldiçoado",
  cavaleiro_amaldicoado: "Amaldiçoado",
  bes: "Amaldiçoado",
  dlc_matinta_pereira: "Amaldiçoado",
  dlc_jagruma: "Amaldiçoado",
  dlc_chortor: "Amaldiçoado",

  // Ogroide
  nekker: "Ogroide",
  nekker_warrior: "Ogroide",
  troll_de_pedra: "Ogroide",
  troll_do_gelo: "Ogroide",
  ciclope: "Ogroide",
  gigante_de_gelo: "Ogroide",
  golyat: "Ogroide",
  fugas: "Ogroide",
  knocker: "Ogroide",
  barbegazi: "Ogroide",
  bullvore: "Ogroide",
  dlc_bassalto: "Ogroide",

  // Fera
  lobo: "Fera",
  urso: "Fera",
  rato: "Fera",
  pantera: "Fera",
  javali_selvagem: "Fera",
  javali_de_toussaint: "Fera",
  lobo_mau: "Fera",
  warg: "Fera",
  vibora_de_zerrikania: "Fera",
  vigilosaur: "Fera",
  cerberus_cacada: "Fera",
  armored_hound: "Fera",
  o_fantasma_apiario: "Fera",
  dlc_corvino: "Fera",
  dlc_asper: "Fera",
  dlc_karkan: "Fera",

  // Espectral
  aparicao: "Espectral",
  aparicaonoturna: "Espectral",
  damadapeste: "Espectral",
  jenny_dos_bosques: "Espectral",
  barghest: "Espectral",
  nevoloso: "Espectral",
  ignis_fatuus: "Espectral",
  tordo: "Espectral",
  beannshie: "Espectral",
  etereo: "Espectral",
  draugir: "Espectral",
  rusalka: "Espectral",
  nocnica: "Espectral",
  penitente: "Espectral",
  hym: "Espectral",
  fantasma_da_cinderela: "Espectral",
  silfide_arcana: "Espectral",
  miasma: "Espectral",
  dlc_obake: "Espectral",
  dlc_etereo_darko: "Espectral",
  dlc_schatten: "Espectral",
  dlc_helel: "Espectral",

  // Outros
  guerreiro_vodyanoi: "Outros",
  kraken: "Outros",
  dagon: "Outros",
  kayran: "Outros",
  zeugl: "Outros",
  perfuroso: "Outros",
  equinope: "Outros",
  assassino_da_salamandra: "Outros",
  mago_de_ofieri: "Outros",
  gaunter_odimm_boss: "Outros",
  bruxa_ma: "Outros",
  nithral: "Outros",
  boss_imlerith: "Outros",
  boss_caranthir: "Outros",
  boss_eredin: "Outros",
  boss_geels: "Outros",
  dlc_grigori: "Outros",
  dlc_alex_tauren: "Outros",
  dlc_mabel: "Outros",
  dlc_shaw_okami: "Outros",
  dlc_thalorien: "Outros",
  dlc_boss_nargor: "Outros",
  dlc_boss_darko: "Outros",
  dlc_soldados_ordem: "Outros",
  dlc_boss_lysandro: "Outros",
  dlc_boss_lugubre: "Relicto"
};

const CANON_LORE_BY_CODE = {
  afogador: "Cadáveres afogados que retornam à margem movidos por fome insaciável. Caçam em bandos nas águas rasas.",
  carnical: "Necrófagos atraídos pelo cheiro de sangue e campos de batalha. Quando feridos, entram em frenesi devorador.",
  rotfiend: "Corpos inchados por gases cadavéricos altamente voláteis. Explodem violentamente segundos após a morte.",
  necroso: "Abominação de carne putrefata e magia negra que explode em miasma letal ao tombar em combate.",
  fetulho: "Um aborto amaldiçoado sepultado sem nome. Sua aura drena a vitalidade de quem ousa enfrentá-lo.",
  grifo: "Predador territorial metade águia, metade leão. Rasga armaduras com mergulhos supersônicos.",
  damadapeste: "Espectro nascido da peste negra; espalha nuvens tóxicas e maldições que drenam as forças dos vivos.",
  jenny_dos_bosques: "Aparição noturna de Midcopse que se divide em reflexos ilusórios para confundir seus caçadores.",
  cocatriz: "Draconídeo ágil nascido de ovos chocados por répteis; seu olhar e bico dilaceram carne e aço.",
  bruxasepulcral: "Necrófago ancião que guarda cemitérios e usa sua língua venenosa para paralisar presas isoladas.",
  ekkimu: "Vampiro inferior brutal e feroz; compensa a falta de sutileza com garras sanguinárias e velocidade.",
  harrisi: "Matriarca aracnídea gigante dos túneis de Velen, capaz de cuspir ácido e incendiar seu próprio veneno.",
  liche: "Espírito ancestral das florestas antigas. Controla raízes, corvos e lobos para punir invasores.",
  fiend: "Colosso cornudo das profundezas dos pântanos. Seu terceiro olho hipnotiza os incautos antes da investida.",
  kayran: "Monstro anfíbio colossal do rio Pontar, com tentáculos blindados e glândulas ácidas devastadoras.",
  striga: "Filha de linhagem real transformada por uma maldição terrível. Caça à noite com força sobre-humana.",
  draugir: "Espectro de guerra forjado em batalhas sangrentas; veste restos de armadura fundidos ao próprio espírito.",
  frightener: "Constructo-insetóide ancestral criado por magos renegados, sensível apenas a vibrações e aço de bruxo.",
  etereo: "Manifestação dos maiores medos de Iris von Everec, empunhando sabres espectrais em sincronia mortal.",
  golyat: "Gigante exilado de Toussaint protegido por um barril enferrujado na cabeça e força descomunal.",
  protofleder: "Vampiro antigo adormecido em Tesham Mutna, mestre da velocidade e da sede de sangue.",
  orianna: "Vampira superior refinada e letal que oculta sua natureza monstruosa sob a nobreza de Beauclair.",
  morkvarg: "Pirata amaldiçoado no Jardim de Freya; condenado a uma fome eterna que o regenera continuamente.",
  boss_morkvarg: "Pirata amaldiçoado no Jardim de Freya; condenado a uma fome eterna que o regenera continuamente.",
  dagon: "Divindade abissal adorada pelos Vodyanoi. Invoca tempestades, gêiseres e marés esmagadoras.",
  dragao_vermelho: "Dragão verdadeiro de escamas carmesim, capaz de reduzir fortalezas inteiras a cinzas.",
  gaunter_odimm_boss: "O Senhor dos Espelhos e dos Desejos. Manipula o próprio tempo e cobra o preço exato de cada pacto.",
  caseiro: "Entidade sem rosto armada com uma pá amaldiçoada que drena essência vital a cada golpe.",
  volet_meir: "A Mãe Imortal que se alimenta do desespero humano, tecendo maldições e ilusões sombrias.",
  ruehin: "Vampiro-demônio ancestral dotado de regeneração absurda e enxames necróticos.",
  nithral: "Guerreiro de elite da Caçada Selvagem, empunhando alabarda gélida e escudos rúnicos.",
  boss_imlerith: "General brutal da Caçada Selvagem. Esmaga inimigos com maça colosal e teleportes curtos.",
  boss_caranthir: "Navegador da Caçada Selvagem, mestre da magia glacial e de portais estelares.",
  boss_eredin: "Rei da Caçada Selvagem e comandante dos Cavaleiros Vermelhos de Tir na Lia.",
  boss_geels: "Conselheiro estrategista da Caçada Selvagem, manipulando reflexos e ilusões arcanas.",
  dlc_grigori: "Criatura ágil das terras de Kaedwen; exala uma nuvem nervosa paralisante ao tombar em combate próximo.",
  dlc_sussurrador: "Entidade fúngica camuflada que espalha esporos alucinógenos e raízes tóxicas pela mata.",
  dlc_boss_lugubre: "Cavaleiro sem cabeça da DLC Autoral; arremessa o próprio crânio em chamas e marca o solo com trevas.",
  dlc_escuridao_templo: "Sombra primordial aprisionada em Vattweir, conjurando garras do vazio.",
  dlc_rainha_branca: "Moira superior de Tauren que congela o sangue de quem desrespeita suas ordens.",
  dlc_shaw_okami: "Guerreiro sombrio de Callejan, mestre de cortes velozes e duplicatas.",
  dlc_helel: "Entidade necrótica da Casa das Lágrimas que empunha lanças de gelo e sombras.",
  dlc_boss_nargor: "Elfo gigante de Kaer Levr, imponente e implacável com sua lâmina ancestral.",
  dlc_boss_darko: "O Sombrio do Castelo Rhys; testa a honra e a paciência de quem cruza seu domínio.",
  dlc_nightfall: "Predador crepuscular de Caed Myrkvid que caça entre névoas e rosas negras.",
  dlc_boss_verdum: "Corruptor da Gruta do Diabo que contamina a terra com poças de ódio e trevas.",
  dlc_boss_lysandro: "O Primordial da Fortaleza de Castell Graupian, guardião supremo do Capítulo 6."
};

export function resolveBestiaryCategory(monsterRow) {
  const code = String(monsterRow?.code || monsterRow?.id || "").toLowerCase();
  if (CATEGORY_BY_CODE[code]) return CATEGORY_BY_CODE[code];
  const t = String(monsterRow?.type || "").toLowerCase();
  if (t.includes("necro")) return "Necrófago";
  if (t.includes("construct") || t.includes("element")) return "Constructo";
  if (t.includes("relict")) return "Relicto";
  if (t.includes("vampir")) return "Vampiro";
  if (t.includes("dracon")) return "Draconídeo";
  if (t.includes("insect")) return "Insectóide";
  if (t.includes("hybrid")) return "Híbrido";
  if (t.includes("cursed")) return "Amaldiçoado";
  if (t.includes("ogroid")) return "Ogroide";
  if (t.includes("beast")) return "Fera";
  if (t.includes("specter")) return "Espectral";
  return "Outros";
}

export function resolveBestiaryLore(monsterRow, category) {
  const code = String(monsterRow?.code || monsterRow?.id || "").toLowerCase();
  if (CANON_LORE_BY_CODE[code]) return CANON_LORE_BY_CODE[code];
  let sbDesc = "";
  try {
    const sb = typeof monsterRow?.special_behaviors === "string"
      ? JSON.parse(monsterRow.special_behaviors)
      : (monsterRow?.special_behaviors || {});
    sbDesc = String(sb?.description || "").trim();
  } catch {}
  if (sbDesc) return sbDesc;
  return `Criatura da classe ${category} catalogada pelos bruxos do Continente. Estude seus padrões antes de avançar.`;
}
