# Plan de feu

Outil de plan d'éclairage pour tournage vidéo : on place projecteurs, caméras, comédiens,
drapeaux, cadres de diffusion et réflecteurs sur un plan vu de dessus, et les zones de lumière
sont calculées en direct (ombres des drapeaux, rebond des réflecteurs, dureté de la lumière,
sets studio / nuit / jour). Une vue 3D permet de se déplacer dans la pièce et de voir à travers la caméra.

Projet issu de l'artifact « Plan de feu » ; le fichier d'origine est conservé dans
`reference/original.html`.

## En ligne

L'appli est publiée automatiquement sur https://lucasdkr.github.io/plan-de-feu/ à chaque envoi sur `main`
(voir `.github/workflows/deploy.yml`).

## Lancer

```bash
npm install
npm run dev        # serveur de développement (http://localhost:5173)
npm run build      # version statique dans dist/
npm test           # construit puis joue un scénario complet dans Chromium
```

Aucune dépendance à l'exécution : JavaScript natif (modules ES) + canvas 2D, Vite pour le dev et le build.

## Organisation du code (`src/`)

| Fichier | Rôle |
|---|---|
| `main.js` | point d'entrée : styles, chargement des modules, démarrage (plan sauvegardé ou exemple) |
| `state.js` | état partagé (`app.objs`, `app.sel`…), vue, options d'affichage |
| `utils.js`, `canvas.js`, `geometry.js` | utilitaires DOM, canevas, géométrie 2D (intersections, conversions monde ↔ écran) |
| `data/fixtures.js` | catalogue des projecteurs, optiques, lentilles, gobos, nids d'abeille |
| `data/modifiers.js` | drapeaux, diffusion, filets, murs, réflecteurs |
| `data/cameras.js` | capteurs, focales, zooms, angles de champ |
| `lighting/fixture.js` | modèle d'un projecteur : puissance, portée, dureté, migration des anciens plans |
| `lighting/color.js` | température de couleur → RVB |
| `lighting/engine.js` | moteur de lumière : contributions, ombres, rebonds, sets studio / nuit / jour, carte de lumière |
| `render/draw2d.js` | dessin du plan 2D, boucle de rendu (`schedule`) |
| `view3d/view3d.js` | vue 3D (orbite, marche, vue caméra), sélection et réglages en 3D |
| `scene/` | création d'éléments, sélection et édition, historique / sauvegarde, plan d'exemple |
| `input/` | souris / tactile et clavier sur le plan 2D |
| `ui/` | bibliothèque, barre d'outils, panneau de propriétés, sets, fenêtres (export, import, image) |
| `styles/` | CSS |

Le plan est sauvegardé dans le `localStorage` du navigateur (`pdf_plan`, `pdf_opt`, `pdf_types`)
et s'exporte / s'importe en JSON.
