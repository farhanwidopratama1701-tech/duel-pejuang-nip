'use client';

import React from 'react';

/**
 * Renders a stacked vertical fraction (numerator over horizontal bar over denominator).
 */
function StackedFraction({ num, den }: { num: string; den: string }) {
  return (
    <span
      className="inline-flex flex-col items-center align-middle mx-0.5 leading-none text-[0.88em] font-semibold"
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
 * Matches simple fractions like:
 *  - (105 + 16)/7
 *  - 1/2, 4/7, 360/12
 * Avoids dates like 17/08/1945 (negative lookbehind/lookahead for `/`),
 * avoids years like 20/2023 when preceded by "No."/"UU"/"Tahun",
 * and avoids URLs.
 */
const FRACTION_REGEX =
  /(?<![A-Za-z0-9/])(\([^()]{1,24}\)|\d{1,5})\s*\/\s*(\d{1,5})(?![A-Za-z0-9/])/g;


const SUPERSCRIPT_DIGITS: Record<string, string> = {
  '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5',
  '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁺': '+', '⁻': '-', '⁼': '=',
};

function normalizeCalculationSuperscripts(text: string): string {
  // Parenthesized superscript groups are often PDF-rendered arithmetic such as
  // (18 - 4)/(3 - 1), not powers. Restore those groups to normal-sized math.
  return text.replace(/⁽([⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼\s−]+)⁾/g, (_match, body: string) => {
    const plain = Array.from(body as string, (char) => SUPERSCRIPT_DIGITS[char] ?? (char === '−' ? '-' : char)).join('');
    return `(${plain})`;
  });
}

function shouldSkipFractionContext(fullText: string, matchStart: number, num: string, den: string): boolean {
  // Skip large 4-digit denominator that looks like a regulation/year (e.g. 20/2023, 1945/2024)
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
 * Inline renderer that turns numeric fractions into stacked vertical fractions.
 */
export function renderMathInline(text: string, keyPrefix = 'm'): React.ReactNode {
  if (!text) return text;
  text = normalizeCalculationSuperscripts(text);
  if (!text.includes('/')) return text;

  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  FRACTION_REGEX.lastIndex = 0;

  while ((match = FRACTION_REGEX.exec(text)) !== null) {
    const [full, rawNum, rawDen] = match;
    const start = match.index;

    if (shouldSkipFractionContext(text, start, rawNum, rawDen)) {
      continue;
    }

    if (start > lastIndex) {
      nodes.push(text.slice(lastIndex, start));
    }

    const cleanNum = rawNum.startsWith('(') && rawNum.endsWith(')') ? rawNum.slice(1, -1) : rawNum;
    nodes.push(<StackedFraction key={`${keyPrefix}-${start}`} num={cleanNum} den={rawDen} />);
    lastIndex = start + full.length;
  }

  if (nodes.length === 0) return text;
  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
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
 * Renders question stems, options, and explanations with:
 * - Real HTML <table> for pipe-delimited table rows (e.g. TIU Pola Bilangan)
 * - Stacked vertical fractions for numeric math fractions (e.g. 1/2 -> 1 over 2)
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
      <div className={`flex flex-col gap-2 whitespace-pre-line ${className}`}>
        {splitExplanationParagraphs(text).map((paragraph, index) => (
          <p key={`paragraph-${index}`} className="leading-relaxed">
            {renderMathInline(paragraph, `t-${index}`)}
          </p>
        ))}
      </div>
    );
  }

  return (
    <div className={`flex flex-col gap-2.5 ${className}`}>
      {blocks.map((block, bIdx) => {
        if (block.kind === 'text') {
          const joined = block.lines.join('\n').trim();
          if (!joined) return null;
          return (
            <p key={`txt-${bIdx}`} className="whitespace-pre-line leading-relaxed">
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
