import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  Box,
  Compass,
  Crosshair,
  Eye,
  EyeOff,
  Layers,
  Minus,
  Move3d,
  RotateCcw,
  Scissors,
  Sliders,
  Trash2,
  Undo2,
} from 'lucide-react';
import { computeCrossSection } from '../geometry/crossSection';
import { SOLID_PRESETS, SOLID_PRESET_LIST } from '../geometry/solids';
import type {
  BoardTheme,
  CameraPreset,
  ConstructionItem,
  SolidPresetId,
  ToolMode,
  Vec3,
} from '../geometry/types';
import {
  computeEdgeVisibility,
  nextPointLabel,
  resolveAllPoints,
  vecAdd,
  vecLen,
  vecNormalize,
  vecScale,
  vecSub,
} from '../geometry/visibility';

interface GeometryViewport3DProps {
  solidId: SolidPresetId;
  constructions: ConstructionItem[];
  revealedStep: number;
  theme: BoardTheme;
  onChangeSolid: (solidId: SolidPresetId) => void;
  onAddConstruction: (item: ConstructionItem) => void;
  onUpdateCrossSectionOffset: (id: string, offset: number) => void;
  onUndoConstruction: () => void;
  onClearConstructions: () => void;
}

interface ScreenLabel {
  id: string;
  x: number;
  y: number;
  visible: boolean;
  isConstructed: boolean;
}

const HIGHLIGHT_COLORS = [
  { hex: '#facc15', name: 'Vàng phấn' },
  { hex: '#fb7185', name: 'Đỏ san hô' },
  { hex: '#34d399', name: 'Xanh ngọc' },
  { hex: '#38bdf8', name: 'Xanh dương' },
];

const TOOL_CONFIG: Record<
  ToolMode,
  { label: string; needed: number; hint: string }
> = {
  orbit: {
    label: 'Xoay 3D',
    needed: 0,
    hint: 'Kéo chuột trái để xoay khối 360° • Con lăn để phóng to/thu nhỏ • Kéo chuột phải để dịch chuyển',
  },
  midpoint: {
    label: 'Trung điểm',
    needed: 2,
    hint: 'Click lần lượt 2 điểm đầu mút đoạn thẳng để tạo trung điểm',
  },
  ratio: {
    label: 'Chia tỉ lệ',
    needed: 2,
    hint: 'Click điểm đầu A rồi điểm cuối B để lấy điểm chia theo tỉ lệ k',
  },
  segment: {
    label: 'Nối đoạn',
    needed: 2,
    hint: 'Click 2 điểm bất kỳ để nối đoạn thẳng màu nổi bật',
  },
  perp_line: {
    label: 'Hạ ⊥ đường',
    needed: 3,
    hint: 'Click điểm xuất phát P, sau đó click 2 điểm A, B xác định đường thẳng',
  },
  perp_plane: {
    label: 'Hạ ⊥ mặt',
    needed: 4,
    hint: 'Click điểm P, sau đó click 3 điểm A, B, C xác định mặt phẳng',
  },
  plane: {
    label: 'Tô mặt',
    needed: 3,
    hint: 'Click 3 điểm không thẳng hàng để tô nổi bật mặt phẳng',
  },
  cross_section: {
    label: 'Thiết diện',
    needed: 3,
    hint: 'Click 3 điểm bất kỳ để tự động tính và tô mặt cắt thiết diện của khối',
  },
};

function disposeObject3D(obj: THREE.Object3D) {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach((m) => m.dispose());
      } else {
        mesh.material.dispose();
      }
    }
  });
}

function makeRightAngleLines(vertex: Vec3, a: Vec3, b: Vec3, size = 0.24): THREE.Vector3[] | null {
  const dirA = vecNormalize(vecSub(a, vertex));
  const dirB = vecNormalize(vecSub(b, vertex));
  if (vecLen(dirA) < 1e-5 || vecLen(dirB) < 1e-5) return null;
  const p1 = vecAdd(vertex, vecScale(dirA, size));
  const p2 = vecAdd(p1, vecScale(dirB, size));
  const p3 = vecAdd(vertex, vecScale(dirB, size));
  return [
    new THREE.Vector3(...p1),
    new THREE.Vector3(...p2),
    new THREE.Vector3(...p3),
  ];
}

function makePolygonGeometry(points: Vec3[]): THREE.BufferGeometry {
  const positions: number[] = [];
  for (let i = 1; i < points.length - 1; i++) {
    positions.push(...points[0], ...points[i], ...points[i + 1]);
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.computeVertexNormals();
  return geom;
}

export const GeometryViewport3D: React.FC<GeometryViewport3DProps> = ({
  solidId,
  constructions,
  revealedStep,
  theme,
  onChangeSolid,
  onAddConstruction,
  onUpdateCrossSectionOffset,
  onUndoConstruction,
  onClearConstructions,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const solidGroupRef = useRef<THREE.Group | null>(null);
  const edgeLinesRef = useRef<{ solidLine: THREE.Line; dashedLine: THREE.Line }[]>([]);

  const [webglError, setWebglError] = useState<string | null>(null);
  const [tool, setTool] = useState<ToolMode>('orbit');
  const [activeColor, setActiveColor] = useState<string>('#facc15');
  const [ratioValue, setRatioValue] = useState<number>(1 / 3);
  const [selectedPoints, setSelectedPoints] = useState<string[]>([]);
  const [faceOpacity, setFaceOpacity] = useState<number>(0.14);
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [screenLabels, setScreenLabels] = useState<ScreenLabel[]>([]);

  const solid = SOLID_PRESETS[solidId];

  const allPoints = useMemo(
    () => resolveAllPoints(solid, constructions, revealedStep),
    [solid, constructions, revealedStep]
  );

  const visibleCrossSection = useMemo(
    () =>
      constructions.find(
        (c): c is Extract<ConstructionItem, { kind: 'cross_section' }> =>
          c.kind === 'cross_section' && c.step <= revealedStep
      ) ?? null,
    [constructions, revealedStep]
  );

  // Ref giữ dữ liệu mới nhất cho hàm render theo nhu cầu (on-demand)
  const latestDataRef = useRef({ solid, allPoints, showLabels });
  latestDataRef.current = { solid, allPoints, showLabels };

  const renderNow = useCallback(() => {
    const renderer = rendererRef.current;
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    const container = containerRef.current;
    if (!renderer || !scene || !camera || !container) return;

    const { solid: curSolid, allPoints: curPoints } = latestDataRef.current;

    // 1. Tự động cập nhật Nét Đứt / Nét Liền theo góc camera hiện tại
    const camPos: Vec3 = [camera.position.x, camera.position.y, camera.position.z];
    const visFlags = computeEdgeVisibility(curSolid, camPos);
    edgeLinesRef.current.forEach((pair, idx) => {
      const isVis = visFlags[idx] ?? true;
      pair.solidLine.visible = isVis;
      pair.dashedLine.visible = !isVis;
    });

    renderer.render(scene, camera);

    // 2. Chiếu tọa độ 3D các đỉnh sang tọa độ 2D màn hình cho nhãn click sắc nét
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (width === 0 || height === 0) return;

    const baseVertexSet = new Set(Object.keys(curSolid.vertices));
    const projected: ScreenLabel[] = [];
    const tmp = new THREE.Vector3();

    for (const [id, coord] of Object.entries(curPoints)) {
      tmp.set(coord[0], coord[1], coord[2]).project(camera);
      const visible = tmp.z >= -1 && tmp.z <= 1;
      projected.push({
        id,
        x: (tmp.x * 0.5 + 0.5) * width,
        y: (-tmp.y * 0.5 + 0.5) * height,
        visible,
        isConstructed: !baseVertexSet.has(id),
      });
    }
    setScreenLabels(projected);
  }, []);

  // Khởi tạo Three.js một lần duy nhất
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true,
      });
    } catch {
      setWebglError('Trình duyệt hiện chưa bật WebGL để hiển thị hình học 3D.');
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      38,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      100
    );
    camera.position.set(...solid.textbookCamera);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = false; // On-demand: không quay loop 60fps gây nóng máy
    controls.target.set(0, 1.35, 0);
    controls.minDistance = 3.0;
    controls.maxDistance = 20;
    controls.update();

    const ambient = new THREE.AmbientLight(0xffffff, 0.85);
    const dirLight = new THREE.DirectionalLight(0xffffff, 0.55);
    dirLight.position.set(5, 8, 6);
    scene.add(ambient, dirLight);

    // Lưới đáy mờ hỗ trợ định hướng không gian
    const grid = new THREE.GridHelper(8, 16, 0x334155, 0x1e293b);
    grid.position.y = -0.01;
    const gridMats = Array.isArray(grid.material) ? grid.material : [grid.material];
    gridMats.forEach((m) => {
      m.transparent = true;
      m.opacity = 0.25;
    });
    scene.add(grid);

    const solidGroup = new THREE.Group();
    scene.add(solidGroup);

    rendererRef.current = renderer;
    sceneRef.current = scene;
    cameraRef.current = camera;
    controlsRef.current = controls;
    solidGroupRef.current = solidGroup;

    const handleControlChange = () => renderNow();
    controls.addEventListener('change', handleControlChange);

    const ro = new ResizeObserver(() => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      renderNow();
    });
    ro.observe(container);

    return () => {
      ro.disconnect();
      controls.removeEventListener('change', handleControlChange);
      controls.dispose();
      disposeObject3D(scene);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      rendererRef.current = null;
      sceneRef.current = null;
      cameraRef.current = null;
      controlsRef.current = null;
      solidGroupRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Đặt lại camera khi đổi mẫu khối
  useEffect(() => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;
    camera.position.set(...solid.textbookCamera);
    controls.target.set(0, 1.35, 0);
    controls.update();
    setSelectedPoints([]);
    renderNow();
  }, [solid, renderNow]);

  // Xây lại hình khối + nét dựng mỗi khi dữ liệu hoặc giao diện thay đổi
  useEffect(() => {
    const group = solidGroupRef.current;
    if (!group) return;

    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      disposeObject3D(child);
    }
    edgeLinesRef.current = [];

    const isDark = theme === 'chalkboard';
    const edgeColor = isDark ? 0xf1f5f9 : 0x0f172a;
    const dashedColor = isDark ? 0x94a3b8 : 0x475569;
    const faceBaseColor = isDark ? 0x38bdf8 : 0x0284c7;

    // 1. Mặt khối bán trong suốt (độ mờ chỉnh bằng thanh X-ray)
    if (faceOpacity > 0.005) {
      const faceMat = new THREE.MeshPhongMaterial({
        color: faceBaseColor,
        transparent: true,
        opacity: faceOpacity,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      solid.faces.forEach((face) => {
        const pts = face.vertexIds.map((id) => solid.vertices[id]);
        const geom = makePolygonGeometry(pts);
        group.add(new THREE.Mesh(geom, faceMat));
      });
    }

    // 2. Cạnh khối với cặp nét liền / nét đứt tự động
    const solidMat = new THREE.LineBasicMaterial({ color: edgeColor });
    const dashedMat = new THREE.LineDashedMaterial({
      color: dashedColor,
      dashSize: 0.16,
      gapSize: 0.11,
    });

    solid.edges.forEach((edge) => {
      const a = solid.vertices[edge.from];
      const b = solid.vertices[edge.to];
      const geom1 = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(...a),
        new THREE.Vector3(...b),
      ]);
      const geom2 = geom1.clone();

      const solidLine = new THREE.Line(geom1, solidMat);
      const dashedLine = new THREE.Line(geom2, dashedMat);
      dashedLine.computeLineDistances();

      group.add(solidLine, dashedLine);
      edgeLinesRef.current.push({ solidLine, dashedLine });
    });

    // 3. Đoạn phụ mặc định (ví dụ AC, BD, SO trong chóp đều)
    solid.defaultAuxSegments?.forEach((seg) => {
      const a = allPoints[seg.from];
      const b = allPoints[seg.to];
      if (!a || !b) return;
      const geom = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(...a),
        new THREE.Vector3(...b),
      ]);
      const mat = seg.dashed
        ? new THREE.LineDashedMaterial({ color: seg.color, dashSize: 0.14, gapSize: 0.1 })
        : new THREE.LineBasicMaterial({ color: seg.color });
      const line = new THREE.Line(geom, mat);
      if (seg.dashed) line.computeLineDistances();
      group.add(line);
    });

    // 4. Ký hiệu góc vuông mặc định của hình chuẩn
    const raMat = new THREE.LineBasicMaterial({ color: isDark ? 0xfacc15 : 0xd97706 });
    solid.defaultRightAngles?.forEach((ra) => {
      const v = allPoints[ra.vertex];
      const a = allPoints[ra.a];
      const b = allPoints[ra.b];
      if (!v || !a || !b) return;
      const pts = makeRightAngleLines(v, a, b, 0.24);
      if (pts) {
        const geom = new THREE.BufferGeometry().setFromPoints(pts);
        group.add(new THREE.Line(geom, raMat));
      }
    });

    // 5. Các đối tượng dựng thêm theo bước (<= revealedStep)
    for (const item of constructions) {
      if (item.step > revealedStep) continue;

      if (item.kind === 'segment') {
        const a = allPoints[item.from];
        const b = allPoints[item.to];
        if (!a || !b) continue;
        const geom = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(...a),
          new THREE.Vector3(...b),
        ]);
        const mat = item.dashed
          ? new THREE.LineDashedMaterial({ color: item.color, dashSize: 0.14, gapSize: 0.09 })
          : new THREE.LineBasicMaterial({ color: item.color });
        const line = new THREE.Line(geom, mat);
        if (item.dashed) line.computeLineDistances();
        group.add(line);
      } else if (item.kind === 'perpendicular_line') {
        const p = allPoints[item.from];
        const h = allPoints[item.label];
        const a = allPoints[item.lineA];
        const b = allPoints[item.lineB];
        if (!p || !h || !a || !b) continue;

        const geom = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(...p),
          new THREE.Vector3(...h),
        ]);
        group.add(new THREE.Line(geom, new THREE.LineBasicMaterial({ color: item.color })));

        // Ký hiệu góc vuông tại chân H
        const dirTarget = vecLen(vecSub(b, h)) > 0.15 ? b : a;
        const raPts = makeRightAngleLines(h, p, dirTarget, 0.22);
        if (raPts) {
          group.add(
            new THREE.Line(
              new THREE.BufferGeometry().setFromPoints(raPts),
              new THREE.LineBasicMaterial({ color: item.color })
            )
          );
        }
      } else if (item.kind === 'perpendicular_plane') {
        const p = allPoints[item.from];
        const h = allPoints[item.label];
        const a = allPoints[item.planeA];
        const b = allPoints[item.planeB];
        if (!p || !h || !a || !b) continue;

        const geom = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(...p),
          new THREE.Vector3(...h),
        ]);
        group.add(new THREE.Line(geom, new THREE.LineBasicMaterial({ color: item.color })));

        const dirTarget = vecLen(vecSub(a, h)) > 0.15 ? a : b;
        const raPts = makeRightAngleLines(h, p, dirTarget, 0.22);
        if (raPts) {
          group.add(
            new THREE.Line(
              new THREE.BufferGeometry().setFromPoints(raPts),
              new THREE.LineBasicMaterial({ color: item.color })
            )
          );
        }
      } else if (item.kind === 'plane_highlight') {
        const pts = item.vertexIds.map((id) => allPoints[id]).filter(Boolean);
        if (pts.length >= 3) {
          const geom = makePolygonGeometry(pts);
          const mat = new THREE.MeshBasicMaterial({
            color: item.color,
            transparent: true,
            opacity: 0.22,
            side: THREE.DoubleSide,
            depthWrite: false,
          });
          group.add(new THREE.Mesh(geom, mat));
        }
      } else if (item.kind === 'cross_section') {
        const p1 = allPoints[item.pointIds[0]];
        const p2 = allPoints[item.pointIds[1]];
        const p3 = allPoints[item.pointIds[2]];
        if (p1 && p2 && p3) {
          const poly = computeCrossSection(solid, p1, p2, p3, item.offset);
          if (poly.length >= 3) {
            const polyGeom = makePolygonGeometry(poly);
            const polyMat = new THREE.MeshBasicMaterial({
              color: item.color,
              transparent: true,
              opacity: 0.34,
              side: THREE.DoubleSide,
              depthWrite: false,
            });
            group.add(new THREE.Mesh(polyGeom, polyMat));

            // Đường viền đậm quanh thiết diện
            const loopPts = [...poly, poly[0]].map((v) => new THREE.Vector3(...v));
            const loopGeom = new THREE.BufferGeometry().setFromPoints(loopPts);
            group.add(
              new THREE.Line(
                loopGeom,
                new THREE.LineBasicMaterial({ color: item.color })
              )
            );
          }
        }
      }
    }

    // 6. Chấm cầu tròn tại toàn bộ các đỉnh
    const sphereGeom = new THREE.SphereGeometry(0.055, 14, 14);
    const baseVertexSet = new Set(Object.keys(solid.vertices));
    for (const [id, coord] of Object.entries(allPoints)) {
      const isSelected = selectedPoints.includes(id);
      const isConstructed = !baseVertexSet.has(id);
      const dotColor = isSelected
        ? 0xf43f5e
        : isConstructed
          ? 0xfacc15
          : isDark
            ? 0x38bdf8
            : 0x0284c7;
      const mat = new THREE.MeshBasicMaterial({ color: dotColor });
      const mesh = new THREE.Mesh(sphereGeom, mat);
      mesh.position.set(...coord);
      if (isSelected) mesh.scale.setScalar(1.45);
      group.add(mesh);
    }

    renderNow();
  }, [solid, allPoints, constructions, revealedStep, theme, faceOpacity, selectedPoints, renderNow]);

  // Chuyển góc nhìn nhanh 1 phím
  function applyCameraPreset(preset: CameraPreset) {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;
    if (preset === 'textbook') {
      camera.position.set(...solid.textbookCamera);
      controls.target.set(0, 1.35, 0);
    } else if (preset === 'top') {
      camera.position.set(0.01, 9.2, 0.01);
      controls.target.set(0, 0, 0);
    } else if (preset === 'front') {
      camera.position.set(0, 1.6, 8.6);
      controls.target.set(0, 1.35, 0);
    } else {
      camera.position.set(5.8, 4.5, 5.8);
      controls.target.set(0, 1.35, 0);
    }
    controls.update();
    renderNow();
  }

  // Xử lý click chọn đỉnh trên hình để dựng hình
  function handleVertexClick(pointId: string) {
    if (tool === 'orbit') return;
    const cfg = TOOL_CONFIG[tool];
    const nextSel = [...selectedPoints, pointId];

    if (nextSel.length < cfg.needed) {
      setSelectedPoints(nextSel);
      return;
    }

    const stepNum = revealedStep;

    if (tool === 'midpoint') {
      const label = nextPointLabel(allPoints);
      onAddConstruction({
        id: `c-${Date.now()}`,
        kind: 'point_ratio',
        label,
        from: nextSel[0],
        to: nextSel[1],
        ratio: 0.5,
        color: activeColor,
        step: stepNum,
      });
    } else if (tool === 'ratio') {
      const label = nextPointLabel(allPoints);
      onAddConstruction({
        id: `c-${Date.now()}`,
        kind: 'point_ratio',
        label,
        from: nextSel[0],
        to: nextSel[1],
        ratio: ratioValue,
        color: activeColor,
        step: stepNum,
      });
    } else if (tool === 'segment') {
      onAddConstruction({
        id: `c-${Date.now()}`,
        kind: 'segment',
        from: nextSel[0],
        to: nextSel[1],
        color: activeColor,
        step: stepNum,
      });
    } else if (tool === 'perp_line') {
      const label = nextPointLabel(allPoints, 'H');
      onAddConstruction({
        id: `c-${Date.now()}`,
        kind: 'perpendicular_line',
        label,
        from: nextSel[0],
        lineA: nextSel[1],
        lineB: nextSel[2],
        color: activeColor,
        step: stepNum,
      });
    } else if (tool === 'perp_plane') {
      const label = nextPointLabel(allPoints, 'H');
      onAddConstruction({
        id: `c-${Date.now()}`,
        kind: 'perpendicular_plane',
        label,
        from: nextSel[0],
        planeA: nextSel[1],
        planeB: nextSel[2],
        planeC: nextSel[3],
        color: activeColor,
        step: stepNum,
      });
    } else if (tool === 'plane') {
      onAddConstruction({
        id: `c-${Date.now()}`,
        kind: 'plane_highlight',
        vertexIds: nextSel,
        color: activeColor,
        step: stepNum,
      });
    } else if (tool === 'cross_section') {
      onAddConstruction({
        id: `c-${Date.now()}`,
        kind: 'cross_section',
        pointIds: [nextSel[0], nextSel[1], nextSel[2]],
        offset: 0,
        color: activeColor,
        step: stepNum,
      });
    }

    setSelectedPoints([]);
  }

  function selectTool(nextTool: ToolMode) {
    setTool(nextTool);
    setSelectedPoints([]);
  }

  return (
    <section className="relative flex h-full w-full flex-col bg-[var(--bg-canvas)] overflow-hidden">
      {/* Thanh chọn khối & Góc nhìn nhanh phía trên */}
      <div className="z-20 flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-[var(--border-subtle)] bg-[var(--bg-panel)]/90 backdrop-blur-sm">
        <div className="flex items-center gap-2">
          <Box className="h-4 w-4 text-[var(--accent)] shrink-0" />
          <select
            aria-label="Chọn mẫu khối không gian"
            value={solidId}
            onChange={(e) => onChangeSolid(e.target.value as SolidPresetId)}
            className="rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none cursor-pointer"
          >
            {SOLID_PRESET_LIST.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => applyCameraPreset('textbook')}
            className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--accent)] cursor-pointer"
            title="Đưa về góc nhìn chuẩn sách giáo khoa"
          >
            <Compass className="h-3.5 w-3.5 text-[var(--accent)]" />
            Góc SGK
          </button>
          <button
            type="button"
            onClick={() => applyCameraPreset('top')}
            className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-[11px] font-medium text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            Nhìn đáy
          </button>
          <button
            type="button"
            onClick={() => applyCameraPreset('front')}
            className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-[11px] font-medium text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            Chính diện
          </button>

          <label
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-[11px] text-[var(--text-secondary)]"
            title="Chỉnh độ mờ mặt khối (X-ray)"
          >
            <span>Mặt</span>
            <input
              type="range"
              min={0}
              max={0.45}
              step={0.03}
              value={faceOpacity}
              onChange={(e) => setFaceOpacity(parseFloat(e.target.value))}
              className="w-14 accent-[var(--accent)] cursor-pointer"
            />
          </label>

          <button
            type="button"
            onClick={() => setShowLabels((v) => !v)}
            className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1 text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)] cursor-pointer"
            title={showLabels ? 'Ẩn tên đỉnh' : 'Hiện tên đỉnh'}
          >
            {showLabels ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {/* Khung Canvas 3D + Nhãn đỉnh tương tác */}
      <div className="relative flex-1 min-h-0">
        {webglError ? (
          <div className="flex h-full items-center justify-center p-6 text-center text-sm text-rose-400">
            {webglError}
          </div>
        ) : (
          <div ref={containerRef} className="h-full w-full" />
        )}

        {/* Thanh hướng dẫn thao tác gọn ở góc trái (không che đỉnh S) */}
        <div className="pointer-events-none absolute top-2.5 left-3 z-10 max-w-[85%]">
          {tool === 'orbit' ? (
            <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)]/80 px-2.5 py-1 text-[11px] text-[var(--text-secondary)] backdrop-blur-sm">
              Kéo chuột trái: xoay 360° • Cuộn: phóng to/thu nhỏ
            </div>
          ) : (
            <div className="pointer-events-auto flex items-center gap-2 rounded-lg border border-[var(--accent)] bg-[var(--bg-panel)]/95 px-3 py-1.5 text-xs shadow-lg backdrop-blur-sm">
              <span className="font-semibold text-[var(--accent)]">{TOOL_CONFIG[tool].label}:</span>
              <span className="text-[var(--text-primary)]">
                {TOOL_CONFIG[tool].hint} ({selectedPoints.length}/{TOOL_CONFIG[tool].needed})
              </span>
              {selectedPoints.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedPoints([])}
                  className="ml-1 rounded bg-rose-500/20 px-1.5 py-0.5 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/30 cursor-pointer"
                >
                  Hủy
                </button>
              )}
            </div>
          )}
        </div>

        {/* Thanh trượt tịnh tiến mặt cắt thiết diện nếu slide có thiết diện */}
        {visibleCrossSection && (
          <div className="absolute bottom-3 right-3 z-20 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-panel)]/94 px-3 py-2 shadow-lg backdrop-blur-sm">
            <div className="mb-1 flex items-center justify-between gap-3 text-[11px] font-semibold text-[var(--chalk-coral)]">
              <span className="inline-flex items-center gap-1">
                <Sliders className="h-3.5 w-3.5" />
                Tịnh tiến mặt cắt thiết diện
              </span>
              <span className="font-mono">{visibleCrossSection.offset.toFixed(2)}</span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="range"
                min={-1.4}
                max={1.4}
                step={0.04}
                value={visibleCrossSection.offset}
                onChange={(e) =>
                  onUpdateCrossSectionOffset(visibleCrossSection.id, parseFloat(e.target.value))
                }
                className="w-40 accent-rose-500 cursor-pointer"
              />
              <button
                type="button"
                onClick={() => onUpdateCrossSectionOffset(visibleCrossSection.id, 0)}
                className="rounded border border-[var(--border-subtle)] p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                title="Về vị trí gốc (0)"
              >
                <RotateCcw className="h-3 w-3" />
              </button>
            </div>
          </div>
        )}

        {/* Nhãn tên đỉnh 2D chiếu từ 3D — bấm trực tiếp bằng chuột siêu dễ */}
        {showLabels && (
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            {screenLabels.map((lbl) => {
              if (!lbl.visible) return null;
              const isSelected = selectedPoints.includes(lbl.id);
              const clickable = tool !== 'orbit';
              return (
                <button
                  key={lbl.id}
                  type="button"
                  onClick={() => handleVertexClick(lbl.id)}
                  style={{
                    left: `${lbl.x}px`,
                    top: `${lbl.y}px`,
                    pointerEvents: clickable ? 'auto' : 'none',
                  }}
                  className={`absolute -translate-x-1/2 -translate-y-[135%] rounded-md px-1.5 py-0.5 font-mono text-xs font-bold leading-none transition-colors ${
                    isSelected
                      ? 'bg-rose-500 text-white ring-2 ring-white shadow-md'
                      : lbl.isConstructed
                        ? 'bg-amber-400/95 text-slate-950 shadow'
                        : 'bg-[var(--bg-panel)]/90 text-[var(--text-primary)] border border-[var(--border-strong)] shadow-sm'
                  } ${clickable ? 'cursor-pointer hover:scale-110 hover:border-[var(--accent)]' : ''}`}
                >
                  {lbl.id}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Thanh công cụ dựng hình bằng chuột phía dưới */}
      <div className="z-20 flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-t border-[var(--border-subtle)] bg-[var(--bg-panel)]">
        <div className="flex flex-wrap items-center gap-1">
          {(
            [
              ['orbit', Move3d],
              ['midpoint', Crosshair],
              ['ratio', Sliders],
              ['segment', Minus],
              ['perp_line', Crosshair],
              ['perp_plane', Layers],
              ['plane', Layers],
              ['cross_section', Scissors],
            ] as [ToolMode, React.ComponentType<{ className?: string }>][]
          ).map(([mode, Icon]) => {
            const active = tool === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => selectTool(mode)}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--accent)] text-slate-950 font-semibold shadow-sm'
                    : 'border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--accent)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {TOOL_CONFIG[mode].label}
              </button>
            );
          })}

          {tool === 'ratio' && (
            <select
              aria-label="Chọn tỉ lệ chia đoạn"
              value={ratioValue}
              onChange={(e) => setRatioValue(parseFloat(e.target.value))}
              className="ml-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2 py-1 text-xs font-mono text-[var(--text-primary)] cursor-pointer"
            >
              <option value={1 / 3}>k = 1/3</option>
              <option value={1 / 4}>k = 1/4</option>
              <option value={2 / 3}>k = 2/3</option>
              <option value={3 / 4}>k = 3/4</option>
            </select>
          )}
        </div>

        {/* Bảng màu nét dựng + Hoàn tác */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 py-1">
            {HIGHLIGHT_COLORS.map((c) => (
              <button
                key={c.hex}
                type="button"
                title={c.name}
                onClick={() => setActiveColor(c.hex)}
                className={`h-4 w-4 rounded-full cursor-pointer transition-transform ${
                  activeColor === c.hex ? 'scale-115 ring-2 ring-white' : 'opacity-75 hover:opacity-100'
                }`}
                style={{ backgroundColor: c.hex }}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={onUndoConstruction}
            disabled={constructions.length === 0}
            className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1.5 text-xs text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
            title="Hoàn tác nét dựng vừa tạo (Ctrl+Z)"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={onClearConstructions}
            disabled={constructions.length === 0}
            className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1.5 text-xs text-[var(--text-secondary)] hover:border-rose-400 hover:text-rose-400 disabled:opacity-40 cursor-pointer"
            title="Xóa hết nét dựng thêm của bài này"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </section>
  );
};
