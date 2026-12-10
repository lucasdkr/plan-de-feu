import { app } from '../state.js';
import { $, store } from '../utils.js';
import { migrate } from '../lighting/fixture.js';
import { hist, view } from '../state.js';
import { SETS, mkSet } from '../lighting/engine.js';
import { schedule } from '../render/draw2d.js';
import { setSel } from './selection.js';
import { renderProps } from '../ui/props.js';

/* ---------- Historique & sauvegarde ---------- */
export const snap = () =>
  JSON.stringify({ title: app.plan.title, objs: app.objs, set: app.plan.set || null });
export function commit() {
  const s = snap();
  if (hist[hist.length - 1] !== s) {
    hist.push(s);
    if (hist.length > 100) hist.shift();
  }
  store('pdf_plan', { title: app.plan.title, objs: app.objs, view, set: app.plan.set || null });
}
export function setData(d, keepHist) {
  app.objs = Array.isArray(d.objs) ? d.objs : [];
  app.objs.forEach(migrate);
  app.plan.title = d.title || 'Plan sans titre';
  app.plan.set = d.set && SETS[d.set.mode] ? Object.assign(mkSet(d.set.mode), d.set) : null;
  if (app.plan.set && app.plan.set.mode === 'day' && app.plan.set.amb === 0.28 && app.plan.set.sun === 1) {
    app.plan.set.amb = SETS.day.amb;
    app.plan.set.sun = SETS.day.sun;
  }
  /* anciennes valeurs de départ, trop claires */ app.nid =
    app.objs.reduce((m, o) => Math.max(m, +o.id || 0), 0) + 1;
}
export function undo() {
  if (hist.length < 2) return;
  hist.pop();
  const id = app.sel && app.sel.id,
    ids = app.ms.map(o => o.id);
  setData(JSON.parse(hist[hist.length - 1]));
  setSel(app.sel ? app.objs.filter(o => o.id === id) : app.objs.filter(o => ids.includes(o.id)));
  store('pdf_plan', { title: app.plan.title, objs: app.objs, view, set: app.plan.set || null });
  renderProps();
  schedule();
}
$('#bUndo').onclick = undo;
