import type { Vec3 } from './types';
import { segmentHit } from './intersections';
import { pointToSegmentDist, type Pt2D as Point, type RecognizedShape } from '../math/sketchRecognizer';

export const STEP = 32;
const EPS = 0.00001;
export type Ink = { color: string; dashed: boolean };
type Side = Partial<Ink> & { hidden?: boolean; marks?: number[] };
export type Shape = (RecognizedShape | ({ id: string; kind: 'point'; p: Point } & Ink)) & {
  sides?: Record<number, Side>;
  names?: string[];
  // A circle lies in the plane z = depth. Other shapes store z per vertex.
  depth?: number;
};
export type Part = Ink & { shape: Shape; index: number; key: string; ends?: [Point, Point]; name: string };
export type Vertex = Point & { name: string; type: 'vertex' | 'mark' | 'cross' };
export const zOf = (p: Point) => p.z ?? 0;
export const xyz = (p: Point): Vec3 => [p.x, p.y, zOf(p)];
export const atDepth = (p: Point, z: number): Point => (z ? { x: p.x, y: p.y, z } : { x: p.x, y: p.y });
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y, zOf(a) - zOf(b));
export const interpolate = (a: Point, b: Point, t: number) => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
  ...(a.z || b.z ? { z: zOf(a) + (zOf(b) - zOf(a)) * t } : {}),
});
export function projection(p: Point, a: Point, b: Point) {
  const length = dist(a, b);
  if (length < EPS) return;
  return interpolate(
    a,
    b,
    ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y) + (zOf(p) - zOf(a)) * (zOf(b) - zOf(a))) /
      (length * length)
  );
}
export function nearest(p: Point, points: Vertex[], radius = 14) {
  let found: Vertex | undefined;
  for (const v of points) {
    const d = dist(p, v);
    if (d < radius) {
      found = v;
      radius = d;
    }
  }
  return found;
}
export const roundGrid = (n: number) => Math.round(n / STEP) * STEP;
export function snap(p: Point, grid: boolean, points: Vertex[] = []): Point {
  const vertex = nearest(p, points);
  if (vertex) return { x: vertex.x, y: vertex.y };
  return grid ? { x: roundGrid(p.x), y: roundGrid(p.y) } : { x: p.x, y: p.y };
}
export function align(shape: Shape, grid: boolean, points: Vertex[]): Shape | undefined {
  const alignPoint = (p: Point) => snap(p, grid, points);
  if (shape.kind === 'line') {
    const a = alignPoint(shape.a),
      b = alignPoint(shape.b);
    return dist(a, b) > EPS ? { ...shape, a, b } : undefined;
  }
  if (shape.kind === 'polygon') {
    let pts = shape.points.map(alignPoint);
    if (grid && shape.shapeName === 'Hình vuông') {
      const { x, y } = snap(shape.points[0], true);
      const r = Math.max(STEP, roundGrid(dist(shape.points[0], shape.points[1])));
      pts = [
        { x, y },
        { x: x + r, y },
        { x: x + r, y: y + r },
        { x, y: y + r },
      ];
    }
    if (pts.some((p, i) => pts.slice(0, i).some((v) => dist(v, p) < EPS))) return;
    return { ...shape, points: pts };
  }
  if (shape.kind === 'circle') {
    const { x, y } = alignPoint({ x: shape.cx, y: shape.cy });
    return { ...shape, cx: x, cy: y, r: grid ? Math.max(STEP, roundGrid(shape.r)) : shape.r };
  }
  return shape;
}

export function verticesOf(s: Shape): Point[] {
  switch (s.kind) {
    case 'line':
      return [s.a, s.b];
    case 'polygon':
    case 'freehand':
      return s.points;
    case 'point':
      return [s.p];
    case 'circle':
      return [atDepth({ x: s.cx, y: s.cy }, s.depth ?? 0)];
  }
}
export function centerOf(shapes: Shape[]) {
  let x0 = Infinity,
    x1 = -Infinity,
    y0 = Infinity,
    y1 = -Infinity;
  for (const s of shapes)
    for (const { x, y } of verticesOf(s)) {
      const r = s.kind === 'circle' ? s.r : 0;
      x0 = Math.min(x0, x - r);
      x1 = Math.max(x1, x + r);
      y0 = Math.min(y0, y - r);
      y1 = Math.max(y1, y + r);
    }
  return { x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
}
export function transform(s: Shape, center: Point, angle: number, dx = 0, dy = 0, dz = 0): Shape {
  const c = Math.cos(angle),
    t = Math.sin(angle);
  function map(p: Point) {
    const x = p.x - center.x,
      y = p.y - center.y;
    return atDepth({ x: center.x + dx + x * c - y * t, y: center.y + dy + x * t + y * c }, zOf(p) + dz);
  }
  switch (s.kind) {
    case 'line':
      return { ...s, a: map(s.a), b: map(s.b) };
    case 'polygon':
    case 'freehand':
      return { ...s, points: s.points.map(map) };
    case 'point':
      return { ...s, p: map(s.p) };
    case 'circle': {
      const p = map({ x: s.cx, y: s.cy });
      return { ...s, cx: p.x, cy: p.y, depth: (s.depth ?? 0) + dz };
    }
  }
}
export function editPart(shapes: Shape[], part: Part, changes: Side) {
  return shapes.flatMap<Shape>((s) => {
    if (s.id !== part.shape.id) return [s];
    const sides = { ...s.sides, [part.index]: { ...s.sides?.[part.index], ...changes } };
    if (changes.hidden && (s.kind !== 'polygon' || s.points.every((_, i) => sides[i]?.hidden))) return [];
    return [{ ...s, sides }];
  });
}
export function hitPart(p: Point, parts: Part[], tolerance = 11) {
  let choice: Part | undefined;
  for (const part of parts) {
    const s = part.shape;
    let distance = Infinity;
    if (part.ends) distance = pointToSegmentDist(p, ...part.ends);
    else if (s.kind === 'circle') distance = Math.abs(dist(p, { x: s.cx, y: s.cy }) - s.r);
    else if (s.kind === 'point') distance = dist(p, s.p);
    else if (s.kind === 'freehand')
      for (let i = 1; i < s.points.length; i++)
        distance = Math.min(distance, pointToSegmentDist(p, s.points[i - 1], s.points[i]));
    if (distance <= tolerance) {
      choice = part;
      tolerance = distance;
    }
  }
  return choice;
}
function crossings(one: Part, two: Part): Point[] {
  if (one.ends && two.ends) {
    const [a, b] = one.ends,
      [c, d] = two.ends;
    const p = segmentHit(xyz(a), xyz(b), xyz(c), xyz(d));
    return p ? [atDepth({ x: p[0], y: p[1] }, p[2])] : [];
  }
  if (one.ends) return crossings(two, one);
  const s = one.shape;
  if (s.kind !== 'circle') return [];
  const z = s.depth ?? 0,
    center = atDepth({ x: s.cx, y: s.cy }, z);
  if (two.ends) {
    const [a, b] = two.ends;
    const dz = zOf(b) - zOf(a);
    if (Math.abs(dz) > 1e-9) {
      const t = (z - zOf(a)) / dz;
      if (t < 0 || t > 1) return [];
      const p = interpolate(a, b, t);
      return Math.abs(dist(center, p) - s.r) < 1e-7 ? [p] : [];
    }
    if (Math.abs(zOf(a) - z) > 1e-9) return [];
    const foot = projection(center, a, b);
    if (!foot) return [];
    const sq = s.r * s.r - dist(center, foot) ** 2;
    if (sq < -EPS) return [];
    const step = Math.sqrt(Math.max(0, sq)) / dist(a, b);
    return [step, -step]
      .map((k) => atDepth({ x: foot.x + k * (b.x - a.x), y: foot.y + k * (b.y - a.y) }, z))
      .filter((p) => pointToSegmentDist(p, a, b) < EPS);
  }
  const other = two.shape;
  if (other.kind !== 'circle' || Math.abs((other.depth ?? 0) - z) > 1e-9) return [];
  const end = atDepth({ x: other.cx, y: other.cy }, z),
    length = dist(center, end);
  if (length < EPS || length > s.r + other.r + EPS || length < Math.abs(s.r - other.r) - EPS) return [];
  const offset = (s.r ** 2 - other.r ** 2 + length ** 2) / (2 * length);
  const base = interpolate(center, end, offset / length);
  const f = Math.sqrt(Math.max(0, s.r ** 2 - offset ** 2)) / length;
  return [f, -f].map((k) =>
    atDepth({ x: base.x - (end.y - center.y) * k, y: base.y + (end.x - center.x) * k }, z)
  );
}

export function sketchScene(shapes: Shape[]) {
  const points: Vertex[] = [],
    parts: Part[] = [];
  const taken = new Set<string>();
  const reserved = new Set(shapes.flatMap((s) => s.names ?? []));
  const anchors = shapes.flatMap((s) =>
    s.names ? verticesOf(s).map((p, i) => ({ ...p, name: s.names![i] })) : []
  );
  const pools = { vertex: 'ABCDEFGHKLPQRSTUVWXYZ', mark: 'MNPQHK', cross: 'IJKT' };
  let index = 1;
  function point(p: Point, type: Vertex['type'], preferred = '') {
    const old = nearest(p, points, EPS);
    if (old) return old;
    if (type !== 'vertex') preferred = anchors.find((v) => dist(v, p) < EPS)?.name ?? '';
    const available = (l: string) => !taken.has(l) && !reserved.has(l);
    while (!available('P' + index)) index++;
    const name =
      (preferred && !taken.has(preferred) ? preferred : [...pools[type]].find(available)) || 'P' + index++;
    taken.add(name);
    const vertex = { ...atDepth(p, zOf(p)), name, type };
    points.push(vertex);
    return vertex;
  }
  const curves: Part[] = [];
  for (const shape of shapes) {
    const vertices = verticesOf(shape);
    const count = shape.kind === 'polygon' ? vertices.length : 1;
    for (let i = 0; i < count; i++) {
      const side = shape.sides?.[i];
      if (side?.hidden) continue;
      const part: Part = {
        shape,
        index: i,
        key: shape.id + ':' + i,
        color: side?.color ?? shape.color,
        dashed: side?.dashed ?? shape.dashed,
        name: 'Nét vẽ',
      };
      if (shape.kind === 'line' || shape.kind === 'polygon') {
        const a = vertices[i],
          b = vertices[(i + 1) % vertices.length];
        if (dist(a, b) < EPS) continue;
        part.ends = [a, b];
        part.name =
          point(a, 'vertex', shape.names?.[i]).name +
          point(b, 'vertex', shape.names?.[(i + 1) % vertices.length]).name;
      } else if (shape.kind === 'circle') {
        part.name = 'Tròn ' + point(vertices[0], 'vertex', shape.names?.[0] ?? 'O').name;
      } else if (shape.kind === 'point') part.name = point(shape.p, 'vertex', shape.names?.[0]).name;
      parts.push(part);
      if (part.ends || part.shape.kind === 'circle') {
        if (part.ends) for (const k of side?.marks ?? []) point(interpolate(...part.ends, k), 'mark');
        for (const prev of curves) {
          if (prev.shape === shape) continue;
          for (const hit of crossings(part, prev)) point(hit, 'cross');
        }
        curves.push(part);
      }
    }
  }
  return { points, parts };
}

// Preserve vertex names when another edge is removed or a new line starts on a marked point.
export function rememberNames(shapes: Shape[]): Shape[] {
  const { points } = sketchScene(shapes);
  return shapes.map((s) => {
    if (s.kind === 'freehand') return s;
    const names = verticesOf(s).map((p, i) => nearest(p, points, EPS)?.name ?? s.names?.[i] ?? '');
    return names.every((name, i) => name === s.names?.[i]) ? s : { ...s, names };
  });
}
