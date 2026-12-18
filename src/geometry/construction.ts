import type { ConstructionItem, ToolMode, Vec3 } from './types';
import { nextPointLabel, resolveAllPoints, vecCross, vecLen, vecSub } from './visibility';
import { SOLID_PRESETS } from './solids';
import { parseGeometryProblem } from './problemParser';

export const tools: Record<ToolMode, [string, number, string]> = {
  orbit: ['Xoay hình', 0, 'Kéo để xoay hình'],
  midpoint: ['Trung điểm', 2, 'Chạm đoạn hoặc hai đầu mút'],
  ratio: ['Chia tỉ lệ', 2, 'Chạm đoạn AB hoặc chọn A rồi B, AM/AB = k'],
  segment: ['Nối đoạn', 2, 'Chọn hai điểm cần nối'],
  perp_line: ['Hạ ⊥ đường', 3, 'Chọn điểm rồi chọn hai điểm trên đường thẳng'],
  perp_plane: ['Hạ ⊥ mặt', 4, 'Chọn điểm rồi chọn ba điểm trên mặt phẳng'],
  plane: ['Tô mặt', 3, 'Chọn ba đỉnh của tam giác'],
  cross_section: ['Thiết diện', 3, 'Chọn ba điểm xác định mặt phẳng cắt'],
};

export function validSelection(mode: ToolMode, ids: string[], points: Record<string, Vec3>) {
  const p = ids.map((id) => points[id]);
  if (p.some((v, i) => !v || p.slice(0, i).some((other) => vecLen(vecSub(v, other)) < 1e-7)))
    return 'Hãy chọn các điểm khác nhau.';
  const flat = (a: Vec3, b: Vec3, c: Vec3) => vecLen(vecCross(vecSub(b, a), vecSub(c, a))) < 1e-7;
  if (p.length === 3 && flat(p[0], p[1], p[2])) return 'Ba điểm thẳng hàng. Hãy chọn lại.';
  if (mode === 'perp_plane' && p.length === 4) {
    const [v, a, b, c] = p;
    if (flat(a, b, c)) return 'Ba điểm cuối thẳng hàng. Hãy chọn lại.';
    const n = vecCross(vecSub(b, a), vecSub(c, a));
    if (Math.abs(n.reduce((sum, k, i) => sum + k * (v[i] - a[i]), 0)) < 1e-7)
      return 'Điểm đầu đã nằm trên mặt phẳng.';
  }
  return '';
}

export function construct(
  mode: ToolMode,
  ids: string[],
  points: Record<string, Vec3>,
  color: string,
  k: number
): ConstructionItem {
  const item = { id: crypto.randomUUID(), step: 0, color };
  const [a, b, c, d] = ids;
  switch (mode) {
    case 'midpoint':
    case 'ratio':
      return {
        ...item,
        kind: 'point_ratio',
        from: a,
        to: b,
        ratio: mode === 'midpoint' ? 0.5 : k,
        label: nextPointLabel(points),
      };
    case 'segment':
      return { ...item, kind: 'segment', from: a, to: b };
    case 'perp_line':
      return {
        ...item,
        kind: 'perpendicular_line',
        from: a,
        lineA: b,
        lineB: c,
        label: nextPointLabel(points, 'H'),
      };
    case 'perp_plane':
      return {
        ...item,
        kind: 'perpendicular_plane',
        from: a,
        planeA: b,
        planeB: c,
        planeC: d,
        label: nextPointLabel(points, 'H'),
      };
    case 'plane':
      return { ...item, kind: 'plane_highlight', vertexIds: ids };
    case 'cross_section':
      return { ...item, kind: 'cross_section', pointIds: [a, b, c], offset: 0 };
    default:
      throw new Error('Chưa chọn phép dựng.');
  }
}

export function readProblem(text: string) {
  const result = parseGeometryProblem(text);
  if (
    result.detectedSummary[0].includes('mặc định') ||
    /hình thang|hình chữ nhật|chóp tam giác đều|tứ diện đều/i.test(text)
  )
    return null;
  const solid = SOLID_PRESETS[result.solidId];
  const points = resolveAllPoints(solid, result.constructions, Infinity);
  const invalid = result.constructions.some((item) => {
    if (item.kind === 'cross_section') return validSelection('cross_section', item.pointIds, points);
    if (item.kind === 'plane_highlight') return validSelection('plane', item.vertexIds.slice(0, 3), points);
    if (item.kind === 'perpendicular_plane')
      return validSelection('perp_plane', [item.from, item.planeA, item.planeB, item.planeC], points);
    if (item.kind === 'perpendicular_line')
      return validSelection('perp_line', [item.from, item.lineA, item.lineB], points);
    return false;
  });
  return invalid ? null : result;
}
