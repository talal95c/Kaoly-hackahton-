"""Le fil du jour du technicien : une projection de plus du socle et du journal, filtrée par technicien et par jour.

Tout est relu dans le socle (DuckDB, lecture seule) et dans le journal (gestes, fiches machine complétées).
Les dates viennent des données (semaine du 1er au 5 décembre 2026), jamais de l'horloge.
"""

from __future__ import annotations

import calendar
import math
from collections import Counter, defaultdict
from datetime import date, datetime

from radar import config
from radar.api import schemas as s
from radar.contrats import Action
from radar.formats import date_fr as _date_en
from radar.formats import euros
from radar.journal import Journal
from radar.regles import fluides
from radar.terrain import regles

LIBELLES_GESTES = {
    "compte_rendu": "Report sent",
    "piece_posee": "Parts fitted",
    "devis_demande": "Replacement quote requested",
    "controle_fait": "Leak check done",
    "photo_plaque": "Nameplate photographed",
    "plaque_confirmee": "Nameplate confirmed, machine record updated",
}


_STATUTS_CONTRAT = {"actif": "active", "expire": "expired", "echu": "expired", "resilie": "cancelled", "suspendu": "suspended", "termine": "ended", "en_attente": "pending"}


def lignes(cur, sql: str, params: list | None = None) -> list[dict]:
    res = cur.execute(sql, params or [])
    cols = [d[0] for d in res.description]
    return [dict(zip(cols, ligne)) for ligne in res.fetchall()]


def ajouter_mois(d: date, mois: int) -> date:
    m = d.month - 1 + mois
    an, m = d.year + m // 12, m % 12 + 1
    return date(an, m, min(d.day, calendar.monthrange(an, m)[1]))


def date_fr(d: date) -> str:
    return _date_en(d)


def _norm_simple(texte: str) -> str:
    import unicodedata

    return unicodedata.normalize("NFKD", texte or "").encode("ascii", "ignore").decode().lower().strip()


def _jour(v) -> date | None:
    if v is None:
        return None
    return v.date() if isinstance(v, datetime) else v


# ---------------------------------------------------------------- journal
def actions_terrain(journal: Journal) -> dict[str, Action]:
    """Dernière version de chaque action née d'un geste (un geste rejoué remplace l'action)."""
    res: dict[str, Action] = {}
    for a in journal.actions_terrain():
        res[a.id] = a
    return res


def gestes_par_carte(journal: Journal) -> dict[str, list[s.GesteFait]]:
    res: dict[str, list[s.GesteFait]] = defaultdict(list)
    for ev in journal.evenements(type="geste_terrain"):
        d = ev.donnees
        if d.get("planif_id"):
            res[d["planif_id"]].append(
                s.GesteFait(
                    type=d.get("type", "?"),
                    libelle=d.get("libelle") or LIBELLES_GESTES.get(d.get("type"), d.get("type", "")),
                    horodatage=ev.horodatage,
                    note=d.get("note") if d.get("type") in ("compte_rendu", "piece_posee") else None,
                    action_id=d.get("action_id"),
                )
            )
    return res


def fiches_completees(journal: Journal) -> dict[str, dict]:
    """Valeurs de fiche machine confirmées sur le terrain (événements machine_completee), la dernière gagne."""
    res: dict[str, dict] = {}
    for ev in journal.evenements(type="machine_completee"):
        eq = ev.donnees.get("equipement_id")
        if eq:
            res.setdefault(eq, {}).update({k: v for k, v in (ev.donnees.get("valeurs") or {}).items() if v is not None})
    return res


# ---------------------------------------------------------------- socle
def techniciens(cur) -> list[s.Technicien]:
    # Inclure les collègues sans mission et les interventions hors planning RH.
    rows = lignes(
        cur,
        """WITH jours AS (SELECT DISTINCT date_prevue AS jour FROM planifiees),
           equipe AS (
               SELECT matricule FROM planning JOIN jours ON planning.date = jours.jour
               UNION SELECT technicien FROM planifiees
           )
           SELECT s.matricule, s.prenom, s.nom, s.site, s.poste, j.jour,
                  coalesce(pl.astreinte = 'oui', false) AS astreinte,
                  count(*) FILTER (p.statut = 'planifiee') AS planifiees,
                  count(*) FILTER (p.statut = 'en_cours') AS en_cours,
                  count(*) FILTER (p.statut = 'en_attente_piece') AS en_attente
           FROM equipe JOIN salaries s USING (matricule) CROSS JOIN jours j
           LEFT JOIN planning pl ON pl.matricule = s.matricule AND pl.date = j.jour
           LEFT JOIN planifiees p ON p.technicien = s.matricule AND p.date_prevue = j.jour
           WHERE lower(s.poste) LIKE '%technicien%'
           GROUP BY ALL ORDER BY s.prenom, s.nom, s.matricule, j.jour""",
    )
    equipe: dict[str, s.Technicien] = {}
    for r in rows:
        ident = r["matricule"]
        if ident not in equipe:
            equipe[ident] = s.Technicien(
                id=ident, prenom=r["prenom"], nom=r["nom"], site=regles.site_agence(r["site"]),
                metier=r["poste"], interventions_semaine=0, planning=[],
            )
        jour = s.JourTerrain(date=r["jour"], astreinte=r["astreinte"], planifiees=r["planifiees"],
                             en_cours=r["en_cours"], en_attente=r["en_attente"])
        equipe[ident].planning.append(jour)
        equipe[ident].interventions_semaine += jour.planifiees + jour.en_cours + jour.en_attente
    return list(equipe.values())


def technicien(cur, technicien_id: str) -> s.Technicien | None:
    return next((t for t in techniciens(cur) if t.id == technicien_id), None)


def jours_du_technicien(cur, technicien_id: str) -> list[date]:
    return [_jour(d) for (d,) in cur.execute("SELECT DISTINCT date_prevue FROM planifiees WHERE technicien = ? ORDER BY 1", [technicien_id]).fetchall()]


_SQL_CARTES = """
SELECT p.planif_id, p.date_prevue, p.creneau_prevu, p.agence, p.client_ref, p.client_nom AS p_client_nom,
       p.equipement_id, p.type, p.priorite, p.technicien, p.statut, p.piece_attendue, p.intervention_origine,
       p.notes_dispatch, p.src_fichier, p.src_ligne,
       c.nom AS client_nom, c.adresse, c.code_postal, c.ville,
       m.type_equipement, m.marque, m.modele, m.numero_serie, m.fluide, m.charge_kg, m.teq_co2,
       m.frequence_controle_mois, m.dernier_controle, m.prochain_controle, m.controle_en_retard,
       m.date_mise_en_service, m.age_ans, m.src_fichier AS m_fichier, m.src_ligne AS m_ligne
FROM planifiees p
LEFT JOIN clients c ON c.client_id = p.client_ref
LEFT JOIN machines m ON m.equipement_id = p.equipement_id
"""


def planifiee(cur, planif_id: str) -> dict | None:
    r = lignes(cur, _SQL_CARTES + " WHERE p.planif_id = ?", [planif_id])
    return r[0] if r else None


def contrat_actif(cur, client_id: str, jour: date) -> dict | None:
    r = lignes(
        cur,
        """SELECT * FROM contrats WHERE client_id = ? AND statut = 'actif' AND date_debut <= ?
           AND (date_fin IS NULL OR date_fin >= ?) ORDER BY date_debut DESC LIMIT 1""",
        [client_id, jour, jour],
    )
    return r[0] if r else None


class Contexte:
    """Tout ce qu'il faut pour fabriquer les cartes d'un ensemble de visites, en quelques requêtes."""

    def __init__(self, cur, journal: Journal, visites: list[dict]):
        self.cur, self.journal = cur, journal
        clients = sorted({v["client_ref"] for v in visites})
        machines = sorted({v["equipement_id"] for v in visites if v["equipement_id"]})
        origines = sorted({v["intervention_origine"] for v in visites if v["intervention_origine"]})
        self.ref = config.date_reference()
        debut_pannes = ajouter_mois(self.ref, -regles.FENETRE_PANNES_MOIS)
        self.pannes: dict[str, list[dict]] = defaultdict(list)
        for r in lignes(
            cur,
            """SELECT equipement_id, date_intervention, type, code_panne, symptome FROM interventions
               WHERE equipement_id IN (SELECT unnest(?::VARCHAR[])) AND type IN ('depannage', 'revisite')
               AND date_intervention >= ? ORDER BY date_intervention DESC""",
            [machines, debut_pannes],
        ):
            self.pannes[r["equipement_id"]].append(r)
        self.contrats: dict[str, list[dict]] = defaultdict(list)
        for r in lignes(cur, "SELECT * FROM contrats WHERE client_id IN (SELECT unnest(?::VARCHAR[])) ORDER BY date_debut DESC", [clients]):
            self.contrats[r["client_id"]].append(r)
        self.retards: dict[str, list[dict]] = defaultdict(list)
        for r in lignes(
            cur,
            """SELECT client_id, equipement_id, type_equipement, prochain_controle, controle_en_retard, frequence_controle_mois
               FROM machines WHERE client_id IN (SELECT unnest(?::VARCHAR[])) AND (controle_en_retard OR prochain_controle IS NOT NULL)""",
            [clients],
        ):
            self.retards[r["client_id"]].append(r)
        self.impayes: dict[str, tuple[int, float]] = {
            c: (n, t)
            for c, n, t in cur.execute(
                """SELECT client_id, count(*), sum(montant_ttc) FROM factures
                   WHERE client_id IN (SELECT unnest(?::VARCHAR[])) AND date_reglement IS NULL AND date_echeance < ?
                   AND montant_ttc > 0 GROUP BY 1""",
                [clients, self.ref],
            ).fetchall()
        }
        self.codes_origine = {
            i: (cp, sy)
            for i, cp, sy in cur.execute(
                "SELECT intervention_id, code_panne, symptome FROM interventions WHERE intervention_id IN (SELECT unnest(?::VARCHAR[]))", [origines]
            ).fetchall()
        }
        self.catalogue = {r: lib for r, lib in cur.execute("SELECT ref, libelle FROM catalogue").fetchall()}
        self.stock: dict[str, dict[str, int]] = defaultdict(dict)
        techs = sorted({v["technicien"] for v in visites if v["technicien"]})
        for t, ref, q in cur.execute("SELECT technicien, ref, quantite FROM stock_vehicules WHERE technicien IN (SELECT unnest(?::VARCHAR[]))", [techs]).fetchall():
            self.stock[t][ref] = q
        self.actions_socle = {
            i for (i,) in cur.execute(
                "SELECT id FROM actions WHERE machine_id IN (SELECT unnest(?::VARCHAR[])) OR client_id IN (SELECT unnest(?::VARCHAR[]))",
                [machines, clients],
            ).fetchall()
        }
        self.terrain = actions_terrain(journal)
        self.gestes = gestes_par_carte(journal)
        self.fiches = fiches_completees(journal)
        self.historique = historique_pieces(cur)


def _action_existante(ctx: Contexte, *ids: str) -> str | None:
    return next((i for i in ids if i in ctx.actions_socle or i in ctx.terrain), None)


def valeurs_machine(v: dict, fiches: dict[str, dict]) -> dict:
    """La fiche machine, complétée par les valeurs confirmées sur le terrain."""
    m = {k: v.get(k) for k in ("fluide", "charge_kg", "teq_co2", "frequence_controle_mois", "date_mise_en_service", "age_ans", "marque", "modele", "numero_serie")}
    conf = fiches.get(v.get("equipement_id") or "", {})
    if conf:
        m.update({k: conf[k] for k in ("fluide", "charge_kg", "marque", "modele", "numero_serie") if conf.get(k) is not None})
        if conf.get("annee") and not m.get("date_mise_en_service"):
            m["date_mise_en_service"] = date(int(conf["annee"]), 1, 1)
        m["teq_co2"] = fluides.teq_co2(m["charge_kg"], m["fluide"])
        m["frequence_controle_mois"] = fluides.frequence_controle_mois(m["teq_co2"])
        m["confirmee"] = True
    return m


def age_ans(m: dict, jour: date) -> int | None:
    if m.get("age_ans") is not None and not m.get("confirmee"):
        return math.floor(m["age_ans"] + 0.5)
    mes = _jour(m.get("date_mise_en_service"))
    return None if mes is None else max(0, math.floor((jour - mes).days / 365.25 + 0.5))


def fin_garantie(marque: str | None, mise_en_service) -> date | None:
    mois = regles.GARANTIE_MOIS_PAR_MARQUE.get(marque or "")
    mes = _jour(mise_en_service)
    return None if mois is None or mes is None else ajouter_mois(mes, mois)


def signaux(v: dict, ctx: Contexte) -> list[s.Signal]:
    jour = _jour(v["date_prevue"])
    eq = v["equipement_id"]
    m = valeurs_machine(v, ctx.fiches)
    pannes = ctx.pannes.get(eq, [])
    res: list[s.Signal] = []

    # Machine au R404A : proposer le remplacement.
    if m.get("fluide") == regles.FLUIDE_A_REMPLACER:
        age = age_ans(m, jour)
        morceaux = [f"{age}-year-old machine" if age is not None else "Age unknown", f"{len(pannes)} breakdown{'s' if len(pannes) != 1 else ''} in {regles.FENETRE_PANNES_MOIS} months"]
        res.append(
            s.Signal(
                type="r404a",
                ton="opportunite",
                titre="R404A refrigerant: offer a replacement",
                detail=", ".join(morceaux) + f". Servicing banned after {date_fr(regles.FIN_ENTRETIEN_R404A)}.",
                action_id=_action_existante(ctx, f"m2:terrain:{v['planif_id']}", f"m2:{eq}"),
            )
        )

    # Garantie constructeur encore valable.
    fin = fin_garantie(m.get("marque"), m.get("date_mise_en_service"))
    if fin and fin >= jour:
        mois = regles.GARANTIE_MOIS_PAR_MARQUE[m["marque"]]
        res.append(
            s.Signal(
                type="garantie",
                ton="alerte",
                titre=f"Under warranty until {date_fr(fin)}: keep the replaced part",
                detail=f"{m['marque']} {mois}-month warranty from commissioning. Claim with the manufacturer within {regles.DELAI_DEMANDE_GARANTIE_JOURS} days.",
                action_id=_action_existante(ctx, f"m5:{eq}"),
            )
        )

    # Contrôle d'étanchéité dû ou en retard (chez ce client).
    dus = [r for r in ctx.retards.get(v["client_ref"], []) if r["controle_en_retard"] or (r["prochain_controle"] and _jour(r["prochain_controle"]) <= jour)]
    if dus:
        ici = next((r for r in dus if r["equipement_id"] == eq), None)
        freq = m.get("frequence_controle_mois")
        if ici:
            titre = "Leak check overdue on this machine"
            detail = (f"Required every {freq} months. " if freq else "") + (
                f"Due on {date_fr(_jour(ici['prochain_controle']))}." if ici["prochain_controle"] else "No check on record."
            )
        else:
            titre = "Leak check due at this customer"
            detail = ""
        autres = [r for r in dus if r["equipement_id"] != eq]
        if autres:
            detail += (" " if detail else "") + f"{len(autres)} other machine{'s' if len(autres) > 1 else ''} to check on site."
        res.append(s.Signal(type="etancheite", ton="alerte", titre=titre, detail=detail.strip(), action_id=_action_existante(ctx, f"m6:{eq}")))

    # Contrat expiré ou absent.
    contrats = ctx.contrats.get(v["client_ref"], [])
    actif = next((c for c in contrats if c["statut"] == "actif" and _jour(c["date_debut"]) <= jour and (c["date_fin"] is None or _jour(c["date_fin"]) >= jour)), None)
    if actif is None:
        if contrats:
            dernier = contrats[0]
            fin_c = _jour(dernier["date_fin"])
            res.append(
                s.Signal(
                    type="contrat",
                    ton="opportunite",
                    titre=f"{dernier['formule']} contract {_STATUTS_CONTRAT.get(_norm_simple(dernier['statut']), dernier['statut'])}" + (f" on {date_fr(fin_c)}" if fin_c else ""),
                    detail=f"The customer still calls us: {len(pannes)} jobs in {regles.FENETRE_PANNES_MOIS} months on this machine. Offer a contract.",
                    action_id=_action_existante(ctx, f"m1:{v['client_ref']}", f"m4:{v['client_ref']}"),
                )
            )
        else:
            res.append(
                s.Signal(
                    type="contrat",
                    ton="info",
                    titre="No maintenance contract",
                    detail="Job billed outside a contract" + (f"; {len(pannes)} jobs in {regles.FENETRE_PANNES_MOIS} months on this machine." if pannes else "."),
                    action_id=_action_existante(ctx, f"m1:{v['client_ref']}", f"m4:{v['client_ref']}"),
                )
            )

    # Impayé.
    if v["client_ref"] in ctx.impayes:
        n, total = ctx.impayes[v["client_ref"]]
        res.append(
            s.Signal(
                type="impaye",
                ton="alerte",
                titre=f"Unpaid: {euros(total)} incl. VAT overdue",
                detail=f"{n} overdue invoice{'s' if n > 1 else ''}. Don't promise any discount.",
                action_id=_action_existante(ctx, f"m7:{v['client_ref']}"),
            )
        )

    # Pièce attendue.
    if v["piece_attendue"]:
        lib = ctx.catalogue.get(v["piece_attendue"], "")
        recue = v["statut"] != "en_attente_piece"
        res.append(
            s.Signal(
                type="piece",
                ton="info" if recue else "alerte",
                titre=f"Expected part: {v['piece_attendue']}",
                detail=(lib + ". " if lib else "") + ("Received, pick it up at the stores." if recue else "Not received yet."),
            )
        )

    # Historique : dernières pannes sur cette machine.
    if pannes:
        derniers = "; ".join(f"{date_fr(_jour(p['date_intervention']))}: {(p['symptome'] or p['code_panne'] or 'breakdown').strip()[:60]}" for p in pannes[:3])
        res.append(s.Signal(type="historique", ton="info", titre=f"{len(pannes)} job{'s' if len(pannes) != 1 else ''} in {regles.FENETRE_PANNES_MOIS} months", detail=derniers))
    return res


# ---------------------------------------------------------------- pièces à emporter
_HISTO: dict = {}


def historique_pieces(cur) -> dict:
    """Fréquence des pièces posées, par (type, marque, code panne), (type, marque) et (type) de machine.
    Calculée une fois par socle construit."""
    cle_socle = cur.execute("SELECT max(construit_le) FROM socle_meta").fetchall()[0][0]
    if _HISTO.get("cle") == cle_socle:
        return _HISTO["groupes"]
    groupes: dict[tuple, list] = {}
    rows = cur.execute(
        """SELECT i.intervention_id, m.type_equipement, m.marque, i.code_panne, list(DISTINCT pp.ref_piece)
           FROM pieces_posees pp
           JOIN interventions i USING (intervention_id)
           JOIN machines m ON m.equipement_id = coalesce(i.equipement_id, i.equipement_id_probable)
           GROUP BY ALL"""
    ).fetchall()
    for _, typ, marque, code, refs in rows:
        for cle in ((typ, marque, code), (typ, marque), (typ,)):
            g = groupes.setdefault(cle, [0, Counter()])
            g[0] += 1
            g[1].update(set(refs))
    _HISTO.update(cle=cle_socle, groupes=groupes)
    return groupes


def pieces_a_emporter(v: dict, ctx: Contexte) -> list[s.PieceAEmporter]:
    code = ctx.codes_origine.get(v["intervention_origine"], (None, None))[0]
    if code is None and ctx.pannes.get(v["equipement_id"]):
        code = ctx.pannes[v["equipement_id"]][0]["code_panne"]
    typ, marque = v["type_equipement"], valeurs_machine(v, ctx.fiches).get("marque")
    stock = ctx.stock.get(v["technicien"])
    for cle in ((typ, marque, code), (typ, marque), (typ,)):
        g = ctx.historique.get(cle)
        if g and g[0] >= regles.MIN_INTERVENTIONS_COMPARABLES:
            total, compte = g
            return [
                s.PieceAEmporter(
                    ref=ref,
                    designation=ctx.catalogue.get(ref, ref),
                    probabilite=round(n / total, 3),
                    en_stock_vehicule=None if stock is None else stock.get(ref, 0) > 0,
                )
                for ref, n in compte.most_common(regles.PIECES_PROPOSEES)
            ]
    return []


# ---------------------------------------------------------------- cartes
def _carte(v: dict, ctx: Contexte) -> s.CarteIntervention:
    m = valeurs_machine(v, ctx.fiches)
    libelle = " ".join(x for x in (v["type_equipement"], m.get("marque")) if x) or None
    return s.CarteIntervention(
        planif_id=v["planif_id"],
        jour=_jour(v["date_prevue"]),
        creneau=v["creneau_prevu"],
        client_id=v["client_ref"],
        client_nom=v["client_nom"] or v["p_client_nom"] or v["client_ref"],
        adresse=v["adresse"],
        ville=" ".join(x for x in (v["code_postal"], v["ville"]) if x) or None,
        machine_id=v["equipement_id"],
        machine_libelle=libelle,
        type=v["type"],
        priorite=v["priorite"],
        statut=v["statut"],
        notes=v["notes_dispatch"],
        piece_attendue=v["piece_attendue"],
        signaux=signaux(v, ctx),
        pieces_a_emporter=pieces_a_emporter(v, ctx),
        gestes=ctx.gestes.get(v["planif_id"], []),
    )


def cartes(cur, journal: Journal, technicien_id: str | None = None, jour: date | None = None) -> list[s.CarteIntervention]:
    cond, params = ["1=1"], []
    if technicien_id:
        cond.append("p.technicien = ?")
        params.append(technicien_id)
    if jour:
        cond.append("p.date_prevue = ?")
        params.append(jour)
    visites = lignes(cur, _SQL_CARTES + " WHERE " + " AND ".join(cond) + " ORDER BY p.date_prevue, p.creneau_prevu, p.planif_id", params)
    if not visites:
        return []
    ctx = Contexte(cur, journal, visites)
    return [_carte(v, ctx) for v in visites]


def carte(cur, journal: Journal, planif_id: str) -> s.CarteIntervention | None:
    v = planifiee(cur, planif_id)
    if v is None:
        return None
    return _carte(v, Contexte(cur, journal, [v]))


def fil(cur, journal: Journal, technicien_id: str, jour: date | None) -> s.FilTerrain | None:
    t = technicien(cur, technicien_id)
    if t is None:
        return None
    jours = jours_du_technicien(cur, technicien_id)
    choisi = jour or (jours[0] if jours else config.date_reference())
    return s.FilTerrain(technicien=t, jour=choisi, jours=jours, cartes=cartes(cur, journal, technicien_id, choisi))


def profil(cur, journal: Journal, technicien_id: str) -> s.ProfilTerrain | None:
    t = technicien(cur, technicien_id)
    if t is None:
        return None
    # Le socle laisse technicien_id vide quand les initiales ne suffisent pas.
    visites = lignes(
        cur,
        """SELECT intervention_id, date_intervention, client_nom, type, statut, resultat, symptome,
                  coalesce(type_equipement, materiel_texte) AS machine, equipement_id, duree_min,
                  nullif(trim(compte_rendu), '') AS compte_rendu, rapport,
                  CASE WHEN technicien_ambigu THEN technicien_resolution END AS attribution
           FROM interventions WHERE technicien_id = ?
           ORDER BY date_intervention DESC NULLS LAST, debut_intervention DESC NULLS LAST, intervention_id DESC""",
        [technicien_id],
    )
    return s.ProfilTerrain(technicien=t, semaine=cartes(cur, journal, technicien_id),
                           historique=[s.VisiteArchivee(**v) for v in visites])
