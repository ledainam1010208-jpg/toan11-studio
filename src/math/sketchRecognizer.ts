export interface Pt2D {
  x: number;
  y: number;
  z?: number;
}

export type RecognizedShape =
  | {
      id: string;
      kind: 'line';
      a: Pt2D;
      b: Pt2D;
      color: string;
      dashed: boolean;
      label?: string;
    }
  | {
      id: string;
      kind: 'circle';
      cx: number;
      cy: number;
      r: number;
      color: string;
      dashed: boolean;
    }
  | {
      id: string;
      kind: 'polygon';
      points: Pt2D[];
      shapeName: 'Tam giác' | 'Tam giác vuông' | 'Hình vuông' | 'Hình chữ nhật' | 'Tứ giác';
      rightAngleIndex?: number;
      color: string;
      dashed: boolean;
      vertexLabels?: string[];
    }
  | {
      id: string;
      kind: 'freehand';
      points: Pt2D[];
      color: string;
      dashed: boolean;
    };

function dist(a: Pt2D, b: Pt2D): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function pointToSegmentDist(p: Pt2D, a: Pt2D, b: Pt2D): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return dist(p, a);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/** Ramer-Douglas-Peucker đơn giản hóa nét vẽ tay thành các đỉnh góc */
export function simplifyRDP(points: Pt2D[], epsilon: number): Pt2D[] {
  if (points.length <= 2) return points;
  let maxDist = 0;
  let maxIdx = 0;
  const first = points[0];
  const last = points[points.length - 1];

  for (let i = 1; i < points.length - 1; i++) {
    const d = pointToSegmentDist(points[i], first, last);
    if (d > maxDist) {
      maxDist = d;
      maxIdx = i;
    }
  }

  if (maxDist > epsilon) {
    const left = simplifyRDP(points.slice(0, maxIdx + 1), epsilon);
    const right = simplifyRDP(points.slice(maxIdx), epsilon);
    return [...left.slice(0, -1), ...right];
  }
  return [first, last];
}

function snapToNearbyVertex(p: Pt2D, existingVertices: Pt2D[], snapRadius = 18): Pt2D {
  let best = p;
  let bestD = snapRadius;
  for (const v of existingVertices) {
    const d = dist(p, v);
    if (d < bestD) {
      bestD = d;
      best = { x: v.x, y: v.y };
    }
  }
  return best;
}

function angleDeg(prev: Pt2D, curr: Pt2D, next: Pt2D): number {
  const ux = prev.x - curr.x;
  const uy = prev.y - curr.y;
  const vx = next.x - curr.x;
  const vy = next.y - curr.y;
  const denom = Math.hypot(ux, uy) * Math.hypot(vx, vy);
  if (denom < 1e-6) return 180;
  const cos = Math.max(-1, Math.min(1, (ux * vx + uy * vy) / denom));
  return (Math.acos(cos) * 180) / Math.PI;
}

/**
 * Nhận diện và nắn nét vẽ tay bằng chuột thành hình học chuẩn SGK:
 * - Đường thẳng (tự căn ngang/dọc ±8° + bắt dính đỉnh gần nhất)
 * - Đường tròn (tự tính tâm và bán kính chuẩn)
 * - Tam giác / Tam giác vuông (tự bắt góc vuông 90° nếu gần 90°)
 * - Hình vuông / Hình chữ nhật / Tứ giác
 */
export function recognizeAndBeautifyStroke(
  rawPoints: Pt2D[],
  options: {
    id: string;
    color: string;
    dashed: boolean;
    existingVertices?: Pt2D[];
    autoBeautify?: boolean;
  }
): RecognizedShape {
  const { id, color, dashed, existingVertices = [], autoBeautify = true } = options;

  if (!autoBeautify || rawPoints.length < 3) {
    return { id, kind: 'freehand', points: rawPoints, color, dashed };
  }

  // Tính bounding box và tổng chiều dài nét
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let pathLen = 0;
  for (let i = 0; i < rawPoints.length; i++) {
    const p = rawPoints[i];
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
    if (i > 0) pathLen += dist(rawPoints[i - 1], p);
  }

  const bboxW = maxX - minX;
  const bboxH = maxY - minY;
  const diag = Math.hypot(bboxW, bboxH);
  if (diag < 16) {
    return { id, kind: 'freehand', points: rawPoints, color, dashed };
  }

  const start = rawPoints[0];
  const end = rawPoints[rawPoints.length - 1];
  const directDist = dist(start, end);

  // 1. Kiểm tra ĐOẠN THẲNG (độ lệch tối đa khỏi đoạn thẳng nối đầu-cuối < 11% chiều dài)
  if (directDist > diag * 0.72) {
    let maxDev = 0;
    for (const p of rawPoints) {
      const d = pointToSegmentDist(p, start, end);
      if (d > maxDev) maxDev = d;
    }
    if (maxDev < Math.max(10, directDist * 0.11)) {
      let a = snapToNearbyVertex(start, existingVertices);
      let b = snapToNearbyVertex(end, existingVertices);

      // Tự căn thẳng ngang hoặc dọc nếu lệch dưới 8 độ và đầu cuối không bị ghim khác trục
      const angle = Math.abs((Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI);
      if (angle < 8 || angle > 172) {
        b = { x: b.x, y: a.y };
      } else if (Math.abs(angle - 90) < 8) {
        b = { x: a.x, y: b.y };
      }
      return { id, kind: 'line', a, b, color, dashed };
    }
  }

  // 2. Kiểm tra HÌNH KHÉP KÍN (đầu và cuối gần nhau < 35% đường chéo)
  const isClosed = directDist < Math.max(36, diag * 0.36) && pathLen > diag * 1.9;
  if (isClosed) {
    // 2a. Rút gọn đỉnh đa giác trước
    const simplified = simplifyRDP(rawPoints, Math.max(12, diag * 0.09));
    // Khử điểm cuối trùng điểm đầu
    const verts = simplified.length > 2 && dist(simplified[0], simplified[simplified.length - 1]) < diag * 0.25
      ? simplified.slice(0, -1)
      : simplified;

    // 2b. Kiểm tra ĐƯỜNG TRÒN (bán kính từ tâm đều nhau, độ lệch chuẩn bán kính nhỏ)
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const aspect = Math.min(bboxW, bboxH) / Math.max(bboxW, bboxH);
    const radii = rawPoints.map((p) => Math.hypot(p.x - cx, p.y - cy));
    const meanR = radii.reduce((acc, r) => acc + r, 0) / radii.length;
    const stdR = Math.sqrt(
      radii.reduce((acc, r) => acc + (r - meanR) ** 2, 0) / radii.length
    );

    if (aspect > 0.72 && stdR / Math.max(meanR, 1) < 0.14 && verts.length >= 5) {
      return {
        id,
        kind: 'circle',
        cx,
        cy,
        r: meanR,
        color,
        dashed,
      };
    }

    // 2c. TAM GIÁC (3 đỉnh rõ rệt)
    if (verts.length === 3) {
      const snapped = verts.map((v) => snapToNearbyVertex(v, existingVertices, 14));
      let rightIdx: number | undefined;
      for (let i = 0; i < 3; i++) {
        const ang = angleDeg(snapped[(i + 2) % 3], snapped[i], snapped[(i + 1) % 3]);
        if (Math.abs(ang - 90) < 12) {
          rightIdx = i;
          // Nắn góc vuông chuẩn 90° bằng cách chiếu đỉnh tiếp theo vuông góc
          const corner = snapped[i];
          const prev = snapped[(i + 2) % 3];
          const next = snapped[(i + 1) % 3];
          const ux = prev.x - corner.x;
          const uy = prev.y - corner.y;
          const uLen = Math.hypot(ux, uy);
          if (uLen > 1) {
            const perpX = -uy / uLen;
            const perpY = ux / uLen;
            const proj = (next.x - corner.x) * perpX + (next.y - corner.y) * perpY;
            snapped[(i + 1) % 3] = {
              x: corner.x + perpX * proj,
              y: corner.y + perpY * proj,
            };
          }
          break;
        }
      }

      return {
        id,
        kind: 'polygon',
        points: snapped,
        shapeName: rightIdx !== undefined ? 'Tam giác vuông' : 'Tam giác',
        rightAngleIndex: rightIdx,
        color,
        dashed,
        vertexLabels: ['A', 'B', 'C'],
      };
    }

    // 2d. TỨ GIÁC / HÌNH CHỮ NHẬT / HÌNH VUÔNG (4 đỉnh)
    if (verts.length === 4) {
      const angles = [0, 1, 2, 3].map((i) =>
        angleDeg(verts[(i + 3) % 4], verts[i], verts[(i + 1) % 4])
      );
      const nearRightAll = angles.every((a) => Math.abs(a - 90) < 18);

      if (nearRightAll) {
        const isSquare = Math.abs(bboxW - bboxH) / Math.max(bboxW, bboxH) < 0.16;
        const w = isSquare ? (bboxW + bboxH) / 2 : bboxW;
        const h = isSquare ? w : bboxH;
        const x0 = cx - w / 2;
        const y0 = cy - h / 2;
        return {
          id,
          kind: 'polygon',
          points: [
            { x: x0, y: y0 },
            { x: x0 + w, y: y0 },
            { x: x0 + w, y: y0 + h },
            { x: x0, y: y0 + h },
          ],
          shapeName: isSquare ? 'Hình vuông' : 'Hình chữ nhật',
          rightAngleIndex: 0,
          color,
          dashed,
          vertexLabels: ['A', 'B', 'C', 'D'],
        };
      }

      return {
        id,
        kind: 'polygon',
        points: verts.map((v) => snapToNearbyVertex(v, existingVertices, 14)),
        shapeName: 'Tứ giác',
        color,
        dashed,
        vertexLabels: ['A', 'B', 'C', 'D'],
      };
    }
  }

  return { id, kind: 'freehand', points: rawPoints, color, dashed };
}
