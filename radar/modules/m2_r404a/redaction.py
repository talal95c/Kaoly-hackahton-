from radar.contrats import ConsigneRedaction

REDACTION = ConsigneRedaction(
    type_document="devis",
    version="m2-v1",
    destinataire="{{client_nom}}",
    consigne=(
        "Rédige un devis de remplacement argumenté, adressé à un client dont la machine au R404A tombe souvent en panne. "
        "Structure : (1) la proposition et son prix hors taxes ; (2) une page « pourquoi maintenant » : l'échéance légale "
        "(depuis le début de la restriction, entretien au fluide régénéré ou recyclé seulement, et plus aucun entretien après "
        "la date de fin), le nombre de pannes sur 24 mois et ce qu'elles ont déjà coûté en réparations, l'âge de la machine, "
        "sa charge et son poids en tonnes équivalent CO2 avec la fréquence du contrôle d'étanchéité qui en découle ; "
        "(3) la fourchette de prix des remplacements acceptés du même type, avec le prix médian ; (4) la suite : réponse "
        "rapide pour caler la pose, et mention de la visite déjà prévue (technicien et date) si la phrase de visite l'indique, et du contrôle d'étanchéité en retard s'il est signalé. Cite le règlement par sa référence complète, telle que fournie dans les faits. "
        "Ton sobre et concret, pas de pression commerciale. N'écris aucun nombre ni aucune date : uniquement des variables {{fait}}."
    ),
    gabarit_objet="Devis — remplacement de votre {{type_machine}} {{machine_id}}",
    gabarit_corps=(
        "Madame, Monsieur,\n\n"
        "Nous vous proposons le remplacement de votre {{type_machine}} {{machine_id}} — {{marque}} {{modele}}, emplacement : {{emplacement}} — "
        "pour un montant de {{montant_ht}} hors taxes, soit le prix médian de nos remplacements acceptés pour ce type de machine.\n\n"
        "Pourquoi maintenant\n"
        "- La loi : depuis le {{date_debut_restriction}}, une installation au {{fluide}} (PRG {{prg_fluide}}, seuil {{seuil_prg}}) "
        "ne peut plus être entretenue qu'avec du fluide régénéré ou recyclé, et plus du tout après le {{date_fin_recyclage}} "
        "({{reference_reglement}}).\n"
        "- Les pannes : {{nombre_pannes_24m}} dépannages en {{fenetre_mois}} mois, pour {{montant_reparations_24m}} hors taxes de réparations déjà facturées.\n"
        "- La machine : {{phrase_machine}}\n"
        "- Les prix : les remplacements acceptés pour ce type de machine vont de {{prix_bas_ht}} à {{prix_haut_ht}} hors taxes, "
        "médiane à {{prix_median_ht}}.\n\n"
        "{{phrase_controle}}\n{{phrase_visite}}\n\n"
        "Répondez-nous rapidement : plus tôt la commande est passée, plus tôt la pose est calée.\n\n"
        "Cordialement,\n{{agence}}"
    ),
)
