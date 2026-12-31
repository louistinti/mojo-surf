# Mojo Surf, version « Blanc liquide » : où regarder

Version retenue, sur `main`. `main` est publiée sur GitHub Pages à chaque envoi. Site d'une page, sans dépendance. Lire la ligne qui correspond à la demande, et s'arrêter là.

| La demande porte sur | Lire | Tests |
|---|---|---|
| Un prix, une vidéo, les avis Google | `assets/js/config.js` | `npm test` |
| Un texte, une section | chercher le texte dans `index.html` (`grep -n`), puis lire ce bloc | `npm test` |
| Le style, la version mobile | chercher la classe dans `assets/css/style.css`. Les couleurs sont en tête du fichier | page ouverte à 1440, 1280, 768 et 375 px |
| Les vagues, l'écume | `scripts/vagues.mjs`, puis `node scripts/vagues.mjs` | `npm test` |
| La vidéo d'ouverture | `assets/js/hero.js` | `tests/hero.test.js` |
| Le calcul du prix selon la date | `assets/js/pricing.js` | `tests/pricing.test.js` |
| L'affichage des avis | `assets/js/reviews.js` | `tests/reviews.test.js` |
| Les animations réduites | `assets/js/motion.js` | `tests/motion.test.js` |
| Le bouton pause (vidéo, vagues, algues) | `.motion-toggle` dans `assets/js/main.js` et `style.css` | `tests/hero.test.js`, `tests/motion.test.js` |
| Les polices | `@font-face` en tête de `assets/css/style.css`, fichiers dans `assets/fonts/` | `tests/repo.test.js` |
| Le menu, le reste du comportement | `assets/js/main.js` | page ouverte |
| Lancer, remplacer les vidéos, publier | `README.md` | |

## Ne pas lire

- `index.html` en entier : 77 Ko, surtout des tracés de vagues écrits par `scripts/vagues.mjs`.
- `docs/superpowers/` : plans de la première refonte.
- `refonte/` et la branche `refonte` : piste non retenue.
- `blanc-liquide/` : simple renvoi vers la racine.

## Règles pour toute modification

- Ne pas modifier à la main les vagues dans `index.html` : le script les réécrit.
- Espacements en multiples de 8. Le bordeaux est réservé aux boutons d'action.
- Les vagues s'arrêtent si le visiteur demande moins d'animations.
- Si la modification ajoute, déplace, renomme ou retire un fichier cité ici, ou change où se trouve un sujet, mettre cette table à jour dans le même commit.
