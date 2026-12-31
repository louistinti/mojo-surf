/** Sources à charger : la version légère (`small`) sur petit écran quand elle existe. */
export function clipSources(clips, small) {
  return clips.map(c => (typeof c === 'string' ? c : (small && c.small) || c.src));
}

/** Le montage ne démarre que s'il y a des clips, sans préférence de mouvement réduit ni économie de données. */
export function canPlayMontage({ count, reducedMotion, saveData }) {
  return count > 0 && !reducedMotion && !saveData;
}

/**
 * Passe `next` au premier plan. Le clip précédent reste plein juste dessous pendant le fondu :
 * si les deux étaient à moitié transparents, la photo d'attente se verrait au travers.
 */
export function bringForward(videos, next) {
  const prev = videos.find(v => v !== next && v.classList.contains('is-active')) || null;
  videos.forEach(v => {
    v.classList.toggle('is-under', v === prev);
    v.classList.toggle('is-active', v === next);
  });
  return prev;
}

/**
 * Retient le montage tant qu'il reste au moins une raison (onglet caché, ouverture hors écran, pause du visiteur).
 * `apply(true)` à la première raison, `apply(false)` quand la dernière disparaît.
 */
export function makeHold(apply) {
  const reasons = new Set();
  return (reason, on) => {
    const before = reasons.size > 0;
    if (on) reasons.add(reason); else reasons.delete(reason);
    const now = reasons.size > 0;
    if (now !== before) apply(now);
  };
}

/**
 * Montage en boucle de l'ouverture : fondu entre les clips toutes les `seconds` secondes,
 * barre de progression en 4 segments. Un clip n'apparaît qu'une fois prêt ; en attendant, le précédent continue.
 * La photo ne sert qu'avant le premier clip, ou si rien ne peut être lu.
 * Renvoie hold(raison, oui) pour l'arrêter et le relancer, ou null si le montage ne démarre pas.
 */
export function startHeroMontage(root, clips, seconds) {
  if (!root) return null;
  const media = root.querySelector('.hero-media');
  const segments = [...root.querySelectorAll('.hero-progress i')];
  const small = window.matchMedia('(max-width: 860px)').matches;
  const sources = clipSources(clips, small);
  const ok = canPlayMontage({
    count: sources.length,
    reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    saveData: Boolean(navigator.connection && navigator.connection.saveData),
  });
  if (!ok || !media) return null;

  const single = sources.length === 1;
  const steps = single ? segments.length : sources.length;
  const videos = sources.map((src, i) => {
    const v = document.createElement('video');
    v.className = 'hero-video';
    v.muted = true;
    v.defaultMuted = true;
    v.playsInline = true;
    v.setAttribute('playsinline', '');
    v.setAttribute('aria-hidden', 'true');
    v.preload = i === 0 ? 'auto' : 'none'; // le suivant se charge à l'approche de son tour
    v.loop = single;
    v.src = src;
    media.appendChild(v);
    return v;
  });

  let index = 0;
  let timer = null;
  let started = false;
  let held = false;
  let turn = 0; // numéro du dernier changement demandé : un clip prêt trop tard est ignoré

  const paint = () => {
    root.style.setProperty('--clip-duration', `${seconds}s`);
    segments.forEach((s, i) => {
      s.classList.toggle('done', i < index);
      s.classList.remove('run');
    });
    const current = segments[index];
    if (current) { void current.offsetWidth; current.classList.add('run'); }
  };

  // Lance le clip puis, seulement quand il a des images à montrer, le passe devant.
  const show = async i => {
    const mine = ++turn;
    const v = single ? videos[0] : videos[i];
    if (!single) v.currentTime = 0;
    let wait;
    // Le premier clip prend le temps qu'il faut (la photo est là) ; ensuite, un clip trop lent est sauté.
    const late = new Promise((_, no) => { if (started) wait = setTimeout(() => no(new Error('clip trop lent')), 5000); });
    try { await Promise.race([v.play(), late]); } finally { clearTimeout(wait); }
    if (mine !== turn) return false;
    if (single) { v.classList.add('is-active'); return true; }
    bringForward(videos, v);
    // Une fois le fondu fini, les autres clips s'arrêtent et le suivant se charge.
    setTimeout(() => {
      if (mine !== turn && !v.classList.contains('is-active')) return;
      videos.forEach(other => { if (other !== v) { other.classList.remove('is-under'); if (mine === turn) other.pause(); } });
      videos[(i + 1) % videos.length].preload = 'auto';
    }, 700);
    return true;
  };

  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      const next = (index + 1) % steps;
      let ok = true;
      if (!single) ok = await show(next).catch(() => null);
      if (ok === false || held) return; // un changement plus récent a pris la main, ou le montage est arrêté
      index = next;
      if (ok) paint();
      schedule();
    }, seconds * 1000);
  };

  const abort = () => {
    clearTimeout(timer);
    videos.forEach(v => v.remove());
    root.classList.remove('is-playing');
  };

  videos[0].addEventListener('error', () => { if (!started) abort(); }, { once: true });
  show(0).then(() => {
    started = true;
    root.classList.add('is-playing');
    paint();
    if (held) stop(); else schedule();
  }).catch(abort);

  function stop() {
    turn++;
    clearTimeout(timer);
    videos.forEach(v => v.pause());
  }

  const hold = makeHold(on => {
    held = on;
    if (!started) return; // arrêté dès que le premier clip est prêt
    if (on) { stop(); return; }
    paint();
    show(index).catch(() => {});
    schedule();
  });
  document.addEventListener('visibilitychange', () => hold('onglet', document.hidden));
  new IntersectionObserver(entries => hold('hors-ecran', !entries[entries.length - 1].isIntersecting)).observe(root);
  return hold;
}
