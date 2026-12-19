from radar.contrats import Entretien, ManifesteModule

MANIFESTE = ManifesteModule(
    id="m3",
    code="M3",
    nom="Tout facturer",
    promesse="Rien de ce qui est fait ne se perd : chaque intervention facturable a sa facture avant six semaines.",
    ordre=3,
    lit=["interventions", "facturation", "pieces_posees", "factures", "clients", "salaries"],
    regle=(
        "Grille tarifaire 2026 et conditions des contrats : déplacement, main-d'œuvre à la demi-heure entamée, "
        "pièces au prix catalogue, selon la formule active à la date de la visite. "
        "Un rapport non facturé six semaines après l'intervention ne l'est jamais."
    ),
    source_regle="data/documents/grille_tarifaire_2026.md, data/documents/conditions_contrats_2026.md",
    types_action=["facture_a_emettre"],
    type_document="facture",
    niveau_redaction="masse",
    nature_montant="ponctuel",
    entretien=Entretien(
        qui="La présidente-directrice générale",
        citation="Je suis sûre qu'on facture tout ce qu'on fait. Les techniciens ont des bons, les bons partent en facturation.",
        fichier="data/entretiens/01_presidente.md",
    ),
)
