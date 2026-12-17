// Gerenciador Global de BGM e SFX de MMORPG (com fallback de autoplay e respeito a mute/volume)

const BGM_TRACKS = {
  intro: "/assets/audio/bgm/witcherMarch.ogg",
  pomarbranco: "/assets/audio/bgm/vilarejoprincipal.ogg",
  battle: "/assets/audio/bgm/battle.ogg"
};

const SFX_PATHS = {
  forge: "/assets/audio/bgm/forja.wav",
  step: "/assets/audio/bgm/12_Player_Movement_SFX/03_Step_grass_03.wav",
  dash: "/assets/audio/bgm/12_Player_Movement_SFX/88_Teleport_02.wav",
  evade: "/assets/audio/bgm/10_Battle_SFX/35_Miss_Evade_02.wav",
  attack_sword: "/assets/audio/bgm/10_Battle_SFX/22_Slash_04.wav",
  attack_fire: "/assets/audio/bgm/8_Atk_Magic_SFX/04_Fire_explosion_04_medium.wav",
  attack_ice: "/assets/audio/bgm/8_Atk_Magic_SFX/13_Ice_explosion_01.wav",
  attack_thunder: "/assets/audio/bgm/8_Atk_Magic_SFX/18_Thunder_02.wav",
  attack_poison: "/assets/audio/bgm/8_Atk_Magic_SFX/46_Poison_01.wav",
  attack_magic: "/assets/audio/bgm/8_Atk_Magic_SFX/45_Charge_05.wav",
  buff: "/assets/audio/bgm/8_Buffs_Heals_SFX/16_Atk_buff_04.wav",
  shield: "/assets/audio/bgm/8_Buffs_Heals_SFX/17_Def_buff_01.wav",
  heal: "/assets/audio/bgm/8_Buffs_Heals_SFX/02_Heal_02.wav",
  level_up: "/assets/audio/bgm/8_Buffs_Heals_SFX/30_Revive_03.wav",
  hit: "/assets/audio/bgm/10_Battle_SFX/15_Impact_flesh_02.wav",
  crit: "/assets/audio/bgm/10_Battle_SFX/03_Claw_03.wav",
  damage_taken: "/assets/audio/bgm/10_Battle_SFX/77_flesh_02.wav",
  death: "/assets/audio/bgm/10_Battle_SFX/69_Enemy_death_01.wav",
  ui_click: "/assets/audio/bgm/10_UI_Menu_SFX/001_Hover_01.wav",
  ui_confirm: "/assets/audio/bgm/10_UI_Menu_SFX/013_Confirm_03.wav",
  ui_open: "/assets/audio/bgm/10_UI_Menu_SFX/098_Unpause_04.wav",
  ui_close: "/assets/audio/bgm/10_UI_Menu_SFX/092_Pause_04.wav",
  ui_buy_sell: "/assets/audio/bgm/10_UI_Menu_SFX/079_Buy_sell_01.wav",
  ui_equip: "/assets/audio/bgm/10_UI_Menu_SFX/070_Equip_10.wav",
  ui_use_item: "/assets/audio/bgm/10_UI_Menu_SFX/051_use_item_01.wav",
  ui_denied: "/assets/audio/bgm/10_UI_Menu_SFX/033_Denied_03.wav"
};

class WitcherAudioManager {
  constructor() {
    this.currentBgmAudio = null;
    this.currentBgmUrl = null;
    this.lastSfxAt = new Map();
    this.sfxCache = new Map();
    this._gestureBound = false;
  }

  isMuted() {
    return localStorage.getItem("witcher_bgm_muted") === "true";
  }

  getBgmVolume() {
    const v = parseFloat(localStorage.getItem("witcher_bgm_volume") ?? "0.42");
    return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0.42;
  }

  getSfxVolume() {
    const v = parseFloat(localStorage.getItem("witcher_sfx_volume") ?? "0.55");
    return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0.55;
  }

  setVolume(v) {
    const vol = Math.max(0, Math.min(1, parseFloat(v) || 0.42));
    localStorage.setItem("witcher_bgm_volume", String(vol));
    if (this.currentBgmAudio) this.currentBgmAudio.volume = vol;
  }

  toggleMute() {
    const nextMuted = !this.isMuted();
    localStorage.setItem("witcher_bgm_muted", nextMuted ? "true" : "false");
    if (this.currentBgmAudio) this.currentBgmAudio.muted = nextMuted;
    return nextMuted;
  }

  stopBgm() {
    if (this.currentBgmAudio) {
      try {
        this.currentBgmAudio.pause();
        this.currentBgmAudio.currentTime = 0;
      } catch {}
      this.currentBgmAudio = null;
    }
    this.currentBgmUrl = null;
  }

  playBgmUrl(url) {
    if (!url) return;
    const resolved = url.startsWith("http") || url.startsWith("/") ? url : `/assets/audio/bgm/${url}`;
    if (this.currentBgmUrl === resolved && this.currentBgmAudio) {
      if (this.currentBgmAudio.paused) {
        this.currentBgmAudio.play().catch(() => {});
      }
      return;
    }
    this.stopBgm();
    this.currentBgmUrl = resolved;
    try {
      const audio = new Audio(resolved);
      audio.loop = true;
      audio.volume = this.getBgmVolume();
      audio.muted = this.isMuted();
      this.currentBgmAudio = audio;
      const p = audio.play();
      if (p && typeof p.catch === "function") {
        p.catch(() => {
          if (!this._gestureBound) {
            this._gestureBound = true;
            const resume = () => {
              this._gestureBound = false;
              if (this.currentBgmAudio && this.currentBgmAudio.paused) {
                this.currentBgmAudio.play().catch(() => {});
              }
              window.removeEventListener("pointerdown", resume);
              window.removeEventListener("keydown", resume);
            };
            window.addEventListener("pointerdown", resume, { once: true });
            window.addEventListener("keydown", resume, { once: true });
          }
        });
      }
    } catch {}
  }

  playIntroBgm() {
    this.playBgmUrl(BGM_TRACKS.intro);
  }

  playMapBgm(mapId) {
    const norm = String(mapId || "").toLowerCase().trim();
    const track = norm === "pomarbranco" ? BGM_TRACKS.pomarbranco : BGM_TRACKS.battle;
    this.playBgmUrl(track);
  }

  playSfx(key, throttleMs = 65) {
    if (this.isMuted()) return;
    const src = SFX_PATHS[key];
    if (!src) return;
    const now = Date.now();
    const last = this.lastSfxAt.get(key) || 0;
    if (now - last < throttleMs) return;
    this.lastSfxAt.set(key, now);
    try {
      let base = this.sfxCache.get(src);
      if (!base) {
        base = new Audio(src);
        base.preload = "auto";
        this.sfxCache.set(src, base);
      }
      base.volume = this.getSfxVolume();
      base.muted = this.isMuted();
      try { base.currentTime = 0; } catch {}
      base.play().catch(() => {});
    } catch {}
  }
}

export const witcherAudio = new WitcherAudioManager();
window.WitcherAudio = witcherAudio;
window.witcherBgm = {
  get audio() { return witcherAudio.currentBgmAudio; },
  toggleMute: () => witcherAudio.toggleMute(),
  setVolume: (v) => witcherAudio.setVolume(v),
  isMuted: () => witcherAudio.isMuted()
};

if (typeof document !== "undefined") {
  document.addEventListener("click", (e) => {
    const btn = e.target?.closest?.("button, .menu-btn, .tw3-tab-btn");
    if (btn && !btn.disabled) {
      witcherAudio.playSfx("ui_click", 120);
    }
  }, true);
}
