/**
 * scripts/test_admin_roundtrip.mjs
 * Item C: Para TODAS as linhas existentes em todas as tabelas do /api/admin,
 * faz GET e depois POST/PUT do mesmo payload pela API admin, reportando 200 vs 400.
 */
const BASE = "http://localhost:3000/api/admin";
const HEADERS = { "Content-Type": "application/json", "x-admin-key": process.env.ADMIN_KEY || "bruxo123" };

async function runTable(name, getPath, saveFn) {
  const res = await fetch(`${BASE}${getPath}`, { headers: HEADERS });
  const raw = await res.json();
  const rows = Array.isArray(raw) ? raw : (raw.rows || raw.data || raw.maps || raw.npcs || raw.items || raw.monsters || raw.heroes || raw.skills || raw.quests || raw.bestiary || raw.animations || raw.bosses || []);
  let ok = 0, fail = 0;
  const failures = [];
  for (const row of rows) {
    const r = await saveFn(row);
    if (r.status >= 200 && r.status < 300) {
      ok++;
    } else {
      fail++;
      let errMsg = "";
      try { const j = await r.json(); errMsg = j.error || JSON.stringify(j); } catch {}
      failures.push({ id: row.id || row.code || row.name, status: r.status, error: errMsg.slice(0, 120) });
    }
  }
  console.log(`${name.padEnd(14)} | total=${String(rows.length).padStart(3)} | 200=${String(ok).padStart(3)} | 400/err=${String(fail).padStart(3)}`);
  for (const f of failures.slice(0, 6)) {
    console.log(`   FAIL ${f.id} (${f.status}): ${f.error}`);
  }
  if (failures.length > 6) console.log(`   ... (+${failures.length - 6} outras falhas na mesma tabela)`);
}

await runTable("skills", "/skills", (r) => fetch(`${BASE}/skills/${encodeURIComponent(r.id)}`, { method: "POST", headers: HEADERS, body: JSON.stringify(r) }));
await runTable("npcs", "/npcs", (r) => fetch(`${BASE}/npcs`, { method: "POST", headers: HEADERS, body: JSON.stringify(r) }));
await runTable("monsters", "/monsters", (r) => fetch(`${BASE}/monsters`, { method: "POST", headers: HEADERS, body: JSON.stringify(r) }));
await runTable("items", "/items", (r) => fetch(`${BASE}/items`, { method: "POST", headers: HEADERS, body: JSON.stringify(r) }));
await runTable("heroes", "/heroes", (r) => fetch(`${BASE}/heroes`, { method: "POST", headers: HEADERS, body: JSON.stringify(r) }));
await runTable("quests", "/quests", (r) => fetch(`${BASE}/quests`, { method: "POST", headers: HEADERS, body: JSON.stringify(r) }));
await runTable("bestiary", "/bestiary", (r) => fetch(`${BASE}/bestiary`, { method: "POST", headers: HEADERS, body: JSON.stringify(r) }));
await runTable("animations", "/animations", (r) => fetch(`${BASE}/animations`, { method: "POST", headers: HEADERS, body: JSON.stringify(r) }));
await runTable("world_bosses", "/world-bosses", (r) => fetch(`${BASE}/world-bosses`, { method: "POST", headers: HEADERS, body: JSON.stringify(r) }));
await runTable("loot_tables", "/loot-tables", (r) => fetch(`${BASE}/loot-tables`, { method: "POST", headers: HEADERS, body: JSON.stringify(r) }));
await runTable("maps", "/maps", async (r) => {
  const fullRes = await fetch(`${BASE}/maps/${encodeURIComponent(r.id)}`, { headers: HEADERS });
  const full = await fullRes.json();
  const mapRow = full.data || full;
  return fetch(`${BASE}/maps/${encodeURIComponent(r.id)}/draft`, {
    method: "PUT",
    headers: HEADERS,
    body: JSON.stringify({ draft_data: mapRow.draft_data || mapRow.published_data || "{}" })
  });
});

process.exit(0);
