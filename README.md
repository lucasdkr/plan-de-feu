# Plan de feu

Outil de plan d'éclairage pour tournage vidéo : on place projecteurs, caméras, comédiens,
drapeaux, cadres de diffusion, réflecteurs, meubles et notes texte sur un plan vu de dessus, et les zones
de lumière sont calculées en direct (ombres des drapeaux, rebond des réflecteurs, dureté de la lumière,
sets studio / nuit / jour). Une vue 3D permet de se déplacer dans la pièce et de voir à travers la caméra.

## En ligne

L'appli est publiée automatiquement sur https://lucasdkr.github.io/plan-de-feu/ à chaque envoi sur `main`
(voir `.github/workflows/deploy.yml`).

## Lancer

L'appli tient dans un seul fichier, `index.html`, sans dépendance ni étape de construction :
il suffit de l'ouvrir dans un navigateur.

## Vue 3D

La vue 3D utilise WebGL2 (carte graphique) : éclairage calculé pixel par pixel, ombres tirées d'un volume
de visibilité recalculé seulement quand le plan change, fumée volumétrique. Sans WebGL2, un rendu canvas 2D
prend le relais automatiquement.

## Données

Le plan est sauvegardé dans le `localStorage` du navigateur (`pdf_plan`, `pdf_opt`, `pdf_types`)
et s'exporte / s'importe en JSON.

L'ancienne version modulaire (projet Vite, dossier `src/`) reste disponible dans l'historique git ;
`reference/original.html` conserve le fichier d'origine de l'artifact.
