# Mojo Surf, cours de surf à Saint-Gilles-Croix-de-Vie

Site one-page de Mojo Surf, l'école de surf de Stéphane à Saint-Gilles-Croix-de-Vie : cours collectifs de 2 h toute l'année, dès 10 ans, débutants et intermédiaires.

En ligne : https://louistinti.github.io/mojo-surf/ (GitHub Pages, publié depuis la branche `main`, mis à jour en une minute environ après chaque push).

- `blanc-liquide/` renvoie vers la racine : c'est l'ancienne adresse d'essai de cette version.
- `refonte/` est l'autre piste, non retenue : une copie de la branche `refonte`, en ligne mais non indexée par Google.

Design actuel : direction « Blanc liquide » (planche « Test 3 · Blanc liquide » de la maquette Claude Design « Site prof de surf »). Couleurs relevées sur le logo (bleu de la vague, lagon, sable, soleil, bleu nuit), plus le bordeaux de la charte pour les boutons, déclarées en tête de `style.css`. Fond blanc, Barlow Condensed avec une partie des titres en contour. Sur grand écran, une grande vague blanche qui déferle porte le titre et la vidéo se voit dans son creux ; sur téléphone et tablette, la vidéo est en haut et une vague blanche monte du bas. Entre les sections, une houle en SVG qui ondule, et des algues dans les marges à partir de 1180 px. Le bandeau (menu et bouton Contacter) reste collé en haut pendant le défilement. Les deux bascules sont réglées dans `style.css` (1180 px pour l'ouverture, 1024 px pour le menu). Première refonte : `docs/superpowers/specs/2026-10-17-mojo-surf-refonte-design.md`.

## Organisation

| Fichier | Rôle |
|---|---|
| `index.html` | Contenu et structure de la page |
| `assets/css/style.css` | Design et version mobile |
| `assets/js/config.js` | **Le seul fichier à modifier à la main** : prix, vidéos, avis Google |
| `assets/js/pricing.js` | Prix du cours collectif selon la date |
| `assets/js/hero.js` | Montage vidéo de l'ouverture |
| `assets/js/reviews.js` | Avis Google : sélection fixe, ou en direct avec une clé |
| `assets/fonts/` | Polices Barlow et Barlow Condensed (licence OFL), servies par le site |
| `scripts/vagues.mjs` | Dessin des vagues, de l'écume et du contour de la photo. Après une retouche : `node scripts/vagues.mjs` réécrit `index.html` |
| `assets/js/motion.js` | Fige la houle entre les sections si le visiteur préfère réduire les animations, ou s'il appuie sur le bouton pause de l'ouverture |
| `assets/js/main.js` | Branche le tout sur la page |
| `assets/img/` | Logo et photos du camion |
| `tests/` | Tests automatiques |

## Voir en local

```bash
npx http-server . -p 5179 -c-1
```

Puis ouvrir http://localhost:5179/

## Tests

```bash
npm test
```

Les vérifications visuelles (ordre des sections, marges, zones cliquables, taille et contraste du texte, ouverture lisible sur téléphone, avis) sont dans `tests/browser/` et se lancent avec `playwright-cli run-code --filename=...` sur la page ouverte, après avoir fait défiler jusqu'aux avis. À tester à 1440, 1280, 768 et 375 px de large.

## Changer les prix

Dans `assets/js/config.js`, bloc `pricing`. Par défaut : 25 € d'avril à décembre, 20 € de janvier à mars. Le prix affiché change tout seul selon la date du jour du visiteur. Les options matériel (combinaison, chaussons, gants, cagoule) sont écrites dans `index.html`, section « Le cours » et FAQ.

## Remplacer les vidéos de l'ouverture

Les quatre extraits actuels sont provisoires (banque Mixkit, licence gratuite). Pour mettre les vidéos de Stéphane :

1. Exporter chaque extrait en MP4 (H.264), 1280 × 720, environ 4 secondes, sans son, idéalement moins de 4 Mo. Une version légère en 640 × 360 pour le mobile est conseillée.
2. Les déposer dans `assets/video/`.
3. Dans `config.js`, remplacer `heroClips` :

```js
heroClips: [
  { src: 'assets/video/clip1-720.mp4', small: 'assets/video/clip1-360.mp4' },
  { src: 'assets/video/clip2-720.mp4', small: 'assets/video/clip2-360.mp4' },
  { src: 'assets/video/clip3-720.mp4', small: 'assets/video/clip3-360.mp4' },
  { src: 'assets/video/clip4-720.mp4', small: 'assets/video/clip4-360.mp4' },
],
```

Un seul montage de 16 secondes fonctionne aussi : mettre une seule ligne dans `heroClips`. La photo du camion reste affichée si la vidéo ne peut pas jouer (connexion lente, économie de données, préférence « réduire les animations »).

## Activer les vrais avis Google

Sans clé, la section « Leurs expériences » affiche une sélection fixe de vrais avis, copiée depuis la fiche Google en décembre 2026 (`google.fallback` dans `config.js` : note, nombre d'avis et textes, à mettre à jour à la main). Elle s'affiche dès l'ouverture de la page : chargée plus tard, elle décalerait les liens « Contacter » et « FAQ ». Pour afficher les avis en direct à la place :

1. **Créer un projet** sur https://console.cloud.google.com/ (un compte de facturation est demandé par Google, l'usage de ce site reste dans le quota gratuit).
2. **Activer deux API** dans « API et services » : *Maps JavaScript API* et *Places API (New)*.
3. **Créer une clé** dans « Identifiants » > « Créer des identifiants » > « Clé API ».
4. **Restreindre la clé**, indispensable puisqu'elle est visible dans le code :
   - Restrictions d'application : « Sites web », avec `https://louistinti.github.io/*` et `http://localhost:*/*`.
   - Restrictions d'API : uniquement *Maps JavaScript API* et *Places API (New)*.
5. **Plafonner l'usage** : dans « Quotas » de *Places API (New)*, limiter les requêtes par jour (par exemple 30) pour rester dans le quota gratuit. Les avis relèvent du niveau tarifaire le plus élevé de Google (environ 1 000 appels gratuits par mois, à vérifier sur la grille tarifaire en vigueur). Ajouter aussi une alerte de budget à 1 € dans « Facturation ». La page n'appelle Google que lorsque le visiteur approche de la section des avis ; en attendant, ou si le plafond est atteint, la section garde la sélection fixe.
6. **Trouver l'identifiant de la fiche** (Place ID) avec https://developers.google.com/maps/documentation/places/web-service/place-id : chercher « Mojo Surf Saint-Gilles-Croix-de-Vie » et vérifier que le point est bien au 46.68974, -1.93832 (au sud du port, près de la Grande Plage). L'identifiant ressemble à `ChIJ…`.
7. **Renseigner** `apiKey` et `placeId` dans `config.js`, bloc `google`, puis pousser sur `main`.

Les avis en direct ne sont jamais stockés : la page les demande à Google à chaque visite, comme l'exigent les règles de Google. L'API renvoie au maximum 5 avis. Le lien de la fiche (`mapsUrl`) est déjà renseigné.

## À faire relire par Stéphane

- Les textes de la section « À propos » et de la carte du cours, réécrits pour le nouveau design à partir de ses infos (8 personnes, 15 ans, spots, tarifs, matériel).
- Les réponses de la FAQ, en particulier le report de séance sans frais et la confirmation du lieu la veille.
- Les niveaux décrits dans la section « Le cours ».
