import React, { useMemo, useState } from 'react';
import { Compass } from 'lucide-react';
import type { BoardTheme } from '../geometry/types';
import { getExactTrigDisplay, solveBasicTrigEquation } from '../math/trigAndLimits';
import { MathText } from './MathText';

interface TrigStudioProps {
  theme: BoardTheme;
}

const QUICK_ANGLES = [0, 30, 45, 60, 90, 120, 135, 150, 180, 210, 225, 240, 270, 300, 315, 330];

export const TrigStudio: React.FC<TrigStudioProps> = ({ theme }) => {
  const [angleDeg, setAngleDeg] = useState<number>(60);
  const [eqMode, setEqMode] = useState<'none' | 'sin' | 'cos' | 'tan' | 'cot'>('none');
  const [eqVal, setEqVal] = useState<number>(0.5);
  const [waveFunc, setWaveFunc] = useState<'sin' | 'cos' | 'tan'>('sin');
  const [amp, setAmp] = useState<number>(1);
  const [omega, setOmega] = useState<number>(1);

  const trig = useMemo(() => getExactTrigDisplay(angleDeg), [angleDeg]);
  const eqSol = useMemo(
    () => (eqMode === 'none' ? null : solveBasicTrigEquation(eqMode, eqVal)),
    [eqMode, eqVal]
  );

  const isDark = theme === 'chalkboard';
  const cx = 190;
  const cy = 190;
  const R = 128;

  const rad = (angleDeg * Math.PI) / 180;
  const px = cx + R * Math.cos(rad);
  const py = cy - R * Math.sin(rad);

  // Giao điểm trên trục tan (x = cx + R) và trục cot (y = cy - R)
  const tanY = trig.tanVal !== null && Math.abs(trig.tanVal) < 2.2 ? cy - R * trig.tanVal : null;
  const cotX = trig.cotVal !== null && Math.abs(trig.cotVal) < 2.2 ? cx + R * trig.cotVal : null;

  // Xây đường cong đồ thị sóng y = A*f(ωx)
  const wavePath = useMemo(() => {
    const w = 360;
    const h = 150;
    const midY = h / 2;
    const scaleY = 34;
    const segments: string[] = [];
    let current = '';

    for (let i = 0; i <= 180; i++) {
      const t = (i / 180) * 4 * Math.PI - 2 * Math.PI; // [-2π, 2π]
      let y = 0;
      if (waveFunc === 'sin') y = amp * Math.sin(omega * t);
      else if (waveFunc === 'cos') y = amp * Math.cos(omega * t);
      else y = amp * Math.tan(omega * t);

      if (!Number.isFinite(y) || Math.abs(y) > 3.2) {
        if (current) {
          segments.push(current);
          current = '';
        }
        continue;
      }

      const sx = (i / 180) * w;
      const sy = midY - y * scaleY;
      current += current ? ` L ${sx.toFixed(1)} ${sy.toFixed(1)}` : `M ${sx.toFixed(1)} ${sy.toFixed(1)}`;
    }
    if (current) segments.push(current);
    return segments;
  }, [waveFunc, amp, omega]);

  function handleCirclePointer(e: React.PointerEvent<SVGSVGElement>) {
    if (e.buttons !== 1 && e.type === 'pointermove') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 380 - cx;
    const y = cy - ((e.clientY - rect.top) / rect.height) * 380;
    let deg = Math.round((Math.atan2(y, x) * 180) / Math.PI);
    if (deg < 0) deg += 360;
    // Bắt dính góc đặc biệt trong biên độ ±3°
    for (const special of QUICK_ANGLES) {
      if (Math.abs(deg - special) <= 3) {
        deg = special;
        break;
      }
    }
    setAngleDeg(deg);
  }

  return (
    <section className="trig-studio studio-scroll flex h-full flex-col overflow-y-auto bg-[var(--bg-canvas)] p-4 gap-4">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Đường tròn lượng giác tương tác */}
        <div className="xl:col-span-7 flex flex-col items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4">
          <div className="mb-2 flex w-full items-center justify-between gap-2">
            <h2 className="inline-flex items-center gap-1.5 text-sm font-bold text-[var(--text-primary)]">
              <Compass className="h-4 w-4 text-[var(--accent)]" />
              Đường tròn lượng giác
            </h2>
            <span className="rounded bg-[var(--accent-soft)] px-2.5 py-0.5 font-mono text-xs font-bold text-[var(--accent)]">
              α = {angleDeg}° = {trig.radLabel}
            </span>
          </div>

          <svg
            viewBox="0 0 380 380"
            className="w-full max-w-[390px] select-none cursor-pointer touch-none"
            onPointerDown={handleCirclePointer}
            onPointerMove={handleCirclePointer}
          >
            {/* Lưới & Trục cos (ngang), sin (dọc) */}
            <line
              x1="18"
              y1={cy}
              x2="362"
              y2={cy}
              stroke={isDark ? '#475569' : '#94a3b8'}
              strokeWidth="1.4"
            />
            <line
              x1={cx}
              y1="362"
              x2={cx}
              y2="18"
              stroke={isDark ? '#475569' : '#94a3b8'}
              strokeWidth="1.4"
            />
            <text x="348" y={cy - 8} fill="#38bdf8" fontSize="12" fontWeight="700">
              cos
            </text>
            <text x={cx + 8} y="28" fill="#fb7185" fontSize="12" fontWeight="700">
              sin
            </text>

            {/* Trục tan (x = 1) và trục cot (y = 1) */}
            <line
              x1={cx + R}
              y1="24"
              x2={cx + R}
              y2="356"
              stroke="#34d399"
              strokeWidth="1"
              strokeDasharray="4 4"
              opacity="0.55"
            />
            <text x={cx + R + 5} y="34" fill="#34d399" fontSize="11" fontWeight="700">
              tan
            </text>

            <line
              x1="24"
              y1={cy - R}
              x2="356"
              y2={cy - R}
              stroke="#facc15"
              strokeWidth="1"
              strokeDasharray="4 4"
              opacity="0.55"
            />
            <text x="30" y={cy - R - 6} fill="#facc15" fontSize="11" fontWeight="700">
              cot
            </text>

            {/* Đường tròn đơn vị */}
            <circle
              cx={cx}
              cy={cy}
              r={R}
              fill="none"
              stroke={isDark ? '#e2e8f0' : '#0f172a'}
              strokeWidth="2"
            />

            {/* Đường chiếu của phương trình lượng giác nếu đang bật */}
            {eqSol && eqSol.valid && (
              <>
                {eqMode === 'sin' && (
                  <line
                    x1="28"
                    y1={cy - R * eqVal}
                    x2="352"
                    y2={cy - R * eqVal}
                    stroke="#f43f5e"
                    strokeWidth="1.8"
                    strokeDasharray="6 4"
                  />
                )}
                {eqMode === 'cos' && (
                  <line
                    x1={cx + R * eqVal}
                    y1="28"
                    x2={cx + R * eqVal}
                    y2="352"
                    stroke="#38bdf8"
                    strokeWidth="1.8"
                    strokeDasharray="6 4"
                  />
                )}
                {eqSol.anglesRad.map((a, idx) => {
                  const rx = cx + R * Math.cos(a);
                  const ry = cy - R * Math.sin(a);
                  return (
                    <g key={`root-${idx}`}>
                      <line
                        x1={cx}
                        y1={cy}
                        x2={rx}
                        y2={ry}
                        stroke="#facc15"
                        strokeWidth="1.6"
                        strokeDasharray="3 3"
                      />
                      <circle cx={rx} cy={ry} r="7" fill="#facc15" stroke="#0f172a" strokeWidth="2" />
                    </g>
                  );
                })}
              </>
            )}

            {/* Đường chiếu sin (đỏ) và cos (xanh dương) của góc hiện tại */}
            <line x1={px} y1={py} x2={px} y2={cy} stroke="#fb7185" strokeWidth="2" strokeDasharray="5 4" />
            <line x1={px} y1={py} x2={cx} y2={py} stroke="#38bdf8" strokeWidth="2" strokeDasharray="5 4" />
            <line x1={cx} y1={cy} x2={px} y2={cy} stroke="#38bdf8" strokeWidth="3.5" />
            <line x1={cx} y1={cy} x2={cx} y2={py} stroke="#fb7185" strokeWidth="3.5" />

            {/* Kéo dài cắt trục tan & cot */}
            {tanY !== null && (
              <>
                <line
                  x1={cx}
                  y1={cy}
                  x2={cx + R}
                  y2={tanY}
                  stroke="#34d399"
                  strokeWidth="1.4"
                  opacity="0.8"
                />
                <circle cx={cx + R} cy={tanY} r="4.5" fill="#34d399" />
              </>
            )}
            {cotX !== null && (
              <>
                <line
                  x1={cx}
                  y1={cy}
                  x2={cotX}
                  y2={cy - R}
                  stroke="#facc15"
                  strokeWidth="1.4"
                  opacity="0.8"
                />
                <circle cx={cotX} cy={cy - R} r="4.5" fill="#facc15" />
              </>
            )}

            {/* Bán kính OM & điểm M */}
            <line
              x1={cx}
              y1={cy}
              x2={px}
              y2={py}
              stroke={isDark ? '#ffffff' : '#0f172a'}
              strokeWidth="2.4"
            />
            <circle cx={px} cy={py} r="7" fill="#f43f5e" stroke="#ffffff" strokeWidth="2" />
            <text
              x={px + (px >= cx ? 10 : -22)}
              y={py + (py <= cy ? -8 : 16)}
              fill={isDark ? '#ffffff' : '#0f172a'}
              fontSize="13"
              fontWeight="700"
            >
              M
            </text>
          </svg>

          {/* Thanh trượt góc + nút góc đặc biệt */}
          <div className="w-full space-y-2 mt-1">
            <input
              type="range"
              min={0}
              aria-label="Góc α"
              max={360}
              step={1}
              value={angleDeg}
              onChange={(e) => setAngleDeg(Number(e.target.value))}
              className="w-full accent-[var(--accent)] cursor-pointer"
            />
            <div className="flex flex-wrap gap-1 justify-center">
              {[0, 30, 45, 60, 90, 120, 135, 150, 180, 270].map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setAngleDeg(g)}
                  className={`rounded px-2 py-0.5 font-mono text-xs cursor-pointer ${
                    angleDeg === g
                      ? 'bg-[var(--accent)] text-slate-950 font-bold'
                      : 'border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {g}°
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Cột phải: Giá trị chuẩn + Giải phương trình lượng giác + Đồ thị sóng */}
        <div className="xl:col-span-5 flex flex-col gap-3">
          {/* 4 giá trị sin / cos / tan / cot */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-rose-500/35 bg-[var(--bg-panel)] p-3">
              <div className="text-xs font-semibold text-rose-400">sin(α)</div>
              <div className="mt-1 font-mono text-xl font-bold text-[var(--text-primary)]">
                {trig.sinText}
              </div>
            </div>
            <div className="rounded-xl border border-sky-500/35 bg-[var(--bg-panel)] p-3">
              <div className="text-xs font-semibold text-sky-400">cos(α)</div>
              <div className="mt-1 font-mono text-xl font-bold text-[var(--text-primary)]">
                {trig.cosText}
              </div>
            </div>
            <div className="rounded-xl border border-emerald-500/35 bg-[var(--bg-panel)] p-3">
              <div className="text-xs font-semibold text-emerald-400">tan(α)</div>
              <div className="mt-1 font-mono text-xl font-bold text-[var(--text-primary)]">
                {trig.tanText}
              </div>
            </div>
            <div className="rounded-xl border border-amber-500/35 bg-[var(--bg-panel)] p-3">
              <div className="text-xs font-semibold text-amber-400">cot(α)</div>
              <div className="mt-1 font-mono text-xl font-bold text-[var(--text-primary)]">
                {trig.cotText}
              </div>
            </div>
          </div>

          {/* Minh họa phương trình lượng giác cơ bản */}
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--chalk-yellow)]">
                Nghiệm phương trình
              </h3>
              {eqMode !== 'none' && (
                <button
                  type="button"
                  onClick={() => setEqMode('none')}
                  className="text-[11px] text-[var(--text-muted)] hover:text-rose-400 cursor-pointer"
                >
                  Tắt
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(['sin', 'cos', 'tan', 'cot'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    setEqMode(k);
                    if (Math.abs(eqVal) > 1.2) setEqVal(0.5);
                  }}
                  className={`rounded-md px-2.5 py-1 font-mono text-xs font-semibold cursor-pointer ${
                    eqMode === k
                      ? 'bg-amber-400 text-slate-950'
                      : 'border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                  }`}
                >
                  {k}(x) = m
                </button>
              ))}
            </div>

            {eqMode !== 'none' && eqSol && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[var(--text-secondary)]">m = {Number(eqVal.toFixed(4))}</span>
                  <div className="flex gap-1">
                    {[
                      { l: '-1', v: -1 },
                      { l: '-1/2', v: -0.5 },
                      { l: '0', v: 0 },
                      { l: '1/2', v: 0.5 },
                      { l: '√2/2', v: Math.SQRT1_2 },
                      { l: '√3/2', v: Math.sqrt(3) / 2 },
                      { l: '1', v: 1 },
                    ].map((preset) => (
                      <button
                        key={preset.l}
                        type="button"
                        onClick={() => setEqVal(preset.v)}
                        className="rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-1.5 py-0.5 font-mono text-[11px] hover:border-[var(--accent)] cursor-pointer"
                      >
                        {preset.l}
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  type="range"
                  aria-label="Giá trị m"
                  min={eqMode === 'sin' || eqMode === 'cos' ? -1.2 : -2}
                  max={eqMode === 'sin' || eqMode === 'cos' ? 1.2 : 2}
                  step={0.05}
                  value={eqVal}
                  onChange={(e) => setEqVal(parseFloat(e.target.value))}
                  className="w-full accent-amber-400 cursor-pointer"
                />
                <div className="rounded-lg bg-[var(--bg-elevated)] px-3 py-2 text-sm">
                  <MathText text={'$' + eqSol.formulaLatex + '$' + (eqSol.valid ? ' (k ∈ ℤ)' : '')} />
                </div>
              </div>
            )}
          </div>

          {/* Đồ thị sóng y = A*f(ωx) */}
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold tracking-wide text-[var(--accent)]">
                Đồ thị <span className="font-mono normal-case">y = A · {waveFunc}(ωx)</span>
              </h3>
              <div className="flex gap-1">
                {(['sin', 'cos', 'tan'] as const).map((fn) => (
                  <button
                    key={fn}
                    type="button"
                    onClick={() => setWaveFunc(fn)}
                    className={`rounded px-2 py-0.5 font-mono text-xs cursor-pointer ${
                      waveFunc === fn
                        ? 'bg-[var(--accent)] text-slate-950 font-bold'
                        : 'border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {fn}
                  </button>
                ))}
              </div>
            </div>

            <svg
              viewBox="0 0 360 150"
              className="w-full rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
            >
              <line
                x1="0"
                y1="75"
                x2="360"
                y2="75"
                stroke={isDark ? '#475569' : '#94a3b8'}
                strokeWidth="1"
              />
              <line
                x1="180"
                y1="0"
                x2="180"
                y2="150"
                stroke={isDark ? '#475569' : '#94a3b8'}
                strokeWidth="1"
              />
              {wavePath.map((d, i) => (
                <path key={i} d={d} fill="none" stroke="var(--accent)" strokeWidth="2.2" />
              ))}
            </svg>

            <div className="grid grid-cols-2 gap-3 text-xs text-[var(--text-secondary)]">
              <label className="flex flex-col gap-1">
                <span>Hệ số A = {amp.toFixed(1)}</span>
                <input
                  type="range"
                  min={0.5}
                  max={2}
                  step={0.1}
                  value={amp}
                  onChange={(e) => setAmp(parseFloat(e.target.value))}
                  className="accent-[var(--accent)] cursor-pointer"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span>Hệ số ω = {omega.toFixed(1)}</span>
                <input
                  type="range"
                  min={0.5}
                  max={3}
                  step={0.5}
                  value={omega}
                  onChange={(e) => setOmega(parseFloat(e.target.value))}
                  className="accent-[var(--accent)] cursor-pointer"
                />
              </label>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
