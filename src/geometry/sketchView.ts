import type { Pt2D as Point } from '../math/sketchRecognizer';
import {
  atDepth,
  centerOf,
  dist,
  hitPart,
  roundGrid,
  STEP,
  transform,
  verticesOf,
  zOf,
  type Shape,
  type Part,
  type Vertex,
} from './sketch';
import { bridgeAt } from './bridges';

export const oblique = { yaw: Math.PI / 5, pitch: Math.PI / 7 };
export const front = { yaw: 0, pitch: 0 };
export type View = { yaw: number; pitch: number; origin: Point; zoom: number };
export const planeView: View = { ...front, origin: { x: 0, y: 0 }, zoom: 1 };
export function framing(shapes: Shape[], w: number, h: number) {
  if (!shapes.length) return { origin: { x: roundGrid(w / 2), y: roundGrid(h / 2) }, zoom: 1 };
  const origin: Point = centerOf(shapes);
  let minZ = Infinity,
    maxZ = -Infinity,
    r = 0;
  for (const shape of shapes)
    for (const p of verticesOf(shape)) {
      minZ = Math.min(minZ, zOf(p));
      maxZ = Math.max(maxZ, zOf(p));
    }
  origin.z = (minZ + maxZ) / 2;
  for (const shape of shapes)
    for (const p of verticesOf(shape))
      r = Math.max(r, dist(p, origin) + (shape.kind === 'circle' ? shape.r : 0));
  return { origin, zoom: Math.min(1.25, Math.max(0.05, (Math.min(w, h) - 60) / (2 * Math.max(1, r)))) };
}

// Orthographic rotation around the drawing, independent of the stored geometry.
export function camera(view: View | undefined, w: number, h: number, level: number) {
  const { origin, zoom, yaw, pitch } = view ?? planeView;
  const cx = view ? w / 2 : 0,
    cy = view ? h / 2 : 0;
  const c = Math.cos(yaw),
    s = Math.sin(yaw),
    u = Math.cos(pitch),
    v = Math.sin(pitch);
  function project(p: Point) {
    const x = p.x - origin.x,
      y = p.y - origin.y,
      z = zOf(p) - zOf(origin);
    const t = x * s + z * c;
    return { x: cx + zoom * (x * c - z * s), y: cy + zoom * (y * u - t * v) };
  }
  const depth = (p: Point) =>
    ((p.x - origin.x) * s + (zOf(p) - zOf(origin)) * c) * u + (p.y - origin.y) * v;
  function unproject(p: Point, z = level): Point | undefined {
    // A plane seen edge-on has no unique inverse projection.
    if (Math.abs(c * u) < 0.08) return;
    const x = ((p.x - cx) / zoom + (z - zOf(origin)) * s) / c;
    const y = ((p.y - cy) / zoom + (x * s + (z - zOf(origin)) * c) * v) / u;
    return atDepth({ x: x + origin.x, y: y + origin.y }, z);
  }
  function screenPart(part: Part): Part {
    const shape = part.shape;
    if (part.ends) return { ...part, ends: [project(part.ends[0]), project(part.ends[1])] };
    if (shape.kind === 'circle' && view) {
      const points = Array.from({ length: 129 }, (_, i) => {
        const a = (Math.PI * i) / 64;
        return project({
          x: shape.cx + shape.r * Math.cos(a),
          y: shape.cy + shape.r * Math.sin(a),
          z: shape.depth,
        });
      });
      return { ...part, shape: { ...shape, kind: 'freehand', points } };
    }
    if (shape.kind === 'freehand')
      return { ...part, shape: { ...shape, points: shape.points.map(project) } };
    if (shape.kind === 'point') return { ...part, shape: { ...shape, p: project(shape.p) } };
    return part;
  }
  function hit(p: Point, parts: Part[]) {
    const visible = parts.map(screenPart);
    const match = hitPart(p, visible);
    return match ? parts[visible.indexOf(match)] : undefined;
  }
  function pick(p: Point, points: Vertex[], anyPlane: boolean) {
    let best: Vertex | undefined,
      limit = 14;
    for (const vertex of points) {
      if (!anyPlane && Math.abs(zOf(vertex) - level) > 1e-7) continue;
      const d = dist(p, project(vertex));
      // Prefer the active drawing plane when two vertices project to the same pixel.
      const closerLayer = best && Math.abs(zOf(vertex) - level) < Math.abs(zOf(best) - level);
      if (d < limit - 0.001 || (best && Math.abs(d - limit) < 0.001 && closerLayer)) {
        best = vertex;
        limit = d;
      }
    }
    return best;
  }
  function locate(p: Point, points: Vertex[], grid: boolean, anyPlane: boolean) {
    const existing = pick(p, points, anyPlane);
    if (existing) return atDepth(existing, zOf(existing));
    const raw = unproject(p);
    if (!raw || !grid) return raw;
    return atDepth({ x: roundGrid(raw.x), y: roundGrid(raw.y) }, level);
  }
  function bridges(parts: Part[]) {
    const edges = parts
      .filter((p) => p.ends)
      .map((p) => ({ part: p, coords: p.ends!.map((e) => ({ ...project(e), depth: depth(e) })) }));
    const result = [];
    for (let i = 0; i < edges.length; i++)
      for (let j = 0; j < i; j++) {
        const a = edges[i],
          b = edges[j];
        const over = bridgeAt(a.coords, b.coords);
        if (over)
          result.push({ ...over, front: over.first ? a.part : b.part, back: over.first ? b.part : a.part });
      }
    return result;
  }
  return {
    project,
    depth,
    unproject,
    screenPart,
    hit,
    pick,
    locate,
    bridges,
    origin,
    zoom,
    level,
    spatial: !!view,
  };
}
export type SketchCamera = ReturnType<typeof camera>;
export function shiftDepth(shape: Shape, z: number) {
  return z ? transform(shape, { x: 0, y: 0 }, 0, 0, 0, z) : shape;
}
export function onPlane(points: Vertex[], level: number) {
  return points.filter((p) => Math.abs(zOf(p) - level) < 1e-7).map((p) => ({ ...p, z: 0 }));
}

export function skewExample(w: number, h: number): Shape[] {
  const cx = roundGrid(w / 2),
    cy = roundGrid(h / 2);
  const r = STEP * Math.max(2, Math.min(5, Math.floor((Math.min(w, h) - 50) / (2 * STEP))));
  const line = (dy: number, z: number, color: string): Shape => ({
    kind: 'line',
    id: crypto.randomUUID(),
    color,
    dashed: false,
    a: atDepth({ x: cx - r, y: cy - dy }, z),
    b: atDepth({ x: cx + r, y: cy + dy }, z),
  });
  return [line(r * 0.6, 0, '#6951df'), line(-r * 0.6, STEP * 2, '#e74a64')];
}
