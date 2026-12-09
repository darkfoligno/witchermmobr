import "dotenv/config";

const port = Number(process.env.PORT || 3000);
const adminKey = process.env.ADMIN_KEY;
if (!adminKey) {
  console.error("[restart:soft] ADMIN_KEY não definida no ambiente.");
  process.exit(1);
}

const args = process.argv.slice(2);
let seconds = 15;
let reason = "Atualização programada";
for (const a of args) {
  if (a.startsWith("--seconds=")) seconds = Math.max(0, Number(a.slice(10)) || 0);
  if (a.startsWith("--reason=")) reason = a.slice(9) || reason;
}

const res = await fetch(`http://localhost:${port}/api/admin/system/restart`, {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "x-admin-key": adminKey
  },
  body: JSON.stringify({ seconds, reason })
});
const data = await res.json();
console.log(JSON.stringify(data));
if (!res.ok || !data.ok) process.exit(1);
