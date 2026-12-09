let restartPerformer = null;
let restartTimer = null;
let restartState = {
  active: false,
  remainingSec: 0,
  totalSec: 0,
  reason: "",
  actor: "",
  scheduledAt: 0
};

export function setRestartPerformer(fn) {
  restartPerformer = typeof fn === "function" ? fn : null;
}

export function getRestartState() {
  return { ...restartState };
}

export function cancelRestart(gameEngine) {
  if (restartTimer) {
    clearInterval(restartTimer);
    restartTimer = null;
  }
  const wasActive = restartState.active;
  restartState = {
    active: false,
    remainingSec: 0,
    totalSec: 0,
    reason: "",
    actor: "",
    scheduledAt: 0
  };
  if (wasActive && gameEngine?.io) {
    gameEngine.io.emit("server_restart_countdown", { cancelled: true, remainingSec: 0 });
    gameEngine.io.emit("system_event", {
      category: "system",
      text: "🟢 O reinício agendado do servidor foi cancelado."
    });
  }
  return { ok: true, cancelled: wasActive };
}

export function scheduleRestart({ gameEngine, seconds = 30, reason = "Atualização do servidor", actor = "admin" } = {}) {
  if (restartTimer) {
    clearInterval(restartTimer);
    restartTimer = null;
  }

  const totalSec = Math.max(0, Math.min(600, Math.floor(Number(seconds) || 0)));
  const cleanReason = String(reason || "Atualização do servidor").slice(0, 160);
  const exitCode = Number(process.env.RESTART_EXIT_CODE ?? 75);

  const triggerNow = () => {
    restartState.active = false;
    if (restartPerformer) {
      Promise.resolve(restartPerformer("RESTART", exitCode)).catch((err) => {
        console.error("[RestartCoordinator] Falha ao executar restart:", err);
        process.exit(exitCode);
      });
    } else {
      process.exit(exitCode);
    }
  };

  if (totalSec === 0) {
    restartState = {
      active: true,
      remainingSec: 0,
      totalSec: 0,
      reason: cleanReason,
      actor: String(actor || "admin"),
      scheduledAt: Date.now()
    };
    triggerNow();
    return getRestartState();
  }

  restartState = {
    active: true,
    remainingSec: totalSec,
    totalSec,
    reason: cleanReason,
    actor: String(actor || "admin"),
    scheduledAt: Date.now()
  };

  const announce = (rem) => {
    if (!gameEngine?.io) return;
    gameEngine.io.emit("server_restart_countdown", {
      remainingSec: rem,
      totalSec,
      reason: cleanReason
    });
    if (rem === totalSec || [60, 30, 15, 10, 5, 3, 2, 1].includes(rem)) {
      gameEngine.io.emit("system_event", {
        category: "system",
        text: `⏳ Servidor reiniciando em ${rem}s (${cleanReason}). Seu progresso será salvo automaticamente.`
      });
    }
  };

  announce(restartState.remainingSec);

  restartTimer = setInterval(() => {
    restartState.remainingSec -= 1;
    if (restartState.remainingSec <= 0) {
      clearInterval(restartTimer);
      restartTimer = null;
      triggerNow();
      return;
    }
    announce(restartState.remainingSec);
  }, 1000);
  restartTimer.unref?.();

  return getRestartState();
}
