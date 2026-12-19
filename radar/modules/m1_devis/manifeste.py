from radar.contrats import Entretien, ManifesteModule

MANIFESTE = ManifesteModule(
    id="m1",
    code="M1",
    nom="Same-day quotes",
    promesse="Every requested quote goes out within two days, and no sent quote is left without a follow-up.",
    ordre=1,
    lit=["devis", "clients", "interventions"],
    regle=(
        "A requested quote must go out within two days, priced like the quotes already accepted for the same job. "
        "A quote sent more than seven days ago with no reply gets a follow-up, as long as it was sent less than ninety days ago."
    ),
    source_regle="data/commerce/devis.csv (measured by the module over 24 months), docs/RADAR.md section 5 for the margin",
    types_action=["devis_a_envoyer", "relance_devis"],
    type_document="devis",
    niveau_redaction="masse",
    nature_montant="ponctuel",
    entretien=Entretien(
        qui="The field sales rep",
        citation="Our quotes go out within 48 hours. Well, they used to.",
        fichier="data/entretiens/12_commercial_terrain.md",
    ),
)
