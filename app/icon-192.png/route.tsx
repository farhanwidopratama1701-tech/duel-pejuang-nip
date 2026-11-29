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
          background: 'linear-gradient(135deg, #312e81 0%, #4f46e5 100%)',
          borderRadius: 36,
          color: '#ffffff',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ fontSize: 88, lineHeight: 1 }}>⚔️</div>
        <div style={{ fontSize: 32, fontWeight: 900, color: '#facc15', marginTop: 6 }}>
          NIP
        </div>
      </div>
    ),
    { width: 192, height: 192 }
  );
}
