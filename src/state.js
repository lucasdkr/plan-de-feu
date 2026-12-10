import { load } from './utils.js';

/* État partagé et modifiable de l'application : tout ce qui est réassigné depuis plusieurs modules. */
export const app = {
  /** types de projecteurs créés par l'utilisateur (« Mes types ») */
  custom: load('pdf_types', []),
  /** tous les éléments du plan */
  objs: [],
  /** élément sélectionné */
  sel: null,
  /** prochain identifiant libre */
  nid: 1,
  /** outil actif (select, pan, arrow-cam, arrow-actor) */
  tool: 'select',
  /** élément de la bibliothèque en attente de placement */
  pending: null,
  /** titre, set d'éclairage, drapeau « exemple » */
  plan: { title: 'Nouveau plan' },
  /** sélection multiple */
  ms: [],
  /** presse-papiers (copier / coller) */
  clip: [],
  /** rectangle de sélection en cours */
  box: null,
  /** barre espace enfoncée (déplacement de la vue) */
  space: false,
  /** position du curseur dans le monde (m) */
  cur: null,
  /** taille du canevas en pixels CSS */
  W: 0,
  H: 0,
  /** devicePixelRatio */
  dpr: 1,
  /** dernières sources de lumière calculées (projecteurs + rebonds) */
  lastSrc: [],
  /** derniers occulteurs (drapeaux, murs, réflecteurs) */
  lastOcc: [],
  /** lumière reçue par chaque réflecteur */
  reflE: new Map(),
  /** tampon RVB de la carte de lumière */
  acc: null,
  /** glisser en cours (rendu plus grossier) */
  dragging: false,
  /** hauteur de lecture de la lumière (m) */
  ZR: 1.5,
  /** dernier environnement calculé (ambiance, soleil / lune) */
  lastEnv: null,
  /** vue 3D active */
  v3: false,
};
/** historique des états (pour Annuler) */
export let hist = [];
export const view = { x: 0, y: 0, s: 55 };
export const opt = Object.assign(
  { zones: true, beams: true, labels: true, grid: true, fc: false, snap: false, hard: true },
  load('pdf_opt', {}),
);
export const OPTL = {
  zones: 'Zones',
  beams: 'Faisceaux',
  labels: 'Étiquettes',
  grid: 'Grille',
  fc: 'Fausses couleurs',
  snap: 'Magnétisme',
  hard: 'Dureté',
};
