import { app } from '../state.js';
import { RAD } from '../utils.js';
import { goboT } from '../data/fixtures.js';
import { ef } from './fixture.js';
import { RP } from '../data/modifiers.js';
import { opt, view } from '../state.js';
import { LM, lctx } from '../canvas.js';
import { kelvin, lrgb } from './color.js';
import { crossT, isSeg, normal, w2s } from '../geometry.js';

/* ---------- Moteur de lumière ---------- */
/* hauteur de lecture de la lumière (visage) */
function setZ(s, z, tilt) {
  s.z = z;
  const t = (tilt || 0) * RAD,
    c = Math.cos(t);
  s.ax = Math.cos(s.dir) * c;
  s.ay = Math.sin(s.dir) * c;
  s.az = -Math.sin(t);
  s.sn = -Math.sin(s.dir);
  s.cs = Math.cos(s.dir);
}
function mkSrc(x, y, rot, beam, range, power, soft, rgb, sz) {
  const half = beam >= 360 ? Math.PI : (beam / 2) * RAD;
  const s = {
    x,
    y,
    dir: rot * RAD,
    half,
    edge: half * soft * 0.5 + 0.03,
    range,
    r2: range * range,
    power,
    rgb,
    skip: null,
    hl: half,
    hr: half,
    gobo: '',
    lh: 0,
    sz: sz || 0,
    k: sz > 0.4 ? 7 : sz > 0.2 ? 5 : sz > 0.1 ? 3 : 1,
  };
  setZ(s, app.ZR, 0);
  return s;
}
export function contrib(s, px, py, occ, pz) {
  if (pz === undefined) pz = app.ZR;
  const dx = px - s.x,
    dy = py - s.y,
    dz = pz - s.z,
    d2 = dx * dx + dy * dy + dz * dz;
  if (d2 > s.r2) return 0;
  const d = Math.sqrt(d2);
  let ang = 1;
  if (s.half < Math.PI) {
    const fw = d > 1e-6 ? (dx * s.ax + dy * s.ay + dz * s.az) / d : 1,
      lat = d > 1e-6 ? (dx * s.sn + dy * s.cs) / d : 0,
      a = Math.acos(fw > 1 ? 1 : fw < -1 ? -1 : fw),
      hf = lat >= 0 ? s.hr : s.hl;
    if (a > hf + s.edge) return 0;
    if (a > hf - s.edge) {
      ang = (hf + s.edge - a) / (2 * s.edge);
      ang = ang * ang * (3 - 2 * ang);
    }
    if (s.gobo) ang *= goboT(s.gobo, Math.atan2(lat, fw) / s.lh);
  }
  const q = d / s.range,
    k = d / (s.range * 0.28);
  let I = ((s.power * ang) / (1 + k * k)) * (1 - q * q * q * q);
  if (occ.length) {
    I *= s.k > 1 ? areaT(s, px, py, occ, pz) : pointT(s, s.x, s.y, px, py, occ, s.z, pz);
    if (I < 1e-4) return 0;
  }
  return I;
}
function pointT(s, sx, sy, px, py, occ, zs, zp) {
  let t = 1;
  for (const c of occ) {
    const o = c.o;
    if (o === s.skip) continue;
    const u = crossT(sx, sy, px, py, o.x1, o.y1, o.x2, o.y2);
    if (u > 0 && Math.abs(zs + (zp - zs) * u - o.z) <= o.h / 2) {
      t *= c.t;
      if (t < 1e-4) return 0;
    }
  }
  return t;
}
/* Source étendue (softbox, grand panneau…) : on échantillonne plusieurs points de la source, donc les ombres des drapeaux deviennent douces */
function areaT(s, px, py, occ, pz) {
  const nx = -Math.sin(s.dir),
    ny = Math.cos(s.dir);
  let sum = 0;
  for (let i = 0; i < s.k; i++) {
    const f = (i / (s.k - 1) - 0.5) * s.sz;
    sum += pointT(s, s.x + nx * f, s.y + ny * f, px, py, occ, s.z, pz);
  }
  return sum / s.k;
}
/* ---------- Sets d'éclairage : studio noir, nuit (lune), jour (soleil) ---------- */
export const SETS = {
  studio: {
    n: 'Studio noir',
    amb: 0,
    ambK: 6500,
    sun: 0,
    az: 45,
    el: 45,
    cloud: 0,
    sunK: 5600,
    ambMax: 0.3,
    sunMax: 0,
    d: 'Pièce toute noire : aucune lumière parasite, tes projecteurs éclairent à leur vraie puissance.',
  },
  night: {
    n: 'Nuit (lune)',
    amb: 0.03,
    ambK: 12000,
    sun: 0.07,
    az: 35,
    el: 35,
    cloud: 0.15,
    sunK: 9500,
    ambMax: 0.2,
    sunMax: 0.5,
    d: "Extérieur de nuit : la lune éclaire d'en haut, très faible et froide, avec un peu de lueur ambiante. Tes projecteurs deviennent la lumière dominante.",
  },
  day: {
    n: 'Jour (soleil)',
    amb: 0.16,
    ambK: 10000,
    sun: 0.5,
    az: 60,
    el: 50,
    cloud: 0.1,
    sunK: 5600,
    ambMax: 1.2,
    sunMax: 3,
    d: 'Extérieur de jour : le soleil est très puissant et projette des ombres franches, le ciel remplit les ombres. Tes projecteurs servent surtout de débouchés ; un réflecteur argent renvoie le soleil.',
  },
};
export const mkSet = (m, az) => {
  const p = SETS[m];
  return {
    mode: m,
    amb: p.amb,
    ambK: p.ambK,
    sun: p.sun,
    az: az === undefined ? p.az : az,
    el: p.el,
    zr: 1.5,
    cloud: p.cloud,
    sunK: p.sunK,
  };
};
export const getSet = () =>
  app.plan.set && SETS[app.plan.set.mode] ? app.plan.set : (app.plan.set = mkSet('studio'));
/* Lumière ambiante + lumière directionnelle. Le ciel couvert transfère une part du soleil vers la lumière diffuse et agrandit la source (ombres douces). */
function getEnv() {
  const s = getSet(),
    c = Math.max(0, Math.min(1, s.cloud || 0)),
    direct = s.sun * (1 - 0.7 * c),
    a = s.amb + s.sun * 0.35 * c,
    ar = kelvin(s.ambK || 6500),
    d = s.az * RAD,
    spread = 0.005 + 0.04 * c + 0.35 * c * c;
  return {
    amb: [ar[0] * a, ar[1] * a, ar[2] * a],
    sun: direct,
    el: s.el === undefined ? SETS[s.mode].el : s.el,
    dx: Math.cos(d),
    dy: Math.sin(d),
    rgb: kelvin(s.sunK || 5600),
    spread,
    k: spread < 0.012 ? 1 : spread < 0.08 ? 5 : 7,
  };
}
const _sk = { skip: null };
/* transmission de la lumière directionnelle jusqu'au point (px,py) : rayon vers le soleil, plusieurs rayons si le ciel est couvert */
export function dirT(px, py, occ, e, skip, pz) {
  if (!occ.length) return 1;
  _sk.skip = skip || null;
  if (pz === undefined) pz = app.ZR;
  const F = 80,
    ux = -e.dx,
    uy = -e.dy,
    zs = pz + F * Math.tan(Math.max(3, e.el) * RAD);
  if (e.k === 1) return pointT(_sk, px + ux * F, py + uy * F, px, py, occ, zs, pz);
  const nx = -uy,
    ny = ux;
  let sum = 0;
  for (let i = 0; i < e.k; i++) {
    const f = (i / (e.k - 1) - 0.5) * 2 * F * e.spread;
    sum += pointT(_sk, px + ux * F + nx * f, py + uy * F + ny * f, px, py, occ, zs, pz);
  }
  return sum / e.k;
}
export function sources() {
  app.ZR = getSet().zr === undefined ? 1.5 : getSet().zr;
  const env = getEnv();
  app.lastEnv = env;
  const occ = app.objs.filter(isSeg).map(o => ({ o, t: o.kind === 'flag' ? o.trans : 0 }));
  const L = app.objs
    .filter(o => o.kind === 'light' && o.on !== false)
    .map(o => {
      const e = ef(o),
        s = mkSrc(o.x, o.y, o.rot, e.beam, e.range, e.power, e.soft, lrgb(o), e.sz);
      s.hl = s.half * (1 - e.cl);
      s.hr = s.half * (1 - e.cr);
      s.gobo = e.gobo;
      s.lh = e.lh;
      setZ(s, o.z, o.tilt);
      return s;
    })
    .filter(s => s.power > 0.001 && s.range > 0.05);
  const out = L.slice();
  app.reflE = new Map();
  for (const r of app.objs) {
    if (r.kind !== 'refl' || r.sub === 'black') continue;
    const [nx, ny, len] = normal(r),
      cx = (r.x1 + r.x2) / 2,
      cy = (r.y1 + r.y2) / 2;
    let E = 0,
      cr = 0,
      cg = 0,
      cb = 0,
      mx = 0,
      my = 0;
    for (const s of L) {
      const lx = s.x - cx,
        ly = s.y - cy,
        ld = Math.hypot(lx, ly) || 1,
        cos = (lx * nx + ly * ny) / ld;
      if (cos <= 0) continue;
      s.skip = r;
      const e = contrib(s, cx, cy, occ, r.z) * cos;
      s.skip = null;
      if (e <= 0) continue;
      E += e;
      cr += s.rgb[0] * e;
      cg += s.rgb[1] * e;
      cb += s.rgb[2] * e;
      const ix = -lx / ld,
        iy = -ly / ld,
        dn = ix * nx + iy * ny;
      mx += (ix - 2 * dn * nx) * e;
      my += (iy - 2 * dn * ny) * e;
    }
    if (env.sun > 0.0005) {
      const cs = -env.dx * nx - env.dy * ny;
      if (cs > 0) {
        const e = env.sun * dirT(cx, cy, occ, env, r, r.z) * cs;
        if (e > 0) {
          E += e;
          cr += env.rgb[0] * e;
          cg += env.rgb[1] * e;
          cb += env.rgb[2] * e;
          const dn = env.dx * nx + env.dy * ny;
          mx += (env.dx - 2 * dn * nx) * e;
          my += (env.dy - 2 * dn * ny) * e;
        }
      }
    }
    app.reflE.set(r.id, E);
    if (E < 0.003) continue;
    const P = RP[r.sub],
      dir = P.spec ? Math.atan2(my, mx) : Math.atan2(ny, nx);
    out.push(
      mkSrc(
        cx + nx * 0.06,
        cy + ny * 0.06,
        dir / RAD,
        P.beam,
        P.range,
        E * P.eff * Math.min(1.5, len),
        P.soft,
        [(cr / E) * P.tint[0], (cg / E) * P.tint[1], (cb / E) * P.tint[2]],
        len * (P.spec ? 0.4 : 0.9),
      ),
    );
    setZ(out[out.length - 1], r.z, 0);
  }
  app.lastSrc = out;
  app.lastOcc = occ;
  return { src: out, occ };
}
const FC = [
  [0, [0, 0, 16]],
  [0.1, [26, 35, 126]],
  [0.25, [0, 131, 143]],
  [0.4, [46, 125, 50]],
  [0.55, [192, 202, 51]],
  [0.7, [255, 143, 0]],
  [0.85, [213, 0, 0]],
  [1, [255, 255, 255]],
];
export function fcol(v) {
  for (let i = 1; i < FC.length; i++)
    if (v <= FC[i][0]) {
      const [a, ca] = FC[i - 1],
        [b, cb] = FC[i],
        t = (v - a) / (b - a);
      return ca.map((c, j) => c + (cb[j] - c) * t);
    }
  return [255, 255, 255];
}
export function lightmap(step) {
  const gw = Math.ceil(app.W / step),
    gh = Math.ceil(app.H / step),
    n = gw * gh;
  if (LM.width !== gw || LM.height !== gh) {
    LM.width = gw;
    LM.height = gh;
  }
  if (!app.acc || app.acc.length !== n * 3) app.acc = new Float32Array(n * 3);
  else app.acc.fill(0);
  const { src, occ } = sources();
  for (const s of src) {
    const [sx, sy] = w2s(s.x, s.y),
      rp = s.range * view.s;
    const x0 = Math.max(0, Math.floor((sx - rp) / step)),
      x1 = Math.min(gw - 1, Math.ceil((sx + rp) / step));
    const y0 = Math.max(0, Math.floor((sy - rp) / step)),
      y1 = Math.min(gh - 1, Math.ceil((sy + rp) / step));
    for (let gy = y0; gy <= y1; gy++) {
      const wy = ((gy + 0.5) * step - app.H / 2) / view.s + view.y;
      for (let gx = x0; gx <= x1; gx++) {
        const I = contrib(s, ((gx + 0.5) * step - app.W / 2) / view.s + view.x, wy, occ);
        if (I > 0) {
          const k = (gy * gw + gx) * 3;
          app.acc[k] += I * s.rgb[0];
          app.acc[k + 1] += I * s.rgb[1];
          app.acc[k + 2] += I * s.rgb[2];
        }
      }
    }
  }
  const env = app.lastEnv,
    hasA = env.amb[0] + env.amb[1] + env.amb[2] > 0,
    hasS = env.sun > 0.0005;
  if (hasA || hasS)
    for (let gy = 0; gy < gh; gy++) {
      const wy = ((gy + 0.5) * step - app.H / 2) / view.s + view.y;
      for (let gx = 0; gx < gw; gx++) {
        let r = env.amb[0],
          g = env.amb[1],
          b = env.amb[2];
        if (hasS) {
          const t = dirT(((gx + 0.5) * step - app.W / 2) / view.s + view.x, wy, occ, env);
          if (t > 0) {
            const q = env.sun * t;
            r += q * env.rgb[0];
            g += q * env.rgb[1];
            b += q * env.rgb[2];
          }
        }
        const k = (gy * gw + gx) * 3;
        app.acc[k] += r;
        app.acc[k + 1] += g;
        app.acc[k + 2] += b;
      }
    }
  const img = lctx.createImageData(gw, gh),
    d = img.data,
    tm = v => 1 - Math.exp(-v * 1.3);
  for (let i = 0; i < n; i++) {
    const r = app.acc[i * 3],
      g = app.acc[i * 3 + 1],
      b = app.acc[i * 3 + 2],
      p = i * 4;
    if (opt.fc) {
      const c = fcol(tm(0.3 * r + 0.59 * g + 0.11 * b));
      d[p] = c[0];
      d[p + 1] = c[1];
      d[p + 2] = c[2];
    } else {
      d[p] = tm(r) * 255;
      d[p + 1] = tm(g) * 255;
      d[p + 2] = tm(b) * 255;
    }
    d[p + 3] = 255;
  }
  lctx.putImageData(img, 0, 0);
  return [gw * step, gh * step];
}
