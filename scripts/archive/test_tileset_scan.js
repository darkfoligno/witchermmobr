import fs from 'fs';
import path from 'path';

const baseDir = path.join(process.cwd(), 'public', 'assets', 'tilesets');

function scanTilesets(dir, prefix) {
  let list = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const rel = prefix ? prefix + '/' + entry.name : entry.name;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== 'PSD' && entry.name !== 'promo') {
        list = list.concat(scanTilesets(full, rel));
      }
    } else if (entry.name.endsWith('.png')) {
      const id = rel.replace(/\.png$/, '').replace(/[\/\\\s-]/g, '_').toLowerCase();
      let category = 'Geral';
      if (rel.includes('Town') || rel.includes('City')) category = 'Cidade & Vilas';
      else if (rel.includes('Special_Buildings') || rel.includes('Building')) category = 'Construções';
      else if (rel.includes('Dead Swamp')) category = 'Pântano / Natureza';
      else if (rel.includes('RMVX')) category = 'RPG Maker VX (32x32)';
      else if (rel.includes('RMMV')) category = 'RPG Maker MV (48x48)';
      else if (rel.includes('Props') || rel.includes('decorative') || rel.includes('candle') || rel.includes('torch')) category = 'Objetos & Decoração';
      
      list.push({
        id,
        name: entry.name.replace('.png', '').replace(/_/g, ' '),
        relPath: rel.replace(/\\/g, '/'),
        url: '/assets/tilesets/' + rel.replace(/\\/g, '/'),
        category
      });
    }
  }
  return list;
}

const all = scanTilesets(baseDir, '');
console.log('Classified tilesets count:', all.length);
console.log('Categories:', [...new Set(all.map(t => t.category))]);
const featured = all.filter(t => ['witcher_base', 'vizima_base', 'tileset', 'tileset_town_rasak', 'tf_a5_ashlands_2'].some(k => t.id.includes(k)));
console.log('Featured tilesets:', featured.slice(0, 10));
