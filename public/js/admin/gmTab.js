import { escapeHtml, showToast, getHeaders } from "./ui.js";

export function createGmModule(ctx) {
  async function execGm(command, params = {}) {
    try {
      const res = await fetch("/api/admin/gm/action", {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({ command, params })
      });
      const data = await res.json();
      if (data.ok) {
        showToast(data.message || `Comando GM '${command}' executado!`, "success");
        await loadGmPanel();
      } else {
        showToast(data.error || "Erro ao executar comando GM.", "error");
      }
      return data;
    } catch (err) {
      showToast("Falha na ação GM: " + err.message, "error");
      return { ok: false, error: err.message };
    }
  }

  async function loadGmPanel() {
    try {
      const [onlineRes, auditRes] = await Promise.all([
        fetch("/api/admin/gm/online", { headers: getHeaders() }),
        fetch("/api/admin/gm/audit", { headers: getHeaders() })
      ]);
      const onlineData = await onlineRes.json();
      const auditData = await auditRes.json();

      const tbody = document.querySelector("#table-gm-online tbody");
      const countEl = document.getElementById("gm-online-count");
      const players = onlineData.players || [];
      if (countEl) countEl.textContent = String(players.length);

      if (tbody) {
        if (players.length === 0) {
          tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;color:#a0aec0;padding:12px;">Nenhum jogador online no momento.</td></tr>`;
        } else {
          tbody.innerHTML = "";
          players.forEach((p) => {
            const tr = document.createElement("tr");
            tr.innerHTML = `
              <td><b>${escapeHtml(p.name)}</b> ${p.isAdmin ? '<span style="color:#ecc94b;">[GM]</span>' : ""}</td>
              <td>Nv ${p.level} (${escapeHtml(p.heroId)})</td>
              <td>${escapeHtml(p.mapId)} (${p.x}, ${p.y})</td>
              <td>${p.hp}/${p.maxHp}</td>
              <td style="color:#f6e05e;">${p.gold}</td>
              <td>${p.gmGodMode ? "🛡️ God " : ""}${p.gmInvisible ? "👻 Invis" : ""}</td>
              <td style="display:flex;gap:4px;flex-wrap:wrap;">
                <button type="button" class="btn-micro gm-btn-heal">💚 Curar</button>
                <button type="button" class="btn-micro gm-btn-gold">+1k Ouro</button>
                <button type="button" class="btn-micro gm-btn-god">🛡️ God</button>
                <button type="button" class="btn-micro gm-btn-kick" style="color:#fc8181;">⛔ Kick</button>
              </td>
            `;
            tr.querySelector(".gm-btn-heal")?.addEventListener("click", () => execGm("heal", { target: p.id }));
            tr.querySelector(".gm-btn-gold")?.addEventListener("click", () => execGm("give_gold", { target: p.id, amount: 1000 }));
            tr.querySelector(".gm-btn-god")?.addEventListener("click", () => execGm("god", { target: p.id }));
            tr.querySelector(".gm-btn-kick")?.addEventListener("click", () => execGm("kick", { target: p.id, reason: "Desconectado via Painel GM" }));
            tbody.appendChild(tr);
          });
        }
      }

      const auditBody = document.querySelector("#table-gm-audit tbody");
      const logs = auditData.logs || [];
      if (auditBody) {
        if (logs.length === 0) {
          auditBody.innerHTML = `<tr><td colspan="4" style="text-align:center;color:#a0aec0;padding:10px;">Nenhuma ação de GM registrada ainda.</td></tr>`;
        } else {
          auditBody.innerHTML = logs.slice(0, 20).map((l) => `
            <tr>
              <td style="font-size:0.75rem;">${escapeHtml(l.created_at || "")}</td>
              <td style="color:#ecc94b;">${escapeHtml(l.admin_user_id || "")}</td>
              <td><b>${escapeHtml(l.action || "")}</b></td>
              <td style="font-size:0.75rem;color:#cbd5e0;">${escapeHtml(l.target || "")}</td>
            </tr>
          `).join("");
        }
      }

      // Populate map & monster dropdowns for GM actions
      const mapSel = document.getElementById("gm-tp-map");
      if (mapSel && Array.isArray(ctx.state.mapsCache) && ctx.state.mapsCache.length > 0) {
        const cur = mapSel.value;
        mapSel.innerHTML = ctx.state.mapsCache.map((m) => `<option value="${escapeHtml(m.id)}">${escapeHtml(m.name || m.id)}</option>`).join("");
        if (cur) mapSel.value = cur;
      }
      const monSel = document.getElementById("gm-spawn-monster");
      if (monSel && Array.isArray(ctx.state.monstersCache) && ctx.state.monstersCache.length > 0) {
        const cur = monSel.value;
        monSel.innerHTML = ctx.state.monstersCache.map((m) => `<option value="${escapeHtml(m.id)}">${escapeHtml(m.name)} (${escapeHtml(m.code)})</option>`).join("");
        if (cur) monSel.value = cur;
      }
    } catch (err) {
      showToast("Erro ao carregar painel GM: " + err.message, "error");
    }
  }

  document.getElementById("btn-refresh-gm")?.addEventListener("click", loadGmPanel);
  document.getElementById("btn-gm-announce")?.addEventListener("click", () => {
    const msg = document.getElementById("gm-announce-msg")?.value?.trim();
    if (!msg) return showToast("Digite a mensagem do anúncio.", "warning");
    execGm("announce", { message: msg }).then((r) => {
      if (r.ok) document.getElementById("gm-announce-msg").value = "";
    });
  });
  document.getElementById("btn-gm-tp")?.addEventListener("click", () => {
    const target = document.getElementById("gm-tp-target")?.value?.trim();
    const mapId = document.getElementById("gm-tp-map")?.value;
    if (!target) return showToast("Informe o nome ou ID do jogador.", "warning");
    execGm("teleport", { target, mapId });
  });
  document.getElementById("btn-gm-give-item")?.addEventListener("click", () => {
    const target = document.getElementById("gm-item-target")?.value?.trim();
    const itemId = document.getElementById("gm-item-id")?.value?.trim();
    const qty = parseInt(document.getElementById("gm-item-qty")?.value || "1", 10);
    if (!target || !itemId) return showToast("Informe jogador e ID/código do item.", "warning");
    execGm("give_item", { target, itemId, qty });
  });
  document.getElementById("btn-gm-spawn")?.addEventListener("click", () => {
    const monsterId = document.getElementById("gm-spawn-monster")?.value;
    const mapId = document.getElementById("gm-tp-map")?.value || "pomarbranco";
    if (!monsterId) return showToast("Selecione um monstro.", "warning");
    execGm("spawn_monster", { monsterId, mapId });
  });

  return { loadGmPanel, execGm };
}
