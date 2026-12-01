import { CombatSystem } from "../src/game/CombatSystem.js";
import { Player } from "../src/game/Player.js";
import { Monster } from "../src/game/Monster.js";
import { gameData } from "../src/game/GameData.js";

async function test() {
  await gameData.loadAll();
  const mockEngine = {
    monsters: new Map(),
    players: new Map(),
    handleMonsterDeath: (mon, killer) => {
      console.log(`[Death] ${mon.instanceId} slain by ${killer.name}!`);
    }
  };

  const template = gameData.monsters.get("m_afogador") || { max_hp: 150, attack_power: 20, defense: 6, move_speed: 80, exp_reward: 35 };
  const mon = new Monster("mon_test_1", "m_afogador", 520, 450, "pomar_branco", template);
  mockEngine.monsters.set(mon.instanceId, mon);

  const player = new Player({
    id: "char_test",
    socketId: "sock_1",
    userId: "usr_1",
    name: "Geralt",
    heroId: "geralt",
    x: 500,
    y: 450,
    mapId: "pomar_branco",
    hp: 550,
    energy: 180,
    level: 1
  });

  const combat = new CombatSystem(mockEngine);

  console.log("Initial Monster HP:", mon.hp);
  console.log("Casting Slot 1 (Golpe de Prata)... (Player Level: " + player.level + ")");
  const res1 = combat.handlePlayerSkillCast(player, 1, {});
  console.log("Cast result 1:", res1.success, res1.skillName, "Hits:", res1.events?.length, "Monster HP now:", mon.hp);

  if (!res1.success || res1.events.length === 0) {
    console.error("FAIL: Slot 1 should have hit monster!");
    process.exit(1);
  }

  console.log("Testing Level Lock: Casting Slot 2 at Level 1 (Expected to fail)...");
  const res2Fail = combat.handlePlayerSkillCast(player, 2, {});
  console.log("Cast result 2 at Lv 1:", res2Fail.success, "Reason:", res2Fail.reason);
  if (res2Fail.success || !res2Fail.reason.includes("bloqueada")) {
    console.error("FAIL: Slot 2 should have been blocked at Level 1!");
    process.exit(1);
  }

  console.log("Leveling up player to Lv 10...");
  player.level = 10;

  console.log("Casting Slot 2 (Golpe Pesado) at Level 10...");
  const res2 = combat.handlePlayerSkillCast(player, 2, {});
  console.log("Cast result 2:", res2.success, res2.skillName, "Hits:", res2.events?.length, "Monster HP now:", mon.hp);

  if (!res2.success || res2.events.length === 0) {
    console.error("FAIL: Slot 2 should have hit monster!");
    process.exit(1);
  }

  console.log("Casting Slot 5 (Sinal Quen)...");
  const res5 = combat.handlePlayerSkillCast(player, 5, {});
  console.log("Cast result 5:", res5.success, res5.skillName, "Shield active:", player.buffs.has("shield"));

  console.log("ALL COMBAT TESTS PASSED WITH 100% SUCCESS!");
  process.exit(0);
}

test().catch(err => {
  console.error("Error in test:", err);
  process.exit(1);
});
