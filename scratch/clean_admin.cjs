const fs = require('fs');
const content = fs.readFileSync('public/admin.html', 'utf8');

const startMarker = '<!-- =========================================================================\r\n         0.5 ABA GERENCIADOR DE MAPAS DO MUNDO';
const startMarkerLf = '<!-- =========================================================================\n         0.5 ABA GERENCIADOR DE MAPAS DO MUNDO';
const endMarker = '</section>';

// Find all indices of tab-world-maps section
const lines = content.split(/\r?\n/);
let inBlock = false;
let blockCount = 0;
const keptLines = [];

for (let i = 0; i < lines.length; i++) {
  const line = lines[i];
  if (line.includes('0.5 ABA GERENCIADOR DE MAPAS DO MUNDO')) {
    inBlock = true;
    blockCount++;
    if (blockCount === 1) {
      keptLines.push(line);
    }
    continue;
  }
  if (inBlock) {
    if (blockCount === 1) {
      keptLines.push(line);
    }
    if (line.trim() === '</section>') {
      inBlock = false;
    }
    continue;
  }
  keptLines.push(line);
}

fs.writeFileSync('public/admin.html', keptLines.join('\n'), 'utf8');
console.log(`Deduplicado com sucesso! Total de blocos encontrados: ${blockCount}, mantido: 1.`);
