export type FiguralPromptSpec =
  | {
      kind: 'sequence';
      label?: string;
      steps: string[];
    }
  | {
      kind: 'analogy';
      label?: string;
      a: string;
      b: string;
      c: string;
    };

/**
 * Spesifikasi diagram visual SVG untuk seluruh soal TIU Figural Serial & Analogi
 * agar pola deret dan transformasi tampil lengkap tanpa bergantung gambar eksternal.
 */
export const FIGURAL_PROMPT_SPECS: Record<string, FiguralPromptSpec> = {
  'JAL-P1-TIU-33': {
    kind: 'sequence',
    label: 'Pola Deret Lingkaran',
    steps: ['○●', '○●●', '○●●●', '○●●●●'],
  },
  'JAL-P1-TIU-35': {
    kind: 'analogy',
    label: 'Analogi Perpindahan Arsiran',
    a: '◐',
    b: '◑',
    c: '◧',
  },
  'JAL-P2-TIU-32': {
    kind: 'sequence',
    label: 'Pola Deret Segitiga',
    steps: ['△', '△▽', '△▽△', '△▽△▽'],
  },
  'JAL-P2-TIU-33': {
    kind: 'sequence',
    label: 'Pola Rotasi Anak Panah',
    steps: ['↑', '↗', '→', '↘'],
  },
  'JAL-P2-TIU-35': {
    kind: 'analogy',
    label: 'Analogi Pembalikan Arah',
    a: '▲',
    b: '▼',
    c: '◀',
  },
  'JAL-P3-TIU-35': {
    kind: 'sequence',
    label: 'Pola Pergeseran Blok Kotak',
    steps: ['■□□', '■■□', '■■■', '□■■'],
  },
  'JAL-P4-TIU-34': {
    kind: 'analogy',
    label: 'Analogi Tukar Posisi Isi',
    a: '●○',
    b: '○●',
    c: '■□',
  },
  'JAL-P5-TIU-01': {
    kind: 'sequence',
    label: 'Pola Pengisian Seperempat Lingkaran',
    steps: ['○', '◔', '◑', '◕'],
  },
  'JAL-P5-TIU-02': {
    kind: 'sequence',
    label: 'Pola Rotasi 45° Searah Jarum Jam',
    steps: ['←', '↖', '↑', '↗'],
  },
  'JAL-P5-TIU-03': {
    kind: 'sequence',
    label: 'Pola Lipat Ganda Persegi',
    steps: ['sq-1', 'sq-2', 'sq-4', 'sq-8'],
  },
  'JAL-P5-TIU-04': {
    kind: 'sequence',
    label: 'Pola Susunan Bergantian',
    steps: ['▲△', '△▲', '▲△', '△▲'],
  },
  'JAL-P5-TIU-05': {
    kind: 'sequence',
    label: 'Pola Penambahan Elemen Dalam Kotak',
    steps: ['box-empty', 'box-dot', 'box-plus', 'box-x'],
  },
  'JAL-P5-TIU-10': {
    kind: 'analogy',
    label: 'Analogi Pencerminan Mendatar',
    a: '◤',
    b: '◥',
    c: '◣',
  },
  'JAL-P5-TIU-11': {
    kind: 'analogy',
    label: 'Analogi Inversi Isi Bangun',
    a: '■',
    b: '□',
    c: '●',
  },
  'JAL-P5-TIU-12': {
    kind: 'analogy',
    label: 'Analogi Penggandaan Elemen',
    a: '■',
    b: '■■',
    c: '▲',
  },
  'JAL-P5-TIU-13': {
    kind: 'analogy',
    label: 'Analogi Rotasi Arah 180°',
    a: '↑',
    b: '↓',
    c: '↗',
  },
  'JAL-P6-TIU-32': {
    kind: 'sequence',
    label: 'Pola Tiga Kotak Selang-Seling',
    steps: ['□■□', '■□■', '□■□', '■□■'],
  },
  'JAL-P6-TIU-33': {
    kind: 'sequence',
    label: 'Pola Deret Jumlah Lingkaran',
    steps: ['●', '●●', '●●●', '●●●●'],
  },
  'JAL-P6-TIU-34': {
    kind: 'analogy',
    label: 'Analogi Pembalikan Sisi Arsiran',
    a: '◧',
    b: '◨',
    c: '⬒',
  },
  'JAL-P7-TIU-32': {
    kind: 'sequence',
    label: 'Pola Rotasi 90° Searah Jarum Jam',
    steps: ['↑', '→', '↓', '←'],
  },
  'JAL-P7-TIU-33': {
    kind: 'sequence',
    label: 'Pola Deret Jumlah Segitiga',
    steps: ['▲', '▲▲', '▲▲▲'],
  },
  'JAL-P7-TIU-34': {
    kind: 'analogy',
    label: 'Analogi Pengisian Penuh',
    a: '□',
    b: '■',
    c: '○',
  },
  'JAL-P8-TIU-34': {
    kind: 'sequence',
    label: 'Pola Pergeseran Lingkaran Hitam',
    steps: ['●○○', '○●○', '○○●', '●○○'],
  },
  'JAL-P9-TIU-34': {
    kind: 'sequence',
    label: 'Pola Putaran Busur Lingkaran',
    steps: ['◜', '◝', '◞', '◟'],
  },
  'JAL-P9-TIU-35': {
    kind: 'analogy',
    label: 'Analogi Penambahan Kotak Hitam',
    a: '■□□□',
    b: '■■□□',
    c: '■■■□',
  },
  'JAL-P10-TIU-34': {
    kind: 'sequence',
    label: 'Pola Pengisian Seperempat Kotak',
    steps: ['qbox-0', 'qbox-1', 'qbox-2', 'qbox-3'],
  },
};

const FIGURAL_GLYPHS = new Set([
  '○', '●', '◔', '◑', '◕', '◐', '◍', '◉', '◌',
  '■', '□', '▪', '⬛', '◧', '◨', '⬒', '⬓', '◩', '◪', '◫', '◘',
  '▲', '△', '▼', '▽', '▶', '◀', '◁', '◺', '◹', '◸', '◿', '◢', '◣', '◤', '◥',
  '◆', '◇', '★', '☆', '⬠', '⬡',
  '↑', '↗', '→', '↘', '↓', '↙', '←', '↖',
  '◜', '◝', '◞', '◟',
]);

export function isFiguralSubcategory(subkategori: string): boolean {
  return /figural/i.test(subkategori || '');
}

/** Memisahkan cluster simbol geometris di awal teks opsi dari keterangan bahasa Indonesia */
export function parseOptionSymbols(text: string): { symbols: string[]; caption: string } {
  const chars = Array.from(text.trim());
  const symbols: string[] = [];
  let idx = 0;

  while (idx < chars.length) {
    const ch = chars[idx];
    if (FIGURAL_GLYPHS.has(ch)) {
      symbols.push(ch);
      idx += 1;
    } else if (ch === ' ' && symbols.length > 0) {
      // Lewati spasi antarsimbol bila karakter berikutnya masih simbol
      const next = chars[idx + 1];
      if (next && FIGURAL_GLYPHS.has(next)) {
        idx += 1;
      } else {
        idx += 1;
        break;
      }
    } else {
      break;
    }
  }

  return {
    symbols,
    caption: chars.slice(idx).join('').trim(),
  };
}
