import { app } from '../state.js';
import { esc, f2 } from '../utils.js';
import { GOBOS, GRIDS, HEADS, LENSES, LENSN, WATTS, canGrid, fmtW } from '../data/fixtures.js';
import { ef, hardActors, hardRef } from '../lighting/fixture.js';
import {
  ALLFIX,
  PRIMES,
  SENSGROUPS,
  TELES,
  ZOOMS,
  crop,
  fmtX,
  fov,
  fovV,
  sensOf,
  zoomOf,
} from '../data/cameras.js';
import { isSeg } from '../geometry.js';
import { schedule } from '../render/draw2d.js';
import { commit } from '../scene/history.js';
import { renderProps } from './props.js';

export function hardHTML(o) {
  const r = hardRef(o),
    e = ef(o),
    acts = hardActors(o);
  return `<div class="hard"><div class="hh"><span>Dureté de la lumière</span><b style="color:${r.color}">${r.word} · ${r.pct} %</b></div>
  <div class="hbar"><i style="left:${r.pct}%"></i></div><div class="hend"><span>Douce</span><span>Dure</span></div>
  <p class="note">Source apparente d'environ ${f2(e.sz)} m, vue à 2 m.${o.grid && canGrid(o) ? " Le nid d'abeille durcit la lumière." : ''}</p>
  ${acts.map(a => `<div class="kv"><span>${esc(a.name)} · ${f2(a.d)} m</span><b style="color:${a.state ? 'var(--mute)' : a.color}">${a.state || a.word + ' · ' + a.pct + ' %'}${a.diff && !a.state ? ' (diffusée)' : ''}</b></div>`).join('')}</div>`;
}
export function optRows(o) {
  let h = '';
  if (o.head)
    h += `<div class="row"><label for="p_head">Optique</label><select id="p_head" data-k="head">${Object.entries(
      HEADS,
    )
      .map(([k, v]) => `<option value="${k}" ${o.head === k ? 'selected' : ''}>${v.n}</option>`)
      .join('')}</select></div>
  `;
  if (o.head === 'spot')
    h +=
      `<div class="row"><label for="p_lens">Lentille</label><select id="p_lens" data-k="lens">${LENSES.map(l => `<option value="${l}" ${o.lens === l ? 'selected' : ''}>${LENSN[l]}</option>`).join('')}</select></div>
  <div class="row"><label for="p_gobo">Découpe (gobo)</label><select id="p_gobo" data-k="gobo">${Object.entries(
    GOBOS,
  )
    .map(([k, v]) => `<option value="${k}" ${(o.gobo || '') === k ? 'selected' : ''}>${v}</option>`)
    .join('')}</select></div>` +
      rng('cutL', 'Volet gauche (pare-soleil)', o.cutL || 0, 0, 90, 1, ' %') +
      rng('cutR', 'Volet droit (pare-soleil)', o.cutR || 0, 0, 90, 1, ' %') +
      `<p class="note">Les volets coupent le faisceau à gauche ou à droite, vu depuis le spot. La découpe est projetée sur toute la lentille ; le curseur d'ouverture joue le rôle d'iris.</p>`;
  if (o.watt > 0)
    h += `<div class="row"><label for="p_watt">Puissance de la lampe (watts)</label><input type="number" id="p_watt" data-k="watt" min="1" max="10000" step="1" value="${o.watt}"><div class="chips">${(o.wl || WATTS).map(w => `<button class="tb${o.watt === w ? ' on' : ''}" data-w="${w}">${fmtW(w).replace(' ', ' ')}</button>`).join('')}</div></div>`;
  if (canGrid(o)) {
    h += `<div class="row"><label for="p_grid">Nid d'abeille</label><select id="p_grid" data-k="grid"><option value="0">Aucun</option>${GRIDS.map(g => `<option value="${g.a}" ${o.grid === g.a ? 'selected' : ''}>Grille ${g.a}°</option>`).join('')}</select></div>`;
    const g = GRIDS.find(x => x.a === o.grid);
    if (g)
      h += `<p class="note">Faisceau limité à ${Math.min(o.beam, g.a)}°, bords plus nets, ${Math.round((1 - g.t) * 100)} % de lumière en moins.</p>`;
  }
  return h;
}
export function camInfo(o) {
  const sn = sensOf(o),
    c = crop(sn),
    w3 = (3 * sn.w) / o.focal;
  return `<div class="kv"><span>Capteur</span><b>${String(sn.w).replace('.', ',')} × ${String(sn.h).replace('.', ',')} mm</b></div>
 <div class="kv"><span>Facteur de recadrage</span><b>×${fmtX(c)}</b></div>
 <div class="kv"><span>Focale équivalente plein format</span><b>${Math.round(o.focal * c)} mm</b></div>
 <div class="kv"><span>Angle de champ horizontal</span><b>${f2(fov(o))}°</b></div>
 <div class="kv"><span>Angle de champ vertical</span><b>${f2(fovV(o))}°</b></div>
 <div class="kv"><span>Largeur filmée à 3 m</span><b>${f2(w3)} m</b></div>`;
}
export function heightRows(o) {
  let h = '';
  if (o.kind === 'light' || o.kind === 'camera')
    h +=
      rng('z', o.kind === 'light' ? 'Hauteur du projecteur' : 'Hauteur de la caméra', o.z, 0, 8, 0.05, ' m') +
      rng('tilt', 'Inclinaison (+ vers le bas)', o.tilt, -90, 90, 1, '°') +
      (app.objs.some(a => a.kind === 'actor')
        ? `<div class="btns" style="margin-top:0"><button class="tb" data-act="aim">Viser le comédien</button></div>`
        : '');
  else if (isSeg(o))
    h +=
      rng('z', 'Hauteur du centre', o.z, 0, 6, 0.05, ' m') +
      rng('h', 'Hauteur du panneau', o.h, 0.2, 6, 0.05, ' m');
  else if (o.kind === 'actor') h += rng('h', 'Taille', o.h, 0.5, 2.2, 0.01, ' m');
  return h;
}
export function camPanel(o) {
  const z = zoomOf(o),
    fixed = !z && ALLFIX.includes(o.focal);
  const sens = SENSGROUPS.map(
    ([g, l]) =>
      `<optgroup label="${esc(g)}">${l.map(([id, n, w, h]) => `<option value="${id}" ${o.sensor === id ? 'selected' : ''}>${esc(n)} (${w}×${h})</option>`).join('')}</optgroup>`,
  ).join('');
  const optF = l =>
    l.map(f => `<option value="f${f}" ${fixed && o.focal === f ? 'selected' : ''}>${f} mm</option>`).join('');
  const lens = `${!z && !fixed ? `<option value="c" selected>${o.focal} mm (ancien réglage)</option>` : ''}<optgroup label="Focales fixes">${optF(PRIMES)}</optgroup><optgroup label="Téléobjectifs fixes">${optF(TELES)}</optgroup><optgroup label="Zooms">${ZOOMS.map(([a, b]) => `<option value="z${a}-${b}" ${o.zoom === a + '-' + b ? 'selected' : ''}>Zoom ${a}–${b} mm</option>`).join('')}</optgroup>`;
  let h = `<div class="row"><label for="p_sensor">Capteur</label><select id="p_sensor" data-k="sensor">${sens}</select></div>
  <div class="row"><label for="p_lens">Objectif</label><select id="p_lens" data-cam="lens">${lens}</select></div>`;
  if (z)
    h +=
      rng('focal', 'Focale du zoom', o.focal, z[0], z[1], 1, ' mm') +
      `<div class="btns" style="margin-top:0"><button class="tb" data-cz="min">${z[0]} mm</button><button class="tb" data-cz="mid">${Math.round((z[0] + z[1]) / 2)} mm</button><button class="tb" data-cz="max">${z[1]} mm</button></div>`;
  else
    h += `<div class="btns" style="margin-top:0"><button class="tb" data-cstep="-1" title="Focale fixe précédente">◀ Plus large</button><button class="tb" data-cstep="1" title="Focale fixe suivante">Plus serré ▶</button></div>`;
  return h + `<div id="caminfo">${camInfo(o)}</div>` + rotF(o) + heightRows(o);
}
const stepFocal = (f, d) => {
  const i = ALLFIX.indexOf(f);
  if (i >= 0) return ALLFIX[Math.max(0, Math.min(ALLFIX.length - 1, i + d))];
  if (d > 0) return ALLFIX.find(x => x > f) || ALLFIX[ALLFIX.length - 1];
  const l = ALLFIX.filter(x => x < f);
  return l.length ? l[l.length - 1] : ALLFIX[0];
};
export function bindCam(P, o) {
  const done = () => {
    commit();
    renderProps();
    schedule();
  };
  const sel = P.querySelector('[data-cam=lens]');
  if (sel)
    sel.onchange = () => {
      const v = sel.value;
      if (v === 'c') return;
      if (v[0] === 'f') {
        o.zoom = '';
        o.focal = +v.slice(1);
      } else {
        const [a, b] = v.slice(1).split('-').map(Number);
        o.zoom = a + '-' + b;
        o.focal = Math.min(b, Math.max(a, o.focal));
      }
      done();
    };
  P.querySelectorAll('[data-cstep]').forEach(
    b =>
      (b.onclick = () => {
        o.focal = stepFocal(o.focal, +b.dataset.cstep);
        o.zoom = '';
        done();
      }),
  );
  P.querySelectorAll('[data-cz]').forEach(
    b =>
      (b.onclick = () => {
        const z = zoomOf(o);
        o.focal =
          b.dataset.cz === 'min' ? z[0] : b.dataset.cz === 'max' ? z[1] : Math.round((z[0] + z[1]) / 2);
        done();
      }),
  );
}
/* ---------- Panneau propriétés ---------- */
export const rng = (k, l, v, min, max, st, unit) =>
  `<div class="row"><label for="p_${k}">${l}<output id="o_${k}">${f2(v)}${unit || ''}</output></label><input type="range" id="p_${k}" data-k="${k}" min="${min}" max="${max}" step="${st}" value="${v}"></div>`;
export const txt = (k, l, v) =>
  `<div class="row"><label for="p_${k}">${l}</label><input type="text" id="p_${k}" data-k="${k}" value="${esc(v)}"></div>`;
export const rotF = o => rng('rot', 'Orientation', o.rot, -180, 180, 1, '°');
