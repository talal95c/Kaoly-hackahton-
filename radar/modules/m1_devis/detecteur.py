"""Détecteur M1 : les devis demandés à envoyer dans les deux jours, et les devis envoyés à relancer."""

from __future__ import annotations

from datetime import date, timedelta

import duckdb

from radar.contrats import Action, Indicateur, LigneCalcul, Preuve
from radar.formats import date_fr, euros, nombre, objet_en
from radar.regles import devis as r
from radar.regles.score import score

SITES = {"Gennevilliers": "paris", "Vénissieux": "lyon"}
AGENCES = {"paris": "Brévane Froid & Cuisine — Gennevilliers branch", "lyon": "Brévane Froid & Cuisine — Vénissieux branch"}
ORIGINES = {"entrant": "customer request", "commercial": "sales rep proposal", "intervention": "following a service visit"}
TRANCHES = "('accepte','refuse','sans_reponse')"  # devis dont le sort est connu ou réputé perdu


def _lignes(cur, sql: str, params: list | None = None) -> list[dict]:
    res = cur.execute(sql, params or [])
    cols = [d[0] for d in res.description]
    return [dict(zip(cols, ligne)) for ligne in res.fetchall()]


def _taux_signature(cur, date_reference: date) -> dict[tuple[str, bool], tuple[float, int]]:
    """Taux de signature mesuré par (objet, envoyé vite ?) sur 24 mois ; objet '' = tous objets."""
    debut = date_reference - timedelta(days=r.FENETRE_HISTORIQUE_JOURS)
    brut = cur.execute(
        f"""SELECT objet, (date_envoi - date_demande) <= {r.DELAI_DEVIS_RAPIDE_JOURS} AS rapide,
                   count(*) AS n, avg((statut = 'accepte')::int) AS taux
            FROM devis WHERE date_demande > ? AND statut IN {TRANCHES}
            GROUP BY GROUPING SETS ((objet, rapide), (rapide))""",
        [debut],
    ).fetchall()
    return {(o or "", bool(rap)): (float(t), int(n)) for o, rap, n, t in brut}


def _proba(taux: dict, objet: str, rapide: bool) -> tuple[float, int, str]:
    t, n = taux.get((objet, rapide), (0.0, 0))
    if n >= r.HISTORIQUE_MINI:
        return t, n, "same quote subject"
    t, n = taux[("", rapide)]
    return t, n, "all quote subjects"


def _prix_acceptes(cur, date_reference: date) -> dict[str, list[tuple]]:
    debut = date_reference - timedelta(days=r.FENETRE_HISTORIQUE_JOURS)
    prix: dict[str, list[tuple]] = {}
    for objet, montant, did, fichier, ligne in cur.execute(
        "SELECT objet, montant_ht, devis_id, src_fichier, src_ligne FROM devis WHERE statut = 'accepte' AND date_demande > ?", [debut]
    ).fetchall():
        prix.setdefault(objet, []).append((float(montant), did, fichier, ligne))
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
        objet_txt = objet_en(objet) or objet
        p, _n, _base = _proba(taux, objet, rapide=a_envoyer)
        echeance = r.echeance_envoi(d["date_demande"]) if a_envoyer else None
        jours_attente = None if a_envoyer else (date_reference - d["date_envoi"]).days
        acceptes = prix.get(objet, [])
        fourch = r.fourchette([m for m, *_ in acceptes])
        extrait = {
            "Quote": d["devis_id"],
            "Subject": objet_txt,
            "Requested on": date_fr(d["date_demande"]),
            "Amount excl. VAT": euros(montant),
            "Origin": ORIGINES.get(d["origine"], d["origine"]),
        }
        if d["date_envoi"]:
            extrait["Sent on"] = date_fr(d["date_envoi"])
        preuves = [Preuve(fichier=d["src_fichier"], ligne=d["src_ligne"], table="devis", cle=d["devis_id"],
                          libelle="Requested quote, not sent yet" if a_envoyer else "Sent quote, no reply", extrait=extrait)]
        if fourch:
            plus_proches = sorted(acceptes, key=lambda x: abs(x[0] - fourch[1]))[:3]
            for m, did, fichier, ligne in plus_proches:
                preuves.append(Preuve(fichier=fichier, ligne=ligne, table="devis", cle=did,
                                      libelle=f"A quote already accepted for the same subject (median {euros(fourch[1])}, range {euros(fourch[0])} to {euros(fourch[2])} across {nombre(len(acceptes))} quotes)",
                                      extrait={"Quote": did, "Subject": objet_txt, "Amount excl. VAT": euros(m)}))
        if d["c_fichier"]:
            preuves.append(Preuve(fichier=d["c_fichier"], ligne=d["c_ligne"], table="clients", cle=d["client_ref"], libelle="Customer",
                                  extrait={"Customer": nom, "City": d["ville"] or ""}))
        faits = {
            "numero_devis": d["devis_id"],
            "objet_devis": objet_txt,
            "client_nom": nom,
            "client_id": d["client_ref"],
            "agence": AGENCES[site],
            "montant_ht": montant,
            "date_demande": str(d["date_demande"]),
        }
        if a_envoyer:
            faits["phrase_introduction"] = (
                f"Further to your request of {date_fr(d['date_demande'])}, please find our quote {d['devis_id']}: {objet_txt}."
            )
            faits["bloc_detail"] = (
                "It includes:\n" + "\n".join(f"- {li}" for li in r.LIGNES_TYPES)
                + f"\n\nAmount excl. VAT: {euros(montant)}."
            )
            titre = f"Send quote {d['devis_id']} to {nom}"
            resume = f"Requested on {date_fr(d['date_demande'])}, not sent yet: it must go out by {date_fr(echeance)}."
            type_action, regle_id = "devis_a_envoyer", f"devis.envoi_{r.DELAI_DEVIS_RAPIDE_JOURS}_jours"
            lib_ech = "A quote must go out within two days of the request"
        else:
            faits["date_envoi"] = str(d["date_envoi"])
            faits["jours_sans_reponse"] = jours_attente
            faits["phrase_introduction"] = (
                f"On {date_fr(d['date_envoi'])} we sent you quote {d['devis_id']} ({objet_txt}), and we have not heard back from you yet."
            )
            faits["bloc_detail"] = f"Its amount is {euros(montant)} excl. VAT. We remain at your disposal for any questions."
            titre = f"Follow up quote {d['devis_id']} at {nom}"
            resume = f"Sent on {date_fr(d['date_envoi'])}, no reply for {nombre(jours_attente)} days."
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
                score=score(montant, p, echeance, date_reference, r.DELAI_DEVIS_RAPIDE_JOURS * 3),
                regle_id=regle_id,
                calcul=[LigneCalcul(libelle=f"Quote {d['devis_id']} — {objet_txt}", montant=montant, source="quote from the sales file")],
                preuves=preuves,
                faits=faits,
            )
        )
    return actions


def indicateurs(con: duckdb.DuckDBPyConnection, date_reference: date) -> list[Indicateur]:
    cur = con.cursor()
    an = date_reference - timedelta(days=r.FENETRE_INDICATEURS_JOURS)
    ds = r.DELAI_DEVIS_RAPIDE_JOURS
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
        Indicateur(cle="part_devis_rapides", libelle="Quotes sent within two days (12 months)", valeur=round(part, 1), unite="pourcent"),
        Indicateur(cle="signature_rapide", libelle="Signed when sent quickly (12 months)", valeur=round(rapide, 1), unite="pourcent"),
        Indicateur(cle="signature_lente", libelle="Signed when sent later (12 months)", valeur=round(lent, 1), unite="pourcent"),
        Indicateur(cle="delai_median_envoi", libelle="Median time to send a quote (12 months)", valeur=float(mediane), unite="jours"),
        Indicateur(cle="devis_sans_reponse", libelle="Quotes left unanswered (24 months)", valeur=n),
        Indicateur(cle="montant_sans_reponse", libelle="Value of unanswered quotes (24 months)", valeur=round(float(total), 2), unite="eur"),
    ]
