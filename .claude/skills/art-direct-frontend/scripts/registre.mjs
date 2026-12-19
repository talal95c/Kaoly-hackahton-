// Registre des rendus déjà produits (~/.config/art-direct-frontend/registre/rendus.jsonl, voir lib-registre.mjs). critique.mjs l'alimente seul ; cet outil sert à le lire et à
// y reprendre des rendus critiqués avant son existence.
//   node scripts/registre.mjs --liste                       rendus inscrits
//   node scripts/registre.mjs --deja-vu                     valeurs déjà produites, les plus fréquentes d'abord
//   node scripts/registre.mjs --importer <rapport.json|dossier> --nom "nom" [--source import-essai]
//   node scripts/registre.mjs --retirer <cible>
import fs from 'node:fs';
import path from 'node:path';
import { lireRegistre, lirePropres, inscrire, FICHIER, signature, dejaVu, nomCouleur, hex } from './lib-registre.mjs';

const a = process.argv.slice(2); const val = (k, d) => (a.includes(k) ? a[a.indexOf(k) + 1] : d);
if (a.includes('--liste')) {
  const l = lireRegistre();
  console.log(`${l.length} rendu(s) : ${FICHIER}, plus l'amorce livrée avec le skill`);
  for (const e of l) console.log(`- ${e.nom} (${e.le}, ${e.source}) — fond ${e.fond ? `${hex(e.fond)} ${nomCouleur(e.fond)}` : '?'}, accent ${e.accent ? `${hex(e.accent)} ${nomCouleur(e.accent)}` : 'aucun'}, police ${e.police_principale || '?'}, ossature ${e.ossature?.nom ?? '?'}, premier geste ${e.premier_geste ? `${e.premier_geste.type} « ${e.premier_geste.libelle} »` : '?'}`);
} else if (a.includes('--deja-vu')) {
  const d = dejaVu();
  console.log(`${d.total} rendu(s)`);
  for (const [t, l, f] of [['fonds', d.fonds, (v) => `${hex(v)} ${nomCouleur(v)}`], ['accents', d.accents, (v) => `${hex(v)} ${nomCouleur(v)}`], ['polices', d.polices, (v) => v], ['ossatures', d.ossatures, (v) => v.nom], ['premiers gestes', d.gestes, (v) => `${v.type} « ${v.libelle} »`]])
    console.log(`- ${t} : ${l.map((g) => `${f(g.valeur)} ×${g.rendus.length}`).join(' ; ') || 'aucun'}`);
} else if (val('--importer')) {
  let f = val('--importer'); if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'rapport.json');
  const r = JSON.parse(fs.readFileSync(f, 'utf8'));
  const grand = [...(r.largeurs ?? [])].sort((x, y) => y.largeur - x.largeur)[0];
  const s = signature(grand); if (!s) { console.error('rapport sans palette relevée'); process.exit(1); }
  // La cible d'un ancien rapport est relative au dossier d'où la critique a été lancée : --cible la précise si besoin.
  const cibleAbs = val('--cible', /^https?:/.test(r.cible) ? r.cible : path.resolve(r.cible));
  inscrire({ le: new Date().toISOString().slice(0, 10), cible: cibleAbs, nom: val('--nom', r.cible), source: val('--source', 'import'), rapport: path.resolve(f), ...s });
  console.log(`inscrit : ${val('--nom', r.cible)}`);
} else if (val('--retirer')) {
  const l = lirePropres(); const reste = l.filter((e) => e.cible !== val('--retirer') && e.nom !== val('--retirer'));
  fs.writeFileSync(FICHIER, reste.map((e) => JSON.stringify(e)).join('\n') + (reste.length ? '\n' : ''));
  console.log(`${l.length - reste.length} entrée(s) retirée(s)`);
} else console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').filter((l) => l.startsWith('//')).map((l) => l.slice(3)).join('\n'));
