import { app } from '../state.js';
import { RAD } from '../utils.js';
import { BASE_LIGHTS, GRIDS, HEADS, LENSES, canGrid, fmtW } from '../data/fixtures.js';
import { angDiff, blocksRay, isSeg } from '../geometry.js';

/* Valeurs réellement émises : la grille nid d'abeille limite l'angle, durcit le bord et retire de la lumière */
function calc(o) {
  const h = HEADS[o.head] || { eff: 1, rk: 1 },
    d = Math.max(0, Math.min(100, o.dim ?? 100)) / 100,
    lg =
      o.head === 'spot'
        ? Math.sqrt(36 / (o.lens || 36))
        : 1; /* lentille 19° = lumière plus concentrée donc plus de portée */
  if (o.watt > 0) {
    const s = Math.sqrt((o.watt * (o.lm || 1)) / 650);
    return { power: 0.7 * s * h.eff * d * lg, range: 9 * s * h.rk * Math.sqrt(d) * lg };
  }
  return { power: (o.pw || 0) * h.eff * d * lg, range: (o.rg || 0) * h.rk * Math.sqrt(d) * lg };
}
/* Dureté : plus la source paraît grande vue du sujet, plus la lumière est douce. Taille apparente (m) = taille de l'optique, qui croît un peu avec la puissance,
   réduite par le nid d'abeille, un peu plus petite quand le faisceau est serré. Dureté = 1/(1+(taille/distance/0,25)^1,3) : 1 = très dure, 0 = très douce. */
const hardness = (z, d) => 1 / (1 + Math.pow(z / Math.max(0.3, d) / 0.25, 1.3));
function srcSize(o, bm, g) {
  const h = HEADS[o.head];
  let z = h && o.watt > 0 ? h.sz * Math.min(1.4, Math.max(0.7, Math.pow(o.watt / 300, 0.22))) : o.sz || 0.3;
  if (g) z *= g.h;
  return z * (0.8 + 0.4 * Math.min(1, bm / 120));
}
export function ef(o) {
  const c = calc(o),
    g = canGrid(o) && GRIDS.find(x => x.a === o.grid),
    bm = g ? Math.min(o.beam, g.a) : o.beam,
    sz = srcSize(o, bm, g);
  const sp = o.head === 'spot';
  return {
    beam: bm,
    sz,
    soft: Math.min(1, (1 - hardness(sz, 2)) * 1.3),
    power: g ? c.power * g.t : c.power,
    range: g ? c.range * Math.sqrt(g.t) : c.range,
    gobo: sp ? o.gobo || '' : '',
    lh: sp ? ((o.lens || 36) / 2) * RAD : 0,
    cl: sp ? Math.min(0.9, (o.cutL || 0) / 100) : 0,
    cr: sp ? Math.min(0.9, (o.cutR || 0) / 100) : 0,
  };
}
const hw = H =>
  H >= 0.8 ? 'Très dure' : H >= 0.62 ? 'Dure' : H >= 0.42 ? 'Moyenne' : H >= 0.25 ? 'Douce' : 'Très douce';
const hc = H => `hsl(${Math.round(210 - 205 * H)} 80% 60%)`;
export function hardRef(o) {
  const H = hardness(ef(o).sz, 2);
  return { H, pct: Math.round(H * 100), word: hw(H), color: hc(H) };
}
/* dureté réelle sur chaque comédien : distance, cadre de diffusion en travers (la source devient plus grande), drapeau qui bloque, hors faisceau */
export function hardActors(o) {
  const e = ef(o),
    half = e.beam >= 360 ? Math.PI : (e.beam / 2) * RAD,
    res = [];
  for (const a of app.objs) {
    if (a.kind !== 'actor') continue;
    const dx = a.x - o.x,
      dy = a.y - o.y,
      d = Math.hypot(dx, dy);
    let z = e.sz,
      state = '';
    if (d > e.range || (half < Math.PI && Math.abs(angDiff(Math.atan2(dy, dx), o.rot * RAD)) > half))
      state = 'hors du faisceau';
    for (const f of app.objs) {
      if (!isSeg(f) || !blocksRay(f, o.x, o.y, o.z, a.x, a.y, (a.h || 1.75) - 0.15)) continue;
      if (f.kind === 'flag' && f.sub === 'diff') z = Math.max(z, Math.hypot(f.x2 - f.x1, f.y2 - f.y1) * 0.9);
      else if (!(f.kind === 'flag' && f.sub === 'net')) state = 'bloquée';
    }
    const H = hardness(z, d);
    res.push({
      name: a.name,
      d,
      state,
      H,
      pct: Math.round(H * 100),
      word: hw(H),
      color: hc(H),
      diff: z > e.sz + 1e-6,
    });
  }
  return res;
}
function reName(o) {
  if (o.fam && o.name === o.auto) {
    o.name = o.auto = o.fam + ' ' + fmtW(o.watt);
  }
}
export function applyHead(o, h) {
  const b = HEADS[h];
  if (!b) return;
  o.head = h;
  o.beam = b.beam;
  o.soft = b.soft;
  o.icon = b.icon;
  if (h === 'lantern' || h === 'spot') o.grid = 0;
  if (h === 'spot') {
    o.lens = LENSES.includes(o.lens) ? o.lens : 36;
    o.beam = o.lens;
  }
  reName(o);
}
export function applyWatt(o, w) {
  if (!(w > 0)) return;
  o.watt = Math.min(10000, w);
  reName(o);
}
export function fixHead(o) {
  if (o.head === 'projector') {
    o.head = 'spot';
    o.lens = LENSES.reduce((a, l) => (Math.abs(l - o.beam) < Math.abs(a - o.beam) ? l : a), 36);
    if (o.beam > o.lens) o.beam = o.lens;
  }
}
export function mig3(o) {
  if (o.kind === 'light' || o.kind === 'camera') {
    if (o.z === undefined) o.z = 1.5;
    if (o.tilt === undefined) o.tilt = 0;
  } else if (o.kind === 'actor') {
    if (o.h === undefined) o.h = 1.75;
  } else if (o.kind === 'flag' || o.kind === 'refl') {
    if (o.z === undefined) o.z = 1.5;
    if (o.h === undefined) o.h = o.kind === 'refl' ? 1.2 : o.sub === 'wall' ? 3 : 2.4;
  }
}
export function migrate(o) {
  mig3(o);
  if (o.kind !== 'light') return;
  fixHead(o);
  const t = BASE_LIGHTS.find(l => l.id === o.type);
  if (o.sz === undefined)
    o.sz = t && t.sz ? t.sz : o.len ? o.len * 0.5 : o.type === 'tube' || o.type === 'rgb' ? 0.6 : 0;
  if (t && t.head && !o.head && o.canGrid !== false && o.type === 'panel') {
    o.head = t.head;
    o.fam = t.fam;
    o.auto = o.auto || t.name;
  }
  if (o.dim !== undefined) return;
  if (o.head === undefined) {
    o.head = t ? t.head || '' : '';
    o.fam = t ? t.fam || '' : '';
    o.canGrid = t ? t.canGrid !== false : true;
    o.auto = t ? t.name : '';
    o.grid = o.grid || 0;
  }
  o.dim = 100;
  o.lm = t ? t.lm || 1 : 1;
  if (!(o.watt > 0) && t && t.watt) o.watt = t.watt;
  if (!(o.watt > 0)) {
    o.watt = 0;
    o.pw = o.power || 0;
    o.rg = o.range || 0;
  }
  delete o.power;
  delete o.range;
}
