import { RAD } from '../utils.js';

/* Capteurs : dimensions de l'image en mm (largeur × hauteur). Valeurs usuelles : elles varient de quelques dixièmes de mm selon le modèle. */
export const SENSGROUPS = [
  [
    'Petits capteurs (compacts, smartphones, action cam)',
    [
      ['s13', '1/3"', 4.8, 3.6],
      ['s23', '1/2.3"', 6.17, 4.56],
      ['s17', '1/1.7"', 7.6, 5.7],
      ['s23t', '2/3" (broadcast)', 8.8, 6.6],
      ['in1', '1" (type 1)', 13.2, 8.8],
    ],
  ],
  ['Micro 4/3', [['mft', 'Micro 4/3 (Panasonic GH, BGH1…)', 17.3, 13]]],
  [
    'Blackmagic',
    [
      ['p4k', 'Pocket Cinema 4K', 18.96, 10],
      ['p6k', 'Pocket Cinema 6K / 6K Pro', 23.1, 12.99],
      ['ursa', 'URSA Mini Pro 4.6K G2', 25.34, 14.25],
    ],
  ],
  [
    'APS-C',
    [
      ['aps', 'APS-C Sony / Fuji / Nikon', 23.5, 15.6],
      ['a6700', 'Sony a6700 / FX30', 23.3, 15.5],
      ['apsc', 'APS-C Canon (R7, R10…)', 22.3, 14.9],
      ['apsh', 'APS-H Canon', 27.9, 18.6],
    ],
  ],
  [
    'Super 35',
    [
      ['s35', 'Super 35 numérique', 24.9, 18.7],
      ['amini', 'ARRI Alexa Mini (S35)', 28.25, 18.17],
      ['a35', 'ARRI Alexa 35', 27.99, 19.22],
    ],
  ],
  ['Plein format', [['ff', 'Plein format 24×36', 36, 24]]],
  [
    'Grand format et moyen format',
    [
      ['alf', 'ARRI Alexa LF / Mini LF', 36.7, 25.54],
      ['mf', 'Moyen format 44×33 (Fuji GFX, Hasselblad X)', 43.8, 32.9],
      ['mf2', 'Moyen format 54×40 (Phase One, H6D-400C)', 53.7, 40.2],
      ['a65', 'ARRI Alexa 65', 54.12, 25.58],
    ],
  ],
  [
    'Pellicule',
    [
      ['f8', 'Super 8', 5.79, 4.01],
      ['f16', 'Super 16', 12.52, 7.41],
      ['fac', '35 mm Academy', 21.95, 16],
      ['f65', '65 mm (5 perforations)', 52.48, 23.01],
      ['imax', 'IMAX 15/70', 70.41, 52.63],
    ],
  ],
];
const SENS = {};
SENSGROUPS.forEach(([g, l]) => l.forEach(([id, n, w, h]) => (SENS[id] = { n, w, h, g })));
export const sensOf = o => SENS[o.sensor] || SENS.s35;
export const crop = sn => {
  const c = 43.27 / Math.hypot(sn.w, sn.h);
  return c >= 1.05 ? Math.round(c * 10) / 10 : Math.round(c * 100) / 100;
}; /* facteur de recadrage par rapport au plein format 24×36, arrondi comme les fabricants (APS-C ×1,5) */
export const fmtX = v => String(v).replace('.', ',');
/* Objectifs : focales fixes, téléobjectifs, zooms */
export const PRIMES = [
  6, 8, 10, 12, 14, 16, 18, 20, 21, 24, 25, 28, 30, 35, 40, 45, 50, 58, 65, 75, 85, 100, 105, 135,
];
export const TELES = [150, 180, 200, 300, 400, 500, 600, 800];
export const ZOOMS = [
  [7, 14],
  [10, 24],
  [12, 35],
  [16, 35],
  [18, 55],
  [18, 80],
  [18, 135],
  [24, 70],
  [24, 105],
  [24, 240],
  [28, 75],
  [28, 135],
  [50, 135],
  [70, 200],
  [100, 400],
  [150, 600],
];
export const ALLFIX = [...PRIMES, ...TELES];
export const fov = o => (2 * Math.atan(sensOf(o).w / 2 / o.focal)) / RAD;
export const fovV = o => (2 * Math.atan(sensOf(o).h / 2 / o.focal)) / RAD;
export const zoomOf = o => (o.zoom ? o.zoom.split('-').map(Number) : null);
