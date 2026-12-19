"""Détecteur M5 : renouveler les contrats à reconduction expresse, reconquérir les échus, abonner les clients hors contrat."""

from __future__ import annotations

from datetime import date

import duckdb

from radar.contrats import Action, Indicateur, LigneCalcul, Preuve
from radar.formats import date_fr, euros, nombre
from radar.regles import contrats as regle
from radar.regles.facturation import GRILLE_2026
from radar.regles.score import score

AGENCES = {"paris": "Brévane Froid & Cuisine — Gennevilliers branch", "lyon": "Brévane Froid & Cuisine — Vénissieux branch"}
DEBUT_RECONDUCTION_EXPRESSE = date(2023, 1, 1)  # conditions_contrats_2026.md : contrats signés depuis cette date
TYPES = {"depannage": "breakdown repair", "revisite": "return visit", "controle_etancheite": "leak check", "installation": "installation", "visite_devis": "pre-quote visit"}

# Fin prévue d'un contrat expresse actif : la veille de son prochain anniversaire de signature.
_FIN_PREVUE = """
    SELECT c.*, (CASE WHEN a0 > $ref THEN a0 ELSE a0 + INTERVAL 1 YEAR END)::DATE - 1 AS fin_prevue
    FROM (SELECT *, date_debut + to_years(date_diff('year', date_debut, $ref::DATE)) AS a0
          FROM contrats WHERE reconduction = 'expresse' AND statut = 'actif') c"""


def _lignes(cur, sql: str, params: dict | list | None = None) -> list[dict]:
    res = cur.execute(sql, params or [])
    cols = [d[0] for d in res.description]
    return [dict(zip(cols, ligne)) for ligne in res.fetchall()]


def _pl(n: int, singulier: str, pluriel: str) -> str:
    return singulier if n == 1 else pluriel


def taux_renouvellement(cur, date_reference: date) -> tuple[float, int, int]:
    """Taux MESURÉ sur l'historique des contrats expresse : chaque anniversaire passé est un renouvellement signé,
    chaque contrat échu non renouvelé est un renouvellement manqué. Rend (taux, renouvelés, manqués)."""
    ((renouveles, manques),) = cur.execute(
        """SELECT sum(CASE WHEN statut = 'actif' THEN date_sub('year', date_debut, $ref::DATE)
                           ELSE greatest(date_sub('year', date_debut, date_fin + 1), 0) END),
                  sum(CASE WHEN statut = 'actif' THEN 0 ELSE 1 END)
           FROM contrats WHERE reconduction = 'expresse'""",
        {"ref": date_reference},
    ).fetchall()
    renouveles, manques = int(renouveles or 0), int(manques or 0)
    total = renouveles + manques
    return (renouveles / total if total else 0.0), renouveles, manques


def _preuve_contrat(c: dict, libelle: str) -> Preuve:
    return Preuve(
        fichier=c["src_fichier"],
        ligne=c["src_ligne"],
        table="contrats",
        cle=c["contrat_id"],
        libelle=libelle,
        extrait={
            "Contract": c["contrat_id"],
            "Plan": c["formule"],
            "Signed on": date_fr(c["date_debut"]),
            "Renewal": c["reconduction"],
            "Units": c["nb_equipements"],
            "Annual price excl. VAT": euros(c["prix_annuel_ht"]),
            "End": date_fr(c["fin"]) if c.get("fin") else "—",
        },
    )


def _preuve_intervention(v: dict, libelle: str) -> Preuve:
    return Preuve(
        fichier=v["src_fichier"],
        ligne=v["src_ligne"],
        table="interventions",
        cle=v["intervention_id"],
        libelle=libelle,
        extrait={
            "Work order": v["intervention_id"],
            "Date": date_fr(v["date_intervention"]),
            "Type": TYPES.get(v["type"], v["type"]),
            "Plan on that date": v["formule_a_date"],
            "Invoiced without contract excl. VAT": euros(v["montant_attendu_ht"] or 0),
            "Technician report": v["compte_rendu"] or "—",
        },
    )


def _preuve_sans_contrat(client_id: str) -> Preuve:
    return Preuve(
        fichier="data/contrats/contrats_maintenance.csv",
        ligne=None,
        table="contrats",
        cle=client_id,
        libelle="No active contract for this customer today",
        extrait={"Customer": client_id},
        negative=True,
        requete=f"SELECT count(*) FROM contrats WHERE client_id = '{client_id}' AND statut = 'actif'",
    )


def _renouvellements(cur, date_reference: date) -> list[Action]:
    taux, renouveles, manques = taux_renouvellement(cur, date_reference)
    lignes = _lignes(
        cur,
        f"""SELECT f.*, cl.nom AS nom_client, cl.src_fichier AS c_fichier, cl.src_ligne AS c_ligne, cl.ville
            FROM ({_FIN_PREVUE}) f LEFT JOIN clients cl ON cl.client_id = f.client_id
            WHERE f.fin_prevue >= $ref::DATE AND f.fin_prevue <= $ref::DATE + {regle.HORIZON_RENOUVELLEMENT_JOURS}
            ORDER BY f.fin_prevue, f.contrat_id""",
        {"ref": date_reference},
    )
    actions = []
    for c in lignes:
        fin = c["fin_prevue"]
        nom = c["nom_client"] or c["client_id"]
        c["fin"] = fin
        prix = c["prix_annuel_ht"]
        nb = c["nb_equipements"]
        jours = (fin - date_reference).days
        grille = GRILLE_2026[c["site"]]
        descriptif = regle.DESCRIPTIF_FORMULES[c["formule"]]
        faits = {
            "agence": AGENCES[c["site"]],
            "client_nom": nom,
            "numero_contrat": c["contrat_id"],
            "formule": c["formule"],
            "nb_equipements": nb,
            "montant_annuel_ht": prix,
            "date_signature": str(c["date_debut"]),
            "date_fin_contrat": str(fin),
            "date_reconduction_expresse": str(DEBUT_RECONDUCTION_EXPRESSE),
            "tarif_deplacement_hors_contrat": grille["deplacement"],
            "tarif_heure_hors_contrat": grille["main_oeuvre_h"],
            "taux_renouvellement_pct": round(taux * 100, 1),
            "objet_proposition": f"Renewal of your {c['formule']} contract — ends on {date_fr(fin)}",
            "paragraphe_situation": (
                f"Your {c['formule']} maintenance contract no. {c['contrat_id']}, signed on {date_fr(c['date_debut'])}, "
                f"covers {nombre(nb)} {_pl(nb, 'unit', 'units')} and expires on {date_fr(fin)}. "
                f"Since {date_fr(DEBUT_RECONDUCTION_EXPRESSE)}, our contracts no longer renew automatically: "
                "without a signed proposal from you, it will end on that day."
            ),
            "paragraphe_offre": (
                f"We propose renewing it unchanged for one year: {c['formule']} plan, "
                f"{nombre(nb)} {_pl(nb, 'unit', 'units')}, {euros(prix)} excl. VAT per year, invoiced in advance. "
                f"It includes {descriptif}."
            ),
            "paragraphe_chiffres": (
                f"Without a contract, each breakdown call-out is invoiced at {euros(grille['deplacement'])} excl. VAT and each hour of "
                f"labour at {euros(grille['main_oeuvre_h'])} excl. VAT, plus parts. The contract shields you from these costs "
                "and guarantees you a response time."
            ),
            "paragraphe_conclusion": (
                f"To continue without interruption, return the signed proposal to us before {date_fr(fin)}. "
                "After that date, cover and preventive visits stop."
            ),
        }
        preuves = [_preuve_contrat(c, "The contract: express renewal, active, ending within six months")]
        if c["c_fichier"]:
            preuves.append(Preuve(fichier=c["c_fichier"], ligne=c["c_ligne"], table="clients", cle=c["client_id"], libelle="Customer", extrait={"Customer": nom, "City": c["ville"] or "—"}))
        actions.append(
            Action(
                id=f"m5:ren-{c['contrat_id']}",
                module="m5",
                type_action="renouvellement",
                titre=f"Renew {nom}'s {c['formule']} contract",
                resume=(
                    f"Express-renewal contract: it ends on {date_fr(fin)} without a signed proposal. "
                    f"Renewal chance: {nombre(taux * 100, 1)}%, measured over {nombre(renouveles + manques)} past expiries."
                ),
                site=c["site"],
                client_id=c["client_id"],
                client_nom=nom,
                montant=prix,
                unite_montant="HT",
                nature_montant="recurrent_annuel",
                probabilite=round(taux, 4),
                echeance=fin,
                echeance_libelle=f"Contract ends on {date_fr(fin)}, in {nombre(jours)} days",
                score=score(prix, taux, fin, date_reference, regle.HORIZON_RENOUVELLEMENT_JOURS),
                regle_id=f"contrats.renouvellement.{c['formule'].lower()}",
                calcul=[LigneCalcul(libelle=f"{c['formule']} contract, {nombre(nb)} {_pl(nb, 'unit', 'units')}, one year", montant=prix, source=f"contract {c['contrat_id']}")],
                preuves=preuves,
                faits=faits,
            )
        )
    return actions


def _reconquetes(cur, date_reference: date) -> list[Action]:
    contrats = _lignes(
        cur,
        """SELECT c.*, c.date_fin AS fin, cl.nom AS nom_client, cl.src_fichier AS c_fichier, cl.src_ligne AS c_ligne, cl.ville
           FROM contrats c LEFT JOIN clients cl ON cl.client_id = c.client_id
           WHERE c.reconduction = 'expresse' AND c.statut = 'échu non renouvelé'""",
    )
    par_client = {c["client_id"]: c for c in contrats}
    visites = _lignes(
        cur,
        """SELECT i.*, f.deplacement, f.main_oeuvre, f.pieces, f.montant_attendu_ht
           FROM interventions i JOIN contrats c ON c.client_id = i.client_id AND c.reconduction = 'expresse' AND c.statut = 'échu non renouvelé'
           LEFT JOIN facturation f USING (intervention_id)
           WHERE i.statut = 'terminee' AND i.date_intervention > c.date_fin AND i.date_intervention <= $ref::DATE
           ORDER BY i.client_id, i.date_intervention DESC""",
        {"ref": date_reference},
    )
    groupes: dict[str, list[dict]] = {}
    for v in visites:
        groupes.setdefault(v["client_id"], []).append(v)
    actions = []
    for client_id, vs in groupes.items():
        hors = [v for v in vs if v["formule_a_date"] == "HORS CONTRAT"]
        if not hors:
            continue  # encore servi, mais sous un autre contrat : rien à reconquérir
        c = par_client[client_id]
        nom = c["nom_client"] or client_id
        prix, nb = c["prix_annuel_ht"], c["nb_equipements"]
        depl, mo, pieces = (sum(v[k] or 0 for v in hors) for k in ("deplacement", "main_oeuvre", "pieces"))
        paye = round(sum(v["montant_attendu_ht"] or 0 for v in hors), 2)
        pris = regle.couvert(c["formule"], depl, mo, pieces)
        fin, dernier = c["fin"], vs[0]["date_intervention"]
        n = len(vs)
        chiffres = f"Without a contract, these jobs were invoiced to you at {euros(paye)} excl. VAT."
        if pris > prix:
            chiffres += f" With the {c['formule']} plan, {euros(pris)} excl. VAT of these costs would have been covered, versus {euros(prix)} excl. VAT per year for the contract."
        else:
            chiffres += f" The {c['formule']} contract gives you back a guaranteed response time and your preventive visits, for {euros(prix)} excl. VAT per year."
        faits = {
            "agence": AGENCES[c["site"]],
            "client_nom": nom,
            "numero_contrat": c["contrat_id"],
            "formule": c["formule"],
            "nb_equipements": nb,
            "montant_annuel_ht": prix,
            "date_fin_contrat": str(fin),
            "date_derniere_intervention": str(dernier),
            "nb_interventions_depuis_fin": n,
            "montant_hors_contrat_ht": paye,
            "montant_couvert_ht": pris,
            "taux_reconquete_pct": regle.PROBABILITE_RECONQUETE * 100,
            "objet_proposition": f"Resuming your {c['formule']} contract",
            "paragraphe_situation": (
                f"Your {c['formule']} maintenance contract no. {c['contrat_id']} ended on {date_fr(fin)} without being renewed. "
                f"Since then, we have been out to you {nombre(n)} {_pl(n, 'time', 'times')}, without a contract, "
                f"most recently on {date_fr(dernier)}."
            ),
            "paragraphe_offre": (
                f"We propose resuming it on the same terms: {c['formule']} plan, {nombre(nb)} {_pl(nb, 'unit', 'units')}, "
                f"{euros(prix)} excl. VAT per year. It includes {regle.DESCRIPTIF_FORMULES[c['formule']]}."
            ),
            "paragraphe_chiffres": chiffres,
            "paragraphe_conclusion": "A signed reply is all it takes: the contract resumes as soon as we receive it, and your preventive visits are scheduled again.",
        }
        preuves = [_preuve_contrat(c, "The expired contract, not renewed")]
        preuves += [_preuve_intervention(v, "Job carried out after the contract ended") for v in vs[:3]]
        preuves.append(_preuve_sans_contrat(client_id))
        actions.append(
            Action(
                id=f"m5:rec-{c['contrat_id']}",
                module="m5",
                type_action="reconquete",
                titre=f"Win back {nom}: contract expired on {date_fr(fin)}",
                resume=(
                    f"{c['formule']} contract not renewed, and {nombre(n)} {_pl(n, 'job', 'jobs')} since it ended, "
                    f"including {euros(paye)} excl. VAT invoiced without a contract. Win-back chance: {nombre(regle.PROBABILITE_RECONQUETE * 100)}%, "
                    "a working assumption, not measured."
                ),
                site=c["site"],
                client_id=client_id,
                client_nom=nom,
                montant=prix,
                unite_montant="HT",
                nature_montant="recurrent_annuel",
                probabilite=regle.PROBABILITE_RECONQUETE,
                echeance=None,
                score=score(prix, regle.PROBABILITE_RECONQUETE, None, date_reference),
                regle_id="contrats.reconquete",
                calcul=[LigneCalcul(libelle=f"Former {c['formule']} contract, {nombre(nb)} {_pl(nb, 'unit', 'units')}, one year", montant=prix, source=f"contract {c['contrat_id']}")],
                preuves=preuves,
                faits=faits,
            )
        )
    return actions


def _depannages_hors_contrat(cur, date_reference: date) -> dict[str, list[dict]]:
    """Dépannages terminés hors contrat sur les douze derniers mois, par client."""
    lignes = _lignes(
        cur,
        f"""SELECT i.*, f.deplacement, f.main_oeuvre, f.pieces, f.montant_attendu_ht
            FROM interventions i LEFT JOIN facturation f USING (intervention_id)
            WHERE i.type = 'depannage' AND i.formule_a_date = 'HORS CONTRAT' AND i.statut = 'terminee'
              AND i.date_demande > $ref::DATE - INTERVAL {regle.FENETRE_MOIS} MONTH AND i.date_demande <= $ref::DATE + 1
            ORDER BY i.client_id, i.date_intervention DESC""",
        {"ref": date_reference},
    )
    groupes: dict[str, list[dict]] = {}
    for v in lignes:
        groupes.setdefault(v["client_id"], []).append(v)
    return {k: v for k, v in groupes.items() if len(v) >= regle.SEUIL_DEPANNAGES}


def _abonnements(cur, date_reference: date, deja_traites: set[str]) -> list[Action]:
    candidats = _depannages_hors_contrat(cur, date_reference)
    sous_contrat = {r[0] for r in cur.execute("SELECT DISTINCT client_id FROM contrats WHERE statut = 'actif'").fetchall()}
    machines = dict(cur.execute("SELECT client_id, count(*) FROM machines GROUP BY 1").fetchall())
    clients = {
        r["client_id"]: r
        for r in _lignes(cur, "SELECT client_id, site, nom FROM clients")
    }
    actions = []
    for client_id, vs in candidats.items():
        if client_id in sous_contrat or client_id in deja_traites or client_id not in clients:
            continue
        depl, mo, pieces = (round(sum(v[k] or 0 for v in vs), 2) for k in ("deplacement", "main_oeuvre", "pieces"))
        paye = round(sum(v["montant_attendu_ht"] or 0 for v in vs), 2)
        nb = max(int(machines.get(client_id, 0)), 1)
        offre = regle.formule_proposee(depl, mo, pieces, nb)
        if offre is None:
            continue  # aucune formule ne lui ferait économiser : pas de proposition
        cl = clients[client_id]
        nom, n = cl["nom"] or client_id, len(vs)
        faits = {
            "agence": AGENCES[cl["site"]],
            "client_nom": nom,
            "formule": offre.formule,
            "nb_equipements": nb,
            "nb_depannages": n,
            "nb_mois": regle.FENETRE_MOIS,
            "prix_base_formule": offre.prix_base,
            "prix_par_equipement": offre.prix_equipement,
            "montant_annuel_ht": offre.prix_annuel,
            "montant_depannages_ht": paye,
            "montant_deplacements_ht": depl,
            "montant_main_oeuvre_ht": mo,
            "montant_pieces_ht": pieces,
            "montant_couvert_ht": offre.couvert,
            "economie_estimee_ht": offre.economie,
            "taux_abonnement_pct": regle.PROBABILITE_ABONNEMENT * 100,
            "objet_proposition": f"{offre.formule} contract proposal for your equipment",
            "paragraphe_situation": (
                f"Over the last {nombre(regle.FENETRE_MOIS)} months, we came out {nombre(n)} times to repair breakdowns at your site, without a contract. "
                "Each breakdown costs you a call-out, labour and parts, and you never know in advance what the bill will be."
            ),
            "paragraphe_offre": (
                f"We propose the {offre.formule} plan: a {euros(offre.prix_base)} excl. VAT subscription, plus {euros(offre.prix_equipement)} excl. VAT per unit, "
                f"i.e. {euros(offre.prix_annuel)} excl. VAT per year for {nombre(nb)} {_pl(nb, 'unit', 'units')}. "
                f"It includes {regle.DESCRIPTIF_FORMULES[offre.formule]}."
            ),
            "paragraphe_chiffres": (
                f"These repairs cost you {euros(paye)} excl. VAT: {euros(depl)} in call-outs, {euros(mo)} in labour and {euros(pieces)} in parts. "
                f"With the {offre.formule} plan, {euros(offre.couvert)} excl. VAT of these costs would have been covered, "
                f"i.e. {euros(offre.economie)} excl. VAT saved once the contract is paid."
            ),
            "paragraphe_conclusion": "If this proposal suits you, return it signed: the contract starts on the signing date and your first preventive visit is scheduled right away.",
        }
        preuves = [_preuve_intervention(v, "Breakdown repair carried out without a contract, in the last twelve months") for v in vs[:3]]
        preuves.append(_preuve_sans_contrat(client_id))
        actions.append(
            Action(
                id=f"m5:abo-{client_id}",
                module="m5",
                type_action="abonnement",
                titre=f"Offer a {offre.formule} contract to {nom}",
                resume=(
                    f"{nombre(n)} breakdown repairs without a contract in {nombre(regle.FENETRE_MOIS)} months, {euros(paye)} excl. VAT paid: the {offre.formule} contract "
                    f"would have saved them {euros(offre.economie)} excl. VAT. Signing chance: {nombre(regle.PROBABILITE_ABONNEMENT * 100)}%, "
                    "a working assumption, not measured."
                ),
                site=cl["site"],
                client_id=client_id,
                client_nom=nom,
                montant=offre.prix_annuel,
                unite_montant="HT",
                nature_montant="recurrent_annuel",
                probabilite=regle.PROBABILITE_ABONNEMENT,
                echeance=None,
                score=score(offre.prix_annuel, regle.PROBABILITE_ABONNEMENT, None, date_reference),
                regle_id=f"contrats.abonnement.{offre.formule.lower()}",
                calcul=[
                    LigneCalcul(libelle=f"{offre.formule} subscription", montant=offre.prix_base, source="2026 contract terms"),
                    LigneCalcul(libelle=f"{nombre(nb)} {_pl(nb, 'unit', 'units')} at {euros(offre.prix_equipement)}", quantite=nb, prix_unitaire=offre.prix_equipement, montant=round(offre.prix_equipement * nb, 2), source="2026 contract terms"),
                ],
                preuves=preuves,
                faits=faits,
            )
        )
    return actions


def detecter(con: duckdb.DuckDBPyConnection, date_reference: date) -> list[Action]:
    cur = con.cursor()
    renouvellements = _renouvellements(cur, date_reference)
    reconquetes = _reconquetes(cur, date_reference)
    deja = {a.client_id for a in reconquetes}
    return renouvellements + reconquetes + _abonnements(cur, date_reference, deja)


def indicateurs(con: duckdb.DuckDBPyConnection, date_reference: date) -> list[Indicateur]:
    cur = con.cursor()
    ((n_exp, eur_exp),) = cur.execute(
        "SELECT count(*), coalesce(sum(prix_annuel_ht), 0) FROM contrats WHERE reconduction = 'expresse' AND statut = 'échu non renouvelé'"
    ).fetchall()
    ((n_proche, eur_proche),) = cur.execute(
        f"""SELECT count(*), coalesce(sum(prix_annuel_ht), 0) FROM ({_FIN_PREVUE})
            WHERE fin_prevue >= $ref::DATE AND fin_prevue <= $ref::DATE + {regle.HORIZON_RENOUVELLEMENT_JOURS}""",
        {"ref": date_reference},
    ).fetchall()
    ((n_servis,),) = cur.execute(
        """SELECT count(DISTINCT c.client_id) FROM contrats c JOIN interventions i ON i.client_id = c.client_id
           WHERE c.reconduction = 'expresse' AND c.statut = 'échu non renouvelé' AND i.statut = 'terminee'
             AND i.formule_a_date = 'HORS CONTRAT' AND i.date_intervention > c.date_fin AND i.date_intervention <= $ref::DATE""",
        {"ref": date_reference},
    ).fetchall()
    n_pannes = sum(1 for _ in _depannages_hors_contrat(cur, date_reference))
    taux, _, _ = taux_renouvellement(cur, date_reference)
    return [
        Indicateur(cle="expresse_expires_nombre", libelle="Express-renewal contracts expired without renewal (24 months)", valeur=n_exp),
        Indicateur(cle="expresse_expires_eur", libelle="Annual revenue lost on these contracts", valeur=round(eur_exp, 2), unite="eur"),
        Indicateur(cle="expirent_6_mois_nombre", libelle="Contracts expiring within six months", valeur=n_proche),
        Indicateur(cle="expirent_6_mois_eur", libelle="Annual revenue of these contracts", valeur=round(eur_proche, 2), unite="eur"),
        Indicateur(cle="taux_renouvellement", libelle="Measured renewal rate (express renewal)", valeur=round(taux * 100, 1), unite="pourcent"),
        Indicateur(cle="expires_encore_servis", libelle="Customers with an expired contract who still call", valeur=n_servis),
        Indicateur(cle="hors_contrat_3_pannes", libelle="Customers without a contract with three or more breakdowns in twelve months", valeur=n_pannes),
    ]
