const TOKEN_PATTERN = /(?:\d+(?:\.\d*)?|\.\d+)|sin⁻¹|cos⁻¹|tan⁻¹|sin|cos|tan|log|ln|π|e|[()+\-*/÷%^√!]/g;

export type CalculatorExpressionNode =
  | { kind: 'number'; value: string; start: number; end: number }
  | { kind: 'constant'; value: 'π' | 'e'; start: number; end: number }
  | { kind: 'function'; name: 'sin' | 'cos' | 'tan' | 'sin⁻¹' | 'cos⁻¹' | 'tan⁻¹' | 'log' | 'ln' | 'factorial'; value: CalculatorExpressionNode; start: number; end: number }
  | { kind: 'group'; value: CalculatorExpressionNode; start: number; end: number }
  | { kind: 'unary'; operator: '+' | '-' | '√'; value: CalculatorExpressionNode; start: number; end: number }
  | { kind: 'percent'; value: CalculatorExpressionNode; start: number; end: number }
  | { kind: 'binary'; operator: '+' | '-' | '*' | '/' | '÷' | '^'; left: CalculatorExpressionNode; right: CalculatorExpressionNode; start: number; end: number };

/** Parse arithmetic into a safe expression tree, shared by evaluation and MathML rendering. */
export function parseCalculatorExpression(expression: string): CalculatorExpressionNode {
  const normalized = expression.replace(/[×x]/gi, '*').replace(/−/g, '-');
  const tokens = normalized.match(TOKEN_PATTERN) ?? [];
  const tokenPositions = [...normalized.matchAll(TOKEN_PATTERN)].map((match) => ({ start: match.index ?? 0, end: (match.index ?? 0) + match[0].length }));
  const compact = normalized.replace(/\s/g, '');

  if (!tokens.length || tokens.join('') !== compact) {
    throw new Error('Ekspresi tidak valid');
  }

  let cursor = 0;
  const peek = () => tokens[cursor];
  const take = () => {
    const index = cursor++;
    return { token: tokens[index], ...tokenPositions[index] };
  };

  const parsePrimary = (): CalculatorExpressionNode => {
    const item = take();
    const token = item.token;
    if (!token) throw new Error('Angka belum lengkap');

    if (token === '(') {
      const value = parseAddSub();
      const close = take();
      if (close.token !== ')') throw new Error('Kurung belum lengkap');
      return { kind: 'group', value, start: item.start, end: close.end };
    }

    if (token === 'π' || token === 'e') return { kind: 'constant', value: token, start: item.start, end: item.end };
    if (['sin', 'cos', 'tan', 'sin⁻¹', 'cos⁻¹', 'tan⁻¹', 'log', 'ln'].includes(token)) {
      const open = take();
      if (open.token !== '(') throw new Error(`Gunakan ${token}(angka)`);
      const value = parseAddSub();
      const close = take();
      if (close.token !== ')') throw new Error('Kurung fungsi belum lengkap');
      return { kind: 'function', name: token as Extract<CalculatorExpressionNode, {kind:'function'}>['name'], value, start: item.start, end: close.end };
    }

    if (!Number.isFinite(Number(token))) throw new Error('Angka tidak valid');
    return { kind: 'number', value: token, start: item.start, end: item.end };
  };

  const parsePower = (): CalculatorExpressionNode => {
    const base = parsePrimary();
    if (peek() !== '^') return base;
    take();
    const right = parseUnary();
    return { kind: 'binary', operator: '^', left: base, right, start: base.start, end: right.end };
  };

  const parseUnary = (): CalculatorExpressionNode => {
    const token = peek();
    if (token === '+') {
      const op = take();
      const value = parseUnary();
      return { kind: 'unary', operator: '+', value, start: op.start, end: value.end };
    }
    if (token === '-') {
      const op = take();
      const value = parseUnary();
      return { kind: 'unary', operator: '-', value, start: op.start, end: value.end };
    }
    if (token === '√') {
      const op = take();
      const value = parseUnary();
      return { kind: 'unary', operator: '√', value, start: op.start, end: value.end };
    }

    let value = parsePower();
    if (peek() === '%') {
      const op = take();
      value = { kind: 'percent', value, start: value.start, end: op.end };
    }
    if (peek() === '!') {
      const op = take();
      value = { kind: 'function', name: 'factorial', value, start: value.start, end: op.end };
    }
    return value;
  };

  const parseMultiplyDivide = (): CalculatorExpressionNode => {
    let value = parseUnary();
    while (peek() === '*' || peek() === '/' || peek() === '÷') {
      const operator = take();
      const right = parseUnary();
      value = { kind: 'binary', operator: operator.token as '*' | '/' | '÷', left: value, right, start: value.start, end: right.end };
    }
    return value;
  };

  const parseAddSub = (): CalculatorExpressionNode => {
    let value = parseMultiplyDivide();
    while (peek() === '+' || peek() === '-') {
      const operator = take();
      const right = parseMultiplyDivide();
      value = { kind: 'binary', operator: operator.token as '+' | '-', left: value, right, start: value.start, end: right.end };
    }
    return value;
  };

  const tree = parseAddSub();
  if (cursor < tokens.length) throw new Error('Ekspresi tidak valid');
  return tree;
}

function evaluateNode(node: CalculatorExpressionNode, angleMode: 'deg' | 'rad'): number {
  if (node.kind === 'number') return Number(node.value);
  if (node.kind === 'constant') return node.value === 'π' ? Math.PI : Math.E;
  if (node.kind === 'group') return evaluateNode(node.value, angleMode);
  if (node.kind === 'percent') return evaluateNode(node.value, angleMode) / 100;
  if (node.kind === 'function') {
    const value = evaluateNode(node.value, angleMode);
    const radians = angleMode === 'deg' ? value * Math.PI / 180 : value;
    if ((node.name === 'sin' || node.name === 'cos' || node.name === 'tan') && angleMode === 'deg') {
      const normalized = Math.abs(radians) < 1e-12 ? 0 : radians;
      return node.name === 'sin' ? Math.sin(normalized) : node.name === 'cos' ? Math.cos(normalized) : Math.tan(normalized);
    }
    if (node.name === 'sin') return Math.sin(value);
    if (node.name === 'cos') return Math.cos(value);
    if (node.name === 'tan') return Math.tan(value);
    if (node.name === 'sin⁻¹') return Math.asin(value) * (angleMode === 'deg' ? 180 / Math.PI : 1);
    if (node.name === 'cos⁻¹') return Math.acos(value) * (angleMode === 'deg' ? 180 / Math.PI : 1);
    if (node.name === 'tan⁻¹') return Math.atan(value) * (angleMode === 'deg' ? 180 / Math.PI : 1);
    if (node.name === 'log') return Math.log10(value);
    if (node.name === 'ln') return Math.log(value);
    if (value < 0 || value > 170 || !Number.isInteger(value)) throw new Error('Faktorial hanya untuk bilangan bulat 0–170');
    let result = 1;
    for (let i = 2; i <= value; i += 1) result *= i;
    return result;
  }
  if (node.kind === 'unary') {
    const value = evaluateNode(node.value, angleMode);
    if (node.operator === '-') return -value;
    if (node.operator === '√') return Math.sqrt(value);
    return value;
  }

  const left = evaluateNode(node.left, angleMode);
  const right = evaluateNode(node.right, angleMode);
  if ((node.operator === '/' || node.operator === '÷') && right === 0) throw new Error('Tidak bisa membagi dengan nol');
  if (node.operator === '+') return left + right;
  if (node.operator === '-') return left - right;
  if (node.operator === '*') return left * right;
  if (node.operator === '/' || node.operator === '÷') return left / right;
  return left ** right;
}

/** Evaluate arithmetic without executing JavaScript. */
export function evaluateCalculatorExpression(expression: string, angleMode: 'deg' | 'rad' = 'deg'): number {
  const result = evaluateNode(parseCalculatorExpression(expression), angleMode);
  if (!Number.isFinite(result)) throw new Error('Hasil di luar jangkauan');
  return result;
}

export interface LinearSystemSolution {
  x: number;
  y: number;
}

function parseLinearEquationSide(side: string): { x: number; y: number; constant: number } {
  const compact = side.replace(/\s/g, '').replace(/−/g, '-');
  if (!compact) throw new Error('Persamaan belum lengkap');
  const terms = compact.match(/[+-]?[^+-]+/g);
  if (!terms || terms.join('') !== compact) throw new Error('Format persamaan linear tidak valid');
  const result = { x: 0, y: 0, constant: 0 };
  for (const term of terms) {
    const match = term.match(/^([+-]?)(?:(\d*(?:\.\d+)?)?([xy])|(\d+(?:\.\d*)?|\.\d+))$/i);
    if (!match) throw new Error('Gunakan persamaan linear dengan x dan y');
    const sign = match[1] === '-' ? -1 : 1;
    if (match[3]?.toLowerCase() === 'x') result.x += sign * (match[2] ? Number(match[2]) : 1);
    else if (match[3]?.toLowerCase() === 'y') result.y += sign * (match[2] ? Number(match[2]) : 1);
    else result.constant += sign * Number(match[4]);
  }
  return result;
}

function parseLinearEquation(equation: string): { x: number; y: number; value: number } {
  const sides = equation.split('=');
  if (sides.length !== 2) throw new Error('Tulis satu tanda = pada setiap persamaan');
  const left = parseLinearEquationSide(sides[0]);
  const right = parseLinearEquationSide(sides[1]);
  return { x: left.x - right.x, y: left.y - right.y, value: right.constant - left.constant };
}

/** Solve two linear equations in two variables with Cramer's rule. */
export function solveLinearSystem(firstEquation: string, secondEquation: string): LinearSystemSolution {
  const first = parseLinearEquation(firstEquation);
  const second = parseLinearEquation(secondEquation);
  const determinant = first.x * second.y - second.x * first.y;
  if (Math.abs(determinant) < 1e-12) throw new Error('Persamaan tidak memiliki satu solusi unik');
  const x = (first.value * second.y - second.value * first.y) / determinant;
  const y = (first.x * second.value - second.x * first.value) / determinant;
  if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error('Hasil di luar jangkauan');
  return { x, y };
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
