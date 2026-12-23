import crypto from "crypto";
import path from "path";
import { execFile } from "child_process";
import { fileURLToPath } from "url";
import { z } from "zod";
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
  HuntEventConfigSchema,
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
  MapPatchImageSchema,
  VipPicpayReviewSchema,
  VipAccountAdjustSchema,
  VipVoucherCreateSchema
} from "../../security/schemas.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const rootDir = path.resolve(__dirname, "../../..");

let heavyTaskChain = Promise.resolve();
export function runHeavyTask(fn, timeoutMs = 30000) {
  const runWithTimeout = () => Promise.race([
    Promise.resolve().then(() => fn()),
    new Promise((_, reject) => setTimeout(() => reject(new Error("Timeout na execução de tarefa pesada")), timeoutMs))
  ]);
  const next = heavyTaskChain.catch(() => {}).then(runWithTimeout);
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

const adminAuthFailures = new Map(); // ip -> { count, windowStart, blockedUntil }
const ADMIN_AUTH_MAX_FAILS = 5;
const ADMIN_AUTH_WINDOW_MS = 15 * 60 * 1000;

function timingSafeKeyEqual(provided, expected) {
  if (typeof provided !== "string" || typeof expected !== "string") return false;
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length || a.length === 0) return false;
  return crypto.timingSafeEqual(a, b);
}

export function createAdminAuthMiddleware(ADMIN_KEY) {
  return async function checkAdminAuth(req, res, next) {
    const ip = req.ip || req.socket?.remoteAddress || "127.0.0.1";
    const now = Date.now();
    const rec = adminAuthFailures.get(ip);

    if (rec && rec.blockedUntil && now < rec.blockedUntil) {
      return res.status(429).json({ ok: false, error: "Muitas tentativas inválidas. IP bloqueado por 15 minutos." });
    }

    const authHeader = req.headers["authorization"];
    if (authHeader && authHeader.startsWith("Basic ")) {
      try {
        const decoded = Buffer.from(authHeader.slice(6), "base64").toString("utf8");
        const colonIdx = decoded.indexOf(":");
        const pass = colonIdx >= 0 ? decoded.slice(colonIdx + 1) : decoded;
        if (pass && timingSafeKeyEqual(String(pass), String(ADMIN_KEY))) {
          adminAuthFailures.delete(ip);
          req.adminUser = { username: "admin_basic", userId: "admin_basic", isAdmin: true };
          return next();
        }
      } catch {}
    }
    const cookieRaw = String(req.headers.cookie || "");
    let cookieJwt = "";
    for (const part of cookieRaw.split(";")) {
      const idx = part.indexOf("=");
      if (idx > 0 && part.slice(0, idx).trim() === "witcher_admin_session") {
        cookieJwt = decodeURIComponent(part.slice(idx + 1).trim());
        break;
      }
    }
    const bearerJwt = (authHeader && authHeader.startsWith("Bearer ")) ? authHeader.slice(7) : "";
    const jwtToken = bearerJwt || cookieJwt;
    if (jwtToken) {
      try {
        const user = await AuthManager.verifySession(jwtToken);
        if (user && user.isAdmin) {
          adminAuthFailures.delete(ip);
          req.adminUser = user;
          return next();
        }
      } catch {}
    }

    const key = req.headers["x-admin-key"];
    if (key && timingSafeKeyEqual(String(key), String(ADMIN_KEY))) {
      adminAuthFailures.delete(ip);
      req.adminUser = req.adminUser || { username: "admin_key", userId: "admin_key", isAdmin: true };
      return next();
    }

    const cur = (!rec || now - rec.windowStart > ADMIN_AUTH_WINDOW_MS)
      ? { count: 1, windowStart: now, blockedUntil: 0 }
      : { ...rec, count: rec.count + 1 };
    if (cur.count >= ADMIN_AUTH_MAX_FAILS) {
      cur.blockedUntil = now + ADMIN_AUTH_WINDOW_MS;
    }
    adminAuthFailures.set(ip, cur);
    return res.status(401).json({ ok: false, error: "Acesso negado: Chave Administrativa ou sessão de Admin inválida." });
  };
}

let auditTableEnsured = false;
async function ensureAuditTable() {
  if (auditTableEnsured) return;
  try {
    await db.execute(`
      CREATE TABLE IF NOT EXISTS admin_audit_log (
        id TEXT PRIMARY KEY,
        admin_user_id TEXT NOT NULL,
        action TEXT NOT NULL,
        target TEXT,
        details TEXT,
        ip TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
    auditTableEnsured = true;
  } catch (err) {
    console.warn("[AdminAudit] Aviso ao criar admin_audit_log:", err.message);
  }
}

export function createAdminValidationAndAuditMiddleware() {
  ensureAuditTable().catch(() => {});

  const EmptyOrOptionalObj = z.object({}).passthrough();
  const VfxImagePayloadSchema = z.object({
    imageBase64: z.string().max(11_000_000).optional(),
    dataUrl: z.string().max(11_000_000).optional(),
    applyScope: z.enum(["single", "all"]).optional(),
    sourceAnimId: z.string().max(200).nullable().optional(),
    skillCode: z.string().max(120).nullable().optional()
  }).passthrough();
  const UploadBase64Schema = z.object({
    filename: z.string().min(1).max(200),
    base64Data: z.string().min(1).max(20 * 1024 * 1024)
  }).passthrough();
  const SimulateCombatPayloadSchema = z.object({
    heroId: z.string().min(1),
    heroLevel: z.coerce.number().int().min(1).max(99),
    monsterId: z.string().min(1),
    stance: z.string().optional(),
    useSkills: z.boolean().optional(),
    enabledSkills: z.array(z.coerce.number().int().min(1).max(16)).optional(),
    equipment: z.union([z.array(z.any()), z.record(z.string(), z.any())]).optional()
  }).passthrough();

  const UserCreateSchema = z.object({
    username: z.string().trim().min(3).max(40),
    email: z.string().trim().email().max(120),
    password: z.string().min(4).max(128),
    role: z.enum(["player", "gm", "admin"]).optional(),
    florins: z.coerce.number().int().min(0).optional(),
    vip_days: z.coerce.number().int().min(0).optional()
  });
  const UserUpdateSchema = z.object({
    username: z.string().trim().min(3).max(40).optional(),
    email: z.string().trim().email().max(120).optional(),
    role: z.enum(["player", "gm", "admin"]).optional(),
    new_password: z.string().min(4).max(128).optional().or(z.literal(""))
  });
  const UserFlorinsSchema = z.object({
    mode: z.enum(["set", "add", "subtract"]),
    amount: z.coerce.number().int().min(0),
    reason: z.string().trim().min(1).max(300)
  });
  const UserVipSchema = z.object({
    mode: z.enum(["add_days", "remove_days", "set_days", "set_date"]),
    days: z.coerce.number().int().min(0).optional(),
    expires_at: z.string().optional().nullable(),
    reason: z.string().trim().max(300).optional()
  });
  const UserBanSchema = z.object({
    banned: z.boolean(),
    reason: z.string().trim().max(300).optional(),
    duration_hours: z.coerce.number().min(0).optional()
  });
  const UserKickSchema = z.object({ reason: z.string().trim().max(300).optional() });
  const UserWhisperSchema = z.object({ message: z.string().trim().min(1).max(400) });
  const CharCreateSchema = z.object({
    name: z.string().trim().min(2).max(40),
    hero_id: z.string().trim().min(1).max(40),
    level: z.coerce.number().int().min(1).max(150).optional(),
    gold: z.coerce.number().int().min(0).optional(),
    map_id: z.string().trim().min(1).max(80).optional()
  });
  const CharUpdateSchema = z.object({
    name: z.string().trim().min(2).max(40).optional(),
    hero_id: z.string().trim().min(1).max(40).optional(),
    level: z.coerce.number().int().min(1).max(150).optional(),
    experience: z.coerce.number().int().min(0).optional(),
    gold: z.coerce.number().int().min(0).optional(),
    attribute_points: z.coerce.number().int().min(0).optional(),
    talent_points: z.coerce.number().int().min(0).optional(),
    current_hp: z.coerce.number().int().min(1).optional(),
    current_energy: z.coerce.number().int().min(0).optional(),
    map_id: z.string().trim().min(1).max(80).optional(),
    pos_x: z.coerce.number().min(0).optional(),
    pos_y: z.coerce.number().min(0).optional(),
    teleport: z.boolean().optional(),
    quick_action: z.enum(["heal_full", "unstuck_pomar", "reset_points"]).optional().nullable()
  });
  const InvGiveSchema = z.object({
    item_id: z.string().trim().min(1).max(100),
    quantity: z.coerce.number().int().min(1).max(9999)
  });
  const InvUpdateSchema = z.object({
    quantity: z.coerce.number().int().min(1).max(9999)
  });
  const ResetAllUsersSchema = z.object({
    mode: z.enum(["reset_keep_logins", "wipe_non_admins"]),
    confirmText: z.literal("RESETAR TUDO")
  });
  const ServerStatusSchema = z.object({
    offline: z.boolean(),
    preset: z.string().trim().max(40).optional(),
    message: z.string().trim().min(1).max(300).optional()
  });

  const ADMIN_MUTATION_SCHEMAS = [
    { method: "PUT",  re: /^\/server-status$/, schema: ServerStatusSchema },
    { method: "POST", re: /^\/users\/reset-all$/, schema: ResetAllUsersSchema },
    { method: "POST", re: /^\/users$/, schema: UserCreateSchema },
    { method: "PUT",  re: /^\/users\/[^/]+$/, schema: UserUpdateSchema },
    { method: "POST", re: /^\/users\/[^/]+\/adjust-florins$/, schema: UserFlorinsSchema },
    { method: "POST", re: /^\/users\/[^/]+\/adjust-vip$/, schema: UserVipSchema },
    { method: "POST", re: /^\/users\/[^/]+\/ban$/, schema: UserBanSchema },
    { method: "POST", re: /^\/users\/[^/]+\/kick$/, schema: UserKickSchema },
    { method: "POST", re: /^\/users\/[^/]+\/whisper$/, schema: UserWhisperSchema },
    { method: "POST", re: /^\/users\/[^/]+\/characters$/, schema: CharCreateSchema },
    { method: "PUT",  re: /^\/characters\/[^/]+$/, schema: CharUpdateSchema },
    { method: "POST", re: /^\/characters\/[^/]+\/inventory\/give$/, schema: InvGiveSchema },
    { method: "PUT",  re: /^\/characters\/[^/]+\/inventory\/[^/]+$/, schema: InvUpdateSchema },
    { method: "POST", re: /^\/simulate-combat$/, schema: SimulateCombatPayloadSchema },
    { method: "POST", re: /^\/vip\/picpay-review$/, schema: VipPicpayReviewSchema },
    { method: "POST", re: /^\/vip\/account-adjust$/, schema: VipAccountAdjustSchema },
    { method: "POST", re: /^\/vip\/vouchers$/, schema: VipVoucherCreateSchema },
    { method: "DELETE", re: /^\/vip\/vouchers\/[^/]+$/, schema: EmptyOrOptionalObj },
    { method: "POST", re: /^\/npcs$/, schema: NpcPayloadSchema },
    { method: "POST", re: /^\/monsters$/, schema: MonsterPayloadSchema },
    { method: "POST", re: /^\/items$/, schema: ItemPayloadSchema },
    { method: "POST", re: /^\/users\/[^/]+\/reset-password$/, schema: ResetPasswordAdminSchema },
    { method: "POST", re: /^\/users\/[^/]+\/toggle-(?:ban|admin)$/, schema: EmptyOrOptionalObj },
    { method: "POST", re: /^\/loot-tables$/, schema: LootTablePayloadSchema },
    { method: "POST", re: /^\/skills\/[^/]+$/, schema: SkillPayloadSchema },
    { method: "POST", re: /^\/world-bosses$/, schema: WorldBossPayloadSchema },
    { method: "POST", re: /^\/world-bosses\/[^/]+\/trigger$/, schema: EmptyOrOptionalObj },
    { method: "POST", re: /^\/hunt-event\/start$/, schema: EmptyOrOptionalObj },
    { method: "PUT",  re: /^\/hunt-event\/config$/, schema: HuntEventConfigSchema },
    { method: "POST", re: /^\/patch-notes$/, schema: PatchNotePayloadSchema },
    { method: "PUT",  re: /^\/maps\/[^/]+\/bgm$/, schema: MapBgmPayloadSchema },
    { method: "POST", re: /^\/maps$/, schema: MapCreatePayloadSchema },
    { method: "POST", re: /^\/switches\/[^/]+$/, schema: SwitchPayloadSchema },
    { method: "POST", re: /^\/variables\/[^/]+$/, schema: VariablePayloadSchema },
    { method: "POST", re: /^\/ai-presets\/apply$/, schema: AiPresetApplySchema },
    { method: "POST", re: /^\/heroes$/, schema: HeroPayloadSchema },
    { method: "POST", re: /^\/animations$/, schema: AnimationPayloadSchema },
    { method: "PUT",  re: /^\/animations\/.+$/, schema: AnimationPayloadSchema },
    { method: "POST", re: /^\/animations\/clone$/, schema: AnimationCloneSchema },
    { method: "POST", re: /^\/vfx\/(?:save-global|save-skill-override|clone-skill-override|save-monster-skill|apply-canonical-melee|gemini-suggest|gemini-optimize-hero|gemini-redraw)$/, schema: EmptyOrOptionalObj },
    { method: "POST", re: /^\/vfx\/(?:gemini-vision-align|save-generated-sheet)$/, schema: VfxImagePayloadSchema },
    { method: "POST", re: /^\/bestiary$/, schema: BestiaryPayloadSchema },
    { method: "POST", re: /^\/bestiary\/upload-icon$/, schema: UploadBase64Schema },
    { method: "POST", re: /^\/quests$/, schema: QuestPayloadSchema },
    { method: "POST", re: /^\/gm\/action$/, schema: GmActionPayloadSchema },
    { method: "POST", re: /^\/ai\/draft$/, schema: AiDraftPayloadSchema },
    { method: "POST", re: /^\/ai\/apply$/, schema: AiApplyPayloadSchema },
    { method: "POST", re: /^\/ai\/undo$/, schema: AiUndoPayloadSchema },
    { method: "POST", re: /^\/ai\/[^/]+$/, schema: EmptyOrOptionalObj },
    { method: "POST", re: /^\/status-effects$/, schema: StatusEffectPayloadSchema },
    { method: "PUT",  re: /^\/status-effects\/[^/]+$/, schema: StatusEffectPayloadSchema },
    { method: "POST", re: /^\/game-events$/, schema: GameEventPayloadSchema },
    { method: "POST", re: /^\/heroes\/[^/]+\/skills$/, schema: HeroSkillsBatchSchema },
    { method: "PUT",  re: /^\/maps\/[^/]+$/, schema: MapUpdatePayloadSchema },
    { method: "PUT",  re: /^\/maps\/[^/]+\/draft$/, schema: MapUpdatePayloadSchema },
    { method: "POST", re: /^\/maps\/upload-hd$/, schema: MapUploadHdSchema },
    { method: "POST", re: /^\/maps\/[^/]+\/patch-image$/, schema: MapPatchImageSchema },
    { method: "POST", re: /^\/maps\/[^/]+\/(?:publish|rollback|teleport-all|ai-auto-collision|ai-populate-zones)$/, schema: EmptyOrOptionalObj },
    { method: "PUT",  re: /^\/maps\/[^/]+\/set-default-spawn$/, schema: EmptyOrOptionalObj },
    { method: "POST", re: /^\/sprites\/upload$/, schema: UploadBase64Schema },
    { method: "POST", re: /^\/bgm\/upload$/, schema: UploadBase64Schema },
    { method: "POST", re: /^\/reload-cache$/, schema: EmptyOrOptionalObj },
    { method: "POST", re: /^\/backup-db$/, schema: EmptyOrOptionalObj },
    { method: "PUT",  re: /^\/settings$/, schema: GameSettingPayloadSchema }
  ];

  return (req, res, next) => {
    if (!["POST", "PUT", "DELETE", "PATCH"].includes(req.method)) return next();

    const normPath = req.path.replace(/\/+$/, "") || "/";

    // Valida segmento de ID na URL para DELETE e rotas com parâmetro dinâmico (evita caracteres perigosos/traversal)
    const idMatch = normPath.match(/^\/(?:npcs|monsters|items|users|loot-tables|skills|world-bosses|maps|tilesets|switches|variables|sprites|heroes|animations|bestiary|quests)\/([^/]+)/);
    if (idMatch) {
      const seg = decodeURIComponent(idMatch[1]);
      if (!["ai-generate", "ai-behavior", "generate-script-ai", "upload-parallax", "upload-hd", "upload", "repair-ai", "clone", "upload-icon", "apply"].includes(seg)) {
        const idCheck = SafeIdParamSchema.safeParse(seg);
        if (!idCheck.success) {
          return res.status(400).json({ ok: false, error: `ID inválido na rota: ${idCheck.error.issues[0]?.message}` });
        }
      }
    }

    if (["POST", "PUT", "PATCH"].includes(req.method)) {
      const rule = ADMIN_MUTATION_SCHEMAS.find((r) => r.method === req.method && r.re.test(normPath));
      if (!rule) {
        return res.status(400).json({ ok: false, error: `Rota administrativa sem schema de validação registrado: ${req.method} ${normPath}` });
      }
      const parsed = rule.schema.safeParse(req.body || {});
      if (!parsed.success) {
        const first = parsed.error.issues[0];
        const pathStr = first?.path?.length ? ` (${first.path.join(".")})` : "";
        return res.status(400).json({ ok: false, error: `Payload inválido${pathStr}: ${first?.message || "dados fora do schema"}` });
      }
      req.body = parsed.data;
    }

    // Fase 3.5 (Item C): Auditoria segura em `admin_audit_log` (inclui tentativas negadas >= 400)
    res.on("finish", async () => {
      try {
        await ensureAuditTable();
        const logId = `aud_${crypto.randomUUID()}`;
        const adminId = req.adminUser?.username || req.adminUser?.userId || "admin_key";
        const target = req.body?.id || req.params?.id || normPath;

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
        if (/^\/maps(\/|$)/.test(normPath)) {
          const rawBody = JSON.stringify(req.body || {});
          const hash = crypto.createHash("sha256").update(rawBody).digest("hex");
          detailsObj = { status: res.statusCode, path: normPath, bytes: Buffer.byteLength(rawBody, "utf8"), sha256: hash };
        } else {
          detailsObj = { status: res.statusCode, path: normPath, body: redactDeep(req.body || {}) };
        }

        let detailsStr = JSON.stringify(detailsObj);
        if (Buffer.byteLength(detailsStr, "utf8") > 2048) {
          const fallback = { status: res.statusCode, path: normPath, truncated: true, bytes: Buffer.byteLength(detailsStr, "utf8") };
          detailsStr = JSON.stringify(fallback).slice(0, 2048);
        }

        await db.execute({
          sql: `INSERT INTO admin_audit_log (id, admin_user_id, action, target, details, ip)
                VALUES (?, ?, ?, ?, ?, ?)`,
          args: [logId, String(adminId), `${req.method} ${normPath}`, String(target).slice(0, 120), detailsStr, req.ip || "127.0.0.1"]
        });
      } catch {}
    });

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

let npcTableEnsured = false;

export async function ensureNpcTable() {
    if (npcTableEnsured) return;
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
      npcTableEnsured = true;
    } catch (err) {
      console.error("[Admin] Erro ao garantir tabela de NPCs:", err.message);
    }
}
