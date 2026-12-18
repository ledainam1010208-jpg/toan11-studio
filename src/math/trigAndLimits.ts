import { parse } from 'mathjs/number';

/** Chuẩn hóa biểu thức nhập tay từ giáo viên (vd "can(x)", "2x", "ln(x)") sang cú pháp mathjs */
export function normalizeMathJsExpr(raw: string): string {
  return raw
    .trim()
    .replace(/\bcan\(/gi, 'sqrt(')
    .replace(/\bln\(/gi, 'log(')
    .replace(/\bpi\b/gi, 'pi')
    .replace(/(\d)(x|m|sin|cos|tan|cot|sqrt|log|abs)/gi, '$1*$2');
}

export interface CompiledFunc {
  evaluate: (x: number, m?: number) => number;
  usesParamM: boolean;
  error?: string;
}

export function compileMathExpression(rawExpr: string): CompiledFunc {
  const normalized = normalizeMathJsExpr(rawExpr);
  if (!normalized) {
    return { evaluate: () => NaN, usesParamM: false, error: 'Biểu thức đang trống' };
  }
  const usesParamM = /\bm\b/.test(normalized);
  try {
    if (normalized.length > 240) throw new Error('Biểu thức quá dài.');
    const expression = parse(normalized);
    const functions = new Set([
      'sin',
      'cos',
      'tan',
      'cot',
      'sqrt',
      'abs',
      'log',
      'log10',
      'log2',
      'exp',
      'asin',
      'acos',
      'atan',
      'floor',
      'ceil',
      'sign',
      'cbrt',
      'nthRoot',
    ]);
    const symbols = new Set(['x', 'm', 'pi', 'e']);
    expression.traverse((node, path, parent) => {
      if (node.type === 'SymbolNode') {
        const name = node.toString();
        if (parent?.type === 'FunctionNode' && path === 'fn' ? functions.has(name) : symbols.has(name))
          return;
        throw new Error('Chỉ dùng biến x, m và các hàm số được hỗ trợ.');
      }
      if (
        node.type === 'OperatorNode' &&
        'op' in node &&
        !['+', '-', '*', '/', '^', '%'].includes(String(node.op))
      )
        throw new Error('Phép tính chưa được hỗ trợ.');
      if (!['OperatorNode', 'ParenthesisNode', 'ConstantNode', 'FunctionNode'].includes(node.type))
        throw new Error('Chỉ nhập biểu thức số thực theo x.');
    });
    const code = expression.compile();
    return {
      usesParamM,
      evaluate: (x: number, m = 0) => {
        try {
          const val = code.evaluate({ x, m, e: Math.E, pi: Math.PI });
          if (typeof val === 'number' && Number.isFinite(val)) return val;
          return NaN;
        } catch {
          return NaN;
        }
      },
    };
  } catch (err) {
    return {
      evaluate: () => NaN,
      usesParamM,
      error:
        err instanceof Error && /^(Chỉ|Phép|Biểu)/.test(err.message)
          ? err.message
          : 'Hãy kiểm tra dấu ngoặc và cú pháp hàm số.',
    };
  }
}

export interface LimitAnalysis {
  leftSamples: { x: number; y: number }[];
  rightSamples: { x: number; y: number }[];
  leftLimit: number | 'pos_inf' | 'neg_inf' | 'none';
  rightLimit: number | 'pos_inf' | 'neg_inf' | 'none';
  overallText: string;
  hasRemovableHole: boolean;
  holeY?: number;
}

function classifySideLimit(samples: { x: number; y: number }[]): number | 'pos_inf' | 'neg_inf' | 'none' {
  const valid = samples.filter((s) => Number.isFinite(s.y));
  if (valid.length < 2) return 'none';
  const last = valid[valid.length - 1].y;
  const prev = valid[valid.length - 2].y;

  if (Math.abs(last) >= 1e4 && Math.abs(last) > Math.abs(prev) * 3) {
    return last > 0 ? 'pos_inf' : 'neg_inf';
  }
  if (Math.abs(last - prev) < Math.max(0.05, Math.abs(last) * 0.02)) {
    return Math.abs(last) < 1e-6 ? 0 : Number(last.toFixed(4));
  }
  return 'none';
}

function formatLimitVal(v: number | 'pos_inf' | 'neg_inf' | 'none'): string {
  if (v === 'pos_inf') return '+∞';
  if (v === 'neg_inf') return '-∞';
  if (v === 'none') return 'Chưa xác định';
  return String(v);
}

/**
 * Phân tích trực quan giới hạn tại x0 (gồm bảng tiến trái/phải, lỗ khuyết 0/0, tiệm cận đứng).
 */
export function analyzeLimitAt(fn: (x: number, m?: number) => number, x0: number, m = 0): LimitAnalysis {
  const deltas = [0.2, 0.05, 0.01, 0.001, 0.0001, 0.00001, 0.000001];
  const leftSamples = deltas.map((d) => ({ x: x0 - d, y: fn(x0 - d, m) }));
  const rightSamples = deltas.map((d) => ({ x: x0 + d, y: fn(x0 + d, m) }));

  const leftLimit = classifySideLimit(leftSamples);
  const rightLimit = classifySideLimit(rightSamples);

  const exactAtX0 = fn(x0, m);
  let overallText = '';
  let hasRemovableHole = false;
  let holeY: number | undefined;

  if (
    typeof leftLimit === 'number' &&
    typeof rightLimit === 'number' &&
    Math.abs(leftLimit - rightLimit) < 0.02
  ) {
    const avg = Number(((leftLimit + rightLimit) / 2).toFixed(4));
    overallText = `lim = ${avg}`;
    if (!Number.isFinite(exactAtX0) || Math.abs(exactAtX0 - avg) > 0.05) {
      hasRemovableHole = true;
      holeY = avg;
    }
  } else if (leftLimit === rightLimit && (leftLimit === 'pos_inf' || leftLimit === 'neg_inf')) {
    overallText = `lim = ${formatLimitVal(leftLimit)} (Tiệm cận đứng)`;
  } else if (leftLimit === 'none' || rightLimit === 'none') {
    overallText = 'Chưa đủ dữ liệu từ hai phía';
  } else {
    overallText = `Trái: ${formatLimitVal(leftLimit)} ≠ Phải: ${formatLimitVal(rightLimit)}`;
  }

  return {
    leftSamples,
    rightSamples,
    leftLimit,
    rightLimit,
    overallText,
    hasRemovableHole,
    holeY,
  };
}

/** Đạo hàm số bậc 1 (sai phân trung tâm) phục vụ vẽ tiếp tuyến trượt */
export function numericalDerivative(fn: (x: number, m?: number) => number, x0: number, m = 0): number {
  const h = 1e-5;
  const fPlus = fn(x0 + h, m);
  const fMinus = fn(x0 - h, m);
  const at = fn(x0, m);
  if (![at, fPlus, fMinus].every(Number.isFinite)) return NaN;
  const left = (at - fMinus) / h,
    right = (fPlus - at) / h;
  if (Math.abs(left - right) > 0.001 * Math.max(1, Math.abs(left), Math.abs(right))) return NaN;
  return (fPlus - fMinus) / (2 * h);
}

/** Tra cứu giá trị lượng giác chính xác dạng căn thức cho các góc đặc biệt (bội của 15°/30°/45°) */
const SPECIAL_RAD_MAP: Record<number, { rad: string; sin: string; cos: string; tan: string; cot: string }> =
  {
    0: { rad: '0', sin: '0', cos: '1', tan: '0', cot: 'KXĐ' },
    30: { rad: 'π/6', sin: '1/2', cos: '√3/2', tan: '√3/3', cot: '√3' },
    45: { rad: 'π/4', sin: '√2/2', cos: '√2/2', tan: '1', cot: '1' },
    60: { rad: 'π/3', sin: '√3/2', cos: '1/2', tan: '√3', cot: '√3/3' },
    90: { rad: 'π/2', sin: '1', cos: '0', tan: 'KXĐ', cot: '0' },
    120: { rad: '2π/3', sin: '√3/2', cos: '-1/2', tan: '-√3', cot: '-√3/3' },
    135: { rad: '3π/4', sin: '√2/2', cos: '-√2/2', tan: '-1', cot: '-1' },
    150: { rad: '5π/6', sin: '1/2', cos: '-√3/2', tan: '-√3/3', cot: '-√3' },
    180: { rad: 'π', sin: '0', cos: '-1', tan: '0', cot: 'KXĐ' },
    210: { rad: '7π/6', sin: '-1/2', cos: '-√3/2', tan: '√3/3', cot: '√3' },
    225: { rad: '5π/4', sin: '-√2/2', cos: '-√2/2', tan: '1', cot: '1' },
    240: { rad: '4π/3', sin: '-√3/2', cos: '-1/2', tan: '√3', cot: '√3/3' },
    270: { rad: '3π/2', sin: '-1', cos: '0', tan: 'KXĐ', cot: '0' },
    300: { rad: '5π/3', sin: '-√3/2', cos: '1/2', tan: '-√3', cot: '-√3/3' },
    315: { rad: '7π/4', sin: '-√2/2', cos: '√2/2', tan: '-1', cot: '-1' },
    330: { rad: '11π/6', sin: '-1/2', cos: '√3/2', tan: '-√3/3', cot: '-√3' },
  };

export function getExactTrigDisplay(degRaw: number) {
  const degNorm = ((Math.round(degRaw) % 360) + 360) % 360;
  const exact = Number.isInteger(degRaw) ? SPECIAL_RAD_MAP[degNorm] : undefined;
  function radiansLabel() {
    if (!Number.isInteger(degRaw)) return (degRaw / 180).toFixed(4) + 'π';
    if (degRaw === 0) return '0';
    let n = Math.abs(degRaw),
      d = 180;
    while (d) [n, d] = [d, n % d];
    const top = degRaw / n;
    return (top === 1 ? '' : top === -1 ? '-' : String(top)) + 'π' + (n === 180 ? '' : '/' + 180 / n);
  }
  const rad = (degRaw * Math.PI) / 180;
  const sinV = Math.sin(rad);
  const cosV = Math.cos(rad);
  const tanV = Math.abs(cosV) < 1e-6 ? null : sinV / cosV;
  const cotV = Math.abs(sinV) < 1e-6 ? null : cosV / sinV;

  return {
    deg: degRaw,
    radLabel: radiansLabel(),
    sinText: exact ? exact.sin : sinV.toFixed(3),
    cosText: exact ? exact.cos : cosV.toFixed(3),
    tanText: exact ? exact.tan : tanV === null ? 'KXĐ' : tanV.toFixed(3),
    cotText: exact ? exact.cot : cotV === null ? 'KXĐ' : cotV.toFixed(3),
    sinVal: sinV,
    cosVal: cosV,
    tanVal: tanV,
    cotVal: cotV,
  };
}

export interface TrigEquationSolution {
  kind: 'sin' | 'cos' | 'tan' | 'cot';
  value: number;
  anglesRad: number[];
  formulaLatex: string;
  valid: boolean;
}

/** Giải và tìm tất cả điểm ngọn trên đường tròn lượng giác cho phương trình sin(x)=m, cos(x)=m, tan(x)=m, cot(x)=m */
export function solveBasicTrigEquation(
  kind: 'sin' | 'cos' | 'tan' | 'cot',
  m: number
): TrigEquationSolution {
  if ((kind === 'sin' || kind === 'cos') && (m < -1 || m > 1)) {
    return {
      kind,
      value: m,
      anglesRad: [],
      formulaLatex: '\\text{Vô nghiệm (vì } |m| > 1\\text{)}',
      valid: false,
    };
  }

  if (kind === 'sin') {
    const a = Math.asin(m);
    const b = Math.PI - a;
    const angles = Math.abs(m) === 1 ? [a] : [a, b];
    const degA = Number(((a * 180) / Math.PI).toFixed(3));
    const equals = Math.abs(degA - (a * 180) / Math.PI) < 1e-10 ? '=' : '\\approx';
    return {
      kind,
      value: m,
      anglesRad: angles,
      formulaLatex:
        angles.length === 1
          ? `x ${equals} ${degA}^\\circ + 360^\\circ k`
          : `x ${equals} ${degA}^\\circ + 360^\\circ k \\;\\vee\\; x ${equals} ${Number((180 - degA).toFixed(3))}^\\circ + 360^\\circ k`,
      valid: true,
    };
  }

  if (kind === 'cos') {
    const a = Math.acos(m);
    const angles = Math.abs(m) === 1 ? [a] : [a, -a];
    const degA = Number(((a * 180) / Math.PI).toFixed(3));
    const equals = Math.abs(degA - (a * 180) / Math.PI) < 1e-10 ? '=' : '\\approx';
    return {
      kind,
      value: m,
      anglesRad: angles,
      formulaLatex:
        angles.length === 1
          ? `x ${equals} ${degA}^\\circ + 360^\\circ k`
          : `x ${equals} \\pm ${degA}^\\circ + 360^\\circ k`,
      valid: true,
    };
  }

  if (kind === 'tan') {
    const a = Math.atan(m);
    const degA = Number(((a * 180) / Math.PI).toFixed(3));
    const equals = Math.abs(degA - (a * 180) / Math.PI) < 1e-10 ? '=' : '\\approx';
    return {
      kind,
      value: m,
      anglesRad: [a, a + Math.PI],
      formulaLatex: `x ${equals} ${degA}^\\circ + 180^\\circ k`,
      valid: true,
    };
  }

  // cot
  const a = Math.PI / 2 - Math.atan(m);
  const degA = Number(((a * 180) / Math.PI).toFixed(3));
  const equals = Math.abs(degA - (a * 180) / Math.PI) < 1e-10 ? '=' : '\\approx';
  return {
    kind,
    value: m,
    anglesRad: [a, a + Math.PI],
    formulaLatex: `x ${equals} ${degA}^\\circ + 180^\\circ k`,
    valid: true,
  };
}
