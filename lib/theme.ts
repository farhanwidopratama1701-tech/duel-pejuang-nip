// lib/theme.ts
// Shared editorial tactile color tokens for Duel Pejuang NIP

export const THEME = {
  ink: '#0d0d14',        // near-black with subtle blue cast
  arenaBg: '#14141f',    // deep charcoal stage for live battle
  arenaCard: '#1d1d2b',  // elevated dark panel inside arena
  arenaLine: '#2d2d40',  // crisp hairline inside arena
  paper: '#f7f4ef',      // warm off-white canvas
  card: '#ffffff',       // crisp paper card
  red: '#e63329',        // bold red — primary action / attack / danger
  redDark: '#9e1c15',    // shadow lip for red buttons
  amber: '#f5a623',      // warm amber — energy / streak / TKP
  amberDark: '#a86b07',  // shadow lip for amber buttons
  teal: '#0d7377',       // deep teal — heal / calm / secondary
  tealDark: '#07484b',   // shadow lip for teal buttons
  muted: '#6b6b83',      // WCAG-readable muted text on warm paper
  arenaMuted: '#9999b3', // readable muted text on dark arena
  line: '#e2ddd8',       // warm hairline rule
} as const;
