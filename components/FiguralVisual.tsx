'use client';

import { renderMathInline } from './RichMathText';
import {
  FIGURAL_PROMPT_SPECS,
  isFiguralSubcategory,
  parseOptionSymbols,
} from '@/lib/figuralSpec';

interface FiguralDiagramProps {
  questionId: string;
  theme?: 'light' | 'dark';
}

interface FiguralOptionTextProps {
  text: string;
  subkategori: string;
  theme?: 'light' | 'dark';
}

function renderSingleSvgSymbol(
  token: string,
  size: number,
  stroke: string,
  fill: string,
  emptyFill: string,
  key?: number
) {
  const s = size;
  const vb = '0 0 24 24';
  const commonProps = {
    width: s,
    height: s,
    viewBox: vb,
    className: 'flex-shrink-0',
    'aria-hidden': true as const,
  };

  // Multi-square geometric progress tokens (sq-1, sq-2, sq-4, sq-8)
  if (token.startsWith('sq-')) {
    const count = Number(token.slice(3)) || 1;
    const cols = count === 1 ? 1 : count <= 4 ? 2 : 4;
    const rows = Math.ceil(count / cols);
    const cell = count === 1 ? 14 : count <= 4 ? 7 : 4.2;
    const gap = count <= 4 ? 2.5 : 1.3;
    const totalW = cols * cell + (cols - 1) * gap;
    const totalH = rows * cell + (rows - 1) * gap;
    const startX = (24 - totalW) / 2;
    const startY = (24 - totalH) / 2;
    return (
      <svg key={key} {...commonProps}>
        {Array.from({ length: count }).map((_, idx) => {
          const r = Math.floor(idx / cols);
          const c = idx % cols;
          return (
            <rect
              key={idx}
              x={startX + c * (cell + gap)}
              y={startY + r * (cell + gap)}
              width={cell}
              height={cell}
              rx={1}
              fill={fill}
            />
          );
        })}
      </svg>
    );
  }

  // Progression inside a single box (empty -> dot -> + -> ×)
  if (token.startsWith('box-')) {
    const mode = token.slice(4);
    return (
      <svg key={key} {...commonProps}>
        <rect x="3" y="3" width="18" height="18" rx="2" fill={emptyFill} stroke={stroke} strokeWidth="2" />
        {mode === 'dot' && <circle cx="12" cy="12" r="2.6" fill={fill} />}
        {mode === 'plus' && (
          <>
            <line x1="12" y1="5" x2="12" y2="19" stroke={stroke} strokeWidth="2" />
            <line x1="5" y1="12" x2="19" y2="12" stroke={stroke} strokeWidth="2" />
          </>
        )}
        {mode === 'x' && (
          <>
            <line x1="5" y1="5" x2="19" y2="19" stroke={stroke} strokeWidth="2" />
            <line x1="19" y1="5" x2="5" y2="19" stroke={stroke} strokeWidth="2" />
          </>
        )}
      </svg>
    );
  }

  // Quarter-filled progression box (0..3)
  if (token.startsWith('qbox-')) {
    const q = Number(token.slice(5)) || 0;
    return (
      <svg key={key} {...commonProps}>
        <rect x="3" y="3" width="18" height="18" rx="2" fill={emptyFill} stroke={stroke} strokeWidth="2" />
        {q >= 1 && <rect x="12" y="3" width="9" height="9" fill={fill} />}
        {q >= 2 && <rect x="12" y="12" width="9" height="9" fill={fill} />}
        {q >= 3 && <rect x="3" y="12" width="9" height="9" fill={fill} />}
        <line x1="12" y1="3" x2="12" y2="21" stroke={stroke} strokeWidth="1" strokeOpacity="0.35" />
        <line x1="3" y1="12" x2="21" y2="12" stroke={stroke} strokeWidth="1" strokeOpacity="0.35" />
      </svg>
    );
  }

  switch (token) {
    // Lingkaran
    case '○':
      return (
        <svg key={key} {...commonProps}>
          <circle cx="12" cy="12" r="8.5" fill={emptyFill} stroke={stroke} strokeWidth="2" />
        </svg>
      );
    case '●':
      return (
        <svg key={key} {...commonProps}>
          <circle cx="12" cy="12" r="8.5" fill={fill} stroke={stroke} strokeWidth="2" />
        </svg>
      );
    case '◔':
      return (
        <svg key={key} {...commonProps}>
          <circle cx="12" cy="12" r="8.5" fill={emptyFill} stroke={stroke} strokeWidth="2" />
          <path d="M12,12 L12,3.5 A8.5,8.5 0 0,1 20.5,12 Z" fill={fill} />
        </svg>
      );
    case '◑':
      return (
        <svg key={key} {...commonProps}>
          <circle cx="12" cy="12" r="8.5" fill={emptyFill} stroke={stroke} strokeWidth="2" />
          <path d="M12,3.5 A8.5,8.5 0 0,1 12,20.5 Z" fill={fill} />
        </svg>
      );
    case '◐':
      return (
        <svg key={key} {...commonProps}>
          <circle cx="12" cy="12" r="8.5" fill={emptyFill} stroke={stroke} strokeWidth="2" />
          <path d="M12,3.5 A8.5,8.5 0 0,0 12,20.5 Z" fill={fill} />
        </svg>
      );
    case '◕':
      return (
        <svg key={key} {...commonProps}>
          <circle cx="12" cy="12" r="8.5" fill={emptyFill} stroke={stroke} strokeWidth="2" />
          <path d="M12,12 L12,3.5 A8.5,8.5 0 1,1 3.5,12 Z" fill={fill} />
        </svg>
      );
    case '◍':
      return (
        <svg key={key} {...commonProps}>
          <circle cx="12" cy="12" r="8.5" fill={emptyFill} stroke={stroke} strokeWidth="2" />
          <circle cx="12" cy="12" r="4.5" fill="none" stroke={stroke} strokeWidth="1.8" strokeDasharray="2.5 2" />
        </svg>
      );
    case '◉':
      return (
        <svg key={key} {...commonProps}>
          <circle cx="12" cy="12" r="8.5" fill={emptyFill} stroke={stroke} strokeWidth="2" />
          <circle cx="12" cy="12" r="4.2" fill={fill} />
        </svg>
      );
    case '◌':
      return (
        <svg key={key} {...commonProps}>
          <circle cx="12" cy="12" r="8.5" fill={emptyFill} stroke={stroke} strokeWidth="2" strokeDasharray="3.5 2.5" />
        </svg>
      );

    // Busur 1/4 lingkaran (JAL-P9-TIU-34)
    case '◜':
      return (
        <svg key={key} {...commonProps}>
          <circle cx="12" cy="12" r="8.5" fill="none" stroke={stroke} strokeOpacity="0.2" strokeWidth="1.5" />
          <path d="M3.5,12 A8.5,8.5 0 0,1 12,3.5" fill="none" stroke={stroke} strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case '◝':
      return (
        <svg key={key} {...commonProps}>
          <circle cx="12" cy="12" r="8.5" fill="none" stroke={stroke} strokeOpacity="0.2" strokeWidth="1.5" />
          <path d="M12,3.5 A8.5,8.5 0 0,1 20.5,12" fill="none" stroke={stroke} strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case '◞':
      return (
        <svg key={key} {...commonProps}>
          <circle cx="12" cy="12" r="8.5" fill="none" stroke={stroke} strokeOpacity="0.2" strokeWidth="1.5" />
          <path d="M20.5,12 A8.5,8.5 0 0,1 12,20.5" fill="none" stroke={stroke} strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case '◟':
      return (
        <svg key={key} {...commonProps}>
          <circle cx="12" cy="12" r="8.5" fill="none" stroke={stroke} strokeOpacity="0.2" strokeWidth="1.5" />
          <path d="M12,20.5 A8.5,8.5 0 0,1 3.5,12" fill="none" stroke={stroke} strokeWidth="3" strokeLinecap="round" />
        </svg>
      );

    // Persegi & Kotak Terarsir
    case '□':
      return (
        <svg key={key} {...commonProps}>
          <rect x="4" y="4" width="16" height="16" rx="1.5" fill={emptyFill} stroke={stroke} strokeWidth="2" />
        </svg>
      );
    case '■':
    case '⬛':
      return (
        <svg key={key} {...commonProps}>
          <rect x="4" y="4" width="16" height="16" rx="1.5" fill={fill} stroke={stroke} strokeWidth="2" />
        </svg>
      );
    case '▪':
      return (
        <svg key={key} {...commonProps}>
          <rect x="7" y="7" width="10" height="10" rx="1.5" fill={fill} stroke={stroke} strokeWidth="1.8" />
        </svg>
      );
    case '◧':
      return (
        <svg key={key} {...commonProps}>
          <rect x="4" y="4" width="16" height="16" rx="1" fill={emptyFill} stroke={stroke} strokeWidth="2" />
          <rect x="4" y="4" width="8" height="16" fill={fill} />
        </svg>
      );
    case '◨':
      return (
        <svg key={key} {...commonProps}>
          <rect x="4" y="4" width="16" height="16" rx="1" fill={emptyFill} stroke={stroke} strokeWidth="2" />
          <rect x="12" y="4" width="8" height="16" fill={fill} />
        </svg>
      );
    case '⬒':
      return (
        <svg key={key} {...commonProps}>
          <rect x="4" y="4" width="16" height="16" rx="1" fill={emptyFill} stroke={stroke} strokeWidth="2" />
          <rect x="4" y="4" width="16" height="8" fill={fill} />
        </svg>
      );
    case '⬓':
      return (
        <svg key={key} {...commonProps}>
          <rect x="4" y="4" width="16" height="16" rx="1" fill={emptyFill} stroke={stroke} strokeWidth="2" />
          <rect x="4" y="12" width="16" height="8" fill={fill} />
        </svg>
      );
    case '◩':
      return (
        <svg key={key} {...commonProps}>
          <rect x="4" y="4" width="16" height="16" rx="1" fill={emptyFill} stroke={stroke} strokeWidth="2" />
          <polygon points="4,4 20,4 4,20" fill={fill} />
        </svg>
      );
    case '◪':
      return (
        <svg key={key} {...commonProps}>
          <rect x="4" y="4" width="16" height="16" rx="1" fill={emptyFill} stroke={stroke} strokeWidth="2" />
          <polygon points="20,4 20,20 4,20" fill={fill} />
        </svg>
      );
    case '◫':
      return (
        <svg key={key} {...commonProps}>
          <rect x="4" y="4" width="16" height="16" rx="1" fill={emptyFill} stroke={stroke} strokeWidth="2" />
          <line x1="12" y1="4" x2="12" y2="20" stroke={stroke} strokeWidth="2" />
        </svg>
      );
    case '◘':
      return (
        <svg key={key} {...commonProps}>
          <rect x="4" y="4" width="16" height="16" rx="1" fill={fill} stroke={stroke} strokeWidth="2" />
          <circle cx="12" cy="12" r="4" fill={emptyFill} />
        </svg>
      );

    // Segitiga Arah & Segitiga Siku-Siku
    case '▲':
      return (
        <svg key={key} {...commonProps}>
          <polygon points="12,4 20.5,19 3.5,19" fill={fill} stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
        </svg>
      );
    case '△':
      return (
        <svg key={key} {...commonProps}>
          <polygon points="12,4 20.5,19 3.5,19" fill={emptyFill} stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
        </svg>
      );
    case '▼':
      return (
        <svg key={key} {...commonProps}>
          <polygon points="3.5,5 20.5,5 12,20" fill={fill} stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
        </svg>
      );
    case '▽':
      return (
        <svg key={key} {...commonProps}>
          <polygon points="3.5,5 20.5,5 12,20" fill={emptyFill} stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
        </svg>
      );
    case '▶':
      return (
        <svg key={key} {...commonProps}>
          <polygon points="5,4 20,12 5,20" fill={fill} stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
        </svg>
      );
    case '◀':
      return (
        <svg key={key} {...commonProps}>
          <polygon points="19,4 4,12 19,20" fill={fill} stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
        </svg>
      );
    case '◁':
      return (
        <svg key={key} {...commonProps}>
          <polygon points="19,4 4,12 19,20" fill={emptyFill} stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
        </svg>
      );
    case '◺':
      return (
        <svg key={key} {...commonProps}>
          <polygon points="4,4 4,20 20,20" fill={emptyFill} stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
        </svg>
      );
    case '◹':
      return (
        <svg key={key} {...commonProps}>
          <polygon points="4,4 20,4 20,20" fill={emptyFill} stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
        </svg>
      );
    case '◸':
      return (
        <svg key={key} {...commonProps}>
          <polygon points="4,4 20,4 4,20" fill={emptyFill} stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
        </svg>
      );
    case '◿':
      return (
        <svg key={key} {...commonProps}>
          <polygon points="20,4 20,20 4,20" fill={emptyFill} stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
        </svg>
      );
    case '◢':
      return (
        <svg key={key} {...commonProps}>
          <polygon points="20,4 20,20 4,20" fill={fill} stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
        </svg>
      );
    case '◣':
      return (
        <svg key={key} {...commonProps}>
          <polygon points="4,4 4,20 20,20" fill={fill} stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
        </svg>
      );
    case '◤':
      return (
        <svg key={key} {...commonProps}>
          <polygon points="4,4 20,4 4,20" fill={fill} stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
        </svg>
      );
    case '◥':
      return (
        <svg key={key} {...commonProps}>
          <polygon points="4,4 20,4 20,20" fill={fill} stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
        </svg>
      );

    // Belah ketupat, Bintang, Segi Lima, Segi Enam
    case '◆':
      return (
        <svg key={key} {...commonProps}>
          <polygon points="12,3 21,12 12,21 3,12" fill={fill} stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
        </svg>
      );
    case '◇':
      return (
        <svg key={key} {...commonProps}>
          <polygon points="12,3 21,12 12,21 3,12" fill={emptyFill} stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
        </svg>
      );
    case '★':
      return (
        <svg key={key} {...commonProps}>
          <polygon
            points="12,2.5 14.9,8.6 21.5,9.5 16.7,14.1 17.9,20.7 12,17.5 6.1,20.7 7.3,14.1 2.5,9.5 9.1,8.6"
            fill={fill}
            stroke={stroke}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        </svg>
      );
    case '☆':
      return (
        <svg key={key} {...commonProps}>
          <polygon
            points="12,2.5 14.9,8.6 21.5,9.5 16.7,14.1 17.9,20.7 12,17.5 6.1,20.7 7.3,14.1 2.5,9.5 9.1,8.6"
            fill={emptyFill}
            stroke={stroke}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </svg>
      );
    case '⬠':
      return (
        <svg key={key} {...commonProps}>
          <polygon points="12,3 20.6,9.2 17.3,19.3 6.7,19.3 3.4,9.2" fill={emptyFill} stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
        </svg>
      );
    case '⬡':
      return (
        <svg key={key} {...commonProps}>
          <polygon points="12,3 19.8,7.5 19.8,16.5 12,21 4.2,16.5 4.2,7.5" fill={emptyFill} stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
        </svg>
      );

    // Anak Panah (8 arah mata angin kelipatan 45°)
    case '↑':
    case '↗':
    case '→':
    case '↘':
    case '↓':
    case '↙':
    case '←':
    case '↖': {
      const degMap: Record<string, number> = {
        '↑': 0,
        '↗': 45,
        '→': 90,
        '↘': 135,
        '↓': 180,
        '↙': 225,
        '←': 270,
        '↖': 315,
      };
      const deg = degMap[token] ?? 0;
      return (
        <svg key={key} {...commonProps}>
          <g transform={`rotate(${deg} 12 12)`}>
            <line x1="12" y1="19" x2="12" y2="5.5" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" />
            <polyline
              points="7.5,9.8 12,5 16.5,9.8"
              fill="none"
              stroke={stroke}
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        </svg>
      );
    }

    default:
      return (
        <span key={key} className="font-mono text-sm font-bold">
          {token}
        </span>
      );
  }
}

function renderTokenCluster(token: string, size: number, theme: 'light' | 'dark') {
  const stroke = theme === 'dark' ? '#e2e8f0' : '#0f172a';
  const fill = theme === 'dark' ? '#38bdf8' : '#0f172a';
  const emptyFill = theme === 'dark' ? '#0f172a' : '#ffffff';

  if (token.startsWith('sq-') || token.startsWith('box-') || token.startsWith('qbox-')) {
    return renderSingleSvgSymbol(token, size, stroke, fill, emptyFill);
  }

  const chars = Array.from(token);
  const symbolSize = chars.length >= 4 ? Math.max(14, size - 7) : chars.length >= 2 ? Math.max(16, size - 4) : size;
  return (
    <div className="flex items-center justify-center gap-0.5 flex-wrap">
      {chars.map((ch, idx) => renderSingleSvgSymbol(ch, symbolSize, stroke, fill, emptyFill, idx))}
    </div>
  );
}

/**
 * Panel diagram SVG untuk soal TIU Figural Serial & Analogi.
 */
export function FiguralDiagram({ questionId, theme = 'light' }: FiguralDiagramProps) {
  const spec = FIGURAL_PROMPT_SPECS[questionId];
  if (!spec) return null;

  const isDark = theme === 'dark';
  const containerClass = isDark
    ? 'rounded-xl border border-slate-700/80 bg-[#0b1120]/90 p-3'
    : 'rounded-xl border-2 border-slate-200 bg-slate-50 p-3';
  const boxClass = isDark
    ? 'min-w-[48px] min-h-[46px] px-2 py-1.5 rounded-lg border border-slate-700 bg-[#131c31] flex items-center justify-center'
    : 'min-w-[48px] min-h-[46px] px-2 py-1.5 rounded-lg border border-slate-300 bg-white flex items-center justify-center shadow-xs';
  const qBoxClass = isDark
    ? 'min-w-[48px] min-h-[46px] px-2.5 py-1.5 rounded-lg border-2 border-dashed border-amber-400/70 bg-amber-500/10 flex items-center justify-center font-display font-black text-lg text-amber-300'
    : 'min-w-[48px] min-h-[46px] px-2.5 py-1.5 rounded-lg border-2 border-dashed border-indigo-400 bg-indigo-50 flex items-center justify-center font-display font-black text-lg text-indigo-600';
  const labelClass = isDark
    ? 'text-[10px] font-extrabold uppercase tracking-wider text-sky-300 mb-2'
    : 'text-[10px] font-extrabold uppercase tracking-wider text-indigo-600 mb-2';
  const sepClass = isDark ? 'text-slate-500 font-black text-xs px-0.5' : 'text-slate-400 font-black text-xs px-0.5';

  if (spec.kind === 'sequence') {
    return (
      <div className={containerClass}>
        {spec.label && <p className={labelClass}>{spec.label}</p>}
        <div className="flex items-center flex-wrap gap-1.5 sm:gap-2">
          {spec.steps.map((step, i) => (
            <div key={i} className="flex items-center gap-1.5 sm:gap-2">
              <div className={boxClass}>{renderTokenCluster(step, 26, theme)}</div>
              <span className={sepClass}>→</span>
            </div>
          ))}
          <div className={qBoxClass} aria-label="Gambar yang dicari">
            ?
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={containerClass}>
      {spec.label && <p className={labelClass}>{spec.label}</p>}
      <div className="flex items-center flex-wrap gap-1.5 sm:gap-2">
        <div className={boxClass}>{renderTokenCluster(spec.a, 28, theme)}</div>
        <span className={sepClass}>→</span>
        <div className={boxClass}>{renderTokenCluster(spec.b, 28, theme)}</div>
        <span className={`${sepClass} mx-1`}>::</span>
        <div className={boxClass}>{renderTokenCluster(spec.c, 28, theme)}</div>
        <span className={sepClass}>→</span>
        <div className={qBoxClass} aria-label="Pasangan yang dicari">
          ?
        </div>
      </div>
    </div>
  );
}

/**
 * Merender simbol figur Unicode pada teks opsi A-E sebagai SVG tajam agar konsisten lintas perangkat.
 */
export function FiguralOptionText({ text, subkategori, theme = 'light' }: FiguralOptionTextProps) {
  if (!isFiguralSubcategory(subkategori)) {
    return <>{renderMathInline(text, 'fo')}</>;
  }

  const { symbols, caption } = parseOptionSymbols(text);
  if (symbols.length === 0) {
    return <>{renderMathInline(text, 'fo')}</>;
  }

  const stroke = theme === 'dark' ? '#e2e8f0' : '#0f172a';
  const fill = theme === 'dark' ? '#38bdf8' : '#0f172a';
  const emptyFill = theme === 'dark' ? '#0f172a' : '#ffffff';

  return (
    <span className="inline-flex items-center flex-wrap gap-1.5">
      <span className="inline-flex items-center gap-1">
        {symbols.map((sym, idx) => renderSingleSvgSymbol(sym, 20, stroke, fill, emptyFill, idx))}
      </span>
      {caption && <span>{renderMathInline(caption, 'foc')}</span>}
    </span>
  );
}
