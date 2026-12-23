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

const AUDIO_SETTINGS_KEY = "witcher_audio_settings";
const DEFAULT_AUDIO_SETTINGS = {
  master: 80,
  bgm: 70,
  sfx: 90,
  ambient: 60,
  muted: false,
  mutedChannels: {
    bgm: false,
    sfx: false,
    ambient: false
  }
};

function clampPct(val, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(100, Math.round(n)));
}

class WitcherAudioManager {
  constructor() {
    this.currentBgmAudio = null;
    this.currentBgmUrl = null;
    this.lastSfxAt = new Map();
    this.sfxCache = new Map();
    this._gestureBound = false;
    this._settings = this._loadSettings();
  }

  _loadSettings() {
    try {
      const raw = localStorage.getItem(AUDIO_SETTINGS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return this._sanitizeSettings(parsed);
      }
      // Migração única a partir das chaves legadas
      const legacyMuted = localStorage.getItem("witcher_bgm_muted") === "true";
      const legacyBgm = localStorage.getItem("witcher_bgm_volume");
      const legacySfx = localStorage.getItem("witcher_sfx_volume");
      const migrated = this._sanitizeSettings({
        master: DEFAULT_AUDIO_SETTINGS.master,
        bgm: legacyBgm != null ? Math.round(parseFloat(legacyBgm) * 100) : DEFAULT_AUDIO_SETTINGS.bgm,
        sfx: legacySfx != null ? Math.round(parseFloat(legacySfx) * 100) : DEFAULT_AUDIO_SETTINGS.sfx,
        ambient: DEFAULT_AUDIO_SETTINGS.ambient,
        muted: legacyMuted,
        mutedChannels: { bgm: false, sfx: false, ambient: false }
      });
      localStorage.setItem(AUDIO_SETTINGS_KEY, JSON.stringify(migrated));
      return migrated;
    } catch {
      return this._sanitizeSettings(DEFAULT_AUDIO_SETTINGS);
    }
  }

  _sanitizeSettings(input) {
    const src = input && typeof input === "object" ? input : {};
    const ch = src.mutedChannels && typeof src.mutedChannels === "object" ? src.mutedChannels : {};
    const normPct = (v, fb) => {
      const n = Number(v);
      if (Number.isFinite(n) && n > 0 && n < 1) return clampPct(n * 100, fb);
      return clampPct(v, fb);
    };
    return {
      master: normPct(src.master, DEFAULT_AUDIO_SETTINGS.master),
      bgm: normPct(src.bgm, DEFAULT_AUDIO_SETTINGS.bgm),
      sfx: normPct(src.sfx, DEFAULT_AUDIO_SETTINGS.sfx),
      ambient: normPct(src.ambient, DEFAULT_AUDIO_SETTINGS.ambient),
      muted: Boolean(src.muted),
      mutedChannels: {
        bgm: Boolean(ch.bgm),
        sfx: Boolean(ch.sfx),
        ambient: Boolean(ch.ambient)
      }
    };
  }

  getSettings() {
    return {
      ...this._settings,
      mutedChannels: { ...this._settings.mutedChannels }
    };
  }

  saveSettings(partial) {
    const cur = this.getSettings();
    const merged = {
      ...cur,
      ...(partial || {}),
      mutedChannels: {
        ...cur.mutedChannels,
        ...((partial && partial.mutedChannels) || {})
      }
    };
    this._settings = this._sanitizeSettings(merged);
    try {
      localStorage.setItem(AUDIO_SETTINGS_KEY, JSON.stringify(this._settings));
      localStorage.setItem("witcher_bgm_muted", this._settings.muted || this._settings.mutedChannels.bgm ? "true" : "false");
      localStorage.setItem("witcher_bgm_volume", String(this.getBgmVolume()));
      localStorage.setItem("witcher_sfx_volume", String(this.getSfxVolume()));
    } catch {}
    this.applySettings();
    return this.getSettings();
  }

  isMuted() {
    return Boolean(this._settings.muted);
  }

  isChannelMuted(channel) {
    return Boolean(this._settings.muted || this._settings.mutedChannels?.[channel]);
  }

  getEffectiveVolume(channel) {
    if (this.isChannelMuted(channel)) return 0;
    const master = clampPct(this._settings.master, 80) / 100;
    const chVal = clampPct(this._settings[channel], 70) / 100;
    return Math.max(0, Math.min(1, master * chVal));
  }

  getBgmVolume() {
    return this.getEffectiveVolume("bgm");
  }

  getSfxVolume() {
    return this.getEffectiveVolume("sfx");
  }

  getAmbientVolume() {
    return this.getEffectiveVolume("ambient");
  }

  applySettings() {
    const bgmVol = this.getBgmVolume();
    const bgmMuted = this.isChannelMuted("bgm") || bgmVol <= 0;
    if (this.currentBgmAudio) {
      this.currentBgmAudio.volume = bgmVol;
      this.currentBgmAudio.muted = bgmMuted;
      if (bgmMuted) {
        try { this.currentBgmAudio.pause(); } catch {}
      } else if (this.currentBgmAudio.paused && this.currentBgmUrl) {
        this.currentBgmAudio.play().catch(() => {});
      }
    }

    const sfxVol = this.getSfxVolume();
    const sfxMuted = this.isChannelMuted("sfx") || sfxVol <= 0;
    for (const audio of this.sfxCache.values()) {
      try {
        audio.volume = sfxVol;
        audio.muted = sfxMuted;
        if (sfxMuted) audio.pause();
      } catch {}
    }

    if (typeof window !== "undefined") {
      try {
        const phaserSound = window.phaserGame?.sound;
        if (phaserSound) {
          const masterPct = clampPct(this._settings.master, 80);
          phaserSound.mute = this.isMuted() || masterPct === 0;
          phaserSound.volume = masterPct / 100;
        }
      } catch {}
      try {
        window.uiManager?.syncAmbientAudioVolume?.();
      } catch {}
      try {
        window.dispatchEvent(new CustomEvent("witcher_audio_settings_changed", { detail: this.getSettings() }));
      } catch {}
    }
  }

  setMasterVolume(pct) {
    return this.saveSettings({ master: clampPct(pct, this._settings.master) });
  }

  setChannelVolume(channel, pct) {
    if (!["bgm", "sfx", "ambient"].includes(channel)) return this.getSettings();
    return this.saveSettings({ [channel]: clampPct(pct, this._settings[channel]) });
  }

  setMuted(muted) {
    return this.saveSettings({ muted: Boolean(muted) });
  }

  setChannelMuted(channel, muted) {
    if (!["bgm", "sfx", "ambient"].includes(channel)) return this.getSettings();
    return this.saveSettings({ mutedChannels: { [channel]: Boolean(muted) } });
  }

  setVolume(v) {
    const pct = Math.max(0, Math.min(100, Math.round((parseFloat(v) || 0) * 100)));
    this.setChannelVolume("bgm", pct);
  }

  toggleMute() {
    const next = !this.isMuted();
    this.setMuted(next);
    return next;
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
    const bgmVol = this.getBgmVolume();
    const bgmMuted = this.isChannelMuted("bgm") || bgmVol <= 0;
    if (this.currentBgmUrl === resolved && this.currentBgmAudio) {
      this.currentBgmAudio.volume = bgmVol;
      this.currentBgmAudio.muted = bgmMuted;
      if (bgmMuted) {
        try { this.currentBgmAudio.pause(); } catch {}
      } else if (this.currentBgmAudio.paused) {
        this.currentBgmAudio.play().catch(() => {});
      }
      return;
    }
    this.stopBgm();
    this.currentBgmUrl = resolved;
    try {
      const audio = new Audio(resolved);
      audio.loop = true;
      audio.volume = bgmVol;
      audio.muted = bgmMuted;
      this.currentBgmAudio = audio;
      if (bgmMuted) return;
      const p = audio.play();
      if (p && typeof p.catch === "function") {
        p.catch(() => {
          if (!this._gestureBound) {
            this._gestureBound = true;
            const resume = () => {
              this._gestureBound = false;
              const stillMuted = this.isChannelMuted("bgm") || this.getBgmVolume() <= 0;
              if (!stillMuted && this.currentBgmAudio && this.currentBgmAudio.paused) {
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
    if (this.isChannelMuted("sfx")) return;
    const vol = this.getSfxVolume();
    if (vol <= 0) return;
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
      base.volume = vol;
      base.muted = this.isChannelMuted("sfx");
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
