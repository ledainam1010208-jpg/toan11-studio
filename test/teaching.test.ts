import { describe, expect, it } from 'vitest';
import { lessons } from '../src/lessons';
import { questions } from '../src/questions';
import { readProblem, validSelection } from '../src/geometry/construction';
import { SOLID_PRESETS } from '../src/geometry/solids';
import { resolveAllPoints } from '../src/geometry/visibility';
import { splitMathText } from '../src/math/shorthand';
import {
  compileMathExpression,
  numericalDerivative,
  getExactTrigDisplay,
  solveBasicTrigEquation,
  analyzeLimitAt,
} from '../src/math/trigAndLimits';
import katex from 'katex';

describe('Bài mẫu', () => {
  for (const item of lessons)
    it(item.title, () => {
      const parsed = readProblem(item.problem)!;
      expect(parsed?.solidId).toBe(item.solid);
      const points = resolveAllPoints(SOLID_PRESETS[item.solid], parsed.constructions, Infinity);
      for (const line of parsed.constructions) {
        if ('label' in line) expect(points[line.label]).toBeDefined();
      }
      if (item.solid === 'pyramid_sa_perp_square') expect(points.H).toBeDefined();
      if (item.solid === 'pyramid_parallelogram')
        expect(parsed.constructions.some((it) => it.kind === 'cross_section')).toBe(true);
      if (item.solid === 'cube')
        expect(parsed.constructions.filter((it) => it.kind === 'segment')).toHaveLength(2);
    });
  it('kiểm tra cú pháp mọi công thức mẫu', () => {
    const text = lessons.flatMap((it) => it.steps.map((s) => s[1]));
    for (const group of questions)
      for (const [stem, answers, correct, why] of group.items) {
        expect(new Set(answers).size).toBe(4);
        expect(answers[correct]).toBeTruthy();
        text.push(stem, ...answers, why);
      }
    for (const line of text)
      for (const part of splitMathText(line))
        if (part.type === 'math')
          expect(() => katex.renderToString(part.value, { throwOnError: true })).not.toThrow();
  });
  it('loại bỏ khối chưa hỗ trợ và điểm trùng', () => {
    expect(readProblem('abc')).toBeNull();
    expect(readProblem('Cho hình chóp S.ABCD có đáy là hình thang')).toBeNull();
    expect(validSelection('midpoint', ['A', 'A'], SOLID_PRESETS.cube.vertices)).toBeTruthy();
    expect(
      validSelection('cross_section', ['A', 'O', 'C'], SOLID_PRESETS.pyramid_regular_square.vertices)
    ).toBeTruthy();
  });
  it('phân tích dấu phẩy, đỉnh có dấu phẩy trên và đường vuông góc mặt', () => {
    const parsed = readProblem(
      "Cho hình lập phương ABCD.A'B'C'D'. M và N lần lượt là trung điểm A'B' và CD. Kẻ AH ⊥ (BA'C)."
    );
    expect(parsed?.constructions[0]).toMatchObject({ label: 'M', from: "A'", to: "B'" });
    expect(parsed?.constructions[1]).toMatchObject({ label: 'N', from: 'C', to: 'D' });
    expect(parsed?.constructions.some((it) => it.kind === 'perpendicular_plane')).toBe(true);
  });
});
describe('Phân tích số', () => {
  it('không đồng nhất góc với góc cùng phương', () => {
    expect(getExactTrigDisplay(360).radLabel).toBe('2π');
    expect(getExactTrigDisplay(-45).radLabel).toBe('-π/4');
    expect(getExactTrigDisplay(20).radLabel).toBe('π/9');
    expect(solveBasicTrigEquation('sin', 0.3).formulaLatex).toContain('approx');
  });
  it('phân biệt giới hạn trái phải', () => {
    const lim = analyzeLimitAt(compileMathExpression('1/(x-1)').evaluate, 1);
    expect(lim.leftLimit).toEqual('neg_inf');
    expect(lim.rightLimit).toEqual('pos_inf');
    expect(numericalDerivative(Math.abs, 0)).toBeNaN();
    expect(numericalDerivative((x) => Math.sin(x) / x, 0)).toBeNaN();
  });
  it('từ chối biến lạ, cú pháp sai và biểu thức không phải hàm số', () => {
    for (const x of ['q+x', 'sin(', 'x=3', '[1,2]', 'foo(x)', ''])
      expect(compileMathExpression(x).error).toBeTruthy();
    expect(compileMathExpression('2x+sin(pi/2)+m').evaluate(2, 3)).toBeCloseTo(8);
  });
});
