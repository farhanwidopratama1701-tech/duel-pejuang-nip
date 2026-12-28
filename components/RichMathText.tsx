'use client';

import React from 'react';

/**
 * Renders a stacked vertical fraction (numerator over horizontal bar over denominator).
 */
function StackedFraction({ num, den }: { num: string; den: string }) {
  return (
    <span
      className="inline-flex flex-col items-center align-middle mx-0.5 leading-none text-[0.86em] font-semibold"
      aria-label={`${num} per ${den}`}
    >
      <span className="px-0.5 pb-[1px] border-b border-current text-center leading-tight">
        {num.trim()}
      </span>
      <span className="px-0.5 pt-[1px] text-center leading-tight">
        {den.trim()}
      </span>
    </span>
  );
}

/**
 * Renders a radical (square root or indexed root) with a proper small superscript index
 * and crisp overline vinculum over the radicand.
 */
function RadicalExpr({ index, radicand }: { index: string; radicand: string }) {
  return (
    <span className="inline-flex items-baseline align-middle mx-0.5 font-semibold" aria-label={`akar pangkat ${index} dari ${radicand}`}>
      <sup className="text-[0.6em] leading-none -mr-0.5 relative -top-[0.45em] font-bold">
        {index}
      </sup>
      <span className="leading-none text-[1.05em]">√</span>
      <span className="border-t border-current px-0.5 leading-tight pt-[1px]">
        {radicand}
      </span>
    </span>
  );
}

const SUPERSCRIPT_DIGITS: Record<string, string> = {
  '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4',
  '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9',
  '⁺': '+', '⁻': '-', '⁼': '=',
};

const UNICODE_FRAC_TO_SLASH: Record<string, string> = {
  '¼': '1/4', '½': '1/2', '¾': '3/4',
  '⅓': '1/3', '⅔': '2/3',
  '⅕': '1/5', '⅖': '2/5', '⅗': '3/5', '⅘': '4/5',
  '⅙': '1/6', '⅚': '5/6',
  '⅛': '1/8', '⅜': '3/8', '⅝': '5/8', '⅞': '7/8',
};

function normalizeCalculationText(text: string): string {
  // Restore parenthesized superscript arithmetic groups such as (18 - 4)/(3 - 1)
  let out = text.replace(/⁽([⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼\s−]+)⁾/g, (_match, body: string) => {
    const plain = Array.from(body, (char) => SUPERSCRIPT_DIGITS[char] ?? (char === '−' ? '-' : char)).join('');
    return `(${plain})`;
  });
  // Normalize mathematical italic/bold Unicode alphanumerics (e.g. 𝑥 -> x)
  out = out.replace(/[\u{1D400}-\u{1D7FF}]/gu, (ch) => ch.normalize('NFKC'));
  // Normalize Unicode single-glyph fractions (e.g. ¼ -> 1/4)
  out = out.replace(/[¼½¾⅓⅔⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞]/gu, (ch) => UNICODE_FRAC_TO_SLASH[ch] ?? ch);
  // Render-time safeguard for flattened PDF superscript fractions (e.g. "5 ¹ 4" -> "5 1/4")
  out = out.replace(/([⁰¹²³⁴⁵⁶⁷⁸⁹]+)\s+(\d+)(?=\s|$|[÷×+\-−:=,.)])/gu, (_m, sup: string, den: string) => {
    const num = Array.from(sup, (ch) => SUPERSCRIPT_DIGITS[ch] ?? ch).join('');
    return `${num}/${den}`;
  });
  // Convert plain "2akar2" or "akar 225" -> "2√2", "√225"
  out = out.replace(/(^|[^\p{L}])(\d*)\s*akar\s*(\d+)/giu, (_m, lead: string, coeff: string, rad: string) => {
    return `${lead}${coeff}√${rad}`;
  });
  return out;
}

/**
 * Combined inline math token regex:
 *  1) Indexed or square roots: ³√8, ²√2, √(x+1), √225
 *  2) Fractions: (105 + 16)/7, 1/4, 5/3
 *  3) Powers with caret: 2^5, x^2, (3²)^2, 10^-3
 *  4) Subscripts with underscore: U_n, x_1
 */
const MATH_TOKEN_REGEX =
  /([²³⁴⁵⁶⁷⁸⁹⁰\d]?)√(\([^()]+\)|[\d.,]+|[A-Za-z]+)|(?<![A-Za-z0-9/])(\([^()]{1,24}\)|\d{1,5})\s*\/\s*(\d{1,5})(?![A-Za-z0-9/])|([A-Za-z0-9)²³⁴⁵⁶⁷⁸⁹⁰]+)\^(\([^()]+\)|-?\d+|[A-Za-z]+)|([A-Za-z])_([A-Za-z0-9]+)/g;

function shouldSkipFractionContext(fullText: string, matchStart: number, num: string, den: string): boolean {
  if (/^\d{4}$/.test(den) && Number(den) >= 1900 && Number(den) <= 2100 && !num.startsWith('(')) {
    return true;
  }
  const before = fullText.slice(Math.max(0, matchStart - 16), matchStart).toLowerCase();
  if (/(?:no\.?|uu|pp|permen|pasal|ayat|tahun|thn|tgl|tanggal|sk|kepres|inpres)\s*$/.test(before)) {
    return true;
  }
  if (/https?:|www\./.test(before)) {
    return true;
  }
  return false;
}

/**
 * Unified inline math renderer supporting:
 * - Stacked vertical fractions & mixed fractions (e.g. 5 1/4 -> 5 with stacked 1/4)
 * - Square roots & indexed roots (e.g. √2 -> ²√2, 2akar2 -> 2 ²√2, ³√8 -> ³√8)
 * - Superscript powers (e.g. 2^5 -> 2⁵, x^2 -> x²)
 * - Subscripts (e.g. U_n -> Uₙ)
 */
export function renderMathInline(text: string, keyPrefix = 'm'): React.ReactNode {
  if (!text) return text;
  const normalized = normalizeCalculationText(text);
  if (!/[\/√^_]/.test(normalized)) return normalized;

  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  MATH_TOKEN_REGEX.lastIndex = 0;

  while ((match = MATH_TOKEN_REGEX.exec(normalized)) !== null) {
    const [full, rootPrefix, radicand, rawNum, rawDen, powBase, powExp, subBase, subVal] = match;
    const start = match.index;

    // Case 1: Radical / root expression
    if (radicand !== undefined) {
      if (start > lastIndex) nodes.push(normalized.slice(lastIndex, start));
      let coeff = '';
      let index = '2';
      if (rootPrefix) {
        if (SUPERSCRIPT_DIGITS[rootPrefix]) {
          index = SUPERSCRIPT_DIGITS[rootPrefix];
        } else {
          // e.g. "2√2" means 2 * ²√2
          coeff = rootPrefix;
          index = '2';
        }
      }
      const cleanRad = radicand.startsWith('(') && radicand.endsWith(')') ? radicand.slice(1, -1) : radicand;
      if (coeff) nodes.push(coeff);
      nodes.push(<RadicalExpr key={`${keyPrefix}-r-${start}`} index={index} radicand={cleanRad} />);
      lastIndex = start + full.length;
      continue;
    }

    // Case 2: Fraction
    if (rawNum !== undefined && rawDen !== undefined) {
      if (shouldSkipFractionContext(normalized, start, rawNum, rawDen)) {
        continue;
      }
      if (start > lastIndex) nodes.push(normalized.slice(lastIndex, start));
      const cleanNum = rawNum.startsWith('(') && rawNum.endsWith(')') ? rawNum.slice(1, -1) : rawNum;
      nodes.push(<StackedFraction key={`${keyPrefix}-f-${start}`} num={cleanNum} den={rawDen} />);
      lastIndex = start + full.length;
      continue;
    }

    // Case 3: Superscript power (e.g. 2^5, x^2)
    if (powBase !== undefined && powExp !== undefined) {
      if (start > lastIndex) nodes.push(normalized.slice(lastIndex, start));
      const cleanExp = powExp.startsWith('(') && powExp.endsWith(')') ? powExp.slice(1, -1) : powExp;
      nodes.push(
        <span key={`${keyPrefix}-p-${start}`} className="inline-flex items-baseline">
          {powBase}
          <sup className="text-[0.72em] leading-none font-semibold relative -top-[0.42em]">{cleanExp}</sup>
        </span>
      );
      lastIndex = start + full.length;
      continue;
    }

    // Case 4: Subscript (e.g. U_n, x_1)
    if (subBase !== undefined && subVal !== undefined) {
      if (start > lastIndex) nodes.push(normalized.slice(lastIndex, start));
      nodes.push(
        <span key={`${keyPrefix}-s-${start}`} className="inline-flex items-baseline">
          {subBase}
          <sub className="text-[0.72em] leading-none font-semibold relative top-[0.2em]">{subVal}</sub>
        </span>
      );
      lastIndex = start + full.length;
    }
  }

  if (nodes.length === 0) return normalized;
  if (lastIndex < normalized.length) {
    nodes.push(normalized.slice(lastIndex));
  }
  return nodes;
}

interface TableBlock {
  kind: 'table';
  rows: string[][];
}
interface TextBlock {
  kind: 'text';
  lines: string[];
}
type Block = TableBlock | TextBlock;

function splitBlocks(text: string): Block[] {
  const lines = text.split('\n');
  const blocks: Block[] = [];
  let currentText: string[] = [];
  let currentTable: string[][] = [];

  const flushText = () => {
    if (currentText.length > 0) {
      blocks.push({ kind: 'text', lines: currentText });
      currentText = [];
    }
  };
  const flushTable = () => {
    if (currentTable.length >= 2) {
      blocks.push({ kind: 'table', rows: currentTable });
    } else if (currentTable.length === 1) {
      currentText.push(currentTable[0].join(' | '));
    }
    currentTable = [];
  };

  for (const line of lines) {
    const trimmed = line.trim();
    const isTableRow = trimmed.includes('|') && trimmed.split('|').length >= 2;
    if (isTableRow) {
      flushText();
      currentTable.push(trimmed.split('|').map((c) => c.trim()));
    } else {
      flushTable();
      currentText.push(line);
    }
  }
  flushText();
  flushTable();
  return blocks;
}

function splitExplanationParagraphs(text: string): string[] {
  // Imported explanations commonly use a middle dot as a paragraph separator.
  return text
    .replace(/\s+·\s+/g, '\n\n')
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
}

interface RichMathTextProps {
  text: string;
  className?: string;
  /** Compact mode renders collapsed inline preview without full table */
  compact?: boolean;
}

/**
 * Unified math & structured text renderer for question stems, options, and ALL
 * explanation sections (Konteks Soal, Penjelasan, Langkah hitung sederhana, etc.).
 */
export default function RichMathText({ text, className = '', compact = false }: RichMathTextProps) {
  if (!text) return null;

  if (compact) {
    const clean = text.replace(/\s*\|\s*/g, ' · ').replace(/\n+/g, ' ').trim();
    return <span className={className}>{renderMathInline(clean, 'c')}</span>;
  }

  const blocks = splitBlocks(text);
  const hasTable = blocks.some((b) => b.kind === 'table');

  if (!hasTable) {
    return (
      <div className={`flex flex-col gap-2 whitespace-pre-line break-words [overflow-wrap:anywhere] ${className}`}>
        {splitExplanationParagraphs(text).map((paragraph, index) => (
          <p key={`paragraph-${index}`} className="leading-relaxed">
            {renderMathInline(paragraph, `t-${index}`)}
          </p>
        ))}
      </div>
    );
  }

  return (
    <div className={`flex flex-col gap-2.5 min-w-0 ${className}`}>
      {blocks.map((block, bIdx) => {
        if (block.kind === 'text') {
          const joined = block.lines.join('\n').trim();
          if (!joined) return null;
          return (
            <p key={`txt-${bIdx}`} className="whitespace-pre-line break-words [overflow-wrap:anywhere] leading-relaxed">
              {renderMathInline(joined, `p-${bIdx}`)}
            </p>
          );
        }

        const [header, ...bodyRows] = block.rows;
        return (
          <div
            key={`tbl-${bIdx}`}
            className="w-fit max-w-full overflow-x-auto rounded-xl border border-line bg-surface"
          >
            <table className="border-collapse text-left text-xs sm:text-sm tabular-nums">
              <thead>
                <tr className="bg-surface-2 text-ink">
                  {header.map((cell, cIdx) => (
                    <th
                      key={`h-${cIdx}`}
                      className="px-4 py-2 font-bold border-b border-r last:border-r-0 border-line whitespace-nowrap"
                    >
                      {renderMathInline(cell, `h-${bIdx}-${cIdx}`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {bodyRows.map((row, rIdx) => (
                  <tr
                    key={`r-${rIdx}`}
                    className={rIdx % 2 === 1 ? 'bg-background/60' : 'bg-surface'}
                  >
                    {row.map((cell, cIdx) => {
                      const isTarget = cell === '?';
                      return (
                        <td
                          key={`c-${cIdx}`}
                          className={`px-4 py-2 border-b last:border-b-0 border-r last:border-r-0 border-line text-center whitespace-nowrap ${
                            isTarget ? 'font-bold text-primary bg-primary-soft/50' : 'font-medium text-ink'
                          }`}
                        >
                          {renderMathInline(cell, `td-${bIdx}-${rIdx}-${cIdx}`)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      })}
    </div>
  );
}
