import { escapeHtml, showToast, customAlert, customConfirm, customPrompt, getHeaders, apiFetch, asArray } from "./ui.js";

export function createWorldBossesUsersModule(ctx) {
  // =========================================================================
  // 14. AGENDADOR DE WORLD BOSSES
  // =========================================================================
  let bossesCache = [];

  async function loadBosses() {
    try {
      bossesCache = asArray(await apiFetch("/api/admin/world-bosses"));
      renderBossesTable();
    } catch (err) {
      console.warn("[Bosses] Erro ao carregar:", err);
    }
  }

  function renderBossesTable() {
    const tbody = document.querySelector("#bosses-table tbody");
    if (!tbody) return;
    tbody.innerHTML = "";

    if (bossesCache.length === 0) {
      tbody.innerHTML = `<tr><td colspan="9" style="text-align:center; color:#7f848e; padding:16px;">Nenhum World Boss agendado. Clique em '+ Novo Boss'.</td></tr>`;
      return;
    }

    bossesCache.forEach((b) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td><b>${b.id}</b></td>
        <td style="color:#f6e05e; font-weight:bold;">👑 ${b.name || b.monster_name || b.id}</td>
        <td>${b.map_id}</td>
        <td>(${b.x}, ${b.y})</td>
        <td>${b.fixed_time_brt ? `🕒 ${escapeHtml(b.fixed_time_brt)} BRT` : `${b.interval_min} min`}</td>
        <td>${b.duration_min} min</td>
        <td>💰 ${b.reward_gold || 500} Coroas</td>
        <td><span style="color:${b.enabled ? '#48bb78' : '#e53e3e'}">${b.enabled ? 'Ativo' : 'Pausado'}</span></td>
        <td style="display:flex; gap:4px;">
          <button type="button" class="btn-micro btn-trigger-wb" data-id="${b.id}" title="Disparar World Boss agora em Kaer Morhen + Aviso Global" style="background:#b7791f; color:#fff;">⚡ Spawnar</button>
          <button type="button" class="btn-micro danger btn-del-wb" data-id="${b.id}" title="Excluir Boss">🗑️</button>
        </td>
      `;
      tr.querySelector(".btn-trigger-wb")?.addEventListener("click", async () => {
        if (!await customConfirm(`Disparar World Boss '${b.monster_name || b.id}' agora em ${b.map_id || "kaermorhen"} com aviso global?`)) return;
        const res = await fetch(`/api/admin/world-bosses/${b.id}/trigger`, { method: "POST", headers: getHeaders() });
        const data = await res.json();
        if (data.ok) {
          showToast(`👑 World Boss ${data.bossName} disparado em ${data.mapId}!`, "success");
        } else {
          showToast("Erro ao disparar: " + (data.error || "desconhecido"), "error");
        }
      });
      tr.querySelector(".btn-del-wb")?.addEventListener("click", async () => {
        if (!await customConfirm(`Remover o World Boss '${b.id}'?`)) return;
        const res = await fetch(`/api/admin/world-bosses/${b.id}`, { method: "DELETE", headers: getHeaders() });
        const data = await res.json();
        if (data.ok) {
          customAlert("Boss removido com sucesso!");
          await loadBosses();
        }
      });
      tbody.appendChild(tr);
    });
  }

  document.getElementById("btn-new-boss")?.addEventListener("click", () => {
    document.getElementById("wb-id").value = "wb_" + Math.floor(Math.random() * 899 + 100);
    document.getElementById("wb-name").value = "Nithral — Guerreiro da Caçada";
    document.getElementById("wb-map").value = "kaermorhen";
    document.getElementById("wb-x").value = 640;
    document.getElementById("wb-y").value = 420;
    document.getElementById("wb-interval").value = 30;
    document.getElementById("wb-duration").value = 15;
    document.getElementById("wb-gold").value = 500;
    document.getElementById("modal-boss-editor")?.classList.remove("hidden");
  });

  document.getElementById("btn-close-boss-modal")?.addEventListener("click", () => {
    document.getElementById("modal-boss-editor")?.classList.add("hidden");
  });
  document.getElementById("btn-cancel-boss")?.addEventListener("click", () => {
    document.getElementById("modal-boss-editor")?.classList.add("hidden");
  });

  document.getElementById("boss-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const payload = {
      id: document.getElementById("wb-id").value,
      monster_id: "m_griffin",
      map_id: document.getElementById("wb-map").value,
      x: parseInt(document.getElementById("wb-x").value, 10),
      y: parseInt(document.getElementById("wb-y").value, 10),
      interval_min: parseInt(document.getElementById("wb-interval").value, 10),
      duration_min: parseInt(document.getElementById("wb-duration").value, 10),
      reward_gold: parseInt(document.getElementById("wb-gold").value, 10),
      announce_text: `O temível ${document.getElementById("wb-name").value} surgiu no mapa!`,
      enabled: 1
    };

    const res = await fetch("/api/admin/world-bosses", {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (data.ok) {
      showToast("World Boss salvo com sucesso!", "success");
      document.getElementById("modal-boss-editor")?.classList.add("hidden");
      await loadBosses();
    } else {
      showToast("Erro ao salvar: " + data.error, "error");
    }
  });

  // =========================================================================
  // 14.1 CONTROLE CENTRAL DE USUÁRIOS E CONTAS DE JOGADORES (USER MANAGEMENT)
  // =========================================================================
  let usersCurrentPage = 1;
  const usersPerPage = 10;
  let usersCache = [];
  let usersTotal = 0;
  let usersTotalPages = 1;

  async function loadUsers() {
    const tbody = document.getElementById("users-tbody");
    if (!tbody) return;
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding:18px; color:#a0aec0;">⏳ Carregando dados dos usuários e personagens...</td></tr>`;

    const search = (document.getElementById("users-search")?.value || "").trim();
    const role = document.getElementById("users-filter-role")?.value || "all";
    const status = document.getElementById("users-filter-status")?.value || "all";

    try {
      const url = `/api/admin/users?page=${usersCurrentPage}&limit=${usersPerPage}&search=${encodeURIComponent(search)}&role=${role}&status=${status}`;
      const res = await fetch(url, { headers: getHeaders() });
      const data = await res.json();

      if (!data.ok) {
        tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; color:#fc8181; padding:18px;">Erro ao carregar usuários: ${escapeHtml(data.error)}</td></tr>`;
        return;
      }

      usersCache = data.users || [];
      usersTotal = data.total || 0;
      usersTotalPages = data.totalPages || 1;

      // Atualiza Estatísticas
      const totalEl = document.getElementById("stat-total-users");
      if (totalEl) totalEl.textContent = usersTotal;

      const onlineCount = usersCache.filter(u => u.is_online === 1).length;
      const onlineEl = document.getElementById("stat-online-users");
      if (onlineEl) onlineEl.textContent = onlineCount;

      const adminCount = usersCache.filter(u => u.is_admin === 1).length;
      const adminEl = document.getElementById("stat-admin-users");
      if (adminEl) adminEl.textContent = adminCount;

      const bannedCount = usersCache.filter(u => u.is_banned === 1).length;
      const bannedEl = document.getElementById("stat-banned-users");
      if (bannedEl) bannedEl.textContent = bannedCount;

      // Atualiza Paginação
      const pageInfo = document.getElementById("users-page-info");
      if (pageInfo) {
        pageInfo.textContent = `Página ${usersCurrentPage} de ${usersTotalPages} (Total: ${usersTotal} usuários)`;
      }

      if (usersCache.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; color:#a0aec0; padding:24px;">Nenhum usuário encontrado com os filtros aplicados.</td></tr>`;
        return;
      }

      tbody.innerHTML = usersCache.map(u => {
        const isAdmin = u.is_admin === 1;
        const isBanned = u.is_banned === 1;
        const isOnline = u.is_online === 1;

        const roleBadge = isAdmin
          ? `<span style="background:#b7791f; color:#fff; font-size:0.7rem; padding:3px 8px; border-radius:3px; font-weight:bold; border:1px solid #ecc94b;">🛡️ Administrador</span>`
          : `<span style="background:#2d3748; color:#cbd5e0; font-size:0.7rem; padding:3px 8px; border-radius:3px;">👤 Jogador</span>`;

        const statusBadge = isBanned
          ? `<span style="background:#742a2a; color:#fc8181; font-size:0.7rem; padding:3px 8px; border-radius:3px; font-weight:bold;">🚫 Banido</span>`
          : (isOnline
            ? `<span style="background:#22543d; color:#68d391; font-size:0.7rem; padding:3px 8px; border-radius:3px; font-weight:bold;">🟢 Online</span>`
            : `<span style="background:#1a202c; color:#a0aec0; font-size:0.7rem; padding:3px 8px; border-radius:3px;">⚪ Offline</span>`);

        const charsPills = (u.characters && u.characters.length > 0)
          ? u.characters.map(c => `
              <span style="display:inline-flex; align-items:center; gap:4px; background:#18130d; border:1px solid #4a3822; padding:2px 6px; border-radius:3px; font-size:0.72rem; margin:2px;">
                <span style="color:#ecc94b; font-weight:bold;">${escapeHtml(c.hero_id || 'heroi')}</span>
                <span style="color:#cbd5e0;">${escapeHtml(c.name)}</span>
                <span style="color:#68d391; font-weight:bold;">Nv.${Number(c.level) || 1}</span>
                <span style="color:#a0aec0;">(${escapeHtml(c.map_id || 'spawn')})</span>
                <button type="button" class="btn-micro btn-char-assets" data-char-id="${escapeHtml(c.id)}" data-char-name="${escapeHtml(c.name)}" style="padding:1px 4px; font-size:0.65rem;" title="Ver Inventário & Correio (Somente Leitura)">🎒</button>
              </span>
            `).join("")
          : `<span style="color:#718096; font-size:0.75rem;">Nenhum herói criado</span>`;

        const createdStr = u.created_at ? u.created_at.replace("T", " ").slice(0, 16) : "--";
        const loginStr = u.last_login ? u.last_login.replace("T", " ").slice(0, 16) : "Nunca";

        return `
          <tr data-user-id="${escapeHtml(u.id)}" style="border-bottom:1px solid #221810;">
            <td style="padding:10px; font-family:monospace; font-size:0.75rem; color:#718096;">
              <div style="display:flex; align-items:center; gap:6px;">
                <span style="font-size:1.2rem;">🐺</span>
                <span>${escapeHtml(u.id)}</span>
              </div>
            </td>
            <td style="padding:10px;">
              <div style="font-weight:bold; color:#ecc94b; font-size:0.9rem;">${escapeHtml(u.username)}</div>
              <div style="font-size:0.75rem; color:#a0aec0;">${escapeHtml(u.email)}</div>
            </td>
            <td style="padding:10px;">${roleBadge}</td>
            <td style="padding:10px;">${statusBadge}</td>
            <td style="padding:10px; max-width:320px;">${charsPills}</td>
            <td style="padding:10px; font-size:0.75rem; color:#a0aec0;">
              <div>Cad: <span style="color:#cbd5e0;">${escapeHtml(createdStr)}</span></div>
              <div>Log: <span style="color:#cbd5e0;">${escapeHtml(loginStr)}</span></div>
            </td>
            <td style="padding:10px; text-align:center;">
              <div style="display:inline-flex; gap:6px; flex-wrap:wrap; justify-content:center;">
                <button type="button" class="btn-micro btn-user-ban" data-id="${escapeHtml(u.id)}" data-banned="${isBanned ? 1 : 0}" style="background:${isBanned ? '#22543d' : '#742a2a'}; border-color:${isBanned ? '#48bb78' : '#e53e3e'}; color:#fff;" title="${isBanned ? 'Desbanir Usuário' : 'Banir Usuário'}">
                  ${isBanned ? '✅ Desbanir' : '🚫 Banir'}
                </button>
                <button type="button" class="btn-micro btn-user-admin" data-id="${escapeHtml(u.id)}" data-admin="${isAdmin ? 1 : 0}" style="background:${isAdmin ? '#744210' : '#2b4360'}; border-color:${isAdmin ? '#ecc94b' : '#4299e1'}; color:#fff;" title="${isAdmin ? 'Revogar Administrador' : 'Tornar Administrador'}">
                  ${isAdmin ? '🛡️ Revogar' : '🛡️ Promover'}
                </button>
                <button type="button" class="btn-micro btn-user-pwd" data-id="${escapeHtml(u.id)}" data-username="${escapeHtml(u.username)}" style="background:#2d3748; border-color:#718096; color:#fff;" title="Redefinir Senha">
                  🔑 Senha
                </button>
                <button type="button" class="btn-micro danger btn-user-del" data-id="${escapeHtml(u.id)}" data-username="${escapeHtml(u.username)}" title="Excluir Conta Permanentemente">
                  🗑️
                </button>
              </div>
            </td>
          </tr>
        `;
      }).join("");

      // Bind Action Buttons
      tbody.querySelectorAll(".btn-char-assets").forEach(btn => {
        btn.addEventListener("click", () => {
          openCharacterAssetsModal(btn.dataset.charId, btn.dataset.charName);
        });
      });

      tbody.querySelectorAll(".btn-user-ban").forEach(btn => {
        btn.addEventListener("click", async () => {
          const id = btn.dataset.id;
          const isBanned = btn.dataset.banned === "1";
          const actionText = isBanned ? "remover o banimento do" : "BANIR o";
          if (!await customConfirm(`Deseja realmente ${actionText} usuário '${id}'?`)) return;
          try {
            const res = await fetch(`/api/admin/users/${id}/toggle-ban`, { method: "POST", headers: getHeaders() });
            const resp = await res.json();
            if (resp.ok) {
              showToast(resp.message, "success");
              loadUsers();
            } else {
              showToast("Erro: " + resp.error, "error");
            }
          } catch(e) {
            showToast("Erro de rede: " + e.message, "error");
          }
        });
      });

      tbody.querySelectorAll(".btn-user-admin").forEach(btn => {
        btn.addEventListener("click", async () => {
          const id = btn.dataset.id;
          const isAdmin = btn.dataset.admin === "1";
          const actionText = isAdmin ? "revogar o privilégio de Administrador de" : "tornar Administrador o";
          if (!await customConfirm(`Deseja realmente ${actionText} usuário '${id}'?`)) return;
          try {
            const res = await fetch(`/api/admin/users/${id}/toggle-admin`, { method: "POST", headers: getHeaders() });
            const resp = await res.json();
            if (resp.ok) {
              showToast(resp.message, "success");
              loadUsers();
            } else {
              showToast("Erro: " + resp.error, "error");
            }
          } catch(e) {
            showToast("Erro de rede: " + e.message, "error");
          }
        });
      });

      tbody.querySelectorAll(".btn-user-pwd").forEach(btn => {
        btn.addEventListener("click", async () => {
          const id = btn.dataset.id;
          const username = btn.dataset.username;
          const newPwd = await customPrompt(`Digite a nova senha para o usuário '${username}':`);
          if (!newPwd || newPwd.trim().length < 4) {
            if (newPwd !== null) customAlert("A senha deve ter no mínimo 4 caracteres.");
            return;
          }
          try {
            const res = await fetch(`/api/admin/users/${id}/reset-password`, {
              method: "POST",
              headers: getHeaders(),
              body: JSON.stringify({ new_password: newPwd.trim() })
            });
            const resp = await res.json();
            if (resp.ok) {
              showToast("Senha redefinida com sucesso para o usuário!", "success");
            } else {
              showToast("Erro ao redefinir senha: " + resp.error, "error");
            }
          } catch(e) {
            showToast("Erro de rede: " + e.message, "error");
          }
        });
      });

      tbody.querySelectorAll(".btn-user-del").forEach(btn => {
        btn.addEventListener("click", async () => {
          const id = btn.dataset.id;
          const username = btn.dataset.username;
          if (!await customConfirm(`⚠️ ATENÇÃO: Deseja EXCLUIR PERMANENTEMENTE a conta do usuário '${username}' (${id}) e todos os seus personagens e inventário?`)) return;
          try {
            const res = await fetch(`/api/admin/users/${id}`, { method: "DELETE", headers: getHeaders() });
            const resp = await res.json();
            if (resp.ok) {
              showToast(resp.message, "info");
              loadUsers();
            } else {
              showToast("Erro ao excluir: " + resp.error, "error");
            }
          } catch(e) {
            showToast("Erro de rede: " + e.message, "error");
          }
        });
      });

    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; color:#fc8181; padding:18px;">Erro ao carregar dados: ${escapeHtml(err.message)}</td></tr>`;
    }
  }

  // Event Listeners de Filtros e Paginação de Usuários
  let userSearchTimeout = null;
  document.getElementById("users-search")?.addEventListener("input", () => {
    clearTimeout(userSearchTimeout);
    userSearchTimeout = setTimeout(() => {
      usersCurrentPage = 1;
      loadUsers();
    }, 300);
  });
  document.getElementById("users-filter-role")?.addEventListener("change", () => {
    usersCurrentPage = 1;
    loadUsers();
  });
  document.getElementById("users-filter-status")?.addEventListener("change", () => {
    usersCurrentPage = 1;
    loadUsers();
  });
  document.getElementById("btn-refresh-users")?.addEventListener("click", () => {
    loadUsers();
  });
  document.getElementById("btn-users-prev")?.addEventListener("click", () => {
    if (usersCurrentPage > 1) {
      usersCurrentPage--;
      loadUsers();
    }
  });
  document.getElementById("btn-users-next")?.addEventListener("click", () => {
    if (usersCurrentPage < usersTotalPages) {
      usersCurrentPage++;
      loadUsers();
    }
  });

  // =========================================================================
  // 14.2 AUDITORIA, CONFIGURAÇÕES (game_settings), EVENTOS (game_events) & INVENTÁRIO/CORREIO
  // =========================================================================
  async function openCharacterAssetsModal(charId, charName) {
    const modal = document.getElementById("modal-char-assets");
    const titleEl = document.getElementById("char-assets-title");
    const bodyEl = document.getElementById("char-assets-body");
    if (!modal || !bodyEl) return;
    if (titleEl) titleEl.textContent = `🎒 Inventário & Correio — ${charName || charId} (Somente Leitura)`;
    bodyEl.innerHTML = `<p style="color:#a0aec0; text-align:center; padding:16px;">Carregando inventário e correio...</p>`;
    modal.classList.remove("hidden");

    try {
      const res = await fetch(`/api/admin/characters/${encodeURIComponent(charId)}/assets`, { headers: getHeaders() });
      const data = await res.json();
      if (!data.ok) {
        bodyEl.innerHTML = `<p style="color:#fc8181;">Erro: ${escapeHtml(data.error || "Falha ao carregar")}</p>`;
        return;
      }
      const ch = data.character || {};
      const invRows = (data.inventory || []).map(it => `
        <tr>
          <td>${escapeHtml(it.item_name || it.item_id)}</td>
          <td>${escapeHtml(it.item_type || "-")}</td>
          <td>${Number(it.quantity) || 1}</td>
          <td>${it.equipped ? "✅ Sim" : "Não"}</td>
        </tr>
      `).join("") || `<tr><td colspan="4" style="text-align:center; color:#718096;">Inventário vazio</td></tr>`;

      const mailRows = (data.mail || []).map(m => `
        <tr>
          <td>${escapeHtml(m.from_name || "Sistema")}</td>
          <td><b>${escapeHtml(m.subject || "(Sem assunto)")}</b><br><small style="color:#a0aec0;">${escapeHtml(m.body || "")}</small></td>
          <td>🪙 ${Number(m.gold) || 0}</td>
          <td>${m.claimed ? "✅ Resgatado" : "⏳ Pendente"}</td>
        </tr>
      `).join("") || `<tr><td colspan="4" style="text-align:center; color:#718096;">Caixa de correio vazia</td></tr>`;

      bodyEl.innerHTML = `
        <div style="display:flex; gap:12px; flex-wrap:wrap; margin-bottom:12px; font-size:0.8rem; color:#cbd5e0;">
          <span><b>ID:</b> ${escapeHtml(ch.id)}</span>
          <span><b>Herói:</b> ${escapeHtml(ch.hero_id)}</span>
          <span><b>Nível:</b> ${Number(ch.level) || 1}</span>
          <span><b>Ouro:</b> 🪙 ${Number(ch.gold) || 0}</span>
          <span><b>Mapa:</b> ${escapeHtml(ch.map_id || "")}</span>
        </div>
        <h4 style="color:#ecc94b; margin:8px 0 4px;">🎒 Inventário (${(data.inventory || []).length})</h4>
        <table class="rpg-table"><thead><tr><th>Item</th><th>Tipo</th><th>Qtd</th><th>Equipado</th></tr></thead><tbody>${invRows}</tbody></table>
        <h4 style="color:#ecc94b; margin:14px 0 4px;">📬 Correio (${(data.mail || []).length})</h4>
        <table class="rpg-table"><thead><tr><th>De</th><th>Assunto / Mensagem</th><th>Ouro</th><th>Status</th></tr></thead><tbody>${mailRows}</tbody></table>
      `;
    } catch (err) {
      bodyEl.innerHTML = `<p style="color:#fc8181;">Erro de rede: ${escapeHtml(err.message)}</p>`;
    }
  }

  document.getElementById("btn-close-char-assets")?.addEventListener("click", () => {
    document.getElementById("modal-char-assets")?.classList.add("hidden");
  });

  async function loadGameSettings() {
    const tbody = document.querySelector("#game-settings-table tbody");
    if (!tbody) return;
    try {
      const res = await fetch("/api/admin/settings", { headers: getHeaders() });
      const data = await res.json();
      const list = data.settings || [];
      tbody.innerHTML = list.map(s => `
        <tr>
          <td><code>${escapeHtml(s.key)}</code></td>
          <td>${escapeHtml(s.label || s.key)}</td>
          <td><input type="text" class="setting-val-input" data-key="${escapeHtml(s.key)}" value="${escapeHtml(s.value)}" style="width:140px; background:#0c0906; color:#ecc94b; border:1px solid #5a4228; padding:3px 6px; border-radius:3px;"></td>
          <td style="font-size:0.75rem; color:#a0aec0;">${escapeHtml(s.type)}${s.min !== null && s.min !== undefined ? ` (${s.min}..${s.max})` : ""}</td>
          <td><button type="button" class="btn-micro btn-save-setting" data-key="${escapeHtml(s.key)}">💾 Salvar</button></td>
        </tr>
      `).join("");

      tbody.querySelectorAll(".btn-save-setting").forEach(btn => {
        btn.addEventListener("click", async () => {
          const key = btn.dataset.key;
          const inp = tbody.querySelector(`.setting-val-input[data-key="${key}"]`);
          const value = inp ? inp.value.trim() : "";
          const r = await fetch("/api/admin/settings", {
            method: "PUT",
            headers: getHeaders(),
            body: JSON.stringify({ key, value })
          });
          const resp = await r.json();
          if (resp.ok) {
            showToast(`Configuração '${key}' salva (${resp.value}).`, "success");
          } else {
            showToast("Erro: " + (resp.error || "Valor inválido"), "error");
          }
        });
      });
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="5" style="color:#fc8181;">Erro: ${escapeHtml(err.message)}</td></tr>`;
    }
  }

  async function loadGameEvents() {
    const tbody = document.querySelector("#game-events-table tbody");
    if (!tbody) return;
    try {
      const res = await fetch("/api/admin/game-events", { headers: getHeaders() });
      const data = await res.json();
      const events = Array.isArray(data) ? data : (data.events || []);
      if (events.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color:#718096; padding:12px;">Nenhum evento global cadastrado.</td></tr>`;
        return;
      }
      tbody.innerHTML = events.map(ev => `
        <tr>
          <td><code>${escapeHtml(ev.id)}</code></td>
          <td><b>${escapeHtml(ev.name)}</b></td>
          <td>${escapeHtml(ev.type || "event")}</td>
          <td>EXP x${Number(ev.exp_multiplier || 1)} • Drop x${Number(ev.drop_multiplier || 1)} • Ouro x${Number(ev.gold_multiplier || 1)}</td>
          <td>${ev.active ? "🟢 Ativo" : "⚪ Inativo"}</td>
          <td><button type="button" class="btn-micro danger btn-del-ge" data-id="${escapeHtml(ev.id)}">🗑️</button></td>
        </tr>
      `).join("");

      tbody.querySelectorAll(".btn-del-ge").forEach(btn => {
        btn.addEventListener("click", async () => {
          const id = btn.dataset.id;
          if (!await customConfirm(`Remover evento global '${id}'?`)) return;
          const r = await fetch(`/api/admin/game-events/${encodeURIComponent(id)}`, { method: "DELETE", headers: getHeaders() });
          const resp = await r.json();
          if (resp.ok) {
            showToast("Evento removido.", "info");
            loadGameEvents();
          } else {
            showToast("Erro: " + (resp.error || "Falha"), "error");
          }
        });
      });
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="6" style="color:#fc8181;">Erro: ${escapeHtml(err.message)}</td></tr>`;
    }
  }

  document.getElementById("btn-refresh-settings")?.addEventListener("click", loadGameSettings);
  document.getElementById("btn-refresh-game-events")?.addEventListener("click", loadGameEvents);
  document.getElementById("btn-save-game-event")?.addEventListener("click", async () => {
    const id = (document.getElementById("ge-id")?.value || "").trim() || `ev_${Date.now()}`;
    const name = (document.getElementById("ge-name")?.value || "").trim();
    const type = (document.getElementById("ge-type")?.value || "xp_boost").trim();
    const exp_multiplier = Number(document.getElementById("ge-exp")?.value || 1);
    const drop_multiplier = Number(document.getElementById("ge-drop")?.value || 1);
    const gold_multiplier = Number(document.getElementById("ge-gold")?.value || 1);
    if (!name) return showToast("Informe o nome do evento.", "warning");
    const res = await fetch("/api/admin/game-events", {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify({ id, name, type, exp_multiplier, drop_multiplier, gold_multiplier, active: 1 })
    });
    const data = await res.json();
    if (data.ok) {
      showToast(`Evento '${name}' salvo!`, "success");
      loadGameEvents();
    } else {
      showToast("Erro: " + (data.error || "Falha"), "error");
    }
  });

  async function loadSecurityLogs() {
    loadGameSettings();
    loadGameEvents();
    const tbody = document.querySelector("#security-table tbody");
    if (!tbody) return;
    tbody.innerHTML = "<tr><td colspan='5' style='text-align:center; padding:12px; color:#a0aec0;'>Carregando logs de auditoria...</td></tr>";
    try {
      const logs = asArray(await apiFetch("/api/admin/security-logs"));
      if (!Array.isArray(logs) || logs.length === 0) {
        tbody.innerHTML = "<tr><td colspan='5' style='text-align:center; color:#48bb78; padding:16px;'>🛡️ Nenhuma violação registrada. Todos os sistemas seguros.</td></tr>";
        return;
      }
      tbody.innerHTML = logs.map(l => `
        <tr>
          <td style="font-size:0.75rem; color:#a0aec0;">${l.created_at ? escapeHtml(new Date(l.created_at).toLocaleString('pt-BR')) : 'Agora'}</td>
          <td><span style="color:#fc8181; font-weight:bold; padding:2px 6px; background:#4a1d1d; border-radius:3px;">${escapeHtml(l.event_type || l.type || 'ALERTA')}</span></td>
          <td><b>${escapeHtml(l.player_name || l.user_id || 'Desconhecido')}</b></td>
          <td style="font-family:monospace; font-size:0.75rem; color:#ecc94b;">${escapeHtml(l.ip_address || l.ip || '127.0.0.1')}</td>
          <td style="font-size:0.78rem; color:#cbd5e0;">${escapeHtml(l.details || l.reason || 'Tentativa de violação ou teleporte')}</td>
        </tr>
      `).join("");
      showToast("Logs de segurança atualizados com sucesso.", "info");
    } catch(e) {
      tbody.innerHTML = `<tr><td colspan='5' style='text-align:center; color:#e53e3e;'>Erro ao carregar logs: ${escapeHtml(e.message)}</td></tr>`;
    }
  }

  document.getElementById("btn-refresh-security")?.addEventListener("click", loadSecurityLogs);

  // =========================================================================
  // 15. MODAL DE AJUDA, ÍNDICE & NAVEGAÇÃO CONTEXTUAL (?)
  // =========================================================================
  function openHelpTopic(topicId) {
    const modal = document.getElementById("modal-admin-help");
    if (!modal) return;
    modal.classList.remove("hidden");

    if (topicId) {
      const targetEl = document.getElementById(topicId.startsWith("help-") ? topicId : `help-${topicId}`);
      if (targetEl) {
        setTimeout(() => {
          targetEl.scrollIntoView({ behavior: "smooth", block: "start" });
          targetEl.classList.add("help-topic-active");
          setTimeout(() => targetEl.classList.remove("help-topic-active"), 2000);
        }, 80);
      }
    }
  }

  document.getElementById("btn-engine-help-index")?.addEventListener("click", () => openHelpTopic("help-maps"));
  const modalAdminHelp = document.getElementById("modal-admin-help");
  const closeHelpModal = (e) => {
    if (e) { e.preventDefault(); e.stopPropagation(); }
    if (modalAdminHelp) modalAdminHelp.classList.add("hidden");
  };

  document.getElementById("btn-close-admin-help")?.addEventListener("click", closeHelpModal);
  document.getElementById("btn-ok-admin-help")?.addEventListener("click", closeHelpModal);
  modalAdminHelp?.addEventListener("click", (e) => {
    if (e.target === modalAdminHelp) closeHelpModal(e);
  });
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modalAdminHelp && !modalAdminHelp.classList.contains("hidden")) {
      closeHelpModal(e);
    }
  });

  document.querySelectorAll(".btn-jump-topic").forEach((btn) => {
    btn.addEventListener("click", () => openHelpTopic(btn.dataset.target));
  });

  document.querySelectorAll(".btn-help-topic").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      openHelpTopic(btn.dataset.topic);
    });
  });

  document.querySelectorAll(".btn-help-inline").forEach((btn) => {
    btn.addEventListener("click", () => openHelpTopic(btn.dataset.help));
  });

  return {
    loadBosses,
    renderBossesTable,
    loadUsers,
    loadSecurityLogs,
    openHelpTopic
  };
}
