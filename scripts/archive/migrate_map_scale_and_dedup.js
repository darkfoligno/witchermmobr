import { db } from "../src/db/client.js";

async function run() {
  console.log("[Migration] Iniciando ajuste de mapas, escalas e deduplicação...");

  // 1. Adiciona coluna map_scale na tabela maps se não existir
  try {
    await db.execute("ALTER TABLE maps ADD COLUMN map_scale REAL DEFAULT 1.0");
    console.log("Coluna map_scale adicionada à tabela maps.");
  } catch (err) {
    if (err.message?.includes("duplicate column") || err.message?.includes("already exists")) {
      console.log("Coluna map_scale já existe na tabela maps.");
    } else {
      console.warn("Nota sobre map_scale:", err.message);
    }
  }

  // 2. Atualiza personagens para apontar para pomarbranco ao invés dos IDs antigos
  await db.execute("UPDATE characters SET map_id = 'pomarbranco' WHERE map_id IN ('map_parallax_751277', 'map_parallax_751753')");
  console.log("Personagens atualizados para o mapa oficial 'pomarbranco'.");

  // 3. Remove duplicatas antigas do banco
  await db.execute("DELETE FROM maps WHERE id IN ('map_parallax_751277', 'map_parallax_751753')");
  console.log("Mapas duplicados legados removidos.");

  // 4. Configura escalas ampliadas para Pomar Branco e Ilha Tarrafa (1.8x)
  await db.execute("UPDATE maps SET map_scale = 1.8, is_default_spawn = 1 WHERE id = 'pomarbranco'");
  await db.execute("UPDATE maps SET map_scale = 1.8, is_default_spawn = 0 WHERE id = 'ilhatarrafa'");
  await db.execute("UPDATE maps SET map_scale = 1.0 WHERE id IN ('encruzilhadadopomar', 'vila_teste_hd', 'vizima', 'kaer_morhen')");
  console.log("Escalas de mapas configuradas (Pomar Branco: 1.8x, Ilha Tarrafa: 1.8x).");

  // 5. Atualiza Lambert Slot 1 alcance de 280 para 380 no banco de skills
  await db.execute("UPDATE skills SET range = 380 WHERE id = 'lambert_slot_1'");
  console.log("Alcance do virote de besta do Lambert ampliado para 380px.");

  const checkMaps = await db.execute("SELECT id, name, map_scale, is_default_spawn FROM maps");
  console.log("Mapas finais no banco:", checkMaps.rows);

  process.exit(0);
}

run().catch(err => {
  console.error("Erro na migração:", err);
  process.exit(1);
});
