import { db } from "../db/client.js";
import { gameData } from "../game/GameData.js";
import { MonsterPayloadSchema, NpcPayloadSchema, ItemPayloadSchema } from "../security/schemas.js";

const draftsStore = new Map();
const undoStore = new Map();

export const SUPPORTED_EVENT_ACTION_TYPES = [
  "show_message",
  "give_gold",
  "heal",
  "set_switch",
  "teleport",
  "give_item",
  "set_variable"
];

export function getGeminiConfig() {
  const dbKey = gameData.getSetting ? gameData.getSetting("gemini_api_key", "") : "";
  const dbModel = gameData.getSetting ? gameData.getSetting("gemini_model", "") : "";
  const apiKey = String(process.env.GEMINI_API_KEY || dbKey || "").trim();
  const model = String(process.env.GEMINI_MODEL || dbModel || "gemini-flash-latest").trim();
  const maskedKey = apiKey.length > 8 ? `${apiKey.slice(0, 5)}...${apiKey.slice(-4)}` : (apiKey ? "***" : "");
  return { apiKey, model, hasApiKey: Boolean(apiKey), maskedKey };
}

export function isAiEnabled() {
  const { hasApiKey } = getGeminiConfig();
  return hasApiKey || String(process.env.AI_ENABLED || "false").toLowerCase() === "true";
}

export function getAiAssistantStatus() {
  const { hasApiKey, maskedKey, model } = getGeminiConfig();
  return {
    aiEnabled: isAiEnabled(),
    hasApiKey,
    maskedKey,
    model,
    supportedTargets: ["monster", "npc", "item", "status_effect", "event", "hero_skill", "monster_behavior"]
  };
}

/**
 * Monta contexto vivo direto do banco (mapas, itens ativos, monstros, NPCs, estados e ações de evento com handler).
 */
export async function buildLiveDbContext() {
  const [mapsRes, itemsRes, monsRes, npcsRes, statesRes] = await Promise.all([
    db.execute("SELECT id, name FROM maps ORDER BY id ASC LIMIT 30").catch(() => ({ rows: [] })),
    db.execute("SELECT id, code, name, type FROM items WHERE COALESCE(status,'active') != 'unimplemented' ORDER BY id ASC LIMIT 80").catch(() => ({ rows: [] })),
    db.execute("SELECT id, code, name FROM monsters ORDER BY id ASC LIMIT 40").catch(() => ({ rows: [] })),
    db.execute("SELECT id, name FROM npcs ORDER BY id ASC LIMIT 40").catch(() => ({ rows: [] })),
    db.execute("SELECT id, name, type, duration_ms FROM status_effects ORDER BY id ASC LIMIT 40").catch(() => ({ rows: [] }))
  ]);

  return {
    eventActionTypes: SUPPORTED_EVENT_ACTION_TYPES,
    maps: mapsRes.rows.map(r => ({ id: r.id, name: r.name })),
    items: itemsRes.rows.map(r => ({ id: r.id, code: r.code, name: r.name, type: r.type })),
    monsters: monsRes.rows.map(r => ({ id: r.id, code: r.code, name: r.name })),
    npcs: npcsRes.rows.map(r => ({ id: r.id, name: r.name })),
    statusEffects: statesRes.rows.map(r => ({ id: r.id, name: r.name, type: r.type, duration_ms: r.duration_ms }))
  };
}

function slugify(text, fallback) {
  const s = String(text || "")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 32);
  return s || fallback;
}

function buildDeterministicDraft(targetType, prompt, liveCtx) {
  const cleanPrompt = String(prompt || "").trim().slice(0, 500);
  const slug = slugify(cleanPrompt.split(/\s+/).slice(0, 3).join("_"), `${targetType}_${Date.now()}`);
  const id = `ai_${targetType}_${slug}`;

  if (targetType === "monster") {
    return {
      id, code: slug, name: cleanPrompt.slice(0, 50) || "Monstro Rascunho IA",
      type: "necrophage", level: 5, max_hp: 320, attack_power: 28, defense: 12,
      magic_attack: 15, magic_defense: 10, move_speed: 95, aggro_radius: 180,
      attack_range: 48, attack_cooldown_ms: 1400, exp_reward: 65,
      sprite_key: "afogador", behavior: "aggressive", scale: 0.28, respawn_sec: 30
    };
  }
  if (targetType === "npc") {
    return {
      id, name: cleanPrompt.slice(0, 50) || "NPC Rascunho IA", title: "Viajante do Continente",
      sprite: "vesemir", scale: 0.24, facing: "down", interaction_radius: 60,
      is_active: 1, has_collision: 1, role_type: "dialogue", behavior: "static",
      dialogue_data: { pages: [{ id: "p1", speaker: cleanPrompt.slice(0, 30) || "NPC", text: `Saudações, bruxo. (${cleanPrompt.slice(0, 120)})`, options: [{ text: "Adeus.", action: "close" }] }] },
      shop_items: []
    };
  }
  if (targetType === "item") {
    return {
      id, code: slug, name: cleanPrompt.slice(0, 50) || "Item Rascunho IA",
      type: "consumable", rarity: "rare", price: 150,
      description: cleanPrompt.slice(0, 200) || "Criado via Assistente de IA.",
      icon_url: "/assets/icons/slot_mochila.png", use_effect: { healHp: 80 }
    };
  }
  if (targetType === "status_effect") {
    return {
      id, name: cleanPrompt.slice(0, 50) || "Estado Rascunho IA",
      type: "buff", icon: "✨", duration_ms: 6000, tick_ms: 1000,
      dot_damage: 0, hot_heal: 15, defense_flat: 10, defense_mult: 1.0,
      attack_mult: 1.1, speed_mult: 1.0, shield_reflect: 0,
      blocks_action: 0, stackable: 0, description: cleanPrompt.slice(0, 200)
    };
  }

  // Event draft aware of live map & potion IDs
  const defaultMapId = liveCtx?.maps?.[0]?.id || "pomarbranco";
  const potionItem = (liveCtx?.items || []).find(i => /pot|pocao|swallow/i.test(i.id) || /po[çc][ãa]o/i.test(i.name));
  return {
    id,
    mapId: defaultMapId,
    x: 16,
    y: 16,
    name: cleanPrompt.slice(0, 50) || "Evento Rascunho IA",
    trigger: "PLAYER_INTERACT_E",
    conditions: [],
    thenActions: [
      ...(potionItem ? [{ type: "give_item", itemId: potionItem.id, qty: 1 }] : []),
      { type: "show_message", text: cleanPrompt.slice(0, 180) || "Evento acionado!" }
    ],
    elseActions: []
  };
}

export async function callGeminiJson(systemInstruction, userPrompt, overrideConfig = {}) {
  const cfg = getGeminiConfig();
  const apiKey = String(overrideConfig.apiKey || cfg.apiKey || "").trim();
  const model = String(overrideConfig.model || cfg.model || "gemini-flash-latest").trim();
  if (!apiKey) return null;
  if (!/^[a-z0-9.-]+$/i.test(model)) {
    throw new Error("Modelo Gemini inválido.");
  }
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);

  let res;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-goog-api-key": apiKey
      },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: `${systemInstruction}\n\nPedido do admin: ${userPrompt}` }] }],
        generationConfig: { responseMimeType: "application/json", temperature: 0.25 }
      }),
      signal: controller.signal
    });
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) {
    throw new Error(`Gemini HTTP ${res.status}`);
  }
  const body = await res.json();
  const rawText = body?.candidates?.[0]?.content?.parts?.[0]?.text || "";
  const cleaned = rawText.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
  return JSON.parse(cleaned);
}

export async function generateSkillEffectWithGemini({ mode, prompt, context = {} } = {}) {
  const { hasApiKey, model } = getGeminiConfig();
  if (!hasApiKey) {
    return { ok: false, status: 400, error: "Gemini API Key não configurada no /admin." };
  }
  const cleanPrompt = String(prompt || "").trim();
  if (cleanPrompt.length < 4) {
    return { ok: false, status: 400, error: "Descreva o efeito desejado (mínimo 4 caracteres)." };
  }

  const systemInstruction = mode === "monster_behavior"
    ? [
        "Você é o Assistente de IA do motor de combate de The Witcher MMO 2D.",
        "Gere APENAS um objeto JSON válido para o campo `special_behaviors` de um monstro/boss.",
        "Campos suportados: immunities (array de 'physical','magic','fire','poison','stun'), fleeBelowHpPercent (number 0-90), enrageBelowHpPercent (number 0-90), enrageAtkMult (number 1.1-2.5), reflectDamagePercent (number 0-50), healOnHitPercent (number 0-50), periodicAoEDamage (number), periodicCooldownMs (number), summonCode (string), description (string).",
        `Contexto do monstro: ${JSON.stringify(context)}`
      ].join("\n")
    : [
        "Você é o Assistente de IA do motor de habilidades de heróis de The Witcher MMO 2D.",
        "Gere APENAS um objeto JSON válido com os campos exatos da habilidade:",
        "{ effect_type, target_mode, formula, damage_multiplier, energy_cost, cooldown_ms, range, duration_ms, animation_id, description }",
        "Valores permitidos:",
        "- effect_type: 'damage' | 'magic_damage' | 'dot' | 'aoe' | 'projectile' | 'heal' | 'buff' | 'shield' | 'dash' | 'stun'",
        "- target_mode: 'single_enemy' | 'aoe_enemies' | 'line' | 'self' | 'ally'",
        "- formula: use variáveis 'a.atk', 'a.mat', 'b.def', 'b.mdef' (ex: 'a.atk * 1.6 - b.def * 0.25' ou 'a.mat * 1.8 - b.mdef * 0.2')",
        "- animation_id: 'anim_slash' | 'anim_fire' | 'anim_ice' | 'anim_lightning' | 'anim_heal' | 'anim_shield' | 'anim_shadow'",
        `Contexto da habilidade: ${JSON.stringify(context)}`
      ].join("\n");

  try {
    const data = await callGeminiJson(systemInstruction, cleanPrompt);
    return { ok: true, data, model };
  } catch (err) {
    console.error("[AiAssistant] Erro em generateSkillEffectWithGemini:", err.message);
    return { ok: false, status: 502, error: "Falha ao consultar Gemini." };
  }
}

async function callGeminiForDraft(targetType, prompt, liveCtx) {
  const systemInstruction = [
    "Você é o Assistente de IA do painel /admin de The Witcher MMO 2D.",
    "Responda EXCLUSIVAMENTE com um objeto JSON válido (sem markdown, sem comentários).",
    `Tipo solicitado: ${targetType}.`,
    "Use SOMENTE IDs existentes no banco ao vivo abaixo:",
    JSON.stringify(liveCtx),
    targetType === "event"
      ? `Para eventos, retorne: { id, mapId, x, y, name, trigger: "PLAYER_INTERACT_E", conditions: [], thenActions: [...], elseActions: [] }. Use apenas action.type em ${JSON.stringify(SUPPORTED_EVENT_ACTION_TYPES)}.`
      : ""
  ].join("\n");

  return callGeminiJson(systemInstruction, prompt);
}

function validateDraftPayload(targetType, payload) {
  if (targetType === "monster") {
    const res = MonsterPayloadSchema.safeParse(payload);
    return res.success ? { ok: true } : { ok: false, errors: res.error.issues.map(i => `${i.path.join(".")}: ${i.message}`) };
  }
  if (targetType === "npc") {
    const res = NpcPayloadSchema.safeParse(payload);
    return res.success ? { ok: true } : { ok: false, errors: res.error.issues.map(i => `${i.path.join(".")}: ${i.message}`) };
  }
  if (targetType === "item") {
    const res = ItemPayloadSchema.safeParse(payload);
    return res.success ? { ok: true } : { ok: false, errors: res.error.issues.map(i => `${i.path.join(".")}: ${i.message}`) };
  }
  if (targetType === "event") {
    if (!payload || !payload.id || !payload.name) return { ok: false, errors: ["id e name são obrigatórios"] };
    const actions = [...(payload.thenActions || []), ...(payload.elseActions || [])];
    for (const act of actions) {
      if (!SUPPORTED_EVENT_ACTION_TYPES.includes(act.type)) {
        return { ok: false, errors: [`Ação de evento sem handler no servidor: ${act.type}`] };
      }
    }
    return { ok: true };
  }
  if (!payload || !payload.id || !payload.name) {
    return { ok: false, errors: ["id e name são obrigatórios"] };
  }
  return { ok: true };
}

const AI_STORE_TTL_MS = 30 * 60 * 1000;
function purgeExpiredAiEntries() {
  const now = Date.now();
  for (const [k, v] of draftsStore.entries()) {
    if (!v?.expiresAt || now >= v.expiresAt) draftsStore.delete(k);
  }
  for (const [k, v] of undoStore.entries()) {
    if (!v?.expiresAt || now >= v.expiresAt) undoStore.delete(k);
  }
}

export async function generateAiDraft({ targetType, prompt, adminUserId = "admin_key" }) {
  purgeExpiredAiEntries();
  if (!isAiEnabled()) {
    return {
      ok: false,
      status: 503,
      aiEnabled: false,
      error: "Assistente de IA desativado (AI_ENABLED=false). Defina AI_ENABLED=true no ambiente para gerar rascunhos."
    };
  }
  const type = String(targetType || "").trim().toLowerCase();
  if (!["monster", "npc", "item", "status_effect", "event"].includes(type)) {
    return { ok: false, status: 400, error: `Tipo de alvo inválido: ${type}` };
  }
  const cleanPrompt = String(prompt || "").trim();
  if (cleanPrompt.length < 3) {
    return { ok: false, status: 400, error: "Prompt muito curto (mínimo 3 caracteres)." };
  }

  const liveCtx = await buildLiveDbContext();
  let payload = null;
  let source = "local_structured_draft";

  const { hasApiKey } = getGeminiConfig();
  if (hasApiKey) {
    try {
      payload = await callGeminiForDraft(type, cleanPrompt, liveCtx);
      source = "gemini_api";
    } catch (err) {
      console.error("[AiAssistant] Erro em callGeminiForDraft:", err.message);
      return { ok: false, status: 502, error: "Falha ao consultar Gemini." };
    }
  } else {
    payload = buildDeterministicDraft(type, cleanPrompt, liveCtx);
  }

  if (payload && typeof payload === "object") {
    const rawId = String(payload.id || `ai_${type}_${Date.now()}`).trim().toLowerCase().replace(/[^a-z0-9_]/g, "_");
    payload.id = rawId.startsWith("ai_") ? rawId : `ai_${rawId}`;
    if (type === "item" && payload.use_effect && !Array.isArray(payload.use_effect)) {
      payload.use_effect = [];
    }
  }

  const existingIds = new Set([
    ...liveCtx.monsters.map((m) => m.id),
    ...liveCtx.npcs.map((n) => n.id),
    ...liveCtx.items.map((i) => i.id),
    ...liveCtx.statusEffects.map((s) => s.id)
  ]);
  if (payload?.id && existingIds.has(payload.id)) {
    return { ok: false, status: 409, error: `ID gerado ('${payload.id}') colide com entidade existente.` };
  }

  const validation = validateDraftPayload(type, payload);
  if (!validation.ok) {
    return { ok: false, status: 400, error: "Rascunho rejeitado pela validação de schema.", details: validation.errors };
  }

  const draftId = `draft_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  const draft = {
    draftId,
    adminUserId: String(adminUserId),
    expiresAt: Date.now() + AI_STORE_TTL_MS,
    targetType: type,
    prompt: cleanPrompt,
    source,
    payload,
    validation,
    contextSummary: {
      maps: liveCtx.maps.length,
      items: liveCtx.items.length,
      monsters: liveCtx.monsters.length,
      npcs: liveCtx.npcs.length,
      statusEffects: liveCtx.statusEffects.length
    },
    createdAt: new Date().toISOString()
  };
  draftsStore.set(draftId, draft);
  if (draftsStore.size > 100) {
    const firstKey = draftsStore.keys().next().value;
    draftsStore.delete(firstKey);
  }
  return { ok: true, draft };
}

export async function applyAiDraft({ draftId, adminUserId = "admin_key", ip = "127.0.0.1", gameEngine = null }) {
  purgeExpiredAiEntries();
  const draft = draftsStore.get(String(draftId || ""));
  if (!draft || Date.now() >= Number(draft.expiresAt || 0)) {
    return { ok: false, status: 404, error: "Rascunho não encontrado ou expirado." };
  }
  if (draft.adminUserId && draft.adminUserId !== String(adminUserId)) {
    return { ok: false, status: 403, error: "Este rascunho pertence a outro administrador." };
  }

  const validation = validateDraftPayload(draft.targetType, draft.payload);
  if (!validation.ok) {
    return { ok: false, status: 400, error: "Validação falhou antes de aplicar.", details: validation.errors };
  }

  const p = draft.payload;
  let table = null;
  let prevRow = null;

  if (draft.targetType === "event") {
    table = "maps";
    const targetMapId = String(p.mapId || "pomarbranco");
    const mRes = await db.execute({ sql: "SELECT id, published_data, draft_data FROM maps WHERE id = ? LIMIT 1", args: [targetMapId] });
    if (mRes.rows.length === 0) return { ok: false, status: 404, error: `Mapa '${targetMapId}' não encontrado.` };
    prevRow = mRes.rows[0];
    const pubData = JSON.parse(prevRow.published_data || "{}");
    const draftData = JSON.parse(prevRow.draft_data || prevRow.published_data || "{}");
    if (!Array.isArray(pubData.events)) pubData.events = [];
    if (!Array.isArray(draftData.events)) draftData.events = [];

    const evObj = {
      id: p.id,
      name: p.name,
      x: Number(p.x ?? 16),
      y: Number(p.y ?? 16),
      trigger: p.trigger || "PLAYER_INTERACT_E",
      conditions: p.conditions || [],
      thenActions: p.thenActions || [],
      elseActions: p.elseActions || []
    };
    pubData.events = [...pubData.events.filter(e => e.id !== evObj.id), evObj];
    draftData.events = [...draftData.events.filter(e => e.id !== evObj.id), evObj];

    await db.execute({
      sql: "UPDATE maps SET published_data = ?, draft_data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
      args: [JSON.stringify(pubData), JSON.stringify(draftData), targetMapId]
    });
    if (gameEngine?.mapManager) {
      await gameEngine.mapManager.syncWorldDataFromDB("maps", targetMapId);
    }

    const undoId = `undo_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    undoStore.set(undoId, { undoId, adminUserId: String(adminUserId), expiresAt: Date.now() + AI_STORE_TTL_MS, table: "maps", id: targetMapId, targetType: "event", prevRow, createdAt: new Date().toISOString() });
    await db.execute({
      sql: `INSERT INTO admin_audit_log (id, admin_user_id, action, target, details, ip)
            VALUES (?, ?, 'AI_APPLY:event', ?, ?, ?)`,
      args: [`aud_ai_${Date.now()}_${Math.floor(Math.random() * 10000)}`, String(adminUserId), `${targetMapId}:${evObj.id}`, JSON.stringify({ draftId, undoId }).slice(0, 1000), ip]
    }).catch(() => {});

    return { ok: true, undoId, id: evObj.id, mapId: targetMapId, table: "maps", event: evObj, message: `Evento '${evObj.name}' aplicado no mapa '${targetMapId}'.` };
  }

  if (draft.targetType === "status_effect") {
    table = "status_effects";
    const prev = await db.execute({ sql: "SELECT * FROM status_effects WHERE id = ?", args: [p.id] });
    prevRow = prev.rows[0] || null;
    await db.execute({
      sql: `INSERT INTO status_effects
            (id, name, type, icon, duration_ms, tick_ms, dot_damage, hot_heal, defense_flat, defense_mult, attack_mult, speed_mult, shield_reflect, blocks_action, stackable, description)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET name=excluded.name, type=excluded.type, duration_ms=excluded.duration_ms, description=excluded.description`,
      args: [p.id, p.name, p.type, p.icon, p.duration_ms, p.tick_ms, p.dot_damage, p.hot_heal, p.defense_flat, p.defense_mult, p.attack_mult, p.speed_mult, p.shield_reflect, p.blocks_action ? 1 : 0, p.stackable ? 1 : 0, p.description]
    });
  } else if (draft.targetType === "monster") {
    table = "monsters";
    const prev = await db.execute({ sql: "SELECT * FROM monsters WHERE id = ?", args: [p.id] });
    prevRow = prev.rows[0] || null;
    await db.execute({
      sql: `INSERT INTO monsters (id, code, name, type, level, max_hp, attack_power, defense, magic_attack, magic_defense, move_speed, aggro_radius, attack_range, attack_cooldown_ms, exp_reward, sprite_key, behavior, scale)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET name=excluded.name, max_hp=excluded.max_hp, attack_power=excluded.attack_power`,
      args: [p.id, p.code, p.name, p.type, p.level ?? 1, p.max_hp, p.attack_power, p.defense, p.magic_attack ?? 0, p.magic_defense ?? 0, p.move_speed, p.aggro_radius, p.attack_range ?? 35, p.attack_cooldown_ms ?? 1400, p.exp_reward, p.sprite_key, p.behavior, Math.max(0.2, Math.min(5, Number(p.scale ?? 1.0)))]
    });
  } else if (draft.targetType === "npc") {
    table = "npcs";
    const prev = await db.execute({ sql: "SELECT * FROM npcs WHERE id = ?", args: [p.id] });
    prevRow = prev.rows[0] || null;
    await db.execute({
      sql: `INSERT INTO npcs (id, name, title, sprite, scale, facing, interaction_radius, is_active, has_collision, role_type, behavior, dialogue_data, shop_items)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET name=excluded.name, title=excluded.title, dialogue_data=excluded.dialogue_data`,
      args: [p.id, p.name, p.title, p.sprite, p.scale, p.facing, p.interaction_radius, p.is_active, p.has_collision, p.role_type, p.behavior, JSON.stringify(p.dialogue_data || {}), JSON.stringify(p.shop_items || [])]
    });
  } else if (draft.targetType === "item") {
    table = "items";
    const prev = await db.execute({ sql: "SELECT * FROM items WHERE id = ?", args: [p.id] });
    prevRow = prev.rows[0] || null;
    const itemVal = Number(p.value ?? p.price ?? 10);
    const useEffVal = Array.isArray(p.use_effect) ? JSON.stringify(p.use_effect) : "[]";
    await db.execute({
      sql: `INSERT INTO items (id, code, name, type, rarity, value, description, icon_url, use_effect)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET name=excluded.name, description=excluded.description, value=excluded.value`,
      args: [p.id, p.code, p.name, p.type, p.rarity, itemVal, p.description, p.icon_url || null, useEffVal]
    });
  }

  await gameData.loadAll();

  const undoId = `undo_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  undoStore.set(undoId, { undoId, adminUserId: String(adminUserId), expiresAt: Date.now() + AI_STORE_TTL_MS, table, id: p.id, targetType: draft.targetType, prevRow, createdAt: new Date().toISOString() });

  await db.execute({
    sql: `INSERT INTO admin_audit_log (id, admin_user_id, action, target, details, ip)
          VALUES (?, ?, ?, ?, ?, ?)`,
    args: [`aud_ai_${Date.now()}_${Math.floor(Math.random() * 10000)}`, String(adminUserId), `AI_APPLY:${draft.targetType}`, p.id, JSON.stringify({ draftId, undoId }).slice(0, 1000), ip]
  }).catch(() => {});

  return { ok: true, undoId, id: p.id, table, message: `Rascunho '${p.name}' aplicado em ${table}. Você pode desfazer a qualquer momento.` };
}

export async function undoAiApply({ undoId, adminUserId = "admin_key", ip = "127.0.0.1", gameEngine = null }) {
  purgeExpiredAiEntries();
  const entry = undoStore.get(String(undoId || ""));
  if (!entry || Date.now() >= Number(entry.expiresAt || 0)) {
    return { ok: false, status: 404, error: "Registro de Desfazer não encontrado ou expirado." };
  }
  if (entry.adminUserId && entry.adminUserId !== String(adminUserId)) {
    return { ok: false, status: 403, error: "Este registro pertence a outro administrador." };
  }

  const ALLOWED_TABLES = new Set(["status_effects", "monsters", "npcs", "items", "maps"]);
  if (!ALLOWED_TABLES.has(entry.table)) {
    return { ok: false, status: 400, error: "Tabela de desfazer inválida." };
  }

  if (entry.table === "maps" && entry.prevRow) {
    await db.execute({
      sql: "UPDATE maps SET published_data = ?, draft_data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
      args: [entry.prevRow.published_data, entry.prevRow.draft_data, entry.id]
    });
    if (gameEngine?.mapManager) {
      await gameEngine.mapManager.syncWorldDataFromDB("maps", entry.id);
    }
  } else if (!entry.prevRow) {
    await db.execute({ sql: `DELETE FROM ${entry.table} WHERE id = ?`, args: [entry.id] });
  } else {
    const cols = Object.keys(entry.prevRow);
    const placeholders = cols.map(() => "?").join(", ");
    await db.execute({
      sql: `INSERT OR REPLACE INTO ${entry.table} (${cols.join(", ")}) VALUES (${placeholders})`,
      args: cols.map((c) => entry.prevRow[c])
    });
  }

  undoStore.delete(undoId);
  await gameData.loadAll();

  await db.execute({
    sql: `INSERT INTO admin_audit_log (id, admin_user_id, action, target, details, ip)
          VALUES (?, ?, ?, ?, ?, ?)`,
    args: [`aud_aiu_${Date.now()}_${Math.floor(Math.random() * 10000)}`, String(adminUserId), `AI_UNDO:${entry.targetType}`, entry.id, JSON.stringify({ undoId, restored: Boolean(entry.prevRow) }), ip]
  }).catch(() => {});

  return { ok: true, id: entry.id, table: entry.table, message: `Alteração em ${entry.table} ('${entry.id}') desfeita com sucesso!` };
}
