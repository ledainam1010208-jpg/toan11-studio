import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import {
  Circle,
  Grid2X2,
  Sparkles,
  Trash2,
  Triangle,
  Undo2,
  Square,
  Download,
  Redo2,
  Magnet,
  Pencil,
  MousePointer2,
  RotateCw,
  CircleDot,
  Slash,
  Divide,
  Axis3D,
  Waypoints,
  Focus,
  Tags,
} from 'lucide-react';
import { download, useSaved } from '../storage';
import type { BoardTheme } from '../geometry/types';
import { recognizeAndBeautifyStroke, type Pt2D as Point } from '../math/sketchRecognizer';
import {
  align,
  centerOf,
  dist,
  editPart,
  hitPart,
  interpolate,
  nearest,
  projection,
  roundGrid,
  rememberNames,
  sketchScene,
  snap,
  STEP,
  transform,
  type Shape,
  type Part,
} from '../geometry/sketch';
import { renderSketch, type RenderOptions } from '../geometry/renderSketch';
import { RatioPicker, SegmentActions } from './SegmentActions';

const modes = [
  ['draw', 'Vẽ tay', Pencil, 'Vẽ một nét hoặc hình khép kín'],
  ['select', 'Chọn đoạn', MousePointer2, 'Chạm nét để sửa, kéo để di chuyển hình'],
  ['rotate', 'Xoay hình', RotateCw, 'Kéo quanh tâm để xoay hình hoặc cả bảng'],
  ['point', 'Đặt điểm', CircleDot, 'Chạm vào ô lưới để thêm điểm'],
  ['midpoint', 'Trung điểm', Divide, 'Chọn đoạn hoặc hai đầu mút'],
  ['ratio', 'Chia tỉ lệ', Waypoints, 'Chọn đoạn hoặc hai đầu mút theo thứ tự'],
  ['line', 'Nối đoạn', Slash, 'Chọn hai điểm hoặc kéo từ đầu đến cuối'],
  ['perp', 'Hạ ⊥ đường', Axis3D, 'Chọn điểm rồi chạm đường hoặc hai đầu mút'],
] as const;
type Mode = (typeof modes)[number][0];
type Gesture = {
  id: number;
  start: Point;
  part?: Part;
  center: Point;
  shapeId?: string;
  path: Point[];
  moved: boolean;
};
interface Props {
  theme: BoardTheme;
  color: string;
  active: boolean;
  annotating: boolean;
  deactivate: () => void;
}

export function SketchPad2D({ theme, color, active, annotating, deactivate }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const [shapes, setShapes, saved] = useSaved<Shape[]>('sketch', []);
  const [past, setPast] = useState<Shape[][]>([]);
  const [future, setFuture] = useState<Shape[][]>([]);
  const [mode, setMode] = useState<Mode>('draw');
  const [smart, setSmart] = useState(true);
  const [grid, setGrid] = useState(true);
  const [magnet, setMagnet] = useSaved('snap', true);
  const [axes, setAxes] = useState(false);
  const [labels, setLabels] = useState(true);
  const [dashed, setDashed] = useState(false);
  const [ratio, setRatio] = useState(1 / 3);
  const [selected, select] = useState<string>();
  const [picked, pick] = useState<Point[]>([]);
  const [preview, show] = useState<Shape[]>();
  const [stroke, trace] = useState<Point[]>([]);
  const [target, setTarget] = useState<Point>();
  const [message, say] = useState('');
  const scene = useMemo(() => sketchScene(preview ?? shapes), [preview, shapes]);
  const { parts, points } = scene;
  const part = parts.find((p) => p.key === selected);
  const below = part?.ends?.some((p) => p.y < 90);
  const description = modes.find((m) => m[0] === mode)![3];
  const first = picked.at(-1);
  const renderOptions: RenderOptions = {
    ...scene,
    dark: theme === 'chalkboard',
    grid,
    axes,
    labels: labels || picked.length > 0,
    selected,
    first,
    stroke,
    dashed,
    color,
    target,
  };
  useLayoutEffect(() => {
    const canvas = canvasRef.current!;
    if (!active) return;
    const draw = () => renderSketch(canvas, renderOptions);
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [active, scene, theme, grid, axes, labels, selected, first, stroke, dashed, color, target]);
  function clean() {
    gesture.current = null;
    trace([]);
    show(undefined);
    setTarget(undefined);
  }
  function clearSelection() {
    select(undefined);
    pick([]);
    say('');
    clean();
  }
  function activate(next: Mode) {
    deactivate();
    clearSelection();
    if (next === 'rotate') select(selected);
    setMode(next);
  }
  function commit(next: Shape[], note = '', keep = false) {
    setPast([...past.slice(-39), shapes]);
    setFuture([]);
    setShapes(rememberNames(next));
    if (!keep) select(undefined);
    pick([]);
    say(note);
  }
  function undo() {
    if (!past.length) return;
    clearSelection();
    setShapes(past[past.length - 1]);
    setPast(past.slice(0, -1));
    setFuture([...future, shapes]);
  }
  function redo() {
    if (!future.length) return;
    clearSelection();
    setShapes(future[future.length - 1]);
    setFuture(future.slice(0, -1));
    setPast([...past, shapes]);
  }
  function remove() {
    if (part) commit(editPart(shapes, part, { hidden: true }), 'Đã xóa ' + part.name);
  }
  useEffect(() => {
    if (!active || annotating) return;
    const keys = (e: KeyboardEvent) => {
      if (
        document.querySelector('dialog[open]') ||
        (e.target as HTMLElement)?.closest('input,textarea,select,[contenteditable]')
      )
        return;
      if (e.key === 'Escape') activate('draw');
      else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        remove();
      } else if ((e.ctrlKey || e.metaKey) && ['z', 'y'].includes(e.key.toLowerCase())) {
        e.preventDefault();
        if (e.key.toLowerCase() === 'y' || e.shiftKey) redo();
        else undo();
      }
    };
    window.addEventListener('keydown', keys);
    return () => window.removeEventListener('keydown', keys);
  });
  function pen() {
    return { id: crypto.randomUUID(), color, dashed };
  }
  function add(shape: Shape) {
    commit([...shapes, shape]);
  }
  function place(p: Point) {
    const old = nearest(p, points, 0.001);
    if (old) {
      say('Điểm ' + old.name + ' đã có tại đây.');
      pick([]);
      return;
    }
    add({ ...pen(), kind: 'point', p });
  }
  function divide(edge: Part, k: number) {
    if (!edge.ends) return;
    const pos = interpolate(...edge.ends, k);
    const old = nearest(pos, points, 0.001);
    if (old) {
      say('Điểm ' + old.name + ' đã có tại đây.');
      pick([]);
      return;
    }
    commit(editPart(shapes, edge, { marks: [...(edge.shape.sides?.[edge.index]?.marks ?? []), k] }));
  }
  function connect(a: Point, b: Point) {
    if (dist(a, b) < 0.01) {
      say('Chọn hai điểm khác nhau.');
      pick([]);
      return;
    }
    const same = parts.find(
      (p) =>
        p.ends &&
        ((dist(p.ends[0], a) < 0.01 && dist(p.ends[1], b) < 0.01) ||
          (dist(p.ends[1], a) < 0.01 && dist(p.ends[0], b) < 0.01))
    );
    if (same) {
      setMode('select');
      select(same.key);
      pick([]);
      return;
    }
    add({ ...pen(), kind: 'line', a, b });
  }
  function tap(p: Point) {
    const vertex = nearest(p, points, 15);
    const edge = hitPart(
      p,
      parts.filter((it) => it.ends)
    );
    const q = snap(p, magnet, points);
    say('');
    if (mode === 'point') return place(q);
    if (mode === 'line') {
      if (!first) return pick([q]);
      return connect(first, q);
    }
    if (mode === 'midpoint' || mode === 'ratio') {
      const k = mode === 'midpoint' ? 0.5 : ratio;
      if (!first && !vertex && edge) return divide(edge, k);
      if (!first) return pick([q]);
      if (dist(first, q) < 0.01) {
        say('Chọn hai điểm khác nhau.');
        return;
      }
      const same = parts.find(
        (it) => it.ends && it.ends.every((v) => dist(v, first) < 0.01 || dist(v, q) < 0.01)
      );
      if (same?.ends) return divide(same, dist(first, same.ends[0]) < 0.01 ? k : 1 - k);
      return place(interpolate(first, q, k));
    }
    if (mode === 'perp') {
      if (!first) return pick([q]);
      if (picked.length === 1 && (vertex || !edge)) return pick([first, q]);
      const ends = picked.length > 1 ? [picked[1], q] : edge?.ends;
      if (!ends) return;
      const foot = projection(picked[0], ends[0], ends[1]);
      if (!foot || dist(foot, picked[0]) < 0.01) {
        pick([]);
        say('Chọn một điểm ngoài đường và hai đầu mút khác nhau.');
        return;
      }
      connect(picked[0], foot);
    }
  }
  function stamp(kind: 'triangle' | 'square' | 'circle') {
    activate('draw');
    const el = canvasRef.current!;
    const x = roundGrid(el.clientWidth / 2),
      y = roundGrid(el.clientHeight / 2);
    const r =
      STEP *
      Math.max(1, Math.min(3, Math.floor((Math.min(el.clientWidth, el.clientHeight) - 64) / (2 * STEP))));
    if (kind === 'circle') return add({ ...pen(), kind: 'circle', cx: x, cy: y, r });
    const square = kind === 'square';
    const a = { x: x - r, y: y - r },
      b = { x: x + r, y: y - r },
      c = { x: x + r, y: y + r },
      d = { x: x - r, y: y + r };
    add({
      ...pen(),
      kind: 'polygon',
      shapeName: square ? 'Hình vuông' : 'Tam giác vuông',
      points: square ? [a, b, c, d] : [a, d, c],
      rightAngleIndex: square ? 0 : 1,
    });
  }
  function rotate(angle: number) {
    if (!shapes.length) return;
    const center = centerOf(part ? [part.shape] : shapes);
    commit(
      shapes.map((s) => (!part || part.shape.id === s.id ? transform(s, center, angle) : s)),
      '',
      true
    );
  }
  function recenter() {
    if (!shapes.length) return;
    const center = centerOf(shapes),
      canvas = canvasRef.current!;
    const x = roundGrid(canvas.clientWidth / 2 - center.x),
      y = roundGrid(canvas.clientHeight / 2 - center.y);
    commit(shapes.map((s) => transform(s, center, 0, x, y)));
  }

  function local(e: PointerEvent<HTMLCanvasElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - box.left, y: e.clientY - box.top };
  }
  function down(e: PointerEvent<HTMLCanvasElement>) {
    if (e.button !== 0 || !e.isPrimary || gesture.current) return;
    const start = local(e),
      hit = hitPart(start, parts);
    e.currentTarget.setPointerCapture(e.pointerId);
    const shapeId = mode === 'rotate' ? part?.shape.id : hit?.shape.id;
    if (mode === 'select') select(hit?.key);
    const center = centerOf(shapeId ? shapes.filter((s) => s.id === shapeId) : shapes);
    gesture.current = { id: e.pointerId, start, center, part: hit, shapeId, path: [start], moved: false };
    say('');
  }
  function moving(g: Gesture, p: Point) {
    const dx = p.x - g.start.x,
      dy = p.y - g.start.y;
    const { center, shapeId } = g;
    let angle = 0,
      x = 0,
      y = 0;
    if (mode === 'rotate') {
      angle =
        Math.atan2(p.y - center.y, p.x - center.x) - Math.atan2(g.start.y - center.y, g.start.x - center.x);
      const step = Math.PI / 12;
      if (Math.abs(angle - Math.round(angle / step) * step) < 0.045)
        angle = Math.round(angle / step) * step;
    } else {
      x = magnet ? roundGrid(dx) : dx;
      y = magnet ? roundGrid(dy) : dy;
    }
    return shapes.map((s) => (shapeId && shapeId !== s.id ? s : transform(s, center, angle, x, y)));
  }
  function move(e: PointerEvent<HTMLCanvasElement>) {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    const p = local(e);
    if (!g.moved && dist(p, g.start) < 5) return;
    g.moved = true;
    if (mode === 'select' || mode === 'rotate') {
      if (shapes.length && (mode === 'rotate' || g.part)) show(moving(g, p));
      return;
    }
    if (mode === 'draw') {
      if (dist(g.path.at(-1)!, p) >= 2) g.path.push(p);
      trace([...g.path]);
      if (smart) setTarget(snap(p, magnet, points));
    }
    if (mode === 'line') {
      const end = snap(p, magnet, points);
      trace([first ?? snap(g.start, magnet, points), end]);
      setTarget(end);
    }
  }
  function up(e: PointerEvent<HTMLCanvasElement>) {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    const p = local(e);
    const moved = g.moved || dist(g.start, p) >= 5;
    clean();
    if (mode === 'select' || mode === 'rotate') {
      if (moved && shapes.length && (mode === 'rotate' || g.part)) commit(moving(g, p), '', true);
      return;
    }
    if (mode === 'line' && moved)
      return connect(first ?? snap(g.start, magnet, points), snap(p, magnet, points));
    if (mode !== 'draw') return tap(p);
    if (!moved) {
      if (g.part) {
        setMode('select');
        select(g.part.key);
      }
      return;
    }
    const raw = [...g.path, p];
    if (raw.length === 2) raw.splice(1, 0, interpolate(g.start, p, 0.5));
    const result = recognizeAndBeautifyStroke(raw, { ...pen(), autoBeautify: smart });
    const final = smart ? align(result, magnet, points) : result;
    if (!final) {
      say('Nét quá ngắn để căn ô. Kéo dài hơn hoặc tắt Căn ô.');
      return;
    }
    if (final.kind === 'line') connect(final.a, final.b);
    else add(final);
  }
  function exportCanvas() {
    const el = canvasRef.current!;
    renderSketch(el, {
      ...renderOptions,
      selected: undefined,
      first: undefined,
      target: undefined,
      stroke: [],
    });
    download(el.toDataURL(), 'bang.png');
    renderSketch(el, renderOptions);
  }

  return (
    <section aria-label="Công cụ bảng vẽ" className="sketch-board">
      <div className="sketch-tools">
        <div>
          <button title="Chèn nhanh tam giác vuông" onClick={() => stamp('triangle')}>
            <Triangle />
            Tam giác
          </button>
          <button title="Chèn nhanh hình vuông" onClick={() => stamp('square')}>
            <Square />
            Vuông
          </button>
          <button title="Chèn nhanh đường tròn" onClick={() => stamp('circle')}>
            <Circle />
            Tròn
          </button>
        </div>
        <div>
          <button
            title="Nắn hình khi vẽ tay"
            aria-pressed={smart}
            onClick={() => {
              setSmart(!smart);
              activate('draw');
            }}
          >
            <Sparkles />
            Tự chỉnh nét
          </button>
          <button
            title="Căn vào giao điểm lưới"
            aria-pressed={magnet}
            onClick={() => {
              setMagnet(!magnet);
              if (!magnet) {
                setGrid(true);
                setSmart(true);
              }
            }}
          >
            <Magnet />
            Căn ô
          </button>
          <button title="Bật/tắt lưới ô ly" aria-pressed={grid} onClick={() => setGrid(!grid)}>
            <Grid2X2 />
          </button>
          <button title="Trục Oxy" aria-pressed={axes} onClick={() => setAxes(!axes)}>
            <Axis3D />
          </button>
          <button title="Hiện tên điểm" aria-pressed={labels} onClick={() => setLabels(!labels)}>
            <Tags />
          </button>
          <button title="Nét đứt" aria-pressed={dashed} onClick={() => setDashed(!dashed)}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M2 12h20" stroke="currentColor" strokeWidth="2.5" strokeDasharray="5 3" />
            </svg>
          </button>
        </div>
        <div>
          <button title="Hoàn tác nét vừa vẽ" disabled={!past.length} onClick={undo}>
            <Undo2 />
          </button>
          <button title="Làm lại nét vẽ" disabled={!future.length} onClick={redo}>
            <Redo2 />
          </button>
          <button title="Đưa hình về giữa bảng" disabled={!shapes.length} onClick={recenter}>
            <Focus />
          </button>
          <button title="Tải bảng vẽ PNG" onClick={exportCanvas}>
            <Download />
          </button>
          <button
            title="Xóa hết hình"
            disabled={!shapes.length}
            onClick={() => {
              clean();
              commit([], 'Đã xóa bảng. Bấm Hoàn tác để khôi phục.');
            }}
          >
            <Trash2 />
          </button>
        </div>
      </div>
      <div className={'sketch-paper mode-' + mode + (below ? ' actions-below' : '')}>
        <canvas
          ref={canvasRef}
          aria-label="Bảng vẽ tự do"
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={clean}
          onLostPointerCapture={() => {
            if (gesture.current) clean();
          }}
        />
        {part && mode === 'select' && !annotating && (
          <SegmentActions
            label={part.name}
            color={part.color}
            dashed={part.dashed}
            divide={part.ends ? (k) => divide(part, k) : undefined}
            remove={remove}
            close={clearSelection}
            update={(style) => commit(editPart(shapes, part, style), '', true)}
          >
            <button title="Xoay hình đang chọn" onClick={() => activate('rotate')}>
              <RotateCw />
            </button>
          </SegmentActions>
        )}
        {mode === 'rotate' && (
          <div className="floatbar sketch-rotation">
            <strong>{part ? 'Hình chứa ' + part.name : 'Cả bảng'}</strong>
            <button onClick={() => rotate(-Math.PI / 2)}>−90°</button>
            <button onClick={() => rotate(Math.PI / 2)}>+90°</button>
            {part && <button onClick={clearSelection}>Cả bảng</button>}
            <button onClick={() => activate('draw')}>Xong</button>
          </div>
        )}
        {mode === 'ratio' && (
          <div className="floatbar sketch-rotation">
            <span>AM / AB</span>
            <RatioPicker value={ratio} onChange={setRatio} />
          </div>
        )}
      </div>
      <div className="sketch-status">
        <span role="status">
          {!saved
            ? 'Chưa lưu được. Hãy tải bảng vẽ PNG.'
            : annotating
              ? 'Đang chú thích. Nhấn Esc để trở lại bảng vẽ.'
              : message ||
                (picked.length
                  ? mode === 'perp' && picked.length === 1
                    ? 'Chọn đoạn hoặc hai điểm trên đường thẳng'
                    : 'Chọn điểm tiếp theo'
                  : mode === 'draw' && !shapes.length
                    ? 'Vẽ tay hoặc chèn hình ở thanh trên'
                    : description)}
        </span>
        <select
          aria-label="Chọn nét trên bảng"
          value={selected ?? ''}
          disabled={!parts.length}
          onChange={(e) => {
            activate('select');
            select(e.target.value || undefined);
          }}
        >
          <option value="">Chọn nét</option>
          {parts.map((p, i) => (
            <option key={p.key} value={p.key}>
              {i + 1}. {p.name}
            </option>
          ))}
        </select>
      </div>
      <div className="construct" role="group" aria-label="Dựng hình phẳng">
        {modes.map(([id, label, Icon, hint]) => (
          <button
            key={id}
            title={hint}
            aria-pressed={!annotating && mode === id}
            onClick={() => activate(id)}
          >
            <Icon />
            {label}
          </button>
        ))}
      </div>
    </section>
  );
}
