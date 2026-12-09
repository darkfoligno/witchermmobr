import { AsyncLocalStorage } from "node:async_hooks";

/**
 * Mutex reentrante por jogador com timeout (Fase 2 - Item 2.1).
 * Serializa operações econômicas (shop_buy, mail_claim, market_buyout) e savePlayer
 * para o mesmo characterId, eliminando race conditions e deadlocks.
 */
const playerLocks = new Map();
const lockContext = new AsyncLocalStorage();

export function withPlayerLock(playerId, fn, { timeoutMs = 15000 } = {}) {
  if (!playerId) return Promise.resolve().then(fn);

  const activeSet = lockContext.getStore();
  if (activeSet && activeSet.has(playerId)) {
    return Promise.resolve().then(fn);
  }

  const prev = playerLocks.get(playerId) || Promise.resolve();
  const nextSet = new Set(activeSet || []);
  nextSet.add(playerId);

  let releaseSelf;
  const selfGate = new Promise((resolve) => {
    releaseSelf = resolve;
  });
  playerLocks.set(playerId, selfGate);

  const runWithTimeout = async () => {
    let timer = null;
    try {
      const waitPrev = prev.catch(() => {});
      if (timeoutMs > 0) {
        await Promise.race([
          waitPrev,
          new Promise((_, reject) => {
            timer = setTimeout(() => reject(new Error(`[PlayerLock] Timeout (${timeoutMs}ms) aguardando lock de ${playerId}`)), timeoutMs);
          })
        ]);
        clearTimeout(timer);
        timer = null;
      } else {
        await waitPrev;
      }

      if (timeoutMs > 0) {
        return await Promise.race([
          lockContext.run(nextSet, () => Promise.resolve().then(fn)),
          new Promise((_, reject) => {
            timer = setTimeout(() => reject(new Error(`[PlayerLock] Timeout (${timeoutMs}ms) executando lock de ${playerId}`)), timeoutMs);
          })
        ]);
      }
      return await lockContext.run(nextSet, () => Promise.resolve().then(fn));
    } finally {
      if (timer) clearTimeout(timer);
      releaseSelf();
      if (playerLocks.get(playerId) === selfGate) {
        playerLocks.delete(playerId);
      }
    }
  };

  return runWithTimeout();
}
