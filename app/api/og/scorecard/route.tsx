import { ImageResponse } from 'next/og';

interface OgStatCard {
  label: string;
  value: string;
  color: string;
}

function clampInt(raw: string | null, fallback: number, min: number, max: number): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function cleanText(raw: string | null, fallback: string, maxLen = 28): string {
  const s = (raw ?? '').replace(/[<>]/g, '').trim();
  return s ? s.slice(0, maxLen) : fallback;
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const mode = searchParams.get('mode') === 'duel' ? 'duel' : 'tryout';
  const name = cleanText(searchParams.get('name'), 'Pejuang NIP', 24);
  const formasi = cleanText(searchParams.get('formasi'), 'Umum', 18);

  const isDuel = mode === 'duel';
  const won = searchParams.get('won') === '1';
  const rp = clampInt(searchParams.get('rp'), 120, 0, 99999);
  const acc = clampInt(searchParams.get('acc'), 85, 0, 100);
  const dmg = clampInt(searchParams.get('dmg'), 120, 0, 9999);

  const total = clampInt(searchParams.get('total'), 345, 0, 1000);
  const max = clampInt(searchParams.get('max'), 550, 1, 1000);
  const twk = clampInt(searchParams.get('twk'), 85, 0, 500);
  const tiu = clampInt(searchParams.get('tiu'), 100, 0, 500);
  const tkp = clampInt(searchParams.get('tkp'), 175, 0, 500);
  const passed = searchParams.get('pass') === '1';

  const headerBrand = isDuel ? 'DUEL PEJUANG NIP' : 'DUEL PEJUANG NIP · TRYOUT CAT';
  const badgeText = isDuel
    ? won
      ? 'VICTORY ARENA'
      : 'CHALLENGE MATCH'
    : passed
      ? 'LULUS PASSING GRADE'
      : 'BELUM LULUS PG';
  const badgeBg = isDuel ? (won ? '#059669' : '#e11d48') : passed ? '#059669' : '#d97706';
  const subtitle = isDuel
    ? `Kartu Hasil Duel SKD CPNS (${formasi})`
    : `Kartu Skor Simulasi SKD BKN (${formasi})`;
  const background = isDuel
    ? 'linear-gradient(135deg, #0b1120 0%, #172554 55%, #0f172a 100%)'
    : 'linear-gradient(135deg, #0b1120 0%, #0f172a 55%, #1e1b4b 100%)';

  const stats: OgStatCard[] = isDuel
    ? [
        { label: 'RANK POINTS', value: `${rp} RP`, color: '#fbbf24' },
        { label: 'AKURASI DUEL', value: `${acc}%`, color: '#34d399' },
        { label: 'TOTAL DAMAGE', value: `${dmg}`, color: '#38bdf8' },
      ]
    : [
        { label: 'SKOR TWK', value: `${twk}`, color: '#38bdf8' },
        { label: 'SKOR TIU', value: `${tiu}`, color: '#fbbf24' },
        { label: 'SKOR TKP', value: `${tkp}`, color: '#34d399' },
      ];

  return new ImageResponse(
    (
      <div
        style={{
          width: '1200px',
          height: '630px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          background,
          color: '#f8fafc',
          fontFamily: 'sans-serif',
          padding: '50px 58px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', fontSize: 28, fontWeight: 800, color: '#38bdf8' }}>
            {headerBrand}
          </div>
          <div
            style={{
              display: 'flex',
              fontSize: 22,
              fontWeight: 800,
              padding: '10px 22px',
              borderRadius: 999,
              background: badgeBg,
              color: '#ffffff',
            }}
          >
            {badgeText}
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', fontSize: 22, color: '#94a3b8', fontWeight: 700 }}>
              {subtitle}
            </div>
            <div style={{ display: 'flex', fontSize: 58, fontWeight: 900, color: '#ffffff' }}>
              {name}
            </div>
          </div>
          {!isDuel && (
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
              <div style={{ display: 'flex', fontSize: 82, fontWeight: 900, color: '#fbbf24' }}>
                {`${total}`}
              </div>
              <div style={{ display: 'flex', fontSize: 34, fontWeight: 700, color: '#94a3b8' }}>
                {`/${max}`}
              </div>
            </div>
          )}
        </div>

        <div style={{ display: 'flex', gap: 24 }}>
          {stats.map((item) => (
            <div
              key={item.label}
              style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                background: '#131c31',
                border: '2px solid #334155',
                borderRadius: 24,
                padding: '22px 26px',
              }}
            >
              <div style={{ display: 'flex', fontSize: 20, color: '#94a3b8', fontWeight: 700 }}>
                {item.label}
              </div>
              <div
                style={{
                  display: 'flex',
                  fontSize: 54,
                  fontWeight: 900,
                  color: item.color,
                  marginTop: 6,
                }}
              >
                {item.value}
              </div>
            </div>
          ))}
        </div>
      </div>
    ),
    { width: 1200, height: 630 }
  );
}
