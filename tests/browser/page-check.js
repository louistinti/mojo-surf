// Vérification de la page dans le navigateur (playwright-cli run-code --filename=...).
// Renvoie la liste des problèmes trouvés ; une liste vide veut dire OK.
async page => {
  return await page.evaluate(() => {
    const issues = [];
    const need = sel => { if (!document.querySelector(sel)) issues.push(`manque ${sel}`); };
    ['#hero nav.nav', 'main', '#hero .hero-media', '#hero .hero-progress', 'canvas.river', '#lane', '#a-propos', '#cours', '#contact', '#avis .reviews-track',
     '#avis a.reviews-link', '#faq details', 'footer', '[data-price]', '[data-price-schedule]'].forEach(need);
    if (document.querySelectorAll('main > .flow').length < 2) issues.push('moins de 2 sections pour la vague');
    const progress = document.querySelectorAll('#hero .hero-progress i').length;
    if (progress !== 4) issues.push(`hero-progress a ${progress} segments au lieu de 4`);
    const ctas = [...document.querySelectorAll('a.btn-cta')].map(a => a.textContent.trim());
    if (!ctas.length || ctas.some(t => t !== 'Contacter')) issues.push(`boutons d'action : ${JSON.stringify(ctas)}`);
    // La voix de Stéphane, hors citations des avis clients.
    const avis = document.getElementById('avis');
    const text = document.body.innerText.replace(avis ? avis.innerText : '', '');
    if (/\b(nous|notre|nos)\b/i.test(text)) issues.push('« nous / notre / nos » présent');
    if (/[—–]/.test(text)) issues.push('tiret cadratin ou demi-cadratin présent');
    if (document.documentElement.scrollWidth > document.documentElement.clientWidth) issues.push(`débordement horizontal ${document.documentElement.scrollWidth}px`);
    const small = [...document.querySelectorAll('a, button, summary')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.height < 44 && getComputedStyle(e).visibility !== 'hidden'; })
      .map(e => `${(e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 24)} ${Math.round(e.getBoundingClientRect().height)}px`);
    if (small.length) issues.push(`zones < 44px : ${small.join(' | ')}`);
    const tiny = [...document.querySelectorAll('body *')].filter(e => e.getClientRects().length && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 12)
      .map(e => `${e.textContent.trim().slice(0, 20)} ${getComputedStyle(e).fontSize}`);
    if (tiny.length) issues.push(`texte < 12px : ${tiny.join(' | ')}`);
    // Lisibilité : le texte courant fait au moins 17 px en Barlow 500 (le 400 est trop fin sur le sable).
    // Seuls les libellés (surtitres, numéros, dates, crédits) peuvent descendre à 15 px.
    const labels = '.eyebrow, .perk-mark, .price-dates, .credits, .credits *, .review-when, .g-count, .hero-kicker, .btn, .nav-links a, .menu-open, .gear b, .skip, .review-name';
    const thin = [...document.querySelectorAll('main p, main li, main summary, footer p, .hero-lede')]
      .filter(e => e.getClientRects().length && !e.matches(labels) && !e.closest('.reviews-rating') && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()))
      .filter(e => { const cs = getComputedStyle(e); return parseFloat(cs.fontSize) < 17 || parseInt(cs.fontWeight) < 500; })
      .map(e => { const cs = getComputedStyle(e); return `${e.textContent.trim().slice(0, 24)} ${cs.fontSize}/${cs.fontWeight}`; });
    if (thin.length) issues.push(`texte courant trop petit ou trop fin : ${thin.join(' | ')}`);
    const labelSmall = [...document.querySelectorAll(labels)].filter(e => e.getClientRects().length && parseFloat(getComputedStyle(e).fontSize) < 15)
      .map(e => `${e.textContent.trim().slice(0, 20)} ${getComputedStyle(e).fontSize}`);
    if (labelSmall.length) issues.push(`libellés < 15px : ${labelSmall.join(' | ')}`);
    if (document.querySelector('#avis [aria-live]')) issues.push('aria-live dans les avis');
    const dates = document.querySelector('.price-dates');
    if (!dates || !/avril/.test(dates.textContent) || !/janvier/.test(dates.textContent)) issues.push('mention des tarifs et dates absente');
    if (!document.querySelector('#avis .g-card .g-logo')) issues.push('en-tête Avis Google absent');
    if (document.querySelectorAll('#avis .review').length < 3) issues.push('moins de 3 avis affichés');
    // Toutes les colonnes de texte partagent la même marge, celle où passe la vague.
    const side = Math.round(document.getElementById('lane').getBoundingClientRect().left);
    const off = [...document.querySelectorAll('.nav .brand, main .inner, footer .inner')]
      .filter(e => e.getBoundingClientRect().width > 0)
      .map(e => { const r = e.getBoundingClientRect(); return { e, l: Math.round(r.left), rr: Math.round(document.documentElement.clientWidth - r.right) }; })
      .filter(o => (o.e.matches('.nav .brand') ? o.l !== side : (Math.abs(o.l - side) > 1 || Math.abs(o.rr - side) > 1)))
      .map(o => `${o.e.className || o.e.tagName} ${o.l}/${o.rr} au lieu de ${side}`);
    if (innerWidth < 1100 && off.length) issues.push(`marges ≠ ${side}px : ${off.join(' | ')}`);
    // Le texte ne doit pas passer sous la vague : le couloir garde au moins 28px de marge.
    if (side < 28) issues.push(`marge latérale ${side}px < 28px`);
    return JSON.stringify({ vw: innerWidth, issues });
  });
}
