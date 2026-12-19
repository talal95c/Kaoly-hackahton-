// Couverture de la base au regard des cibles de l'ontologie. Sans dépendance.
//   node scripts/rapport-couverture.mjs [--strict] [--json]
//   --strict : sortie en échec si une cible n'est pas atteinte.
// Les cibles visent une base qui puisse proposer, pour un sujet, des directions complètes :
// style relié à ses dimensions (grille, typographie, palette), procédés testables, références regardées.
import path from 'node:path';
import { chargerBase, FACETTES_MATIERE } from './lib-base.mjs';

const { noeuds, relations } = chargerBase();
const N = [...noeuds.values()];
const infos = [];
const de = (id, rel) => relations.filter((r) => r.de === id && (!rel || r.rel === rel));
const vers = (id, rel) => relations.filter((r) => r.vers === id && (!rel || r.rel === rel));
const typ = (t) => N.filter((n) => n.type === t);
const pct = (a, b) => (b ? Math.round((100 * a) / b) : 0);
const typeDe = (id) => noeuds.get(id)?.type;

const refs = typ('reference');
const lignes = [];
const cible = (nom, valeur, seuil, sens = '>=') => {
  const ok = sens === '>=' ? valeur >= seuil : valeur <= seuil;
  lignes.push({ nom, valeur, seuil: `${sens} ${seuil}`, ok });
};
const complets = (liste, test) => liste.filter(test).length;

cible('matières', typ('matiere').length, 40);
// La matière générique « sujet inconnu » ne sert aucun sujet : elle n'entre pas dans les décomptes de service.
const matieres = typ('matiere').filter((m) => m.id !== 'mat-sujet-inconnu');
cible('matières servies par au moins 3 entrées', complets(matieres, (m) => vers(m.id, 'sert').length >= 3), 40);
// Ancienne cible (série 4) passée en information le 23 novembre 2026 : plus de styles par sujet ne fait qu'agrandir le jeu de cartes.
infos.push({ nom: 'matières servies par au moins 3 styles (information, plus une cible)', valeur: complets(matieres, (m) => vers(m.id, 'sert').filter((r) => r.de.startsWith('sty-') && !/essai/i.test(r.note ?? '')).length >= 3) });
// Qualité : une matière sert à poser des questions ; chacune doit avoir ses huit facettes, avec au moins un exemple par facette.
cible('matières avec leurs huit facettes et un exemple par facette', complets(matieres, (m) => FACETTES_MATIERE.every((k) => m.facettes_matiere?.[k]?.length)), matieres.length);
cible('matière générique « sujet inconnu » avec une question par facette', +FACETTES_MATIERE.every((k) => noeuds.get('mat-sujet-inconnu')?.questions?.[k]), 1);
const transformations = typ('transformation');
cible('transformations', transformations.length, 10);
cible('transformations avec test et au moins une référence observée', complets(transformations, (t) => t.test && vers(t.id, 'emploie').some((r) => noeuds.get(r.de)?.statut === 'vu')), transformations.length);
infos.push({ nom: 'transformations dont une référence observée est hors web', valeur: complets(transformations, (t) => vers(t.id, 'emploie').some((r) => { const x = noeuds.get(r.de); return x?.statut === 'vu' && x.discipline && x.discipline !== 'web'; })) });
// Une palette mesurée sur une page hôte (Fonts in Use, Wikipédia, une archive en ligne) décrit l'interface autour de l'objet, pas l'objet.
const capture = (p) => String(p.origine ?? '').replace(/^capture\s+/, '');
const surHote = (p) => {
  const c = capture(p); const refs = de(p.id, 'tiree_de').map((r) => noeuds.get(r.vers)).filter(Boolean);
  return refs.some((r) => (r.captures_hote ?? []).includes(c)) || (/wiki|commons/i.test(path.basename(c)) && !refs.some((r) => /wikipedia/.test(r.id)));
};
cible('palettes mesurées sur une page hôte', complets(typ('palette'), surHote), 0, '<=');
cible('nœuds nés d\'essais sans décision écrite (généralisable ou non)', complets(N, (n) => n.origine === 'essai' && (typeof n.generalisable !== 'boolean' || !n.raison_origine)), 0, '<=');
// Les contre-exemples (rendus par défaut à éviter) ne comptent ni comme styles ni comme styles complets.
const stylesReels = typ('style').filter((s) => !s.contre_exemple);
cible('styles (hors contre-exemples)', stylesReels.length, 40);
cible('styles complets (3 réf. dont 1 hors web, 2 matières, 1 contre-indication, grille, typo, palette)', complets(stylesReels, (s) => {
  const r = vers(s.id, 'incarne').map((x) => noeuds.get(x.de)).filter(Boolean);
  const assoc = vers(s.id, 'associe').map((x) => typeDe(x.de));
  return r.length >= 3 && r.some((x) => x.discipline && x.discipline !== 'web') && de(s.id, 'sert').length >= 2 && de(s.id, 'ne_convient_pas').length >= 1
    && ['grille', 'typographie', 'palette'].every((t) => assoc.includes(t));
}), 40);
cible('procédés', typ('procede').length, 100);
cible('procédés complets (désigne, test, matière, référence)', complets(typ('procede'), (p) => p.designe && p.test && de(p.id, 'sert').length && vers(p.id, 'emploie').length), 100);
cible('comportements', typ('comportement').length, 45);
cible('comportements complets (durée, interruption, mouvement réduit, fréquence, référence)', complets(typ('comportement'), (c) => c.duree && c.interruption && c.mouvement_reduit && c.frequence && vers(c.id, 'emploie').length), 45);
cible('techniques', typ('technique').length, 35);
cible('techniques avec coût, repli et alternative simple', complets(typ('technique'), (t) => t.cout && t.repli && relations.some((r) => r.rel === 'alternative_simple' && (r.de === t.id || r.vers === t.id))), 35);
cible('typographies', typ('typographie').length, 40);
cible('typographies libres d\'usage', complets(typ('typographie'), (t) => t.usage_libre === true), 20);
cible('palettes', typ('palette').length, 30);
cible('palettes tirées d\'une référence ou d\'un objet', complets(typ('palette'), (p) => de(p.id, 'tiree_de').length || p.origine), 30);
cible('grilles', typ('grille').length, 20);
cible('tons', typ('ton').length, 15);
cible('relations « ne convient pas »', relations.filter((r) => r.rel === 'ne_convient_pas').length, 60);
cible('références', refs.length, 150);
cible('références regardées (% vu)', pct(complets(refs, (r) => r.statut === 'vu'), refs.length), 60);
cible('références hors web (%)', pct(complets(refs, (r) => r.discipline && r.discipline !== 'web'), refs.length), 25);
cible('recettes', typ('recette').length, 20);
cible('nœuds isolés sans exception documentée', complets(N, (n) => !n.exception_couverture?.isolement && !relations.some((r) => r.de === n.id || r.vers === n.id)), 0, '<=');
cible('statut recherche (%)', pct(complets(N, (n) => n.statut === 'recherche'), N.length), 10, '<=');

const atteintes = lignes.filter((l) => l.ok).length;
if (process.argv.includes('--json')) console.log(JSON.stringify({ atteintes, total: lignes.length, lignes, infos }, null, 2));
else {
  console.log(`Couverture : ${atteintes} / ${lignes.length} cibles atteintes (${N.length} nœuds, ${relations.length} relations)\n`);
  for (const l of lignes) console.log(`${l.ok ? 'ok   ' : 'MANQUE'} ${l.nom.padEnd(96)} ${String(l.valeur).padStart(5)}  (${l.seuil})`);
  console.log('');
  for (const l of infos) console.log(`info   ${l.nom.padEnd(96)} ${String(l.valeur).padStart(5)}`);
}
if (process.argv.includes('--strict') && atteintes < lignes.length) process.exitCode = 1;
