import React, { useEffect, useRef } from 'react';

export type OverlayTool = 'none' | 'laser' | 'pen';

interface AnnotationOverlayProps {
  tool: OverlayTool;
  penColor: string;
  clearSignal: number;
}

interface TrailPoint {
  x: number;
  y: number;
  t: number;
}

interface Stroke {
  color: string;
  points: { x: number; y: number }[];
}

export const AnnotationOverlay: React.FC<AnnotationOverlayProps> = ({ tool, penColor, clearSignal }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const strokesRef = useRef<Stroke[]>([]);
  const activeStrokeRef = useRef<Stroke | null>(null);
  const laserTrailRef = useRef<TrailPoint[]>([]);
  const rafRef = useRef<number>(0);

  // Xóa nét mực khi bấm Clear
  useEffect(() => {
    if (clearSignal > 0) {
      strokesRef.current = [];
      activeStrokeRef.current = null;
    }
  }, [clearSignal]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    function resize() {
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(canvas!.clientWidth * dpr);
      canvas.height = Math.floor(canvas!.clientHeight * dpr);
      ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    resize();
    const observer = new ResizeObserver(() => {
      resize();
      ensureLoop();
    });
    observer.observe(canvas);

    function draw() {
      if (!ctx) return;
      ctx.clearRect(0, 0, canvas!.clientWidth, canvas!.clientHeight);

      // 1. Vẽ các nét bút ghi chú đang lưu
      for (const stroke of strokesRef.current) {
        if (stroke.points.length < 2) continue;
        ctx.save();
        ctx.strokeStyle = stroke.color;
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
        for (let i = 1; i < stroke.points.length; i++) {
          ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
        }
        ctx.stroke();
        ctx.restore();
      }

      // 2. Vẽ vệt Laser đỏ mờ dần sau 750ms
      const now = performance.now();
      const trail = laserTrailRef.current.filter((p) => now - p.t < 750);
      laserTrailRef.current = trail;

      if (trail.length > 1) {
        for (let i = 1; i < trail.length; i++) {
          const p0 = trail[i - 1];
          const p1 = trail[i];
          const age = (now - p1.t) / 750;
          const alpha = Math.max(0, 1 - age);
          ctx.save();
          ctx.strokeStyle = `rgba(244, 63, 94, ${(alpha * 0.92).toFixed(3)})`;
          ctx.shadowColor = 'rgba(244, 63, 94, 0.95)';
          ctx.shadowBlur = 12;
          ctx.lineWidth = 4.5 * alpha + 1.5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
          ctx.restore();
        }
      }

      if (trail.length > 0) {
        const tip = trail[trail.length - 1];
        const tipAlpha = Math.max(0, 1 - (now - tip.t) / 750);
        ctx.save();
        ctx.fillStyle = `rgba(255, 255, 255, ${tipAlpha.toFixed(3)})`;
        ctx.shadowColor = '#f43f5e';
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.arc(tip.x, tip.y, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (trail.length > 0 || activeStrokeRef.current) {
        rafRef.current = requestAnimationFrame(draw);
      } else {
        rafRef.current = 0;
      }
    }

    function ensureLoop() {
      if (!rafRef.current) {
        rafRef.current = requestAnimationFrame(draw);
      }
    }

    // Vẽ 1 khung ban đầu (để giữ các nét bút cũ khi đổi tool)
    draw();

    const onPointerDown = (e: PointerEvent) => {
      canvas.setPointerCapture(e.pointerId);
      if (tool === 'pen') {
        const stroke: Stroke = { color: penColor, points: [{ x: e.offsetX, y: e.offsetY }] };
        strokesRef.current.push(stroke);
        activeStrokeRef.current = stroke;
        ensureLoop();
      } else if (tool === 'laser') {
        laserTrailRef.current.push({ x: e.offsetX, y: e.offsetY, t: performance.now() });
        ensureLoop();
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (tool === 'pen' && activeStrokeRef.current) {
        activeStrokeRef.current.points.push({ x: e.offsetX, y: e.offsetY });
        ensureLoop();
      } else if (tool === 'laser') {
        laserTrailRef.current.push({ x: e.offsetX, y: e.offsetY, t: performance.now() });
        ensureLoop();
      }
    };

    const onPointerUp = () => {
      activeStrokeRef.current = null;
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);

    return () => {
      observer.disconnect();
      activeStrokeRef.current = null;
      rafRef.current = 0;
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [tool, penColor, clearSignal]);

  const active = tool !== 'none';

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full"
      style={{
        pointerEvents: active ? 'auto' : 'none',
        cursor: tool === 'pen' ? 'crosshair' : tool === 'laser' ? 'none' : 'default',
      }}
      aria-hidden="true"
    />
  );
};
