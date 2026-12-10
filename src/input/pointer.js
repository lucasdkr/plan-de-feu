import { app } from '../state.js';
import { $, RAD, f2 } from '../utils.js';
import { opt, view } from '../state.js';
import { cv } from '../canvas.js';
import { isPt, s2w, w2s } from '../geometry.js';
import { contrib, dirT } from '../lighting/engine.js';
import { handles, schedule } from '../render/draw2d.js';
import { create, mkArrow, tplById } from '../scene/create.js';
import { renderLib } from '../ui/library.js';
import { setTool, snapP } from '../ui/tools.js';
import { hitObj, inRect, setSel, shiftObj, toggleSel } from '../scene/selection.js';
import { commit } from '../scene/history.js';
import { renderProps, syncRot } from '../ui/props.js';

/* ---------- Souris / tactile ---------- */
let drag = null;
cv.addEventListener('pointerdown', e => {
  cv.setPointerCapture(e.pointerId);
  const r = cv.getBoundingClientRect(),
    sx = e.clientX - r.left,
    sy = e.clientY - r.top,
    [wx, wy] = s2w(sx, sy);
  if (e.button === 1 || e.button === 2 || app.space || app.tool === 'pan') {
    drag = { k: 'pan', lx: sx, ly: sy };
    schedule();
    return;
  }
  if (app.tool.startsWith('arrow')) {
    const [x, y] = snapP([wx, wy]);
    app.ms = [];
    app.sel = mkArrow(app.tool === 'arrow-cam' ? 'cam' : 'actor', x, y);
    drag = { k: 'new', o: app.sel };
    renderProps();
    return;
  }
  if (app.pending) {
    const [x, y] = snapP([wx, wy]);
    app.ms = [];
    app.sel = create(tplById(app.pending), x, y);
    if (!e.shiftKey) {
      app.pending = null;
      setTool('select');
      renderLib();
    }
    commit();
    renderProps();
    schedule();
    return;
  }
  if (app.sel)
    for (const h of handles(app.sel)) {
      const [hx, hy] = w2s(h.x, h.y);
      if (Math.hypot(hx - sx, hy - sy) < 12) {
        drag = { k: h.k, o: app.sel };
        app.dragging = true;
        return;
      }
    }
  const o = hitObj(wx, wy);
  if (o && e.shiftKey) {
    toggleSel(o);
    renderProps();
    schedule();
    return;
  }
  if (o) {
    if (app.ms.length > 1 && app.ms.includes(o)) drag = { k: 'move', o, group: true, lx: wx, ly: wy, mv: 0 };
    else {
      app.ms = [];
      app.sel = o;
      drag = { k: 'move', o, lx: wx, ly: wy, mv: 0 };
    }
    app.dragging = true;
    renderProps();
    schedule();
    return;
  }
  const base = e.shiftKey ? (app.sel ? [app.sel] : app.ms.slice()) : [];
  app.sel = null;
  app.ms = base.slice();
  app.box = { sx, sy, cx: sx, cy: sy };
  drag = { k: 'box', base };
  renderProps();
  schedule();
});
cv.addEventListener('pointermove', e => {
  const r = cv.getBoundingClientRect(),
    sx = e.clientX - r.left,
    sy = e.clientY - r.top,
    [wx, wy] = s2w(sx, sy);
  status(wx, wy);
  app.cur = [wx, wy];
  if (!drag) return;
  const o = drag.o,
    [px, py] = snapP([wx, wy]);
  if (drag.k === 'pan') {
    view.x -= (sx - drag.lx) / view.s;
    view.y -= (sy - drag.ly) / view.s;
    drag.lx = sx;
    drag.ly = sy;
  } else if (drag.k === 'box') {
    app.box.cx = sx;
    app.box.cy = sy;
    const x0 = Math.min(app.box.sx, sx),
      x1 = Math.max(app.box.sx, sx),
      y0 = Math.min(app.box.sy, sy),
      y1 = Math.max(app.box.sy, sy);
    app.ms = [...new Set([...drag.base, ...app.objs.filter(t => inRect(t, x0, y0, x1, y1))])];
  } else if (drag.k === 'move') {
    let dx = wx - drag.lx,
      dy = wy - drag.ly;
    if (opt.snap) {
      const bx = isPt(o) ? o.x : o.x1,
        by = isPt(o) ? o.y : o.y1,
        [tx, ty] = snapP([bx + dx + (drag.rx || 0), by + dy + (drag.ry || 0)]);
      drag.rx = bx + dx + (drag.rx || 0) - tx;
      drag.ry = by + dy + (drag.ry || 0) - ty;
      dx = tx - bx;
      dy = ty - by;
    }
    for (const t of drag.group ? app.ms : [o]) shiftObj(t, dx, dy);
    drag.lx = wx;
    drag.ly = wy;
    drag.mv = 1;
  } else if (drag.k === 'rot') {
    let a = Math.atan2(wy - o.y, wx - o.x) / RAD;
    if (e.shiftKey || opt.snap) a = Math.round(a / 15) * 15;
    o.rot = Math.round(a);
    syncRot();
  } else if (drag.k === 'p1') {
    o.x1 = px;
    o.y1 = py;
  } else if (drag.k === 'p2' || drag.k === 'new') {
    o.x2 = px;
    o.y2 = py;
    if (drag.k === 'new') {
      o.cx = (o.x1 + px) / 2;
      o.cy = (o.y1 + py) / 2;
    }
  } else if (drag.k === 'c') {
    o.cx = px;
    o.cy = py;
  }
  app.dragging = true;
  schedule();
});
cv.addEventListener('pointerup', () => {
  if (drag) {
    if (drag.k === 'new') {
      const o = drag.o;
      if (Math.hypot(o.x2 - o.x1, o.y2 - o.y1) < 0.2) {
        app.objs = app.objs.filter(x => x !== o);
        app.sel = null;
      }
      setTool('select');
      renderProps();
    }
    if (drag.k === 'box') {
      setSel(app.ms);
      app.box = null;
      renderProps();
    } else if (drag.k !== 'pan') commit();
    if (drag.k === 'rot' || drag.k === 'move') renderProps();
  }
  drag = null;
  app.dragging = false;
  schedule();
});
cv.addEventListener('pointercancel', () => {
  if (drag && drag.k === 'box') {
    setSel(app.ms);
    renderProps();
  }
  app.box = null;
  drag = null;
  app.dragging = false;
  schedule();
});
cv.addEventListener('pointerleave', () => {
  app.cur = null;
});
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('mousedown', e => {
  if (e.button === 1) e.preventDefault();
});
cv.addEventListener(
  'wheel',
  e => {
    e.preventDefault();
    const r = cv.getBoundingClientRect(),
      sx = e.clientX - r.left,
      sy = e.clientY - r.top,
      [wx, wy] = s2w(sx, sy);
    view.s = Math.max(12, Math.min(260, view.s * Math.exp(-e.deltaY * 0.0015)));
    const [nx, ny] = s2w(sx, sy);
    view.x += wx - nx;
    view.y += wy - ny;
    schedule();
  },
  { passive: false },
);
function status(wx, wy) {
  let I = 0;
  for (const s of app.lastSrc) I += contrib(s, wx, wy, app.lastOcc);
  if (app.lastEnv) {
    const e = app.lastEnv,
      t = e.sun > 0.0005 ? dirT(wx, wy, app.lastOcc, e) : 0,
      q = e.sun * t,
      L = (a, c) => 0.3 * (a[0] + q * c[0]) + 0.59 * (a[1] + q * c[1]) + 0.11 * (a[2] + q * c[2]);
    I += L(e.amb, e.rgb);
  }
  $('#status').textContent =
    `x ${f2(wx)} m · y ${f2(wy)} m · niveau ${f2(I)}` +
    (I > 0.001 ? ` (${(Math.log2(I) >= 0 ? '+' : '') + f2(Math.log2(I))} IL)` : ' · noir');
}
