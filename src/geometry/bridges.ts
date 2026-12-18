// Only for drawing the overpass. Never turn a screen crossing into a vertex.
type Projected = { x: number; y: number; depth: number };
export function bridgeAt([a, b]: Projected[], [c, d]: Projected[]) {
  const x = b.x - a.x,
    y = b.y - a.y,
    u = d.x - c.x,
    v = d.y - c.y;
  const determinant = x * v - y * u;
  if (Math.abs(determinant) < 1e-8) return;
  const t = ((c.x - a.x) * v - (c.y - a.y) * u) / determinant;
  const s = ((c.x - a.x) * y - (c.y - a.y) * x) / determinant;
  if (t <= 0 || t >= 1 || s <= 0 || s >= 1) return;
  const gap = a.depth + t * (b.depth - a.depth) - c.depth - s * (d.depth - c.depth);
  if (Math.abs(gap) < 1e-7) return;
  const room = Math.min(Math.min(t, 1 - t) * Math.hypot(x, y), Math.min(s, 1 - s) * Math.hypot(u, v));
  if (room < 6) return;
  const first = gap > 0;
  const scale = Math.min(7, room - 2) / (first ? Math.hypot(x, y) : Math.hypot(u, v));
  const dx = (first ? x : u) * scale,
    dy = (first ? y : v) * scale;
  const px = a.x + t * x,
    py = a.y + t * y;
  return { first, from: { x: px - dx, y: py - dy }, to: { x: px + dx, y: py + dy } };
}
