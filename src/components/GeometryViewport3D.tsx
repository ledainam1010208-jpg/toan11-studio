import { useEffect, useMemo, useState } from 'react';
import {
  Box,
  ChevronDown,
  Download,
  Eye,
  Mouse,
  Pencil,
  Redo2,
  RotateCcw,
  Rotate3D,
  SlidersHorizontal,
  Trash2,
  Undo2,
} from 'lucide-react';
import { Diagram } from './Diagram';
import { SOLID_PRESETS } from '../geometry/solids';
import { construct, tools, validSelection } from '../geometry/construction';
import type { CameraPreset, ConstructionItem, SolidPresetId, ToolMode } from '../geometry/types';
import { resolveAllPoints } from '../geometry/visibility';
import { download } from '../storage';
import { lessons } from '../lessons';

const views = { textbook: 'Góc SGK', top: 'Nhìn từ trên', front: 'Chính diện', isometric: 'Đẳng cự' };
const names = [
  'Chóp đều S.ABCD',
  'Chóp S.ABCD · SA ⊥ đáy',
  'Hình chóp đáy bình hành',
  'Hình chóp tam giác S.ABC',
  'Lăng trụ đứng',
  'Hình lập phương',
];
const toolPaths: Record<Exclude<ToolMode, 'orbit'>, string> = {
  midpoint: 'M3 12h18 M3 9v6 M21 9v6 M9 12a3 3 0 1 0 6 0a3 3 0 1 0 -6 0',
  ratio: 'M3 18 21 6 M2 16l2 4 M20 4l2 4 M8 11l3 5 M13 8l3 5',
  segment: 'M5 17 17 5 M3 17h4v4H3z M17 3h4v4h-4z',
  perp_line: 'M3 19h18 M10 19V4 M10 14h5v5',
  perp_plane: 'M11 3v13 M11 12h4v4 M7 10H6L2 20h16l4-10h-7',
  plane: 'M2 16 8 6h14l-6 10Z M9 6 3 16 M14 6 8 16 M19 6l-6 10',
  cross_section: 'M12 2 2 20l14 2 6-5L12 2 M12 2l4 20 M6 12l8.5 2 3.5-2.8 M6 12l5-2 7 1.2',
};

interface Props {
  solidId: SolidPresetId;
  items: ConstructionItem[];
  change: (items: ConstructionItem[]) => void;
  load: (index: number) => void;
  undo?: () => void;
  redo?: () => void;
  highlight?: string;
  dark: boolean;
  color: string;
  deactivate: () => void;
  annotating: boolean;
  palette: React.ReactNode;
  panelButton: React.ReactNode;
}

export function GeometryViewport3D({
  solidId,
  items,
  change,
  load,
  undo,
  redo,
  highlight,
  dark,
  color,
  deactivate,
  annotating,
  palette,
  panelButton,
}: Props) {
  const solid = SOLID_PRESETS[solidId];
  const points = useMemo(() => resolveAllPoints(solid, items, Infinity), [solid, items]);
  const [pose, setPose] = useState<{ preset: CameraPreset }>({ preset: 'textbook' });
  const [mode, setMode] = useState<ToolMode>('orbit');
  const [selection, select] = useState<string[]>([]);
  const [warning, warn] = useState('');
  const [labels, showLabels] = useState(true);
  const [grid, showGrid] = useState(true);
  const [opacity, setOpacity] = useState(0.46);
  const [ratio, setRatio] = useState(1 / 3);
  const [menu, setMenu] = useState(false);
  const [title, count, hint] = tools[mode];
  const section = [...items].reverse().find((it) => it.kind === 'cross_section');
  function tool(next: ToolMode) {
    deactivate();
    setMode(next);
    select([]);
    warn('');
    setMenu(false);
  }
  useEffect(() => {
    select([]);
    warn('');
  }, [items, solidId]);
  useEffect(() => {
    setMode('orbit');
    setPose({ preset: 'textbook' });
  }, [solidId]);
  useEffect(() => {
    const cancel = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') tool('orbit');
    };
    window.addEventListener('keydown', cancel);
    return () => window.removeEventListener('keydown', cancel);
  });
  function pick(id: string) {
    const chosen = [...selection, id];
    const error = validSelection(mode, chosen, points);
    warn(error);
    if (error) {
      select([]);
      return;
    }
    if (chosen.length < count) return select(chosen);
    const item = construct(mode, chosen, points, color, ratio);
    change([...items, item]);
    select([]);
  }
  function exportFigure() {
    const graphic = document.querySelector<SVGElement>('.orbit svg');
    if (!graphic) return;
    const node = graphic.cloneNode(true) as SVGElement;
    node.setAttribute('width', String(graphic.clientWidth));
    node.setAttribute('height', String(graphic.clientHeight));
    node.setAttribute('style', 'background:' + (dark ? '#191b30' : 'white'));
    download('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(node.outerHTML), 'hinh.svg');
  }
  return (
    <section className="geometry" aria-label="Dựng hình không gian">
      <div className="geo-toolbar">
        <label className="selectbox model">
          <Box />
          <select
            aria-label="Chọn mẫu khối không gian"
            value={solidId}
            onChange={(e) => load(lessons.findIndex((it) => it.solid === e.target.value))}
          >
            {lessons.map((l, i) => (
              <option key={l.solid} value={l.solid}>
                {names[i]}
              </option>
            ))}
          </select>
          <ChevronDown />
        </label>
        <i />
        <button onClick={undo} disabled={!undo} title="Hoàn tác (Ctrl+Z)">
          <Undo2 />
        </button>
        <button onClick={redo} disabled={!redo} title="Làm lại (Ctrl+Y)">
          <Redo2 />
        </button>
        <button onClick={() => change([])} disabled={!items.length} title="Xóa nét dựng">
          <Trash2 />
        </button>
        <span className="grow" />
        <label className="selectbox camera">
          <Eye />
          <select
            value={pose.preset}
            aria-label="Góc nhìn"
            onChange={(e) => setPose({ preset: e.target.value as CameraPreset })}
          >
            {Object.entries(views).map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
          <ChevronDown />
        </label>
        <button title="Tùy chỉnh hiển thị" aria-expanded={menu} onClick={() => setMenu(!menu)}>
          <SlidersHorizontal />
        </button>
        <button title="Tải hình SVG" onClick={exportFigure}>
          <Download />
        </button>
        {panelButton}
        {menu && (
          <>
            <div className="dismiss" onClick={() => setMenu(false)} />
            <div className="options pop">
              <label>
                <input type="checkbox" checked={labels} onChange={() => showLabels(!labels)} /> Tên các điểm
              </label>
              <label>
                <input type="checkbox" checked={grid} onChange={() => showGrid(!grid)} /> Lưới chấm
              </label>
              <label>
                Độ đậm mặt khối
                <input
                  type="range"
                  value={opacity}
                  min={0}
                  max={1}
                  step={0.01}
                  onChange={(e) => setOpacity(+e.target.value)}
                />
              </label>
              <button
                onClick={() => {
                  setPose({ preset: 'textbook' });
                  showLabels(true);
                  showGrid(true);
                  setOpacity(0.46);
                  setMenu(false);
                }}
              >
                <RotateCcw /> Khôi phục mặc định
              </button>
            </div>
          </>
        )}
      </div>
      <div className={'scene ' + (grid ? 'dotted' : '')}>
        <Diagram
          {...{ solid, points, items, pose, opacity, labels, highlight, dark }}
          selected={selection}
          pick={mode === 'orbit' || annotating ? undefined : pick}
        />
        {palette}
        {section && (
          <div className="slice floatbar">
            <label>
              Tịnh tiến{' '}
              <input
                type="range"
                min="-1.4"
                max="1.4"
                step=".04"
                value={section.offset}
                onChange={(e) =>
                  change(items.map((it) => (it === section ? { ...section, offset: +e.target.value } : it)))
                }
              />
            </label>
            <button
              title="Đặt lại thiết diện"
              onClick={() => change(items.map((it) => (it === section ? { ...section, offset: 0 } : it)))}
            >
              <RotateCcw />
            </button>
          </div>
        )}
        <div className={'guide ' + (mode !== 'orbit' || annotating ? 'prompt' : '')} role="status">
          {annotating ? (
            <>
              <Pencil />
              Chú thích<button onClick={deactivate}>Xong</button>
            </>
          ) : mode === 'orbit' ? (
            <>
              <Mouse />
              <span>Kéo để xoay</span>
              <b>·</b>
              <span>Cuộn để thu phóng</span>
            </>
          ) : (
            <>
              <strong>{title}</strong>
              {mode === 'ratio' && (
                <select aria-label="Tỉ lệ k" value={ratio} onChange={(e) => setRatio(+e.target.value)}>
                  {[
                    [1, 3],
                    [1, 4],
                    [2, 3],
                    [3, 4],
                  ].map(([a, b]) => (
                    <option key={a / b} value={a / b}>
                      k = {a}/{b}
                    </option>
                  ))}
                </select>
              )}
              <span>
                {warning || hint} ({selection.length}/{count})
              </span>
              <button onClick={() => tool('orbit')}>Xong</button>
            </>
          )}
        </div>
      </div>
      <div className="construct" role="group" aria-label="Công cụ dựng hình">
        {(Object.keys(tools) as ToolMode[]).map((key) => (
          <button
            key={key}
            aria-pressed={mode === key && !annotating}
            onClick={() => tool(key)}
            title={tools[key][2]}
          >
            {key === 'orbit' ? (
              <Rotate3D />
            ) : (
              <svg
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d={toolPaths[key]} />
              </svg>
            )}
            {tools[key][0]}
          </button>
        ))}
      </div>
    </section>
  );
}
