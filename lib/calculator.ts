const TOKEN_PATTERN = /(?:\d+(?:\.\d*)?|\.\d+)|[()+\-*/%^√]/g;

/** Evaluate a basic arithmetic expression without executing JavaScript. */
export function evaluateCalculatorExpression(expression: string): number {
  const normalized = expression.replace(/[×x]/gi, '*').replace(/÷/g, '/').replace(/−/g, '-');
  const tokens = normalized.match(TOKEN_PATTERN) ?? [];
  const compact = normalized.replace(/\s/g, '');

  if (!tokens.length || tokens.join('') !== compact) {
    throw new Error('Ekspresi tidak valid');
  }

  let cursor = 0;
  const peek = () => tokens[cursor];
  const take = () => tokens[cursor++];

  const parsePrimary = (): number => {
    const token = take();
    if (!token) throw new Error('Angka belum lengkap');

    if (token === '(') {
      const value = parseAddSub();
      if (take() !== ')') throw new Error('Kurung belum lengkap');
      return value;
    }

    const value = Number(token);
    if (!Number.isFinite(value)) throw new Error('Angka tidak valid');
    return value;
  };

  const parsePower = (): number => {
    const base = parsePrimary();
    if (peek() !== '^') return base;
    take();
    return base ** parseUnary();
  };

  const parseUnary = (): number => {
    const token = peek();
    if (token === '+') {
      take();
      return parseUnary();
    }
    if (token === '-') {
      take();
      return -parseUnary();
    }
    if (token === '√') {
      take();
      return Math.sqrt(parseUnary());
    }

    let value = parsePower();
    if (peek() === '%') {
      take();
      value /= 100;
    }
    return value;
  };

  const parseMultiplyDivide = (): number => {
    let value = parseUnary();
    while (peek() === '*' || peek() === '/') {
      const operator = take();
      const right = parseUnary();
      if (operator === '/' && right === 0) {
        throw new Error('Tidak bisa membagi dengan nol');
      }
      if (operator === '*') value *= right;
      if (operator === '/') value /= right;
    }
    return value;
  };

  const parseAddSub = (): number => {
    let value = parseMultiplyDivide();
    while (peek() === '+' || peek() === '-') {
      const operator = take();
      const right = parseMultiplyDivide();
      value = operator === '+' ? value + right : value - right;
    }
    return value;
  };

  const result = parseAddSub();
  if (cursor < tokens.length || !Number.isFinite(result)) {
    throw new Error(Number.isFinite(result) ? 'Ekspresi tidak valid' : 'Hasil di luar jangkauan');
  }
  return result;
}

export function formatCalculatorNumber(value: number): string {
  if (!Number.isFinite(value)) return 'Error';
  const rounded = Number(value.toPrecision(12));
  return new Intl.NumberFormat('id-ID', { maximumFractionDigits: 10 }).format(rounded);
}

export type PercentageMode = 'of' | 'ratio' | 'change';

export function calculatePercentage(mode: PercentageMode, first: number, second: number): number {
  if (!Number.isFinite(first) || !Number.isFinite(second)) throw new Error('Masukkan angka yang valid');
  if (mode === 'of') return (first / 100) * second;
  if (mode === 'ratio') {
    if (second === 0) throw new Error('Nilai total tidak boleh 0');
    return (first / second) * 100;
  }
  if (first === 0) throw new Error('Nilai awal tidak boleh 0');
  return ((second - first) / Math.abs(first)) * 100;
}
