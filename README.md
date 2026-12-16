# Mojo Surf, école de surf itinérante

Site one-page pour Mojo Surf, école de surf itinérante en Vendée (Saint-Gilles-Croix-de-Vie, La Sauzaie et les Dunes à Bretignolles-sur-Mer, Les Sables-d'Olonne).

En ligne : https://louistinti.github.io/mojo-surf/ (GitHub Pages, publié depuis la branche `main`, mis à jour à chaque push).

Deux refontes à comparer, en ligne à côté de la version actuelle et non indexées par Google :

- https://louistinti.github.io/mojo-surf/refonte/ : copie de la branche `refonte`, dans `refonte/`.
- https://louistinti.github.io/mojo-surf/blanc-liquide/ : copie de la branche `claude/refonte-blanc-liquide-9c96e6`, dans `blanc-liquide/`.

Ces dossiers sont des copies de `index.html` et `assets/` : pour les mettre à jour, modifier la branche puis recopier (avec les adresses du sous-dossier et la balise `noindex`).

- Un seul fichier, `index.html` : HTML, CSS et JS sans dépendance, polices Outfit et Nunito via Google Fonts.
- Carte illustrée en SVG avec un camion rouge qui se déplace de spot en spot, synchronisée avec le carrousel.
- Prix du cours collectif affiché selon la saison (20 € hors saison, 25 € du 1er avril au 30 septembre), calculé à partir de la date du jour.
- Chaque carte de cours s'ouvre en fiche (pop-up native `<dialog>`) avec le détail, le nombre de personnes maximum, le prix par personne, les options matériel cochables avec total mis à jour, et un bouton Réserver qui présélectionne la formule dans le formulaire.
- Mode clair et sombre selon le réglage du système, version mobile dédiée (menu plein écran, barre « Réserver » fixe en bas, balayage dans le carrousel).

## Voir en local

```bash
npx http-server . -p 5179 -c-1
```

## Modifier les données

Tout ce qui change est en tête du `<script>` dans `index.html` :

- `PRICING` : les deux prix du cours collectif et les bornes de la haute saison.
- `SPOTS` : nom, lieu, position sur la carte (`x`, `y` dans le repère du SVG), description et photos de chaque spot.

Pour tester le prix saisonnier depuis la console du navigateur : `mojoApplySeasonPrice(new Date(2026, 6, 1))` affiche le tarif été, `mojoApplySeasonPrice(new Date(2026, 10, 1))` le tarif hors saison.

## Remplacer la carte par un dessin

Le trait de côte et la route sont les deux `<path>` (classes `coast` et `road`) dans le `<svg id="map">`. On peut les remplacer par n'importe quel dessin dans le même `viewBox` (`0 0 400 600`), puis ajuster les coordonnées `x` et `y` de chaque spot dans `SPOTS`. Les points, les étiquettes et le camion sont générés et positionnés par le script.

## Avant une mise en ligne

- **Le formulaire n'envoie rien.** Pour le brancher sur Formspree : créer un formulaire sur formspree.io, ajouter `action="https://formspree.io/f/XXXX" method="POST"` sur la balise `<form>`, et retirer la ligne `e.preventDefault()` dans le gestionnaire `submit` du script (la validation côté client reste).
- **Les photos du site sont encore des images Unsplash temporaires**, y compris le van de l'ouverture. Le logo et les vraies photos du camion sont dans le dépôt (`Mojo_logo.jpeg`, `mojo_logo_truck.jpeg`, `truck_boards.jpeg`, `truck_board_side.jpeg`) mais pas encore intégrés à la page.
- **Contacts** : le téléphone `06 14 26 36 42` est confirmé (il est peint sur le camion). L'email `mojosurf360@gmail.com` vient de la page Facebook de l'école et reste à vérifier.
- **Textes à faire relire par le moniteur** : descriptions des spots, textes des fiches de cours, taille maximale du cours collectif (8 personnes), âge minimum (8 ans), condition de nage (25 m), modalités de paiement (sur place, sans acompte) et délai de réponse (24 h) ont été rédigés pour la maquette.
