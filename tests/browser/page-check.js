// Vérification de la page dans le navigateur (playwright-cli run-code --filename=...).
// Renvoie la liste des problèmes trouvés ; une liste vide veut dire OK.
async page => {
  return await page.evaluate(() => {
    const issues = [];
    const need = sel => { if (!document.querySelector(sel)) issues.push(`manque ${sel}`); };
    ['#hero nav.nav', 'main', '#hero .hero-media', '#hero .hero-progress', 'canvas.shore', '#lane', '#side', '#a-propos', '#cours', '#contact', '#avis .reviews-track',
     '#avis a.reviews-link', '#faq details', 'footer', '[data-price]', '[data-price-schedule]'].forEach(need);
    // Chaque section du sommaire existe.
    document.querySelectorAll('#side a').forEach(a => { if (!document.querySelector(a.getAttribute('href'))) issues.push(`sommaire : ${a.getAttribute('href')} introuvable`); });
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
    const labels = '.eyebrow, .perk-mark, .price-dates, .credits, .credits *, .review-when, .g-count, .hero-kicker, .btn, .side-list a, .side-list span, .gear b, .skip, .review-name';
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
    // Le nom, le sommaire et la colonne de texte partagent la même marge gauche.
    const lane = document.getElementById('lane').getBoundingClientRect();
    const side = Math.round(lane.left);
    const off = [...document.querySelectorAll('.nav .brand, .hero-title, #side')]
      .filter(e => e.getBoundingClientRect().width > 0 && !(e.id === 'side' && innerWidth >= 1280))
      .map(e => ({ e, l: Math.round(e.getBoundingClientRect().left) }))
      .filter(o => Math.abs(o.l - side) > 1)
      .map(o => `${o.e.className || o.e.id} ${o.l} au lieu de ${side}`);
    if (off.length) issues.push(`marges ≠ ${side}px : ${off.join(' | ')}`);
    if (side < 28) issues.push(`marge latérale ${side}px < 28px`);
    // Boutons et cartes arrondis, les cartes plus que les boutons.
    const round = sel => { const e = document.querySelector(sel); return e ? parseFloat(getComputedStyle(e).borderTopLeftRadius) : 0; };
    ['.nav .btn', '.btn-phone', '.btn-mail', '.reviews-link', '.g-card', '.course', '.review'].forEach(sel => { if (round(sel) < 8) issues.push(`${sel} : angle ${round(sel)}px < 8px`); });
    if (round('.course') <= round('.btn-phone') || round('.btn-phone') <= round('.nav .btn')) issues.push('arrondis : les grands éléments doivent être plus ronds');
    const cols = getComputedStyle(document.querySelector('.perks')).gridTemplateColumns.split(' ').length;
    if (cols > 2) issues.push(`les 4 points sont sur ${cols} colonnes au lieu de 2`);
    const last = document.querySelector('#side a:last-child');
    if (last.getAttribute('href') !== '#contact' || !/^05/.test(last.textContent.trim())) issues.push('le sommaire ne finit pas par « 05 Contact »');
    // Grand écran : le sommaire est à droite, hors de la colonne de texte.
    if (innerWidth >= 1280) {
      const sb = document.getElementById('side').getBoundingClientRect();
      // La mer est une bande étroite : 40 px d'eau, le sommaire (190 px), 32 px d'eau jusqu'au bord de l'écran.
      const band = Math.round(document.documentElement.clientWidth - sb.left + 40);
      if (band < 240 || band > 290) issues.push(`bande d'eau ${band}px au lieu de 262px`);
      // Le rivage passe 40 px avant le sommaire : 160 px ici, c'est une mer à 120 px du texte au plus loin.
      const gap = Math.round(sb.left - lane.right);
      if (gap < 140 || gap > 180) issues.push(`écart texte / sommaire ${gap}px au lieu de 160px`);
      // Les blocs vont jusqu'au bord de la colonne, sinon le vide revient.
      document.querySelectorAll('.perks, .course, .reviews-track, .faq-list').forEach(e => {
        const w = lane.right - e.getBoundingClientRect().right;
        if (w > 2) issues.push(`${e.className} s'arrête ${Math.round(w)}px avant le bord de la colonne`);
      });
    }
    return JSON.stringify({ vw: innerWidth, issues });
  });
}
