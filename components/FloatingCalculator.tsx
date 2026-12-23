'use client';

import { createElement, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Calculator as CalculatorIcon,
  Delete,
  Eye,
  Grip,
  History,
  Maximize2,
  Minimize2,
  MousePointer2,
  X,
} from 'lucide-react';
import {
  calculatePercentage,
  explainCalculatorExpression,
  explainLinearSystem,
  explainQuadratic,
  explainThreeVariableSystem,
  evaluateCalculatorExpression,
  formatCalculatorNumber,
  parseCalculatorExpression,
  solveQuadratic,
  solveThreeVariableSystem,
  type CalculatorExpressionNode,
  type PercentageMode,
} from '@/lib/calculator';

type SizePreset = 'small' | 'medium' | 'large' | 'custom';

const PRESET_WIDTH: Record<Exclude<SizePreset, 'custom'>, number> = {
  small: 280,
  medium: 328,
  large: 376,
};

const KEYS = [
  { label: 'AC', value: 'clear', kind: 'utility' },
  { label: '⌫', value: 'backspace', kind: 'utility' },
  { label: '(', value: '(', kind: 'utility' },
  { label: ')', value: ')', kind: 'utility' },
  { label: '7', value: '7', kind: 'number' },
  { label: '8', value: '8', kind: 'number' },
  { label: '9', value: '9', kind: 'number' },
  { label: '÷', value: '÷', kind: 'operator' },
  { label: 'a/b', value: 'fraction', kind: 'utility' },
  { label: '4', value: '4', kind: 'number' },
  { label: '5', value: '5', kind: 'number' },
  { label: '6', value: '6', kind: 'number' },
  { label: '×', value: '×', kind: 'operator' },
  { label: '1', value: '1', kind: 'number' },
  { label: '2', value: '2', kind: 'number' },
  { label: '3', value: '3', kind: 'number' },
  { label: '−', value: '−', kind: 'operator' },
  { label: '%', value: '%', kind: 'utility' },
  { label: '0', value: '0', kind: 'number' },
  { label: '.', value: '.', kind: 'number' },
  { label: '+', value: '+', kind: 'operator' },
  { label: '√', value: '√', kind: 'utility' },
  { label: 'x²', value: 'square', kind: 'utility' },
  { label: 'xʸ', value: '^', kind: 'utility' },
  { label: '±', value: 'sign', kind: 'utility' },
  { label: '=', value: 'equals', kind: 'equals' },
] as const;

const SCIENTIFIC_KEYS = [
  { label: 'sin', value: 'sin(' }, { label: 'cos', value: 'cos(' }, { label: 'tan', value: 'tan(' }, { label: 'log', value: 'log(' },
  { label: 'sin⁻¹', value: 'sin⁻¹(' }, { label: 'cos⁻¹', value: 'cos⁻¹(' }, { label: 'tan⁻¹', value: 'tan⁻¹(' }, { label: 'ln', value: 'ln(' },
  { label: 'π', value: 'π' }, { label: 'e', value: 'e' }, { label: '!', value: '!' }, { label: '1/x', value: 'reciprocal' },
] as const;

interface FloatingCalculatorProps {
  onDisable: () => void;
  fullscreen?: boolean;
}

interface Point {
  x: number;
  y: number;
}

interface Dimensions {
  width: number;
  height: number;
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function renderCaret() {
  return createElement('span', {
    'aria-hidden': true,
    className: 'mx-px inline-block h-[1.05em] w-[2px] rounded-sm bg-amber-700 align-middle',
  });
}

function renderTextAtCaret(text: string, start: number, caretIndex: number): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  for (let index = 0; index <= text.length; index += 1) {
    if (caretIndex === start + index) nodes.push(createElement('span', { key: `caret-${start + index}` }, renderCaret()));
    if (index < text.length) nodes.push(createElement('span', { key: `char-${start + index}` }, text[index]));
  }
  return nodes;
}

function shiftExpressionNode(node: CalculatorExpressionNode, offset: number): CalculatorExpressionNode {
  if (node.kind === 'number' || node.kind === 'constant') {
    return { ...node, start: node.start + offset, end: node.end + offset };
  }
  if (node.kind === 'binary') {
    return {
      ...node,
      start: node.start + offset,
      end: node.end + offset,
      left: shiftExpressionNode(node.left, offset),
      right: shiftExpressionNode(node.right, offset),
    };
  }
  return {
    ...node,
    start: node.start + offset,
    end: node.end + offset,
    value: shiftExpressionNode(node.value, offset),
  };
}

function renderCalculationExpression(expression: string, caretIndex: number): React.ReactNode {
  const parts: Array<{ value: string; start: number; operatorIndex?: number }> = [];
  let depth = 0;
  let partStart = 0;
  let operatorIndex: number | undefined;
  for (let index = 0; index < expression.length; index += 1) {
    const char = expression[index];
    if (char === '(') depth += 1;
    else if (char === ')') depth = Math.max(0, depth - 1);
    else if (depth === 0 && (char === '×' || char === '*' || char === 'x')) {
      parts.push({ value: expression.slice(partStart, index), start: partStart, operatorIndex });
      operatorIndex = index;
      partStart = index + 1;
    }
  }
  if (parts.length === 0) return renderMathNode(parseCalculatorExpression(expression), caretIndex);
  parts.push({ value: expression.slice(partStart), start: partStart, operatorIndex });

  return createElement('span', { className: 'inline-flex items-center align-middle' }, parts.flatMap((part, index) => {
    const nodes: React.ReactNode[] = [];
    if (index > 0 && part.operatorIndex !== undefined) {
      nodes.push(createElement('span', {
        key: `operator-${part.operatorIndex}`,
        className: 'px-1',
        'data-expression-start': part.operatorIndex,
        'data-expression-end': part.operatorIndex + 1,
      }, renderTextAtCaret('×', part.operatorIndex, caretIndex)));
    }
    if (part.value.trim()) {
      nodes.push(createElement('span', { key: `term-${part.start}` }, renderMathNode(
        shiftExpressionNode(parseCalculatorExpression(part.value), part.start),
        caretIndex
      )));
    }
    return nodes;
  }));
}

function renderMathNode(node: CalculatorExpressionNode, caretIndex: number): React.ReactNode {
  const selectable = (children: React.ReactNode, start = node.start, end = node.end, className = '', kind = '') => createElement('span', {
    'data-expression-start': start,
    'data-expression-end': end,
    ...(kind ? { 'data-expression-kind': kind } : {}),
    className: `cursor-text ${className}`,
  }, children);
  if (node.kind === 'number') return selectable(renderTextAtCaret(node.value.replace('.', ','), node.start, caretIndex));
  if (node.kind === 'constant') return selectable(renderTextAtCaret(node.value, node.start, caretIndex));
  if (node.kind === 'function') {
    if (node.name === 'factorial') return selectable([renderMathNode(node.value, caretIndex), ...renderTextAtCaret('!', node.end - 1, caretIndex)]);
    const prefix = `${node.name}(`;
    return selectable([
      ...renderTextAtCaret(prefix, node.start, caretIndex),
      renderMathNode(node.value, caretIndex),
      ...renderTextAtCaret(')', node.end - 1, caretIndex),
    ]);
  }
  if (node.kind === 'group') return selectable([
    ...renderTextAtCaret('(', node.start, caretIndex),
    renderMathNode(node.value, caretIndex),
    ...renderTextAtCaret(')', node.end - 1, caretIndex),
  ]);
  if (node.kind === 'percent') return selectable([renderMathNode(node.value, caretIndex), ...renderTextAtCaret('%', node.end - 1, caretIndex)]);
  if (node.kind === 'unary') {
    if (node.operator === '√') {
      return selectable([
        createElement('span', { key: 'root', className: 'self-end text-[1.15em] leading-none' }, '√'),
        createElement('span', { key: 'radicand', className: 'border-t border-current px-0.5 pt-px' }, renderMathNode(node.value, caretIndex)),
      ], node.start, node.end, 'inline-flex items-center align-middle', 'sqrt');
    }
    const sign = node.operator === '+' ? '+' : '−';
    return selectable([...renderTextAtCaret(sign, node.start, caretIndex), renderMathNode(node.value, caretIndex)]);
  }

  if (node.operator === '/') {
    return selectable([
      createElement('span', { key: 'numerator', className: 'border-b border-current px-1 pb-px leading-tight' }, renderMathNode(node.left, caretIndex)),
      createElement('span', { key: 'denominator', className: 'px-1 pt-px leading-tight' }, renderMathNode(node.right, caretIndex)),
    ], node.start, node.end, 'mx-0.5 inline-flex flex-col items-stretch text-center align-middle text-[0.72em]', 'fraction');
  }
  if (node.operator === '^') {
    return selectable([
      renderMathNode(node.left, caretIndex),
      createElement('sup', { key: 'exponent', className: 'relative -top-[0.12em] ml-px self-start text-[0.62em] leading-none' }, renderMathNode(node.right, caretIndex)),
    ], node.start, node.end, 'inline-flex items-start align-top', 'power');
  }
  const symbol = node.operator === '*' ? '×' : node.operator === '-' ? '−' : node.operator === '÷' ? '÷' : '+';
  return selectable([
    renderMathNode(node.left, caretIndex),
    createElement('span', { key: 'operator', className: 'px-1', 'data-expression-start': node.left.end, 'data-expression-end': node.right.start }, renderTextAtCaret(symbol, node.left.end, caretIndex)),
    renderMathNode(node.right, caretIndex),
  ], node.start, node.end, 'inline-flex items-center align-middle');
}

export default function FloatingCalculator({ onDisable, fullscreen = false }: FloatingCalculatorProps) {
  const panelRef = useRef<HTMLElement>(null);
  const dragStartRef = useRef<{ pointer: Point; origin: Point } | null>(null);
  const resizeStartRef = useRef<{ pointer: Point; size: Dimensions } | null>(null);
  const [expression, setExpression] = useState('');
  const [caretIndex, setCaretIndex] = useState(0);
  const [lastResult, setLastResult] = useState('');
  const [error, setError] = useState('');
  const [calculationSteps, setCalculationSteps] = useState<string[]>([]);
  const [exactResult, setExactResult] = useState<string | null>(null);
  const [minimized, setMinimized] = useState(false);
  const [sizePreset, setSizePreset] = useState<SizePreset>('medium');
  const [customSize, setCustomSize] = useState<Dimensions | null>(null);
  const [opacity, setOpacity] = useState(94);
  const [clickThrough, setClickThrough] = useState(false);
  const [history, setHistory] = useState<Array<{ expression: string; result: string }>>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [showPercent, setShowPercent] = useState(false);
  const [showScientific, setShowScientific] = useState(true);
  const [showLinearSolver, setShowLinearSolver] = useState(false);
  const [linearEquationOne, setLinearEquationOne] = useState('6x - 4y = 18');
  const [linearEquationTwo, setLinearEquationTwo] = useState('3x + 2y = 15');
  const [linearSolution, setLinearSolution] = useState<{ x: number; y: number } | null>(null);
  const [linearSteps, setLinearSteps] = useState<string[]>([]);
  const [linearError, setLinearError] = useState('');
  const [showPQComparison, setShowPQComparison] = useState(false);
  const [pExpression, setPExpression] = useState('√225 + 3^3');
  const [qExpression, setQExpression] = useState('7^2 - √64');
  const [pqResult, setPqResult] = useState<{ p: number; q: number } | null>(null);
  const [pqSteps, setPqSteps] = useState<{ p: string[]; q: string[]; pExact: string | null; qExact: string | null } | null>(null);
  const [pqError, setPqError] = useState('');
  const [pqCannotDetermine, setPqCannotDetermine] = useState(false);
  const [showQuadraticSolver, setShowQuadraticSolver] = useState(false);
  const [quadraticCoefficients, setQuadraticCoefficients] = useState(['1', '-5', '6']);
  const [quadraticSolution, setQuadraticSolution] = useState<ReturnType<typeof solveQuadratic> | null>(null);
  const [quadraticSteps, setQuadraticSteps] = useState<string[]>([]);
  const [quadraticError, setQuadraticError] = useState('');
  const [showThreeVariableSolver, setShowThreeVariableSolver] = useState(false);
  const [threeEquations, setThreeEquations] = useState(['x + y + z = 6', '2x - y + z = 3', 'x + 2y - z = 2']);
  const [threeSolution, setThreeSolution] = useState<ReturnType<typeof solveThreeVariableSystem> | null>(null);
  const [threeSteps, setThreeSteps] = useState<string[]>([]);
  const [threeError, setThreeError] = useState('');
  const [angleMode, setAngleMode] = useState<'deg' | 'rad'>('deg');
  const [memory, setMemory] = useState(0);
  const [percentMode, setPercentMode] = useState<PercentageMode>('of');
  const [percentA, setPercentA] = useState('');
  const [percentB, setPercentB] = useState('');
  const [position, setPosition] = useState<Point | null>(null);
  const expressionInputRef = useRef<HTMLInputElement>(null);
  const editRangeRef = useRef<{ start: number; end: number } | null>(null);

  useEffect(() => {
    const caret = editRangeRef.current?.end;
    const input = expressionInputRef.current;
    if (caret === undefined || !input) return;
    setCaretIndex(caret);
    input.focus({ preventScroll: true });
    input.setSelectionRange(caret, caret);
  }, [expression]);

  const preview = useMemo(() => {
    if (!expression.trim()) return '';
    try {
      return formatCalculatorNumber(evaluateCalculatorExpression(expression, angleMode));
    } catch {
      return '';
    }
  }, [angleMode, expression]);
  const mathExpression = useMemo(() => {
    if (!expression.trim()) return null;
    try {
      return parseCalculatorExpression(expression);
    } catch {
      return null;
    }
  }, [expression]);
  const pendingOperatorExpression = useMemo(() => {
    const match = expression.match(/^(.*?)([×x*÷+−/^])\s*$/);
    if (!match?.[1]) return null;
    try {
      parseCalculatorExpression(match[1]);
      return { operator: match[2] === '*' || match[2] === 'x' ? '×' : match[2], index: match[1].length };
    } catch {
      return null;
    }
  }, [expression]);

  const percentResult = useMemo(() => {
    const left = Number(percentA.replace(',', '.'));
    const right = Number(percentB.replace(',', '.'));
    if (!percentA.trim() || !percentB.trim() || !Number.isFinite(left) || !Number.isFinite(right)) return '';
    try {
      const value = calculatePercentage(percentMode, left, right);
      return `${formatCalculatorNumber(value)}${percentMode === 'of' ? '' : '%'}`;
    } catch (reason) {
      return reason instanceof Error ? reason.message : 'Persentase tidak valid';
    }
  }, [percentA, percentB, percentMode]);

  const getPanelSize = useCallback((): Dimensions => {
    if (sizePreset === 'custom' && customSize) return customSize;
    return { width: PRESET_WIDTH[sizePreset === 'custom' ? 'medium' : sizePreset], height: 0 };
  }, [customSize, sizePreset]);

  const clampPosition = useCallback((next: Point) => {
    const rect = panelRef.current?.getBoundingClientRect();
    const width = rect?.width ?? getPanelSize().width;
    const height = rect?.height ?? 480;
    return {
      x: clamp(next.x, 8, Math.max(8, window.innerWidth - width - 8)),
      y: clamp(next.y, 8, Math.max(8, window.innerHeight - height - 8)),
    };
  }, [getPanelSize]);

  useEffect(() => {
    const resize = () => {
      setPosition((current) => (current ? clampPosition(current) : current));
      setCustomSize((current) => current
        ? {
            width: clamp(current.width, 260, Math.max(260, window.innerWidth - 16)),
            height: clamp(current.height, 380, Math.max(380, window.innerHeight - 16)),
          }
        : current);
    };
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, [clampPosition]);

  const calculate = useCallback(() => {
    if (!expression.trim()) return;
    try {
      const value = evaluateCalculatorExpression(expression, angleMode);
      const result = formatCalculatorNumber(value);
      const explanation = explainCalculatorExpression(expression, angleMode);
      setLastResult(result);
      setCalculationSteps(explanation.steps);
      setExactResult(explanation.exactFraction);
      setHistory((current) => [{ expression, result }, ...current].slice(0, 12));
      setError('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Ekspresi tidak valid');
      setCalculationSteps([]);
      setExactResult(null);
    }
  }, [angleMode, expression]);

  const selectMathRange = useCallback((start: number, end: number, event: React.MouseEvent, clickedNode: HTMLElement) => {
    const rect = clickedNode.getBoundingClientRect();
    const ratio = rect.width ? clamp((event.clientX - rect.left) / rect.width, 0, 1) : 0.5;
    const cursor = start === end ? start : Math.round(start + (end - start) * ratio);
    const range = { start: cursor, end: cursor };
    editRangeRef.current = range;
    setCaretIndex(cursor);
    const input = expressionInputRef.current;
    input?.focus();
    input?.setSelectionRange(cursor, cursor);
  }, []);

  const onMathDisplayClick = (event: React.MouseEvent<HTMLDivElement>) => {
    const target = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-expression-start]') : null;
    if (!target) {
      expressionInputRef.current?.focus();
      return;
    }
    selectMathRange(Number(target.dataset.expressionStart), Number(target.dataset.expressionEnd), event, target);
  };

  const pressKey = useCallback((key: string) => {
    setError('');
    if (key !== 'equals') {
      setLastResult('');
      setCalculationSteps([]);
      setExactResult(null);
    }
    if (key === 'clear') {
      setExpression('');
      editRangeRef.current = { start: 0, end: 0 };
      setLastResult('');
      return;
    }
    if (key === 'backspace') {
      setExpression((current) => {
        const input = expressionInputRef.current;
        const start = input?.selectionStart ?? editRangeRef.current?.end ?? current.length;
        const end = input?.selectionEnd ?? start;
        return start === end ? current.slice(0, Math.max(0, start - 1)) + current.slice(end) : current.slice(0, start) + current.slice(end);
      });
      return;
    }
    if (key === 'equals') {
      calculate();
      return;
    }
    if (key === 'memory-recall') {
      setExpression((current) => {
        const input = expressionInputRef.current;
        const range = editRangeRef.current;
        const start = range?.end ?? input?.selectionStart ?? current.length;
        const end = input?.selectionEnd ?? start;
        const value = String(memory);
        editRangeRef.current = { start: start + value.length, end: start + value.length };
        return current.slice(0, start) + value + current.slice(end);
      });
      return;
    }
    if (key === 'fraction') {
      setExpression((current) => {
        const input = expressionInputRef.current;
        const range = editRangeRef.current;
        const start = range?.start ?? input?.selectionStart ?? current.length;
        const end = range?.end ?? input?.selectionEnd ?? start;
        const selected = current.slice(start, end);
        const fraction = `${selected || '1'}/1`;
        const next = current.slice(0, start) + fraction + current.slice(end);
        const numeratorEnd = start + (selected || '1').length;
        editRangeRef.current = { start, end: numeratorEnd };
        return next;
      });
      return;
    }
    if (key === 'sign') {
      setExpression((current) => {
        if (!current) return '-';
        const match = current.match(/(-?\d*\.?\d+)$/);
        if (!match || match.index === undefined) {
          const next = current.startsWith('-') ? current.slice(1) : `-${current}`;
          editRangeRef.current = { start: next.length, end: next.length };
          return next;
        }
        const start = match.index;
        const before = current.slice(0, start);
        const number = match[0];
        const next = `${before}${number.startsWith('-') ? number.slice(1) : `-${number}`}`;
        editRangeRef.current = { start: next.length, end: next.length };
        return next;
      });
      return;
    }
    if (key === '√' || key === 'square' || key === 'sign') {
      setExpression((current) => {
        const input = expressionInputRef.current;
        const range = editRangeRef.current;
        const start = range?.start ?? input?.selectionStart ?? current.length;
        const end = range?.end ?? input?.selectionEnd ?? current.length;
        const selected = current.slice(start, end);
        const target = selected || current.slice(0, start).match(/(?:\d*\.?\d+|\([^()]*\))$/)?.[0] || '';
        if (!target) return key === '√' ? `${current.slice(0, start)}√(${current.slice(start)})` : `${current.slice(0, start)}${key === 'square' ? '^2' : '−'}${current.slice(start)}`;
        const targetStart = selected ? start : start - target.length;
        const transformed = key === '√' ? `√(${target})` : key === 'square' ? `(${target})^2` : `−(${target})`;
        editRangeRef.current = { start: targetStart, end: targetStart + transformed.length };
        return current.slice(0, targetStart) + transformed + current.slice(targetStart + target.length);
      });
      return;
    }
    if (key === 'reciprocal') {
      setExpression((current) => {
        const next = current ? `1/(${current})` : '1/';
        editRangeRef.current = { start: next.length, end: next.length };
        return next;
      });
      return;
    }
    setExpression((current) => {
      const input = expressionInputRef.current;
      const range = editRangeRef.current;
      const start = range?.start ?? input?.selectionStart ?? current.length;
      const end = range?.end ?? input?.selectionEnd ?? start;
      const next = current.slice(0, start) + key + current.slice(Math.max(start, end));
      const caret = start + key.length;
      editRangeRef.current = { start: caret, end: caret };
      return next;
    });
  }, [calculate, memory]);

  const onDragStart = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    const rect = panelRef.current?.getBoundingClientRect();
    if (!rect) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const origin = position ?? { x: rect.left, y: rect.top };
    dragStartRef.current = { pointer: { x: event.clientX, y: event.clientY }, origin };
    setPosition(origin);
  };

  const onDragMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const start = dragStartRef.current;
    if (!start) return;
    setPosition(clampPosition({
      x: start.origin.x + event.clientX - start.pointer.x,
      y: start.origin.y + event.clientY - start.pointer.y,
    }));
  };

  const onResizeStart = (event: React.PointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    const rect = panelRef.current?.getBoundingClientRect();
    if (!rect) return;
    resizeStartRef.current = {
      pointer: { x: event.clientX, y: event.clientY },
      size: { width: rect.width, height: rect.height },
    };
  };

  const onResizeMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    const start = resizeStartRef.current;
    if (!start) return;
    const width = clamp(start.size.width + event.clientX - start.pointer.x, 260, Math.min(520, window.innerWidth - 16));
    const height = clamp(start.size.height + event.clientY - start.pointer.y, 380, Math.min(760, window.innerHeight - 16));
    setCustomSize({ width, height });
    setSizePreset('custom');
    setPosition((current) => current ? clampPosition(current) : current);
  };

  const dimensions = sizePreset === 'custom' && customSize ? customSize : null;
  const panelStyle: React.CSSProperties = {
    ...(position ? { left: position.x, top: position.y } : {}),
    ...(dimensions && !minimized ? { width: dimensions.width, height: dimensions.height } : {}),
    maxHeight: 'calc(100dvh - 16px)',
    backgroundColor: `rgba(255, 250, 231, ${opacity / 100})`,
  };

  return (
    <div aria-label="Kalkulator melayang" className="pointer-events-none fixed inset-0 z-50">
      <section
        ref={panelRef}
        role="dialog"
        aria-label="Kalkulator"
        className={`absolute flex flex-col ${position ? '' : `${fullscreen ? 'bottom-[calc(7rem+env(safe-area-inset-bottom))]' : 'bottom-[calc(5.5rem+env(safe-area-inset-bottom))]'} right-4 lg:bottom-4`} ${clickThrough ? 'pointer-events-none' : 'pointer-events-auto'} ${minimized ? 'w-52' : sizePreset === 'custom' ? '' : sizePreset === 'small' ? 'w-[280px]' : sizePreset === 'large' ? 'w-[376px]' : 'w-[328px]'} max-w-[calc(100vw-1rem)] overflow-hidden rounded-[24px] border border-amber-300/80 text-slate-900 shadow-2xl shadow-slate-950/25 backdrop-blur-md`}
        style={panelStyle}
      >
        <header className={`flex shrink-0 items-center justify-between gap-2 border-b border-amber-200/80 bg-gradient-to-r from-amber-200/80 to-orange-100/75 px-3 py-2.5 ${clickThrough ? 'pointer-events-none' : 'pointer-events-auto'}`}>
          <div
            onPointerDown={onDragStart}
            onPointerMove={onDragMove}
            onPointerUp={() => { dragStartRef.current = null; }}
            onPointerCancel={() => { dragStartRef.current = null; }}
            className={`flex min-w-0 flex-1 items-center gap-2 ${clickThrough ? 'pointer-events-auto' : 'cursor-move'}`}
            style={{ touchAction: 'none' }}
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-amber-300 bg-amber-50 text-amber-800 shadow-sm">
              <CalculatorIcon className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="truncate text-sm font-black tracking-tight">Kalkulator TIU</span>
            <Grip className="h-4 w-4 shrink-0 text-amber-800/55" aria-hidden="true" />
          </div>
          <div className="flex shrink-0 items-center gap-1 pointer-events-auto">
            <button
              type="button"
              onClick={() => setMinimized((current) => !current)}
              aria-label={minimized ? 'Perbesar kalkulator' : 'Minimalkan kalkulator'}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-amber-950 transition hover:bg-white/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
            >
              {minimized ? <Maximize2 className="h-4 w-4" /> : <Minimize2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={onDisable}
              aria-label="Nonaktifkan kalkulator"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-amber-950 transition hover:bg-rose-100 hover:text-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        {minimized ? (
          <button
            type="button"
            onClick={() => setMinimized(false)}
            className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-sm font-bold text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-700"
          >
            <span className="truncate">{lastResult || 'Ketuk untuk membuka'}</span>
            <Maximize2 className="h-4 w-4 shrink-0 text-amber-800" />
          </button>
        ) : (
          <div className={`min-h-0 flex-1 overflow-y-auto ${minimized ? 'hidden' : 'flex max-h-[min(76dvh,760px)] flex-col gap-3 p-3'} ${clickThrough ? 'pointer-events-none' : 'pointer-events-auto'}`}>
            <div className="relative rounded-2xl border border-amber-200 p-3 shadow-inner shadow-amber-900/5 transition-shadow focus-within:ring-2 focus-within:ring-amber-700 pointer-events-auto" style={{ backgroundColor: `rgba(255,255,255,${(100 - opacity) / 100})` }}>
              <div className="relative min-h-10">
                <div
                  aria-hidden="true"
                  className="flex min-h-10 max-w-full items-center justify-end overflow-x-auto whitespace-nowrap text-right text-[1.1rem] font-semibold text-slate-900"
                  onClick={onMathDisplayClick}
                >
                  {mathExpression ? (
                    renderCalculationExpression(expression, caretIndex)
                  ) : pendingOperatorExpression ? (
                    createElement('span', { className: 'inline-flex items-center align-middle' }, [
                      renderCalculationExpression(expression.slice(0, pendingOperatorExpression.index), caretIndex),
                      createElement('span', {
                        key: 'pending-operator',
                        className: 'px-1',
                        'data-expression-start': pendingOperatorExpression.index,
                        'data-expression-end': pendingOperatorExpression.index + 1,
                      }, renderTextAtCaret(pendingOperatorExpression.operator, pendingOperatorExpression.index, caretIndex)),
                    ])
                  ) : expression.trim() ? (
                    createElement('span', null, renderTextAtCaret(expression, 0, caretIndex))
                  ) : (
                    createElement('span', null, '0')
                  )}
                </div>
                <input
                  ref={expressionInputRef}
                  aria-label="Ekspresi kalkulator"
                  value={expression}
                  onChange={(event) => {
                    const input = event.currentTarget;
                    const start = input.selectionStart ?? input.value.length;
                    const end = input.selectionEnd ?? start;
                    editRangeRef.current = { start, end };
                    setExpression(input.value);
                    setError('');
                    setLastResult('');
                    setCalculationSteps([]);
                    setExactResult(null);
                  }}
                  onSelect={(event) => {
                    const input = event.currentTarget;
                    const start = input.selectionStart ?? input.value.length;
                    const end = input.selectionEnd ?? input.value.length;
                    editRangeRef.current = { start, end };
                    setCaretIndex(end);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      calculate();
                    }
                    if (event.key === 'Escape') onDisable();
                  }}
                  inputMode="decimal"
                  autoComplete="off"
                  spellCheck={false}
                  className="pointer-events-none absolute inset-0 z-10 h-full w-full cursor-text rounded-lg bg-transparent px-1 text-right text-[1.1rem] font-semibold text-transparent caret-transparent outline-none selection:bg-transparent"
                />
              </div>
              <div className="mt-1 flex min-h-5 items-center justify-between gap-2">
                {error ? (
                  <span role="alert" className="truncate text-[11px] font-bold text-rose-700">{error}</span>
                ) : (
                  <span className="text-[10px] font-semibold text-slate-500">Hasil sementara</span>
                )}
                <span aria-live="polite" className="truncate text-sm font-black text-amber-800">
                  {lastResult || preview || ' '}
                </span>
              </div>
              {lastResult && (exactResult || calculationSteps.length > 0) && (
                <div className="mt-2 border-t border-amber-200/70 pt-2">
                  {exactResult && exactResult !== lastResult && (
                    <p className="mb-1 text-[11px] font-bold text-slate-700">Bentuk pecahan tepat: <span className="font-black text-amber-950">{exactResult}</span></p>
                  )}
                  {calculationSteps.length > 0 && (
                    <details className="text-[11px] text-slate-700">
                      <summary className="cursor-pointer font-extrabold text-amber-950">Lihat langkah hitung</summary>
                      <ol className="mt-1 list-decimal space-y-1 pl-5">
                        {calculationSteps.map((step, index) => <li key={`${step}-${index}`}>{step}</li>)}
                      </ol>
                    </details>
                  )}
                </div>
              )}
            </div>

            {showLinearSolver && (
              <div className="rounded-2xl border border-amber-200 bg-white/75 p-3 pointer-events-auto">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <p className="text-xs font-black text-slate-800">Sistem persamaan x dan y</p>
                  <span className="text-[10px] font-semibold text-slate-500">Bentuk linear</span>
                </div>
                <label className="mb-2 block text-[10px] font-bold text-slate-600">
                  Persamaan 1
                  <input
                    value={linearEquationOne}
                    onChange={(event) => { setLinearEquationOne(event.target.value); setLinearSolution(null); setLinearError(''); }}
                    aria-label="Persamaan linear pertama"
                    placeholder="6x - 4y = 18"
                    className="mt-1 min-h-10 w-full rounded-xl border border-amber-200 bg-white px-3 text-sm font-semibold text-slate-900 outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
                  />
                </label>
                <label className="mb-2 block text-[10px] font-bold text-slate-600">
                  Persamaan 2
                  <input
                    value={linearEquationTwo}
                    onChange={(event) => { setLinearEquationTwo(event.target.value); setLinearSolution(null); setLinearError(''); }}
                    aria-label="Persamaan linear kedua"
                    placeholder="3x + 2y = 15"
                    className="mt-1 min-h-10 w-full rounded-xl border border-amber-200 bg-white px-3 text-sm font-semibold text-slate-900 outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => {
                    try {
                      const result = explainLinearSystem(linearEquationOne, linearEquationTwo);
                      setLinearSolution(result.solution);
                      setLinearSteps(result.steps);
                      setLinearError('');
                    } catch (reason) {
                      setLinearSolution(null);
                      setLinearSteps([]);
                      setLinearError(reason instanceof Error ? reason.message : 'Persamaan tidak valid');
                    }
                  }}
                  className="min-h-10 w-full rounded-xl border border-amber-700 bg-amber-500 px-3 text-sm font-black text-slate-950 hover:bg-amber-400"
                >
                  Cari nilai x dan y
                </button>
                {linearError && <p role="alert" className="mt-2 text-xs font-bold text-rose-700">{linearError}</p>}
                {linearSolution && (
                  <div aria-live="polite" className="mt-2 rounded-xl bg-amber-50 p-2 text-center">
                    <div className="grid grid-cols-2 gap-2">
                      <p className="text-sm font-black text-slate-900">x = {formatCalculatorNumber(linearSolution.x)}</p>
                      <p className="text-sm font-black text-slate-900">y = {formatCalculatorNumber(linearSolution.y)}</p>
                    </div>
                    {linearSteps.length > 0 && <details className="mt-2 text-left text-[11px] text-slate-700"><summary className="cursor-pointer font-extrabold text-amber-950">Langkah penyelesaian</summary><ol className="mt-1 list-decimal space-y-1 pl-5">{linearSteps.map((step, index) => <li key={`linear-${index}`}>{step}</li>)}</ol></details>}
                  </div>
                )}
              </div>
            )}

            {showPQComparison && (
              <div className="rounded-2xl border border-amber-200 bg-white/75 p-3 pointer-events-auto">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <p className="text-xs font-black text-slate-800">Bandingkan nilai P dan Q</p>
                  <span className="text-[10px] font-semibold text-slate-500">Akar dan pangkat didukung</span>
                </div>
                <label className="mb-2 block text-[10px] font-bold text-slate-600">
                  Rumus P
                  <input
                    value={pExpression}
                    onChange={(event) => { setPExpression(event.target.value); setPqResult(null); setPqError(''); }}
                    aria-label="Rumus P"
                    placeholder="√225 + 3^3"
                    className="mt-1 min-h-10 w-full rounded-xl border border-amber-200 bg-white px-3 text-sm font-semibold text-slate-900 outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
                  />
                </label>
                <label className="mb-2 block text-[10px] font-bold text-slate-600">
                  Rumus Q
                  <input
                    value={qExpression}
                    onChange={(event) => { setQExpression(event.target.value); setPqResult(null); setPqError(''); }}
                    aria-label="Rumus Q"
                    placeholder="7^2 - √64"
                    className="mt-1 min-h-10 w-full rounded-xl border border-amber-200 bg-white px-3 text-sm font-semibold text-slate-900 outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => {
                    try {
                      const p = explainCalculatorExpression(pExpression, angleMode);
                      const q = explainCalculatorExpression(qExpression, angleMode);
                      setPqResult({ p: p.result, q: q.result });
                      setPqSteps({ p: p.steps, q: q.steps, pExact: p.exactFraction, qExact: q.exactFraction });
                      setPqError('');
                    } catch (reason) {
                      setPqResult(null);
                      setPqSteps(null);
                      setPqError(reason instanceof Error ? reason.message : 'Rumus tidak valid');
                    }
                  }}
                  className="min-h-10 w-full rounded-xl border border-amber-700 bg-amber-500 px-3 text-sm font-black text-slate-950 hover:bg-amber-400"
                >
                  Hitung dan bandingkan
                </button>
                <label className="mt-2 flex items-start gap-2 text-[11px] font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={pqCannotDetermine}
                    onChange={(event) => setPqCannotDetermine(event.target.checked)}
                    className="mt-0.5 accent-amber-600"
                  />
                  Informasi soal tidak cukup untuk menentukan hubungan P dan Q
                </label>
                {pqError && <p role="alert" className="mt-2 text-xs font-bold text-rose-700">{pqError}</p>}
                {pqResult && (
                  <div aria-live="polite" className="mt-2 rounded-xl bg-amber-50 p-2 text-center">
                    {pqCannotDetermine ? (
                      <p className="text-sm font-black text-amber-950">Hubungan P dan Q belum dapat ditentukan</p>
                    ) : (
                      <>
                        <div className="grid grid-cols-3 items-center gap-1">
                          <div className="min-w-0 text-xs font-black text-slate-900">
                            <p>P = {formatCalculatorNumber(pqResult.p)}</p>
                            {pqSteps?.pExact && pqSteps.pExact !== formatCalculatorNumber(pqResult.p) && <p className="text-[10px] text-slate-600">{pqSteps.pExact}</p>}
                          </div>
                          <p className="text-base font-black text-amber-900">
                            {Math.abs(pqResult.p - pqResult.q) < 1e-10 ? 'P = Q' : pqResult.p > pqResult.q ? 'P > Q' : 'P < Q'}
                          </p>
                          <div className="min-w-0 text-xs font-black text-slate-900">
                            <p>Q = {formatCalculatorNumber(pqResult.q)}</p>
                            {pqSteps?.qExact && pqSteps.qExact !== formatCalculatorNumber(pqResult.q) && <p className="text-[10px] text-slate-600">{pqSteps.qExact}</p>}
                          </div>
                        </div>
                        {pqSteps && (pqSteps.p.length > 0 || pqSteps.q.length > 0) && (
                          <details className="mt-2 text-left text-[11px] text-slate-700">
                            <summary className="cursor-pointer font-extrabold text-amber-950">Lihat langkah P dan Q</summary>
                            <p className="mt-1 font-black">P</p>
                            <ol className="list-decimal space-y-1 pl-5">{pqSteps.p.map((step, index) => <li key={`p-${index}`}>{step}</li>)}</ol>
                            <p className="mt-2 font-black">Q</p>
                            <ol className="list-decimal space-y-1 pl-5">{pqSteps.q.map((step, index) => <li key={`q-${index}`}>{step}</li>)}</ol>
                          </details>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            )}

            {showQuadraticSolver && (
              <div className="rounded-2xl border border-amber-200 bg-white/75 p-3 pointer-events-auto">
                <p className="mb-2 text-xs font-black text-slate-800">Persamaan kuadrat: ax² + bx + c = 0</p>
                <div className="grid grid-cols-3 gap-2">
                  {quadraticCoefficients.map((coefficient, index) => (
                    <label key={`coefficient-${index}`} className="min-w-0 text-[10px] font-bold text-slate-600">
                      {['a', 'b', 'c'][index]}
                      <input
                        value={coefficient}
                        onChange={(event) => setQuadraticCoefficients((current) => current.map((value, position) => position === index ? event.target.value : value))}
                        aria-label={`Koefisien ${['a', 'b', 'c'][index]}`}
                        inputMode="decimal"
                        className="mt-1 min-h-10 w-full rounded-xl border border-amber-200 bg-white px-2 text-center text-sm font-bold text-slate-900 outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
                      />
                    </label>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    try {
                      const coefficients = quadraticCoefficients.map(Number);
                      const result = explainQuadratic(coefficients[0], coefficients[1], coefficients[2]);
                      setQuadraticSolution(result.solution);
                      setQuadraticSteps(result.steps);
                      setQuadraticError('');
                    } catch (reason) {
                      setQuadraticSolution(null);
                      setQuadraticSteps([]);
                      setQuadraticError(reason instanceof Error ? reason.message : 'Koefisien tidak valid');
                    }
                  }}
                  className="mt-2 min-h-10 w-full rounded-xl border border-amber-700 bg-amber-500 px-3 text-sm font-black text-slate-950 hover:bg-amber-400"
                >
                  Cari akar persamaan
                </button>
                {quadraticError && <p role="alert" className="mt-2 text-xs font-bold text-rose-700">{quadraticError}</p>}
                {quadraticSolution && (
                  <div aria-live="polite" className="mt-2 rounded-xl bg-amber-50 p-2 text-center">
                    <p className="text-sm font-black text-slate-900">Δ = {formatCalculatorNumber(quadraticSolution.discriminant)}</p>
                    <p className="mt-1 text-xs font-bold text-slate-800">{quadraticSolution.roots.length ? quadraticSolution.roots.map((root, index) => `x${index + 1} = ${formatCalculatorNumber(root)}`).join(' · ') : 'Tidak ada akar real'}</p>
                    <details className="mt-2 text-left text-[11px] text-slate-700"><summary className="cursor-pointer font-extrabold text-amber-950">Langkah penyelesaian</summary><ol className="mt-1 list-decimal space-y-1 pl-5">{quadraticSteps.map((step, index) => <li key={`quadratic-${index}`}>{step}</li>)}</ol></details>
                  </div>
                )}
              </div>
            )}

            {showThreeVariableSolver && (
              <div className="rounded-2xl border border-amber-200 bg-white/75 p-3 pointer-events-auto">
                <p className="mb-2 text-xs font-black text-slate-800">Sistem tiga variabel linear</p>
                {threeEquations.map((equation, index) => (
                  <label key={`equation-${index}`} className="mb-2 block text-[10px] font-bold text-slate-600">
                    Persamaan {index + 1}
                    <input
                      value={equation}
                      onChange={(event) => setThreeEquations((current) => current.map((value, position) => position === index ? event.target.value : value))}
                      aria-label={`Persamaan linear ${index + 1}`}
                      placeholder="x + y + z = 6"
                      className="mt-1 min-h-10 w-full rounded-xl border border-amber-200 bg-white px-3 text-sm font-semibold text-slate-900 outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
                    />
                  </label>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    try {
                      const result = explainThreeVariableSystem(threeEquations as [string, string, string]);
                      setThreeSolution(result.solution);
                      setThreeSteps(result.steps);
                      setThreeError('');
                    } catch (reason) {
                      setThreeSolution(null);
                      setThreeSteps([]);
                      setThreeError(reason instanceof Error ? reason.message : 'Persamaan tidak valid');
                    }
                  }}
                  className="min-h-10 w-full rounded-xl border border-amber-700 bg-amber-500 px-3 text-sm font-black text-slate-950 hover:bg-amber-400"
                >
                  Cari nilai x, y, dan z
                </button>
                {threeError && <p role="alert" className="mt-2 text-xs font-bold text-rose-700">{threeError}</p>}
                {threeSolution && (
                  <div aria-live="polite" className="mt-2 rounded-xl bg-amber-50 p-2 text-center">
                    <div className="grid grid-cols-3 gap-1 text-xs font-black text-slate-900">
                      <p>x = {formatCalculatorNumber(threeSolution.x)}</p>
                      <p>y = {formatCalculatorNumber(threeSolution.y)}</p>
                      <p>z = {formatCalculatorNumber(threeSolution.z)}</p>
                    </div>
                    <details className="mt-2 text-left text-[11px] text-slate-700"><summary className="cursor-pointer font-extrabold text-amber-950">Langkah penyelesaian</summary><ol className="mt-1 list-decimal space-y-1 pl-5">{threeSteps.map((step, index) => <li key={`three-${index}`}>{step}</li>)}</ol></details>
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-4 gap-1.5 pointer-events-auto">
              <div className="col-span-4 grid grid-cols-4 gap-1 rounded-xl border border-amber-200/80 bg-white/25 p-1">
                <button type="button" onClick={() => setShowScientific((value) => !value)} aria-expanded={showScientific} className="min-h-9 rounded-lg border border-amber-200 bg-amber-50 text-[11px] font-black">{showScientific ? 'Sci −' : 'Sci +'}</button>
                <button type="button" onClick={() => setAngleMode((value) => value === 'deg' ? 'rad' : 'deg')} aria-label="Ubah mode sudut" className="min-h-9 rounded-lg border border-amber-200 bg-white/75 text-[11px] font-black">{angleMode.toUpperCase()}</button>
                <button type="button" onClick={() => setMemory(0)} className="min-h-9 rounded-lg border border-amber-200 bg-white/75 text-[11px] font-black">MC</button>
                <button type="button" onClick={() => pressKey('memory-recall')} className="min-h-9 rounded-lg border border-amber-200 bg-white/75 text-[11px] font-black" title={`Memori: ${memory}`}>MR</button>
                <button type="button" onClick={() => setMemory((value) => value + (Number(preview.replace(/\./g, '').replace(',', '.')) || 0))} className="min-h-9 rounded-lg border border-amber-200 bg-white/75 text-[11px] font-black">M+</button>
                <button type="button" onClick={() => setMemory((value) => value - (Number(preview.replace(/\./g, '').replace(',', '.')) || 0))} className="min-h-9 rounded-lg border border-amber-200 bg-white/75 text-[11px] font-black">M−</button>
                <span className="col-span-2 flex items-center justify-center text-[10px] font-bold text-slate-600">Sudut: {angleMode.toUpperCase()}</span>
                {showScientific && SCIENTIFIC_KEYS.map(({ label, value }) => <button key={label} type="button" onClick={() => pressKey(value)} className="min-h-9 rounded-lg border border-amber-200 bg-white/75 text-[11px] font-black">{label}</button>)}
              </div>
              {KEYS.map(({ label, value, kind }) => (
                <button
                  key={`${label}-${value}`}
                  type="button"
                  onClick={() => pressKey(value)}
                  aria-label={value === 'backspace' ? 'Hapus satu karakter' : value === 'equals' ? 'Hitung hasil' : label}
                  className={`min-h-11 rounded-xl border text-sm font-black shadow-sm transition active:translate-y-px focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700 focus-visible:ring-offset-1 ${
                    kind === 'equals'
                      ? 'border-amber-700 bg-amber-500 text-slate-950 hover:bg-amber-400'
                      : kind === 'operator'
                        ? 'border-orange-200 bg-orange-100 text-orange-950 hover:bg-orange-200'
                        : kind === 'utility'
                          ? 'border-amber-200 bg-amber-50 text-amber-950 hover:bg-amber-100'
                          : 'border-white/80 bg-white/85 text-slate-900 hover:bg-white'
                  }`}
                >
                  {value === 'backspace' ? <Delete className="mx-auto h-4 w-4" /> : label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-amber-200/80 pt-2 pointer-events-auto">
              <button
                type="button"
                onClick={() => setShowHistory((current) => !current)}
                aria-expanded={showHistory}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-xl px-2 text-xs font-bold text-slate-700 transition hover:bg-white/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
              >
                <History className="h-3.5 w-3.5" /> Riwayat
              </button>
              <button
                type="button"
                onClick={() => setShowPercent((current) => !current)}
                aria-expanded={showPercent}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-xl px-2 text-xs font-bold text-amber-900 transition hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
              >
                % Persen
              </button>
              <button
                type="button"
                onClick={() => setShowLinearSolver((current) => !current)}
                aria-expanded={showLinearSolver}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-xl px-2 text-xs font-bold text-amber-900 transition hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
              >
                x, y
              </button>
              <button
                type="button"
                onClick={() => setShowPQComparison((current) => !current)}
                aria-expanded={showPQComparison}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-xl px-2 text-xs font-bold text-amber-900 transition hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
              >
                P, Q
              </button>
              <button
                type="button"
                onClick={() => setShowQuadraticSolver((current) => !current)}
                aria-expanded={showQuadraticSolver}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-xl px-2 text-xs font-bold text-amber-900 transition hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
              >
                Kuadrat
              </button>
              <button
                type="button"
                onClick={() => setShowThreeVariableSolver((current) => !current)}
                aria-expanded={showThreeVariableSolver}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-xl px-2 text-xs font-bold text-amber-900 transition hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
              >
                x, y, z
              </button>
              <label className="flex min-h-9 items-center gap-2 text-[11px] font-bold text-slate-700">
                <span>Ukuran</span>
                <select
                  aria-label="Ukuran kalkulator"
                  value={sizePreset === 'custom' ? 'medium' : sizePreset}
                  onChange={(event) => {
                    const preset = event.target.value as Exclude<SizePreset, 'custom'>;
                    setSizePreset(preset);
                    setCustomSize(null);
                    setPosition((current) => current ? clampPosition(current) : current);
                  }}
                  className="rounded-lg border border-amber-200 bg-white/80 px-2 py-1 text-[11px] font-bold text-slate-900 outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
                >
                  <option value="small">Kecil</option>
                  <option value="medium">Sedang</option>
                  <option value="large">Besar</option>
                </select>
              </label>
            </div>

            {showPercent && (
              <div className="rounded-2xl border border-amber-200 bg-white/70 p-3 pointer-events-auto">
                <p className="text-xs font-black text-slate-800">Alat hitung persentase</p>
                <div className="mt-2 grid grid-cols-3 gap-1 rounded-xl bg-amber-100/80 p-1">
                  {([
                    ['of', '% dari'],
                    ['ratio', 'A dari B'],
                    ['change', 'Naik/turun'],
                  ] as const).map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setPercentMode(mode)}
                      aria-pressed={percentMode === mode}
                      className={`min-h-8 rounded-lg px-1 text-[10px] font-black transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700 ${percentMode === mode ? 'bg-amber-500 text-slate-950 shadow-sm' : 'text-slate-700 hover:bg-white/70'}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="mt-2 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                  <label className="min-w-0">
                    <span className="sr-only">{percentMode === 'change' ? 'Nilai awal' : percentMode === 'ratio' ? 'Nilai bagian' : 'Persentase'}</span>
                    <input
                      value={percentA}
                      onChange={(event) => setPercentA(event.target.value.replace(/[^\d.,+-]/g, ''))}
                      inputMode="decimal"
                      placeholder={percentMode === 'change' ? 'Nilai awal' : percentMode === 'ratio' ? 'Bagian' : 'Persen'}
                      className="min-h-10 w-full min-w-0 rounded-xl border border-amber-200 bg-white px-2 text-center text-sm font-bold text-slate-900 outline-none placeholder:text-[10px] placeholder:text-slate-400 focus-visible:ring-2 focus-visible:ring-amber-700"
                    />
                  </label>
                  <span aria-hidden="true" className="text-xs font-black text-amber-900">{percentMode === 'of' ? '% dari' : percentMode === 'ratio' ? 'dari' : 'ke'}</span>
                  <label className="min-w-0">
                    <span className="sr-only">{percentMode === 'change' ? 'Nilai akhir' : 'Nilai total'}</span>
                    <input
                      value={percentB}
                      onChange={(event) => setPercentB(event.target.value.replace(/[^\d.,+-]/g, ''))}
                      inputMode="decimal"
                      placeholder={percentMode === 'change' ? 'Nilai akhir' : 'Total'}
                      className="min-h-10 w-full min-w-0 rounded-xl border border-amber-200 bg-white px-2 text-center text-sm font-bold text-slate-900 outline-none placeholder:text-[10px] placeholder:text-slate-400 focus-visible:ring-2 focus-visible:ring-amber-700"
                    />
                  </label>
                </div>
                <div className="mt-2 flex items-center justify-between gap-2 rounded-xl bg-amber-50 px-3 py-2">
                  <span className="text-[10px] font-bold text-slate-600">
                    {percentMode === 'of' ? 'Hasil' : percentMode === 'ratio' ? 'Persentase bagian' : 'Persentase perubahan'}
                  </span>
                  <output aria-live="polite" className="text-sm font-black tabular-nums text-amber-950">{percentResult || '—'}</output>
                </div>
              </div>
            )}

            <div className="flex items-center gap-2 px-1 pointer-events-auto">
              <Eye className="h-3.5 w-3.5 shrink-0 text-slate-600" aria-hidden="true" />
              <label htmlFor="calculator-opacity" className="shrink-0 text-[10px] font-bold text-slate-700">Transparansi</label>
              <input
                id="calculator-opacity"
                type="range"
                min={45}
                max={100}
                value={opacity}
                onChange={(event) => setOpacity(Number(event.target.value))}
                aria-label="Transparansi kalkulator"
                className="h-2 min-w-0 flex-1 accent-amber-600"
              />
              <span className="w-8 text-right text-[10px] font-bold tabular-nums text-slate-600">{opacity}%</span>
            </div>

            <button
              type="button"
              onClick={() => setClickThrough((current) => !current)}
              aria-pressed={clickThrough}
              className={`flex min-h-10 items-center justify-between gap-2 rounded-xl border px-3 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700 ${clickThrough ? 'border-amber-500 bg-amber-100 text-amber-950' : 'border-amber-200/80 bg-white/50 text-slate-700 hover:bg-white/75'}`}
            >
              <span className="inline-flex items-center gap-2">
                <MousePointer2 className="h-3.5 w-3.5" /> Tembus layar
              </span>
              <span className="text-[10px] font-semibold opacity-75">{clickThrough ? 'Aktif · area kosong tembus' : 'Nonaktif'}</span>
            </button>

            {showHistory && (
              <div className="max-h-28 overflow-y-auto rounded-xl border border-amber-200/80 bg-white/55 p-2 pointer-events-auto">
                {history.length ? history.map((item, index) => (
                  <button
                    key={`${item.expression}-${index}`}
                    type="button"
                    onClick={() => {
                      setExpression(item.expression);
                      editRangeRef.current = { start: item.expression.length, end: item.expression.length };
                      setLastResult(item.result);
                    }}
                    title="Klik untuk membuka dan mengedit perhitungan ini"
                    className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-[11px] font-semibold text-slate-700 hover:bg-amber-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
                  >
                    <span className="truncate">{item.expression}</span>
                    <span className="shrink-0 font-black text-amber-900">{item.result}</span>
                  </button>
                )) : <p className="px-2 py-1 text-[11px] font-semibold text-slate-500">Hasil yang dihitung akan muncul di sini.</p>}
              </div>
            )}
            <button
              type="button"
              aria-label="Ubah ukuran panel kalkulator"
              title="Tarik untuk mengubah ukuran"
              onPointerDown={onResizeStart}
              onPointerMove={onResizeMove}
              onPointerUp={() => { resizeStartRef.current = null; }}
              onPointerCancel={() => { resizeStartRef.current = null; }}
              className="ml-auto flex h-6 w-6 touch-none cursor-nwse-resize items-center justify-center rounded-md text-amber-900/65 hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700 pointer-events-auto"
            >
              <Grip className="h-4 w-4 rotate-45" />
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
