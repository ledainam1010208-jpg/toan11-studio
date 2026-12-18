import type { ConstructionItem, SolidDefinition, Vec3 } from './types';

export function vecSub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

export function vecAdd(a: Vec3, b: Vec3): Vec3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

export function vecScale(a: Vec3, s: number): Vec3 {
  return [a[0] * s, a[1] * s, a[2] * s];
}

export function vecDot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

export function vecCross(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

export function vecLen(a: Vec3): number {
  return Math.hypot(a[0], a[1], a[2]);
}

export function vecNormalize(a: Vec3): Vec3 {
  const len = vecLen(a);
  if (len < 1e-9) return [0, 0, 0];
  return [a[0] / len, a[1] / len, a[2] / len];
}

export function vecLerp(a: Vec3, b: Vec3, t: number): Vec3 {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

/** Hình chiếu vuông góc của điểm P lên đường thẳng AB */
export function projectPointToLine(p: Vec3, a: Vec3, b: Vec3): Vec3 {
  const ab = vecSub(b, a);
  const lenSq = vecDot(ab, ab);
  if (lenSq < 1e-9) return [...a];
  const t = vecDot(vecSub(p, a), ab) / lenSq;
  return vecAdd(a, vecScale(ab, t));
}

/** Hình chiếu vuông góc của điểm P lên mặt phẳng (ABC) */
export function projectPointToPlane(p: Vec3, a: Vec3, b: Vec3, c: Vec3): Vec3 {
  const n = vecCross(vecSub(b, a), vecSub(c, a));
  const lenSq = vecDot(n, n);
  if (lenSq < 1e-9) return [...a];
  const dist = vecDot(vecSub(p, a), n) / lenSq;
  return vecSub(p, vecScale(n, dist));
}

/** Tính pháp tuyến hướng ra ngoài và tâm của từng mặt */
export function computeFacePlanes(solid: SolidDefinition): { normal: Vec3; center: Vec3 }[] {
  return solid.faces.map((face) => {
    const pts = face.vertexIds.map((id) => solid.vertices[id]);
    const normal = vecNormalize(vecCross(vecSub(pts[1], pts[0]), vecSub(pts[2], pts[0])));
    const center: Vec3 = [0, 0, 0];
    for (const pt of pts) {
      center[0] += pt[0];
      center[1] += pt[1];
      center[2] += pt[2];
    }
    center[0] /= pts.length;
    center[1] /= pts.length;
    center[2] /= pts.length;
    return { normal, center };
  });
}

/**
 * Thuật toán Nét Đứt / Nét Liền chuẩn SGK cho đa diện lồi:
 * Một mặt là "thấy" (front-facing) nếu tích vô hướng giữa pháp tuyến hướng ngoài và vector tới camera > 0.
 * Cạnh của đa diện lồi bị KHUẤT (nét đứt) khi và chỉ khi CẢ HAI mặt kề nó đều quay lưng lại với camera.
 */
export function computeEdgeVisibility(
  solid: SolidDefinition,
  cameraPos: Vec3
): boolean[] {
  const planes = computeFacePlanes(solid);
  const faceVisible = planes.map(
    ({ normal, center }) => vecDot(normal, vecSub(cameraPos, center)) > 1e-5
  );

  return solid.edges.map((edge) => {
    const [f0, f1] = edge.faceIndices;
    // true = nét liền (thấy), false = nét đứt (khuất)
    return Boolean(faceVisible[f0] || faceVisible[f1]);
  });
}

/**
 * Tính tọa độ toàn bộ điểm hiện có (gồm đỉnh gốc của khối + các điểm dựng thêm đến maxStep).
 */
export function resolveAllPoints(
  solid: SolidDefinition,
  constructions: ConstructionItem[],
  maxStep: number
): Record<string, Vec3> {
  const pts: Record<string, Vec3> = {};
  for (const [k, v] of Object.entries(solid.vertices)) {
    pts[k] = [...v];
  }

  for (const item of constructions) {
    if (item.step > maxStep) continue;
    if (item.kind === 'intersection') {
      pts[item.label] = item.position;
    } else if (item.kind === 'point_ratio') {
      const a = pts[item.from];
      const b = pts[item.to];
      if (a && b) {
        pts[item.label] = vecLerp(a, b, item.ratio);
      }
    } else if (item.kind === 'perpendicular_line') {
      const p = pts[item.from];
      const a = pts[item.lineA];
      const b = pts[item.lineB];
      if (p && a && b) {
        pts[item.label] = projectPointToLine(p, a, b);
      }
    } else if (item.kind === 'perpendicular_plane') {
      const p = pts[item.from];
      const a = pts[item.planeA];
      const b = pts[item.planeB];
      const c = pts[item.planeC];
      if (p && a && b && c) {
        pts[item.label] = projectPointToPlane(p, a, b, c);
      }
    }
  }

  return pts;
}

/** Tìm tên điểm tự động tiếp theo chưa dùng (M, N, P, Q, H, I, K, E, F...) */
const AUTO_POINT_POOL = ['M', 'N', 'P', 'Q', 'H', 'I', 'K', 'E', 'F', 'G', 'J', 'L', 'R', 'T'];

export function nextPointLabel(
  existingPoints: Record<string, Vec3>,
  preferred?: string
): string {
  if (preferred && !existingPoints[preferred]) return preferred;
  for (const name of AUTO_POINT_POOL) {
    if (!existingPoints[name]) return name;
  }
  let idx = 1;
  while (existingPoints[`P${idx}`]) idx++;
  return `P${idx}`;
}
