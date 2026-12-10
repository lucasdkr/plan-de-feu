import { app } from '../state.js';
import { $, store } from '../utils.js';
import { OPTL, opt } from '../state.js';
import { cv } from '../canvas.js';
import { schedule } from '../render/draw2d.js';
import { tplById } from '../scene/create.js';
import { renderLib } from './library.js';

/* ---------- Outils & options ---------- */
export function setTool(t, keepPending) {
  app.tool = t;
  if (!keepPending) app.pending = null;
  document.querySelectorAll('[data-tool]').forEach(b => b.classList.toggle('on', b.dataset.tool === t));
  cv.classList.toggle('add', !!app.pending || t.startsWith('arrow'));
  cv.classList.toggle('pan', t === 'pan');
  const hint = app.pending
    ? 'Clique sur le plan pour placer : ' + tplById(app.pending).name
    : t === 'arrow-cam'
      ? 'Glisse pour tracer le mouvement caméra'
      : t === 'arrow-actor'
        ? 'Glisse pour tracer le déplacement du comédien'
        : t === 'pan'
          ? 'Glisse pour déplacer la vue'
          : '';
  $('#hint').textContent = hint;
  $('#hint').style.display = hint ? 'block' : 'none';
}
document.querySelectorAll('[data-tool]').forEach(
  b =>
    (b.onclick = () => {
      setTool(b.dataset.tool);
      renderLib();
    }),
);
$('#opts').innerHTML = Object.keys(OPTL)
  .map(
    k =>
      `<label class="tg"><input type="checkbox" data-o="${k}" ${opt[k] ? 'checked' : ''}>${OPTL[k]}</label>`,
  )
  .join('');
$('#opts').addEventListener('change', e => {
  opt[e.target.dataset.o] = e.target.checked;
  store('pdf_opt', opt);
  schedule();
});
export const snapP = ([x, y]) => (opt.snap ? [Math.round(x * 4) / 4, Math.round(y * 4) / 4] : [x, y]);
