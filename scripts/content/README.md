# Contenu initial du site (seed)

Chaîne qui produit les médias du contenu initial (scènes 3D, films 4K, rendus, logos) et les
écrit dans `prisma/seed-content/media.json`. Le seed (`prisma/seed.ts`) ne fait ensuite que
créer les lignes en base : il n'envoie aucun fichier.

| Étape | Commande | Sortie |
| --- | --- | --- |
| Modèles GLB des 4 chapitres | `node scripts/content/export-glb.mjs <rendu>/models` | `origine.glb`, `vision.glb`, `produits.glb`, `impact.glb` (≤ 5 Mo) |
| Images fixes (secours, vues, cartes produits, partage) | `node scripts/content/render.mjs stills <rendu>/stills` | JPEG 2560 × 1440, 1600 × 1200, 1200 × 630 |
| Films 4K (images) | `node scripts/content/render.mjs film hero <rendu>/frames-hero` (idem `suite`) | 300 images 3840 × 2160 |
| Encodage | `node scripts/content/encode-film.mjs <rendu>/frames-hero <rendu>/films/hero` | `desktop.mp4` (UHD ≤ 8 Mo), `mobile.mp4` (540p), `poster.jpg` |
| Captures des sites en ligne | `node scripts/content/shoot-projects.mjs <rendu>/shots` | `project-*.png` 1920 × 1080 |
| Envoi S3 + manifeste | `AWS_PROFILE=… node scripts/content/build-media.mjs <rendu>` | `prisma/seed-content/media.json` |

- Rendu : Chromium sans tête (Playwright) sur le GPU ; encodage : ffmpeg dans Docker (`linuxserver/ffmpeg`).
- `render.mjs test <dossier>` produit des vignettes basse définition pour régler cadrages et lumières.
- Les scènes (`scenes.mjs`) et les caméras (`shots.mjs`) sont partagées par le rendu et le seed : une
  caméra modifiée impose de régénérer les rendus de secours (même vue que la première caméra, R12).
- Identifiants de médias dérivés du contenu : relancer `build-media` n'envoie que les fichiers modifiés.
- `build-media.mjs --dry` construit sans rien envoyer ; `DUMP_DIR=…` écrit les images pour relecture.

Les textes, l'ordre des sections, les animations et les collections vivent dans
`prisma/seed-content/content.ts`. Sur une base déjà remplie, `SEED_CONTENT=replace` remplace le contenu
du site (le thème, les comptes et les demandes de contact ne sont pas touchés).
