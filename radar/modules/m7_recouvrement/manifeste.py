from radar.contrats import Entretien, ManifesteModule

MANIFESTE = ManifesteModule(
    id="m7",
    code="M7",
    nom="Recouvrement",
    promesse="Chaque facture en retard est relancée, au bon ton ; une facture fausse donne un avoir, pas une relance.",
    ordre=7,
    lit=["factures", "clients", "facturation", "interventions"],
    regle=(
        "Une facture non réglée dont l'échéance est dépassée et qui n'a jamais été relancée appelle une relance : "
        "courrier à la comptabilité fournisseurs pour une chaîne, au gérant pour un indépendant, avec les pénalités de retard "
        "et l'indemnité forfaitaire de 40 € (Code de commerce L441-10 et D441-5). Si la facture a facturé à tort un client "
        "sous contrat, l'action est d'émettre l'avoir du trop-facturé."
    ),
    source_regle="Code de commerce, articles L441-10 et D441-5 ; data/documents/conditions_contrats_2026.md",
    types_action=["relance_impaye", "avoir_a_emettre"],
    type_document="relance",
    niveau_redaction="masse",
    nature_montant="tresorerie",
    entretien=Entretien(
        qui="La directrice administrative et financière",
        citation="Notre DSO tourne autour de 50 jours. Les chaînes nous financent pas, c'est nous qui les finançons.",
        fichier="data/entretiens/02_daf.md",
    ),
)
