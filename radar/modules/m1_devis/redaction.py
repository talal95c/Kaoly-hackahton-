from radar.contrats import ConsigneRedaction

REDACTION = ConsigneRedaction(
    type_document="devis",
    version="m1-v1",
    destinataire="{{client_nom}}",
    consigne=(
        "Rédige un courrier court pour un client qui a demandé un devis. Si le fait `quantite_lignes_types` est présent "
        "et que le document est un devis à envoyer, rappelle l'objet du devis, donne les lignes types, le montant hors taxes "
        "et la validité. Si c'est une relance, quatre ou cinq lignes : rappelle le devis, sa date d'envoi, son montant, "
        "et propose de répondre aux questions. Aucune pression, aucune remise inventée."
    ),
    gabarit_objet="Devis {{numero_devis}} — {{objet_devis}}",
    gabarit_corps=(
        "Madame, Monsieur,\n\n"
        "{{phrase_introduction}}\n\n"
        "{{bloc_detail}}\n\n"
        "Cordialement,\n{{agence}}"
    ),
)
