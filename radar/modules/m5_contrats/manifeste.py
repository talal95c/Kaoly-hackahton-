from radar.contrats import Entretien, ManifesteModule

MANIFESTE = ManifesteModule(
    id="m5",
    code="M5",
    nom="Contracts",
    promesse="Since 2023 contracts no longer renew on their own: every contract that ends, or that should exist, gets its proposal.",
    ordre=5,
    lit=["contrats", "interventions", "facturation", "machines", "clients"],
    regle=(
        "Renewal: active express-renewal contract ending within six months (probability = renewal rate measured on past expiries). "
        "Win-back: customer whose contract expired without renewal and who is still served without a contract (assumed probability, not measured). "
        "Subscription: customer without a contract with at least three breakdowns in twelve months, offered only if a plan would have cost them less than what those breakdowns made them pay "
        "(the others are not issued; assumed probability, not measured)."
    ),
    source_regle="data/documents/conditions_contrats_2026.md",
    types_action=["renouvellement", "reconquete", "abonnement"],
    type_document="proposition",
    niveau_redaction="argumente",
    nature_montant="recurrent_annuel",
    entretien=Entretien(
        qui="The field sales rep",
        citation="I don't know which customers have three breakdowns a year without a contract. They're my best prospects and I can't see them.",
        fichier="data/entretiens/12_commercial_terrain.md",
    ),
)
