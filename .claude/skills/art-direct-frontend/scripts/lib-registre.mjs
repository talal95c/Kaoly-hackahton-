// Registre des rendus déjà produits : fond, accent, polices, ossature du premier écran, premier geste.
// Alimenté par critique.mjs à chaque critique d'un livrable ; relu par base.mjs --brief (« déjà vu ») et par l'avis de convergence.
// Emplacement : un registre par utilisateur, partagé par tous les projets, hors du dossier du skill
// (la mise à jour d'un plugin remplace ce dossier). Ordre : ART_DIRECT_REGISTRE, puis $XDG_CONFIG_HOME ou ~/.config.
// registre/amorce.jsonl, livré avec le skill, est relu en plus (rendus des essais), jamais réécrit.
// Pas d'inscription : --sans-registre, ART_DIRECT_SANS_REGISTRE=1, un fichier DESACTIVE dans le registre ou dans
// registre/ du skill (bac d'essai : rien n'est lu non plus), ou un fichier .art-direct-sans-registre dans un dossier parent de la cible.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const LOCAL = path.join(import.meta.dirname, '../registre');
const BAC = fs.existsSync(path.join(LOCAL, 'DESACTIVE'));
const GLOBAL = path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'), 'art-direct-frontend', 'registre');
export const DOSSIER = path.resolve(process.env.ART_DIRECT_REGISTRE ?? (BAC ? LOCAL : GLOBAL));
export const FICHIER = path.join(DOSSIER, 'rendus.jsonl');
export const AMORCE = path.join(LOCAL, 'amorce.jsonl');

export const desactive = () => BAC || fs.existsSync(path.join(DOSSIER, 'DESACTIVE')) || process.env.ART_DIRECT_SANS_REGISTRE === '1';
// Vrai si un dossier parent de la cible locale contient .art-direct-sans-registre.
export const cibleDEssai = (cible) => {
  if (/^https?:/.test(String(cible))) return false;
  for (let d = path.resolve(String(cible)); ; d = path.dirname(d)) {
    if (fs.existsSync(path.join(d, '.art-direct-sans-registre'))) return true;
    if (path.dirname(d) === d) return false;
  }
};

const lireJsonl = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\n').filter((l) => l.trim()).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } }) : []);
// Le nom d'ossature se recalcule depuis la grille : un changement de nommage ne demande pas de refaire les critiques.
const avecNom = (e) => (e.ossature?.grille ? { ...e, ossature: { ...e.ossature, nom: nomOssature(e.ossature.grille) } } : e);
// Rendus de l'utilisateur seuls, sans l'amorce : c'est ce fichier qu'on réécrit.
export const lirePropres = () => lireJsonl(FICHIER);

export function lireRegistre() {
  if (BAC) return [];
  const propres = lirePropres(); const vus = new Set(propres.map((e) => e.cible));
  const amorce = process.env.ART_DIRECT_REGISTRE ? [] : lireJsonl(AMORCE).filter((e) => !vus.has(e.cible));
  return [...amorce, ...propres].map(avecNom);
}

// Une entrée par rendu : une nouvelle critique de la même cible remplace la précédente.
export function inscrire(entree) {
  fs.mkdirSync(DOSSIER, { recursive: true });
  const autres = lirePropres().filter((e) => e.cible !== entree.cible);
  fs.writeFileSync(FICHIER, [...autres, entree].map((e) => JSON.stringify(e)).join('\n') + '\n');
}

// ---------- Couleur ----------
const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
export const oklab = (c) => {
  const [r, g, b] = c.map(lin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
};
export const distance = (x, y) => { const [p, q] = [oklab(x), oklab(y)]; return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
export const chroma = (c) => { const [, A, B] = oklab(c); return Math.hypot(A, B); };
export const hex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
// Nom approximatif, pour qu'un humain reconnaisse la couleur dans « déjà vu » (mêmes seuils que palettes.mjs).
export function nomCouleur(c) {
  if (!c) return 'aucun';
  const [L, A, B] = oklab(c); const C = Math.hypot(A, B); const h = ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360;
  if (L > 0.93 && C < 0.03) return 'blanc cassé';
  // Les fonds très sombres des essais (#17110d) ont une chroma d'environ 0,01 : au-dessus de 0,008, la teinte se nomme.
  if (L < 0.22) return C < 0.008 ? 'noir' : (h > 30 && h < 110 ? 'brun nuit' : h > 160 && h < 290 ? 'bleu nuit' : 'nuit');
  if (C < 0.025) return L > 0.75 ? 'gris clair' : L > 0.45 ? 'gris' : 'gris sombre';
  if (C < 0.06 && h > 50 && h < 110) return L > 0.8 ? 'crème' : 'sable';
  const n = h < 20 ? 'rose' : h < 45 ? 'rouge' : h < 70 ? 'orange' : h < 100 ? 'ambre' : h < 125 ? 'jaune' : h < 165 ? 'vert' : h < 200 ? 'vert d’eau' : h < 250 ? 'bleu' : h < 290 ? 'indigo' : h < 330 ? 'violet' : 'rose';
  return L < 0.45 && /orange|ambre|jaune/.test(n) ? 'brun' : n;
}

// Résumé d'un relevé de critique.mjs (une largeur) : fond (couleur la plus étendue), accent (la plus saturée), polices,
// ossature du premier écran et premier geste. Les anciens rapports n'ont ni ossature ni premier geste : champs nuls.
const rgb = (s) => (String(s).match(/rgba?\(([^)]+)\)/)?.[1] ?? '').split(',').slice(0, 3).map(Number);
export function signature(m) {
  const cs = (m?.palette ?? []).map(rgb).filter((c) => c.length === 3 && c.every(Number.isFinite));
  if (!cs.length) return null;
  const accent = [...cs].sort((x, y) => chroma(y) - chroma(x))[0];
  return { fond: cs[0], accent: chroma(accent) > 0.06 ? accent : null, polices: m.polices ?? [], police_principale: (m.polices ?? [])[0] ?? '', ossature: m.ossature ?? null, premier_geste: m.premierGeste ?? null };
}

// Nom d'une ossature à partir de sa grille 6 × 4 (C contrôle, I image, T texte, . vide), lue ligne par ligne.
export function nomOssature(g) {
  if (!g || g.length !== 24) return 'inconnue';
  const n = (ch, f = () => true) => [...g].filter((x, i) => x === ch && f(i)).length;
  if (n('I') >= 17) return 'image plein cadre';
  if (n('I') >= 5 && Math.abs(n('I', (i) => i % 6 < 3) - n('I', (i) => i % 6 >= 3)) >= 4) return 'texte et image côte à côte';
  if (n('C') >= 7) return 'surface de contrôles (liste ou outil)';
  if (n('T') >= 12) return 'texte dominant';
  if (n('I') >= 8) return 'image dominante';
  if (n('.') >= 14) return 'vide dominant, contenu ramassé';
  return 'mixte';
}

// ---------- Rapprochement ----------
export const SEUILS = { fond: 0.04, accent: 0.05, ossature: 5 };
const hamming = (a, b) => (a && b && a.length === b.length ? [...a].filter((x, i) => x !== b[i]).length : Infinity);
// Deux premiers gestes sont les mêmes s'ils ont le même type et, pour un bouton ou un lien, le même libellé :
// deux pages qui s'ouvrent sur un champ à remplir commencent par le même geste, quel que soit le texte d'exemple.
const geste = (g) => (!g ? '' : /^(saisir|glisser|choisir)$/.test(g.type) ? g.type : `${g.type}|${String(g.libelle ?? '').toLowerCase().trim()}`);
export function rapprocher(ici, autre) {
  const proche = [];
  if (ici.fond && autre.fond && distance(ici.fond, autre.fond) < SEUILS.fond) proche.push('fond');
  if (ici.accent && autre.accent && distance(ici.accent, autre.accent) < SEUILS.accent) proche.push('accent');
  const p1 = (ici.polices ?? [])[0]?.toLowerCase(), p2 = (autre.polices ?? [])[0]?.toLowerCase();
  if (p1 && p1 === p2) proche.push('police');
  if (hamming(ici.ossature?.grille, autre.ossature?.grille) <= SEUILS.ossature) proche.push('ossature');
  if (geste(ici.premier_geste) && geste(ici.premier_geste) === geste(autre.premier_geste)) proche.push('premier geste');
  return proche;
}

// Regroupe les rendus par valeur proche, pour la liste « déjà vu » : les valeurs vues au moins une fois, les plus fréquentes d'abord.
export function dejaVu(entrees = lireRegistre()) {
  const grouper = (cle, proche) => {
    const groupes = [];
    for (const e of entrees.filter((x) => x[cle])) {
      const g = groupes.find((x) => proche(x.valeur, e[cle]));
      if (g) g.rendus.push(e.nom ?? e.cible); else groupes.push({ valeur: e[cle], rendus: [e.nom ?? e.cible] });
    }
    return groupes.sort((x, y) => y.rendus.length - x.rendus.length);
  };
  return {
    total: entrees.length,
    fonds: grouper('fond', (a, b) => distance(a, b) < SEUILS.fond),
    accents: grouper('accent', (a, b) => distance(a, b) < SEUILS.accent),
    polices: grouper('police_principale', (a, b) => a.toLowerCase() === b.toLowerCase()),
    ossatures: grouper('ossature', (a, b) => a.nom === b.nom),
    gestes: grouper('premier_geste', (a, b) => geste(a) === geste(b)),
  };
}
