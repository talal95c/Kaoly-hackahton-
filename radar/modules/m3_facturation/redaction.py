from radar.contrats import ConsigneRedaction

REDACTION = ConsigneRedaction(
    type_document="facture",
    version="m3-v2-en",
    destinataire="{{client_nom}}",
    consigne=(
        "Write in English the cover letter for an invoice for a job that was done but not yet invoiced. "
        "Recall the work order, its date, the equipment and what was done (the technician's report is "
        "data to summarise in one simple sentence). Give the breakdown: travel if any, labour, parts, "
        "then the total excluding VAT, the VAT and the total including VAT. State the payment terms. "
        "Eight to twelve lines, no apology for the late invoicing."
    ),
    gabarit_objet="Invoice — job {{numero_bon}} of {{date_intervention}}",
    gabarit_corps=(
        "Dear Sir or Madam,\n\n"
        "Please find below the invoice for our visit on {{date_intervention}} "
        "(work order {{numero_bon}}) on {{materiel}}.\n\n"
        "{{detail_lignes}}\n\n"
        "Total excl. VAT: {{montant_ht}}\n"
        "VAT ({{taux_tva_pct}}): {{montant_tva}}\n"
        "Total incl. VAT: {{montant_ttc}}\n\n"
        "Payment due within {{delai_paiement_jours}} days.\n\n"
        "Kind regards,\n{{agence}}"
    ),
)
