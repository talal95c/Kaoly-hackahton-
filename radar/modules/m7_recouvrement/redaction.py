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
        "Pour une relance, reprends {{bloc_mentions_legales}} (pénalités de retard et indemnité forfaitaire de recouvrement). "
        "Si le fait `type_cas` vaut `avoir`, annonce l'avoir, ne parle ni de retard, ni de pénalités, ni d'indemnité ; ne réclame que le solde éventuel. Reprends {{bloc_retard}} et {{bloc_mentions_legales}} tels quels (vides pour un avoir). Aucune menace, aucun délai inventé."
    ),
    gabarit_objet="Facture {{numero_facture}} — {{objet_courrier}}",
    gabarit_corps=(
        "{{salutation}}\n\n"
        "{{paragraphe_motif}}\n\n"
        "{{bloc_retard}}"
        "{{phrase_cloture}}\n\n"
        "{{bloc_mentions_legales}}"
        "Cordialement,\n{{agence}}"
    ),
)
