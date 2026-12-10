import { app } from '../state.js';
import { BASE_LIGHTS } from '../data/fixtures.js';
import { fixHead, mig3 } from '../lighting/fixture.js';
import { MODS, REFLS, SCENE } from '../data/modifiers.js';

/* ---------- Création ---------- */
export function create(t, x, y) {
  const o = { id: app.nid++ };
  if (t.kind === 'camera') {
    const n = app.objs.filter(o => o.kind === 'camera').length;
    Object.assign(o, {
      kind: 'camera',
      name: 'Cam ' + 'ABCDEFGH'[n % 8],
      x,
      y,
      rot: 0,
      focal: 35,
      zoom: '',
      sensor: 's35',
    });
  } else if (t.kind === 'actor')
    Object.assign(o, { kind: 'actor', name: 'Comédien', x, y, rot: 180, color: '#4da3ff' });
  else if (t.kind === 'flag' || t.kind === 'refl')
    Object.assign(
      o,
      { kind: t.kind, sub: t.sub, name: t.name, x1: x - t.len / 2, y1: y, x2: x + t.len / 2, y2: y },
      t.kind === 'flag' ? { trans: t.trans } : { flip: false },
    );
  else
    Object.assign(o, {
      kind: 'light',
      type: t.id,
      icon: t.icon,
      name: t.name,
      x,
      y,
      rot: 0,
      beam: t.beam,
      lm: t.lm || 1,
      dim: 100,
      pw: t.watt ? 0 : t.power || 0,
      rg: t.watt ? 0 : t.range || 0,
      kelvin: t.kelvin,
      gel: t.gel || '',
      soft: t.soft,
      on: true,
      head: t.head || '',
      watt: t.watt || 0,
      fam: t.fam || '',
      grid: t.grid || 0,
      canGrid: t.canGrid !== false,
      auto: t.name,
      kmin: t.kmin || 0,
      kmax: t.kmax || 0,
      rgb: !!t.rgb,
      len: t.len || 0,
      wl: t.wl || null,
      sz: t.sz || 0,
      lens: t.lens || 0,
      gobo: t.gobo || '',
      cutL: t.cutL || 0,
      cutR: t.cutR || 0,
    });
  fixHead(o);
  mig3(o);
  app.objs.push(o);
  return o;
}
export function mkArrow(sub, x, y) {
  const o = {
    id: app.nid++,
    kind: 'arrow',
    sub,
    name: sub === 'cam' ? 'Travelling' : 'Déplacement',
    color: sub === 'cam' ? '#ff4d5e' : '#4da3ff',
    dashed: sub === 'actor',
    x1: x,
    y1: y,
    x2: x,
    y2: y,
    cx: x,
    cy: y,
  };
  app.objs.push(o);
  return o;
}
export function tplById(id) {
  const [p, k] = id.split(':');
  if (p === 'L') return BASE_LIGHTS.find(l => l.id === k);
  if (p === 'C') return app.custom.find(l => l.id === k);
  if (p === 'M') return MODS[k];
  if (p === 'R') return REFLS[k];
  return SCENE[k];
}
