// Seul fichier à modifier à la main : prix, vidéos de l'ouverture, avis Google.
export const CONFIG = {
  // Cours collectif, prix par personne. Saison du 1er du mois de début au dernier jour du mois de fin, inclus.
  pricing: { offSeason: 20, season: 25, seasonStartMonth: 4, seasonEndMonth: 12 },

  // Montage de l'ouverture : 4 extraits d'environ 4 s, ou un seul montage (voir README).
  heroClips: [
    // Extraits provisoires Mixkit (licence Mixkit Stock Video Free), à remplacer par les vidéos de Stéphane.
    { src: 'https://assets.mixkit.co/videos/1076/1076-720.mp4', small: 'https://assets.mixkit.co/videos/1076/1076-360.mp4' },
    { src: 'https://assets.mixkit.co/videos/1128/1128-720.mp4', small: 'https://assets.mixkit.co/videos/1128/1128-360.mp4' },
    { src: 'https://assets.mixkit.co/videos/1074/1074-720.mp4', small: 'https://assets.mixkit.co/videos/1074/1074-360.mp4' },
    { src: 'https://assets.mixkit.co/videos/1127/1127-720.mp4', small: 'https://assets.mixkit.co/videos/1127/1127-360.mp4' },
  ],
  heroClipSeconds: 4,

  // Force de la mer à droite de la page : 0 (calme) à 2 (forte houle, écume large).
  houle: 0.3,

  // Avis Google : clé navigateur restreinte au site et identifiant de la fiche (voir README).
  google: {
    apiKey: '',
    placeId: '',
    mapsUrl: 'https://maps.app.goo.gl/wCiQ2QshkwwX46Ug9',
    // Avis affichés tant que la clé n'est pas renseignée (ou si Google ne répond pas).
    // Copiés depuis la fiche Google en décembre 2026 : note et nombre d'avis à mettre à jour à la main.
    fallback: {
      rating: 4.9,
      count: 68,
      reviews: [
        {
          author: 'Elodie Grabowski',
          authorUrl: 'https://www.google.com/maps/contrib/114215172158468628786/reviews',
          stars: 5,
          when: 'Juin 2026',
          text: "Stéphane est le professeur le plus pédagogue que j'ai rencontré. Il est autant pationné par l'apprentissage que par le surf lui même ! Il prend le temps de nous regarder individuellement et de donner des conseils adaptés à chaque séance et selon les vagues. Le concept du camion est aussi de choisir le meilleur spot selon les conditions. Et pour ne rien enlever, il est super sympa. L'ambiance dans les cours est génial. Allez y les yeux fermés !",
        },
        {
          author: 'Anne Coutouis',
          authorUrl: 'https://www.google.com/maps/contrib/112576130372380404443/reviews',
          stars: 5,
          when: 'Juin 2026',
          text: "Ambiance sympa, et coach génial ; avec Stéphane mojo, quel que soit son niveau, on est coaché et accompagné avec le sourire et un grand professionnalisme. Je recommande Stéphane les yeux fermés !\nLes plus: le groupe WhatsApp où Stéphane propose que des sessions surfables, et des conseils personnalisés que ça soit pour les équipements, et à chaque session des conseils personnalisés pour s'améliorer.\nCe que j'apprecie, c'est que Stéphane a su à multiples reprises me redonner la confiance lors de certains moments pendant les sessions où il y a un coup de mou, ou un manque de confiance sur certaines techniques. Depuis 5 ans, il m'accompagne dans mon évolution et c'est un grand plaisir.\nMerci coach!!! Le meilleur !!",
        },
        {
          author: 'Arun Tamil_Nadu',
          authorUrl: '',
          stars: 5,
          when: 'Juin 2026',
          text: "Stéphane est un super prof de surf, pédagogue avec les petits comme avec les grands. C'est toujours un vrai plaisir de surfer avec lui ! Il partage sa passion avec une énergie communicative et prend le temps de donner des conseils adaptés à chacun. On progresse à son rythme dans une ambiance conviviale, avec un groupe extra. À bientôt pour la prochaine session !",
        },
      ],
    },
  },
};
