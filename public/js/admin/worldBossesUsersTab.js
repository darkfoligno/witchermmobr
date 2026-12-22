import { escapeHtml, showToast, customAlert, customConfirm, customPrompt, getHeaders, apiFetch, asArray } from "./ui.js";

export function createWorldBossesUsersModule(ctx) {
  // =========================================================================
  // 14. AGENDADOR DE WORLD BOSSES
  // =========================================================================
  let bossesCache = [];

  async function loadHuntEventPanel() {
    try {
      const data = await apiFetch("/api/admin/hunt-event/status");
      const cfg = data?.config || {};
      const st = data?.state || {};
      const enabledEl = document.getElementById("hunt-cfg-enabled");
      const hoursEl = document.getElementById("hunt-cfg-hours");
      const minLvlEl = document.getElementById("hunt-cfg-min-level");
      const normEl = document.getElementById("hunt-cfg-normal");
      const miniEl = document.getElementById("hunt-cfg-miniboss");
      const lobbyEl = document.getElementById("hunt-cfg-lobby");
      const statusEl = document.getElementById("hunt-live-status");

      if (enabledEl) enabledEl.checked = Number(cfg.enabled ?? 1) === 1;
      if (hoursEl) hoursEl.value = String(cfg.schedule_hours ?? "12:00,21:00");
      if (minLvlEl) minLvlEl.value = Number(cfg.min_level ?? 100);
      if (normEl) normEl.value = Number(cfg.normal_count ?? 24);
      if (miniEl) miniEl.value = Number(cfg.miniboss_count ?? 5);
      if (lobbyEl) lobbyEl.value = Number(cfg.lobby_seconds ?? 30);

      if (statusEl) {
        if (st.status === "lobby") {
          statusEl.textContent = `⏳ Lobby (${st.lobbyRemainingSec || 0}s) • ${st.participantCount || 0} jogador(es)`;
          statusEl.style.background = "#744210";
          statusEl.style.color = "#fefcbf";
        } else if (st.status === "active") {
          statusEl.textContent = `🔥 Em andamento (${st.remainingSec || 0}s) • ${st.participantCount || 0} jogador(es) • ${st.remainingMonsters || 0}/${st.totalMonsters || 0} monstros`;
          statusEl.style.background = "#22543d";
          statusEl.style.color = "#c6f6d5";
        } else {
          statusEl.textContent = `💤 Inativo • Lv. Mín: ${cfg.min_level ?? 100} • BRT: ${cfg.schedule_hours || "desativado"}`;
          statusEl.style.background = "#2d3748";
          statusEl.style.color = "#e2e8f0";
        }
      }
    } catch (err) {
      console.warn("[HuntEvent] Erro ao carregar painel:", err);
    }
  }

  document.getElementById("btn-save-hunt-config")?.addEventListener("click", async () => {
    try {
      const payload = {
        enabled: document.getElementById("hunt-cfg-enabled")?.checked ? 1 : 0,
        schedule_hours: String(document.getElementById("hunt-cfg-hours")?.value || "").trim(),
        min_level: parseInt(document.getElementById("hunt-cfg-min-level")?.value || "100", 10),
        normal_count: parseInt(document.getElementById("hunt-cfg-normal")?.value || "24", 10),
        miniboss_count: parseInt(document.getElementById("hunt-cfg-miniboss")?.value || "5", 10),
        lobby_seconds: parseInt(document.getElementById("hunt-cfg-lobby")?.value || "30", 10),
        duration_seconds: 300
      };
      const res = await apiFetch("/api/admin/hunt-event/config", {
        method: "PUT",
        body: JSON.stringify(payload)
      });
      if (res?.ok) {
        showToast("💾 Configuração da Caçada Selvagem salva!", "success");
        await loadHuntEventPanel();
      }
    } catch (err) {
      showToast(`Erro ao salvar configuração: ${err.message}`, "error");
    }
  });

  document.getElementById("btn-start-hunt-event-tab")?.addEventListener("click", async () => {
    if (!await customConfirm("Iniciar a Caçada Selvagem agora usando as configurações atuais?")) return;
    try {
      const res = await apiFetch("/api/admin/hunt-event/start", {
        method: "POST",
        body: JSON.stringify({})
      });
      showToast(res?.message || "🏹 Caçada Selvagem iniciada!", "success");
      await loadHuntEventPanel();
    } catch (err) {
      showToast(`Erro ao iniciar Caçada: ${err.message}`, "error");
    }
  });

  async function loadBosses() {
    try {
      await loadHuntEventPanel();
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
  const usersPerPage = 15;
  let usersCache = [];
  let usersTotal = 0;
  let usersTotalPages = 1;
  let activeManagedUser = null;
  let activeManagedChars = [];
  let cachedCatalogItems = null;
  let cachedMapsList = null;
  let cachedHeroesList = null;

  async function ensureReferenceCatalogs() {
    if (!cachedCatalogItems) {
      try {
        const res = await fetch("/api/admin/items", { headers: getHeaders() });
        const d = await res.json();
        cachedCatalogItems = Array.isArray(d) ? d : (d.items || []);
      } catch { cachedCatalogItems = []; }
    }
    if (!cachedMapsList) {
      try {
        const res = await fetch("/api/admin/maps", { headers: getHeaders() });
        const d = await res.json();
        cachedMapsList = Array.isArray(d) ? d : (d.maps || []);
      } catch { cachedMapsList = []; }
    }
    if (!cachedHeroesList) {
      try {
        const res = await fetch("/api/admin/heroes", { headers: getHeaders() });
        const d = await res.json();
        cachedHeroesList = Array.isArray(d) ? d : (d.heroes || []);
      } catch { cachedHeroesList = []; }
    }
  }

  async function loadUsers() {
    const tbody = document.getElementById("users-tbody");
    if (!tbody) return;
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; padding:18px; color:#a0aec0;">⏳ Carregando dados dos usuários e personagens...</td></tr>`;

    const search = (document.getElementById("users-search")?.value || "").trim();
    const role = document.getElementById("users-filter-role")?.value || "all";
    const status = document.getElementById("users-filter-status")?.value || "all";
    const sort = document.getElementById("users-sort-by")?.value || "created_at";

    try {
      const url = `/api/admin/users?page=${usersCurrentPage}&limit=${usersPerPage}&search=${encodeURIComponent(search)}&role=${encodeURIComponent(role)}&status=${encodeURIComponent(status)}&sort=${encodeURIComponent(sort)}`;
      const res = await fetch(url, { headers: getHeaders() });
      const data = await res.json();

      if (!data.ok) {
        tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; color:#fc8181; padding:18px;">Erro ao carregar usuários: ${escapeHtml(data.error)}</td></tr>`;
        return;
      }

      usersCache = data.users || [];
      usersTotal = data.total || 0;
      usersTotalPages = data.totalPages || 1;

      const st = data.stats || {};
      const setStat = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = String(val ?? 0); };
      setStat("stat-total-users", st.totalUsers ?? usersTotal);
      setStat("stat-online-users", st.onlineNow ?? 0);
      setStat("stat-vip-users", st.vipActive ?? 0);
      setStat("stat-admin-users", st.adminsAndGms ?? 0);
      setStat("stat-banned-users", st.bannedCount ?? 0);

      const pageInfo = document.getElementById("users-page-info");
      if (pageInfo) {
        pageInfo.textContent = `Página ${usersCurrentPage} de ${usersTotalPages} (Total: ${usersTotal} usuários)`;
      }

      if (usersCache.length === 0) {
        tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; color:#a0aec0; padding:24px;">Nenhum usuário encontrado com os filtros aplicados.</td></tr>`;
        return;
      }

      tbody.innerHTML = usersCache.map(u => {
        const uRole = String(u.role || (u.is_admin === 1 ? "admin" : "player")).toLowerCase();
        const isBanned = Number(u.is_banned || 0) === 1;
        const isOnline = Number(u.is_online || 0) === 1;
        const vipActive = Number(u.vip_active || 0) === 1 && Number(u.vip_days_remaining || 0) > 0;

        const roleBadge = uRole === "admin"
          ? `<span style="background:#b7791f; color:#fff; font-size:0.7rem; padding:3px 8px; border-radius:3px; font-weight:bold; border:1px solid #ecc94b;">🛡️ Admin</span>`
          : (uRole === "gm"
            ? `<span style="background:#2b6cb0; color:#fff; font-size:0.7rem; padding:3px 8px; border-radius:3px; font-weight:bold; border:1px solid #63b3ed;">🧙 GM</span>`
            : `<span style="background:#2d3748; color:#cbd5e0; font-size:0.7rem; padding:3px 8px; border-radius:3px;">👤 Jogador</span>`);

        const pingTxt = u.live_ping_ms ? ` · ${u.live_ping_ms}ms` : "";
        const mapTxt = u.live_map_id ? `<div style="font-size:0.68rem; color:#9ae6b4; margin-top:2px;">📍 ${escapeHtml(u.live_map_id)}${escapeHtml(pingTxt)}</div>` : "";
        const statusBadge = isBanned
          ? `<span style="background:#742a2a; color:#fc8181; font-size:0.7rem; padding:3px 8px; border-radius:3px; font-weight:bold;">🚫 Banido</span>`
          : (isOnline
            ? `<span style="background:#22543d; color:#68d391; font-size:0.7rem; padding:3px 8px; border-radius:3px; font-weight:bold;">🟢 Online</span>${mapTxt}`
            : `<span style="background:#1a202c; color:#a0aec0; font-size:0.7rem; padding:3px 8px; border-radius:3px;">⚪ Offline</span>`);

        const vipBadge = vipActive
          ? `<span style="color:#f6e05e; font-size:0.72rem; font-weight:bold;">👑 ${Number(u.vip_days_remaining)}d VIP</span>`
          : `<span style="color:#718096; font-size:0.72rem;">Sem VIP</span>`;

        const charsPills = (u.characters && u.characters.length > 0)
          ? u.characters.map(c => `
              <span style="display:inline-flex; align-items:center; gap:4px; background:#18130d; border:1px solid #4a3822; padding:2px 6px; border-radius:3px; font-size:0.72rem; margin:2px;">
                <span style="color:#ecc94b; font-weight:bold;">${escapeHtml(c.hero_id || "heroi")}</span>
                <span style="color:#cbd5e0;">${escapeHtml(c.name)}</span>
                <span style="color:#68d391; font-weight:bold;">Nv.${Number(c.level) || 1}</span>
                <span style="color:#a0aec0;">(${escapeHtml(c.map_id || "spawn")})</span>
              </span>
            `).join("")
          : `<span style="color:#718096; font-size:0.75rem;">Nenhum herói</span>`;

        const createdStr = u.created_at ? String(u.created_at).replace("T", " ").slice(0, 16) : "--";
        const loginStr = u.last_login ? String(u.last_login).replace("T", " ").slice(0, 16) : "Nunca";

        return `
          <tr data-user-id="${escapeHtml(u.id)}" style="border-bottom:1px solid #221810;">
            <td style="padding:10px; font-family:monospace; font-size:0.72rem; color:#718096;">
              <div style="display:flex; align-items:center; gap:6px;">
                <span style="font-size:1.25rem; display:inline-flex; align-items:center;">${uRole === "admin" ? "👑" : uRole === "gm" ? "🧙" : '<img src="/assets/icons/witchericon.png" alt="" style="width:20px;height:20px;border-radius:4px;object-fit:cover;">'}</span>
                <span title="${escapeHtml(u.id)}">${escapeHtml(String(u.id).slice(0, 10))}…</span>
              </div>
            </td>
            <td style="padding:10px;">
              <div style="font-weight:bold; color:#ecc94b; font-size:0.9rem;">${escapeHtml(u.username)}</div>
              <div style="font-size:0.75rem; color:#a0aec0;">${escapeHtml(u.email)}</div>
            </td>
            <td style="padding:10px;">${roleBadge}</td>
            <td style="padding:10px;">${statusBadge}</td>
            <td style="padding:10px;">
              <div style="color:#63b3ed; font-weight:bold; font-size:0.82rem;">💠 ${Number(u.florins || 0)}</div>
              <div>${vipBadge}</div>
            </td>
            <td style="padding:10px; max-width:290px;">${charsPills}</td>
            <td style="padding:10px; font-size:0.73rem; color:#a0aec0;">
              <div>Cad: <span style="color:#cbd5e0;">${escapeHtml(createdStr)}</span></div>
              <div>Log: <span style="color:#cbd5e0;">${escapeHtml(loginStr)}</span></div>
            </td>
            <td style="padding:10px; text-align:center;">
              <div style="display:inline-flex; gap:5px; flex-wrap:wrap; justify-content:center;">
                <button type="button" class="btn-micro btn-user-manage" data-id="${escapeHtml(u.id)}" style="background:#2b6cb0; border-color:#63b3ed; color:#fff; font-weight:bold;">🔍 Gerenciar / Editar</button>
                ${isOnline ? `<button type="button" class="btn-micro btn-user-kick" data-id="${escapeHtml(u.id)}" data-username="${escapeHtml(u.username)}" style="background:#744210; border-color:#ecc94b; color:#fff;">⚡ Kickar</button>` : ""}
                <button type="button" class="btn-micro btn-user-ban" data-id="${escapeHtml(u.id)}" data-banned="${isBanned ? 1 : 0}" style="background:${isBanned ? "#22543d" : "#742a2a"}; border-color:${isBanned ? "#48bb78" : "#e53e3e"}; color:#fff;">
                  ${isBanned ? "✅ Desbanir" : "🚫 Banir"}
                </button>
                <button type="button" class="btn-micro danger btn-user-del" data-id="${escapeHtml(u.id)}" data-username="${escapeHtml(u.username)}" title="Excluir Conta">🗑️</button>
              </div>
            </td>
          </tr>
        `;
      }).join("");

      tbody.querySelectorAll(".btn-user-manage").forEach((btn) => {
        btn.addEventListener("click", () => openManageUserModal(btn.dataset.id));
      });

      tbody.querySelectorAll(".btn-user-kick").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const reason = await customPrompt(`Motivo para desconectar '${btn.dataset.username}'?`, "Desconectado pela administração.");
          if (reason === null) return;
          try {
            const res = await fetch(`/api/admin/users/${btn.dataset.id}/kick`, {
              method: "POST",
              headers: getHeaders(),
              body: JSON.stringify({ reason })
            });
            const d = await res.json();
            if (d.ok) { showToast(d.message, "success"); loadUsers(); }
            else showToast(d.error || "Erro ao kickar", "error");
          } catch (e) { showToast("Erro de rede: " + e.message, "error"); }
        });
      });

      tbody.querySelectorAll(".btn-user-ban").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const id = btn.dataset.id;
          const isBanned = btn.dataset.banned === "1";
          let reason = "";
          let durationHours = 0;
          if (!isBanned) {
            const r = await customPrompt("Motivo do banimento:", "Violação das regras do servidor");
            if (r === null) return;
            reason = r;
            const h = await customPrompt("Duração em horas (0 = permanente):", "0");
            if (h === null) return;
            durationHours = parseFloat(h) || 0;
          } else {
            if (!await customConfirm("Remover banimento deste usuário?")) return;
          }
          try {
            const res = await fetch(`/api/admin/users/${id}/ban`, {
              method: "POST",
              headers: getHeaders(),
              body: JSON.stringify({ banned: !isBanned, reason, duration_hours: durationHours })
            });
            const resp = await res.json();
            if (resp.ok) { showToast(resp.message, "success"); loadUsers(); }
            else showToast("Erro: " + resp.error, "error");
          } catch (e) { showToast("Erro de rede: " + e.message, "error"); }
        });
      });

      tbody.querySelectorAll(".btn-user-del").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const id = btn.dataset.id;
          const username = btn.dataset.username;
          const typed = await customPrompt(`⚠️ EXCLUSÃO PERMANENTE! Digite exatamente "${username}" para confirmar a exclusão da conta e todos os personagens:`);
          if (typed === null) return;
          if (typed.trim() !== username) {
            return customAlert(`Confirmação inválida: digite exatamente "${username}".`);
          }
          try {
            const res = await fetch(`/api/admin/users/${id}`, { method: "DELETE", headers: getHeaders() });
            const resp = await res.json();
            if (resp.ok) { showToast(resp.message, "info"); loadUsers(); }
            else showToast("Erro ao excluir: " + resp.error, "error");
          } catch (e) { showToast("Erro de rede: " + e.message, "error"); }
        });
      });
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; color:#fc8181; padding:18px;">Erro ao carregar dados: ${escapeHtml(err.message)}</td></tr>`;
    }
  }

  // Modal: Criar Nova Conta
  document.getElementById("btn-open-create-user")?.addEventListener("click", () => {
    document.getElementById("cu-username").value = "";
    document.getElementById("cu-email").value = "";
    document.getElementById("cu-password").value = "";
    document.getElementById("cu-role").value = "player";
    document.getElementById("cu-florins").value = "0";
    document.getElementById("cu-vip-days").value = "0";
    document.getElementById("modal-create-user")?.classList.remove("hidden");
  });
  const closeCreateUser = () => document.getElementById("modal-create-user")?.classList.add("hidden");
  document.getElementById("btn-close-create-user")?.addEventListener("click", closeCreateUser);
  document.getElementById("btn-cancel-create-user")?.addEventListener("click", closeCreateUser);
  document.getElementById("btn-submit-create-user")?.addEventListener("click", async () => {
    const payload = {
      username: document.getElementById("cu-username")?.value?.trim(),
      email: document.getElementById("cu-email")?.value?.trim(),
      password: document.getElementById("cu-password")?.value,
      role: document.getElementById("cu-role")?.value || "player",
      florins: Number(document.getElementById("cu-florins")?.value || 0),
      vip_days: Number(document.getElementById("cu-vip-days")?.value || 0)
    };
    try {
      const res = await fetch("/api/admin/users", { method: "POST", headers: getHeaders(), body: JSON.stringify(payload) });
      const data = await res.json();
      if (data.ok) {
        showToast(data.message, "success");
        closeCreateUser();
        loadUsers();
      } else {
        showToast(data.error || "Erro ao criar conta", "error");
      }
    } catch (e) { showToast("Erro de rede: " + e.message, "error"); }
  });

  // Modal: Resetar Todas as Contas (Wipe Total)
  const resetModal = document.getElementById("modal-reset-all-users");
  const resetConfirmInput = document.getElementById("reset-all-confirm-input");
  const resetSubmitBtn = document.getElementById("btn-submit-reset-all-users");
  const syncResetConfirmState = () => {
    const ok = String(resetConfirmInput?.value || "").trim() === "RESETAR TUDO";
    if (resetSubmitBtn) {
      resetSubmitBtn.disabled = !ok;
      resetSubmitBtn.style.opacity = ok ? "1" : "0.45";
    }
  };
  document.getElementById("btn-open-reset-all-users")?.addEventListener("click", () => {
    if (resetConfirmInput) resetConfirmInput.value = "";
    const defRadio = document.querySelector('input[name="reset-all-mode"][value="reset_keep_logins"]');
    if (defRadio) defRadio.checked = true;
    syncResetConfirmState();
    resetModal?.classList.remove("hidden");
  });
  const closeResetAllModal = () => resetModal?.classList.add("hidden");
  document.getElementById("btn-close-reset-all-users")?.addEventListener("click", closeResetAllModal);
  document.getElementById("btn-cancel-reset-all-users")?.addEventListener("click", closeResetAllModal);
  resetConfirmInput?.addEventListener("input", syncResetConfirmState);
  resetSubmitBtn?.addEventListener("click", async () => {
    const mode = document.querySelector('input[name="reset-all-mode"]:checked')?.value || "reset_keep_logins";
    const confirmText = String(resetConfirmInput?.value || "").trim();
    if (confirmText !== "RESETAR TUDO") return;
    resetSubmitBtn.disabled = true;
    resetSubmitBtn.textContent = "Executando...";
    try {
      const res = await fetch("/api/admin/users/reset-all", {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({ mode, confirmText })
      });
      const data = await res.json();
      if (data.ok) {
        showToast(data.message || "Wipe concluído com sucesso!", "success");
        closeResetAllModal();
        loadUsers();
      } else {
        showToast(data.error || "Falha ao executar reset global", "error");
      }
    } catch (e) {
      showToast("Erro de rede: " + e.message, "error");
    } finally {
      resetSubmitBtn.textContent = "Executar Wipe Total";
      syncResetConfirmState();
    }
  });

  // Modal Completo (4 Abas): Gerenciar Conta
  function switchManageUserTab(tabName) {
    document.querySelectorAll(".mu-tab-btn").forEach((b) => {
      const active = b.dataset.muTab === tabName;
      b.classList.toggle("active", active);
      b.style.borderColor = active ? "#ecc94b" : "";
      b.style.color = active ? "#ecc94b" : "";
    });
    document.querySelectorAll(".mu-pane").forEach((p) => p.classList.add("hidden"));
    document.getElementById(`mu-pane-${tabName}`)?.classList.remove("hidden");
  }
  document.querySelectorAll(".mu-tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchManageUserTab(btn.dataset.muTab));
  });
  document.getElementById("btn-close-manage-user")?.addEventListener("click", () => {
    document.getElementById("modal-manage-user")?.classList.add("hidden");
  });

  async function openManageUserModal(userId) {
    await ensureReferenceCatalogs();
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(userId)}`, { headers: getHeaders() });
      const data = await res.json();
      if (!data.ok) return showToast(data.error || "Erro ao abrir conta", "error");

      activeManagedUser = data.user;
      activeManagedChars = data.characters || [];

      document.getElementById("mu-title").textContent = `🔍 Gerenciar Conta: ${activeManagedUser.username}`;
      document.getElementById("mu-subtitle").textContent = `ID: ${activeManagedUser.id} | Status: ${activeManagedUser.is_online ? `🟢 Online (${activeManagedUser.live_map_id || "mapa"})` : "⚪ Offline"}`;

      // Aba 1
      document.getElementById("mu-username").value = activeManagedUser.username || "";
      document.getElementById("mu-email").value = activeManagedUser.email || "";
      document.getElementById("mu-role").value = activeManagedUser.role || (activeManagedUser.is_admin ? "admin" : "player");
      document.getElementById("mu-new-password").value = "";
      document.getElementById("mu-florins-current").textContent = String(Number(activeManagedUser.florins || 0));
      document.getElementById("mu-florins-reason").value = "";
      const vipDays = Number(activeManagedUser.vip_days_remaining || 0);
      document.getElementById("mu-vip-current").textContent = (activeManagedUser.vip_active && vipDays > 0) ? `Ativo (${vipDays} dias)` : "Inativo";
      document.getElementById("mu-ban-reason").value = activeManagedUser.ban_reason || "";
      document.getElementById("mu-ban-hours").value = "0";
      document.getElementById("mu-whisper-msg").value = "";

      // Selects de Hero e Mapa na Aba 2
      const heroOpts = (cachedHeroesList || []).map((h) => `<option value="${escapeHtml(h.id)}">${escapeHtml(h.name || h.id)}</option>`).join("");
      const mapOpts = (cachedMapsList || []).map((m) => `<option value="${escapeHtml(m.id)}">${escapeHtml(m.name || m.id)} (${escapeHtml(m.id)})</option>`).join("");
      document.getElementById("mc-hero").innerHTML = heroOpts || `<option value="geralt">Geralt</option>`;
      document.getElementById("mu-new-char-hero").innerHTML = heroOpts || `<option value="geralt">Geralt</option>`;
      document.getElementById("mc-map").innerHTML = mapOpts || `<option value="pomarbranco">Pomar Branco</option>`;

      populateManagedCharactersUI();
      populateItemCatalogDropdown("");
      await loadManagedCharInventory();
      renderAccountAuditLogs(data.audit_logs || []);

      switchManageUserTab("account");
      document.getElementById("modal-manage-user")?.classList.remove("hidden");
    } catch (e) {
      showToast("Erro ao carregar detalhes da conta: " + e.message, "error");
    }
  }

  function populateManagedCharactersUI() {
    const sel = document.getElementById("mu-char-select");
    const invSel = document.getElementById("mu-inv-char-select");
    if (!sel || !invSel) return;
    if (activeManagedChars.length === 0) {
      sel.innerHTML = `<option value="">-- Nenhum personagem --</option>`;
      invSel.innerHTML = `<option value="">-- Nenhum personagem --</option>`;
      return;
    }
    const opts = activeManagedChars.map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)} (${escapeHtml(c.hero_id)} Nv.${c.level})</option>`).join("");
    sel.innerHTML = opts;
    invSel.innerHTML = opts;
    fillCharacterEditor(activeManagedChars[0]);
  }

  function fillCharacterEditor(ch) {
    if (!ch) return;
    let flags = {};
    try { flags = ch.flags ? JSON.parse(ch.flags) : {}; } catch {}
    document.getElementById("mc-name").value = ch.name || "";
    document.getElementById("mc-hero").value = ch.hero_id || "geralt";
    document.getElementById("mc-level").value = Number(ch.level || 1);
    document.getElementById("mc-exp").value = Number(ch.experience || 0);
    document.getElementById("mc-gold").value = Number(ch.gold || 0);
    document.getElementById("mc-attr-pts").value = Number(flags.attributePoints || 0);
    document.getElementById("mc-talent-pts").value = Number(flags.talentPoints || 0);
    document.getElementById("mc-hp").value = Number(ch.current_hp || ch.max_hp || 250);
    document.getElementById("mc-energy").value = Number(ch.current_energy || ch.max_energy || 100);
    document.getElementById("mc-map").value = ch.map_id || "pomarbranco";
    document.getElementById("mc-x").value = Math.round(Number(ch.pos_x || 240));
    document.getElementById("mc-y").value = Math.round(Number(ch.pos_y || 260));
  }

  document.getElementById("mu-char-select")?.addEventListener("change", (e) => {
    const ch = activeManagedChars.find((c) => c.id === e.target.value);
    if (ch) fillCharacterEditor(ch);
  });
  document.getElementById("mu-inv-char-select")?.addEventListener("change", () => loadManagedCharInventory());

  function populateItemCatalogDropdown(filterText) {
    const sel = document.getElementById("mu-inv-item-select");
    if (!sel) return;
    const q = String(filterText || "").trim().toLowerCase();
    const list = (cachedCatalogItems || []).filter((it) => !q || String(it.name || "").toLowerCase().includes(q) || String(it.id || "").toLowerCase().includes(q));
    sel.innerHTML = list.slice(0, 150).map((it) => `<option value="${escapeHtml(it.id)}">${escapeHtml(it.name)} (${escapeHtml(it.id)})</option>`).join("");
  }
  document.getElementById("mu-inv-item-search")?.addEventListener("input", (e) => populateItemCatalogDropdown(e.target.value));

  async function loadManagedCharInventory() {
    const charId = document.getElementById("mu-inv-char-select")?.value;
    const tbody = document.getElementById("mu-inv-tbody");
    if (!tbody) return;
    if (!charId) {
      tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; padding:16px; color:#718096;">Selecione um personagem.</td></tr>`;
      return;
    }
    try {
      const res = await fetch(`/api/admin/characters/${encodeURIComponent(charId)}/inventory`, { headers: getHeaders() });
      const data = await res.json();
      const rows = data.inventory || [];
      if (rows.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; padding:16px; color:#718096;">Mochila vazia.</td></tr>`;
        return;
      }
      tbody.innerHTML = rows.map((r) => `
        <tr style="border-bottom:1px solid #221810;">
          <td style="padding:8px;"><strong style="color:#ecc94b;">${escapeHtml(r.name || r.item_id)}</strong> <span style="font-size:0.7rem; color:#718096;">(${escapeHtml(r.item_id)})</span></td>
          <td style="padding:8px; font-size:0.75rem;">${r.equipped ? `<span style="color:#68d391; font-weight:bold;">Equipado (${escapeHtml(r.equipped_slot || "slot")})</span>` : `Mochila #${Number(r.slot_index || 0)}`}</td>
          <td style="padding:8px;"><strong>${Number(r.quantity || 1)}x</strong></td>
          <td style="padding:8px; text-align:right;">
            <button type="button" class="btn-micro btn-inv-edit" data-inv-id="${escapeHtml(r.id)}" data-qty="${Number(r.quantity || 1)}">✏️ Qtd</button>
            <button type="button" class="btn-micro danger btn-inv-del" data-inv-id="${escapeHtml(r.id)}">🗑️</button>
          </td>
        </tr>
      `).join("");

      tbody.querySelectorAll(".btn-inv-edit").forEach((b) => {
        b.addEventListener("click", async () => {
          const nq = await customPrompt("Nova quantidade:", b.dataset.qty);
          if (nq === null) return;
          const res2 = await fetch(`/api/admin/characters/${encodeURIComponent(charId)}/inventory/${encodeURIComponent(b.dataset.invId)}`, {
            method: "PUT", headers: getHeaders(), body: JSON.stringify({ quantity: parseInt(nq, 10) || 1 })
          });
          const d2 = await res2.json();
          if (d2.ok) { showToast(d2.message, "success"); loadManagedCharInventory(); }
          else showToast(d2.error || "Erro", "error");
        });
      });

      tbody.querySelectorAll(".btn-inv-del").forEach((b) => {
        b.addEventListener("click", async () => {
          if (!await customConfirm("Remover este item do inventário do jogador?")) return;
          const res2 = await fetch(`/api/admin/characters/${encodeURIComponent(charId)}/inventory/${encodeURIComponent(b.dataset.invId)}`, {
            method: "DELETE", headers: getHeaders()
          });
          const d2 = await res2.json();
          if (d2.ok) { showToast(d2.message, "info"); loadManagedCharInventory(); }
          else showToast(d2.error || "Erro", "error");
        });
      });
    } catch (e) {
      tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; color:#fc8181;">Erro: ${escapeHtml(e.message)}</td></tr>`;
    }
  }

  function renderAccountAuditLogs(logs) {
    const tbody = document.getElementById("mu-audit-tbody");
    if (!tbody) return;
    if (!logs || logs.length === 0) {
      tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; padding:16px; color:#718096;">Nenhum registro de auditoria para esta conta.</td></tr>`;
      return;
    }
    tbody.innerHTML = logs.map((l) => `
      <tr style="border-bottom:1px solid #221810; font-size:0.76rem;">
        <td style="padding:7px; color:#a0aec0;">${escapeHtml(String(l.created_at || "").replace("T", " ").slice(0, 19))}</td>
        <td style="padding:7px; color:#63b3ed;">${escapeHtml(l.admin_actor)}</td>
        <td style="padding:7px;"><span style="background:#2d2115; color:#ecc94b; padding:2px 6px; border-radius:3px;">${escapeHtml(l.action)}</span></td>
        <td style="padding:7px; font-family:monospace; color:#cbd5e0; max-width:380px; word-break:break-all;">${escapeHtml(l.details_json || "{}")}</td>
      </tr>
    `).join("");
  }

  // Bind Modal Ações Aba 1
  document.getElementById("btn-mu-save-account")?.addEventListener("click", async () => {
    if (!activeManagedUser) return;
    const payload = {
      username: document.getElementById("mu-username").value.trim(),
      email: document.getElementById("mu-email").value.trim(),
      role: document.getElementById("mu-role").value,
      new_password: document.getElementById("mu-new-password").value
    };
    const res = await fetch(`/api/admin/users/${encodeURIComponent(activeManagedUser.id)}`, { method: "PUT", headers: getHeaders(), body: JSON.stringify(payload) });
    const d = await res.json();
    if (d.ok) { showToast(d.message, "success"); loadUsers(); openManageUserModal(activeManagedUser.id); }
    else showToast(d.error || "Erro ao salvar", "error");
  });

  document.getElementById("btn-mu-apply-florins")?.addEventListener("click", async () => {
    if (!activeManagedUser) return;
    const payload = {
      mode: document.getElementById("mu-florins-mode").value,
      amount: Number(document.getElementById("mu-florins-amount").value || 0),
      reason: document.getElementById("mu-florins-reason").value.trim()
    };
    const res = await fetch(`/api/admin/users/${encodeURIComponent(activeManagedUser.id)}/adjust-florins`, { method: "POST", headers: getHeaders(), body: JSON.stringify(payload) });
    const d = await res.json();
    if (d.ok) { showToast(d.message, "success"); loadUsers(); openManageUserModal(activeManagedUser.id); }
    else showToast(d.error || "Erro ao ajustar Florins", "error");
  });

  document.getElementById("btn-mu-apply-vip")?.addEventListener("click", async () => {
    if (!activeManagedUser) return;
    const payload = {
      mode: document.getElementById("mu-vip-mode").value,
      days: Number(document.getElementById("mu-vip-days").value || 0),
      reason: "Ajuste pelo Gerenciador de Contas"
    };
    const res = await fetch(`/api/admin/users/${encodeURIComponent(activeManagedUser.id)}/adjust-vip`, { method: "POST", headers: getHeaders(), body: JSON.stringify(payload) });
    const d = await res.json();
    if (d.ok) { showToast(d.message, "success"); loadUsers(); openManageUserModal(activeManagedUser.id); }
    else showToast(d.error || "Erro ao atualizar VIP", "error");
  });

  document.getElementById("btn-mu-ban")?.addEventListener("click", async () => {
    if (!activeManagedUser) return;
    const res = await fetch(`/api/admin/users/${encodeURIComponent(activeManagedUser.id)}/ban`, {
      method: "POST", headers: getHeaders(),
      body: JSON.stringify({ banned: true, reason: document.getElementById("mu-ban-reason").value.trim(), duration_hours: Number(document.getElementById("mu-ban-hours").value || 0) })
    });
    const d = await res.json();
    if (d.ok) { showToast(d.message, "success"); loadUsers(); openManageUserModal(activeManagedUser.id); }
    else showToast(d.error || "Erro ao banir", "error");
  });

  document.getElementById("btn-mu-unban")?.addEventListener("click", async () => {
    if (!activeManagedUser) return;
    const res = await fetch(`/api/admin/users/${encodeURIComponent(activeManagedUser.id)}/ban`, {
      method: "POST", headers: getHeaders(), body: JSON.stringify({ banned: false })
    });
    const d = await res.json();
    if (d.ok) { showToast(d.message, "success"); loadUsers(); openManageUserModal(activeManagedUser.id); }
    else showToast(d.error || "Erro ao desbanir", "error");
  });

  document.getElementById("btn-mu-kick")?.addEventListener("click", async () => {
    if (!activeManagedUser) return;
    const res = await fetch(`/api/admin/users/${encodeURIComponent(activeManagedUser.id)}/kick`, {
      method: "POST", headers: getHeaders(), body: JSON.stringify({ reason: "Desconectado pela administração." })
    });
    const d = await res.json();
    if (d.ok) { showToast(d.message, "success"); loadUsers(); }
    else showToast(d.error || "Erro ao kickar", "error");
  });

  document.getElementById("btn-mu-whisper")?.addEventListener("click", async () => {
    if (!activeManagedUser) return;
    const message = document.getElementById("mu-whisper-msg").value.trim();
    const res = await fetch(`/api/admin/users/${encodeURIComponent(activeManagedUser.id)}/whisper`, {
      method: "POST", headers: getHeaders(), body: JSON.stringify({ message })
    });
    const d = await res.json();
    if (d.ok) { showToast(d.message, "success"); document.getElementById("mu-whisper-msg").value = ""; }
    else showToast(d.error || "Erro ao enviar mensagem", "error");
  });

  // Bind Modal Ações Aba 2 (Personagens)
  async function saveManagedCharacter(opts = {}) {
    const charId = document.getElementById("mu-char-select")?.value;
    if (!charId) return showToast("Nenhum personagem selecionado", "error");
    const payload = {
      name: document.getElementById("mc-name").value.trim(),
      hero_id: document.getElementById("mc-hero").value,
      level: Number(document.getElementById("mc-level").value || 1),
      experience: Number(document.getElementById("mc-exp").value || 0),
      gold: Number(document.getElementById("mc-gold").value || 0),
      attribute_points: Number(document.getElementById("mc-attr-pts").value || 0),
      talent_points: Number(document.getElementById("mc-talent-pts").value || 0),
      current_hp: Number(document.getElementById("mc-hp").value || 250),
      current_energy: Number(document.getElementById("mc-energy").value || 100),
      map_id: document.getElementById("mc-map").value,
      pos_x: Number(document.getElementById("mc-x").value || 240),
      pos_y: Number(document.getElementById("mc-y").value || 260),
      ...opts
    };
    const res = await fetch(`/api/admin/characters/${encodeURIComponent(charId)}`, { method: "PUT", headers: getHeaders(), body: JSON.stringify(payload) });
    const d = await res.json();
    if (d.ok) { showToast(d.message, "success"); loadUsers(); openManageUserModal(activeManagedUser.id); }
    else showToast(d.error || "Erro ao salvar personagem", "error");
  }
  document.getElementById("btn-mc-save")?.addEventListener("click", () => saveManagedCharacter());
  document.getElementById("btn-mc-teleport")?.addEventListener("click", () => saveManagedCharacter({ teleport: true }));
  document.getElementById("btn-mc-heal")?.addEventListener("click", () => saveManagedCharacter({ quick_action: "heal_full" }));
  document.getElementById("btn-mc-unstuck")?.addEventListener("click", () => saveManagedCharacter({ quick_action: "unstuck_pomar", teleport: true }));
  document.getElementById("btn-mc-reset-pts")?.addEventListener("click", () => saveManagedCharacter({ quick_action: "reset_points" }));

  document.getElementById("btn-mu-create-char")?.addEventListener("click", async () => {
    if (!activeManagedUser) return;
    const name = document.getElementById("mu-new-char-name").value.trim();
    const hero_id = document.getElementById("mu-new-char-hero").value;
    const res = await fetch(`/api/admin/users/${encodeURIComponent(activeManagedUser.id)}/characters`, {
      method: "POST", headers: getHeaders(), body: JSON.stringify({ name, hero_id })
    });
    const d = await res.json();
    if (d.ok) { showToast(d.message, "success"); document.getElementById("mu-new-char-name").value = ""; loadUsers(); openManageUserModal(activeManagedUser.id); }
    else showToast(d.error || "Erro ao criar personagem", "error");
  });

  document.getElementById("btn-mu-delete-char")?.addEventListener("click", async () => {
    const charId = document.getElementById("mu-char-select")?.value;
    if (!charId) return;
    if (!await customConfirm("Remover este personagem permanentemente?")) return;
    const res = await fetch(`/api/admin/characters/${encodeURIComponent(charId)}`, { method: "DELETE", headers: getHeaders() });
    const d = await res.json();
    if (d.ok) { showToast(d.message, "info"); loadUsers(); openManageUserModal(activeManagedUser.id); }
    else showToast(d.error || "Erro ao remover personagem", "error");
  });

  // Bind Modal Ações Aba 3 (Inventário)
  document.getElementById("btn-mu-give-item")?.addEventListener("click", async () => {
    const charId = document.getElementById("mu-inv-char-select")?.value;
    const item_id = document.getElementById("mu-inv-item-select")?.value;
    const quantity = Number(document.getElementById("mu-inv-give-qty")?.value || 1);
    if (!charId || !item_id) return showToast("Selecione personagem e item.", "error");
    const res = await fetch(`/api/admin/characters/${encodeURIComponent(charId)}/inventory/give`, {
      method: "POST", headers: getHeaders(), body: JSON.stringify({ item_id, quantity })
    });
    const d = await res.json();
    if (d.ok) { showToast(d.message, "success"); loadManagedCharInventory(); }
    else showToast(d.error || "Erro ao adicionar item", "error");
  });

  // Sub-visão Log Geral de Auditoria
  async function loadGlobalAuditLogs() {
    const tbody = document.getElementById("global-audit-tbody");
    if (!tbody) return;
    const search = (document.getElementById("audit-search")?.value || "").trim();
    const action = document.getElementById("audit-filter-action")?.value || "all";
    const res = await fetch(`/api/admin/audit-logs?search=${encodeURIComponent(search)}&action=${encodeURIComponent(action)}&limit=50`, { headers: getHeaders() });
    const data = await res.json();
    if (!data.ok) {
      tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; color:#fc8181;">Erro: ${escapeHtml(data.error)}</td></tr>`;
      return;
    }
    const rows = data.logs || [];
    if (rows.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; padding:18px; color:#718096;">Nenhum log de auditoria registrado.</td></tr>`;
      return;
    }
    tbody.innerHTML = rows.map((l) => `
      <tr style="border-bottom:1px solid #221810; font-size:0.76rem;">
        <td style="padding:8px; color:#a0aec0;">${escapeHtml(String(l.created_at || "").replace("T", " ").slice(0, 19))}</td>
        <td style="padding:8px; color:#63b3ed;">${escapeHtml(l.admin_actor)}</td>
        <td style="padding:8px;"><span style="background:#2d2115; color:#ecc94b; padding:2px 6px; border-radius:3px;">${escapeHtml(l.action)}</span></td>
        <td style="padding:8px; color:#ecc94b;">${escapeHtml(l.target_username || l.target_user_id || "--")}</td>
        <td style="padding:8px; font-family:monospace; color:#cbd5e0; max-width:420px; word-break:break-all;">${escapeHtml(l.details_json || "{}")}</td>
      </tr>
    `).join("");
  }

  document.getElementById("btn-view-users-list")?.addEventListener("click", () => {
    document.getElementById("users-list-panel")?.classList.remove("hidden");
    document.getElementById("users-audit-panel")?.classList.add("hidden");
    loadUsers();
  });
  document.getElementById("btn-view-users-audit")?.addEventListener("click", () => {
    document.getElementById("users-list-panel")?.classList.add("hidden");
    document.getElementById("users-audit-panel")?.classList.remove("hidden");
    loadGlobalAuditLogs();
  });
  document.getElementById("btn-refresh-audit-logs")?.addEventListener("click", loadGlobalAuditLogs);
  document.getElementById("audit-filter-action")?.addEventListener("change", loadGlobalAuditLogs);
  document.getElementById("audit-search")?.addEventListener("input", () => {
    clearTimeout(userSearchTimeout);
    userSearchTimeout = setTimeout(loadGlobalAuditLogs, 300);
  });

  // Event Listeners de Filtros e Paginação de Usuários
  let userSearchTimeout = null;
  document.getElementById("users-search")?.addEventListener("input", () => {
    clearTimeout(userSearchTimeout);
    userSearchTimeout = setTimeout(() => { usersCurrentPage = 1; loadUsers(); }, 300);
  });
  document.getElementById("users-filter-role")?.addEventListener("change", () => { usersCurrentPage = 1; loadUsers(); });
  document.getElementById("users-filter-status")?.addEventListener("change", () => { usersCurrentPage = 1; loadUsers(); });
  document.getElementById("users-sort-by")?.addEventListener("change", () => { usersCurrentPage = 1; loadUsers(); });
  document.getElementById("btn-refresh-users")?.addEventListener("click", () => loadUsers());
  document.getElementById("btn-users-prev")?.addEventListener("click", () => { if (usersCurrentPage > 1) { usersCurrentPage--; loadUsers(); } });
  document.getElementById("btn-users-next")?.addEventListener("click", () => { if (usersCurrentPage < usersTotalPages) { usersCurrentPage++; loadUsers(); } });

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
