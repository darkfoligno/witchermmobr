import { PersistenceManager } from "../db/persistence.js";

const ACTION_HISTORY = new Map(); // `${playerId}:${action}` -> { timestamps: number[], lastAlertAt: number }
const WINDOW_SIZE = 20;
const MIN_SAMPLES_FOR_STDDEV = 15;
const STDDEV_THRESHOLD_MS = 12;
const MIN_MEAN_FAST_MS = 650;
const ALERT_COOLDOWN_MS = 5 * 60 * 1000;

/**
 * Monitora intervalos de ações repetitivas (ex.: player_cast_skill, chest_open)
 * sem auto-ban: aplica micro-throttle suave e registra alerta de auditoria para revisão do ADM.
 */
export function recordAndCheckAntiMacro(player, action, now = Date.now(), ip = "127.0.0.1") {
  if (!player?.id || !action) return { suspicious: false, throttleMs: 0 };

  const key = `${player.id}:${action}`;
  let entry = ACTION_HISTORY.get(key);
  if (!entry) {
    entry = { timestamps: [], lastAlertAt: 0 };
    ACTION_HISTORY.set(key, entry);
  }

  entry.timestamps.push(now);
  if (entry.timestamps.length > WINDOW_SIZE + 1) {
    entry.timestamps.shift();
  }

  if (entry.timestamps.length < MIN_SAMPLES_FOR_STDDEV + 1) {
    return { suspicious: false, throttleMs: 0 };
  }

  const intervals = [];
  for (let i = 1; i < entry.timestamps.length; i++) {
    const dt = entry.timestamps[i] - entry.timestamps[i - 1];
    if (dt >= 20 && dt <= 5000) {
      intervals.push(dt);
    }
  }

  if (intervals.length < MIN_SAMPLES_FOR_STDDEV) {
    return { suspicious: false, throttleMs: 0 };
  }

  const mean = intervals.reduce((a, b) => a + b, 0) / intervals.length;
  const variance = intervals.reduce((acc, dt) => acc + Math.pow(dt - mean, 2), 0) / intervals.length;
  const stddev = Math.sqrt(variance);

  const isRoboticTiming = stddev < STDDEV_THRESHOLD_MS && mean <= 2500;
  const isInhumanBurst = mean < 85 && intervals.length >= 18;

  if (isRoboticTiming || (isInhumanBurst && mean < MIN_MEAN_FAST_MS)) {
    if (now - entry.lastAlertAt >= ALERT_COOLDOWN_MS) {
      entry.lastAlertAt = now;
      const details = {
        action,
        playerName: player.name || player.username || player.id,
        samples: intervals.length,
        meanMs: Math.round(mean * 100) / 100,
        stddevMs: Math.round(stddev * 100) / 100,
        detectedAt: new Date(now).toISOString()
      };
      PersistenceManager.logSecurityViolation(
        player.userId || null,
        player.id,
        "ANTI_MACRO_HEURISTIC",
        JSON.stringify(details),
        ip
      ).catch(() => {});
    }
    return { suspicious: true, throttleMs: 320, meanMs: mean, stddevMs: stddev };
  }

  return { suspicious: false, throttleMs: 0 };
}

export function clearAntiMacroForPlayer(playerId) {
  if (!playerId) return;
  for (const k of ACTION_HISTORY.keys()) {
    if (k.startsWith(`${playerId}:`)) {
      ACTION_HISTORY.delete(k);
    }
  }
}
