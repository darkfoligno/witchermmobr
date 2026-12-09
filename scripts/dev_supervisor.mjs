import { spawn } from "node:child_process";

const RESTART_EXIT_CODE = Number(process.env.RESTART_EXIT_CODE ?? 75);
let child = null;
let stopping = false;

function startServer() {
  child = spawn(process.execPath, ["src/server.js"], {
    stdio: "inherit",
    env: process.env
  });

  child.on("exit", (code, signal) => {
    if (stopping) {
      process.exit(code ?? 0);
      return;
    }
    if (code === RESTART_EXIT_CODE) {
      console.log(`[Supervisor] Reinício atômico solicitado (exit ${code}). Subindo nova instância em 500ms...`);
      setTimeout(startServer, 500);
      return;
    }
    console.log(`[Supervisor] Servidor encerrado (code=${code}, signal=${signal}).`);
    process.exit(code ?? 0);
  });
}

for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, () => {
    stopping = true;
    if (child && !child.killed) {
      child.kill(sig);
    }
  });
}

startServer();
