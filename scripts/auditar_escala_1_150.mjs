import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { createClient } from "@libsql/client";
import { calculateHeroBaseStats, rpgMakerNextLevelExp, HERO_EXP_PROFILES } from "../src/game/rpgMakerCurves.js";
import { Monster } from "../src/game/Monster.js";

const db = createClient({
  url: process.env.TURSO_DATABASE_URL || "file:./database/local.db",
  authToken: process.env.TURSO_AUTH_TOKEN
});

const HERO_MILESTONES = [1, 15, 30, 50, 75, 95, 100, 115, 130, 150];

function getSkillMasteryPct(heroLevel, maxSkillReqLevel) {
  const lv = Math.max(1, Number(heroLevel || 1));
  const unlockLv = Math.max(1, Number(maxSkillReqLevel || 50));
  if (lv <= unlockLv) return 0;
  // Progressivo até Lv 150 (+0.35% por nível após a última skill + marcos Lv 60/80/100/120/140/150)
  const lvDiff = lv - unlockLv;
  let milestoneBonus = 0;
  for (const m of [60, 80, 100, 120, 140, 150]) {
    if (lv >= m) milestoneBonus += 2.5;
  }
  return Number((lvDiff * 0.35 + milestoneBonus).toFixed(2));
}

async function main() {
  const [heroesRes, skillsRes, monstersRes] = await Promise.all([
    db.execute("SELECT * FROM hero_classes ORDER BY id ASC"),
    db.execute("SELECT hero_id, slot, name, required_level FROM skills ORDER BY hero_id, slot"),
    db.execute("SELECT * FROM monsters ORDER BY level ASC, name ASC")
  ]);

  const heroes = heroesRes.rows;
  const monsters = monstersRes.rows;
  const maxSkillReqByHero = new Map();
  for (const s of skillsRes.rows) {
    const cur = maxSkillReqByHero.get(s.hero_id) || 1;
    maxSkillReqByHero.set(s.hero_id, Math.max(cur, Number(s.required_level || 1)));
  }

  let md = `# Auditoria Matemática de Escala (Lv 1 → Lv 150 MAX / Monstros até Lv 165)\n\n`;
  md += `> Gerado diretamente a partir de \`src/game/rpgMakerCurves.js\`, \`src/game/Player.js\`, \`src/game/Monster.js\`, \`src/game/CombatSystem.js\` e banco Turso.\n\n`;

  // 1. Atributos Lv 1 vs Lv 50 vs Lv 100 vs Lv 150 (todos os 26 heróis)
  md += `## 1. Todos os 26 Heróis: Atributos Base (Lv 1 → Lv 50 → Lv 100 → Lv 150)\n\n`;
  md += `| Herói | Últ. Skill | Lv | HP | Energia | ATK | MATK | DEF | MDEF | Vel. | Crit% | DanoCrit% | Esq% | RegenHP | RegenEn | ResFis% | ResElem% |\n`;
  md += `|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|\n`;

  for (const h of heroes) {
    const maxReq = maxSkillReqByHero.get(h.id) || 50;
    for (const lv of [1, 50, 100, 150]) {
      const st = calculateHeroBaseStats(lv, h);
      md += `| \`${h.id}\` | Lv.${maxReq} | ${lv} | ${st.hp} | ${st.energy} | ${st.physAtk} | ${st.magicAtk} | ${st.physDef} | ${st.magicDef} | ${st.speed} | ${st.critChance}% | ${st.critDamage}% | ${st.evasion}% | ${st.hpRegen} | ${st.energyRegen} | ${st.physResistance}% | ${st.elemResistance}% |\n`;
    }
  }
  md += `\n`;

  // 2. Análise da Fórmula de Defesa e Saturação (Lv 1 → Lv 150)
  md += `## 2. Análise de Mitigação de Defesa (Jogador vs Monstro)\n\n`;
  md += `- Fórmula aplicada no Jogador (\`Player.takeDamage\`): \`DEF / (DEF + 100 + (Lv - 1) * 1.2)\`.\n`;
  md += `- Fórmula aplicada no Monstro (\`Monster.takeDamage\`): \`DEF / (DEF + 70 + (Lv - 1) * 1.4)\`.\n\n`;
  md += `| Marco Lv | DEF Base Geralt | Mitigação Geralt | DEF Base Eskel (Tanque) | Mitigação Eskel | Gaunter/Boss Lv+5 DEF Mitigação |\n`;
  md += `|---:|---:|---:|---:|---:|---:|\n`;
  const geralt = heroes.find((x) => x.id === "geralt");
  const eskel = heroes.find((x) => x.id === "eskel");
  for (const lv of HERO_MILESTONES) {
    const sg = calculateHeroBaseStats(lv, geralt);
    const se = calculateHeroBaseStats(lv, eskel);
    const mg = ((sg.physDef / (sg.physDef + 100 + (lv - 1) * 1.2)) * 100).toFixed(1);
    const me = ((se.physDef / (se.physDef + 100 + (lv - 1) * 1.2)) * 100).toFixed(1);
    const bossDefApprox = Math.round(30 + lv * 3.8);
    const mb = ((bossDefApprox / (bossDefApprox + 70 + Math.max(0, lv + 4) * 1.4)) * 100).toFixed(1);
    md += `| Lv.${lv} | ${sg.physDef} | ${mg}% | ${se.physDef} | ${me}% | ${mb}% (${bossDefApprox} DEF) |\n`;
  }
  md += `\n`;

  // 3. Curva de EXP Lv 1 -> Lv 150
  md += `## 3. Curva de EXP por Marco (Perfil Padrão \`geralt\`)\n\n`;
  md += `| Nível | EXP para Próximo Nível | EXP Base Monstro Normal Dinâmico | Abates Estimados (Solo) |\n`;
  md += `|---:|---:|---:|---:|\n`;
  const gProf = HERO_EXP_PROFILES.geralt;
  for (const lv of HERO_MILESTONES) {
    const nextExp = lv >= 150 ? 0 : rpgMakerNextLevelExp(lv, gProf);
    const dynExp = lv < 50 ? Math.round(120 + lv * 32) : Math.round(1800 + (lv - 50) * 235);
    const kills = lv >= 150 ? 0 : Math.ceil(nextExp / Math.max(1, dynExp));
    md += `| Lv.${lv} | ${nextExp.toLocaleString("pt-BR")} | ${dynExp.toLocaleString("pt-BR")} | ${kills} |\n`;
  }
  md += `\n`;

  // 4. Comparação Herói (Geralt base + Maestria) vs Monstros (Cap 1..5 + Escala Dinâmica até Lv 165)
  md += `## 4. Comparação Herói vs Monstro (Marcos Lv 1 → Lv 150 e Dinâmico até Lv 165)\n\n`;
  md += `| Marco Lv | Geralt HP / ATK / DEF | Monstro Normal (Mapa da Faixa) | Mini-Boss (Faixa) | Boss (Faixa) | Dinâmico Normal / Boss (Lv J / Lv J+10) |\n`;
  md += `|---:|---|---|---|---|---|\n`;

  const dummyNormal = new Monster("audit_n", "dlc_grigori", 0, 0, "dlc_daevon_kaedwen", {
    id: "dlc_grigori", code: "dlc_grigori", name: "Normal Dinâmico", level: 50, is_boss: 0, max_hp: 3200, attack_power: 280, defense: 115
  });
  const dummyBoss = new Monster("audit_b", "dlc_boss_lysandro", 0, 0, "dlc_fortaleza_primordial", {
    id: "dlc_boss_lysandro", code: "dlc_boss_lysandro", name: "Boss Dinâmico", level: 60, is_boss: 1, max_hp: 22000, attack_power: 480, defense: 150
  });

  for (const lv of HERO_MILESTONES) {
    const sg = calculateHeroBaseStats(lv, geralt);
    const nearNorm = monsters.filter((m) => m.is_boss === 0 && m.level <= lv + 3 && m.level >= Math.max(1, lv - 8)).slice(-1)[0];
    const nearMini = monsters.filter((m) => String(m.tier) === "miniboss" && m.level <= lv + 5 && m.level >= Math.max(1, lv - 10)).slice(-1)[0];
    const nearBoss = monsters.filter((m) => m.is_boss === 1 && String(m.tier) !== "miniboss" && m.level <= lv + 8 && m.level >= Math.max(1, lv - 10)).slice(-1)[0];

    let dynInfo = "N/A (< Lv 50)";
    if (lv >= 50) {
      dummyNormal._lastDynamicLevel = 0;
      dummyNormal.applyDynamicLevelScaling(lv);
      dummyBoss._lastDynamicLevel = 0;
      dummyBoss.applyDynamicLevelScaling(Math.min(165, lv + 10));
      dynInfo = `N Lv.${dummyNormal.level} (${dummyNormal.maxHp} HP, ${dummyNormal.attack} ATK) / B Lv.${dummyBoss.level} (${dummyBoss.maxHp} HP, ${dummyBoss.attack} ATK)`;
    }
    const fmtM = (m) => m ? `${m.name} (Lv.${m.level}: ${m.max_hp} HP / ${m.attack_power} ATK / ${m.defense} DEF)` : "—";
    md += `| Lv.${lv} | ${sg.hp} / ${sg.physAtk} / ${sg.physDef} | ${fmtM(nearNorm)} | ${fmtM(nearMini)} | ${fmtM(nearBoss)} | ${dynInfo} |\n`;
  }

  // Test explicit Lv 150 Normal & Lv 165 Boss dynamic scaling
  dummyNormal._lastDynamicLevel = 0;
  dummyNormal.applyDynamicLevelScaling(150);
  dummyBoss._lastDynamicLevel = 0;
  dummyBoss.applyDynamicLevelScaling(165);
  md += `\n- **Teste Extremo Escala Dinâmica:**\n`;
  md += `  - Monstro Normal Lv.150: \`HP=${dummyNormal.maxHp}, ATK=${dummyNormal.attack}, MATK=${dummyNormal.magicAtk}, DEF=${dummyNormal.defense}, MDEF=${dummyNormal.magicDef}, EXP=${dummyNormal.expReward}\`\n`;
  md += `  - Boss Lv.165: \`HP=${dummyBoss.maxHp}, ATK=${dummyBoss.attack}, MATK=${dummyBoss.magicAtk}, DEF=${dummyBoss.defense}, MDEF=${dummyBoss.magicDef}, EXP=${dummyBoss.expReward}\`\n\n`;

  // 5. Ganhos Pós-Última Skill
  md += `## 5. Maestria Pós-Última Skill (Aplicada em \`Player.js\`, \`CombatSystem.js\` e Ficha \`P\`)\n\n`;
  md += `- Heróis \`iorveth\`, \`saskia\`, \`vivienne\`: última skill no **Lv.25** (Lv.150 = **+${getSkillMasteryPct(150, 25)}%**).\n`;
  md += `- Demais 23 heróis: última skill no **Lv.50** (Lv.150 = **+${getSkillMasteryPct(150, 50)}%**).\n`;
  md += `- Fórmula aplicada: \`+0.35%\` por nível acima da última skill + \`+2.5%\` por marco (\`Lv.60, 80, 100, 120, 140, 150\`):\n`;
  for (const lv of [50, 60, 80, 100, 120, 140, 150]) {
    md += `  - Lv.${lv} (base 50): **+${getSkillMasteryPct(lv, 50)}%** de Maestria em Skills\n`;
  }

  const outPath = path.join(process.cwd(), "docs", "AUDITORIA_ESCALA_1_150.md");
  fs.writeFileSync(outPath, md, "utf8");

  const hasUndef = /\bundefined\b/.test(md);
  const hasNaN = /\bNaN\b/.test(md);
  console.log(`[Auditoria 1-150] Gerado ${outPath} (${Buffer.byteLength(md, "utf8")} bytes, hasUndefined=${hasUndef}, hasNaN=${hasNaN})`);
  if (hasUndef || hasNaN) throw new Error("Encontrado undefined/NaN no relatório!");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
