# Construire un module de Radar

Un module est **un dossier** `radar/modules/<mX_nom>/`, découvert automatiquement par le registre : aucun fichier central à modifier. L'exemple de référence est `radar/modules/m3_facturation/` — lis-le en entier (5 petits fichiers), c'est la forme à reproduire.

## Les fichiers

    radar/modules/mX_nom/
      __init__.py      exporte MANIFESTE, REDACTION, detecter, indicateurs
      manifeste.py     ManifesteModule : ce qu'il lit, sa règle, son type d'action, son niveau de rédaction, l'entretien
      detecteur.py     detecter(con, date_reference) -> list[Action] ; indicateurs(con, date_reference) -> list[Indicateur]
      redaction.py     ConsigneRedaction : consigne pour le modèle + gabarit de secours à variables {{fait}}
      tests/test_mX.py valeurs de référence sur les données réelles (fixtures `con`, `date_ref` du conftest racine)

Les types sont dans `radar/contrats/__init__.py` (lis-le). Les tables du socle sont décrites dans `radar/socle/VUES.md` (lis-le : c'est le seul contrat de données). Les règles métier pures vont dans `radar/regles/<sujet>.py` (un fichier par sujet, propre à ton module : n'édite pas ceux des autres).

## Les règles

1. **Le code calcule, l'IA rédige.** Tout montant, date, décompte vient de requêtes DuckDB et de règles en Python pur. Aucun chiffre de résultat écrit en dur (un contrôle de CI échoue sinon : `python3 orchestration/scripts/controle_chiffres_en_dur.py`). Les constantes métier (tarifs, durées de garantie, seuils) sont nommées, sourcées en commentaire, dans `radar/regles/`.
2. **Chaque euro porte sa preuve.** Chaque `Action` embarque `preuves` (fichier brut `src_fichier`, numéro de ligne `src_ligne`, table du socle, clé, libellé en français, extrait de colonnes lisible), `regle_id`, et `calcul` (lignes dont la somme égale `montant`, au centime).
3. **`faits`** : toutes les valeurs dont le document a besoin, typées (float pour les montants avec un nom contenant `montant`/`prix`/`total`/`tarif` ; dates en ISO `AAAA-MM-JJ` ; pourcentages nommés `taux_*` ou `*_pct`, en points). Toujours `agence`, `client_nom`. Le modèle n'écrit que des variables `{{fait}}` ; le contrôleur rejette tout nombre, date ou identifiant du texte absent des faits. Donc : **tout nombre du gabarit est une variable**, y compris les constantes légales (mets-les dans `faits`).
4. **`id`** stable et unique : `"<module>:<clé>"`. `score` via `radar.regles.score.score(montant, probabilite, echeance, date_reference, horizon_jours)`. `probabilite` mesurée sur l'historique quand c'est possible (sinon 1.0 pour ce qui est dû), jamais inventée.
5. `nature_montant` : `ponctuel` (gagné une fois), `recurrent_annuel` (revient chaque année), `tresorerie` (déjà facturé, à encaisser). `unite_montant` : `HT` ou `TTC`.
6. Textes à l'écran (titre, resume, libellés de preuves, echeance_libelle) en français simple, sans snake_case ni jargon. Montants et dates dans ces textes : `radar.formats.euros`, `date_fr`, `nombre`.
7. Un piège de données rencontré ? Un écart à une valeur de référence ? Garde le test avec la valeur obtenue, commente `# ECART: référence X, obtenu Y, cause …`, et dis-le dans la PR. On ne désactive pas un test.
8. `data/` est en lecture seule et volumineux : on l'interroge par le socle (DuckDB), on n'ouvre jamais un fichier brut en entier. Ne contacter aucune personne des données ; aucun envoi d'e-mail ou de SMS dans le code.

## Vérifier

    uv run python -m radar.registre.execution        # reconstruit var/socle.duckdb + toutes les actions (≈ 1 min)
    uv run pytest radar/modules/mX_nom -q            # tes valeurs de référence
    uv run pytest -q                                 # rien de cassé ailleurs
    python3 orchestration/scripts/controle_chiffres_en_dur.py
    uv run ruff check radar/modules/mX_nom

Pour explorer : `uv run python -c "import duckdb; con = duckdb.connect('var/socle.duckdb', read_only=True); print(con.sql('...'))"` (ou un script dans ton dossier, supprimé avant la PR).

## Environnement (session Windows + WSL)

Le dépôt vit dans WSL. Toutes les commandes, `git` compris, se lancent ainsi depuis l'outil Bash :

    MSYS_NO_PATHCONV=1 wsl.exe -d Ubuntu --cd <dossier de travail WSL> -e bash -lc '<commande>'

Pour une commande à guillemets compliqués, écris un script et lance-le. Sur macOS/Linux, lance les commandes directement.

## Livrer

Branche `w/N-nom` (ou `a/N-nom` pour le couloir ami), commits petits, puis :

    gh pr create --repo talal95c/Kaoly-hackahton- --base main --title "[MX] …" --body "Closes #N
    Périmètre d'écriture : radar/modules/mX_nom/**, radar/regles/<sujet>.py
    <ce qui est fait, sortie de pytest, écarts, replis>"
