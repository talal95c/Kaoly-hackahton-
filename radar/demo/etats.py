"""Les deux onglets de la vue présidente : l'état de chaque devis, et le plan de remplacement R404A.

Tout est requêté dans le socle (DuckDB) et lu dans le journal ; aucun chiffre n'est écrit à la main.
"""

from __future__ import annotations

import math
from datetime import date

from radar import config
from radar.formats import date_fr, nombre, objet_en, type_en

# ---------------------------------------------------------------- l'état des devis
#
# Règle d'état (export commercial data/commerce/devis.csv, colonne statut) :
#   a_envoyer (ou sans date d'envoi)   → « demande » : demandé, pas encore envoyé (date : date_demande)
#   en_attente ou sans_reponse,
#     envoyé depuis 15 jours au plus   → « envoye »  : envoyé, réponse attendue (date : date_envoi)
#     envoyé depuis plus de 15 jours   → « relance » : sans réponse, à relancer (date : date_envoi). L'export ne
#                                        trace pas les relances : on n'affirme jamais qu'un devis a été relancé.
#   accepte                            → « signe »   : signé (date : date_reponse)
#   refuse                             → hors du tableau (aucun des cinq états ne le décrit)
# « pret » (rédigé, pas encore envoyé) n'existe pas dans l'export : seul le devis de la démo y passe.
# Les dates de l'export sont dites par rapport à la date de référence, sans jamais « aujourd'hui » : ce mot est
# réservé au devis de la démo, qui vient de partir.
#
# Le devis du dossier de démo (journal, depuis le dernier « Démo ») vient en premier, demo=true :
#   creee → « demande », redigee → « pret », validee ou deposee → « envoye » (« Envoyé aujourd'hui »).
#   Avant le geste du technicien, il n'apparaît pas ; s'il est ignoré par le bureau, il disparaît.
DELAI_RELANCE_JOURS = 15
NB_LIGNES = 40
_SITES = {"Gennevilliers": "paris", "Vénissieux": "lyon"}


def _date_courte(d: date, ref: date) -> str:
    """« 3 December », or « 3 December 2025 » outside the reference year."""
    return date_fr(d) if d.year != ref.year else date_fr(d).rsplit(" ", 1)[0]


def _quand(d: date, ref: date) -> str:
    n = (ref - d).days
    if 2 <= n < 30:
        return f"{n} days ago"
    return f"on {_date_courte(d, ref)}"


def _etat_export(statut: str, demande: date | None, envoi: date | None, reponse: date | None, ref: date) -> tuple[str, str, date | None] | None:
    if statut == "accepte":
        return "signe", (f"Signed on {_date_courte(reponse, ref)}" if reponse else "Signed"), reponse
    if statut == "a_envoyer" or (statut in ("en_attente", "sans_reponse") and envoi is None):
        return "demande", (f"Requested {_quand(demande, ref)}, not sent yet" if demande else "Requested, not sent yet"), demande
    if statut in ("en_attente", "sans_reponse"):
        if (ref - envoi).days <= DELAI_RELANCE_JOURS:
            return "envoye", f"Sent {_quand(envoi, ref)}", envoi
        return "relance", f"Follow up: sent {_quand(envoi, ref)}, no reply", envoi
    return None


def ligne_demo(etat, action_id: str | None) -> dict | None:
    """La ligne du devis de la démo, lue dans le journal (les événements d'avant le dernier « Démo » sont ignorés)."""
    if not action_id:
        return None
    j = etat.journal
    evs = j.evenements(action_id=action_id)
    if not any(e.type == "creee" for e in evs):
        return None
    statut = j.statut(action_id)
    if statut == "ignoree":
        return None
    a = etat.action(action_id)
    envoi = next((e for e in reversed(evs) if e.type in ("deposee", "validee")), None)
    redige = next((e for e in reversed(evs) if e.type == "redigee"), None)
    cree = next(e for e in reversed(evs) if e.type == "creee")
    if envoi is not None and statut in ("validee", "deposee", "encaissee"):
        cle, libelle, quand = "envoye", "Sent today", envoi
    elif redige is not None:
        cle, libelle, quand = "pret", "Ready to send", redige
    else:
        cle, libelle, quand = "demande", "Requested just now", cree
    return {
        "id": action_id,
        "client_nom": a.client_nom if a else "",
        "objet": f"Replacement: {type_en((a.faits.get('materiel') if a else None) or 'équipement')}",
        "montant_ht": a.montant if a else None,
        "etat": cle,
        "libelle_etat": libelle,
        "date_etat": quand.horodatage.isoformat(),
        "site": a.site if a and a.site in ("paris", "lyon") else None,
        "action_id": action_id,
        "demo": True,
    }


def devis_etats(etat, action_demo: str | None) -> dict:
    cur = etat.curseur()
    ref = config.date_reference()
    rows = cur.execute(
        """SELECT d.devis_id, coalesce(c.nom, d.client_ref), d.objet, d.montant_ht, d.statut, d.date_demande, d.date_envoi,
                  d.date_reponse, d.agence
           FROM devis d LEFT JOIN clients c ON c.client_id = d.client_ref
           WHERE d.statut <> 'refuse' AND d.date_demande <= ? AND d.date_demande > ? - INTERVAL 12 MONTH""",
        [ref, ref],
    ).fetchall()
    comptes = dict.fromkeys(("demande", "pret", "envoye", "signe", "relance"), 0)
    lignes = []
    for ident, client, objet, montant, statut, demande, envoi, reponse, agence in rows:
        e = _etat_export(statut, demande, envoi, reponse, ref)
        if e is None:
            continue
        cle, libelle, quand = e
        comptes[cle] += 1
        lignes.append(
            {
                "id": ident,
                "client_nom": client,
                "objet": objet_en(objet),
                "montant_ht": float(montant) if montant is not None else None,
                "etat": cle,
                "libelle_etat": libelle,
                "date_etat": quand.isoformat() if quand else None,
                "site": _SITES.get(agence),
                "action_id": None,
                "demo": False,
            }
        )
    # Les plus récents d'abord : la date du dernier mouvement (réponse, envoi ou demande).
    lignes.sort(key=lambda li: (li["date_etat"] or "", li["id"]), reverse=True)
    lignes = lignes[:NB_LIGNES]
    demo = ligne_demo(etat, action_demo)
    if demo:
        comptes[demo["etat"]] += 1
        lignes.insert(0, demo)
    return {
        "lignes": lignes,
        "comptes": comptes,
        "source": (
            f"data/commerce/devis.csv (quotes requested in the last 12 months, excluding declined; the {NB_LIGNES} latest updates), "
            "and Dara's log for the live quote"
        ),
    }


# ---------------------------------------------------------------- le parc R404A par code postal
def parc_par_cp(cur, fluide: str = "R404A", limite: int = 40) -> list[dict]:
    rows = cur.execute(
        """WITH parc AS (
               SELECT m.equipement_id, c.code_postal, c.ville FROM machines m JOIN clients c USING (client_id)
               WHERE m.fluide = ? AND c.code_postal IS NOT NULL),
           tournees AS (SELECT DISTINCT equipement_id FROM planifiees WHERE equipement_id IS NOT NULL)
           SELECT p.code_postal, mode(p.ville), count(*) AS n, count(t.equipement_id)
           FROM parc p LEFT JOIN tournees t USING (equipement_id)
           GROUP BY 1 ORDER BY n DESC, 1 LIMIT ?""",
        [fluide, limite],
    ).fetchall()
    return [{"code_postal": cp, "ville": v, "machines": int(n), "sur_tournees": int(t)} for cp, v, n, t in rows]


# ---------------------------------------------------------------- le plan de remplacement
def _mois_suivant(d: date) -> date:
    return date(d.year + (d.month == 12), d.month % 12 + 1, 1)


def plan_remplacement(cur, machines: int, fin: date, mois_creux: set[int]) -> dict:
    """Répartit les machines au R404A sur les mois qui restent avant l'échéance, au prorata de la capacité de pose.

    Capacité de pose d'un mois calendaire, mesurée sur l'historique des interventions (heures, moyenne par année) :
      heures libres = heures du mois de pointe − heures du mois (les équipes sont dimensionnées pour la pointe)
                      + heures d'installation déjà faites ce mois-là (la pose de matériel neuf existe déjà),
      poses possibles = heures libres ÷ durée médiane d'une installation.
    capacite_mensuelle = moyenne de ces poses possibles sur les mois du plan. Les mois creux, où l'activité tombe,
    ont le plus d'heures libres : ils reçoivent le plus de remplacements.
    """
    ref = config.date_reference()
    heures = dict(
        cur.execute(
            """SELECT month(date_intervention), sum(duree_min) / 60.0 / count(DISTINCT year(date_intervention))
               FROM interventions WHERE date_intervention < date_trunc('month', ?::DATE) AND duree_min > 0 GROUP BY 1""",
            [ref],
        ).fetchall()
    )
    poses = dict(
        cur.execute(
            """SELECT month(date_intervention), sum(duree_min) / 60.0 / count(DISTINCT year(date_intervention))
               FROM interventions WHERE type = 'installation' AND date_intervention < date_trunc('month', ?::DATE)
               AND duree_min > 0 GROUP BY 1""",
            [ref],
        ).fetchall()
    )
    (duree_pose_min,) = cur.execute(
        "SELECT median(duree_min) FROM interventions WHERE type = 'installation' AND duree_min > 0"
    ).fetchall()[0]
    duree_pose_h = float(duree_pose_min) / 60
    pointe = max(heures.values())
    libres = {m: pointe - float(heures.get(m, 0)) + float(poses.get(m, 0)) for m in range(1, 13)}

    mois: list[date] = []
    d = _mois_suivant(ref)
    while d <= fin:
        mois.append(d)
        d = _mois_suivant(d)
    poids = [libres[m.month] for m in mois]
    total = sum(poids) or 1.0
    # Répartition au prorata, arrondie par les plus forts restes : le cumul final vaut exactement le parc.
    brut = [machines * p / total for p in poids]
    parts = [math.floor(b) for b in brut]
    for i in sorted(range(len(mois)), key=lambda i: brut[i] - parts[i], reverse=True)[: machines - sum(parts)]:
        parts[i] += 1
    plan, cumul = [], 0
    for m, n in zip(mois, parts):
        cumul += n
        plan.append({"mois": f"{m.year}-{m.month:02d}", "machines": n, "cumul": cumul, "creux": m.month in mois_creux})

    capacite = round(sum(libres[m.month] for m in mois) / len(mois) / duree_pose_h) if mois else None
    rythme = machines / len(mois) if mois else 0
    ecart = rythme / capacite if capacite else None
    phrase_ecart = (
        f" That pace is {nombre(ecart, 1)}× this capacity: add installation crews or start now."
        if ecart and ecart > 1.05
        else " That pace fits within this capacity."
    )
    methode = (
        f"{nombre(machines)} R404A machines to replace in {len(mois)} months, by {date_fr(fin)}: "
        f"{round(rythme)} installations a month on average. Capacity measured on two years of jobs: each month, "
        f"the hours left free compared with the peak month, plus installation hours already worked, "
        f"divided by {nombre(duree_pose_h, 1)} h (median installation time), i.e. {capacite} installations a month on average. "
        f"The plan spreads the fleet in proportion to this capacity: quiet months get the most.{phrase_ecart}"
    )
    return {"plan_mensuel": plan, "capacite_mensuelle": capacite, "methode_plan": methode}
