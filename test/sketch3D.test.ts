import { describe, it, expect } from 'vitest';
import { camera, oblique, front, shiftDepth, skewExample } from '../src/geometry/sketchView';
import { sketchScene, editPart, projection, rememberNames, STEP, type Shape } from '../src/geometry/sketch';
import { buildScene, segmentHit } from '../src/geometry/intersections';
import { SOLID_PRESETS } from '../src/geometry/solids';
import { readProblem } from '../src/geometry/construction';
const base = { origin: { x: 260, y: 220, z: 17 }, zoom: 0.9 };
const ink = { dashed: false, color: '#256394' };
const line: Shape = { id: 'l', kind: 'line', a: { x: 0, y: 0 }, b: { x: 64, y: 64 }, ...ink };
const other: Shape = { ...line, id: 'm', a: { x: 64, y: 0 }, b: { x: 0, y: 64 } };
const hits = (shapes: Shape[]) => sketchScene(shapes).points.filter((p) => p.type === 'cross');
describe('Phân biệt giao điểm và giao hình chiếu', () => {
  it('nâng một đoạn xóa giao điểm ảo, trở lại mặt cũ thì khôi phục', () => {
    const pair = rememberNames([line, other]);
    expect(hits(pair)).toHaveLength(1);
    const up = shiftDepth(pair[1], STEP);
    expect(hits([line, up])).toEqual([]);
    expect(hits([line, shiftDepth(up, -STEP)])).toHaveLength(1);
    expect(hits([shiftDepth(line, STEP), up])[0]).toMatchObject({ x: 32, y: 32, z: STEP });
  });
  it('độ sâu ở hai đầu không cần bằng nhau, chỉ xét đúng vị trí cắt', () => {
    const diagonal = { ...line, a: { ...line.a, z: 32 }, b: { ...line.b, z: -32 } };
    expect(hits([diagonal, other])).toHaveLength(1);
    expect(hits([diagonal, shiftDepth(other, 1)])).toHaveLength(0);
    expect(segmentHit([0, 0, 0], [1, 1, 1], [0, 1, 0.00000001], [1, 0, 1.00000001])).toBeUndefined();
  });
  it('giao với đoạn thẳng đứng, hai đỉnh cùng hình chiếu khác độ sâu vẫn tách biệt', () => {
    const vertical = { ...other, a: { x: 32, y: 32, z: -3 }, b: { x: 32, y: 32, z: 3 } };
    const s = sketchScene([line, vertical]);
    expect(s.points).toHaveLength(5);
    expect(s.parts).toHaveLength(2);
    expect(s.points.at(-1)?.type).toBe('cross');
    const v = sketchScene([line, shiftDepth(line, 32)]);
    expect(v.points).toHaveLength(4);
    expect(v.points.map((p) => p.name)).toEqual(['A', 'B', 'C', 'D']);
  });
  it('không nhầm hai đường chéo nhau khi xoay, chỉ che nét xa ở chỗ chồng', () => {
    const pair = skewExample(640, 480);
    const s = sketchScene(pair);
    const lens = camera({ ...base, ...front }, 640, 480, 0);
    expect(lens.bridges(s.parts)[0].front.shape.id).toEqual(pair[1].id);
    expect(
      camera({ ...base, yaw: Math.PI, pitch: 0 }, 640, 480, 0).bridges(s.parts)[0].front.shape.id
    ).toEqual(pair[0].id);
    expect(camera({ ...base, yaw: Math.PI / 2, pitch: 0 }, 640, 480, 0).bridges(s.parts)).toHaveLength(0);
    for (let i = 0; i < 30; i++) {
      const c = camera({ ...base, yaw: i * 0.35, pitch: Math.sin(i) }, 640, 480, 0);
      c.bridges(s.parts);
      expect(c.bridges(sketchScene([line, other]).parts)).toHaveLength(0);
      expect(hits(pair)).toEqual([]);
    }
  });
  it('mặt vẽ nghiêng có phép chiếu ngược, nhìn cạnh không tự đoán tọa độ', () => {
    const real = { x: 42, y: 11, z: 64 };
    for (const pose of [oblique, front, { yaw: 2.3, pitch: -0.82 }]) {
      const c = camera({ ...base, ...pose }, 800, 600, 64);
      const p = c.unproject(c.project(real))!;
      expect(p.x).toBeCloseTo(real.x);
      expect(p.y).toBeCloseTo(real.y);
      expect(p.z).toBe(real.z);
    }
    expect(camera({ ...base, yaw: Math.PI / 2, pitch: 0 }, 800, 600, 0).unproject(real)).toBeUndefined();
  });
  it('chia đoạn, hình chiếu vuông góc theo ba tọa độ', () => {
    const diagonal = { ...line, a: { ...line.a, z: 96 } };
    const edge = sketchScene([diagonal]).parts[0];
    const marked = editPart([diagonal], edge, { marks: [0.5, 1 / 3] });
    expect(
      sketchScene(marked)
        .points.slice(2)
        .map((p) => p.z)
    ).toEqual([48, 64]);
    expect(projection({ x: 4, y: 2, z: 0 }, { x: 0, y: 0 }, { x: 4, y: 0, z: 4 })?.z).toBeCloseTo(2);
  });
  it('phân biệt đường tròn khác mặt và đoạn xuyên mặt phẳng', () => {
    const disc: Shape = { ...ink, kind: 'circle', id: 'c', cx: 32, cy: 32, r: 16 };
    expect(hits([line, shiftDepth(disc, 32)])).toEqual([]);
    expect(hits([disc, shiftDepth({ ...disc, id: 'd', cx: 40 }, 32)])).toEqual([]);
    expect(hits([disc, { ...line, a: { x: 48, y: 32, z: -20 }, b: { x: 48, y: 32, z: 20 } }])).toHaveLength(
      1
    );
  });
  it('bảng 3D không sinh giao điểm cho đường chéo trên hai mặt đối của lập phương', () => {
    const parsed = readProblem("Cho hình lập phương ABCD.A'B'C'D'. I = AC ∩ B'D'.")!;
    const scene = buildScene(SOLID_PRESETS.cube, parsed.constructions);
    expect(scene.points.I).toBeUndefined();
    expect(scene.intersections).toHaveLength(0);
  });
});
