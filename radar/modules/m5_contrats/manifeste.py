from radar.contrats import Entretien, ManifesteModule

MANIFESTE = ManifesteModule(
    id="m5",
    code="M5",
    nom="Contrats",
    promesse="Depuis 2023 un contrat ne se reconduit plus seul : chaque contrat qui s'arrête, ou qui devrait exister, a sa proposition.",
    ordre=5,
    lit=["contrats", "interventions", "facturation", "machines", "clients"],
    regle=(
        "Renouvellement : contrat à reconduction expresse, actif, qui prend fin dans les six mois (probabilité = taux de renouvellement mesuré sur l'historique). "
        "Reconquête : client dont le contrat est échu non renouvelé et qui est encore servi hors contrat (probabilité supposée, pas mesurée). "
        "Abonnement : client hors contrat avec au moins trois dépannages en douze mois, proposé seulement si une formule lui aurait coûté moins que ce que ces dépannages lui ont fait payer "
        "(les autres ne sont pas émis ; probabilité supposée, pas mesurée)."
    ),
    source_regle="data/documents/conditions_contrats_2026.md",
    types_action=["renouvellement", "reconquete", "abonnement"],
    type_document="proposition",
    niveau_redaction="argumente",
    nature_montant="recurrent_annuel",
    entretien=Entretien(
        qui="Le commercial terrain",
        citation="Je ne sais pas quels clients ont trois pannes par an sans contrat. Ce sont mes meilleurs prospects et je ne les vois pas.",
        fichier="data/entretiens/12_commercial_terrain.md",
    ),
)
