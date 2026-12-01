import { createClient } from '@libsql/client';
import path from 'path';

async function main() {
  const db = createClient({ url: 'file:' + path.resolve('database/local.db') });
  const tables = await db.execute("SELECT name FROM sqlite_master WHERE type='table'");
  console.log('Tables:', tables.rows.map(r => r.name));
  for (const t of ['monsters', 'items', 'users', 'characters', 'heroes']) {
    if (tables.rows.some(r => r.name === t)) {
      const cols = await db.execute(`PRAGMA table_info(${t})`);
      console.log(`Columns in ${t}:`, cols.rows.map(c => c.name));
    }
  }
  const m = await db.execute('SELECT * FROM monsters');
  console.log('Monsters count:', m.rows.length);
  m.rows.forEach(r => console.log('Monster:', r.id, r.name, r.sprite, r.sprite_url, r.type));
}
main().catch(console.error);
