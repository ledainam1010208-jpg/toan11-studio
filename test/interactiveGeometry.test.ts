import { describe, expect, it } from 'vitest';
import { buildScene, editSegment, planeThrough, planeHit, segmentHit } from '../src/geometry/intersections';
import { readProblem } from '../src/geometry/construction';
import { SOLID_PRESETS } from '../src/geometry/solids';
import type { ConstructionItem } from '../src/geometry/types';
import {
  sketchScene,
  rememberNames,
  editPart,
  hitPart,
  align,
  snap,
  transform,
  type Shape,
} from '../src/geometry/sketch';
import { templates } from '../src/components/GeometryFormulas';
import { renderToString } from 'katex';
const solid = SOLID_PRESETS.pyramid_parallelogram;
const ink = { color: '#2244bb', dashed: false };
const seg = (from: string, to: string): ConstructionItem => ({
  id: from + to,
  kind: 'segment',
  from,
  to,
  step: 0,
  ...ink,
});
const plane = (ids: string): ConstructionItem => ({
  id: ids,
  kind: 'plane_highlight',
  vertexIds: [...ids],
  step: 0,
  ...ink,
});
const diagonals = [seg('A', 'C'), seg('B', 'D')];
describe('Không gian', () => {
  it('chỉ nhận giao điểm duy nhất trên cả hai đoạn', () => {
    expect(segmentHit([0, 0, 0], [2, 0, 0], [1, -1, 0], [1, 1, 0])).toEqual([1, 0, 0]);
    expect(segmentHit([0, 0, 0], [2, 0, 0], [1, -1, 1], [1, 1, 1])).toBeUndefined();
    expect(segmentHit([0, 0, 0], [2, 0, 0], [3, -1, 0], [3, 1, 0])).toBeUndefined();
    expect(segmentHit([0, 0, 0], [2, 0, 0], [1, 0, 0], [3, 0, 0])).toBeUndefined();
    expect(segmentHit([0, 0, 0], [0, 0, 0], [1, 0, 0], [3, 0, 0])).toBeUndefined();
  });
  it('giữ tên khi dựng tiếp, xóa phụ thuộc và hoàn tác', () => {
    const scene = buildScene(solid, [...diagonals, seg('S', 'I')]);
    expect(scene.intersections.map((i) => i.label)).toEqual(['I']);
    expect(scene.segments.at(-1)?.to).toEqual('I');
    expect(buildScene(solid, scene.items).items).toEqual(scene.items);
    const ac = scene.segments.find((s) => s.id === 'AC')!;
    const next = buildScene(solid, editSegment(scene.items, ac, 'delete'));
    expect(next.points.I).toBeUndefined();
    expect(next.items.map((i) => i.id)).toEqual(['BD']);
    expect(buildScene(solid, scene.items).points.I).toEqual(scene.points.I);
    expect(buildScene(SOLID_PRESETS.pyramid_regular_square, diagonals).intersections).toHaveLength(0);
  });
  it('không tự đổi tên giao điểm khác khi xóa một đoạn', () => {
    const cube = SOLID_PRESETS.cube;
    const scene = buildScene(cube, [...diagonals, seg("A'", "C'"), seg("B'", "D'")]);
    const [a, b] = scene.intersections;
    expect(b).toBeDefined();
    const next = buildScene(
      cube,
      scene.items.filter((i) => i.id !== 'BD')
    );
    expect(next.points[a.label]).toBeUndefined();
    expect(next.points[b.label]).toEqual(b.position);
  });
  it('tính đoạn cắt mặt, giao tuyến và bỏ các trường hợp song song', () => {
    const ground = planeThrough([0, 0, 0], [0, 0, 1], [0, 1, 0])!;
    expect(planeHit([-1, 2, 2], [1, 2, 2], ground)).toEqual([0, 2, 2]);
    expect(planeHit([1, 2, 2], [2, 2, 2], ground)).toBeUndefined();
    expect(planeHit([0, 0, 0], [0, 1, 0], ground)).toBeUndefined();
    for (const items of [
      [seg('B', 'D'), plane('SAC')],
      [plane('SAC'), seg('B', 'D')],
    ]) {
      expect(buildScene(solid, items).intersections).toHaveLength(1);
    }
    const scene = buildScene(solid, [plane('SAC'), plane('SBD')]);
    const trace = scene.segments.find((s) => s.kind === 'trace')!;
    expect([trace.from, trace.to].sort()).toEqual(['I', 'S']);
    expect(scene.points.I[1]).toBeCloseTo(0);
    expect(buildScene(solid, [plane('SAC'), plane('SCA')]).intersections).toHaveLength(0);
  });
  it('tính lại giao điểm khi dịch thiết diện', () => {
    const slice: ConstructionItem = {
      kind: 'cross_section',
      pointIds: ['A', 'B', 'C'],
      id: 'slice',
      offset: 0.5,
      color: ink.color,
      step: 0,
    };
    const scene = buildScene(solid, [slice]);
    if (!scene.intersections.length) slice.offset = -0.5;
    const first = buildScene(solid, [slice]);
    expect(first.intersections).toHaveLength(4);
    const second = buildScene(
      solid,
      first.items.map((item) =>
        item.kind === 'cross_section' ? { ...item, offset: 2 * item.offset } : item
      )
    );
    for (const hit of first.intersections) expect(second.points[hit.label][1]).toBeCloseTo(1);
  });
  it('đọc ký hiệu giao và dùng lại tên cho đoạn tiếp theo', () => {
    for (const problem of [
      'Hình chóp S.ABCD. K = AC ∩ BD. Nối SK.',
      'Hình chóp S.ABCD. K = AC ∩ (SBD). Nối SK.',
    ]) {
      const parsed = readProblem(problem)!;
      const scene = buildScene(solid, parsed.constructions);
      expect(scene.intersections[0].label).toEqual('K');
      expect(scene.segments.some((s) => s.from === 'S' && s.to === 'K')).toBe(true);
    }
    const p = readProblem('Hình chóp S.ABCD, SA ⊥ (ABCD). Tìm ∠(SC, (ABCD))')!;
    expect(p.constructions.some((i) => i.kind === 'segment' && i.from === 'A' && i.to === 'C')).toBe(true);
  });
  it('các công thức hợp lệ', () =>
    templates.forEach(([, , tex]) => expect(() => renderToString(tex)).not.toThrow()));
});
describe('Bảng phẳng', () => {
  const square: Shape = {
    id: 's',
    kind: 'polygon',
    points: [
      { x: 0, y: 0 },
      { x: 64, y: 0 },
      { x: 64, y: 64 },
      { x: 0, y: 64 },
    ],
    shapeName: 'Hình vuông',
    ...ink,
  };
  it('căn lưới và ưu tiên điểm hình học', () => {
    expect(snap({ x: 62, y: 27 }, true)).toEqual({ x: 64, y: 32 });
    expect(snap({ x: 62, y: 27 }, false)).toEqual({ x: 62, y: 27 });
    expect(snap({ x: 62, y: 27 }, true, [{ x: 60, y: 30, name: 'I', type: 'cross' }])).toEqual({
      x: 60,
      y: 30,
    });
    expect(
      align({ id: 'a', kind: 'line', a: { x: 10, y: 12 }, b: { x: 14, y: 15 }, ...ink }, true, [])
    ).toBeUndefined();
  });
  it('sửa một cạnh, giữ điểm chia khi xoay, xóa độc lập từng cạnh', () => {
    const edge = hitPart({ x: 32, y: 4 }, sketchScene([square]).parts)!;
    const next = editPart([square], edge, { marks: [0.5, 1 / 3], dashed: true });
    const scene = sketchScene(next.map((s) => transform(s, { x: 32, y: 32 }, Math.PI / 2)));
    expect(scene.points.filter((v) => v.type === 'mark')).toHaveLength(2);
    expect(scene.points.find((v) => v.name === 'M')?.x).toBeCloseTo(64);
    expect(scene.parts.filter((p) => p.dashed)).toHaveLength(1);
    expect(sketchScene(editPart(next, scene.parts[0], { hidden: true })).parts).toHaveLength(3);
  });
  it('giữ tên điểm sau khi nối tiếp và xóa cạnh khác', () => {
    const [s] = rememberNames([square]);
    const edge = sketchScene([s]).parts[0];
    const marked = editPart([s], edge, { marks: [0.5] });
    const next = rememberNames([
      ...marked,
      { ...ink, id: 'z', kind: 'line', a: { x: 32, y: 0 }, b: { x: 32, y: 64 } },
    ]);
    expect(sketchScene(next).parts.at(-1)?.name).toBe('ME');
    expect(sketchScene(editPart([s], edge, { hidden: true })).parts.map((p) => p.name)).toEqual([
      'BC',
      'CD',
      'DA',
    ]);
  });
  it('tính giao của đoạn và đường tròn, tiếp xúc và giao chéo', () => {
    const line: Shape = { kind: 'line', id: 'a', a: { x: 0, y: 32 }, b: { x: 64, y: 32 }, ...ink };
    const circle: Shape = { kind: 'circle', id: 'c', cx: 32, cy: 32, r: 16, ...ink };
    const count = (s: Shape) => sketchScene([line, s]).points.filter((v) => v.type === 'cross').length;
    expect(count(circle)).toBe(2);
    expect(count({ ...circle, cy: 48 })).toBe(1);
    expect(count({ ...line, id: 'b', a: { x: 32, y: 0 }, b: { x: 32, y: 64 } })).toBe(1);
  });
});
