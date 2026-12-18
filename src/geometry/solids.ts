import type { SolidDefinition, SolidEdge, SolidFace, SolidPresetId, Vec3 } from './types';

function sub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

/**
 * Tự động chuẩn hóa thứ tự đỉnh từng mặt (ngược chiều kim đồng hồ khi nhìn từ ngoài)
 * và trích xuất danh sách cạnh kèm 2 mặt kề cho mọi đa diện lồi.
 */
function buildConvexSolid(
  base: Omit<SolidDefinition, 'edges' | 'faces'> & { rawFaces: string[][] }
): SolidDefinition {
  const vertexList = Object.values(base.vertices);
  const center: Vec3 = [0, 0, 0];
  for (const v of vertexList) {
    center[0] += v[0];
    center[1] += v[1];
    center[2] += v[2];
  }
  center[0] /= vertexList.length;
  center[1] /= vertexList.length;
  center[2] /= vertexList.length;

  // Đảm bảo mỗi mặt có pháp tuyến hướng ra ngoài khối
  const faces: SolidFace[] = base.rawFaces.map((ids) => {
    const p0 = base.vertices[ids[0]];
    const p1 = base.vertices[ids[1]];
    const p2 = base.vertices[ids[2]];
    const n = cross(sub(p1, p0), sub(p2, p0));
    const toFace = sub(p0, center);
    if (dot(n, toFace) < 0) {
      return { vertexIds: [...ids].reverse() };
    }
    return { vertexIds: [...ids] };
  });

  // Gom các cạnh duy nhất kèm 2 mặt kề
  const edgeMap = new Map<string, { from: string; to: string; faces: number[] }>();
  faces.forEach((face, faceIdx) => {
    const n = face.vertexIds.length;
    for (let i = 0; i < n; i++) {
      const a = face.vertexIds[i];
      const b = face.vertexIds[(i + 1) % n];
      const key = a < b ? `${a}__${b}` : `${b}__${a}`;
      const existing = edgeMap.get(key);
      if (existing) {
        if (!existing.faces.includes(faceIdx)) {
          existing.faces.push(faceIdx);
        }
      } else {
        edgeMap.set(key, { from: a, to: b, faces: [faceIdx] });
      }
    }
  });

  const edges: SolidEdge[] = [];
  for (const entry of edgeMap.values()) {
    const f0 = entry.faces[0] ?? 0;
    const f1 = entry.faces[1] ?? f0;
    edges.push({
      from: entry.from,
      to: entry.to,
      faceIndices: [f0, f1],
    });
  }

  return {
    id: base.id,
    name: base.name,
    shortDesc: base.shortDesc,
    vertices: base.vertices,
    faces,
    edges,
    textbookCamera: base.textbookCamera,
    defaultAuxSegments: base.defaultAuxSegments,
    defaultRightAngles: base.defaultRightAngles,
  };
}

export const SOLID_PRESETS: Record<SolidPresetId, SolidDefinition> = {
  pyramid_sa_perp_square: buildConvexSolid({
    id: 'pyramid_sa_perp_square',
    name: 'Chóp S.ABCD (SA ⊥ đáy vuông)',
    shortDesc: 'Mẫu kinh điển nhất Toán 11: SA vuông góc mặt đáy hình vuông ABCD.',
    vertices: {
      A: [-1.4, 0, -1.2],
      B: [1.4, 0, -1.2],
      C: [1.4, 0, 1.6],
      D: [-1.4, 0, 1.6],
      S: [-1.4, 3.1, -1.2],
    },
    rawFaces: [
      ['A', 'B', 'C', 'D'],
      ['S', 'A', 'B'],
      ['S', 'B', 'C'],
      ['S', 'C', 'D'],
      ['S', 'D', 'A'],
    ],
    textbookCamera: [4.5, 3.8, 8.2],
    defaultRightAngles: [
      { vertex: 'A', a: 'S', b: 'B' },
      { vertex: 'A', a: 'S', b: 'D' },
    ],
  }),

  pyramid_regular_square: buildConvexSolid({
    id: 'pyramid_regular_square',
    name: 'Chóp đều S.ABCD (SO ⊥ đáy)',
    shortDesc: 'Đáy hình vuông tâm O, chân đường cao trùng tâm đáy O.',
    vertices: {
      A: [-1.45, 0, -1.45],
      B: [1.45, 0, -1.45],
      C: [1.45, 0, 1.45],
      D: [-1.45, 0, 1.45],
      S: [0, 3.15, 0],
      O: [0, 0, 0],
    },
    rawFaces: [
      ['A', 'B', 'C', 'D'],
      ['S', 'A', 'B'],
      ['S', 'B', 'C'],
      ['S', 'C', 'D'],
      ['S', 'D', 'A'],
    ],
    textbookCamera: [5.0, 3.7, 7.9],
    defaultAuxSegments: [
      { id: 'aux-ac', from: 'A', to: 'C', color: '#64748b', dashed: true },
      { id: 'aux-bd', from: 'B', to: 'D', color: '#64748b', dashed: true },
      { id: 'aux-so', from: 'S', to: 'O', color: '#facc15', dashed: true },
    ],
    defaultRightAngles: [{ vertex: 'O', a: 'S', b: 'C' }],
  }),

  pyramid_parallelogram: buildConvexSolid({
    id: 'pyramid_parallelogram',
    name: 'Chóp S.ABCD (Đáy hình bình hành)',
    shortDesc: 'Phù hợp bài tập quan hệ song song, giao tuyến và thiết diện.',
    vertices: {
      A: [-1.7, 0, -1.1],
      B: [1.1, 0, -1.1],
      C: [1.8, 0, 1.3],
      D: [-1.0, 0, 1.3],
      S: [-0.45, 3.2, -0.35],
    },
    rawFaces: [
      ['A', 'B', 'C', 'D'],
      ['S', 'A', 'B'],
      ['S', 'B', 'C'],
      ['S', 'C', 'D'],
      ['S', 'D', 'A'],
    ],
    textbookCamera: [4.3, 3.6, 8.3],
  }),

  tetrahedron_sa_perp: buildConvexSolid({
    id: 'tetrahedron_sa_perp',
    name: 'Chóp tam giác S.ABC (SA ⊥ đáy)',
    shortDesc: 'Hình chóp đáy tam giác vuông tại B hoặc tam giác thường.',
    vertices: {
      A: [-1.4, 0, -1.1],
      B: [1.5, 0, -0.6],
      C: [-0.3, 0, 1.75],
      S: [-1.4, 3.1, -1.1],
    },
    rawFaces: [
      ['A', 'B', 'C'],
      ['S', 'A', 'B'],
      ['S', 'B', 'C'],
      ['S', 'C', 'A'],
    ],
    textbookCamera: [4.6, 3.6, 7.7],
    defaultRightAngles: [
      { vertex: 'A', a: 'S', b: 'B' },
      { vertex: 'A', a: 'S', b: 'C' },
    ],
  }),

  prism_right_triangle: buildConvexSolid({
    id: 'prism_right_triangle',
    name: "Lăng trụ đứng ABC.A'B'C'",
    shortDesc: 'Các cạnh bên vuông góc đáy — chuẩn bài khoảng cách & góc.',
    vertices: {
      A: [-1.35, 0, -1.0],
      B: [1.45, 0, -0.75],
      C: [-0.15, 0, 1.55],
      "A'": [-1.35, 2.9, -1.0],
      "B'": [1.45, 2.9, -0.75],
      "C'": [-0.15, 2.9, 1.55],
    },
    rawFaces: [
      ['A', 'B', 'C'],
      ["A'", "B'", "C'"],
      ['A', 'B', "B'", "A'"],
      ['B', 'C', "C'", "B'"],
      ['C', 'A', "A'", "C'"],
    ],
    textbookCamera: [5.0, 3.9, 7.8],
    defaultRightAngles: [{ vertex: 'A', a: "A'", b: 'C' }],
  }),

  cube: buildConvexSolid({
    id: 'cube',
    name: "Hình lập phương ABCD.A'B'C'D'",
    shortDesc: 'Khối lập phương đối xứng hoàn hảo cho góc, khoảng cách & thiết diện.',
    vertices: {
      A: [-1.3, 0, -1.3],
      B: [1.3, 0, -1.3],
      C: [1.3, 0, 1.3],
      D: [-1.3, 0, 1.3],
      "A'": [-1.3, 2.6, -1.3],
      "B'": [1.3, 2.6, -1.3],
      "C'": [1.3, 2.6, 1.3],
      "D'": [-1.3, 2.6, 1.3],
    },
    rawFaces: [
      ['A', 'B', 'C', 'D'],
      ["A'", "B'", "C'", "D'"],
      ['A', 'B', "B'", "A'"],
      ['B', 'C', "C'", "B'"],
      ['C', 'D', "D'", "C'"],
      ['D', 'A', "A'", "D'"],
    ],
    textbookCamera: [5.6, 4.4, 7.1],
  }),
};

export const SOLID_PRESET_LIST: SolidDefinition[] = Object.values(SOLID_PRESETS);
