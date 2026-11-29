import { ImageResponse } from 'next/og';

export function GET() {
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
          background: 'linear-gradient(135deg, #0f172a 0%, #312e81 55%, #4f46e5 100%)',
          borderRadius: 96,
          color: '#ffffff',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ fontSize: 220, lineHeight: 1 }}>⚔️</div>
        <div style={{ fontSize: 84, fontWeight: 900, color: '#facc15', marginTop: 16 }}>
          NIP
        </div>
      </div>
    ),
    { width: 512, height: 512 }
  );
}
