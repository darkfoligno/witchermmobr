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
  OIL_ELEMENTA: { targetCat: "elemental", bonusPct: 25, label: "Elementais" },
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

function getMonsterCategory(monster) {
  const txt = `${monster?.type || ""} ${monster?.code || ""} ${monster?.name || ""}`.toLowerCase();
  if (/lobo|wolf|urso|bear|javali|boar|cao|dog/.test(txt)) return "beast";
  if (/afogador|drowner|ghoul|carni|necro|bruxa|hag|fetulho|rotfiend/.test(txt)) return "necrophage";
  if (/troll|ogro|nekker|cyclops/.test(txt)) return "ogroid";
  if (/bandido|bandit|guard|barao|human/.test(txt)) return "humanoid";
  if (/liche|leshen|fiend|demonio|chort|silvano/.test(txt)) return "relict";
  if (/lobisomem|werewolf|morkvarg|mald/.test(txt)) return "cursed";
  if (/cocatriz|cockatrice|wyvern|serpe|basilisk|dracon/.test(txt)) return "draconid";
  if (/golem|elemental|gargula/.test(txt)) return "elemental";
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

export async function onUseItem(player, itemRow, itemDef, gameEngine) {
  const key = getKey(itemRow, itemDef);
  const idLow = String(itemDef?.id || itemRow?.item_id || "").toLowerCase();
  const now = Date.now();

  // 1. Poções e Alimentos TW3
  if (key === "POT_SWALLOW" || idLow === "item_swallow") {
    player.buffs.set("heal_over_time", { expiresAt: now + 6000, hpPerSec: 30 });
    return { used: true, message: "Você bebeu Andorinha (+30 HP/s por 6s)!" };
  }
  if (key === "FOOD_BREAD" || key === "FOOD_WATER" || key === "FOOD_WINE_TOUSSAINT" || idLow.startsWith("food_")) {
    const hpPerSec = key === "FOOD_WINE_TOUSSAINT" ? 16 : (key === "FOOD_BREAD" ? 10 : 8);
    player.buffs.set("heal_over_time", { expiresAt: now + 15000, hpPerSec });
    return { used: true, message: `Você consumiu ${itemDef?.name || itemRow?.name} (+${hpPerSec} HP/s por 15s).` };
  }
  if (key === "POT_WHITE_RAFFARD") {
    const amt = Math.round(player.maxHp * 0.60);
    player.heal(amt);
    return { used: true, message: `Você bebeu Raffard Branco e recuperou ${amt} PV (60% HP) instantaneamente!` };
  }
  if (key === "POT_FULL_MOON") {
    const bonus = 300;
    player.buffs.set("max_hp_buff", { expiresAt: now + 30000, amount: bonus });
    player.heal(bonus);
    return { used: true, message: `Lua Cheia ativa! +${bonus} HP máximo por 30s.` };
  }
  if (key === "POT_BLIZZARD") {
    player.buffs.set("reflex_boost", { expiresAt: now + 30000, dodgePct: 25, hastePct: 20 });
    return { used: true, message: "Nevasca ativa! Reflexos aguçados (+25% esquiva e velocidade; abates estendem o efeito)." };
  }
  if (key === "POT_TAWNY_OWL") {
    player.buffs.set("energy_regen_boost", { expiresAt: now + 15000, energyPerSec: 20 });
    return { used: true, message: "Coruja-do-Pantanal ativa! +20 regeneração de vigor/energia por 15s." };
  }
  if (key === "POT_CAT") {
    player.buffs.set("night_vision", { expiresAt: now + 30000 });
    return { used: true, message: "Poção Gato ativa! Visão noturna aguçada por 30s." };
  }
  if (key === "POT_WHITE_HONEY") {
    player.buffs.clear();
    return { used: true, message: "Mel Branco consumido! Toda toxicidade e efeitos de poções/buffs ativos foram removidos." };
  }
  if (key === "POT_WIVES_TEARS") {
    for (const deb of ["burn", "poison", "slow", "bleed", "intoxication"]) player.buffs.delete(deb);
    return { used: true, message: "Lágrimas de Esposas consumidas! Intoxicação por álcool e debuffs leves removidos." };
  }
  if (key === "POT_PETRIS_PHILTER") {
    player.buffs.set("sign_intensity_buff", { expiresAt: now + 20000, bonusPct: 35 });
    return { used: true, message: "Fórmula de Petri ativa! +35% intensidade de Sinais/Magias por 20s." };
  }
  if (key === "POT_MARIBOR_FOREST" || idLow === "item_energy_pot") {
    player.energy = Math.min(player.maxEnergy, player.energy + 100);
    player.buffs.set("adrenaline_burst", { expiresAt: now + 25000, bonusPct: 15 });
    return { used: true, message: "Floresta de Maribor! +100 Vigor e +15% adrenalina de combate por 25s." };
  }
  if (key === "POT_KILLER_WHALE") {
    player.buffs.set("water_breathing", { expiresAt: now + 40000 });
    return { used: true, message: "Baleia Assassina ativa! Fôlego e visão subaquática por 40s." };
  }
  if (key === "POT_GOLDEN_ORIOLE") {
    player.buffs.delete("poison");
    player.buffs.set("poison_heal_convert", { expiresAt: now + 60000 });
    return { used: true, message: "Oriole Dourado ativo! Imunidade a veneno e conversão de dano venenoso em cura por 60s." };
  }
  if (key === "POT_BLACK_BLOOD") {
    player.buffs.set("retaliation_damage", { expiresAt: now + 45000, pct: 40 });
    return { used: true, message: "Sangue Negro ativo! Vampiros e necrófagos sofrem 40% de dano refletido por 45s." };
  }
  if (key === "POT_THUNDERBOLT" || idLow === "item_thunderbolt") {
    player.buffs.set("atk_buff", { expiresAt: now + 20000, bonusPct: 25, flatAtk: 15 });
    return { used: true, message: "Trovão ativo! +25% ATK (+15 ATK) por 20s." };
  }
  if (key === "POT_CLEARANCE") {
    player.cooldowns?.clear();
    return { used: true, message: "Poção da Limpeza consumida! Todas as recargas de habilidades foram redefinidas." };
  }

  // 2. Decocções (Elixires de Monstros)
  if (DECOCT_MAP[key]) {
    const d = DECOCT_MAP[key];
    player.buffs.set(d.key, { ...d, expiresAt: now + d.durationMs });
    return { used: true, message: `${d.label} ativada por 3 minutos!` };
  }

  // 3. Óleos de Lâmina
  if (OIL_MAP[key]) {
    const o = OIL_MAP[key];
    player.buffs.set("blade_oil", {
      targetCat: o.targetCat,
      bonusPct: o.bonusPct,
      charges: 25,
      expiresAt: now + 300000
    });
    return { used: true, message: `Óleo contra ${o.label} aplicado à lâmina (+${o.bonusPct}% dano, 25 cargas).` };
  }

  // 4. Bombas de Bruxo (AoE real nos monstros do mapa)
  if (BOMB_MAP[key]) {
    const b = BOMB_MAP[key];
    let hitCount = 0;
    const baseDmg = Math.max(25, Math.round((player.attack || 30) * b.dmgMult));
    if (gameEngine?.monsters) {
      for (const mon of gameEngine.monsters.values()) {
        if (mon.mapId !== player.mapId || mon.state === "DEAD") continue;
        if (mon.ownerPlayerId && mon.ownerPlayerId !== player.id) continue;
        const dist = Math.hypot(mon.x - player.x, mon.y - player.y);
        if (dist <= b.radius) {
          hitCount++;
          mon.takeDamage?.(baseDmg, player);
          if (b.status && mon.applyStatusEffect) {
            mon.applyStatusEffect(b.status, b.durationMs || 4000, Math.round(baseDmg * 0.2));
          }
          gameEngine.io?.to(player.mapId).emit("combat_event", {
            type: "damage",
            attackerId: player.id,
            targetId: mon.instanceId,
            damage: baseDmg,
            isCrit: false,
            x: mon.x,
            y: mon.y
          });
          if (mon.hp <= 0 && gameEngine.handleMonsterDeath) {
            gameEngine.handleMonsterDeath(mon, player);
          }
        }
      }
    }
    return {
      used: true,
      message: `💣 Bomba ${b.label} arremessada! ${hitCount > 0 ? `Atingiu ${hitCount} inimigo(s) (${baseDmg} dano).` : "Explodiu no terreno."}`
    };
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
    player.attack = Number(player.attack || 10) + 2;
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
        monster?.applyStatusEffect?.("burn", 4000, Math.max(6, Math.round(dmg * 0.2)));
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

  // Blizzard reflex dodge
  const blizz = player.buffs.get("reflex_boost");
  if (blizz && blizz.expiresAt > now && Math.random() < ((blizz.dodgePct || 22) / 100)) {
    return 0;
  }

  // Griffin stacking armor
  const grif = player.buffs.get("stacking_armor");
  if (grif && grif.expiresAt > now) {
    grif.stacks = Math.min(grif.maxStacks || 15, (grif.stacks || 0) + 1);
    dmg = Math.max(1, dmg - grif.stacks * (grif.defPerStack || 3));
  }

  const wDef = player.buffs.get("weight_defense_bonus") || player.buffs.get("unshakeable");
  if (wDef && wDef.expiresAt > now) {
    dmg = Math.max(1, dmg - (wDef.defBonus || 18));
  }

  const gShield = player.buffs.get("gaunter_shield");
  if (gShield && gShield.expiresAt > now) {
    dmg = Math.max(1, Math.round(dmg * 0.7));
  }

  // Black Blood retaliation against vampires/necrophages
  const bb = player.buffs.get("retaliation_damage");
  if (bb && bb.expiresAt > now && monster && monster.state !== "DEAD") {
    const cat = getMonsterCategory(monster);
    if (cat === "vampire" || cat === "necrophage") {
      const refl = Math.max(5, Math.round(dmg * ((bb.pct || 40) / 100)));
      monster.takeDamage?.(refl, player);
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

  // Gaunter risk DoTs (burn / poison / bleed)
  const goldenOriole = player.buffs.get("poison_heal_convert");
  for (const dotKey of ["burn", "poison", "bleed"]) {
    const d = player.buffs.get(dotKey);
    if (d && d.expiresAt > now) {
      const tickAmt = (d.dmgPerSec || 8) * dtSec;
      if (dotKey === "poison" && goldenOriole && goldenOriole.expiresAt > now) {
        player.heal(tickAmt);
      } else {
        player.hp = Math.max(1, player.hp - tickAmt);
      }
    }
  }
}

export default { onUseItem, onDealDamage, onTakeDamage, onKill, onTick };
