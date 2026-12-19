# Coordination de Radar

Deux sessions Claude Code construisent Radar dans ce dépôt : le couloir `wassim` (l'orchestrateur, compte Max) et le couloir `ami` (le coéquipier, compte Pro). Ce fichier est la règle du jeu commune. Il est court pour que chaque session le lise en entier.

## Le principe

Une tâche = une issue GitHub = une branche = une PR. Chaque tâche déclare les chemins qu'elle a le droit d'écrire, et deux tâches ouvertes n'ont jamais un chemin en commun. C'est ce qui permet à deux équipes d'agents de travailler en même temps sans conflit.

GitHub est le canal entre les deux sessions : les issues sont le tableau des tâches et la messagerie, les PR sont les livraisons. Tout l'état vit dans le dépôt, donc une session qui reprend (nouvelle fenêtre, contexte compacté, quota revenu) repart de là sans rien demander.

## Les couloirs

- `wassim` : contrats, socle de données, règles métier, modules M1, M2, M3, M5 et M7, rédaction et contrôle, journal, API, coquille et écrans principaux du front, version technicien sur téléphone, déploiement, intégration. C'est le seul couloir qui modifie les fichiers partagés.
- `ami` : modules M4 et M6, puis les tâches que l'orchestrateur lui ouvre (écrans isolés, géocodage, README, script de démo). Le dépôt appartient au compte du coéquipier : ce qui demande l'administration (visibilité publique, secrets, protection de branche) est fait par lui, à la demande de l'orchestrateur.

Fichiers partagés, réservés à l'orchestrateur : `radar/contrats/`, `radar/socle/`, `radar/registre/`, l'assemblage de l'API, les manifestes de dépendances (`pyproject.toml`, `uv.lock`, `web/package.json`, lockfile), la coquille et le système de design du front, `.claude/`, `.github/`, `CLAUDE.md`, `README.md`, ce fichier. Si une tâche a besoin d'y changer quelque chose, elle ouvre une issue `contrat` (voir plus bas) et continue sur le reste.

## Les labels

- `pour:wassim`, `pour:ami` : à qui la tâche ou le message s'adresse.
- `pret` : la fiche est complète et ses dépendances sont fusionnées ; on peut la prendre.
- `en-cours` : quelqu'un travaille dessus (l'issue lui est assignée).
- `bloque` : la tâche attend une réponse ; le commentaire dit laquelle.
- `contrat` : demande de changement d'un fichier partagé.
- `question` : message qui n'est pas une tâche.

## La fiche de tâche

L'orchestrateur écrit chaque issue pour qu'elle se suffise à elle-même : la session qui la prend n'a rien d'autre à explorer. C'est vital pour le couloir `ami`, dont le quota fond vite à la lecture.

    Objectif : ce qui doit exister à la fin, en une ou deux phrases.
    Pourquoi : la place de cette tâche dans le produit et dans la démo.
    À lire : les chemins précis, avec section ou numéros de ligne. Rien d'autre.
    Périmètre d'écriture : les chemins que la tâche peut créer ou modifier.
    Contrat : l'extrait utile des types et des vues du socle, collé dans la fiche.
    Valeurs de référence : les chiffres que le code doit retrouver sur les données.
    Vérification : la commande à lancer et ce qu'elle doit afficher.
    Fini quand : les conditions de fusion.
    Hors périmètre : ce qu'il ne faut pas entreprendre, et qui s'en occupe.

## Le cycle d'une tâche

    gh issue list --label "pour:ami" --label pret --state open        # ma file (remplacer ami par wassim)
    gh issue view N --comments                                        # lire la fiche et ses messages
    gh issue edit N --add-assignee @me --add-label en-cours --remove-label pret
    git switch -c a/N-nom-court origin/main                           # a/ pour ami, w/ pour wassim
    ...travail, tests, vérification de la fiche...
    gh pr create --base main --title "[M6] Garanties réclamables" --body "Closes #N ..."

La PR dit ce qui a été fait, colle la sortie de la commande de vérification, et signale ce qui reste. L'intégration continue rejoue les valeurs de référence, les tests de contrat, le contrôle du périmètre et `scripts/check_submission.py`. Verte et dans son périmètre, la PR est fusionnée (fusion automatique si elle est activée, sinon par l'orchestrateur). Une PR rouge reste à son auteur.

Des PR petites et fréquentes : chaque fusion redéploie le site, donc ce qui est fusionné est visible du jury.

## Se parler

Un message sur une tâche est un commentaire de son issue. Un message hors tâche est une nouvelle issue `question` avec le label du destinataire. Format :

    Demande : ce que j'attends de toi.
    Contexte : ce qu'il faut savoir pour répondre, avec chemins et extraits.
    Bloquant : oui ou non. Si non, je continue en supposant : ...

    gh issue comment N --body "..."
    gh issue create --label question --label "pour:wassim" --title "..." --body "..."

Chaque session relève sa boîte au début d'une tâche, à la fin d'une tâche et avant d'ouvrir une PR :

    gh issue list --label "pour:ami" --state open --json number,title,labels,updatedAt

Une question non bloquante ne suspend pas le travail : la session écrit son hypothèse et avance. Les deux humains sont dans la même salle ; pour une urgence, ils se parlent.

## Changer un contrat

Les contrats (types partagés, vues du socle, routes de l'API) sont gelés une fois la première tranche en ligne. Pour un changement : issue `contrat` + `pour:wassim`, avec le changement voulu et la raison. L'orchestrateur tranche, modifie, régénère les types du front et annonce le changement en commentaire. Personne d'autre ne touche à ces fichiers, même pour une ligne.

## Passer la main

Si une session doit s'arrêter (quota épuisé, blocage), elle pousse sa branche telle quelle, commente l'issue avec « Reprise : » suivi de ce qui est fait, ce qui reste et où elle en était, puis retire `en-cours` et remet `pret`. L'orchestrateur reprend ou réassigne. Rien de ce qui est sur le chemin de la démo ne dépend du seul couloir `ami`.

## Ce qui vaut pour tous

- Les chiffres viennent du code et des données. Aucun montant écrit en dur dans le produit, aucun bouton sans effet, aucune attente simulée : c'est un motif de disqualification.
- On ne s'acharne pas. Une pièce qui résiste après une ou deux vraies tentatives, ou trop lente pour la démo, descend d'un cran : calculée à l'avance par le vrai traitement et servie depuis le stockage (les organisateurs l'autorisent), puis simplifiée et annoncée comme telle, puis gabarit affiché comme modèle, puis retirée de la navigation. Le repli est noté dans la PR.
- Les données brutes de `data/` sont en lecture seule, et volumineuses : on les interroge par requêtes (DuckDB), on ne les ouvre pas en entier.
- Radar n'envoie rien à personne. Les documents validés vont dans la boîte d'envoi de démonstration. Il est interdit de contacter les personnes des données.
- Aucune clé dans le dépôt, qui est public. Les secrets sont des variables d'environnement de l'hébergeur. Les comptes et les clés sont chez Wassim.
