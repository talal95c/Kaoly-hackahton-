from radar.contrats import Entretien, ManifesteModule

MANIFESTE = ManifesteModule(
    id="m2",
    code="M2",
    nom="R404A",
    promesse="Machines the law has condemned that are already breaking down get a well-argued replacement quote, while the customer is receptive.",
    ordre=2,
    lit=["machines", "interventions", "factures", "devis", "planifiees", "clients", "salaries"],
    regle=(
        "Regulation (EU) 2024/573, Article 13: since 1 January 2025, an installation running on a refrigerant with a GWP of 2,500 or more "
        "(R404A) may only be serviced with reclaimed or recycled refrigerant, and not at all after 31 December 2029. "
        "An R404A machine with at least 3 breakdowns in 24 months gets a replacement quote at the median price of accepted quotes of the same type."
    ),
    source_regle="Regulation (EU) 2024/573, Art. 13; data/documents/memo_fluides_frigorigenes_2026.md; data/commerce/devis.csv",
    types_action=["devis_remplacement"],
    type_document="devis",
    niveau_redaction="argumente",
    nature_montant="ponctuel",
    entretien=Entretien(
        qui="The QHSE and refrigerants manager",
        citation="Customers without a contract who have a big R404A cold room are required to have a check every year. We never offer it to them.",
        fichier="data/entretiens/14_responsable_qhse.md",
    ),
)
