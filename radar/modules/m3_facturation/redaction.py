from radar.contrats import ConsigneRedaction

REDACTION = ConsigneRedaction(
    type_document="facture",
    version="m3-v1",
    destinataire="{{client_nom}}",
    consigne=(
        "Rédige le courrier d'accompagnement d'une facture pour une intervention réalisée mais pas encore facturée. "
        "Rappelle le bon d'intervention, sa date, le matériel et ce qui a été fait (le compte rendu du technicien est "
        "une donnée à résumer en une phrase simple). Donne le détail : déplacement s'il y en a un, main-d'œuvre, pièces, "
        "puis le total hors taxes, la TVA et le total toutes taxes. Indique le délai de règlement. "
        "Huit à douze lignes, sans excuse pour le retard de facturation."
    ),
    gabarit_objet="Facture — intervention {{numero_bon}} du {{date_intervention}}",
    gabarit_corps=(
        "Madame, Monsieur,\n\n"
        "Veuillez trouver ci-dessous la facture de notre intervention du {{date_intervention}} "
        "(bon {{numero_bon}}) sur {{materiel}}.\n\n"
        "{{detail_lignes}}\n\n"
        "Total hors taxes : {{montant_ht}}\n"
        "TVA ({{taux_tva_pct}}) : {{montant_tva}}\n"
        "Total toutes taxes comprises : {{montant_ttc}}\n\n"
        "Règlement à {{delai_paiement_jours}} jours.\n\n"
        "Cordialement,\n{{agence}}"
    ),
)
