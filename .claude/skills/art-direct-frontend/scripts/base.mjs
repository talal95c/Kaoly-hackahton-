// Interroge la base de direction artistique. Sortie en Markdown court.
//
//   node scripts/base.mjs --matiere "archive sonore" [--regime entree]
//       styles, procédés, comportements et techniques qui servent cette matière, avec leurs références
//   node scripts/base.mjs --id <id>                fiche d'un nœud et ses voisins, groupés par relation
//   node scripts/base.mjs --cherche "texte" [--type reference] [--regime outil]
//   node scripts/base.mjs --ressource "pied de page typographique"    où chercher
//   node scripts/base.mjs --id <id> --contraintes mobile,clavier,reduit   coût, repli, alternative simple
//   node scripts/base.mjs --chemin <id> <id>       plus court chemin entre deux nœuds
//   node scripts/base.mjs --liste <type>           noms et ids d'un type
//   node scripts/base.mjs --brief "texte du brief" [--regime entree] [--json]
//       dans l'ordre : questions de matière (avec les exemples connus du métier), transformations (test et preuves),
//       pistes à puiser facultatives (avec leur sujet d'origine), déjà vu (registre des rendus)
//   node scripts/base.mjs --contre <id-matiere>     ce qu'il faut éviter pour ce sujet
//   node scripts/base.mjs --manques <id-matiere>    dimensions non couvertes pour ce sujet (à combler par la veille)
//   node scripts/base.mjs --stats
//   options : --max 8 (nombre de résultats)
import { chargerBase, norm, texteDe, FACETTES_MATIERE, NOMS_FACETTES, proposable } from './lib-base.mjs';
import { dejaVu, nomCouleur, hex } from './lib-registre.mjs';

const a = process.argv.slice(2);
const val = (k) => { const i = a.indexOf(k); return i > -1 ? a[i + 1] : undefined; };
const MAX = +(val('--max') ?? 8);
if (!Number.isInteger(MAX) || MAX < 1 || MAX > 100) { console.error('--max doit être un entier de 1 à 100'); process.exit(2); }
if (val('--regime') && !['entree', 'outil', 'retouche'].includes(val('--regime'))) { console.error('Régime attendu : entree, outil ou retouche'); process.exit(2); }
const base = chargerBase();
const { noeuds, sortantes, entrantes } = base;
if (base.erreurs.length) { console.error('Base illisible :', base.erreurs.slice(0, 3).join(' ; ')); process.exit(1); }

const regime = val('--regime');
const okRegime = (n) => !regime || !n.regimes || n.regimes.includes(regime);
const court = (s, l = 220) => (s && s.length > l ? s.slice(0, l - 1) + '…' : s ?? '');
const etiquette = (n) => `**${n.nom}** \`${n.id}\`${n.statut ? ` _(${n.statut})_` : ''}`;
const voisins = (id, rel, sens = 'sortant') => (sens === 'sortant' ? sortantes.get(id) ?? [] : entrantes.get(id) ?? [])
  .filter((r) => !rel || (Array.isArray(rel) ? rel.includes(r.rel) : r.rel === rel))
  .map((r) => ({ r, n: noeuds.get(sens === 'sortant' ? r.vers : r.de) })).filter((x) => x.n);

function score(n, mots) {
  const t = texteDe(n); const nom = norm(n.nom);
  const contient = (texte, mot) => mot.length <= 2 ? texte.split(' ').includes(mot) : texte.includes(mot);
  return mots.reduce((s, m) => s + (contient(nom, m) ? 4 : 0) + (contient(t, m) ? 1 : 0), 0);
}
function chercher(q, type) {
  const vides = new Set(['de', 'du', 'le', 'la', 'les', 'des', 'et', 'un', 'une', 'au', 'en', 'a', 'the', 'and', 'for']);
  const mots = norm(q).split(' ').filter(m => m.length > 1 && !vides.has(m));
  return [...noeuds.values()].filter((n) => (!type || n.type === type) && okRegime(n))
    .map((n) => ({ n, s: score(n, mots) })).filter((x) => x.s > 0).sort((x, y) => y.s - x.s).map((x) => x.n);
}
function references(id, k = 2) {
  return voisins(id, ['incarne', 'emploie'], 'entrant').filter(({ n }) => n.type === 'reference').slice(0, k)
    .map(({ n, r }) => `    - ${etiquette(n)} — observer : ${court(n.observer, 200)}${r.note ? ` (${court(r.note, 120)})` : ''}${n.liens?.[0] ? ` <${n.liens[0]}>` : ''}`);
}
function bloc(n) {
  const l = [`- ${etiquette(n)} — ${court(n.resume, 160)}`];
  if (n.pourquoi) l.push(`  - pourquoi : ${court(n.pourquoi, 200)}`);
  if (n.casse_si_deplace) l.push(`  - casse si déplacé : ${court(n.casse_si_deplace, 160)}`);
  if (n.risque_tic) l.push(`  - risque de tic : ${court(n.risque_tic, 160)}`);
  if (n.designe) l.push(`  - doit désigner : ${court(n.designe, 160)}`);
  const refs = references(n.id); if (refs.length) l.push('  - références :', ...refs);
  const rec = voisins(n.id, 'recette'); if (rec.length) l.push(`  - recette : ${rec.map(({ n: x }) => x.chemin).join(', ')}`);
  return l.join('\n');
}

// ---------- Du brief aux directions ----------
const VIDES = new Set(['pour', 'avec', 'dans', 'sans', 'une', 'des', 'les', 'qui', 'que', 'est', 'sont', 'nous', 'vous', 'leur', 'leurs', 'sur', 'par', 'plus', 'tout', 'tous', 'page', 'site', 'ecran', 'veux', 'faire', 'fais', 'doit', 'elle', 'ils', 'son', 'ses', 'aux', 'cette', 'entre', 'comme', 'mais', 'pas', 'aussi']);
const racines = (texte) => [...new Set(norm(texte).split(' ').filter((w) => w.length > 3 && !VIDES.has(w)).map((w) => w.slice(0, w.length >= 8 ? 6 : 5)))];
function matieresDuBrief(texte) {
  const r = racines(texte);
  const mats = [...noeuds.values()].filter((n) => n.type === 'matiere' && n.id !== 'mat-sujet-inconnu');
  const textes = mats.map((m) => ({ m, forts: norm([m.nom, m.vocabulaire, m.objets].flat().filter(Boolean).join(' ')), faibles: texteDe(m) }));
  // Un mot présent dans beaucoup de matières pèse peu (rareté inverse) : « projet » ou « public » ne décident pas du sujet.
  const rarete = Object.fromEntries(r.map((w) => [w, Math.log(1 + mats.length / Math.max(1, textes.filter((t) => t.faibles.includes(w)).length))]));
  // Un seul mot commun ne fait pas un sujet (« station » de ski n'est pas une station de vélos) : au moins deux racines du brief.
  return textes.map(({ m, forts, faibles }) => {
    const s = r.reduce((acc, w) => acc + (forts.includes(w) ? 3 : faibles.includes(w) ? 1 : 0) * rarete[w], 0);
    return { m, s, n: r.filter((w) => forts.includes(w) || faibles.includes(w)).length };
  }).filter((x) => x.s >= 6 && x.n >= 2).sort((x, y) => y.s - x.s).slice(0, 2).filter((x, i, l) => i === 0 || x.s >= 0.6 * l[0].s);
}
function regimeDuBrief(texte) {
  // Une mention niée (« pas de reproduction d'un site existant », « sans reprendre l'existant ») ne fait pas une retouche.
  const t = norm(texte).replace(/\b(pas de|pas d'|sans|ni)\b[^.;:]{0,60}existant\w*/g, ' ');
  if (/corrig|retouch|deborde|bug|existant|sans changer|ne pas changer/.test(t)) return 'retouche';
  if (/chaque jour|quotidien|tableau de bord|dashboard|registre|back office|outil interne|plusieurs heures|saisie|comptab/.test(t)) return 'outil';
  return 'entree';
}
const ASSOC = ['grille', 'typographie', 'palette', 'ton'];
function direction(st, mats, reg) {
  const ids = new Set(mats.map((x) => x.m.id));
  const composes = voisins(st.id, 'compose').map((x) => x.n);
  const procedes = [...composes.filter((n) => n.type === 'procede'), ...[...noeuds.values()].filter((n) => n.type === 'procede' && voisins(n.id, 'sert').some((x) => x.n.id === mats[0]?.m.id))]
    .filter((n, i, l) => proposable(n) && l.findIndex((y) => y.id === n.id) === i).slice(0, 3);
  let comportements = composes.filter((n) => n.type === 'comportement' && proposable(n));
  if (reg === 'outil') comportements = comportements.filter((c) => c.frequence === 'frequent' || /aucune/i.test(c.duree ?? ''));
  const dims = Object.fromEntries(ASSOC.map((t) => [t, voisins(st.id, 'associe', 'entrant').map((x) => x.n).filter((n) => n.type === t).slice(0, 2)]));
  const refs = voisins(st.id, 'incarne', 'entrant').map((x) => x.n).filter(proposable).sort((x, y) => (y.statut === 'vu') - (x.statut === 'vu') || ((y.discipline && y.discipline !== 'web') - (x.discipline && x.discipline !== 'web'))).slice(0, 2);
  const recettes = [st, ...procedes, ...comportements].flatMap((n) => voisins(n.id, 'recette').map((x) => x.n)).filter((n, i, l) => l.findIndex((y) => y.id === n.id) === i).slice(0, 2);
  const contre = voisins(st.id, 'ne_convient_pas').filter((x) => ids.has(x.n.id)).map((x) => x.r.note);
  return { style: st, procedes, comportements: comportements.slice(0, 3), dims, refs, recettes, contre };
}
function directionsDuBrief(texte, reg) {
  const mats = matieresDuBrief(texte); const ids = new Set(mats.map((x) => x.m.id));
  const exclus = new Set([...noeuds.values()].filter((n) => voisins(n.id, 'ne_convient_pas').some((x) => ids.has(x.n.id))).map((n) => n.id));
  const candidats = [...noeuds.values()].filter((n) => n.type === 'style' && proposable(n) && !exclus.has(n.id) && !/generique/.test(n.id) && (!n.regimes || n.regimes.includes(reg)))
    .map((st) => {
      // Chaque matière pèse selon la force de sa reconnaissance dans le brief.
      const top = mats[0]?.s || 1;
      const lien = mats.reduce((acc, { m, s: sm }) => acc + (sm / top) * ((voisins(st.id, 'sert').some((x) => x.n.id === m.id) ? 6 : 0) + (voisins(st.id, 'compose').some((x) => voisins(x.n.id, 'sert').some((y) => y.n.id === m.id)) ? 3 : 0)), 0);
      const refs = voisins(st.id, 'incarne', 'entrant').filter((x) => proposable(x.n)).length;
      return { st, s: lien + Math.min(refs, 4) * 0.25 + (st.statut === 'vu' ? 0.25 : 0) };
    }).filter((x) => x.s >= 3).sort((x, y) => y.s - x.s);
  // Trois directions contrastées : chaque nouvelle direction doit partager peu de procédés et de grilles avec les précédentes.
  const voisinage = (st) => new Set([...voisins(st.id, 'compose'), ...voisins(st.id, 'associe', 'entrant')].map((x) => x.n.id));
  const choisis = [];
  for (const c of candidats) {
    const v = voisinage(c.st);
    if (choisis.every((d) => { const w = voisinage(d.st); const inter = [...v].filter((x) => w.has(x)).length; return inter <= Math.min(v.size, w.size) / 3; })) choisis.push(c);
    if (choisis.length === 3) break;
  }
  return { mats, regime: reg, exclus: [...exclus].map((id) => noeuds.get(id)), directions: choisis.map((c) => direction(c.st, mats, reg)) };
}

// ---------- Questions, transformations, pistes, déjà vu ----------
// Questions de matière : la question générale (matière « sujet inconnu ») et, si le sujet est reconnu, les exemples connus.
function questionsDuBrief(mats) {
  const gen = noeuds.get('mat-sujet-inconnu')?.questions ?? {};
  return FACETTES_MATIERE.map((f) => ({ facette: f, nom: NOMS_FACETTES[f], question: gen[f] ?? '', exemples: [...new Set(mats.flatMap(({ m }) => m.facettes_matiere?.[f] ?? []))].slice(0, 5) }));
}
// Transformations : procédés abstraits, valables pour tout sujet du régime, chacune avec son test et ses preuves observées.
function transformationsDuBrief(reg) {
  if (reg === 'retouche') return [];
  return [...noeuds.values()].filter((t) => t.type === 'transformation' && proposable(t) && (!t.regimes || t.regimes.includes(reg))).map((t) => {
    const preuves = voisins(t.id, 'emploie', 'entrant').filter((x) => x.n.type === 'reference' && x.n.statut === 'vu')
      .sort((x, y) => ((y.n.discipline && y.n.discipline !== 'web') - (x.n.discipline && x.n.discipline !== 'web')));
    return { t, preuves, horsWeb: preuves.filter((x) => x.n.discipline && x.n.discipline !== 'web').length, procedes: voisins(t.id, 'applique', 'entrant').map((x) => x.n).filter(proposable) };
  }).filter((x) => x.preuves.length).sort((x, y) => y.horsWeb - x.horsWeb || y.preuves.length - x.preuves.length);
}
// Sujet d'origine d'une piste : celui des références d'où elle vient (reconnu sur leur nom et leur observation), et non les
// liens « sert » ajoutés ensuite, qui peuvent rattacher un style de cosmétique à un atelier (série 4).
// Une piste est empruntée si son sujet d'origine n'est pas l'une des matières reconnues dans le brief.
const sujetDe = (refs) => matieresDuBrief(refs.map((r) => [r.nom, r.resume, r.observer].join(' ')).join(' '));
function originePiste(st, ids) {
  const refs = voisins(st.id, 'incarne', 'entrant').map((x) => x.n);
  const sujets = sujetDe(refs).map((x) => x.m);
  return { sujets, refs, servies: voisins(st.id, 'sert').map((x) => x.n.id), empruntee: sujets.length > 0 && !sujets.some((m) => ids.has(m.id)), inconnu: !sujets.length };
}
function originePalette(p, ids) {
  const ref = voisins(p.id, 'tiree_de').map((x) => x.n)[0];
  const sujets = ref ? sujetDe([ref]).map((x) => x.m) : [];
  return { ref, sujets, empruntee: sujets.length > 0 && !sujets.some((m) => ids.has(m.id)) };
}

if (val('--brief')) {
  const texte = val('--brief'); const reg = regime ?? regimeDuBrief(texte);
  const res = reg === 'retouche' ? { mats: matieresDuBrief(texte), regime: reg, exclus: [], directions: [] } : directionsDuBrief(texte, reg);
  const ids = new Set(res.mats.map((x) => x.m.id));
  const questions = reg === 'retouche' ? [] : questionsDuBrief(res.mats);
  const transfos = transformationsDuBrief(reg);
  const pistes = res.directions.map((d) => ({ ...d, origine: originePiste(d.style, ids) }));
  const dv = dejaVu();
  if (a.includes('--json')) {
    console.log(JSON.stringify({
      matieres: res.mats.map((x) => x.m.id), regime: reg,
      questions: questions.map((q) => ({ facette: q.facette, question: q.question, exemples: q.exemples })),
      transformations: transfos.map((x) => ({ id: x.t.id, test: x.t.test, references: x.preuves.map((p) => p.n.id), hors_web: x.horsWeb, procedes: x.procedes.map((n) => n.id) })),
      pistes: pistes.map((d) => ({ style: d.style.id, empruntee: d.origine.empruntee, origine: d.origine.sujets.map((m) => m.id), sert: d.origine.servies, palette_empruntee: d.dims.palette[0] ? originePalette(d.dims.palette[0], ids).empruntee : null, procedes: d.procedes.map((n) => n.id), comportements: d.comportements.map((n) => n.id), ...Object.fromEntries(ASSOC.map((t) => [t, d.dims[t].map((n) => n.id)])), references: d.refs.map((n) => n.id), recettes: d.recettes.map((n) => n.id) })),
      deja_vu: { total: dv.total, fonds: dv.fonds.map((g) => ({ hex: hex(g.valeur), nom: nomCouleur(g.valeur), n: g.rendus.length })), accents: dv.accents.map((g) => ({ hex: hex(g.valeur), nom: nomCouleur(g.valeur), n: g.rendus.length })), polices: dv.polices.map((g) => ({ police: g.valeur, n: g.rendus.length })), ossatures: dv.ossatures.map((g) => ({ nom: g.valeur.nom, grille: g.valeur.grille, n: g.rendus.length })), gestes: dv.gestes.map((g) => ({ ...g.valeur, n: g.rendus.length })) },
      exclus: res.exclus.map((n) => n.id),
    }, null, 2));
  } else {
    console.log(`## Brief → questions, transformations, pistes, déjà vu\n\n- matières reconnues : ${res.mats.length ? res.mats.map((x) => etiquette(x.m)).join(', ') : 'aucune : sujet absent de la base, les questions ci-dessous valent quand même'}`);
    console.log(`- régime : **${reg}**${regime ? '' : ' (déduit du texte ; préciser --regime si faux)'}`);
    if (reg === 'retouche') console.log('\nRetouche : ni enquête, ni transformation, ni piste. Relève l\'identité existante et délimite la zone (SKILL.md, « Retouche »).');
    else {
      console.log('\n### 1. Questions de matière\n\nL\'enquête doit y avoir répondu, par des sources du métier, avant de puiser plus loin.');
      for (const q of questions) console.log(`- **${q.nom}** — ${q.question}${q.exemples.length ? `\n  - connu pour ce sujet (à vérifier) : ${q.exemples.join(', ')}` : ''}`);
      console.log('\n### 2. Transformations\n\nProcédés abstraits qui changent une matière en décision d\'écran. Chacune se vérifie par son test sur le rendu.');
      for (const { t, preuves, procedes } of transfos) {
        console.log(`- **${t.nom}** \`${t.id}\` — ${court(t.resume, 170)}`);
        console.log(`  - test : ${t.test}`);
        console.log(`  - preuves : ${preuves.slice(0, 2).map(({ n, r }) => `${n.nom} (${n.discipline ?? 'web'}) : ${court(r.note, 140)}`).join(' ; ')}`);
        if (procedes.length) console.log(`  - procédés qui l'appliquent : ${procedes.slice(0, 4).map((n) => `\`${n.id}\``).join(', ')}`);
      }
      console.log('\n### 3. Pistes à puiser (facultatives)\n');
      if (res.exclus.length) console.log(`- à éviter pour ce sujet : ${res.exclus.map((n) => `\`${n.id}\``).join(', ')} (\`--contre\` pour les raisons)`);
      if (!pistes.length) console.log('Aucune piste : la base n\'a rien qui serve ce sujet. Ce n\'est pas un manque pour le projet : l\'enquête et les transformations suffisent.');
      pistes.forEach((d) => {
        const o = d.origine; const noms = (l) => l.map((m) => m.nom.split(/[(,]/)[0].trim()).join(', ');
        const d0 = o.refs.slice(0, 2).map((r) => r.nom.split(/[—,(]/)[0].trim()).join(', ');
        console.log(`- **${d.style.nom}** \`${d.style.id}\` — ${o.empruntee ? `**empruntée à un autre sujet** : ${noms(o.sujets)} (d'après ${d0}). Ne la reprends que si l'enquête lui trouve une raison ici.` : o.inconnu ? `sujet d'origine non reconnu (références : ${d0 || 'aucune'})` : `vient de ce sujet (d'après ${d0})`}`);
        console.log(`  - ${court(d.style.resume, 160)}`);
        for (const t of ASSOC) {
          if (!d.dims[t].length) continue;
          const n = d.dims[t][0];
          const op = t === 'palette' ? originePalette(n, ids) : null;
          console.log(`  - ${t} : ${n.nom} \`${n.id}\`${op?.ref ? `${op.empruntee ? ` — **empruntée** : tirée de ${op.ref.nom} (${noms(op.sujets)})` : ` — tirée de ${op.ref.nom}`}` : ''}`);
        }
        if (d.procedes.length) console.log(`  - procédés : ${d.procedes.map((n) => `\`${n.id}\``).join(', ')}`);
        if (d.comportements.length) console.log(`  - comportements : ${d.comportements.map((n) => `\`${n.id}\`${n.mouvement_reduit ? ` (réduit : ${court(n.mouvement_reduit, 50)})` : ''}`).join(' ; ')}`);
        if (d.refs.length) console.log(`  - à ouvrir : ${d.refs.map((n) => `${n.nom}${n.liens?.[0] ? ` <${n.liens[0]}>` : ''}`).join(' ; ')}`);
        if (d.recettes.length) console.log(`  - recettes : ${d.recettes.map((n) => n.chemin).join(', ')}`);
      });
    }
    console.log(`\n### 4. Déjà vu (registre des rendus : ${dv.total} rendu(s))\n`);
    if (!dv.total) console.log('Registre vide ou absent (dans un bac d\'essai, il est retiré).');
    else {
      const ligne = (titre, l, f) => { if (l.length) console.log(`- ${titre} : ${l.slice(0, 5).map((g) => `${f(g.valeur)} ×${g.rendus.length}`).join(' ; ')}`); };
      ligne('fonds', dv.fonds, (v) => `${nomCouleur(v)} ${hex(v)}`);
      ligne('accents', dv.accents, (v) => `${nomCouleur(v)} ${hex(v)}`);
      ligne('polices', dv.polices, (v) => v);
      ligne('ossatures du premier écran', dv.ossatures, (v) => v.nom);
      ligne('premiers gestes', dv.gestes, (v) => `${v.type} « ${v.libelle} »`);
      console.log('- ne reprends aucune de ces valeurs sans raison tirée du sujet ; `critique.mjs` signalera un rendu qui en partage deux.');
    }
    console.log('\n> La direction se déduit de l\'enquête sur le sujet, pas de cette sortie. Test de perte et « procédé ou tic » : SKILL.md.');
  }
} else if (val('--contre')) {
  const m = noeuds.get(val('--contre'));
  if (!m) { console.log('Matière inconnue.'); process.exit(1); }
  const l = voisins(m.id, 'ne_convient_pas', 'entrant');
  console.log(`## À éviter pour ${m.nom}\n`);
  for (const { n, r } of l) console.log(`- ${etiquette(n)} — ${court(r.note, 200)}`);
  if (!l.length) console.log('Aucune contre-indication enregistrée.');
} else if (val('--manques')) {
  const m = noeuds.get(val('--manques'));
  if (!m) { console.log('Matière inconnue.'); process.exit(1); }
  const servants = voisins(m.id, 'sert', 'entrant').map((x) => x.n);
  const parType = (t) => servants.filter((n) => n.type === t).length;
  const refsVues = servants.flatMap((n) => voisins(n.id, ['incarne', 'emploie'], 'entrant').map((x) => x.n)).filter((n) => n.statut === 'vu').length;
  console.log(`## Manques pour ${m.nom}\n`);
  for (const [t, min] of [['style', 2], ['procede', 3], ['typographie', 1], ['palette', 1], ['grille', 1], ['ton', 1], ['comportement', 1]]) console.log(`- ${t} : ${parType(t)}${parType(t) < min ? ` — MANQUE (au moins ${min})` : ''}`);
  console.log(`- références regardées liées : ${refsVues}${refsVues < 3 ? ' — MANQUE (au moins 3)' : ''}`);
  console.log(`- contre-indications : ${voisins(m.id, 'ne_convient_pas', 'entrant').length}${voisins(m.id, 'ne_convient_pas', 'entrant').length < 1 ? ' — MANQUE (au moins 1)' : ''}`);
} else if (a.includes('--stats')) {
  const t = {}; for (const n of noeuds.values()) t[n.type] = (t[n.type] ?? 0) + 1;
  console.log(`${noeuds.size} nœuds, ${base.relations.length} relations\n` + Object.entries(t).map(([k, v]) => `- ${k} : ${v}`).join('\n'));
} else if (val('--matiere')) {
  const q = val('--matiere');
  const mats = chercher(q, 'matiere');
  console.log(`## Matière : « ${q} »${regime ? ` — régime ${regime}` : ''}\n`);
  // Une matière n'est proposée que si au moins la moitié des mots de la demande s'y retrouvent (racine de 5 lettres).
  const motsQ = norm(q).split(' ').filter((x) => x.length > 2);
  const couverture = (m) => { const t = texteDe(m); return motsQ.filter((w) => t.includes(w.slice(0, 5))).length; };
  if (!mats.length) console.log('Aucune matière enregistrée ne correspond. Essaie un synonyme (objet, lieu, métier), sinon nomme la matière toi-même et fais la boucle de référence de SKILL.md.');
  else if (couverture(mats[0]) < Math.ceil(motsQ.length / 2)) {
    console.log(`Aucune matière enregistrée ne correspond vraiment. Candidates faibles : ${mats.slice(0, 3).map((x) => `\`${x.id}\``).join(', ')}.`);
    console.log('Essaie un synonyme (objet, lieu, métier), sinon nomme la matière toi-même et fais la boucle de référence de SKILL.md.');
    mats.length = 0;
  }
  if (mats.length) {
    const m = mats[0];
    console.log(`Matière la plus proche : ${etiquette(m)}`);
    for (const c of ['objets', 'gestes', 'documents', 'vocabulaire']) if (m[c]?.length) console.log(`- ${c} : ${[].concat(m[c]).join(', ')}`);
    const servants = voisins(m.id, 'sert', 'entrant').filter(({ n }) => okRegime(n));
    const parType = {}; for (const x of servants) (parType[x.n.type] ??= []).push(x);
    for (const t of ['style', 'procede', 'comportement', 'technique', 'composant']) {
      if (!parType[t]) continue;
      console.log(`\n### ${t}s qui servent cette matière`);
      for (const { n, r } of parType[t].slice(0, MAX)) console.log(bloc(n) + (r.note ? `\n  - pour cette matière : ${court(r.note, 200)}` : ''));
    }
    const refs = voisins(m.id, null, 'entrant').filter(({ n }) => n.type === 'reference');
    if (refs.length) { console.log('\n### Références liées directement'); for (const { n } of refs.slice(0, MAX)) console.log(`- ${etiquette(n)} — ${court(n.observer, 200)}`); }
    if (mats.length > 1) console.log(`\nAutres matières proches : ${mats.slice(1, 5).map((x) => `\`${x.id}\``).join(', ')}`);
  }
  const libres = chercher(q).filter((n) => ['style', 'procede', 'reference', 'comportement'].includes(n.type)).slice(0, 5);
  if (libres.length) { console.log('\n### Recherche plein texte (même mots)'); for (const n of libres) console.log(`- ${etiquette(n)} — ${court(n.resume, 140)}`); }
  console.log('\n> Ouvre au moins une référence proposée avant de décider, puis applique le test de perte. Si rien ne correspond, nomme la matière du sujet et fais la boucle de référence de SKILL.md.');
} else if (val('--ressource') !== undefined && a.includes('--ressource')) {
  const q = val('--ressource') ?? '';
  const r = (q && !q.startsWith('--') ? chercher(q, 'ressource') : [...noeuds.values()].filter((n) => n.type === 'ressource')).slice(0, MAX);
  console.log(`## Où chercher : « ${q} »\n`);
  for (const n of r) console.log(`- ${etiquette(n)}${n.payant ? ' — payant' : ''} — ${court(n.chercher, 220)}${n.liens?.[0] ? ` <${n.liens[0]}>` : ''}`);
  if (!r.length) console.log('Aucune ressource ne correspond.');
} else if (val('--id')) {
  const n = noeuds.get(val('--id'));
  if (!n) { const p = chercher(val('--id')).slice(0, 5); console.log(`Identifiant inconnu. Proches : ${p.map((x) => `\`${x.id}\``).join(', ') || 'aucun'}`); process.exit(1); }
  console.log(`## ${n.nom} \`${n.id}\` — ${n.type}${n.statut ? `, ${n.statut} le ${n.vu_le}` : ''}\n`);
  const champs = ['resume', 'comment', 'test', 'facette', 'facettes_matiere', 'questions', 'origine', 'generalisable', 'raison_origine', 'pourquoi', 'casse_si_deplace', 'observer', 'chercher', 'signes', 'promet', 'risque_tic', 'designe', 'test', 'variantes', 'etats', 'duree', 'interruption', 'mouvement_reduit', 'frequence', 'cout', 'repli', 'realise', 'poids', 'maturite', 'auteurs', 'annee', 'discipline', 'regimes', 'objets', 'gestes', 'documents', 'vocabulaire', 'usage_libre', 'credit', 'chemin', 'liens', 'source'];
  for (const c of champs) if (n[c] !== undefined && n[c] !== '') console.log(`- **${c}** : ${typeof n[c] === 'object' ? JSON.stringify(n[c]) : n[c]}`);
  const groupes = {};
  for (const r of sortantes.get(n.id) ?? []) (groupes[`→ ${r.rel}`] ??= []).push([r.vers, r.note]);
  for (const r of entrantes.get(n.id) ?? []) (groupes[`← ${r.rel}`] ??= []).push([r.de, r.note]);
  for (const [g, l] of Object.entries(groupes)) {
    console.log(`\n### ${g}`);
      for (const [id, note] of l.slice(0, MAX * 2)) { const x = noeuds.get(id); console.log(`- ${x ? etiquette(x) : id}${x?.chemin ? ` — ${x.chemin}` : ''}${note ? ` — ${court(note, 160)}` : ''}`); }
  }
  const cs = val('--contraintes');
  if (cs) {
    console.log(`\n### Sous contraintes : ${cs}`);
    if (n.cout) console.log(`- coût : ${typeof n.cout === 'object' ? JSON.stringify(n.cout) : n.cout}`);
    if (n.repli) console.log(`- repli : ${n.repli}`);
    if (cs.includes('reduit') && n.mouvement_reduit) console.log(`- mouvement réduit : ${n.mouvement_reduit}`);
    if (cs.includes('clavier') && n.interruption) console.log(`- interruption : ${n.interruption}`);
    for (const { n: x } of voisins(n.id, 'alternative_simple')) console.log(`- alternative simple : ${etiquette(x)} — ${court(x.resume, 140)}`);
  }
} else if (val('--cherche')) {
  const r = chercher(val('--cherche'), val('--type')).slice(0, MAX);
  console.log(`## Recherche : « ${val('--cherche')} »\n`);
  for (const n of r) console.log(`- ${etiquette(n)} — ${n.type} — ${court(n.resume, 160)}`);
  if (!r.length) console.log('Aucun résultat.');
} else if (a.includes('--chemin')) {
  const i = a.indexOf('--chemin'); const [de, vers] = [a[i + 1], a[i + 2]];
  if (!noeuds.has(de) || !noeuds.has(vers)) { console.error('Les deux extrémités du chemin doivent être des identifiants existants.'); process.exit(1); }
  const prec = new Map([[de, null]]); const file = [de];
  while (file.length && !prec.has(vers)) {
    const c = file.shift();
    for (const r of [...(sortantes.get(c) ?? []), ...(entrantes.get(c) ?? [])]) {
      const s = r.de === c ? r.vers : r.de;
      if (!prec.has(s)) { prec.set(s, { c, r }); file.push(s); }
    }
  }
  if (!prec.has(vers)) { console.log('Aucun chemin.'); process.exit(1); }
  const etapes = []; for (let x = vers; prec.get(x); x = prec.get(x).c) etapes.unshift(prec.get(x));
  console.log(`## Chemin ${de} → ${vers}\n`);
  console.log(`- ${etiquette(noeuds.get(de))}`);
  let cur = de;
  for (const { r } of etapes) { const nxt = r.de === cur ? r.vers : r.de; console.log(`  - ${r.de === cur ? r.rel + ' →' : '← ' + r.rel} ${etiquette(noeuds.get(nxt))}${r.note ? ` — ${court(r.note, 120)}` : ''}`); cur = nxt; }
} else if (val('--liste')) {
  const t = val('--liste');
  for (const n of [...noeuds.values()].filter((x) => x.type === t && okRegime(x)).sort((x, y) => x.nom.localeCompare(y.nom))) console.log(`- ${n.nom} \`${n.id}\``);
} else {
  console.log(process.argv[1] ? (await import('node:fs')).readFileSync(process.argv[1], 'utf8').split('\n').filter((l) => l.startsWith('//')).map((l) => l.slice(3)).join('\n') : '');
}
