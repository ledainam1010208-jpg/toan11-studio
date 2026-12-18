import type { ConstructionItem, SolidDefinition, Vec3 } from './types';
import {
  computeFacePlanes,
  nextPointLabel,
  resolveAllPoints,
  vecAdd,
  vecCross,
  vecDot,
  vecLen,
  vecLerp,
  vecNormalize,
  vecScale,
  vecSub,
} from './visibility';

const EPS = 1e-7;
export type Plane = { origin: Vec3; normal: Vec3 };
type AutoPoint = Extract<ConstructionItem, { kind: 'intersection' }>;
export type Segment3D = {
  id: string;
  from: string;
  to: string;
  kind: 'edge' | 'aux' | 'drawn' | 'trace';
  color?: string;
  dashed?: boolean;
  hidden?: boolean;
  edgeIndex?: number;
};
// The scalar triple product is zero for coplanar lines, including parallel lines.
// Compare the separation along the common normal against a scale-aware tolerance.
function skew(u: Vec3, v: Vec3, w: Vec3, n: Vec3) {
  const scale = Math.max(1, vecLen(u), vecLen(v), vecLen(w));
  return Math.abs(vecDot(w, n)) > 1e-12 * scale * vecLen(n);
}
export function areSkew(a: Vec3, b: Vec3, c: Vec3, d: Vec3) {
  const u = vecSub(b, a),
    v = vecSub(d, c),
    n = vecCross(u, v);
  if (vecLen(n) <= 1e-12 * vecLen(u) * vecLen(v)) return false;
  return skew(u, v, vecSub(c, a), n);
}
export function segmentHit(a: Vec3, b: Vec3, c: Vec3, d: Vec3) {
  const u = vecSub(b, a),
    v = vecSub(d, c),
    w = vecSub(c, a),
    n = vecCross(u, v);
  const n2 = vecDot(n, n);
  if (n2 <= 1e-24 * vecDot(u, u) * vecDot(v, v)) return;
  if (skew(u, v, w, n)) return;
  const t = vecDot(vecCross(w, v), n) / n2;
  const s = vecDot(vecCross(w, u), n) / n2;
  if (t < -EPS || t > 1 + EPS || s < -EPS || s > 1 + EPS) return;
  const p = vecLerp(a, b, t);
  // Projected crossings of skew lines must never create a point.
  if (vecLen(vecSub(p, vecLerp(c, d, s))) < EPS) return p;
}
export function planeThrough(a: Vec3, b: Vec3, c: Vec3, offset = 0): Plane | undefined {
  const n = vecCross(vecSub(b, a), vecSub(c, a));
  if (vecLen(n) < EPS) return;
  const normal = vecNormalize(n);
  return { normal, origin: vecAdd(a, vecScale(normal, offset)) };
}
export function planeHit(a: Vec3, b: Vec3, { origin, normal }: Plane) {
  const denom = vecDot(vecSub(b, a), normal);
  if (Math.abs(denom) < EPS) return;
  const t = vecDot(vecSub(origin, a), normal) / denom;
  if (t >= -EPS && t <= 1 + EPS) return vecLerp(a, b, t);
}

// Intersect the two infinite planes, then clip their line to the convex solid.
export function clippedTrace(solid: SolidDefinition, a: Plane, b: Plane): [Vec3, Vec3] | undefined {
  const n = vecCross(a.normal, b.normal);
  if (vecLen(n) < EPS) return;
  const p = vecScale(
    vecAdd(
      vecScale(vecCross(b.normal, n), vecDot(a.origin, a.normal)),
      vecScale(vecCross(n, a.normal), vecDot(b.origin, b.normal))
    ),
    1 / vecDot(n, n)
  );
  const direction = vecNormalize(n);
  let low = -Infinity,
    high = Infinity;
  for (const face of computeFacePlanes(solid)) {
    const den = vecDot(face.normal, direction);
    const bound = vecDot(face.normal, vecSub(face.center, p));
    if (Math.abs(den) < EPS) {
      if (bound < -EPS) return;
      continue;
    }
    if (den > 0) high = Math.min(high, bound / den);
    else low = Math.max(low, bound / den);
  }
  if (high - low < EPS || !Number.isFinite(low + high)) return;
  return [vecAdd(p, vecScale(direction, low)), vecAdd(p, vecScale(direction, high))];
}

function inputs(item: ConstructionItem): string[] {
  switch (item.kind) {
    case 'point_ratio':
    case 'segment':
      return [item.from, item.to];
    case 'perpendicular_line':
      return [item.from, item.lineA, item.lineB];
    case 'perpendicular_plane':
      return [item.from, item.planeA, item.planeB, item.planeC];
    case 'plane_highlight':
      return item.vertexIds;
    case 'cross_section':
      return item.pointIds;
    default:
      return [];
  }
}
const source = (...ids: string[]) => JSON.stringify(ids.sort());

// Replay in construction order. Stored source pairs preserve the names used by
// later constructions after an earlier crossing moves or disappears.
export function buildScene(solid: SolidDefinition, raw: ConstructionItem[]) {
  const points = { ...solid.vertices };
  const reserved = { ...points };
  const labels = new Map<string, string>();
  const styles = new Map<string, Extract<ConstructionItem, { kind: 'edge_style' }>>();
  for (const item of raw) {
    if ('label' in item) reserved[item.label] = [0, 0, 0];
    if (item.kind === 'intersection') for (const key of item.sources) labels.set(key, item.label);
    if (item.kind === 'edge_style') styles.set(item.id, item);
  }
  const items: ConstructionItem[] = [];
  const intersections = new Map<string, AutoPoint>();
  const segments: Segment3D[] = [];
  const planes = new Map<string, Plane>();
  function register(position: Vec3, key: string) {
    let label = Object.keys(points).find((name) => vecLen(vecSub(points[name], position)) < EPS);
    if (label) {
      const auto = intersections.get(label);
      if (auto && !auto.sources.includes(key)) auto.sources.push(key);
      return label;
    }
    const previous = labels.get(key);
    label = previous && !points[previous] ? previous : nextPointLabel(reserved, 'I');
    const item: AutoPoint = {
      id: 'hit:' + label,
      kind: 'intersection',
      sources: [key],
      label,
      position,
      step: 0,
      color: '#00897b',
    };
    intersections.set(label, item);
    items.push(item);
    reserved[label] = points[label] = position;
    return label;
  }
  function addSegment(seg: Segment3D) {
    const style = styles.get(seg.id);
    if (style) {
      seg.hidden = style.hidden;
      if (style.dashed !== undefined) seg.dashed = style.dashed;
      if (style.color) seg.color = style.color;
      items.push(style);
    }
    const a = points[seg.from],
      b = points[seg.to];
    if (vecLen(vecSub(a, b)) < EPS) return;
    if (!seg.hidden) {
      for (const old of segments) {
        if (old.hidden || [old.from, old.to].some((p) => p === seg.from || p === seg.to)) continue;
        const hit = segmentHit(a, b, points[old.from], points[old.to]);
        if (hit) register(hit, source(old.id, seg.id));
      }
      for (const [key, plane] of planes) {
        const hit = planeHit(a, b, plane);
        if (hit) register(hit, source(key, seg.id));
      }
    }
    segments.push(seg);
  }
  solid.edges.forEach(({ from, to }, i) =>
    addSegment({ id: 'edge:' + i, kind: 'edge', from, to, edgeIndex: i })
  );
  solid.defaultAuxSegments?.forEach((s) => addSegment({ ...s, kind: 'aux' }));
  for (const item of raw) {
    if (item.kind === 'intersection' || item.kind === 'edge_style') continue;
    if (inputs(item).some((k) => !points[k])) continue;
    if (item.kind === 'plane_highlight' || item.kind === 'cross_section') {
      const [a, b, c] = inputs(item);
      const plane = planeThrough(
        points[a],
        points[b],
        points[c],
        item.kind === 'cross_section' ? item.offset : 0
      );
      if (!plane) continue;
      items.push(item);
      for (const seg of segments) {
        if (seg.hidden && seg.kind !== 'edge') continue;
        const hit = planeHit(points[seg.from], points[seg.to], plane);
        if (hit) register(hit, source(item.id, seg.id));
      }
      for (const [key, other] of planes) {
        const pair = clippedTrace(solid, other, plane);
        if (!pair) continue;
        const id = 'trace:' + source(key, item.id);
        const from = register(pair[0], id + ':0'),
          to = register(pair[1], id + ':1');
        if (
          !segments.some(
            (s) => !s.hidden && ((s.from === from && s.to === to) || (s.from === to && s.to === from))
          )
        )
          addSegment({ id, from, to, kind: 'trace', color: '#00897b' });
      }
      planes.set(item.id, plane);
      continue;
    }
    if ('label' in item) {
      const p = resolveAllPoints({ ...solid, vertices: points }, [item], Infinity)[item.label];
      if (!p) continue;
      points[item.label] = p;
    }
    items.push(item);
    if (item.kind !== 'point_ratio') {
      const to = item.kind === 'segment' ? item.to : item.label;
      addSegment({
        id: item.id,
        kind: 'drawn',
        from: item.from,
        to,
        color: item.color,
        dashed: item.dashed,
      });
    }
  }
  return { items, points, segments, intersections: [...intersections.values()] };
}

export function editSegment(
  items: ConstructionItem[],
  segment: Segment3D,
  edit: 'delete' | { color?: string; dashed?: boolean }
) {
  if (segment.kind === 'drawn') {
    if (edit === 'delete') return items.filter((it) => it.id !== segment.id);
    return items.map((it) => (it.id === segment.id ? { ...it, ...edit } : it));
  }
  const style: ConstructionItem = {
    kind: 'edge_style',
    id: segment.id,
    step: 0,
    color: segment.color ?? '',
    dashed: segment.dashed,
    ...(edit === 'delete' ? { hidden: true } : edit),
  };
  return [...items.filter((it) => it.id !== segment.id), style];
}
