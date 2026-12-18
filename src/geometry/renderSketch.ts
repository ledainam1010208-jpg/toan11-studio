import type { Pt2D as Point } from '../math/sketchRecognizer';
import { STEP, dist, roundGrid, type Part, type Vertex } from './sketch';

export type RenderOptions = {
  parts: Part[];
  points: Vertex[];
  dark: boolean;
  grid: boolean;
  axes: boolean;
  labels: boolean;
  selected?: string;
  first?: Point;
  stroke: Point[];
  dashed: boolean;
  color: string;
  target?: Point;
};
export function renderSketch(canvas: HTMLCanvasElement, options: RenderOptions) {
  const { parts, points, dark, grid, axes, labels, selected, first, stroke, target } = options;
  const ctx = canvas.getContext('2d')!;
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  if (!w || !h) return;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const ink = dark ? '#f2f0ff' : '#272244',
    bg = dark ? '#181a2b' : '#fff',
    accent = dark ? '#c3afff' : '#6144da';
  const mint = dark ? '#4fd8bc' : '#007d69';
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  function path(pts: Point[]) {
    if (!pts.length) return;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();
  }
  function circle(p: Point, r: number) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, 2 * Math.PI);
  }
  function label(text: string, x: number, y: number) {
    ctx.lineWidth = 4;
    ctx.strokeStyle = bg;
    ctx.strokeText(text, x, y);
    ctx.fillText(text, x, y);
  }
  if (grid) {
    ctx.lineWidth = 1;
    ctx.strokeStyle = dark ? '#303349' : '#e8e9f3';
    ctx.beginPath();
    for (let x = 0.5; x < w; x += STEP) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    for (let y = 0.5; y < h; y += STEP) {
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();
  }
  if (axes) {
    const cx = roundGrid(w / 2),
      cy = roundGrid(h / 2);
    ctx.strokeStyle = dark ? '#9192ae' : '#8c91a8';
    ctx.lineWidth = 1.4;
    path([
      { x: 8, y: cy },
      { x: w - 10, y: cy },
    ]);
    path([
      { x: cx, y: 8 },
      { x: cx, y: h - 10 },
    ]);
    path([
      { x: w - 17, y: cy - 4 },
      { x: w - 10, y: cy },
      { x: w - 17, y: cy + 4 },
    ]);
    path([
      { x: cx - 4, y: 15 },
      { x: cx, y: 8 },
      { x: cx + 4, y: 15 },
    ]);
    ctx.font = 'italic 16px Georgia';
    ctx.fillStyle = ink;
    label('x', w - 22, cy - 9);
    label('y', cx + 10, 19);
    label('0', cx - 14, cy + 17);
  }
  const corners = new Set<string>();
  for (const part of parts) {
    const { shape, ends } = part;
    const color = part.color === '#f1f5f9' || part.color === '#0f172a' ? ink : part.color;
    function draw() {
      if (ends) path(ends);
      else if (shape.kind === 'circle') {
        circle({ x: shape.cx, y: shape.cy }, shape.r);
        ctx.stroke();
      } else if (shape.kind === 'freehand') path(shape.points);
      else if (shape.kind === 'point') {
        circle(shape.p, 5);
        ctx.stroke();
      }
    }
    if (part.key === selected) {
      ctx.save();
      ctx.lineWidth = 13;
      ctx.strokeStyle = accent;
      ctx.globalAlpha = 0.24;
      draw();
      ctx.restore();
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = part.key === selected ? 3.4 : 2.6;
    ctx.setLineDash(part.dashed ? [9, 6] : []);
    draw();
    ctx.setLineDash([]);
    if (shape.kind === 'polygon' && !corners.has(shape.id) && shape.rightAngleIndex !== undefined) {
      corners.add(shape.id);
      const i = shape.rightAngleIndex,
        n = shape.points.length,
        j = (i + n - 1) % n;
      if (shape.sides?.[i]?.hidden || shape.sides?.[j]?.hidden) continue;
      const c = shape.points[i],
        a = shape.points[j],
        b = shape.points[(i + 1) % n];
      const u = dist(c, a),
        v = dist(c, b);
      if (!u || !v || Math.abs((a.x - c.x) * (b.x - c.x) + (a.y - c.y) * (b.y - c.y)) > 1e-5) continue;
      const len = Math.min(u / 3, v / 3, 14);
      const x = ((a.x - c.x) * len) / u,
        y = ((a.y - c.y) * len) / u,
        r = ((b.x - c.x) * len) / v,
        t = ((b.y - c.y) * len) / v;
      ctx.lineWidth = 1.6;
      path([
        { x: c.x + x, y: c.y + y },
        { x: c.x + x + r, y: c.y + y + t },
        { x: c.x + r, y: c.y + t },
      ]);
    }
  }
  ctx.textAlign = 'center';
  ctx.font = 'italic bold 17px Georgia';
  const placed: Point[] = [];
  for (const p of points) {
    const marked = first && dist(first, p) < 0.001;
    const color = marked ? '#e44d61' : p.type === 'cross' ? mint : p.type === 'mark' ? '#de7511' : accent;
    circle(p, marked ? 6 : 4.5);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = bg;
    ctx.stroke();
    if (!labels) continue;
    const offsets = [
      [12, -12],
      [-12, -12],
      [12, 15],
      [-12, 15],
      [0, -18],
      [0, 20],
    ];
    const places = offsets.map(([x, y]) => ({ x: p.x + x, y: p.y + y }));
    const spot =
      places.find(
        (v) =>
          v.x > 8 &&
          v.y > 9 &&
          v.x < w - 8 &&
          v.y < h - 10 &&
          placed.every((k) => dist(v, k) > 18) &&
          points.every((k) => dist(v, k) > 12)
      ) ?? places[0];
    placed.push(spot);
    ctx.fillStyle = p.type === 'vertex' ? ink : color;
    label(p.name, spot.x, spot.y + 5);
  }
  if (first) {
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#e74a64';
    circle(first, 9);
    ctx.stroke();
  }
  if (stroke.length) {
    ctx.strokeStyle = options.color;
    ctx.lineWidth = 2.2;
    ctx.globalAlpha = 0.7;
    ctx.setLineDash(options.dashed ? [8, 6] : []);
    path(stroke);
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }
  if (target) {
    circle(target, 6);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}
