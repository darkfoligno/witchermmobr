import { db } from "../db/client.js";

const OIL_MAP = {
  OIL_BEAST: { targetCat: "beast", bonusPct: 25, label: "Feras" },
  OIL_NECROPHAGE: { targetCat: "necrophage", bonusPct: 25, label: "Necrófagos" },
  ITEM_NECRO_OIL: { targetCat: "necrophage", bonusPct: 25, label: "Necrófagos" },
  OIL_OGROID: { targetCat: "ogroid", bonusPct: 25, label: "Ogroides" },
  OIL_HANGED_MAN: { targetCat: "humanoid", bonusPct: 25, label: "Humanoides" },
  OIL_RELICT: { targetCat: "relict", bonusPct: 25, label: "Relíquias" },
  OIL_CURSED: { targetCat: "cursed", bonusPct: 25, label: "Amaldiçoados" },
  OIL_DRACONID: { targetCat: "draconid", bonusPct: 25, label: "Draconídeos" },
  OIL_ELEMENTA: { targetCat: "elementa", bonusPct: 25, label: "Elementais / Construtos" },
  OIL_SPECTER: { targetCat: "specter", bonusPct: 25, label: "Espectros" },
  OIL_HYBRID: { targetCat: "hybrid", bonusPct: 25, label: "Híbridos" },
  OIL_INSECTOID: { targetCat: "insectoid", bonusPct: 25, label: "Insetóides" },
  OIL_VAMPIRE: { targetCat: "vampire", bonusPct: 25, label: "Vampiros" }
};

const BOMB_MAP = {
  BOMB_GRAPESHOT: { effect: "shrapnel_burst", radius: 150, dmgMult: 1.8, status: null, label: "Estilhaços" },
  BOMB_DIMERITIUM: { effect: "silence_aoe", radius: 160, dmgMult: 0.9, status: "silence", durationMs: 6000, label: "Dimerítio (Silêncio)" },
  BOMB_NORTHERN_WIND: { effect: "freeze_aoe", radius: 155, dmgMult: 1.2, status: "freeze", durationMs: 4000, label: "Vento do Norte (Congelar)" },
  BOMB_DANCING_STAR: { effect: "burn_aoe", radius: 155, dmgMult: 1.5, status: "burn", durationMs: 6000, label: "Estrela Dançante (Queimar)" },
  BOMB_DEVILS_PUFFBALL: { effect: "poison_cloud", radius: 165, dmgMult: 1.1, status: "poison", durationMs: 8000, label: "Fumaça do Diabo (Veneno)" },
  BOMB_MOON_DUST: { effect: "reveal_specters", radius: 170, dmgMult: 1.3, status: "revealed", durationMs: 10000, label: "Pó Lunar (Revelar Espectros)" },
  BOMB_SAMUM: { effect: "stun_aoe", radius: 150, dmgMult: 1.0, status: "stun", durationMs: 3500, label: "Samum (Atordoar)" },
  BOMB_DRAGONS_DREAM: { effect: "flammable_gas", radius: 165, dmgMult: 1.7, status: "burn", durationMs: 7000, label: "Sonho do Dragão (Gás Inflamável)" }
};

const DECOCT_MAP = {
  DECOCT_WATER_HAG: { key: "full_hp_buff", durationMs: 180000, bonusPct: 35, label: "Decocção de Bruxa Aquática (+35% dano com HP cheio)" },
  DECOCT_WYVERN: { key: "ramping_attack", durationMs: 180000, stacks: 0, maxStacks: 10, pctPerStack: 4, label: "Decocção de Serpe (+4% ATK por golpe)" },
  DECOCT_EKHIDNA: { key: "vigor_heal", durationMs: 180000, healPct: 8, label: "Decocção de Equidna (gastar vigor cura HP)" },
  DECOCT_EKIMMARA: { key: "lifesteal_buff", durationMs: 180000, pct: 12, label: "Decocção de Ekimmu (12% roubo de vida)" },
  DECOCT_GRIFFIN: { key: "stacking_armor", durationMs: 180000, stacks: 0, maxStacks: 15, defPerStack: 3, label: "Decocção de Grifo (+DEF ao sofrer dano)" },
  DECOCT_TROLL: { key: "continuous_regen", durationMs: 180000, hpPerSec: 18, label: "Decocção de Troll (regeneração contínua)" },
  DECOCT_ARCHGRIFFIN: { key: "archgriffin_strike", durationMs: 180000, bonusPct: 22, label: "Decocção de Arquigrifo (+22% dano em golpes pesados)" },
  DECOCT_ANCIENT_LESHEN: { key: "vigor_accelerator", durationMs: 180000, regenBonus: 12, label: "Decocção de Liche Ancião (+regen de vigor)" },
  DECOCT_FIEND: { key: "weight_defense_bonus", durationMs: 180000, defBonus: 18, label: "Decocção de Demônio (+18 DEF)" },
  DECOCT_WEREWOLF: { key: "infinite_sprint", durationMs: 180000, speedBonus: 28, label: "Decocção de Lobisomem (+velocidade e vigor)" },
  DECOCT_KATANKAN: { key: "streak_buff", durationMs: 180000, stacks: 0, maxStacks: 10, critPerStack: 5, label: "Decocção de Katakan (+crítico em sequência)" },
  DECOCT_EARTH_ELEMENTAL: { key: "unshakeable", durationMs: 180000, defBonus: 20, label: "Decocção de Elemental da Terra (inabalável +20 DEF)" }
};

const CANONICAL_TYPE_SYNONYMS = {
  beast: "beast", fera: "beast", feras: "beast", animal: "beast",
  necrophage: "necrophage", necrofago: "necrophage", "necrófago": "necrophage", "necrófagos": "necrophage", undead: "necrophage",
  specter: "specter", espectro: "specter", espectros: "specter", wraith: "specter",
  insectoid: "insectoid", insetoide: "insectoid", "insetóide": "insectoid", "insetóides": "insectoid",
  relict: "relict", reliquia: "relict", "relíquia": "relict", "relíquias": "relict",
  construct: "elementa", construto: "elementa", elementa: "elementa", elemental: "elementa", elementais: "elementa",
  vampire: "vampire", vampiro: "vampire", vampiros: "vampire",
  ogroid: "ogroid", ogroide: "ogroid", ogroides: "ogroid",
  hybrid: "hybrid", hibrido: "hybrid", "híbrido": "hybrid", "híbridos": "hybrid",
  cursed: "cursed", amaldicoado: "cursed", "amaldiçoado": "cursed", "amaldiçoados": "cursed",
  draconid: "draconid", draconideo: "draconid", "draconídeo": "draconid", "draconídeos": "draconid",
  humanoid: "humanoid", humanoide: "humanoid", humanoides: "humanoid"
};

function getMonsterCategory(monster) {
  const rawType = String(monster?.template?.type || monster?.type || "").trim().toLowerCase();
  if (rawType && CANONICAL_TYPE_SYNONYMS[rawType]) {
    return CANONICAL_TYPE_SYNONYMS[rawType];
  }
  const txt = `${rawType} ${monster?.template?.code || monster?.code || ""} ${monster?.template?.name || monster?.name || ""}`.toLowerCase();
  if (/lobo|wolf|urso|bear|javali|boar|cao|dog|ovelha|porco|vaca|rato/.test(txt)) return "beast";
  if (/afogador|drowner|ghoul|carni|necro|bruxa|hag|fetulho|rotfiend/.test(txt)) return "necrophage";
  if (/troll|ogro|nekker|cyclops/.test(txt)) return "ogroid";
  if (/bandido|bandit|guard|barao|human/.test(txt)) return "humanoid";
  if (/liche|leshen|fiend|demonio|chort|silvano/.test(txt)) return "relict";
  if (/lobisomem|werewolf|morkvarg|mald|barghest/.test(txt)) return "cursed";
  if (/cocatriz|cockatrice|wyvern|serpe|basilisk|dracon/.test(txt)) return "draconid";
  if (/golem|elemental|elementa|gargula|cerberus|nithral/.test(txt)) return "elementa";
  if (/apari|wraith|jenny|pesta|dama|espectro|ghost/.test(txt)) return "specter";
  if (/grifo|griffin|harpia|harpy|sereia|ekhidna/.test(txt)) return "hybrid";
  if (/endriuga|arachna|harrisi|aranha|inset/.test(txt)) return "insectoid";
  if (/ekimmu|sarasti|vamp|katakan|bruxa_vamp|dettlaff|regis/.test(txt)) return "vampire";
  return "beast";
}

function getKey(itemRow, itemDef) {
  const code = String(itemDef?.code || itemRow?.code || "").toUpperCase();
  if (code) return code;
  return String(itemDef?.id || itemRow?.item_id || "").toUpperCase();
}

export async function onUseItem(player, itemRow, itemDef, gameEngine, targetPos = null) {
  const key = getKey(itemRow, itemDef);
  const idLow = String(itemDef?.id || itemRow?.item_id || "").toLowerCase();
  const now = Date.now();
  const passives = player.getEquippedPassives ? player.getEquippedPassives() : {};

  // 0. Elixir Élfico (45% chance de +1 LV UP imediato, 55% falha sem punição)
  if (key === "ELIXIR_ELFICO" || idLow === "elixir_elfico") {
    if (Math.random() < 0.45) {
      const expNeeded = Math.max(10, (player.getExpRequired?.(player.level) || 150) - Number(player.exp || 0));
      const res = player.addExp?.(expNeeded);
      return {
        used: true,
        message: `✨ Elixir Élfico funcionou! ${player.hero?.name || player.name} subiu para o Nível ${res?.newLevel || player.level}!`
      };
    }
    return { used: true, message: "💨 O Elixir Élfico se dissipou sem efeito desta vez (45% de chance)." };
  }

  // 1. Consumíveis Normais (Pão 10%, Baguete 20%, Carne 30% HP; Vinho 10%, Destilado Anão 30% Energia)
  if (key === "FOOD_PAO" || idLow === "food_pao") {
    if (passives.blocksHealItems) return { used: true, message: "⚠️ Amuleto das Moiras bloqueou a cura do Pão!" };
    const amt = Math.max(1, Math.round(player.maxHp * 0.10));
    player.heal(amt);
    return { used: true, message: `Você comeu Pão (+${amt} HP / 10%).` };
  }
  if (key === "FOOD_BAGUETE" || idLow === "food_baguete") {
    if (passives.blocksHealItems) return { used: true, message: "⚠️ Amuleto das Moiras bloqueou a cura da Baguete!" };
    const amt = Math.max(1, Math.round(player.maxHp * 0.20));
    player.heal(amt);
    return { used: true, message: `Você comeu Baguete (+${amt} HP / 20%).` };
  }
  if (key === "FOOD_CARNE" || idLow === "food_carne") {
    if (passives.blocksHealItems) return { used: true, message: "⚠️ Amuleto das Moiras bloqueou a cura da Carne!" };
    const amt = Math.max(1, Math.round(player.maxHp * 0.30));
    player.heal(amt);
    return { used: true, message: `Você comeu Carne (+${amt} HP / 30%).` };
  }
  if (key === "FOOD_VINHO" || idLow === "food_vinho") {
    const amt = Math.max(1, Math.round(player.maxEnergy * 0.10));
    player.energy = Math.min(player.maxEnergy, player.energy + amt);
    return { used: true, message: `Você bebeu Vinho (+${amt} Energia / 10%).` };
  }
  if (key === "FOOD_DESTILADO_ANAO" || idLow === "food_destilado_anao") {
    const amt = Math.max(1, Math.round(player.maxEnergy * 0.30));
    player.energy = Math.min(player.maxEnergy, player.energy + amt);
    return { used: true, message: `Você bebeu Destilado Anão (+${amt} Energia / 30%).` };
  }

  // 2. Consumíveis de Bruxo
  if (key === "POT_SWALLOW" || idLow === "pot_andorinha" || idLow === "item_swallow") {
    player.buffs.set("hp_regen_mult", { expiresAt: now + 20000, mult: 2.0 });
    return { used: true, message: "Poção Andorinha ativa! 2x regeneração de HP por 20s." };
  }
  if (key === "POT_THUNDERBOLT" || idLow === "pot_trovoada" || idLow === "item_thunderbolt") {
    player.buffs.set("random_dmg_boost", { expiresAt: now + 20000, minPct: 10, maxPct: 100 });
    return { used: true, message: "Poção Trovoada ativa! +10% a +100% de dano aleatório por golpe (20s)." };
  }
  if (key === "POT_THUNDERBOLT_SUPERIOR" || idLow === "pot_trovoada_superiora") {
    player.buffs.set("random_dmg_boost", { expiresAt: now + 40000, minPct: 20, maxPct: 200 });
    return { used: true, message: "Trovoada Superiora ativa! +20% a +200% de dano aleatório por golpe (40s)." };
  }
  if (key === "ELIXIR_BUNIPP" || idLow === "elixir_bunipp") {
    player.buffs.set("bunipp_evasion", { expiresAt: now + 10000, missChance: 0.5 });
    return { used: true, message: "Elixir de Bunipp ativo! Inimigos têm 50% de chance de errar golpes por 10s." };
  }
  if (key === "POT_CAT" || idLow === "pot_gato") {
    player.buffs.set("night_vision", { expiresAt: now + 20000 });
    player.buffs.set("drop_rate_boost", { expiresAt: now + 20000, bonusPct: 25 });
    return { used: true, message: "Poção do Gato ativa! +25% taxa de drop e visão noturna por 20s." };
  }
  if (key === "POT_TAWNY_OWL" || idLow === "pot_coruja_mato") {
    if (player._energyPotCdUntil && now < player._energyPotCdUntil) {
      const rem = Math.ceil((player._energyPotCdUntil - now) / 1000);
      return { used: false, reason: `⏳ Poção de Energia em recarga (${rem}s).` };
    }
    player._energyPotCdUntil = now + 45000;
    player.buffs.set("energy_pot_hot", { expiresAt: now + 6000 });
    return { used: true, message: "Coruja-do-Mato ativa! Restaura 35% de Energia ao longo de 6s." };
  }
  if (key === "POT_MARIBOR_FOREST" || idLow === "pot_bosque_maribor" || idLow === "item_energy_pot") {
    if (player._energyPotCdUntil && now < player._energyPotCdUntil) {
      const rem = Math.ceil((player._energyPotCdUntil - now) / 1000);
      return { used: false, reason: `⏳ Poção de Energia em recarga (${rem}s).` };
    }
    player._energyPotCdUntil = now + 45000;
    player.buffs.set("energy_pot_hot", { expiresAt: now + 6000 });
    return { used: true, message: "Poção de Energia ativa! Restaura 35% de Energia ao longo de 6s." };
  }
  if (key === "POT_PETRIS_PHILTER" || idLow === "pot_filtro_petri") {
    for (const deb of ["burn", "poison", "slow", "bleed", "stun", "freeze", "silence", "root", "intoxication"]) {
      player.buffs.delete(deb);
    }
    return { used: true, message: "Filtro de Petri consumido! Todos os debuffs ativos foram removidos." };
  }
  if (key === "POT_BLACK_BLOOD" || idLow === "pot_sangue_preto") {
    player.buffs.set("lifesteal_buff", { expiresAt: now + 10000, pct: 50 });
    return { used: true, message: "Sangue Preto ativo! 50% de roubo de vida por 10s." };
  }
  if (key === "POT_DROWNER_PHEROMONES" || idLow === "pot_feromonios_afogador") {
    player.buffs.set("stealth", { expiresAt: now + 15000 });
    return { used: true, message: "Feromônios de Afogador ativos! Furtividade de aggro por 15s." };
  }

  // 3. Consumíveis Amaldiçoados
  if (key === "ESS_FREYA" || idLow === "ess_freya") {
    player.buffs.set("no_exp_loss", { expiresAt: now + 20000 });
    return { used: true, message: "Essência de Freya ativa! Sem perda de EXP ao morrer por 20s." };
  }
  if (key === "ESS_MELITELE" || idLow === "ess_melitele") {
    player.buffs.set("cd_reduction", { expiresAt: now + 20000, pct: 30 });
    return { used: true, message: "Essência de Melitele ativa! -30% tempo de recarga das skills por 20s." };
  }
  if (key === "ESS_DAMA_LAGO" || idLow === "ess_dama_lago") {
    player.buffs.set("hp_regen_mult", { expiresAt: now + 20000, mult: 2.0 });
    return { used: true, message: "Essência da Dama do Lago ativa! 2x regeneração de HP por 20s." };
  }
  if (key === "ESS_DAGON" || idLow === "ess_dagon") {
    player.buffs.set("random_dmg_boost", { expiresAt: now + 10000, minPct: 1, maxPct: 200 });
    return { used: true, message: "Essência do Dagon ativa! +1% a +200% de dano aleatório por golpe (10s)." };
  }
  if (key === "ESS_LEBIODA" || idLow === "ess_lebioda") {
    player.buffs.set("drop_rate_boost", { expiresAt: now + 20000, bonusPct: 35 });
    return { used: true, message: "Essência de Lebioda ativa! +35% taxa de drop por 20s." };
  }

  // 4. Elixires
  if (key === "DECOCT_EKIMMARA" || idLow === "elixir_ekimmu") {
    player.buffs.set("ekimmu_hit_cd", { expiresAt: now + 60000, energyOnHit: 12, cdReduceMs: 2000 });
    return { used: true, message: "Elixir de Ekimmu ativo! Acertar golpes restaura Energia e reduz CD em 2s (60s)." };
  }
  if (key === "DECOCT_WATER_HAG" || idLow === "elixir_bruxa_aquatica") {
    player.buffs.set("full_hp_buff", { expiresAt: now + 20000, bonusPct: 35 });
    return { used: true, message: "Elixir de Bruxa Aquática ativo! +35% dano com HP cheio por 20s." };
  }
  if (key === "DECOCT_EKHIDNA" || idLow === "elixir_ekhidna") {
    player.buffs.set("ekhidna_magic_crit", { expiresAt: now + 20000, critDmgBonus: 0.35 });
    return { used: true, message: "Elixir de Ekhidna ativo! +35% dano crítico em habilidades mágicas por 20s." };
  }
  if (key === "DECOCT_NIGHTWRAITH" || idLow === "elixir_aparicao_noturna") {
    player.buffs.set("nightwraith_kill_hp", { expiresAt: now + 60000, stacks: 0, maxStacks: 5 });
    return { used: true, message: "Elixir de Aparição Noturna ativo! +10% HP máximo por abate (60s)." };
  }

  // 5. Tônicos
  if (key === "TONIC_ARETUZA" || idLow === "tonico_aretuza") {
    player.buffs.set("aretuza_glass", { expiresAt: now + 15000, dmgMult: 2.0, hpPenaltyPct: 35 });
    return { used: true, message: "Tônico de Aretuza ativo! 2x dano, mas reduz HP/regen por 15s." };
  }
  if (key === "TONIC_BAN_ARD" || idLow === "tonico_ban_ard") {
    player.buffs.set("range_boost", { expiresAt: now + 20000, bonusPx: 60 });
    return { used: true, message: "Tônico de Ban Ard ativo! +60px de alcance nas habilidades por 20s." };
  }
  if (key === "TONIC_LODGE" || idLow === "tonico_loja_feiticeiras") {
    player.buffs.set("lodge_defense", { expiresAt: now + 15000, defPct: 25, evasionBonus: 15 });
    player.recalculateStats?.();
    return { used: true, message: "Tônico da Loja das Feiticeiras ativo! +25% DEF/MDEF e +15% Esquiva por 15s." };
  }
  if (key === "TONIC_OXENFURT" || idLow === "tonico_oxenfurt") {
    player.buffs.set("drop_rate_boost", { expiresAt: now + 20000, bonusPct: 30 });
    return { used: true, message: "Tônico de Oxenfurt ativo! +30% taxa de drop por 20s." };
  }
  if (key === "TONIC_MORGRING" || idLow === "tonico_morgring") {
    player.buffs.set("cd_reduction", { expiresAt: now + 20000, pct: 25 });
    return { used: true, message: "Tônico de Morgring ativo! -25% tempo de recarga das skills por 20s." };
  }

  // 6. Bombas com Mira (alvo (tx, ty) escolhido pelo jogador no mapa)
  if (BOMB_MAP[key] || idLow.startsWith("bomb_")) {
    let tx = Number.isFinite(Number(targetPos?.x)) ? Number(targetPos.x) : player.x;
    let ty = Number.isFinite(Number(targetPos?.y)) ? Number(targetPos.y) : player.y;
    const bdx = tx - player.x;
    const bdy = ty - player.y;
    const bdist = Math.hypot(bdx, bdy);
    if (bdist > 280 && bdist > 0) {
      tx = player.x + (bdx / bdist) * 280;
      ty = player.y + (bdy / bdist) * 280;
    }
    if (
      gameEngine?.mapManager?.isInSafeZone?.(player.mapId, player.x, player.y) ||
      gameEngine?.mapManager?.isInSafeZone?.(player.mapId, tx, ty)
    ) {
      return { used: false, consume: false, message: "Não é possível usar bombas em Zona Segura." };
    }
    let hitCount = 0;
    const isNorthern = key === "BOMB_NORTHERN_WIND" || idLow === "bomb_ventos_norte";
    const isSamum = key === "BOMB_SAMUM" || idLow === "bomb_samum";
    const isDancing = key === "BOMB_DANCING_STAR" || idLow === "bomb_dragao_dancante";
    const isDimeritium = key === "BOMB_DIMERITIUM" || idLow === "bomb_dimeritio";

    const radiusPx = isNorthern ? 160 : (isSamum ? 96 : 288); // 5 tiles, 3 tiles half-square, 9 tiles
    if (gameEngine?.monsters) {
      for (const mon of gameEngine.monsters.values()) {
        if (mon.mapId !== player.mapId || mon.state === "DEAD") continue;
        if (mon.ownerPlayerId && mon.ownerPlayerId !== player.id) continue;
        const inArea = isSamum
          ? (Math.abs(mon.x - tx) <= radiusPx && Math.abs(mon.y - ty) <= radiusPx)
          : (Math.hypot(mon.x - tx, mon.y - ty) <= radiusPx);
        if (!inArea) continue;
        hitCount++;
        const isBossMon = Boolean(mon.isBoss || mon.template?.is_boss);

        if (isNorthern) {
          const pct = isBossMon ? 0.015 : 0.03;
          const rawBombDmg = Math.max(10, Math.round((mon.maxHp || 300) * pct));
          const dmg = isBossMon ? Math.min(450, rawBombDmg) : rawBombDmg;
          const dmgRes = mon.takeDamage?.(dmg, player, true, "magic", {});
          if (Math.random() < 0.40) {
            mon.applyCC?.("freeze", 4000, { attacker: player });
          }
          gameEngine.io?.to(player.mapId).emit("combat_event", { type: "damage", attackerId: player.id, targetId: mon.instanceId, damage: dmgRes?.damageTaken ?? dmg, isCrit: false, x: mon.x, y: mon.y });
        } else if (isSamum) {
          // Força inimigos a recuar / bater em retirada validando colisão
          const dx = mon.x - tx;
          const dy = mon.y - ty;
          const len = Math.hypot(dx, dy) || 1;
          const pushX = mon.x + Math.round((dx / len) * 110);
          const pushY = mon.y + Math.round((dy / len) * 110);
          if (!gameEngine?.mapManager?.isBlocked?.(mon.mapId, pushX, pushY)) {
            mon.x = pushX;
            mon.y = pushY;
          }
          mon.aggroTargetId = null;
          mon.state = "RETURN";
          mon.applyCC?.("stun", 1800, { attacker: player });
        } else if (isDancing) {
          const pct = isBossMon ? 0.03 : 0.10;
          const rawBombDmg = Math.max(25, Math.round((mon.maxHp || 300) * pct));
          const dmg = isBossMon ? Math.min(900, rawBombDmg) : rawBombDmg;
          const dmgRes = mon.takeDamage?.(dmg, player, true, "magic", { isFire: true });
          gameEngine.io?.to(player.mapId).emit("combat_event", { type: "damage", attackerId: player.id, targetId: mon.instanceId, damage: dmgRes?.damageTaken ?? dmg, isCrit: false, x: mon.x, y: mon.y });
        } else if (isDimeritium) {
          mon.cdDoubledUntil = now + 30000;
          mon.applyCC?.("silence", 6000, { attacker: player });
        }
        if (mon.hp <= 0 && gameEngine.handleMonsterDeath) {
          gameEngine.handleMonsterDeath(mon, player).catch((err) => console.error("[DEATH ERR]", err));
        }
      }
    }
    gameEngine?.io?.to(player.mapId).emit("combat_event", {
      type: "bomb_explode",
      bombKey: key,
      x: tx,
      y: ty,
      radius: radiusPx,
      shape: isSamum ? "square" : "circle",
      casterId: player.id
    });
    const bName = itemDef?.name || itemRow?.name || "Bomba";
    return { used: true, message: `💣 ${bName} detonada! Atingiu ${hitCount} inimigo(s).` };
  }

  // Fallback legado (poções antigas se existirem)
  if (key === "POT_WHITE_RAFFARD") {
    if (passives.blocksHealItems) return { used: true, message: "⚠️ Amuleto das Moiras bloqueou a cura!" };
    const amt = Math.round(player.maxHp * 0.60);
    player.heal(amt);
    return { used: true, message: `Você bebeu Raffard Branco e recuperou ${amt} PV (60% HP)!` };
  }
  if (key === "POT_CLEARANCE") {
    player.cooldowns?.clear();
    return { used: true, message: "Poção da Limpeza consumida! Recargas redefinidas." };
  }
  if (DECOCT_MAP[key]) {
    const d = DECOCT_MAP[key];
    player.buffs.set(d.key, { ...d, expiresAt: now + d.durationMs });
    return { used: true, message: `${d.label} ativada por 3 minutos!` };
  }
  if (OIL_MAP[key]) {
    const o = OIL_MAP[key];
    player.buffs.set("blade_oil", { targetCat: o.targetCat, bonusPct: o.bonusPct, charges: 25, expiresAt: now + 300000 });
    return { used: true, message: `Óleo contra ${o.label} aplicado (+${o.bonusPct}% dano).` };
  }

  // 5. Itens de Pacto do Gaunter O'Dimm (ITEM_DO_GAUNTER_*)
  if (key.startsWith("ITEM_DO_GAUNTER_") || idLow.startsWith("item_do_gaunter_")) {
    let parsed = {};
    try { parsed = typeof itemDef?.stat_bonus === "string" ? JSON.parse(itemDef.stat_bonus) : (itemDef?.stat_bonus || {}); } catch {}
    const buffPool = ["haste", "power", "speed", "berserk", "arcane", "regen", "shield", "crit"];
    const riskPool = ["burn", "poison", "slow", "bleed"];
    const hash = Array.from(key).reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    const buffType = parsed.buff || buffPool[hash % buffPool.length];
    const riskType = parsed.risk || riskPool[hash % riskPool.length];
    const buffMs = Number(parsed.durationMs || 45000);
    const riskMs = Number(parsed.riskDurationMs || 15000);

    player.buffs.set(`gaunter_${buffType}`, { expiresAt: now + buffMs, amount: Number(parsed.amount || 30) });
    player.buffs.set(riskType, { expiresAt: now + riskMs, dmgPerSec: Number(parsed.riskDmg || 8) });
    return {
      used: true,
      message: `🪞 Pacto de Gaunter ativado (${itemDef?.name || itemRow?.name}): bênção [${buffType}] por ${Math.round(buffMs / 1000)}s, preço [${riskType}] por ${Math.round(riskMs / 1000)}s!`
    };
  }

  // 6. Munição de Besta (AMMO_BOLT_COMMON / AMMO_BOLT_EXPLOSIVE)
  if (key === "AMMO_BOLT_COMMON" || key === "AMMO_BOLT_EXPLOSIVE" || idLow.startsWith("ammo_bolt_")) {
    const isExp = key === "AMMO_BOLT_EXPLOSIVE" || idLow.includes("explosive");
    player._equippedBolt = isExp ? "explosive" : "common";
    return {
      used: true,
      consume: false,
      message: isExp
        ? "🏹 Virote Explosivo armado! Seus ataques à distância/besta causarão explosão de fogo bônus (consome 1 virote por disparo)."
        : "🏹 Virote Comum armado para ataques à distância/besta (+15% dano, consome 1 virote por disparo)."
    };
  }

  // 7. Fragmento Élfico do Gaunter O'Dimm (inspeção/uso sem alterar dados base)
  if (key === "FRAG_ELFICO_GAUNTER" || idLow === "frag_elfico_gaunter") {
    return {
      used: true,
      consume: false,
      message: `🪞 O ${itemDef?.name || "Fragmento Élfico do Gaunter O'Dimm"} vibra com ecos do Senhor Espelho... Leve-o a Gaunter O'Dimm em Pomar Branco para seus pactos e desejos ancestrais.`
    };
  }

  // 8. Receitas Superiores (RECIPE_SUPERIOR_*): consome 3 unidades para desbloquear permanentemente
  if (key.startsWith("RECIPE_SUPERIOR_") || idLow.startsWith("recipe_superior_")) {
    player.flags = player.flags || {};
    const learned = Array.isArray(player.flags.learned_recipes) ? player.flags.learned_recipes : [];
    if (learned.includes(key)) {
      return { used: true, consume: false, message: `📜 Você já domina a ${itemDef?.name || itemRow?.name}!` };
    }
    const qty = Number(itemRow?.quantity || 1);
    if (qty < 3) {
      return {
        used: true,
        consume: false,
        message: `📜 ${itemDef?.name || itemRow?.name}: você possui ${qty}/3 unidades. Junte 3 unidades para desbloquear a receita superior permanentemente!`
      };
    }
    learned.push(key);
    player.flags.learned_recipes = learned;
    player.markDirty?.("flags");
    db.execute({ sql: "UPDATE characters SET flags = ? WHERE id = ?", args: [JSON.stringify(player.flags), player.id] }).catch(() => {});
    return {
      used: true,
      consume: true,
      consumeQty: 3,
      message: `✨ Receita desbloqueada permanentemente: ${itemDef?.name || itemRow?.name}! (3 unidades consumidas)`
    };
  }

  // 9. Fragmentos de Energia (FRAG_ENERGY_*): consome 10 unidades para transmutar/ascender
  if (key.startsWith("FRAG_ENERGY_") || idLow.startsWith("frag_energy_")) {
    const qty = Number(itemRow?.quantity || 1);
    if (qty < 10) {
      return {
        used: true,
        consume: false,
        message: `⚡ ${itemDef?.name || itemRow?.name}: você possui ${qty}/10 unidades. Reúna 10 unidades para transmutar e ascender seu poder!`
      };
    }
    player.flags = player.flags || {};
    player.flags.energy_ascensions = Number(player.flags.energy_ascensions || 0) + 1;
    player.recalculateStats?.();
    player.exp = Number(player.exp || 0) + 250;
    player.markDirty?.("flags");
    db.execute({ sql: "UPDATE characters SET flags = ?, experience = experience + 250 WHERE id = ?", args: [JSON.stringify(player.flags), player.id] }).catch(() => {});
    return {
      used: true,
      consume: true,
      consumeQty: 10,
      message: `⚡ Transmutação concluída! 10x ${itemDef?.name || itemRow?.name} convertidos em +250 EXP e +2 Poder de Ascensão permanente!`
    };
  }

  // 10. Materiais e Itens de Missão (ação craft_or_info / use_material)
  if (itemDef?.type === "material" || itemRow?.type === "material" || itemDef?.type === "quest" || itemRow?.type === "quest") {
    const nm = itemDef?.name || itemRow?.name || key;
    const nLow = nm.toLowerCase();
    let station = "Bancada de Alquimia (Poções, Óleos e Bombas)";
    let icon = "⚗️";
    if (/min[eé]rio|lingote|placa|ferro|prata|a[cç]o|dimer|oricalco|meteorito|couro|madeira|linho|pele/.test(nLow)) {
      station = "Forja / Artesanato (Éibhear Hattori — Armas e Armaduras)";
      icon = "⚒️";
    } else if (/mutag|ess[eê]ncia/.test(nLow)) {
      station = "Alquimia Avançada & Transmutação de Mutagênicos";
      icon = "🧬";
    } else if (itemDef?.type === "quest" || itemRow?.type === "quest") {
      station = "Item de Missão / Troca Especial em Pomar Branco";
      icon = "📜";
    }
    return {
      used: true,
      consume: false,
      message: `${icon} [${station}] ${nm} — ${itemDef?.description || "Material pronto para uso na estação correspondente."}`
    };
  }

  return { used: false, message: "" };
}

export function onDealDamage(player, monster, baseDamage, skill = null) {
  if (!player || !player.buffs) return baseDamage;
  const now = Date.now();
  let dmg = Number(baseDamage || 0);
  let mult = 1.0;

  // Blade oil
  const oil = player.buffs.get("blade_oil");
  if (oil && oil.expiresAt > now && oil.charges > 0) {
    const monCat = getMonsterCategory(monster);
    if (monCat === oil.targetCat) {
      mult += (oil.bonusPct || 25) / 100;
      oil.charges -= 1;
      if (oil.charges <= 0) player.buffs.delete("blade_oil");
    }
  }

  const atkB = player.buffs.get("atk_buff");
  if (atkB && atkB.expiresAt > now) mult += (atkB.bonusPct || 25) / 100;

  const adrB = player.buffs.get("adrenaline_burst");
  if (adrB && adrB.expiresAt > now) mult += (adrB.bonusPct || 15) / 100;

  const signB = player.buffs.get("sign_intensity_buff");
  if (signB && signB.expiresAt > now && skill && Number(skill.slot || 1) > 1) {
    mult += (signB.bonusPct || 25) / 100;
  }

  const fullHp = player.buffs.get("full_hp_buff");
  if (fullHp && fullHp.expiresAt > now && player.hp >= player.maxHp * 0.98) {
    mult += (fullHp.bonusPct || 35) / 100;
  }

  const ramp = player.buffs.get("ramping_attack");
  if (ramp && ramp.expiresAt > now) {
    ramp.stacks = Math.min(ramp.maxStacks || 10, (ramp.stacks || 0) + 1);
    mult += (ramp.stacks * (ramp.pctPerStack || 4)) / 100;
  }

  const arch = player.buffs.get("archgriffin_strike");
  if (arch && arch.expiresAt > now && skill && Number(skill.slot || 1) > 1) {
    mult += (arch.bonusPct || 22) / 100;
  }

  const gPow = player.buffs.get("gaunter_power") || player.buffs.get("gaunter_berserk") || player.buffs.get("gaunter_arcane");
  if (gPow && gPow.expiresAt > now) mult += 0.30;

  const gCrit = player.buffs.get("gaunter_crit");
  if (gCrit && gCrit.expiresAt > now && Math.random() < 0.35) mult *= 1.5;

  // Munição de Besta (AMMO_BOLT_COMMON / AMMO_BOLT_EXPLOSIVE) em ataques à distância
  const isRanged = Boolean(player.heroId === "lambert" || skill?.effect_type === "projectile" || Number(skill?.range || 0) >= 150);
  if (isRanged && player._equippedBolt && Array.isArray(player.inventory)) {
    const targetCode = player._equippedBolt === "explosive" ? "AMMO_BOLT_EXPLOSIVE" : "AMMO_BOLT_COMMON";
    const boltRow = player.inventory.find((it) => String(it.code || "").toUpperCase() === targetCode && Number(it.quantity || 0) > 0);
    if (boltRow) {
      boltRow.quantity = Math.max(0, Number(boltRow.quantity) - 1);
      if (boltRow.quantity > 0) {
        db.execute({ sql: "UPDATE inventory SET quantity = quantity - 1 WHERE id = ?", args: [boltRow.id] }).catch(() => {});
      } else {
        db.execute({ sql: "DELETE FROM inventory WHERE id = ?", args: [boltRow.id] }).catch(() => {});
        player.inventory = player.inventory.filter((it) => it.id !== boltRow.id);
      }
      if (player._equippedBolt === "explosive") {
        mult += 0.35;
        monster?.applyCC?.("burn", 4000, { dps: Math.max(6, Math.round(dmg * 0.2)), attacker: player });
      } else {
        mult += 0.15;
      }
    }
  }

  dmg = Math.max(1, Math.round(dmg * mult));

  // Ekimmara lifesteal
  const ls = player.buffs.get("lifesteal_buff");
  if (ls && ls.expiresAt > now) {
    player.heal(Math.max(1, Math.round(dmg * ((ls.pct || 12) / 100))));
  }

  // Ekhidna vigor_heal when casting skill
  const vh = player.buffs.get("vigor_heal");
  if (vh && vh.expiresAt > now && skill && Number(skill.energy_cost || 0) > 0) {
    player.heal(Math.max(5, Math.round(player.maxHp * ((vh.healPct || 8) / 100))));
  }

  return dmg;
}

export function onTakeDamage(player, monster, incomingDamage) {
  if (!player || !player.buffs) return incomingDamage;
  const now = Date.now();
  let dmg = Number(incomingDamage || 0);
  if (dmg <= 0) return 0;

  // Elixir de Bunipp (50% de chance de o inimigo errar o golpe)
  const bunipp = player.buffs.get("bunipp_evasion");
  if (bunipp && bunipp.expiresAt > now && Math.random() < (bunipp.missChance || 0.5)) {
    return 0;
  }

  // Blizzard reflex dodge
  const blizz = player.buffs.get("reflex_boost");
  if (blizz && blizz.expiresAt > now && Math.random() < ((blizz.dodgePct || 22) / 100)) {
    return 0;
  }

  // Griffin stacking armor
  const grif = player.buffs.get("stacking_armor");
  if (grif && grif.expiresAt > now) {
    grif.stacks = Math.min(grif.maxStacks || 15, (grif.stacks || 0) + 1);
    dmg = dmg > 0 ? Math.max(1, dmg - grif.stacks * (grif.defPerStack || 3)) : 0;
  }

  const wDef = player.buffs.get("weight_defense_bonus") || player.buffs.get("unshakeable");
  if (wDef && wDef.expiresAt > now) {
    dmg = dmg > 0 ? Math.max(1, dmg - (wDef.defBonus || 18)) : 0;
  }

  const gShield = player.buffs.get("gaunter_shield");
  if (gShield && gShield.expiresAt > now) {
    dmg = dmg > 0 ? Math.max(1, Math.round(dmg * 0.7)) : 0;
  }

  // Black Blood retaliation against vampires/necrophages
  const bb = player.buffs.get("retaliation_damage");
  if (bb && bb.expiresAt > now && monster && monster.state !== "DEAD") {
    const cat = getMonsterCategory(monster);
    if (cat === "vampire" || cat === "necrophage") {
      const refl = Math.max(5, Math.round(dmg * ((bb.pct || 40) / 100)));
      const retRes = monster.takeDamage?.(refl, player);
      if (retRes?.isDead) {
        player.gameEngine?.handleMonsterDeath?.(monster, player)?.catch?.((err) => console.error("[DEATH ERR]", err));
      }
    }
  }

  // Golden Oriole converts poison hits into heal
  const go = player.buffs.get("poison_heal_convert");
  if (go && go.expiresAt > now && /venen|poison|arachna|harrisi|endriuga/i.test(`${monster?.code || ""} ${monster?.name || ""}`)) {
    player.heal(Math.max(5, Math.round(dmg * 0.6)));
    return 0;
  }

  return dmg;
}

export function onKill(player, _monster) {
  if (!player || !player.buffs) return;
  const now = Date.now();
  const blizz = player.buffs.get("reflex_boost");
  if (blizz && blizz.expiresAt > now) {
    blizz.expiresAt = Math.min(now + 60000, blizz.expiresAt + 5000);
  }
  const streak = player.buffs.get("streak_buff");
  if (streak && streak.expiresAt > now) {
    streak.stacks = Math.min(streak.maxStacks || 10, (streak.stacks || 0) + 1);
  }
}

export function onTick(player, dtSec) {
  if (!player || !player.buffs || player.isDead || player.hp <= 0) return;
  const now = Date.now();

  const regen = player.buffs.get("continuous_regen");
  if (regen && regen.expiresAt > now) {
    player.heal((regen.hpPerSec || 18) * dtSec);
  }
  const gRegen = player.buffs.get("gaunter_regen");
  if (gRegen && gRegen.expiresAt > now) {
    player.heal(22 * dtSec);
  }
  const eRegen = player.buffs.get("energy_regen_boost") || player.buffs.get("vigor_accelerator");
  if (eRegen && eRegen.expiresAt > now) {
    player.energy = Math.min(player.maxEnergy, player.energy + (eRegen.energyPerSec || eRegen.regenBonus || 12) * dtSec);
  }
  const sprint = player.buffs.get("infinite_sprint");
  if (sprint && sprint.expiresAt > now) {
    player.energy = Math.min(player.maxEnergy, player.energy + 8 * dtSec);
  }
}

export default { onUseItem, onDealDamage, onTakeDamage, onKill, onTick };
