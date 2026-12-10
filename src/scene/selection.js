import { app } from '../state.js';
import { RAD } from '../utils.js';
import { view } from '../state.js';
import { crosses, distSeg, isPt, isSeg, qpt, w2s } from '../geometry.js';
import { schedule } from '../render/draw2d.js';
import { commit } from './history.js';
import { renderProps } from '../ui/props.js';

const cl = o => JSON.parse(JSON.stringify(o));
const cen = l => {
  let x = 0,
    y = 0;
  for (const o of l) {
    if (isPt(o)) {
      x += o.x;
      y += o.y;
    } else {
      x += (o.x1 + o.x2) / 2;
      y += (o.y1 + o.y2) / 2;
    }
  }
  return [x / l.length, y / l.length];
};
export function shiftObj(t, dx, dy) {
  if (isPt(t)) {
    t.x += dx;
    t.y += dy;
  } else {
    t.x1 += dx;
    t.y1 += dy;
    t.x2 += dx;
    t.y2 += dy;
    if (t.kind === 'arrow') {
      t.cx += dx;
      t.cy += dy;
    }
  }
}
export function setSel(l) {
  if (l.length === 1) {
    app.sel = l[0];
    app.ms = [];
  } else {
    app.sel = null;
    app.ms = l;
  }
}
export function toggleSel(o) {
  const l = app.sel ? [app.sel] : app.ms.slice(),
    i = l.indexOf(o);
  if (i >= 0) l.splice(i, 1);
  else l.push(o);
  setSel(l);
}
function segHitsRect(a, b, c, d, x0, y0, x1, y1) {
  const In = (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
  if (In(a, b) || In(c, d)) return true;
  return (
    crosses(a, b, c, d, x0, y0, x1, y0) ||
    crosses(a, b, c, d, x1, y0, x1, y1) ||
    crosses(a, b, c, d, x1, y1, x0, y1) ||
    crosses(a, b, c, d, x0, y1, x0, y0)
  );
}
export function inRect(o, x0, y0, x1, y1) {
  if (isPt(o)) {
    const [a, b] = w2s(o.x, o.y);
    return a >= x0 - 6 && a <= x1 + 6 && b >= y0 - 6 && b <= y1 + 6;
  }
  if (isSeg(o)) {
    const [a, b] = w2s(o.x1, o.y1),
      [c, d] = w2s(o.x2, o.y2);
    return segHitsRect(a, b, c, d, x0, y0, x1, y1);
  }
  for (let t = 0; t <= 1; t += 0.05) {
    const [a, b] = w2s(...qpt(o, t));
    if (a >= x0 && a <= x1 && b >= y0 && b <= y1) return true;
  }
  return false;
}
export function copySel() {
  const l = app.sel ? [app.sel] : app.ms;
  if (!l.length) return;
  app.clip = l.map(cl);
  renderProps();
}
export function pasteClip() {
  if (!app.clip.length) return;
  const c = cen(app.clip),
    dx = app.cur ? app.cur[0] - c[0] : 0.5,
    dy = app.cur ? app.cur[1] - c[1] : 0.5;
  const add = app.clip.map(o => {
    const n = cl(o);
    n.id = app.nid++;
    shiftObj(n, dx, dy);
    return n;
  });
  app.objs.push(...add);
  setSel(add);
  commit();
  renderProps();
  schedule();
}
export function hitObj(wx, wy) {
  const tol = 9 / view.s;
  for (let i = app.objs.length - 1; i >= 0; i--) {
    const o = app.objs[i];
    if (isPt(o) && Math.hypot(o.x - wx, o.y - wy) < Math.max(0.4, tol * 1.6)) return o;
    if (isSeg(o) && distSeg(wx, wy, o.x1, o.y1, o.x2, o.y2) < tol + 0.06) return o;
    if (o.kind === 'arrow')
      for (let t = 0; t <= 1; t += 0.05) {
        const [x, y] = qpt(o, t);
        if (Math.hypot(x - wx, y - wy) < tol + 0.05) return o;
      }
  }
  return null;
}
/* ---------- Clavier ---------- */
export function rotSel(d) {
  if (app.ms.length > 1) {
    const c = cen(app.ms),
      cs = Math.cos(d * RAD),
      sn = Math.sin(d * RAD),
      rp = (x, y) => [c[0] + (x - c[0]) * cs - (y - c[1]) * sn, c[1] + (x - c[0]) * sn + (y - c[1]) * cs];
    for (const o of app.ms) {
      if (isPt(o)) {
        [o.x, o.y] = rp(o.x, o.y);
        o.rot = ((Math.round(o.rot + d) + 540) % 360) - 180;
      } else {
        [o.x1, o.y1] = rp(o.x1, o.y1);
        [o.x2, o.y2] = rp(o.x2, o.y2);
        if (o.kind === 'arrow') [o.cx, o.cy] = rp(o.cx, o.cy);
      }
    }
    commit();
    schedule();
    return;
  }
  if (!app.sel) return;
  if (isPt(app.sel)) app.sel.rot = ((app.sel.rot + d + 540) % 360) - 180;
  else if (isSeg(app.sel)) {
    const cx = (app.sel.x1 + app.sel.x2) / 2,
      cy = (app.sel.y1 + app.sel.y2) / 2,
      c = Math.cos(d * RAD),
      s = Math.sin(d * RAD);
    for (const [a, b] of [
      ['x1', 'y1'],
      ['x2', 'y2'],
    ]) {
      const x = app.sel[a] - cx,
        y = app.sel[b] - cy;
      app.sel[a] = cx + x * c - y * s;
      app.sel[b] = cy + x * s + y * c;
    }
  }
  commit();
  renderProps();
  schedule();
}
export function dup() {
  const l = app.sel ? [app.sel] : app.ms;
  if (!l.length) return;
  const add = l.map(o => {
    const n = cl(o);
    n.id = app.nid++;
    shiftObj(n, 0.5, 0.5);
    return n;
  });
  app.objs.push(...add);
  setSel(add);
  commit();
  renderProps();
  schedule();
}
export function del() {
  const l = app.sel ? [app.sel] : app.ms;
  if (!l.length) return;
  app.objs = app.objs.filter(o => !l.includes(o));
  app.sel = null;
  app.ms = [];
  commit();
  renderProps();
  schedule();
}
