import { closeDb } from "../db/client.js";
import { PersistenceManager } from "../db/persistence.js";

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
  const startedAt = Date.now();
  const timeoutMs = signal === "uncaughtException" ? 3000 : 8000;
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
    if (gameEngine && typeof gameEngine.stop === "function") {
      gameEngine.stop();
    }
    if (gameEngine?.players) {
      saveResult = await PersistenceManager.batchSavePlayers(gameEngine.players, { forceAll: true });
    }
    await PersistenceManager.flushSecurityLogs({ forceAll: true });
    await PersistenceManager.resetAllOnlineFlags();
    if (io && server) {
      await new Promise((resolve) => {
        io.close(() => server.close(() => resolve()));
      });
    }
    if (!skipCloseDb) {
      closeDb();
    }
  } finally {
    clearTimeout(forceTimer);
  }

  const elapsedMs = Date.now() - startedAt;
  if (!forced) {
    exitFn(exitCode);
  }
  return { elapsedMs, saveResult, exitCode };
}
