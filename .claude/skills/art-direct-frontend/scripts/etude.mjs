// Étude d'un site de référence : premier écran, carte du parcours au défilement, arrêts, retour,
// clavier, mouvement réduit, pile technique. Produit une fiche Markdown, des planches, et un nœud
// « reference » à compléter pour la base.
//
//   node scripts/etude.mjs <url> [--sortie etudes/<nom>] [--pas 10] [--attente 6000] [--largeur 1440]
//     --pas      nombre d'états capturés sur la longueur du parcours (défaut 10)
//     --attente  attente après chargement, en ms (sites WebGL : 15000 ou plus sans GPU)
//
// Ce que l'étude ne voit pas : la sensation du geste (vitesse, inertie) et le son. Sans GPU, une scène
// WebGL peut tourner à moins d'une image par seconde : les états à position fixée restent valables.
import fs from 'node:fs';
import path from 'node:path';
import { lancerNavigateur } from './lib-navigateur.mjs';

const a = process.argv.slice(2);
const val = (k, d) => { const i = a.indexOf(k); return i > -1 ? a[i + 1] : d; };
const url = a[0];
if (!url || !/^https?:/.test(url)) { console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').filter((l) => l.startsWith('//')).map((l) => l.slice(3)).join('\n')); process.exit(2); }
const nom = new URL(url).hostname.replace(/^www\./, '').replace(/[^a-z0-9]+/gi, '-');
const sortie = path.resolve(val('--sortie', `etudes/${nom}`)); fs.mkdirSync(sortie, { recursive: true });
const PAS = +val('--pas', 10), ATT = +val('--attente', 6000), L = +val('--largeur', 1440);
if (!Number.isInteger(PAS) || PAS < 1 || PAS > 100 || !Number.isFinite(ATT) || ATT < 0 || !Number.isInteger(L) || L < 240 || L > 7680) throw new Error('--pas, --attente ou --largeur invalide');
const nav = await lancerNavigateur({ logiciel: true });
try {
const J = { type: 'jpeg', quality: 70 };
const fiche = [`# Étude — ${url}`, '', `Date : ${new Date().toISOString().slice(0, 10)}. Chromium piloté, rendu logiciel. Les captures doivent être regardées avant de qualifier la référence de « vue ».`, ''];
const f = (s = '') => fiche.push(s);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Le défilement peut être celui du document ou d'un conteneur (sites à défilement maison).
const conteneur = () => {
  const cands = [document.scrollingElement, ...document.querySelectorAll('body *')].filter((e) => e && e.scrollHeight - e.clientHeight > 200 && (e === document.scrollingElement || e.clientHeight >= innerHeight * 0.6) && /(auto|scroll)/.test(getComputedStyle(e).overflowY + (e === document.scrollingElement ? 'auto' : '')));
  let best = cands.sort((x, y) => (y.scrollHeight - y.clientHeight) - (x.scrollHeight - x.clientHeight))[0];
  if (!best || best.scrollHeight - best.clientHeight < 50) { const m = [...document.querySelectorAll('body *')].filter((e) => e.clientHeight >= innerHeight * 0.6 && e.scrollHeight - e.clientHeight > 200 && (/lenis|scroll/i.test(typeof e.className === 'string' ? e.className : '') || [...e.attributes].some((x) => /scroll/i.test(x.name)))).sort((x, y) => (y.scrollHeight - y.clientHeight) - (x.scrollHeight - x.clientHeight))[0]; if (m) best = m; }
  return best ?? document.scrollingElement;
};
const pile = () => {
  const s = [...document.scripts].map((x) => x.src).join(' ') + ' ' + document.documentElement.outerHTML.slice(0, 400000);
  const t = (re) => re.test(s);
  return {
    generateur: document.querySelector('meta[name=generator]')?.content ?? null,
    frameworks: [t(/__NEXT_DATA__|\/_next\//) && 'Next.js', t(/\/_nuxt\//) && 'Nuxt', t(/\/_astro\/|astro-island/) && 'Astro', t(/webflow/i) && 'Webflow', t(/framerusercontent|framer\.com/) && 'Framer', t(/wp-content\/(themes|plugins)/) && 'WordPress', t(/sveltekit|__sveltekit/) && 'SvelteKit', t(/shopify/i) && 'Shopify'].filter(Boolean),
    animation: [(window.gsap || t(/gsap/i)) && 'GSAP', (window.ScrollTrigger || t(/ScrollTrigger/)) && 'ScrollTrigger', (document.querySelector('.lenis, html.lenis') || t(/lenis/i)) && 'Lenis', t(/locomotive-scroll/i) && 'Locomotive Scroll', t(/barba/i) && 'Barba', t(/swup/i) && 'Swup', t(/framer-motion|data-framer/) && 'Motion/Framer', t(/lottie/i) && 'Lottie', t(/rive\.app|@rive-app/) && 'Rive', t(/splinetool|spline-viewer/) && 'Spline', t(/theatre/i) && 'Theatre.js'].filter(Boolean),
    rendu3d: { three: !!(window.THREE || t(/three(\.module)?(\.min)?\.js|three@/)), canevas: document.querySelectorAll('canvas').length, webgl: [...document.querySelectorAll('canvas')].some((c) => { try { return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } }) },
    css: { scrollTimeline: t(/animation-timeline/), viewTransition: t(/view-transition/), snap: t(/scroll-snap-type/) },
    polices: [...new Set([...document.fonts].filter((x) => x.status === 'loaded').map((x) => x.family.replace(/["']/g, '')))].slice(0, 8),
  };
};

// 1. Premier écran, repos, puis pointeur.
const ctx = await nav.newContext({ viewport: { width: L, height: 900 } });
const page = await ctx.newPage();
const t0 = Date.now(); await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 }); await sleep(ATT);
// Fenêtre de consentement : on refuse si possible, sinon on accepte, pour voir le site lui-même.
const consentement = async (pg) => {
  for (const re of [/^(do not accept|reject all|refuse(r)?( tout)?|tout refuser|decline|deny|continuer sans accepter|only necessary|necessary only)$/i, /^(accept( all)?( cookies)?|tout accepter|accepter|j'accepte|agree|ok|got it)$/i]) {
    const b = pg.getByRole('button', { name: re }).first();
    if (await b.count() && await b.isVisible().catch(() => false)) { await b.click({ timeout: 3000 }).catch(() => {}); await sleep(1500); return re.source.startsWith('^(do') ? 'refusé' : 'accepté'; }
  }
  return 'aucun';
};
const cons = await consentement(page);
await page.screenshot({ path: path.join(sortie, '01-repos.jpg'), ...J });
await sleep(3000); await page.screenshot({ path: path.join(sortie, '02-repos-3s-plus-tard.jpg'), ...J });
await page.mouse.move(L * 0.2, 300); await sleep(500); await page.mouse.move(L * 0.8, 600, { steps: 20 }); await sleep(1200);
await page.screenshot({ path: path.join(sortie, '03-apres-pointeur.jpg'), ...J });
const p = await page.evaluate(pile);
const premier = await page.evaluate(() => ({
  titre: document.title, h1: document.querySelector('h1')?.innerText.trim().slice(0, 120) ?? null,
  texteVisible: [...document.querySelectorAll('h1,h2,h3,p,a,button')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.top < innerHeight && r.bottom > 0 && +getComputedStyle(e).opacity > 0.2; }).map((e) => e.innerText.trim().replace(/\s+/g, ' ')).filter(Boolean).slice(0, 10),
  animations: document.getAnimations().filter((x) => x.playState === 'running').length,
}));
f('## Premier écran'); f();
f(`- consentement : ${cons}`);
f(`- titre : ${premier.titre} ; h1 : ${premier.h1 ?? '—'} ; prêt après environ ${Math.round((Date.now() - t0) / 1000)} s`);
f(`- textes visibles : ${premier.texteVisible.join(' | ') || 'aucun (canevas seul ?)'}`);
f(`- animations CSS/WAAPI en cours au repos : ${premier.animations}`);
f('- captures : 01-repos.jpg, 02-repos-3s-plus-tard.jpg (la scène vit-elle à l\'arrêt ?), 03-apres-pointeur.jpg (répond-elle au pointeur ?)'); f();
f('## Pile technique repérée'); f();
f(`- générateur : ${p.generateur ?? '—'} ; frameworks : ${p.frameworks.join(', ') || '—'}`);
f(`- animation et défilement : ${p.animation.join(', ') || '—'}`);
f(`- 3D : three ${p.rendu3d.three ? 'oui' : 'non'}, ${p.rendu3d.canevas} canevas${p.rendu3d.webgl ? ' (WebGL)' : ''}`);
f(`- CSS : animation-timeline ${p.css.scrollTimeline ? 'oui' : 'non'}, view-transition ${p.css.viewTransition ? 'oui' : 'non'}, scroll-snap ${p.css.snap ? 'oui' : 'non'}`);
f(`- polices chargées : ${p.polices.join(', ') || '—'}`); f();

// 2. Carte du parcours, arrêts, retour.
const geo = await page.evaluate(`(() => { const e = (window.__c = (${conteneur.toString()})()); return { max: e.scrollHeight - e.clientHeight, doc: e === document.scrollingElement }; })()`);
const setY = (y) => page.evaluate((y) => { window.__c.scrollTop = y; }, y);
const getY = () => page.evaluate(() => Math.round(window.__c.scrollTop));
f('## Parcours'); f();
f(`- longueur : ${geo.max} px (${(geo.max / 900).toFixed(1)} hauteurs d'écran), défilement ${geo.doc ? 'du document' : 'd\'un conteneur maison'}`);
const etats = [];
for (let i = 0; i <= PAS; i++) {
  const y = Math.round(geo.max * i / PAS); await setY(y); await sleep(2500);
  const nomf = `parcours-${String(i).padStart(2, '0')}-${Math.round(100 * i / PAS)}pc.jpg`;
  await page.screenshot({ path: path.join(sortie, nomf), ...J });
  const txt = await page.evaluate(() => [...document.querySelectorAll('h1,h2,h3,p')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.top < innerHeight && r.bottom > 0 && +getComputedStyle(e).opacity > 0.3; }).map((e) => e.innerText.trim().replace(/\s+/g, ' ').slice(0, 50)).filter(Boolean).slice(0, 3).join(' | '));
  etats.push(`  - ${Math.round(100 * i / PAS)} % (${nomf}) : ${txt || 'aucun texte lisible'}`);
}
f('- états (ce qui est lisible à chaque position) :'); etats.forEach((e) => f(e));
const arrets = [];
for (const fr of [0.07, 0.35, 0.65]) {
  const y = Math.round(geo.max * fr); await setY(y); const serie = [];
  for (let i = 0; i < 8; i++) { await sleep(1000); serie.push(await getY()); }
  const bouge = new Set(serie).size > 1; arrets.push(`${Math.round(fr * 100)} % : ${bouge ? `la position bouge seule (${serie[0]} → ${serie.at(-1)}, aimantation ?)` : 'position stable'}`);
  await page.screenshot({ path: path.join(sortie, `arret-${Math.round(fr * 100)}pc.jpg`), ...J });
}
f(`- arrêts de 8 s : ${arrets.join(' ; ')}`);
await setY(geo.max); await sleep(2500);
for (const fr of [0.65, 0.35]) { await setY(Math.round(geo.max * fr)); await sleep(2500); await page.screenshot({ path: path.join(sortie, `retour-${Math.round(fr * 100)}pc.jpg`), ...J }); }
f('- retour : comparer retour-65pc.jpg et retour-35pc.jpg aux états de l\'aller (même image = piloté par la position ; image différente = joué dans le temps)'); f();

// 3. Clavier.
await setY(0); await sleep(1500);
const tab = [];
for (let i = 0; i < 12; i++) { await page.keyboard.press('Tab'); await sleep(250); tab.push(await page.evaluate(() => { const e = document.activeElement; if (!e || e === document.body) return 'body'; const cs = getComputedStyle(e); return `${e.tagName.toLowerCase()} « ${(e.getAttribute('aria-label') || e.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 24)} »${(cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || cs.boxShadow !== 'none' ? '' : ' (focus invisible ?)'}`; })); }
const y0 = await getY(); await page.keyboard.press('PageDown'); await sleep(1500); const y1 = await getY();
f('## Clavier'); f(); f(`- ordre de tabulation : ${tab.join(' > ')}`); f(`- Page suivante : ${y1 - y0 > 0 ? `avance de ${y1 - y0} px` : 'ne fait pas défiler'}`); f();
await ctx.close();

// 4. Mobile et mouvement réduit.
const m = await nav.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
const pm = await m.newPage(); const urls = [];
pm.on('framenavigated', (fr) => { if (fr === pm.mainFrame()) urls.push(fr.url()); });
await pm.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 }); await sleep(ATT); await consentement(pm);
await pm.screenshot({ path: path.join(sortie, 'mobile-reduit-1.jpg'), ...J }); await sleep(3000);
await pm.screenshot({ path: path.join(sortie, 'mobile-reduit-2.jpg'), ...J });
const mm = await pm.evaluate(() => ({ url: location.href, debord: Math.max(0, Math.max(document.documentElement.scrollWidth, innerWidth) - 390), petites: [...document.querySelectorAll('a,button')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.top < innerHeight && r.bottom > 0 && (r.width < 24 || r.height < 24); }).length, anims: document.getAnimations().filter((x) => x.playState === 'running').length }));
f('## Mobile (390 px) en mouvement réduit'); f();
f(`- URL finale : ${mm.url}${new Set(urls).size > 1 ? ` (redirection : ${[...new Set(urls)].join(' → ')})` : ''}`);
f(`- débordement : ${mm.debord} px ; cibles sous 24 px visibles : ${mm.petites} ; animations CSS en cours malgré « reduce » : ${mm.anims}`);
f('- comparer mobile-reduit-1.jpg et mobile-reduit-2.jpg : si l\'image change, la scène ignore la préférence (animation en JavaScript ou WebGL)'); f();
await m.close(); await nav.close();

// 5. Nœud à compléter.
const noeud = { id: `ref-${nom}`, type: 'reference', nom: premier.titre, resume: 'À ÉCRIRE : ce que c\'est, en une phrase.', observer: 'À ÉCRIRE après lecture visuelle des captures : premier écran, repos, geste, mobile.', pourquoi: 'À ÉCRIRE', casse_si_deplace: 'À ÉCRIRE', discipline: 'web', regimes: ['entree'], liens: [url], statut: 'recherche', a_completer: true, vu_le: new Date().toISOString().slice(0, 10), captures: [path.relative(process.cwd(), sortie)], tags: [...p.frameworks, ...p.animation, p.rendu3d.webgl ? 'webgl' : null].filter(Boolean) };
f('## Nœud à compléter pour la base'); f(); f('```json'); f(JSON.stringify(noeud)); f('```');
fs.writeFileSync(path.join(sortie, 'fiche.md'), fiche.join('\n') + '\n');
console.log(fiche.join('\n'));
console.log(`\nfiche : ${path.join(sortie, 'fiche.md')}`);
} finally { await nav.close(); }
