// Chargement de la base (noeuds.jsonl, relations.jsonl) et index communs.
import fs from 'node:fs';
import path from 'node:path';

export const RACINE = path.resolve(import.meta.dirname, '..');
export const TYPES = {
  matiere: 'mat-', style: 'sty-', procede: 'pro-', composant: 'cmp-', comportement: 'cpt-',
  technique: 'tec-', outil: 'out-', reference: 'ref-', ressource: 'res-', asset: 'ast-', recette: 'rec-',
  typographie: 'typ-', palette: 'pal-', grille: 'gri-', ton: 'ton-', transformation: 'trf-',
};
export const RELATIONS = ['incarne', 'emploie', 'compose', 'realise', 'sert', 'alternative_simple', 'risque_tic_de', 'se_trouve_dans', 'inspire', 'recette', 'oppose', 'ne_convient_pas', 'associe', 'tiree_de', 'variante_de', 'applique'];
// Les huit facettes d'une matière : les questions à poser à tout métier, dans cet ordre.
export const FACETTES_MATIERE = ['unites', 'instruments', 'documents', 'gestes', 'defauts', 'temps', 'lieux', 'vocabulaire'];
export const NOMS_FACETTES = { unites: 'unités de mesure', instruments: 'instruments', documents: 'documents de travail', gestes: 'gestes', defauts: 'défauts et accidents', temps: 'rythme et saison', lieux: 'lieux', vocabulaire: 'vocabulaire' };
// Un nœud né d'un essai n'est proposé comme piste ou comme règle que s'il est marqué généralisable.
export const proposable = (n) => n.origine !== 'essai' || n.generalisable === true;

export function lireJsonl(fichier) {
  if (!fs.existsSync(fichier)) return { items: [], erreurs: [`fichier manquant : ${fichier}`] };
  const items = []; const erreurs = [];
  fs.readFileSync(fichier, 'utf8').split('\n').forEach((l, i) => {
    if (!l.trim()) return;
    try {
      const x = JSON.parse(l);
      if (!x || typeof x !== 'object' || Array.isArray(x)) throw new Error('objet attendu');
      items.push(x);
    } catch (e) { erreurs.push(`${path.basename(fichier)}:${i + 1} JSON invalide (${e.message})`); }
  });
  return { items, erreurs };
}

export function chargerBase(dossier = path.join(RACINE, 'base')) {
  const n = lireJsonl(path.join(dossier, 'noeuds.jsonl'));
  const r = lireJsonl(path.join(dossier, 'relations.jsonl'));
  const noeuds = new Map(n.items.map((x) => [x.id, x]));
  const sortantes = new Map(); const entrantes = new Map();
  for (const rel of r.items) {
    if (!sortantes.has(rel.de)) sortantes.set(rel.de, []);
    if (!entrantes.has(rel.vers)) entrantes.set(rel.vers, []);
    sortantes.get(rel.de).push(rel); entrantes.get(rel.vers).push(rel);
  }
  return { noeuds, relations: r.items, sortantes, entrantes, erreurs: [...n.erreurs, ...r.erreurs], brut: n.items };
}

// Normalisation pour la recherche : minuscules, sans accents ni ponctuation.
export const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export function texteDe(n) {
  return norm([n.id, n.nom, n.resume, n.pourquoi, n.observer, n.chercher, n.signes, n.designe, n.tags, n.objets, n.gestes, n.documents, n.vocabulaire].flat().filter(Boolean).join(' '));
}
