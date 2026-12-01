import { db } from "../src/db/client.js";

async function run() {
  await db.execute("UPDATE characters SET map_id = 'vizima', pos_x = 464, pos_y = 368");
  console.log("Characters updated to Vizima!");
}

run();
