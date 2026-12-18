import { describe, expect, it } from 'vitest';
import { convertMathShorthand, splitMathText } from '../src/math/shorthand';
import { SOLID_PRESETS } from '../src/geometry/solids';
import {
  computeEdgeVisibility,
  projectPointToLine,
  projectPointToPlane,
  resolveAllPoints,
} from '../src/geometry/visibility';
import { computeCrossSection } from '../src/geometry/crossSection';

describe('Math Shorthand -> LaTeX', () => {
  it('converts Vietnamese math shortcuts accurately', () => {
    expect(convertMathShorthand('SA vuong (ABCD)')).toBe('SA \\perp  (ABCD)');
    expect(convertMathShorthand('MN songsong AB')).toBe('MN \\parallel  AB');
    expect(convertMathShorthand('can(3)/2')).toBe('\\sqrt{3}/2');
    expect(convertMathShorthand('goc(SC, (ABCD)) = 60 deg')).toBe(
      '\\widehat{(SC, (ABCD))} = 60 ^\\circ'
    );
    expect(convertMathShorthand('a <= b => a != c')).toBe('a \\le  b \\Rightarrow  a \\neq  c');
  });

  it('splits mixed Vietnamese text and inline/display math', () => {
    const parts = splitMathText('Ta có $SA vuong (ABCD)$ và $$x = can(2)$$ nhé.');
    expect(parts).toHaveLength(5);
    expect(parts[1]).toEqual({ type: 'math', value: 'SA \\perp  (ABCD)', display: false });
    expect(parts[3]).toEqual({ type: 'math', value: 'x = \\sqrt{2}', display: true });
  });
});

describe('3D Solid Visibility (Auto Hidden-Line Dashed)', () => {
  it('classifies exactly 3 hidden edges and 9 visible edges for a cube viewed from front-top-right', () => {
    const cube = SOLID_PRESETS.cube;
    const vis = computeEdgeVisibility(cube, [5, 5, 5]);
    const visibleCount = vis.filter(Boolean).length;
    const hiddenCount = vis.filter((v) => !v).length;

    expect(cube.edges).toHaveLength(12);
    expect(visibleCount).toBe(9);
    expect(hiddenCount).toBe(3);
  });

  it('computes exact orthogonal projection onto line and plane', () => {
    const footLine = projectPointToLine([0, 2, 0], [0, 0, 0], [2, 2, 0]);
    expect(footLine[0]).toBeCloseTo(1, 5);
    expect(footLine[1]).toBeCloseTo(1, 5);
    expect(footLine[2]).toBeCloseTo(0, 5);

    const footPlane = projectPointToPlane([1.5, 4, -2], [0, 0, 0], [1, 0, 0], [0, 0, 1]);
    expect(footPlane[0]).toBeCloseTo(1.5, 5);
    expect(footPlane[1]).toBeCloseTo(0, 5);
    expect(footPlane[2]).toBeCloseTo(-2, 5);
  });

  it('resolves midpoint and perpendicular constructions up to maxStep', () => {
    const solid = SOLID_PRESETS.pyramid_sa_perp_square;
    const pts = resolveAllPoints(
      solid,
      [
        {
          id: 'm1',
          kind: 'point_ratio',
          label: 'M',
          from: 'S',
          to: 'C',
          ratio: 0.5,
          color: '#facc15',
          step: 1,
        },
        {
          id: 'm2',
          kind: 'point_ratio',
          label: 'N',
          from: 'A',
          to: 'B',
          ratio: 0.5,
          color: '#facc15',
          step: 2,
        },
      ],
      1
    );

    expect(pts.M).toBeDefined();
    expect(pts.N).toBeUndefined();
    expect(pts.M[1]).toBeCloseTo(solid.vertices.S[1] / 2, 5);
  });
});

describe('Convex Polyhedron Cross-Section Slicing', () => {
  it('produces a 4-vertex closed trapezoid when slicing S.ABCD through midpoints of SA, SB, BC', () => {
    const solid = SOLID_PRESETS.pyramid_parallelogram;
    const mid = (a: [number, number, number], b: [number, number, number]): [number, number, number] => [
      (a[0] + b[0]) / 2,
      (a[1] + b[1]) / 2,
      (a[2] + b[2]) / 2,
    ];
    const M = mid(solid.vertices.S, solid.vertices.A);
    const N = mid(solid.vertices.S, solid.vertices.B);
    const P = mid(solid.vertices.B, solid.vertices.C);

    const polygon = computeCrossSection(solid, M, N, P, 0);
    expect(polygon).toHaveLength(4);
  });

  it('produces a 6-vertex regular hexagon when slicing a cube through its center perpendicular to diagonal (1,1,1)', () => {
    const cube = SOLID_PRESETS.cube;
    // Plane x + y + z = 1.3 (center of cube is [0, 1.3, 0])
    const polygon = computeCrossSection(cube, [1.3, 0, 0], [0, 1.3, 0], [0, 0, 1.3], 0);
    expect(polygon).toHaveLength(6);
  });
});
