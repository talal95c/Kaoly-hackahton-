"""Détecteur M1 : les devis demandés à envoyer dans les deux jours, et les devis envoyés à relancer."""

from __future__ import annotations

from datetime import date, timedelta

import duckdb

from radar.contrats import Action, Indicateur, LigneCalcul, Preuve
from radar.formats import date_fr, euros, nombre
from radar.regles import devis as r
from radar.regles.score import score

SITES = {"Gennevilliers": "paris", "Vénissieux": "lyon"}
AGENCES = {"paris": "Brévane Froid & Cuisine — agence de Gennevilliers", "lyon": "Brévane Froid & Cuisine — agence de Vénissieux"}
ORIGINES = {"entrant": "demande du client", "commercial": "proposition du commercial", "intervention": "à la suite d'une intervention"}
TRANCHES = "('accepte','refuse','sans_reponse')"  # devis dont le sort est connu ou réputé perdu


def _lignes(cur, sql: str, params: list | None = None) -> list[dict]:
    res = cur.execute(sql, params or [])
    cols = [d[0] for d in res.description]
    return [dict(zip(cols, ligne)) for ligne in res.fetchall()]


def _taux_signature(cur, date_reference: date) -> dict[tuple[str, bool], tuple[float, int]]:
    """Taux de signature mesuré par (objet, envoyé vite ?) sur 24 mois ; objet '' = tous objets."""
    debut = date_reference - timedelta(days=r.FENETRE_HISTORIQUE_JOURS)
    brut = cur.execute(
        f"""SELECT objet, (date_envoi - date_demande) <= {r.DELAI_ENVOI_JOURS} AS rapide,
                   count(*) AS n, avg((statut = 'accepte')::int) AS taux
            FROM devis WHERE date_demande > ? AND statut IN {TRANCHES}
            GROUP BY GROUPING SETS ((objet, rapide), (rapide))""",
        [debut],
    ).fetchall()
    return {(o or "", bool(rap)): (float(t), int(n)) for o, rap, n, t in brut}


def _proba(taux: dict, objet: str, rapide: bool) -> tuple[float, int, str]:
    t, n = taux.get((objet, rapide), (0.0, 0))
    if n >= r.HISTORIQUE_MINI:
        return t, n, "même objet de devis"
    t, n = taux[("", rapide)]
    return t, n, "tous objets de devis"


def _prix_acceptes(cur, date_reference: date) -> dict[str, list[float]]:
    debut = date_reference - timedelta(days=r.FENETRE_HISTORIQUE_JOURS)
    prix: dict[str, list[float]] = {}
    for objet, montant in cur.execute("SELECT objet, montant_ht FROM devis WHERE statut = 'accepte' AND date_demande > ?", [debut]).fetchall():
        prix.setdefault(objet, []).append(float(montant))
    return prix


def detecter(con: duckdb.DuckDBPyConnection, date_reference: date) -> list[Action]:
    cur = con.cursor()
    taux = _taux_signature(cur, date_reference)
    prix = _prix_acceptes(cur, date_reference)
    debut_relance = date_reference - timedelta(days=r.FENETRE_RELANCE_JOURS)
    fin_relance = date_reference - timedelta(days=r.DELAI_RELANCE_JOURS)
    devis = _lignes(
        cur,
        """SELECT d.*, c.nom AS nom_client, c.ville, c.src_fichier AS c_fichier, c.src_ligne AS c_ligne,
                  i.equipement_id, s.prenom || ' ' || s.nom AS redacteur
           FROM devis d
           LEFT JOIN clients c ON c.client_id = d.client_ref
           LEFT JOIN interventions i ON i.intervention_id = d.intervention_liee
           LEFT JOIN salaries s ON s.matricule = d.redige_par
           WHERE d.statut = 'a_envoyer'
              OR (d.statut IN ('en_attente','sans_reponse') AND d.date_envoi >= ? AND d.date_envoi < ?)
           ORDER BY d.montant_ht DESC""",
        [debut_relance, fin_relance],
    )
    actions = []
    for d in devis:
        a_envoyer = d["statut"] == "a_envoyer"
        site = SITES[d["agence"]]
        nom = d["nom_client"] or d["client_ref"]
        montant = round(float(d["montant_ht"]), 2)
        objet = d["objet"]
        p, _n, _base = _proba(taux, objet, rapide=a_envoyer)
        echeance = r.echeance_envoi(d["date_demande"]) if a_envoyer else None
        jours_attente = None if a_envoyer else (date_reference - d["date_envoi"]).days
        fourch = r.fourchette(prix.get(objet, []))
        extrait = {
            "Devis": d["devis_id"],
            "Objet": objet,
            "Demandé le": date_fr(d["date_demande"]),
            "Montant HT": euros(montant),
            "Origine": ORIGINES.get(d["origine"], d["origine"]),
        }
        if d["date_envoi"]:
            extrait["Envoyé le"] = date_fr(d["date_envoi"])
        preuves = [Preuve(fichier=d["src_fichier"], ligne=d["src_ligne"], table="devis", cle=d["devis_id"],
                          libelle="Le devis demandé, pas encore parti" if a_envoyer else "Le devis envoyé, sans réponse", extrait=extrait)]
        if fourch:
            preuves.append(Preuve(fichier="data/commerce/devis.csv", ligne=None, table="devis", cle=objet,
                                  libelle="Les prix des devis déjà acceptés pour le même objet",
                                  extrait={"Objet": objet, "Devis acceptés": nombre(len(prix[objet])),
                                           "Médiane HT": euros(fourch[1]), "Fourchette HT": f"{euros(fourch[0])} à {euros(fourch[2])}"}))
        if d["c_fichier"]:
            preuves.append(Preuve(fichier=d["c_fichier"], ligne=d["c_ligne"], table="clients", cle=d["client_ref"], libelle="Le client",
                                  extrait={"Client": nom, "Ville": d["ville"] or ""}))
        faits = {
            "numero_devis": d["devis_id"],
            "objet_devis": objet,
            "client_nom": nom,
            "client_id": d["client_ref"],
            "agence": AGENCES[site],
            "montant_ht": montant,
            "date_demande": str(d["date_demande"]),
            "taux_signature_mesure_pct": round(p * 100, 1),
            "validite_jours": r.VALIDITE_DEVIS_JOURS,
        }
        if a_envoyer:
            faits["quantite_lignes_types"] = len(r.LIGNES_TYPES)
            faits["prix_median_objet"] = fourch[1] if fourch else montant
            faits["prix_bas_objet"] = fourch[0] if fourch else montant
            faits["prix_haut_objet"] = fourch[2] if fourch else montant
            faits["phrase_introduction"] = (
                f"Suite à votre demande du {date_fr(d['date_demande'])}, veuillez trouver notre devis {d['devis_id']} : {objet.lower()}."
            )
            faits["bloc_detail"] = (
                "Il comprend :\n" + "\n".join(f"- {li}" for li in r.LIGNES_TYPES)
                + f"\n\nMontant hors taxes : {euros(montant)}. Ce devis est valable {r.VALIDITE_DEVIS_JOURS} jours."
            )
            titre = f"Envoyer le devis {d['devis_id']} à {nom}"
            resume = f"Demandé le {date_fr(d['date_demande'])}, pas encore parti : il doit partir avant le {date_fr(echeance)}."
            type_action, regle_id = "devis_a_envoyer", f"devis.envoi_{r.DELAI_ENVOI_JOURS}_jours"
            lib_ech = "Un devis doit partir dans les deux jours après la demande"
        else:
            faits["date_envoi"] = str(d["date_envoi"])
            faits["jours_sans_reponse"] = jours_attente
            faits["phrase_introduction"] = (
                f"Nous vous avons adressé le {date_fr(d['date_envoi'])} le devis {d['devis_id']} ({objet.lower()}), et nous n'avons pas encore de retour de votre part."
            )
            faits["bloc_detail"] = f"Son montant est de {euros(montant)} hors taxes. Nous restons à votre disposition pour toute question."
            titre = f"Relancer le devis {d['devis_id']} chez {nom}"
            resume = f"Envoyé le {date_fr(d['date_envoi'])}, sans réponse depuis {nombre(jours_attente)} jours."
            type_action, regle_id = "relance_devis", f"devis.relance_{r.DELAI_RELANCE_JOURS}_jours"
            lib_ech = None
        actions.append(
            Action(
                id=f"m1:{d['devis_id']}",
                module="m1",
                type_action=type_action,
                titre=titre,
                resume=resume,
                site=site,
                client_id=d["client_ref"],
                client_nom=nom,
                machine_id=d["equipement_id"],
                montant=montant,
                unite_montant="HT",
                nature_montant="ponctuel",
                contribution_resultat=r.marge(montant),
                probabilite=round(p, 4),
                echeance=echeance,
                echeance_libelle=lib_ech,
                score=score(montant, p, echeance, date_reference, r.DELAI_ENVOI_JOURS * 3),
                regle_id=regle_id,
                calcul=[LigneCalcul(libelle=f"Devis {d['devis_id']} — {objet}", montant=montant, source="devis du fichier commercial")],
                preuves=preuves,
                faits=faits,
            )
        )
    return actions


def indicateurs(con: duckdb.DuckDBPyConnection, date_reference: date) -> list[Indicateur]:
    cur = con.cursor()
    an = date_reference - timedelta(days=r.FENETRE_INDICATEURS_JOURS)
    ds = r.DELAI_ENVOI_JOURS
    (part, rapide, lent, mediane) = cur.execute(
        f"""SELECT 100 * avg(((date_envoi - date_demande) <= {ds})::int),
                   100 * avg(CASE WHEN (date_envoi - date_demande) <= {ds} THEN (statut = 'accepte')::int END),
                   100 * avg(CASE WHEN (date_envoi - date_demande) > {ds} THEN (statut = 'accepte')::int END),
                   median(date_envoi - date_demande)
            FROM devis WHERE date_demande > ? AND statut IN {TRANCHES}""",
        [an],
    ).fetchall()[0]
    (n, total) = cur.execute(
        "SELECT count(*), coalesce(sum(montant_ht), 0) FROM devis WHERE statut = 'sans_reponse' AND date_demande > ?",
        [date_reference - timedelta(days=r.FENETRE_HISTORIQUE_JOURS)],
    ).fetchall()[0]
    return [
        Indicateur(cle="part_devis_rapides", libelle="Devis partis dans les deux jours (12 mois)", valeur=round(part, 1), unite="pourcent"),
        Indicateur(cle="signature_rapide", libelle="Signés quand ils partent vite (12 mois)", valeur=round(rapide, 1), unite="pourcent"),
        Indicateur(cle="signature_lente", libelle="Signés quand ils partent plus tard (12 mois)", valeur=round(lent, 1), unite="pourcent"),
        Indicateur(cle="delai_median_envoi", libelle="Délai médian d'envoi d'un devis (12 mois)", valeur=float(mediane), unite="jours"),
        Indicateur(cle="devis_sans_reponse", libelle="Devis restés sans réponse (24 mois)", valeur=n),
        Indicateur(cle="montant_sans_reponse", libelle="Montant des devis restés sans réponse (24 mois)", valeur=round(float(total), 2), unite="eur"),
    ]
