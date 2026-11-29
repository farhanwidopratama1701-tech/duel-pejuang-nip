// Zero-dependency Web Audio API sound effects for Duel Pejuang NIP

type SoundName = 'correct' | 'wrong' | 'critical' | 'skill' | 'win' | 'lose';

const MUTE_KEY = 'dpn_sound_muted';
let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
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
}

function playTone(
  freq: number,
  duration: number,
  type: OscillatorType = 'sine',
  delay = 0,
  volume = 0.14
): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const startTime = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, startTime);

  gain.gain.setValueAtTime(0.001, startTime);
  gain.gain.exponentialRampToValueAtTime(volume, startTime + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(startTime);
  osc.stop(startTime + duration + 0.02);
}

export function playSound(name: SoundName): void {
  if (isSoundMuted()) return;
  try {
    switch (name) {
      case 'correct':
        playTone(523.25, 0.12, 'triangle', 0, 0.14); // C5
        playTone(659.25, 0.16, 'triangle', 0.07, 0.14); // E5
        break;
      case 'critical':
        playTone(587.33, 0.1, 'square', 0, 0.1); // D5
        playTone(783.99, 0.12, 'square', 0.06, 0.1); // G5
        playTone(1046.5, 0.22, 'triangle', 0.13, 0.16); // C6
        break;
      case 'wrong':
        playTone(220, 0.14, 'sawtooth', 0, 0.09);
        playTone(164.81, 0.22, 'sawtooth', 0.1, 0.09);
        break;
      case 'skill':
        playTone(440, 0.08, 'sine', 0, 0.12);
        playTone(660, 0.1, 'sine', 0.05, 0.12);
        playTone(880, 0.15, 'triangle', 0.1, 0.14);
        break;
      case 'win':
        playTone(523.25, 0.12, 'triangle', 0, 0.15);
        playTone(659.25, 0.12, 'triangle', 0.1, 0.15);
        playTone(783.99, 0.12, 'triangle', 0.2, 0.15);
        playTone(1046.5, 0.35, 'triangle', 0.3, 0.18);
        break;
      case 'lose':
        playTone(392, 0.16, 'triangle', 0, 0.13);
        playTone(349.23, 0.16, 'triangle', 0.14, 0.13);
        playTone(293.66, 0.32, 'sine', 0.28, 0.14);
        break;
    }
  } catch {
    // ignore audio errors on restricted devices
  }
}
