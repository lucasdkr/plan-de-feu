export const MODS = [
  { kind: 'flag', sub: 'flag', name: 'Drapeau noir 60×75', len: 0.75, trans: 0 },
  { kind: 'flag', sub: 'flag', name: 'Floppy 1,2 m', len: 1.2, trans: 0 },
  { kind: 'flag', sub: 'diff', name: 'Cadre de diffusion', len: 1.2, trans: 0.55 },
  { kind: 'flag', sub: 'net', name: 'Filet simple', len: 0.75, trans: 0.7 },
  { kind: 'flag', sub: 'wall', name: 'Mur / décor', len: 3, trans: 0 },
];
export const REFLS = [
  { kind: 'refl', sub: 'white', name: 'Réflecteur blanc', len: 1 },
  { kind: 'refl', sub: 'silver', name: 'Réflecteur argent', len: 1 },
  { kind: 'refl', sub: 'gold', name: 'Réflecteur or', len: 1 },
  { kind: 'refl', sub: 'poly', name: 'Polystyrène (bounce)', len: 1.2 },
  { kind: 'refl', sub: 'black', name: 'Négatif noir', len: 1 },
];
export const RP = {
  white: { eff: 0.55, beam: 150, range: 6, soft: 0.9, tint: [1, 1, 1] },
  silver: { eff: 0.85, beam: 40, range: 10, soft: 0.45, tint: [1, 1, 1], spec: 1 },
  gold: { eff: 0.8, beam: 45, range: 10, soft: 0.45, tint: [1, 0.8, 0.48], spec: 1 },
  poly: { eff: 0.45, beam: 170, range: 5, soft: 1, tint: [1, 1, 1] },
};
export const RCOL = { white: '#f5f5f5', silver: '#b9c4d0', gold: '#e2b64a', poly: '#ffffff', black: '#000' };
export const SCENE = [
  { kind: 'camera', name: 'Caméra' },
  { kind: 'actor', name: 'Comédien' },
];
