import { describe, expect, it } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import RichMathText, { renderMathInline } from '@/components/RichMathText';
import { FiguralOptionText } from '@/components/FiguralVisual';
import questionsData from '@/data/questions.json';
import type { Question } from '@/lib/types';

const allQuestions = questionsData as Question[];

describe('RichMathText & normalized question bank quality', () => {
  it('renders Operasi Pecahan #11 Konteks Soal with stacked fractions and preserves answer 6,5', () => {
    const q = allQuestions.find((item) => item.id === 'TGR-TIU-HITUNG-CEPAT-OPERASI-PECAHAN-1-30-SOAL-SAHATU-V1-0-011');
    expect(q).toBeDefined();
    expect(q!.jawaban).toBe('E');
    expect(q!.pembahasan).toContain('5 1/4 ÷ 3,5 + 3 × 1 2/3');
    expect(q!.pembahasan).not.toContain('¹');
    expect(q!.pembahasan).not.toContain('²');
    expect(q!.pembahasan).not.toContain('Operasi Pecahan #1');
    expect(q!.langkahHitung).toContain('(6,5)');

    const html = renderToStaticMarkup(React.createElement(RichMathText, { text: q!.pembahasan }));
    expect(html).toContain('aria-label="1 per 4"');
    expect(html).toContain('aria-label="2 per 3"');
    expect(html).toContain('3,5');
    expect(html).toContain('6,5');
  });

  it('renders Pola Bilangan n=85 step 4 on separate readable lines and preserves 521', () => {
    const q = allQuestions.find((item) => item.id === 'TGR-TIU-POLA-BILANGAN-SUKU-KE-N-1-028');
    expect(q).toBeDefined();
    expect(q!.jawaban).toBe('C');
    expect(q!.pembahasan).toContain('4. Masukkan n = 85:\nx = 85 × 6 + 11\n85 × 6 bisa dipecah: 80 × 6 + 5 × 6 = 480 + 30 = 510\nx = 510 + 11 = 521\nCek dengan Cara 2:');
    expect(q!.pembahasan).not.toContain('𝑥');
    expect(q!.pembahasan).not.toContain('✓ ✗');
    expect(q!.pembahasan).not.toContain('Pola Bilangan (Suku ke-n) #1');

    const html = renderToStaticMarkup(React.createElement(RichMathText, { text: q!.pembahasan }));
    expect(html).toContain('whitespace-pre-line');
    expect(html).toContain('521');
  });

  it('renders roots with small superscript index and powers as real <sup> elements', () => {
    const rootHtml = renderToStaticMarkup(React.createElement('span', null, renderMathInline('2akar2 + ³√8', 'r')));
    expect(rootHtml).toContain('aria-label="akar pangkat 2 dari 2"');
    expect(rootHtml).toContain('aria-label="akar pangkat 3 dari 8"');
    expect(rootHtml).toContain('<sup');

    const powHtml = renderToStaticMarkup(React.createElement('span', null, renderMathInline('2^2 + x^2 + U_n', 'p')));
    expect(powHtml).toContain('<sup');
    expect(powHtml).toContain('<sub');

    const fallbackHtml = renderToStaticMarkup(React.createElement('span', null, renderMathInline('5 ¹ 4 + 1 ² 3', 'f')));
    expect(fallbackHtml).toContain('aria-label="1 per 4"');
    expect(fallbackHtml).toContain('aria-label="2 per 3"');

    const optHtml = renderToStaticMarkup(
      React.createElement(FiguralOptionText, { text: '1 2/3 + 2akar2 + x^2', subkategori: 'Operasi Pecahan', theme: 'light' })
    );
    expect(optHtml).toContain('aria-label="2 per 3"');
    expect(optHtml).toContain('aria-label="akar pangkat 2 dari 2"');
    expect(optHtml).toContain('<sup');
  });
});
