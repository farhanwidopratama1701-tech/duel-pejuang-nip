'use client';

// components/photobooth/PhotoboothView.tsx
// Kamera selfie + stiker overlay + share ke Wall Pejuang NIP

import { useRef, useState, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Camera, RotateCcw, Share2, X, CheckCircle } from 'lucide-react';
import { uploadPhoto, savePhotoEntry } from '@/lib/photoboothSupabase';
import { getOrCreateUserId } from '@/lib/gameLogic';

interface PhotoboothViewProps {
  nickname: string;
  onGoWall: () => void;
  onBack: () => void;
}

const STICKERS = ['🏆', '⚔️', '🎯', '💪', '🔥', '✨', '🛡️', '📝', '⭐', '🎖️'];

const FRAMES = [
  { id: 'none', label: 'Polos', className: '' },
  { id: 'gold', label: 'Gold', className: 'ring-4 ring-yellow-400 shadow-[0_0_20px_rgba(234,179,8,0.6)]' },
  { id: 'indigo', label: 'Indigo', className: 'ring-4 ring-indigo-500 shadow-[0_0_20px_rgba(99,102,241,0.6)]' },
  { id: 'rose', label: 'Juara', className: 'ring-4 ring-rose-500 shadow-[0_0_20px_rgba(244,63,94,0.6)]' },
];

export default function PhotoboothView({ nickname, onGoWall, onBack }: PhotoboothViewProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [phase, setPhase] = useState<'camera' | 'preview' | 'uploading' | 'done'>('camera');
  const [capturedBlob, setCapturedBlob] = useState<Blob | null>(null);
  const [capturedUrl, setCapturedUrl] = useState<string | null>(null);
  const [selectedSticker, setSelectedStickerState] = useState<string | null>(null);
  const [selectedFrame, setSelectedFrame] = useState('none');
  const [error, setError] = useState<string | null>(null);
  const [countdown, setCountdown] = useState<number | null>(null);

  // Mulai kamera
  useEffect(() => {
    async function startCamera() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 640 } },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch {
        setError('Kamera tidak bisa diakses. Izinkan akses kamera di browser.');
      }
    }
    startCamera();
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const captureFrame = useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;
    const size = Math.min(video.videoWidth, video.videoHeight);
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    // Mirror (selfie mode)
    ctx.translate(size, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(
      video,
      (video.videoWidth - size) / 2,
      (video.videoHeight - size) / 2,
      size,
      size,
      0,
      0,
      size,
      size
    );
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    // Overlay sticker
    if (selectedSticker) {
      ctx.font = `${size * 0.18}px serif`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText(selectedSticker, size - 16, size - 16);
    }

    // Overlay nama
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(0, size - 40, size, 40);
    ctx.fillStyle = '#fff';
    ctx.font = `bold ${Math.round(size * 0.045)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`@${nickname} · Pejuang NIP`, size / 2, size - 20);

    canvas.toBlob((blob) => {
      if (!blob) return;
      setCapturedBlob(blob);
      setCapturedUrl(URL.createObjectURL(blob));
      setPhase('preview');
    }, 'image/jpeg', 0.9);
  }, [selectedSticker, nickname]);

  // Hitung mundur lalu foto
  const startCountdown = useCallback(() => {
    let n = 3;
    setCountdown(n);
    const interval = setInterval(() => {
      n -= 1;
      if (n === 0) {
        clearInterval(interval);
        setCountdown(null);
        captureFrame();
      } else {
        setCountdown(n);
      }
    }, 1000);
  }, [captureFrame]);

  const retake = () => {
    if (capturedUrl) URL.revokeObjectURL(capturedUrl);
    setCapturedBlob(null);
    setCapturedUrl(null);
    setPhase('camera');
  };

  const shareToWall = async () => {
    if (!capturedBlob) return;
    setPhase('uploading');
    try {
      const userId = getOrCreateUserId();
      const url = await uploadPhoto(capturedBlob, userId);
      if (!url) throw new Error('Upload gagal');
      await savePhotoEntry(userId, nickname, url);
      setPhase('done');
    } catch {
      setError('Gagal upload foto. Coba lagi.');
      setPhase('preview');
    }
  };

  const frameClass = FRAMES.find((f) => f.id === selectedFrame)?.className ?? '';

  if (error) {
    return (
      <div className="min-h-[60dvh] rounded-3xl bg-[#131c31] border border-slate-800 flex flex-col items-center justify-center p-6 text-center gap-4">
        <span className="text-5xl">📷</span>
        <p className="font-bold text-slate-200">{error}</p>
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] px-6 py-2.5 bg-[#18233d] hover:bg-slate-800 text-white font-display font-bold rounded-xl border border-slate-700 cursor-pointer"
        >
          Kembali
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100dvh-6.5rem)] md:min-h-0 rounded-3xl bg-[#0b1120] md:bg-[#11192c] md:border md:border-slate-800 p-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] md:p-5 space-y-4">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Kembali ke Wall Galeri"
          className="w-11 h-11 rounded-xl border border-slate-700 bg-[#18233d] text-slate-100 hover:bg-slate-800 flex items-center justify-center cursor-pointer flex-shrink-0"
        >
          <X size={18} />
        </button>
        <div>
          <h1 className="font-display font-black text-lg text-white leading-none">📸 PHOTOBOOTH</h1>
          <p className="text-xs text-slate-400 font-semibold mt-1">Ambil foto lalu share ke Wall Pejuang!</p>
        </div>
      </div>

      {/* Sticker picker (saat kamera aktif) */}
      {phase === 'camera' && (
        <div className="flex gap-2 flex-wrap">
          {STICKERS.map((s) => (
            <button
              key={s}
              type="button"
              aria-label={`Pilih stiker ${s}`}
              onClick={() => setSelectedStickerState(selectedSticker === s ? null : s)}
              className={`text-xl min-w-[44px] min-h-[44px] p-1.5 rounded-xl border transition-all cursor-pointer ${
                selectedSticker === s
                  ? 'border-sky-400 bg-sky-500/20 scale-105'
                  : 'border-slate-700 bg-[#18233d] hover:border-slate-500'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      )}

      {/* Camera / Preview */}
      <AnimatePresence mode="wait">
        {phase === 'camera' && (
          <motion.div
            key="camera"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="relative aspect-square rounded-2xl overflow-hidden border border-slate-700 bg-black"
          >
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover"
              style={{ transform: 'scaleX(-1)' }}
            />
            {/* Countdown overlay */}
            <AnimatePresence>
              {countdown !== null && (
                <motion.div
                  key={countdown}
                  initial={{ scale: 1.5, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.5, opacity: 0 }}
                  className="absolute inset-0 flex items-center justify-center bg-black/40"
                >
                  <span className="text-8xl font-black text-white drop-shadow-lg">{countdown}</span>
                </motion.div>
              )}
            </AnimatePresence>
            {/* Sticker preview on live */}
            {selectedSticker && (
              <div className="absolute bottom-10 right-4 text-5xl pointer-events-none select-none">
                {selectedSticker}
              </div>
            )}
          </motion.div>
        )}

        {(phase === 'preview' || phase === 'uploading') && capturedUrl && (
          <motion.div
            key="preview"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className={`relative aspect-square rounded-2xl overflow-hidden border border-slate-700 bg-black ${frameClass}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={capturedUrl} alt="Preview foto" className="w-full h-full object-cover" />
            {phase === 'uploading' && (
              <div className="absolute inset-0 bg-slate-950/75 flex flex-col items-center justify-center gap-3">
                <div className="w-10 h-10 border-4 border-sky-400 border-t-transparent rounded-full animate-spin" />
                <p className="text-white font-bold text-sm">Mengupload foto…</p>
              </div>
            )}
          </motion.div>
        )}

        {phase === 'done' && (
          <motion.div
            key="done"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="aspect-square rounded-2xl border border-emerald-500/40 bg-[#131c31] flex flex-col items-center justify-center gap-4"
          >
            <CheckCircle size={64} className="text-emerald-400" />
            <p className="font-display font-black text-xl text-white text-center">Foto berhasil<br />dibagikan! 🎉</p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Hidden canvas */}
      <canvas ref={canvasRef} className="hidden" />

      {/* Frame picker (saat preview) */}
      {phase === 'preview' && (
        <div className="flex gap-2 flex-wrap">
          {FRAMES.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setSelectedFrame(f.id)}
              className={`px-3 min-h-[44px] py-1.5 text-xs font-display font-extrabold rounded-xl border transition-all cursor-pointer ${
                selectedFrame === f.id
                  ? 'bg-sky-500 text-white border-sky-400'
                  : 'bg-[#18233d] text-slate-300 border-slate-700 hover:border-slate-500'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      )}

      {/* Action buttons */}
      <div className="flex gap-3">
        {phase === 'camera' && (
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={startCountdown}
            disabled={countdown !== null}
            className="flex-1 min-h-[44px] flex items-center justify-center gap-2 py-3.5 bg-violet-500 hover:bg-violet-400 text-white font-display font-black rounded-2xl border-b-4 border-violet-700 active:border-b-0 disabled:opacity-60 cursor-pointer"
          >
            <Camera size={20} />
            {countdown !== null ? `${countdown}…` : 'FOTO SEKARANG'}
          </motion.button>
        )}
        {phase === 'preview' && (
          <>
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={retake}
              className="flex items-center justify-center gap-2 min-h-[44px] px-5 py-3 bg-[#18233d] hover:bg-[#1f2d4f] text-slate-200 font-display font-extrabold rounded-xl border border-slate-700 cursor-pointer"
            >
              <RotateCcw size={18} />
              Ulangi
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={shareToWall}
              className="flex-1 min-h-[44px] flex items-center justify-center gap-2 py-3 bg-emerald-500 hover:bg-emerald-400 text-white font-display font-black rounded-xl border-b-4 border-emerald-700 active:border-b-0 cursor-pointer"
            >
              <Share2 size={18} />
              SHARE KE WALL
            </motion.button>
          </>
        )}
        {phase === 'done' && (
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={onGoWall}
            className="flex-1 min-h-[44px] py-3.5 bg-sky-500 hover:bg-sky-400 text-white font-display font-black rounded-2xl border-b-4 border-sky-700 active:border-b-0 cursor-pointer"
          >
            LIHAT WALL GALERI →
          </motion.button>
        )}
      </div>
    </div>
  );
}
