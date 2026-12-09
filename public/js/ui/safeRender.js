/**
 * public/js/ui/safeRender.js
 * Funções reais de escape e renderização segura usadas pela UI e testadas diretamente em jsdom.
 */
export function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function renderChatMessageHtml(data) {
  let prefix = `[${data?.heroTitle || "Geral"}] ${data?.sender || "Anônimo"}:`;
  if (data?.channel === "whisper") {
    prefix = `[Sussurro de ${data?.sender || "Anônimo"}]:`;
  } else if (data?.channel === "party") {
    prefix = `[Grupo] ${data?.sender || "Anônimo"}:`;
  }
  return `<span style="color: #c5a059; font-weight: bold;">${escapeHtml(prefix)}</span> ${escapeHtml(data?.text || "")}`;
}

export function renderPartyMemberRowHtml(m) {
  const spKey = encodeURIComponent(m?.sprite || m?.heroId || "geralt");
  const portraitSrc = `/assets/portraits/${spKey}_bust.png`;
  const fallbackSrc = `/sprites_padronizados/${spKey}.png`;
  return `
    <img src="${portraitSrc}" data-fallback="${fallbackSrc}" onerror="this.src='${fallbackSrc}'" alt="${escapeHtml(m?.hero || m?.name || "Herói")}" style="width:28px;height:28px;border-radius:50%;object-fit:cover;border:1px solid #c89b3c;flex-shrink:0;">
    <span class="p-role-badge">${m?.isLeader ? "👑 Líder" : "Aliado"}</span>
    <span class="p-name">${escapeHtml(m?.name)} <small style="color:#c89b3c;">(${escapeHtml(m?.hero || "")})</small> Nv.${Number(m?.level) || 1}</span>
    <span class="p-status ok">HP: ${Number(m?.hp) || 0}/${Number(m?.maxHp) || 0}</span>
  `;
}

export function renderSecurityLogRowHtml(l) {
  return `
    <tr>
      <td style="font-size:0.75rem; color:#a0aec0;">${l?.created_at ? escapeHtml(new Date(l.created_at).toLocaleString("pt-BR")) : "Agora"}</td>
      <td><span style="color:#fc8181; font-weight:bold; padding:2px 6px; background:#4a1d1d; border-radius:3px;">${escapeHtml(l?.event_type || l?.type || "ALERTA")}</span></td>
      <td><b>${escapeHtml(l?.player_name || l?.user_id || "Desconhecido")}</b></td>
      <td style="font-family:monospace; font-size:0.75rem; color:#ecc94b;">${escapeHtml(l?.ip_address || l?.ip || "127.0.0.1")}</td>
      <td style="font-size:0.78rem; color:#cbd5e0;">${escapeHtml(l?.details || l?.reason || "Tentativa de violação ou teleporte")}</td>
    </tr>
  `;
}

export function renderAdminUserIdentityHtml(u) {
  return `
    <div style="font-weight:bold; color:#ecc94b; font-size:0.9rem;">${escapeHtml(u?.username)}</div>
    <div style="font-size:0.75rem; color:#a0aec0;">${escapeHtml(u?.email)}</div>
  `;
}
