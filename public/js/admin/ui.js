/**
 * Shared Admin UI utilities: escapeHtml, showToast, custom modals, context menu, shortcuts modal, auth headers.
 */

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function showToast(msg, type = "info") {
  let container = document.getElementById("admin-toast-container");
  if (!container) {
    container = document.createElement("div");
    container.id = "admin-toast-container";
    container.style.cssText = "position: fixed; top: 16px; right: 16px; z-index: 9999999; display: flex; flex-direction: column; gap: 8px; pointer-events: none; max-width: 380px; width: calc(100% - 32px);";
    document.body.appendChild(container);
  }
  const toast = document.createElement("div");
  const bg = type === "success" ? "#1b4d3e" : (type === "error" ? "#4a2020" : (type === "warning" ? "#4a3c10" : "#2b3b55"));
  const border = type === "success" ? "#48bb78" : (type === "error" ? "#e53e3e" : (type === "warning" ? "#ecc94b" : "#63b3ed"));
  const color = type === "success" ? "#a7f3d0" : (type === "error" ? "#fed7d7" : (type === "warning" ? "#fefcbf" : "#bee3f8"));
  toast.style.cssText = `background: ${bg}; border: 1px solid ${border}; color: ${color}; padding: 10px 14px; border-radius: 6px; font-size: 12px; font-weight: 600; box-shadow: 0 4px 15px rgba(0,0,0,0.6); pointer-events: auto; transition: opacity 0.3s ease; backdrop-filter: blur(4px); line-height: 1.4;`;
  toast.innerText = msg;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = "0";
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}
window.showToast = showToast;

// Sistema de Modais Customizados The Witcher MMO Studio (Zero Popups Nativos)
let adminCustomModalEl = null;
function showAdminCustomModal({ title = "MMO Studio Admin", message = "", isConfirm = false, isPrompt = false, defaultValue = "" }) {
  if (!adminCustomModalEl) {
    adminCustomModalEl = document.createElement("div");
    adminCustomModalEl.id = "admin-custom-modal";
    adminCustomModalEl.style.cssText = "position: fixed; inset: 0; z-index: 9999999; background: rgba(0,0,0,0.8); backdrop-filter: blur(4px); display: none; align-items: center; justify-content: center;";
    adminCustomModalEl.innerHTML = `
      <div style="background: #14171f; border: 1px solid #3b82f6; box-shadow: 0 10px 30px rgba(0,0,0,0.8), 0 0 15px rgba(59,130,246,0.3); border-radius: 8px; width: 90%; max-width: 460px; padding: 20px; color: #e2e8f0; font-family: system-ui, sans-serif;">
        <div style="display: flex; align-items: center; gap: 8px; border-bottom: 1px solid #2d3748; padding-bottom: 10px; margin-bottom: 12px;">
          <span style="font-size: 18px;">⚙️</span>
          <h4 id="admin-custom-modal-title" style="margin: 0; font-size: 15px; color: #60a5fa; font-weight: bold;">MMO Studio Admin</h4>
        </div>
        <div id="admin-custom-modal-body" style="font-size: 13px; line-height: 1.5; color: #cbd5e1; margin-bottom: 14px; white-space: pre-wrap;"></div>
        <div id="admin-custom-modal-input-container" style="margin-bottom: 14px; display: none;">
          <input type="text" id="admin-custom-modal-input" style="width: 100%; box-sizing: border-box; background: #0f172a; border: 1px solid #3b82f6; color: #fff; padding: 8px 10px; border-radius: 4px; font-size: 13px; outline: none;" />
        </div>
        <div style="display: flex; justify-content: flex-end; gap: 10px;">
          <button id="admin-custom-modal-cancel" style="background: #334155; border: 1px solid #475569; color: #e2e8f0; padding: 6px 14px; border-radius: 4px; cursor: pointer; font-size: 12px; font-weight: 500;">Cancelar</button>
          <button id="admin-custom-modal-confirm" style="background: #2563eb; border: 1px solid #3b82f6; color: #fff; padding: 6px 18px; border-radius: 4px; cursor: pointer; font-size: 12px; font-weight: 600;">Confirmar</button>
        </div>
      </div>
    `;
    document.body.appendChild(adminCustomModalEl);
  }

  return new Promise((resolve) => {
    const titleEl = document.getElementById("admin-custom-modal-title");
    const bodyEl = document.getElementById("admin-custom-modal-body");
    const inputContainer = document.getElementById("admin-custom-modal-input-container");
    const inputEl = document.getElementById("admin-custom-modal-input");
    const btnCancel = document.getElementById("admin-custom-modal-cancel");
    const btnConfirm = document.getElementById("admin-custom-modal-confirm");

    if (titleEl) titleEl.innerText = title;
    if (bodyEl) bodyEl.innerText = message;

    if (isPrompt) {
      inputContainer.style.display = "block";
      inputEl.value = defaultValue || "";
      setTimeout(() => inputEl.focus(), 50);
    } else {
      inputContainer.style.display = "none";
    }

    if (isConfirm || isPrompt) {
      btnCancel.style.display = "block";
    } else {
      btnCancel.style.display = "none";
    }

    adminCustomModalEl.style.display = "flex";

    const cleanup = () => {
      adminCustomModalEl.style.display = "none";
      btnConfirm.onclick = null;
      btnCancel.onclick = null;
    };

    btnConfirm.onclick = () => {
      cleanup();
      if (isPrompt) resolve(inputEl.value);
      else if (isConfirm) resolve(true);
      else resolve();
    };

    btnCancel.onclick = () => {
      cleanup();
      if (isPrompt) resolve(null);
      else if (isConfirm) resolve(false);
      else resolve();
    };
  });
}

function customConfirm(msg, title = "Confirmação Studio RPG Maker") {
  return showAdminCustomModal({ title, message: msg, isConfirm: true });
}

function customPrompt(msg, defaultValue = "", title = "Entrada Studio RPG Maker") {
  return showAdminCustomModal({ title, message: msg, isPrompt: true, defaultValue });
}

function customAlert(msg, type = "info") {
  if (!type || type === "info") {
    type = /erro|falha|invalid|atenção/i.test(String(msg)) ? "error" : (/sucesso|✨|✅|salv/i.test(String(msg)) ? "success" : "info");
  }
  showToast(String(msg), type);
}

window.customConfirm = customConfirm;
window.customPrompt = customPrompt;
window.customAlert = customAlert;

window.alert = (msg) => customAlert(msg);
window.confirm = (msg) => {
  console.warn("[Admin] Intercepted native confirm:", msg);
  return false;
};
window.prompt = (msg, def) => {
  console.warn("[Admin] Intercepted native prompt:", msg);
  return def || null;
};

export function getHeaders() {
  const input = document.getElementById("admin-key-input");
  const keyVal = input ? input.value.trim() : "";
  const headers = { "Content-Type": "application/json" };
  if (keyVal) {
    headers["x-admin-key"] = keyVal;
  } else {
    try {
      const jwt = localStorage.getItem("witcher_token");
      if (jwt) headers["Authorization"] = `Bearer ${jwt}`;
    } catch {}
  }
  return headers;
}

  // Menu de Contexto Customizado Flutuante do Painel Admin (Botão Direito)
  function showAdminContextMenu(x, y, items) {
    document.getElementById("admin-custom-context-menu")?.remove();

    const menu = document.createElement("div");
    menu.id = "admin-custom-context-menu";
    menu.style.cssText = `
      position: fixed;
      top: ${y}px;
      left: ${x}px;
      background: linear-gradient(180deg, #1f1812 0%, #120e0a 100%);
      border: 1.5px solid #8c6e3b;
      border-radius: 5px;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.95), inset 0 1px 2px rgba(212, 175, 55, 0.3);
      z-index: 999999;
      min-width: 190px;
      padding: 5px 0;
      font-family: 'Cinzel', serif;
      font-size: 0.78rem;
      color: #e2d8c3;
    `;

    items.forEach(item => {
      if (item.separator) {
        const sep = document.createElement("div");
        sep.style.cssText = "height: 1px; background: #4a3828; margin: 4px 0;";
        menu.appendChild(sep);
        return;
      }
      const btn = document.createElement("div");
      btn.className = "admin-ctx-item";
      btn.style.cssText = `
        padding: 7px 14px;
        cursor: pointer;
        display: flex;
        align-items: center;
        gap: 9px;
        color: ${item.danger ? '#fc8181' : '#f7d88c'};
        transition: all 0.15s ease;
      `;
      btn.innerHTML = `<span>${item.icon || '▪'}</span> <span style="letter-spacing: 0.5px;">${item.label}</span>`;
      btn.onmouseenter = () => btn.style.background = item.danger ? 'rgba(229, 62, 62, 0.25)' : 'rgba(212, 175, 55, 0.22)';
      btn.onmouseleave = () => btn.style.background = 'transparent';
      btn.onclick = (e) => {
        e.stopPropagation();
        menu.remove();
        item.action();
      };
      menu.appendChild(btn);
    });

    document.body.appendChild(menu);
    const rect = menu.getBoundingClientRect();
    if (rect.right > window.innerWidth) menu.style.left = `${window.innerWidth - rect.width - 8}px`;
    if (rect.bottom > window.innerHeight) menu.style.top = `${window.innerHeight - rect.height - 8}px`;

    const closeHandler = () => {
      menu.remove();
      window.removeEventListener("click", closeHandler);
      window.removeEventListener("contextmenu", closeHandler);
    };
    setTimeout(() => {
      window.addEventListener("click", closeHandler);
      window.addEventListener("contextmenu", closeHandler);
    }, 15);
  }

  // Modal Interativo de Atalhos de Teclado
  function showAdminShortcutsModal() {
    let modal = document.getElementById("modal-admin-shortcuts");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "modal-admin-shortcuts";
      modal.className = "rpg-dialog-overlay";
      modal.style.cssText = "position: fixed; inset: 0; background: rgba(0,0,0,0.85); display: flex; align-items: center; justify-content: center; z-index: 10000;";
      modal.innerHTML = `
        <div class="medieval-panel" style="background: #18120d; border: 2px solid #8c6e3b; border-radius: 8px; width: 620px; max-width: 95vw; padding: 18px 24px; box-shadow: 0 10px 40px rgba(0,0,0,0.9); color: #d6cfc7; font-family: 'Cinzel', serif;">
          <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #4a3828; padding-bottom: 10px; margin-bottom: 14px;">
            <h3 style="color: #ecc94b; margin: 0; font-size: 1.1rem; display: flex; align-items: center; gap: 8px;">⌨️ Atalhos de Teclado & Controles do Editor</h3>
            <button type="button" class="modal-close-btn" style="background: transparent; border: none; color: #fc8181; font-size: 1.3rem; cursor: pointer;">✕</button>
          </div>
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; font-size: 0.8rem; font-family: sans-serif;">
            <div style="background: #120e0a; padding: 10px; border-radius: 4px; border: 1px solid #3d2d1e;">
              <h4 style="color: #f6e05e; margin: 0 0 6px 0; font-family: 'Cinzel', serif;">Navegação & Modos</h4>
              <p>• <b>F5:</b> Modo de Camadas de Tiles</p>
              <p>• <b>F6:</b> Modo de Eventos RPG Maker</p>
              <p>• <b>1 / 2 / 3:</b> Camadas Chão / Decor / Cobertura</p>
              <p>• <b>4:</b> Camada de Colisão 🚫</p>
            </div>
            <div style="background: #120e0a; padding: 10px; border-radius: 4px; border: 1px solid #3d2d1e;">
              <h4 style="color: #f6e05e; margin: 0 0 6px 0; font-family: 'Cinzel', serif;">Ferramentas de Pintura</h4>
              <p>• <b>B:</b> Pincel / Caneta (Pencil)</p>
              <p>• <b>R:</b> Retângulo (Stamp)</p>
              <p>• <b>F:</b> Balde de Tinta (Flood Fill)</p>
              <p>• <b>E:</b> Borracha (Eraser)</p>
            </div>
            <div style="background: #120e0a; padding: 10px; border-radius: 4px; border: 1px solid #3d2d1e;">
              <h4 style="color: #f6e05e; margin: 0 0 6px 0; font-family: 'Cinzel', serif;">Edição & Histórico</h4>
              <p>• <b>Ctrl + Z:</b> Desfazer última alteração</p>
              <p>• <b>Ctrl + Y:</b> Refazer alteração</p>
              <p>• <b>Espaço + Arrastar:</b> Mover Canvas (Pan)</p>
              <p>• <b>Scroll Mouse:</b> Zoom In / Zoom Out</p>
            </div>
            <div style="background: #120e0a; padding: 10px; border-radius: 4px; border: 1px solid #3d2d1e;">
              <h4 style="color: #f6e05e; margin: 0 0 6px 0; font-family: 'Cinzel', serif;">Cliques do Mouse</h4>
              <p>• <b>Clique Esquerdo:</b> Pintar / Selecionar</p>
              <p>• <b>Duplo Clique:</b> Editar Evento / Foco</p>
              <p>• <b>Botão Direito:</b> Menu de Contexto (Colisão, Spawn, Copiar, Evento)</p>
            </div>
          </div>
          <div style="margin-top: 14px; text-align: right;">
            <button type="button" class="btn-action" style="padding: 6px 16px;">Entendido</button>
          </div>
        </div>
      `;
      document.body.appendChild(modal);
      const close = () => modal.remove();
      modal.querySelector(".modal-close-btn").onclick = close;
      modal.querySelector(".btn-action").onclick = close;
      modal.onclick = (e) => { if (e.target === modal) close(); };
    }
  }

function asArray(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.items)) return data.items;
  if (Array.isArray(data?.rows)) return data.rows;
  return [];
}

async function apiFetch(url, options = {}) {
  const headers = options.headers || (typeof getHeaders === "function" ? getHeaders() : {});
  const res = await fetch(url, { credentials: "same-origin", ...options, headers });
  let payload = null;
  try {
    payload = await res.json();
  } catch {
    payload = null;
  }
  if (!res.ok) {
    const errMsg = payload?.error || payload?.message || `HTTP ${res.status}`;
    if (res.status === 401 || res.status === 403) {
      const keyEl = document.getElementById("admin-key-input");
      if (keyEl) keyEl.style.borderColor = "#e53e3e";
      if (!window._adminAuthToastShown) {
        window._adminAuthToastShown = true;
        showToast("Acesso negado (401/403): informe uma ADMIN_KEY válida no topo.", "error");
        setTimeout(() => { window._adminAuthToastShown = false; }, 4000);
      }
    }
    const err = new Error(errMsg);
    err.status = res.status;
    err.payload = payload;
    throw err;
  }
  return payload;
}

export {
  escapeHtml,
  showToast,
  customConfirm,
  customPrompt,
  customAlert,
  showAdminContextMenu,
  showAdminShortcutsModal,
  asArray,
  apiFetch
};
