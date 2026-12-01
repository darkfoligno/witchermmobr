import { io } from "socket.io-client";

const socket = io("http://localhost:3000");

socket.on("connect", () => {
  console.log("Connected to server, authenticating...");
  socket.emit("auth_login", { username: "bruxo", password: "witcher123" });
});

socket.on("auth_success", (data) => {
  console.log("Auth success, joining game as geralt...");
  socket.emit("join_game", { userId: data.userId, heroId: "geralt" });
});

socket.on("join_success", (data) => {
  console.log(`Join success! Player: ${data.player.name} (${data.player.heroId}), HP: ${data.player.hp}/${data.player.maxHp}`);
  console.log("Casting skill slot 1 (Golpe de Prata Rápido)...");
  socket.emit("player_cast_skill", { slot: 1 });
});

socket.on("skill_executed", (data) => {
  console.log("SUCCESS! Skill executed:", data.skillName, "Slot:", data.slot, "cooldownMs:", data.cooldownMs, "events:", data.events.length);
  console.log("Casting skill slot 2 (Golpe de Prata Pesado)...");
  socket.emit("player_cast_skill", { slot: 2 });
});

socket.on("skill_cast_failed", (err) => {
  console.error("Skill cast failed:", err);
  process.exit(1);
});

let castCount = 0;
socket.on("skill_executed", () => {
  castCount++;
  if (castCount >= 2) {
    console.log("All combat tests passed smoothly!");
    process.exit(0);
  }
});

setTimeout(() => {
  console.error("Timeout waiting for combat response.");
  process.exit(1);
}, 6000);
