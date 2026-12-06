import fs from "node:fs";
import path from "node:path";
import { db } from "../src/db/client.js";
import { evaluateSafeFormula } from "../src/security/formulaParser.js";

const SLOT_UNLOCK_LEVELS = [1, 2, 5, 15, 25, 35, 45, 50];
const SLOT_ENERGY_COSTS  = [0, 15, 20, 25, 30, 45, 25, 30];

const F = {
  BASIC_PHYS: "a.atk * 1.15 + a.mat * 0.35 - b.def * 0.2",
  BASIC_MAG:  "a.mat * 1.25 + a.atk * 0.25 - b.mdf * 0.2",
  PHYS_MID:   "a.atk * 2.6 - b.def * 1.2",
  PHYS_HVY:   "a.atk * 3.5 - b.def * 1.5",
  MAG_MID:    "a.mat * 2.8 - b.mdf * 1.3",
  MAG_HVY:    "a.mat * 4.0 - b.mdf * 2.0",
  HYB_MID:    "(a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)",
  HYB_HVY:    "(a.atk * 2.8 - b.def) + (a.mat * 2.8 - b.mdf)",
  PIERCE:     "a.atk * 2.5 + 40",
  PIERCE_ULT: "a.atk * 4.6 + 85",
  ULT_PHYS:   "a.atk * 5.0 - b.def * 2.5",
  ULT_MAG:    "a.mat * 5.2 - b.mdf * 2.2",
  ULT_HYB:    "(a.atk * 3.0 - b.def * 1.2) + (a.mat * 3.0 - b.mdf * 1.2)",
  HEAL_MAG:   "a.mat * 2.5 + 80",
  HEAL_HYB:   "a.atk * 1.5 + a.mat * 1.5 + 80",
  ULT_HEAL:   "a.mat * 3.8 + 140"
};

const ICONS = {
  sword: "/assets/icons/sk_sword.png",
  heavy: "/assets/icons/sk_heavy_slash.png",
  whirl: "/assets/icons/sk_whirl.png",
  axe: "/assets/icons/sk_axe.png",
  dagger: "/assets/icons/sk_dagger.png",
  crossbow: "/assets/icons/sk_crossbow.png",
  boltRain: "/assets/icons/sk_bolt_rain.png",
  aard: "/assets/icons/sk_aard.png",
  igni: "/assets/icons/sk_igni.png",
  yrden: "/assets/icons/sk_yrden.png",
  quen: "/assets/icons/sk_quen.png",
  axii: "/assets/icons/sk_axii.png",
  fireball: "/assets/icons/sk_fireball.png",
  meteor: "/assets/icons/sk_meteor.png",
  lightning: "/assets/icons/sk_lightning.png",
  iceBomb: "/assets/icons/sk_ice_bomb.png",
  arcane: "/assets/icons/sk_arcane.png",
  portal: "/assets/icons/sk_portal.png",
  blink: "/assets/icons/sk_blink.png",
  dimension: "/assets/icons/sk_dimension.png",
  time: "/assets/icons/sk_time.png",
  illusion: "/assets/icons/sk_illusion.png",
  ravens: "/assets/icons/sk_ravens.png",
  vines: "/assets/icons/sk_vines.png",
  heal: "/assets/icons/sk_heal.png",
  potion: "/assets/icons/sk_potion.png",
  meditate: "/assets/icons/sk_meditate.png",
  lute: "/assets/icons/sk_lute.png",
  satire: "/assets/icons/sk_satire.png",
  taunt: "/assets/icons/sk_taunt.png",
  warCry: "/assets/icons/sk_war_cry.png",
  luck: "/assets/icons/sk_luck.png"
};

function s(slot, name, range, target_mode, cooldown_ms, effect_type, duration_ms, animation_id, cast_anim, formula, icon_url, description, extra = {}) {
  return {
    slot,
    name,
    range,
    target_mode,
    cooldown_ms,
    effect_type,
    duration_ms,
    animation_id,
    cast_anim,
    formula,
    icon_url,
    description,
    radius: extra.radius ?? (["aoe_enemies", "area_target"].includes(target_mode) ? Math.min(220, Math.max(90, Math.round(range * 0.65))) : 0),
    damage_multiplier: extra.damage_multiplier ?? (slot === 1 ? 1.15 : slot === 6 ? 3.2 : 2.0),
    crit_bonus: extra.crit_bonus ?? 0,
    buff_key: extra.buff_key ?? null
  };
}

const HERO_SKILLS = {
  cerys: [
    s(1, "Golpe de Escudo", 70, "nearest", 1000, "stun", 800, "anim_30FPS_FA01_03_Punch", "lunge", F.BASIC_PHYS, ICONS.quen, "Impacto frontal com o escudo real de Skellige que causa dano físico e micro-atordoamento."),
    s(2, "Corte do Clã", 110, "aoe_enemies", 5000, "slow", 2000, "anim_60FPS_FA01_01_Slash", "spin", F.PHYS_MID, ICONS.whirl, "Varredura circular da lâmina nórdica que retalha inimigos ao redor e reduz sua velocidade."),
    s(3, "Muralha de Kaer Trolde", 140, "ally", 9000, "shield", 4000, "anim_30FPS_FA01_09_Barrier", "cast", F.HEAL_HYB, ICONS.quen, "Ergue um baluarte ancestral que concede escudo protetor a Cerys e aliados próximos."),
    s(4, "Investida da Rainha", 240, "line", 11000, "stun", 1500, "anim_30FPS_FA01_02_Thrust", "lunge", F.PHYS_MID, ICONS.heavy, "Avança impetuosamente em linha reta atropelando e atordoando oponentes no trajeto."),
    s(5, "Grito de Skellige", 200, "aoe_enemies", 14000, "taunt", 4000, "anim_Howl", "cast", F.PHYS_HVY, ICONS.taunt, "Brado soberano das Ilhas que causa ondas de choque e força inimigos a atacarem Cerys."),
    s(6, "Julgamento de An Craite", 140, "aoe_enemies", 22000, "armor_shred", 5000, "anim_Earth3", "spin", F.ULT_PHYS, ICONS.axe, "Golpe sísmico devastador que racha o solo, estilhaçando a armadura de todos os inimigos."),
    s(7, "Postura Inabalável", 40, "self", 12000, "reflect", 3000, "anim_60FPS_FA01_08_Shield", "cast", F.HEAL_HYB, ICONS.quen, "Assume guarda férrea que mitiga golpes recebidos e reflete parte do dano aos atacantes."),
    s(8, "Tempestade do Mar do Norte", 120, "aoe_enemies", 16000, "damage", 0, "anim_SlashSpecial2", "spin", F.PHYS_HVY, ICONS.whirl, "Sequência furiosa de talhos giratórios inspirada nos vendavais gelados de Ard Skellig.")
  ],
  ciri: [
    s(1, "Passo Relâmpago", 210, "nearest", 1100, "blink", 0, "anim_SlashPhoton", "lunge", F.BASIC_PHYS, ICONS.blink, "Teleporta instantaneamente até o inimigo num clarão esmeralda desferindo um corte veloz."),
    s(2, "Dança da Andorinha", 90, "nearest", 5000, "bleed", 3000, "anim_60FPS_FA01_01_Slash", "spin", F.HYB_MID, ICONS.sword, "Giro acrobático com Zireael que abre ferimentos profundos causando sangramento contínuo."),
    s(3, "Fuga Dimensional", 180, "line", 8000, "invulnerable", 2000, "anim_Wind3", "lunge", F.HYB_MID, ICONS.dimension, "Atravessa uma fenda planar em linha reta tornando-se brevemente intangível e invulnerável."),
    s(4, "Investida do Tempo", 310, "line", 11000, "dash", 0, "anim_SlashSpecial1", "lunge", F.HYB_MID, ICONS.time, "Rasga o espaço-tempo num avanço fulminante que corta todos os inimigos na linha."),
    s(5, "Ruptura de Lara Dorren", 180, "aoe_enemies", 13000, "knockback", 0, "anim_60FPS_FA01_10_Burst", "spin", F.HYB_HVY, ICONS.arcane, "Libera um pulso do Sangue Ancestral que explode ao redor e arremessa inimigos para trás."),
    s(6, "Fúria do Espaço-Tempo", 250, "aoe_enemies", 23000, "multi_blink_crit", 0, "anim_Special3", "spin", F.ULT_HYB, ICONS.dimension, "Salta entre dimensões golpeando múltiplos alvos na área com acertos críticos garantidos.", { crit_bonus: 1.0 }),
    s(7, "Lâmina da Senhora do Tempo", 40, "self", 12000, "magic_weapon_buff", 6000, "anim_StateUp2", "cast", F.HEAL_HYB, ICONS.time, "Imbui Zireael com energia planar esmeralda, amplificando o dano híbrido nos próximos golpes."),
    s(8, "Grito da Fonte", 280, "aoe_enemies", 17000, "stun", 2000, "anim_Sonic", "cast", F.HYB_HVY, ICONS.warCry, "Grito psíquico primordial de Pavetta e Ciri que devasta e atordoa todos os inimigos ao redor.")
  ],
  dandelion: [
    s(1, "Acorde Afiado", 300, "nearest", 1000, "damage", 0, "anim_song", "cast", F.BASIC_MAG, ICONS.lute, "Dispara notas musicais ressonantes do alaúde que cortam o ar até o oponente."),
    s(2, "Balada do Lobo Branco", 240, "ally", 6000, "buff_atk_speed", 6000, "anim_30FPS_FA01_04_Buff", "cast", F.HEAL_MAG, ICONS.lute, "Entoa os feitos épicos de Geralt, acelerando o ritmo de ataque próprio e dos aliados próximos."),
    s(3, "Insulto Poético", 270, "nearest", 8000, "armor_shred", 5000, "anim_30FPS_FA01_05_Debuff", "cast", F.MAG_MID, ICONS.satire, "Versos mordazes que humilham o inimigo, abalando sua guarda e reduzindo sua armadura."),
    s(4, "Passo de Salão", 170, "aoe_enemies", 10000, "retreat_slow", 3000, "anim_Pollen", "spin", F.MAG_MID, ICONS.blink, "Recua com elegância cortês deixando uma nuvem deslumbrante que desacelera perseguidores."),
    s(5, "Crescendo de Oxenfurt", 270, "aoe_enemies", 13000, "knockback", 0, "anim_Sonic", "cast", F.MAG_HVY, ICONS.lute, "Acorde estrondoso da Academia de Oxenfurt que repele todos os inimigos à frente."),
    s(6, "Obra-Prima do Bardo", 310, "aoe_enemies", 22000, "heal_and_aoe_damage", 0, "anim_Holy4", "cast", F.ULT_MAG, ICONS.heal, "Clímax sinfônico que restaura a vitalidade dos aliados enquanto atinge os inimigos em área."),
    s(7, "Saque de Adaga Oculta", 70, "nearest", 10000, "crit_if_debuffed", 0, "anim_60FPS_FA01_02_Thrust", "lunge", F.PIERCE, ICONS.dagger, "Golpe surpresa à queima-roupa que desfere crítico garantido contra alvos sob debuff."),
    s(8, "Canção da Taverna", 270, "ally", 15000, "heal_over_time", 5000, "anim_Recovery3", "cast", F.HEAL_MAG, ICONS.potion, "Melodia calorosa do Camaleão que regenera continuamente a vida do grupo ao longo do tempo.")
  ],
  dettlaff: [
    s(1, "Garras Carmesim", 95, "nearest", 950, "bleed", 4000, "anim_ClawSpecial1", "lunge", F.BASIC_PHYS, ICONS.heavy, "Dilacera o alvo com garras de vampiro superior, causando sangramento intenso."),
    s(2, "Passo de Névoa", 240, "line", 5500, "dash", 0, "anim_Mist", "lunge", F.PHYS_MID, ICONS.blink, "Dissolve o corpo em bruma rubra avançando através dos inimigos em linha reta."),
    s(3, "Enxame de Morcegos", 330, "aoe_enemies", 8500, "blind", 2500, "anim_Darkness4", "cast", F.HYB_MID, ICONS.ravens, "Convoca uma nuvem voraz de morcegos de Beauclair que dilacera e cega os alvos."),
    s(4, "Prisão de Sangue", 240, "area_target", 11500, "root", 2000, "anim_Curse", "cast", F.HYB_MID, ICONS.vines, "Coagula o sangue sob os pés dos inimigos na área, enraizando-os no lugar."),
    s(5, "Mergulho da Besta", 300, "area_target", 14000, "knockback", 0, "anim_Darkness5", "lunge", F.PHYS_HVY, ICONS.dimension, "Salta ferozmente sobre a área alvo desencadeando uma onda de impacto que repele inimigos."),
    s(6, "Noite das Presas Longas", 210, "aoe_enemies", 24000, "lifesteal_aoe", 4000, "anim_ClawSpecial2", "spin", F.ULT_PHYS, ICONS.heavy, "Massacre vampírico em área que drena grande parte do dano causado como vida para Dettlaff."),
    s(7, "Sede de Sangue", 70, "nearest", 11000, "drain", 0, "anim_Absorb", "lunge", F.PHYS_HVY, ICONS.heal, "Mordida letal à queima-roupa que suga diretamente a força vital do alvo."),
    s(8, "Grito Vampírico", 240, "aoe_enemies", 16000, "fear", 1500, "anim_Howl", "cast", F.HYB_HVY, ICONS.warCry, "Rugido sobrenatural que aterroriza os inimigos ao redor, forçando-os a fugir em pânico.")
  ],
  dijkstra: [
    s(1, "Golpe de Bengala", 85, "nearest", 1050, "slow", 2000, "anim_StickSpecial1", "lunge", F.BASIC_PHYS, ICONS.sword, "Golpe calculado nas articulações que causa dano contundente e reduz a mobilidade do alvo."),
    s(2, "Marca do Espião", 360, "nearest", 6000, "vulnerability", 6000, "anim_30FPS_FA01_05_Debuff", "cast", F.PHYS_MID, ICONS.satire, "Expõe os pontos fracos do alvo à distância, aumentando todo o dano que ele recebe."),
    s(3, "Capangas da Casa de Banhos", 270, "area_target", 11000, "summon_minions", 4000, "anim_Darkness1", "cast", F.PHYS_MID, ICONS.warCry, "Convoca guarda-costas armados de Novigrad que emboscam e golpeiam inimigos na área."),
    s(4, "Pó Cegante", 140, "aoe_enemies", 10000, "blind", 2000, "anim_Mist", "cast", F.PHYS_MID, ICONS.illusion, "Arremessa pó alquímico nos olhos dos adversários próximos, cegando seus ataques."),
    s(5, "Armadilha de Novigrad", 240, "area_target", 13000, "bleed", 4000, "anim_Earth1", "cast", F.PHYS_HVY, ICONS.yrden, "Aciona estrepes ocultos no chão que perfuram e causam sangramento severo na área."),
    s(6, "Xeque-Mate da Inteligência", 340, "area_target", 23000, "armor_shred", 5000, "anim_Gun3", "cast", F.ULT_PHYS, ICONS.boltRain, "Saraivada coordenada de virotes de besteiros ocultos que destrói a armadura inimiga."),
    s(7, "Suborno Tático", 240, "area_target", 12000, "stun", 2000, "anim_Flash", "cast", F.PHYS_HVY, ICONS.luck, "Distração explosiva de coroas falsas e pólvora que confunde e atordoa os alvos."),
    s(8, "Adaga na Manga", 70, "nearest", 13000, "crit_if_marked", 0, "anim_60FPS_FA01_02_Thrust", "lunge", F.PIERCE, ICONS.dagger, "Estocada traiçoeira que ignora armadura e causa crítico garantido em alvos marcados/vulneráveis.")
  ],
  eskel: [
    s(1, "Quen: Égide do Lobo", 65, "self", 1200, "shield", 5000, "anim_30FPS_FA01_08_Shield", "cast", F.BASIC_PHYS, ICONS.quen, "Golpe defensivo da Escola do Lobo que ergue um escudo Quen protetor ao atacar."),
    s(2, "Corte Pesado do Lobo", 95, "nearest", 5000, "weaken", 3000, "anim_SlashSpecial1", "lunge", F.HYB_MID, ICONS.heavy, "Talho preciso de espada longa que reduz o poder ofensivo do monstro atingido."),
    s(3, "Aard: Onda de Choque", 175, "aoe_enemies", 8500, "knockback", 0, "anim_Wind4", "cast", F.HYB_MID, ICONS.aard, "Pulso telecinético concentrado de alta intensidade que empurra inimigos ao redor."),
    s(4, "Yrden: Círculo de Contenção", 175, "area_target", 11000, "slow", 5000, "anim_arcane", "cast", F.HYB_MID, ICONS.yrden, "Inscreve glifos roxos de Yrden no chão, reduzindo drasticamente a velocidade dos monstros."),
    s(5, "Igni: Chama de Ferro", 175, "aoe_enemies", 13000, "burn", 4000, "anim_Fire2", "cast", F.HYB_HVY, ICONS.igni, "Torrente ardente do Sinal Igni que incendeia múltiplos adversários à frente."),
    s(6, "Axii: Presença Inabalável", 210, "aoe_enemies", 21000, "taunt", 2000, "anim_Magic2", "cast", F.ULT_HYB, ICONS.axii, "Onda mental suprema de Axii que domina a atenção dos inimigos e causa dano psíquico."),
    s(7, "Aparar de Mestre", 65, "self", 11000, "parry", 2500, "anim_Flash", "cast", F.HEAL_HYB, ICONS.sword, "Postura de esgrima perfeita de Kaer Morhen que bloqueia e contra-ataca golpes recebidos."),
    s(8, "Decocção de Troll", 40, "self", 16000, "heal_over_time", 6000, "anim_Recovery2", "cast", F.HEAL_HYB, ICONS.potion, "Consome decocção mutagênica de bruxo que regenera vigorosamente o HP por 6 segundos.")
  ],
  filippa: [
    s(1, "Raio de Megascópio", 380, "nearest", 1000, "damage", 0, "anim_Laser1", "cast", F.BASIC_MAG, ICONS.arcane, "Dispara um feixe concentrado de energia de cristal de megascópio a longa distância."),
    s(2, "Voo da Coruja", 300, "line", 6000, "dash", 0, "anim_Wind2", "lunge", F.MAG_MID, ICONS.ravens, "Assume forma alada num rasante veloz que atravessa o campo de batalha."),
    s(3, "Prisão de Cristal", 340, "nearest", 9000, "root", 2500, "anim_Ice3", "cast", F.MAG_MID, ICONS.iceBomb, "Cristaliza o solo ao redor do inimigo, prendendo-o em estalagmites arcanas."),
    s(4, "Bola de Fogo da Loja", 360, "area_target", 11000, "burn", 3000, "anim_Fire3", "cast", F.MAG_MID, ICONS.fireball, "Conjura uma esfera ígnea da Loja das Feiticeiras que explode incendiando a área."),
    s(5, "Vórtice Arcano", 340, "area_target", 14000, "pull", 3000, "anim_Darkness2", "cast", F.MAG_HVY, ICONS.portal, "Cria uma singularidade gravitacional que suga inimigos próximos para o centro da explosão."),
    s(6, "Tempestade da Loja", 340, "area_target", 23000, "silence", 2000, "anim_Thunder5", "cast", F.ULT_MAG, ICONS.lightning, "Tempestade fulminante de relâmpagos reais que eletrocuta e silencia inimigos na área."),
    s(7, "Escudo de Rubi", 40, "self", 12000, "shield", 4000, "anim_60FPS_FA01_09_Barrier", "cast", F.HEAL_MAG, ICONS.quen, "Barreira cintilante rubi que absorve grande quantidade de dano recebido."),
    s(8, "Rasante de Garras", 270, "nearest", 15000, "blind", 2000, "anim_ClawPhoton", "lunge", F.MAG_HVY, ICONS.ravens, "Ataque surpresa de coruja espectral que dilacera o rosto do alvo e causa cegueira.")
  ],
  fringilla: [
    s(1, "Seta Ilusória", 360, "nearest", 1000, "blind", 2000, "anim_Magic1", "cast", F.BASIC_MAG, ICONS.illusion, "Projétil hipnótico nilfgaardiano que causa dano arcano e turva a visão do oponente."),
    s(2, "Espelho de Toussaint", 140, "area_target", 6000, "decoy_explosion", 3000, "anim_30FPS_FA01_06_Shimmer", "spin", F.MAG_MID, ICONS.illusion, "Cria um reflexo ilusório instável que estilhaça em energia arcana sobre os inimigos."),
    s(3, "Véu de Sombras", 40, "self", 9000, "stealth", 2500, "anim_Mist", "cast", F.HEAL_MAG, ICONS.portal, "Oculta Fringilla num manto ilusório, limpando aggro direto e aumentando a esquiva."),
    s(4, "Chama de Nilfgaard", 340, "area_target", 11000, "burn", 3000, "anim_Fire1", "cast", F.MAG_MID, ICONS.fireball, "Coluna de chamas solares imperiais que queima continuamente os inimigos atingidos."),
    s(5, "Amuleto de Fringilla", 210, "ally", 13000, "cleanse_and_shield", 4000, "anim_Cure3", "cast", F.HEAL_MAG, ICONS.heal, "Purifica maldições e efeitos negativos enquanto envolve aliados próximos num escudo mágico."),
    s(6, "Labirinto de Ilusões", 240, "aoe_enemies", 22000, "slow", 4000, "anim_StateChaos", "cast", F.ULT_MAG, ICONS.illusion, "Prende todos os inimigos ao redor num pesadelo fantasmagórico devastador que os desacelera."),
    s(7, "Explosão de Cristal", 270, "aoe_enemies", 12000, "damage", 0, "anim_60FPS_FA01_10_Burst", "cast", F.MAG_HVY, ICONS.arcane, "Detona prismas arcanos ao redor causando alto dano mágico instantâneo em área."),
    s(8, "Portal Tático", 270, "line", 15000, "blink", 0, "anim_Special2", "cast", F.MAG_HVY, ICONS.portal, "Abre uma fenda mágica reposicionando Fringilla instantaneamente e ferindo inimigos próximos.")
  ],
  geralt: [
    s(1, "Redemoinho", 105, "aoe_enemies", 1000, "damage", 0, "anim_60FPS_FA01_01_Slash", "spin", F.BASIC_PHYS, ICONS.whirl, "Técnica clássica do Lobo Branco: cortes fluidos e velozes que atingem inimigos próximos."),
    s(2, "Igni: Sopro do Dragão", 210, "aoe_enemies", 5500, "burn", 3500, "anim_Fire2", "cast", F.HYB_MID, ICONS.igni, "Dispara uma rajada incandescente do Sinal Igni que incendeia inimigos à frente."),
    s(3, "Aard: Rajada Telecinética", 210, "aoe_enemies", 8000, "knockback", 0, "anim_Wind3", "cast", F.HYB_MID, ICONS.aard, "Onda cinética do Sinal Aard que desequilibra e empurra múltiplos monstros para trás."),
    s(4, "Quen: Escudo Explosivo", 65, "self", 11000, "shield", 5000, "anim_30FPS_FA01_08_Shield", "cast", F.HEAL_HYB, ICONS.quen, "Conjura a cúpula dourada de Quen que absorve dano e protege contra impactos letais."),
    s(5, "Yrden: Armadilha Mágica", 140, "area_target", 13000, "slow", 5000, "anim_arcane", "cast", F.HYB_HVY, ICONS.yrden, "Sela o chão com glifos místicos que desaceleram espectros e feras na área."),
    s(6, "Dilacerar / Rend", 105, "nearest", 21000, "pierce_crit", 0, "anim_SlashSpecial3", "lunge", F.PIERCE_ULT, ICONS.heavy, "Golpe descendente supremo que ignora armadura com chance altíssima de acerto crítico.", { crit_bonus: 0.5 }),
    s(7, "Axii: Marionete", 240, "nearest", 12000, "stun", 2000, "anim_Magic2", "cast", F.HYB_HVY, ICONS.axii, "Domina a mente do inimigo com o Sinal Axii, paralisando-o completamente."),
    s(8, "Poção Andorinha & Trovoada", 40, "self", 16000, "heal_and_atk_buff", 6000, "anim_30FPS_FA01_04_Buff", "cast", F.HEAL_HYB, ICONS.potion, "Ingere elixires alquímicos que curam vitalidade e aumentam o poder de ataque por 6 segundos.")
  ],
  hjalmar: [
    s(1, "Talho Brutal", 115, "aoe_enemies", 1100, "damage", 0, "anim_30FPS_FA01_01_Slash", "lunge", F.BASIC_PHYS, ICONS.axe, "Golpe pesado de machado de duas mãos que atinge inimigos à frente com força bruta."),
    s(2, "Salto de Undvik", 240, "area_target", 6000, "leap_slow", 2500, "anim_Earth2", "lunge", F.PHYS_MID, ICONS.heavy, "Salta sobre o ponto alvo esmagando o chão e desacelerando todos os oponentes atingidos."),
    s(3, "Rugido do Jarl", 175, "self", 9000, "cleanse_and_atk_buff", 5000, "anim_Howl", "cast", F.HEAL_HYB, ICONS.warCry, "Grito destemido que remove lentidões/debuffs e eleva o dano físico de Hjalmar."),
    s(4, "Quebra-Crânio", 95, "nearest", 11000, "stun", 1500, "anim_Earth4", "lunge", F.PHYS_MID, ICONS.axe, "Pancada vertical demolidora na cabeça do oponente que o deixa atordoado."),
    s(5, "Ciclone de Ferro", 120, "aoe_enemies", 14000, "spin_cc_immune", 2500, "anim_SlashSpecial2", "spin", F.PHYS_HVY, ICONS.whirl, "Gira furiosamente com o machado, imune a controle de grupo enquanto tritura inimigos ao redor."),
    s(6, "Matador de Gigantes", 130, "nearest", 23000, "giant_slayer", 0, "anim_Special1", "spin", F.ULT_PHYS, ICONS.heavy, "Golpe lendário de Undvik que causa dano colossal, ainda maior contra chefes e monstros grandes."),
    s(7, "Sangue de Skellige", 40, "self", 12000, "lifesteal_buff", 5000, "anim_StateUp1", "cast", F.HEAL_HYB, ICONS.potion, "Desperta o ardor guerreiro ilhéu, convertendo parte do dano causado em cura por 5 segundos."),
    s(8, "Arremesso de Machadinha", 300, "line", 14000, "taunt", 3000, "anim_60FPS_FA01_01_Slash", "lunge", F.PHYS_HVY, ICONS.axe, "Lança uma machadinha giratória à distância que fere e provoca o inimigo a enfrentar Hjalmar.")
  ],
  keira: [
    s(1, "Faísca de Velen", 360, "nearest", 1000, "chain_lightning", 0, "anim_HitThunder", "cast", F.BASIC_MAG, ICONS.lightning, "Dispara um raio estático ágil que salta para um inimigo próximo adicional."),
    s(2, "Esfera de Proteção", 140, "ally", 6000, "shield", 4000, "anim_60FPS_FA01_08_Shield", "cast", F.HEAL_MAG, ICONS.quen, "Envolve Keira e aliados próximos numa redoma translúcida de proteção arcana."),
    s(3, "Luz da Lâmpada Mágica", 270, "aoe_enemies", 8500, "reveal_and_shred", 4000, "anim_Light3", "cast", F.MAG_MID, ICONS.arcane, "Clarão espectral da lâmpada élfica que revela inimigos furtivos e reduz suas defesas."),
    s(4, "Cadeia de Relâmpagos", 340, "aoe_enemies", 11000, "chain_lightning_4", 0, "anim_Thunder3", "cast", F.MAG_MID, ICONS.lightning, "Descarga elétrica de alta voltagem que ricocheteia entre até 4 inimigos próximos."),
    s(5, "Névoa da Torre dos Ratos", 300, "area_target", 14000, "poison_and_slow", 4000, "anim_StatePoison", "cast", F.MAG_HVY, ICONS.potion, "Conjura miasma pestilento na área alvo que envenena e desacelera todos os inimigos."),
    s(6, "Tempestade Elétrica", 360, "area_target", 23000, "stun", 2000, "anim_Thunder5", "cast", F.ULT_MAG, ICONS.lightning, "Desaba uma tempestade de trovões sobre a área, causando dano massivo e atordoamento."),
    s(7, "Poção de Cura Alquímica", 270, "ally", 12000, "heal", 0, "anim_Cure2", "cast", F.HEAL_MAG, ICONS.heal, "Bálsamo restaurador preparado por Keira que cura instantaneamente a si e aliados próximos."),
    s(8, "Teleporte Elegante", 210, "line", 14000, "blink", 0, "anim_lightning", "cast", F.MAG_HVY, ICONS.blink, "Desaparece num clarão elétrico e ressurge adiante com descarga arcana.")
  ],
  lambert: [
    s(1, "Disparo de Besta Rápido", 380, "nearest", 1000, "bleed", 3000, "anim_60FPS_FA01_02_Thrust", "lunge", F.BASIC_PHYS, ICONS.crossbow, "Virote farpado disparado com precisão que perfura o alvo à distância e causa sangramento."),
    s(2, "Bomba Metralha", 300, "area_target", 6000, "burn", 3000, "anim_Explosion1", "cast", F.HYB_MID, ICONS.fireball, "Arremessa uma bomba de estilhaços incendiários que explode em área queimando inimigos."),
    s(3, "Aard: Recuo Explosivo", 150, "aoe_enemies", 8500, "knockback_and_retreat", 0, "anim_Wind2", "lunge", F.HYB_MID, ICONS.aard, "Dispara Aard à queima-roupa empurrando inimigos para frente enquanto Lambert salta para trás."),
    s(4, "Yrden: Armadilha de Caçador", 110, "area_target", 11000, "root", 2000, "anim_arcane", "cast", F.HYB_MID, ICONS.yrden, "Armadilha rúnica modificada que imobiliza instantaneamente qualquer criatura que a pise."),
    s(5, "Igni: Estopim", 270, "line", 13000, "detonate_traps", 0, "anim_Fire1", "cast", F.HYB_HVY, ICONS.igni, "Jato concentrado de Igni que detona cargas alquímicas causando explosão amplificada em queimados/presos."),
    s(6, "Quen & Axii: Emboscada Fria", 380, "nearest", 21000, "shield_and_stun", 2000, "anim_Magic2", "cast", F.ULT_HYB, ICONS.axii, "Ativa escudo Quen tático enquanto dispara um virote encantado com Axii que atordoa o alvo."),
    s(7, "Bomba Vento do Norte", 300, "area_target", 13000, "freeze", 2000, "anim_Ice4", "cast", F.HYB_HVY, ICONS.iceBomb, "Bomba criogênica de bruxo que congela solidamente todos os inimigos na área de impacto."),
    s(8, "Estocada Venenosa", 95, "nearest", 14000, "poison", 5000, "anim_StatePoison", "lunge", F.PHYS_HVY, ICONS.dagger, "Golpe cruel com lâmina embebida em óleo de endriúga que aplica veneno letal.")
  ],
  letho: [
    s(1, "Adagas da Víbora", 270, "nearest", 1000, "poison", 3500, "anim_30FPS_FA01_02_Thrust", "lunge", F.BASIC_PHYS, ICONS.dagger, "Ataque letal da Escola da Víbora que envenena o alvo com toxina paralisante."),
    s(2, "Quen: Armadura de Obsidiana", 65, "self", 6500, "shield_cc_immune", 3000, "anim_60FPS_FA01_08_Shield", "cast", F.HEAL_HYB, ICONS.quen, "Reveste o corpo colossal de Letho com Quen reforçado e imunidade a controle de grupo."),
    s(3, "Aard: Impacto Sísmico", 175, "aoe_enemies", 9000, "knockback", 0, "anim_Earth3", "lunge", F.HYB_MID, ICONS.aard, "Golpeia o chão combinando força física descomunal e Aard para arremessar inimigos longe."),
    s(4, "Igni: Chama de Nilfgaard", 140, "aoe_enemies", 11500, "armor_shred", 4000, "anim_Fire3", "cast", F.HYB_MID, ICONS.igni, "Fogo intenso que derrete placas metálicas e reduz a armadura dos inimigos atingidos."),
    s(5, "Yrden & Axii: Marca do Regicida", 240, "nearest", 13500, "vulnerability", 5000, "anim_Curse", "cast", F.HYB_HVY, ICONS.axii, "Marca a presa para o abate, deixando-a vulnerável a receber muito mais dano."),
    s(6, "Execução do Regicida", 130, "nearest", 23000, "execute", 0, "anim_SlashSpecial3", "lunge", F.ULT_PHYS, ICONS.heavy, "Golpe final impiedoso que causa dano massivo amplificado contra alvos com menos de 35% de vida."),
    s(7, "Bomba Vento do Norte Pesada", 300, "area_target", 13000, "freeze", 2500, "anim_Ice5", "cast", F.HYB_HVY, ICONS.iceBomb, "Granada congelante de alta potência usada para isolar guardas reais antes da execução."),
    s(8, "Força Bruta", 210, "line", 15000, "stun", 1500, "anim_30FPS_FA01_03_Punch", "lunge", F.PHYS_HVY, ICONS.taunt, "Encontrão devastador de ombro que atropela a linha inimiga e atordoa o alvo.")
  ],
  morkvarg: [
    s(1, "Rasgo Lupino", 85, "nearest", 950, "bleed", 3500, "anim_Claw", "lunge", F.BASIC_PHYS, ICONS.heavy, "Garras famintas do amaldiçoado de Hindarsfjall que rasgam a carne causando sangramento."),
    s(2, "Salto Predatório", 240, "nearest", 6000, "stun", 1000, "anim_ClawSpecial1", "lunge", F.PHYS_MID, ICONS.blink, "Salta ferozmente no pescoço da presa, imobilizando-a com atordoamento brutal."),
    s(3, "Uivo do Jardim de Freya", 210, "aoe_enemies", 9000, "weaken", 4000, "anim_Howl", "cast", F.PHYS_MID, ICONS.warCry, "Uivo macabro que gela o sangue dos inimigos próximos, reduzindo o dano que causam."),
    s(4, "Mordida Voraz", 70, "nearest", 11000, "drain", 0, "anim_Absorb", "lunge", F.PHYS_MID, ICONS.heal, "Arranca um pedaço da presa para saciar a fome eterna, curando Morkvarg."),
    s(5, "Frenesi Amaldiçoado", 95, "nearest", 13000, "bleed_amp", 0, "anim_ClawSpecial2", "spin", F.PHYS_HVY, ICONS.whirl, "Série selvagem de dilacerações que causa dano amplificado contra alvos já sangrando."),
    s(6, "Maldição Imortal", 40, "self", 25000, "undying", 5000, "anim_StateDark", "cast", F.HEAL_HYB, ICONS.luck, "A maldição impede Morkvarg de cair abaixo de 1 de HP por 5 segundos enquanto aumenta sua fúria."),
    s(7, "Corrida Selvagem", 40, "self", 11000, "speed_buff", 3000, "anim_Wind1", "lunge", F.HEAL_HYB, ICONS.blink, "Corre sobre quatro patas com velocidade lupina sobrenatural para caçar presas."),
    s(8, "Explosão de Sangue", 140, "aoe_enemies", 15000, "bleed", 4000, "anim_60FPS_FA01_10_Burst", "spin", F.PHYS_HVY, ICONS.heavy, "Erupção rubra ao redor de Morkvarg que banha todos os inimigos próximos em sangramento.")
  ],
  olgierd: [
    s(1, "Corte de Sabre", 95, "nearest", 950, "damage", 0, "anim_SlashFire", "lunge", F.BASIC_PHYS, ICONS.sword, "Golpe elegante e feroz com o sabre encantado Iris envolto em brasas rubras."),
    s(2, "Passo de Fumaça", 210, "nearest", 5500, "blink", 0, "anim_Mist", "lunge", F.HYB_MID, ICONS.blink, "Desfaz-se em fumaça negra para surgir atrás do adversário com um corte súbito."),
    s(3, "Aparar Imortal", 65, "self", 8500, "parry", 1500, "anim_Flash", "cast", F.HEAL_HYB, ICONS.quen, "Esgrima impecável do atamã redaniano que apara ataques e devolve dano em contra-golpe."),
    s(4, "Fúria da Iris", 270, "line", 11500, "pierce_crit", 0, "anim_SlashSpecial3", "lunge", F.PIERCE, ICONS.heavy, "Carrega energia carmesim no sabre Iris e avança rasgando armaduras com alta chance crítica.", { crit_bonus: 0.45 }),
    s(5, "Dança das Sombras", 240, "aoe_enemies", 14000, "multi_hit", 0, "anim_Darkness3", "spin", F.HYB_HVY, ICONS.whirl, "Projeta espectros sombrios que golpeiam múltiplos inimigos ao redor repetidas vezes."),
    s(6, "Coração de Pedra", 210, "aoe_enemies", 23000, "damage_reduction", 5000, "anim_Explosion2", "spin", F.ULT_HYB, ICONS.luck, "Libera o pacto sombrio em explosão devastadora e endurece o corpo reduzindo o dano sofrido."),
    s(7, "Estocada Redaniana", 175, "nearest", 11000, "armor_shred", 4000, "anim_60FPS_FA01_02_Thrust", "lunge", F.PHYS_HVY, ICONS.sword, "Estocada longa de duelo que atravessa defesas e reduz a armadura do inimigo."),
    s(8, "Gargalhada da Morte", 40, "self", 15000, "cleanse_and_energy", 0, "anim_30FPS_FA01_07_Cure", "cast", F.HEAL_HYB, ICONS.meditate, "Ri na face do perigo, purificando penalidades e recuperando vigor imediatamente.")
  ],
  priscilla: [
    s(1, "Nota Cristalina", 340, "nearest", 1000, "damage", 0, "anim_song", "cast", F.BASIC_MAG, ICONS.lute, "Projeta a voz cristalina da Calonetta em ondas sonoras precisas contra o inimigo."),
    s(2, "A Tempestade do Lobo", 270, "ally", 6500, "heal_over_time", 5000, "anim_Cure1", "cast", F.HEAL_MAG, ICONS.heal, "A célebre balada sobre Geralt e Yennefer que regenera suavemente a vida dos aliados."),
    s(3, "Acorde Quebrado", 240, "aoe_enemies", 8500, "slow", 3000, "anim_Sonic", "cast", F.MAG_MID, ICONS.satire, "Dissonância aguda em área que desorienta e reduz a velocidade dos oponentes."),
    s(4, "Harmonia de Novigrad", 340, "ally", 11000, "shield", 4000, "anim_60FPS_FA01_08_Shield", "cast", F.HEAL_MAG, ICONS.quen, "Envolve o grupo num refrão protetor dourado que absorve dano recebido."),
    s(5, "Eco Melancólico", 300, "area_target", 13500, "heal_and_aoe_damage", 3000, "anim_Light2", "cast", F.MAG_HVY, ICONS.lute, "Ressoa na área alvo curando aliados próximos enquanto fere inimigos com vibração sônica."),
    s(6, "Serenata Eterna", 340, "ally", 23000, "cleanse_heal_aoe", 0, "anim_Holy5", "cast", F.ULT_HEAL, ICONS.heal, "Ária sublime que purifica todos os males e restaura intensamente a vida de todo o grupo."),
    s(7, "Valsa Evasiva", 175, "line", 10000, "dash", 2500, "anim_30FPS_FA01_06_Shimmer", "spin", F.MAG_MID, ICONS.blink, "Pirueta graciosa de palco que desliza rapidamente para fora do perigo."),
    s(8, "Silêncio do Palco", 270, "nearest", 14000, "silence", 2000, "anim_StateSilent", "cast", F.MAG_HVY, ICONS.satire, "Interrompe e silencia o alvo com uma nota suspensa, bloqueando habilidades especiais.")
  ],
  regis: [
    s(1, "Frasco Corrosivo", 300, "nearest", 1000, "armor_shred", 4000, "anim_StatePoison", "cast", F.BASIC_MAG, ICONS.potion, "Arremessa extrato alquímico ácido que causa dano e corrói a defesa do adversário."),
    s(2, "Névoa Vampírica", 240, "line", 6000, "dash", 0, "anim_Mist", "lunge", F.MAG_MID, ICONS.blink, "Transforma-se em bruma etérea atravessando obstáculos e inimigos suavemente."),
    s(3, "Elixir de Mandrágora", 300, "ally", 8500, "cleanse_and_heal", 0, "anim_Cure2", "cast", F.HEAL_MAG, ICONS.heal, "Destilado raro de mandrágora que purifica venenos/maldições e restaura a saúde dos aliados."),
    s(4, "Garras do Ancião", 95, "nearest", 10500, "drain", 0, "anim_ClawSpecial1", "lunge", F.HYB_MID, ICONS.heavy, "Revela a natureza de vampiro superior num golpe veloz que drena a vitalidade do alvo."),
    s(5, "Sopro de Morcegos", 270, "aoe_enemies", 13500, "knockback", 0, "anim_Darkness4", "cast", F.MAG_HVY, ICONS.ravens, "Rajada noturna de morcegos que fere e empurra os inimigos à frente."),
    s(6, "Frenesi de Tesham Mutna", 240, "aoe_enemies", 23000, "lifesteal_party_aoe", 0, "anim_ClawSpecial2", "spin", F.ULT_MAG, ICONS.heavy, "Desperta a fúria ancestral drenando vida dos inimigos em área e curando também os aliados próximos."),
    s(7, "Bomba de Fumaça Alquímica", 175, "area_target", 12000, "blind", 2500, "anim_Mist", "cast", F.MAG_HVY, ICONS.illusion, "Cortina densa de ervas aromáticas que cega os inimigos dentro da nuvem."),
    s(8, "Transfusão Sanguínea", 270, "ally", 15000, "blood_transfusion", 0, "anim_Absorb", "cast", F.HEAL_MAG, ICONS.heal, "Canaliza essência vital vampírica para restaurar profundamente a vida dos aliados próximos.")
  ],
  shani: [
    s(1, "Corte Preciso", 85, "nearest", 950, "bleed", 3000, "anim_60FPS_FA01_02_Thrust", "lunge", F.BASIC_PHYS, ICONS.dagger, "Incisão anatômica cirúrgica em artéria vital que causa sangramento imediato."),
    s(2, "Curativo de Campo", 300, "ally", 5500, "cleanse_and_heal", 0, "anim_30FPS_FA01_07_Cure", "cast", F.HEAL_MAG, ICONS.heal, "Socorro médico ágil de front que estanca ferimentos, limpa debuffs e restaura HP."),
    s(3, "Frasco de Éter", 300, "area_target", 8500, "slow", 3500, "anim_Water3", "cast", F.MAG_MID, ICONS.potion, "Lança ampola anestésica que entorpece e desacelera os inimigos atingidos na área."),
    s(4, "Círculo de Socorros", 210, "ally", 11500, "heal_over_time", 5000, "anim_Recovery4", "cast", F.HEAL_MAG, ICONS.heal, "Estabelece perímetro médico que regenera continuamente a vida de todos os aliados próximos."),
    s(5, "Toxina de Oxenfurt", 210, "aoe_enemies", 13500, "poison_and_antiheal", 4000, "anim_StatePoison", "cast", F.MAG_HVY, ICONS.potion, "Composto químico letal que envenena inimigos em área e inibe sua regeneração de vida."),
    s(6, "Milagre de Brenna", 340, "ally", 23000, "mass_heal_immunity", 4000, "anim_Holy3", "cast", F.ULT_HEAL, ICONS.heal, "Heroísmo lendário da Batalha de Brenna: cura massiva em área e escudo de proteção contra efeitos."),
    s(7, "Salto Tático", 175, "line", 10000, "retreat_cleanse", 0, "anim_Wind1", "spin", F.PHYS_MID, ICONS.blink, "Recua agilmente para posição segura enquanto remove lentidões e imobilizações."),
    s(8, "Adrenalina Alquímica", 270, "ally", 14000, "buff_atk_speed", 5000, "anim_60FPS_FA01_04_Buff", "cast", F.HEAL_MAG, ICONS.potion, "Injeta estimulante de combate que eleva o ataque e a velocidade do grupo.")
  ],
  syanna: [
    s(1, "Facas de Arremesso", 300, "aoe_enemies", 1000, "bleed", 3000, "anim_30FPS_FA01_02_Thrust", "lunge", F.BASIC_PHYS, ICONS.dagger, "Lança punhais ocultos em leque que perfuram inimigos e aplicam sangramento."),
    s(2, "Salto Acrobático", 210, "line", 6000, "dash_crit_ready", 0, "anim_Wind1", "spin", F.PHYS_MID, ICONS.blink, "Salta por cima da guarda adversária garantindo acerto crítico no próximo golpe."),
    s(3, "Veneno da Fita", 40, "self", 9000, "poison_weapon_buff", 5000, "anim_StatePoison", "cast", F.HEAL_HYB, ICONS.potion, "Reveste suas lâminas com veneno cortesão, fazendo cada golpe envenenar por 5 segundos."),
    s(4, "Emboscada de Beauclair", 210, "nearest", 11000, "root", 1500, "anim_SlashSpecial1", "lunge", F.PHYS_MID, ICONS.dagger, "Investida furtiva nos tendões do alvo que causa dano elevado e o imobiliza."),
    s(5, "Névoa da Fábula", 40, "self", 13000, "stealth", 2000, "anim_Mist", "cast", F.HEAL_HYB, ICONS.illusion, "Usa a fita encantada da Terra das Mil Fábulas para desaparecer na bruma ilusória."),
    s(6, "Vingança do Sol Negro", 175, "aoe_enemies", 22000, "crit_bonus_poisoned", 0, "anim_SlashSpecial3", "spin", F.ULT_PHYS, ICONS.heavy, "Execução implacável em área que desfere dano crítico devastador contra alvos envenenados/sangrando."),
    s(7, "Disparo de Besta Oculta", 340, "nearest", 11000, "stun", 1000, "anim_Gun1", "lunge", F.PIERCE, ICONS.crossbow, "Disparo rápido de besta de pulso que ignora armadura e atordoa o inimigo."),
    s(8, "Dança Cortante", 105, "aoe_enemies", 14000, "poison", 4000, "anim_60FPS_FA01_01_Slash", "spin", F.PHYS_HVY, ICONS.whirl, "Giro letal de adagas duplas que espalha veneno profundo em todos ao redor.")
  ],
  triss: [
    s(1, "Bola de Fogo", 380, "area_target", 1050, "burn", 3000, "anim_Fire2", "cast", F.BASIC_MAG, ICONS.fireball, "Arremessa uma esfera ardente que explode no impacto incendiando inimigos próximos."),
    s(2, "Muralha de Chamas", 300, "line", 6500, "burn", 4000, "anim_Fire3", "cast", F.MAG_MID, ICONS.igni, "Ergue um corredor flamejante em linha reta que incendeia intensamente quem o atravessa."),
    s(3, "Escudo de Brasas", 40, "self", 9000, "shield", 4500, "anim_HitFire", "cast", F.HEAL_MAG, ICONS.quen, "Manto protetor de calor arcano que absorve ataques direcionados a Triss."),
    s(4, "Onda Incendiária", 270, "aoe_enemies", 11000, "knockback", 0, "anim_Fire2", "cast", F.MAG_MID, ICONS.igni, "Explosão térmica ao redor da feiticeira que repele todos os inimigos próximos."),
    s(5, "Explosão de Sodden", 360, "area_target", 14000, "stun", 1000, "anim_Explosion2", "cast", F.MAG_HVY, ICONS.fireball, "Detonação pirocinética colossal lembrando o Monte Sodden, atordoando os sobreviventes."),
    s(6, "Chuva de Meteoros", 380, "area_target", 24000, "burn", 4000, "anim_Meteor", "cast", F.ULT_MAG, ICONS.meteor, "Invoca meteoros flamejantes de Merigold sobre a área alvo em devastação total."),
    s(7, "Passo de Cinzas", 210, "line", 11000, "blink", 0, "anim_HitFire", "cast", F.MAG_HVY, ICONS.blink, "Teleporta-se num redemoinho de brasas douradas deixando chamas no ponto de partida."),
    s(8, "Cauterizar Feridas", 300, "ally", 14000, "cleanse_and_heal", 0, "anim_Holy2", "cast", F.HEAL_MAG, ICONS.heal, "Calor curativo controlado que remove sangramentos/venenos e restaura a vida de aliados.")
  ],
  vlodimir: [
    s(1, "Estocada Fantasma", 115, "nearest", 950, "pierce_crit", 0, "anim_SlashIce", "lunge", F.BASIC_PHYS, ICONS.sword, "Golpe ectoplásmico aristocrático que atravessa defesas com chance crítica elevada.", { crit_bonus: 0.25 }),
    s(2, "Brinde do Finado", 240, "ally", 6000, "buff_atk_speed", 5000, "anim_60FPS_FA01_04_Buff", "cast", F.HEAL_HYB, ICONS.luck, "Ergue uma taça espectral animando a festa e aumentando a velocidade de ataque dos aliados."),
    s(3, "Atravessar Corpos", 240, "line", 8500, "slow", 2500, "anim_Ice2", "lunge", F.HYB_MID, ICONS.blink, "Desliza como fantasma através dos inimigos gelando seus ossos e causando lentidão."),
    s(4, "Provocação Aristocrática", 175, "aoe_enemies", 11500, "taunt", 3000, "anim_30FPS_FA01_06_Shimmer", "spin", F.HYB_MID, ICONS.taunt, "Reverência debochada dos Von Everec que enfurece todos os inimigos ao redor."),
    s(5, "Dança do Casamento", 140, "aoe_enemies", 13500, "multi_hit", 0, "anim_SlashPhoton", "spin", F.HYB_HVY, ICONS.whirl, "Rodopio festivo de sabre fantasma que acerta múltiplos golpes rápidos em área."),
    s(6, "Fúria dos Von Everec", 270, "aoe_enemies", 22000, "fear", 1500, "anim_SlashSpecial3", "spin", F.ULT_HYB, ICONS.heavy, "Tempestade assombrada da cripta que corta todos na área e espalha terror sobrenatural."),
    s(7, "Aparar Fantasmagórico", 40, "self", 12000, "invulnerable", 2000, "anim_Mist", "cast", F.HEAL_HYB, ICONS.portal, "Torna o corpo totalmente incorpóreo por 2 segundos, ignorando qualquer ataque."),
    s(8, "Sopro do Além", 210, "aoe_enemies", 14000, "weaken", 3000, "anim_Breath", "cast", F.HYB_HVY, ICONS.iceBomb, "Vento gélido do mundo dos mortos que drena a força física dos inimigos atingidos.")
  ],
  yennefer: [
    s(1, "Raio de Obsidiana", 380, "nearest", 1000, "damage", 0, "anim_Thunder2", "cast", F.BASIC_MAG, ICONS.lightning, "Canaliza pela estrela de obsidiana um relâmpago cerúleo direto no alvo."),
    s(2, "Corvo de Cristal", 380, "line", 6000, "blind", 1500, "anim_Darkness2", "cast", F.MAG_MID, ICONS.ravens, "Envia seu corvo mágico em voo rasante que perfura inimigos em linha e os cega."),
    s(3, "Portal de Vengerberg", 300, "line", 9000, "blink", 0, "anim_Special2", "cast", F.MAG_MID, ICONS.portal, "Rasga um portal espacial reposicionando Yennefer instantaneamente com pulso de caos."),
    s(4, "Cúpula de Kaer Morhen", 175, "ally", 12000, "shield", 4000, "anim_60FPS_FA01_09_Barrier", "cast", F.HEAL_MAG, ICONS.quen, "Ergue a lendária barreira usada no cerco da Caçada Selvagem, protegendo aliados próximos."),
    s(5, "Dreno Necromântico", 300, "nearest", 13500, "drain", 3000, "anim_Absorb", "cast", F.MAG_HVY, ICONS.arcane, "Magia proibida do jardim de Freya que arranca vida do inimigo para curar Yennefer."),
    s(6, "Fúria de Aretuza", 360, "area_target", 24000, "stun", 2000, "anim_Thunder5", "cast", F.ULT_MAG, ICONS.lightning, "Cataclismo elétrico supremo que fulmina e atordoa todos os inimigos na área alvo."),
    s(7, "Onda de Repulsão", 175, "aoe_enemies", 11000, "knockback", 0, "anim_60FPS_FA01_10_Burst", "cast", F.MAG_HVY, ICONS.aard, "Explosão telecinética violeta que arremessa para longe qualquer inimigo próximo."),
    s(8, "Maldição de Skjall", 340, "nearest", 14000, "magic_shred", 5000, "anim_Curse", "cast", F.MAG_HVY, ICONS.satire, "Quebra a resistência mágica do alvo, fazendo-o sofrer dano arcano amplificado.")
  ],
  zoltan: [
    s(1, "Machadada Anã", 95, "aoe_enemies", 1050, "damage", 0, "anim_30FPS_FA01_01_Slash", "lunge", F.BASIC_PHYS, ICONS.axe, "Golpe firme do veterano de Mahakam que acerta inimigos à frente com aço anão."),
    s(2, "Grito de Mahakam", 210, "aoe_enemies", 6000, "taunt", 4000, "anim_Howl", "cast", F.PHYS_MID, ICONS.taunt, "Insulto trovejante de batalha que provoca todos os monstros próximos a focarem Zoltan."),
    s(3, "Quebra-Escudos", 85, "nearest", 8500, "armor_shred", 4500, "anim_Earth2", "lunge", F.PHYS_MID, ICONS.axe, "Impacto esmagador de machado que racha carapaças e reduz a armadura inimiga."),
    s(4, "Investida do Barril", 240, "line", 11500, "stun", 1500, "anim_30FPS_FA01_03_Punch", "lunge", F.PHYS_MID, ICONS.heavy, "Avança como um aríete de Mahakam derrubando e atordoando inimigos na linha."),
    s(5, "Giro de Aço de Mahakam", 120, "aoe_enemies", 13500, "bleed", 3500, "anim_SlashSpecial2", "spin", F.PHYS_HVY, ICONS.whirl, "Redemoinho de machado que retalha múltiplos oponentes causando sangramento."),
    s(6, "Fúria da Companhia Livre", 210, "aoe_enemies", 23000, "knockback_and_party_def", 6000, "anim_Earth5", "spin", F.ULT_PHYS, ICONS.warCry, "Terremoto devastador que repele inimigos e fortifica a defesa de todos os aliados próximos."),
    s(7, "Cerveja Anã", 40, "self", 12000, "heal_and_cc_immune", 4000, "anim_Recovery1", "cast", F.HEAL_HYB, ICONS.potion, "Vira um caneco de cerveja forte de Mahakam, recuperando vida e ficando imune a CCs."),
    s(8, "Arremesso de Machado", 270, "line", 14000, "slow", 3000, "anim_60FPS_FA01_01_Slash", "lunge", F.PHYS_HVY, ICONS.axe, "Arremessa o machado pesado em linha reta, ferindo e desacelerando o alvo atingido.")
  ]
};

async function main() {
  const animsRes = await db.execute("SELECT id FROM animations");
  const validAnims = new Set(animsRes.rows.map(r => r.id));

  const heroesRes = await db.execute("SELECT id FROM hero_classes ORDER BY id");
  const dbHeroes = heroesRes.rows.map(r => r.id);
  const specHeroes = Object.keys(HERO_SKILLS).sort();

  if (JSON.stringify(dbHeroes) !== JSON.stringify(specHeroes)) {
    throw new Error(`Mismatch de heróis!\nDB: ${dbHeroes.join(",")}\nSpec: ${specHeroes.join(",")}`);
  }

  const dummyA = { attack: 100, magicAtk: 100, defense: 50, magicDef: 50, level: 30, hp: 500, maxHp: 500 };
  const dummyB = { attack: 60, magicAtk: 60, defense: 30, magicDef: 30, level: 30, hp: 500, maxHp: 500 };

  let totalValidated = 0;
  for (const [heroId, skills] of Object.entries(HERO_SKILLS)) {
    if (skills.length !== 8) {
      throw new Error(`Herói ${heroId} tem ${skills.length} skills (esperado 8)!`);
    }
    for (let idx = 0; idx < 8; idx++) {
      const sk = skills[idx];
      if (sk.slot !== idx + 1) throw new Error(`Slot fora de ordem em ${heroId}: ${sk.slot}`);
      if (!validAnims.has(sk.animation_id)) {
        throw new Error(`Animação inválida '${sk.animation_id}' em ${heroId}_${sk.slot}!`);
      }
      const diskIcon = path.join("./public", sk.icon_url);
      if (!fs.existsSync(diskIcon)) {
        throw new Error(`Ícone inexistente no disco '${diskIcon}' em ${heroId}_${sk.slot}!`);
      }
      const val = evaluateSafeFormula(sk.formula, dummyA, dummyB);
      if (!Number.isFinite(val) || val <= 0) {
        throw new Error(`Fórmula inválida '${sk.formula}' (resultado=${val}) em ${heroId}_${sk.slot}!`);
      }
      totalValidated++;
    }
  }

  console.log(`[Validação Pré-Seed] ${totalValidated} habilidades validadas com sucesso (23 heróis × 8 slots, 100% anims/ícones/fórmulas válidas).`);

  // Remove todas as skills antigas dos 23 heróis (incluindo eventuais slots >= 9 ou IDs legados *_slot_*)
  const placeholders = specHeroes.map(() => "?").join(",");
  await db.execute({
    sql: `DELETE FROM skills WHERE hero_id IN (${placeholders}) OR slot >= 9`,
    args: specHeroes
  });

  const insertSql = `
    INSERT INTO skills (
      id, hero_id, slot, name, description,
      energy_cost, cooldown_ms, range, damage_multiplier,
      effect_type, duration_ms, icon, radius, target_mode,
      cast_anim, animation_id, buff_key, crit_bonus,
      icon_url, required_level, formula, state_id
    ) VALUES (
      ?, ?, ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?, ?
    )
  `;

  let inserted = 0;
  for (const heroId of specHeroes) {
    const list = HERO_SKILLS[heroId];
    for (const sk of list) {
      const id = `${heroId}_${sk.slot}`;
      const required_level = SLOT_UNLOCK_LEVELS[sk.slot - 1];
      const energy_cost = SLOT_ENERGY_COSTS[sk.slot - 1];
      await db.execute({
        sql: insertSql,
        args: [
          id,
          heroId,
          sk.slot,
          sk.name,
          sk.description,
          energy_cost,
          sk.cooldown_ms,
          sk.range,
          sk.damage_multiplier,
          sk.effect_type,
          sk.duration_ms,
          sk.icon_url,
          sk.radius,
          sk.target_mode,
          sk.cast_anim,
          sk.animation_id,
          sk.buff_key,
          sk.crit_bonus,
          sk.icon_url,
          required_level,
          sk.formula,
          null
        ]
      });
      inserted++;
    }
  }

  const checkCount = await db.execute("SELECT COUNT(*) AS cnt FROM skills WHERE hero_id != 'generic'");
  const perHero = await db.execute("SELECT hero_id, COUNT(*) AS cnt FROM skills WHERE hero_id != 'generic' GROUP BY hero_id ORDER BY hero_id");
  const badAnims = await db.execute("SELECT s.id, s.animation_id FROM skills s LEFT JOIN animations a ON a.id = s.animation_id WHERE a.id IS NULL");

  console.log(`[Seed Concluído] Inseridas: ${inserted} | Total no banco (não-generic): ${checkCount.rows[0].cnt}`);
  console.log(`[Por Herói] ${perHero.rows.length} heróis, todos com 8 slots:`, perHero.rows.every(r => Number(r.cnt) === 8));
  console.log(`[Animações Órfãs] ${badAnims.rows.length}`);
  process.exit(0);
}

main().catch((err) => {
  console.error("ERRO NO SEED:", err);
  process.exit(1);
});
