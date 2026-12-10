import { app } from '../state.js';
import { $, esc, store } from '../utils.js';
import { BASE_LIGHTS } from '../data/fixtures.js';
import { MODS, RCOL, REFLS } from '../data/modifiers.js';
import { cv } from '../canvas.js';
import { css, hexRgb, kelvin } from '../lighting/color.js';
import { s2w } from '../geometry.js';
import { schedule } from '../render/draw2d.js';
import { create, tplById } from '../scene/create.js';
import { setTool, snapP } from './tools.js';
import { commit } from '../scene/history.js';
import { renderProps } from './props.js';

/* ---------- Bibliothèque ---------- */
let q = '';
export function renderLib() {
  const m = s => !q || s.toLowerCase().includes(q);
  const item = (id, name, dot, info, del, tip) =>
    m(name)
      ? `<button class="it${app.pending === id ? ' on' : ''}" draggable="true" data-id="${id}" title="${esc(tip || '')}"><i style="background:${dot}"></i>${esc(name)}<small>${esc(info)}</small>${del ? `<span class="del" data-del="${id}" title="Supprimer ce type">×</span>` : ''}</button>`
      : '';
  const cats = [...new Set(BASE_LIGHTS.map(l => l.cat))];
  let h = `<input class="search" id="q" placeholder="Rechercher…" value="${esc(q)}" aria-label="Rechercher dans la bibliothèque"><h2>Projecteurs</h2>`;
  for (const c of cats) {
    const it = BASE_LIGHTS.filter(l => l.cat === c)
      .map(l =>
        item(
          'L:' + l.id,
          l.name,
          css(l.gel ? hexRgb(l.gel) : kelvin(l.kelvin)),
          l.note || (l.beam >= 360 ? '360°' : l.beam + '°'),
          0,
          l.desc,
        ),
      )
      .join('');
    if (it) h += `<div class="cat">${c}</div>` + it;
  }
  if (app.custom.length)
    h +=
      `<h2>Mes types</h2>` +
      app.custom
        .map(l =>
          item(
            'C:' + l.id,
            l.name,
            css(l.gel ? hexRgb(l.gel) : kelvin(l.kelvin)),
            l.beam >= 360 ? '360°' : l.beam + '°',
            1,
          ),
        )
        .join('');
  h +=
    `<h2>Caméra & comédiens</h2>` +
    item('S:0', 'Caméra', '#ff4d5e', '') +
    item('S:1', 'Comédien', '#4da3ff', '');
  h +=
    `<h2>Drapeaux & diffusion</h2>` +
    MODS.map((t, i) =>
      item(
        'M:' + i,
        t.name,
        t.sub === 'diff' ? '#f2f4f7' : t.sub === 'net' ? '#8e96a3' : t.sub === 'wall' ? '#5b616c' : '#000',
        t.trans ? Math.round(t.trans * 100) + ' %' : '',
      ),
    ).join('');
  h += `<h2>Réflecteurs</h2>` + REFLS.map((t, i) => item('R:' + i, t.name, RCOL[t.sub], '')).join('');
  $('#lib').innerHTML = h;
  const qi = $('#q');
  qi.oninput = () => {
    q = qi.value.toLowerCase();
    renderLib();
    const n = $('#q');
    n.focus();
    n.setSelectionRange(n.value.length, n.value.length);
  };
}
$('#lib').addEventListener('click', e => {
  const d = e.target.closest('[data-del]');
  if (d) {
    app.custom = app.custom.filter(l => 'C:' + l.id !== d.dataset.del);
    store('pdf_types', app.custom);
    renderLib();
    return;
  }
  const b = e.target.closest('.it');
  if (!b) return;
  app.pending = app.pending === b.dataset.id ? null : b.dataset.id;
  setTool('select', true);
  renderLib();
});
$('#lib').addEventListener('dragstart', e => {
  const b = e.target.closest('.it');
  if (b) e.dataTransfer.setData('text/plain', b.dataset.id);
});
cv.addEventListener('dragover', e => e.preventDefault());
cv.addEventListener('drop', e => {
  e.preventDefault();
  const t = tplById(e.dataTransfer.getData('text/plain'));
  if (!t) return;
  const r = cv.getBoundingClientRect(),
    [x, y] = snapP(s2w(e.clientX - r.left, e.clientY - r.top));
  app.ms = [];
  app.sel = create(t, x, y);
  commit();
  renderProps();
  schedule();
});
