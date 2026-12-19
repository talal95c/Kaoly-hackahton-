from radar.contrats import ConsigneRedaction

REDACTION = ConsigneRedaction(
    type_document="proposition",
    version="m5-v1",
    destinataire="{{client_nom}}",
    consigne=(
        "Rédige une proposition de contrat de maintenance à signer, ton posé et argumenté, une page au plus. "
        "Selon la situation (renouvellement d'un contrat qui s'arrête, reconquête d'un client dont le contrat a pris fin, "
        "abonnement d'un client hors contrat qui subit des pannes), commence par ce que le client vit, "
        "puis présente la formule proposée et son prix annuel, puis chiffre l'intérêt pour lui avec les variables fournies "
        "(ce qu'il a payé hors contrat, ce que le contrat aurait coûté). Termine par la façon de répondre. "
        "Ne promets aucun délai ni remise qui ne figure pas dans les variables."
    ),
    gabarit_objet="{{objet_proposition}}",
    gabarit_corps=(
        "Madame, Monsieur,\n\n"
        "{{paragraphe_situation}}\n\n"
        "{{paragraphe_offre}}\n\n"
        "{{paragraphe_chiffres}}\n\n"
        "{{paragraphe_conclusion}}\n\n"
        "Cordialement,\n{{agence}}"
    ),
)
