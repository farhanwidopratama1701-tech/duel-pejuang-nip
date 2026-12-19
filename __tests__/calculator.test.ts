import { describe, expect, it } from 'vitest';
import { calculatePercentage, evaluateCalculatorExpression, formatCalculatorNumber, parseCalculatorExpression } from '@/lib/calculator';

describe('floating calculator arithmetic', () => {
  it('evaluates precedence, brackets, division, and powers', () => {
    expect(evaluateCalculatorExpression('(18 + 6) ÷ 3 × 2')).toBe(16);
    expect(evaluateCalculatorExpression('8÷2')).toBe(4);
    expect(evaluateCalculatorExpression('8/2')).toBe(4);
    expect(parseCalculatorExpression('8÷2')).toMatchObject({ kind: 'binary', operator: '÷' });
    expect(parseCalculatorExpression('8/2')).toMatchObject({ kind: 'binary', operator: '/' });
    expect(evaluateCalculatorExpression('2^3^2')).toBe(512);
    expect(evaluateCalculatorExpression('-2^2')).toBe(-4);
  });

  it('supports square roots, percentages, and percentage-of expressions', () => {
    expect(evaluateCalculatorExpression('√(144)')).toBe(12);
    expect(evaluateCalculatorExpression('20% × 150')).toBe(30);
    expect(evaluateCalculatorExpression('(3/8) × 100')).toBe(37.5);
  });

  it('rejects malformed expressions and division by zero', () => {
    expect(() => evaluateCalculatorExpression('1/0')).toThrow('Tidak bisa membagi dengan nol');
    expect(() => evaluateCalculatorExpression('(4 + 2')).toThrow('Kurung belum lengkap');
    expect(() => evaluateCalculatorExpression('2 + nope')).toThrow('Ekspresi tidak valid');
  });

  it('formats results with Indonesian separators', () => {
    expect(formatCalculatorNumber(1234.5)).toBe('1.234,5');
  });

  it('preserves fraction, exponent, and square-root structure for math display', () => {
    expect(parseCalculatorExpression('(1 + 2) / (3 + 4)')).toMatchObject({
      kind: 'binary', operator: '/',
      left: { kind: 'group' }, right: { kind: 'group' },
    });
    expect(parseCalculatorExpression('2^5')).toMatchObject({ kind: 'binary', operator: '^' });
    expect(parseCalculatorExpression('√(2^5)')).toMatchObject({
      kind: 'unary', operator: '√', value: { kind: 'group', value: { kind: 'binary', operator: '^' } },
    });
  });

  it('calculates percent-of, ratio, and increase/decrease', () => {
    expect(calculatePercentage('of', 25, 240)).toBe(60);
    expect(calculatePercentage('ratio', 18, 72)).toBe(25);
    expect(calculatePercentage('change', 80, 100)).toBe(25);
    expect(calculatePercentage('change', 100, 80)).toBe(-20);
    expect(() => calculatePercentage('ratio', 5, 0)).toThrow('Nilai total tidak boleh 0');
  });
});
