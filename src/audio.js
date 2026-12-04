// 16-bit Retro Web Audio Synthesizer + Live 4-Voice Chiptune Choir Music Engine
// Synthesizes Sega Genesis / SNES arcade SFX + Palestrina's Sicut Cervus in 16-bit chiptune!

import { SICUT_CERVUS_SCORE } from './music/sicut-cervus.js';
import { GLORIA_VIII_SCORE } from './music/gloria-viii.js';
import { SALVE_REGINA_SCORE } from './music/salve-regina.js';
import { WIDOR_TOCCATA_SCORE } from './music/widor-toccata.js';
import { MARCELLI_AMEN_SCORE } from './music/marcelli-amen.js';
import { ChiptuneChoirPlayer } from './music-player.js';

export const MUSIC_TRACKS = [
  { id: 'sicut_cervus', label: 'SICUT CERVUS', score: SICUT_CERVUS_SCORE },
  { id: 'gloria_viii', label: 'GLORIA VIII', score: GLORIA_VIII_SCORE },
  { id: 'salve_regina', label: 'SALVE REGINA', score: SALVE_REGINA_SCORE },
];

export const BOOT_CHANTS = [
  {
    id: 'gloria',
    label: 'Gloria in excelsis Deo',
    baseUrl: './assets/audio/boot-gloria',
    url: './assets/audio/boot-gloria.ogg',
    spinFrames: 290,  // ~4.83s — crest locks cleanly on "Deo!"
    voiceFrame: 304,  // ~5.07s — "IN LUDO EST!" drops right as reverb settles
    totalFrames: 470, // ~7.83s — smooth fade into Title Screen
  },
  {
    id: 'magnificat',
    label: 'Magnificat',
    baseUrl: './assets/audio/boot-magnificat',
    url: './assets/audio/boot-magnificat.ogg',
    spinFrames: 228,  // ~3.80s — crest locks cleanly at end of Magnificat!
    voiceFrame: 242,  // ~4.03s — "IN LUDO EST!" drops right as reverb settles
    totalFrames: 408, // ~6.80s — smooth fade into Title Screen
  },
];

export function supportsOggVorbis() {
  if (typeof Audio === 'undefined') return true;
  try {
    return new Audio().canPlayType('audio/ogg; codecs="vorbis"') !== '';
  } catch {
    return false;
  }
}

export function getAudioFormatOrder(canPlayOgg = supportsOggVorbis()) {
  return canPlayOgg ? ['ogg', 'mp3'] : ['mp3', 'ogg'];
}

export function getAudioCandidates(baseUrl, canPlayOgg = supportsOggVorbis(), extras = []) {
  return [...getAudioFormatOrder(canPlayOgg).map((ext) => `${baseUrl}.${ext}`), ...extras];
}

function decodeAudioBuffer(ctx, arrayBuffer) {
  const copy = arrayBuffer.slice(0);
  return new Promise((resolve, reject) => {
    try {
      const result = ctx.decodeAudioData(copy, resolve, reject);
      if (result && typeof result.then === 'function') {
        result.then(resolve, reject);
      }
    } catch (err) {
      reject(err);
    }
  });
}

export function pickBootChant(excludeId = null) {
  const pool = excludeId ? BOOT_CHANTS.filter((c) => c.id !== excludeId) : BOOT_CHANTS;
  const list = pool.length > 0 ? pool : BOOT_CHANTS;
  return list[Math.floor(Math.random() * list.length)];
}

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.noiseBuffer = null;
    this.musicTrackIndex = 0;
    this.musicMode = 'bgm'; // 'bgm' | 'widor' | 'amen'
    this.playingPostlude = false;
    this.postludeFinished = false;
    this.amenFinished = false;
    this.music = new ChiptuneChoirPlayer(MUSIC_TRACKS[0].score, {
      onTrackEnded: () => {
        if (this.musicMode === 'widor') {
          this.postludeFinished = true;
          return null; // Do not restart Widor Toccata; trigger Amen post-credits stinger!
        }
        if (this.musicMode === 'amen') {
          this.amenFinished = true;
          return null; // One-shot Palestrina Amen post-credits; never loops!
        }
        this.musicTrackIndex = (this.musicTrackIndex + 1) % MUSIC_TRACKS.length;
        return this.getMusicTrack().score;
      },
    });
    this.bootVoiceBuffer = null;
    this.bootVoiceLoading = false;
    this.bootVoiceSource = null;
    this.brendanVoiceBuffer = null;
    this.brendanVoiceLoading = false;
    this.brendanVoiceSource = null;
    this.bootChantBuffers = new Map();
    this.bootChantsLoading = false;
    this.bootChantSource = null;
    this.pendingBootChantId = null;
    this.savedMusicEnabled = null;
  }

  ensureContext(ignoreMute = false) {
    if (this.muted && !ignoreMute) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx
        .resume()
        .then(() => {
          if (this.pendingBootChantId && this.ctx?.state === 'running') {
            const chantId = this.pendingBootChantId;
            if (this.bootChantBuffers.has(chantId)) {
              this.pendingBootChantId = null;
              this.playBootChant(chantId);
            }
          }
        })
        .catch(() => {});
    }
    return this.ctx;
  }

  createNoiseBuffer(ctx) {
    const length = ctx.sampleRate * 0.5;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  toggleMute() {
    this.muted = !this.muted;
    this.music.setMuted(this.muted);
    if (this.muted) this.stopBootVoice();
    return this.muted;
  }

  toggleMusic() {
    const enabled = this.music.toggleEnabled();
    if (enabled) this.ensureContext();
    return enabled;
  }

  getMusicTrack() {
    return MUSIC_TRACKS[this.musicTrackIndex] || MUSIC_TRACKS[0];
  }

  cycleMusicTrack() {
    this.musicMode = 'bgm';
    this.playingPostlude = false;
    this.postludeFinished = false;
    this.amenFinished = false;
    this.musicTrackIndex = (this.musicTrackIndex + 1) % MUSIC_TRACKS.length;
    const track = this.getMusicTrack();
    this.music.setScore(track.score);
    if (!this.music.enabled) this.music.toggleEnabled();
    this.ensureContext();
    return track;
  }

  consumePostludeFinished() {
    if (!this.postludeFinished) return false;
    this.postludeFinished = false;
    return true;
  }

  updateMusic(state, isFinalSeconds = false) {
    // Route special post-match scores cleanly:
    // - GAME_OVER: Widor Toccata cathedral organ postlude
    // - POST_CREDITS: Palestrina Missa Papae Marcelli Gloria "Amen" (6-voice chiptune choir — NEVER muted!)
    const targetMode = state === 'GAME_OVER' ? 'widor' : state === 'POST_CREDITS' ? 'amen' : 'bgm';
    if (targetMode !== this.musicMode) {
      const leavingAmen = this.musicMode === 'amen';
      this.musicMode = targetMode;
      this.playingPostlude = targetMode === 'widor';
      this.postludeFinished = false;
      this.amenFinished = false;
      if (targetMode === 'amen') {
        // Palestrina's Amen always plays at full glory even if gameplay audio/BGM was muted!
        this.savedMusicEnabled = this.music.enabled;
        this.music.enabled = true;
        this.music.setMuted(false);
        this.ensureContext(true);
        this.music.setScore(MARCELLI_AMEN_SCORE, true);
      } else {
        if (leavingAmen && this.savedMusicEnabled !== null) {
          this.music.enabled = this.savedMusicEnabled;
          this.savedMusicEnabled = null;
        }
        this.music.setMuted(this.muted);
        if (targetMode === 'widor') {
          this.music.setScore(WIDOR_TOCCATA_SCORE, true);
        } else {
          this.music.setScore(this.getMusicTrack().score);
        }
      }
    }

    const isAmen = state === 'POST_CREDITS';
    if (isAmen) {
      this.music.enabled = true;
      this.music.setMuted(false);
      this.ensureContext(true);
    } else if (this.muted || !this.music.enabled) {
      return;
    }
    if (state === 'BOOT') return;
    if (this.musicMode === 'widor' && this.postludeFinished) return;
    if (this.musicMode === 'amen' && this.amenFinished) return;
    if (!this.ctx || this.ctx.state !== 'running') return;

    if (state === 'POST_CREDITS') {
      this.music.setMood({ tempoRate: 1.0, volume: 0.86 });
    } else if (state === 'GAME_OVER') {
      this.music.setMood({ tempoRate: 1.0, volume: 0.78 });
    } else if (state === 'PAUSED') {
      this.music.setMood({ tempoRate: 0.92, volume: 0.26 });
    } else if (state === 'GOAL_CELEBRATION') {
      this.music.setMood({ tempoRate: 1.0, volume: 0.22 });
    } else if (
      state === 'TITLE' ||
      state === 'OPTIONS' ||
      state === 'TEAM_SELECT' ||
      state === 'PERIOD_END'
    ) {
      this.music.setMood({ tempoRate: 1.0, volume: 0.72 });
    } else if (isFinalSeconds) {
      // Classic 16-bit hurry-up tempo in the last 15 seconds before the recess bell!
      this.music.setMood({ tempoRate: 1.34, volume: 0.76 });
    } else {
      this.music.setMood({ tempoRate: 1.18, volume: 0.68 });
    }

    this.music.tick(this.ctx);
  }

  tone(freqStart, freqEnd, duration, type = 'square', volume = 0.14, delay = 0, ignoreMute = false) {
    const ctx = this.ensureContext(ignoreMute);
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  noise(duration, filterFreq = 1200, filterType = 'bandpass', volume = 0.14, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + duration + 0.01);
  }

  // Hollow rubber tennis ball bounce on asphalt
  playBounce(intensity = 1) {
    const v = Math.min(1, Math.max(0.2, intensity));
    this.tone(360 + v * 90, 175, 0.055, 'triangle', 0.14 * v);
  }

  // Sneaker kicking a tennis ball (*THWACK!*)
  playKick(power = 0.7) {
    const p = Math.min(1.2, Math.max(0.4, power));
    this.tone(240 * p, 68, 0.09, 'triangle', 0.22);
    this.tone(480 * p, 140, 0.05, 'square', 0.08);
    this.noise(0.05, 900, 'lowpass', 0.15 * p);
  }

  // Crisp controlled pass kick
  playPass() {
    this.tone(290, 120, 0.06, 'triangle', 0.16);
    this.noise(0.035, 1100, 'lowpass', 0.10);
  }

  // Subtle click/whoosh when entering slap-kick hard-shot wind-up
  playWindupTick() {
    this.tone(320, 480, 0.045, 'square', 0.07);
  }

  // Booming NHL '94 slap-kick hard shot / one-timer / drop-kick
  playPowerKick() {
    this.tone(340, 56, 0.16, 'sawtooth', 0.21);
    this.tone(680, 160, 0.09, 'square', 0.13);
    this.noise(0.09, 1500, 'bandpass', 0.20);
  }

  // Goalie overhand baseball throw across the schoolyard (*WHOOSH-ZIP!*)
  playThrow(isLong = false) {
    this.noise(isLong ? 0.14 : 0.09, isLong ? 1700 : 1200, 'bandpass', 0.17);
    this.tone(isLong ? 420 : 320, isLong ? 880 : 620, isLong ? 0.12 : 0.08, 'triangle', 0.14);
  }

  // Catching tennis ball in bare hands
  playCatch() {
    this.tone(280, 420, 0.055, 'triangle', 0.14);
    this.noise(0.035, 1600, 'bandpass', 0.10);
  }

  // Dropping the tennis ball back to your feet
  playDrop() {
    this.tone(420, 240, 0.05, 'triangle', 0.10);
  }

  // Goalie leather baseball glove *THUMP-POP!*
  playGloveSave() {
    this.tone(180, 75, 0.11, 'triangle', 0.26);
    this.noise(0.07, 700, 'lowpass', 0.22);
    this.tone(520, 660, 0.07, 'square', 0.08, 0.04);
  }

  // Goalie billowing jacket shield *FWIP!*
  playJacketBlock() {
    this.noise(0.11, 550, 'bandpass', 0.24);
    this.tone(150, 95, 0.08, 'sine', 0.16);
  }

  // Chain-link schoolyard fence rattle
  playFenceHit() {
    this.noise(0.12, 2400, 'highpass', 0.12);
    this.tone(620, 410, 0.08, 'square', 0.06);
  }

  // Backpack / cone goalpost thud
  playPostHit() {
    this.tone(290, 140, 0.10, 'square', 0.14);
    this.noise(0.06, 800, 'bandpass', 0.12);
  }

  // Quick poke-steal / sneaker scuff
  playSteal() {
    this.noise(0.05, 1800, 'highpass', 0.11);
    this.tone(210, 130, 0.05, 'triangle', 0.10);
  }

  // Heavy NHL '94 body-check crunch (along left wall boards OR anywhere in Snow!)
  playBodyCheck() {
    this.tone(135, 42, 0.16, 'triangle', 0.30);
    this.tone(92, 36, 0.14, 'sawtooth', 0.16);
    this.noise(0.11, 520, 'lowpass', 0.28);
  }

  // Hollow, springy left-wall flex & rattle radiating outward from the point of impact!
  playLeftWallFlex() {
    this.tone(118, 56, 0.22, 'triangle', 0.24);
    this.tone(64, 98, 0.18, 'sine', 0.18, 0.08);
    this.noise(0.24, 950, 'bandpass', 0.20, 0.02);
    this.noise(0.18, 1650, 'bandpass', 0.12, 0.12);
  }

  // Descending echo bounces as the tennis ball tumbles down the stairs into Basement 56!
  playBasement56() {
    const bounces = [
      [420, 260, 0.00, 0.16],
      [340, 210, 0.13, 0.13],
      [270, 165, 0.27, 0.10],
      [210, 130, 0.42, 0.08],
      [165, 100, 0.58, 0.06],
    ];
    for (const [f1, f2, delay, vol] of bounces) {
      this.tone(f1, f2, 0.07, 'triangle', vol, delay);
    }
  }

  // Classic recess school bell (rapid metallic clapper!)
  playRecessBell() {
    for (let i = 0; i < 10; i++) {
      const t = i * 0.045;
      this.tone(1180, 1140, 0.04, 'square', 0.09, t);
      this.tone(1790, 1740, 0.04, 'triangle', 0.08, t);
    }
  }

  // Classic 16-bit hockey organ + kid cheer on goal!
  playGoalHorn() {
    // Goal horn / recess cheer chord
    this.tone(130.8, 128, 0.45, 'sawtooth', 0.13, 0.0);
    this.tone(164.8, 162, 0.45, 'sawtooth', 0.11, 0.0);
    // 16-bit arena organ riff!
    const notes = [
      [523.25, 0.12, 0.12],
      [659.25, 0.24, 0.12],
      [783.99, 0.36, 0.12],
      [1046.5, 0.50, 0.28],
      [783.99, 0.80, 0.12],
      [1046.5, 0.94, 0.38],
    ];
    for (const [freq, delay, dur] of notes) {
      this.tone(freq, freq, dur, 'square', 0.10, delay);
      this.tone(freq * 0.5, freq * 0.5, dur, 'triangle', 0.08, delay);
    }
    this.noise(0.55, 1100, 'bandpass', 0.08, 0.05);
  }

  // Cheeky 16-bit high-pitched triumphant squeal when Avery steals a goal by kicking the wire cage!
  playSqueal() {
    this.tone(1120, 1880, 0.14, 'triangle', 0.14, 0.04);
    this.tone(1880, 2320, 0.16, 'square', 0.07, 0.16);
    this.tone(2240, 1740, 0.14, 'triangle', 0.12, 0.30);
    this.tone(1620, 2460, 0.18, 'triangle', 0.11, 0.44);
  }

  // Ominous 16-bit juggernaut power-up rumble + mastered Microsoft neural announcer "THE EYES OF BRENDAN!"
  playBrendanEyes() {
    if (this.muted) return;
    // Punchy sub-bass drop + rising 16-bit monster sting that cuts right through body-check SFX & BGM!
    this.tone(75, 48, 0.55, 'sine', 0.28, 0.0);
    this.tone(110, 165, 0.28, 'sawtooth', 0.20, 0.02);
    this.tone(165, 247, 0.30, 'square', 0.14, 0.14);
    this.tone(247, 330, 0.36, 'sawtooth', 0.18, 0.26);
    this.noise(0.30, 480, 'lowpass', 0.16, 0.02);

    const playBuffer = (buf) => {
      if (this.muted || !buf) return;
      const ctx = this.ensureContext();
      if (!ctx) return;
      if (this.brendanVoiceSource) {
        try {
          this.brendanVoiceSource.stop();
        } catch {
          // already stopped
        }
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(1.0, ctx.currentTime);
      src.connect(gain);
      gain.connect(ctx.destination);
      this.brendanVoiceSource = src;
      src.onended = () => {
        if (this.brendanVoiceSource === src) this.brendanVoiceSource = null;
      };
      src.start();
    };

    if (this.brendanVoiceBuffer) {
      playBuffer(this.brendanVoiceBuffer);
      return;
    }

    // If not preloaded yet, fetch & play immediately once decoded!
    this.preloadBrendanVoice().then(() => {
      if (this.brendanVoiceBuffer) playBuffer(this.brendanVoiceBuffer);
    });
  }

  playMenuSelect() {
    this.tone(520, 780, 0.08, 'square', 0.10);
  }

  playFaceoffDrop() {
    this.tone(440, 660, 0.08, 'square', 0.09);
  }

  // Iconic 16-bit EA Sports-style brass/choral boot sting as the SMCS crest locks in!
  playBootSting() {
    const chord = [
      [293.66, 0.0, 0.22], // D4
      [369.99, 0.06, 0.24], // F#4
      [440.0, 0.12, 0.28], // A4
      [587.33, 0.20, 0.55], // D5 triumphant brass/organ finish!
    ];
    for (const [f, d, dur] of chord) {
      this.tone(f, f, dur, 'sawtooth', 0.09, d, true);
      this.tone(f * 0.5, f * 0.5, dur, 'triangle', 0.09, d, true);
    }
  }

  // Silently preload all custom recorded boot chants (Gloria & Magnificat) in parallel!
  // Picks .mp3 first on Safari (macOS/iOS) and .ogg first on Chrome/Firefox, with automatic fallback.
  async preloadBootChants() {
    if (
      this.bootChantsLoading ||
      this.bootChantBuffers.size >= BOOT_CHANTS.length ||
      typeof fetch === 'undefined'
    ) {
      return;
    }
    const ctx = this.ensureContext(true);
    if (!ctx) return;
    this.bootChantsLoading = true;
    try {
      await Promise.all(
        BOOT_CHANTS.map(async (chant) => {
          if (this.bootChantBuffers.has(chant.id)) return;
          const candidates = getAudioCandidates(chant.baseUrl);
          for (const url of candidates) {
            try {
              const res = await fetch(url);
              if (!res.ok) continue;
              const arr = await res.arrayBuffer();
              const buf = await decodeAudioBuffer(ctx, arr);
              this.bootChantBuffers.set(chant.id, buf);
              if (this.pendingBootChantId === chant.id && ctx.state === 'running') {
                this.pendingBootChantId = null;
                this.playBootChant(chant.id);
              }
              return;
            } catch {
              // Try next audio format candidate (e.g. .mp3 fallback for Safari)
            }
          }
        })
      );
    } finally {
      this.bootChantsLoading = false;
    }
  }

  async preloadBrendanVoice() {
    if (this.brendanVoiceLoading || this.brendanVoiceBuffer || typeof fetch === 'undefined') return;
    const ctx = this.ensureContext(true);
    if (!ctx) return;
    this.brendanVoiceLoading = true;
    try {
      const candidates = getAudioCandidates('./assets/audio/eyes-of-brendan', supportsOggVorbis());
      for (const url of candidates) {
        try {
          const res = await fetch(url);
          if (!res.ok) continue;
          const arr = await res.arrayBuffer();
          this.brendanVoiceBuffer = await decodeAudioBuffer(ctx, arr);
          return;
        } catch {
          // Try next audio format candidate (.mp3 fallback for Safari)
        }
      }
    } finally {
      this.brendanVoiceLoading = false;
    }
  }

  async preloadBootVoice() {
    this.preloadBootChants();
    this.preloadBrendanVoice();
    if (this.bootVoiceLoading || this.bootVoiceBuffer || typeof fetch === 'undefined') return;
    const ctx = this.ensureContext(true);
    if (!ctx) return;
    this.bootVoiceLoading = true;
    try {
      const candidates = getAudioCandidates('./assets/audio/boot-voice', supportsOggVorbis(), [
        './assets/audio/boot-voice.wav',
      ]);
      for (const url of candidates) {
        try {
          const res = await fetch(url);
          if (!res.ok) continue;
          const arr = await res.arrayBuffer();
          this.bootVoiceBuffer = await decodeAudioBuffer(ctx, arr);
          return;
        } catch {
          // Try next format candidate; fallback to built-in baritone announcer
        }
      }
    } finally {
      this.bootVoiceLoading = false;
    }
  }

  hasBootChant(chantId) {
    return this.bootChantBuffers.has(chantId);
  }

  playBootChant(chantId = 'gloria') {
    // Boot chants (Gloria & Magnificat) ALWAYS play — never muted!
    this.stopBootChant();
    const ctx = this.ensureContext(true);
    if (!ctx) return false;
    const buf = this.bootChantBuffers.get(chantId);
    if (!buf) {
      this.pendingBootChantId = chantId;
      this.preloadBootChants();
      return false;
    }
    if (ctx.state !== 'running') {
      this.pendingBootChantId = chantId;
      return false;
    }

    this.pendingBootChantId = null;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(1.0, ctx.currentTime);
    src.connect(gain);
    gain.connect(ctx.destination);

    this.bootChantSource = src;
    src.onended = () => {
      if (this.bootChantSource === src) this.bootChantSource = null;
    };
    src.start();
    return true;
  }

  stopBootChant() {
    this.pendingBootChantId = null;
    if (this.bootChantSource) {
      try {
        this.bootChantSource.stop();
      } catch {
        // already stopped
      }
      this.bootChantSource = null;
    }
  }

  stopBootVoice() {
    this.stopBootChant();
    if (this.bootVoiceSource) {
      try {
        this.bootVoiceSource.stop();
      } catch {
        // already stopped
      }
      this.bootVoiceSource = null;
    }
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
  }

  // Booming EA Sports-style deep announcer: "Si in ludo est, in ludo est!"
  // Uses custom assets/audio/boot-voice.{ogg,mp3,wav} (with 1994 Genesis crunch + arena echo) if present,
  // otherwise falls back to browser Web Speech API pitched down into a deep baritone!
  playBootVoice() {
    // Boot announcer ("IN LUDO EST!") ALWAYS plays — never muted!
    this.stopBootVoice();

    // Path 1: Mastered neural/recorded voice sample (assets/audio/boot-voice.ogg) — clean & punchy!
    if (this.bootVoiceBuffer) {
      const ctx = this.ensureContext(true);
      if (!ctx) return;
      const src = ctx.createBufferSource();
      src.buffer = this.bootVoiceBuffer;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(1.0, ctx.currentTime);

      src.connect(gain);
      gain.connect(ctx.destination);

      this.bootVoiceSource = src;
      src.onended = () => {
        if (this.bootVoiceSource === src) this.bootVoiceSource = null;
      };
      src.start();
      return;
    }

    // Path 2: Built-in Web Speech API — deep badass North American bass announcer!
    if (typeof window === 'undefined' || !window.speechSynthesis || typeof SpeechSynthesisUtterance === 'undefined') {
      return;
    }

    // Subtle dramatic sub-bass trailer boom underneath the announcer's voice!
    this.tone(72, 46, 0.75, 'sine', 0.24, 0.0, true);
    this.tone(110, 73, 0.55, 'triangle', 0.10, 0.05, true);

    const voices = window.speechSynthesis.getVoices() || [];
    // Prefer deep English/North American male voices (never Italian accent!)
    const badassMale =
      voices.find(
        (v) =>
          /^en(-US|-CA|-GB)?/i.test(v.lang) &&
          /david|guy|christopher|eric|andrew|brian|mark|daniel|alex|george|fred|male/i.test(v.name)
      ) ||
      voices.find((v) => /^en-US/i.test(v.lang)) ||
      voices.find((v) => /^en/i.test(v.lang));

    const utter = new SpeechSynthesisUtterance('In loo-doh est!');
    if (badassMale) {
      utter.voice = badassMale;
      utter.lang = badassMale.lang;
    }
    utter.pitch = 0.28; // Rumbling badass bass register!
    utter.rate = 0.80;  // Deliberate EA Sports announcer cadence
    utter.volume = 1.0;

    window.speechSynthesis.speak(utter);
  }

  isAudioUnlocked() {
    return Boolean(this.ctx && this.ctx.state === 'running');
  }
}

export const sound = new SoundEngine();
