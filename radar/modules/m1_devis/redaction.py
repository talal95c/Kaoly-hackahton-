from radar.contrats import ConsigneRedaction

REDACTION = ConsigneRedaction(
    type_document="devis",
    version="m1-v2-en",
    destinataire="{{client_nom}}",
    consigne=(
        "Write in English a short letter to a customer who asked for a quote. If the fact `quantite_lignes_types` is present "
        "and the document is a quote to send, restate the subject of the quote, list the standard lines, the amount excluding VAT "
        "and the validity. If it is a follow-up, four or five lines: recall the quote, the date it was sent, its amount, "
        "and offer to answer any questions. No pressure, no invented discount."
    ),
    gabarit_objet="Quote {{numero_devis}} — {{objet_devis}}",
    gabarit_corps=(
        "Dear Sir or Madam,\n\n"
        "{{phrase_introduction}}\n\n"
        "{{bloc_detail}}\n\n"
        "Kind regards,\n{{agence}}"
    ),
)
