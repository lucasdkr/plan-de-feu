import { app } from '../state.js';
import { $, esc, store } from '../utils.js';
import { cv } from '../canvas.js';
import { getSet } from '../lighting/engine.js';
import { draw, schedule } from '../render/draw2d.js';
import { renderLib } from './library.js';
import { commit, setData } from '../scene/history.js';
import { renderProps } from './props.js';
import { demo } from '../scene/demo.js';

/* ---------- Fenêtres ---------- */
function modal(h) {
  $('#mbox').innerHTML = h + `<div class="btns"><button class="tb" id="mClose">Fermer</button></div>`;
  $('#modal').style.display = 'flex';
  $('#mClose').onclick = () => ($('#modal').style.display = 'none');
}
$('#modal').onclick = e => {
  if (e.target.id === 'modal') $('#modal').style.display = 'none';
};
$('#bExport').onclick = () => {
  modal(
    `<h3>Exporter le plan</h3><p class="note">Copie ce texte et colle-le dans un fichier <b>.json</b> pour le garder ou l'envoyer. Tu pourras le recharger avec « Importer ».</p><textarea id="mtx" readonly>${esc(JSON.stringify({ title: app.plan.title, objs: app.objs, set: getSet(), types: app.custom }, null, 1))}</textarea><div class="btns"><button class="tb on" id="mCopy">Copier</button></div>`,
  );
  $('#mCopy').onclick = async () => {
    try {
      await navigator.clipboard.writeText($('#mtx').value);
      $('#mCopy').textContent = 'Copié';
    } catch (e) {
      $('#mtx').select();
      $('#mCopy').textContent = 'Sélectionné : Ctrl+C';
    }
  };
};
$('#bImport').onclick = () => {
  modal(
    `<h3>Importer un plan</h3><p class="note">Choisis un fichier .json ou colle le texte exporté.</p><div class="btns"><button class="tb" id="mFile">Choisir un fichier…</button></div><textarea id="mtx" placeholder="Colle ici le texte du plan"></textarea><div class="btns"><button class="tb on" id="mLoad">Charger</button></div><p class="note" id="merr"></p>`,
  );
  $('#mFile').onclick = () => $('#file').click();
  $('#mLoad').onclick = () => importText($('#mtx').value);
};
$('#file').onchange = e => {
  const f = e.target.files[0];
  if (f) f.text().then(importText);
  e.target.value = '';
};
function importText(t) {
  try {
    const d = JSON.parse(t);
    if (!Array.isArray(d.objs)) throw 0;
    setData(d);
    if (Array.isArray(d.types)) {
      for (const ty of d.types) if (!app.custom.some(c => c.id === ty.id)) app.custom.push(ty);
      store('pdf_types', app.custom);
      renderLib();
    }
    app.sel = null;
    app.ms = [];
    app.plan.demo = false;
    commit();
    renderProps();
    schedule();
    $('#modal').style.display = 'none';
  } catch (e) {
    const m = $('#merr');
    if (m) m.textContent = 'Ce texte ne ressemble pas à un plan exporté.';
  }
}
$('#bImg').onclick = () => {
  const s = app.sel,
    m = app.ms;
  app.sel = null;
  app.ms = [];
  draw(2);
  const url = cv.toDataURL('image/png');
  app.sel = s;
  app.ms = m;
  schedule();
  modal(
    `<h3>Image du plan</h3><p class="note">Clic droit (ou appui long) sur l'image, puis « Enregistrer l'image ». Le cadrage est celui de l'écran.</p><img src="${url}" alt="Plan de feu ${esc(app.plan.title)}">`,
  );
};
$('#bNew').onclick = () => {
  app.objs = [];
  app.sel = null;
  app.ms = [];
  app.plan = { title: 'Nouveau plan' };
  commit();
  renderProps();
  schedule();
};
$('#bDemo').onclick = () => {
  demo();
  commit();
  renderProps();
  schedule();
};
