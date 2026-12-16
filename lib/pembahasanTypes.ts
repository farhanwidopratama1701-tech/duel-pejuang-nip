/**
 * Structured Pembahasan Type Definitions
 *
 * Supports clean, formatted rendering of question explanations
 * with visual hierarchy, color coding, and mobile-friendly layout.
 */

export type VerdictType = 'best' | 'good' | 'ok' | 'poor' | 'worst';

export interface OptionAnalysis {
  /** Option letter: A, B, C, D, E */
  option: string;

  /** TKP score (1-5 points), null for TWK/TIU */
  score?: number | null;

  /** Original option text from pilihan */
  text: string;

  /** Detailed explanation of this option */
  analysis: string;

  /** Overall verdict classification */
  verdict: VerdictType;

  /** Positive aspects (bullet points) */
  strengths?: string[];

  /** Negative aspects (bullet points) */
  weaknesses?: string[];

  /** Focus/key point for this option (optional) */
  focus?: string;
}

export interface PembahasanStructured {
  /** Correct answer letter */
  correctAnswer: string;

  /** TKP score for correct answer (typically 5), null for TWK/TIU */
  correctScore?: number | null;

  /** Main reasoning why this answer is correct */
  correctReasoning: string;

  /** Analysis of all options (typically 5: A-E) */
  optionAnalyses: OptionAnalysis[];

  /** Summary takeaway / key lesson (optional) */
  keyLesson?: string;

  /** Related concepts for further study (optional) */
  relatedConcepts?: string[];

  /** Difficulty rating (optional, for future analytics) */
  difficulty?: 'easy' | 'medium' | 'hard';

  /** Migration metadata */
  _meta?: {
    parseMethod: 'regex' | 'manual' | 'ai';
    parseDate: string;
    confidence: number; // 0-100
  };
}

/**
 * Fallback parser result when structured data unavailable
 */
export interface PembahasanFallback {
  formatted: string; // Plain text with line breaks
  hasStructure: false;
}

/**
 * Union type for component props
 */
export type PembahasanData = PembahasanStructured | PembahasanFallback;

/**
 * Type guard to check if pembahasan is structured
 */
export function isPembahasanStructured(
  data: PembahasanData | null | undefined
): data is PembahasanStructured {
  return (
    data !== null &&
    data !== undefined &&
    'correctAnswer' in data &&
    'optionAnalyses' in data &&
    Array.isArray(data.optionAnalyses)
  );
}

/**
 * Verdict metadata for UI rendering
 */
export const VERDICT_CONFIG: Record<VerdictType, {
  label: string;
  color: string;
  bg: string;
  iconName: 'star' | 'thumbs-up' | 'thumbs-down' | 'circle';
}> = {
  best: {
    label: 'TERBAIK',
    color: 'text-amber-400',
    bg: 'bg-amber-500/20',
    iconName: 'star',
  },
  good: {
    label: 'BAIK',
    color: 'text-emerald-400',
    bg: 'bg-emerald-500/20',
    iconName: 'thumbs-up',
  },
  ok: {
    label: 'CUKUP',
    color: 'text-sky-400',
    bg: 'bg-sky-500/20',
    iconName: 'circle',
  },
  poor: {
    label: 'KURANG',
    color: 'text-orange-400',
    bg: 'bg-orange-500/20',
    iconName: 'thumbs-down',
  },
  worst: {
    label: 'BURUK',
    color: 'text-rose-400',
    bg: 'bg-rose-500/20',
    iconName: 'thumbs-down',
  },
};
