import { describe, it, expect } from 'vitest';
import questionsData from '@/data/questions.json';
import {
  FIGURAL_PROMPT_SPECS,
  isFiguralSubcategory,
  parseOptionSymbols,
} from '@/lib/figuralSpec';
import type { Question } from '@/lib/types';

const questions = questionsData as Question[];

describe('figural visual coverage & parser', () => {
  it('registers visual SVG diagram specs for all Figural Serial & Analogi questions', () => {
    const serialAndAnalogi = questions.filter((q) =>
      /figural\s+(serial|analogi)/i.test(q.subkategori || '')
    );
    expect(serialAndAnalogi.length).toBeGreaterThanOrEqual(26);

    for (const q of serialAndAnalogi) {
      const spec = FIGURAL_PROMPT_SPECS[q.id];
      expect(spec, `Missing figural diagram for ${q.id}`).toBeDefined();
      if (spec.kind === 'sequence') {
        expect(spec.steps.length).toBeGreaterThanOrEqual(3);
      } else {
        expect(spec.a).toBeTruthy();
        expect(spec.b).toBeTruthy();
        expect(spec.c).toBeTruthy();
      }
    }
  });

  it('separates geometric Unicode tokens from Indonesian captions in options', () => {
    expect(isFiguralSubcategory('Figural Ketidaksamaan')).toBe(true);
    expect(parseOptionSymbols('■ ■ □')).toEqual({ symbols: ['■', '■', '□'], caption: '' });
    expect(parseOptionSymbols('◺ segitiga siku-siku')).toEqual({
      symbols: ['◺'],
      caption: 'segitiga siku-siku',
    });
    expect(parseOptionSymbols('enam belas persegi')).toEqual({
      symbols: [],
      caption: 'enam belas persegi',
    });
  });
});
