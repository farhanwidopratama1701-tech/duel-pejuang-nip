'use client';

export interface CleanMicResult {
  stream: MediaStream;
  cleanup: () => void;
}

/**
 * Wraps a raw microphone MediaStream with Web Audio processing tuned for voice chat:
 * - High-pass filter (120 Hz) to remove low-end rumble/hum ("dengung")
 * - Low-pass filter (6.5 kHz) to reduce sharp high-pitched feedback/hiss
 * - Dynamics compressor to tame sudden volume spikes
 * - Smooth RMS noise gate so silence after speaking stays quiet instead of humming
 */
export async function createCleanMicStream(rawStream: MediaStream): Promise<CleanMicResult> {
  const noop = () => {
    rawStream.getTracks().forEach((t) => t.stop());
  };

  if (typeof window === 'undefined') {
    return { stream: rawStream, cleanup: noop };
  }

  // Mobile browser audio stacks already apply platform AEC/AGC to the captured
  // microphone. Routing that signal through a second AudioContext + RMS gate can
  // leave an active WebRTC track carrying silence (especially on mobile resume).
  // Keep the browser's processed microphone stream intact on phones and tablets.
  const isMobileAudioDevice =
    /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (isMobileAudioDevice) {
    return { stream: rawStream, cleanup: noop };
  }

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

  if (!AudioCtx) {
    return { stream: rawStream, cleanup: noop };
  }

  let ctx: AudioContext | null = null;
  try {
    const audioContext = new AudioCtx();
    ctx = audioContext;
    try {
      if (audioContext.state !== 'running') await audioContext.resume();
    } catch {
      // Some mobile browsers reject Web Audio resume after the mic permission
      // prompt. The browser-cancelled AEC stream is safer than sending silence.
      await audioContext.close().catch(() => {});
      return { stream: rawStream, cleanup: noop };
    }
    const source = audioContext.createMediaStreamSource(rawStream);

    const highpass = audioContext.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.value = 120;
    highpass.Q.value = 0.7;

    const lowpass = audioContext.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 6500;
    lowpass.Q.value = 0.7;

    const compressor = audioContext.createDynamicsCompressor();
    compressor.threshold.value = -24;
    compressor.knee.value = 18;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.005;
    compressor.release.value = 0.12;

    const analyser = audioContext.createAnalyser();
    analyser.fftSize = 512;
    const pcm = new Float32Array(analyser.fftSize);

    const gateGain = audioContext.createGain();
    gateGain.gain.value = 0.0;

    const destination = audioContext.createMediaStreamDestination();

    source.connect(highpass);
    highpass.connect(lowpass);
    lowpass.connect(compressor);
    compressor.connect(analyser);
    compressor.connect(gateGain);
    gateGain.connect(destination);

    // Simple smooth noise gate tuned for speech
    // Mobile microphones commonly deliver quieter normalized samples than
    // desktop mics. Keep the gate below normal quiet speech levels.
    const OPEN_THRESHOLD = 0.006;
    const HOLD_MS = 420;
    let lastActiveAt = 0;

    const timer = window.setInterval(() => {
      analyser.getFloatTimeDomainData(pcm);
      let sum = 0;
      for (let i = 0; i < pcm.length; i += 1) {
        sum += pcm[i] * pcm[i];
      }
      const rms = Math.sqrt(sum / pcm.length);
      const now = performance.now();

      if (rms >= OPEN_THRESHOLD) {
        lastActiveAt = now;
        gateGain.gain.setTargetAtTime(0.95, audioContext.currentTime, 0.02);
      } else if (now - lastActiveAt > HOLD_MS) {
        gateGain.gain.setTargetAtTime(0.0, audioContext.currentTime, 0.06);
      }
    }, 45);

    return {
      stream: destination.stream,
      cleanup: () => {
        window.clearInterval(timer);
        try {
          source.disconnect();
          highpass.disconnect();
          lowpass.disconnect();
          compressor.disconnect();
          analyser.disconnect();
          gateGain.disconnect();
        } catch {
          // ignore
        }
        void audioContext.close().catch(() => {});
        rawStream.getTracks().forEach((t) => t.stop());
      },
    };
  } catch {
    if (ctx && ctx.state !== 'closed') void ctx.close().catch(() => {});
    return { stream: rawStream, cleanup: noop };
  }
}
