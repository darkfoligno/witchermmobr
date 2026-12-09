// FILE: src/game/WitcherItemEffects.js (L1-L220)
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
 if (key === "POT_SWALLOW" || idLow === "pot_andorinha" || idLow === "item_swallow") {
 player.buffs.set("hp_regen_mult", { expiresAt: now + 20000, mult: 2.0 });
 return { used: true, message: "Poção Andorinha ativa! 2x regeneração de HP por 20s." };
 }
 if (key === "POT_THUNDERBOLT" || idLow === "pot_trovoada" || idLow === "item_thunderbolt") {
 player.buffs.set("random_dmg_boost", { expiresAt: now + 20000, minPct: 10, maxPct: 100 });
 return { used: true, message: "Poção Trovoada ativa! +10% a +100% de dano aleatório por golpe (20s)." };
 }
 if (key === "POT_CAT" || idLow === "pot_gato") {
 player.buffs.set("night_vision", { expiresAt: now + 20000 });
 player.buffs.set("drop_rate_boost", { expiresAt: now + 20000, bonusPct: 25 });
 return { used: true, message: "Poção do Gato ativa! +25% taxa de drop e visão noturna por 20s." };
 }
 if (key === "POT_TAWNY_OWL" || idLow === "pot_coruja_mato") {
 player.buffs.set("energy_regen_mult", { expiresAt: now + 20000, mult: 2.0 });
 return { used: true, message: "Coruja-do-Mato ativa! 2x regeneração de Energia por 20s." };
 }
 if (key === "POT_MARIBOR_FOREST" || idLow === "pot_bosque_maribor" || idLow === "item_energy_pot") {
 player.buffs.set("crit_chance_buff", { expiresAt: now + 20000, bonusPct: 15 });
 return { used: true, message: "Bosque de Maribor ativo! +15% chance de crítico por 20s." };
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
 if (key === "TONIC_ARETUZA" || idLow === "tonico_aretuza") {
 player.buffs.set("aretuza_glass", { expiresAt: now + 15000, dmgMult: 2.0, hpPenaltyPct: 35 });
 return { used: true, message: "Tônico de Aretuza ativo! 2x dano, mas reduz HP/regen por 15s." };
 }
 if (key === "TONIC_BAN_ARD" || idLow === "tonico_ban_ard") {
 player.buffs.set("range_boost", { expiresAt: now + 20000, bonusPx: 60 });
 return { used: true, message: "Tônico de Ban Ard ativo! +60px de alcance nas habilidades por 20s." };
```
- `items (stat_bonus, 8)` => `[{"id":"wpn_init_geralt","name":"Espada de Aço do Lobo","type":"weapon","equip_slot":"weapon","stat_bonus":"{\"attack\":10,\"defense\":2}"},{"id":"wpn_init_ciri","name":"Zireael (Lâmina de Andorinha)","type":"weapon","equip_slot":"weapon","stat_bonus":"{\"attack\":11,\"speed\":4}"},{"id":"wpn_init_yennefer","name":"Foco Obsidiano de Vengerberg","type":"weapon","equip_slot":"weapon","stat_bonus":"{\"magic_atk\":12,\"energy\":10}"},{"id":"wpn_init_triss","name":"Luva Arcana das Chamas de Maribor","type":"weapon","equip_slot":"weapon","stat_bonus":"{\"atk\":0,\"magic_atk\":12,\"def\":0,\"magic_def\":0,\"hp\":15,\"energy\":0,\"res_debuff\":0,\"res_crit\":0}"},{"id":"wpn_init_vesemir","name":"Espada Veterana de Kaer Morhen","type":"weapon","equip_slot":"weapon","stat_bonus":"{\"attack\":9,\"defense\":4}"},{"id":"wpn_init_eskel","name":"Lâmina Pesada do Lobo","type":"weapon","equip_slot":"weapon","stat_bonus":"{\"attack\":8,\"defense\":5,\"hp\":20}"},{"id":"wpn_init_lambert","name":"Besta Ágil do Caçador","type":"weapon","equip_slot":"weapon","stat_bonus":"{\"attack\":10,\"speed\":3}"},{"id":"wpn_init_zoltan","name":"Machado de Batalha de Mahakam","type":"weapon","equip_slot":"weapon","stat_bonus":"{\"attack\":9,\"defense\":6,\"hp\":25}"}]`
