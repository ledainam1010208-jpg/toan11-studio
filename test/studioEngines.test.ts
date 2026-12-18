import { describe, expect, it } from 'vitest';
import { parseGeometryProblem } from '../src/geometry/problemParser';
import { recognizeAndBeautifyStroke } from '../src/math/sketchRecognizer';
import {
  analyzeLimitAt,
  compileMathExpression,
  getExactTrigDisplay,
  numericalDerivative,
  solveBasicTrigEquation,
} from '../src/math/trigAndLimits';

describe('Vietnamese 3D Problem Auto-Parser', () => {
  it('parses pyramid with SA perp base, midpoints, perpendicular foot, and cross-section', () => {
    const res = parseGeometryProblem(
      'Cho hình chóp S.ABCD có đáy là hình vuông, SA vuông góc đáy. Gọi M, N, P lần lượt là trung điểm của SA, SB và BC. Kẻ AH vuông góc SB. Tìm thiết diện cắt bởi mặt phẳng (MNP).'
    );
    expect(res.solidId).toBe('pyramid_sa_perp_square');
    expect(res.constructions.some((c) => c.kind === 'point_ratio' && c.label === 'M')).toBe(true);
    expect(res.constructions.some((c) => c.kind === 'point_ratio' && c.label === 'N')).toBe(true);
    expect(res.constructions.some((c) => c.kind === 'point_ratio' && c.label === 'P')).toBe(true);
    expect(res.constructions.some((c) => c.kind === 'perpendicular_line' && c.label === 'H')).toBe(true);
    expect(res.constructions.some((c) => c.kind === 'cross_section')).toBe(true);
  });

  it('parses ratio points and right prism', () => {
    const res = parseGeometryProblem(
      "Cho lăng trụ đứng ABC.A'B'C'. Gọi M là trung điểm BC, nối A'M."
    );
    expect(res.solidId).toBe('prism_right_triangle');
    expect(res.constructions.some((c) => c.kind === 'point_ratio' && c.label === 'M')).toBe(true);
    expect(res.constructions.some((c) => c.kind === 'segment')).toBe(true);
  });
});

describe('Smart Hand-Sketch Auto-Beautify Recognizer', () => {
  it('snaps a slightly shaky horizontal stroke into a clean horizontal line', () => {
    const shaky = Array.from({ length: 20 }, (_, i) => ({
      x: 50 + i * 12,
      y: 120 + Math.sin(i) * 2.5,
    }));
    const shape = recognizeAndBeautifyStroke(shaky, {
      id: 's1',
      color: '#facc15',
      dashed: false,
    });
    expect(shape.kind).toBe('line');
    if (shape.kind === 'line') {
      expect(shape.a.y).toBe(shape.b.y);
    }
  });

  it('recognizes a rough hand-drawn circle as a mathematical circle', () => {
    const pts = Array.from({ length: 48 }, (_, i) => {
      const a = (i / 47) * Math.PI * 2;
      const jitter = (i % 2 === 0 ? 1 : -1) * 3;
      return { x: 200 + Math.cos(a) * (80 + jitter), y: 200 + Math.sin(a) * (80 - jitter) };
    });
    const shape = recognizeAndBeautifyStroke(pts, {
      id: 's2',
      color: '#38bdf8',
      dashed: false,
    });
    expect(shape.kind).toBe('circle');
    if (shape.kind === 'circle') {
      expect(shape.r).toBeGreaterThan(72);
      expect(shape.r).toBeLessThan(88);
    }
  });

  it('recognizes a 3-sided closed stroke with a near-90deg corner as a right triangle', () => {
    const pts = [
      { x: 100, y: 100 },
      { x: 101, y: 150 },
      { x: 100, y: 220 },
      { x: 170, y: 222 },
      { x: 240, y: 218 },
      { x: 170, y: 159 },
      { x: 103, y: 103 },
    ];
    const shape = recognizeAndBeautifyStroke(pts, {
      id: 's3',
      color: '#34d399',
      dashed: false,
    });
    expect(shape.kind).toBe('polygon');
    if (shape.kind === 'polygon') {
      expect(shape.points).toHaveLength(3);
      expect(shape.shapeName).toBe('Tam giác vuông');
    }
  });
});

describe('Limits, Derivatives & Trigonometry Engine', () => {
  it('detects removable hole 0/0 limit for (x^2 - 4)/(x - 2) at x0 = 2', () => {
    const compiled = compileMathExpression('(x^2 - 4)/(x - 2)');
    expect(compiled.error).toBeUndefined();
    const res = analyzeLimitAt(compiled.evaluate, 2);
    expect(res.hasRemovableHole).toBe(true);
    expect(res.holeY).toBeCloseTo(4, 2);
  });

  it('detects sin(x)/x limit = 1 at x0 = 0 and computes accurate derivative', () => {
    const sinc = compileMathExpression('sin(x)/x');
    const lim = analyzeLimitAt(sinc.evaluate, 0);
    expect(lim.holeY).toBeCloseTo(1, 2);

    const poly = compileMathExpression('x^3 - 3*x');
    expect(numericalDerivative(poly.evaluate, 2)).toBeCloseTo(9, 3);
  });

  it('returns exact radicals and basic trig equation roots', () => {
    const exact60 = getExactTrigDisplay(60);
    expect(exact60.sinText).toBe('√3/2');
    expect(exact60.cosText).toBe('1/2');
    expect(exact60.tanText).toBe('√3');

    const sol = solveBasicTrigEquation('sin', 0.5);
    expect(sol.valid).toBe(true);
    expect(sol.anglesRad).toHaveLength(2);
  });
});
