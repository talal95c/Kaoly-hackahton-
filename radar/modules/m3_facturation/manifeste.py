from radar.contrats import Entretien, ManifesteModule

MANIFESTE = ManifesteModule(
    id="m3",
    code="M3",
    nom="Bill everything",
    promesse="Nothing that gets done is lost: every billable job is invoiced within six weeks.",
    ordre=3,
    lit=["interventions", "facturation", "pieces_posees", "factures", "clients", "salaries"],
    regle=(
        "2026 price list and contract terms: travel, labour per started half-hour, "
        "parts at catalogue price, according to the plan active on the visit date. "
        "A report not invoiced six weeks after the job never gets invoiced."
    ),
    source_regle="data/documents/grille_tarifaire_2026.md, data/documents/conditions_contrats_2026.md",
    types_action=["facture_a_emettre"],
    type_document="facture",
    niveau_redaction="masse",
    nature_montant="ponctuel",
    entretien=Entretien(
        qui="The CEO",
        citation="I'm sure we bill everything we do. The technicians have work orders, and the work orders go to billing.",
        fichier="data/entretiens/01_presidente.md",
    ),
)
