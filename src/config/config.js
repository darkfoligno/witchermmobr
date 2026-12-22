import crypto from "crypto";
import dotenv from "dotenv";

dotenv.config();

const DEV_FALLBACK_JWT_SECRET = "witcher_mmo_super_secret_key_2026_wolf_school";

const resolveJwtSecret = () => {
  const envSecret = typeof process.env.JWT_SECRET === "string" ? process.env.JWT_SECRET.trim() : "";
  const isProd = (process.env.NODE_ENV || "development") === "production";
  if (envSecret.length >= 32 && (!isProd || envSecret !== DEV_FALLBACK_JWT_SECRET)) {
    return envSecret;
  }
  if (isProd) {
    console.error("[SECURITY CRITICAL] JWT_SECRET ausente, curto ou padrão inseguro em produção! Gerando segredo efêmero criptográfico para esta instância.");
    return crypto.randomBytes(48).toString("hex");
  }
  return envSecret || DEV_FALLBACK_JWT_SECRET;
};

export const CONFIG = {
  PORT: parseInt(process.env.PORT || "3000", 10),
  NODE_ENV: process.env.NODE_ENV || "development",
  
  // Taxa do loop autoritativo no servidor (20 Hz = ticks a cada 50ms)
  TICK_RATE: parseInt(process.env.TICK_RATE || "20", 10),
  TICK_INTERVAL_MS: 1000 / parseInt(process.env.TICK_RATE || "20", 10),
  
  // Frequência de transmissão de snapshots para otimizar largura de banda (10 Hz = a cada 100ms)
  SNAPSHOT_BROADCAST_MS: 100,

  // Intervalo de persistência automática de jogadores no Turso (30 segundos)
  AUTO_SAVE_INTERVAL_MS: 30000,

  // Limite máximo de jogadores conectados
  MAX_PLAYERS: parseInt(process.env.MAX_PLAYERS || "100", 10),
  
  // Segredo JWT para autenticação
  JWT_SECRET: resolveJwtSecret(),
  
  // Fonte única de velocidade de movimento (Fase 3 - Item 3.3, compartilhada com cliente)
  MOVEMENT: {
    BASE_SPEED_SCALE: 1.1,
    DEFAULT_MOVE_SPEED: 130
  },

  // Proteções Anti-Cheat & Rate Limits
  ANTI_CHEAT: {
    MAX_MOVE_PACKETS_PER_SEC: 45, // Máximo de pacotes de movimento permitidos por segundo
    MAX_SKILL_PACKETS_PER_SEC: 10, // Máximo de requisições de skill por segundo
    SPEED_TOLERANCE: 1.45,        // Tolerância de 45% para jitter / latência de rede e monitores de alta taxa (Hz)
    TELEPORT_THRESHOLD: 180,       // Distância máxima permitida em 1 tick (exceto blink de Ciri)
    MAP_BOUNDS: {
      minX: 16,
      maxX: 4096,
      minY: 16,
      maxY: 3200
    }
  },

  // Economia e Drops
  INVENTORY: {
    MAX_SLOTS: 20
  }
};
