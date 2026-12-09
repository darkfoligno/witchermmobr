import { db } from "../db/client.js";

const DEFAULT_STATUS = {
  offline: false,
  preset: "beta",
  message: "Próxima etapa da fase Beta não está liberada ainda..."
};

let currentStatus = { ...DEFAULT_STATUS };

export async function loadServerStatus() {
  try {
    const res = await db.execute({
      sql: "SELECT value FROM server_settings WHERE key = ?",
      args: ["maintenance_mode"]
    });
    const raw = res.rows?.[0]?.value;
    if (raw) {
      const parsed = JSON.parse(raw);
      currentStatus = {
        offline: Boolean(parsed.offline),
        preset: String(parsed.preset || "beta"),
        message: String(parsed.message || DEFAULT_STATUS.message)
      };
    }
  } catch (err) {
    console.warn("[ServerStatus] Erro ao carregar maintenance_mode:", err.message);
  }
  return { ...currentStatus };
}

export function getServerStatus() {
  return { ...currentStatus };
}

export async function setServerStatus(next = {}) {
  const updated = {
    offline: Boolean(next.offline),
    preset: String(next.preset || currentStatus.preset || "custom"),
    message: String(next.message || DEFAULT_STATUS.message).trim() || DEFAULT_STATUS.message
  };
  await db.execute({
    sql: "INSERT OR REPLACE INTO server_settings (key, value) VALUES (?, ?)",
    args: ["maintenance_mode", JSON.stringify(updated)]
  });
  currentStatus = updated;
  return { ...currentStatus };
}
