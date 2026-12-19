// Critique en navigateur en une commande. Écrit un rapport Markdown et une planche d'images.
//
//   node scripts/critique.mjs <dossier | fichier.html | url> [options]
//     --sortie critique/            dossier de sortie (défaut : ./critique)
//     --largeurs 390,1440           largeurs examinées (sous 500 px : émulation tactile)
//     --etats "?vide=1,?erreur=1"   variantes d'URL à capturer en plus (états forcés par l'écran)
//     --touches "ArrowDown Enter r" touches jouées à la plus grande largeur ; animations relevées après chacune
//     --audio                       touche le premier bouton de lecture, puis tape dans le premier champ : l'audio continue-t-il ?
//     --tab 15                      nombre de tabulations relevées (défaut 15)
//     --attente 800                 attente après chargement, en ms
//     --parcours 8                  capture 8 positions sur la longueur du défilement, cherche les contrôles masqués,
//                                   teste l'arrêt à mi-parcours et compare l'aller au retour
//     --comparer autre/rapport.json avis de convergence (fond, accent, police, ossature, premier geste) avec une autre critique ; répétable
//     --sans-registre               n'inscrit pas ce rendu dans le registre des rendus (page qui n'est pas un livrable)
//     --nom "Atelier X, accueil"    nom du rendu dans le registre (défaut : la cible)
//     --strict                      échec sur erreur console ou débordement mesuré ; pas un verdict esthétique
// Produit rapport.md, rapport.json et des captures dont une planche complète de miniatures.
// Chaque critique inscrit le rendu dans le registre (~/.config/art-direct-frontend/registre/rendus.jsonl : fond, accent, polices, ossature, premier geste), sauf
// avec --sans-registre, sous un dossier qui contient .art-direct-sans-registre, ou dans un bac d'essai (registre/DESACTIVE).
//
// Un dossier ou un fichier local est servi par un petit serveur statique sur un port libre,
// ce qui permet les paramètres d'URL. Nécessite Playwright et un Chromium :
//   npm i -D playwright && npx playwright install chromium
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { lancerNavigateur, fermerRessources } from './lib-navigateur.mjs';
import { lireRegistre, inscrire, desactive, cibleDEssai, rapprocher, distance, nomCouleur, signature, nomOssature } from './lib-registre.mjs';

const a = process.argv.slice(2);
const val = (k, d) => { const i = a.indexOf(k); return i > -1 ? a[i + 1] : d; };
const cible = a[0];
if (!cible || cible.startsWith('--')) { console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').filter((l) => l.startsWith('//')).map((l) => l.slice(3)).join('\n')); process.exit(2); }

const sortie = path.resolve(val('--sortie', 'critique'));
fs.mkdirSync(sortie, { recursive: true });
const largeurs = val('--largeurs', '390,1440').split(',').map(Number);
const etats = (val('--etats', '') || '').split(',').filter(Boolean);
const touches = (val('--touches', '') || '').split(' ').filter(Boolean);
const nTab = +val('--tab', 15);
const attente = +val('--attente', 800);
if (!largeurs.length || largeurs.some(l => !Number.isInteger(l) || l < 240 || l > 7680) || !Number.isInteger(nTab) || nTab < 0 || !Number.isFinite(attente) || attente < 0) throw new Error('Largeurs, --tab ou --attente invalides');
let nav, serveur;
const resultats = { cible, largeurs: [], erreurs: [], etats: [] };
try {

// Serveur statique pour les cibles locales.
let base = cible;
if (!/^https?:/.test(cible)) {
  const abs = path.resolve(cible);
  const racine = fs.statSync(abs).isDirectory() ? abs : path.dirname(abs);
  const entree = fs.statSync(abs).isDirectory() ? 'index.html' : path.basename(abs);
  const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.woff2': 'font/woff2', '.woff': 'font/woff', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.glb': 'model/gltf-binary' };
  serveur = http.createServer((req, res) => {
    let chemin;
    try { chemin = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400); return res.end(); }
    if (chemin === '/favicon.ico') { res.writeHead(204); return res.end(); }
    const p = path.resolve(racine, '.' + chemin);
    if (!p.startsWith(racine + path.sep) || !fs.existsSync(p) || fs.statSync(p).isDirectory() || !fs.realpathSync(p).startsWith(fs.realpathSync(racine) + path.sep)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': types[path.extname(p)] ?? 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
  });
  await new Promise((ok) => serveur.listen(0, '127.0.0.1', ok));
  base = `http://127.0.0.1:${serveur.address().port}/${encodeURIComponent(entree)}`;
}

nav = await lancerNavigateur();
const rapport = [`# Critique — ${cible}`, '', `URL examinée : ${base}`, ''];
const images = [];
const note = (s = '') => rapport.push(s);

async function ouvrir(largeur, { reduit = false, url = base } = {}) {
  const mobile = largeur < 500;
  // bypassCSP : la critique injecte ses propres styles (gris, repères) ; une CSP stricte du site les bloquerait (observé sur un site distant, 2026-11-24).
  const ctx = await nav.newContext({ viewport: { width: largeur, height: mobile ? 844 : 900 }, hasTouch: mobile, isMobile: mobile, reducedMotion: reduit ? 'reduce' : 'no-preference', bypassCSP: true });
  await ctx.addInitScript(() => {
    window.__media = []; const p = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () { window.__media.push(this); return p.apply(this, arguments); };
  });
  const page = await ctx.newPage(); const erreurs = [];
  const erreur = message => { erreurs.push(message); resultats.erreurs.push({ largeur, url, message }); };
  page.on('pageerror', (e) => erreur(String(e).slice(0, 160)));
  page.on('console', (m) => { if (m.type() === 'error') erreur(m.text().slice(0, 160)); });
  await page.goto(url, { waitUntil: 'load', timeout: 60000 }); await page.waitForTimeout(attente);
  return { ctx, page, erreurs };
}
const capture = async (page, nom) => { const f = path.join(sortie, nom); await page.screenshot({ path: f }); images.push(f); return f; };

const mesures = (largeurDemandee) => {
  const vw = innerWidth, vh = innerHeight;
  const vis = (r) => r.width > 0 && r.height > 0 && r.top < vh && r.bottom > 0;
  const inter = [...document.querySelectorAll('a[href],button,input,select,textarea,[role=button],[tabindex]:not([tabindex="-1"])')].map((e) => ({ e, r: e.getBoundingClientRect() })).filter(({ r }) => vis(r));
  const nom = (e) => (e.getAttribute('aria-label') || e.innerText || e.value || e.placeholder || e.tagName).trim().replace(/\s+/g, ' ').slice(0, 30);
  // Palette : couleurs de fond et de texte pondérées par surface visible.
  const poids = new Map(); const ajoute = (c, w) => { if (!c || /rgba\(.*, 0\)$/.test(c) || c === 'transparent') return; poids.set(c, (poids.get(c) ?? 0) + w); };
  for (const e of document.querySelectorAll('body, body *')) {
    const r = e.getBoundingClientRect(); if (!vis(r)) continue; const cs = getComputedStyle(e);
    const aire = Math.max(0, Math.min(r.right, vw) - Math.max(r.left, 0)) * Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0));
    ajoute(cs.backgroundColor, aire);
    if ([...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) ajoute(cs.color, aire * 0.15);
  }
  const palette = [...poids.entries()].sort((x, y) => y[1] - x[1]).slice(0, 6).map(([c, w]) => `${c} (${Math.round(100 * w / (vw * vh))} %)`);
  const polices = [...new Set([...document.querySelectorAll('h1,h2,h3,p,li,a,button,td,input')].map((e) => getComputedStyle(e).fontFamily.split(',')[0].replace(/["']/g, '').trim()))].slice(0, 5);
  // Titres : corps, nombre de lignes, mot seul en dernière ligne.
  const titres = [...document.querySelectorAll('h1,h2')].filter((h) => vis(h.getBoundingClientRect())).slice(0, 4).map((h) => {
    const rg = document.createRange(); rg.selectNodeContents(h); const rects = [...rg.getClientRects()];
    const lignes = [...new Set(rects.map((r) => Math.round(r.top)))];
    const derniere = rects.filter((r) => Math.round(r.top) === lignes.at(-1)).reduce((s, r) => s + r.width, 0);
    return `${h.tagName} ${getComputedStyle(h).fontSize} « ${h.innerText.trim().slice(0, 50)} » — ${lignes.length} ligne(s)${lignes.length > 1 && derniere < h.getBoundingClientRect().width * 0.2 ? ', dernière ligne très courte (orphelin probable)' : ''}`;
  });
  // Ossature du premier écran : 6 × 4 points, chacun classé contrôle (C), image (I), texte (T) ou vide (.).
  const media = (e) => { for (let n = e, k = 0; n && n.nodeType === 1 && k < 4; n = n.parentElement, k++) { if (/^(IMG|VIDEO|CANVAS|PICTURE)$/.test(n.tagName) || n instanceof SVGElement) return true; const bi = getComputedStyle(n).backgroundImage; if (bi && /url\(/.test(bi)) return true; } return false; };
  const texte = (e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) || /^(P|H1|H2|H3|H4|LI|SPAN|LABEL|TD|TH|EM|STRONG|BLOCKQUOTE|FIGCAPTION)$/.test(e.tagName);
  const classe = (e) => !e ? '.' : e.closest('a[href],button,input,select,textarea,[role=button],summary') ? 'C' : media(e) ? 'I' : texte(e) ? 'T' : '.';
  let grille = ''; for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) grille += classe(document.elementFromPoint((c + 0.5) * vw / 6, (r + 0.5) * vh / 4));
  const ossature = { grille };
  // Premier geste : premier contrôle visible hors en-tête, navigation et lien d'évitement.
  const premierCtl = inter.map((x) => x.e).find((e) => !e.closest('header,nav,[role=navigation],footer') && !/aller au|passer au|skip/i.test(nom(e))) ?? inter[0]?.e;
  const typeGeste = (e) => e.tagName === 'INPUT' ? (e.type === 'range' ? 'glisser' : /^(text|search|email|number|tel|url|)$/.test(e.type) ? 'saisir' : e.type) : e.tagName === 'SELECT' ? 'choisir' : e.tagName === 'TEXTAREA' ? 'saisir' : e.tagName === 'A' ? 'lien' : 'bouton';
  return {
    largeurDemandee,
    ossature,
    premierGeste: premierCtl ? { type: typeGeste(premierCtl), libelle: nom(premierCtl) } : null,
    largeurContenu: Math.max(document.documentElement.scrollWidth, vw),
    debordement: Math.max(0, Math.max(document.documentElement.scrollWidth, vw) - largeurDemandee),
    hauteurPage: document.documentElement.scrollHeight,
    premierPlan: [...document.querySelectorAll('h1,h2,p,img,video,canvas,svg')].map((e) => ({ e, r: e.getBoundingClientRect() })).filter(({ r }) => vis(r) && r.width * r.height > vw * vh * 0.08).slice(0, 3).map(({ e, r }) => `${e.tagName.toLowerCase()} ${Math.round(100 * Math.min(r.width * r.height, vw * vh) / (vw * vh))} % du cadre`),
    controles: inter.length,
    sous24: inter.filter(({ r }) => r.width < 24 || r.height < 24).map(({ e, r }) => `${nom(e)} ${Math.round(r.width)}×${Math.round(r.height)}`).slice(0, 8),
    sous44: inter.filter(({ r }) => r.width < 44 || r.height < 44).length,
    premiersControles: inter.slice(0, 6).map(({ e, r }) => `${e.tagName.toLowerCase()} « ${nom(e)} » à y=${Math.round(r.top)}`),
    champsSous16: [...document.querySelectorAll('input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=hidden]),select,textarea')].filter((e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 4 && r.height > 4 && cs.visibility !== 'hidden' && +cs.opacity > 0.1 && parseFloat(cs.fontSize) < 16; }).length,
    palette, polices, titres,
    animationsAuRepos: document.getAnimations().filter((x) => x.playState === 'running').length,
  };
};

for (const l of largeurs) {
  const { ctx, page, erreurs } = await ouvrir(l);
  const m = await page.evaluate(mesures, l);
  m.ossature.nom = nomOssature(m.ossature.grille);
  resultats.largeurs.push(m);
  await capture(page, `${l}.png`);
  await page.addStyleTag({ content: 'html{filter:grayscale(1)!important}' }); await capture(page, `${l}-gris.png`);
  note(`## ${l} px`); note();
  note(`- débordement horizontal : ${m.debordement} px ; hauteur de page : ${m.hauteurPage} px`);
  note(`- grands éléments du premier écran : ${m.premierPlan.join(' ; ') || 'aucun au-dessus de 8 %'}`);
  note(`- premiers contrôles : ${m.premiersControles.join(' ; ') || 'aucun'}`);
  note(`- contrôles visibles : ${m.controles} ; sous 24 px : ${m.sous24.length ? m.sous24.join(', ') : 'aucun'} ; sous 44 px : ${m.sous44}`);
  if (m.champsSous16) note(`- champs sous 16 px : ${m.champsSous16} (zoom iOS)`);
  note(`- titres : ${m.titres.join(' | ') || 'aucun visible'}`);
  note(`- ossature du premier écran : ${m.ossature.nom} (${m.ossature.grille.match(/.{6}/g).join('/')}) ; premier geste : ${m.premierGeste ? `${m.premierGeste.type} « ${m.premierGeste.libelle} »` : 'aucun contrôle'}`);
  note(`- palette dominante : ${m.palette.join(', ')}`);
  note(`- polices : ${m.polices.join(', ')}`);
  note(`- animations en cours au repos : ${m.animationsAuRepos}`);
  if (erreurs.length) note(`- erreurs console : ${erreurs.slice(0, 4).join(' | ')}`);
  note();
  await ctx.close();
}

// Clavier, à la plus grande largeur.
{
  const L = Math.max(...largeurs); const { ctx, page } = await ouvrir(L);
  const focus = () => page.evaluate(() => {
    const e = document.activeElement; if (!e || e === document.body) return 'body';
    const cs = getComputedStyle(e); const r = e.getBoundingClientRect();
    // L'anneau peut être porté par l'élément ou par un conteneur proche (:focus-within).
    const porte = (x) => { const c = getComputedStyle(x); return (c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) > 0) || c.boxShadow !== 'none'; };
    const contour = porte(e) || [e.parentElement, e.parentElement?.parentElement].some((x) => x && x !== document.body && porte(x));
    const cx = Math.min(Math.max(r.left + r.width / 2, 0), innerWidth - 1), cy = Math.min(Math.max(r.top + r.height / 2, 0), innerHeight - 1);
    const dessus = document.elementFromPoint(cx, cy); const masque = r.height > 0 && dessus && !e.contains(dessus) && !dessus.contains(e);
    return `${e.tagName.toLowerCase()} « ${(e.getAttribute('aria-label') || e.innerText || e.value || '').trim().replace(/\s+/g, ' ').slice(0, 28)} »${contour ? '' : ' — FOCUS INVISIBLE'}${r.bottom < 0 || r.top > innerHeight ? ' — hors écran (la page n\'a pas défilé jusqu\'à lui)' : masque ? ' — MASQUÉ' : ''}`;
  });
  note(`## Clavier (${L} px)`); note();
  note(`- focus au chargement : ${await focus()}`);
  // Défilement fluide désactivé pour ce relevé : sinon le focus est mesuré pendant que la page glisse encore.
  await page.addStyleTag({ content: 'html,*{scroll-behavior:auto!important}' });
  const ordre = []; for (let i = 0; i < nTab; i++) { await page.keyboard.press('Tab'); await page.waitForTimeout(120); ordre.push(await focus()); }
  note('- ordre de tabulation :'); ordre.forEach((o, i) => note(`  ${i + 1}. ${o}`));
  if (touches.length) {
    await page.reload(); await page.waitForTimeout(attente);
    note('- touches :');
    for (const k of touches) { await page.keyboard.press(k); await page.waitForTimeout(60); const n = await page.evaluate(() => document.getAnimations().filter((x) => x.playState === 'running').length); note(`  - ${k} → ${await focus()} ; animations lancées : ${n}`); }
    await capture(page, `${L}-apres-touches.png`);
  }
  note(); await ctx.close();
}

// Mouvement réduit.
{
  const L = Math.min(...largeurs);
  const n = await ouvrir(L); const r = await ouvrir(L, { reduit: true });
  const anim = (p) => p.evaluate(() => document.getAnimations().filter((x) => x.playState === 'running').map((x) => x.animationName || x.transitionProperty || 'animation').slice(0, 6));
  const canv = (p) => p.evaluate(() => document.querySelectorAll('canvas').length);
  const [an, ar] = [await anim(n.page), await anim(r.page)];
  await capture(r.page, `${L}-mouvement-reduit.png`);
  note(`## Mouvement réduit (${L} px)`); note();
  note(`- animations au repos : ${an.length} sans préférence, ${ar.length} avec « reduce »${ar.length ? ` (${ar.join(', ')})` : ''}`);
  note(`- canevas présents : ${await canv(r.page)} (un canevas qui anime en JavaScript n'apparaît pas ici : vérifier à l'œil sur deux captures espacées)`);
  note(); await n.ctx.close(); await r.ctx.close();
}

// États forcés.
for (const e of etats) {
  const L = Math.min(...largeurs); const urlEtat = new URL(base);
  for (const [k, v] of new URLSearchParams(e.replace(/^[?&]/, ''))) urlEtat.searchParams.set(k, v);
  const u = urlEtat.href;
  const { ctx, page, erreurs } = await ouvrir(L, { url: u });
  const f = await capture(page, `${L}-etat-${e.replace(/[^a-z0-9]+/gi, '_')}.png`);
  resultats.etats.push({ etat: e, url: u, ...(await page.evaluate(mesures, L)) });
  note(`## État ${e}`); note(); note(`- capture : ${path.basename(f)}${erreurs.length ? ` ; erreurs : ${erreurs.slice(0, 2).join(' | ')}` : ''}`); note();
  await ctx.close();
}

// Audio pendant la navigation.
if (a.includes('--audio')) {
  const L = Math.min(...largeurs); const { ctx, page } = await ouvrir(L);
  const etat = () => page.evaluate(() => { const m = window.__media.at(-1); return m ? `${m.paused ? 'en pause' : 'en lecture'} à ${m.currentTime.toFixed(1)} s` : 'aucun média lancé'; });
  const bouton = await page.evaluateHandle(() => [...document.querySelectorAll('button,[role=button],a')].find((e) => e.getBoundingClientRect().width > 0 && !e.disabled && e.getAttribute('aria-disabled') !== 'true' && /écouter|ecouter|lire|lecture|jouer|play/i.test(e.getAttribute('aria-label') || e.innerText || '')));
  note(`## Audio (${L} px)`); note();
  if (bouton.asElement()) {
    await bouton.asElement().scrollIntoViewIfNeeded(); await bouton.asElement().tap().catch(() => bouton.asElement().click());
    await page.waitForTimeout(1500); note(`- après un toucher : ${await etat()}`);
    const champ = page.locator('input[type=search], input[type=text], input:not([type])').first();
    if (await champ.count()) { await champ.fill('a'); await page.waitForTimeout(1200); note(`- pendant une saisie de recherche : ${await etat()}`); }
    note(`- Media Session : ${await page.evaluate(() => navigator.mediaSession?.metadata?.title ?? 'non renseignée')}`);
    await capture(page, `${L}-audio.png`);
  } else note('- aucun bouton de lecture trouvé (libellé écouter, lire, lecture, jouer, play)');
  note(); await ctx.close();
}

// Parcours au défilement : états à position fixée, contrôles masqués, arrêt, retour.
if (+val('--parcours', 0) > 0) {
  const N = +val('--parcours', 0);
  for (const L of largeurs) {
    const { ctx, page } = await ouvrir(L);
    // Le défilement peut appartenir au document ou à un conteneur qui occupe l'écran.
    const max = await page.evaluate(() => {
      const cands = [document.scrollingElement, ...document.querySelectorAll('body *')].filter((e) => e && e.scrollHeight - e.clientHeight > 50 && (e === document.scrollingElement || (e.clientHeight >= innerHeight * 0.6 && /(auto|scroll)/.test(getComputedStyle(e).overflowY))));
      let best = cands.sort((x, y) => (y.scrollHeight - y.clientHeight) - (x.scrollHeight - x.clientHeight))[0];
      if (!best || best.scrollHeight - best.clientHeight < 50) { const m = [...document.querySelectorAll('body *')].filter((e) => e.clientHeight >= innerHeight * 0.6 && e.scrollHeight - e.clientHeight > 200 && (/lenis|scroll/i.test(typeof e.className === 'string' ? e.className : '') || [...e.attributes].some((x) => /scroll/i.test(x.name)))).sort((x, y) => (y.scrollHeight - y.clientHeight) - (x.scrollHeight - x.clientHeight))[0]; if (m) best = m; }
      window.__defil = best ?? document.scrollingElement;
      return window.__defil.scrollHeight - window.__defil.clientHeight;
    });
    const aller = (y) => page.evaluate((y) => { window.__defil.scrollTop = y; }, y);
    // Contrôle testé en cinq points : tous recouverts = recouvert par une scène (normal pendant un rideau) ;
    // centre recouvert mais un bord visible = clic intercepté (défaut probable).
    const masques = () => page.evaluate(() => {
      const res = [];
      for (const e of document.querySelectorAll('a[href],button,input,select,textarea,[role=button],summary')) {
        const r = e.getBoundingClientRect(); const cs = getComputedStyle(e);
        if (r.width < 4 || r.height < 4 || r.bottom <= 0 || r.top >= innerHeight || cs.visibility === 'hidden' || +cs.opacity < 0.2 || e.closest('[inert],[aria-hidden="true"]')) continue;
        const pts = [[.5, .5], [.15, .5], [.85, .5], [.5, .2], [.5, .8]].map(([fx, fy]) => [Math.min(Math.max(r.left + r.width * fx, 0), innerWidth - 1), Math.min(Math.max(r.top + r.height * fy, 0), innerHeight - 1)]);
        const libres = pts.map(([x, y]) => { const d = document.elementFromPoint(x, y); return !d || e.contains(d) || d.contains(e); });
        if (libres[0]) continue;
        const d = document.elementFromPoint(...pts[0]);
        const nom = `« ${(e.getAttribute('aria-label') || e.innerText || e.tagName).trim().replace(/\s+/g, ' ').slice(0, 24)} » sous ${d.tagName.toLowerCase()}${typeof d.className === 'string' && d.className ? '.' + d.className.split(' ')[0] : ''}`;
        // Le recouvrement est-il visible ? On remonte de l'élément du dessus jusqu'à l'ancêtre commun : s'il n'a nulle part de fond opaque, le contrôle se voit mais ne reçoit pas le clic.
        let opaque = false;
        for (let n = d; n && !n.contains(e); n = n.parentElement) {
          const c = getComputedStyle(n); const fond = c.backgroundColor.match(/[\d.]+/g);
          if ((fond && (fond.length < 4 || +fond[3] > 0.5)) || c.backgroundImage !== 'none' || ['IMG', 'VIDEO', 'CANVAS', 'svg'].includes(n.tagName)) { opaque = true; break; }
        }
        res.push({ nom, intercepte: libres.some(Boolean) || !opaque });
      }
      return res.slice(0, 6);
    });
    const lisible = () => page.evaluate(() => [...document.querySelectorAll('h1,h2,h3,p,li')].filter((e) => { const r = e.getBoundingClientRect(); let o = 1; for (let n = e; n && n.nodeType === 1; n = n.parentElement) o *= +getComputedStyle(n).opacity; return r.width && r.top >= 0 && r.bottom <= innerHeight && o > 0.5 && e.innerText.trim() && !e.closest('nav,header,footer,[role=navigation]'); }).map((e) => e.innerText.trim().replace(/\s+/g, ' ').slice(0, 40)).slice(0, 3));
    note(`## Parcours au défilement (${L} px, ${max} px de long)`); note();
    const vignettes = []; const tampons = new Map();
    for (let i = 0; i <= N; i++) {
      const y = Math.round(max * i / N); await aller(y); await page.waitForTimeout(700);
      const nom = `${L}-parcours-${String(i).padStart(2, '0')}.png`; const f = path.join(sortie, nom);
      const buf = await page.screenshot({ path: f }); tampons.set(y, buf); vignettes.push(f);
      const m = await masques(); const t = await lisible();
      const inter = m.filter((x) => x.intercepte).map((x) => x.nom), recouv = m.filter((x) => !x.intercepte).map((x) => x.nom);
      note(`- ${Math.round(100 * i / N)} % : ${t.length ? t.join(' | ') : 'aucun texte entièrement lisible'}${inter.length ? ` — CLIC INTERCEPTÉ (contrôle en partie visible) : ${inter.join(' ; ')}` : ''}${recouv.length ? ` — recouverts (normal si une scène passe dessus) : ${recouv.join(' ; ')}` : ''}`);
    }
    // Arrêt à mi-parcours : la position doit tenir.
    const mi = Math.round(max / 2); await aller(mi); const serie = [];
    for (let i = 0; i < 6; i++) { await page.waitForTimeout(1000); serie.push(await page.evaluate(() => Math.round(window.__defil.scrollTop))); }
    note(`- arrêt de 6 s à mi-parcours : ${new Set(serie).size > 1 ? `la position bouge seule (${serie.join(' → ')})` : 'position stable'}`);
    // Retour : même position atteinte depuis l'aval, image comparée à l'aller.
    const yRef = Math.round(max * Math.round(N / 2) / N);
    await aller(max); await page.waitForTimeout(700); await aller(yRef); await page.waitForTimeout(900);
    const retour = await page.screenshot();
    const ecart = await page.evaluate(async ([a, b]) => {
      const img = (s) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = 'data:image/png;base64,' + s; });
      const [x, y] = await Promise.all([img(a), img(b)]); const w = 160, h = Math.round(160 * x.height / x.width);
      const c = document.createElement('canvas'); c.width = w; c.height = h * 2; const g = c.getContext('2d');
      g.drawImage(x, 0, 0, w, h); g.drawImage(y, 0, h, w, h); const d = g.getImageData(0, 0, w, h * 2).data; let s = 0;
      for (let i = 0; i < w * h * 4; i += 4) s += Math.abs(d[i] - d[i + w * h * 4]) + Math.abs(d[i + 1] - d[i + 1 + w * h * 4]) + Math.abs(d[i + 2] - d[i + 2 + w * h * 4]);
      return +(100 * s / (w * h * 3 * 255)).toFixed(1);
    }, [tampons.get(yRef).toString('base64'), retour.toString('base64')]);
    note(`- retour à ${Math.round(100 * yRef / Math.max(1, max))} % depuis la fin : écart moyen ${ecart} % avec l'aller (${ecart < 3 ? 'même image : piloté par la position' : 'image différente : animation jouée dans le temps, ou contenu vivant'})`);
    note(`- vignettes : ${L}-parcours-*.png`); note();
    images.push(...vignettes);
    await ctx.close();
  }
}

// Planche : chaque largeur en couleur et en gris, en miniature.
{
  const vignettes = images.filter((f) => /^\d+(-gris)?\.png$/.test(path.basename(f)));
  const html = `<meta charset=utf-8><body style="margin:0;background:#777;font:11px monospace;color:#fff"><div style="display:flex;width:max-content;gap:8px;padding:8px;align-items:flex-start">${vignettes.map((f) => `<figure style="margin:0"><img src="data:image/png;base64,${fs.readFileSync(f).toString('base64')}" style="width:240px;display:block"><figcaption>${path.basename(f)}</figcaption></figure>`).join('')}</div>`;
  const ctx = await nav.newContext({ viewport: { width: 400, height: 300 } }); const p = await ctx.newPage(); await p.setContent(html);
  await p.locator('div').first().screenshot({ path: path.join(sortie, 'planche-miniatures.png') }); await ctx.close();
  note('## Images'); note(); note(`- planche-miniatures.png : silhouette en couleur et en gris à chaque largeur`);
  for (const f of images) note(`- ${path.basename(f)}`);
}

// Convergence : palette, polices, ossature et premier geste comparés aux rendus par défaut, au registre des rendus déjà
// produits et, avec --comparer, à d'autres critiques.
// Avis seulement : une ressemblance n'est pas une faute si le sujet la justifie ; elle ne change pas --strict.
{
  const grand = [...resultats.largeurs].sort((x, y) => y.largeur - x.largeur)[0];
  const ici = signature(grand);
  if (ici) {
    note('## Convergence (avis)'); note();
    // Rendus par défaut connus hors de ce projet. Les habitudes propres aux rendus du skill (brun nuit et ambre, série 4)
    // ne sont plus codées ici : elles viennent du registre, qui les a reprises des essais.
    const defauts = [
      { nom: 'ardoise Tailwind slate-900', c: [15, 23, 42] }, { nom: 'indigo-500', c: [99, 102, 241] }, { nom: 'violet-600', c: [124, 58, 237] },
      { nom: 'bleu-600', c: [37, 99, 235] }, { nom: 'zinc-950', c: [9, 9, 11] },
    ];
    const policesDefaut = /^(inter|roboto|arial|helvetica|system-ui|-apple-system|segoe ui|geist|open sans|poppins)$/i;
    const avis = [];
    for (const d of defauts) {
      if (distance(ici.fond, d.c) < 0.04) avis.push(`fond proche de ${d.nom}`);
      if (ici.accent && distance(ici.accent, d.c) < 0.05) avis.push(`accent proche de ${d.nom}`);
    }
    if (policesDefaut.test(ici.police_principale)) avis.push(`police principale « ${ici.police_principale} », celle des rendus par défaut`);
    // Registre : rendus déjà produits (autres cibles) qui partagent fond, accent, police, ossature ou premier geste.
    const cibleAbs = /^https?:/.test(cible) ? cible : path.resolve(cible);
    const deja = lireRegistre().filter((e) => e.cible !== cibleAbs).map((e) => ({ e, proche: rapprocher(ici, e) })).filter((x) => x.proche.length >= 2);
    for (const { e, proche } of deja.slice(0, 6)) avis.push(`déjà vu — ${e.nom ?? e.cible} : même ${proche.join(', ')}`);
    if (deja.length > 6) avis.push(`déjà vu — ${deja.length - 6} autre(s) rendu(s) du registre partagent au moins deux traits`);
    // --comparer : rapports d'autres critiques (fichiers rapport.json ou dossiers qui en contiennent un).
    const autres = a.flatMap((x, i) => (x === '--comparer' ? [a[i + 1]] : [])).map((f) => (fs.existsSync(f) && fs.statSync(f).isDirectory() ? path.join(f, 'rapport.json') : f));
    for (const f of autres) {
      if (!fs.existsSync(f)) { note(`- ${f} : introuvable`); continue; }
      const r = JSON.parse(fs.readFileSync(f, 'utf8'));
      const s = signature([...(r.largeurs ?? [])].sort((x, y) => y.largeur - x.largeur)[0]);
      if (!s) continue;
      const proche = rapprocher(ici, s);
      const nom = r.cible && r.cible !== '.' ? r.cible : path.dirname(f);
      avis.push(`${nom} : ${proche.length ? `même ${proche.join(', ')}${proche.includes('police') ? ` (${ici.police_principale})` : ''}` : 'distinct'}`);
    }
    resultats.convergence = { fond: ici.fond, accent: ici.accent, police: ici.police_principale, ossature: ici.ossature, premier_geste: ici.premier_geste, avis };
    note(`- fond rgb(${ici.fond.join(', ')}) (${nomCouleur(ici.fond)}), accent ${ici.accent ? `rgb(${ici.accent.join(', ')}) (${nomCouleur(ici.accent)})` : 'aucun'}, police ${ici.police_principale || 'inconnue'}`);
    for (const x of avis) note(`- ${x}`);
    if (!avis.length) note('- aucun rapprochement avec les rendus par défaut ni avec le registre');
    note('- une ressemblance ne se corrige que si le sujet ne la justifie pas : voir le test de perte');
    // Inscription au registre, sauf page qui n'est pas un livrable, cible d'essai, ou bac d'essai.
    const raison = a.includes('--sans-registre') ? '--sans-registre' : desactive() ? 'registre désactivé dans ce dossier' : cibleDEssai(cible) ? 'dossier marqué .art-direct-sans-registre' : '';
    if (raison) note(`- registre des rendus : non inscrit (${raison})`);
    else {
      inscrire({ le: new Date().toISOString().slice(0, 10), cible: cibleAbs, nom: val('--nom', path.basename(cibleAbs)), source: 'critique', projet: path.basename(process.cwd()), ...ici });
      note('- registre des rendus : inscrit (une nouvelle critique de la même cible remplace l\'entrée)');
    }
    note();
  }
}

fs.writeFileSync(path.join(sortie, 'rapport.md'), rapport.join('\n') + '\n');
fs.writeFileSync(path.join(sortie, 'rapport.json'), JSON.stringify(resultats, null, 2) + '\n');
console.log(rapport.join('\n'));
console.log(`\nrapport : ${path.join(sortie, 'rapport.md')}`);
if (a.includes('--strict') && (resultats.erreurs.length || [...resultats.largeurs, ...resultats.etats].some(m => m.debordement > 0))) process.exitCode = 1;
} finally { await fermerRessources(nav, serveur); }
