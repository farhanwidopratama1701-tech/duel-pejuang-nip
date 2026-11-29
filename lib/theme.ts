// lib/theme.ts
// Shared Duolingo × Mobile Legends Esports design tokens for Duel Pejuang NIP

export const THEME = {
  // Surfaces
  bg: '#0b1120',         // midnight esports canvas
  surface: '#131c31',    // primary card surface
  tile: '#1b2640',       // elevated nested tile
  border: '#263453',     // crisp 1px structural border
  borderStrong: '#33466d',

  // Text
  text: '#f8fafc',       // crisp primary white
  muted: '#94a3b8',      // readable secondary slate
  dim: '#64748b',

  // Tactile Duolingo × MLBB Action Colors (fill + 4px bottom lip)
  green: '#22c55e',
  greenLip: '#15803d',

  gold: '#f59e0b',
  goldLip: '#b45309',

  sky: '#0ea5e9',
  skyLip: '#0369a1',

  red: '#ef4444',
  redLip: '#b91c1c',

  violet: '#8b5cf6',
  violetLip: '#6d28d9',

  // Paper surface (for high-readability QuestionCard)
  paper: '#ffffff',
  paperSoft: '#f8fafc',
  paperInk: '#0f172a',
  paperMuted: '#475569',
  paperBorder: '#cbd5e1',
} as const;
