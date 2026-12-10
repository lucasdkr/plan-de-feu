import { app } from '../state.js';
import { $, RAD, f2 } from '../utils.js';
import { HEADS, canGrid } from '../data/fixtures.js';
import { ef, hardRef } from '../lighting/fixture.js';
import { RCOL } from '../data/modifiers.js';
import { crop, fov, sensOf } from '../data/cameras.js';
import { opt, view } from '../state.js';
import { LM, ctx, cv, cv3 } from '../canvas.js';
import { css, lrgb } from '../lighting/color.js';
import { isPt, isSeg, normal, qpt, s2w, w2s } from '../geometry.js';
import { getSet, lightmap, sources } from '../lighting/engine.js';
import { draw3d } from '../view3d/view3d.js';

/* ---------- Dessin ---------- */
function drawGrid() {
  const s = view.s,
    [x0, y0] = s2w(0, 0),
    [x1, y1] = s2w(app.W, app.H);
  const sub = s > 70 ? 0.5 : 1;
  ctx.lineWidth = 1;
  for (let x = Math.floor(x0 / sub) * sub; x <= x1; x += sub) {
    const p = w2s(x, 0)[0] | 0;
    ctx.strokeStyle = Math.abs(x % 1) < 1e-6 ? '#262a33' : '#1c1f26';
    ctx.beginPath();
    ctx.moveTo(p + 0.5, 0);
    ctx.lineTo(p + 0.5, app.H);
    ctx.stroke();
  }
  for (let y = Math.floor(y0 / sub) * sub; y <= y1; y += sub) {
    const p = w2s(0, y)[1] | 0;
    ctx.strokeStyle = Math.abs(y % 1) < 1e-6 ? '#262a33' : '#1c1f26';
    ctx.beginPath();
    ctx.moveTo(0, p + 0.5);
    ctx.lineTo(app.W, p + 0.5);
    ctx.stroke();
  }
  ctx.fillStyle = '#9aa3b2';
  ctx.fillRect(14, app.H - 48, s, 3);
  ctx.font = '12px Barlow';
  ctx.fillText('1 m', 14 + s + 6, app.H - 43);
}
function label(t, x, y, col, force) {
  if (!(opt.labels || force) || !t) return;
  ctx.font = '500 12.5px Barlow';
  const w = ctx.measureText(t).width;
  ctx.fillStyle = '#0d0f13cc';
  ctx.beginPath();
  ctx.roundRect(x - w / 2 - 5, y - 9, w + 10, 18, 5);
  ctx.fill();
  ctx.fillStyle = col || '#e9ecf1';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(t, x, y);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}
function icon(o, tint) {
  const k = o.icon;
  ctx.fillStyle = '#2a2e37';
  ctx.strokeStyle = tint;
  ctx.lineWidth = 2 / view.s;
  const R = (x, y, w, h, f) => {
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.fillStyle = f || '#2a2e37';
    ctx.fill();
    ctx.stroke();
  };
  if (k === 'fresnel') {
    R(-0.28, -0.18, 0.36, 0.36);
    R(0.08, -0.16, 0.07, 0.32, tint);
    ctx.beginPath();
    ctx.moveTo(0.15, -0.17);
    ctx.lineTo(0.3, -0.27);
    ctx.moveTo(0.15, 0.17);
    ctx.lineTo(0.3, 0.27);
    ctx.stroke();
  } else if (k === 'profile') {
    R(-0.4, -0.12, 0.5, 0.24);
    R(0.1, -0.09, 0.18, 0.18);
    R(0.28, -0.07, 0.04, 0.14, tint);
  } else if (k === 'panel') {
    R(-0.08, -0.32, 0.12, 0.64);
    R(0.04, -0.3, 0.04, 0.6, tint);
  } else if (k === 'tube') {
    const L = (o.len || 1.2) / 2;
    R(-0.05, -L, 0.1, L * 2, tint);
  } else if (k === 'softbox') {
    ctx.beginPath();
    ctx.moveTo(-0.15, -0.1);
    ctx.lineTo(0.3, -0.38);
    ctx.lineTo(0.3, 0.38);
    ctx.lineTo(-0.15, 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    R(0.28, -0.38, 0.05, 0.76, tint);
  } else if (k === 'lantern') {
    ctx.beginPath();
    ctx.arc(0, 0, 0.32, 0, 7);
    ctx.fillStyle = tint;
    ctx.globalAlpha = 0.85;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#2a2e37';
    ctx.stroke();
  } else if (k === 'bulb') {
    ctx.beginPath();
    ctx.arc(0, 0, 0.24, 0, 7);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 0.12, 0, 7);
    ctx.fillStyle = tint;
    ctx.fill();
  } else if (k === 'sun') {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      ctx.moveTo(Math.cos(a) * 0.38, Math.sin(a) * 0.38);
      ctx.lineTo(Math.cos(a) * 0.52, Math.sin(a) * 0.52);
    }
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 0.3, 0, 7);
    ctx.fillStyle = tint;
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(0, 0, 0.16, 0, 7);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0.1, -0.12);
    ctx.lineTo(0.36, -0.3);
    ctx.lineTo(0.36, 0.3);
    ctx.lineTo(0.1, 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    R(0.33, -0.3, 0.04, 0.6, tint);
  }
}
function drawObj(o) {
  const s = view.s;
  if (isSeg(o)) {
    const [a, b] = w2s(o.x1, o.y1),
      [c, d] = w2s(o.x2, o.y2);
    ctx.lineCap = 'round';
    const line = (w, col, dash) => {
      ctx.setLineDash(dash || []);
      ctx.lineWidth = w;
      ctx.strokeStyle = col;
      ctx.beginPath();
      ctx.moveTo(a, b);
      ctx.lineTo(c, d);
      ctx.stroke();
      ctx.setLineDash([]);
    };
    if (o.kind === 'flag') {
      if (o.sub === 'wall') line(10, '#5b616c');
      else if (o.sub === 'diff') {
        line(7, '#0d0f13');
        line(4, '#f2f4f7', [6, 4]);
      } else if (o.sub === 'net') {
        line(7, '#0d0f13');
        line(3, '#8e96a3', [2, 4]);
      } else {
        line(8, '#d7dbe2');
        line(5, '#000');
      }
    } else {
      line(9, '#0d0f13');
      line(6, RCOL[o.sub], o.sub === 'silver' ? [8, 3] : null);
      const [nx, ny] = normal(o);
      ctx.strokeStyle = RCOL[o.sub] === '#000' ? '#d7dbe2' : RCOL[o.sub];
      ctx.lineWidth = 1.5;
      for (const t of [0.2, 0.5, 0.8]) {
        const x = a + (c - a) * t,
          y = b + (d - b) * t;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + nx * 9, y + ny * 9);
        ctx.stroke();
      }
    }
    ctx.lineCap = 'butt';
    const [mx, my] = w2s((o.x1 + o.x2) / 2, (o.y1 + o.y2) / 2);
    label(o.name, mx, my + 16, '#9aa3b2');
    return;
  }
  if (o.kind === 'arrow') {
    const col = o.color;
    ctx.strokeStyle = col;
    ctx.fillStyle = col;
    ctx.lineWidth = 3;
    ctx.setLineDash(o.dashed ? [9, 6] : []);
    const p1 = w2s(o.x1, o.y1),
      pc = w2s(o.cx, o.cy),
      p2 = w2s(o.x2, o.y2);
    ctx.beginPath();
    ctx.moveTo(...p1);
    ctx.quadraticCurveTo(...pc, ...p2);
    ctx.stroke();
    ctx.setLineDash([]);
    const a = Math.atan2(p2[1] - pc[1], p2[0] - pc[0]);
    ctx.beginPath();
    ctx.moveTo(...p2);
    ctx.lineTo(p2[0] - 14 * Math.cos(a - 0.4), p2[1] - 14 * Math.sin(a - 0.4));
    ctx.lineTo(p2[0] - 14 * Math.cos(a + 0.4), p2[1] - 14 * Math.sin(a + 0.4));
    ctx.closePath();
    ctx.fill();
    const m = w2s(...qpt(o, 0.5));
    label(o.name, m[0], m[1] - 14, col);
    return;
  }
  const [x, y] = w2s(o.x, o.y);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(o.rot * RAD);
  ctx.scale(s, s);
  if (o.kind === 'light') {
    const tint = o.on === false ? '#555' : css(lrgb(o));
    if (opt.beams && o.on !== false && ef(o).beam < 360) {
      const E0 = ef(o),
        L = Math.min(E0.range * 0.45, 8),
        h = (E0.beam / 2) * RAD * (1 - E0.cr),
        h2 = (E0.beam / 2) * RAD * (1 - E0.cl);
      ctx.strokeStyle = tint;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 1 / s;
      ctx.setLineDash([5 / s, 5 / s]);
      ctx.beginPath();
      ctx.moveTo(Math.cos(h) * 0.3, Math.sin(h) * 0.3);
      ctx.lineTo(Math.cos(h) * L, Math.sin(h) * L);
      ctx.moveTo(Math.cos(-h2) * 0.3, Math.sin(-h2) * 0.3);
      ctx.lineTo(Math.cos(-h2) * L, Math.sin(-h2) * L);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }
    icon(o, tint);
    if (o.grid && canGrid(o)) {
      ctx.strokeStyle = '#e9ecf1';
      ctx.lineWidth = 1.4 / s;
      ctx.beginPath();
      ctx.moveTo(0.42, -0.34);
      ctx.lineTo(0.42, 0.34);
      for (let i = -3; i <= 3; i++) {
        ctx.moveTo(0.36, i * 0.1);
        ctx.lineTo(0.48, i * 0.1);
      }
      ctx.stroke();
    }
  } else if (o.kind === 'camera') {
    const h = (fov(o) / 2) * RAD;
    ctx.strokeStyle = '#ff4d5e';
    ctx.lineWidth = 1.2 / s;
    ctx.setLineDash([6 / s, 4 / s]);
    ctx.beginPath();
    ctx.moveTo(0.3, 0);
    ctx.lineTo(0.3 + Math.cos(h) * 6, Math.sin(h) * 6);
    ctx.moveTo(0.3, 0);
    ctx.lineTo(0.3 + Math.cos(h) * 6, -Math.sin(h) * 6);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ff4d5e';
    ctx.globalAlpha = 0.07;
    ctx.beginPath();
    ctx.moveTo(0.3, 0);
    ctx.lineTo(0.3 + Math.cos(h) * 6, Math.sin(h) * 6);
    ctx.lineTo(0.3 + Math.cos(h) * 6, -Math.sin(h) * 6);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#eef0f3';
    ctx.strokeStyle = '#0d0f13';
    ctx.lineWidth = 2 / s;
    ctx.beginPath();
    ctx.rect(-0.32, -0.17, 0.42, 0.34);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0.1, -0.08);
    ctx.lineTo(0.3, -0.13);
    ctx.lineTo(0.3, 0.13);
    ctx.lineTo(0.1, 0.08);
    ctx.closePath();
    ctx.fillStyle = '#ff4d5e';
    ctx.fill();
    ctx.stroke();
  } else if (o.kind === 'actor') {
    ctx.fillStyle = o.color || '#4da3ff';
    ctx.strokeStyle = '#0d0f13';
    ctx.lineWidth = 2 / s;
    ctx.beginPath();
    ctx.ellipse(0, 0, 0.2, 0.3, 0, 0, 7);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0.05, 0, 0.13, 0, 7);
    ctx.fillStyle = '#f0d2b8';
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0.2, -0.06);
    ctx.lineTo(0.3, 0);
    ctx.lineTo(0.2, 0.06);
    ctx.fillStyle = '#0d0f13';
    ctx.fill();
  }
  ctx.restore();
  const hs =
    o.kind === 'light' && HEADS[o.head] && !o.name.toLowerCase().includes(HEADS[o.head].s.toLowerCase())
      ? ' · ' + HEADS[o.head].s
      : '';
  const sub =
    o.kind === 'light'
      ? `${o.name}${hs} · ${o.gel ? (o.rgb ? 'RGB' : 'gélat.') : o.kelvin + ' K'}${o.grid && canGrid(o) ? ' · grille ' + o.grid + '°' : ''}`
      : o.kind === 'camera'
        ? `${o.name} · ${o.zoom ? 'zoom ' : ''}${o.focal} mm${crop(sensOf(o)) > 1.05 || crop(sensOf(o)) < 0.95 ? ' (éq. ' + Math.round(o.focal * crop(sensOf(o))) + ' mm)' : ''}`
        : o.name;
  label(
    sub + (o.kind === 'light' || o.kind === 'camera' ? ' · ↑' + f2(o.z) + ' m' : ''),
    x,
    y + Math.max(24, 0.55 * s),
    o.kind === 'camera' ? '#ff9aa4' : o.on === false ? '#666' : null,
  );
  if (o.kind === 'light' && opt.hard && o.on !== false) {
    const hr = hardRef(o);
    label(hr.word + ' · ' + hr.pct + ' %', x, y + Math.max(24, 0.55 * s) + 19, hr.color, true);
  }
}
export function handles(o) {
  if (!o) return [];
  if (isSeg(o))
    return [
      { k: 'p1', x: o.x1, y: o.y1 },
      { k: 'p2', x: o.x2, y: o.y2 },
    ];
  if (o.kind === 'arrow')
    return [
      { k: 'p1', x: o.x1, y: o.y1 },
      { k: 'c', x: o.cx, y: o.cy },
      { k: 'p2', x: o.x2, y: o.y2 },
    ];
  const d = Math.max(0.9, 42 / view.s);
  return [{ k: 'rot', x: o.x + Math.cos(o.rot * RAD) * d, y: o.y + Math.sin(o.rot * RAD) * d }];
}
function drawMulti() {
  if (app.ms.length) {
    ctx.save();
    ctx.strokeStyle = '#2ec4b6';
    ctx.fillStyle = '#2ec4b633';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    for (const o of app.ms) {
      if (isPt(o)) {
        const [x, y] = w2s(o.x, o.y);
        ctx.beginPath();
        ctx.arc(x, y, Math.max(20, 0.55 * view.s), 0, 7);
        ctx.fill();
        ctx.stroke();
      } else if (isSeg(o)) {
        const [a, b] = w2s(o.x1, o.y1),
          [c, d] = w2s(o.x2, o.y2);
        ctx.globalAlpha = 0.4;
        ctx.lineWidth = 16;
        ctx.beginPath();
        ctx.moveTo(a, b);
        ctx.lineTo(c, d);
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.lineWidth = 2;
      } else if (o.kind === 'arrow') {
        ctx.globalAlpha = 0.4;
        ctx.lineWidth = 14;
        ctx.beginPath();
        ctx.moveTo(...w2s(o.x1, o.y1));
        ctx.quadraticCurveTo(...w2s(o.cx, o.cy), ...w2s(o.x2, o.y2));
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.lineWidth = 2;
      }
    }
    ctx.restore();
  }
  if (app.box) {
    const x = Math.min(app.box.sx, app.box.cx),
      y = Math.min(app.box.sy, app.box.cy),
      w = Math.abs(app.box.cx - app.box.sx),
      h = Math.abs(app.box.cy - app.box.sy);
    ctx.save();
    ctx.fillStyle = '#2ec4b61f';
    ctx.strokeStyle = '#2ec4b6';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 4]);
    ctx.fillRect(x, y, w, h);
    ctx.strokeRect(x + 0.5, y + 0.5, w, h);
    ctx.restore();
  }
}
function drawSel() {
  drawMulti();
  if (!app.sel) return;
  ctx.strokeStyle = '#2ec4b6';
  ctx.lineWidth = 1.5;
  if (isPt(app.sel)) {
    const [x, y] = w2s(app.sel.x, app.sel.y);
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(x, y, Math.max(20, 0.55 * view.s), 0, 7);
    ctx.stroke();
    ctx.setLineDash([]);
    const h = handles(app.sel)[0],
      [hx, hy] = w2s(h.x, h.y);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(hx, hy);
    ctx.stroke();
  }
  if (app.sel.kind === 'arrow') {
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(...w2s(app.sel.x1, app.sel.y1));
    ctx.lineTo(...w2s(app.sel.cx, app.sel.cy));
    ctx.lineTo(...w2s(app.sel.x2, app.sel.y2));
    ctx.stroke();
    ctx.setLineDash([]);
  }
  for (const h of handles(app.sel)) {
    const [x, y] = w2s(h.x, h.y);
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, 7);
    ctx.fillStyle = h.k === 'rot' ? '#2ec4b6' : '#fff';
    ctx.fill();
    ctx.strokeStyle = '#0d0f13';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}
export function draw(step) {
  ctx.setTransform(app.dpr, 0, 0, app.dpr, 0, 0);
  ctx.fillStyle = '#16181d';
  ctx.fillRect(0, 0, app.W, app.H);
  if (opt.grid && !opt.fc) drawGrid();
  if (opt.zones || opt.fc) {
    const [w, h] = lightmap(step);
    ctx.imageSmoothingEnabled = true;
    ctx.globalCompositeOperation = opt.fc ? 'source-over' : 'lighter';
    ctx.drawImage(LM, 0, 0, w, h);
    ctx.globalCompositeOperation = 'source-over';
  } else sources();
  if (opt.grid && opt.fc) drawGrid();
  const ord = { flag: 0, refl: 0, light: 1, actor: 2, camera: 3, arrow: 4 };
  [...app.objs].sort((a, b) => ord[a.kind] - ord[b.kind]).forEach(drawObj);
  drawSel();
  drawEnvHud();
  $('#legend').style.display = opt.fc ? 'block' : 'none';
}
/* boussole du set : d'où vient la lumière du soleil ou de la lune, et où elle va */
function drawEnvHud() {
  const s = getSet();
  if (s.mode === 'studio' || !app.lastEnv) return;
  const e = app.lastEnv,
    night = s.mode === 'night';
  ctx.save();
  ctx.setTransform(app.dpr, 0, 0, app.dpr, 0, 0);
  ctx.lineWidth = 1.5;
  ctx.fillStyle = '#0d0f13cc';
  ctx.beginPath();
  ctx.roundRect(12, 12, 84, 108, 10);
  ctx.fill();
  const cx = 54,
    cy = 56,
    r = 30,
    ux = e.dx,
    uy = e.dy;
  ctx.strokeStyle = '#39404c';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, 7);
  ctx.stroke();
  const ax = cx + ux * r * 0.78,
    ay = cy + uy * r * 0.78,
    bx = cx - ux * r * 0.55,
    by = cy - uy * r * 0.55;
  ctx.strokeStyle = night ? '#b8caff' : '#ffd25e';
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.lineTo(ax, ay);
  ctx.moveTo(ax, ay);
  ctx.lineTo(ax - ux * 8 - uy * 5, ay - uy * 8 + ux * 5);
  ctx.moveTo(ax, ay);
  ctx.lineTo(ax - ux * 8 + uy * 5, ay - uy * 8 - ux * 5);
  ctx.stroke();
  const gx = cx - ux * r,
    gy = cy - uy * r;
  if (night) {
    ctx.fillStyle = '#cfe0ff';
    ctx.beginPath();
    ctx.arc(gx, gy, 7, 0, 7);
    ctx.fill();
    ctx.fillStyle = '#0d0f13';
    ctx.beginPath();
    ctx.arc(gx + 3, gy - 2, 6, 0, 7);
    ctx.fill();
  } else {
    ctx.fillStyle = '#ffd25e';
    ctx.strokeStyle = '#ffd25e';
    ctx.beginPath();
    ctx.arc(gx, gy, 5, 0, 7);
    ctx.fill();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(gx + Math.cos(a) * 8, gy + Math.sin(a) * 8);
      ctx.lineTo(gx + Math.cos(a) * 11, gy + Math.sin(a) * 11);
      ctx.stroke();
    }
  }
  ctx.font = '500 12px Barlow';
  ctx.fillStyle = '#e9ecf1';
  ctx.textAlign = 'center';
  ctx.fillText(night ? 'Lune' : 'Soleil', cx, 102);
  ctx.fillStyle = '#9aa3b2';
  ctx.fillText(Math.round(s.az) + '° · ↑' + Math.round(e.el) + '°', cx, 115);
  ctx.restore();
}
let raf = 0;
export function schedule() {
  if (!raf)
    raf = requestAnimationFrame(() => {
      raf = 0;
      if (app.v3) draw3d();
      else draw(app.dragging ? 7 : 3);
    });
}
function resize() {
  const r = cv.getBoundingClientRect();
  app.W = r.width;
  app.H = r.height;
  app.dpr = window.devicePixelRatio || 1;
  cv.width = app.W * app.dpr;
  cv.height = app.H * app.dpr;
  cv3.width = app.W * app.dpr;
  cv3.height = app.H * app.dpr;
  schedule();
}
const ro = new ResizeObserver(resize);
ro.observe($('#stage'));
