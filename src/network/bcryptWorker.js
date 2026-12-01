import { parentPort, workerData } from "node:worker_threads";
import bcrypt from "bcryptjs";

const { password, storedHash } = workerData;
const ok = bcrypt.compareSync(String(password), String(storedHash));
parentPort.postMessage({ ok });
