import { ImageResponse } from 'next/og';

export const alt = 'Duel Pejuang NIP — Duel SKD CPNS & Tryout CAT BKN';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'linear-gradient(135deg, #0f172a 0%, #312e81 55%, #4c1d95 100%)',
          color: '#ffffff',
          fontFamily: 'sans-serif',
          padding: '48px',
          textAlign: 'center',
        }}
      >
        <div style={{ fontSize: 88, marginBottom: 16 }}>⚔️</div>
        <div
          style={{
            fontSize: 64,
            fontWeight: 900,
            letterSpacing: '-0.02em',
            lineHeight: 1.1,
            display: 'flex',
            gap: 16,
          }}
        >
          <span>DUEL PEJUANG</span>
          <span style={{ color: '#facc15' }}>NIP</span>
        </div>
        <div
          style={{
            fontSize: 30,
            color: '#cbd5e1',
            marginTop: 20,
            maxWidth: 880,
          }}
        >
          Duel 1v1 Soal SKD CPNS &amp; Simulasi Tryout CAT BKN 110 Soal
        </div>
        <div
          style={{
            display: 'flex',
            gap: 20,
            marginTop: 36,
            fontSize: 22,
            fontWeight: 700,
          }}
        >
          <div style={{ background: '#4f46e5', padding: '12px 24px', borderRadius: 16 }}>
            ⚔️ Duel 1v1 / vs Bot
          </div>
          <div style={{ background: '#e11d48', padding: '12px 24px', borderRadius: 16 }}>
            🎯 Tryout SKD 100 Menit
          </div>
          <div style={{ background: '#059669', padding: '12px 24px', borderRadius: 16 }}>
            🏆 Leaderboard
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
