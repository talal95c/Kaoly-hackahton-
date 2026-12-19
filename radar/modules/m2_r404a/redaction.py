from radar.contrats import ConsigneRedaction

REDACTION = ConsigneRedaction(
    type_document="devis",
    version="m2-v2-en",
    destinataire="{{client_nom}}",
    consigne=(
        "Write in English a well-argued replacement quote for a customer whose R404A machine keeps breaking down. "
        "Structure: (1) the proposal and its price excluding VAT; (2) a \"why now\" section: the legal deadline "
        "(since the start of the restriction, servicing with reclaimed or recycled refrigerant only, and no servicing at all after "
        "the end date), the number of breakdowns over 24 months and what they have already cost in repairs, the age of the machine, "
        "its charge and its weight in tonnes of CO2 equivalent with the resulting leak-check frequency; "
        "(3) the price range of accepted replacements of the same type, with the median price; (4) next steps: a quick reply "
        "to schedule the installation, a mention of the visit already planned (technician and date) if the visit sentence says so, and of the overdue leak check if flagged. Cite the regulation by its full reference, exactly as given in the facts. "
        "Plain, concrete tone, no sales pressure. Do not write any number or date yourself: only {{fact}} variables."
    ),
    gabarit_objet="Quote — replacement of your {{type_machine}} {{machine_id}}",
    gabarit_corps=(
        "Dear Sir or Madam,\n\n"
        "We propose replacing your {{type_machine}} {{machine_id}} — {{marque}} {{modele}}, location: {{emplacement}} — "
        "for {{montant_ht}} excl. VAT, the median price of the replacements accepted for this type of machine.\n\n"
        "Why now\n"
        "- The law: since {{date_debut_restriction}}, an installation running on {{fluide}} (GWP {{prg_fluide}}, threshold {{seuil_prg}}) "
        "may only be serviced with reclaimed or recycled refrigerant, and not at all after {{date_fin_recyclage}} "
        "({{reference_reglement}}).\n"
        "- The breakdowns: {{nombre_pannes_24m}} repairs in {{fenetre_mois}} months, with {{montant_reparations_24m}} excl. VAT in repairs already invoiced.\n"
        "- The machine: {{phrase_machine}}\n"
        "- The prices: accepted replacements for this type of machine range from {{prix_bas_ht}} to {{prix_haut_ht}} excl. VAT, "
        "with a median of {{prix_median_ht}}.\n\n"
        "{{phrase_controle}}\n{{phrase_visite}}\n\n"
        "Let us know soon: the sooner the order is placed, the sooner the installation is scheduled.\n\n"
        "Kind regards,\n{{agence}}"
    ),
)
