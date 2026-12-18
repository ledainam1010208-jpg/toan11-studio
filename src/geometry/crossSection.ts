import type { SolidDefinition, Vec3 } from './types';
import { vecAdd, vecCross, vecDot, vecLen, vecLerp, vecNormalize, vecScale, vecSub } from './visibility';

const EPS = 1e-5;

/**
 * Cắt một đa diện lồi bằng mặt phẳng đi qua 3 điểm (p1, p2, p3),
 * có thể tịnh tiến song song thêm một khoảng `offset` dọc theo pháp tuyến.
 * Trả về danh sách đỉnh đa giác thiết diện đã sắp xếp theo đúng thứ tự vòng khép kín.
 */
export function computeCrossSection(
  solid: SolidDefinition,
  p1: Vec3,
  p2: Vec3,
  p3: Vec3,
  offset = 0
): Vec3[] {
  const rawNormal = vecCross(vecSub(p2, p1), vecSub(p3, p1));
  if (vecLen(rawNormal) < EPS) {
    return [];
  }
  const normal = vecNormalize(rawNormal);
  const origin = vecAdd(p1, vecScale(normal, offset));
  const dPlane = vecDot(normal, origin);

  const hits: Vec3[] = [];

  function pushUnique(pt: Vec3) {
    for (const existing of hits) {
      if (vecLen(vecSub(pt, existing)) < 1e-4) {
        return;
      }
    }
    hits.push(pt);
  }

  for (const edge of solid.edges) {
    const a = solid.vertices[edge.from];
    const b = solid.vertices[edge.to];
    if (!a || !b) continue;

    const da = vecDot(normal, a) - dPlane;
    const db = vecDot(normal, b) - dPlane;

    if (Math.abs(da) < EPS && Math.abs(db) < EPS) {
      pushUnique(a);
      pushUnique(b);
    } else if (Math.abs(da) < EPS) {
      pushUnique(a);
    } else if (Math.abs(db) < EPS) {
      pushUnique(b);
    } else if ((da > 0 && db < 0) || (da < 0 && db > 0)) {
      const t = da / (da - db);
      pushUnique(vecLerp(a, b, t));
    }
  }

  if (hits.length < 3) {
    return [];
  }

  // Tính tâm đa giác thiết diện
  const centroid: Vec3 = [0, 0, 0];
  for (const pt of hits) {
    centroid[0] += pt[0];
    centroid[1] += pt[1];
    centroid[2] += pt[2];
  }
  centroid[0] /= hits.length;
  centroid[1] /= hits.length;
  centroid[2] /= hits.length;

  // Xây hệ trục 2D (uAxis, vAxis) nằm trên mặt phẳng cắt để sắp xếp các đỉnh theo góc
  const uAxis = vecNormalize(vecSub(hits[0], centroid));
  const vAxis = vecNormalize(vecCross(normal, uAxis));

  const sorted = [...hits].sort((ptA, ptB) => {
    const ra = vecSub(ptA, centroid);
    const rb = vecSub(ptB, centroid);
    const angA = Math.atan2(vecDot(ra, vAxis), vecDot(ra, uAxis));
    const angB = Math.atan2(vecDot(rb, vAxis), vecDot(rb, uAxis));
    return angA - angB;
  });

  return sorted;
}
