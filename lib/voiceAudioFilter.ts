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
export function createCleanMicStream(rawStream: MediaStream): CleanMicResult {
  const noop = () => {
    rawStream.getTracks().forEach((t) => t.stop());
  };

  if (typeof window === 'undefined') {
    return { stream: rawStream, cleanup: noop };
  }

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

  if (!AudioCtx) {
    return { stream: rawStream, cleanup: noop };
  }

  try {
    const ctx = new AudioCtx();
    const source = ctx.createMediaStreamSource(rawStream);

    const highpass = ctx.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.value = 120;
    highpass.Q.value = 0.7;

    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 6500;
    lowpass.Q.value = 0.7;

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -24;
    compressor.knee.value = 18;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.005;
    compressor.release.value = 0.12;

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    const pcm = new Float32Array(analyser.fftSize);

    const gateGain = ctx.createGain();
    gateGain.gain.value = 0.0;

    const destination = ctx.createMediaStreamDestination();

    source.connect(highpass);
    highpass.connect(lowpass);
    lowpass.connect(compressor);
    compressor.connect(analyser);
    compressor.connect(gateGain);
    gateGain.connect(destination);

    // Simple smooth noise gate tuned for speech
    const OPEN_THRESHOLD = 0.018;
    const HOLD_MS = 280;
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
        gateGain.gain.setTargetAtTime(0.95, ctx.currentTime, 0.02);
      } else if (now - lastActiveAt > HOLD_MS) {
        gateGain.gain.setTargetAtTime(0.0, ctx.currentTime, 0.06);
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
        void ctx.close().catch(() => {});
        rawStream.getTracks().forEach((t) => t.stop());
      },
    };
  } catch {
    return { stream: rawStream, cleanup: noop };
  }
}
