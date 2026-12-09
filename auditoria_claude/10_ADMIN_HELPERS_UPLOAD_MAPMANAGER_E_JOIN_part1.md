# 10 - Admin, Helpers, UploadValidator, MapManager, DB e join_game

// FILE: src/routes/adminRoutes.js (L1-L42)
```js
import express from "express";
import {
 rootDir,
 runHeavyTask,
 execFileAsync,
 createAdminAuthMiddleware,
 createAdminValidationAndAuditMiddleware,
 ensureSwitchesAndVariables,
 ensureNpcTable
} from "./admin/helpers.js";
import { registerMapsRoutes } from "./admin/mapsRouter.js";
import { registerEntitiesRoutes } from "./admin/entitiesRouter.js";
import { registerCatalogRoutes } from "./admin/catalogRouter.js";
import { registerMediaRoutes } from "./admin/mediaRouter.js";
import { registerSystemRoutes } from "./admin/systemRouter.js";
import { registerGmRoutes } from "./admin/gmRouter.js";
import { registerAiAssistantRoutes } from "./admin/aiRouter.js";
export function createAdminRouter(gameEngine) {
 const router = express.Router();
 const ADMIN_KEY = process.env.ADMIN_KEY || "bruxo123";
 const checkAdminAuth = createAdminAuthMiddleware(ADMIN_KEY);
 router.use(checkAdminAuth);
 router.use(createAdminValidationAndAuditMiddleware());
 ensureSwitchesAndVariables();
 ensureNpcTable();
 const ctx = { gameEngine, checkAdminAuth, runHeavyTask, execFileAsync, rootDir };
 registerMediaRoutes(router, ctx);
 registerSystemRoutes(router, ctx);
 registerEntitiesRoutes(router, ctx);
 registerMapsRoutes(router, ctx);
 registerCatalogRoutes(router, ctx);
 registerGmRoutes(router, ctx);
 registerAiAssistantRoutes(router, ctx);
 return router;
}
```

// FILE: src/routes/admin/helpers.js (L1-L365)
```js
import crypto from "crypto";
import path from "path";
import { execFile } from "child_process";
import { fileURLToPath } from "url";
import { db } from "../../db/client.js";
import { AuthManager } from "../../network/auth.js";
import {
 SafeIdParamSchema,
 MonsterPayloadSchema,
 NpcPayloadSchema,
 ItemPayloadSchema,
 SkillPayloadSchema,
 LootTablePayloadSchema,
 WorldBossPayloadSchema,
 HeroPayloadSchema,
 AnimationPayloadSchema,
 QuestPayloadSchema,
 BestiaryPayloadSchema,
 PatchNotePayloadSchema,
 SwitchPayloadSchema,
 VariablePayloadSchema,
 MapCreatePayloadSchema,
 MapBgmPayloadSchema,
 ResetPasswordAdminSchema,
 TilesetFlagsPayloadSchema,
 AiPresetApplySchema,
 AnimationCloneSchema,
 GmActionPayloadSchema,
 AiDraftPayloadSchema,
 AiApplyPayloadSchema,
 AiUndoPayloadSchema,
 StatusEffectPayloadSchema,
 GameEventPayloadSchema,
 HeroSkillsBatchSchema,
 MapUpdatePayloadSchema,
 GameSettingPayloadSchema,
 MapUploadHdSchema,
 MapPatchImageSchema
} from "../../security/schemas.js";
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const rootDir = path.resolve(__dirname, "../../..");
let heavyTaskChain = Promise.resolve();
export function runHeavyTask(fn) {
 const next = heavyTaskChain.catch(() => {}).then(() => fn());
 heavyTaskChain = next.catch(() => {});
 return next;
}
export function execFileAsync(cmd, args, options = {}) {
 return new Promise((resolve, reject) => {
 execFile(cmd, args, { maxBuffer: 10 * 1024 * 1024, timeout: 30000, ...options }, (err, stdout, stderr) => {
 if (err) return reject(new Error(stderr || err.message));
 resolve({ stdout, stderr });
 });
 });
}
export function createAdminAuthMiddleware(ADMIN_KEY) {
 return async function checkAdminAuth(req, res, next) {
 const key = req.headers["x-admin-key"] || req.query.key;
 if (key === ADMIN_KEY) {
 return next();
 }
 const authHeader = req.headers["authorization"];
 if (authHeader && authHeader.startsWith("Bearer ")) {
 const token = authHeader.slice(7);
 const user = await AuthManager.verifySession(token);
 if (user && user.isAdmin) {
 req.adminUser = user;
 return next();
 }
 }
 return res.status(401).json({ ok: false, error: "Acesso negado: Chave Administrativa ou sessão de Admin inválida." });
 };
}
export function createAdminValidationAndAuditMiddleware() {
 const ADMIN_MUTATION_SCHEMAS = [
 { method: "POST", re: /^\/npcs$/, schema: NpcPayloadSchema },
 { method: "POST", re: /^\/monsters$/, schema: MonsterPayloadSchema },
 { method: "POST", re: /^\/items$/, schema: ItemPayloadSchema },
 { method: "POST", re: /^\/users\/[^/]+\/reset-password$/, schema: ResetPasswordAdminSchema },
 { method: "POST", re: /^\/loot-tables$/, schema: LootTablePayloadSchema },
 { method: "POST", re: /^\/skills\/[^/]+$/, schema: SkillPayloadSchema },
 { method: "POST", re: /^\/world-bosses$/, schema: WorldBossPayloadSchema },
 { method: "POST", re: /^\/patch-notes$/, schema: PatchNotePayloadSchema },
 { method: "PUT",  re: /^\/maps\/[^/]+\/bgm$/, schema: MapBgmPayloadSchema },
 { method: "POST", re: /^\/maps$/, schema: MapCreatePayloadSchema },
 { method: "POST", re: /^\/switches\/[^/]+$/, schema: SwitchPayloadSchema },
 { method: "POST", re: /^\/variables\/[^/]+$/, schema: VariablePayloadSchema },
 { method: "POST", re: /^\/ai-presets\/apply$/, schema: AiPresetApplySchema },
 { method: "POST", re: /^\/heroes$/, schema: HeroPayloadSchema },
 { method: "POST", re: /^\/animations$/, schema: AnimationPayloadSchema },
 { method: "POST", re: /^\/animations\/clone$/, schema: AnimationCloneSchema },
 { method: "POST", re: /^\/bestiary$/, schema: BestiaryPayloadSchema },
 { method: "POST", re: /^\/quests$/, schema: QuestPayloadSchema },
 { method: "POST", re: /^\/gm\/action$/, schema: GmActionPayloadSchema },
 { method: "POST", re: /^\/ai\/draft$/, schema: AiDraftPayloadSchema },
 { method: "POST", re: /^\/ai\/apply$/, schema: AiApplyPayloadSchema },
 { method: "POST", re: /^\/ai\/undo$/, schema: AiUndoPayloadSchema },
 { method: "POST", re: /^\/status-effects$/, schema: StatusEffectPayloadSchema },
 { method: "POST", re: /^\/game-events$/, schema: GameEventPayloadSchema },
 { method: "POST", re: /^\/heroes\/[^/]+\/skills$/, schema: HeroSkillsBatchSchema },
 { method: "PUT",  re: /^\/maps\/[^/]+$/, schema: MapUpdatePayloadSchema },
 { method: "PUT",  re: /^\/maps\/[^/]+\/draft$/, schema: MapUpdatePayloadSchema },
 { method: "POST", re: /^\/maps\/upload-hd$/, schema: MapUploadHdSchema },
 { method: "POST", re: /^\/maps\/[^/]+\/patch-image$/, schema: MapPatchImageSchema },
 { method: "PUT",  re: /^\/settings$/, schema: GameSettingPayloadSchema }
 ];
 return (req, res, next) => {
 if (!["POST", "PUT", "DELETE", "PATCH"].includes(req.method)) return next();
 const idMatch = req.path.match(/^\/(?:npcs|monsters|items|users|loot-tables|skills|world-bosses|maps|tilesets|switches|variables|sprites|heroes|animations|bestiary|quests)\/([^/]+)/);
 if (idMatch) {
 const seg = decodeURIComponent(idMatch[1]);
 if (!["ai-generate", "ai-behavior", "generate-script-ai", "upload-parallax", "upload-hd", "upload", "repair-ai", "clone", "upload-icon", "apply"].includes(seg)) {
 const idCheck = SafeIdParamSchema.safeParse(seg);
 if (!idCheck.success) {
 return res.status(400).json({ ok: false, error: `ID inválido na rota: ${idCheck.error.issues[0]?.message}` });
 }
 }
 }
 const rule = ADMIN_MUTATION_SCHEMAS.find((r) => r.method === req.method && r.re.test(req.path));
 if (rule) {
 const parsed = rule.schema.safeParse(req.body || {});
 if (!parsed.success) {
 const first = parsed.error.issues[0];
 const pathStr = first?.path?.length ? ` (${first.path.join(".")})` : "";
 return res.status(400).json({ ok: false, error: `Payload inválido${pathStr}: ${first?.message || "dados fora do schema"}` });
 }
 }
 if (["POST", "PUT", "DELETE", "PATCH"].includes(req.method)) {
 res.on("finish", () => {
 if (res.statusCode >= 400) return;
 const logId = `aud_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
 const adminId = req.adminUser?.username || req.adminUser?.userId || "admin_key";
 const target = req.body?.id || req.params?.id || req.path;
 const SENSITIVE_RE = /password|token|secret|hash|apikey|api_key/i;
 const redactDeep = (val, depth = 0) => {
 if (depth > 4 || val === null || val === undefined) return val;
 if (typeof val === "string") return val.length > 200 ? `${val.slice(0, 120)}...(${val.length}B)` : val;
 if (Array.isArray(val)) return val.slice(0, 15).map((item) => redactDeep(item, depth + 1));
 if (typeof val === "object") {
 const out = {};
 for (const [k, v] of Object.entries(val)) {
 out[k] = SENSITIVE_RE.test(k) ? "[REDACTED]" : redactDeep(v, depth + 1);
 }
 return out;
 }
 return val;
 };
 let detailsObj;
 if (/^\/maps(\/|$)/.test(req.path)) {
 const rawBody = JSON.stringify(req.body || {});
 const hash = crypto.createHash("sha256").update(rawBody).digest("hex");
 detailsObj = { status: res.statusCode, path: req.path, bytes: Buffer.byteLength(rawBody, "utf8"), sha256: hash };
 } else {
 detailsObj = { status: res.statusCode, path: req.path, body: redactDeep(req.body || {}) };
 }
 let detailsStr = JSON.stringify(detailsObj);
 if (Buffer.byteLength(detailsStr, "utf8") > 2048) {
 const fallback = { status: res.statusCode, path: req.path, truncated: true, bytes: Buffer.byteLength(detailsStr, "utf8") };
 detailsStr = JSON.stringify(fallback).slice(0, 2048);
 }
 db.execute({
 sql: `INSERT INTO admin_audit_log (id, admin_user_id, action, target, details, ip)
 VALUES (?, ?, ?, ?, ?, ?)`,
 args: [logId, String(adminId), `${req.method} ${req.path}`, String(target).slice(0, 120), detailsStr, req.ip || "127.0.0.1"]
 }).catch(() => {});
 });
 }
 return next();
 };
}
export async function ensureSwitchesAndVariables() {
 try {
 await db.execute(`
 CREATE TABLE IF NOT EXISTS game_switches (
 id INTEGER PRIMARY KEY,
 name TEXT NOT NULL,
 value INTEGER DEFAULT 0,
 updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
 )
 `);
 await db.execute(`
 CREATE TABLE IF NOT EXISTS game_variables (
 id INTEGER PRIMARY KEY,
 name TEXT NOT NULL,
 value INTEGER DEFAULT 0,
 updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
 )
 `);
 const sCount = await db.execute("SELECT COUNT(*) as c FROM game_switches");
 if (sCount.rows[0].c === 0) {
 const defaultSwitches = [
 "0001: Portao_Valdren_Aberto", "0002: Contrato_Grifo_Aceito", "0003: Grifo_Derrotado",
 "0004: Tesouro_Submerso_Aberto", "0005: Guarda_Subornado", "0006: Feiticeira_Localizada",
 "0007: Ninho_Afogadores_Queimado", "0008: Prata_Entregue", "0009: Modo_Combate_Arena_PVP",
 "0010: Alerta_Vermelho_Invasao", "0011: Teleporte_Kaer_Morhen_Ativo", "0012: Forja_Mestre_Habilitada",
 "0013: Evento_Mundial_Lua_Cheia", "0014: Bau_Vip_Coletado", "0015: Zona_Segura_Vila",
 "0016: Armadilha_Urso_Ativada", "0017: Alquimia_Avancada_Desbloqueada", "0018: Chefe_Covil_Despertado",
 "0019: Nevoeiro_Maldito_Ativo", "0020: Paz_Temporaria_Guarda", "0021: Portal_Dimensional_Aberto",
 "0022: Clima_Tempestade_Raio", "0023: Buff_Global_Exp_Dobrada", "0024: Ponte_Levadica_Baixada",
 "0025: Santuario_Vitalidade_Abencoado"
 ];
 for (let i = 1; i <= 100; i++) {
 const name = defaultSwitches[i - 1] || `${String(i).padStart(4, "0")}: Switch_${i}`;
 await db.execute({
 sql: "INSERT OR IGNORE INTO game_switches (id, name, value) VALUES (?, ?, 0)",
 args: [i, name]
 });
 }
 }
 const vCount = await db.execute("SELECT COUNT(*) as c FROM game_variables");
 if (vCount.rows[0].c === 0) {
 const defaultVars = [
 "0001: Reputacao_Valdren", "0002: Bestas_Eliminadas", "0003: Ouro_Tributo_Pago",
 "0004: Nivel_Afinidade_Cintra", "0005: Fragmentos_Medalhao", "0006: Nivel_Minimo_Dungeon",
 "0007: Monstros_Restantes_Wave", "0008: Multiplicador_Drop_Servidor", "0009: Tempo_Restante_Invasao",
 "0010: Ouro_Pedagio_Portao", "0011: Clima_Codigo", "0012: Contrato_Ativo_Id",
 "0013: Chaves_Masmorra_Coletadas", "0014: Pontos_Honra_PVP", "0015: Nivel_Dificuldade_Mundo"
 ];
 for (let i = 1; i <= 100; i++) {
 const name = defaultVars[i - 1] || `${String(i).padStart(4, "0")}: Variavel_${i}`;
 await db.execute({
 sql: "INSERT OR IGNORE INTO game_variables (id, name, value) VALUES (?, ?, 0)",
 args: [i, name]
 });
 }
 }
 } catch (err) {
 console.error("[Admin] Erro ao garantir switches/variáveis:", err.message);
 }
}
export async function ensureNpcTable() {
 try {
 await db.execute(`
 CREATE TABLE IF NOT EXISTS npcs (
 id TEXT PRIMARY KEY,
 name TEXT NOT NULL,
 title TEXT,
 sprite TEXT NOT NULL,
 scale REAL DEFAULT 0.24,
 facing TEXT DEFAULT 'down',
 avatar_url TEXT,
 map_id TEXT DEFAULT 'pomarbranco',
 x REAL DEFAULT 680,
 y REAL DEFAULT 650,
 interaction_radius REAL DEFAULT 60,
 is_active INTEGER DEFAULT 1,
 has_collision INTEGER DEFAULT 1,
 role_type TEXT DEFAULT 'dialogue',
 behavior TEXT DEFAULT 'static',
 dialogue_data TEXT,
 shop_items TEXT,
 quest_ids TEXT,
 created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
 updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
 )
 `);
 const npcCount = await db.execute("SELECT COUNT(*) as c FROM npcs");
 if (npcCount.rows[0].c === 0) {
 const gaunterDialogue = {
 pages: [
 {
 id: "page_intro",
 speaker: "Gaunter O'Dimm",
 title: "Mestre dos Espelhos",
 text: "Saudações, viajante do tempo. Você não me reconhece? Poucos me conhecem pelo meu verdadeiro nome, mas muitos me chamam de Gaunter O'Dimm... ou o Mestre dos Espelhos. Eu realizo desejos... por um pequeno preço.",
 avatar: "/sprites_padronizados/gaunter.png",
 options: [
 { text: "Quem é você exatamente?", action: "goto_page", target: "page_who" },
 { text: "O que você tem a me oferecer?", action: "goto_page", target: "page_deal" },
 { text: "Proponha-me um enigma.", action: "goto_page", target: "page_riddle" },
 { text: "Não tenho tempo para charadas. Adeus.", action: "close" }
 ]
 },
 {
 id: "page_who",
 speaker: "Gaunter O'Dimm",
 title: "Mestre dos Espelhos",
 text: "Um homem comum que viaja pelo mundo vendendo espelhos e concedendo às pessoas o que elas mais desejam. Mas lembre-se: deve-se tomar cuidado com o que deseja, pois o reflexo que você vê pode não ser o seu...",
 avatar: "/sprites_padronizados/gaunter.png",
 options: [
 { text: "Voltar ao início", action: "goto_page", target: "page_intro" },
 { text: "Adeus.", action: "close" }
 ]
 },
 {
 id: "page_deal",
 speaker: "Gaunter O'Dimm",
 title: "Mestre dos Espelhos",
 text: "Posso lhe conceder riquezas incalculáveis, agilidade sem igual ou segredos sobre o passado e o futuro. Basta assinar o meu pacto... na encruzilhada, quando a lua cheia atingir o zênite.",
 avatar: "/sprites_padronizados/gaunter.png",
 options: [
 { text: "Voltar ao início", action: "goto_page", target: "page_intro" },
 { text: "Adeus.", action: "close" }
 ]
 },
 {
 id: "page_riddle",
 speaker: "Gaunter O'Dimm",
 title: "Mestre dos Espelhos",
 text: "Eu ando com você sem nunca dar um passo. Não tenho peso, mas posso esmagar o homem mais forte. Eu tudo vejo, mas não tenho olhos. Quem sou eu? ... O TEMPO.",
 avatar: "/sprites_padronizados/gaunter.png",
 options: [
 { text: "Impressionante... Voltar ao início", action: "goto_page", target: "page_intro" },
 { text: "Adeus.", action: "close" }
 ]
 }
 ]
 };
 const gaunterShop = [
 { id: "item_pacto_espelho", name: "Fragmento de Espelho Amaldiçoado", price: 500, desc: "Aumenta o dano crítico em 15%, mas custa uma gota de sua alma." },
 { id: "item_relogio_areia", name: "Ampulheta do Mestre", price: 1200, desc: "Permite desacelerar o tempo ao redor do conjurador por 4 segundos." }
 ];
 await db.execute({
 sql: `INSERT INTO npcs (id, name, title, sprite, scale, facing, avatar_url, interaction_radius, is_active, has_collision, role_type, behavior, dialogue_data, shop_items, quest_ids)
 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
 args: [
 "gaunter",
 "Gaunter O'Dimm",
 "Mestre dos Espelhos",
 "gaunter",
 0.24,
 "down",
 "/sprites_padronizados/gaunter.png",
 60,
 1,
 1,
 "dialogue",
 "static",
 JSON.stringify(gaunterDialogue),
 JSON.stringify(gaunterShop),
 JSON.stringify(["quest_gaunter_pact"])
 ]
 });
 console.log("[Admin] Gaunter O'Dimm cadastrado com sucesso na tabela npcs!");
 }
 } catch (err) {
 console.error("[Admin] Erro ao garantir tabela de NPCs:", err.message);
 }
}
```

// FILE: src/routes/admin/aiRouter.js (L1-L85)
```js
import {
 getAiAssistantStatus,
 generateAiDraft,
 applyAiDraft,
 undoAiApply,
 generateSkillEffectWithGemini,
 callGeminiJson
} from "../../services/aiAssistant.js";
import { db } from "../../db/client.js";
import { gameData } from "../../game/GameData.js";
export function registerAiAssistantRoutes(router, { gameEngine, checkAdminAuth }) {
 router.get("/ai/status", checkAdminAuth, (_req, res) => {
 res.json({ ok: true, ...getAiAssistantStatus() });
 });
 router.post("/ai/config", checkAdminAuth, async (req, res) => {
 try {
 const { apiKey, model, test } = req.body || {};
 const cleanKey = String(apiKey || "").trim();
 const cleanModel = String(model || "gemini-flash-latest").trim() || "gemini-flash-latest";
 if (cleanKey) {
 await db.execute({
 sql: "INSERT INTO game_settings (key, value) VALUES ('gemini_api_key', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
 args: [cleanKey]
 });
 process.env.GEMINI_API_KEY = cleanKey;
 }
 await db.execute({
 sql: "INSERT INTO game_settings (key, value) VALUES ('gemini_model', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
 args: [cleanModel]
 });
 process.env.GEMINI_MODEL = cleanModel;
 await gameData.loadAll();
 let testOk = null;
 if (test) {
 const ping = await callGeminiJson(
 "Responda apenas JSON: {\"ok\": true, \"pong\": \"gemini\"}",
 "ping",
 { apiKey: cleanKey || undefined, model: cleanModel }
 );
 testOk = Boolean(ping && ping.ok);
 }
 return res.json({ ok: true, testOk, ...getAiAssistantStatus() });
 } catch (err) {
 return res.status(502).json({ ok: false, error: err.message });
 }
 });
 router.post("/ai/skill-effect", checkAdminAuth, async (req, res) => {
 const { mode, prompt, context } = req.body || {};
 const result = await generateSkillEffectWithGemini({ mode, prompt, context });
 return res.status(result.ok ? 200 : (result.status || 400)).json(result);
 });
 router.post("/ai/draft", checkAdminAuth, async (req, res) => {
 const { targetType, prompt } = req.body || {};
 const result = await generateAiDraft({ targetType, prompt });
 return res.status(result.ok ? 200 : (result.status || 400)).json(result);
 });
 router.post("/ai/apply", checkAdminAuth, async (req, res) => {
 const { draftId } = req.body || {};
 const result = await applyAiDraft({
 draftId,
 adminUserId: req.adminUser?.username || "admin_key",
 ip: req.ip || "127.0.0.1",
 gameEngine
 });
 return res.status(result.ok ? 200 : (result.status || 400)).json(result);
 });
 router.post("/ai/undo", checkAdminAuth, async (req, res) => {
 const { undoId } = req.body || {};
 const result = await undoAiApply({
 undoId,
 adminUserId: req.adminUser?.username || "admin_key",
 ip: req.ip || "127.0.0.1",
 gameEngine
 });
 return res.status(result.ok ? 200 : (result.status || 400)).json(result);
 });
}
```

// FILE: src/routes/admin/catalogRouter.js (L1-L10 of 891)
```js
import fs from "fs";
import path from "path";
import { db } from "../../db/client.js";
import { gameData } from "../../game/GameData.js";
import { saveUploadedMedia, upsertMediaManifest } from "../../storage/mediaStorage.js";
import { validateSkillFormula } from "../../security/formulaParser.js";
import { UseEffectSchema, LegacyUseEffectSchema, validateWithSchema } from "../../security/schemas.js";
import { validateBase64Upload, sanitizeSafeKey, safeResolveInside } from "../../security/uploadValidator.js";
import { ensureSwitchesAndVariables } from "./helpers.js";
```

