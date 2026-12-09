import { closeDb } from "../db/client.js";
import { PersistenceManager } from "../db/persistence.js";

let shuttingDown = false;

/**
 * Fase 3.5 (Item L): Função reutilizável e testável de gracefulShutdown.
 * Em uncaughtException aplica timeout rígido de 3s e sai com código 1.
 */
export async function executeGracefulShutdown({
  signal = "SIGTERM",
  exitCode = 0,
  gameEngine,
  io = null,
  server = null,
  intervals = [],
  skipCloseDb = false,
  exitFn = (code) => process.exit(code)
}) {
  if (shuttingDown || gameEngine?.shuttingDown) return;
  shuttingDown = true;
  if (gameEngine) {
    gameEngine.shuttingDown = true;
  }

  const startedAt = Date.now();
  const envTimeout = Number(process.env.SHUTDOWN_TIMEOUT_MS) || 8000;
  const timeoutMs = signal === "uncaughtException" ? 3000 : envTimeout;
  let forced = false;
  const forceTimer = setTimeout(() => {
    forced = true;
    console.error(`[Shutdown] Timeout de ${timeoutMs}ms atingido (${signal}), forçando encerramento.`);
    exitFn(exitCode || 1);
  }, timeoutMs);
  forceTimer.unref?.();

  let saveResult = { writes: 0, totalPlayers: 0 };
  try {
    for (const iv of intervals) {
      if (iv) clearInterval(iv);
    }
    if (io) {
      try {
        io.emit("server_restarting", { reason: signal, ts: Date.now() });
        io.emit("system_event", {
          category: "system",
          text: "🔄 Servidor reiniciando para atualização. Seu progresso foi salvo e você será reconectado automaticamente."
        });
      } catch {}
    }
    if (gameEngine && typeof gameEngine.stop === "function") {
      gameEngine.stop();
    }
    if (gameEngine?.players) {
      saveResult = await PersistenceManager.batchSavePlayers(gameEngine.players, { forceAll: true });
    }
    if (PersistenceManager.pendingSaves?.size > 0) {
      for (const charId of Array.from(PersistenceManager.pendingSaves.keys())) {
        await PersistenceManager.flushPendingSave(charId);
      }
    }
    await PersistenceManager.flushSecurityLogs({ forceAll: true });
    await PersistenceManager.resetAllOnlineFlags();
    if (io) {
      await new Promise((resolve) => {
        io.close(() => resolve());
      });
    }
    if (server) {
      await new Promise((resolve) => {
        server.close(() => resolve());
      });
    }
    if (!skipCloseDb) {
      closeDb();
    }
  } catch (err) {
    console.error("[Shutdown] Erro durante encerramento gracioso:", err);
    exitCode = exitCode || 1;
  } finally {
    clearTimeout(forceTimer);
  }

  const elapsedMs = Date.now() - startedAt;
  if (!forced) {
    exitFn(exitCode);
  }
  return { elapsedMs, saveResult, exitCode };
}
