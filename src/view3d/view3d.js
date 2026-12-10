import { app } from '../state.js';
import { $, RAD, esc, f2 } from '../utils.js';
import { ef } from '../lighting/fixture.js';
import { RCOL } from '../data/modifiers.js';
import { fov, fovV, sensOf } from '../data/cameras.js';
import { opt } from '../state.js';
import { c3, cv3 } from '../canvas.js';
import { css, hexRgb, lrgb } from '../lighting/color.js';
import { isPt, isSeg, normal, qpt } from '../geometry.js';
import { contrib, dirT, fcol, sources } from '../lighting/engine.js';
import { schedule } from '../render/draw2d.js';
import { create, tplById } from '../scene/create.js';
import { renderLib } from '../ui/library.js';
import { setTool, snapP } from '../ui/tools.js';
import { shiftObj } from '../scene/selection.js';
import { commit, snap } from '../scene/history.js';
import { renderProps } from '../ui/props.js';

let last3 = null;
let d3 = null;
let floorKey = '';
let floorCols = null;
const AIMR = 1.6;
const V = {
  mode: 'orbit',
  yaw: -70 * RAD,
  pitch: -32 * RAD,
  dist: 11,
  tx: 0,
  ty: 0,
  tz: 0.8,
  px: 0,
  py: 0,
  pz: 1.6,
  camId: null,
  init: false,
};
const keys3 = new Set();
const NEAR = 0.06;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const vadd = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const vmul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const vcross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const HELP3 = {
  orbit:
    "Glisse : tourner · clic droit : déplacer · molette : zoom · ZQSD : se déplacer · Maj + glisser un élément : le monter ou le descendre · poignée blanche au bout d'un projecteur sélectionné : le tourner et l'incliner en même temps",
  walk: 'Glisse : regarder · ZQSD ou flèches : marcher (Maj : vite) · E / X : monter, descendre · molette : avancer · Maj + glisser un élément : le monter ou le descendre',
  cam: 'Vue à travers la caméra, cadre au format de son capteur. Règle sa hauteur, son inclinaison et sa focale dans le panneau de droite.',
};
function bounds3() {
  let x0 = 1e9,
    x1 = -1e9,
    y0 = 1e9,
    y1 = -1e9;
  const add = (x, y) => {
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
  };
  for (const o of app.objs) {
    if (isPt(o)) add(o.x, o.y);
    else {
      add(o.x1, o.y1);
      add(o.x2, o.y2);
    }
  }
  if (x0 > x1) {
    x0 = -3;
    x1 = 3;
    y0 = -3;
    y1 = 3;
  }
  return [x0, x1, y0, y1];
}
function initView3() {
  if (V.init) return;
  V.init = true;
  const [x0, x1, y0, y1] = bounds3();
  V.tx = (x0 + x1) / 2;
  V.ty = (y0 + y1) / 2;
  V.dist = clamp(Math.max(x1 - x0, y1 - y0) * 1.15 + 3, 6, 40);
}
function setup3() {
  let yaw = V.yaw,
    pitch = V.pitch,
    C = null,
    fv = 55 * RAD,
    rect = { x: 0, y: 0, w: app.W, h: app.H },
    cam = null;
  if (V.mode === 'cam') {
    cam =
      app.objs.find(o => o.id === V.camId && o.kind === 'camera') ||
      app.objs.find(o => o.kind === 'camera') ||
      null;
    if (cam) {
      V.camId = cam.id;
      yaw = cam.rot * RAD;
      pitch = -(cam.tilt || 0) * RAD;
      C = [cam.x, cam.y, cam.z];
      const sn = sensOf(cam),
        asp = sn.w / sn.h;
      fv = fovV(cam) * RAD;
      let rw = app.W * 0.94,
        rh = rw / asp;
      if (rh > app.H * 0.9) {
        rh = app.H * 0.9;
        rw = rh * asp;
      }
      rect = { x: (app.W - rw) / 2, y: (app.H - rh) / 2, w: rw, h: rh };
    } else V.mode = 'orbit';
  }
  const cy_ = Math.cos(yaw),
    sy_ = Math.sin(yaw),
    cp = Math.cos(pitch),
    sp = Math.sin(pitch);
  const f = [cy_ * cp, sy_ * cp, sp],
    r = [-sy_, cy_, 0],
    u = [-sp * cy_, -sp * sy_, cp];
  if (!C)
    C =
      V.mode === 'walk'
        ? [V.px, V.py, V.pz]
        : [V.tx - f[0] * V.dist, V.ty - f[1] * V.dist, V.tz - f[2] * V.dist];
  const F = rect.h / 2 / Math.tan(fv / 2),
    T = p => {
      const dx = p[0] - C[0],
        dy = p[1] - C[1],
        dz = p[2] - C[2];
      return [
        dx * r[0] + dy * r[1] + dz * r[2],
        dx * u[0] + dy * u[1] + dz * u[2],
        dx * f[0] + dy * f[1] + dz * f[2],
      ];
    };
  const cx = rect.x + rect.w / 2,
    cy = rect.y + rect.h / 2;
  return { C, f, r, u, F, cx, cy, rect, cam, T, Sc: v => [cx + (v[0] / v[2]) * F, cy - (v[1] / v[2]) * F] };
}
function clipN(vs) {
  const out = [];
  for (let i = 0; i < vs.length; i++) {
    const a = vs[i],
      b = vs[(i + 1) % vs.length],
      ia = a[2] >= NEAR,
      ib = b[2] >= NEAR;
    if (ia) out.push(a);
    if (ia !== ib) {
      const t = (NEAR - a[2]) / (b[2] - a[2]);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, NEAR]);
    }
  }
  return out;
}
/* éclairement (RVB linéaire) en un point à la hauteur z : projecteurs, réflecteurs, ambiance et soleil */
function lightAt(x, y, z, env, src, occ) {
  let r = env.amb[0],
    g = env.amb[1],
    b = env.amb[2];
  for (const s of src) {
    const I = contrib(s, x, y, occ, z);
    if (I > 0) {
      r += I * s.rgb[0];
      g += I * s.rgb[1];
      b += I * s.rgb[2];
    }
  }
  if (env.sun > 0.0005) {
    const t = dirT(x, y, occ, env, null, z);
    if (t > 0) {
      const q = env.sun * t;
      r += q * env.rgb[0];
      g += q * env.rgb[1];
      b += q * env.rgb[2];
    }
  }
  return [r, g, b];
}
const tm3 = v => 1 - Math.exp(-v * 1.3);
export function draw3d() {
  const S = setup3(),
    { C, f, r, u, F, cx, cy, rect, T, Sc } = S;
  last3 = S;
  c3.setTransform(app.dpr, 0, 0, app.dpr, 0, 0);
  c3.setLineDash([]);
  c3.fillStyle = '#0b0c10';
  c3.fillRect(0, 0, app.W, app.H);
  c3.save();
  c3.beginPath();
  c3.rect(rect.x, rect.y, rect.w, rect.h);
  c3.clip();
  c3.fillStyle = '#0f1115';
  c3.fillRect(rect.x, rect.y, rect.w, rect.h);
  const path = pts => {
    const vs = clipN(pts.map(T));
    if (vs.length < 3) return false;
    c3.beginPath();
    vs.forEach((v, i) => {
      const [x, y] = Sc(v);
      i ? c3.lineTo(x, y) : c3.moveTo(x, y);
    });
    c3.closePath();
    return true;
  };
  const poly = (pts, fill, stroke, lw, alpha) => {
    if (!path(pts)) return;
    c3.globalAlpha = alpha === undefined ? 1 : alpha;
    if (fill) {
      c3.fillStyle = fill;
      c3.fill();
    }
    if (stroke) {
      c3.strokeStyle = stroke;
      c3.lineWidth = lw || 1;
      c3.stroke();
    }
    c3.globalAlpha = 1;
  };
  const seg = (a, b, col, lw, alpha) => {
    let p = T(a),
      q = T(b);
    if (p[2] < NEAR && q[2] < NEAR) return;
    if (p[2] < NEAR) {
      const t = (NEAR - p[2]) / (q[2] - p[2]);
      p = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, NEAR];
    } else if (q[2] < NEAR) {
      const t = (NEAR - q[2]) / (p[2] - q[2]);
      q = [q[0] + (p[0] - q[0]) * t, q[1] + (p[1] - q[1]) * t, NEAR];
    }
    const [x0, y0] = Sc(p),
      [x1, y1] = Sc(q);
    c3.globalAlpha = alpha === undefined ? 1 : alpha;
    c3.strokeStyle = col;
    c3.lineWidth = lw || 1;
    c3.beginPath();
    c3.moveTo(x0, y0);
    c3.lineTo(x1, y1);
    c3.stroke();
    c3.globalAlpha = 1;
  };
  const { src, occ } = sources(),
    env = app.lastEnv;
  /* sol : éclairement au plan de lecture */
  const [bx0, bx1, by0, by1] = bounds3(),
    m = 3.5,
    X0 = Math.floor(bx0 - m),
    X1 = Math.ceil(bx1 + m),
    Y0 = Math.floor(by0 - m),
    Y1 = Math.ceil(by1 + m),
    cs = Math.max(0.15, Math.max(X1 - X0, Y1 - Y0) / 90),
    nx = Math.ceil((X1 - X0) / cs),
    ny = Math.ceil((Y1 - Y0) / cs);
  const key = snap() + '|' + app.ZR + '|' + opt.fc + '|' + cs + '|' + X0 + '|' + Y0;
  if (key !== floorKey) {
    floorKey = key;
    floorCols = new Array(nx * ny);
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const [R, G, B] = lightAt(X0 + (i + 0.5) * cs, Y0 + (j + 0.5) * cs, app.ZR, env, src, occ);
        let c;
        if (opt.fc) {
          c = fcol(tm3(0.3 * R + 0.59 * G + 0.11 * B));
        } else c = [22 + tm3(R) * 233, 24 + tm3(G) * 231, 29 + tm3(B) * 226];
        floorCols[j * nx + i] = 'rgb(' + c.map(v => Math.min(255, v) | 0).join(',') + ')';
      }
  }
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const x = X0 + i * cs,
        y = Y0 + j * cs,
        col = floorCols[j * nx + i];
      poly(
        [
          [x, y, 0],
          [x + cs, y, 0],
          [x + cs, y + cs, 0],
          [x, y + cs, 0],
        ],
        col,
        col,
        1,
      );
    }
  if (opt.grid) {
    for (let x = X0; x <= X1; x++) seg([x, Y0, 0], [x, Y1, 0], '#fff', 1, x === 0 ? 0.22 : 0.07);
    for (let y = Y0; y <= Y1; y++) seg([X0, y, 0], [X1, y, 0], '#fff', 1, y === 0 ? 0.22 : 0.07);
  }
  /* éléments */
  const isSelO = o => app.sel === o || app.ms.includes(o),
    hl = '#2ec4b6';
  const stand = (x, y, zt, sl) => {
    if (zt < 0.12) return;
    seg([x, y, 0], [x, y, zt], sl ? hl : '#7b8392', 2);
    if (zt > 0.35)
      for (let k = 0; k < 3; k++) {
        const a = Math.PI / 2 + k * 2.0944,
          rr = 0.35 + zt * 0.1;
        seg([x, y, zt * 0.45], [x + Math.cos(a) * rr, y + Math.sin(a) * rr, 0], sl ? hl : '#7b8392', 1.5);
      }
  };
  const box = (c, ax, hx, sl, fills) => {
    const faces = [];
    for (let k = 0; k < 3; k++)
      for (const sg of [-1, 1]) {
        const i = (k + 1) % 3,
          j = (k + 2) % 3;
        const pts = [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ].map(([p, q]) =>
          vadd(vadd(vadd(c, vmul(ax[k], sg * hx[k])), vmul(ax[i], p * hx[i])), vmul(ax[j], q * hx[j])),
        );
        faces.push({ pts, d: T(vadd(c, vmul(ax[k], sg * hx[k])))[2], fill: fills[k * 2 + (sg > 0 ? 1 : 0)] });
      }
    faces.sort((p, q) => q.d - p.d);
    for (const fc of faces) poly(fc.pts, fc.fill, sl ? hl : '#0b0c0f', sl ? 2 : 1);
  };
  const axes = axes3;
  const DARK = '#2b303a';
  const drawLight = o => {
    const e = ef(o),
      on = o.on !== false,
      col = on ? css(lrgb(o)) : '#555',
      sl = isSelO(o),
      bw = clamp((e.sz || 0.18) * 0.9, 0.14, 0.8),
      [a, rl, ul] = axes(o),
      P = [o.x, o.y, o.z];
    stand(o.x, o.y, o.z - bw / 2, sl);
    if (opt.beams && on && e.beam < 360) {
      const th = Math.min(85, e.beam / 2) * RAD,
        ap = vadd(P, vmul(a, 0.14)),
        L = Math.min(e.range * 0.5, 8),
        N = 16,
        rim = [];
      for (let i = 0; i < N; i++) {
        const ph = (i / N) * Math.PI * 2,
          d = vadd(
            vmul(a, Math.cos(th)),
            vmul(vadd(vmul(rl, Math.cos(ph)), vmul(ul, Math.sin(ph))), Math.sin(th)),
          );
        let len = L;
        if (d[2] < -1e-4 && ap[2] > 0) len = Math.min(L, ap[2] / -d[2]);
        rim.push(vadd(ap, vmul(d, len)));
      }
      poly(rim, col, col, 1, 0.09);
      poly(rim, null, col, 1.2, 0.5);
      for (let i = 0; i < N; i += 4) seg(ap, rim[i], col, 1, 0.45);
    }
    box(P, [a, rl, ul], [0.11, bw / 2, bw / 2], sl, [DARK, col, DARK, DARK, DARK, DARK]);
  };
  const drawCam = o => {
    const sl = isSelO(o),
      [a, rl, ul] = axes(o),
      P = [o.x, o.y, o.z],
      sn = sensOf(o),
      th = Math.tan((fov(o) * RAD) / 2),
      tv = Math.tan((fovV(o) * RAD) / 2);
    stand(o.x, o.y, o.z - 0.1, sl);
    const Lc = 3,
      corners = [
        [1, 1],
        [-1, 1],
        [-1, -1],
        [1, -1],
      ].map(([p, q]) => {
        const d = vadd(a, vadd(vmul(rl, p * th), vmul(ul, q * tv)));
        let k = Lc;
        if (d[2] < -1e-4 && P[2] > 0) k = Math.min(Lc, P[2] / -d[2]);
        return vadd(P, vmul(d, k));
      });
    const ap = vadd(P, vmul(a, 0.2));
    poly(corners, '#ff4d5e', '#ff4d5e', 1.2, 0.08);
    for (const q of corners) seg(ap, q, '#ff4d5e', 1, 0.55);
    poly(corners, null, '#ff4d5e', 1.2, 0.6);
    box(P, [a, rl, ul], [0.16, 0.075, 0.085], sl, [DARK, DARK, '#e8ebf0', '#e8ebf0', DARK, DARK]);
    box(vadd(P, vmul(a, 0.24)), [a, rl, ul], [0.07, 0.05, 0.05], sl, [
      '#1a1d24',
      '#ff4d5e',
      '#1a1d24',
      '#1a1d24',
      '#1a1d24',
      '#1a1d24',
    ]);
  };
  const drawActor = o => {
    const h = o.h || 1.75,
      sl = isSelO(o),
      L = lightAt(o.x, o.y, h - 0.15, env, src, occ),
      k = 0.3 + 0.7 * tm3(0.3 * L[0] + 0.59 * L[1] + 0.11 * L[2]),
      bc = hexRgb(o.color || '#4da3ff'),
      N = 12,
      col = (rgb, kk) => `rgb(${rgb.map(v => Math.round(clamp(v * 255 * kk, 0, 255))).join(',')})`;
    const sides = [];
    for (let i = 0; i < N; i++) {
      const a0 = (i / N) * 6.2832,
        a1 = ((i + 1) / N) * 6.2832,
        r0 = 0.2,
        r1 = 0.17,
        zt = h * 0.8;
      sides.push({
        pts: [
          [o.x + Math.cos(a0) * r0, o.y + Math.sin(a0) * r0, 0],
          [o.x + Math.cos(a1) * r0, o.y + Math.sin(a1) * r0, 0],
          [o.x + Math.cos(a1) * r1, o.y + Math.sin(a1) * r1, zt],
          [o.x + Math.cos(a0) * r1, o.y + Math.sin(a0) * r1, zt],
        ],
        d: T([o.x + Math.cos((a0 + a1) / 2) * 0.2, o.y + Math.sin((a0 + a1) / 2) * 0.2, h * 0.4])[2],
      });
    }
    sides.sort((p, q) => q.d - p.d);
    for (const sd of sides) poly(sd.pts, col(bc, k), sl ? hl : '#0b0c0f', sl ? 2 : 0.6);
    const hv = T([o.x, o.y, h - 0.11]);
    if (hv[2] > NEAR) {
      const [hx, hy] = Sc(hv),
        rr = (F * 0.11) / hv[2];
      c3.fillStyle = col([0.94, 0.82, 0.72], k);
      c3.strokeStyle = sl ? hl : '#0b0c0f';
      c3.lineWidth = sl ? 2 : 1;
      c3.beginPath();
      c3.arc(hx, hy, rr, 0, 7);
      c3.fill();
      c3.stroke();
      const dr = o.rot * RAD;
      seg([o.x, o.y, h - 0.11], [o.x + Math.cos(dr) * 0.2, o.y + Math.sin(dr) * 0.2, h - 0.11], '#0b0c0f', 2);
    }
  };
  const drawSeg = o => {
    const sl = isSelO(o),
      zb = o.z - o.h / 2,
      zt = o.z + o.h / 2,
      q = [
        [o.x1, o.y1, zb],
        [o.x2, o.y2, zb],
        [o.x2, o.y2, zt],
        [o.x1, o.y1, zt],
      ];
    if (zb > 0.15) {
      for (const [x, y] of [
        [o.x1, o.y1],
        [o.x2, o.y2],
      ])
        seg([x, y, 0], [x, y, zb], sl ? hl : '#3a3f49', 2);
    }
    if (o.kind === 'flag') {
      const fill =
        o.sub === 'wall'
          ? '#454a54'
          : o.sub === 'diff'
            ? 'rgba(240,244,250,.45)'
            : o.sub === 'net'
              ? 'rgba(140,150,165,.5)'
              : '#07080a';
      poly(q, fill, sl ? hl : '#7b8392', sl ? 2.5 : 1.2);
    } else {
      poly(q, RCOL[o.sub] === '#000' ? '#0a0a0a' : RCOL[o.sub], sl ? hl : '#0b0c0f', sl ? 2.5 : 1.2);
      const [nx_, ny_] = normal(o),
        mx = (o.x1 + o.x2) / 2,
        my = (o.y1 + o.y2) / 2;
      seg([mx, my, o.z], [mx + nx_ * 0.6, my + ny_ * 0.6, o.z], '#ffd25e', 2);
    }
  };
  const drawArrow = o => {
    const col = o.color,
      sl = isSelO(o);
    c3.setLineDash(o.dashed ? [7, 5] : []);
    let prev = null;
    for (let t = 0; t <= 1.0001; t += 0.05) {
      const [x, y] = qpt(o, Math.min(1, t)),
        p = [x, y, 0.03];
      if (prev) seg(prev, p, sl ? hl : col, 3);
      prev = p;
    }
    c3.setLineDash([]);
    const [ex, ey] = qpt(o, 1),
      [px, py] = qpt(o, 0.9),
      dx = ex - px,
      dy = ey - py,
      l = Math.hypot(dx, dy) || 1,
      ux = dx / l,
      uy = dy / l;
    seg([ex, ey, 0.03], [ex - ux * 0.3 - uy * 0.15, ey - uy * 0.3 + ux * 0.15, 0.03], col, 3);
    seg([ex, ey, 0.03], [ex - ux * 0.3 + uy * 0.15, ey - uy * 0.3 - ux * 0.15, 0.03], col, 3);
  };
  const anchor = o =>
    isPt(o)
      ? [o.x, o.y, o.kind === 'actor' ? o.h : o.z]
      : isSeg(o)
        ? [(o.x1 + o.x2) / 2, (o.y1 + o.y2) / 2, o.z]
        : [...qpt(o, 0.5), 0.03];
  const items = app.objs
    .filter(o => !(S.cam && o === S.cam))
    .map(o => ({ o, d: T(anchor(o))[2] }))
    .sort((p, q) => q.d - p.d);
  for (const { o } of items) {
    if (o.kind === 'light') drawLight(o);
    else if (o.kind === 'camera') drawCam(o);
    else if (o.kind === 'actor') drawActor(o);
    else if (isSeg(o)) drawSeg(o);
    else drawArrow(o);
  }
  /* repères de hauteur et étiquettes */
  c3.font = '500 12.5px Barlow';
  c3.textAlign = 'center';
  c3.lineJoin = 'round';
  for (const o of app.objs) {
    if (S.cam && o === S.cam) continue;
    const sl = isSelO(o);
    if (sl && (o.kind === 'light' || o.kind === 'camera')) {
      c3.setLineDash([4, 4]);
      seg([o.x, o.y, 0], [o.x, o.y, o.z], hl, 1.2, 0.9);
      c3.setLineDash([]);
      const ring = [];
      for (let i = 0; i < 20; i++)
        ring.push([o.x + Math.cos(i * 0.3142) * 0.45, o.y + Math.sin(i * 0.3142) * 0.45, 0]);
      poly(ring, null, hl, 1.2, 0.8);
    }
    if (!opt.labels && !sl) continue;
    const a = anchor(o),
      v = T([
        a[0],
        a[1],
        a[2] + (isPt(o) ? (o.kind === 'actor' ? 0.15 : 0.35) : isSeg(o) ? o.h / 2 + 0.1 : 0.15),
      ]);
    if (v[2] < NEAR) continue;
    const [x, y] = Sc(v),
      t =
        o.name +
        (o.kind === 'light' || o.kind === 'camera'
          ? ' · ↑' + f2(o.z) + ' m'
          : o.kind === 'actor'
            ? ''
            : isSeg(o)
              ? ' · ' + f2(o.z - o.h / 2) + '–' + f2(o.z + o.h / 2) + ' m'
              : '');
    c3.lineWidth = 3.5;
    c3.strokeStyle = '#0d0f13';
    c3.strokeText(t, x, y);
    c3.fillStyle = o.kind === 'camera' ? '#ff9aa4' : sl ? '#e9fffb' : '#cfd5df';
    c3.fillText(t, x, y);
  }
  /* poignée d'orientation : tire-la pour tourner et incliner en même temps */
  S.handle = null;
  cv3.dataset.handle = '';
  if (app.sel && (app.sel.kind === 'light' || app.sel.kind === 'camera') && !S.cam) {
    const o = app.sel,
      [a, rl] = axes(o),
      R = AIMR,
      P = [o.x, o.y, o.z],
      Hp = vadd(P, vmul(a, R)),
      fw = [Math.cos(o.rot * RAD), Math.sin(o.rot * RAD), 0];
    const ringH = [],
      ringV = [];
    for (let i = 0; i < 36; i++) {
      const t = (i / 36) * 6.2832;
      ringH.push([o.x + Math.cos(t) * R, o.y + Math.sin(t) * R, o.z]);
      ringV.push(vadd(P, vadd(vmul(fw, Math.cos(t) * R), [0, 0, Math.sin(t) * R])));
    }
    poly(ringH, null, hl, 1, 0.35);
    poly(ringV, null, hl, 1, 0.35);
    seg(P, Hp, hl, 2.5, 0.95);
    const hv = T(Hp);
    if (hv[2] > NEAR) {
      const [hx, hy] = Sc(hv);
      S.handle = [hx, hy];
      cv3.dataset.handle = hx.toFixed(1) + ',' + hy.toFixed(1);
      c3.fillStyle = '#fff';
      c3.strokeStyle = hl;
      c3.lineWidth = 3;
      c3.beginPath();
      c3.arc(hx, hy, 8, 0, 7);
      c3.fill();
      c3.stroke();
      c3.font = '600 12.5px Barlow';
      c3.textAlign = 'left';
      c3.lineWidth = 3.5;
      c3.strokeStyle = '#0d0f13';
      const tx = `${o.rot}° · incl. ${o.tilt || 0}°`;
      c3.strokeText(tx, hx + 13, hy + 4);
      c3.fillStyle = '#e9fffb';
      c3.fillText(tx, hx + 13, hy + 4);
    }
  }
  c3.restore();
  if (S.cam) {
    const cam = S.cam,
      sn = sensOf(cam);
    c3.fillStyle = 'rgba(0,0,0,.62)';
    c3.fillRect(0, 0, app.W, rect.y);
    c3.fillRect(0, rect.y + rect.h, app.W, app.H - rect.y - rect.h);
    c3.fillRect(0, rect.y, rect.x, rect.h);
    c3.fillRect(rect.x + rect.w, rect.y, app.W - rect.x - rect.w, rect.h);
    c3.strokeStyle = '#ff4d5e';
    c3.lineWidth = 2;
    c3.strokeRect(rect.x, rect.y, rect.w, rect.h);
    c3.strokeStyle = 'rgba(255,255,255,.22)';
    c3.lineWidth = 1;
    c3.beginPath();
    for (const t of [1 / 3, 2 / 3]) {
      c3.moveTo(rect.x + rect.w * t, rect.y);
      c3.lineTo(rect.x + rect.w * t, rect.y + rect.h);
      c3.moveTo(rect.x, rect.y + rect.h * t);
      c3.lineTo(rect.x + rect.w, rect.y + rect.h * t);
    }
    c3.stroke();
    c3.font = '600 13.5px Barlow';
    c3.textAlign = 'left';
    c3.fillStyle = '#ff9aa4';
    c3.fillText(
      `${cam.name} · ${cam.focal} mm · ${sn.n} · ↑${f2(cam.z)} m · incl. ${cam.tilt || 0}°`,
      rect.x + 10,
      rect.y + 20,
    );
  }
  $('#legend').style.display = opt.fc ? 'block' : 'none';
  const ex = V.mode === 'walk' ? [V.px, V.py, V.pz] : C;
  $('#status').textContent =
    `Vue 3D · ${{ orbit: 'orbite', walk: 'marche', cam: 'caméra' }[V.mode]} · x ${f2(ex[0])} m · y ${f2(ex[1])} m · hauteur ${f2(ex[2])} m · lumière lue à ${f2(app.ZR)} m`;
}
/* sélection et déplacement dans la vue 3D */
function anchors3(o) {
  if (isPt(o))
    return o.kind === 'actor'
      ? [
          [o.x, o.y, o.h * 0.3],
          [o.x, o.y, o.h * 0.9],
        ]
      : [[o.x, o.y, o.z]];
  if (isSeg(o)) {
    const a = [];
    for (let t = 0; t <= 1; t += 0.25) a.push([o.x1 + (o.x2 - o.x1) * t, o.y1 + (o.y2 - o.y1) * t, o.z]);
    a.push(
      [(o.x1 + o.x2) / 2, (o.y1 + o.y2) / 2, o.z + o.h / 2],
      [(o.x1 + o.x2) / 2, (o.y1 + o.y2) / 2, o.z - o.h / 2],
    );
    return a;
  }
  const a = [];
  for (let t = 0; t <= 1.001; t += 0.1) {
    const [x, y] = qpt(o, Math.min(1, t));
    a.push([x, y, 0.03]);
  }
  return a;
}
function pick3(sx, sy) {
  const S = last3;
  if (!S) return null;
  let best = null,
    bd = 24;
  for (const o of app.objs) {
    if (S.cam && o === S.cam) continue;
    for (const p of anchors3(o)) {
      const v = S.T(p);
      if (v[2] < NEAR) continue;
      const [x, y] = S.Sc(v),
        d = Math.hypot(x - sx, y - sy);
      if (d < bd) {
        bd = d;
        best = o;
      }
    }
  }
  return best;
}
function rayPlane(sx, sy, zp) {
  const S = last3;
  if (!S) return null;
  const a = (sx - S.cx) / S.F,
    b = -(sy - S.cy) / S.F,
    D = [
      S.f[0] + S.r[0] * a + S.u[0] * b,
      S.f[1] + S.r[1] * a + S.u[1] * b,
      S.f[2] + S.r[2] * a + S.u[2] * b,
    ];
  if (Math.abs(D[2]) < 1e-6) return null;
  const t = (zp - S.C[2]) / D[2];
  if (t <= 0 || t > 400) return null;
  return [S.C[0] + D[0] * t, S.C[1] + D[1] * t];
}
const planeZ = o => (o.kind === 'actor' ? (o.h || 1.75) * 0.5 : isPt(o) || isSeg(o) ? o.z : 0.03);
const loc3 = e => {
  const r = cv3.getBoundingClientRect();
  return [e.clientX - r.left, e.clientY - r.top];
};
cv3.addEventListener('pointerdown', e => {
  cv3.setPointerCapture(e.pointerId);
  const [sx, sy] = loc3(e);
  if (V.mode === 'cam') return;
  if (e.button === 1 || e.button === 2) {
    d3 = { k: 'pan', lx: sx, ly: sy };
    return;
  }
  if (app.pending) {
    const h = rayPlane(sx, sy, 0);
    if (h) {
      const [x, y] = snapP(h);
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
    }
    return;
  }
  if (last3 && last3.handle && app.sel && Math.hypot(sx - last3.handle[0], sy - last3.handle[1]) < 15) {
    d3 = { k: 'aim', o: app.sel, lx: sx, ly: sy, mv: 0 };
    return;
  }
  const o = pick3(sx, sy);
  if (o) {
    if (!(app.ms.length > 1 && app.ms.includes(o))) {
      app.ms = [];
      app.sel = o;
    }
    const h = rayPlane(sx, sy, planeZ(o));
    d3 = { k: 'move', o, hit: h, lx: sx, ly: sy, mv: 0, height: e.shiftKey && o.kind !== 'arrow' };
    renderProps();
    schedule();
    return;
  }
  app.sel = null;
  app.ms = [];
  renderProps();
  d3 = { k: 'look', lx: sx, ly: sy };
  schedule();
});
function axes3(o) {
  const sd = o.rot * RAD,
    t = (o.tilt || 0) * RAD,
    ct = Math.cos(t),
    a = [Math.cos(sd) * ct, Math.sin(sd) * ct, -Math.sin(t)],
    rl = [-Math.sin(sd), Math.cos(sd), 0];
  return [a, rl, vcross(a, rl)];
}
function aimTo(o, sx, sy, snap) {
  const S = last3,
    a = (sx - S.cx) / S.F,
    b = -(sy - S.cy) / S.F;
  let D = [
    S.f[0] + S.r[0] * a + S.u[0] * b,
    S.f[1] + S.r[1] * a + S.u[1] * b,
    S.f[2] + S.r[2] * a + S.u[2] * b,
  ];
  const dl = Math.hypot(...D);
  D = D.map(v => v / dl);
  const P = [o.x, o.y, o.z],
    oc = [S.C[0] - P[0], S.C[1] - P[1], S.C[2] - P[2]],
    bb = oc[0] * D[0] + oc[1] * D[1] + oc[2] * D[2],
    cc = oc[0] ** 2 + oc[1] ** 2 + oc[2] ** 2 - AIMR * AIMR,
    disc = bb * bb - cc;
  let dir;
  if (disc >= 0) {
    const q = Math.sqrt(disc),
      cand = [-bb - q, -bb + q].filter(t => t > 0).map(t => vmul(vadd(oc, vmul(D, t)), 1 / AIMR)),
      cur = axes3(o)[0];
    dir = cand.length
      ? cand.reduce((p, c) =>
          c[0] * cur[0] + c[1] * cur[1] + c[2] * cur[2] > p[0] * cur[0] + p[1] * cur[1] + p[2] * cur[2]
            ? c
            : p,
        )
      : null;
  }
  if (!dir) {
    const t = Math.max(0, -bb),
      q = vadd(oc, vmul(D, t)),
      l = Math.hypot(...q) || 1;
    dir = vmul(q, 1 / l);
  }
  let rot = Math.atan2(dir[1], dir[0]) / RAD,
    tilt = Math.asin(clamp(-dir[2], -1, 1)) / RAD;
  if (snap) {
    rot = Math.round(rot / 5) * 5;
    tilt = Math.round(tilt / 5) * 5;
  }
  o.rot = Math.round(rot);
  o.tilt = clamp(Math.round(tilt), -90, 90);
  for (const [k, v, u] of [
    ['rot', o.rot, '°'],
    ['tilt', o.tilt, '°'],
  ]) {
    const el = $('#p_' + k),
      ou = $('#o_' + k);
    if (el) el.value = v;
    if (ou) ou.textContent = f2(v) + u;
  }
}
cv3.addEventListener('pointermove', e => {
  if (!d3) return;
  const [sx, sy] = loc3(e),
    dx = sx - d3.lx,
    dy = sy - d3.ly,
    S = last3;
  if (d3.k === 'aim') {
    aimTo(d3.o, sx, sy, e.shiftKey);
    d3.mv = 1;
  } else if (d3.k === 'look') {
    if (V.mode === 'walk') {
      V.yaw -= dx * 0.005;
      V.pitch = clamp(V.pitch + dy * 0.005, -1.5, 1.5);
    } else {
      V.yaw += dx * 0.006;
      V.pitch = clamp(V.pitch - dy * 0.006, -1.53, 1.2);
    }
  } else if (d3.k === 'pan') {
    const sc = V.dist / S.F,
      fh = [Math.cos(V.yaw), Math.sin(V.yaw)];
    if (V.mode === 'walk') {
      V.px += (-S.r[0] * dx + fh[0] * dy) * 0.01;
      V.py += (-S.r[1] * dx + fh[1] * dy) * 0.01;
    } else {
      V.tx += -S.r[0] * dx * sc + fh[0] * dy * sc;
      V.ty += -S.r[1] * dx * sc + fh[1] * dy * sc;
    }
  } else if (d3.k === 'move') {
    const o = d3.o,
      grp = app.ms.length > 1 && app.ms.includes(o) ? app.ms : [o];
    if (d3.height) {
      const dist = Math.max(0.5, S.T([o.x ?? o.x1, o.y ?? o.y1, planeZ(o)])[2]),
        dz = (-dy * dist) / S.F;
      for (const t of grp)
        if (t.z !== undefined)
          t.z = clamp(
            Math.round((t.z + dz) * 100) / 100,
            0,
            t.kind === 'light' || t.kind === 'camera' ? 8 : 6,
          );
    } else {
      const h = rayPlane(sx, sy, planeZ(o));
      if (h && d3.hit) {
        let ddx = h[0] - d3.hit[0],
          ddy = h[1] - d3.hit[1];
        for (const t of grp) shiftObj(t, ddx, ddy);
        d3.hit = h;
      }
    }
    d3.mv = 1;
  }
  d3.lx = sx;
  d3.ly = sy;
  schedule();
});
const end3 = () => {
  if (d3 && (d3.k === 'move' || d3.k === 'aim') && d3.mv) {
    commit();
    renderProps();
  }
  d3 = null;
  schedule();
};
cv3.addEventListener('pointerup', end3);
cv3.addEventListener('pointercancel', end3);
cv3.addEventListener('contextmenu', e => e.preventDefault());
cv3.addEventListener(
  'wheel',
  e => {
    e.preventDefault();
    if (V.mode === 'cam') return;
    if (V.mode === 'walk') {
      const S = last3,
        k = -e.deltaY * 0.01;
      V.px += Math.cos(V.yaw) * k;
      V.py += Math.sin(V.yaw) * k;
    } else V.dist = clamp(V.dist * Math.exp(e.deltaY * 0.0012), 1.5, 70);
    schedule();
  },
  { passive: false },
);
/* mode de la vue, boutons */
function setMode3(m) {
  const S = last3 || setup3();
  if (m === 'top') {
    V.mode = 'orbit';
    V.yaw = -Math.PI / 2;
    V.pitch = -1.5;
    initView3();
  } else if (m === 'walk') {
    if (V.mode !== 'walk') {
      const k = Math.min(V.dist * 0.6, 6);
      V.px = V.tx - Math.cos(V.yaw) * k;
      V.py = V.ty - Math.sin(V.yaw) * k;
      V.pz = 1.6;
      V.pitch = -0.05;
    }
    V.mode = 'walk';
  } else if (m === 'orbit') {
    if (V.mode === 'walk') {
      V.tx = V.px + Math.cos(V.yaw) * V.dist * 0.5;
      V.ty = V.py + Math.sin(V.yaw) * V.dist * 0.5;
      V.pitch = -0.5;
    }
    V.mode = 'orbit';
  } else if (m === 'cam') {
    const cams = app.objs.filter(o => o.kind === 'camera');
    if (!cams.length) {
      $('#help3').textContent = 'Ajoute une caméra au plan pour voir à travers elle.';
      return;
    }
    V.camId =
      app.sel && app.sel.kind === 'camera' ? app.sel.id : (cams.find(o => o.id === V.camId) || cams[0]).id;
    V.mode = 'cam';
  }
  ui3();
  schedule();
}
function ui3() {
  document
    .querySelectorAll('[data-m3]')
    .forEach(b =>
      b.classList.toggle(
        'on',
        b.dataset.m3 === 'top'
          ? V.mode === 'orbit' && V.pitch < -1.4
          : b.dataset.m3 === 'orbit'
            ? V.mode === 'orbit' && V.pitch >= -1.4
            : b.dataset.m3 === V.mode,
      ),
    );
  const cams = app.objs.filter(o => o.kind === 'camera'),
    sc = $('#s3cam');
  sc.style.display = V.mode === 'cam' && cams.length > 1 ? '' : 'none';
  sc.innerHTML = cams
    .map(o => `<option value="${o.id}" ${o.id === V.camId ? 'selected' : ''}>${esc(o.name)}</option>`)
    .join('');
  $('#help3').textContent = HELP3[V.mode];
}
document.querySelectorAll('[data-m3]').forEach(b => (b.onclick = () => setMode3(b.dataset.m3)));
$('#s3cam').onchange = e => {
  V.camId = +e.target.value;
  schedule();
};
export function set3d(on) {
  app.v3 = on;
  cv3.style.display = on ? 'block' : 'none';
  $('#bar3').style.display = on ? 'flex' : 'none';
  $('#b3d').classList.toggle('on', on);
  if (on) {
    initView3();
    ui3();
  } else {
    keys3.clear();
    $('#legend').style.display = opt.fc ? 'block' : 'none';
  }
  schedule();
}
$('#b3d').onclick = () => set3d(!app.v3);
/* déplacement au clavier */
const KMAP = {
  z: 'f',
  w: 'f',
  arrowup: 'f',
  s: 'b',
  arrowdown: 'b',
  q: 'l',
  a: 'l',
  arrowleft: 'l',
  d: 'r',
  arrowright: 'r',
  e: 'u',
  pageup: 'u',
  x: 'd',
  pagedown: 'd',
};
let rafK = 0;
let tK = 0;
function loopK(t) {
  rafK = 0;
  if (!app.v3 || !keys3.size || V.mode === 'cam') return;
  const dt = Math.min(0.05, (t - (tK || t)) / 1000);
  tK = t;
  const sp = (keys3.has('fast') ? 8 : 3) * dt,
    yaw = V.yaw,
    fh = [Math.cos(yaw), Math.sin(yaw)],
    rh = [-fh[1], fh[0]];
  let mx = 0,
    my = 0,
    mz = 0;
  if (keys3.has('f')) {
    mx += fh[0];
    my += fh[1];
  }
  if (keys3.has('b')) {
    mx -= fh[0];
    my -= fh[1];
  }
  if (keys3.has('r')) {
    mx += rh[0];
    my += rh[1];
  }
  if (keys3.has('l')) {
    mx -= rh[0];
    my -= rh[1];
  }
  if (keys3.has('u')) mz += 1;
  if (keys3.has('d')) mz -= 1;
  if (V.mode === 'walk') {
    V.px += mx * sp;
    V.py += my * sp;
    V.pz = clamp(V.pz + mz * sp, 0.3, 6);
  } else {
    V.tx += mx * sp;
    V.ty += my * sp;
    V.tz = clamp(V.tz + mz * sp, 0, 6);
  }
  draw3d();
  rafK = requestAnimationFrame(loopK);
}
export function key3(e) {
  if (e.ctrlKey || e.metaKey || e.altKey || V.mode === 'cam') return false;
  const m = KMAP[e.key.toLowerCase()];
  if (!m) return false;
  e.preventDefault();
  keys3.add(m);
  if (e.shiftKey) keys3.add('fast');
  else keys3.delete('fast');
  if (!rafK) {
    tK = 0;
    rafK = requestAnimationFrame(loopK);
  }
  return true;
}
addEventListener('keyup', e => {
  const m = KMAP[e.key.toLowerCase()];
  if (m) keys3.delete(m);
  if (e.key === 'Shift') keys3.delete('fast');
});
addEventListener('blur', () => keys3.clear());
