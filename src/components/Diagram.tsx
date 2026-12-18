import { bridgeAt } from '../geometry/bridges';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { OrthographicCamera, Vector3 } from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Minus, Plus, Scan } from 'lucide-react';
import type { CameraPreset, ConstructionItem, SolidDefinition, Vec3 } from '../geometry/types';
import {
  computeEdgeVisibility,
  computeFacePlanes,
  vecAdd,
  vecDot,
  vecLen,
  vecNormalize,
  vecScale,
  vecSub,
} from '../geometry/visibility';
import type { Segment3D } from '../geometry/intersections';
import { computeCrossSection } from '../geometry/crossSection';

interface Props {
  solid: SolidDefinition;
  points: Record<string, Vec3>;
  items: ConstructionItem[];
  pose: { preset: CameraPreset };
  opacity: number;
  labels: boolean;
  highlight?: string;
  selected: string[];
  pick?: (id: string) => void;
  dark: boolean;
  segments: Segment3D[];
  activeSegment?: string;
  chooseSegment?: (segment?: Segment3D) => void;
}

export function Diagram({
  solid,
  points,
  items,
  pose,
  opacity,
  labels,
  highlight,
  selected,
  pick,
  dark,
  segments,
  activeSegment,
  chooseSegment,
}: Props) {
  const start = useRef<{ x: number; y: number; segment?: Segment3D } | null>(null);
  const host = useRef<HTMLDivElement>(null);
  const controller = useRef<OrbitControls | null>(null);
  const [frame, setFrame] = useState<{ camera: OrthographicCamera; w: number; h: number }>();
  useLayoutEffect(() => {
    const el = host.current!;
    const camera = new OrthographicCamera(-3, 3, 3, -3, 0.01, 200);
    const controls = new OrbitControls(camera, el);
    controller.current = controls;
    controls.minZoom = 0.35;
    controls.maxZoom = 5;
    const center = new Vector3(0, 1.2, 0);
    const positions: Record<CameraPreset, Vec3> = {
      textbook: solid.textbookCamera,
      top: [0, 12, 0.001],
      front: [0, 1.2, 10],
      isometric: [7, 8.2, 7],
    };
    camera.position.set(...positions[pose.preset]);
    controls.target.copy(center);
    controls.update();
    const update = () => {
      camera.updateMatrixWorld();
      setFrame({ camera: camera.clone(), w: el.clientWidth, h: el.clientHeight });
    };
    const resize = () => {
      const w = el.clientWidth,
        h = el.clientHeight;
      if (!w || !h) return;
      const px = Math.max(
        10,
        Math.min((w - (w < 480 ? 64 : 140)) / 4.55, (h - (w < 681 ? 188 : 139)) / 4.45)
      );
      camera.left = -w / (2 * px);
      camera.right = -camera.left;
      camera.top = h / (2 * px);
      camera.bottom = -camera.top;
      camera.updateProjectionMatrix();
      update();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    controls.addEventListener('change', update);
    controls.saveState();
    resize();
    return () => {
      observer.disconnect();
      controls.removeEventListener('change', update);
      controls.dispose();
    };
  }, [solid, pose]);

  if (!frame) return <div ref={host} className="orbit" />;
  const { camera, w, h } = frame;
  const normal = camera.getWorldDirection(new Vector3()).negate().toArray();
  const visible = computeEdgeVisibility(solid, vecScale(normal, 1000000));
  const planes = computeFacePlanes(solid);
  function project(p: Vec3) {
    const v = new Vector3(...p).project(camera);
    return { x: ((1 + v.x) * w) / 2, y: ((1 - v.y) * h) / 2 };
  }
  function path(coords: Vec3[]) {
    return coords
      .map((p) => {
        const { x, y } = project(p);
        return x + ',' + y;
      })
      .join(' ');
  }
  const edge = dark ? '#c5bcff' : '#5940ce';
  const hidden = dark ? '#b4a6ff' : '#806cda';
  const orange = dark ? '#ffaf62' : '#e36b26';
  const accent = dark ? '#59e0cc' : '#008c82';
  const dot = dark ? '#272546' : '#fff';
  function line(a: string, b: string, color: string, dashed = false, width = 2.3) {
    return (
      <polyline
        key={a + '-' + b}
        points={path([points[a], points[b]])}
        fill="none"
        stroke={color}
        strokeWidth={width}
        strokeDasharray={dashed ? '7 6' : undefined}
      />
    );
  }
  function right(p: Vec3, a: Vec3, b: Vec3, color: string) {
    const x = vecScale(vecNormalize(vecSub(a, p)), 0.18),
      y = vecScale(vecNormalize(vecSub(b, p)), 0.18);
    return (
      <polyline
        points={path([vecAdd(p, x), vecAdd(vecAdd(p, x), y), vecAdd(p, y)])}
        fill="none"
        stroke={color}
        strokeWidth="2"
      />
    );
  }
  function extra(it: ConstructionItem): ReactNode {
    const c = it.color;
    switch (it.kind) {
      case 'point_ratio':
        return null;
      case 'segment':
        return null;
      case 'perpendicular_line':
      case 'perpendicular_plane': {
        const foot = points[it.label];
        const [a, b] = it.kind === 'perpendicular_line' ? [it.lineA, it.lineB] : [it.planeA, it.planeB];
        const dest = vecLen(vecSub(foot, points[a])) > 0.1 ? a : b;
        return <>{right(foot, points[it.from], points[dest], c)}</>;
      }
      case 'plane_highlight':
      case 'cross_section': {
        const poly =
          it.kind === 'plane_highlight'
            ? it.vertexIds.map((k) => points[k])
            : computeCrossSection(
                solid,
                points[it.pointIds[0]],
                points[it.pointIds[1]],
                points[it.pointIds[2]],
                it.offset
              );
        return (
          poly.length >= 3 && (
            <polygon points={path(poly)} fill={c} fillOpacity=".31" stroke={c} strokeWidth="2.2" />
          )
        );
      }
    }
  }

  function zoom(factor: number) {
    const controls = controller.current!;
    if (!factor) {
      controls.reset();
      return;
    }
    const cam = controls.object as OrthographicCamera;
    cam.zoom = Math.min(5, Math.max(0.35, cam.zoom * factor));
    cam.updateProjectionMatrix();
    controls.update();
    setFrame({ camera: cam.clone(), w, h });
  }
  // A short gap in the farther stroke distinguishes a projection from an actual intersection.
  const projected = segments
    .filter((seg) => !seg.hidden)
    .map((seg) => ({
      seg,
      ends: [seg.from, seg.to].map((id) => ({ ...project(points[id]), depth: vecDot(points[id], normal) })),
    }));
  const gaps = new Map<string, { x: number; y: number }[]>();
  for (let i = 0; i < projected.length; i++)
    for (let j = 0; j < i; j++) {
      const a = projected[i],
        b = projected[j];
      const bridge = bridgeAt(a.ends, b.ends);
      if (!bridge) continue;
      const back = bridge.first ? b.seg : a.seg;
      const list = gaps.get(back.id) ?? [];
      list.push({ x: (bridge.from.x + bridge.to.x) / 2, y: (bridge.from.y + bridge.to.y) / 2 });
      gaps.set(back.id, list);
    }
  const focus = highlight?.split('').filter((id) => points[id]) ?? [];
  const center = project([0, 0, 0]);
  const placed: { x: number; y: number }[] = [];
  const coords = Object.entries(points).map(([id, p]) => {
    const { x, y } = project(p);
    const nearCenter = Math.hypot(x - center.x, y - center.y) < 5;
    const angle = nearCenter ? 1.87 : Math.atan2(y - center.y, x - center.x);
    let dx = Math.cos(angle) * 22;
    let dy = Math.sin(angle) * 22;
    for (let i = 1; i <= 8 && placed.some((v) => Math.hypot(v.x - x - dx, v.y - y - dy) < 27); i++) {
      dx = Math.cos(angle + (i * Math.PI) / 4) * 26;
      dy = Math.sin(angle + (i * Math.PI) / 4) * 26;
    }
    placed.push({ x: x + dx, y: y + dy });
    return { id, x, y, dx, dy };
  });
  const font = w < 500 ? 19 : 24;
  return (
    <>
      <div
        ref={host}
        className="orbit"
        onPointerDownCapture={(e) => {
          if (!e.isPrimary || e.button !== 0) {
            start.current = null;
            return;
          }
          const id = (e.target as Element).getAttribute('data-segment');
          start.current = { x: e.clientX, y: e.clientY, segment: segments.find((s) => s.id === id) };
        }}
        onPointerCancel={() => (start.current = null)}
        onPointerUpCapture={(e) => {
          const down = start.current;
          start.current = null;
          if (down && Math.hypot(down.x - e.clientX, down.y - e.clientY) < 5) chooseSegment?.(down.segment);
        }}
      >
        <svg
          width="100%"
          height="100%"
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-label={solid.name}
          strokeLinejoin="round"
          strokeLinecap="round"
        >
          <defs>
            <linearGradient id="face" x1="0" y1="0" x2=".85" y2="1">
              <stop stopColor={dark ? '#a68bff' : '#c8bdff'} />
              <stop offset="1" stopColor={dark ? '#7057e5' : '#8062f5'} />
            </linearGradient>
          </defs>
          {solid.faces.map((face, i) => {
            const facing = vecDot(planes[i].normal, normal);
            const shade = vecDot(planes[i].normal, [0.8, 0.4, -0.25]);
            const alpha = facing > 0 ? 0.6 + shade * 0.33 : 0.13;
            return (
              <polygon
                key={i}
                points={path(face.vertexIds.map((id) => points[id]))}
                fill="url(#face)"
                opacity={opacity * alpha}
              />
            );
          })}
          {solid.defaultRightAngles?.map((r, i) => (
            <g key={i}>{right(points[r.vertex], points[r.a], points[r.b], orange)}</g>
          ))}
          {items.map((it) => (
            <g key={it.id}>{extra(it)}</g>
          ))}
          {segments
            .filter((s) => !s.hidden)
            .map((s, index) => {
              const holes = gaps.get(s.id);
              const mask = 'far-stroke-' + index;
              const rear = s.edgeIndex !== undefined && !visible[s.edgeIndex];
              const baseColor =
                s.kind === 'edge'
                  ? rear
                    ? hidden
                    : edge
                  : s.kind === 'aux'
                    ? s.id === 'aux-so'
                      ? orange
                      : hidden
                    : accent;
              const stroke =
                s.kind === 'aux' && !items.some((it) => it.kind === 'edge_style' && it.id === s.id)
                  ? baseColor
                  : s.color || baseColor;
              return (
                <g key={s.id}>
                  {holes && (
                    <defs>
                      <mask id={mask} maskUnits="userSpaceOnUse" x="0" y="0" width={w} height={h}>
                        <rect width={w} height={h} fill="white" />
                        {holes.map((p, i) => (
                          <ellipse key={i} cx={p.x} cy={p.y} rx="5" ry="5" fill="black" />
                        ))}
                      </mask>
                    </defs>
                  )}
                  <g mask={holes ? 'url(#' + mask + ')' : undefined}>
                    {s.id === activeSegment && (
                      <polyline
                        fill="none"
                        stroke={accent}
                        strokeWidth="12"
                        opacity=".26"
                        points={path([points[s.from], points[s.to]])}
                      />
                    )}
                    {line(
                      s.from,
                      s.to,
                      stroke,
                      s.dashed ?? rear,
                      s.kind === 'drawn' || s.kind === 'trace' ? 3 : rear || s.kind === 'aux' ? 1.9 : 2.3
                    )}
                  </g>
                </g>
              );
            })}
          {focus.length === 2 && line(focus[0], focus[1], accent, false, 3.5)}
          {focus.length === 3 && (
            <polygon
              points={path(focus.map((id) => points[id]))}
              fill={accent}
              fillOpacity=".2"
              stroke={accent}
              strokeWidth="2.5"
            />
          )}
          {chooseSegment &&
            segments
              .filter((s) => !s.hidden)
              .map((s) => (
                <polyline
                  key={s.id}
                  data-segment={s.id}
                  data-name={s.from + s.to}
                  fill="none"
                  points={path([points[s.from], points[s.to]])}
                  stroke="transparent"
                  strokeWidth={w < 500 ? 18 : 14}
                  pointerEvents="stroke"
                  cursor="pointer"
                >
                  <title>
                    Chọn đoạn {s.from}
                    {s.to}
                  </title>
                </polyline>
              ))}
          <g pointerEvents="none">
            {coords.map(({ id, x, y, dx, dy }) => {
              const color = selected.includes(id)
                ? '#f43f5e'
                : id === 'O'
                  ? orange
                  : solid.vertices[id]
                    ? edge
                    : (items.find((it) => 'label' in it && it.label === id)?.color ?? accent);
              return (
                <g key={id}>
                  <circle
                    cx={x}
                    cy={y}
                    r={selected.includes(id) ? 7 : 5}
                    fill={color}
                    stroke={dot}
                    strokeWidth="1.8"
                  />
                  {(labels || pick) && (
                    <text
                      x={x + dx}
                      y={y + dy + font * 0.33}
                      textAnchor="middle"
                      fontFamily="Georgia,serif"
                      fontStyle="italic"
                      fontWeight="600"
                      fontSize={font}
                      paintOrder="stroke"
                      stroke={dark ? '#1b2034' : '#fff'}
                      strokeWidth="4"
                      fill={dark ? '#fafaff' : '#222341'}
                    >
                      {id}
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        </svg>
      </div>
      {pick &&
        coords.map(({ id, x, y, dx, dy }) => (
          <button
            className="point-hit"
            aria-pressed={selected.includes(id)}
            key={id}
            aria-label={id}
            onClick={() => pick(id)}
            style={{ left: x + dx * 0.55, top: y + dy * 0.55 }}
          />
        ))}
      <svg className="axis" viewBox="-44 -44 88 88" aria-hidden="true">
        {(
          [
            ['x', [1, 0, 0], '#e45662'],
            ['y', [0, 0, 1], '#129d82'],
            ['z', [0, 1, 0], '#4979df'],
          ] as [string, Vec3, string][]
        ).map(([letter, p, c]) => {
          const v = project(p),
            length = Math.hypot(v.x - center.x, v.y - center.y);
          if (length < 0.01) return null;
          const x = ((v.x - center.x) * 25) / length,
            y = ((v.y - center.y) * 25) / length;
          return (
            <g key={letter} fill={c}>
              <line x1={0} y1={0} x2={x} y2={y} stroke={c} strokeWidth="2" />
              <circle cx={x} cy={y} r="3" />
              <text x={x * 1.45} y={y * 1.45 + 4} textAnchor="middle" fontSize="13" fontWeight="600">
                {letter}
              </text>
            </g>
          );
        })}
        <circle r="3.5" fill="#8490a8" />
      </svg>
      <div className="zoom floatbar">
        <button title="Thu nhỏ" onClick={() => zoom(0.8)}>
          <Minus />
        </button>
        <button title="Về 100%" onClick={() => zoom(0)}>
          {Math.round(camera.zoom * 100)}%
        </button>
        <button title="Phóng to" onClick={() => zoom(1.25)}>
          <Plus />
        </button>
        <i />
        <button title="Đặt lại góc nhìn" onClick={() => zoom(0)}>
          <Scan />
        </button>
      </div>
    </>
  );
}
