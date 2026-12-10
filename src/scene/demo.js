import { app } from '../state.js';
import { RAD } from '../utils.js';
import { BASE_LIGHTS } from '../data/fixtures.js';
import { applyHead, applyWatt } from '../lighting/fixture.js';
import { MODS, REFLS, SCENE } from '../data/modifiers.js';
import { view } from '../state.js';
import { create, mkArrow } from './create.js';

/* ---------- Exemple ---------- */
export function demo() {
  app.objs = [];
  app.nid = 1;
  app.sel = null;
  app.ms = [];
  app.plan = { title: 'Interview assise', demo: true };
  view.x = 0;
  view.y = 0;
  const L = id => BASE_LIGHTS.find(l => l.id === id);
  const a = create(SCENE[1], 0, 0);
  a.name = 'Invité';
  a.rot = 180;
  const c = create(SCENE[0], -3.2, 0.3);
  c.rot = -5;
  c.focal = 50;
  c.z = 1.3;
  const k = create(L('cob300'), -1.8, -1.9);
  applyHead(k, 'softbox');
  k.name = 'Key';
  k.rot = 46;
  k.z = 2.1;
  const b = create(L('fr2k'), 2.3, -1.7);
  applyWatt(b, 650);
  b.name = 'Contre';
  b.rot = 144;
  b.dim = 80;
  b.z = 2.6;
  const p = create(L('prac'), 2.7, 1.6);
  p.name = 'Lampe déco';
  p.z = 0.9;
  const r = create(REFLS[0], -1.2, 1.5);
  Object.assign(r, { x1: -1.59, y1: 1.19, x2: -0.81, y2: 1.81, flip: true, name: 'Fill rebond' });
  const f = create(MODS[0], 0, 0);
  Object.assign(f, { x1: -0.7, y1: -2.5, x2: -0.1, y2: -2.0, name: 'Drapeau' });
  const w = create(MODS[4], 0, 0);
  Object.assign(w, { x1: 3.6, y1: -3, x2: 3.6, y2: 3, name: 'Fond' });
  const aim = o => {
    const dx = a.x - o.x,
      dy = a.y - o.y;
    o.rot = Math.round(Math.atan2(dy, dx) / RAD);
    o.tilt = Math.round(Math.atan2(o.z - (a.h - 0.15), Math.hypot(dx, dy)) / RAD);
  };
  aim(k);
  aim(b);
  c.tilt = 0;
  const m = mkArrow('cam', -3.6, 1.6);
  Object.assign(m, { x2: -3.6, y2: -1, cx: -4.3, cy: 0.3, name: 'Travelling' });
  const m2 = mkArrow('actor', 1.4, 2.4);
  Object.assign(m2, { x2: 0.3, y2: 0.6, cx: 1.3, cy: 1.2, name: 'Entrée' });
}
