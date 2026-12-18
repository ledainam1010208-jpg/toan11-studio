import { download, useSaved } from '../storage';
import { Download, Redo2 } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { Circle, Grid, Minus, PenTool, Sparkles, Trash2, Triangle, Undo2, Square } from 'lucide-react';
import type { BoardTheme } from '../geometry/types';
import { recognizeAndBeautifyStroke, type Pt2D, type RecognizedShape } from '../math/sketchRecognizer';

interface SketchPad2DProps {
  theme: BoardTheme;
}

const COLORS = [
  { hex: '#f1f5f9', darkOnly: true, label: 'Trắng phấn' },
  { hex: '#0f172a', lightOnly: true, label: 'Đen mực' },
  { hex: '#dd8922', label: 'Vàng' },
  { hex: '#7652ef', label: 'Xanh dương' },
  { hex: '#fb7185', label: 'Đỏ san hô' },
  { hex: '#069978', label: 'Xanh ngọc' },
];

export const SketchPad2D: React.FC<SketchPad2DProps> = ({ theme }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [shapes, setShapes, saved] = useSaved<RecognizedShape[]>('sketch', []);
  const [redo, setRedo] = useState<RecognizedShape[]>([]);
  const [autoBeautify, setAutoBeautify] = useState<boolean>(true);
  const [dashed, setDashed] = useState<boolean>(false);
  const [showGrid, setShowGrid] = useState<boolean>(true);
  const [showAxes, setShowAxes] = useState<boolean>(false);
  const [activeColor, setActiveColor] = useState<string>('#7652ef');
  const [lastRecognizedMsg, setLastRecognizedMsg] = useState<string>(
    'Vẽ một hình rồi thả tay để tự chỉnh nét.'
  );

  const drawingPointsRef = useRef<Pt2D[] | null>(null);
  const [previewStroke, setPreviewStroke] = useState<Pt2D[] | null>(null);

  // Tập hợp toàn bộ các đỉnh đang có trên bảng để bắt dính (snap) khi vẽ nối nét
  function collectExistingVertices(list: RecognizedShape[]): Pt2D[] {
    const pts: Pt2D[] = [];
    for (const s of list) {
      if (s.kind === 'line') {
        pts.push(s.a, s.b);
      } else if (s.kind === 'polygon') {
        pts.push(...s.points);
      } else if (s.kind === 'circle') {
        pts.push({ x: s.cx, y: s.cy });
      }
    }
    return pts;
  }

  // Vẽ lại toàn bộ bảng 2D
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const draw = () => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const isDark = theme === 'chalkboard';
      ctx.fillStyle = isDark ? '#181a2b' : '#ffffff';
      ctx.fillRect(0, 0, w, h);

      // 1. Lưới ô ly nhẹ
      if (showGrid) {
        const step = 32;
        ctx.strokeStyle = isDark ? 'rgba(148,163,184,0.09)' : 'rgba(15,23,42,0.07)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let x = 0; x <= w; x += step) {
          ctx.moveTo(x, 0);
          ctx.lineTo(x, h);
        }
        for (let y = 0; y <= h; y += step) {
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
        }
        ctx.stroke();
      }

      // 2. Hệ trục Oxy 1-click nếu bật
      if (showAxes) {
        const cx = Math.round(w / 2);
        const cy = Math.round(h / 2);
        ctx.save();
        ctx.strokeStyle = isDark ? 'rgba(226,232,240,0.45)' : 'rgba(15,23,42,0.45)';
        ctx.fillStyle = isDark ? '#e2e8f0' : '#0f172a';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(20, cy);
        ctx.lineTo(w - 20, cy);
        ctx.moveTo(cx, h - 20);
        ctx.lineTo(cx, 20);
        ctx.stroke();
        ctx.font = '600 13px "JetBrains Mono", monospace';
        ctx.fillText('x', w - 30, cy - 8);
        ctx.fillText('y', cx + 10, 30);
        ctx.fillText('O', cx - 16, cy + 16);
        ctx.restore();
      }

      // 3. Vẽ từng hình đã nhận diện chuẩn
      for (const shape of shapes) {
        ctx.save();
        const strokeColor =
          shape.color === '#f1f5f9' && !isDark
            ? '#0f172a'
            : shape.color === '#0f172a' && isDark
              ? '#f1f5f9'
              : shape.color;
        ctx.strokeStyle = strokeColor;
        ctx.fillStyle = strokeColor;
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        if (shape.dashed) ctx.setLineDash([9, 6]);

        if (shape.kind === 'line') {
          ctx.beginPath();
          ctx.moveTo(shape.a.x, shape.a.y);
          ctx.lineTo(shape.b.x, shape.b.y);
          ctx.stroke();
          ctx.setLineDash([]);
          for (const endPt of [shape.a, shape.b]) {
            ctx.beginPath();
            ctx.arc(endPt.x, endPt.y, 3.6, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (shape.kind === 'circle') {
          ctx.beginPath();
          ctx.arc(shape.cx, shape.cy, shape.r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.beginPath();
          ctx.arc(shape.cx, shape.cy, 3.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.font = '600 13px "JetBrains Mono", monospace';
          ctx.fillText('O', shape.cx + 7, shape.cy - 6);
        } else if (shape.kind === 'polygon') {
          ctx.beginPath();
          shape.points.forEach((p, idx) => {
            if (idx === 0) ctx.moveTo(p.x, p.y);
            else ctx.lineTo(p.x, p.y);
          });
          ctx.closePath();
          ctx.stroke();
          ctx.setLineDash([]);

          // Vẽ ký hiệu góc vuông nếu là tam giác vuông / hình vuông / hình chữ nhật
          if (shape.rightAngleIndex !== undefined) {
            const n = shape.points.length;
            const i = shape.rightAngleIndex;
            const c = shape.points[i];
            const prev = shape.points[(i + n - 1) % n];
            const next = shape.points[(i + 1) % n];
            const uLen = Math.hypot(prev.x - c.x, prev.y - c.y) || 1;
            const vLen = Math.hypot(next.x - c.x, next.y - c.y) || 1;
            const s = 14;
            const ux = ((prev.x - c.x) / uLen) * s;
            const uy = ((prev.y - c.y) / uLen) * s;
            const vx = ((next.x - c.x) / vLen) * s;
            const vy = ((next.y - c.y) / vLen) * s;
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(c.x + ux, c.y + uy);
            ctx.lineTo(c.x + ux + vx, c.y + uy + vy);
            ctx.lineTo(c.x + vx, c.y + vy);
            ctx.stroke();
          }

          // Chấm đỉnh & nhãn A, B, C, D
          const cx = shape.points.reduce((a, p) => a + p.x, 0) / shape.points.length;
          const cy = shape.points.reduce((a, p) => a + p.y, 0) / shape.points.length;
          ctx.font = '700 13px "JetBrains Mono", monospace';
          shape.points.forEach((p, idx) => {
            ctx.beginPath();
            ctx.arc(p.x, p.y, 3.8, 0, Math.PI * 2);
            ctx.fill();
            const label = shape.vertexLabels?.[idx];
            if (label) {
              const dx = p.x - cx;
              const dy = p.y - cy;
              const d = Math.hypot(dx, dy) || 1;
              ctx.fillText(label, p.x + (dx / d) * 14 - 4, p.y + (dy / d) * 14 + 4);
            }
          });
        } else if (shape.kind === 'freehand' && shape.points.length > 1) {
          ctx.beginPath();
          ctx.moveTo(shape.points[0].x, shape.points[0].y);
          for (let i = 1; i < shape.points.length; i++) {
            ctx.lineTo(shape.points[i].x, shape.points[i].y);
          }
          ctx.stroke();
        }
        ctx.restore();
      }

      // 4. Vẽ nét tay đang kéo trực tiếp
      if (previewStroke && previewStroke.length > 1) {
        ctx.save();
        ctx.strokeStyle = activeColor;
        ctx.lineWidth = 2.4;
        ctx.globalAlpha = 0.72;
        if (dashed) ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(previewStroke[0].x, previewStroke[0].y);
        for (let i = 1; i < previewStroke.length; i++) {
          ctx.lineTo(previewStroke[i].x, previewStroke[i].y);
        }
        ctx.stroke();
        ctx.restore();
      }
    };

    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(container);
    return () => ro.disconnect();
  }, [shapes, previewStroke, theme, showGrid, showAxes, activeColor, dashed]);

  function getLocalPt(e: React.PointerEvent<HTMLCanvasElement>): Pt2D {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getLocalPt(e);
    drawingPointsRef.current = [pt];
    setPreviewStroke([pt]);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingPointsRef.current) return;
    const pt = getLocalPt(e);
    const prev = drawingPointsRef.current[drawingPointsRef.current.length - 1];
    if (Math.hypot(pt.x - prev.x, pt.y - prev.y) < 3) return;
    drawingPointsRef.current.push(pt);
    setPreviewStroke([...drawingPointsRef.current]);
  }

  function handlePointerUp() {
    if (!drawingPointsRef.current) return;
    const raw = drawingPointsRef.current;
    drawingPointsRef.current = null;
    setPreviewStroke(null);

    if (raw.length < 3) return;
    setRedo([]);
    const existing = collectExistingVertices(shapes);
    const shape = recognizeAndBeautifyStroke(raw, {
      id: `sk-${Date.now()}`,
      color: activeColor,
      dashed,
      existingVertices: existing,
      autoBeautify,
    });
    setShapes((prev) => [...prev, shape]);

    if (!autoBeautify || shape.kind === 'freehand') {
      setLastRecognizedMsg('Đã giữ nét vẽ tay tự do.');
    } else if (shape.kind === 'line') {
      setLastRecognizedMsg('Đã tự nắn chuẩn: Đoạn thẳng (tự căn ngang/dọc & bắt dính đỉnh).');
    } else if (shape.kind === 'circle') {
      setLastRecognizedMsg('Đã tự nắn chuẩn: Đường tròn tâm O.');
    } else if (shape.kind === 'polygon') {
      setLastRecognizedMsg(`Đã tự nắn chuẩn: ${shape.shapeName}.`);
    }
  }

  // Chèn nhanh 1-click hình chuẩn
  function insertQuickStamp(kind: 'triangle' | 'square' | 'circle') {
    const w = containerRef.current?.clientWidth ?? 600;
    const h = containerRef.current?.clientHeight ?? 460;
    const cx = w / 2;
    const cy = h / 2;
    setRedo([]);
    const id = `stamp-${Date.now()}`;

    if (kind === 'circle') {
      setShapes((prev) => [...prev, { id, kind: 'circle', cx, cy, r: 95, color: activeColor, dashed }]);
      setLastRecognizedMsg('Đã chèn nhanh: Đường tròn tâm O.');
    } else if (kind === 'triangle') {
      setShapes((prev) => [
        ...prev,
        {
          id,
          kind: 'polygon',
          points: [
            { x: cx - 95, y: cy - 85 },
            { x: cx - 95, y: cy + 85 },
            { x: cx + 110, y: cy + 85 },
          ],
          shapeName: 'Tam giác vuông',
          rightAngleIndex: 1,
          color: activeColor,
          dashed,
          vertexLabels: ['A', 'B', 'C'],
        },
      ]);
      setLastRecognizedMsg('Đã chèn nhanh: Tam giác vuông ABC.');
    } else {
      setShapes((prev) => [
        ...prev,
        {
          id,
          kind: 'polygon',
          points: [
            { x: cx - 90, y: cy - 90 },
            { x: cx + 90, y: cy - 90 },
            { x: cx + 90, y: cy + 90 },
            { x: cx - 90, y: cy + 90 },
          ],
          shapeName: 'Hình vuông',
          rightAngleIndex: 0,
          color: activeColor,
          dashed,
          vertexLabels: ['A', 'B', 'C', 'D'],
        },
      ]);
      setLastRecognizedMsg('Đã chèn nhanh: Hình vuông ABCD.');
    }
  }

  const palette = COLORS.filter((c) => (theme === 'chalkboard' ? !c.lightOnly : !c.darkOnly));

  return (
    <section className="sketch-studio flex h-full flex-col bg-[var(--bg-canvas)] overflow-hidden">
      {/* Thanh công cụ vẽ tay thông minh */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-[var(--border-subtle)] bg-[var(--bg-panel)]">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setAutoBeautify((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
              autoBeautify
                ? 'bg-[var(--accent)] text-slate-950 shadow-sm'
                : 'border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
            }`}
          >
            {autoBeautify ? <Sparkles className="h-3.5 w-3.5" /> : <PenTool className="h-3.5 w-3.5" />}
            {autoBeautify ? 'Tự chỉnh nét' : 'Nét vẽ tay tự do'}
          </button>

          <button
            type="button"
            onClick={() => setDashed((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
              dashed
                ? 'border border-amber-400 bg-amber-400/20 text-amber-300'
                : 'border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Minus className="h-3.5 w-3.5" />
            {dashed ? 'Nét đứt (- - -)' : 'Nét liền (───)'}
          </button>

          <div className="h-4 w-px bg-[var(--border-strong)] mx-0.5" />

          <button
            type="button"
            onClick={() => insertQuickStamp('triangle')}
            className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-xs text-[var(--text-primary)] hover:border-[var(--accent)] cursor-pointer"
            title="Chèn nhanh tam giác vuông"
          >
            <Triangle className="h-3.5 w-3.5" />
            Tam giác
          </button>
          <button
            type="button"
            onClick={() => insertQuickStamp('square')}
            className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-xs text-[var(--text-primary)] hover:border-[var(--accent)] cursor-pointer"
            title="Chèn nhanh hình vuông"
          >
            <Square className="h-3.5 w-3.5" />
            Vuông
          </button>
          <button
            type="button"
            onClick={() => insertQuickStamp('circle')}
            className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-1 text-xs text-[var(--text-primary)] hover:border-[var(--accent)] cursor-pointer"
            title="Chèn nhanh đường tròn"
          >
            <Circle className="h-3.5 w-3.5" />
            Tròn
          </button>
          <button
            type="button"
            onClick={() => setShowAxes((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs cursor-pointer ${
              showAxes
                ? 'bg-[var(--accent-soft)] border border-[var(--accent)] text-[var(--accent)] font-semibold'
                : 'border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
            }`}
          >
            Trục Oxy
          </button>
          <button
            type="button"
            onClick={() => setShowGrid((v) => !v)}
            className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            title="Bật/tắt lưới ô ly"
          >
            <Grid className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 py-1">
            {palette.map((c) => (
              <button
                key={c.hex}
                type="button"
                title={c.label}
                onClick={() => setActiveColor(c.hex)}
                className={`h-4 w-4 rounded-full cursor-pointer ${
                  activeColor === c.hex ? 'ring-2 ring-[var(--accent)] scale-110' : 'opacity-80'
                }`}
                style={{ backgroundColor: c.hex }}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              setRedo([...redo, shapes[shapes.length - 1]]);
              setShapes(shapes.slice(0, -1));
            }}
            disabled={shapes.length === 0}
            className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
            title="Hoàn tác nét vừa vẽ"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            title="Làm lại nét vẽ"
            disabled={!redo.length}
            onClick={() => {
              setShapes([...shapes, redo[redo.length - 1]]);
              setRedo(redo.slice(0, -1));
            }}
          >
            <Redo2 size={16} />
          </button>
          <button
            title="Tải bảng vẽ PNG"
            onClick={() => download(canvasRef.current!.toDataURL(), 'bang.png')}
          >
            <Download size={16} />
          </button>

          <button
            type="button"
            onClick={() => {
              setRedo([...redo, ...shapes.slice().reverse()]);
              setShapes([]);
              setLastRecognizedMsg('Đã xóa sạch bảng vẽ.');
            }}
            disabled={shapes.length === 0}
            className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1.5 text-[var(--text-secondary)] hover:border-rose-400 hover:text-rose-400 disabled:opacity-40 cursor-pointer"
            title="Xóa hết hình"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Canvas vẽ tay + trạng thái nhận diện */}
      <div ref={containerRef} className="relative flex-1 min-h-0">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          aria-label="Bảng vẽ tự do"
          className="h-full w-full touch-none cursor-crosshair"
        />
        <div className="pointer-events-none absolute bottom-3 left-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)]/90 px-3 py-1.5 text-xs text-[var(--text-secondary)] backdrop-blur-sm">
          {saved ? lastRecognizedMsg : 'Không lưu được trên máy. Hãy tải bảng vẽ PNG.'}
        </div>
      </div>
    </section>
  );
};
