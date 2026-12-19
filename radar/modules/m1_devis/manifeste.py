from radar.contrats import Entretien, ManifesteModule

MANIFESTE = ManifesteModule(
    id="m1",
    code="M1",
    nom="Devis le jour même",
    promesse="Tout devis demandé part dans les deux jours, et aucun devis envoyé ne reste sans relance.",
    ordre=1,
    lit=["devis", "clients", "interventions"],
    regle=(
        "Un devis demandé doit partir dans les deux jours, au prix des devis déjà acceptés pour le même objet. "
        "Un devis envoyé depuis plus de sept jours sans réponse est relancé, tant que l'envoi date de moins de quatre-vingt-dix jours."
    ),
    source_regle="data/commerce/devis.csv (mesure du module sur 24 mois), docs/RADAR.md section 5 pour la marge",
    types_action=["devis_a_envoyer", "relance_devis"],
    type_document="devis",
    niveau_redaction="masse",
    nature_montant="ponctuel",
    entretien=Entretien(
        qui="Le commercial terrain",
        citation="Nos devis partent en 48 heures. Enfin, c'était le cas.",
        fichier="data/entretiens/12_commercial_terrain.md",
    ),
)
