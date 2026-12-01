import express from "express";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import zlib from "zlib";
import bcrypt from "bcryptjs";
import { execFile } from "child_process";
import { fileURLToPath } from "url";
import { db } from "../db/client.js";
import { gameData } from "../game/GameData.js";
import { AuthManager } from "../network/auth.js";
import { saveUploadedMedia, upsertMediaManifest, deleteMediaManifest, listMediaManifest, listMissingMediaManifest, getStorageStatus } from "../storage/mediaStorage.js";
import { exportDatabaseBackupJson } from "../../scripts/backup_json.mjs";

// Fase 2 (Item 2.11): Fila de concorrência 1 para tarefas pesadas (upload HD, Python, geração IA) + execFile assíncrono com timeout
let heavyTaskChain = Promise.resolve();
function runHeavyTask(fn) {
  const next = heavyTaskChain.catch(() => {}).then(() => fn());
  heavyTaskChain = next.catch(() => {});
  return next;
}
function execFileAsync(cmd, args, options = {}) {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { maxBuffer: 10 * 1024 * 1024, timeout: 30000, ...options }, (err, stdout, stderr) => {
      if (err) return reject(new Error(stderr || err.message));
      resolve({ stdout, stderr });
    });
  });
}
import { validateSkillFormula } from "../security/formulaParser.js";
import {
  UseEffectSchema,
  LegacyUseEffectSchema,
  SpecialBehaviorsSchema,
  DialogueDataSchema,
  ShopItemsSchema,
  MapDataSchema,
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
  AiPromptPayloadSchema,
  TilesetFlagsPayloadSchema,
  AiPresetApplySchema,
  AnimationCloneSchema,
  validateWithSchema
} from "../security/schemas.js";
import {
  validateBase64Upload,
  sanitizeSafeKey,
  safeResolveInside
} from "../security/uploadValidator.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "../..");

export function createAdminRouter(gameEngine) {
  const router = express.Router();
  const ADMIN_KEY = process.env.ADMIN_KEY || "bruxo123";

  // Middleware de autorização robusto (Chave Administrativa ou Sessão JWT Admin com checagem de token_version/ban)
  async function checkAdminAuth(req, res, next) {
    const key = req.headers["x-admin-key"] || req.query.key;
    if (key === ADMIN_KEY) {
      return next();
    }
    const authHeader = req.headers["authorization"];
    const token = (authHeader && authHeader.startsWith("Bearer ")) ? authHeader.slice(7) : req.cookies?.token;
    if (token) {
      const session = await AuthManager.verifySession(token);
      if (session && session.isAdmin) {
        req.adminUser = session;
        return next();
      }
    }
    return res.status(401).json({ ok: false, error: "Acesso não autorizado! Chave de administrador ou sessão inválida." });
  }

  // BLINDAGEM UNIVERSAL: Trava 100% das rotas sob /api/admin/* por padrão
  router.use(checkAdminAuth);

  // Fase 1.5 (Item F): Middleware central de validação Zod com limites numéricos para TODAS as rotas POST/PUT/DELETE
  const ADMIN_MUTATION_SCHEMAS = [
    { method: "POST", re: /^\/npcs$/, schema: NpcPayloadSchema },
    { method: "POST", re: /^\/npcs\/ai-generate$/, schema: AiPromptPayloadSchema },
    { method: "POST", re: /^\/events\/ai-generate$/, schema: AiPromptPayloadSchema },
    { method: "POST", re: /^\/monsters\/ai-behavior$/, schema: AiPromptPayloadSchema },
    { method: "POST", re: /^\/monsters$/, schema: MonsterPayloadSchema },
    { method: "POST", re: /^\/items$/, schema: ItemPayloadSchema },
    { method: "POST", re: /^\/items\/generate-script-ai$/, schema: AiPromptPayloadSchema },
    { method: "POST", re: /^\/users\/[^/]+\/reset-password$/, schema: ResetPasswordAdminSchema },
    { method: "POST", re: /^\/loot-tables$/, schema: LootTablePayloadSchema },
    { method: "POST", re: /^\/skills\/[^/]+$/, schema: SkillPayloadSchema },
    { method: "POST", re: /^\/world-bosses$/, schema: WorldBossPayloadSchema },
    { method: "POST", re: /^\/patch-notes$/, schema: PatchNotePayloadSchema },
    { method: "PUT",  re: /^\/maps\/[^/]+\/bgm$/, schema: MapBgmPayloadSchema },
    { method: "POST", re: /^\/maps$/, schema: MapCreatePayloadSchema },
    { method: "POST", re: /^\/maps\/ai-generate$/, schema: AiPromptPayloadSchema },
    { method: "PUT",  re: /^\/tilesets\/[^/]+\/flags$/, schema: TilesetFlagsPayloadSchema },
    { method: "POST", re: /^\/switches\/[^/]+$/, schema: SwitchPayloadSchema },
    { method: "POST", re: /^\/variables\/[^/]+$/, schema: VariablePayloadSchema },
    { method: "POST", re: /^\/ai-presets\/apply$/, schema: AiPresetApplySchema },
    { method: "POST", re: /^\/sprites\/generate-ai$/, schema: AiPromptPayloadSchema },
    { method: "POST", re: /^\/heroes$/, schema: HeroPayloadSchema },
    { method: "POST", re: /^\/animations$/, schema: AnimationPayloadSchema },
    { method: "POST", re: /^\/animations\/clone$/, schema: AnimationCloneSchema },
    { method: "POST", re: /^\/bestiary$/, schema: BestiaryPayloadSchema },
    { method: "POST", re: /^\/quests$/, schema: QuestPayloadSchema }
  ];

  router.use((req, res, next) => {
    if (!["POST", "PUT", "DELETE", "PATCH"].includes(req.method)) return next();

    // Valida segmento de ID na URL para DELETE e rotas com parâmetro dinâmico (evita caracteres perigosos/traversal)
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

    // Fase 3.5 (Item C): Auditoria segura em `admin_audit_log` — redige password/token/secret/hash,
    // limita details a 2 KB (para mapas grava apenas sha256 + bytes), só status < 400 e usuário admin real.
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
  });

  // Fase 3.5 (Item I): Lista entradas marcadas como 'missing' em media_manifest
  router.get("/media-manifest/missing", checkAdminAuth, async (_req, res) => {
    try {
      const missing = await listMissingMediaManifest();
      res.json({ ok: true, count: missing.length, missing });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // Fase 3 (Item 3.6): Rotas de consulta de auditoria e CRUD de game_events
  router.get("/audit-logs", checkAdminAuth, async (_req, res) => {
    try {
      const rs = await db.execute("SELECT * FROM admin_audit_log ORDER BY created_at DESC LIMIT 100");
      res.json({ ok: true, logs: rs.rows });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.get("/game-events", checkAdminAuth, async (_req, res) => {
    try {
      const rs = await db.execute("SELECT * FROM game_events ORDER BY starts_at DESC");
      res.json(rs.rows);
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post("/game-events", checkAdminAuth, async (req, res) => {
    try {
      const { id, name, type, multiplier, starts_at, ends_at, message, enabled } = req.body || {};
      if (!name || typeof name !== "string") return res.status(400).json({ ok: false, error: "Nome do evento é obrigatório." });
      const evId = id || `gev_${Date.now()}`;
      await db.execute({
        sql: `INSERT INTO game_events (id, name, type, multiplier, starts_at, ends_at, message, enabled)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?)
              ON CONFLICT(id) DO UPDATE SET
                name = excluded.name, type = excluded.type, multiplier = excluded.multiplier,
                starts_at = excluded.starts_at, ends_at = excluded.ends_at, message = excluded.message, enabled = excluded.enabled`,
        args: [evId, name.slice(0, 120), type || "exp_boost", Number(multiplier) || 1.5, starts_at || new Date().toISOString(), ends_at || null, message || "", enabled ? 1 : 0]
      });
      res.json({ ok: true, id: evId });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.delete("/game-events/:id", checkAdminAuth, async (req, res) => {
    try {
      await db.execute({ sql: "DELETE FROM game_events WHERE id = ?", args: [req.params.id] });
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // Helper para inicializar switches e variáveis
  async function ensureSwitchesAndVariables() {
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

  // Helper para inicializar tabela de NPCs e semear Gaunter O'Dimm
  async function ensureNpcTable() {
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

  ensureSwitchesAndVariables();
  ensureNpcTable();

  // 0. GERENCIADOR DE NPCS & DIÁLOGOS
  router.get("/npcs", checkAdminAuth, async (req, res) => {
    try {
      await ensureNpcTable();
      const result = await db.execute("SELECT * FROM npcs ORDER BY name ASC");
      res.json(result.rows);
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.get("/npcs/:id", checkAdminAuth, async (req, res) => {
    try {
      await ensureNpcTable();
      const result = await db.execute({
        sql: "SELECT * FROM npcs WHERE id = ?",
        args: [req.params.id]
      });
      if (result.rows.length === 0) {
        return res.status(404).json({ ok: false, error: "NPC não encontrado" });
      }
      res.json(result.rows[0]);
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post("/npcs", checkAdminAuth, async (req, res) => {
    try {
      await ensureNpcTable();
      const {
        id, name, title, sprite, scale, facing, avatar_url,
        map_id, x, y, interaction_radius, is_active, has_collision,
        role_type, behavior, dialogue_data, shop_items, quest_ids
      } = req.body;

      const npcId = id || `npc_${String(name || "npc").toLowerCase().replace(/[^a-z0-9]/g, "_")}`;

      // 1.2 Validação Zod de dialogue_data e shop_items (rejeita com 400 se inválido)
      const dlgCheck = validateWithSchema(DialogueDataSchema, dialogue_data, 128 * 1024);
      if (!dlgCheck.ok) {
        return res.status(400).json({ ok: false, error: `dialogue_data inválido: ${dlgCheck.error}` });
      }
      const shopCheck = validateWithSchema(ShopItemsSchema, shop_items, 64 * 1024);
      if (!shopCheck.ok) {
        return res.status(400).json({ ok: false, error: `shop_items inválido: ${shopCheck.error}` });
      }

      const dialogueStr = dlgCheck.value !== null ? JSON.stringify(dlgCheck.value) : "{}";
      const shopStr = shopCheck.value !== null ? JSON.stringify(shopCheck.value) : "[]";
      const questStr = typeof quest_ids === "object" ? JSON.stringify(quest_ids) : (quest_ids || "[]");

      await db.execute({
        sql: `INSERT INTO npcs (id, name, title, sprite, scale, facing, avatar_url, interaction_radius, is_active, has_collision, role_type, behavior, dialogue_data, shop_items, quest_ids, updated_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
              ON CONFLICT(id) DO UPDATE SET
                name = excluded.name,
                title = excluded.title,
                sprite = excluded.sprite,
                scale = excluded.scale,
                facing = excluded.facing,
                avatar_url = excluded.avatar_url,
                interaction_radius = excluded.interaction_radius,
                is_active = excluded.is_active,
                has_collision = excluded.has_collision,
                role_type = excluded.role_type,
                behavior = excluded.behavior,
                dialogue_data = excluded.dialogue_data,
                shop_items = excluded.shop_items,
                quest_ids = excluded.quest_ids,
                updated_at = CURRENT_TIMESTAMP`,
        args: [
          npcId, name, title || "", sprite || "gaunter",
          parseFloat(scale) || 0.24, facing || "down", avatar_url || null,
          parseFloat(interaction_radius) || 60, is_active ? 1 : 0, has_collision ? 1 : 0,
          role_type || "dialogue", behavior || "static",
          dialogueStr, shopStr, questStr
        ]
      });

      if (gameEngine && gameEngine.mapManager) {
        await gameEngine.mapManager.syncWorldDataFromDB("npcs", map_id);
      }

      const npcScale = parseFloat(scale) || 0.24;
      const placedNpc = gameEngine?.mapManager?.npcs?.get(npcId);
      if (gameEngine && gameEngine.io) {
        gameEngine.io.emit("npc_scale_updated", {
          npcId,
          mapId: placedNpc?.mapId || map_id || null,
          sprite: sprite || "gaunter",
          scale: npcScale,
          name
        });
      }

      res.json({ ok: true, id: npcId, message: "NPC salvo com sucesso!" });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.delete("/npcs/:id", checkAdminAuth, async (req, res) => {
    try {
      await db.execute({
        sql: "DELETE FROM npcs WHERE id = ?",
        args: [req.params.id]
      });
      res.json({ ok: true, message: "NPC removido com sucesso!" });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // 0.1 ASSISTENTE IA GEMINI PARA GERAR CONFIGURAÇÃO E DIÁLOGOS DE NPC
  router.post("/npcs/ai-generate", checkAdminAuth, async (req, res) => {
    try {
      const { prompt, apiKey } = req.body;
      const effectiveApiKey = apiKey || process.env.GEMINI_API_KEY || "AQ.Ab8RN6IZYE2vTp37lBnMKp5wIxUtEzaIvEiFqzMiMvfMicOUzg";

      if (!prompt) {
        return res.status(400).json({ ok: false, error: "Prompt não fornecido para a IA." });
      }

      let generated = null;
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${effectiveApiKey}`;
        const sysPrompt = `Você é um roteirista e designer de RPG Maker para The Witcher MMORPG.
O desenvolvedor quer criar um NPC completo com diálogos baseados nesta descrição: "${prompt}".
Retorne ESTRITAMENTE um JSON com esta estrutura (sem markdown, sem blocos \`\`\`json):
{
  "id": "slug_unico_sem_espacos",
  "name": "Nome do NPC",
  "title": "Título ou Profissão (ex: Mestre dos Espelhos, Boticário de Pomar Branco)",
  "role_type": "dialogue",
  "sprite": "gaunter",
  "scale": 0.24,
  "facing": "down",
  "interaction_radius": 96,
  "dialogue": [
    {
      "id": "p1",
      "name": "Saudação",
      "text": "Fala inicial rica com a personalidade e lore do universo The Witcher.",
      "options": [
        { "label": "O que você faz aqui?", "action": "page", "targetPage": "p2" },
        { "label": "Preciso partir.", "action": "close" }
      ]
    },
    {
      "id": "p2",
      "name": "Detalhes",
      "text": "Explicação mais aprofundada ou proposta de trabalho/conselho.",
      "options": [
        { "label": "Voltar", "action": "page", "targetPage": "p1" },
        { "label": "Adeus.", "action": "close" }
      ]
    }
  ]
}
role_type pode ser um de: dialogue, merchant, quest_giver, teleporter, blacksmith, guard.`;

        const gRes = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: sysPrompt }] }],
            generationConfig: { temperature: 0.7, maxOutputTokens: 1500 }
          })
        });

        if (gRes.ok) {
          const gData = await gRes.json();
          const rawText = gData?.candidates?.[0]?.content?.parts?.[0]?.text || "";
          const cleanJson = rawText.replace(/```json/gi, "").replace(/```/g, "").trim();
          generated = JSON.parse(cleanJson);
        }
      } catch (geminiErr) {
        console.warn("[Admin AI NPC] Gemini API call falhou ou offline, usando sintetizador procedural:", geminiErr.message);
      }

      if (generated && generated.name && Array.isArray(generated.dialogue)) {
        return res.json({ ok: true, data: generated, source: "gemini" });
      }

      // Fallback procedural
      const pLower = (prompt || "").toLowerCase();
      let role = "dialogue";
      if (pLower.includes("vendedor") || pLower.includes("loja") || pLower.includes("mercador")) role = "merchant";
      else if (pLower.includes("missão") || pLower.includes("quest") || pLower.includes("contrato")) role = "quest_giver";
      else if (pLower.includes("ferreiro") || pLower.includes("aríete")) role = "blacksmith";
      else if (pLower.includes("guarda") || pLower.includes("soldado")) role = "guard";

      const words = prompt.trim().split(/\s+/);
      const rawName = words.slice(0, 2).join(" ");
      const npcName = rawName.charAt(0).toUpperCase() + rawName.slice(1);
      const fallbackId = "npc_" + npcName.toLowerCase().replace(/[^a-z0-9]/g, "_") + "_" + Math.floor(Math.random() * 1000);

      const fallback = {
        id: fallbackId,
        name: npcName || "Habitante Local",
        title: "Habitante de Pomar Branco",
        role_type: role,
        sprite: "gaunter",
        scale: 0.24,
        facing: "down",
        interaction_radius: 96,
        dialogue: [
          {
            id: "p1",
            name: "Saudação",
            text: `Saudações, forasteiro. O mundo está perigoso ultimamente... (${prompt})`,
            options: [
              { label: "Quem é você?", action: "page", targetPage: "p2" },
              { label: "Até logo.", action: "close" }
            ]
          },
          {
            id: "p2",
            name: "Detalhes",
            text: "Apenas tento sobreviver aos tempos difíceis da guerra e dos monstros.",
            options: [
              { label: "Voltar", action: "page", targetPage: "p1" },
              { label: "Entendido. Adeus.", action: "close" }
            ]
          }
        ]
      };

      res.json({ ok: true, data: fallback, source: "procedural" });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // 0.2 ASSISTENTE IA GEMINI PARA GERAR EVENTO NO-CODE (GATILHOS, CONDIÇÕES E AÇÕES)
  router.post("/events/ai-generate", checkAdminAuth, async (req, res) => {
    try {
      const { prompt, apiKey } = req.body;
      const effectiveApiKey = apiKey || process.env.GEMINI_API_KEY || "AQ.Ab8RN6IZYE2vTp37lBnMKp5wIxUtEzaIvEiFqzMiMvfMicOUzg";

      if (!prompt) {
        return res.status(400).json({ ok: false, error: "Prompt não fornecido para a IA." });
      }

      let generated = null;
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${effectiveApiKey}`;
        const sysPrompt = `Você é um arquiteto de sistemas e designer de eventos para The Witcher MMORPG.
O desenvolvedor deseja criar um Evento No-Code baseado nesta descrição: "${prompt}".
Retorne ESTRITAMENTE um JSON com esta estrutura (sem markdown, sem blocos \`\`\`json):
{
  "name": "Nome conciso do evento",
  "graphic": "canoleta", // ou geralt, vesemir, gaunter, triss, yennefer, canoleta, none
  "trigger": "PLAYER_INTERACT_E", // Opções: PLAYER_INTERACT_E, PLAYER_STEP, ATTACK, AUTO_SCHEDULE_TIME, AUTO_PARALLEL, MAP_ENTER, BOSS_DEFEATED
  "triggerConfig": {
    "scheduleTime": "00:00",
    "targetMonster": "afogador"
  },
  "conditions": [
    { "type": "level", "op": ">=", "value": 5 },
    { "type": "item", "itemId": "it_silver_sword", "qty": 1 },
    { "type": "gold", "qty": 50 },
    { "type": "switch", "switchId": 1, "state": "ON" },
    { "type": "time_of_day", "period": "night" }
  ],
  "thenActions": [
    { "type": "show_dialog", "speaker": "Guardião", "text": "Fala do evento.", "choices": ["Entrar", "Recuar"] },
    { "type": "teleport", "mapId": "ilhatarrafa", "x": 18, "y": 22 },
    { "type": "give_reward", "gold": 50, "exp": 100 },
    { "type": "give_item", "itemId": "it_silver_sword", "qty": 1 },
    { "type": "open_shop", "shopId": "shop_geral" },
    { "type": "spawn_monster", "monsterId": "afogador", "count": 1 },
    { "type": "play_fx", "animKey": "anim_heal", "sound": "magic" }
  ],
  "elseActions": [
    { "type": "show_dialog", "speaker": "Aviso", "text": "Você não cumpre os requisitos necessários." }
  ]
}
Apenas inclua condições e ações que façam sentido para a descrição fornecida.`;

        const gRes = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: sysPrompt }] }],
            generationConfig: { temperature: 0.7, maxOutputTokens: 1500 }
          })
        });

        if (gRes.ok) {
          const gData = await gRes.json();
          const rawText = gData?.candidates?.[0]?.content?.parts?.[0]?.text || "";
          const cleanJson = rawText.replace(/```json/gi, "").replace(/```/g, "").trim();
          generated = JSON.parse(cleanJson);
        }
      } catch (geminiErr) {
        console.warn("[Admin AI Event] Gemini API call falhou ou offline, usando sintetizador procedural:", geminiErr.message);
      }

      if (generated && generated.name && generated.trigger) {
        return res.json({ ok: true, data: generated, source: "gemini" });
      }

      // Fallback procedural inteligente com extração de intenção em linguagem natural
      const pLower = (prompt || "").toLowerCase();
      let trigger = "PLAYER_INTERACT_E";
      let triggerConfig = {};
      if (pLower.includes("pisar") || pLower.includes("passar por cima") || pLower.includes("chão") || pLower.includes("step")) {
        trigger = "PLAYER_STEP";
      } else if (pLower.includes("atacar") || pLower.includes("bater") || pLower.includes("golpe")) {
        trigger = "ATTACK";
      } else if (pLower.includes("meia-noite") || pLower.includes("00:00") || pLower.includes("horário") || pLower.includes("horas")) {
        trigger = "AUTO_SCHEDULE_TIME";
        triggerConfig.scheduleTime = pLower.includes("meia-noite") ? "00:00" : "12:00";
      } else if (pLower.includes("entrar no mapa") || pLower.includes("on enter")) {
        trigger = "MAP_ENTER";
      } else if (pLower.includes("derrotar") || pLower.includes("boss") || pLower.includes("matar")) {
        trigger = "BOSS_DEFEATED";
        triggerConfig.targetMonster = "afogador";
      }

      const conditions = [];
      if (pLower.includes("nível") || pLower.includes("level") || pLower.includes("nv")) {
        const numMatch = pLower.match(/(?:nível|level|nv\.?)\s*(\d+)/);
        conditions.push({ type: "level", op: ">=", value: numMatch ? parseInt(numMatch[1], 10) : 5 });
      }
      if (pLower.includes("chave") || pLower.includes("item") || pLower.includes("prata")) {
        conditions.push({ type: "item", itemId: "it_silver_sword", qty: 1 });
      }
      if (pLower.includes("ouro") || pLower.includes("coroas")) {
        conditions.push({ type: "gold", qty: 50 });
      }
      if (pLower.includes("noite") || pLower.includes("madrugada")) {
        conditions.push({ type: "time_of_day", period: "night" });
      }

      const thenActions = [];
      const elseActions = [];

      if (pLower.includes("portal") || pLower.includes("teleport") || pLower.includes("tarrafa")) {
        thenActions.push({
          type: "show_dialog",
          speaker: "Portal Místico",
          text: "Uma névoa fria rodopia ao seu redor. O portal se abre para as águas escuras da Ilha Tarrafa..."
        });
        thenActions.push({
          type: "teleport",
          mapId: "ilhatarrafa",
          x: 20,
          y: 25
        });
        thenActions.push({
          type: "play_fx",
          animKey: "anim_blink",
          sound: "portal_whoosh"
        });
        elseActions.push({
          type: "show_dialog",
          speaker: "Portal Inerte",
          text: "O arco de pedra permanece frio e silencioso. Os pré-requisitos ainda não foram cumpridos."
        });
      } else if (pLower.includes("baú") || pLower.includes("tesouro") || pLower.includes("recompensa")) {
        thenActions.push({
          type: "give_reward",
          gold: 100,
          exp: 150
        });
        thenActions.push({
          type: "show_dialog",
          speaker: "Baú de Tesouro",
          text: "Você abre o pesado baú reforçado de ferro e encontra 100 Coroas e valiosa experiência de combate!"
        });
        thenActions.push({
          type: "play_fx",
          animKey: "anim_heal",
          sound: "chest_open"
        });
      } else {
        thenActions.push({
          type: "show_dialog",
          speaker: "Mestre Bruxo",
          text: `Ação executada com sucesso de acordo com a lore do continente: "${prompt}"`
        });
        thenActions.push({
          type: "play_fx",
          animKey: "anim_meditate",
          sound: "magic"
        });
      }

      const words = prompt.trim().split(/\s+/);
      const evName = "EV_" + words.slice(0, 3).join("_").replace(/[^a-zA-Z0-9_]/g, "");

      const fallback = {
        name: evName || "EV_Novo_Evento",
        graphic: "canoleta",
        trigger,
        triggerConfig,
        conditions,
        thenActions,
        elseActions
      };

      res.json({ ok: true, data: fallback, source: "procedural" });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // 1. MONSTROS & BESTIÁRIO
  router.get("/monsters", checkAdminAuth, async (req, res) => {
    try {
      const result = await db.execute("SELECT * FROM monsters ORDER BY name ASC");
      res.json(result.rows);
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // 1.1 ASSISTENTE IA GEMINI PARA COMPORTAMENTOS ESPECIAIS & PASSIVAS DE MONSTROS
  router.post("/monsters/ai-behavior", checkAdminAuth, async (req, res) => {
    try {
      const { prompt, monsterName, apiKey } = req.body;
      const effectiveApiKey = apiKey || process.env.GEMINI_API_KEY || "AQ.Ab8RN6IZYE2vTp37lBnMKp5wIxUtEzaIvEiFqzMiMvfMicOUzg";

      if (!prompt) {
        return res.status(400).json({ ok: false, error: "Prompt não fornecido para a IA." });
      }

      let generated = null;
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${effectiveApiKey}`;
        const sysPrompt = `Você é um game designer sênior de sistemas de combate MMORPG para The Witcher MMO.
O desenvolvedor quer criar passivas e regras dinâmicas de comportamento para o monstro "${monsterName || 'Inimigo'}" baseado nesta descrição: "${prompt}".

O motor do jogo suporta um sistema avançado de regras dinâmicas ("rules") e passivas globais:
Passivas globais:
- "immunities": array com: "magic", "physical", "silver", "steel" (vazio se nenhum).
- "regenPerSec": regeneração de HP por segundo em combate (0 = desativado, ex: 15).
- "reflectDamagePercent": % de dano sofrido que é refletido (0 = desativado, ex: 20).
- "lifestealPercent": % de cura ao causar dano (0 = desativado, ex: 15).
- Legados compatíveis: "fleeBelowHpPercent", "teleportCooldownMs", "invisibilityDurationMs", "invisibilityCooldownMs".

Regras Dinâmicas ("rules"): array de objetos com:
- "trigger": "onSpawn" | "onHit" | "onAttack" | "onHpBelow" | "onTimer" | "onDeath" | "onTargetDistance"
- "threshold": número (para onHpBelow, ex: 30)
- "intervalMs": número (para onTimer, ex: 10000)
- "chance": número 0.0 a 1.0 (para onHit e onAttack)
- "condition": objeto opcional (ex: {"distanceAbove": 140, "chance": 0.5})
- "once": true se a regra só dispara uma vez na batalha (ex: ao ficar com pouco HP)
- "actions": array de ações executadas quando o gatilho dispara:
  * {"type": "teleport", "target": "behindTarget"}
  * {"type": "invisibility", "durationMs": 3000}
  * {"type": "flee", "durationMs": 4000}
  * {"type": "healPercent", "amount": 20}
  * {"type": "shout", "text": "Frase imersiva em português dita pelo monstro"}
  * {"type": "applyEffect", "effect": "poison" | "burn" | "slow" | "stun", "durationMs": 4000, "damage": 15}
  * {"type": "explode", "radius": 120, "damage": 75}
- "description": explicação detalhada e imersiva de todas as mecânicas em português.

Retorne ESTRITAMENTE um objeto JSON válido (sem tags markdown, sem blocos \`\`\`json):
{
  "immunities": ["magic"],
  "regenPerSec": 15,
  "reflectDamagePercent": 20,
  "lifestealPercent": 15,
  "fleeBelowHpPercent": 30,
  "teleportCooldownMs": 10000,
  "invisibilityDurationMs": 3000,
  "invisibilityCooldownMs": 15000,
  "rules": [
    {
      "trigger": "onHpBelow",
      "threshold": 30,
      "once": true,
      "actions": [
        { "type": "invisibility", "durationMs": 4000 },
        { "type": "flee", "durationMs": 3000 },
        { "type": "shout", "text": "As sombras me protegem!" }
      ]
    },
    {
      "trigger": "onTimer",
      "intervalMs": 10000,
      "actions": [
        { "type": "teleport" },
        { "type": "shout", "text": "Você não pode fugir de mim!" }
      ]
    }
  ],
  "description": "Texto descritivo em português..."
}`;

        const gRes = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: sysPrompt }] }],
            generationConfig: { temperature: 0.6, maxOutputTokens: 1000 }
          })
        });

        if (gRes.ok) {
          const gData = await gRes.json();
          const rawText = gData?.candidates?.[0]?.content?.parts?.[0]?.text || "";
          const cleanJson = rawText.replace(/```json/gi, "").replace(/```/g, "").trim();
          generated = JSON.parse(cleanJson);
        }
      } catch (geminiErr) {
        console.warn("[Admin AI Monster Behavior] Gemini falhou, usando sintetizador procedural:", geminiErr.message);
      }

      if (generated && typeof generated === "object") {
        return res.json({ ok: true, data: generated, source: "gemini" });
      }

      // Fallback procedural inteligente baseado em análise de palavras-chave
      const p = prompt.toLowerCase();
      const immunities = [];
      if (p.includes("imune a magia") || p.includes("mágic") || p.includes("feitiço")) immunities.push("magic");
      if (p.includes("imune a dano físico") || p.includes("físic") || p.includes("armadura impenetrável")) immunities.push("physical");
      if (p.includes("aço") || p.includes("espada de aço")) immunities.push("steel");
      if (p.includes("prata") || p.includes("espada de prata")) immunities.push("silver");

      let fleeBelowHpPercent = 0;
      const fleeMatch = p.match(/foge|recua|fuga.*?(?:com|abaixo|menos de)?\s*(\d+)%/);
      if (fleeMatch) fleeBelowHpPercent = parseInt(fleeMatch[1], 10) || 30;
      else if (p.includes("foge") || p.includes("fuga") || p.includes("covarde")) fleeBelowHpPercent = 30;

      let teleportCooldownMs = 0;
      if (p.includes("teletransporte") || p.includes("teletransporta") || p.includes("teleporte") || p.includes("teleporta") || p.includes("salta nas sombras") || p.includes("piscar")) {
        const tpSecMatch = p.match(/teletransport[ae].*?(\d+)\s*(?:s|seg|segundos)?/) || p.match(/teleport[ae].*?(\d+)\s*(?:s|seg|segundos)?/);
        teleportCooldownMs = tpSecMatch ? parseInt(tpSecMatch[1], 10) * 1000 : 10000;
      }

      let invisibilityDurationMs = 0;
      let invisibilityCooldownMs = 0;
      if (p.includes("invis") || p.includes("camufla") || p.includes("desaparece") || p.includes("oculto")) {
        invisibilityDurationMs = 3000;
        invisibilityCooldownMs = 15000;
      }

      let regenPerSec = 0;
      if (p.includes("regen") || p.includes("cura") || p.includes("recupera vida")) {
        const regenMatch = p.match(/regen.*?(\d+)/);
        regenPerSec = regenMatch ? parseInt(regenMatch[1], 10) : 15;
      }

      let reflectDamagePercent = 0;
      if (p.includes("reflet") || p.includes("espelho") || p.includes("retalia")) {
        const refMatch = p.match(/reflet.*?(\d+)%/);
        reflectDamagePercent = refMatch ? parseInt(refMatch[1], 10) : 20;
      }

      let lifestealPercent = 0;
      if (p.includes("vampir") || p.includes("roubo de vida") || p.includes("drena vida") || p.includes("lifesteal")) {
        lifestealPercent = 15;
      }

      let explodeOnDeath = null;
      if (p.includes("explod") || p.includes("detona") || p.includes("autodestrui")) {
        explodeOnDeath = { radius: 100, damage: 80 };
      }

      const descParts = [];
      if (immunities.length) descParts.push(`Imune a: ${immunities.join(", ")}`);
      if (fleeBelowHpPercent > 0) descParts.push(`Foge ao atingir <= ${fleeBelowHpPercent}% de HP`);
      if (teleportCooldownMs > 0) descParts.push(`Teletransporta a cada ${teleportCooldownMs / 1000}s`);
      if (invisibilityDurationMs > 0) descParts.push(`Fica invisível por ${invisibilityDurationMs / 1000}s (Recarga: ${invisibilityCooldownMs / 1000}s)`);
      if (regenPerSec > 0) descParts.push(`Regenera ${regenPerSec} HP/s`);
      if (reflectDamagePercent > 0) descParts.push(`Reflete ${reflectDamagePercent}% do dano`);
      if (lifestealPercent > 0) descParts.push(`Roubo de vida de ${lifestealPercent}%`);
      if (explodeOnDeath) descParts.push(`Explode ao morrer causando ${explodeOnDeath.damage} de dano`);

      const fallback = {
        immunities,
        fleeBelowHpPercent,
        teleportCooldownMs,
        invisibilityDurationMs,
        invisibilityCooldownMs,
        regenPerSec,
        reflectDamagePercent,
        lifestealPercent,
        explodeOnDeath,
        rules: [
          ...(fleeBelowHpPercent > 0 ? [{
            trigger: "onHpBelow",
            threshold: fleeBelowHpPercent,
            once: true,
            actions: [{ type: "flee", durationMs: 4000 }, { type: "shout", text: "Vou recuar pelas sombras!" }]
          }] : []),
          ...(teleportCooldownMs > 0 ? [{
            trigger: "onTimer",
            intervalMs: teleportCooldownMs,
            actions: [{ type: "teleport" }, { type: "shout", text: "Você não escapará!" }]
          }] : []),
          ...(invisibilityDurationMs > 0 ? [{
            trigger: "onTimer",
            intervalMs: invisibilityCooldownMs || 15000,
            actions: [{ type: "invisibility", durationMs: invisibilityDurationMs }]
          }] : []),
          ...(explodeOnDeath ? [{
            trigger: "onDeath",
            actions: [{ type: "explode", radius: explodeOnDeath.radius, damage: explodeOnDeath.damage }, { type: "shout", text: "Minha essência vos destruirá!" }]
          }] : [])
        ],
        description: descParts.length > 0 ? descParts.join(". ") + "." : "Comportamento padrão."
      };

      res.json({ ok: true, data: fallback, source: "procedural" });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post("/monsters", checkAdminAuth, async (req, res) => {
    try {
      const { id, code, name, type, max_hp, attack_power, defense, magic_attack, magic_defense, crit_resistance, debuff_resistance, move_speed, aggro_radius, attack_range, attack_cooldown_ms, exp_reward, sprite_key, behavior, scale, is_boss, icon_url, skills, level, special_behaviors } = req.body;
      const monsterId = id || `m_${String(code || "mon").toLowerCase().replace(/\s+/g, "_")}`;
      const monsterLevel = parseInt(level, 10) || 1;
      const magicAtkVal = magic_attack !== undefined && magic_attack !== null ? Number(magic_attack) : Math.round((Number(attack_power) || 20) * 0.6);
      const magicDefVal = magic_defense !== undefined && magic_defense !== null ? Number(magic_defense) : Math.round((Number(defense) || 8) * 0.8);
      const critResVal = crit_resistance !== undefined && crit_resistance !== null ? Number(crit_resistance) : 5;
      const debuffResVal = debuff_resistance !== undefined && debuff_resistance !== null ? Number(debuff_resistance) : 5;

      // 1.2 Validação Zod de special_behaviors (whitelist de ações e limites)
      const sbCheck = validateWithSchema(SpecialBehaviorsSchema, special_behaviors, 64 * 1024);
      if (!sbCheck.ok) {
        return res.status(400).json({ ok: false, error: `special_behaviors inválido: ${sbCheck.error}` });
      }
      const specialBehaviorsStr = sbCheck.value !== null ? JSON.stringify(sbCheck.value) : null;

      await db.execute({
        sql: `INSERT INTO monsters (id, code, name, type, max_hp, attack_power, defense, magic_attack, magic_defense, crit_resistance, debuff_resistance, move_speed, aggro_radius, attack_range, attack_cooldown_ms, exp_reward, sprite_key, behavior, scale, is_boss, icon_url, skills, level, special_behaviors)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
              ON CONFLICT(id) DO UPDATE SET
                code = excluded.code,
                name = excluded.name,
                type = excluded.type,
                max_hp = excluded.max_hp,
                attack_power = excluded.attack_power,
                defense = excluded.defense,
                magic_attack = excluded.magic_attack,
                magic_defense = excluded.magic_defense,
                crit_resistance = excluded.crit_resistance,
                debuff_resistance = excluded.debuff_resistance,
                move_speed = excluded.move_speed,
                aggro_radius = excluded.aggro_radius,
                attack_range = excluded.attack_range,
                attack_cooldown_ms = excluded.attack_cooldown_ms,
                exp_reward = excluded.exp_reward,
                sprite_key = excluded.sprite_key,
                behavior = excluded.behavior,
                scale = excluded.scale,
                is_boss = excluded.is_boss,
                icon_url = excluded.icon_url,
                skills = excluded.skills,
                level = excluded.level,
                special_behaviors = excluded.special_behaviors`,
        args: [
          monsterId, code, name, type || "necrophage", max_hp, attack_power, defense,
          magicAtkVal, magicDefVal, critResVal, debuffResVal,
          move_speed, aggro_radius, attack_range || 35, attack_cooldown_ms || 1400,
          exp_reward, sprite_key || "canoleta", behavior || "passive", scale || 1.0, is_boss || 0, icon_url || null, skills || null, monsterLevel, specialBehaviorsStr
        ]
      });

      await gameData.loadAll();

      // Sincroniza em tempo real todas as instâncias ativas do monstro no GameEngine (Critério 3.1/b: sem editar o mapa)
      const newScale = parseFloat(scale);
      if (gameEngine && gameEngine.monsters) {
        for (const m of gameEngine.monsters.values()) {
          if (m.templateId === monsterId || m.template?.id === monsterId || m.template?.code === code || m.sprite === sprite_key) {
            if (!isNaN(newScale)) m.scale = newScale;
            m.maxHp = Number(max_hp) || m.maxHp;
            m.hp = Math.min(m.hp, m.maxHp);
            m.attack = Number(attack_power) || m.attack;
            m.defense = Number(defense) || m.defense;
            m.magicAtk = magicAtkVal;
            m.magicDef = magicDefVal;
            m.critResistance = critResVal;
            m.debuffResistance = debuffResVal;
            if (m.template) {
              if (!isNaN(newScale)) m.template.scale = newScale;
              m.template.name = name || m.template.name;
              m.template.sprite_key = sprite_key || m.template.sprite_key;
              m.template.magic_attack = magicAtkVal;
              m.template.magic_defense = magicDefVal;
              m.template.crit_resistance = critResVal;
              m.template.debuff_resistance = debuffResVal;
            }
            if (is_boss !== undefined) m.isBoss = !!is_boss;
          }
        }
        // Emite evento Socket.io imediato para todos os clientes atualizarem o tamanho na hora
        if (gameEngine.io) {
          gameEngine.io.emit("monster_scale_updated", {
            monsterId,
            code,
            sprite: sprite_key,
            scale: newScale,
            isBoss: !!is_boss
          });
        }
      }

      res.json({ ok: true, id: monsterId });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.delete("/monsters/:id", checkAdminAuth, async (req, res) => {
    try {
      const monsterId = req.params.id;
      const monRes = await db.execute({ sql: "SELECT id, code FROM monsters WHERE id = ? LIMIT 1", args: [monsterId] });
      const monCode = monRes.rows[0]?.code || monsterId;
      const refs = [];

      const lt = await db.execute({ sql: "SELECT COUNT(*) as c FROM loot_tables WHERE monster_id = ?", args: [monsterId] });
      if (Number(lt.rows[0]?.c || 0) > 0) refs.push(`loot_tables (${lt.rows[0].c})`);
      const wb = await db.execute({ sql: "SELECT COUNT(*) as c FROM world_bosses WHERE monster_id = ?", args: [monsterId] });
      if (Number(wb.rows[0]?.c || 0) > 0) refs.push(`world_bosses (${wb.rows[0].c})`);
      const mapsRes = await db.execute("SELECT id, draft_data, published_data FROM maps");
      for (const m of mapsRes.rows) {
        const raw = `${m.draft_data || ""} ${m.published_data || ""}`;
        if (raw.includes(`"${monsterId}"`) || raw.includes(`"${monCode}"`)) {
          refs.push(`mapa:${m.id}`);
        }
      }
      if (refs.length > 0) {
        return res.status(409).json({ ok: false, error: `Não é possível excluir o monstro '${monsterId}': em uso em ${refs.join(", ")}.` });
      }

      await db.execute({ sql: "DELETE FROM monsters WHERE id = ?", args: [monsterId] });
      await gameData.loadAll();
      res.json({ ok: true, message: "Monstro excluído com sucesso." });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // 2. ITENS & ALQUIMIA
  router.get("/items", checkAdminAuth, async (req, res) => {
    try {
      const result = await db.execute("SELECT * FROM items ORDER BY name ASC");
      res.json(result.rows);
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post("/items", checkAdminAuth, async (req, res) => {
    try {
      const { id, code, name, type, description, value, stat_bonus, icon, rarity, equip_slot, use_effect, max_stack, tradeable, icon_url, allowed_heroes, status } = req.body;
      const itemId = id || `it_${String(code || "item").toLowerCase().replace(/\s+/g, "_")}`;

      let itemStatus = status === "unimplemented" ? "unimplemented" : (status === "active" ? "active" : null);
      if (!itemStatus) {
        const existingRes = await db.execute({ sql: "SELECT status FROM items WHERE id = ?", args: [itemId] });
        itemStatus = existingRes.rows?.[0]?.status === "unimplemented" ? "unimplemented" : "active";
      }

      // 1.1 / 1.7 Validação estrita de items.use_effect (permite formato legado SOMENTE quando status === 'unimplemented')
      let validatedUseEffect = null;
      if (use_effect !== null && use_effect !== undefined && String(use_effect).trim() !== "") {
        const effCheck = validateWithSchema(UseEffectSchema, use_effect, 16 * 1024);
        if (effCheck.ok) {
          validatedUseEffect = JSON.stringify(effCheck.value);
        } else if (itemStatus === "unimplemented") {
          const legacyCheck = validateWithSchema(LegacyUseEffectSchema, use_effect, 16 * 1024);
          if (!legacyCheck.ok) {
            return res.status(400).json({ ok: false, error: `use_effect legado inválido: ${legacyCheck.error}` });
          }
          validatedUseEffect = JSON.stringify(legacyCheck.value);
        } else {
          return res.status(400).json({ ok: false, error: `use_effect inválido (use ações predefinidas JSON): ${effCheck.error}` });
        }
      }

      await db.execute({
        sql: `INSERT INTO items (id, code, name, type, description, value, stat_bonus, icon, rarity, equip_slot, use_effect, max_stack, tradeable, icon_url, allowed_heroes, status)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
              ON CONFLICT(id) DO UPDATE SET
                code = excluded.code,
                name = excluded.name,
                type = excluded.type,
                description = excluded.description,
                value = excluded.value,
                stat_bonus = excluded.stat_bonus,
                icon = excluded.icon,
                rarity = excluded.rarity,
                equip_slot = excluded.equip_slot,
                use_effect = excluded.use_effect,
                max_stack = excluded.max_stack,
                tradeable = excluded.tradeable,
                icon_url = excluded.icon_url,
                allowed_heroes = excluded.allowed_heroes,
                status = excluded.status`,
        args: [
          itemId, code, name, type, description, value || 1,
          typeof stat_bonus === "object" ? JSON.stringify(stat_bonus) : stat_bonus || "{}",
          icon || "potion", rarity || "comum", equip_slot || null, validatedUseEffect,
          max_stack || 20, tradeable !== undefined ? tradeable : 1, icon_url || null,
          allowed_heroes || "all", itemStatus
        ]
      });

      await gameData.loadAll();
      res.json({ ok: true, id: itemId, status: itemStatus });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.delete("/items/:id", checkAdminAuth, async (req, res) => {
    try {
      const itemId = req.params.id;
      const refs = [];

      const inv = await db.execute({ sql: "SELECT COUNT(*) as c FROM inventory WHERE item_id = ?", args: [itemId] });
      if (Number(inv.rows[0]?.c || 0) > 0) refs.push(`inventory (${inv.rows[0].c})`);

      const lt = await db.execute({ sql: "SELECT COUNT(*) as c FROM loot_tables WHERE item_id = ?", args: [itemId] });
      if (Number(lt.rows[0]?.c || 0) > 0) refs.push(`loot_tables (${lt.rows[0].c})`);

      const mail = await db.execute({ sql: "SELECT COUNT(*) as c FROM mail WHERE items LIKE ?", args: [`%${itemId}%`] });
      if (Number(mail.rows[0]?.c || 0) > 0) refs.push(`mail (${mail.rows[0].c})`);

      const npcs = await db.execute({ sql: "SELECT id FROM npcs WHERE shop_items LIKE ?", args: [`%${itemId}%`] });
      if (npcs.rows.length > 0) refs.push(`npcs.shop_items (${npcs.rows.map(r => r.id).join(",")})`);

      const heroes = await db.execute({ sql: "SELECT id FROM hero_classes WHERE initial_equipment LIKE ?", args: [`%${itemId}%`] });
      if (heroes.rows.length > 0) refs.push(`hero_classes.initial_equipment (${heroes.rows.map(r => r.id).join(",")})`);

      if (refs.length > 0) {
        return res.status(409).json({
          ok: false,
          error: `Não é possível excluir o item '${itemId}': item em uso em ${refs.join(", ")}.`
        });
      }

      await db.execute({ sql: "DELETE FROM items WHERE id = ?", args: [itemId] });
      await gameData.loadAll();
      res.json({ ok: true, message: "Item excluído com sucesso." });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // 2.1 GERADOR DE SCRIPTS E EFEITOS DE ITENS COM GEMINI IA
  router.post("/items/generate-script-ai", checkAdminAuth, async (req, res) => {
    try {
      const { prompt, itemName, itemType, apiKey } = req.body;
      const effectiveApiKey = apiKey || process.env.GEMINI_API_KEY || "AQ.Ab8RN6IZYE2vTp37lBnMKp5wIxUtEzaIvEiFqzMiMvfMicOUzg";

      if (!prompt) {
        return res.status(400).json({ ok: false, error: "Prompt não fornecido para a IA." });
      }

      let generated = null;

      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${effectiveApiKey}`;
        const sysPrompt = `Você é um arquiteto especialista em RPG Maker e MMORPG The Witcher.
O desenvolvedor quer criar um script/efeito mecânico para o item "${itemName || 'Item'}" (Tipo: ${itemType || 'consumable'}).
Instrução do usuário: "${prompt}"

Retorne ESTRITAMENTE um JSON válido com a seguinte estrutura (sem markdown, sem blocos de código adicionais):
{
  "preset_name": "Nome curto do efeito",
  "switch_id": 0,
  "switch_action": "none",
  "variable_id": 0,
  "variable_op": "none",
  "variable_val": 0,
  "condition_type": "none",
  "condition_param": "",
  "custom_script": "// Código JavaScript executável\\nplayer.showNotice('Efeito ativado!', '#ecc94b');",
  "description": "Explicação em 1 linha do que o script faz"
}`;

        const apiRes = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: sysPrompt }] }],
            generationConfig: { temperature: 0.2, maxOutputTokens: 1000 }
          })
        });

        if (apiRes.ok) {
          const apiData = await apiRes.json();
          const rawText = apiData?.candidates?.[0]?.content?.parts?.[0]?.text || "";
          const cleanJson = rawText.replace(/```json/gi, "").replace(/```/g, "").trim();
          generated = JSON.parse(cleanJson);
        }
      } catch (geminiErr) {
        console.warn("[Admin AI] Gemini API call falhou ou offline, usando sintetizador procedural:", geminiErr.message);
      }

      if (generated && generated.custom_script) {
        return res.json({ ok: true, data: generated, source: "gemini" });
      }

      // Fallback procedural inteligente com base nas palavras-chave do prompt
      const pLower = (prompt || "").toLowerCase();
      let fallback = {
        preset_name: "Script Customizado Witcher",
        switch_id: 0,
        switch_action: "none",
        variable_id: 0,
        variable_op: "none",
        variable_val: 0,
        condition_type: "none",
        condition_param: "",
        custom_script: "// Script Procedural Witcher MMO\nplayer.showNotice('Item utilizado com sucesso!', '#ecc94b');",
        description: "Script customizado gerado automaticamente."
      };

      if (pLower.includes("teleport") || pLower.includes("portal") || pLower.includes("retorn") || pLower.includes("spawn")) {
        fallback.preset_name = "Teleporte ao Ponto de Spawn";
        fallback.switch_id = 12;
        fallback.switch_action = "on";
        fallback.custom_script = `// Teleporte ao Ponto de Spawn Seguro\nplayer.teleportToSpawn();\nplayer.restoreHpPercent(50);\nplayer.showNotice('🌀 Você foi transportado pelas energias do Éter!', '#63b3ed');\nswitches.set(12, true);`;
        fallback.description = "Teleporta o herói para o ponto seguro e restaura 50% de HP.";
      } else if (pLower.includes("cur") || pLower.includes("vida") || pLower.includes("hp")) {
        fallback.preset_name = "Elixir de Restauração";
        fallback.custom_script = `// Restauração de Vitalidade\nplayer.addHp(350);\nplayer.removeDebuffs(['poison', 'bleed', 'burn']);\nplayer.showNotice('💚 Vitalidade purificada e regenerada (+350 HP)!', '#48bb78');`;
        fallback.description = "Cura 350 HP e limpa todos os efeitos negativos.";
      } else if (pLower.includes("buff") || pLower.includes("forç") || pLower.includes("dano") || pLower.includes("vigor")) {
        fallback.preset_name = "Bênção de Batalha";
        fallback.custom_script = `// Buff temporário de combate\nplayer.addBuff('witcher_might', 60000, { attack_bonus: 25, crit_chance: 15 });\nplayer.showNotice('⚔️ Frenesi de Combate ativado (+25 ATK, +15% CRIT por 60s)!', '#ecc94b');`;
        fallback.description = "Concede bônus de dano e crítico por 60 segundos.";
      } else if (pLower.includes("switch") || pLower.includes("port") || pLower.includes("segred") || pLower.includes("alavanca")) {
        fallback.preset_name = "Ativador de Mecanismo";
        fallback.switch_id = 7;
        fallback.switch_action = "toggle";
        fallback.custom_script = `// Ativação de Mecanismo / Switch RPG Maker\nconst st = switches.toggle(7);\nplayer.showNotice(st ? '🔓 Mecanismo antigo ativado! A passagem se abriu.' : '🔒 Mecanismo trancado novamente.', '#ecc94b');`;
        fallback.description = "Alterna o estado do interruptor do mapa (Switch #0007).";
      } else if (pLower.includes("exp") || pLower.includes("xp") || pLower.includes("conhecimento")) {
        fallback.preset_name = "Tomo de Conhecimento";
        fallback.custom_script = `// Concede Experiência Imediata\nplayer.addExp(1000);\nplayer.showNotice('📜 Segredos ancestrais desvendados (+1.000 EXP)!', '#ecc94b');`;
        fallback.description = "Concede +1.000 pontos de experiência diretamente ao herói.";
      } else {
        fallback.custom_script = `// Efeito do Item: ${itemName || 'Item'}\nif (player.level >= 1) {\n  player.addExp(250);\n  player.addGold(50);\n  player.showNotice('✨ Item consumido com sucesso!', '#ecc94b');\n} else {\n  return false;\n}`;
      }

      return res.json({ ok: true, data: fallback, source: "procedural" });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // =========================================================================
  // 3. CONTROLE DE USUÁRIOS E CONTAS (USER MANAGEMENT)
  // =========================================================================
  router.get("/users", checkAdminAuth, async (req, res) => {
    try {
      const page = Math.max(1, parseInt(req.query.page || "1", 10));
      const limit = Math.max(1, Math.min(100, parseInt(req.query.limit || "10", 10)));
      const search = (req.query.search || "").trim();
      const roleFilter = req.query.role || "all";
      const statusFilter = req.query.status || "all";

      let whereClauses = [];
      let args = [];

      if (search) {
        whereClauses.push("(u.username LIKE ? OR u.email LIKE ? OR u.id LIKE ?)");
        const s = `%${search}%`;
        args.push(s, s, s);
      }

      if (roleFilter === "admin") {
        whereClauses.push("u.is_admin = 1");
      } else if (roleFilter === "user") {
        whereClauses.push("u.is_admin = 0");
      }

      if (statusFilter === "banned") {
        whereClauses.push("u.is_banned = 1");
      } else if (statusFilter === "active") {
        whereClauses.push("u.is_banned = 0");
      }

      const whereSql = whereClauses.length > 0 ? "WHERE " + whereClauses.join(" AND ") : "";

      const countRes = await db.execute({
        sql: `SELECT COUNT(*) as total FROM users u ${whereSql}`,
        args: [...args]
      });
      const total = Number(countRes.rows[0]?.total || 0);
      const totalPages = Math.max(1, Math.ceil(total / limit));
      const offset = (page - 1) * limit;

      const usersRes = await db.execute({
        sql: `SELECT u.id, u.username, u.email, u.is_admin, u.is_banned, u.created_at, u.last_login
              FROM users u
              ${whereSql}
              ORDER BY u.created_at DESC
              LIMIT ? OFFSET ?`,
        args: [...args, limit, offset]
      });

      const userIds = usersRes.rows.map(u => u.id);
      let charsByUser = {};
      if (userIds.length > 0) {
        const placeholders = userIds.map(() => "?").join(",");
        const charsRes = await db.execute({
          sql: `SELECT id, user_id, hero_id, name, level, map_id, gold, is_online FROM characters WHERE user_id IN (${placeholders})`,
          args: userIds
        });
        charsRes.rows.forEach(c => {
          if (!charsByUser[c.user_id]) charsByUser[c.user_id] = [];
          charsByUser[c.user_id].push(c);
        });
      }

      const onlineUserIds = new Set();
      if (gameEngine?.players) {
        for (const [_, p] of gameEngine.players.entries()) {
          if (p.userId) onlineUserIds.add(p.userId);
        }
      }

      const usersWithDetails = usersRes.rows.map(u => {
        const chars = charsByUser[u.id] || [];
        const isOnline = onlineUserIds.has(u.id) || chars.some(c => c.is_online === 1);
        return {
          ...u,
          is_online: isOnline ? 1 : 0,
          characters: chars,
          characters_count: chars.length
        };
      });

      let finalUsers = usersWithDetails;
      if (statusFilter === "online") {
        finalUsers = finalUsers.filter(u => u.is_online === 1);
      }

      res.json({
        ok: true,
        users: finalUsers,
        total,
        page,
        totalPages,
        limit
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post("/users/:id/toggle-ban", checkAdminAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const userRes = await db.execute({ sql: "SELECT id, is_banned, username FROM users WHERE id = ?", args: [id] });
      if (userRes.rows.length === 0) return res.status(404).json({ ok: false, error: "Usuário não encontrado." });

      const currentBanned = userRes.rows[0].is_banned ? 1 : 0;
      const newBanned = currentBanned === 1 ? 0 : 1;

      await db.execute({
        sql: "UPDATE users SET is_banned = ?, token_version = COALESCE(token_version, 1) + 1 WHERE id = ?",
        args: [newBanned, id]
      });
      AuthManager.invalidateSessionCache(id);

      if (newBanned === 1 && gameEngine?.disconnectUser) {
        gameEngine.disconnectUser(id, "Sua conta foi banida pela administração.");
      }

      res.json({ ok: true, is_banned: newBanned, message: newBanned ? "Usuário banido e desconectado com sucesso." : "Banimento removido." });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post("/users/:id/toggle-admin", checkAdminAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const userRes = await db.execute({ sql: "SELECT id, is_admin FROM users WHERE id = ?", args: [id] });
      if (userRes.rows.length === 0) return res.status(404).json({ ok: false, error: "Usuário não encontrado." });

      const currentAdmin = userRes.rows[0].is_admin ? 1 : 0;
      const newAdmin = currentAdmin === 1 ? 0 : 1;

      await db.execute({
        sql: "UPDATE users SET is_admin = ? WHERE id = ?",
        args: [newAdmin, id]
      });
      AuthManager.invalidateSessionCache(id);

      res.json({ ok: true, is_admin: newAdmin, message: newAdmin ? "Privilégio de Administrador concedido." : "Privilégio de Administrador revogado." });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post("/users/:id/reset-password", checkAdminAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const { new_password } = req.body;
      if (!new_password || new_password.trim().length < 4) {
        return res.status(400).json({ ok: false, error: "A nova senha deve ter no mínimo 4 caracteres." });
      }

      const hash = await AuthManager.hashPassword(new_password.trim());

      await db.execute({
        sql: "UPDATE users SET password_hash = ?, token_version = COALESCE(token_version, 1) + 1 WHERE id = ?",
        args: [hash, id]
      });
      AuthManager.invalidateSessionCache(id);
      if (gameEngine?.disconnectUser) {
        gameEngine.disconnectUser(id, "Sua senha foi redefinida pela administração. Faça login novamente.");
      }

      res.json({ ok: true, message: "Senha redefinida e sessões anteriores revogadas com sucesso." });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.delete("/users/:id", checkAdminAuth, async (req, res) => {
    try {
      const { id } = req.params;
      AuthManager.invalidateSessionCache(id);
      if (gameEngine?.disconnectUser) {
        gameEngine.disconnectUser(id, "Sua conta foi excluída pela administração.");
      }
      await db.execute({ sql: "DELETE FROM inventory WHERE character_id IN (SELECT id FROM characters WHERE user_id = ?)", args: [id] });
      await db.execute({ sql: "DELETE FROM characters WHERE user_id = ?", args: [id] });
      await db.execute({ sql: "DELETE FROM users WHERE id = ?", args: [id] });

      res.json({ ok: true, message: "Conta de usuário e personagens associados excluídos permanentemente." });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // 3.1 TABELA DE LOOT (DROPS) - MANTIDA PARA COMPATIBILIDADE DE BACKEND
  router.get("/loot-tables", checkAdminAuth, async (req, res) => {
    try {
      const result = await db.execute(`
        SELECT lt.*, m.name as monster_name, i.name as item_name, i.icon_url
        FROM loot_tables lt
        LEFT JOIN monsters m ON lt.monster_id = m.id
        LEFT JOIN items i ON lt.item_id = i.id
        ORDER BY lt.monster_id ASC, lt.drop_chance_percent DESC
      `);
      res.json(result.rows);
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post("/loot-tables", checkAdminAuth, async (req, res) => {
    try {
      const { id, monster_id, item_id, drop_chance_percent, min_quantity, max_quantity } = req.body;
      const dropId = id || `drop_${Date.now()}_${Math.floor(Math.random() * 1000)}`;

      await db.execute({
        sql: `INSERT INTO loot_tables (id, monster_id, item_id, drop_chance_percent, min_quantity, max_quantity)
              VALUES (?, ?, ?, ?, ?, ?)
              ON CONFLICT(id) DO UPDATE SET
                monster_id = excluded.monster_id,
                item_id = excluded.item_id,
                drop_chance_percent = excluded.drop_chance_percent,
                min_quantity = excluded.min_quantity,
                max_quantity = excluded.max_quantity`,
        args: [dropId, monster_id, item_id, drop_chance_percent, min_quantity || 1, max_quantity || 1]
      });

      if (gameEngine?.loot) await gameEngine.loot.init();
      res.json({ ok: true, id: dropId });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.delete("/loot-tables/:id", checkAdminAuth, async (req, res) => {
    try {
      await db.execute({ sql: "DELETE FROM loot_tables WHERE id = ?", args: [req.params.id] });
      if (gameEngine?.loot) await gameEngine.loot.init();
      res.json({ ok: true, message: "Regra de drop removida." });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // 4. HABILIDADES [1..8]
  router.get("/skills", checkAdminAuth, async (req, res) => {
    try {
      const result = await db.execute("SELECT * FROM skills ORDER BY hero_id ASC, slot ASC");
      res.json(result.rows);
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post("/skills/:id", checkAdminAuth, async (req, res) => {
    try {
      const {
        name, energy_cost, cooldown_ms, damage_multiplier, description,
        animation_id, icon_url, required_level, range, formula, effect_type, duration_ms
      } = req.body;

      // 1.1 Rejeita fórmulas fora da whitelist no salvar
      if (formula !== undefined && formula !== null && String(formula).trim() !== "") {
        const fCheck = validateSkillFormula(formula);
        if (!fCheck.valid) {
          return res.status(400).json({ ok: false, error: `Fórmula inválida: ${fCheck.error}` });
        }
      }
      await db.execute({
        sql: `UPDATE skills SET
                name = COALESCE(?, name),
                energy_cost = COALESCE(?, energy_cost),
                cooldown_ms = COALESCE(?, cooldown_ms),
                damage_multiplier = COALESCE(?, damage_multiplier),
                description = COALESCE(?, description),
                animation_id = COALESCE(?, animation_id),
                icon_url = COALESCE(?, icon_url),
                required_level = COALESCE(?, required_level),
                range = COALESCE(?, range),
                formula = COALESCE(?, formula),
                effect_type = COALESCE(?, effect_type),
                duration_ms = COALESCE(?, duration_ms)
              WHERE id = ?`,
        args: [
          name, energy_cost, cooldown_ms, damage_multiplier, description,
          animation_id, icon_url,
          required_level !== undefined && required_level !== null ? parseInt(required_level, 10) : null,
          range !== undefined && range !== null ? parseInt(range, 10) : null,
          formula !== undefined ? formula : null,
          effect_type !== undefined ? effect_type : null,
          duration_ms !== undefined && duration_ms !== null ? parseInt(duration_ms, 10) : null,
          req.params.id
        ]
      });

      await gameData.loadAll();
      res.json({ ok: true, id: req.params.id, message: "Habilidade salva com sucesso!" });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // 5. WORLD BOSSES
  router.get("/world-bosses", checkAdminAuth, async (req, res) => {
    try {
      const result = await db.execute(`
        SELECT wb.*, m.name as monster_name, m.sprite_key
        FROM world_bosses wb
        LEFT JOIN monsters m ON wb.monster_id = m.id
        ORDER BY wb.interval_min ASC
      `);
      res.json(result.rows);
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post("/world-bosses", checkAdminAuth, async (req, res) => {
    try {
      const { id, monster_id, map_id, x, y, interval_min, duration_min, announce_text, reward_gold, reward_item_id, enabled } = req.body;
      const bossId = id || `wb_${Date.now()}`;

      await db.execute({
        sql: `INSERT INTO world_bosses (id, monster_id, map_id, x, y, interval_min, duration_min, announce_text, reward_gold, reward_item_id, enabled)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
              ON CONFLICT(id) DO UPDATE SET
                monster_id = excluded.monster_id,
                map_id = excluded.map_id,
                x = excluded.x,
                y = excluded.y,
                interval_min = excluded.interval_min,
                duration_min = excluded.duration_min,
                announce_text = excluded.announce_text,
                reward_gold = excluded.reward_gold,
                reward_item_id = excluded.reward_item_id,
                enabled = excluded.enabled`,
        args: [bossId, monster_id, map_id, x, y, interval_min || 60, duration_min || 20, announce_text || "", reward_gold || 500, reward_item_id || null, enabled !== undefined ? enabled : 1]
      });

      res.json({ ok: true, id: bossId });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.delete("/world-bosses/:id", checkAdminAuth, async (req, res) => {
    try {
      await db.execute({ sql: "DELETE FROM world_bosses WHERE id = ?", args: [req.params.id] });
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // 6. PATCH NOTES
  router.get("/patch-notes", checkAdminAuth, async (req, res) => {
    try {
      const result = await db.execute("SELECT * FROM patch_notes ORDER BY created_at DESC LIMIT 20");
      res.json(result.rows);
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post("/patch-notes", checkAdminAuth, async (req, res) => {
    try {
      const { version, title, body } = req.body;
      const id = `pn_${Date.now()}`;
      await db.execute({
        sql: "INSERT INTO patch_notes (id, version, title, body) VALUES (?, ?, ?, ?)",
        args: [id, version, title, body]
      });
      res.json({ ok: true, id });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // 7. SEGURANÇA & AUDITORIA
  router.get("/security-logs", checkAdminAuth, async (req, res) => {
    try {
      const result = await db.execute("SELECT * FROM security_logs ORDER BY created_at DESC LIMIT 50");
      res.json(result.rows);
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.get("/audit-transactions", checkAdminAuth, async (req, res) => {
    try {
      const result = await db.execute("SELECT * FROM audit_transactions ORDER BY created_at DESC LIMIT 50");
      res.json(result.rows);
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  
// =========================================================================
// HELPER PARA DETECTAR DIMENSÕES DE IMAGENS DE PARALLAX (PNG, WEBP, JPEG)
// =========================================================================
function getImageDimensions(filePath) {
  try {
    const buf = fs.readFileSync(filePath);
    // PNG: 0x89 50 4E 47
    if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4E && buf[3] === 0x47) {
      return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
    }
    // WebP: RIFF .... WEBP
    if (buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") {
      const type = buf.toString("ascii", 12, 16);
      if (type === "VP8X") {
        const width = 1 + buf.readUIntLE(24, 3);
        const height = 1 + buf.readUIntLE(27, 3);
        return { width, height };
      }
      if (type === "VP8 ") {
        const width = buf.readUInt16LE(26) & 0x3fff;
        const height = buf.readUInt16LE(28) & 0x3fff;
        return { width, height };
      }
      if (type === "VP8L") {
        const b1 = buf[21];
        const b2 = buf[22];
        const b3 = buf[23];
        const b4 = buf[24];
        const width = 1 + (((b2 & 0x3f) << 8) | b1);
        const height = 1 + (((b4 & 0xf) << 10) | (b3 << 2) | ((b2 & 0xc0) >> 6));
        return { width, height };
      }
    }
    // JPEG: 0xFF 0xD8
    if (buf[0] === 0xFF && buf[1] === 0xD8) {
      let offset = 2;
      while (offset < buf.length) {
        if (buf[offset] !== 0xFF) break;
        const marker = buf[offset + 1];
        if (marker === 0xC0 || marker === 0xC2) {
          return { height: buf.readUInt16BE(offset + 5), width: buf.readUInt16BE(offset + 7) };
        }
        const len = buf.readUInt16BE(offset + 2);
        offset += 2 + len;
      }
    }
  } catch (e) {}
  return { width: 1024, height: 1024 };
}

  // 8. EDITOR DE MAPAS & TILESETS
  
  // Listar Imagens Prontas para Parallax Mapping em /public/assets/maps/
  router.get("/maps/files", checkAdminAuth, async (req, res) => {
    try {
      const mapsDir = path.join(rootDir, "public", "assets", "maps");
      if (!fs.existsSync(mapsDir)) fs.mkdirSync(mapsDir, { recursive: true });

      const files = fs.readdirSync(mapsDir);
      const validExts = [".webp", ".png", ".jpg", ".jpeg"];
      const imageFiles = files
        .filter(f => validExts.some(ext => f.toLowerCase().endsWith(ext)))
        .map(f => {
          const fullPath = path.join(mapsDir, f);
          const stat = fs.statSync(fullPath);
          const dims = getImageDimensions(fullPath);
          const cols = Math.ceil(dims.width / 32);
          const rows = Math.ceil(dims.height / 32);
          const isOverlay = f.toLowerCase().includes("overlay") || f.toLowerCase().includes("telhado") || f.toLowerCase().includes("top");
          const isWebp = f.toLowerCase().endsWith(".webp");
          return {
            filename: f,
            url: `/assets/maps/${f}`,
            width: dims.width,
            height: dims.height,
            cols,
            rows,
            sizeKB: Math.round(stat.size / 1024),
            isOverlay,
            isWebp
          };
        })
        .sort((a, b) => {
          // Prioriza webp no topo da listagem para alta performance
          if (a.isWebp && !b.isWebp) return -1;
          if (!a.isWebp && b.isWebp) return 1;
          return a.filename.localeCompare(b.filename);
        });

      res.json(imageFiles);
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // Upload Direto do PC para a pasta /public/assets/maps/ (Parallax Mapping)
  router.post("/maps/upload-parallax", checkAdminAuth, async (req, res) => {
    try {
      const { filename, base64Data, type } = req.body;
      if (!filename || !base64Data) {
        return res.status(400).json({ ok: false, error: "Nome de arquivo e dados base64 são obrigatórios." });
      }

      // 1.8 Validação de magic bytes, MIME real, bloqueio de SVG/script e limite de 15MB
      const upCheck = validateBase64Upload(base64Data, { kind: "image", maxBytes: 15 * 1024 * 1024 });
      if (!upCheck.ok) {
        return res.status(400).json({ ok: false, error: upCheck.error });
      }
      const cleanKey = sanitizeSafeKey(filename, "map");
      const cleanName = `${cleanKey}${upCheck.ext}`;
      const buffer = upCheck.buffer;

      const mapsDir = path.join(rootDir, "public", "assets", "maps");
      if (!fs.existsSync(mapsDir)) fs.mkdirSync(mapsDir, { recursive: true });

      const targetPath = safeResolveInside(mapsDir, cleanName);
      if (!targetPath) return res.status(400).json({ ok: false, error: "Nome de arquivo inválido." });
      fs.writeFileSync(targetPath, buffer);

      // Se não for webp, gera automaticamente uma versão webp de alta qualidade (quality=92)
      let webpFilename = null;
      if (!cleanName.endsWith(".webp")) {
        try {
          const targetWebpPath = safeResolveInside(mapsDir, `${cleanKey}.webp`);
          if (targetWebpPath) {
            await runHeavyTask(() => execFileAsync("python", ["-c", "import sys; from PIL import Image; Image.open(sys.argv[1]).save(sys.argv[2], 'WEBP', quality=92, method=6)", targetPath, targetWebpPath], { timeout: 20000 }));
            if (fs.existsSync(targetWebpPath)) {
              webpFilename = `${cleanKey}.webp`;
            }
          }
        } catch (webpErr) {
          console.warn("[Upload Parallax] Aviso ao converter para WebP:", webpErr.message);
        }
      }

      const dims = getImageDimensions(targetPath);
      const cols = Math.ceil(dims.width / 32);
      const rows = Math.ceil(dims.height / 32);

      res.json({
        ok: true,
        filename: webpFilename || cleanName,
        originalFilename: cleanName,
        webpFilename: webpFilename,
        url: `/assets/maps/${webpFilename || cleanName}`,
        width: dims.width,
        height: dims.height,
        cols,
        rows,
        type: type || "ground",
        message: `Imagem '${cleanName}' salva com sucesso em /public/assets/maps/ (${dims.width}x${dims.height}px - ${cols}x${rows} tiles)${webpFilename ? ` e versão WebP otimizada gerada (${webpFilename})!` : '!'}`
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // 0.2 UPLOAD DIRETO DE MAPA HD (.png / .jpg / .jfif / .webp) VIA ADMIN
  router.post("/maps/upload-hd", checkAdminAuth, async (req, res) => {
    try {
      const { filename, base64Data, mapId, mapName } = req.body;
      if (!filename || !base64Data) {
        return res.status(400).json({ ok: false, error: "Arquivo de imagem do mapa e dados em base64 são obrigatórios." });
      }

      const upCheck = validateBase64Upload(base64Data, { kind: "image", maxBytes: 15 * 1024 * 1024 });
      if (!upCheck.ok) {
        return res.status(400).json({ ok: false, error: upCheck.error });
      }

      const cleanId = sanitizeSafeKey(mapId || path.parse(filename).name || "novo_mapa_hd", "mapa_hd");
      const cleanMapName = String(mapName || cleanId).replace(/["'`\\]/g, "").slice(0, 80);

      const mapsDir = path.join(rootDir, "public", "assets", "maps");
      if (!fs.existsSync(mapsDir)) fs.mkdirSync(mapsDir, { recursive: true });

      const rawTempPath = safeResolveInside(mapsDir, `raw_${cleanId}${upCheck.ext}`);
      if (!rawTempPath) return res.status(400).json({ ok: false, error: "ID de mapa inválido." });
      fs.writeFileSync(rawTempPath, upCheck.buffer);

      // Executa scripts/process_map.py via execFile assíncrono em fila de concorrência 1 com timeout (Item 2.11)
      const processScript = path.join(rootDir, "scripts", "process_map.py");
      try {
        await runHeavyTask(() => execFileAsync("python", [processScript, "--input", rawTempPath, "--map-id", cleanId, "--map-name", cleanMapName], { cwd: rootDir, encoding: "utf8", timeout: 60000 }));
      } catch (pyErr) {
        console.error("[Upload HD Map] Erro ao executar process_map.py:", pyErr.message);
        return res.status(500).json({ ok: false, error: `Falha ao processar mapa HD com Python: ${pyErr.message}` });
      }

      // Recarrega todos os mapas no MapManager autoritativo do MMO
      await gameEngine.mapManager.loadAllMaps();

      res.json({
        ok: true,
        mapId: cleanId,
        mapName: cleanMapName,
        urlPng: `/assets/maps/${cleanId}.png`,
        urlWebp: `/assets/maps/${cleanId}.webp`,
        urlJson: `/assets/maps/${cleanId}.json`,
        message: `Mapa HD '${cleanMapName}' (${cleanId}) importado, processado e registrado com sucesso!`
      });
    } catch (err) {
      console.error("[Admin Upload HD Map]", err);
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // 0.3 GERENCIAMENTO DE MÚSICA AMBIENTE (BGM)
  router.get("/bgm/list", checkAdminAuth, async (req, res) => {
    try {
      const bgmDir = path.join(rootDir, "public", "assets", "audio", "bgm");
      if (!fs.existsSync(bgmDir)) fs.mkdirSync(bgmDir, { recursive: true });

      const files = fs.readdirSync(bgmDir)
        .filter(f => f.endsWith(".mp3") || f.endsWith(".ogg") || f.endsWith(".wav") || f.endsWith(".m4a"))
        .map(f => {
          const stats = fs.statSync(path.join(bgmDir, f));
          return {
            filename: f,
            name: f.substring(0, f.lastIndexOf(".")),
            url: `/assets/audio/bgm/${f}`,
            size: stats.size
          };
        });

      res.json({ ok: true, files });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post("/bgm/upload", checkAdminAuth, async (req, res) => {
    try {
      const { filename, base64Data } = req.body;
      if (!filename || !base64Data) {
        return res.status(400).json({ ok: false, error: "Nome de arquivo e áudio base64 são obrigatórios." });
      }

      const upCheck = validateBase64Upload(base64Data, { kind: "audio", maxBytes: 12 * 1024 * 1024 });
      if (!upCheck.ok) {
        return res.status(400).json({ ok: false, error: upCheck.error });
      }

      const bgmDir = path.join(rootDir, "public", "assets", "audio", "bgm");
      if (!fs.existsSync(bgmDir)) fs.mkdirSync(bgmDir, { recursive: true });

      const cleanName = `${sanitizeSafeKey(filename, "bgm")}${upCheck.ext}`;
      const targetPath = safeResolveInside(bgmDir, cleanName);
      if (!targetPath) return res.status(400).json({ ok: false, error: "Nome de arquivo inválido." });
      fs.writeFileSync(targetPath, upCheck.buffer);

      res.json({
        ok: true,
        filename: cleanName,
        url: `/assets/audio/bgm/${cleanName}`,
        message: `Trilha BGM '${cleanName}' enviada com sucesso!`
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.put("/maps/:id/bgm", checkAdminAuth, async (req, res) => {
    try {
      const { bgm_url } = req.body;
      const mapId = req.params.id;

      // Atualiza na tabela maps do SQLite
      await db.execute({
        sql: "UPDATE maps SET bgm_url = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        args: [bgm_url || null, mapId]
      });

      // Atualiza também dentro dos JSONs draft_data e published_data se existirem
      const mapRes = await db.execute({ sql: "SELECT draft_data, published_data FROM maps WHERE id = ? LIMIT 1", args: [mapId] });
      if (mapRes.rows.length > 0) {
        let draftObj = {};
        let pubObj = {};
        try { draftObj = JSON.parse(mapRes.rows[0].draft_data || "{}"); } catch(e) {}
        try { pubObj = JSON.parse(mapRes.rows[0].published_data || "{}"); } catch(e) {}
        draftObj.bgm = bgm_url || "";
        pubObj.bgm = bgm_url || "";
        await db.execute({
          sql: "UPDATE maps SET draft_data = ?, published_data = ? WHERE id = ?",
          args: [JSON.stringify(draftObj), JSON.stringify(pubObj), mapId]
        });
      }

      // Atualiza no arquivo JSON estático do mapa se existir
      const mapJsonPath = path.join(rootDir, "public", "assets", "maps", `${mapId}.json`);
      if (fs.existsSync(mapJsonPath)) {
        try {
          const mJson = JSON.parse(fs.readFileSync(mapJsonPath, "utf8"));
          mJson.bgm = bgm_url || "";
          fs.writeFileSync(mapJsonPath, JSON.stringify(mJson, null, 2), "utf8");
        } catch (e) {}
      }

      // Recarrega MapManager autoritativo
      await gameEngine.mapManager.loadAllMaps();

      res.json({ ok: true, mapId, bgm_url, message: "Música de fundo (BGM) atualizada com sucesso!" });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.get("/maps", checkAdminAuth, async (req, res) => {
    try {
      const result = await db.execute("SELECT id, name, width, height, version, ambient_theme, bgm_url, is_test_only, is_default_spawn, map_scale, updated_at FROM maps ORDER BY name ASC");
      res.json(result.rows);
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.get("/maps/:id", checkAdminAuth, async (req, res) => {
    try {
      const result = await db.execute({ sql: "SELECT * FROM maps WHERE id = ? LIMIT 1", args: [req.params.id] });
      if (result.rows.length === 0) return res.status(404).json({ ok: false, error: "Mapa não encontrado." });
      const row = result.rows[0];
      res.json({
        ...row,
        draft_data: JSON.parse(row.draft_data || "{}"),
        published_data: JSON.parse(row.published_data || "{}")
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post("/maps", checkAdminAuth, async (req, res) => {
    try {
      const { id, name, width, height, ambient_theme, tilesetId, spawn_x, spawn_y } = req.body;
      const cleanId = (id || name || "novo_mapa").toLowerCase().replace(/[^a-z0-9_]/g, "_");
      const rawW = parseInt(width, 10) || 64;
      const rawH = parseInt(height, 10) || 50;
      const widthPx = rawW > 200 ? rawW : rawW * 32;
      const heightPx = rawH > 200 ? rawH : rawH * 32;
      const tilesW = Math.ceil(widthPx / 32);
      const tilesH = Math.ceil(heightPx / 32);

      let spawnX = parseInt(spawn_x, 10);
      let spawnY = parseInt(spawn_y, 10);
      if (!spawnX || !spawnY || spawnX >= widthPx || spawnY >= heightPx || spawnX < 16 || spawnY < 16) {
        spawnX = Math.floor(widthPx / 2);
        spawnY = Math.floor(heightPx / 2);
      }

      const emptyData = {
        width: tilesW,
        height: tilesH,
        tileSize: 32,
        tilesetId: tilesetId || "witcher_base",
        layers: {
          ground: new Array(tilesW * tilesH).fill(0),
          decor: new Array(tilesW * tilesH).fill(-1),
          over: new Array(tilesW * tilesH).fill(-1),
          collision: new Array(tilesW * tilesH).fill(0)
        },
        playerSpawn: { x: spawnX, y: spawnY, tileX: Math.floor(spawnX / 32), tileY: Math.floor(spawnY / 32) },
        spawns: [],
        events: [],
        ambient: ambient_theme || "forest",
        bgm: ""
      };

      const dataStr = JSON.stringify(emptyData);
      await db.execute({
        sql: `INSERT INTO maps (id, name, width, height, spawn_x, spawn_y, ambient_theme, draft_data, published_data, version)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
              ON CONFLICT(id) DO UPDATE SET
                name = excluded.name,
                width = excluded.width,
                height = excluded.height,
                spawn_x = excluded.spawn_x,
                spawn_y = excluded.spawn_y,
                ambient_theme = excluded.ambient_theme`,
        args: [cleanId, name || cleanId, widthPx, heightPx, spawnX, spawnY, ambient_theme || "forest", dataStr, dataStr]
      });

      await gameEngine.mapManager.loadAllMaps();
      res.json({ ok: true, id: cleanId, message: `Novo mapa '${name}' criado com sucesso!` });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // Atualizar Propriedades, Renomear ou Salvar Dados Completos do Mapa
  router.put("/maps/:id", checkAdminAuth, async (req, res) => {
    try {
      const { name, ambient_theme, draft_data, mapData, publish, data } = req.body;
      const targetData = draft_data || mapData || data;
      
      if (targetData) {
        // 1.2 Validação Zod do JSON de mapa (rejeita com 400 se inválido ou muito profundo)
        const mapCheck = validateWithSchema(MapDataSchema, targetData, 4 * 1024 * 1024);
        if (!mapCheck.ok) {
          return res.status(400).json({ ok: false, error: `Dados de mapa inválidos: ${mapCheck.error}` });
        }
        const dataObj = mapCheck.value || {};
        const mapScale = req.body.map_scale !== undefined ? parseFloat(req.body.map_scale) : (dataObj.map_scale !== undefined ? parseFloat(dataObj.map_scale) : null);
        if (mapScale !== null && !isNaN(mapScale)) {
          dataObj.map_scale = mapScale;
        }
        const rawW = dataObj.width ? dataObj.width : null;
        const rawH = dataObj.height ? dataObj.height : null;
        const widthPx = rawW ? (rawW > 200 ? rawW : rawW * 32) : null;
        const heightPx = rawH ? (rawH > 200 ? rawH : rawH * 32) : null;

        let spawnX = dataObj.playerSpawn?.x || (dataObj.spawn_x ? parseInt(dataObj.spawn_x, 10) : null);
        let spawnY = dataObj.playerSpawn?.y || (dataObj.spawn_y ? parseInt(dataObj.spawn_y, 10) : null);
        if (widthPx && heightPx) {
          if (!spawnX || !spawnY || spawnX >= widthPx || spawnY >= heightPx || spawnX < 16 || spawnY < 16) {
            spawnX = Math.floor(widthPx / 2);
            spawnY = Math.floor(heightPx / 2);
            dataObj.playerSpawn = { x: spawnX, y: spawnY, tileX: Math.floor(spawnX / 32), tileY: Math.floor(spawnY / 32) };
          }
        }
        const dataStr = JSON.stringify(dataObj);

        // Sempre publica se publish for true ou omitido para garantir sincronização total com o MMO
        if (publish !== false) {
          await db.execute({
            sql: `UPDATE maps 
                  SET name = COALESCE(?, name),
                      ambient_theme = COALESCE(?, ambient_theme),
                      map_scale = COALESCE(?, map_scale),
                      draft_data = ?,
                      published_data = ?,
                      width = COALESCE(?, width),
                      height = COALESCE(?, height),
                      spawn_x = COALESCE(?, spawn_x),
                      spawn_y = COALESCE(?, spawn_y),
                      updated_at = CURRENT_TIMESTAMP 
                  WHERE id = ?`,
            args: [name || null, ambient_theme || null, mapScale || null, dataStr, dataStr, widthPx, heightPx, spawnX, spawnY, req.params.id]
          });
        } else {
          await db.execute({
            sql: `UPDATE maps 
                  SET name = COALESCE(?, name),
                      ambient_theme = COALESCE(?, ambient_theme),
                      map_scale = COALESCE(?, map_scale),
                      draft_data = ?,
                      width = COALESCE(?, width),
                      height = COALESCE(?, height),
                      spawn_x = COALESCE(?, spawn_x),
                      spawn_y = COALESCE(?, spawn_y),
                      updated_at = CURRENT_TIMESTAMP 
                  WHERE id = ?`,
            args: [name || null, ambient_theme || null, mapScale || null, dataStr, widthPx, heightPx, spawnX, spawnY, req.params.id]
          });
        }
      } else {
        const mapScale = req.body.map_scale !== undefined ? parseFloat(req.body.map_scale) : null;
        if (!name && mapScale === null) return res.status(400).json({ ok: false, error: "Nome do mapa obrigatório." });
        await db.execute({
          sql: "UPDATE maps SET name = COALESCE(?, name), ambient_theme = COALESCE(?, ambient_theme), map_scale = COALESCE(?, map_scale), updated_at = CURRENT_TIMESTAMP WHERE id = ?",
          args: [name || null, ambient_theme || null, mapScale || null, req.params.id]
        });
      }

      if (gameEngine && gameEngine.mapManager) {
        await gameEngine.mapManager.syncWorldDataFromDB("publish", req.params.id);
      }
      if (gameEngine.io) {
        const updatedMap = gameEngine.mapManager.getMap(req.params.id);
        gameEngine.io.emit("map_collision_updated", {
          mapId: req.params.id,
          map: updatedMap?.data,
          mapScale: updatedMap?.mapScale || 1.0
        });
      }
      res.json({ ok: true, message: `Mapa '${name || req.params.id}' salvo e sincronizado com sucesso!` });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.put("/maps/:id/draft", checkAdminAuth, async (req, res) => {
    try {
      const { draft_data } = req.body;
      const mapCheck = validateWithSchema(MapDataSchema, draft_data, 4 * 1024 * 1024);
      if (!mapCheck.ok) {
        return res.status(400).json({ ok: false, error: `draft_data inválido: ${mapCheck.error}` });
      }
      const dataObj = mapCheck.value || {};
      
      const rawW = dataObj.width ? dataObj.width : null;
      const rawH = dataObj.height ? dataObj.height : null;
      const widthPx = rawW ? (rawW > 200 ? rawW : rawW * 32) : null;
      const heightPx = rawH ? (rawH > 200 ? rawH : rawH * 32) : null;

      let spawnX = dataObj.playerSpawn?.x || (dataObj.spawn_x ? parseInt(dataObj.spawn_x, 10) : null);
      let spawnY = dataObj.playerSpawn?.y || (dataObj.spawn_y ? parseInt(dataObj.spawn_y, 10) : null);
      if (widthPx && heightPx) {
        if (!spawnX || !spawnY || spawnX >= widthPx || spawnY >= heightPx || spawnX < 16 || spawnY < 16) {
          spawnX = Math.floor(widthPx / 2);
          spawnY = Math.floor(heightPx / 2);
          dataObj.playerSpawn = { x: spawnX, y: spawnY, tileX: Math.floor(spawnX / 32), tileY: Math.floor(spawnY / 32) };
        }
      }
      const dataStr = JSON.stringify(dataObj);

      await db.execute({
        sql: `UPDATE maps 
              SET draft_data = ?, 
                  width = COALESCE(?, width), 
                  height = COALESCE(?, height), 
                  spawn_x = COALESCE(?, spawn_x), 
                  spawn_y = COALESCE(?, spawn_y), 
                  updated_at = CURRENT_TIMESTAMP 
              WHERE id = ?`,
        args: [dataStr, widthPx, heightPx, spawnX, spawnY, req.params.id]
      });

      if (gameEngine && gameEngine.mapManager) {
        await gameEngine.mapManager.syncWorldDataFromDB("draft", req.params.id);
      }

      res.json({ ok: true, message: "Rascunho do mapa salvo no banco!" });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post("/maps/:id/publish", checkAdminAuth, async (req, res) => {
    try {
      const mapRes = await db.execute({ sql: "SELECT draft_data, version FROM maps WHERE id = ? LIMIT 1", args: [req.params.id] });
      if (mapRes.rows.length === 0) return res.status(404).json({ ok: false, error: "Mapa não encontrado." });
      const row = mapRes.rows[0];
      const newVersion = (row.version || 1) + 1;
      
      let widthPx = null;
      let heightPx = null;
      let spawnX = null;
      let spawnY = null;
      try {
        const dObj = JSON.parse(row.draft_data || "{}");
        if (dObj.width && dObj.height) {
          widthPx = dObj.width > 200 ? dObj.width : dObj.width * 32;
          heightPx = dObj.height > 200 ? dObj.height : dObj.height * 32;
        }
        if (dObj.playerSpawn) {
          spawnX = dObj.playerSpawn.x;
          spawnY = dObj.playerSpawn.y;
        }
        if (widthPx && heightPx) {
          if (!spawnX || !spawnY || spawnX >= widthPx || spawnY >= heightPx || spawnX < 16 || spawnY < 16) {
            spawnX = Math.floor(widthPx / 2);
            spawnY = Math.floor(heightPx / 2);
          }
        }
      } catch (e) {}

      await db.execute({
        sql: `UPDATE maps 
              SET published_data = draft_data, 
                  width = COALESCE(?, width), 
                  height = COALESCE(?, height), 
                  spawn_x = COALESCE(?, spawn_x), 
                  spawn_y = COALESCE(?, spawn_y), 
                  version = ?, 
                  updated_at = CURRENT_TIMESTAMP 
              WHERE id = ?`,
        args: [widthPx, heightPx, spawnX, spawnY, newVersion, req.params.id]
      });

      // Fase 2 (Item 2.9): Versionamento de mapas — grava snapshot em map_versions e mantém últimas 20 versões
      const versionId = `mv_${req.params.id}_v${newVersion}_${Date.now()}`;
      await db.execute({
        sql: `INSERT INTO map_versions (id, map_id, version, data, created_by) VALUES (?, ?, ?, ?, ?)`,
        args: [versionId, req.params.id, newVersion, row.draft_data || "{}", req.adminUser?.username || "admin"]
      });
      await db.execute({
        sql: `DELETE FROM map_versions WHERE map_id = ? AND id NOT IN (
                SELECT id FROM map_versions WHERE map_id = ? ORDER BY version DESC, created_at DESC LIMIT 20
              )`,
        args: [req.params.id, req.params.id]
      });

      if (gameEngine && gameEngine.mapManager) {
        await gameEngine.mapManager.syncWorldDataFromDB("publish", req.params.id);
      }
      if (gameEngine.io) {
        const updatedMap = gameEngine.mapManager.getMap(req.params.id);
        gameEngine.io.emit("map_collision_updated", {
          mapId: req.params.id,
          map: updatedMap?.data,
          mapScale: updatedMap?.mapScale || 1.0
        });
      }
      res.json({ ok: true, version: newVersion, versionId, message: `Mapa publicado com sucesso na versão ${newVersion}!` });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // Fase 2 (Item 2.9): Listar versões publicadas e fazer rollback de mapa
  router.get("/maps/:id/versions", checkAdminAuth, async (req, res) => {
    try {
      const rs = await db.execute({
        sql: "SELECT id, map_id, version, created_by, created_at FROM map_versions WHERE map_id = ? ORDER BY version DESC, created_at DESC LIMIT 20",
        args: [req.params.id]
      });
      res.json({ ok: true, versions: rs.rows });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post("/maps/:id/rollback", checkAdminAuth, async (req, res) => {
    try {
      const mapId = req.params.id;
      const { versionId, version } = req.body || {};
      const verRes = versionId
        ? await db.execute({ sql: "SELECT * FROM map_versions WHERE id = ? AND map_id = ? LIMIT 1", args: [versionId, mapId] })
        : await db.execute({ sql: "SELECT * FROM map_versions WHERE map_id = ? AND version = ? ORDER BY created_at DESC LIMIT 1", args: [mapId, Number(version)] });

      if (verRes.rows.length === 0) {
        return res.status(404).json({ ok: false, error: "Versão do mapa não encontrada para rollback." });
      }
      const snap = verRes.rows[0];
      // Fase 3.5 (Item D): Preserva colocações atuais de NPCs ao fazer rollback para snapshots antigos (pré-005)
      let restoredDataStr = snap.data || "{}";
      try {
        const curMapRes = await db.execute({ sql: "SELECT published_data, draft_data FROM maps WHERE id = ? LIMIT 1", args: [mapId] });
        const curRaw = curMapRes.rows[0]?.published_data || curMapRes.rows[0]?.draft_data || "{}";
        const curObj = JSON.parse(curRaw);
        const snapObj = JSON.parse(restoredDataStr);
        if (!Array.isArray(snapObj.spawns)) snapObj.spawns = [];
        const curNpcPlacements = (Array.isArray(curObj.spawns) ? curObj.spawns : []).filter((s) => s && (s.type === "npc" || s.npcId));
        const existingNpcIds = new Set(snapObj.spawns.filter((s) => s && (s.type === "npc" || s.npcId)).map((s) => s.npcId || s.id));
        for (const npcSp of curNpcPlacements) {
          const nid = npcSp.npcId || npcSp.id;
          if (!existingNpcIds.has(nid)) {
            snapObj.spawns.push(npcSp);
          }
        }
        restoredDataStr = JSON.stringify(snapObj);
      } catch (_) {}

      await db.execute({
        sql: `UPDATE maps SET draft_data = ?, published_data = ?, version = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        args: [restoredDataStr, restoredDataStr, snap.version, mapId]
      });
      if (gameEngine && gameEngine.mapManager) {
        await gameEngine.mapManager.syncWorldDataFromDB("publish", mapId);
        await gameEngine.mapManager.syncWorldDataFromDB("npcs", mapId);
      }

      // Fase 2.5 (Item F): Transmite colisão/spawns atualizados ao vivo e realoca jogadores dentro de bloco via findNearestWalkable
      const updatedMap = gameEngine?.mapManager?.getMap(mapId);
      if (gameEngine?.io && updatedMap) {
        gameEngine.io.emit("map_collision_updated", {
          mapId,
          map: updatedMap.data,
          mapScale: updatedMap.mapScale || 1.0
        });
      }
      let relocatedCount = 0;
      if (gameEngine?.players && gameEngine?.mapManager) {
        for (const p of gameEngine.players.values()) {
          if (p.mapId === mapId && gameEngine.mapManager.isBlocked(mapId, p.x, p.y)) {
            const safe = gameEngine.mapManager.findNearestWalkable(mapId, p.x, p.y, 20);
            p.x = safe.x;
            p.y = safe.y;
            if (typeof p.resetMovementBudget === "function") p.resetMovementBudget();
            if (gameEngine.io && p.socketId) {
              gameEngine.io.to(p.socketId).emit("correct_position", { x: p.x, y: p.y });
            }
            relocatedCount++;
          }
        }
      }

      res.json({
        ok: true,
        mapId,
        restoredVersion: snap.version,
        versionId: snap.id,
        relocatedPlayers: relocatedCount,
        message: `Mapa '${mapId}' restaurado para a versão ${snap.version}!${relocatedCount > 0 ? ` (${relocatedCount} jogador(es) realocado(s))` : ""}`
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // Fase 2 (Item 2.10 & 2.7): Status de storage (R2 vs local) e download de backup JSON completo
  router.get("/storage-status", checkAdminAuth, (_req, res) => {
    res.json({ ok: true, ...getStorageStatus() });
  });

  router.get("/backup/export", checkAdminAuth, async (_req, res) => {
    try {
      const data = await exportDatabaseBackupJson();
      const stamp = new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14);
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="witchermmo_backup_${stamp}.json"`);
      res.send(JSON.stringify(data));
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // Excluir Mapa do Mundo (Item 2.8: Bloqueia exclusão se houver referências ativas)
  router.delete("/maps/:id", checkAdminAuth, async (req, res) => {
    try {
      const mapId = req.params.id;
      const countRes = await db.execute("SELECT count(*) as c FROM maps");
      if ((countRes.rows[0]?.c || 0) <= 1) {
        return res.status(400).json({ ok: false, error: "Não é permitido excluir o único mapa do mundo." });
      }

      const mapMeta = await db.execute({ sql: "SELECT is_default_spawn FROM maps WHERE id = ? LIMIT 1", args: [mapId] });
      if (Number(mapMeta.rows[0]?.is_default_spawn) === 1) {
        return res.status(409).json({ ok: false, error: `Não é possível excluir '${mapId}': mapa é o spawn padrão (is_default_spawn=1).` });
      }

      const refs = [];
      const chars = await db.execute({ sql: "SELECT COUNT(*) as c FROM characters WHERE map_id = ?", args: [mapId] });
      if (Number(chars.rows[0]?.c || 0) > 0) refs.push(`characters (${chars.rows[0].c})`);
      const wb = await db.execute({ sql: "SELECT COUNT(*) as c FROM world_bosses WHERE map_id = ?", args: [mapId] });
      if (Number(wb.rows[0]?.c || 0) > 0) refs.push(`world_bosses (${wb.rows[0].c})`);
      if (refs.length > 0) {
        return res.status(409).json({ ok: false, error: `Não é possível excluir o mapa '${mapId}': em uso em ${refs.join(", ")}.` });
      }

      await db.execute({ sql: "DELETE FROM maps WHERE id = ?", args: [mapId] });
      await gameEngine.mapManager.loadAllMaps();
      res.json({ ok: true, message: `Mapa '${mapId}' excluído do mundo com sucesso!` });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // Tornar Ponto Inicial / Spawn Principal do Jogo
  router.put("/maps/:id/set-default-spawn", checkAdminAuth, async (req, res) => {
    try {
      const mapId = req.params.id;
      const exists = await db.execute({ sql: "SELECT id, name, spawn_x, spawn_y FROM maps WHERE id = ? LIMIT 1", args: [mapId] });
      if (exists.rows.length === 0) return res.status(404).json({ ok: false, error: "Mapa não encontrado." });

      await db.execute("UPDATE maps SET is_default_spawn = 0");
      await db.execute({ sql: "UPDATE maps SET is_default_spawn = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?", args: [mapId] });

      await gameEngine.mapManager.loadAllMaps();
      res.json({ ok: true, message: `O mapa '${exists.rows[0].name}' agora é o Ponto Inicial (Spawn Principal) do jogo!` });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // Forçar Teletransporte de TODOS os jogadores online para um mapa específico
  router.post("/maps/:id/teleport-all", checkAdminAuth, async (req, res) => {
    try {
      const mapId = req.params.id;
      const targetMap = gameEngine.mapManager.getMap(mapId);
      if (!targetMap) {
        return res.status(404).json({ ok: false, error: `Mapa '${mapId}' não encontrado.` });
      }

      // Calcula centro ou spawn livre de colisão
      const w = (targetMap.data && targetMap.data.width) || Math.ceil((targetMap.width || 1600) / 32);
      const h = (targetMap.data && targetMap.data.height) || Math.ceil((targetMap.height || 1280) / 32);
      const cols = (targetMap.data && targetMap.data.layers && targetMap.data.layers.collision) || [];

      let centerTx = Math.floor(w / 2);
      let centerTy = Math.floor(h / 2);

      let foundX = centerTx;
      let foundY = centerTy;
      let found = false;
      for (let r = 0; r < Math.max(w, h); r++) {
        for (let dx = -r; dx <= r; dx++) {
          for (let dy = -r; dy <= r; dy++) {
            const tx = centerTx + dx;
            const ty = centerTy + dy;
            if (tx >= 1 && tx < w - 1 && ty >= 1 && ty < h - 1) {
              const idx = ty * w + tx;
              if (cols[idx] === 0 || cols[idx] === undefined) {
                foundX = tx;
                foundY = ty;
                found = true;
                break;
              }
            }
          }
          if (found) break;
        }
        if (found) break;
      }

      const maxMapW = (targetMap.width && targetMap.width > 200) ? targetMap.width : (w * 32);
      const maxMapH = (targetMap.height && targetMap.height > 200) ? targetMap.height : (h * 32);
      const spawnX = (targetMap.spawnX && targetMap.spawnX >= 16 && targetMap.spawnX < maxMapW) ? targetMap.spawnX : (foundX * 32 + 16);
      const spawnY = (targetMap.spawnY && targetMap.spawnY >= 16 && targetMap.spawnY < maxMapH) ? targetMap.spawnY : (foundY * 32 + 16);

      let count = 0;
      if (gameEngine.players && gameEngine.players.size > 0) {
        for (const [socketId, player] of gameEngine.players.entries()) {
          const oldMapId = player.mapId;
          const socket = gameEngine.io ? gameEngine.io.sockets.sockets.get(socketId) : null;
          if (socket) {
            socket.leave(oldMapId);
            socket.to(oldMapId).emit("player_left", player.id);
          }

          player.mapId = targetMap.id;
          player.x = spawnX;
          player.y = spawnY;
          player.spawnProtectionUntil = Date.now() + 5000;

          if (socket) {
            socket.join(targetMap.id);
            socket.emit("fast_travel_success", {
              player: player.toSnapshot(),
              map: {
                id: targetMap.id,
                name: targetMap.name,
                version: targetMap.version,
                ...targetMap.data
              }
            });
          }

          try {
            await db.execute({
              sql: "UPDATE characters SET map_id = ?, pos_x = ?, pos_y = ? WHERE id = ?",
              args: [targetMap.id, spawnX, spawnY, player.id]
            });
          } catch (e) {
            console.error("[TeleportAll] Erro ao persistir posição:", e);
          }
          count++;
        }
      }

      if (gameEngine.io) {
        gameEngine.io.emit("chat_message", {
          sender: "[ADMIN]",
          text: `⚡ Todos os jogadores foram reunidos e teletransportados para ${targetMap.name}!`,
          channel: "system",
          time: new Date().toLocaleTimeString()
        });
      }

      res.json({
        ok: true,
        count,
        message: `${count} jogador(es) online foram teletransportados para o mapa '${targetMap.name}'!`
      });
    } catch (err) {
      console.error("[TeleportAll] Erro:", err);
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // CONFIGURAÇÃO DOS 24 TEMAS DE AMBIENTAÇÃO OFICIAIS DO THE WITCHER (6 CATEGORIAS)
  const WITCHER_LORE_THEMES = {
    // 1. Skellige e Clima Frio
    skellige_snow_peak: {
      category: "Skellige & Frio",
      name: "Montanha Nevada / Pico Gelado",
      baseGround: 3344, // Neve espessa autotile
      pathTile: 3360,   // Trilha na neve
      waterTile: 2432,  // Gelo / águas gélidas
      wallTile: 5888,   // Rochas escuras
      roofTile: 4400,   // Telhado de montanha
      decorProps: [1540, 1542, 24],
      monsters: ["m_werewolf", "m_ghoul"],
      ambient: "skellige_cold",
      bgm: "skellige_theme",
      desc: "Neve espessa, rochas escuras, pinheiros congelados e abismos perigosos."
    },
    skellige_viking_village: {
      category: "Skellige & Frio",
      name: "Vila Viking / Porto de Skellige",
      baseGround: 2816, // Grama costeira
      pathTile: 2864,   // Caminho de terra
      waterTile: 2048,  // Mar / Fiorde
      wallTile: 5984,   // Madeira escura
      roofTile: 4496,   // Palha / grama no teto
      decorProps: [30, 31, 24],
      monsters: ["m_werewolf", "m_drowner"],
      ambient: "skellige_coastal",
      bgm: "skellige_theme",
      desc: "Casas de madeira escura com telhados de palha e grama, drakkars no porto e fogueiras."
    },
    skellige_fjord: {
      category: "Skellige & Frio",
      name: "Fiorde / Costa Rochosa",
      baseGround: 2816,
      pathTile: 1536,
      waterTile: 2048,
      wallTile: 5888,
      roofTile: 4400,
      decorProps: [24, 25, 26],
      monsters: ["m_drowner", "m_griffin"],
      ambient: "skellige_wind",
      bgm: "skellige_theme",
      desc: "Penhascos altos e escuros, mar agitado, ondas batendo em pedras e névoa costeira."
    },
    skellige_shipwreck: {
      category: "Skellige & Frio",
      name: "Cemitério de Navios (Undvik)",
      baseGround: 3248, // Areia cinza / cascalho
      pathTile: 3344,   // Gelo fino
      waterTile: 2048,
      wallTile: 5984,   // Cascos de navios naufragados
      roofTile: 4400,
      decorProps: [24, 30, 31],
      monsters: ["m_drowner", "m_ghoul"],
      ambient: "undvik_haunted",
      bgm: "skellige_theme",
      desc: "Cascos de navios naufragados e quebrados encalhados no gelo ou na areia cinza."
    },

    // 2. Toussaint (Blood and Wine)
    toussaint_vineyard: {
      category: "Toussaint",
      name: "Vinhedo / Fazenda de Uvas",
      baseGround: 2816, // Terra dourada
      pathTile: 2864,   // Trilha de vinhedo
      waterTile: 2048,
      wallTile: 6080,   // Muros de pedra clara
      roofTile: 4592,   // Telhas terracota
      decorProps: [24, 25, 30],
      monsters: ["m_endriuga", "m_nekker"],
      ambient: "toussaint_sunny",
      bgm: "toussaint_theme",
      desc: "Fileiras de parreiras, muros de pedra clara, tonéis de vinho e terra avermelhada."
    },
    toussaint_beauclair: {
      category: "Toussaint",
      name: "Cidade de Conto de Fadas (Beauclair)",
      baseGround: 3296, // Mármore claro
      pathTile: 1536,   // Calçamento nobre
      waterTile: 2048,  // Chafariz
      wallTile: 6080,   // Palácios renascentistas
      roofTile: 4592,   // Torres pontudas azuis e douradas
      decorProps: [30, 31, 24],
      monsters: ["m_ghoul"],
      ambient: "toussaint_city",
      bgm: "toussaint_theme",
      desc: "Palácios com torres pontudas coloridas (azul e dourado), praças de mármore e estátuas."
    },
    toussaint_royal_garden: {
      category: "Toussaint",
      name: "Jardim Real / Labirinto de Sebes",
      baseGround: 2816, // Grama impecável
      pathTile: 1536,   // Caminho de cascalho
      waterTile: 2048,
      wallTile: 5888,   // Sebes verdes altas
      roofTile: 4400,
      decorProps: [24, 25, 30],
      monsters: ["m_endriuga"],
      ambient: "toussaint_garden",
      bgm: "toussaint_theme",
      desc: "Sebes verdes altas e geométricas, caminhos floridos, fontes de água límpida e pérgolas."
    },
    toussaint_fables: {
      category: "Toussaint",
      name: "Terra das Mil Fábulas",
      baseGround: 3392,
      pathTile: 2864,   // Estrada de tijolos amarelos
      waterTile: 2048,
      wallTile: 6080,
      roofTile: 4592,
      decorProps: [24, 25, 26],
      monsters: ["m_werewolf", "m_nekker"],
      ambient: "fables_dream",
      bgm: "toussaint_theme",
      desc: "Estrada de tijolos amarelos, cogumelos gigantes, flores surreais e castelo nas nuvens."
    },

    // 3. Urbanos Específicos (Novigrad & Oxenfurt)
    novigrad_port: {
      category: "Urbanos Específicos",
      name: "Porto / Docas Medievais",
      baseGround: 2960, // Tábuas do cais
      pathTile: 3296,   // Paralelepípedo
      waterTile: 2048,  // Mar / canal
      wallTile: 5888,   // Armazéns de pedra
      roofTile: 4400,   // Ardósia escura
      decorProps: [30, 31, 24],
      monsters: ["m_drowner", "m_ghoul"],
      ambient: "novigrad_port",
      bgm: "novigrad_theme",
      desc: "Guindastes de madeira, armazéns de pedra, barris empilhados e passarelas sobre a água."
    },
    novigrad_slums: {
      category: "Urbanos Específicos",
      name: "Favela / Becos Pobres (Os Pedaços)",
      baseGround: 2864, // Lama no chão
      pathTile: 2816,
      waterTile: 2048,
      wallTile: 5984,   // Cabanas de madeira podre amontoadas
      roofTile: 4496,   // Palha podre
      decorProps: [30, 31, 24],
      monsters: ["m_ghoul", "m_drowner"],
      ambient: "novigrad_slums",
      bgm: "novigrad_theme",
      desc: "Cabanas de madeira podre amontoadas, fogueiras em barris, lama e ruelas estreitas."
    },
    novigrad_sewer: {
      category: "Urbanos Específicos",
      name: "Esgoto Urbano",
      baseGround: 1536, // Pedra com lodo verde
      pathTile: 1540,
      waterTile: 2240,  // Água fétida
      wallTile: 5888,   // Túneis abobadados
      roofTile: 4400,
      decorProps: [30, 31, 24],
      monsters: ["m_drowner", "m_ghoul"],
      ambient: "sewer_drip",
      bgm: "dungeon_theme",
      desc: "Túneis de pedra escura com lodo verde, canais de água fétida e grades de ferro enferrujadas."
    },
    novigrad_market: {
      category: "Urbanos Específicos",
      name: "Praça do Mercado / Feira",
      baseGround: 3296, // Paralelepípedo
      pathTile: 1536,
      waterTile: 2048,
      wallTile: 5888,
      roofTile: 4400,
      decorProps: [30, 31, 24],
      monsters: ["m_ghoul"],
      ambient: "novigrad_crowd",
      bgm: "novigrad_theme",
      desc: "Tendas de tecido colorido, bancas de frutas e peixes, carroças e postes de luz de ferro."
    },

    // 4. Rurais, Sombrios & Ruínas (Velen & Pomar Branco)
    velen_cemetery: {
      category: "Velen & Pomar Branco",
      name: "Cemitério / Cripta",
      baseGround: 2864, // Terra revirada
      pathTile: 1536,
      waterTile: 2048,
      wallTile: 5888,   // Muros e criptas
      roofTile: 4400,
      decorProps: [24, 30, 31],
      monsters: ["m_ghoul", "m_werewolf"],
      ambient: "velen_cemetery",
      bgm: "spooky_theme",
      desc: "Lápides tortas, túmulos abertos com ossos, estátuas quebradas e árvores retorcidas."
    },
    velen_elven_ruins: {
      category: "Velen & Pomar Branco",
      name: "Ruínas Élficas",
      baseGround: 1536, // Mármore antigo
      pathTile: 2816,   // Hera e musgo
      waterTile: 2048,
      wallTile: 6080,   // Colunas élficas
      roofTile: 4400,
      decorProps: [24, 25, 30],
      monsters: ["m_leshen", "m_griffin"],
      ambient: "elven_mystic",
      bgm: "the_witcher_theme",
      desc: "Colunas de mármore quebradas cobertas de hera, portais antigos e inscrições mágicas."
    },
    velen_military_camp: {
      category: "Velen & Pomar Branco",
      name: "Acampamento Militar (Nilfgaard/Redânia)",
      baseGround: 2864, // Terra batida
      pathTile: 2816,
      waterTile: 2048,
      wallTile: 5984,   // Paliçadas de troncos
      roofTile: 4496,   // Tendas militares
      decorProps: [30, 31, 24],
      monsters: ["m_ghoul", "m_nekker"],
      ambient: "military_drums",
      bgm: "the_witcher_theme",
      desc: "Tendas militares, fogueiras, paliçadas de madeira pontiaguda e armaduras em suportes."
    },
    velen_mine: {
      category: "Velen & Pomar Branco",
      name: "Mina Abandonada",
      baseGround: 1536, // Piso rochoso
      pathTile: 1540,   // Trilhos enferrujados
      waterTile: 2048,
      wallTile: 5888,   // Paredes brutas de rocha
      roofTile: 4400,
      decorProps: [30, 31, 24],
      monsters: ["m_endriuga", "m_nekker"],
      ambient: "mine_depths",
      bgm: "dungeon_theme",
      desc: "Trilhos enferrujados, carrinhos caídos, suportes de madeira escorando o teto e estalagmites."
    },
    velen_crookback_bog: {
      category: "Velen & Pomar Branco",
      name: "Pântano de Bruxas / Floresta Amaldiçoada",
      baseGround: 2912, // Lama escura
      pathTile: 2960,   // Passadiço de troncos
      waterTile: 2048,  // Águas paradas escuras
      wallTile: 5984,   // Palafitas
      roofTile: 4496,   // Palha podre
      decorProps: [24, 30, 31],
      monsters: ["m_leshen", "m_drowner"],
      ambient: "velen_bog",
      bgm: "swamp_theme",
      desc: "Árvores retorcidas, névoa densa, águas paradas, cabanas em palafitas e crânios pendurados."
    },
    pomar_lake: {
      category: "Velen & Pomar Branco",
      name: "Lago / Margem de Rio",
      baseGround: 2816, // Grama
      pathTile: 3248,   // Margem arenosa
      waterTile: 2048,  // Lago cristalino
      wallTile: 5984,
      roofTile: 4496,
      decorProps: [24, 30, 31],
      monsters: ["m_drowner", "m_nekker"],
      ambient: "pomar_peaceful",
      bgm: "the_witcher_theme",
      desc: "Margem arenosa, juncos altos, barco de pesca a remo na beira e pedras polidas pela água."
    },

    // 5. Interiores Específicos
    interior_alchemy_tower: {
      category: "Interiores Específicos",
      name: "Laboratório de Alquimia / Torre de Mago",
      baseGround: 1536,
      pathTile: 3392,   // Círculo mágico
      waterTile: 2048,
      wallTile: 5888,
      roofTile: 4400,
      decorProps: [30, 31, 24],
      monsters: ["m_ghoul"],
      ambient: "alchemy_magic",
      bgm: "the_witcher_theme",
      desc: "Prateleiras cheias de frascos e livros, mesa de alquimia com fogo e círculo mágico no chão."
    },
    interior_forge: {
      category: "Interiores Específicos",
      name: "Forja / Ferraria",
      baseGround: 1536, // Pedra fuliginosa
      pathTile: 1540,
      waterTile: 2048,
      wallTile: 5888,
      roofTile: 4400,
      decorProps: [30, 31, 24],
      monsters: ["m_ghoul"],
      ambient: "forge_hammer",
      bgm: "the_witcher_theme",
      desc: "Fornalha brilhando em brasa, bigorna com martelo, baldes de têmpera e suportes de armas."
    },
    interior_temple: {
      category: "Interiores Específicos",
      name: "Templo / Igreja",
      baseGround: 3296, // Mosaico cerimonial
      pathTile: 1536,
      waterTile: 2048,
      wallTile: 6080,
      roofTile: 4400,
      decorProps: [30, 31, 24],
      monsters: ["m_ghoul"],
      ambient: "temple_chants",
      bgm: "the_witcher_theme",
      desc: "Vitrais coloridos, altar cerimonial com velas, bancos de madeira em fileiras e mosaicos."
    },
    interior_oxenfurt_library: {
      category: "Interiores Específicos",
      name: "Biblioteca / Universidade de Oxenfurt",
      baseGround: 2960, // Madeira nobre
      pathTile: 3392,   // Tapete vermelho
      waterTile: 2048,
      wallTile: 5888,
      roofTile: 4400,
      decorProps: [30, 31, 24],
      monsters: ["m_ghoul"],
      ambient: "library_whispers",
      bgm: "the_witcher_theme",
      desc: "Estantes gigantes com escadas de correr, mesas com pergaminhos e tapetes vermelhos."
    },
    interior_bathhouse: {
      category: "Interiores Específicos",
      name: "Casa de Banhos / Bordel (Passiflora)",
      baseGround: 3296, // Azulejos elegantes
      pathTile: 3392,
      waterTile: 2048,  // Piscinas termais
      wallTile: 6080,
      roofTile: 4592,
      decorProps: [30, 31, 24],
      monsters: ["m_ghoul"],
      ambient: "bathhouse_steam",
      bgm: "novigrad_theme",
      desc: "Piscinas termais com vapor subindo, cortinas de seda vermelha/dourada e divãs no chão."
    },
    interior_ship_deck: {
      category: "Interiores Específicos",
      name: "Interior / Convés de Navio",
      baseGround: 2960, // Convés de madeira
      pathTile: 1536,
      waterTile: 2048,  // Mar ao redor
      wallTile: 5984,
      roofTile: 4400,
      decorProps: [30, 31, 24],
      monsters: ["m_drowner"],
      ambient: "ship_waves",
      bgm: "skellige_theme",
      desc: "Mastros com cordas e velas, leme entalhado, canhões amarrados e escotilhas para o porão."
    },

    // 6. Sobrenaturais & Dimensões
    dimension_desert: {
      category: "Dimensões Sobrenaturais",
      name: "Deserto Alienígena (Ddiddiwedht)",
      baseGround: 3248, // Areia vermelha
      pathTile: 3392,
      waterTile: 2048,
      wallTile: 5888,
      roofTile: 4400,
      decorProps: [24, 25, 26],
      monsters: ["m_endriuga", "m_leshen"],
      ambient: "desert_otherworldly",
      bgm: "spooky_theme",
      desc: "Areia avermelhada, plantas tentaculares alienígenas, rochas flutuantes e céu roxo."
    },
    dimension_white_frost: {
      category: "Dimensões Sobrenaturais",
      name: "Mundo da Geada Branca",
      baseGround: 3344, // Gelo profundo
      pathTile: 3360,
      waterTile: 2432,  // Mar congelado
      wallTile: 5888,
      roofTile: 4400,
      decorProps: [24, 25, 26],
      monsters: ["m_werewolf", "m_ghoul"],
      ambient: "white_frost_blizzard",
      bgm: "spooky_theme",
      desc: "Tudo coberto por gelo azul profundo, nevasca constante e pilares de gelo afiados."
    },
    dimension_haunted_mansion: {
      category: "Dimensões Sobrenaturais",
      name: "Mansão Assombrada (Von Everec)",
      baseGround: 2960, // Assoalho quebrado
      pathTile: 1536,
      waterTile: 2048,
      wallTile: 5888,
      roofTile: 4400,
      decorProps: [30, 31, 24],
      monsters: ["m_ghoul", "m_werewolf"],
      ambient: "haunted_mansion",
      bgm: "spooky_theme",
      desc: "Quartos decrépitos cobertos por lençóis, retratos assombrados, espelhos quebrados e rosas pretas."
    }
  };

  // FUNÇÃO MESTRA: CORRIGIR MAPA COM IA (AI MAP DOCTOR)
  function repairMapDataWithAI(mapData) {
    const w = mapData.width || 32;
    const h = mapData.height || 24;
    const total = w * h;

    if (!mapData.layers) mapData.layers = {};
    if (!mapData.layers.ground) mapData.layers.ground = new Array(total).fill(2816);
    if (!mapData.layers.decor) mapData.layers.decor = new Array(total).fill(-1);
    if (!mapData.layers.over) mapData.layers.over = new Array(total).fill(-1);
    if (!mapData.layers.collision) mapData.layers.collision = new Array(total).fill(0);

    const ground = mapData.layers.ground;
    const decor = mapData.layers.decor;
    const over = mapData.layers.over;
    const collision = mapData.layers.collision;

    let roofsFixed = 0;
    let wallsFixed = 0;
    let waterFixed = 0;
    let stripesCleaned = 0;
    let bridgesCleaned = 0;
    let propsRemovedFromRoofs = 0;
    let collisionsRecalculated = 0;

    // Frequência de chão para restaurar piso base limpo (A2)
    const groundFreq = {};
    for (let i = 0; i < total; i++) {
      const t = ground[i];
      if (t >= 2816 && t < 4352) {
        groundFreq[t] = (groundFreq[t] || 0) + 1;
      }
    }
    let baseGround = 2816; // Grama padrão
    let maxFreq = 0;
    for (const [t, freq] of Object.entries(groundFreq)) {
      if (freq > maxFreq) {
        maxFreq = freq;
        baseGround = parseInt(t, 10);
      }
    }

    // 1. SEPARAÇÃO ESTRUTURAL DE CAMADAS
    // A1 (2048..2815) = Água / Quedas d'água -> GROUND
    // A2 (2816..4351) = Solos / Calçamentos -> GROUND
    // A3 Top (4352..5119) = Roofs (Overhead) -> OVER
    // A3 Bottom (5120..5887) = Building Exterior Walls (Decor) -> DECOR
    // A4 (5888..8191) = Walls (Decor) -> DECOR
    // B..E Props (0..1023): Move objetos de chão para decor e copas para over
    for (let idx = 0; idx < total; idx++) {
      const g = ground[idx];
      const d = decor[idx];
      const o = over[idx];

      // Roofs (4352..5119): devem estar estritamente na camada OVER
      if (g >= 4352 && g < 5120) {
        over[idx] = g;
        ground[idx] = baseGround;
        roofsFixed++;
      }
      if (d >= 4352 && d < 5120) {
        over[idx] = d;
        decor[idx] = -1;
        roofsFixed++;
      }

      // Walls (A3 bottom 5120..5887, ou A4 5888..8191): devem estar em DECOR
      if (g >= 5120 && g <= 8191) {
        decor[idx] = g;
        ground[idx] = baseGround;
        wallsFixed++;
      }
      // Se parede foi erroneamente colocada em over, move para decor
      if (o >= 5120 && o <= 8191) {
        decor[idx] = o;
        over[idx] = -1;
        wallsFixed++;
      }

      // Se chão contém props de folha B/C/D (ex: tendas, árvores, janelas, estátuas)
      if (g > 0 && g < 1536) {
        if (decor[idx] === -1) {
          decor[idx] = g;
        }
        ground[idx] = baseGround;
      }

      // Se há um telhado em over, NUNCA permitir props (estátuas, fogueiras, baús, tendas) flutuando no telhado em decor
      if (over[idx] >= 4352 && over[idx] < 5120) {
        if (decor[idx] > 0 && decor[idx] < 1536) {
          decor[idx] = -1;
          propsRemovedFromRoofs++;
        }
      }

      if (ground[idx] >= 2048 && ground[idx] < 2816) {
        waterFixed++;
      }
    }

    // 2. DESOBSTRUÇÃO DE PONTES, ESCADAS E CAMINHOS PRINCIPAIS
    // Pontes: 1580..1600 (tábuas de madeira), 2864..2900 (trilha de pedra/terra), ou decor 1536..1663
    // Escadas: 1536..1550
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = y * w + x;
        const g = ground[idx];
        const d = decor[idx];
        const isBridge = (g >= 1580 && g <= 1600) || (d >= 1536 && d <= 1663);
        const isStairs = (g >= 1536 && g <= 1550) || (d >= 1536 && d <= 1550);

        if (isBridge || isStairs) {
          // Desobstrui a passagem: remove tendas, árvores, barris, paredes e estátuas que caíram no meio da ponte
          if (decor[idx] > 0 && decor[idx] !== 1537 && !(decor[idx] >= 1580 && decor[idx] <= 1600)) {
            // Se for obstáculo sólido (tenda, árvore, estátua, caixa)
            decor[idx] = -1;
            bridgesCleaned++;
          }
          // Remove telhados cortando pontes ou escadas
          if (over[idx] > 0) {
            over[idx] = -1;
          }
          // Ponte sobre terra sem água por perto: restaura chão padrão se for anomalia de madeira isolada
          if (isBridge) {
            let hasWaterNearby = false;
            for (let dy = -3; dy <= 3; dy++) {
              for (let dx = -3; dx <= 3; dx++) {
                const ny = y + dy;
                const nx = x + dx;
                if (ny >= 0 && ny < h && nx >= 0 && nx < w) {
                  const tg = ground[ny * w + nx];
                  if (tg >= 2048 && tg < 2816) {
                    hasWaterNearby = true;
                    break;
                  }
                }
              }
              if (hasWaterNearby) break;
            }
            if (!hasWaterNearby && g >= 1580 && g <= 1600) {
              ground[idx] = baseGround;
              bridgesCleaned++;
            }
          }
        }
      }
    }

    // 3. CORREÇÃO DE REPETIÇÕES HORIZONTAIS ANÔMALAS (Janelas, Portas, Arcos em fila contínua)
    const facadeAnomalyTiles = [808, 142, 134, 716, 729, 737, 745, 753, 817, 825, 837, 838, 845, 846, 853, 854, 3904, 3905, 3907, 3909, 3911, 3913];
    for (const layerName of ["decor", "over", "ground"]) {
      const targetLayer = mapData.layers[layerName];
      for (let y = 0; y < h; y++) {
        let x = 0;
        while (x < w) {
          const t = targetLayer[y * w + x];
          if (facadeAnomalyTiles.includes(t) || (t >= 700 && t <= 860)) {
            let startX = x;
            while (x < w && (facadeAnomalyTiles.includes(targetLayer[y * w + x]) || (targetLayer[y * w + x] >= 700 && targetLayer[y * w + x] <= 860))) {
              x++;
            }
            const len = x - startX;
            // Se repetiu mais de 2 vezes consecutivas, mantém apenas 1 ou 2 espaçadas e limpa o resto
            if (len >= 3) {
              const keep1 = startX;
              const keep2 = x - 1;
              for (let k = startX; k < x; k++) {
                if (k !== keep1 && k !== keep2) {
                  targetLayer[y * w + k] = (layerName === "ground") ? baseGround : -1;
                  stripesCleaned++;
                }
              }
            }
          } else {
            x++;
          }
        }
      }
    }

    // 4. LIMPEZA DE POÇAS DE ÁGUA ISOLADAS (1x1 ou 1x2 em terra seca)
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * w + x;
        if (ground[idx] >= 2048 && ground[idx] < 2816) {
          let waterNeighbors = 0;
          if (ground[(y - 1) * w + x] >= 2048 && ground[(y - 1) * w + x] < 2816) waterNeighbors++;
          if (ground[(y + 1) * w + x] >= 2048 && ground[(y + 1) * w + x] < 2816) waterNeighbors++;
          if (ground[y * w + (x - 1)] >= 2048 && ground[y * w + (x - 1)] < 2816) waterNeighbors++;
          if (ground[y * w + (x + 1)] >= 2048 && ground[y * w + (x + 1)] < 2816) waterNeighbors++;
          // Se for uma poça isolada cercada por terra, remove
          if (waterNeighbors <= 1) {
            ground[idx] = baseGround;
            waterFixed++;
          }
        }
      }
    }

    // 5. RECÁLCULO PRECISO DE COLISÕES
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = y * w + x;
        const g = ground[idx];
        const d = decor[idx];
        const o = over[idx];

        const isWater = (g >= 2048 && g < 2816);
        const isWall = (d >= 5120 && d <= 8191);
        const isRoof = (o >= 4352 && o < 5120);

        // Pontes sobre água
        const isBridge = (d >= 1536 && d <= 1663) || (g >= 1580 && g <= 1600) || (g >= 2864 && g <= 2900);
        // Escada transitável
        const isStairs = (d >= 1536 && d <= 1550) || (g >= 1536 && g <= 1550);
        // Porta ou entrada
        const isDoor = (d === 30 || d === 31 || d === 1537);
        // Props sólidos (árvores, cercas, mesas, pedras grandes)
        const isSolidDecor = (d > 0 && !isDoor && !isBridge && !isStairs);

        let col = 0;
        if (isWater) {
          col = isBridge ? 0 : 1;
        } else if (isWall) {
          col = isDoor ? 0 : 1;
        } else if (isSolidDecor) {
          col = 1;
        } else {
          col = 0;
        }

        // Telhado na camada Over: passável por baixo se não houver parede
        if (isRoof && !isWall && !isWater) {
          col = 0;
        }

        // Pontes e escadas são sempre livres
        if (isBridge || isStairs) {
          col = 0;
        }

        collision[idx] = col;
        collisionsRecalculated++;
      }
    }

    // 6. GARANTIR PONTO DE SPAWN SEGURO E DESOBSTRUÍDO
    const isParallax = !!(mapData.backgroundImage || mapData.bgImage);
    if (isParallax) {
      // Para mapas Parallax: calibra bordas externas sólidas (1) e valida grade
      for (let cy = 0; cy < h; cy++) {
        for (let cx = 0; cx < w; cx++) {
          if (cx === 0 || cx === w - 1 || cy === 0 || cy === h - 1) {
            if (collision[cy * w + cx] !== 1) {
              collision[cy * w + cx] = 1;
              collisionsRecalculated++;
            }
          }
        }
      }
    }

    let spawnTx = Math.floor(w / 2);
    let spawnTy = Math.floor(h / 2);
    let spawnIdx = spawnTy * w + spawnTx;

    if (collision[spawnIdx] !== 0) {
      let found = false;
      for (let r = 1; r < Math.max(w, h); r++) {
        for (let dy = -r; dy <= r; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            const tx = spawnTx + dx;
            const ty = spawnTy + dy;
            if (tx >= 1 && tx < w - 1 && ty >= 1 && ty < h - 1) {
              const testIdx = ty * w + tx;
              const isWalkable = isParallax ? (collision[testIdx] === 0) : (collision[testIdx] === 0 && ground[testIdx] >= 2816);
              if (isWalkable) {
                spawnTx = tx;
                spawnTy = ty;
                found = true;
                break;
              }
            }
          }
          if (found) break;
        }
        if (found) break;
      }
    }

    mapData.playerSpawn = {
      x: spawnTx * 32 + 16,
      y: spawnTy * 32 + 16,
      tileX: spawnTx,
      tileY: spawnTy
    };

    return {
      map: mapData,
      stats: {
        roofsFixed,
        wallsFixed,
        waterFixed,
        stripesCleaned,
        bridgesCleaned,
        propsRemovedFromRoofs,
        collisionsRecalculated,
        spawn: mapData.playerSpawn
      }
    };
  }

  // ENDPOINT: CORRIGIR MAPA ATIVO COM IA (AI MAP DOCTOR)
  router.post("/maps/repair-ai", checkAdminAuth, async (req, res) => {
    try {
      const { mapData, id } = req.body;
      let targetData = mapData;
      let mapId = id;

      if (!targetData && mapId) {
        const dbRes = await db.execute({ sql: "SELECT id, draft_data, published_data FROM maps WHERE id = ? LIMIT 1", args: [mapId] });
        if (dbRes.rows.length === 0) return res.status(404).json({ ok: false, error: "Mapa não encontrado." });
        targetData = JSON.parse(dbRes.rows[0].draft_data || dbRes.rows[0].published_data);
      }

      if (!targetData) {
        return res.status(400).json({ ok: false, error: "Nenhum dado de mapa fornecido para reparo." });
      }

      const repairResult = repairMapDataWithAI(targetData);

      // Salva rascunho e publicação sincronizados no banco de dados e recarrega MapManager
      if (mapId) {
        const updatedStr = JSON.stringify(repairResult.map);
        const wPx = repairResult.map.width > 200 ? repairResult.map.width : repairResult.map.width * 32;
        const hPx = repairResult.map.height > 200 ? repairResult.map.height : repairResult.map.height * 32;
        await db.execute({
          sql: `UPDATE maps 
                SET draft_data = ?, 
                    published_data = ?, 
                    width = ?, 
                    height = ?, 
                    spawn_x = ?, 
                    spawn_y = ?, 
                    updated_at = CURRENT_TIMESTAMP 
                WHERE id = ?`,
          args: [updatedStr, updatedStr, wPx, hPx, repairResult.map.playerSpawn.x, repairResult.map.playerSpawn.y, mapId]
        });
        await gameEngine.mapManager.loadAllMaps();
      }

      res.json({
        ok: true,
        repairedMap: repairResult.map,
        stats: repairResult.stats,
        message: `🩺 Mapa corrigido com sucesso! (${repairResult.stats.roofsFixed} telhados em cobertura, ${repairResult.stats.wallsFixed} paredes em decor, ${repairResult.stats.bridgesCleaned || 0} pontes limpas, colisões 100% calibradas para MMO).`
      });
    } catch (err) {
      console.error("[Map Repair Error]", err);
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post("/maps/:id/repair-ai", checkAdminAuth, async (req, res) => {
    try {
      const mapId = req.params.id;
      const dbRes = await db.execute({ sql: "SELECT id, draft_data, published_data FROM maps WHERE id = ? LIMIT 1", args: [mapId] });
      if (dbRes.rows.length === 0) return res.status(404).json({ ok: false, error: "Mapa não encontrado." });

      const targetData = JSON.parse(dbRes.rows[0].draft_data || dbRes.rows[0].published_data);
      const repairResult = repairMapDataWithAI(targetData);

      const updatedStr = JSON.stringify(repairResult.map);
      const wPx = repairResult.map.width > 200 ? repairResult.map.width : repairResult.map.width * 32;
      const hPx = repairResult.map.height > 200 ? repairResult.map.height : repairResult.map.height * 32;
      await db.execute({
        sql: `UPDATE maps 
              SET draft_data = ?, 
                  published_data = ?, 
                  width = ?, 
                  height = ?, 
                  spawn_x = ?, 
                  spawn_y = ?, 
                  updated_at = CURRENT_TIMESTAMP 
              WHERE id = ?`,
        args: [updatedStr, updatedStr, wPx, hPx, repairResult.map.playerSpawn.x, repairResult.map.playerSpawn.y, mapId]
      });
      await gameEngine.mapManager.loadAllMaps();

      res.json({
        ok: true,
        repairedMap: repairResult.map,
        stats: repairResult.stats,
        message: `🩺 Mapa corrigido com sucesso! (${repairResult.stats.roofsFixed} telhados em cobertura, ${repairResult.stats.wallsFixed} paredes em decor, ${repairResult.stats.bridgesCleaned || 0} pontes limpas, colisões 100% calibradas para MMO).`
      });
    } catch (err) {
      console.error("[Map Repair Error]", err);
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // GERADOR DE MAPAS COM IA (GEMINI API + AUTOTILE PROCEDURAL SYNTHESIS - 24 BIOMAS DO WITCHER)
  // =========================================================================
  // RENDERIZADOR DETERMINÍSTICO DE MAPAS A PARTIR DE BLUEPRINTS (IA GEMINI)
  // =========================================================================
  function renderBlueprintToMap(blueprint, w, h, loreTheme) {
    const totalTiles = w * h;
    const ground = new Array(totalTiles).fill(loreTheme.baseGround);
    const decor = new Array(totalTiles).fill(-1);
    const over = new Array(totalTiles).fill(-1);
    const collision = new Array(totalTiles).fill(0);

    const baseGround = loreTheme.baseGround;
    const pathTile = loreTheme.pathTile;
    const waterTile = loreTheme.waterTile;
    const wallTile = loreTheme.wallTile;
    const roofTile = loreTheme.roofTile;
    const decorProps = loreTheme.decorProps || [24, 25, 26];

    const inBounds = (x, y) => x >= 0 && x < w && y >= 0 && y < h;
    const getIdx = (x, y) => y * w + x;

    // 1. PINTAR ESTRADAS (ROADS)
    const roads = Array.isArray(blueprint.roads) && blueprint.roads.length > 0 ? blueprint.roads : [
      { from: [0, Math.floor(h / 2)], to: [w - 1, Math.floor(h / 2) + 2], width: 2 }
    ];

    for (const road of roads) {
      const p1 = road.from || [0, Math.floor(h / 2)];
      const p2 = road.to || [w - 1, Math.floor(h / 2)];
      const rWidth = Math.max(1, Math.min(3, road.width || 2));
      
      const midX = Math.floor((p1[0] + p2[0]) / 2);
      const midY = Math.floor((p1[1] + p2[1]) / 2) + Math.floor(Math.sin(p1[0] * 0.1) * 3);
      
      const steps = Math.max(w, h) * 2;
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const bx = Math.round((1 - t) * (1 - t) * p1[0] + 2 * (1 - t) * t * midX + t * t * p2[0]);
        const by = Math.round((1 - t) * (1 - t) * p1[1] + 2 * (1 - t) * t * midY + t * t * p2[1]);
        
        const rHalf = Math.floor(rWidth / 2);
        for (let dy = -rHalf; dy <= rHalf; dy++) {
          for (let dx = -rHalf; dx <= rHalf; dx++) {
            const rx = bx + dx;
            const ry = by + dy;
            if (inBounds(rx, ry)) {
              const idx = getIdx(rx, ry);
              ground[idx] = pathTile;
              collision[idx] = 0;
            }
          }
        }
      }
    }

    // 2. PINTAR RIOS / ÁGUA (RIVERS)
    const hasWaterTheme = waterTile > 0 && !loreTheme.category?.includes("Interiores");
    const rivers = (hasWaterTheme && Array.isArray(blueprint.rivers) && blueprint.rivers.length > 0)
      ? blueprint.rivers
      : (hasWaterTheme ? [{ from: [Math.floor(w * 0.65), 0], to: [Math.floor(w * 0.7), h - 1], width: 3, hasBridge: true }] : []);

    for (const river of rivers) {
      const p1 = river.from || [Math.floor(w * 0.65), 0];
      const p2 = river.to || [Math.floor(w * 0.7), h - 1];
      const rivWidth = Math.max(2, Math.min(4, river.width || 3));

      const steps = Math.max(w, h) * 2;
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const rx = Math.round(p1[0] + (p2[0] - p1[0]) * t + Math.sin(t * Math.PI * 3) * 3);
        const ry = Math.round(p1[1] + (p2[1] - p1[1]) * t);

        for (let dw = -Math.floor(rivWidth / 2); dw <= Math.ceil(rivWidth / 2); dw++) {
          const tx = rx + dw;
          if (inBounds(tx, ry)) {
            const idx = getIdx(tx, ry);
            if (ground[idx] === pathTile || (river.hasBridge && Math.abs(ry - Math.floor(h / 2)) <= 2)) {
              ground[idx] = pathTile; // Ponte transitável
              collision[idx] = 0;
            } else {
              ground[idx] = waterTile;
              collision[idx] = 1; // Água bloqueia
            }
          }
        }
      }
    }

    // 3. CONSTRUIR ESTRUTURAS (STRUCTURES)
    const structures = Array.isArray(blueprint.structures) && blueprint.structures.length > 0
      ? blueprint.structures
      : [
          { type: "cabin", x: Math.floor(w * 0.2), y: Math.floor(h * 0.25), w: 5, h: 4 },
          { type: "ruins", x: Math.floor(w * 0.28), y: Math.floor(h * 0.65), w: 5, h: 4 }
        ];

    for (const st of structures) {
      const sx = Math.max(2, Math.min(w - 8, st.x || 10));
      const sy = Math.max(2, Math.min(h - 7, st.y || 10));
      const sw = Math.max(4, Math.min(7, st.w || 5));
      const sh = Math.max(3, Math.min(6, st.h || 4));
      const stType = st.type || "cabin";

      if (stType === "cabin" || stType === "house") {
        const roofH = Math.floor(sh / 2);
        for (let dy = 0; dy < sh; dy++) {
          for (let dx = 0; dx < sw; dx++) {
            const px = sx + dx;
            const py = sy + dy;
            if (!inBounds(px, py)) continue;
            const idx = getIdx(px, py);

            if (dy < roofH) {
              over[idx] = roofTile + (dx % 2);
              collision[idx] = 0; // Telhado na camada superior (passa por trás)
            } else {
              const isDoor = (dx === Math.floor(sw / 2)) && (dy === sh - 1);
              if (isDoor) {
                decor[idx] = -1;
                ground[idx] = pathTile;
                collision[idx] = 0; // Entrada aberta
              } else {
                decor[idx] = wallTile + (dx % 2);
                collision[idx] = 1; // Parede sólida
              }
            }
          }
        }
      } else if (stType === "ruins") {
        for (let dy = 0; dy < sh; dy++) {
          for (let dx = 0; dx < sw; dx++) {
            const px = sx + dx;
            const py = sy + dy;
            if (!inBounds(px, py)) continue;
            const idx = getIdx(px, py);

            const isEdge = (dx === 0 || dx === sw - 1 || dy === 0 || dy === sh - 1);
            const isGap = (dx === 2 && dy === sh - 1) || (dx === sw - 1 && dy === 2);
            if (isEdge && !isGap) {
              decor[idx] = wallTile;
              collision[idx] = 1;
            } else {
              if ((dx + dy) % 2 === 0) ground[idx] = pathTile;
              collision[idx] = 0;
            }
          }
        }
      } else if (stType === "camp") {
        const midX = sx + Math.floor(sw / 2);
        const midY = sy + Math.floor(sh / 2);
        if (inBounds(midX, midY)) {
          decor[getIdx(midX, midY)] = 30; // Fogueira acesa
          collision[getIdx(midX, midY)] = 1;
        }
        if (inBounds(sx + 1, sy + 1)) {
          decor[getIdx(sx + 1, sy + 1)] = 24;
          collision[getIdx(sx + 1, sy + 1)] = 1;
        }
        if (inBounds(sx + sw - 2, sy + 1)) {
          over[getIdx(sx + sw - 2, sy + 1)] = roofTile;
        }
      } else if (stType === "watchtower") {
        for (let dy = 0; dy < 3; dy++) {
          for (let dx = 0; dx < 3; dx++) {
            const px = sx + dx;
            const py = sy + dy;
            if (inBounds(px, py)) {
              const idx = getIdx(px, py);
              if (dy === 0) over[idx] = roofTile;
              else { decor[idx] = wallTile; collision[idx] = 1; }
            }
          }
        }
      }
    }

    // 4. PINTAR FLORESTAS & ÁREAS CIRCULARES (FORESTS)
    const forests = Array.isArray(blueprint.forests) && blueprint.forests.length > 0
      ? blueprint.forests
      : [
          { cx: Math.floor(w * 0.15), cy: Math.floor(h * 0.8), radius: 6, density: 0.75 },
          { cx: Math.floor(w * 0.82), cy: Math.floor(h * 0.2), radius: 6, density: 0.7 }
        ];

    for (const forest of forests) {
      const fcx = forest.cx || Math.floor(w / 4);
      const fcy = forest.cy || Math.floor(h / 4);
      const fr = Math.max(3, Math.min(10, forest.radius || 6));
      const fd = Math.max(0.4, Math.min(0.9, forest.density || 0.7));

      for (let dy = -fr; dy <= fr; dy++) {
        for (let dx = -fr; dx <= fr; dx++) {
          const distSq = dx * dx + dy * dy;
          if (distSq <= fr * fr) {
            const px = fcx + dx;
            const py = fcy + dy;
            if (!inBounds(px, py)) continue;
            const idx = getIdx(px, py);

            if (ground[idx] === pathTile || ground[idx] === waterTile || decor[idx] !== -1 || over[idx] !== -1) {
              continue;
            }

            const rnd = Math.sin(px * 12.9898 + py * 78.233) * 43758.5453;
            const randVal = rnd - Math.floor(rnd);

            if (randVal < fd) {
              const propIndex = Math.floor(randVal * decorProps.length) % decorProps.length;
              decor[idx] = decorProps[propIndex];
              collision[idx] = 1; // Árvore / Rocha bloqueia passagem
            }
          }
        }
      }
    }

    // 5. REGISTRAR SPAWNS DE MONSTROS
    const spawns = [];
    const monsterSpawns = Array.isArray(blueprint.monster_spawns) && blueprint.monster_spawns.length > 0
      ? blueprint.monster_spawns
      : [
          { monsterId: (loreTheme.monsters && loreTheme.monsters[0]) || "m_werewolf", x: Math.floor(w * 0.35), y: Math.floor(h * 0.4), count: 2, radius: 3 },
          { monsterId: (loreTheme.monsters && loreTheme.monsters[1]) || "m_drowner", x: Math.floor(w * 0.75), y: Math.floor(h * 0.7), count: 3, radius: 4 }
        ];

    for (const sp of monsterSpawns) {
      let sx = Math.max(2, Math.min(w - 3, sp.x || Math.floor(w / 2)));
      let sy = Math.max(2, Math.min(h - 3, sp.y || Math.floor(h / 2)));

      if (collision[getIdx(sx, sy)] === 1) {
        for (let off = 1; off <= 4; off++) {
          if (inBounds(sx + off, sy) && collision[getIdx(sx + off, sy)] === 0) { sx += off; break; }
          if (inBounds(sx, sy + off) && collision[getIdx(sx, sy + off)] === 0) { sy += off; break; }
        }
      }

      spawns.push({
        monsterId: sp.monsterId || (loreTheme.monsters && loreTheme.monsters[0]) || "m_drowner",
        x: sx,
        y: sy,
        count: Math.max(1, Math.min(5, sp.count || 2)),
        radius: Math.max(2, Math.min(6, sp.radius || 3))
      });
    }

    // 6. REGISTRAR MARCOS & EVENTOS
    const events = [];
    let eventCounter = 1;
    const pois = Array.isArray(blueprint.points_of_interest) && blueprint.points_of_interest.length > 0
      ? blueprint.points_of_interest
      : [
          { type: "chest", x: Math.floor(w * 0.22), y: Math.floor(h * 0.28), label: "Baú de Suprimentos" },
          { type: "signpost", x: Math.floor(w * 0.5), y: Math.floor(h * 0.5) + 1, label: "Marco da Estrada Real" }
        ];

    for (const poi of pois) {
      let px = Math.max(1, Math.min(w - 2, poi.x || 10));
      let py = Math.max(1, Math.min(h - 2, poi.y || 10));

      if (poi.type === "chest") {
        decor[getIdx(px, py)] = 1540;
        collision[getIdx(px, py)] = 1;
        events.push({
          id: `ev_chest_${eventCounter++}`,
          name: poi.label || "Baú de Saque",
          x: px,
          y: py,
          trigger: 0,
          commands: [
            { code: 101, parameters: ["Você encontrou um baú antigo!", poi.label || "Baú"] },
            { code: 125, parameters: [0, 0, 50] }
          ]
        });
      } else if (poi.type === "shrine") {
        decor[getIdx(px, py)] = 1542;
        collision[getIdx(px, py)] = 1;
        events.push({
          id: `ev_shrine_${eventCounter++}`,
          name: poi.label || "Lugar de Poder",
          x: px,
          y: py,
          trigger: 0,
          commands: [
            { code: 101, parameters: ["Você absorveu energia arcana deste Lugar de Poder!", "Lugar de Poder"] }
          ]
        });
      } else {
        decor[getIdx(px, py)] = 25;
        collision[getIdx(px, py)] = 1;
        events.push({
          id: `ev_sign_${eventCounter++}`,
          name: poi.label || "Placa de Direção",
          x: px,
          y: py,
          trigger: 0,
          commands: [
            { code: 101, parameters: [`Placa: "${poi.label || "Estrada Principal"}"`, "Placa"] }
          ]
        });
      }
    }

    // 7. CALCULAR PONTO INICIAL SEGURO (PLAYER SPAWN)
    let spawnX = Math.floor(w / 2);
    let spawnY = Math.floor(h / 2);
    let foundSafeSpawn = false;

    for (let r = 0; r < Math.max(w, h); r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          const tx = Math.floor(w / 2) + dx;
          const ty = Math.floor(h / 2) + dy;
          if (inBounds(tx, ty)) {
            const idx = getIdx(tx, ty);
            if (ground[idx] === pathTile && collision[idx] === 0 && decor[idx] === -1 && over[idx] === -1) {
              spawnX = tx;
              spawnY = ty;
              foundSafeSpawn = true;
              break;
            }
          }
        }
        if (foundSafeSpawn) break;
      }
      if (foundSafeSpawn) break;
    }

    return {
      layers: { ground, decor, over, collision },
      playerSpawn: { x: spawnX * 32 + 16, y: spawnY * 32 + 16 },
      spawns,
      events
    };
  }

  // HELPERS PARA GERAÇÃO E ESCRITA DE IMAGENS PNG (PARALLAX MAPS)
  function pngCrc32(buf) {
    let c = ~0;
    for (let i = 0; i < buf.length; i++) {
      c ^= buf[i];
      for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (-(c & 1) & 0xedb88320);
    }
    return ~c;
  }

  function makePngChunk(type, data) {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const t = Buffer.from(type, "ascii");
    const crcBuf = Buffer.concat([t, data]);
    const crc = Buffer.alloc(4);
    crc.writeInt32BE(pngCrc32(crcBuf), 0);
    return Buffer.concat([len, t, data, crc]);
  }

  function generateProceduralMapPng(w, h, theme, prompt) {
    const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(w, 0);
    ihdr.writeUInt32BE(h, 4);
    ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
    const rowSize = w * 4 + 1;
    const raw = Buffer.alloc(rowSize * h);

    const isSnowPeak = theme === "skellige_snow_peak";
    const isVikingVillage = theme === "skellige_viking_village";
    const isFjord = theme === "skellige_fjord";
    const isShipwreck = theme === "skellige_shipwreck";
    const isVineyard = theme === "toussaint_vineyard";
    const isBeauclair = theme === "toussaint_beauclair";
    const isRoyalGarden = theme === "toussaint_royal_garden";
    const isFables = theme === "toussaint_fables";
    const isSwamp = (theme || "").includes("bog") || (theme || "").includes("swamp");

    for (let y = 0; y < h; y++) {
      raw[y * rowSize] = 0; // Filter None
      for (let x = 0; x < w; x++) {
        const idx = y * rowSize + 1 + x * 4;
        const noise = ((Math.sin(x * 0.05) + Math.cos(y * 0.05) + Math.sin((x + y) * 0.08)) * 14) | 0;

        let r = 40 + noise, g = 62 + noise, b = 32 + noise; // Grama escura padrão Velen

        if (isSnowPeak) {
          // Montanha Nevada / Pico Gelado: Neve espessa, rochas escuras, gelo
          r = 215 + noise; g = 222 + noise; b = 236 + noise;
        } else if (isVikingVillage) {
          // Vila Viking: Grama costeira fria e rochas
          r = 38 + noise; g = 52 + noise; b = 36 + noise;
        } else if (isFjord) {
          // Fiorde / Costa Rochosa: Penhascos escuros
          r = 50 + noise; g = 56 + noise; b = 62 + noise;
        } else if (isShipwreck) {
          // Cemitério de Navios (Undvik): Areia cinza, cascalho e gelo
          r = 110 + noise; g = 115 + noise; b = 120 + noise;
        } else if (isVineyard) {
          // Vinhedo Toussaint: Terra avermelhada rica e parreiras
          r = 145 + noise; g = 68 + noise; b = 45 + noise;
        } else if (isBeauclair) {
          // Cidade de Conto de Fadas: Mármore claro
          r = 230 + noise; g = 226 + noise; b = 218 + noise;
        } else if (isRoyalGarden) {
          // Jardim Real: Grama impecável verde esmeralda
          r = 32 + noise; g = 92 + noise; b = 48 + noise;
        } else if (isFables) {
          // Terra das Mil Fábulas: Grama turquesa mágica
          r = 45 + noise; g = 135 + noise; b = 145 + noise;
        } else if (isSwamp) {
          // Pântano de Velen
          r = 48 + noise; g = 56 + noise; b = 38 + noise;
        }

        // Parreiras no Vinhedo de Toussaint
        if (isVineyard) {
          const vineRow = (y % 40 < 12);
          if (vineRow) {
            r = 35 + noise; g = 85 + noise; b = 40 + noise; // Folhagem verde das uvas
          }
        }

        // Sebes Geométricas no Jardim Real de Toussaint
        if (isRoyalGarden) {
          const isHedge = ((x % 64 < 16) || (y % 64 < 16)) && ((x > 120 && x < w - 120) && (y > 100 && y < h - 100));
          if (isHedge) {
            r = 18 + noise; g = 58 + noise; b = 28 + noise; // Sebe escura densa
          }
        }

        // Estrada / Caminho Principal
        const roadCenter = Math.floor(h * 0.52 + Math.sin(x * 0.018) * 55);
        const distRoad = Math.abs(y - roadCenter);
        if (distRoad < 36) {
          const cobbleNoise = ((Math.sin(x * 0.3) * Math.cos(y * 0.3)) * 25) | 0;
          if (isFables) {
            // Estrada de tijolos amarelos
            r = 215 + cobbleNoise; g = 180 + cobbleNoise; b = 45 + cobbleNoise;
          } else if (isBeauclair) {
            // Calçamento nobre de mármore polido
            r = 242 + cobbleNoise; g = 238 + cobbleNoise; b = 230 + cobbleNoise;
          } else if (isSnowPeak) {
            // Trilha congelada na neve
            r = 175 + cobbleNoise; g = 190 + cobbleNoise; b = 210 + cobbleNoise;
          } else {
            // Paralelepípedos medievais
            r = 115 + cobbleNoise; g = 102 + cobbleNoise; b = 84 + cobbleNoise;
          }
        }

        // Rio / Mar / Fiorde
        const riverCenter = Math.floor(w * 0.68 + Math.cos(y * 0.02) * 45);
        const distRiver = Math.abs(x - riverCenter);
        if (distRiver < 42 && !isBeauclair && !isRoyalGarden) {
          // Ponte na interseção da estrada com o rio
          if (distRoad < 44) {
            // Madeira da ponte medieval ou viking
            const woodPlank = ((y % 8) < 2) ? -20 : 15;
            r = 95 + woodPlank; g = 70 + woodPlank; b = 45 + woodPlank;
          } else {
            const waterWave = ((Math.sin(x * 0.15 + y * 0.1)) * 18) | 0;
            if (isSnowPeak || isShipwreck) {
              // Água gélida escura
              r = 20 + waterWave; g = 45 + waterWave; b = 75 + waterWave;
            } else {
              // Água corrente azul
              r = 28 + waterWave; g = 68 + waterWave; b = 95 + waterWave;
            }
          }
        }

        // Chafariz central em Beauclair
        if ((isBeauclair || isRoyalGarden) && Math.hypot(x - w / 2, y - h / 2) < 45) {
          const fountainWave = ((Math.sin(x * 0.2 + y * 0.2)) * 15) | 0;
          r = 50 + fountainWave; g = 120 + fountainWave; b = 185 + fountainWave;
        }

        raw[idx] = Math.max(0, Math.min(255, r));
        raw[idx + 1] = Math.max(0, Math.min(255, g));
        raw[idx + 2] = Math.max(0, Math.min(255, b));
        raw[idx + 3] = 255;
      }
    }
    const idat = zlib.deflateSync(raw, { level: 6 });
    return Buffer.concat([
      sig,
      makePngChunk("IHDR", ihdr),
      makePngChunk("IDAT", idat),
      makePngChunk("IEND", Buffer.alloc(0))
    ]);
  }

  // 3. GERADOR DE MAPAS IA PARALLAX POR IMAGEM (GEMINI IMAGE / IMAGEN 3)
  router.post("/maps/ai-generate", checkAdminAuth, async (req, res) => {
    try {
      const { prompt, theme, name, width, height, apiKey, mode } = req.body;
      const effectiveApiKey = apiKey || process.env.GEMINI_API_KEY;

      const themeKey = theme && WITCHER_LORE_THEMES[theme] ? theme : "velen_crookback_bog";
      const loreTheme = WITCHER_LORE_THEMES[themeKey] || WITCHER_LORE_THEMES.velen_crookback_bog;

      const userText = (prompt && prompt.trim()) || `${loreTheme.name}, dark medieval fantasy battle arena with ruins, stone path and atmospheric fog`;
      const technicalPrompt = `Top-down 2D RPG battle map in 16-bit/32-bit pixel art style, RPG Maker VX Ace aesthetic, strictly orthographic overhead view, NO grid lines, NO UI, NO characters, NO text, rich medieval dark fantasy details: ${userText}`;

      let imgBuffer = null;
      let usedModel = "procedural_pixelart";
      let lastApiError = null;

      // Se o usuário selecionou explicitamente modo procedural
      if (mode === "procedural") {
        const targetW = Math.max(1280, (parseInt(width, 10) || 50) * 32);
        const targetH = Math.max(960, (parseInt(height, 10) || 40) * 32);
        imgBuffer = generateProceduralMapPng(targetW, targetH, themeKey, userText);
        usedModel = "procedural_pixelart";
      } else {
        // Tenta gerar via Imagen 3 no Google Generative Language API
        if (effectiveApiKey) {
          try {
            const imagenUrl = `https://generativelanguage.googleapis.com/v1beta/models/imagen-3.0-generate-002:predict?key=${effectiveApiKey}`;
            const imRes = await fetch(imagenUrl, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              signal: AbortSignal.timeout(12000),
              body: JSON.stringify({
                instances: [{ prompt: technicalPrompt }],
                parameters: { sampleCount: 1, aspectRatio: "4:3", outputMimeType: "image/png" }
              })
            });

            if (imRes.ok) {
              const imData = await imRes.json();
              const b64 = imData.predictions?.[0]?.bytesBase64Encoded;
              if (b64) {
                imgBuffer = Buffer.from(b64, "base64");
                usedModel = "imagen-3.0-generate-002";
              }
            } else {
              const errBody = await imRes.json().catch(() => ({}));
              lastApiError = errBody.error?.message || `HTTP ${imRes.status} ${imRes.statusText}`;
            }
          } catch (err) {
            lastApiError = err.message;
          }

          // Tenta modelos multimodais de imagem Gemini caso Imagen não tenha gerado
          if (!imgBuffer) {
            const imageModels = ["gemini-2.5-flash-image", "gemini-3.1-flash-image", "gemini-2.0-flash-exp"];
            for (const m of imageModels) {
              try {
                const gemUrl = `https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${effectiveApiKey}`;
                const gRes = await fetch(gemUrl, {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  signal: AbortSignal.timeout(10000),
                  body: JSON.stringify({
                    contents: [{ parts: [{ text: technicalPrompt }] }],
                    generationConfig: { responseModalities: ["IMAGE"] }
                  })
                });
                if (gRes.ok) {
                  const gData = await gRes.json();
                  const candidate = gData.candidates?.[0]?.content?.parts?.[0];
                  const inlineB64 = candidate?.inlineData?.data;
                  if (inlineB64) {
                    imgBuffer = Buffer.from(inlineB64, "base64");
                    usedModel = m;
                    break;
                  }
                } else {
                  const gErr = await gRes.json().catch(() => ({}));
                  lastApiError = gErr.error?.message || `HTTP ${gRes.status} ${gRes.statusText}`;
                }
              } catch (e) {
                lastApiError = e.message;
              }
            }
          }
        } else {
          lastApiError = "Nenhuma Chave de API Gemini informada para a geração por IA.";
        }

        // Se a IA falhou e o usuário solicitou IA, reporta o erro real da API
        if (!imgBuffer) {
          return res.status(400).json({
            ok: false,
            error: `Erro na API Gemini: ${lastApiError || "Falha ao gerar imagem com IA. Verifique sua cota ou chave de API."}`
          });
        }
      }

      // Salva automaticamente o arquivo em /public/assets/maps/
      const timestamp = Date.now();
      const fileName = `map_ai_${timestamp}.png`;
      const mapsDir = path.join(rootDir, "public", "assets", "maps");
      if (!fs.existsSync(mapsDir)) fs.mkdirSync(mapsDir, { recursive: true });
      const filePath = path.join(mapsDir, fileName);
      fs.writeFileSync(filePath, imgBuffer);

      // Detecta dimensões reais da imagem PNG
      let realImgW = 1600;
      let realImgH = 1200;
      try {
        if (imgBuffer[0] === 0x89 && imgBuffer[1] === 0x50 && imgBuffer[2] === 0x4e && imgBuffer[3] === 0x47) {
          realImgW = imgBuffer.readUInt32BE(16);
          realImgH = imgBuffer.readUInt32BE(20);
        }
      } catch (e) {}

      const wTiles = Math.ceil(realImgW / 32);
      const hTiles = Math.ceil(realImgH / 32);
      const totalTiles = wTiles * hTiles;

      const bgRelPath = `/assets/maps/${fileName}`;
      const mapId = `map_ai_${timestamp}`;
      const finalName = name || (prompt ? prompt.slice(0, 30) : `${loreTheme.name} (IA)`);

      // Limpa todas as células das camadas ground, decor e over com 0 para o Parallax ficar 100% visível
      const generatedMapData = {
        id: mapId,
        name: finalName,
        width: wTiles,
        height: hTiles,
        tileSize: 32,
        bgImage: bgRelPath,
        backgroundImage: bgRelPath,
        tilesetId: "witcher_base",
        themeKey,
        ambientTheme: loreTheme.ambient || "forest",
        bgm: loreTheme.bgm || "forest_ambience",
        layers: {
          ground: new Array(totalTiles).fill(0),
          decor: new Array(totalTiles).fill(0),
          over: new Array(totalTiles).fill(0),
          collision: new Array(totalTiles).fill(0)
        },
        playerSpawn: { x: Math.floor(wTiles / 2) * 32, y: Math.floor(hTiles / 2) * 32 },
        spawns: [],
        events: []
      };

      const dataStr = JSON.stringify(generatedMapData);

      await db.execute({
        sql: `INSERT INTO maps (id, name, width, height, spawn_x, spawn_y, ambient_theme, draft_data, published_data, version)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
        args: [
          mapId,
          finalName,
          wTiles * 32,
          hTiles * 32,
          Math.floor(wTiles / 2) * 32,
          Math.floor(hTiles / 2) * 32,
          loreTheme.ambient || "forest",
          dataStr,
          dataStr
        ]
      });

      await gameEngine.mapManager.loadAllMaps();

      res.json({
        ok: true,
        id: mapId,
        name: finalName,
        bgUrl: bgRelPath,
        width: wTiles,
        height: hTiles,
        usedModel,
        message: `✨ Imagem Parallax gerada (${realImgW}x${realImgH}px, ${wTiles}x${hTiles} tiles)! Camadas de chão limpas e mapa carregado pronto para pintura de colisão.`
      });
    } catch (err) {
      console.error("[AI Map Generator] Erro na geração:", err);
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // TILESET DEFINITIONS & 16-BIT FLAGS DO RPG MAKER
  router.get("/tilesets/rpgmaker-definitions", checkAdminAuth, async (req, res) => {
    try {
      const result = await db.execute("SELECT id, name, image_url, columns, tile_size, mode, tileset_names, flags FROM tilesets ORDER BY id ASC");
      res.json(result.rows.map(r => ({
        ...r,
        tileset_names: r.tileset_names ? JSON.parse(r.tileset_names) : [],
        flags: r.flags ? JSON.parse(r.flags) : []
      })));
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.put("/tilesets/:id/flags", checkAdminAuth, async (req, res) => {
    try {
      const { flags } = req.body;
      if (!Array.isArray(flags)) return res.status(400).json({ ok: false, error: "Flags devem ser um array de 16-bit inteiros." });
      await db.execute({
        sql: "UPDATE tilesets SET flags = ? WHERE id = ?",
        args: [JSON.stringify(flags), req.params.id]
      });
      res.json({ ok: true, message: `Flags do tileset '${req.params.id}' salvas com sucesso!` });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // 9. SWITCHES & VARIÁVEIS (RPG MAKER DATABASE)
  router.get("/switches", checkAdminAuth, async (req, res) => {
    try {
      await ensureSwitchesAndVariables();
      const r = await db.execute("SELECT * FROM game_switches ORDER BY id ASC");
      res.json(r.rows);
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post("/switches/:id", checkAdminAuth, async (req, res) => {
    try {
      await ensureSwitchesAndVariables();
      const { name, value } = req.body;
      const id = parseInt(req.params.id, 10);
      await db.execute({
        sql: "UPDATE game_switches SET name = COALESCE(?, name), value = COALESCE(?, value), updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        args: [name !== undefined ? name : null, value !== undefined ? (value ? 1 : 0) : null, id]
      });
      res.json({ ok: true, id, name, value });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.get("/variables", checkAdminAuth, async (req, res) => {
    try {
      await ensureSwitchesAndVariables();
      const r = await db.execute("SELECT * FROM game_variables ORDER BY id ASC");
      res.json(r.rows);
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post("/variables/:id", checkAdminAuth, async (req, res) => {
    try {
      await ensureSwitchesAndVariables();
      const { name, value } = req.body;
      const id = parseInt(req.params.id, 10);
      await db.execute({
        sql: "UPDATE game_variables SET name = COALESCE(?, name), value = COALESCE(?, value), updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        args: [name !== undefined ? name : null, value !== undefined ? parseInt(value, 10) : null, id]
      });
      res.json({ ok: true, id, name, value });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // 10. PRESETS DE IA DE MONSTROS MMO (18 COMPORTAMENTOS CLÁSSICOS)
  const MMO_AI_PRESETS = [
    {
      id: "pack_hunter",
      name: "Predador Agressivo em Bando",
      icon: "🐺",
      behavior: "aggressive_pack",
      description: "Detecta jogadores no raio de visão (180px), convoca aliados da mesma espécie em até 250px e persegue até o leash limit (350px). Reseta e regenera ao desengajar.",
      defaults: {
        aggro_radius: 180,
        attack_range: 35,
        attack_cooldown_ms: 1200,
        move_speed: 75,
        behavior: "aggressive_pack"
      }
    },
    {
      id: "territorial_tank",
      name: "Guardião Territorial (Patrulha & Provocação)",
      icon: "🛡️",
      behavior: "territorial_tank",
      description: "Patrulha pontos fixos da área, possui alta defesa e usa rugido de Provocação (Taunt) a cada 12 segundos, forçando os jogadores a focá-lo.",
      defaults: {
        aggro_radius: 140,
        attack_range: 45,
        attack_cooldown_ms: 1500,
        move_speed: 55,
        behavior: "territorial_tank"
      }
    },
    {
      id: "ranged_kiter",
      name: "Atirador Tático à Distância (Kiting Inteligente)",
      icon: "🏹",
      behavior: "ranged_kiter",
      description: "Ataca de longe com projéteis (180px). Se um jogador se aproximar a menos de 70px (corpo a corpo), o monstro recua para trás atirando continuamente.",
      defaults: {
        aggro_radius: 220,
        attack_range: 180,
        attack_cooldown_ms: 1100,
        move_speed: 80,
        behavior: "ranged_kiter"
      }
    },
    {
      id: "support_healer",
      name: "Suporte / Curandeiro Místico",
      icon: "🧪",
      behavior: "support_healer",
      description: "Posiciona-se na retaguarda, cura aliados feridos com HP < 50% e lança elixires místicos de regeneração e bênçãos arcanas.",
      defaults: {
        aggro_radius: 150,
        attack_range: 120,
        attack_cooldown_ms: 1600,
        move_speed: 65,
        behavior: "support_healer"
      }
    },
    {
      id: "lurker_ambush",
      name: "Furtivo de Emboscada (Subterrâneo)",
      icon: "👤",
      behavior: "lurker_ambush",
      description: "Permanece camuflado ou enterrado. Revela-se quando o jogador pisa perto (60px), desferindo ataque crítico surpresa com 1.5s de atordoamento.",
      defaults: {
        aggro_radius: 60,
        attack_range: 40,
        attack_cooldown_ms: 1300,
        move_speed: 90,
        behavior: "lurker_ambush"
      }
    },
    {
      id: "world_boss_phases",
      name: "World Boss Titânico (Múltiplas Fases de HP)",
      icon: "👑",
      behavior: "world_boss_phases",
      description: "Chefe monumental em escala 2.2x. Fase 1: Escudo Quen periódico. Fase 2 (<70% HP): Enrage (+40% dano) e invoca 3 minions. Fase 3 (<30% HP): Tempestade em área contínua.",
      defaults: {
        aggro_radius: 320,
        attack_range: 65,
        attack_cooldown_ms: 1600,
        move_speed: 85,
        scale: 2.2,
        behavior: "world_boss_phases",
        is_boss: 1
      }
    },
    {
      id: "coward_runner",
      name: "Covarde em Pânico (Fuga & Reforços)",
      icon: "🏃",
      behavior: "coward_runner",
      description: "Luta normalmente até atingir 30% de HP. Quando gravemente ferido, entra em pânico, dispara a fugir em direção a outros monstros e alerta aliados próximos.",
      defaults: {
        aggro_radius: 140,
        attack_range: 35,
        attack_cooldown_ms: 1300,
        move_speed: 95,
        behavior: "coward_runner"
      }
    },
    {
      id: "berserker_frenzy",
      name: "Berserker Sangrento (Fúria Escalonada)",
      icon: "🪓",
      behavior: "berserker_frenzy",
      description: "Quanto menor a vida, mais perigoso se torna. Ganha bônus progressivo de velocidade de movimento e dano conforme recebe dano dos heróis.",
      defaults: {
        aggro_radius: 170,
        attack_range: 40,
        attack_cooldown_ms: 950,
        move_speed: 85,
        behavior: "berserker_frenzy"
      }
    },
    {
      id: "summoner_master",
      name: "Mestre Invocador / Necromante",
      icon: "💀",
      behavior: "summoner_master",
      description: "Evita combate corpo a corpo direto. Conjura periodicamente 2 a 3 esqueletos ou crias menores a cada 10 segundos enquanto canaliza maldições à distância.",
      defaults: {
        aggro_radius: 200,
        attack_range: 160,
        attack_cooldown_ms: 1800,
        move_speed: 60,
        behavior: "summoner_master"
      }
    },
    {
      id: "patrol_sentry",
      name: "Sentinela de Patrulha (Vigilância Estrita)",
      icon: "👁️",
      behavior: "patrol_sentry",
      description: "Segue um circuito fixo de patrulha com passos medidos. Ao avistar qualquer jogador, emite um alarme sonoro que expande o raio de agressividade de todos os guardas vizinhos.",
      defaults: {
        aggro_radius: 250,
        attack_range: 45,
        attack_cooldown_ms: 1200,
        move_speed: 65,
        behavior: "patrol_sentry"
      }
    },
    {
      id: "leaper_assassin",
      name: "Saltador / Predador de Bote Aéreo",
      icon: "🦅",
      behavior: "leaper_assassin",
      description: "Molda-se a criaturas voadoras ou insetos gigantes. Salta em linha reta atravessando obstáculos para pousar violentamente nas costas do alvo mais frágil.",
      defaults: {
        aggro_radius: 230,
        attack_range: 50,
        attack_cooldown_ms: 1100,
        move_speed: 90,
        behavior: "leaper_assassin"
      }
    },
    {
      id: "poison_spitter",
      name: "Cuspidor Tóxico de Podridão",
      icon: "🧪",
      behavior: "poison_spitter",
      description: "Dispara globos ácidos que explodem no chão criando poças de veneno permanente por 6s. Jogadores na poça sofrem dano por segundo e 40% de lentidão.",
      defaults: {
        aggro_radius: 210,
        attack_range: 170,
        attack_cooldown_ms: 1400,
        move_speed: 65,
        behavior: "poison_spitter"
      }
    },
    {
      id: "spell_caster",
      name: "Feiticeiro das Sombras (Canalizador AoE)",
      icon: "🔮",
      behavior: "spell_caster",
      description: "Inicia canalização de grandes feitiços de dano em área com aviso visual no piso. Se não for atordoado a tempo, detona uma explosão de dano massivo.",
      defaults: {
        aggro_radius: 240,
        attack_range: 190,
        attack_cooldown_ms: 2000,
        move_speed: 55,
        behavior: "spell_caster"
      }
    },
    {
      id: "vampiric_drain",
      name: "Sanguessuga Vampírica (Roubo de Vida)",
      icon: "🩸",
      behavior: "vampiric_drain",
      description: "Especialista em sustentação de combate. Converte 60% de todo dano físico ou espectral infligido aos bruxos diretamente em regeneração para sua própria vida.",
      defaults: {
        aggro_radius: 160,
        attack_range: 40,
        attack_cooldown_ms: 1250,
        move_speed: 80,
        behavior: "vampiric_drain"
      }
    },
    {
      id: "disrupter_debuffer",
      name: "Inquisidor Disruptivo (Dreno de Vigor)",
      icon: "⛓️",
      behavior: "disrupter_debuffer",
      description: "Gera uma aura desoladora que esvazia o vigor e mana dos conjuradores próximos, além de silenciar temporariamente o uso de sinais arcanos por 2.5s.",
      defaults: {
        aggro_radius: 160,
        attack_range: 45,
        attack_cooldown_ms: 1400,
        move_speed: 70,
        behavior: "disrupter_debuffer"
      }
    },
    {
      id: "kamikaze_exploder",
      name: "Necrófago Suicida (Detonação Póstuma)",
      icon: "💣",
      behavior: "kamikaze_exploder",
      description: "Ao atingir 20% de HP ou após 8s de combate contínuo, infla seu torso de bile podre e corre freneticamente para detonar uma explosão letal no grupo.",
      defaults: {
        aggro_radius: 190,
        attack_range: 30,
        attack_cooldown_ms: 1000,
        move_speed: 100,
        behavior: "kamikaze_exploder"
      }
    },
    {
      id: "illusionist_trickster",
      name: "Espírito Ilusionista (Clones Espectrais)",
      icon: "✨",
      behavior: "illusionist_trickster",
      description: "Quando engajado em combate, divide-se em 3 espectros idênticos com 1 de HP. Apenas o verdadeiro desfere dano e concede pilhagem de monstros.",
      defaults: {
        aggro_radius: 170,
        attack_range: 40,
        attack_cooldown_ms: 1350,
        move_speed: 75,
        behavior: "illusionist_trickster"
      }
    },
    {
      id: "passive_grazer",
      name: "Criatura Pacífica / Fauna Selvagem",
      icon: "🦌",
      behavior: "passive_grazer",
      description: "Não hostil. Vagueia tranquilamente pelos prados e matagais alimentando-se da relva. Ao sofrer qualquer golpe, foge velozmente na direção oposta ao agressor.",
      defaults: {
        aggro_radius: 0,
        attack_range: 20,
        attack_cooldown_ms: 2000,
        move_speed: 85,
        behavior: "passive_grazer"
      }
    },
    // =========================================================================
    // OS 11 ARQUÉTIPOS OFICIAIS DO BESTIÁRIO DE THE WITCHER 3
    // =========================================================================
    {
      id: "witcher_construct",
      name: "1. Construtos (Golens, Djinns & Cérberos do Gelo)",
      icon: "🗿",
      family: "Construtos",
      behavior: "witcher_construct",
      description: "Criaturas inanimadas animadas por magia. Armadura natural de pedra/gelo que reduz 40% do dano físico, pisões sísmicos em área e vulnerabilidade a bombas de Dimertium.",
      defaults: {
        aggro_radius: 140,
        attack_range: 45,
        attack_cooldown_ms: 1700,
        move_speed: 48,
        behavior: "witcher_construct"
      }
    },
    {
      id: "witcher_draconid",
      name: "2. Draconídeos (Grifos Reais, Basiliscos & Cocatrizes)",
      icon: "🐉",
      family: "Draconídeos",
      behavior: "witcher_draconid",
      description: "Predadores alados de topo de cadeia. Rasantes aéreos de alta velocidade, cuspes venenosos ácidos e atordoamento de cauda. Derrubados pelo sinal Aard ou Besta.",
      defaults: {
        aggro_radius: 200,
        attack_range: 65,
        attack_cooldown_ms: 1250,
        move_speed: 82,
        behavior: "witcher_draconid"
      }
    },
    {
      id: "witcher_specter",
      name: "3. Espectros (Aparições do Meio-Dia, Donzelas & Aparições Noturnas)",
      icon: "👻",
      family: "Espectros",
      behavior: "witcher_specter",
      description: "Almas amaldiçoadas presas ao mundo material. Eterealidade total (imunidade a dano físico) fora do sinal Yrden, teletransporte nas costas do alvo e cópias ilusórias.",
      defaults: {
        aggro_radius: 170,
        attack_range: 40,
        attack_cooldown_ms: 1300,
        move_speed: 70,
        behavior: "witcher_specter"
      }
    },
    {
      id: "witcher_beast",
      name: "4. Feras (Lobos Temerianos, Ursos Brancos & Panteras)",
      icon: "🐺",
      family: "Feras",
      behavior: "witcher_beast",
      description: "Predadores naturais de quatro patas. Táticas de matilha com flanqueamento, uivo que chama reforços próximos e mordidas que causam sangramento contínuo.",
      defaults: {
        aggro_radius: 180,
        attack_range: 35,
        attack_cooldown_ms: 1100,
        move_speed: 80,
        behavior: "witcher_beast"
      }
    },
    {
      id: "witcher_hybrid",
      name: "5. Híbridos (Harpias, Sirenes das Ilhas & Sucubos)",
      icon: "🦅",
      family: "Híbridos",
      behavior: "witcher_hybrid",
      description: "Mistura alada de humano e animal. Mergulhos rasantes com garras afiadas, gritos ensurdecedores que causam confusão e recuo tático após golpear.",
      defaults: {
        aggro_radius: 210,
        attack_range: 50,
        attack_cooldown_ms: 1200,
        move_speed: 88,
        behavior: "witcher_hybrid"
      }
    },
    {
      id: "witcher_insectoid",
      name: "6. Insetoides (Endriúgas Operárias/Guerreiras & Aracnas)",
      icon: "🦂",
      family: "Insetoides",
      behavior: "witcher_insectoid",
      description: "Criaturas articuladas com exoesqueleto de quitina. Disparo de teias que prendem os pés, ferrões com veneno corrosivo e casca espinhosa que reflete dano físico.",
      defaults: {
        aggro_radius: 160,
        attack_range: 38,
        attack_cooldown_ms: 1150,
        move_speed: 72,
        behavior: "witcher_insectoid"
      }
    },
    {
      id: "witcher_necrophage",
      name: "7. Necrófagos (Afogadores, Ghouls & Nevoeiros)",
      icon: "🧟",
      family: "Necrófagos",
      behavior: "witcher_necrophage",
      description: "Monstros atraídos pelo cheiro de morte e putrefação. Ataques furiosos em grupos lamacentos, frenesi quando feridos e regeneração ao se alimentar de carniça.",
      defaults: {
        aggro_radius: 165,
        attack_range: 36,
        attack_cooldown_ms: 1050,
        move_speed: 78,
        behavior: "witcher_necrophage"
      }
    },
    {
      id: "witcher_ogroid",
      name: "8. Ogroides (Trolls de Pedra, Nekkers & Gigantes do Gelo)",
      icon: "🧌",
      family: "Ogroides",
      behavior: "witcher_ogroid",
      description: "Brutamontes de força colossal e baixa inteligência. Arremesso de pedregulhos à distância, clavas esmagadoras que quebram defesas e atordoam por 2s.",
      defaults: {
        aggro_radius: 150,
        attack_range: 55,
        attack_cooldown_ms: 1800,
        move_speed: 52,
        behavior: "witcher_ogroid"
      }
    },
    {
      id: "witcher_cursed",
      name: "9. Criaturas Amaldiçoadas (Lobisomens & Berserkers)",
      icon: "🌕",
      family: "Amaldiçoados",
      behavior: "witcher_cursed",
      description: "Humanos transformados por maldições ancestrais. Ao atingir menos de 50% de HP, entram em uivo de regeneração rápida (+10% HP/s). Bloqueado por bombas de Prata Lunar.",
      defaults: {
        aggro_radius: 190,
        attack_range: 40,
        attack_cooldown_ms: 1100,
        move_speed: 84,
        behavior: "witcher_cursed"
      }
    },
    {
      id: "witcher_relict",
      name: "10. Relictos (Leshens Ancestrais, Silvanos & Chorts)",
      icon: "🌲",
      family: "Relictos",
      behavior: "witcher_relict",
      description: "Entidades antiquíssimas das florestas primordiais. Convocam raízes do chão para imobilizar o grupo, teleportam-se em nuvens de fumaça e convocam corvos espectrais.",
      defaults: {
        aggro_radius: 190,
        attack_range: 50,
        attack_cooldown_ms: 1400,
        move_speed: 60,
        behavior: "witcher_relict"
      }
    },
    {
      id: "witcher_vampire",
      name: "11. Vampiros (Katakans, Ekkimaras & Vampiros Superiores)",
      icon: "🦇",
      family: "Vampiros",
      behavior: "witcher_vampire",
      description: "Lords das trevas pós-Conjunção das Esferas. Invisibilidade completa durante o movimento, ataques com roubo de vida (Lifesteal 30%) e mordidas que drenam vigor.",
      defaults: {
        aggro_radius: 200,
        attack_range: 42,
        attack_cooldown_ms: 950,
        move_speed: 92,
        behavior: "witcher_vampire"
      }
    }
  ];

  router.get("/ai-presets", checkAdminAuth, (req, res) => {
    res.json(MMO_AI_PRESETS);
  });

  router.post("/ai-presets/apply", checkAdminAuth, async (req, res) => {
    try {
      const { monsterId, presetId } = req.body;
      const preset = MMO_AI_PRESETS.find(p => p.id === presetId);
      if (!preset) return res.status(404).json({ ok: false, error: "Preset de IA não encontrado." });

      const d = preset.defaults;
      await db.execute({
        sql: `UPDATE monsters SET
                behavior = ?,
                aggro_radius = ?,
                attack_range = ?,
                attack_cooldown_ms = ?,
                move_speed = ?,
                scale = COALESCE(?, scale),
                is_boss = COALESCE(?, is_boss)
              WHERE id = ?`,
        args: [
          d.behavior,
          d.aggro_radius,
          d.attack_range,
          d.attack_cooldown_ms,
          d.move_speed,
          d.scale !== undefined ? d.scale : null,
          d.is_boss !== undefined ? d.is_boss : null,
          monsterId
        ]
      });

      await gameData.loadAll();
      res.json({ ok: true, message: `Preset '${preset.name}' aplicado ao monstro com sucesso!`, monsterId });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // 11. GERENCIADOR DE SPRITES (IMPORTADOR & PREVIEW 4-DIREÇÕES)
  router.get("/sprites", checkAdminAuth, async (req, res) => {
    try {
      const spritesDir = path.join(rootDir, "public", "sprites_padronizados");
      const manifestPath = path.join(spritesDir, "sprites_manifest.json");
      let manifest = {};
      if (fs.existsSync(manifestPath)) {
        try { manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8")); } catch(e) {}
      }
      
      const spriteList = [];
      const files = fs.existsSync(spritesDir) ? fs.readdirSync(spritesDir).filter(f => f.endsWith(".png")) : [];
      
      for (const f of files) {
        const key = f.replace(".png", "");
        if (manifest[key]) {
          spriteList.push({
            ...manifest[key],
            filename: f,
            frame_w: manifest[key].frameWidth,
            frame_h: manifest[key].frameHeight
          });
        } else {
          let totalW = 128, totalH = 192;
          try {
            const buf = fs.readFileSync(path.join(spritesDir, f));
            totalW = buf.readUInt32BE(16);
            totalH = buf.readUInt32BE(20);
          } catch(e) {}
          const cols = (totalW / 3 === totalH / 4) ? 3 : 4;
          const rows = 4;
          const frameWidth = Math.floor(totalW / cols);
          const frameHeight = Math.floor(totalH / rows);
          spriteList.push({
            key,
            filename: f,
            url: `/sprites_padronizados/${f}`,
            cols,
            rows,
            frame_w: frameWidth,
            frame_h: frameHeight,
            frameWidth,
            frameHeight,
            pattern: cols === 3 ? "3x4" : "4x4",
            scale: 1.0,
            category: "monster",
            totalW,
            totalH
          });
        }
      }

      // Adiciona character sheets de RPG Maker de /assets/characters/
      const charsDir = path.join(rootDir, "public", "assets", "characters");
      if (fs.existsSync(charsDir)) {
        const charFiles = fs.readdirSync(charsDir);
        charFiles.filter(f => f.endsWith(".png") && !f.startsWith("!")).forEach(f => {
          const key = f.replace(".png", "");
          try {
            const buf = fs.readFileSync(path.join(charsDir, f));
            const totalW = buf.readUInt32BE(16);
            const totalH = buf.readUInt32BE(20);
            let frame_w = 48;
            let frame_h = 48;
            let charsCount = 8;
            let sheetType = "rpgmaker_8chars";

            if (f.startsWith("$") || (totalW <= 384 && totalH <= 384 && totalW / 3 === totalH / 4)) {
              frame_w = Math.round(totalW / 3);
              frame_h = Math.round(totalH / 4);
              charsCount = 1;
              sheetType = "single_3x4";
            } else if (totalW === 576 && totalH === 384) {
              frame_w = 48;
              frame_h = 48;
              charsCount = 8;
              sheetType = "rpgmaker_8chars";
            } else if (totalW === 384 && totalH === 256) {
              frame_w = 32;
              frame_h = 32;
              charsCount = 8;
              sheetType = "rpgmaker_8chars";
            } else {
              frame_w = Math.round(totalW / 12);
              frame_h = Math.round(totalH / 8);
              charsCount = 8;
              sheetType = "rpgmaker_8chars";
            }

            spriteList.push({
              key,
              filename: f,
              url: `/assets/characters/${f}`,
              frame_w,
              frame_h,
              frameWidth: frame_w,
              frameHeight: frame_h,
              rows: 4,
              cols: 3,
              total_w: totalW,
              total_h: totalH,
              totalW,
              totalH,
              pattern: "3x4",
              type: sheetType,
              characters_count: charsCount
            });
          } catch (e) {}
        });
      }

      // Fase 2 (Item 2.10): Mescla entradas persistidas no manifesto do banco (media_manifest) — nunca depende só do disco efêmero
      const dbManifest = await listMediaManifest("spritesheet").catch(() => []);
      const existingKeys = new Set(spriteList.map((s) => s.key));
      for (const row of dbManifest) {
        if (existingKeys.has(row.key)) {
          // Se estiver no R2, prioriza URL pública direta de R2_PUBLIC_URL
          if (row.storage === "r2" && row.url) {
            const match = spriteList.find((s) => s.key === row.key);
            if (match) match.url = row.url;
          }
          continue;
        }
        spriteList.push({
          key: row.key,
          filename: `${row.key}.png`,
          url: row.url,
          storage: row.storage,
          frame_w: row.frame_width || 32,
          frame_h: row.frame_height || 48,
          frameWidth: row.frame_width || 32,
          frameHeight: row.frame_height || 48,
          total_w: row.width || 128,
          total_h: row.height || 192,
          totalW: row.width || 128,
          totalH: row.height || 192,
          rows: 4,
          cols: 4,
          pattern: "4x4"
        });
      }

      res.json(spriteList);
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post("/sprites/upload", checkAdminAuth, async (req, res) => {
    try {
      let { key, base64Data, cols, rows, frame_w, frame_h, pattern, scale, category } = req.body;
      if (!key || !base64Data) {
        return res.status(400).json({ ok: false, error: "Chave do sprite e dados base64 são obrigatórios." });
      }

      const upCheck = validateBase64Upload(base64Data, { kind: "image", maxBytes: 8 * 1024 * 1024 });
      if (!upCheck.ok) {
        return res.status(400).json({ ok: false, error: upCheck.error });
      }
      const cleanKey = sanitizeSafeKey(key, "sprite");
      const buffer = upCheck.buffer;

      let totalW = 128;
      let totalH = 192;
      try {
        if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
          totalW = buffer.readUInt32BE(16);
          totalH = buffer.readUInt32BE(20);
        }
      } catch(e) {}

      // Detecção inteligente de padrão RPG Maker
      const ratio = totalW / totalH;
      if (!cols && !pattern) {
        if (Math.abs(ratio - 1.5) < 0.08 || (totalW === 384 && totalH === 256) || (totalW === 576 && totalH === 384)) {
          // Folha com 8 personagens (12 colunas x 8 linhas)
          cols = 12;
          rows = 8;
          pattern = "8chars_12x8";
        } else if (Math.abs(ratio - 0.75) < 0.08 || (totalW === 96 && totalH === 128) || (totalW === 144 && totalH === 192)) {
          // Personagem único VX Ace / MV (3 colunas x 4 linhas)
          cols = 3;
          rows = 4;
          pattern = "3x4";
        } else if (totalW === 128 && totalH === 192) {
          // Padrão 4x4
          cols = 4;
          rows = 4;
          pattern = "4x4";
        }
      }

      cols = Number(cols) || (pattern === "3x4" ? 3 : (pattern === "8chars_12x8" ? 12 : 4));
      rows = Number(rows) || (pattern === "8chars_12x8" ? 8 : 4);
      const frameWidth = Number(frame_w) || Math.floor(totalW / cols);
      const frameHeight = Number(frame_h) || Math.floor(totalH / rows);
      pattern = pattern || (cols === 3 ? "3x4" : (cols === 12 ? "8chars_12x8" : "4x4"));
      scale = Number(scale) || 1.0;
      category = category || "hero";

      const spritesDir = path.join(rootDir, "public", "sprites_padronizados");
      if (!fs.existsSync(spritesDir)) fs.mkdirSync(spritesDir, { recursive: true });

      const filePath = path.join(spritesDir, `${cleanKey}.png`);
      fs.writeFileSync(filePath, buffer);

      const metadata = {
        key: cleanKey,
        url: `/sprites_padronizados/${cleanKey}.png`,
        cols,
        rows,
        frameWidth,
        frameHeight,
        pattern,
        scale,
        category,
        totalW,
        totalH,
        updatedAt: new Date().toISOString()
      };

      const manifestPath = path.join(spritesDir, "sprites_manifest.json");
      let manifest = {};
      if (fs.existsSync(manifestPath)) {
        try { manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8")); } catch(e) {}
      }
      manifest[cleanKey] = metadata;
      fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), "utf8");

      // Fase 2 (Item 2.10): Não grava mais na tabela `assets`; envia para R2 (se configurado) ou local e registra em media_manifest
      const uploaded = await saveUploadedMedia({
        subdir: "sprites",
        filename: `${cleanKey}.png`,
        buffer,
        contentType: "image/png"
      });
      await upsertMediaManifest({
        key: cleanKey,
        category: "spritesheet",
        url: uploaded.storage === "r2" ? uploaded.url : `/sprites_padronizados/${cleanKey}.png`,
        storage: uploaded.storage,
        width: totalW,
        height: totalH,
        frameWidth,
        frameHeight
      });

      res.json({
        ok: true,
        key: cleanKey,
        url: uploaded.storage === "r2" ? uploaded.url : `/sprites_padronizados/${cleanKey}.png`,
        storage: uploaded.storage,
        warning: uploaded.warning || null,
        metadata,
        message: `Sprite '${cleanKey}' salvo com sucesso! (${pattern}, ${frameWidth}x${frameHeight} px, Escala ${scale}x)`
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // 11.5 GERADOR DE SPRITES COM GEMINI IA
  router.post("/sprites/generate-ai", checkAdminAuth, async (req, res) => {
    try {
      const { prompt, category, targetKey, refImage, apiKey } = req.body;
      const key = (targetKey || `ai_${category || "monster"}_${Date.now()}`).toLowerCase().replace(/[^a-z0-9_]/g, "_");
      const effectiveApiKey = apiKey || process.env.GEMINI_API_KEY || "AQ.Ab8RN6IZYE2vTp37lBnMKp5wIxUtEzaIvEiFqzMiMvfMicOUzg";

      const tmpDir = path.join(rootDir, "scratch");
      if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, { recursive: true });

      let inputImagePath = "";
      if (refImage && refImage.startsWith("data:image")) {
        const b64 = refImage.replace(/^data:image\/\w+;base64,/, "");
        inputImagePath = path.join(tmpDir, `ref_${Date.now()}.png`);
        fs.writeFileSync(inputImagePath, Buffer.from(b64, "base64"));
      }

      // 1. Tenta analisar com Gemini 3.8 Flash para enriquecer os detalhes
      let aiDescription = "";
      try {
        const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${effectiveApiKey}`;
        const parts = [{ text: `Você é um diretor de arte de The Witcher MMORPG 2D Pixel Art. Crie orientações concisas de pixel art em 2 frases para uma criatura/herói: "${prompt || "Monstro de Teméria"}".` }];
        
        const gRes = await fetch(geminiUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contents: [{ parts }] })
        });
        if (gRes.ok) {
          const gData = await gRes.json();
          aiDescription = gData.candidates?.[0]?.content?.parts?.[0]?.text || "";
        }
      } catch (gErr) {
        console.warn("[Gemini AI] Aviso ao consultar Gemini:", gErr.message);
      }

      // 2. Se nenhuma imagem foi enviada, usa um template base procedural ou existente para sintetizar
      if (!inputImagePath) {
        const fallbackSource = category === "hero" 
          ? path.join(rootDir, "public", "sprites_padronizados", "geralt.png")
          : path.join(rootDir, "public", "sprites_padronizados", "endriuga.png");
        inputImagePath = fallbackSource;
      }

      const outDir = path.join(rootDir, "public", "sprites_padronizados");
      if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
      const outputPath = path.join(outDir, `${key}.png`);

      // 3. Executa o processador Python de Pixel Art em fila de concorrência 1 com timeout (Item 2.11)
      const scriptPath = path.join(rootDir, "src", "tools", "ai_sprite_processor.py");
      await runHeavyTask(() => execFileAsync("python", [scriptPath, inputImagePath, outputPath, category || "monster"], { timeout: 45000 }));

      const generatedBuffer = fs.readFileSync(outputPath);
      const base64Out = `data:image/png;base64,${generatedBuffer.toString("base64")}`;

      // Fase 2 (Item 2.10): Não grava mais na tabela `assets`; envia para R2 (ou local) e registra em media_manifest
      const uploaded = await saveUploadedMedia({
        subdir: "sprites",
        filename: `${key}.png`,
        buffer: generatedBuffer,
        contentType: "image/png"
      });
      const finalUrl = uploaded.storage === "r2" ? uploaded.url : `/sprites_padronizados/${key}.png`;
      await upsertMediaManifest({
        key,
        category: "spritesheet",
        url: finalUrl,
        storage: uploaded.storage,
        width: 128,
        height: 192
      });

      res.json({
        ok: true,
        key,
        url: finalUrl,
        storage: uploaded.storage,
        warning: uploaded.warning || null,
        base64Data: base64Out,
        aiDescription,
        message: `Sprite '${key}' gerado e padronizado com sucesso com IA!`
      });
    } catch (err) {
      console.error("[Gemini AI] Erro ao gerar sprite:", err);
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // 11.6 EXCLUIR SPRITE (DELETE /sprites/:key) — Blindado contra path traversal
  router.delete("/sprites/:key", checkAdminAuth, async (req, res) => {
    try {
      const rawKey = req.params.key;
      if (!rawKey || rawKey.includes("..") || rawKey.includes("/") || rawKey.includes("\\")) {
        return res.status(400).json({ ok: false, error: "Chave de sprite inválida." });
      }
      const cleanKey = sanitizeSafeKey(rawKey, "");
      if (!cleanKey) return res.status(400).json({ ok: false, error: "Chave do sprite inválida." });

      const spritesDir = path.join(rootDir, "public", "sprites_padronizados");
      const pngPath = safeResolveInside(spritesDir, `${cleanKey}.png`);
      const webpPath = safeResolveInside(spritesDir, `${cleanKey}.webp`);
      if (!pngPath || !webpPath) {
        return res.status(400).json({ ok: false, error: "Caminho de sprite inválido." });
      }

      if (fs.existsSync(pngPath)) {
        try { fs.unlinkSync(pngPath); } catch (e) { console.error("[Delete Sprite] Erro ao excluir png:", e); }
      }
      if (fs.existsSync(webpPath)) {
        try { fs.unlinkSync(webpPath); } catch (e) { console.error("[Delete Sprite] Erro ao excluir webp:", e); }
      }

      // Remove do manifest
      const manifestPath = path.join(spritesDir, "sprites_manifest.json");
      if (fs.existsSync(manifestPath)) {
        try {
          const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
          if (manifest[cleanKey]) {
            delete manifest[cleanKey];
            fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), "utf8");
          }
        } catch (e) {
          console.error("[Delete Sprite] Erro ao atualizar manifest:", e);
        }
      }

      // Remove do banco de dados (tabela assets) se existir
      try {
        await db.execute({
          sql: `DELETE FROM assets WHERE id = ? OR name = ?`,
          args: [`sprite_${cleanKey}`, cleanKey]
        });
      } catch (e) {
        // Tabela pode não conter o registro
      }

      return res.json({ ok: true, message: `Sprite '${cleanKey}' excluído com sucesso.` });
    } catch (err) {
      console.error("[Delete Sprite] Erro:", err);
      return res.status(500).json({ ok: false, error: err.message });
    }
  });

  // 12. TILESETS
  router.get("/tilesets", checkAdminAuth, async (req, res) => {
    try {
      const baseDir = path.join(rootDir, "public", "assets", "tilesets");
      function scanTilesets(dir, prefix = "") {
        let list = [];
        if (!fs.existsSync(dir)) return list;
        const entries = fs.readdirSync(dir, { withFileTypes: true });
        for (const entry of entries) {
          const rel = prefix ? prefix + "/" + entry.name : entry.name;
          const full = path.join(dir, entry.name);
          if (entry.isDirectory()) {
            if (entry.name !== "PSD" && entry.name !== "promo") {
              list = list.concat(scanTilesets(full, rel));
            }
          } else if (/\.(png|jpg|jpeg|webp)$/i.test(entry.name)) {
            const cleanId = rel.replace(/\.[a-z0-9]+$/i, "").replace(/[\/\\\s-]/g, "_").toLowerCase();
            let category = "Geral";
            const relLower = rel.toLowerCase();
            if (relLower.startsWith("outside_") || relLower.startsWith("dungeon_") || relLower.startsWith("inside_") || relLower.startsWith("world_")) category = "RPG Maker MV/MZ Oficial";
            else if (relLower.includes("castle")) category = "Castelos & Fortalezas";
            else if (relLower.includes("dungeon") || relLower.includes("cave")) category = "Masmorras & Cavernas";
            else if (relLower.includes("interior")) category = "Interiores & Casas";
            else if (relLower.includes("ruin")) category = "Ruínas Antigas";
            else if (relLower.includes("town") || relLower.includes("city") || relLower.includes("village")) category = "Cidades & Vilas";
            else if (relLower.includes("nature") || relLower.includes("forest") || relLower.includes("tree")) category = "Florestas & Natureza";
            else if (relLower.includes("dead swamp") || relLower.includes("horror") || relLower.includes("swamp")) category = "Pântano & Terror";
            else if (relLower.includes("ship") || relLower.includes("port") || relLower.includes("boat")) category = "Navios & Portos";
            else if (relLower.includes("snow") || relLower.includes("desert")) category = "Neve & Deserto";
            else if (relLower.includes("building")) category = "Construções";
            else if (relLower.includes("system")) category = "RPG Maker System & Ícones";
            else if (relLower.includes("browserquest") || relLower.includes("bq_")) category = "BrowserQuest";
            else if (relLower.includes("rmvx")) category = "RPG Maker VX (32x32)";
            else if (relLower.includes("rmmv")) category = "RPG Maker MV (48x48)";
            else if (relLower.includes("props") || relLower.includes("candle") || relLower.includes("torch") || relLower.includes("decorative")) category = "Objetos & Decoração";

            list.push({
              id: cleanId,
              name: entry.name.replace(/\.[a-z0-9]+$/i, "").replace(/_/g, " "),
              relPath: rel.replace(/\\/g, "/"),
              url: "/assets/tilesets/" + rel.replace(/\\/g, "/"),
              category
            });
          }
        }
        return list;
      }

      const list = scanTilesets(baseDir);
      res.json(list);
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post("/tilesets/upload", checkAdminAuth, async (req, res) => {
    try {
      const { id, base64Data } = req.body;
      if (!id || !base64Data) return res.status(400).json({ ok: false, error: "ID e imagem são obrigatórios." });

      const upCheck = validateBase64Upload(base64Data, { kind: "image", maxBytes: 10 * 1024 * 1024 });
      if (!upCheck.ok) {
        return res.status(400).json({ ok: false, error: upCheck.error });
      }
      const cleanId = sanitizeSafeKey(id, "tileset");
      const buffer = upCheck.buffer;

      const tilesetDir = path.join(rootDir, "public", "assets", "tilesets");
      if (!fs.existsSync(tilesetDir)) fs.mkdirSync(tilesetDir, { recursive: true });

      const filePath = safeResolveInside(tilesetDir, `${cleanId}.png`);
      if (!filePath) return res.status(400).json({ ok: false, error: "ID de tileset inválido." });
      fs.writeFileSync(filePath, buffer);

      res.json({
        ok: true,
        id: cleanId,
        url: `/assets/tilesets/${cleanId}.png`,
        message: `Tileset '${cleanId}' enviado com sucesso!`
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // 13. GERENCIADOR DE HERÓIS & PERSONAGENS (CLASSES)
  router.get("/heroes", checkAdminAuth, async (req, res) => {
    try {
      const result = await db.execute("SELECT * FROM hero_classes ORDER BY name ASC");
      res.json(result.rows);
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.get("/heroes/:id/skills", checkAdminAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const result = await db.execute({
        sql: "SELECT * FROM skills WHERE hero_id = ? ORDER BY slot ASC",
        args: [id]
      });
      res.json(result.rows);
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post("/heroes/:id/skills", checkAdminAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const skills = req.body.skills;
      if (Array.isArray(skills)) {
        // 1.1 Valida todas as fórmulas antes de gravar qualquer uma no banco
        for (const s of skills) {
          if (s.formula !== undefined && s.formula !== null && String(s.formula).trim() !== "") {
            const fCheck = validateSkillFormula(s.formula);
            if (!fCheck.valid) {
              return res.status(400).json({ ok: false, error: `Fórmula inválida na skill '${s.name || s.slot}': ${fCheck.error}` });
            }
          }
        }
        for (const s of skills) {
          const slotNum = Number(s.slot) || 1;
          const skillId = s.id || `${id}_${slotNum}`;
          await db.execute({
            sql: `INSERT INTO skills (id, hero_id, slot, name, energy_cost, cooldown_ms, range, damage_multiplier, effect_type, animation_id, cast_anim, icon_url, required_level, description, formula)
                  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                  ON CONFLICT(id) DO UPDATE SET
                    slot = excluded.slot,
                    name = excluded.name,
                    energy_cost = excluded.energy_cost,
                    cooldown_ms = excluded.cooldown_ms,
                    range = excluded.range,
                    damage_multiplier = excluded.damage_multiplier,
                    effect_type = excluded.effect_type,
                    animation_id = excluded.animation_id,
                    icon_url = excluded.icon_url,
                    required_level = excluded.required_level,
                    description = excluded.description,
                    formula = excluded.formula`,
            args: [
              skillId, id, slotNum, s.name || `Habilidade ${slotNum}`,
              Number(s.energy_cost) || 0, Number(s.cooldown_ms) || 1000, Number(s.range) || 60,
              Number(s.damage_multiplier) || 1.0, s.effect_type || "damage", s.animation_id || "anim_slash",
              s.cast_anim || "lunge", s.icon_url || "/assets/icons/sk_sword.png",
              Number(s.required_level) || 1, s.description || "", s.formula || ""
            ]
          });
        }
        await gameData.loadAll();
      }
      res.json({ ok: true, message: "Habilidades salvas com sucesso!" });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post("/heroes", checkAdminAuth, async (req, res) => {
    try {
      const {
        id, name, title, archetype, base_hp, base_energy,
        base_attack, base_defense, base_speed, sprite_key, description,
        move_speed, attack_speed_ms, magic_attack, magic_defense, debuff_resistance, crit_resistance,
        subclass, initial_equipment, equip_restrictions,
        hp_per_level, energy_per_level, attack_per_level, defense_per_level,
        exp_curve, stat_curves
      } = req.body;

      if (!id || !name) {
        return res.status(400).json({ ok: false, error: "ID e Nome do personagem são obrigatórios." });
      }

      const cleanId = id.toLowerCase().replace(/[^a-z0-9_]/g, "_");
      const spriteKey = sprite_key || cleanId;
      const portraitUrl = `/sprites_padronizados/${spriteKey}.png`;
      const spriteUrl = `/sprites_padronizados/${spriteKey}.png`;

      await db.execute({
        sql: `INSERT INTO hero_classes 
              (id, name, title, archetype, base_hp, base_energy, base_attack, base_defense, sprite_key, description, portrait_url, sprite_url, move_speed, attack_speed_ms, magic_attack, magic_defense, debuff_resistance, crit_resistance, subclass, initial_equipment, equip_restrictions, hp_per_level, energy_per_level, attack_per_level, defense_per_level, exp_curve, stat_curves)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
              ON CONFLICT(id) DO UPDATE SET
                name = excluded.name,
                title = excluded.title,
                archetype = excluded.archetype,
                base_hp = excluded.base_hp,
                base_energy = excluded.base_energy,
                base_attack = excluded.base_attack,
                base_defense = excluded.base_defense,
                sprite_key = excluded.sprite_key,
                description = excluded.description,
                portrait_url = excluded.portrait_url,
                sprite_url = excluded.sprite_url,
                move_speed = excluded.move_speed,
                attack_speed_ms = excluded.attack_speed_ms,
                magic_attack = excluded.magic_attack,
                magic_defense = excluded.magic_defense,
                debuff_resistance = excluded.debuff_resistance,
                crit_resistance = excluded.crit_resistance,
                subclass = excluded.subclass,
                initial_equipment = excluded.initial_equipment,
                equip_restrictions = excluded.equip_restrictions,
                hp_per_level = excluded.hp_per_level,
                energy_per_level = excluded.energy_per_level,
                attack_per_level = excluded.attack_per_level,
                defense_per_level = excluded.defense_per_level,
                exp_curve = excluded.exp_curve,
                stat_curves = excluded.stat_curves`,
        args: [
          cleanId, name, title || "Aventureiro de Teméria", archetype || "Bruxo Combatente",
          Number(base_hp) || 450, Number(base_energy) || 200,
          Number(base_attack) || 45, Number(base_defense) || 20,
          spriteKey, description || "",
          portraitUrl, spriteUrl,
          Number(move_speed) || Number(base_speed) || 130,
          Number(attack_speed_ms) || 800,
          Number(magic_attack) || 35,
          Number(magic_defense) || 18,
          Number(debuff_resistance) || 15,
          Number(crit_resistance) || 15,
          subclass || "Escola do Lobo",
          typeof initial_equipment === "object" ? JSON.stringify(initial_equipment) : (initial_equipment || "{}"),
          equip_restrictions || "all",
          Number(hp_per_level) || 35,
          Number(energy_per_level) || 10,
          Number(attack_per_level) || 4,
          Number(defense_per_level) || 2,
          typeof exp_curve === "object" ? JSON.stringify(exp_curve) : (exp_curve || '{"base":30,"extra":20,"accA":30,"accB":30}'),
          typeof stat_curves === "object" ? JSON.stringify(stat_curves) : (stat_curves || "{}")
        ]
      });

      // Se não tiver habilidades, cria as 8 habilidades padrão para este herói
      const existingSkills = await db.execute({ sql: "SELECT COUNT(*) as c FROM skills WHERE hero_id = ?", args: [cleanId] });
      if (existingSkills.rows[0].c === 0) {
        const defaultSkillNames = ["Golpe Primário", "Golpe Pesado", "Sinal Rúnico", "Impacto Mágico", "Defesa Arcana", "Armadilha", "Controle Mental", "Canalização"];
        for (let s = 1; s <= 8; s++) {
          await db.execute({
            sql: `INSERT INTO skills (id, hero_id, slot, name, energy_cost, cooldown_ms, range, damage_multiplier, effect_type, animation_id, cast_anim, icon_url, required_level, description)
                  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            args: [
              `${cleanId}_${s}`, cleanId, s, `${defaultSkillNames[s - 1]} (${name})`,
              s === 1 ? 0 : s * 8, s === 1 ? 800 : s * 1200, 60,
              1.0 + s * 0.3, s === 1 ? "damage" : "damage", "anim_slash", "lunge",
              "/assets/icons/sk_sword.png", [1, 2, 3, 5, 7, 10, 13, 16][s - 1] || 1,
              `Habilidade ${s} treinada de ${name}.`
            ]
          });
        }
      }

      await gameData.loadAll();
      res.json({ ok: true, message: `Personagem '${name}' salvo com sucesso!`, id: cleanId });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // ÍCONES & RETRATOS DISPONÍVEIS NO SERVIDOR (Busca recursiva em subpastas)
  router.get("/icons", checkAdminAuth, async (req, res) => {
    try {
      const iconsBaseDir = path.join(process.cwd(), "public", "assets", "icons");
      const portraitsDir = path.join(process.cwd(), "public", "assets", "portraits");
      const results = [];

      function scanDirRecursive(dir, relPrefix = "/assets/icons", cat = "Ícone") {
        if (!fs.existsSync(dir)) return;
        const entries = fs.readdirSync(dir, { withFileTypes: true });
        for (const entry of entries) {
          const fullPath = path.join(dir, entry.name);
          if (entry.isDirectory()) {
            scanDirRecursive(fullPath, `${relPrefix}/${entry.name}`, cat);
          } else if (/\.(png|webp|jpg)$/i.test(entry.name)) {
            results.push({
              name: entry.name.replace(/\.[^/.]+$/, ""),
              path: `${relPrefix}/${entry.name}`,
              category: cat
            });
          }
        }
      }

      scanDirRecursive(iconsBaseDir, "/assets/icons", "Ícone");

      if (fs.existsSync(portraitsDir)) {
        const portraitFiles = fs.readdirSync(portraitsDir).filter(f => /\.(png|webp|jpg)$/i.test(f));
        for (const file of portraitFiles) {
          results.push({
            name: file.replace(/\.[^/.]+$/, ""),
            path: `/assets/portraits/${file}`,
            category: "Retrato"
          });
        }
      }

      res.json(results);
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // Upload Direto de Ícone / Imagem para o Bestiário ou Monstros
  router.post("/bestiary/upload-icon", checkAdminAuth, async (req, res) => {
    try {
      const { filename, base64Data, monsterId } = req.body;
      if (!filename || !base64Data) {
        return res.status(400).json({ ok: false, error: "Nome do arquivo e base64Data são obrigatórios." });
      }

      const upCheck = validateBase64Upload(base64Data, { kind: "image", maxBytes: 4 * 1024 * 1024 });
      if (!upCheck.ok) {
        return res.status(400).json({ ok: false, error: upCheck.error });
      }
      const cleanName = `${sanitizeSafeKey(filename, "icon")}${upCheck.ext}`;
      const buffer = upCheck.buffer;

      const targetDir = path.join(process.cwd(), "public", "assets", "icons", "witcher3");
      if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true });

      const finalFilename = `bestiary_${Date.now()}_${cleanName}`;
      const targetPath = safeResolveInside(targetDir, finalFilename);
      if (!targetPath) return res.status(400).json({ ok: false, error: "Nome de arquivo inválido." });
      fs.writeFileSync(targetPath, buffer);

      const iconUrl = `/assets/icons/witcher3/${finalFilename}`;

      if (monsterId) {
        // Atualiza imediatamente a tabela bestiary se o monsterId foi fornecido
        try {
          await db.execute({
            sql: "UPDATE bestiary SET icon_url = ? WHERE id = ?",
            args: [iconUrl, monsterId]
          });
        } catch (dbErr) {
          console.warn("[Bestiary Upload] Erro ao atualizar banco:", dbErr.message);
        }
      }

      res.json({
        ok: true,
        url: iconUrl,
        filename: finalFilename,
        message: "Ícone do Bestiário carregado com sucesso!"
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.delete("/heroes/:id", checkAdminAuth, async (req, res) => {
    try {
      const { id } = req.params;
      const chars = await db.execute({ sql: "SELECT COUNT(*) as c FROM characters WHERE hero_id = ?", args: [id] });
      if (Number(chars.rows[0]?.c || 0) > 0) {
        return res.status(409).json({
          ok: false,
          error: `Não é possível excluir o herói '${id}': em uso por ${chars.rows[0].c} personagem(ns) em characters.`
        });
      }
      await db.execute({ sql: "DELETE FROM hero_classes WHERE id = ?", args: [id] });
      await db.execute({ sql: "DELETE FROM skills WHERE hero_id = ?", args: [id] });
      await gameData.loadAll();
      res.json({ ok: true, message: `Personagem '${id}' e suas habilidades foram removidos com sucesso.` });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // 14. ANIMAÇÕES RPG MAKER (VFX) - CRUD COMPLETO
  router.get("/animations", checkAdminAuth, async (req, res) => {
    try {
      const rs = await db.execute("SELECT * FROM animations ORDER BY name ASC");
      const list = rs.rows.map(r => ({
        ...r,
        url: r.sheet_url || `/assets/animations/${r.name}.png`,
        frame_w: r.cell_w || 192,
        frame_h: r.cell_h || 192,
        scale: r.scale ?? 1.0,
        range_px: r.range_px ?? 160,
        origin: r.origin || "target",
        offset_x: r.offset_x ?? 0,
        offset_y: r.offset_y ?? 0,
        weapon_style: r.weapon_style || "none",
        rotation: r.rotation ?? 0,
        auto_rotate_to_target: r.auto_rotate_to_target ?? 0
      }));
      res.json(list);
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post("/animations", checkAdminAuth, async (req, res) => {
    try {
      const {
        id, name, sheet_url, cell_w, cell_h, columns, frame_count, fps,
        scale, range_px, origin, offset_x, offset_y, weapon_style, rotation, auto_rotate_to_target
      } = req.body;
      if (!id || !name) return res.status(400).json({ ok: false, error: "ID e Nome são obrigatórios." });

      await db.execute({
        sql: `INSERT INTO animations (
                id, name, sheet_url, cell_w, cell_h, columns, frame_count, fps,
                scale, range_px, origin, offset_x, offset_y, weapon_style, rotation, auto_rotate_to_target
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
              ON CONFLICT(id) DO UPDATE SET
                name=excluded.name, sheet_url=excluded.sheet_url, cell_w=excluded.cell_w, cell_h=excluded.cell_h,
                columns=excluded.columns, frame_count=excluded.frame_count, fps=excluded.fps,
                scale=excluded.scale, range_px=excluded.range_px, origin=excluded.origin,
                offset_x=excluded.offset_x, offset_y=excluded.offset_y, weapon_style=excluded.weapon_style,
                rotation=excluded.rotation, auto_rotate_to_target=excluded.auto_rotate_to_target`,
        args: [
          id, name, sheet_url || "", cell_w || 192, cell_h || 192, columns || 5, frame_count || 15, fps || 16,
          scale ?? 1.0, range_px ?? 160, origin || "target", offset_x ?? 0, offset_y ?? 0,
          weapon_style || "none", rotation ?? 0, auto_rotate_to_target ? 1 : 0
        ]
      });

      await gameData.loadAll();
      res.json({ ok: true, message: "Animação VFX salva com sucesso!" });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post("/animations/clone", checkAdminAuth, async (req, res) => {
    try {
      const { sourceId, newId, newName } = req.body;
      if (!sourceId || !newId || !newName) {
        return res.status(400).json({ ok: false, error: "ID de origem, novo ID e novo Nome são obrigatórios." });
      }
      const src = await db.execute({ sql: "SELECT * FROM animations WHERE id = ?", args: [sourceId] });
      if (src.rows.length === 0) return res.status(404).json({ ok: false, error: "Animação de origem não encontrada." });

      const s = src.rows[0];
      await db.execute({
        sql: `INSERT INTO animations (
                id, name, sheet_url, cell_w, cell_h, columns, frame_count, fps,
                scale, range_px, origin, offset_x, offset_y, weapon_style, rotation, auto_rotate_to_target
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          newId, newName, s.sheet_url, s.cell_w, s.cell_h, s.columns, s.frame_count, s.fps,
          s.scale ?? 1.0, s.range_px ?? 160, s.origin || "target", s.offset_x ?? 0, s.offset_y ?? 0,
          s.weapon_style || "none", s.rotation ?? 0, s.auto_rotate_to_target ?? 0
        ]
      });

      await gameData.loadAll();
      res.json({ ok: true, message: `Animação clonada com sucesso como '${newName}'!` });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.delete("/animations/:id", checkAdminAuth, async (req, res) => {
    try {
      const { id } = req.params;
      await db.execute({ sql: "DELETE FROM animations WHERE id = ?", args: [id] });
      await gameData.loadAll();
      res.json({ ok: true, message: "Animação excluída com sucesso!" });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // 15. RECARREGAR CACHE
  router.post("/reload-cache", checkAdminAuth, async (req, res) => {
    try {
      await gameData.loadAll();
      await gameEngine.mapManager.loadAllMaps();
      if (gameEngine?.loot) await gameEngine.loot.init();
      res.json({ ok: true, message: "Cache recarregado com sucesso no servidor!" });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // 16. BESTIÁRIO DO CONTINENTE (CRUD)
  router.get("/bestiary", checkAdminAuth, async (req, res) => {
    try {
      const rs = await db.execute("SELECT * FROM bestiary ORDER BY category ASC, name ASC");
      const list = rs.rows.map(r => ({
        ...r,
        weaknesses: typeof r.weaknesses === "string" ? JSON.parse(r.weaknesses || "[]") : (r.weaknesses || [])
      }));
      res.json(list);
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post("/bestiary", checkAdminAuth, async (req, res) => {
    try {
      const { id, name, category, danger, icon, sprite, quote, lore, weaknesses } = req.body;
      if (!id || !name || !category) {
        return res.status(400).json({ ok: false, error: "ID, Nome e Categoria são obrigatórios." });
      }
      const weakStr = typeof weaknesses === "object" ? JSON.stringify(weaknesses) : (weaknesses || "[]");
      await db.execute({
        sql: `INSERT INTO bestiary (id, name, category, danger, icon, sprite, quote, lore, weaknesses, updated_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
              ON CONFLICT(id) DO UPDATE SET
                name=excluded.name, category=excluded.category, danger=excluded.danger,
                icon=excluded.icon, sprite=excluded.sprite, quote=excluded.quote,
                lore=excluded.lore, weaknesses=excluded.weaknesses, updated_at=CURRENT_TIMESTAMP`,
        args: [id, name, category, danger || "", icon || "", sprite || "", quote || "", lore || "", weakStr]
      });
      res.json({ ok: true, message: "Criatura do Bestiário salva com sucesso no banco de dados!" });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.delete("/bestiary/:id", checkAdminAuth, async (req, res) => {
    try {
      await db.execute({
        sql: "DELETE FROM bestiary WHERE id = ?",
        args: [req.params.id]
      });
      res.json({ ok: true, message: "Criatura removida do Bestiário." });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // 17. QUADRO DE AVISOS E MISSÕES (CRUD)
  router.get("/quests", checkAdminAuth, async (req, res) => {
    try {
      const rs = await db.execute("SELECT * FROM game_quests ORDER BY category ASC, level_req ASC, created_at ASC");
      res.json(rs.rows);
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post("/quests", checkAdminAuth, async (req, res) => {
    try {
      const { id, category, title, level_req, description, lore, target_type, target_count, reward_gold, reward_exp, reward_item_id, map_id, status } = req.body;
      if (!id || !title || !category) {
        return res.status(400).json({ ok: false, error: "ID, Título e Categoria são obrigatórios." });
      }
      await db.execute({
        sql: `INSERT INTO game_quests (id, category, title, level_req, description, lore, target_type, target_count, reward_gold, reward_exp, reward_item_id, map_id, status, created_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
              ON CONFLICT(id) DO UPDATE SET
                category=excluded.category, title=excluded.title, level_req=excluded.level_req,
                description=excluded.description, lore=excluded.lore, target_type=excluded.target_type,
                target_count=excluded.target_count, reward_gold=excluded.reward_gold, reward_exp=excluded.reward_exp,
                reward_item_id=excluded.reward_item_id, map_id=excluded.map_id, status=excluded.status`,
        args: [
          id, category, title, level_req || "Nv. 1+", description || "", lore || "",
          target_type || "", Number(target_count) || 1, Number(reward_gold) || 0,
          Number(reward_exp) || 0, reward_item_id || "", map_id || "vizima", status || "active"
        ]
      });
      res.json({ ok: true, message: "Missão do Quadro de Avisos salva com sucesso no banco de dados!" });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.delete("/quests/:id", checkAdminAuth, async (req, res) => {
    try {
      await db.execute({
        sql: "DELETE FROM game_quests WHERE id = ?",
        args: [req.params.id]
      });
      res.json({ ok: true, message: "Missão removida do Quadro de Avisos com sucesso." });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  return router;
}
