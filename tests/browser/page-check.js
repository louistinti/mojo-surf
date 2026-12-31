// Vérification de la page dans le navigateur (playwright-cli run-code --filename=...).
// Renvoie la liste des problèmes trouvés ; une liste vide veut dire OK.
// Faire défiler jusqu'à #avis avant de lancer, pour que les avis soient chargés.
async page => {
  return await page.evaluate(() => {
    const issues = [];
    const need = sel => { if (!document.querySelector(sel)) issues.push(`manque ${sel}`); };
    ['.page > nav.nav', 'main', '#hero .hero-media', '#hero .hero-progress', '#hero .motion-toggle', '#hero .hero-shape', '#hero .hero-swell', '#a-propos', '#cours', '#contact',
     '#avis .reviews-track', '#avis a.reviews-link', '#faq details', 'footer', '[data-price]', '[data-price-schedule]',
     'a[href="tel:+33614263642"]', 'a[href="mailto:mojosurf360@gmail.com"]', '.swell svg animate'].forEach(need);
    if (document.querySelector('canvas.river')) issues.push('ancienne vague canvas.river encore présente');
    // Ordre des sections : À propos, Le cours, Avis, FAQ, puis le contact en pied de page.
    const order = [...document.querySelectorAll('main > section')].map(s => s.id).join(',');
    if (order !== 'a-propos,cours,avis,faq') issues.push(`ordre des sections : ${order}`);
    // FAQ : les questions sont sous le titre, pas à côté.
    const faqH = document.getElementById('faq-title'), faqL = document.querySelector('#faq .faq-list');
    if (faqH && faqL && faqL.getBoundingClientRect().top < faqH.getBoundingClientRect().bottom) issues.push('FAQ : questions à côté du titre');
    // À propos : le texte d'intro en pleine largeur au-dessus, les 4 points en deux colonnes (une sur téléphone).
    const perks = [...document.querySelectorAll('#a-propos .perk')];
    const cols = new Set(perks.map(p => Math.round(p.getBoundingClientRect().left))).size;
    if (perks.length !== 4) issues.push(`${perks.length} points dans À propos au lieu de 4`);
    if (innerWidth > 760 && cols !== 2) issues.push(`À propos : ${cols} colonne(s) au lieu de 2`);
    // Un seul cours.
    if (document.querySelectorAll('#cours article').length !== 1) issues.push('plus d’un cours affiché');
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
    // Les sections coupent ce qui dépasse (overflow clip) : un texte peut sortir de l'écran sans débordement de page.
    const range = document.createRange();
    const cut = [...document.querySelectorAll('header *, main *, footer *')]
      .filter(e => e.getClientRects().length && !e.closest('.reviews-track, [aria-hidden="true"]') && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()))
      .filter(e => { range.selectNodeContents(e); const r = range.getBoundingClientRect(); return r.right > document.documentElement.clientWidth - 8 || r.left < 8; })
      .map(e => e.textContent.trim().slice(0, 24));
    if (cut.length) issues.push(`texte coupé au bord : ${cut.join(' | ')}`);
    // Le titre et l'intro d'À propos ne touchent pas la photo.
    const photo = document.querySelector('.about-photo').getBoundingClientRect();
    const near = [...document.querySelectorAll('#a-propos h2, #a-propos .lede, #a-propos .perk h3')].filter(e => { range.selectNodeContents(e); const r = range.getBoundingClientRect(); return r.right > photo.left + 4 && r.left < photo.right && r.bottom > photo.top && r.top < photo.bottom; }).map(e => e.textContent.slice(0, 20));
    if (near.length) issues.push(`texte sur la photo : ${near.join(' | ')}`);
    const small = [...document.querySelectorAll('a, button, summary')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.height < 44 && getComputedStyle(e).visibility !== 'hidden'; })
      .map(e => `${(e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 24)} ${Math.round(e.getBoundingClientRect().height)}px`);
    if (small.length) issues.push(`zones < 44px : ${small.join(' | ')}`);
    const tiny = [...document.querySelectorAll('body *')].filter(e => e.getClientRects().length && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 12)
      .map(e => `${e.textContent.trim().slice(0, 20)} ${getComputedStyle(e).fontSize}`);
    if (tiny.length) issues.push(`texte < 12px : ${tiny.join(' | ')}`);
    // Lisibilité : le texte courant fait au moins 17 px en Barlow 500 (le 400 est trop fin).
    // Seuls les libellés (surtitres, numéros, dates, crédits) peuvent descendre à 15 px.
    const labels = '.eyebrow, .perk-mark, .price-dates, .credits, .credits *, .review-when, .g-count, .hero-kicker, .btn, .nav-links a, .menu-open, .gear b, .skip, .review-name, .reviews-link';
    const thin = [...document.querySelectorAll('main p, main li, main summary, footer p, .hero-lede')]
      .filter(e => e.getClientRects().length && !e.matches(labels) && !e.closest('.reviews-rating') && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()))
      .filter(e => { const cs = getComputedStyle(e); return parseFloat(cs.fontSize) < 17 || parseInt(cs.fontWeight) < 500; })
      .map(e => { const cs = getComputedStyle(e); return `${e.textContent.trim().slice(0, 24)} ${cs.fontSize}/${cs.fontWeight}`; });
    if (thin.length) issues.push(`texte courant trop petit ou trop fin : ${thin.join(' | ')}`);
    const labelSmall = [...document.querySelectorAll(labels)].filter(e => e.getClientRects().length && parseFloat(getComputedStyle(e).fontSize) < 15)
      .map(e => `${e.textContent.trim().slice(0, 20)} ${getComputedStyle(e).fontSize}`);
    if (labelSmall.length) issues.push(`libellés < 15px : ${labelSmall.join(' | ')}`);
    // Sur ordinateur, le texte courant fait au moins 18 px.
    if (innerWidth >= 1024) {
      const body = parseFloat(getComputedStyle(document.querySelector('#a-propos .perk p:last-child')).fontSize);
      if (body < 18) issues.push(`texte courant à ${body}px sur ordinateur, 18 px attendus`);
    }
    // Contraste AA du texte sur son fond (4,5 : 1, ou 3 : 1 à partir de 24 px ou 18,66 px gras).
    // Hors étoiles (images) et menu fermé. Les liens du bandeau sont dans une bulle blanche, donc vérifiés aussi.
    const rgb = s => (s.match(/[\d.]+/g) || []).map(Number);
    const lum = ([r, g, b]) => { const f = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    const bgOf = el => { for (let n = el; n; n = n.parentElement) { const c = rgb(getComputedStyle(n).backgroundColor); if (c.length >= 3 && (c.length < 4 || c[3] > 0.5)) return c; } return [255, 255, 255]; };
    const lowContrast = [...document.querySelectorAll('body *')]
      .filter(e => e.getClientRects().length && !e.closest('[role="img"], [aria-hidden="true"], .menu') && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()))
      .map(e => {
        const cs = getComputedStyle(e); const fg = rgb(cs.color);
        if (fg.length === 4 && fg[3] === 0) return null; // partie en contour : le trait porte la couleur
        const a = lum(fg), b = lum(bgOf(e)); const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        const size = parseFloat(cs.fontSize), large = size >= 24 || (size >= 18.66 && parseInt(cs.fontWeight) >= 700);
        return ratio < (large ? 3 : 4.5) ? `${e.textContent.trim().slice(0, 20)} ${ratio.toFixed(2)}` : null;
      }).filter(Boolean);
    if (lowContrast.length) issues.push(`contraste insuffisant : ${lowContrast.join(' | ')}`);
    // Bandeau lisible : sous 1180 px il est posé sur le blanc, en bleu nuit ; la grande forme blanche est masquée.
    // Page défilée : le bandeau et son bouton restent en haut, au-dessus du contenu.
    const cta = document.querySelector('.nav .btn-cta').getBoundingClientRect(), hit = document.elementFromPoint(cta.left + cta.width / 2, cta.top + cta.height / 2);
    if (Math.abs(document.querySelector('.nav').getBoundingClientRect().top) > 1 || !hit || !hit.closest('.nav .btn-cta')) issues.push('bandeau non collant');
    if (scrollY > 8 && getComputedStyle(document.querySelector('.nav')).backgroundColor !== 'rgb(255, 255, 255)') issues.push('bandeau sans fond blanc après défilement');
    if (innerWidth < 1180) {
      if (getComputedStyle(document.querySelector('.hero-shape')).display !== 'none') issues.push('forme blanche du grand écran visible sur petit écran');
      const stageR = document.querySelector('.hero-stage').getBoundingClientRect();
      if (document.querySelector('.nav').offsetHeight > stageR.top + scrollY + 1) issues.push('bandeau posé sur la vidéo en petit écran');
      if (stageR.height < 260) issues.push(`vidéo trop basse en petit écran : ${Math.round(stageR.height)}px`);
    } else {
      // En grand écran, le titre reste sur le blanc, à gauche du creux de la vague (34 % de la largeur).
      const right = Math.max(...[...document.querySelectorAll('.hero-copy > *')].map(e => e.getBoundingClientRect().right));
      if (right > innerWidth * 0.34) issues.push(`titre du hero sur la vidéo : bord droit à ${Math.round(right)}px`);
      // Le creux de la vague se ferme avant le bas de l'ouverture : la dernière ligne est toute blanche.
      const foam = document.querySelector('.hero-shape .hero-foam'), m = foam.getScreenCTM().inverse(), bottom = document.getElementById('hero').getBoundingClientRect().bottom - 3;
      const open = Array.from({ length: 60 }, (_, i) => (i + .5) / 60 * innerWidth).filter(x => !foam.isPointInFill(new DOMPoint(x, bottom).matrixTransform(m)));
      if (open.length) issues.push(`vague coupée en bas de l'ouverture, de ${Math.round(open[0])} à ${Math.round(open.at(-1))}px`);
    }
    if (document.querySelector('#avis [aria-live]')) issues.push('aria-live dans les avis');
    const dates = document.querySelector('.price-dates');
    if (!dates || !/avril/.test(dates.textContent) || !/janvier/.test(dates.textContent)) issues.push('mention des tarifs et dates absente');
    if (!document.querySelector('#avis .g-card .g-logo')) issues.push('en-tête Avis Google absent');
    if (document.querySelectorAll('#avis .review').length < 3) issues.push('moins de 3 avis affichés');
    // Toutes les colonnes de texte partagent la même marge latérale.
    const side = Math.round(document.querySelector('#a-propos .inner').getBoundingClientRect().left);
    const off = [...document.querySelectorAll('.nav .brand, .hero-kicker, main .inner, footer .inner')]
      .filter(e => e.getBoundingClientRect().width > 0)
      .map(e => { const r = e.getBoundingClientRect(); return { e, l: Math.round(r.left), rr: Math.round(document.documentElement.clientWidth - r.right) }; })
      .filter(o => (o.e.matches('.nav .brand, .hero-kicker') ? o.l !== side : (Math.abs(o.l - side) > 1 || Math.abs(o.rr - side) > 1)))
      .map(o => `${o.e.className || o.e.tagName} ${o.l}/${o.rr} au lieu de ${side}`);
    if (innerWidth < 1100 && off.length) issues.push(`marges ≠ ${side}px : ${off.join(' | ')}`);
    if (side < 20) issues.push(`marge latérale ${side}px < 20px`);
    return JSON.stringify({ vw: innerWidth, issues });
  });
}
