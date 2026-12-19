from radar.contrats import ConsigneRedaction

REDACTION = ConsigneRedaction(
    type_document="proposition",
    version="m5-v2-en",
    destinataire="{{client_nom}}",
    consigne=(
        "Write in English a maintenance contract proposal to sign, calm and well-argued, one page at most. "
        "Depending on the situation (renewal of a contract that is ending, win-back of a customer whose contract has ended, "
        "subscription for a customer without a contract who keeps having breakdowns), start with what the customer is going through, "
        "then present the proposed plan and its annual price, then quantify the benefit for them using the variables provided "
        "(what they paid without a contract, what the contract would have cost). End with how to reply. "
        "Do not promise any lead time or discount that is not in the variables."
    ),
    gabarit_objet="{{objet_proposition}}",
    gabarit_corps=(
        "Dear Sir or Madam,\n\n"
        "{{paragraphe_situation}}\n\n"
        "{{paragraphe_offre}}\n\n"
        "{{paragraphe_chiffres}}\n\n"
        "{{paragraphe_conclusion}}\n\n"
        "Kind regards,\n{{agence}}"
    ),
)
