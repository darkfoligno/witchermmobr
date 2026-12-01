import { createClient } from '@libsql/client';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const db = createClient({ url: 'file:' + path.join(__dirname, '..', 'database', 'local.db') });

async function clean() {
  await db.execute("DELETE FROM characters WHERE id = 'char_geralt_demo'");
  console.log('✅ Registro legado duplicado removido');
}
clean().catch(console.error);
