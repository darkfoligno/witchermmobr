import { createClient } from '@libsql/client';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function main() {
  const db = createClient({ url: 'file:' + path.join(__dirname, '..', 'database', 'local.db') });
  
  const heroes = await db.execute('SELECT id, name FROM hero_classes');
  console.log('Heroes in DB:', heroes.rows);
  
  const tableInfo = await db.execute('PRAGMA table_info(skills)');
  console.log('Skills table columns:', tableInfo.rows.map(r => r.name));

  const sampleSkills = await db.execute('SELECT hero_id, slot, name, description FROM skills ORDER BY hero_id, slot');
  console.log('Current skills in DB:');
  sampleSkills.rows.forEach(s => console.log(`[${s.hero_id} | Slot ${s.slot}] ${s.name}: ${s.description}`));
}

main().catch(console.error);
