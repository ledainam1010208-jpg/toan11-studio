import { useEffect, useMemo, useState } from 'react';
import {
  Box,
  ChevronDown,
  Download,
  Eye,
  Mouse,
  MousePointer2,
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
import { vecLen, vecLerp, vecSub } from '../geometry/visibility';
import { buildScene, editSegment, type Segment3D } from '../geometry/intersections';
import { RatioPicker, SegmentActions } from './SegmentActions';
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
  items: raw,
  change: save,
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
  const { points, items, segments, intersections } = useMemo(() => buildScene(solid, raw), [solid, raw]);
  const [segmentId, choose] = useState<string>();
  const chosenSegment = segments.find((seg) => !seg.hidden && seg.id === segmentId);
  function change(next: ConstructionItem[]) {
    save(buildScene(solid, next).items);
  }
  function updateSegment(edit: Parameters<typeof editSegment>[2]) {
    if (!chosenSegment) return;
    const updated = editSegment(items, chosenSegment, edit);
    if (edit === 'delete') {
      const result = buildScene(solid, updated);
      const dropped = updated.filter(
        (it) =>
          it.kind !== 'intersection' &&
          it.kind !== 'edge_style' &&
          !result.items.some((v) => v.id === it.id)
      );
      if (
        dropped.length &&
        !confirm('Thao tác này cũng xóa ' + dropped.length + ' nét dựng phụ thuộc. Tiếp tục?')
      )
        return;
      choose(undefined);
    }
    change(updated);
  }
  function divide(segment: Segment3D, k: number) {
    const ids = [segment.from, segment.to];
    const pos = vecLerp(points[ids[0]], points[ids[1]], k);
    const existing = Object.keys(points).find((id) => vecLen(vecSub(points[id], pos)) < 1e-7);
    if (existing) {
      warn('Điểm này đã có trên hình (' + existing + ').');
      return;
    }
    change([...items, construct('ratio', ids, points, color, k)]);
    choose(undefined);
    select([]);
  }
  function chooseSegment(seg?: Segment3D) {
    if (seg && (mode === 'midpoint' || mode === 'ratio'))
      return divide(seg, mode === 'midpoint' ? 0.5 : ratio);
    if (mode === 'segment' && seg) setMode('orbit');
    choose(seg?.id);
    warn('');
  }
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
    choose(undefined);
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
    choose(undefined);
    setMode('orbit');
    setPose({ preset: 'textbook' });
  }, [solidId]);
  useEffect(() => {
    const cancel = (ev: KeyboardEvent) => {
      if (
        !palette ||
        document.querySelector('dialog[open]') ||
        (ev.target as HTMLElement)?.closest('input,textarea,select,[contenteditable]')
      )
        return;
      if (ev.key === 'Escape') tool('orbit');
      if (!annotating && chosenSegment && (ev.key === 'Delete' || ev.key === 'Backspace')) {
        ev.preventDefault();
        updateSegment('delete');
      }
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
    if (mode === 'segment') {
      const existing = segments.find((s) => !s.hidden && chosen.includes(s.from) && chosen.includes(s.to));
      if (existing) {
        tool('orbit');
        choose(existing.id);
        return;
      }
    }
    if (mode === 'midpoint' || mode === 'ratio') {
      const pos = vecLerp(points[chosen[0]], points[chosen[1]], mode === 'midpoint' ? 0.5 : ratio);
      const existing = Object.keys(points).find((id) => vecLen(vecSub(points[id], pos)) < 1e-7);
      if (existing) {
        warn('Điểm này đã có trên hình (' + existing + ').');
        select([]);
        return;
      }
    }
    const item = construct(mode, chosen, points, color, ratio);
    change([...items, item]);
    select([]);
  }
  function exportFigure() {
    const graphic = document.querySelector<SVGElement>('.orbit svg');
    if (!graphic) return;
    const node = graphic.cloneNode(true) as SVGElement;
    node.querySelectorAll('[data-segment]').forEach((n) => n.remove());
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
        <label className="selectbox pick-edge" title="Chọn đoạn để chỉnh sửa">
          <MousePointer2 />
          <select
            aria-label="Chọn đoạn"
            value={chosenSegment?.id ?? ''}
            onChange={(e) => {
              tool('orbit');
              choose(e.target.value || undefined);
            }}
          >
            <option value="">Chọn đoạn</option>
            {segments
              .filter((s) => !s.hidden)
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.from}
                  {s.to} ·{' '}
                  {s.kind === 'drawn'
                    ? 'Nét dựng'
                    : s.kind === 'edge'
                      ? 'Cạnh khối'
                      : s.kind === 'aux'
                        ? 'Đường phụ'
                        : 'Giao tuyến'}
                </option>
              ))}
          </select>
          <ChevronDown />
        </label>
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
              {segments.some((s) => s.hidden) && (
                <button
                  onClick={() => {
                    change(items.filter((it) => it.kind !== 'edge_style' || !it.hidden));
                    setMenu(false);
                  }}
                >
                  <Eye />
                  Hiện lại các đoạn đã ẩn
                </button>
              )}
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
          segments={segments}
          activeSegment={chosenSegment?.id}
          chooseSegment={
            !annotating && !selection.length && ['orbit', 'midpoint', 'ratio', 'segment'].includes(mode)
              ? chooseSegment
              : undefined
          }
          selected={selection}
          pick={mode === 'orbit' || annotating ? undefined : pick}
        />
        {palette}
        {chosenSegment && !annotating && (
          <SegmentActions
            label={chosenSegment.from + chosenSegment.to}
            color={chosenSegment.color || '#5940ce'}
            dashed={!!chosenSegment.dashed}
            hideOnly={chosenSegment.kind !== 'drawn'}
            divide={(k) => divide(chosenSegment, k)}
            update={updateSegment}
            remove={() => updateSegment('delete')}
            close={() => {
              choose(undefined);
              warn('');
            }}
          />
        )}
        {intersections.length > 0 && !annotating && (
          <div className="auto-points" role="status" title="Giao điểm tự động">
            Giao điểm · {intersections.map((i) => i.label).join(', ')}
          </div>
        )}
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
              <span>{warning || 'Kéo để xoay'}</span>
              <b>·</b>
              <span>Chạm đoạn để sửa</span>
            </>
          ) : (
            <>
              <strong>{title}</strong>
              {mode === 'ratio' && <RatioPicker value={ratio} onChange={setRatio} />}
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
