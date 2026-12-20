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

export interface CalculationExplanation {
  result: number;
  steps: string[];
  exactFraction: string | null;
}

export function explainCalculatorExpression(expression: string, angleMode: 'deg' | 'rad' = 'deg'): CalculationExplanation {
  const tree = parseCalculatorExpression(expression);
  const steps: string[] = [];
  const visit = (node: CalculatorExpressionNode) => {
    if (node.kind === 'binary') {
      visit(node.left);
      visit(node.right);
    } else if (node.kind === 'unary' || node.kind === 'group' || node.kind === 'percent' || node.kind === 'function') {
      visit(node.value);
    }
    if (node.kind !== 'number' && node.kind !== 'constant') {
      const source = expression.slice(node.start, node.end);
      steps.push(`${source} = ${formatCalculatorNumber(evaluateNode(node, angleMode))}`);
    }
  };
  visit(tree);
  return { result: evaluateNode(tree, angleMode), steps, exactFraction: getExactFraction(tree) };
}

interface Rational { numerator: bigint; denominator: bigint }

function gcd(a: bigint, b: bigint): bigint {
  let left = a < BigInt(0) ? -a : a;
  let right = b < BigInt(0) ? -b : b;
  while (right !== BigInt(0)) [left, right] = [right, left % right];
  return left || BigInt(1);
}

function rational(numerator: bigint, denominator = BigInt(1)): Rational {
  if (denominator === BigInt(0)) throw new Error('Tidak bisa membagi dengan nol');
  const sign = denominator < BigInt(0) ? -BigInt(1) : BigInt(1);
  const divisor = gcd(numerator, denominator);
  return { numerator: sign * numerator / divisor, denominator: sign * denominator / divisor };
}

function numberRational(value: string): Rational {
  const [whole, fraction = ''] = value.split('.');
  const denominator = BigInt(10) ** BigInt(fraction.length);
  const sign = whole.startsWith('-') ? -BigInt(1) : BigInt(1);
  const digits = `${whole.replace(/^[+-]/, '')}${fraction}` || '0';
  return rational(sign * BigInt(digits), denominator);
}

function getExactFraction(tree: CalculatorExpressionNode): string | null {
  const calculate = (node: CalculatorExpressionNode): Rational | null => {
    if (node.kind === 'number') return numberRational(node.value);
    if (node.kind === 'group') return calculate(node.value);
    if (node.kind === 'unary') {
      if (node.operator === '√') return null;
      const value = calculate(node.value);
      return value && (node.operator === '-' ? rational(-value.numerator, value.denominator) : value);
    }
    if (node.kind === 'binary') {
      const left = calculate(node.left);
      const right = calculate(node.right);
      if (!left || !right) return null;
      if (node.operator === '+') return rational(left.numerator * right.denominator + right.numerator * left.denominator, left.denominator * right.denominator);
      if (node.operator === '-') return rational(left.numerator * right.denominator - right.numerator * left.denominator, left.denominator * right.denominator);
      if (node.operator === '*') return rational(left.numerator * right.numerator, left.denominator * right.denominator);
      if (node.operator === '/' || node.operator === '÷') return right.numerator === BigInt(0) ? null : rational(left.numerator * right.denominator, left.denominator * right.numerator);
      if (node.operator === '^' && right.denominator === BigInt(1) && right.numerator >= -BigInt(10) && right.numerator <= BigInt(10)) {
        const power = Number(right.numerator);
        if (power < 0 && left.numerator === BigInt(0)) return null;
        return power < 0
          ? rational(left.denominator ** BigInt(-power), left.numerator ** BigInt(-power))
          : rational(left.numerator ** BigInt(power), left.denominator ** BigInt(power));
      }
      return null;
    }
    if (node.kind === 'percent') {
      const value = calculate(node.value);
      return value ? rational(value.numerator, value.denominator * BigInt(100)) : null;
    }
    if (node.kind === 'function' && node.name === 'factorial') {
      const value = calculate(node.value);
      if (!value || value.denominator !== BigInt(1) || value.numerator < BigInt(0) || value.numerator > BigInt(17)) return null;
      let result = BigInt(1);
      for (let index = BigInt(2); index <= value.numerator; index += BigInt(1)) result *= index;
      return rational(result);
    }
    return null;
  };
  try {
    const result = calculate(tree);
    if (!result) return null;
    return result.denominator === BigInt(1) ? result.numerator.toString() : `${result.numerator}/${result.denominator}`;
  } catch {
    return null;
  }
}

export interface LinearSystemSolution {
  x: number;
  y: number;
}

function parseLinearEquationSide(side: string): { x: number; y: number; z: number; constant: number } {
  const compact = side.replace(/\s/g, '').replace(/−/g, '-');
  if (!compact) throw new Error('Persamaan belum lengkap');
  const terms = compact.match(/[+-]?[^+-]+/g);
  if (!terms || terms.join('') !== compact) throw new Error('Format persamaan linear tidak valid');
  const result = { x: 0, y: 0, z: 0, constant: 0 };
  for (const term of terms) {
    const match = term.match(/^([+-]?)(?:(\d*(?:\.\d+)?)?([xyz])|(\d+(?:\.\d*)?|\.\d+))$/i);
    if (!match) throw new Error('Gunakan persamaan linear dengan x, y, dan z');
    const sign = match[1] === '-' ? -1 : 1;
    if (match[3]?.toLowerCase() === 'x') result.x += sign * (match[2] ? Number(match[2]) : 1);
    else if (match[3]?.toLowerCase() === 'y') result.y += sign * (match[2] ? Number(match[2]) : 1);
    else if (match[3]?.toLowerCase() === 'z') result.z += sign * (match[2] ? Number(match[2]) : 1);
    else result.constant += sign * Number(match[4]);
  }
  return result;
}

function parseLinearEquation(equation: string): { x: number; y: number; z: number; value: number } {
  const sides = equation.split('=');
  if (sides.length !== 2) throw new Error('Tulis satu tanda = pada setiap persamaan');
  const left = parseLinearEquationSide(sides[0]);
  const right = parseLinearEquationSide(sides[1]);
  return { x: left.x - right.x, y: left.y - right.y, z: left.z - right.z, value: right.constant - left.constant };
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

export function explainLinearSystem(firstEquation: string, secondEquation: string): { solution: LinearSystemSolution; steps: string[] } {
  const first = parseLinearEquation(firstEquation);
  const second = parseLinearEquation(secondEquation);
  const solution = solveLinearSystem(firstEquation, secondEquation);
  const determinant = first.x * second.y - second.x * first.y;
  const determinantX = first.value * second.y - second.value * first.y;
  const determinantY = first.x * second.value - second.x * first.value;
  return {
    solution,
    steps: [
      `Susun persamaan sebagai ${first.x}x + ${first.y}y = ${first.value} dan ${second.x}x + ${second.y}y = ${second.value}.`,
      `D = (${first.x} × ${second.y}) − (${second.x} × ${first.y}) = ${formatCalculatorNumber(determinant)}.`,
      `Dx = (${first.value} × ${second.y}) − (${second.value} × ${first.y}) = ${formatCalculatorNumber(determinantX)}.`,
      `Dy = (${first.x} × ${second.value}) − (${second.x} × ${first.value}) = ${formatCalculatorNumber(determinantY)}.`,
      `x = Dx ÷ D = ${formatCalculatorNumber(determinantX)} ÷ ${formatCalculatorNumber(determinant)} = ${formatCalculatorNumber(solution.x)}.`,
      `y = Dy ÷ D = ${formatCalculatorNumber(determinantY)} ÷ ${formatCalculatorNumber(determinant)} = ${formatCalculatorNumber(solution.y)}.`,
    ],
  };
}

export interface QuadraticSolution {
  discriminant: number;
  roots: number[];
}

export function solveQuadratic(a: number, b: number, c: number): QuadraticSolution {
  if (![a, b, c].every(Number.isFinite)) throw new Error('Masukkan koefisien yang valid');
  if (a === 0) throw new Error('Koefisien a tidak boleh 0 untuk persamaan kuadrat');
  const discriminant = b * b - 4 * a * c;
  if (discriminant < 0) return { discriminant, roots: [] };
  const root = Math.sqrt(discriminant);
  const roots = root === 0 ? [-b / (2 * a)] : [(-b + root) / (2 * a), (-b - root) / (2 * a)];
  return { discriminant, roots };
}

export function explainQuadratic(a: number, b: number, c: number): { solution: QuadraticSolution; steps: string[] } {
  const solution = solveQuadratic(a, b, c);
  const steps = [
    `Diketahui a = ${a}, b = ${b}, c = ${c}.`,
    `Diskriminan Δ = b² − 4ac = (${b})² − 4(${a})(${c}) = ${formatCalculatorNumber(solution.discriminant)}.`,
  ];
  if (solution.roots.length === 0) steps.push('Karena Δ < 0, persamaan tidak memiliki akar real.');
  else if (solution.roots.length === 1) steps.push(`Akar kembar x = −b ÷ (2a) = ${formatCalculatorNumber(solution.roots[0])}.`);
  else {
    steps.push(`x₁ = (−b + √Δ) ÷ (2a) = ${formatCalculatorNumber(solution.roots[0])}.`);
    steps.push(`x₂ = (−b − √Δ) ÷ (2a) = ${formatCalculatorNumber(solution.roots[1])}.`);
  }
  return { solution, steps };
}

export interface ThreeVariableSolution { x: number; y: number; z: number }

export function solveThreeVariableSystem(equations: [string, string, string]): ThreeVariableSolution {
  const [first, second, third] = equations.map(parseLinearEquation);
  const determinant = first.x * (second.y * third.z - second.z * third.y)
    - first.y * (second.x * third.z - second.z * third.x)
    + first.z * (second.x * third.y - second.y * third.x);
  if (Math.abs(determinant) < 1e-12) throw new Error('Persamaan tidak memiliki satu solusi unik');
  const detX = first.value * (second.y * third.z - second.z * third.y)
    - first.y * (second.value * third.z - second.z * third.value)
    + first.z * (second.value * third.y - second.y * third.value);
  const detY = first.x * (second.value * third.z - second.z * third.value)
    - first.value * (second.x * third.z - second.z * third.x)
    + first.z * (second.x * third.value - second.value * third.x);
  const detZ = first.x * (second.y * third.value - second.value * third.y)
    - first.y * (second.x * third.value - second.value * third.x)
    + first.value * (second.x * third.y - second.y * third.x);
  const result = { x: detX / determinant, y: detY / determinant, z: detZ / determinant };
  if (!Object.values(result).every(Number.isFinite)) throw new Error('Hasil di luar jangkauan');
  return result;
}

export function explainThreeVariableSystem(equations: [string, string, string]): { solution: ThreeVariableSolution; steps: string[] } {
  const [first, second, third] = equations.map(parseLinearEquation);
  const solution = solveThreeVariableSystem(equations);
  const determinant = first.x * (second.y * third.z - second.z * third.y)
    - first.y * (second.x * third.z - second.z * third.x)
    + first.z * (second.x * third.y - second.y * third.x);
  return {
    solution,
    steps: [
      'Tulis koefisien x, y, z dan konstanta dari ketiga persamaan.',
      `Determinan utama D dari matriks koefisien = ${formatCalculatorNumber(determinant)}.`,
      'Gunakan aturan Cramer: ganti kolom x, y, lalu z dengan kolom konstanta untuk memperoleh Dx, Dy, dan Dz.',
      `x = Dx ÷ D = ${formatCalculatorNumber(solution.x)}.`,
      `y = Dy ÷ D = ${formatCalculatorNumber(solution.y)}.`,
      `z = Dz ÷ D = ${formatCalculatorNumber(solution.z)}.`,
    ],
  };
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
