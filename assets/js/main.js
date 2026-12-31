import { CONFIG } from './config.js';
import { collectifPrice } from './pricing.js';
import { startHeroMontage } from './hero.js';
import { watchReducedMotion } from './motion.js';
import { loadReviews, normalizePlace, fallbackReviews, reviewsMarkup, ratingLabel, moreLabel } from './reviews.js';

document.documentElement.classList.add('js');

/* ---------- Prix du cours collectif ---------- */
const p = collectifPrice(new Date());
document.querySelectorAll('[data-price]').forEach(el => { el.textContent = p.price; });
document.querySelectorAll('[data-price-schedule]').forEach(el => { el.textContent = p.schedule; });

/* ---------- Bandeau collant : fond blanc et ombre dès que la page défile ---------- */
const nav = document.querySelector('.nav');
const stick = () => nav.classList.toggle('is-stuck', window.scrollY > 8);
window.addEventListener('scroll', stick, { passive: true });
stick();

/* ---------- Menu mobile ---------- */
const menu = document.getElementById('menu');
const openBtn = document.querySelector('.menu-open');
const closeBtn = menu.querySelector('.menu-close');

function setMenu(open) {
  menu.hidden = !open;
  openBtn.setAttribute('aria-expanded', String(open));
  document.body.style.overflow = open ? 'hidden' : '';
  (open ? closeBtn : openBtn).focus();
}
openBtn.addEventListener('click', () => setMenu(true));
closeBtn.addEventListener('click', () => setMenu(false));
menu.querySelectorAll('a').forEach(a => a.addEventListener('click', () => setMenu(false)));
document.addEventListener('keydown', e => {
  if (menu.hidden) return;
  if (e.key === 'Escape') setMenu(false);
  if (e.key === 'Tab') {
    const items = menu.querySelectorAll('a, button');
    const first = items[0], last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
});

/* ---------- Vidéo de l'ouverture, vagues et algues : un seul bouton pour tout arrêter ---------- */
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
const holdHero = startHeroMontage(document.getElementById('hero'), CONFIG.heroClips, CONFIG.heroClipSeconds);
const swells = watchReducedMotion([...document.querySelectorAll('.swell svg')], reduce);

const motionBtn = document.querySelector('.motion-toggle');
const showMotionBtn = () => { motionBtn.hidden = reduce.matches; }; // rien ne bouge : rien à arrêter
showMotionBtn();
reduce.addEventListener('change', showMotionBtn);
motionBtn.addEventListener('click', () => {
  const paused = document.documentElement.classList.toggle('is-paused');
  motionBtn.setAttribute('aria-label', paused ? 'Relancer les animations' : 'Mettre les animations en pause');
  holdHero?.('visiteur', paused);
  swells.pause(paused);
});

/* ---------- Avis Google ---------- */
const avis = document.getElementById('avis');
const track = avis.querySelector('.reviews-track');
const prev = avis.querySelector('.reviews-prev');
const next = avis.querySelector('.reviews-next');

function updateReviews() {
  // « Lire la suite » n'apparaît que si le texte est coupé.
  // Toutes les mesures d'abord, les changements ensuite : les alterner relance la mise en page à chaque avis.
  const cards = [...track.querySelectorAll('.review:not(.is-open)')].map(card => {
    const text = card.querySelector('.review-text');
    return { more: card.querySelector('.review-more'), cut: text.scrollHeight > text.clientHeight + 1 };
  });
  const max = track.scrollWidth - track.clientWidth - 2, left = track.scrollLeft;
  cards.forEach(({ more, cut }) => { more.hidden = !cut; });
  prev.hidden = next.hidden = max <= 0;
  prev.disabled = left <= 2;
  next.disabled = left >= max;
}

function renderReviews(data) {
  const rating = avis.querySelector('.reviews-rating');
  avis.querySelector('.reviews-link').href = (data && data.url) || CONFIG.google.mapsUrl;
  if (!data || !data.reviews.length) return; // la section garde le titre et le bouton vers Google
  track.innerHTML = reviewsMarkup(data);
  rating.innerHTML = ratingLabel(data);
  avis.classList.remove('is-empty');
  [track, rating].forEach(el => { el.hidden = false; });
  requestAnimationFrame(updateReviews);
}

const step = () => (track.firstElementChild?.getBoundingClientRect().width || 0) + 16;
prev.addEventListener('click', () => track.scrollBy({ left: -step(), behavior: 'smooth' }));
next.addEventListener('click', () => track.scrollBy({ left: step(), behavior: 'smooth' }));
track.addEventListener('scroll', updateReviews, { passive: true });
window.addEventListener('resize', updateReviews);
document.fonts?.ready.then(updateReviews); // la coupure dépend de la police
track.addEventListener('click', e => {
  const btn = e.target.closest('.review-more');
  if (!btn) return;
  const card = btn.closest('.review');
  const open = card.classList.toggle('is-open');
  const label = moreLabel(card.querySelector('.review-name').textContent, open);
  btn.setAttribute('aria-expanded', String(open));
  btn.setAttribute('aria-label', label.name);
  btn.textContent = label.text;
});

// Les avis de config.js s'affichent tout de suite : chargés pendant le défilement, ils décalaient la page
// et « Contacter » s'arrêtait avant le numéro de téléphone.
renderReviews(fallbackReviews(CONFIG.google));

// Google n'est appelé que si le visiteur approche de la section, pour ménager le quota gratuit.
// Données simulées pour les tests en local uniquement.
const mock = ['localhost', '127.0.0.1'].includes(location.hostname) && window.__mockPlace;
if (mock || (CONFIG.google.apiKey && CONFIG.google.placeId)) {
  const avisIO = new IntersectionObserver(async entries => {
    if (!entries.some(e => e.isIntersecting)) return;
    avisIO.disconnect();
    const live = mock ? normalizePlace(mock) : await loadReviews(CONFIG.google);
    if (live && live.reviews.length) renderReviews(live);
  }, { rootMargin: '600px 0px' });
  avisIO.observe(avis);
}

/* ---------- Apparitions au défilement ---------- */
const io = new IntersectionObserver(entries => {
  entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
}, { rootMargin: '0px 0px -8% 0px' });
document.querySelectorAll('.reveal').forEach(el => io.observe(el));
