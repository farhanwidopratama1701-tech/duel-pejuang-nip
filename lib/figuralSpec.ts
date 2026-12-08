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
  'PNIP-TIU-FIG-01': {
    kind: 'sequence',
    label: 'Rotasi Panah 90° Searah Jarum Jam',
    steps: ['↑', '→', '↓', '←'],
  },
  'PNIP-TIU-FIG-02': {
    kind: 'sequence',
    label: 'Rotasi Panah 90° Berlawanan Jarum Jam',
    steps: ['↑', '←', '↓', '→'],
  },
  'PNIP-TIU-FIG-03': {
    kind: 'sequence',
    label: 'Siklus Pengisian Seperempat Lingkaran',
    steps: ['◔', '◑', '◕', '●'],
  },
  'PNIP-TIU-FIG-04': {
    kind: 'sequence',
    label: 'Pengisian Kuadran Kotak Bertahap',
    steps: ['qbox-0', 'qbox-1', 'qbox-2', 'qbox-3'],
  },
  'PNIP-TIU-FIG-05': {
    kind: 'sequence',
    label: 'Perkembangan Elemen Dalam Kotak',
    steps: ['box-empty', 'box-dot', 'box-plus', 'box-x'],
  },
  'PNIP-TIU-FIG-06': {
    kind: 'sequence',
    label: 'Rotasi Busur Kuadran Searah Jarum Jam',
    steps: ['◜', '◝', '◞', '◟'],
  },
  'PNIP-TIU-FIG-07': {
    kind: 'sequence',
    label: 'Putaran 90° Segitiga Hitam',
    steps: ['▲', '▶', '▼', '◀'],
  },
  'PNIP-TIU-FIG-08': {
    kind: 'sequence',
    label: 'Siklus Arsiran Kotak Kiri–Penuh–Kanan–Kosong',
    steps: ['□', '◧', '■', '◨'],
  },
  'PNIP-TIU-FIG-09': {
    kind: 'sequence',
    label: 'Penambahan Bertahap Lingkaran Hitam',
    steps: ['●', '●●', '●●●', '●●●●'],
  },
  'PNIP-TIU-FIG-10': {
    kind: 'sequence',
    label: 'Penggandaan Kotak ×2',
    steps: ['sq-1', 'sq-2', 'sq-4', 'sq-8'],
  },
  'PNIP-TIU-FIG-11': {
    kind: 'sequence',
    label: 'Rotasi Panah Diagonal 90° Searah Jarum Jam',
    steps: ['↗', '↘', '↙', '↖'],
  },
  'PNIP-TIU-FIG-12': {
    kind: 'sequence',
    label: 'Rotasi Setengah Arsiran Kotak 90°',
    steps: ['⬒', '◨', '⬓', '◧'],
  },
  'PNIP-TIU-FIG-13': {
    kind: 'sequence',
    label: 'Kombinasi Warna & Pembalikan Segitiga',
    steps: ['△', '▲', '▽', '▼'],
  },
  'PNIP-TIU-FIG-14': {
    kind: 'sequence',
    label: 'Tukar Posisi Dua Lingkaran',
    steps: ['○●', '●○', '○●', '●○'],
  },
  'PNIP-TIU-FIG-15': {
    kind: 'sequence',
    label: 'Pergeseran Bintang Penuh Ke Kanan',
    steps: ['★☆☆', '☆★☆', '☆☆★', '★☆☆'],
  },
  'PNIP-TIU-FIG-16': {
    kind: 'sequence',
    label: 'Pergeseran Kotak Terisi Siklis',
    steps: ['■□□', '□■□', '□□■', '■□□'],
  },
  'PNIP-TIU-FIG-17': {
    kind: 'sequence',
    label: 'Rotasi Sudut Siku-Siku 90° Searah Jarum Jam',
    steps: ['◺', '◸', '◹', '◿'],
  },
  'PNIP-TIU-FIG-18': {
    kind: 'sequence',
    label: 'Penambahan Bertahap Segitiga Hitam',
    steps: ['▲', '▲▲', '▲▲▲', '▲▲▲▲'],
  },
  'PNIP-TIU-FIG-19': {
    kind: 'analogy',
    label: 'Analogi Isi Bangun Datar',
    a: '□',
    b: '■',
    c: '△',
  },
  'PNIP-TIU-FIG-20': {
    kind: 'analogy',
    label: 'Analogi Pengosongan Isi Bangun',
    a: '●',
    b: '○',
    c: '■',
  },
  'PNIP-TIU-FIG-21': {
    kind: 'analogy',
    label: 'Analogi Pembalikan Sisi Arsiran Kiri–Kanan',
    a: '◧',
    b: '◨',
    c: '◐',
  },
  'PNIP-TIU-FIG-22': {
    kind: 'analogy',
    label: 'Analogi Pembalikan Vertikal Atas–Bawah',
    a: '⬒',
    b: '⬓',
    c: '▲',
  },
  'PNIP-TIU-FIG-23': {
    kind: 'analogy',
    label: 'Analogi Pencerminan Horizontal 180°',
    a: '▶',
    b: '◀',
    c: '→',
  },
  'PNIP-TIU-FIG-24': {
    kind: 'analogy',
    label: 'Analogi Rotasi 90° Searah Jarum Jam',
    a: '↑',
    b: '→',
    c: '◀',
  },
  'PNIP-TIU-FIG-25': {
    kind: 'analogy',
    label: 'Analogi Penggandaan Elemen (×2)',
    a: '■',
    b: '■■',
    c: '●',
  },
  'PNIP-TIU-FIG-26': {
    kind: 'analogy',
    label: 'Analogi Penyederhanaan Jumlah (3 → 1)',
    a: '▲▲▲',
    b: '▲',
    c: '■■■',
  },
  'PNIP-TIU-FIG-27': {
    kind: 'analogy',
    label: 'Analogi Pencerminan Horizontal Diagonal',
    a: '◩',
    b: '◪',
    c: '◺',
  },
  'PNIP-TIU-FIG-28': {
    kind: 'analogy',
    label: 'Analogi Pencerminan Busur Kiri ke Kanan',
    a: '◜',
    b: '◝',
    c: '◟',
  },
  'PNIP-TIU-FIG-29': {
    kind: 'analogy',
    label: 'Analogi Pengisian Bangun Poligon',
    a: '☆',
    b: '★',
    c: '◇',
  },
  'PNIP-TIU-FIG-30': {
    kind: 'analogy',
    label: 'Analogi Pertukaran Posisi Berpasangan',
    a: '●○',
    b: '○●',
    c: '■□',
  },
  'PNIP-TIU-FIG-31': {
    kind: 'analogy',
    label: 'Analogi Pembalikan Arah 180°',
    a: '↑',
    b: '↓',
    c: '↖',
  },
  'PNIP-TIU-FIG-32': {
    kind: 'analogy',
    label: 'Analogi Penambahan Titik/Elemen Pusat',
    a: '○',
    b: '◉',
    c: '□',
  },
  'PNIP-TIU-FIG-33': {
    kind: 'analogy',
    label: 'Analogi Putar 180° Sekaligus Balik Warna',
    a: '▲',
    b: '▽',
    c: '▶',
  },
  'PNIP-TIU-FIG-34': {
    kind: 'analogy',
    label: 'Analogi Penyempurnaan Arsiran (1/2 → Penuh)',
    a: '◧',
    b: '■',
    c: '◐',
  },
  'PNIP-TIU-FIG-35': {
    kind: 'analogy',
    label: 'Analogi Penambahan 1 Elemen Terarsir dari Kiri',
    a: '■□□',
    b: '■■□',
    c: '●○○',
  },
  'PNIP-TIU-FIG-36': {
    kind: 'analogy',
    label: 'Analogi Pencerminan Atas ke Bawah',
    a: '↗',
    b: '↘',
    c: '↖',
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
