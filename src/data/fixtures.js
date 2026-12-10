/* ---------- Base de données ---------- */
/* lm = rendement de la source par rapport au tungstène (une LED ou une HMI éclaire bien plus qu'un tungstène de même puissance) */
/* COB : mêmes réglages que les anciennes minettes (optique, watts, nid d'abeille, variateur) */
const cobT = w => ({
  id: 'cob' + w,
  cat: 'COB',
  fam: 'COB',
  head: 'reflector',
  watt: w,
  lm: 4,
  wl: [60, 100, 200, 300, 600],
  name: 'COB ' + w + ' W',
  icon: 'cob',
  beam: 55,
  kelvin: 5600,
  soft: 0.4,
});
/* Néons (tubes LED) : plusieurs puissances, longueur dessinée sur le plan */
const neonT = (w, len, note, rgb) => ({
  id: 'neon' + w + (rgb ? 'rgb' : ''),
  cat: 'Néons',
  fam: rgb ? 'Néon RGB' : 'Néon',
  watt: w,
  lm: 4,
  wl: [10, 20, 40, 60, 100],
  canGrid: false,
  len,
  sz: len * 0.5,
  note,
  rgb: !!rgb,
  gel: rgb ? '#ff3dd2' : '',
  name: (rgb ? 'Néon RGB ' : 'Néon ') + w + ' W',
  icon: 'tube',
  beam: 180,
  kelvin: 5600,
  soft: 0.9,
});
export const BASE_LIGHTS = [
  {
    id: 'minrgb',
    cat: 'Minettes & practicals',
    fam: 'Minette RGB',
    watt: 6,
    lm: 5,
    wl: [3, 6, 9, 15, 30],
    canGrid: false,
    rgb: true,
    kmin: 2500,
    kmax: 8000,
    sz: 0.09,
    note: '2500–8000 K',
    desc: "Équivalent SmallRig Vibe P96L (3489B) : 6 W, 2500 à 8000 K, couleur RVB sur 360°, IRC 96, 11 mm d'épaisseur",
    name: 'Minette RGB 6 W',
    icon: 'panel',
    beam: 120,
    kelvin: 5600,
    soft: 0.8,
  },
  {
    id: 'prac',
    cat: 'Minettes & practicals',
    canGrid: false,
    sz: 0.12,
    watt: 60,
    lm: 1,
    wl: [15, 25, 40, 60, 100],
    name: 'Lampe practical',
    icon: 'bulb',
    beam: 360,
    kelvin: 2700,
    soft: 1,
  },
  cobT(60),
  cobT(100),
  cobT(200),
  cobT(300),
  cobT(600),
  neonT(10, 0.3, '30 cm'),
  neonT(20, 0.6, '60 cm'),
  neonT(40, 1.2, '1,2 m'),
  neonT(60, 1.2, '1,2 m'),
  neonT(100, 2.4, '2,4 m'),
  neonT(40, 1.2, '1,2 m', true),
  {
    id: 'panel',
    cat: 'Panneaux LED',
    fam: 'Panneau LED bicolore',
    head: 'panel',
    sz: 0.45,
    watt: 100,
    lm: 4,
    wl: [30, 60, 100, 150, 200],
    name: 'Panneau LED bicolore',
    icon: 'panel',
    beam: 110,
    kelvin: 4300,
    soft: 0.75,
  },
  {
    id: 'fr2k',
    cat: 'Tungstène',
    fam: 'Tungstène',
    head: 'fresnel',
    watt: 2000,
    lm: 1,
    name: 'Fresnel 2 kW',
    icon: 'fresnel',
    beam: 45,
    kelvin: 3200,
    soft: 0.35,
  },
  {
    id: 'prof',
    cat: 'Tungstène',
    fam: 'Tungstène',
    head: 'spot',
    lens: 19,
    watt: 1000,
    lm: 1,
    name: 'Découpe (profile)',
    icon: 'profile',
    beam: 19,
    kelvin: 3200,
    soft: 0.08,
  },
  {
    id: 'hmi',
    cat: 'HMI',
    fam: 'HMI',
    head: 'reflector',
    watt: 1200,
    lm: 4,
    name: 'HMI 1,2 kW Par',
    icon: 'fresnel',
    beam: 28,
    kelvin: 5600,
    soft: 0.25,
  },
  {
    id: 'sun',
    cat: 'Naturel',
    canGrid: false,
    sz: 0.02,
    name: 'Soleil / fenêtre',
    icon: 'sun',
    beam: 30,
    range: 30,
    power: 2,
    kelvin: 5600,
    soft: 0.15,
  },
];
/* Optiques interchangeables : valeurs de départ appliquées quand on change l'optique d'une lampe */
export const HEADS = {
  fresnel: { n: 'Fresnel', s: 'Fresnel', icon: 'fresnel', beam: 40, soft: 0.35, eff: 1, rk: 1, sz: 0.16 },
  reflector: {
    n: 'Réflecteur (open-face)',
    s: 'Réflecteur',
    icon: 'cob',
    beam: 65,
    soft: 0.5,
    eff: 1.15,
    rk: 0.9,
    sz: 0.26,
  },
  softbox: { n: 'Softbox', s: 'Softbox', icon: 'softbox', beam: 100, soft: 0.8, eff: 0.55, rk: 0.7, sz: 0.6 },
  lantern: {
    n: 'Lanterne',
    s: 'Lanterne',
    icon: 'lantern',
    beam: 360,
    soft: 1,
    eff: 0.5,
    rk: 0.55,
    sz: 0.65,
  },
  panel: { n: 'Panneau LED', s: 'Panneau', icon: 'panel', beam: 110, soft: 0.75, eff: 1, rk: 1, sz: 0.45 },
  spot: {
    n: 'Spot (lentille de projection)',
    s: 'Spot',
    icon: 'profile',
    beam: 36,
    soft: 0.06,
    eff: 0.8,
    rk: 1.2,
    sz: 0.06,
  },
};
/* Lentilles de projection : 19 à 50° pour les spots vidéo (Aputure, amaran), 5 à 14° pour les ellipsoïdaux de théâtre (ETC Source Four) */
export const LENSES = [5, 10, 14, 19, 26, 36, 50];
export const LENSN = {
  5: '5° · ultra serré',
  10: '10° · très serré',
  14: '14° · serré',
  19: '19° · serré',
  26: '26° · moyen',
  36: '36° · moyen large',
  50: '50° · large',
};
export const GOBOS = {
  '': 'Aucune',
  window: 'Fenêtre (croisillon)',
  blinds: 'Persiennes (stores)',
  leaves: 'Feuillage',
  rays: 'Rayons de soleil',
};
/* Découpe projetée : transmission selon la position t dans le faisceau de la lentille (-1 à gauche, 1 à droite) */
export function goboT(g, t) {
  switch (g) {
    case 'window':
      return Math.abs(t) < 0.07 ? 0.05 : 1;
    case 'blinds':
      return ((t + 1) * 3.5) % 1 < 0.55 ? 1 : 0.05;
    case 'leaves': {
      let h = Math.sin(Math.floor((t + 1) * 8) * 127.1 + 3.7) * 43758.5;
      h -= Math.floor(h);
      return h < 0.3 ? 0.06 : h < 0.55 ? 0.5 : 1;
    }
    case 'rays':
      return 0.06 + 0.94 * Math.pow(Math.abs(Math.cos(t * Math.PI * 3)), 8);
  }
  return 1;
}
export const GRIDS = [
  { a: 50, t: 0.85, h: 0.85 },
  { a: 40, t: 0.8, h: 0.75 },
  { a: 30, t: 0.7, h: 0.6 },
  { a: 20, t: 0.6, h: 0.45 },
];
export const WATTS = [60, 100, 200, 300, 500, 650, 1000, 2000];
export const fmtW = w => (w >= 1000 ? (w / 1000).toLocaleString('fr-FR') + ' kW' : w + ' W');
export const canGrid = o => o.canGrid !== false && o.head !== 'lantern' && o.head !== 'spot' && o.beam < 360;
