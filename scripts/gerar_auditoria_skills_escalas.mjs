import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createClient } from "@libsql/client";

const ROOT = process.cwd();
const DOCS_DIR = path.join(ROOT, "docs");
fs.mkdirSync(DOCS_DIR, { recursive: true });

const dbUrl = String(process.env.TURSO_DATABASE_URL || "").trim() || "file:./database/local.db";
const dbToken = String(process.env.TURSO_AUTH_TOKEN || "").trim();
const db = createClient(dbToken ? { url: dbUrl, authToken: dbToken } : { url: dbUrl });

function safeJsonParse(raw, fallback = null) {
  if (!raw) return fallback;
  if (typeof raw === "object") return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function classifyChapter(mapId) {
  const id = String(mapId || "").toLowerCase();
  if (!id) return "Sem Mapa";
  if (id.startsWith("dlc_")) return "Cap. 6 (DLC)";
  if ([
    "pomarbranco", "vizima", "encruzilhada", "pantanovelen", "poleirodocorvo",
    "velen", "novigrad", "oxenfurt", "florestadevelen", "ilha_das_neblinas",
    "kaermorhen", "esconderijodabruxa", "campos_de_pomar"
  ].includes(id)) return "Cap. 1 (Pomar/Velen)";
  if ([
    "apiario_honeyfill", "florestas_flotsam", "bosque_estrangeiro", "pantano_vergen",
    "porto_novigrad", "minas_mahakam", "esgotos_oxenfurt", "acampamento_nilfgaard",
    "torre_mago", "castelo_vizima"
  ].includes(id)) return "Cap. 2 (Flotsam/Novigrad)";
  if ([
    "moinho_de_dulcinea", "arena_de_beauclair", "vinhedos_coronata", "ruinas_trastamara",
    "palacio_beauclair", "cemiterio_mere_lachaiselongue", "sansretour",
    "tesham_mutna", "caverna_da_fera", "mundo_das_mil_fabulas"
  ].includes(id)) return "Cap. 3 (Toussaint)";
  if ([
    "costa_ard_skellig", "penhascos_spikeroog", "floresta_fayrlund", "jardim_de_freya",
    "tor_gvalchca", "fyke_isle", "undvik", "an_skellig", "montanha_careca",
    "altar_submerso"
  ].includes(id)) return "Cap. 4 (Skellige)";
  if ([
    "dunas_ofieri", "oasis_zangvebar", "ruinas_ofieri", "deserto_korath",
    "canion_sombras", "vale_pedra_solar", "pico_dragao", "sea_of_sands",
    "palacio_areia", "templo_do_tempo"
  ].includes(id)) return "Cap. 5 (Ofieri)";
  if (id.includes("cacada") || id.includes("hunt") || id.includes("naglfar") || id.includes("tir_na_lia")) {
    return "Caçada Selvagem";
  }
  return "Outro";
}

function getHeroRacePorte(id) {
  const k = String(id || "").toLowerCase();
  if (k === "zoltan") return "Anão (0.80× = 48px)";
  if (["geralt", "eskel", "lambert", "letho"].includes(k)) return "Bruxo (Mutante, 60px)";
  if (k === "ciri") return "Humana / Sangue Ancestral (60px)";
  if (["iorveth"].includes(k)) return "Elfo (Aen Seidhe, 60px)";
  if (["regis", "dettlaff"].includes(k)) return "Vampiro Superior (60px)";
  if (k === "morkvarg") return "Amaldiçoado / Lobisomem (60px)";
  if (k === "saskia") return "Humana / Dragão (Forma Humana, 60px)";
  if (k === "vivienne") return "Humana / Amaldiçoada (Oriole, 60px)";
  if (k === "vlodimir") return "Espectro / Nobre (60px)";
  if (["triss", "yennefer", "keira", "filippa", "fringilla"].includes(k)) return "Humana / Feiticeira (60px)";
  return "Humano (60px)";
}

function resolveSpriteCandidatePaths(spriteKey, manifestRow) {
  const key = String(spriteKey || "").trim();
  const candidates = [];
  if (manifestRow?.url) {
    const rel = String(manifestRow.url).replace(/^\//, "");
    candidates.push(path.join(ROOT, "public", rel));
  }
  if (key) {
    candidates.push(path.join(ROOT, "public", "sprites_padronizados", `${key}.png`));
    candidates.push(path.join(ROOT, "public", "assets", "sprites", `${key}.png`));
    candidates.push(path.join(ROOT, "public", "assets", "sprites", "browserquest", `${key}.png`));
  }
  return [...new Set(candidates)];
}

async function main() {
  console.log(`[Auditoria] Conectando ao banco: ${dbUrl.startsWith("libsql") ? "Turso (remoto)" : dbUrl}`);

  const [heroesRes, monstersRes, wbRes, mapsRes, manifestRes, animsRes] = await Promise.all([
    db.execute("SELECT id, name, title, archetype, sprite_key FROM hero_classes ORDER BY id"),
    db.execute("SELECT id, code, name, type, level, is_boss, tier, canon_scale_pct, sprite_key, frame_w, frame_h, scale, attack_range, aggro_radius, skills, special_behaviors FROM monsters ORDER BY level ASC, name ASC"),
    db.execute("SELECT id, monster_id, map_id, duration_min, fixed_time_brt FROM world_bosses"),
    db.execute("SELECT id, name, published_data, draft_data FROM maps"),
    db.execute("SELECT key, category, url, width, height, frame_width, frame_height, status FROM media_manifest"),
    db.execute("SELECT id, name FROM animations")
  ]);

  const manifestMap = new Map();
  for (const row of manifestRes.rows) {
    manifestMap.set(String(row.key), row);
  }

  const worldBossMap = new Map();
  for (const wb of wbRes.rows) {
    worldBossMap.set(String(wb.monster_id).toLowerCase(), wb);
  }

  const monsterToMaps = new Map();
  const mapNames = new Map();
  for (const m of mapsRes.rows) {
    const mid = String(m.id);
    mapNames.set(mid, m.name || mid);
    const data = safeJsonParse(m.published_data, null) || safeJsonParse(m.draft_data, null);
    if (!data) continue;
    const spList = Array.isArray(data.monsterSpawns) ? data.monsterSpawns : (Array.isArray(data.spawns) ? data.spawns : []);
    for (const sp of spList) {
      const code = String(sp?.templateId || sp?.monsterId || sp?.code || "").toLowerCase();
      if (!code) continue;
      if (!monsterToMaps.has(code)) monsterToMaps.set(code, new Set());
      monsterToMaps.get(code).add(mid);
    }
  }

  // Known Wild Hunt / Avallac'h bosses if not placed as static map spawns
  const wildHuntLinks = {
    imlerith: "cacada_selvagem (Avallac'h)",
    caranthir: "cacada_selvagem (Avallac'h)",
    eredin: "cacada_selvagem (Avallac'h)",
    geels: "cacada_selvagem (Avallac'h)"
  };

  // Load known VFX keys (animations table + pvfx_catalog.json + BootScene builtins)
  const validVfxKeys = new Set([
    "anim_slash", "anim_song", "anim_lightning", "anim_meditate", "anim_arcane",
    "anim_Claw", "anim_Darkness2", "anim_Curse", "anim_StatePoison", "anim_Fire1",
    "anim_Ice1", "anim_Thunder1", "anim_Slash", "anim_Hit1"
  ]);
  for (const a of animsRes.rows) {
    validVfxKeys.add(String(a.id));
    validVfxKeys.add(`anim_${a.id}`);
  }
  const pvfxPath = path.join(ROOT, "public", "assets", "vfx", "pvfx_catalog.json");
  if (fs.existsSync(pvfxPath)) {
    const pvfx = safeJsonParse(fs.readFileSync(pvfxPath, "utf8"), {});
    const effects = Array.isArray(pvfx) ? pvfx : (Array.isArray(pvfx.effects) ? pvfx.effects : Object.keys(pvfx.effects || pvfx || {}));
    for (const e of effects) {
      const id = typeof e === "string" ? e : (e.id || e.key);
      if (id) {
        validVfxKeys.add(String(id));
        if (!String(id).startsWith("pvfx:")) validVfxKeys.add(`pvfx:${id}`);
      }
    }
  }

  // Collect all sprite files to inspect via Python Pillow
  const spriteInspectInput = {};
  for (const h of heroesRes.rows) {
    const sk = String(h.sprite_key || h.id);
    const mRow = manifestMap.get(sk) || manifestMap.get(`hero_${sk}`);
    const cands = resolveSpriteCandidatePaths(sk, mRow);
    const found = cands.find((p) => fs.existsSync(p)) || cands[0] || "";
    spriteInspectInput[`hero:${h.id}`] = { path: found, exists: fs.existsSync(found), key: sk };
  }
  for (const mob of monstersRes.rows) {
    const sk = String(mob.sprite_key || mob.code || mob.id);
    const mRow = manifestMap.get(sk);
    const cands = resolveSpriteCandidatePaths(sk, mRow);
    const found = cands.find((p) => fs.existsSync(p)) || cands[0] || "";
    spriteInspectInput[`mob:${mob.code}`] = { path: found, exists: fs.existsSync(found), key: sk };
  }

  const pyScript = `
import json, sys, os
from PIL import Image

inp = json.loads(sys.stdin.read())
out = {}
for tag, info in inp.items():
    p = info.get("path", "")
    if not p or not os.path.exists(p):
        out[tag] = {"exists": False, "imgW": 0, "imgH": 0, "is4x4": False, "frame0ContentH": 0}
        continue
    try:
        im = Image.open(p).convert("RGBA")
        w, h = im.size
        is4x4 = (w > 0 and h > 0 and w % 4 == 0 and h % 4 == 0)
        fw = w // 4 if is4x4 else w
        fh = h // 4 if is4x4 else h
        crop = im.crop((0, 0, max(1, fw), max(1, fh)))
        px = crop.load()
        cw, ch = crop.size
        min_y = ch
        max_y = -1
        for y in range(ch):
            row_opaque = 0
            for x in range(cw):
                if px[x, y][3] > 24:
                    row_opaque += 1
            if row_opaque >= 4:
                if y < min_y:
                    min_y = y
                if y > max_y:
                    max_y = y
        content_h = (max_y - min_y + 1) if max_y >= min_y else ch
        out[tag] = {"exists": True, "imgW": w, "imgH": h, "is4x4": is4x4, "frame0ContentH": content_h}
    except Exception as e:
        out[tag] = {"exists": False, "imgW": 0, "imgH": 0, "is4x4": False, "frame0ContentH": 0, "err": str(e)}
print(json.dumps(out))
`;

  const pyOutRaw = execFileSync("python", ["-c", pyScript], {
    input: JSON.stringify(spriteInspectInput),
    encoding: "utf8",
    maxBuffer: 20 * 1024 * 1024
  });
  const spriteMetrics = JSON.parse(pyOutRaw);

  // Also check BootScene defaultMonsterKeys / browserquest keys
  const bootSceneText = fs.readFileSync(path.join(ROOT, "public", "js", "scenes", "BootScene.js"), "utf8");

  // ============================================================
  // BUILD FILE 1: docs/AUDITORIA_SKILLS_E_ANIMACOES.md
  // ============================================================
  const pendencias = [];
  const auditRows = [];

  for (const mob of monstersRes.rows) {
    const code = String(mob.code);
    const codeLow = code.toLowerCase();
    const sk = String(mob.sprite_key || code);
    const metric = spriteMetrics[`mob:${code}`] || { exists: false, imgW: 0, imgH: 0, is4x4: false };
    const mRow = manifestMap.get(sk);

    // Map resolution
    const mapSet = monsterToMaps.get(codeLow) ? new Set(monsterToMaps.get(codeLow)) : new Set();
    const sb = safeJsonParse(mob.special_behaviors, {}) || {};
    if (sb.homeMapId) mapSet.add(String(sb.homeMapId));
    if (worldBossMap.has(codeLow)) mapSet.add(String(worldBossMap.get(codeLow).map_id));
    if (wildHuntLinks[codeLow]) mapSet.add(wildHuntLinks[codeLow]);
    const mapLabel = mapSet.size > 0
      ? [...mapSet].map((id) => mapNames.get(id) ? `${mapNames.get(id)} (\`${id}\`)` : `\`${id}\``).join(", ")
      : "Sem spawn em mapa";

    // Tier detection
    const nameStr = String(mob.name || "");
    const descStr = String(sb.description || "");
    const isWorldBoss = worldBossMap.has(codeLow);
    const isMiniBoss = !isWorldBoss && !mob.is_boss && (
      /mini[\s-]?boss/i.test(nameStr) ||
      /mini[\s-]?boss/i.test(descStr) ||
      Boolean(sb.isMiniBoss)
    );
    const tier = isWorldBoss
      ? "World Boss"
      : (mob.is_boss ? "Boss" : (isMiniBoss ? "Mini-Boss" : "Monstro Normal"));

    // Sprite & 4x4 Animation check
    const spriteOk = metric.exists;
    const isBrowserQuest = ["skeleton", "goblin", "ogre", "deathknight"].includes(sk.toLowerCase());
    const animRegisteredInBootOrManifest = Boolean(
      mRow ||
      bootSceneText.includes(`"${sk}"`) ||
      (spriteOk && metric.is4x4)
    );
    const anim4x4Ok = spriteOk && (metric.is4x4 || isBrowserQuest) && animRegisteredInBootOrManifest;

    // Parse skills & passives
    const skillsObj = safeJsonParse(mob.skills, null);
    const skillEntries = [];
    if (skillsObj && typeof skillsObj === "object") {
      const list = Array.isArray(skillsObj) ? skillsObj : Object.entries(skillsObj).map(([k, v]) => ({ _slot: k, ...v }));
      for (const s of list) {
        if (!s || typeof s !== "object") continue;
        skillEntries.push({
          name: s.name || s._slot || "Sem Nome",
          formula: s.formula || "",
          vfx: s.vfx || s.vfx_key || "",
          status: s.status || "none",
          cooldown: s.cooldown || 0,
          range: s.range || 0
        });
      }
    }

    const rules = Array.isArray(sb.rules) ? sb.rules : [];
    const passiveKeys = Object.keys(sb).filter((k) => ![
      "description", "homeMapId", "rules", "dynamicLevelOffset", "isMiniBoss", "questFlags", "title"
    ].includes(k));
    const hasPassiveOrBehavior = rules.length > 0 || passiveKeys.length > 0 || Boolean(sb.description);

    // Alerts
    const alerts = [];
    const isPassiveAnimalOrDecor = ["verdum", "lugubre", "rato", "porco", "galinha", "ovelha", "gato", "vaca", "cachorro", "canoleta"].includes(codeLow);
    if (!spriteOk) alerts.push("sprite faltando");
    if (spriteOk && !metric.is4x4 && !isBrowserQuest) alerts.push(`grade não é 4x4 (${metric.imgW}x${metric.imgH})`);
    if (spriteOk && !anim4x4Ok) alerts.push("animação 4x4 não registrada");

    if (!isPassiveAnimalOrDecor) {
      if (skillEntries.length === 0) {
        alerts.push("0 skills");
      } else {
        for (const skItem of skillEntries) {
          if (!skItem.formula) alerts.push(`skill "${skItem.name}" sem fórmula`);
          if (!skItem.vfx || skItem.vfx === "default" || skItem.vfx === "none") {
            alerts.push(`VFX ausente/default em "${skItem.name}"`);
          }
        }
      }
      if (!hasPassiveOrBehavior && (tier === "Boss" || tier === "Mini-Boss" || tier === "World Boss")) {
        alerts.push("sem passiva");
      }
    }

    const skillsSummaryParts = [];
    for (const s of skillEntries) {
      skillsSummaryParts.push(`${s.name} [VFX: \`${s.vfx || "ausente"}\`]`);
    }
    if (rules.length > 0) {
      skillsSummaryParts.push(`Rules: ${rules.length}`);
    }
    if (passiveKeys.length > 0) {
      skillsSummaryParts.push(`Passivas: ${passiveKeys.join(", ")}`);
    }
    const skillsSummary = skillsSummaryParts.length > 0 ? skillsSummaryParts.join("; ") : "Nenhuma";

    const alertText = alerts.length > 0 ? alerts.join("; ") : "OK";
    if (alerts.length > 0) {
      pendencias.push({
        code,
        name: nameStr,
        tier,
        mapLabel,
        alerts: alertText
      });
    }

    auditRows.push({
      code,
      name: nameStr,
      mapLabel,
      tier,
      spriteStatus: spriteOk ? "OK" : "ERRO",
      animStatus: anim4x4Ok ? "OK" : "ERRO",
      skillCount: skillEntries.length,
      skillsSummary,
      alertText
    });
  }

  let md1 = `# Auditoria de Skills, Passivas, VFX e Animações 4x4 (Todos os Monstros)\n\n`;
  md1 += `- **Total de criaturas auditadas:** ${auditRows.length}\n`;
  md1 += `- **Criaturas com pendências/alertas:** ${pendencias.length}\n\n`;

  md1 += `## ⚠️ PENDÊNCIAS ENCONTRADAS\n\n`;
  if (pendencias.length === 0) {
    md1 += `Nenhuma pendência encontrada.\n\n`;
  } else {
    md1 += `| ID | Nome | Tier | Mapa | Alertas |\n`;
    md1 += `|---|---|---|---|---|\n`;
    for (const p of pendencias) {
      md1 += `| \`${p.code}\` | ${p.name} | ${p.tier} | ${p.mapLabel} | ${p.alerts} |\n`;
    }
    md1 += `\n`;
  }

  md1 += `## Tabela Completa de Auditoria (${auditRows.length} criaturas)\n\n`;
  md1 += `| ID | Nome | Mapa | Tier | Sprite PNG | Animação 4x4 | Qtd. Skills | Lista de Skills / Passivas / VFX | Alertas |\n`;
  md1 += `|---|---|---|---|---|---|---:|---|---|\n`;
  for (const r of auditRows) {
    const cleanSummary = r.skillsSummary.replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
    const cleanAlerts = r.alertText.replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
    md1 += `| \`${r.code}\` | ${r.name} | ${r.mapLabel} | ${r.tier} | ${r.spriteStatus} | ${r.animStatus} | ${r.skillCount} | ${cleanSummary} | ${cleanAlerts} |\n`;
  }

  const out1 = path.join(DOCS_DIR, "AUDITORIA_SKILLS_E_ANIMACOES.md");
  fs.writeFileSync(out1, md1, "utf8");

  // ============================================================
  // BUILD FILE 2: docs/AUDITORIA_ESCALAS_E_PROPORCOES.md
  // ============================================================
  const HERO_CANON_SCALE = {
    zoltan: 0.80,
    shani: 0.91, priscilla: 0.91, ciri: 0.92, triss: 0.93, cerys: 0.93, vivienne: 0.93,
    keira: 0.94, fringilla: 0.95, yennefer: 0.95, filippa: 0.95, syanna: 0.95, saskia: 0.97,
    dandelion: 0.98, iorveth: 0.98, regis: 0.99, vlodimir: 0.99,
    geralt: 1.00, lambert: 1.00, eskel: 1.01, olgierd: 1.02,
    dettlaff: 1.06, hjalmar: 1.07, dijkstra: 1.09, letho: 1.10, morkvarg: 1.12
  };
  const TARGET_GERALT_PX = 60;
  let md2 = `# Auditoria de Escalas, Dimensões e Proporções Atuais\n\n`;
  md2 += `> Referência base no \`GameScene.js\`: \`TARGET_GERALT_PX = 60\` (Geralt = **100%**).  \n`;
  md2 += `> Nota técnica: Heróis usam \`getNormalizedHumanScale\` com \`HERO_CANON_SCALE\`. Monstros usam \`applyMonsterScale\` com \`canon_scale_pct\` (teto absoluto \`168px\` = \`280%\` do Geralt).\n\n`;

  md2 += `## 1. Todos os Heróis Jogáveis (${heroesRes.rows.length} heróis)\n\n`;
  md2 += `| ID | Nome | Raça / Porte | Resolução do Frame (px) | \`scale\` Atual | Tamanho Renderizado Final (LxA px) | Hitbox Atual |\n`;
  md2 += `|---|---|---|---:|---:|---:|---|\n`;

  for (const h of heroesRes.rows) {
    const id = String(h.id);
    const sk = String(h.sprite_key || id);
    const metric = spriteMetrics[`hero:${id}`] || { exists: false, imgW: 0, imgH: 0, frame0ContentH: 0 };
    const mRow = manifestMap.get(sk) || manifestMap.get(`hero_${sk}`);
    const fw = metric.imgW > 0 ? Math.floor(metric.imgW / 4) : Number(mRow?.frame_width || 256);
    const fh = metric.imgH > 0 ? Math.floor(metric.imgH / 4) : Number(mRow?.frame_height || 256);
    const contentH = metric.frame0ContentH >= 12 ? metric.frame0ContentH : (Number(mRow?.frame_height || fh || 205));
    const targetPx = Math.round(TARGET_GERALT_PX * (HERO_CANON_SCALE[id.toLowerCase()] ?? 1.0));
    const scale = Number((targetPx / Math.max(1, contentH)).toFixed(4));
    const renderW = Math.round(fw * scale);
    const renderH = Math.round(fh * scale);
    const hitbox = `Tile 32x32 (colisão) / Sprite ${renderW}x${renderH}px (clique)`;
    md2 += `| \`${id}\` | ${h.name} | ${getHeroRacePorte(id)} | ${fw}x${fh} | ${scale} | ${renderW}x${renderH} | ${hitbox} |\n`;
  }
  md2 += `\n`;

  // Group creatures by Tier: World Boss, Boss, Mini-Boss, Monstro Normal
  const groups = {
    "Monstro Normal": [],
    "Mini-Boss": [],
    "Boss": [],
    "World Boss": []
  };

  for (const mob of monstersRes.rows) {
    const code = String(mob.code);
    const codeLow = code.toLowerCase();
    const sk = String(mob.sprite_key || code);
    const metric = spriteMetrics[`mob:${code}`] || { exists: false, imgW: 0, imgH: 0 };
    const mRow = manifestMap.get(sk);
    const sb = safeJsonParse(mob.special_behaviors, {}) || {};

    const fw = metric.imgW > 0
      ? Math.floor(metric.imgW / 4)
      : Number(mRow?.frame_width || mob.frame_w || 256);
    const fh = metric.imgH > 0
      ? Math.floor(metric.imgH / 4)
      : Number(mRow?.frame_height || mob.frame_h || 256);

    const nameStr = String(mob.name || "");
    const descStr = String(sb.description || "");
    const dbTier = String(mob.tier || "").toLowerCase();
    const isWorldBoss = dbTier === "world_boss" || worldBossMap.has(codeLow);
    const isMiniBoss = !isWorldBoss && (dbTier === "miniboss" || (!mob.is_boss && (
      /mini[\s-]?boss/i.test(nameStr) ||
      /mini[\s-]?boss/i.test(descStr) ||
      Boolean(sb.isMiniBoss)
    )));
    const tier = isWorldBoss
      ? "World Boss"
      : (isMiniBoss ? "Mini-Boss" : (mob.is_boss ? "Boss" : "Monstro Normal"));

    // Exact GameScene.js applyMonsterScale logic
    const canonPct = Number(mob.canon_scale_pct || 0) || (isWorldBoss ? 235 : (tier === "Boss" ? 170 : (isMiniBoss ? 138 : 112)));
    const maxPx = TARGET_GERALT_PX * 2.8;
    const targetPx = Math.min(maxPx, TARGET_GERALT_PX * (canonPct / 100));
    let runtimeScale = targetPx / Math.max(1, fh);
    if (fh * runtimeScale > maxPx) runtimeScale = maxPx / Math.max(1, fh);
    runtimeScale = Number(runtimeScale.toFixed(4));

    const renderW = Math.round(fw * runtimeScale);
    const renderH = Math.round(fh * runtimeScale);
    const pctGeralt = Math.round((renderH / TARGET_GERALT_PX) * 100);

    const mapSet = monsterToMaps.get(codeLow) ? new Set(monsterToMaps.get(codeLow)) : new Set();
    if (sb.homeMapId) mapSet.add(String(sb.homeMapId));
    if (worldBossMap.has(codeLow)) mapSet.add(String(worldBossMap.get(codeLow).map_id));
    if (wildHuntLinks[codeLow]) mapSet.add(wildHuntLinks[codeLow]);
    const firstMap = mapSet.size > 0 ? [...mapSet][0] : "";
    const chapter = classifyChapter(firstMap);
    const mapText = mapSet.size > 0
      ? `${chapter} — ${[...mapSet].map((id) => mapNames.get(id) || id).join(", ")}`
      : "Sem Mapa";

    groups[tier].push({
      code,
      name: nameStr,
      mapText,
      tier,
      frameRes: `${fw}x${fh}`,
      runtimeScale,
      dbScale: Number(mob.scale || 0),
      renderSize: `${renderW}x${renderH}`,
      pctGeralt
    });
  }

  md2 += `## 2. Todas as Criaturas por Tier (${monstersRes.rows.length} criaturas)\n\n`;
  for (const tierName of ["Monstro Normal", "Mini-Boss", "Boss", "World Boss"]) {
    const list = groups[tierName];
    md2 += `### ${tierName} (${list.length})\n\n`;
    md2 += `| ID | Nome | Capítulo / Mapa | Tier | Resolução Frame (px) | \`scale\` Atual (Runtime / DB) | Tamanho Renderizado Final (LxA px) | % vs Geralt (60px = 100%) |\n`;
    md2 += `|---|---|---|---|---:|---:|---:|---:|\n`;
    for (const c of list) {
      md2 += `| \`${c.code}\` | ${c.name} | ${c.mapText} | ${c.tier} | ${c.frameRes} | ${c.runtimeScale} (DB: ${c.dbScale}) | ${c.renderSize} | ${c.pctGeralt}% |\n`;
    }
    md2 += `\n`;
  }

  const out2 = path.join(DOCS_DIR, "AUDITORIA_ESCALAS_E_PROPORCOES.md");
  fs.writeFileSync(out2, md2, "utf8");

  // Validate zero undefined / NaN
  const checkClean = (label, text) => {
    const hasUndef = /\bundefined\b/.test(text);
    const hasNaN = /\bNaN\b/.test(text);
    console.log(`[Check] ${label}: bytes=${Buffer.byteLength(text, "utf8")}, lines=${text.split("\n").length}, hasUndefined=${hasUndef}, hasNaN=${hasNaN}`);
    if (hasUndef || hasNaN) {
      throw new Error(`Encontrado undefined/NaN em ${label}`);
    }
  };
  checkClean("docs/AUDITORIA_SKILLS_E_ANIMACOES.md", md1);
  checkClean("docs/AUDITORIA_ESCALAS_E_PROPORCOES.md", md2);
}

main().catch((err) => {
  console.error("[Auditoria] Erro:", err);
  process.exit(1);
});
