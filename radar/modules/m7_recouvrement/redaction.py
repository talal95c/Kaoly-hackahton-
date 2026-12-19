from radar.contrats import ConsigneRedaction

REDACTION = ConsigneRedaction(
    type_document="relance",
    version="m7-v2-en",
    destinataire="{{interlocuteur}} — {{client_nom}}",
    consigne=(
        "Write in English a short, firm business-to-business reminder for an unpaid invoice. The fact `ton` is `chaine`: "
        "a factual letter to the accounts payable department; or `independant`: a friendly letter to the manager. "
        "Open with the {{salutation}} variable and reuse {{paragraphe_motif}} as is (it carries the amounts). "
        "State the invoice number, its date, its due date, the amount still owed and the delay in days. "
        "For a reminder, reuse {{bloc_mentions_legales}} (late-payment penalties and fixed recovery fee). "
        "If the fact `type_cas` is `avoir`, announce the credit note and do not mention delay, penalties or fees; only claim any remaining balance. Reuse {{bloc_retard}} and {{bloc_mentions_legales}} as is (empty for a credit note). No threats, no invented deadlines."
    ),
    gabarit_objet="Invoice {{numero_facture}} — {{objet_courrier}}",
    gabarit_corps=(
        "{{salutation}}\n\n"
        "{{paragraphe_motif}}\n\n"
        "{{bloc_retard}}"
        "{{phrase_cloture}}\n\n"
        "{{bloc_mentions_legales}}"
        "Kind regards,\n{{agence}}"
    ),
)
