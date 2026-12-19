# Système de design Radar

Import : `import { Bouton, Carte, … } from "../../design";` — styles globaux dans `design/styles.css` (déjà chargé par `main.tsx`).
Un écran = `src/ecrans/<nom>/index.tsx` qui exporte `ecran = { chemin, titre, ordre, navigation: 'bureau' | 'terrain' | null, icone? }` et un composant par défaut ; CSS propre à l'écran dans `src/ecrans/<nom>/styles.css`. Enveloppe le contenu dans `<div className="page">` (bureau).

## Tokens (variables CSS, `styles.css`)
- Couleurs : `--fond --surface --surface-2 --surface-3 --ligne --ligne-forte --encre --encre-2 --encre-3` ; accent froid `--accent --accent-fort --accent-pale --accent-ligne` ; tons `--alerte(-pale) --attention(-pale) --succes(-pale) --info(-pale)` ; `--balayage` (ambre) réservé à « Radar tourne ».
- Texte : `--police --police-mono`, tailles `--t-xs --t-s --t-m --t-l --t-xl --t-xxl --t-geant`. Classes `.num` (chiffres tabulaires), `.mono`, `.discret`, `.petit`, `.visuellement-cache`, `.pile`, `.rang`, `.pousse`.
- Espaces `--e-1`…`--e-7` (4 → 48 px), `--rayon --rayon-l`, `--ombre --ombre-haute`, `--duree`, `--largeur-max`.

## Composants (`design/index.tsx`)
- `Bouton` (variante principal | secondaire | discret | danger | succes, `grand`, `plein`, `chargement`, `icone`) ; `BoutonLien` (lien react-router stylé).
- `Etiquette` (ton neutre | accent | alerte | attention | succes | info, `pastille`, `contour`) ; `EtiquetteStatut statut=` ; `CodeModule code="M3"`.
- `Carte` (titre, actions, `serre` sans marge intérieure) ; `Tableau` (+ classes `.tableau`, `td.droite`) ; `EnTetePage` (titre, sousTitre, actions, ariane).
- `Champ`, `ZoneTexte`, `Selecteur options=[{valeur, libelle}]`, `ChampRecherche` ; `Onglets onglets=[{id, libelle, compte}]`.
- `Squelette`, `SqueletteLignes` ; `EtatVide` (titre, texte, action) ; `EtatErreur erreur= onReessayer=` ;
  `Requete requete={useQuery(...)}>{(donnees) => …}</Requete>` gère chargement / erreur + Réessayer / données.
- `Montant valeur= unite="HT" arrondi` ; `DateFr valeur= heure` ; `Chiffre libelle valeur note ton` ; `Jauge parts=[{valeur, couleur}] max`.
- `Tiroir` / `Modale` (ouvert, onFermer, titre, pied) ; `useToast()("Message", "info" | "erreur")` ; `Icone nom=` (voir `icones.tsx`).

## Formats (`src/format`)
`formatMontant` → `1 105,00 €`, `formatMontantArrondi`, `formatMontantCourt`, `formatDate` → `26 novembre 2026`, `formatJour`, `formatDateHeure`, `formatPourcent`, `formatDuree`,
`joursAvant` + `formatDelai`, libellés `libelleStatut libelleSite libelleNature libelleTypeAction libelleTypeDocument libelleEvenement libelleActeur libelleOrigine libelleGeste`, et `texteHumain` en dernier recours. Jamais de snake_case, null ou NaN à l'écran.

## API (`src/api`)
`api.*` (client.ts, chemins relatifs `/api/...`, erreurs en français) ; hooks `useMeta useModules useActions useAction useBoiteEnvoi useArchitecture useDecision useModifierDocument`, terrain `useTechniciens useFil usePieces usePhotosTest useGeste useLirePlaque useConfirmerPlaque useDictee` ; types dans `modeles.ts` (alias de `types.ts`, régénéré par `pnpm gen:api`).
`useRelance()` (coquille/relance.tsx) : `lancer()` ouvre le flux en direct de « Relancer Radar ».

## Écrans présents
- `terrain/` (`/terrain`, mise en page mobile) : version technicien.
- `file-brute/` (`/secours/file`) et `fiche-brute/` (`/secours/actions/:id`) : pages de secours hors navigation. La recherche de l'en-tête vise `/file` dès qu'un écran l'exporte, sinon `/secours/file`.
