/**
 * Mutex por jogador (Fase 2 - Item 2.1).
 * Serializa operações econômicas (shop_buy, mail_claim, market_buyout) e savePlayer
 * para o mesmo characterId, eliminando race conditions entre autosave e SQL atômico.
 */
const playerLocks = new Map();

export function withPlayerLock(playerId, fn) {
  if (!playerId) return Promise.resolve().then(fn);
  const prev = playerLocks.get(playerId) || Promise.resolve();
  const next = prev
    .catch(() => {})
    .then(() => fn())
    .finally(() => {
      if (playerLocks.get(playerId) === next) {
        playerLocks.delete(playerId);
      }
    });
  playerLocks.set(playerId, next);
  return next;
}
