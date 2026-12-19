from radar.contrats import ConsigneRedaction

REDACTION = ConsigneRedaction(
    type_document="relance",
    version="m7-v1",
    destinataire="{{interlocuteur}} — {{client_nom}}",
    consigne=(
        "Rédige une relance de facture impayée entre professionnels, courte et ferme. Le fait `ton` vaut `chaine` : "
        "courrier factuel adressé au service comptabilité fournisseurs ; ou `independant` : courrier cordial adressé au gérant. "
        "Utilise la variable {{salutation}} en ouverture et reprends {{paragraphe_motif}} tel quel (il porte les montants). "
        "Indique le numéro de facture, sa date, son échéance, le montant restant dû et le retard en jours. "
        "Rappelle obligatoirement les pénalités de retard (taux : {{multiple_taux_legal}} fois le taux d'intérêt légal) et "
        "l'indemnité forfaitaire de recouvrement de {{montant_indemnite_recouvrement}} ({{references_legales}}). "
        "Si le fait `type_cas` vaut `avoir`, ne réclame pas le règlement : annonce l'avoir. Aucune menace, aucun délai inventé."
    ),
    gabarit_objet="Facture {{numero_facture}} — {{objet_courrier}}",
    gabarit_corps=(
        "{{salutation}}\n\n"
        "{{paragraphe_motif}}\n\n"
        "Facture {{numero_facture}} du {{date_facture}}, échue le {{date_echeance}} ({{jours_retard}} jours de retard) : "
        "{{montant_ttc}} TTC.\n\n"
        "{{phrase_cloture}}\n\n"
        "Rappel : tout retard de paiement entraîne des pénalités de retard, au taux de {{multiple_taux_legal}} fois le taux "
        "d'intérêt légal, ainsi qu'une indemnité forfaitaire pour frais de recouvrement de {{montant_indemnite_recouvrement}} "
        "({{references_legales}}).\n\n"
        "Cordialement,\n{{agence}}"
    ),
)
