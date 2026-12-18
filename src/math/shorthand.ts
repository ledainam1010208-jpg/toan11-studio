import katex from 'katex';

function replaceBalancedCall(
  input: string,
  fnName: string,
  replacer: (inner: string) => string
): string {
  const lower = input.toLowerCase();
  const target = `${fnName.toLowerCase()}(`;
  let result = '';
  let i = 0;

  while (i < input.length) {
    const idx = lower.indexOf(target, i);
    if (idx === -1) {
      result += input.slice(i);
      break;
    }
    const prevChar = idx > 0 ? input[idx - 1] : '';
    if (/[a-zA-Z0-9_\\]/.test(prevChar)) {
      result += input.slice(i, idx + target.length);
      i = idx + target.length;
      continue;
    }

    let depth = 0;
    let end = -1;
    for (let j = idx + target.length - 1; j < input.length; j++) {
      if (input[j] === '(') depth++;
      else if (input[j] === ')') {
        depth--;
        if (depth === 0) {
          end = j;
          break;
        }
      }
    }

    if (end === -1) {
      result += input.slice(i);
      break;
    }

    result += input.slice(i, idx);
    const inner = input.slice(idx + target.length, end);
    result += replacer(replaceBalancedCall(inner, fnName, replacer));
    i = end + 1;
  }

  return result;
}

/**
 * Chuyển đổi cú pháp gõ tắt tiếng Việt tự nhiên sang LaTeX chuẩn.
 * Ví dụ: "SA vuong (ABCD) => goc(SC, (ABCD)) = 60 deg, d = can(3)/2"
 */
export function convertMathShorthand(raw: string): string {
  let out = raw;

  // can(expr) -> \sqrt{expr} (hỗ trợ ngoặc lồng nhiều tầng)
  out = replaceBalancedCall(out, 'can', (inner) => `\\sqrt{${inner}}`);

  // goc(A, (BCD)) -> \widehat{(A, (BCD))} (hỗ trợ ngoặc lồng)
  out = replaceBalancedCall(out, 'goc', (inner) => `\\widehat{(${inner})}`);

  // Ký hiệu suy ra, tương đương, mũi tên
  out = out.replace(/<=>/g, '\\Leftrightarrow ');
  out = out.replace(/=>/g, '\\Rightarrow ');
  out = out.replace(/->/g, '\\to ');
  out = out.replace(/!=/g, '\\neq ');
  out = out.replace(/<=/g, '\\le ');
  out = out.replace(/>=/g, '\\ge ');

  // Ký hiệu hình học không gian & tập hợp
  out = out.replace(/_\|_/g, '\\perp ');
  out = out.replace(/\bvuong\b/gi, '\\perp ');
  out = out.replace(/\bsongsong\b/gi, '\\parallel ');
  out = out.replace(/(^|\s)\/\/(\s|$)/g, '$1\\parallel$2');
  out = out.replace(/\bthuoc\b/gi, '\\in ');
  out = out.replace(/\bkhongthuoc\b/gi, '\\notin ');
  out = out.replace(/\bgiao\b/gi, '\\cap ');
  out = out.replace(/\bhop\b/gi, '\\cup ');
  out = out.replace(/\bcon\b/gi, '\\subset ');

  // Hằng số & góc
  out = out.replace(/(?<!\\)\bpi\b/gi, '\\pi');
  out = out.replace(/(?<!\\)\balpha\b/gi, '\\alpha');
  out = out.replace(/(?<!\\)\bbeta\b/gi, '\\beta');
  out = out.replace(/(?<!\\)\bphi\b/gi, '\\varphi');
  out = out.replace(/\bdeg\b/gi, '^\\circ');
  out = out.replace(/\binf\b/gi, '\\infty');

  return out;
}

export interface ParsedSegment {
  type: 'text' | 'math';
  value: string;
  display?: boolean;
}

/**
 * Tách một dòng text chứa công thức trong $...$ hoặc $$...$$ thành các đoạn an toàn.
 */
export function splitMathText(input: string): ParsedSegment[] {
  const segments: ParsedSegment[] = [];
  const regex = /\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(input)) !== null) {
    if (match.index > lastIdx) {
      segments.push({ type: 'text', value: input.slice(lastIdx, match.index) });
    }
    if (match[1] !== undefined) {
      segments.push({
        type: 'math',
        value: convertMathShorthand(match[1].trim()),
        display: true,
      });
    } else if (match[2] !== undefined) {
      segments.push({
        type: 'math',
        value: convertMathShorthand(match[2].trim()),
        display: false,
      });
    }
    lastIdx = regex.lastIndex;
  }

  if (lastIdx < input.length) {
    segments.push({ type: 'text', value: input.slice(lastIdx) });
  }

  return segments;
}

/**
 * Render công thức LaTeX bằng KaTeX (an toàn, không throw khi đang gõ dở).
 */
export function renderKatexSafe(latex: string, displayMode = false): string {
  try {
    return katex.renderToString(latex, {
      displayMode,
      throwOnError: false,
      strict: false,
      trust: false,
    });
  } catch {
    return latex.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  }
}

export const MATH_QUICK_SYMBOLS: { label: string; insert: string; title: string }[] = [
  { label: '⊥', insert: '\\perp ', title: 'Vuông góc' },
  { label: '∥', insert: '\\parallel ', title: 'Song song' },
  { label: '⇒', insert: '\\Rightarrow ', title: 'Suy ra' },
  { label: '⇔', insert: '\\Leftrightarrow ', title: 'Tương đương' },
  { label: '√', insert: '\\sqrt{}', title: 'Căn bậc hai' },
  { label: 'a/b', insert: '\\frac{}{}', title: 'Phân số' },
  { label: '∠', insert: '\\widehat{}', title: 'Góc' },
  { label: '∈', insert: '\\in ', title: 'Thuộc' },
  { label: '∩', insert: '\\cap ', title: 'Giao nhau' },
  { label: '°', insert: '^\\circ', title: 'Độ' },
  { label: 'π', insert: '\\pi', title: 'Pi' },
  { label: '$…$', insert: '$$', title: 'Bọc công thức' },
];
