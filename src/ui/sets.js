import { app } from '../state.js';
import { $, esc, f2 } from '../utils.js';
import { SETS, getSet, mkSet } from '../lighting/engine.js';
import { schedule } from '../render/draw2d.js';
import { renderLib } from './library.js';
import { setSel } from '../scene/selection.js';
import { commit } from '../scene/history.js';
import { renderProps } from './props.js';

/* ---------- Sets : barre d'outils et réglages ---------- */
export function renderSets() {
  const m = getSet().mode;
  $('#sets').innerHTML = Object.keys(SETS)
    .map(
      k =>
        `<button class="tb${k === m ? ' on' : ''}" data-set="${k}" title="${esc(SETS[k].d)}">${SETS[k].n}</button>`,
    )
    .join('');
  $('#sets')
    .querySelectorAll('[data-set]')
    .forEach(b => (b.onclick = () => applySet(b.dataset.set)));
}
function applySet(m) {
  const cur = getSet(),
    dir = cur.mode !== 'studio' && m !== 'studio';
  app.plan.set = mkSet(m, dir ? cur.az : undefined);
  setSel([]);
  commit();
  renderLib();
  renderProps();
  schedule();
}
const f3 = v => String(Math.round(v * 1000) / 1000).replace('.', ',');
const srow = (k, l, v, min, max, st, fmt) =>
  `<div class="row"><label for="s_${k}">${l}<output id="so_${k}">${fmt(v)}</output></label><input type="range" id="s_${k}" data-s="${k}" min="${min}" max="${max}" step="${st}" value="${v}"></div>`;
const SFMT = {
  amb: f3,
  sun: f3,
  az: v => Math.round(v) + '°',
  el: v => Math.round(v) + '°',
  zr: v => f2(v) + ' m',
  cloud: v => Math.round(v) + ' %',
  sunK: v => Math.round(v) + ' K',
};
export function setPanel() {
  const s = getSet(),
    P = SETS[s.mode],
    m = s.mode,
    night = m === 'night';
  let h =
    `<h2>Set d'éclairage : ${P.n}</h2><p class="note" style="margin-top:0">${P.d}</p>` +
    srow('amb', 'Lumière ambiante', s.amb, 0, P.ambMax, 0.005, f3) +
    srow('zr', 'Hauteur de lecture de la lumière', s.zr === undefined ? 1.5 : s.zr, 0, 3, 0.05, SFMT.zr);
  if (m !== 'studio')
    h +=
      srow('sun', night ? 'Intensité de la lune' : 'Intensité du soleil', s.sun, 0, P.sunMax, 0.01, f3) +
      srow('az', 'Direction de la lumière', s.az, -180, 180, 1, SFMT.az) +
      srow(
        'el',
        night ? 'Hauteur de la lune' : 'Hauteur du soleil',
        s.el === undefined ? P.el : s.el,
        5,
        90,
        1,
        SFMT.el,
      ) +
      srow('cloud', 'Ciel couvert (ombres douces)', Math.round(s.cloud * 100), 0, 100, 1, SFMT.cloud) +
      srow(
        'sunK',
        night ? 'Température de la lune' : 'Température du soleil',
        s.sunK,
        2500,
        12000,
        100,
        SFMT.sunK,
      );
  h += `<div class="btns"><button class="tb" data-sact="reset">Valeurs d'origine du set</button></div>`;
  if (m !== 'studio')
    h += `<p class="note">La hauteur de lecture est le plan où la lumière est mesurée sur la carte (visage ≈ 1,5 m, sol = 0).</p><p class="note">La direction est celle du trajet de la lumière (0° vers la droite, 90° vers le bas). Les drapeaux, floppys et murs du plan portent leur ombre.</p>`;
  return h;
}
export function bindSet(P) {
  P.querySelectorAll('[data-s]').forEach(el => {
    const k = el.dataset.s;
    el.addEventListener('input', () => {
      const s = getSet(),
        v = +el.value;
      s[k] = k === 'cloud' ? v / 100 : v;
      $('#so_' + k).textContent = SFMT[k](v);
      schedule();
    });
    el.addEventListener('change', () => commit());
  });
  P.querySelectorAll('[data-sact=reset]').forEach(
    b =>
      (b.onclick = () => {
        const m = getSet().mode;
        app.plan.set = mkSet(m);
        commit();
        renderProps();
        schedule();
      }),
  );
}
