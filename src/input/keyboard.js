import { app } from '../state.js';
import { cv } from '../canvas.js';
import { schedule } from '../render/draw2d.js';
import { renderLib } from '../ui/library.js';
import { setTool } from '../ui/tools.js';
import { copySel, del, dup, pasteClip, rotSel, setSel } from '../scene/selection.js';
import { key3, set3d } from '../view3d/view3d.js';
import { undo } from '../scene/history.js';
import { renderProps } from '../ui/props.js';

addEventListener('keydown', e => {
  if (e.target.closest('input,select,textarea')) return;
  const k = e.key.toLowerCase(),
    mod = e.ctrlKey || e.metaKey;
  if (k === '3' && !mod) {
    set3d(!app.v3);
    return;
  }
  if (app.v3 && key3(e)) return;
  if (mod) {
    if (k === 'z') {
      e.preventDefault();
      undo();
    } else if (k === 'd') {
      e.preventDefault();
      dup();
    } else if (k === 'c') {
      e.preventDefault();
      copySel();
    } else if (k === 'x') {
      e.preventDefault();
      copySel();
      del();
    } else if (k === 'v') {
      e.preventDefault();
      pasteClip();
    } else if (k === 'a') {
      e.preventDefault();
      setSel(app.objs.slice());
      renderProps();
      schedule();
    }
    return;
  }
  if (k === ' ' && e.target.tagName !== 'BUTTON') {
    e.preventDefault();
    app.space = true;
    cv.classList.add('pan');
    return;
  }
  if (k === 'delete' || k === 'backspace') {
    e.preventDefault();
    del();
  } else if (k === 'r') rotSel(e.shiftKey ? -15 : 15);
  else if (k === 'escape') {
    setTool('select');
    setSel([]);
    renderLib();
    renderProps();
    schedule();
  } else if (k === 'v') {
    setTool('select');
    renderLib();
  } else if (k === 'h') {
    setTool('pan');
    renderLib();
  } else if (k === 'c') setTool('arrow-cam');
  else if (k === 'a') setTool('arrow-actor');
});
addEventListener('keyup', e => {
  if (e.key === ' ') {
    app.space = false;
    cv.classList.toggle('pan', app.tool === 'pan');
  }
});
