// Les houles entre les sections ondulent avec <animate> (SVG), que le CSS ne peut pas arrêter.
// On les fige ici quand le visiteur préfère réduire les animations, et on les relance s'il change d'avis.

/** Fige (sur la forme de départ) ou relance les animations SVG de chaque élément <svg>. */
export function syncSvgMotion(svgs, reduce) {
  for (const svg of svgs) {
    if (typeof svg.pauseAnimations !== 'function') continue;
    if (reduce) {
      svg.pauseAnimations();
      if (typeof svg.setCurrentTime === 'function') svg.setCurrentTime(0);
    } else {
      svg.unpauseAnimations();
    }
  }
}

/** Applique la préférence « réduire les animations » maintenant et à chaque changement. */
export function watchReducedMotion(svgs, mq) {
  const apply = () => syncSvgMotion(svgs, mq.matches);
  apply();
  if (typeof mq.addEventListener === 'function') mq.addEventListener('change', apply);
  return apply;
}
