import './styles/base.css';
import './styles/header.css';
import './styles/layout.css';
import './styles/panels.css';
import { load } from './utils.js';
import { view } from './state.js';
import { renderLib } from './ui/library.js';
import { setTool } from './ui/tools.js';
import { commit, setData } from './scene/history.js';
import { renderProps } from './ui/props.js';
import { demo } from './scene/demo.js';
import './data/fixtures.js';
import './lighting/fixture.js';
import './ui/panels.js';
import './data/modifiers.js';
import './data/cameras.js';
import './canvas.js';
import './lighting/color.js';
import './geometry.js';
import './lighting/engine.js';
import './render/draw2d.js';
import './scene/create.js';
import './input/pointer.js';
import './scene/selection.js';
import './input/keyboard.js';
import './view3d/view3d.js';
import './ui/sets.js';
import './ui/modals.js';

/* ---------- Démarrage ---------- */
const saved = load('pdf_plan', null);
if (saved && Array.isArray(saved.objs) && saved.objs.length) {
  setData(saved);
  if (saved.view) Object.assign(view, saved.view);
} else demo();
commit();
renderLib();
renderProps();
setTool('select');
