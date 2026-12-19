"""Suivi des interventions et des devis par référence explicite."""

from fastapi import APIRouter, Query, Request

routeur = APIRouter()

DOSSIERS = """
WITH dossiers AS (
    SELECT coalesce(d.devis_id, i.intervention_id) AS id,
           coalesce(c.nom, i.client_nom, d.client_ref) AS client,
           coalesce(c.site, i.site) AS site,
           i.intervention_id AS intervention, i.equipement_id AS machine,
           coalesce(s.prenom || ' ' || s.nom, i.technicien_brut) AS technicien,
           i.date_intervention AS visite, i.statut AS etat, i.compte_rendu AS rapport,
           d.devis_id AS devis, d.objet AS objet, d.date_demande AS demande,
           d.date_envoi AS envoi, d.date_reponse AS reponse, d.statut AS decision,
           d.montant_ht AS montant, coalesce(d.statut, i.statut) AS statut,
           coalesce(d.date_reponse,d.date_envoi,d.date_demande,i.date_intervention) AS jour, NULL AS piece, NULL AS priorite, NULL AS materiel
    FROM interventions i FULL JOIN devis d ON d.intervention_liee = i.intervention_id
    LEFT JOIN clients c ON c.client_id = d.client_ref
    LEFT JOIN salaries s ON s.matricule = i.technicien_id
    UNION ALL
    SELECT p.planif_id, p.client_nom, c.site, p.intervention_origine, p.equipement_id,
           coalesce(s.prenom || ' ' || s.nom, p.technicien), p.date_prevue, p.statut,
           p.notes_dispatch, NULL, p.creneau_prevu, NULL, NULL, NULL, NULL, NULL,
           p.statut, p.date_prevue, coalesce(k.libelle, p.piece_attendue), p.priorite,
           concat_ws(' ', m.type_equipement, m.marque)
    FROM planifiees p LEFT JOIN clients c ON c.client_id = p.client_ref
    LEFT JOIN salaries s ON s.matricule = p.technicien
    LEFT JOIN catalogue k ON k.ref = p.piece_attendue
    LEFT JOIN machines m ON m.equipement_id = p.equipement_id
)
SELECT *, count(*) OVER () AS total,
       count(*) FILTER (WHERE site = 'paris') OVER () AS paris,
       count(*) FILTER (WHERE site = 'lyon') OVER () AS lyon,
       count(*) FILTER (WHERE priorite = 'P1') OVER () AS urgents
FROM dossiers
WHERE (? = '' OR site = ?) AND (? = '' OR statut = ?)
  AND contains(lower(concat_ws(' ', id, client, intervention, machine, technicien, objet, rapport, piece, materiel)), lower(?))
ORDER BY CASE WHEN statut IN ('en_cours','en_attente_piece') THEN priorite END,
         jour DESC NULLS LAST, id
LIMIT 20 OFFSET ?
"""


@routeur.get("/api/activite")
def activite(request: Request, q: str = "", site: str = "", statut: str = "", page: int = Query(1, ge=1)):
    cur = request.app.state.etat.curseur()
    cur.execute(DOSSIERS, [site, site, statut, statut, q.strip(), (page - 1) * 20])
    noms = [col[0] for col in cur.description]
    lignes = [dict(zip(noms, ligne)) for ligne in cur.fetchall()]
    return {"total": lignes[0]["total"] if lignes else 0, "elements": lignes}
