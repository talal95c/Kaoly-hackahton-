# Questions probables du jury — une page

**« Vos chiffres sont-ils inventés par l'IA ? »** Non. Ils sont calculés en code (DuckDB et règles Python) sur les fichiers bruts, et testés contre les valeurs de référence (`uv run pytest`). Le modèle écrit avec des variables `{{montant_ht}}` que le code remplit ; un contrôleur déterministe rejette tout nombre, date ou identifiant absent des faits calculés. Les écarts aux références sont documentés, pas masqués (`orchestration/JOURNAL.md`).

**« Qu'est-ce qui est en direct ? »** Les preuves sont relues à chaque ouverture. « Relancer Radar » rejoue toute la chaîne (~5 s). La plaque, la dictée, la voix et les gestes de terrain sont en direct, tout comme « Régénérer ». Le haut de chaque module a été rédigé à l'avance par le vrai modèle et est affiché comme tel. Le reste est affiché comme gabarit tant qu'on ne demande pas de rédaction.

**« Et si Gemini se trompe ou tombe ? »** Deux rejets du contrôleur, un quota atteint ou un délai dépassé, et c'est le gabarit du module qui s'affiche, présenté comme tel. Le modèle n'est jamais appelé à la validation. Sa lecture de plaque est toujours confirmée par le technicien.

**« Pourquoi pas un tableau de bord ? »** Personne chez Brévane n'a le temps d'en ouvrir un. Radar donne à chacun ses actions du jour, déjà prêtes et prouvées, à valider en un clic, et il n'affiche pas de compteur.

**« Envoyez-vous des e-mails aux clients ? »** Non, il n'y a aucun envoi dans le code. La boîte d'envoi est une démonstration. C'est aussi une règle des organisateurs : ne jamais contacter les personnes des données.

**« Combien ça coûte ? »** L'IA coûte moins d'un millième d'euro par document, mesuré par appel et visible sur la page Architecture. L'offre : 1 500 € par mois sans engagement, ou 3 % de ce qui est encaissé ou signé.

**« Pourquoi le R404A ? »** Le règlement (UE) 2024/573, art. 13, réserve l'entretien au fluide recyclé, puis l'interdit après 2029. Brévane a 8 781 machines au R404A, dont 1 964 en panne au moins 3 fois en 2 ans : ce sont les devis de remplacement de 2027.

**« Comment avez-vous utilisé l'IA pour construire ? »**
- Un orchestrateur Claude Code et des sous-agents spécialisés (Opus pour le socle, le front et les relectures ; Sonnet pour les modules ; Haiku pour l'exploration). Chacun a un périmètre d'écriture et passe par une PR, et un relecteur en contexte neuf ne peut pas modifier le code.
- Le schéma du README est généré par le code et vérifié par la CI.
- Le registre `orchestration/registre-construction.jsonl` liste chaque exécution.

**« Qu'est-ce qui est simplifié ? »**
- Main-d'œuvre de 60 min par défaut si le technicien ne la dicte pas.
- Probabilités de reconquête (30 %) et d'abonnement (25 %) pour M5 : ce sont des hypothèses, annoncées comme telles.
- Photos de test partielles : aucune photo libre ne montre une plaque complète, le technicien confirme donc la charge.
- M4 (étanchéité) et M6 (garanties) sont coupés faute de temps ; leurs signaux restent sur les cartes du technicien.

**« Ça marche ailleurs que chez Brévane ? »** Oui : un connecteur par logiciel, une grille tarifaire par entreprise, et un module est un dossier découvert automatiquement.
