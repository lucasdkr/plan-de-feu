import { app } from '../state.js';
import { $, RAD, esc, f2, store } from '../utils.js';
import { applyHead, applyWatt, ef } from '../lighting/fixture.js';
import { bindCam, camInfo, camPanel, hardHTML, heightRows, optRows, rng, rotF, txt } from './panels.js';
import { RCOL, REFLS } from '../data/modifiers.js';
import { css, lrgb } from '../lighting/color.js';
import { isPt, isSeg } from '../geometry.js';
import { schedule } from '../render/draw2d.js';
import { renderLib } from './library.js';
import { copySel, del, dup, pasteClip, rotSel, setSel } from '../scene/selection.js';
import { commit } from '../scene/history.js';
import { bindSet, renderSets, setPanel } from './sets.js';

export function renderProps() {
  const o = app.sel,
    P = $('#props');
  let h = '';
  renderSets();
  if (app.ms.length > 1) {
    const cnt = {};
    app.ms.forEach(t => {
      const n = kindName(t);
      cnt[n] = (cnt[n] || 0) + 1;
    });
    h = `<div class="ptitle">${app.ms.length} éléments sélectionnés</div><div class="note" style="margin-top:0">${Object.entries(
      cnt,
    )
      .map(([k, v]) => k + ' ×' + v)
      .join(' · ')}</div>
  <div class="btns"><button class="tb" data-act="copy">Copier</button>${app.clip.length ? '<button class="tb" data-act="paste">Coller</button>' : ''}<button class="tb" data-act="dup">Dupliquer</button></div>
  <div class="btns"><button class="tb" data-act="rl">↺ 15°</button><button class="tb" data-act="rr">↻ 15°</button><button class="tb warn" data-act="del">Supprimer</button></div>
  <div class="btns"><button class="tb" data-act="none">Tout désélectionner</button></div>
  <p class="note">Glisse l'un des éléments pour déplacer tout le groupe. <kbd>Maj</kbd> + clic ajoute ou retire un élément. <kbd>Ctrl C</kbd> puis <kbd>Ctrl V</kbd> colle la copie à l'endroit du curseur.</p>`;
    P.innerHTML = h;
    P.querySelectorAll('[data-act]').forEach(
      b =>
        (b.onclick = () =>
          ({
            copy: copySel,
            paste: pasteClip,
            dup,
            del,
            rl: () => rotSel(-15),
            rr: () => rotSel(15),
            none: () => {
              setSel([]);
              renderProps();
              schedule();
            },
          })[b.dataset.act]()),
    );
    return;
  }
  if (!o) {
    h = `<div class="row"><label for="p_title">Nom du plan</label><input type="text" id="p_title" value="${esc(app.plan.title)}"></div>`;
    if (app.clip.length)
      h += `<div class="btns" style="margin-top:0"><button class="tb on" id="bPaste">Coller ${app.clip.length} élément${app.clip.length > 1 ? 's' : ''}</button></div>`;
    if (app.plan.demo) h += `<div class="sample">Exemple : plan d'interview, à modifier librement.</div>`;
    h +=
      setPanel() +
      `<h2>Éléments du plan (${app.objs.length})</h2><div class="list">` +
      (app.objs.length
        ? app.objs
            .map(
              o =>
                `<button class="it" data-pick="${o.id}"><i style="background:${dotOf(o)}"></i>${esc(o.name)}<small>${kindName(o)}</small></button>`,
            )
            .join('')
        : `<p class="note">Le plan est vide. Clique ou glisse un élément de la bibliothèque, ou charge l'exemple.</p>`) +
      `</div>
  <h2>Raccourcis</h2><div class="keys"><kbd>R</kbd> / <kbd>Maj R</kbd> tourner de 15°<br><kbd>Suppr</kbd> supprimer · <kbd>Ctrl D</kbd> dupliquer<br><kbd>Ctrl Z</kbd> annuler · <kbd>Échap</kbd> désélectionner<br><kbd>Ctrl C</kbd> / <kbd>Ctrl X</kbd> / <kbd>Ctrl V</kbd> copier, couper, coller<br><kbd>Ctrl A</kbd> tout sélectionner<br><kbd>C</kbd> flèche caméra · <kbd>A</kbd> flèche comédien<br>Glisser sur le fond : sélection par zone (<kbd>Maj</kbd> ajoute)<br><kbd>Espace</kbd> + glisser ou <kbd>H</kbd> : déplacer la vue · molette : zoom<br><kbd>Maj</kbd> en plaçant : poser plusieurs fois</div>
  <p class="note">Les drapeaux bloquent la lumière, la diffusion et les filets la laissent passer en partie, les réflecteurs renvoient ce qu'ils reçoivent sur leur face avant (côté des petits traits).</p>`;
    P.innerHTML = h;
    bindSet(P);
    $('#p_title').oninput = e => {
      app.plan.title = e.target.value;
    };
    $('#p_title').onchange = commit;
    {
      const bp = $('#bPaste');
      if (bp) bp.onclick = pasteClip;
    }
    P.querySelectorAll('[data-pick]').forEach(
      b =>
        (b.onclick = () => {
          app.sel = app.objs.find(x => x.id == b.dataset.pick);
          renderProps();
          schedule();
        }),
    );
    return;
  }
  h =
    `<div class="ptitle">${esc(o.name)}</div><div class="note" style="margin-top:0">${kindName(o)}</div>` +
    txt('name', 'Nom', o.name);
  if (o.kind === 'light') {
    h +=
      `<div class="row"><label class="chk"><input type="checkbox" data-k="on" ${o.on !== false ? 'checked' : ''}>Allumé</label></div>` +
      optRows(o) +
      `<div id="hardbox">${hardHTML(o)}</div>` +
      rng('dim', 'Intensité (variateur)', o.dim, 0, 100, 1, ' %') +
      rng(
        'beam',
        o.head === 'spot' ? 'Iris (ouverture du faisceau)' : 'Ouverture du faisceau',
        o.beam,
        5,
        o.head === 'spot' ? o.lens || 36 : 360,
        1,
        '°',
      ) +
      `<div class="kv"><span>Portée utile (calculée)</span><b id="o_rng">${f2(ef(o).range)} m</b></div>` +
      rotF(o) +
      heightRows(o) +
      rng('kelvin', 'Température', o.kelvin, o.kmin || 2000, o.kmax || 10000, 100, ' K') +
      `<div class="row"><label class="chk"><input type="checkbox" data-k="gelon" ${o.gel ? 'checked' : ''}>${o.rgb ? 'Couleur RGB' : 'Gélatine couleur'} <input type="color" data-k="gel" value="${o.gel || '#ff3dd2'}" ${o.gel ? '' : 'disabled'} aria-label="Couleur de la gélatine"></label></div>`;
    h += `<div class="btns"><button class="tb" data-act="savetype">Enregistrer comme type</button></div>`;
  } else if (o.kind === 'camera') h += camPanel(o);
  else if (o.kind === 'actor')
    h +=
      rotF(o) +
      heightRows(o) +
      `<div class="row"><label class="chk">Couleur <input type="color" data-k="color" value="${o.color}"></label></div>`;
  else if (o.kind === 'flag') {
    h +=
      `<div class="kv"><span>Longueur</span><b>${f2(Math.hypot(o.x2 - o.x1, o.y2 - o.y1))} m</b></div>` +
      (o.sub === 'wall' || o.sub === 'flag' ? '' : rng('trans', 'Lumière transmise', o.trans, 0, 1, 0.05)) +
      heightRows(o);
  } else if (o.kind === 'refl') {
    const E = app.reflE.get(o.id) || 0;
    h += `<div class="row"><label for="p_sub">Surface</label><select id="p_sub" data-k="sub">${REFLS.map(r => `<option value="${r.sub}" ${o.sub === r.sub ? 'selected' : ''}>${r.name}</option>`).join('')}</select></div>
  <div class="kv"><span>Lumière reçue</span><b>${o.sub === 'black' ? 'absorbée' : f2(E)}</b></div><div class="kv"><span>Longueur</span><b>${f2(Math.hypot(o.x2 - o.x1, o.y2 - o.y1))} m</b></div>
  ${heightRows(o)}<p class="note">${o.sub === 'silver' || o.sub === 'gold' ? 'Surface spéculaire : renvoie un faisceau serré dans la direction miroir.' : o.sub === 'black' ? 'Ne renvoie rien : sert de négatif pour creuser les ombres.' : 'Surface mate : renvoie une lumière douce dans la direction de sa face.'}</p>
  <div class="btns"><button class="tb" data-act="flip">Retourner la face</button></div>`;
  } else if (o.kind === 'arrow')
    h += `<div class="row"><label class="chk">Couleur <input type="color" data-k="color" value="${o.color}"></label></div><div class="row"><label class="chk"><input type="checkbox" data-k="dashed" ${o.dashed ? 'checked' : ''}>Pointillés</label></div><p class="note">Tire la poignée du milieu pour courber la trajectoire.</p>`;
  h += `<div class="btns">${isPt(o) || isSeg(o) ? '<button class="tb" data-act="rl">↺ 15°</button><button class="tb" data-act="rr">↻ 15°</button>' : ''}<button class="tb" data-act="copy">Copier</button>${app.clip.length ? '<button class="tb" data-act="paste">Coller</button>' : ''}<button class="tb" data-act="dup">Dupliquer</button><button class="tb warn" data-act="del">Supprimer</button></div>`;
  P.innerHTML = h;
  P.querySelectorAll('[data-k]').forEach(el => {
    const k = el.dataset.k;
    el.addEventListener('input', () => {
      if (el.type === 'checkbox') {
        if (k === 'gelon') {
          o.gel = el.checked ? P.querySelector('[data-k=gel]').value : '';
          P.querySelector('[data-k=gel]').disabled = !el.checked;
        } else o[k] = el.checked;
      } else if (el.type === 'range') {
        o[k] = +el.value;
        const u =
          {
            beam: '°',
            rot: '°',
            dim: ' %',
            kelvin: ' K',
            focal: ' mm',
            cutL: ' %',
            cutR: ' %',
            z: ' m',
            h: ' m',
            tilt: '°',
          }[k] || '';
        $('#o_' + k).textContent = f2(o[k]) + u;
      } else if (k === 'head') applyHead(o, el.value);
      else if (k === 'watt') applyWatt(o, +el.value);
      else if (k === 'grid') o.grid = +el.value;
      else if (k === 'lens') {
        o.lens = +el.value;
        o.beam = o.lens;
      } else o[k] = el.value;
      if (o.kind === 'camera') {
        const ci = $('#caminfo');
        if (ci) ci.innerHTML = camInfo(o);
      }
      if (k === 'name') P.querySelector('.ptitle').textContent = o.name;
      if (o.kind === 'light') {
        const r = $('#o_rng');
        if (r) r.textContent = f2(ef(o).range) + ' m';
        const hb = $('#hardbox');
        if (hb) hb.innerHTML = hardHTML(o);
        if (k === 'watt') {
          const n = $('#p_name');
          if (n) n.value = o.name;
          P.querySelector('.ptitle').textContent = o.name;
          P.querySelectorAll('[data-w]').forEach(c => c.classList.toggle('on', +c.dataset.w === o.watt));
        }
      }
      schedule();
    });
    el.addEventListener('change', () => {
      commit();
      if (el.tagName === 'SELECT') renderProps();
    });
  });
  P.querySelectorAll('[data-w]').forEach(
    b =>
      (b.onclick = () => {
        applyWatt(o, +b.dataset.w);
        commit();
        renderProps();
        schedule();
      }),
  );
  if (o.kind === 'camera') bindCam(P, o);
  P.querySelectorAll('[data-act]').forEach(
    b =>
      (b.onclick = () => {
        const a = b.dataset.act;
        if (a === 'del') del();
        else if (a === 'dup') dup();
        else if (a === 'rl') rotSel(-15);
        else if (a === 'rr') rotSel(15);
        else if (a === 'copy') copySel();
        else if (a === 'paste') pasteClip();
        else if (a === 'flip') {
          o.flip = !o.flip;
          commit();
          schedule();
        } else if (a === 'aim') {
          const A = app.objs.filter(t => t.kind === 'actor');
          if (A.length) {
            let best = A[0],
              bd = 1e9;
            for (const t of A) {
              const d = Math.hypot(t.x - o.x, t.y - o.y);
              if (d < bd) {
                bd = d;
                best = t;
              }
            }
            const dx = best.x - o.x,
              dy = best.y - o.y;
            o.rot = Math.round(Math.atan2(dy, dx) / RAD);
            o.tilt = Math.round(
              Math.atan2(o.z - ((best.h || 1.75) - 0.15), Math.max(0.05, Math.hypot(dx, dy))) / RAD,
            );
            commit();
            renderProps();
            schedule();
          }
        } else if (a === 'savetype') {
          app.custom.push({
            id: 'c' + Date.now(),
            cat: 'Mes types',
            name: o.name,
            icon: o.icon,
            beam: o.beam,
            range: o.rg || 0,
            power: o.pw || 0,
            lm: o.lm || 1,
            kelvin: o.kelvin,
            gel: o.gel,
            soft: o.soft,
            head: o.head || '',
            watt: o.watt || 0,
            fam: o.fam || '',
            grid: o.grid || 0,
            canGrid: o.canGrid !== false,
            kmin: o.kmin || 0,
            kmax: o.kmax || 0,
            rgb: !!o.rgb,
            len: o.len || 0,
            wl: o.wl || null,
            sz: o.sz || 0,
            lens: o.lens || 0,
            gobo: o.gobo || '',
            cutL: o.cutL || 0,
            cutR: o.cutR || 0,
          });
          store('pdf_types', app.custom);
          renderLib();
          b.textContent = 'Ajouté à « Mes types »';
        }
      }),
  );
}
export function syncRot() {
  const el = $('#p_rot');
  if (el && app.sel) {
    el.value = app.sel.rot;
    $('#o_rot').textContent = app.sel.rot + '°';
  }
}
const dotOf = o =>
  o.kind === 'light'
    ? css(lrgb(o))
    : o.kind === 'camera'
      ? '#ff4d5e'
      : o.kind === 'actor' || o.kind === 'arrow'
        ? o.color
        : o.kind === 'refl'
          ? RCOL[o.sub]
          : '#000';
const kindName = o =>
  ({
    light: 'Projecteur',
    camera: 'Caméra',
    actor: 'Comédien',
    flag: o.sub === 'diff' ? 'Diffusion' : o.sub === 'net' ? 'Filet' : o.sub === 'wall' ? 'Mur' : 'Drapeau',
    refl: 'Réflecteur',
    arrow: o.sub === 'cam' ? 'Mouvement caméra' : 'Déplacement',
  })[o.kind];
