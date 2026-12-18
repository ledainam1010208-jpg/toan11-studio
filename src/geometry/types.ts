export type Vec3 = [number, number, number];

export type SolidPresetId =
  | 'pyramid_sa_perp_square'
  | 'pyramid_regular_square'
  | 'pyramid_parallelogram'
  | 'tetrahedron_sa_perp'
  | 'prism_right_triangle'
  | 'cube';

export interface SolidFace {
  /** Chỉ số các đỉnh theo thứ tự ngược chiều kim đồng hồ nhìn từ ngoài vào */
  vertexIds: string[];
}

export interface SolidEdge {
  from: string;
  to: string;
  /** Hai mặt kề cạnh này (chỉ số trong mảng faces) */
  faceIndices: [number, number];
}

export interface SolidDefinition {
  id: SolidPresetId;
  name: string;
  shortDesc: string;
  vertices: Record<string, Vec3>;
  faces: SolidFace[];
  edges: SolidEdge[];
  /** Vị trí camera góc nhìn chuẩn SGK Việt Nam */
  textbookCamera: Vec3;
  /** Các đoạn phụ có sẵn của hình chuẩn (ví dụ đường cao SO, đường chéo AC, BD) */
  defaultAuxSegments?: {
    id: string;
    from: string;
    to: string;
    color: string;
    dashed?: boolean;
    label?: string;
  }[];
  /** Ký hiệu góc vuông mặc định (vertex, dir1Vertex, dir2Vertex) */
  defaultRightAngles?: {
    vertex: string;
    a: string;
    b: string;
  }[];
}

export type ConstructionItem =
  | {
      kind: 'intersection';
      id: string;
      sources: string[];
      label: string;
      position: Vec3;
      step: number;
      color: string;
    }
  | { kind: 'edge_style'; id: string; hidden?: boolean; dashed?: boolean; step: number; color: string }
  | {
      id: string;
      kind: 'point_ratio';
      label: string;
      from: string;
      to: string;
      /** 0.5 = trung điểm, 1/3 = chia tỉ lệ 1:2 */
      ratio: number;
      color: string;
      step: number;
    }
  | {
      id: string;
      kind: 'segment';
      from: string;
      to: string;
      color: string;
      dashed?: boolean;
      step: number;
    }
  | {
      id: string;
      kind: 'perpendicular_line';
      dashed?: boolean;
      label: string;
      from: string;
      lineA: string;
      lineB: string;
      color: string;
      step: number;
    }
  | {
      id: string;
      kind: 'perpendicular_plane';
      dashed?: boolean;
      label: string;
      from: string;
      planeA: string;
      planeB: string;
      planeC: string;
      color: string;
      step: number;
    }
  | {
      id: string;
      kind: 'plane_highlight';
      vertexIds: string[];
      color: string;
      step: number;
    }
  | {
      id: string;
      kind: 'cross_section';
      /** 3 điểm xác định mặt phẳng cắt */
      pointIds: [string, string, string];
      /** Độ tịnh tiến song song dọc pháp tuyến */
      offset: number;
      color: string;
      step: number;
    };

export interface SolutionStep {
  id: string;
  /** Ví dụ: "Bước 1", "Nhận xét", "Mẹo bấm máy" */
  tag: string;
  content: string;
}

export interface LessonSlide {
  id: string;
  title: string;
  topic: string;
  problem: string;
  solidId: SolidPresetId;
  constructions: ConstructionItem[];
  steps: SolutionStep[];
}

export type ToolMode =
  'orbit' | 'midpoint' | 'ratio' | 'segment' | 'perp_line' | 'perp_plane' | 'plane' | 'cross_section';

export type CameraPreset = 'textbook' | 'top' | 'front' | 'isometric';

export type BoardTheme = 'chalkboard' | 'whiteboard';
