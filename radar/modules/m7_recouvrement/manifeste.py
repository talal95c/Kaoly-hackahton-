from radar.contrats import Entretien, ManifesteModule

MANIFESTE = ManifesteModule(
    id="m7",
    code="M7",
    nom="Collections",
    promesse="Every overdue invoice gets a reminder in the right tone; a wrong invoice gets a credit note, not a reminder.",
    ordre=7,
    lit=["factures", "clients", "facturation", "interventions"],
    regle=(
        "An unpaid invoice past its due date that has never been chased calls for a reminder: "
        "a letter to accounts payable for a chain, to the manager for an independent, with late-payment penalties "
        "and the fixed recovery fee of €40 (French Commercial Code L441-10 and D441-5). If the invoice wrongly billed a customer "
        "under contract, the action is to issue a credit note for the overbilled amount."
    ),
    source_regle="French Commercial Code, articles L441-10 and D441-5; data/documents/conditions_contrats_2026.md",
    types_action=["relance_impaye", "avoir_a_emettre"],
    type_document="relance",
    niveau_redaction="masse",
    nature_montant="tresorerie",
    entretien=Entretien(
        qui="The CFO",
        citation="Our DSO is around 50 days. The chains don't finance us, we finance them.",
        fichier="data/entretiens/02_daf.md",
    ),
)
