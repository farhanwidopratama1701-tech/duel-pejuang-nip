const TOKEN_PATTERN = /(?:\d+(?:\.\d*)?|\.\d+)|[()+\-*/%^√]/g;

export type CalculatorExpressionNode =
  | { kind: 'number'; value: string }
  | { kind: 'group'; value: CalculatorExpressionNode }
  | { kind: 'unary'; operator: '+' | '-' | '√'; value: CalculatorExpressionNode }
  | { kind: 'percent'; value: CalculatorExpressionNode }
  | { kind: 'binary'; operator: '+' | '-' | '*' | '/' | '^'; left: CalculatorExpressionNode; right: CalculatorExpressionNode };

/** Parse arithmetic into a safe expression tree, shared by evaluation and MathML rendering. */
export function parseCalculatorExpression(expression: string): CalculatorExpressionNode {
  const normalized = expression.replace(/[×x]/gi, '*').replace(/÷/g, '/').replace(/−/g, '-');
  const tokens = normalized.match(TOKEN_PATTERN) ?? [];
  const compact = normalized.replace(/\s/g, '');

  if (!tokens.length || tokens.join('') !== compact) {
    throw new Error('Ekspresi tidak valid');
  }

  let cursor = 0;
  const peek = () => tokens[cursor];
  const take = () => tokens[cursor++];

  const parsePrimary = (): CalculatorExpressionNode => {
    const token = take();
    if (!token) throw new Error('Angka belum lengkap');

    if (token === '(') {
      const value = parseAddSub();
      if (take() !== ')') throw new Error('Kurung belum lengkap');
      return { kind: 'group', value };
    }

    if (!Number.isFinite(Number(token))) throw new Error('Angka tidak valid');
    return { kind: 'number', value: token };
  };

  const parsePower = (): CalculatorExpressionNode => {
    const base = parsePrimary();
    if (peek() !== '^') return base;
    take();
    return { kind: 'binary', operator: '^', left: base, right: parseUnary() };
  };

  const parseUnary = (): CalculatorExpressionNode => {
    const token = peek();
    if (token === '+') {
      take();
      return { kind: 'unary', operator: '+', value: parseUnary() };
    }
    if (token === '-') {
      take();
      return { kind: 'unary', operator: '-', value: parseUnary() };
    }
    if (token === '√') {
      take();
      return { kind: 'unary', operator: '√', value: parseUnary() };
    }

    let value = parsePower();
    if (peek() === '%') {
      take();
      value = { kind: 'percent', value };
    }
    return value;
  };

  const parseMultiplyDivide = (): CalculatorExpressionNode => {
    let value = parseUnary();
    while (peek() === '*' || peek() === '/') {
      const operator = take();
      const right = parseUnary();
      value = { kind: 'binary', operator: operator as '*' | '/', left: value, right };
    }
    return value;
  };

  const parseAddSub = (): CalculatorExpressionNode => {
    let value = parseMultiplyDivide();
    while (peek() === '+' || peek() === '-') {
      const operator = take();
      const right = parseMultiplyDivide();
      value = { kind: 'binary', operator: operator as '+' | '-', left: value, right };
    }
    return value;
  };

  const tree = parseAddSub();
  if (cursor < tokens.length) throw new Error('Ekspresi tidak valid');
  return tree;
}

function evaluateNode(node: CalculatorExpressionNode): number {
  if (node.kind === 'number') return Number(node.value);
  if (node.kind === 'group') return evaluateNode(node.value);
  if (node.kind === 'percent') return evaluateNode(node.value) / 100;
  if (node.kind === 'unary') {
    const value = evaluateNode(node.value);
    if (node.operator === '-') return -value;
    if (node.operator === '√') return Math.sqrt(value);
    return value;
  }

  const left = evaluateNode(node.left);
  const right = evaluateNode(node.right);
  if (node.operator === '/' && right === 0) throw new Error('Tidak bisa membagi dengan nol');
  if (node.operator === '+') return left + right;
  if (node.operator === '-') return left - right;
  if (node.operator === '*') return left * right;
  if (node.operator === '/') return left / right;
  return left ** right;
}

/** Evaluate arithmetic without executing JavaScript. */
export function evaluateCalculatorExpression(expression: string): number {
  const result = evaluateNode(parseCalculatorExpression(expression));
  if (!Number.isFinite(result)) throw new Error('Hasil di luar jangkauan');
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
