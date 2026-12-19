from radar.contrats import Entretien, ManifesteModule

MANIFESTE = ManifesteModule(
    id="m2",
    code="M2",
    nom="R404A",
    promesse="Les machines que la loi condamne et qui tombent déjà en panne reçoivent un devis de remplacement argumenté, tant que le client y est sensible.",
    ordre=2,
    lit=["machines", "interventions", "factures", "devis", "planifiees", "clients", "salaries"],
    regle=(
        "Règlement (UE) 2024/573, article 13 : depuis le 1er janvier 2025, une installation au fluide de PRG supérieur ou égal à 2 500 "
        "(R404A) ne peut plus être entretenue qu'avec du fluide régénéré ou recyclé, et plus du tout après le 31 décembre 2029. "
        "Une machine au R404A avec au moins 3 dépannages en 24 mois reçoit un devis de remplacement au prix médian des devis acceptés du même type."
    ),
    source_regle="Règlement (UE) 2024/573, art. 13 ; data/documents/memo_fluides_frigorigenes_2026.md ; data/commerce/devis.csv",
    types_action=["devis_remplacement"],
    type_document="devis",
    niveau_redaction="argumente",
    nature_montant="ponctuel",
    entretien=Entretien(
        qui="Le responsable QHSE et fluides frigorigènes",
        citation="Les clients hors contrat qui ont une grosse chambre froide au R404A sont obligés de faire un contrôle par an. On ne leur propose jamais.",
        fichier="data/entretiens/14_responsable_qhse.md",
    ),
)
