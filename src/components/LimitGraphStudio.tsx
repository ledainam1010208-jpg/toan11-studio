import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Activity, GitCommitHorizontal, TrendingUp } from 'lucide-react';
import type { BoardTheme } from '../geometry/types';
import { analyzeLimitAt, compileMathExpression, numericalDerivative } from '../math/trigAndLimits';

interface LimitGraphStudioProps {
  theme: BoardTheme;
  externalExpr?: { text: string };
}

const PRESET_FUNCS = [
  { label: 'Giới hạn 0/0', expr: '(x^2 - 4)/(x - 2)', x0: 2, mode: 'limit' as const },
  { label: 'sin(x)/x → 1', expr: 'sin(x)/x', x0: 0, mode: 'limit' as const },
  { label: 'Tiệm cận đứng', expr: '1/(x - 1)', x0: 1, mode: 'limit' as const },
  { label: 'Tiếp tuyến bậc 3', expr: 'x^3 - 3*x + m', x0: 1.2, mode: 'tangent' as const },
  { label: 'Hàm mũ 2^x', expr: '2^x', x0: 1, mode: 'tangent' as const },
  { label: 'tan(x)', expr: 'tan(x)', x0: 0, mode: 'limit' as const },
];

export const LimitGraphStudio: React.FC<LimitGraphStudioProps> = ({ theme, externalExpr }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [expr, setExpr] = useState<string>('(x^2 - 4)/(x - 2)');
  const [mode, setMode] = useState<'limit' | 'tangent'>('limit');
  const [x0, setX0] = useState<number>(2);
  const [approachDist, setApproachDist] = useState<number>(0.8);
  const [paramM, setParamM] = useState<number>(0);
  const [zoom, setZoom] = useState<number>(52); // px per unit

  useEffect(() => {
    if (externalExpr && externalExpr.text.trim()) {
      const value = externalExpr.text.trim();
      setExpr(value);
      const preset = PRESET_FUNCS.find((p) => p.expr.replaceAll(' ', '') === value.replaceAll(' ', ''));
      if (preset) {
        setMode(preset.mode);
        setX0(preset.x0);
      }
    }
  }, [externalExpr]);

  const compiled = useMemo(() => compileMathExpression(expr), [expr]);

  const limitInfo = useMemo(() => {
    if (compiled.error) return null;
    return analyzeLimitAt(compiled.evaluate, x0, paramM);
  }, [compiled, x0, paramM]);

  const tangentInfo = useMemo(() => {
    if (compiled.error) return null;
    const y0 = compiled.evaluate(x0, paramM);
    const slope = numericalDerivative(compiled.evaluate, x0, paramM);
    if (!Number.isFinite(y0) || !Number.isFinite(slope)) return null;
    const intercept = y0 - slope * x0;
    return { y0, slope, intercept };
  }, [compiled, x0, paramM]);

  // Vẽ đồ thị Canvas 2D sắc nét
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const draw = () => {
      const w = container.clientWidth;
      const h = canvas.clientHeight || container.clientHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const isDark = theme === 'chalkboard';
      const cx = w / 2;
      const scale = Math.min(zoom, (Math.max(12, h / 11) * zoom) / 52);
      const cy = h / 2 + 25;
      const toX = (mx: number) => cx + mx * scale;
      const toY = (my: number) => cy - my * scale;

      ctx.clearRect(0, 0, w, h);

      // 1. Lưới tọa độ
      ctx.strokeStyle = isDark ? 'rgba(148,163,184,0.11)' : 'rgba(15,23,42,0.08)';
      ctx.lineWidth = 1;
      const minUnitX = Math.floor(-cx / scale);
      const maxUnitX = Math.ceil((w - cx) / scale);
      const minUnitY = Math.floor(-(h - cy) / scale);
      const maxUnitY = Math.ceil(cy / scale);

      ctx.beginPath();
      for (let gx = minUnitX; gx <= maxUnitX; gx++) {
        const px = toX(gx);
        ctx.moveTo(px, 0);
        ctx.lineTo(px, h);
      }
      for (let gy = minUnitY; gy <= maxUnitY; gy++) {
        const py = toY(gy);
        ctx.moveTo(0, py);
        ctx.lineTo(w, py);
      }
      ctx.stroke();

      // 2. Hai trục Ox, Oy + số chia
      ctx.strokeStyle = isDark ? 'rgba(226,232,240,0.45)' : 'rgba(15,23,42,0.45)';
      ctx.fillStyle = isDark ? '#94a3b8' : '#475569';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, cy);
      ctx.lineTo(w, cy);
      ctx.moveTo(cx, 0);
      ctx.lineTo(cx, h);
      ctx.stroke();

      ctx.font = '500 11px "JetBrains Mono", monospace';
      for (let gx = minUnitX; gx <= maxUnitX; gx++) {
        if (gx === 0) continue;
        ctx.fillText(String(gx), toX(gx) - 4, cy + 14);
      }
      for (let gy = minUnitY; gy <= maxUnitY; gy++) {
        if (gy === 0) continue;
        ctx.fillText(String(gy), cx + 6, toY(gy) + 4);
      }

      if (compiled.error) return;

      // 3. Đường cong y = f(x) (tự ngắt nét qua tiệm cận đứng)
      ctx.save();
      ctx.strokeStyle = '#8161ed';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      let penDown = false;
      let prevY = 0;

      for (let px = 0; px <= w; px += 1.5) {
        const mx = (px - cx) / scale;
        const my = compiled.evaluate(mx, paramM);
        const py = toY(my);

        if (!Number.isFinite(my) || Math.abs(my) > 40 || (penDown && Math.abs(py - prevY) > h * 0.65)) {
          penDown = false;
          continue;
        }
        if (!penDown) {
          ctx.moveTo(px, py);
          penDown = true;
        } else {
          ctx.lineTo(px, py);
        }
        prevY = py;
      }
      ctx.stroke();
      ctx.restore();

      // 4. Trực quan hóa GIỚI HẠN (x -> x0- màu xanh ngọc, x -> x0+ màu đỏ san hô)
      if (mode === 'limit' && limitInfo) {
        const px0 = toX(x0);
        // Đường thẳng đứng x = x0
        ctx.save();
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.moveTo(px0, 0);
        ctx.lineTo(px0, h);
        ctx.stroke();
        ctx.restore();

        // Lỗ khuyết (0/0) nếu có
        if (limitInfo.hasRemovableHole && limitInfo.holeY !== undefined) {
          const hy = toY(limitInfo.holeY);
          ctx.save();
          ctx.fillStyle = isDark ? '#0d141c' : '#f8fafc';
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = 2.8;
          ctx.beginPath();
          ctx.arc(px0, hy, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }

        // Hai điểm tiến trái (x0 - d) và tiến phải (x0 + d)
        const leftX = x0 - approachDist;
        const leftY = compiled.evaluate(leftX, paramM);
        const rightX = x0 + approachDist;
        const rightY = compiled.evaluate(rightX, paramM);

        const drawProbe = (mx: number, my: number, color: string, tag: string) => {
          if (!Number.isFinite(my) || Math.abs(my) > 25) return;
          const sx = toX(mx);
          const sy = toY(my);
          ctx.save();
          ctx.strokeStyle = color;
          ctx.setLineDash([4, 4]);
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(sx, cy);
          ctx.lineTo(sx, sy);
          ctx.lineTo(cx, sy);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(sx, sy, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.font = '700 11px "JetBrains Mono", monospace';
          ctx.fillText(`${tag} (${my.toFixed(2)})`, Math.min(sx + 8, w - 80), Math.max(14, sy - 8));
          ctx.restore();
        };

        drawProbe(leftX, leftY, '#34d399', 'x₀⁻');
        drawProbe(rightX, rightY, '#fb7185', 'x₀⁺');
      }

      // 5. Trực quan hóa TIẾP TUYẾN & ĐẠO HÀM
      if (mode === 'tangent' && tangentInfo) {
        const { y0, slope, intercept } = tangentInfo;
        const xMin = -cx / scale;
        const xMax = (w - cx) / scale;
        ctx.save();
        ctx.strokeStyle = '#fb7185';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(toX(xMin), toY(slope * xMin + intercept));
        ctx.lineTo(toX(xMax), toY(slope * xMax + intercept));
        ctx.stroke();

        ctx.fillStyle = '#facc15';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(toX(x0), toY(y0), 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    };

    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(container);
    return () => ro.disconnect();
  }, [compiled, x0, approachDist, paramM, zoom, mode, limitInfo, tangentInfo, theme]);

  return (
    <section className="graph-studio flex h-full flex-col bg-[var(--bg-canvas)] overflow-hidden">
      {/* Thanh nhập hàm số + chuyển chế độ Giới hạn / Tiếp tuyến */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-[var(--border-subtle)] bg-[var(--bg-panel)]">
        <div className="flex flex-1 min-w-[240px] items-center gap-2">
          <span className="font-mono text-xs font-bold text-[var(--accent)] shrink-0">f(x) =</span>
          <input
            type="text"
            aria-label="Biểu thức f(x)"
            value={expr}
            onChange={(e) => setExpr(e.target.value)}
            placeholder="Nhập hàm bất kỳ: (x^2-4)/(x-2), sin(x)/x, tan(x), 2^x..."
            className="flex-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 py-1.5 font-mono text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setMode('limit')}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
              mode === 'limit'
                ? 'bg-[var(--accent)] text-slate-950'
                : 'border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
            }`}
          >
            <GitCommitHorizontal className="h-3.5 w-3.5" />
            Giới hạn (lim)
          </button>
          <button
            type="button"
            onClick={() => setMode('tangent')}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
              mode === 'tangent'
                ? 'bg-rose-700 text-white'
                : 'border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
            }`}
          >
            <TrendingUp className="h-3.5 w-3.5" />
            Tiếp tuyến
          </button>
        </div>
      </div>

      {/* Các nút thử nhanh dạng bài Toán 11 */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/65">
        <div className="flex flex-wrap items-center gap-1">
          <span className="text-[11px] text-[var(--text-muted)] mr-1">Thử nhanh:</span>
          {PRESET_FUNCS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => {
                setExpr(p.expr);
                setX0(p.x0);
                setMode(p.mode);
              }}
              className="rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2 py-0.5 text-[11px] text-[var(--text-primary)] hover:border-[var(--accent)] cursor-pointer"
            >
              {p.label}
            </button>
          ))}
        </div>

        <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
          <span>Thu phóng</span>
          <input
            type="range"
            min={24}
            max={110}
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            className="w-20 accent-[var(--accent)] cursor-pointer"
          />
        </label>
      </div>

      {/* Khu vực Đồ thị + Thanh trượt tương tác trực tiếp */}
      <div ref={containerRef} className="graph-plot relative flex-1 min-h-0">
        <canvas ref={canvasRef} className="h-full w-full" aria-label="Đồ thị hàm số và các điểm khảo sát" />

        {compiled.error && (
          <div
            role="alert"
            className="absolute top-3 left-3 right-3 rounded-lg border border-rose-500/50 bg-rose-950/90 px-3 py-1.5 text-xs text-rose-200"
          >
            {compiled.error}
          </div>
        )}

        {/* Bảng đọc kết quả giới hạn / tiếp tuyến gọn ở góc trên trái (không che góc phần tư I) */}
        {!compiled.error && (
          <div className="results absolute top-3 left-3 w-64 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-panel)]/92 p-3 text-xs shadow-lg backdrop-blur-sm space-y-2">
            {mode === 'limit' && limitInfo ? (
              <>
                <div className="flex items-center justify-between font-bold text-[var(--chalk-yellow)]">
                  <span className="inline-flex items-center gap-1">
                    <Activity className="h-3.5 w-3.5" />x → {x0.toFixed(1)}
                  </span>
                  <span className="font-mono text-[var(--accent)]">
                    {limitInfo.overallText.replace('lim =', 'lim ≈')}
                  </span>
                </div>

                {limitInfo.hasRemovableHole && (
                  <p className="rounded bg-amber-400/15 px-2 py-1 text-[11px] text-amber-300">
                    Điểm khuyết gần ({x0}, {limitInfo.holeY}).
                  </p>
                )}

                <div className="grid grid-cols-2 gap-1.5 font-mono text-[11px]">
                  <div className="rounded bg-[var(--bg-elevated)] p-1.5">
                    <div className="text-emerald-400 font-bold mb-1">Tiến trái (x₀⁻)</div>
                    {limitInfo.leftSamples.slice(1, 4).map((s, i) => (
                      <div key={i} className="flex justify-between text-[var(--text-secondary)]">
                        <span>{s.x.toFixed(3)}</span>
                        <span className="text-[var(--text-primary)]">
                          {Number.isFinite(s.y) ? s.y.toFixed(2) : 'KXĐ'}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="rounded bg-[var(--bg-elevated)] p-1.5">
                    <div className="text-rose-400 font-bold mb-1">Tiến phải (x₀⁺)</div>
                    {limitInfo.rightSamples.slice(1, 4).map((s, i) => (
                      <div key={i} className="flex justify-between text-[var(--text-secondary)]">
                        <span>{s.x.toFixed(3)}</span>
                        <span className="text-[var(--text-primary)]">
                          {Number.isFinite(s.y) ? s.y.toFixed(2) : 'KXĐ'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            ) : mode === 'tangent' && tangentInfo ? (
              <div className="space-y-1.5">
                <div className="font-bold text-rose-400">
                  Tiếp tuyến tại M({x0.toFixed(2)}, {tangentInfo.y0.toFixed(2)})
                </div>
                <div className="font-mono text-[11px] text-[var(--text-secondary)]">
                  Hệ số góc k = f&apos;(x₀) ≈{' '}
                  <strong className="text-[var(--text-primary)]">{tangentInfo.slope.toFixed(2)}</strong>
                </div>
                <div className="rounded bg-[var(--bg-elevated)] px-2 py-1.5 font-mono text-xs text-[var(--accent)]">
                  y = {tangentInfo.slope.toFixed(2)}x {tangentInfo.intercept >= 0 ? '+' : '-'}{' '}
                  {Math.abs(tangentInfo.intercept).toFixed(2)}
                </div>
              </div>
            ) : (
              <p>Chưa xác định được tiếp tuyến tại đây.</p>
            )}
          </div>
        )}
      </div>

      {/* Thanh kéo điểm mốc x0, độ tiến sát δ và tham số m */}
      <div className="flex flex-wrap items-center gap-2 px-4 py-2.5 border-t border-[var(--border-subtle)] bg-[var(--bg-panel)] text-xs">
        <label className="flex items-center gap-2">
          <span className="font-mono font-bold text-[var(--chalk-yellow)]">x₀ = {x0.toFixed(2)}</span>
          <input
            type="range"
            min={-5}
            max={5}
            step={0.1}
            value={x0}
            onChange={(e) => setX0(parseFloat(e.target.value))}
            className="w-36 accent-amber-400 cursor-pointer"
          />
        </label>

        {mode === 'limit' && (
          <label className="flex items-center gap-2">
            <span className="text-[var(--text-secondary)]">
              Độ tiến sát δ ={' '}
              <strong className="font-mono text-[var(--text-primary)]">{approachDist.toFixed(2)}</strong>
            </span>
            <input
              type="range"
              min={0.02}
              max={1.6}
              step={0.02}
              value={approachDist}
              onChange={(e) => setApproachDist(parseFloat(e.target.value))}
              className="w-36 accent-emerald-400 cursor-pointer"
            />
          </label>
        )}

        {compiled.usesParamM && (
          <label className="flex items-center gap-2">
            <span className="font-mono font-bold text-[var(--accent)]">
              Tham số m = {paramM.toFixed(1)}
            </span>
            <input
              type="range"
              min={-4}
              max={4}
              step={0.2}
              value={paramM}
              onChange={(e) => setParamM(parseFloat(e.target.value))}
              className="w-32 accent-[var(--accent)] cursor-pointer"
            />
          </label>
        )}
      </div>
    </section>
  );
};
