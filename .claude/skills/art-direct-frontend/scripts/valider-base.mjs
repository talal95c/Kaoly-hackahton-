// node scripts/valider-base.mjs [dossier-base] [--strict] [--json]
// --preuves vérifie aussi les captures depuis --racine-preuves (défaut : dossier courant).
import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { chargerBase, TYPES, RACINE, FACETTES_MATIERE } from './lib-base.mjs';

const fichierVocabulaire = path.join(RACINE, 'base', 'vocabulaire.json');
export const VOCABULAIRE = fs.existsSync(fichierVocabulaire) ? JSON.parse(fs.readFileSync(fichierVocabulaire, 'utf8')).facettes : {};

export const SIGNATURES = {
  incarne: [['reference'], ['style']],
  emploie: [['reference'], ['procede', 'comportement', 'technique', 'composant', 'outil', 'transformation']],
  applique: [['procede', 'comportement', 'technique'], ['transformation']],
  compose: [['style'], ['procede', 'comportement', 'technique']],
  realise: [['outil'], ['technique', 'comportement']],
  sert: [['style', 'procede', 'comportement', 'technique', 'composant', 'typographie', 'palette', 'grille', 'ton'], ['matiere']],
  ne_convient_pas: [['style', 'procede', 'comportement', 'technique', 'typographie', 'palette', 'grille', 'ton'], ['matiere']],
  associe: [['typographie', 'palette', 'grille', 'ton', 'procede', 'comportement'], ['style']],
  tiree_de: [['palette', 'typographie', 'grille', 'ton'], ['reference', 'asset']],
  variante_de: [Object.keys(TYPES), Object.keys(TYPES)],
  alternative_simple: [['technique', 'comportement'], ['technique', 'comportement']],
  risque_tic_de: [['procede'], ['style']],
  se_trouve_dans: [['reference', 'outil', 'asset', 'composant', 'comportement', 'technique'], ['ressource']],
  inspire: [['reference'], ['reference']],
  recette: [['style', 'comportement', 'technique', 'procede', 'composant', 'grille', 'palette', 'typographie'], ['recette']],
  oppose: [Object.keys(TYPES), Object.keys(TYPES)],
};

export function validerBase(dossier, { preuves = false, racinePreuves = process.cwd() } = {}) {
  const { noeuds, relations, sortantes, entrantes, erreurs, brut } = chargerBase(dossier);
  const echecs = [...erreurs], avertissements = [], exceptions = [];
  const ids = new Set(), aretes = new Set();
  for (const n of brut) {
    const ou = n.id ?? JSON.stringify(n).slice(0, 60);
    if (ids.has(n.id)) echecs.push(`doublon d'identifiant : ${n.id}`);
    ids.add(n.id);
    if (!TYPES[n.type]) { echecs.push(`${ou} : type inconnu « ${n.type} »`); continue; }
    if (!String(n.id).startsWith(TYPES[n.type]) || !/^[a-z0-9-]+$/.test(n.id)) echecs.push(`${ou} : identifiant ou préfixe invalide (${TYPES[n.type]})`);
    for (const c of ['nom', 'resume']) if (typeof n[c] !== 'string' || !n[c].trim()) echecs.push(`${ou} : champ ${c} manquant`);
    if (n.type !== 'recette') {
      if (!['vu', 'lu', 'recherche'].includes(n.statut)) echecs.push(`${ou} : statut invalide`);
      if (typeof n.vu_le !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(n.vu_le) || Number.isNaN(Date.parse(n.vu_le)) || new Date(n.vu_le).toISOString().slice(0, 10) !== n.vu_le) echecs.push(`${ou} : date de consultation invalide`);
    }
    if (!['ressource', 'asset', 'outil', 'recette', 'matiere'].includes(n.type) && !n.pourquoi) echecs.push(`${ou} : pourquoi manquant`);
    if (['style', 'procede', 'reference', 'transformation'].includes(n.type) && !n.casse_si_deplace) avertissements.push(`${ou} : casse_si_deplace manquant`);
    if (n.type === 'transformation') {
      if (!n.test) echecs.push(`${ou} : transformation sans test`);
      if (!FACETTES_MATIERE.includes(n.facette)) echecs.push(`${ou} : facette de transformation hors liste (${FACETTES_MATIERE.join(', ')})`);
    }
    if (n.facettes_matiere !== undefined) {
      const f = n.facettes_matiere;
      if (n.type !== 'matiere' || !f || typeof f !== 'object' || Array.isArray(f)) echecs.push(`${ou} : facettes_matiere réservées aux matières, objet attendu`);
      else for (const [k, v] of Object.entries(f)) {
        if (!FACETTES_MATIERE.includes(k)) echecs.push(`${ou} : facette de matière inconnue « ${k} »`);
        if (!Array.isArray(v) || !v.length || !v.every((x) => typeof x === 'string' && x.trim())) echecs.push(`${ou} : facette ${k} sans exemple`);
      }
    }
    if (n.questions !== undefined && (n.type !== 'matiere' || FACETTES_MATIERE.some((k) => typeof n.questions?.[k] !== 'string' || !n.questions[k].trim()))) echecs.push(`${ou} : questions incomplètes (une par facette)`);
    // `origine` est aussi le champ libre des palettes (objet d'où elles sont tirées) : seule la valeur « essai » appelle une décision.
    if (n.origine === 'essai') {
      if (typeof n.generalisable !== 'boolean') echecs.push(`${ou} : origine « essai » sans décision generalisable`);
      if (typeof n.raison_origine !== 'string' || n.raison_origine.trim().length < 20) echecs.push(`${ou} : origine « essai » sans raison écrite`);
    }
    if (n.captures_hote && (!Array.isArray(n.captures_hote) || !n.captures_hote.every((c) => typeof c === 'string'))) echecs.push(`${ou} : captures_hote invalide`);
    if (n.type === 'reference' && !n.observer) echecs.push(`${ou} : observer manquant`);
    if (n.type === 'ressource' && !n.chercher) echecs.push(`${ou} : chercher manquant`);
    if (n.a_completer || ['resume', 'observer', 'pourquoi', 'casse_si_deplace'].some(c => /^À ÉCRIRE\b/i.test(n[c] ?? ''))) echecs.push(`${ou} : fiche à compléter`);
    if (n.type === 'recette') {
      if (!n.chemin) echecs.push(`${ou} : chemin manquant`);
      else {
        const racine = path.resolve(dossier, '..'), cible = path.resolve(racine, n.chemin);
        if (!cible.startsWith(racine + path.sep) || !fs.existsSync(cible)) echecs.push(`${ou} : fichier local introuvable ou hors skill : ${n.chemin}`);
      }
    }
    for (const c of ['observer', 'chercher', 'pourquoi']) if (n[c] && /^(beau|joli|inspirant|moderne|cool|superbe)\b/i.test(String(n[c]).trim())) avertissements.push(`${ou} : ${c} trop vague`);
    if (n.type === 'palette' && !(Array.isArray(n.couleurs) && n.couleurs.length >= 3 && n.couleurs.every(c => c && typeof c.nom === 'string' && /^#[0-9a-f]{6}$/i.test(c.hex ?? '')))) echecs.push(`${ou} : palette sans 3 couleurs nommées au format #rrggbb`);
    if (n.type === 'palette' && !n.origine) echecs.push(`${ou} : palette sans origine`);
    if (n.type === 'typographie' && !(n.familles && typeof n.familles === 'object' && Object.keys(n.familles).length)) echecs.push(`${ou} : typographie sans familles`);
    if (n.type === 'grille' && !n.structure) echecs.push(`${ou} : grille sans structure`);
    if (n.type === 'ton' && !(n.exemples && typeof n.exemples === 'object' && Object.keys(n.exemples).length >= 2)) echecs.push(`${ou} : ton sans deux exemples`);
    if (n.facettes) {
      if (typeof n.facettes !== 'object' || Array.isArray(n.facettes)) echecs.push(`${ou} : facettes invalides`);
      else for (const [k, v] of Object.entries(n.facettes)) {
        const permis = VOCABULAIRE[k];
        if (!permis) echecs.push(`${ou} : facette inconnue « ${k} »`);
        else for (const x of [].concat(v)) if (!permis.includes(x)) echecs.push(`${ou} : valeur « ${x} » hors vocabulaire pour ${k}`);
      }
    }
    if (n.regimes && (!Array.isArray(n.regimes) || !n.regimes.every(r => ['entree', 'outil', 'retouche'].includes(r)))) echecs.push(`${ou} : régime inconnu`);
    if (n.liens && (!Array.isArray(n.liens) || !n.liens.every(u => { try { return ['http:', 'https:'].includes(new URL(u).protocol); } catch { return false; } }))) echecs.push(`${ou} : liens HTTP(S) invalides`);
    if (n.captures && (!Array.isArray(n.captures) || !n.captures.every(c => typeof c === 'string'))) echecs.push(`${ou} : liste de captures invalide`);
    else if (preuves) for (const c of n.captures ?? []) if (!fs.existsSync(path.resolve(racinePreuves, c))) echecs.push(`${ou} : preuve locale absente : ${c}`);
    if (n.exception_couverture && (typeof n.exception_couverture !== 'object' || Array.isArray(n.exception_couverture) || Object.entries(n.exception_couverture).some(([k,v]) => !['isolement','matiere','references'].includes(k) || typeof v !== 'string' || v.trim().length < 20))) echecs.push(`${ou} : exception de couverture non justifiée`);
  }
  for (const r of relations) {
    const cle = `${r.de}|${r.rel}|${r.vers}`;
    if (aretes.has(cle)) echecs.push(`relation en double : ${cle}`);
    aretes.add(cle);
    const signature = SIGNATURES[r.rel], de = noeuds.get(r.de), vers = noeuds.get(r.vers);
    if (!signature) echecs.push(`relation inconnue « ${r.rel} »`);
    if (!de || !vers) echecs.push(`extrémité absente : ${r.de} → ${r.vers}`);
    if (signature && de && vers && (!signature[0].includes(de.type) || !signature[1].includes(vers.type))) echecs.push(`types incompatibles : ${de.type} —${r.rel}→ ${vers.type} (${cle})`);
    if (r.de === r.vers) echecs.push(`relation sur soi-même : ${cle}`);
    if (r.rel === 'oppose' && (typeof r.note !== 'string' || !r.note.trim())) echecs.push(`opposition sans variable explicitée : ${cle}`);
  }
  for (const n of noeuds.values()) {
    const s = sortantes.get(n.id) ?? [], e = entrantes.get(n.id) ?? [];
    const couverture = (condition, code, message) => {
      if (!condition) return;
      const justification = n.exception_couverture?.[code];
      if (justification) exceptions.push(`${n.id} : ${message} — ${justification}`);
      else avertissements.push(`${n.id} : ${message}`);
    };
    couverture(!s.length && !e.length, 'isolement', 'nœud isolé');
    if (n.type === 'style') {
      couverture(!s.some(r => r.rel === 'sert'), 'matiere', 'aucune matière servie');
      couverture(e.filter(r => r.rel === 'incarne').length < 2, 'references', 'moins de deux références observées');
    }
  }
  return { noeuds: noeuds.size, relations: relations.length,
    parType: Object.fromEntries(Object.keys(TYPES).map(t => [t, brut.filter(n => n.type === t).length])),
    echecs, avertissements, exceptions };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const args = process.argv.slice(2), i = args.indexOf('--racine-preuves');
  const dossier = path.resolve(args.find((a, k) => !a.startsWith('--') && (i < 0 || k !== i + 1)) ?? path.join(RACINE, 'base'));
  const r = validerBase(dossier, { preuves: args.includes('--preuves'), racinePreuves: i >= 0 ? args[i + 1] : process.cwd() });
  if (args.includes('--json')) console.log(JSON.stringify(r, null, 2));
  else {
    console.log(`base : ${r.noeuds} nœuds, ${r.relations} relations`);
    for (const x of r.echecs) console.log('ÉCHEC', x);
    for (const x of r.avertissements) console.log('avert.', x);
    for (const x of r.exceptions) console.log('documenté', x);
    console.log(`${r.echecs.length} échec(s), ${r.avertissements.length} avertissement(s), ${r.exceptions.length} exception(s) documentée(s)`);
  }
  process.exitCode = r.echecs.length || (args.includes('--strict') && r.avertissements.length) ? 1 : 0;
}
