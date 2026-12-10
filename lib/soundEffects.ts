// Zero-dependency Web Audio API engine (layered SFX + procedural looping BGM) for Duel Pejuang NIP

export type SoundName =
  | 'correct'
  | 'wrong'
  | 'critical'
  | 'skill'
  | 'win'
  | 'lose'
  | 'click'
  | 'tick'
  | 'tick_urgent'
  | 'combo'
  | 'countdown'
  | 'ultimate'
  | 'found_opponent'
  | 'bot_hit'
  | 'enemy_hit'
  | 'heal'
  | 'stun'
  | 'sabotage'
  | 'sudden_death'
  | 'emote';

export type BgmTrack = 'none' | 'lobby' | 'arena' | 'intense';

export interface PlaySoundOptions {
  combo?: number;
}

const MUTE_KEY = 'dpn_sound_muted';
const BGM_MUTE_KEY = 'dpn_bgm_muted';

let audioCtx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let sfxGain: GainNode | null = null;
let bgmGain: GainNode | null = null;
let noiseBuffer: AudioBuffer | null = null;
let gestureHooked = false;

let activeBgmTrack: BgmTrack = 'none';
let bgmTimerId: ReturnType<typeof setInterval> | null = null;
let bgmStep = 0;
let bgmNextStepTime = 0;

const lastPlayedAt: Partial<Record<SoundName, number>> = {};

function createNoiseBuffer(ctx: AudioContext): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * 0.5);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

function ensureAudioNodes(): AudioContext | null {
  if (typeof window === 'undefined') return null;

  if (!audioCtx) {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = new Ctx();
  }

  if (!masterGain) {
    const compressor = audioCtx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-16, audioCtx.currentTime);
    compressor.knee.setValueAtTime(18, audioCtx.currentTime);
    compressor.ratio.setValueAtTime(6, audioCtx.currentTime);
    compressor.attack.setValueAtTime(0.004, audioCtx.currentTime);
    compressor.release.setValueAtTime(0.14, audioCtx.currentTime);

    masterGain = audioCtx.createGain();
    masterGain.gain.setValueAtTime(isSoundMuted() ? 0 : 1, audioCtx.currentTime);

    sfxGain = audioCtx.createGain();
    sfxGain.gain.setValueAtTime(0.9, audioCtx.currentTime);

    bgmGain = audioCtx.createGain();
    bgmGain.gain.setValueAtTime(isBgmMuted() ? 0 : 0.24, audioCtx.currentTime);

    sfxGain.connect(compressor);
    bgmGain.connect(compressor);
    compressor.connect(masterGain);
    masterGain.connect(audioCtx.destination);
    noiseBuffer = createNoiseBuffer(audioCtx);
  }

  if (!gestureHooked) {
    gestureHooked = true;
    const unlock = () => {
      if (audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
      }
      if (activeBgmTrack !== 'none' && !isSoundMuted() && !isBgmMuted()) {
        startBgmLoopIfNeeded();
      }
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
  }

  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }

  return audioCtx;
}

export function isSoundMuted(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setSoundMuted(muted: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch {
    // ignore
  }
  if (audioCtx && masterGain) {
    masterGain.gain.setTargetAtTime(muted ? 0 : 1, audioCtx.currentTime, 0.03);
  }
  if (muted) {
    stopBgmLoop();
  } else if (activeBgmTrack !== 'none' && !isBgmMuted()) {
    startBgmLoopIfNeeded();
  }
}

export function isBgmMuted(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(BGM_MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setBgmMuted(muted: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(BGM_MUTE_KEY, muted ? '1' : '0');
  } catch {
    // ignore
  }
  if (audioCtx && bgmGain) {
    bgmGain.gain.setTargetAtTime(muted ? 0 : 0.24, audioCtx.currentTime, 0.05);
  }
  if (muted) {
    stopBgmLoop();
  } else if (activeBgmTrack !== 'none' && !isSoundMuted()) {
    startBgmLoopIfNeeded();
  }
}

function playToneOnBus(
  bus: 'sfx' | 'bgm',
  freq: number,
  duration: number,
  type: OscillatorType = 'sine',
  startTimeOffset = 0,
  volume = 0.14,
  endFreq?: number,
  isAbsoluteTime = false
): void {
  const ctx = ensureAudioNodes();
  if (!ctx) return;
  const targetBus = bus === 'bgm' ? bgmGain : sfxGain;
  if (!targetBus) return;

  const startTime = isAbsoluteTime ? startTimeOffset : ctx.currentTime + startTimeOffset;
  if (startTime < ctx.currentTime - 0.05) return;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(20, freq), startTime);
  if (endFreq && endFreq > 0) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);
  }

  gain.gain.setValueAtTime(0.0008, startTime);
  gain.gain.linearRampToValueAtTime(volume, startTime + Math.min(0.015, duration * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);

  osc.connect(gain);
  gain.connect(targetBus);

  osc.start(startTime);
  osc.stop(startTime + duration + 0.025);
}

function playNoiseOnBus(
  bus: 'sfx' | 'bgm',
  duration: number,
  filterFreq: number,
  filterType: BiquadFilterType = 'bandpass',
  startTimeOffset = 0,
  volume = 0.08,
  isAbsoluteTime = false
): void {
  const ctx = ensureAudioNodes();
  if (!ctx || !noiseBuffer) return;
  const targetBus = bus === 'bgm' ? bgmGain : sfxGain;
  if (!targetBus) return;

  const startTime = isAbsoluteTime ? startTimeOffset : ctx.currentTime + startTimeOffset;
  if (startTime < ctx.currentTime - 0.05) return;

  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;

  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.setValueAtTime(filterFreq, startTime);
  filter.Q.setValueAtTime(1.2, startTime);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(volume, startTime);
  gain.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(targetBus);

  src.start(startTime);
  src.stop(startTime + duration + 0.02);
}

// ── Procedural WebAudio BGM Sequencer ──

const LOBBY_BASS = [220, 0, 220, 0, 174.61, 0, 174.61, 0, 130.81, 0, 130.81, 0, 196, 0, 196, 0];
const LOBBY_ARP = [440, 523.25, 659.25, 523.25, 349.23, 440, 523.25, 440, 523.25, 659.25, 783.99, 659.25, 392, 493.88, 587.33, 493.88];

const ARENA_BASS = [146.83, 146.83, 0, 146.83, 174.61, 0, 130.81, 130.81, 146.83, 0, 196, 174.61, 130.81, 0, 164.81, 130.81];
const ARENA_LEAD = [587.33, 0, 698.46, 587.33, 880, 0, 783.99, 698.46, 587.33, 659.25, 698.46, 0, 523.25, 587.33, 659.25, 0];

function scheduleBgmStep(track: Exclude<BgmTrack, 'none'>, step: number, time: number): void {
  const idx = step % 16;

  if (track === 'lobby') {
    const bass = LOBBY_BASS[idx];
    if (bass > 0) {
      playToneOnBus('bgm', bass * 0.5, 0.24, 'triangle', time, 0.22, undefined, true);
    }
    const arp = LOBBY_ARP[idx];
    if (arp > 0) {
      playToneOnBus('bgm', arp, 0.16, 'sine', time, 0.1, undefined, true);
    }
    if (idx % 4 === 2) {
      playNoiseOnBus('bgm', 0.045, 5500, 'highpass', time, 0.04, true);
    }
    return;
  }

  const isIntense = track === 'intense';
  const pitchShift = isIntense ? 1.12246 : 1; // +2 semitones on Final Clash / Sudden Death
  const bass = ARENA_BASS[idx];
  const lead = ARENA_LEAD[idx];

  // Kick on 0, 4, 8, 12 (and extra driving hit on intense)
  if (idx % 4 === 0 || (isIntense && idx % 8 === 6)) {
    playToneOnBus('bgm', 130, 0.11, 'sine', time, 0.34, 42, true);
  }
  // Snare on backbeat 4, 12
  if (idx % 8 === 4) {
    playNoiseOnBus('bgm', 0.1, 2200, 'bandpass', time, 0.16, true);
  }
  // Crisp offbeat hi-hats
  if (idx % 2 === 1 || isIntense) {
    playNoiseOnBus('bgm', 0.035, 7200, 'highpass', time, idx % 2 === 1 ? 0.07 : 0.035, true);
  }

  if (bass > 0) {
    playToneOnBus('bgm', bass * pitchShift, 0.14, 'sawtooth', time, 0.11, undefined, true);
  }
  if (lead > 0) {
    playToneOnBus(
      'bgm',
      lead * pitchShift,
      isIntense ? 0.11 : 0.13,
      isIntense ? 'square' : 'triangle',
      time,
      isIntense ? 0.09 : 0.08,
      undefined,
      true
    );
  }
}

function getStepDurationSec(track: Exclude<BgmTrack, 'none'>): number {
  const bpm = track === 'lobby' ? 104 : track === 'intense' ? 148 : 130;
  return 60 / bpm / 2; // eighth-note grid
}

function stopBgmLoop(): void {
  if (bgmTimerId !== null) {
    clearInterval(bgmTimerId);
    bgmTimerId = null;
  }
}

function startBgmLoopIfNeeded(): void {
  if (typeof window === 'undefined') return;
  if (activeBgmTrack === 'none' || isSoundMuted() || isBgmMuted()) {
    stopBgmLoop();
    return;
  }
  const ctx = ensureAudioNodes();
  if (!ctx || ctx.state !== 'running') return;
  if (bgmTimerId !== null) return;

  bgmNextStepTime = ctx.currentTime + 0.04;
  bgmTimerId = setInterval(() => {
    if (!audioCtx || audioCtx.state !== 'running' || activeBgmTrack === 'none' || isSoundMuted() || isBgmMuted()) {
      stopBgmLoop();
      return;
    }
    const track = activeBgmTrack;
    const stepSec = getStepDurationSec(track);
    while (bgmNextStepTime < audioCtx.currentTime + 0.14) {
      scheduleBgmStep(track, bgmStep, bgmNextStepTime);
      bgmStep = (bgmStep + 1) % 64;
      bgmNextStepTime += stepSec;
    }
  }, 35);
}

export function setBgmTrack(track: BgmTrack): void {
  if (activeBgmTrack === track) {
    if (track !== 'none' && !isSoundMuted() && !isBgmMuted()) {
      startBgmLoopIfNeeded();
    }
    return;
  }
  activeBgmTrack = track;
  bgmStep = 0;
  if (track === 'none') {
    stopBgmLoop();
    return;
  }
  ensureAudioNodes();
  startBgmLoopIfNeeded();
}

// ── Layered SFX Engine ──

export function playSound(name: SoundName, opts?: PlaySoundOptions): void {
  if (isSoundMuted()) return;

  // Throttle high-frequency repeat SFX in 3v3 battles
  const nowMs = Date.now();
  if (name === 'bot_hit' || name === 'enemy_hit' || name === 'heal') {
    const prev = lastPlayedAt[name] ?? 0;
    if (nowMs - prev < 140) return;
    lastPlayedAt[name] = nowMs;
  }

  try {
    ensureAudioNodes();
    const combo = Math.max(0, Math.min(opts?.combo ?? 0, 6));
    const comboMul = Math.pow(2, combo / 12); // +1 semitone per streak

    switch (name) {
      case 'correct':
        playToneOnBus('sfx', 523.25 * comboMul, 0.11, 'triangle', 0, 0.16);
        playToneOnBus('sfx', 659.25 * comboMul, 0.15, 'triangle', 0.055, 0.16);
        playToneOnBus('sfx', 1046.5 * comboMul, 0.12, 'sine', 0.08, 0.07);
        break;
      case 'critical':
        playToneOnBus('sfx', 140, 0.12, 'sine', 0, 0.22, 52); // impact sub-punch
        playNoiseOnBus('sfx', 0.09, 2800, 'bandpass', 0, 0.12);
        playToneOnBus('sfx', 587.33 * comboMul, 0.09, 'square', 0.01, 0.11);
        playToneOnBus('sfx', 783.99 * comboMul, 0.12, 'square', 0.055, 0.11);
        playToneOnBus('sfx', 1174.66 * comboMul, 0.22, 'triangle', 0.11, 0.18);
        break;
      case 'wrong':
        playToneOnBus('sfx', 210, 0.14, 'sawtooth', 0, 0.1, 145);
        playToneOnBus('sfx', 155, 0.22, 'sawtooth', 0.09, 0.1, 110);
        playNoiseOnBus('sfx', 0.08, 900, 'lowpass', 0, 0.08);
        break;
      case 'stun':
        playToneOnBus('sfx', 320, 0.18, 'sawtooth', 0, 0.1, 95);
        playToneOnBus('sfx', 480, 0.22, 'sine', 0.06, 0.09, 240);
        break;
      case 'skill':
        playToneOnBus('sfx', 440, 0.08, 'sine', 0, 0.14);
        playToneOnBus('sfx', 660, 0.1, 'triangle', 0.045, 0.14);
        playToneOnBus('sfx', 987.77, 0.16, 'sine', 0.09, 0.16);
        break;
      case 'sabotage':
        playToneOnBus('sfx', 620, 0.09, 'square', 0, 0.09, 310);
        playToneOnBus('sfx', 460, 0.14, 'sawtooth', 0.07, 0.09, 220);
        playNoiseOnBus('sfx', 0.11, 1900, 'bandpass', 0.02, 0.1);
        break;
      case 'heal':
        playToneOnBus('sfx', 523.25, 0.12, 'sine', 0, 0.11);
        playToneOnBus('sfx', 783.99, 0.18, 'sine', 0.06, 0.12);
        break;
      case 'bot_hit':
        playToneOnBus('sfx', 120, 0.08, 'sine', 0, 0.13, 55);
        playToneOnBus('sfx', 587.33, 0.09, 'triangle', 0.015, 0.08);
        break;
      case 'enemy_hit':
        playToneOnBus('sfx', 150, 0.1, 'triangle', 0, 0.16, 62);
        playNoiseOnBus('sfx', 0.065, 1400, 'lowpass', 0, 0.09);
        break;
      case 'win':
        playToneOnBus('sfx', 523.25, 0.13, 'triangle', 0, 0.16);
        playToneOnBus('sfx', 659.25, 0.13, 'triangle', 0.09, 0.16);
        playToneOnBus('sfx', 783.99, 0.13, 'triangle', 0.18, 0.16);
        playToneOnBus('sfx', 1046.5, 0.4, 'triangle', 0.28, 0.2);
        playToneOnBus('sfx', 523.25, 0.4, 'sine', 0.28, 0.14);
        break;
      case 'lose':
        playToneOnBus('sfx', 392, 0.16, 'triangle', 0, 0.14);
        playToneOnBus('sfx', 349.23, 0.16, 'triangle', 0.14, 0.14);
        playToneOnBus('sfx', 261.63, 0.36, 'sine', 0.28, 0.15, 220);
        break;
      case 'click':
        playToneOnBus('sfx', 920, 0.04, 'triangle', 0, 0.08, 660);
        break;
      case 'tick':
        playToneOnBus('sfx', 1180, 0.035, 'square', 0, 0.05);
        break;
      case 'tick_urgent':
        playToneOnBus('sfx', 1620, 0.05, 'square', 0, 0.09);
        playToneOnBus('sfx', 1240, 0.045, 'square', 0.065, 0.07);
        break;
      case 'combo':
        playToneOnBus('sfx', 523.25 * comboMul, 0.07, 'triangle', 0, 0.12);
        playToneOnBus('sfx', 659.25 * comboMul, 0.07, 'triangle', 0.055, 0.12);
        playToneOnBus('sfx', 783.99 * comboMul, 0.08, 'triangle', 0.11, 0.12);
        playToneOnBus('sfx', 1046.5 * comboMul, 0.17, 'square', 0.17, 0.14);
        break;
      case 'countdown':
        playToneOnBus('sfx', 440, 0.1, 'triangle', 0, 0.12);
        playToneOnBus('sfx', 880, 0.08, 'sine', 0.01, 0.06);
        break;
      case 'sudden_death':
        playToneOnBus('sfx', 440, 0.14, 'sawtooth', 0, 0.12, 660);
        playToneOnBus('sfx', 660, 0.18, 'square', 0.14, 0.13, 880);
        playNoiseOnBus('sfx', 0.14, 3000, 'bandpass', 0.05, 0.1);
        break;
      case 'ultimate':
        playToneOnBus('sfx', 110, 0.22, 'sine', 0, 0.24, 42);
        playNoiseOnBus('sfx', 0.2, 2600, 'bandpass', 0.08, 0.14);
        playToneOnBus('sfx', 220, 0.09, 'sawtooth', 0, 0.11);
        playToneOnBus('sfx', 330, 0.09, 'sawtooth', 0.08, 0.13);
        playToneOnBus('sfx', 440, 0.09, 'sawtooth', 0.16, 0.15);
        playToneOnBus('sfx', 660, 0.11, 'square', 0.24, 0.16);
        playToneOnBus('sfx', 880, 0.32, 'triangle', 0.33, 0.22);
        break;
      case 'found_opponent':
        playToneOnBus('sfx', 440, 0.09, 'triangle', 0, 0.14);
        playToneOnBus('sfx', 554.37, 0.09, 'triangle', 0.1, 0.14);
        playToneOnBus('sfx', 659.25, 0.09, 'triangle', 0.2, 0.14);
        playToneOnBus('sfx', 880, 0.3, 'triangle', 0.3, 0.19);
        break;
      case 'emote':
        playToneOnBus('sfx', 587.33, 0.055, 'triangle', 0, 0.12, 740);
        playToneOnBus('sfx', 987.77, 0.09, 'sine', 0.05, 0.13, 1174.66);
        break;
    }
  } catch {
    // ignore audio errors on restricted devices
  }
}
