import { app } from './state.js';
import { view } from './state.js';

/* ---------- Géométrie ---------- */
export const w2s = (x, y) => [(x - view.x) * view.s + app.W / 2, (y - view.y) * view.s + app.H / 2];
export const s2w = (x, y) => [(x - app.W / 2) / view.s + view.x, (y - app.H / 2) / view.s + view.y];
export const angDiff = (a, b) => {
  let d = a - b;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
};
export function crossT(ax, ay, bx, by, cx, cy, dx, dy) {
  const rx = bx - ax,
    ry = by - ay,
    sx = dx - cx,
    sy = dy - cy,
    den = rx * sy - ry * sx;
  if (Math.abs(den) < 1e-9) return 0;
  const qx = cx - ax,
    qy = cy - ay,
    t = (qx * sy - qy * sx) / den,
    u = (qx * ry - qy * rx) / den;
  return t > 0 && t < 1 && u >= 0 && u <= 1 ? t : 0;
}
export const crosses = (ax, ay, bx, by, cx, cy, dx, dy) => crossT(ax, ay, bx, by, cx, cy, dx, dy) > 0;
/* le rayon (source → point) passe-t-il à la hauteur du panneau ? */
export function blocksRay(f, sx, sy, sz, px, py, pz) {
  const u = crossT(sx, sy, px, py, f.x1, f.y1, f.x2, f.y2);
  if (!(u > 0)) return false;
  return Math.abs(sz + (pz - sz) * u - (f.z === undefined ? sz : f.z)) <= (f.h === undefined ? 99 : f.h) / 2;
}
export function distSeg(px, py, ax, ay, bx, by) {
  const dx = bx - ax,
    dy = by - ay,
    l = dx * dx + dy * dy || 1;
  let t = ((px - ax) * dx + (py - ay) * dy) / l;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}
export const isSeg = o => o.kind === 'flag' || o.kind === 'refl';
export const isPt = o => o.kind === 'light' || o.kind === 'camera' || o.kind === 'actor';
export function normal(r) {
  const dx = r.x2 - r.x1,
    dy = r.y2 - r.y1,
    l = Math.hypot(dx, dy) || 1,
    f = r.flip ? -1 : 1;
  return [(-dy / l) * f, (dx / l) * f, l];
}
export const qpt = (o, t) => [
  (1 - t) ** 2 * o.x1 + 2 * (1 - t) * t * o.cx + t * t * o.x2,
  (1 - t) ** 2 * o.y1 + 2 * (1 - t) * t * o.cy + t * t * o.y2,
];
