with open('public/css/style.css', 'r', encoding='utf-8') as f:
    css = f.read()

# Remove the older mobile block in the middle to avoid any confusion or conflict
old_block_start = '/* MODO MOBILE RESPONSIVO (Layout limpo, chat recolhível, topo sem sobreposição e roda compacta) */'
old_block_end = '/* 1. INVENTÁRIO COM PAPERDOLL E ABAS DE FILTRO */'

idx_start = css.find(old_block_start)
idx_end = css.find(old_block_end)

if idx_start != -1 and idx_end != -1:
    css = css[:idx_start] + css[idx_end:]
    print("Old middle mobile block removed.")

final_mobile_css = """

/* ==========================================================================
   REGRAS FINAIS DE RESPONSIVIDADE MOBILE (SOBREPOSIÇÃO TOTAL COM CASCADE PRECEDENCE)
   ========================================================================== */
.mobile-chat-fab-btn {
  display: none;
}

@media (max-width: 920px), (max-height: 500px), (pointer: coarse) {
  /* 1. HUD Principal no Canto Superior Esquerdo */
  .player-hud-frame,
  .player-hud-frame.fantasy-pixel-hud {
    top: 4px !important;
    left: 4px !important;
    max-width: 56vw !important;
    transform: scale(0.68) !important;
    transform-origin: top left !important;
    z-index: 55 !important;
  }

  /* 2. Minimapa Circular Perfeito (86x86px) no Canto Superior Direito */
  .minimap-container,
  .minimap-container.tw1-minimap-container {
    top: 4px !important;
    right: 4px !important;
    width: 86px !important;
    height: auto !important;
    display: flex !important;
    flex-direction: column !important;
    align-items: flex-end !important;
    transform: none !important;
    z-index: 55 !important;
  }
  .minimap-circular-radar,
  .minimap-circular-radar.tw1-minimap-radar {
    width: 86px !important;
    height: 86px !important;
    min-width: 86px !important;
    min-height: 86px !important;
    max-width: 86px !important;
    max-height: 86px !important;
    flex-shrink: 0 !important;
    aspect-ratio: 1 / 1 !important;
    border-radius: 50% !important;
    overflow: hidden !important;
    position: relative !important;
  }
  .minimap-astrolabe-disc {
    width: 86px !important;
    height: 86px !important;
  }
  .minimap-astrolabe-svg {
    width: 86px !important;
    height: 86px !important;
    top: 0 !important;
    left: 0 !important;
  }
  .minimap-radar-ring {
    width: 72px !important;
    height: 72px !important;
    top: 7px !important;
    left: 7px !important;
  }
  #minimap-canvas {
    width: 72px !important;
    height: 72px !important;
  }
  .minimap-compass-rose {
    top: 2px !important;
    font-size: 7.5px !important;
  }
  .minimap-weather-orb {
    display: none !important;
  }
  .minimap-banner-ribbon {
    display: none !important;
  }
  #minimap-coords,
  #hud-zoom-controls {
    display: none !important;
  }

  /* Rastreador de Missão Compacto (Máx 2 linhas) */
  .tw3-floating-quest-tracker {
    max-width: 125px !important;
    padding: 2px !important;
    margin-top: 3px !important;
    text-align: right !important;
    pointer-events: none !important;
  }
  .tw3-quest-title {
    font-size: 7.5px !important;
    max-width: 120px !important;
    white-space: nowrap !important;
    overflow: hidden !important;
    text-overflow: ellipsis !important;
  }
  .tw3-quest-main-objective {
    font-size: 6.8px !important;
    max-width: 120px !important;
    white-space: nowrap !important;
    overflow: hidden !important;
    text-overflow: ellipsis !important;
  }
  .tw3-quest-sub-objectives {
    display: none !important;
  }

  /* 3. Chat Recolhível com Botão Flutuante */
  .mobile-chat-fab-btn {
    display: flex !important;
    position: fixed !important;
    left: 18px !important;
    bottom: 118px !important;
    width: 36px !important;
    height: 36px !important;
    border-radius: 50% !important;
    background: radial-gradient(circle, #2d2215 0%, #120e0a 100%) !important;
    border: 1.5px solid #c89b3c !important;
    box-shadow: 0 4px 10px rgba(0, 0, 0, 0.85) !important;
    z-index: 75 !important;
    align-items: center !important;
    justify-content: center !important;
    font-size: 17px !important;
    cursor: pointer !important;
    color: #ffd700 !important;
  }
  #chat-widget {
    display: none !important;
  }
  #chat-widget.mobile-chat-open {
    display: flex !important;
    position: fixed !important;
    left: 10px !important;
    bottom: 70px !important;
    width: 260px !important;
    height: 150px !important;
    z-index: 95 !important;
  }

  /* 4. Roda de Habilidades e Centro da Roda */
  .tw3-hotbar-arc-container {
    display: flex !important;
    left: auto !important;
    right: 14px !important;
    bottom: 14px !important;
    transform: none !important;
    gap: 0 !important;
    z-index: 85 !important;
  }
  #mobile-skills-pad {
    display: none !important;
  }
  .tw3-consumables-strip,
  .tw3-utility-strip {
    display: none !important;
  }
  .tw3-skills-wheel-center {
    width: 154px !important;
    height: 154px !important;
  }
  .skill-slot.tw3-wheel-slot {
    width: 27px !important;
    height: 27px !important;
  }
  .skill-slot.tw3-wheel-slot .skill-key-badge {
    font-size: 7px !important;
    padding: 0 2px !important;
  }
  .skill-slot.tw3-wheel-slot .skill-icon-img img {
    width: 20px !important;
    height: 20px !important;
  }
  .tw3-wheel-center-hub {
    width: 38px !important;
    height: 38px !important;
  }
  .tw3-active-skill-label {
    display: none !important;
  }
  .tw3-stance-pill {
    padding: 0 !important;
    background: none !important;
    border: none !important;
    box-shadow: none !important;
    display: flex !important;
    align-items: center !important;
    justify-content: center !important;
  }
  .tw3-wheel-center-hub .stance-group.hidden,
  .tw3-wheel-center-hub #group-combat-stances.hidden,
  .tw3-wheel-center-hub #group-witcher-swords.hidden {
    display: none !important;
  }
  .tw3-wheel-center-hub .stance-group:not(.hidden) {
    display: flex !important;
    align-items: center !important;
    justify-content: center !important;
    width: 38px !important;
    height: 38px !important;
  }

  /* OCULTA TOTALMENTE OS BOTÕES DE ESPADA INATIVOS NO MOBILE */
  .tw3-wheel-center-hub .sword-toggle-btn,
  .tw3-stance-pill .sword-toggle-btn,
  .stance-group .sword-toggle-btn {
    display: none !important;
  }

  /* EXIBE EXCLUSIVAMENTE O BOTÃO ATIVO (⚔️ AÇO ou 🗡️ PRATA) COMO BOTÃO CIRCULAR CENTRAL */
  .tw3-wheel-center-hub .sword-toggle-btn.active,
  .tw3-stance-pill .sword-toggle-btn.active,
  .stance-group:not(.hidden) .sword-toggle-btn.active {
    display: flex !important;
    flex-direction: column !important;
    align-items: center !important;
    justify-content: center !important;
    width: 34px !important;
    height: 34px !important;
    border-radius: 50% !important;
    padding: 0 !important;
    border: 1.5px solid #ffd700 !important;
    background: radial-gradient(circle, #382512 0%, #161008 100%) !important;
    box-shadow: 0 0 6px rgba(255, 215, 0, 0.4) !important;
    cursor: pointer !important;
  }
  .tw3-wheel-center-hub .sword-toggle-btn.active .sword-icon {
    font-size: 11px !important;
    line-height: 1 !important;
  }
  .tw3-wheel-center-hub .sword-toggle-btn.active .sword-name {
    font-size: 6.5px !important;
    line-height: 1 !important;
    font-weight: 800 !important;
    color: #ffd700 !important;
  }
}

@media (orientation: landscape) and (max-height: 500px) {
  .player-hud-frame,
  .player-hud-frame.fantasy-pixel-hud {
    transform: scale(0.60) !important;
  }
  .minimap-container,
  .minimap-container.tw1-minimap-container {
    transform: scale(0.85) !important;
    transform-origin: top right !important;
  }
  #chat-widget.mobile-chat-open {
    width: 240px !important;
    height: 125px !important;
    bottom: 55px !important;
    left: 8px !important;
  }
  .tw3-hotbar-arc-container {
    right: 8px !important;
    bottom: 8px !important;
    transform: scale(0.90) !important;
    transform-origin: bottom right !important;
  }
}
"""

css += final_mobile_css

with open('public/css/style.css', 'w', encoding='utf-8') as f:
    f.write(css)

print("CSS updated successfully at the end of style.css!")
