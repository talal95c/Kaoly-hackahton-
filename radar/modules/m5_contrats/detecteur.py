"""Détecteur M5 : renouveler les contrats à reconduction expresse, reconquérir les échus, abonner les clients hors contrat."""

from __future__ import annotations

from datetime import date

import duckdb

from radar.contrats import Action, Indicateur, LigneCalcul, Preuve
from radar.formats import date_fr, euros, nombre
from radar.regles import contrats as regle
from radar.regles.facturation import GRILLE_2026
from radar.regles.score import score

AGENCES = {"paris": "Brévane Froid & Cuisine — agence de Gennevilliers", "lyon": "Brévane Froid & Cuisine — agence de Vénissieux"}
DEBUT_RECONDUCTION_EXPRESSE = date(2023, 1, 1)  # conditions_contrats_2026.md : contrats signés depuis cette date
TYPES = {"depannage": "dépannage", "revisite": "retour", "controle_etancheite": "contrôle d'étanchéité", "installation": "installation", "visite_devis": "visite avant devis"}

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
            "Contrat": c["contrat_id"],
            "Formule": c["formule"],
            "Signé le": date_fr(c["date_debut"]),
            "Reconduction": c["reconduction"],
            "Équipements": c["nb_equipements"],
            "Prix annuel HT": euros(c["prix_annuel_ht"]),
            "Fin": date_fr(c["fin"]) if c.get("fin") else "—",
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
            "Bon": v["intervention_id"],
            "Date": date_fr(v["date_intervention"]),
            "Type": TYPES.get(v["type"], v["type"]),
            "Formule à la date": v["formule_a_date"],
            "Facturé hors contrat HT": euros(v["montant_attendu_ht"] or 0),
            "Compte rendu": v["compte_rendu"] or "—",
        },
    )


def _preuve_sans_contrat(client_id: str) -> Preuve:
    return Preuve(
        fichier="data/contrats/contrats_maintenance.csv",
        ligne=None,
        table="contrats",
        cle=client_id,
        libelle="Aucun contrat actif pour ce client aujourd'hui",
        extrait={"Client": client_id},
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
            "objet_proposition": f"Renouvellement de votre contrat {c['formule']} — échéance le {date_fr(fin)}",
            "paragraphe_situation": (
                f"Votre contrat de maintenance {c['formule']} n° {c['contrat_id']}, signé le {date_fr(c['date_debut'])}, "
                f"couvre {nombre(nb)} {_pl(nb, 'équipement', 'équipements')} et arrive à échéance le {date_fr(fin)}. "
                f"Depuis le {date_fr(DEBUT_RECONDUCTION_EXPRESSE)}, nos contrats ne se reconduisent plus d'eux-mêmes : "
                "sans proposition signée de votre part, il s'arrêtera ce jour-là."
            ),
            "paragraphe_offre": (
                f"Nous vous proposons de le renouveler à l'identique pour un an : formule {c['formule']}, "
                f"{nombre(nb)} {_pl(nb, 'équipement', 'équipements')}, {euros(prix)} HT par an, facturés d'avance. "
                f"Elle comprend {descriptif}."
            ),
            "paragraphe_chiffres": (
                f"Sans contrat, chaque déplacement de dépannage vous est facturé {euros(grille['deplacement'])} HT et chaque heure de "
                f"main-d'œuvre {euros(grille['main_oeuvre_h'])} HT, pièces en plus. Le contrat vous met à l'abri de ces frais "
                "et vous assure un délai d'intervention."
            ),
            "paragraphe_conclusion": (
                f"Pour continuer sans interruption, retournez-nous la proposition signée avant le {date_fr(fin)}. "
                "Passé cette date, la couverture et les visites préventives s'arrêtent."
            ),
        }
        preuves = [_preuve_contrat(c, "Le contrat : à reconduction expresse, actif, qui prend fin dans les six mois")]
        if c["c_fichier"]:
            preuves.append(Preuve(fichier=c["c_fichier"], ligne=c["c_ligne"], table="clients", cle=c["client_id"], libelle="Le client", extrait={"Client": nom, "Ville": c["ville"] or "—"}))
        actions.append(
            Action(
                id=f"m5:ren-{c['contrat_id']}",
                module="m5",
                type_action="renouvellement",
                titre=f"Renouveler le contrat {c['formule']} de {nom}",
                resume=(
                    f"Contrat à reconduction expresse, il s'arrête le {date_fr(fin)} sans proposition signée. "
                    f"Chance de renouvellement : {nombre(taux * 100, 1)} %, mesurée sur {nombre(renouveles + manques)} échéances passées."
                ),
                site=c["site"],
                client_id=c["client_id"],
                client_nom=nom,
                montant=prix,
                unite_montant="HT",
                nature_montant="recurrent_annuel",
                probabilite=round(taux, 4),
                echeance=fin,
                echeance_libelle=f"Fin du contrat le {date_fr(fin)}, dans {nombre(jours)} jours",
                score=score(prix, taux, fin, date_reference, regle.HORIZON_RENOUVELLEMENT_JOURS),
                regle_id=f"contrats.renouvellement.{c['formule'].lower()}",
                calcul=[LigneCalcul(libelle=f"Contrat {c['formule']}, {nombre(nb)} {_pl(nb, 'équipement', 'équipements')}, un an", montant=prix, source=f"contrat {c['contrat_id']}")],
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
        chiffres = f"Hors contrat, ces interventions vous ont été facturées {euros(paye)} HT."
        if pris > prix:
            chiffres += f" Avec la formule {c['formule']}, {euros(pris)} HT de ces frais auraient été pris en charge, contre {euros(prix)} HT par an pour le contrat."
        else:
            chiffres += f" Le contrat {c['formule']} vous rend votre délai d'intervention garanti et vos visites préventives, pour {euros(prix)} HT par an."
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
            "objet_proposition": f"Reprise de votre contrat {c['formule']}",
            "paragraphe_situation": (
                f"Votre contrat de maintenance {c['formule']} n° {c['contrat_id']} a pris fin le {date_fr(fin)} sans être renouvelé. "
                f"Depuis, nous sommes intervenus {nombre(n)} {_pl(n, 'fois', 'fois')} chez vous, hors contrat, "
                f"la dernière le {date_fr(dernier)}."
            ),
            "paragraphe_offre": (
                f"Nous vous proposons de le reprendre aux mêmes conditions : formule {c['formule']}, {nombre(nb)} {_pl(nb, 'équipement', 'équipements')}, "
                f"{euros(prix)} HT par an. Elle comprend {regle.DESCRIPTIF_FORMULES[c['formule']]}."
            ),
            "paragraphe_chiffres": chiffres,
            "paragraphe_conclusion": "Une réponse signée suffit : le contrat reprend dès que nous la recevons, et vos visites préventives sont de nouveau planifiées.",
        }
        preuves = [_preuve_contrat(c, "Le contrat expiré, échu non renouvelé")]
        preuves += [_preuve_intervention(v, "Intervention réalisée après la fin du contrat") for v in vs[:3]]
        preuves.append(_preuve_sans_contrat(client_id))
        actions.append(
            Action(
                id=f"m5:rec-{c['contrat_id']}",
                module="m5",
                type_action="reconquete",
                titre=f"Reconquérir {nom} : contrat échu le {date_fr(fin)}",
                resume=(
                    f"Contrat {c['formule']} non renouvelé, et {nombre(n)} {_pl(n, 'intervention', 'interventions')} depuis la fin, "
                    f"dont {euros(paye)} HT facturés hors contrat. Chance de reprise : {nombre(regle.PROBABILITE_RECONQUETE * 100)} %, "
                    "une hypothèse de travail, non mesurée."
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
                calcul=[LigneCalcul(libelle=f"Ancien contrat {c['formule']}, {nombre(nb)} {_pl(nb, 'équipement', 'équipements')}, un an", montant=prix, source=f"contrat {c['contrat_id']}")],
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
            "objet_proposition": f"Proposition de contrat {offre.formule} pour vos équipements",
            "paragraphe_situation": (
                f"Au cours des {nombre(regle.FENETRE_MOIS)} derniers mois, nous sommes intervenus {nombre(n)} fois en dépannage chez vous, hors contrat. "
                "Chaque panne vous coûte un déplacement, de la main-d'œuvre et des pièces, et vous ne savez jamais à l'avance ce que sera la facture."
            ),
            "paragraphe_offre": (
                f"Nous vous proposons la formule {offre.formule} : {euros(offre.prix_base)} HT d'abonnement, plus {euros(offre.prix_equipement)} HT par équipement, "
                f"soit {euros(offre.prix_annuel)} HT par an pour {nombre(nb)} {_pl(nb, 'équipement', 'équipements')}. "
                f"Elle comprend {regle.DESCRIPTIF_FORMULES[offre.formule]}."
            ),
            "paragraphe_chiffres": (
                f"Ces dépannages vous ont coûté {euros(paye)} HT : {euros(depl)} de déplacements, {euros(mo)} de main-d'œuvre et {euros(pieces)} de pièces. "
                f"Avec la formule {offre.formule}, {euros(offre.couvert)} HT de ces frais auraient été pris en charge, "
                f"soit {euros(offre.economie)} HT d'économie une fois le contrat payé."
            ),
            "paragraphe_conclusion": "Si cette proposition vous convient, retournez-la signée : le contrat démarre à la date de signature et votre première visite préventive est planifiée aussitôt.",
        }
        preuves = [_preuve_intervention(v, "Dépannage réalisé hors contrat, dans les douze derniers mois") for v in vs[:3]]
        preuves.append(_preuve_sans_contrat(client_id))
        actions.append(
            Action(
                id=f"m5:abo-{client_id}",
                module="m5",
                type_action="abonnement",
                titre=f"Proposer un contrat {offre.formule} à {nom}",
                resume=(
                    f"{nombre(n)} dépannages hors contrat en {nombre(regle.FENETRE_MOIS)} mois, {euros(paye)} HT payés : le contrat {offre.formule} "
                    f"lui aurait fait économiser {euros(offre.economie)} HT. Chance de signature : {nombre(regle.PROBABILITE_ABONNEMENT * 100)} %, "
                    "une hypothèse de travail, non mesurée."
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
                    LigneCalcul(libelle=f"Abonnement {offre.formule}", montant=offre.prix_base, source="conditions des contrats 2026"),
                    LigneCalcul(libelle=f"{nombre(nb)} {_pl(nb, 'équipement', 'équipements')} à {euros(offre.prix_equipement)}", quantite=nb, prix_unitaire=offre.prix_equipement, montant=round(offre.prix_equipement * nb, 2), source="conditions des contrats 2026"),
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
        Indicateur(cle="expresse_expires_nombre", libelle="Contrats à reconduction expresse expirés sans renouvellement (24 mois)", valeur=n_exp),
        Indicateur(cle="expresse_expires_eur", libelle="Chiffre annuel perdu sur ces contrats", valeur=round(eur_exp, 2), unite="eur"),
        Indicateur(cle="expirent_6_mois_nombre", libelle="Contrats qui expirent dans les six mois", valeur=n_proche),
        Indicateur(cle="expirent_6_mois_eur", libelle="Chiffre annuel de ces contrats", valeur=round(eur_proche, 2), unite="eur"),
        Indicateur(cle="taux_renouvellement", libelle="Taux de renouvellement mesuré (reconduction expresse)", valeur=round(taux * 100, 1), unite="pourcent"),
        Indicateur(cle="expires_encore_servis", libelle="Clients au contrat expiré qui appellent encore", valeur=n_servis),
        Indicateur(cle="hors_contrat_3_pannes", libelle="Clients hors contrat avec trois pannes ou plus en douze mois", valeur=n_pannes),
    ]
