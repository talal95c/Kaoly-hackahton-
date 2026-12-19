"""Compte a rebours - radar des machines au R404A et prix de remplacement (Kaoly Hackathon 2026, Brevane).

Tout est recalcule a partir des CSV bruts du depot : aucun chiffre en dur.
Usage :
    python3 docs/research/compte_a_rebours_radar.py [dossier_data]   # ecrit out/radar.csv et out/prix_remplacement.json, affiche la tournee de la semaine

Regle (reglement UE 2024/573, art. 13) : depuis le 1er janvier 2025, plus de gaz neuf de PRG >= 2500 (R404A)
pour entretenir une installation de froid ; gaz recycle tolere jusqu'au 31 decembre 2029.
"""
import json, re, sys
from pathlib import Path

import pandas as pd

EXPORT = pd.Timestamp("2026-12-01")
FIN_RECYCLE = pd.Timestamp("2029-12-31")
PRG = {"R404A": 3922, "R134a": 1430, "R452A": 2140, "R449A": 1397, "R290": 3, "R744": 1}
OBJET = {
    "Armoire réfrigérée": "Remplacement armoire réfrigérée",
    "Vitrine réfrigérée": "Remplacement vitrine réfrigérée",
    "Saladette / table réfrigérée": "Remplacement saladette / table réfrigérée",
    "Chambre froide positive": "Remplacement chambre froide positive",
    "Chambre froide négative": "Remplacement chambre froide négative",
    "Groupe de condensation": "Remplacement groupe de condensation",
    "Cellule de refroidissement": "Remplacement cellule de refroidissement",
}


def num(v):
    try:
        return float(str(v).replace("\u00a0", "").replace(" ", "").replace(",", "."))
    except ValueError:
        return float("nan")


def fr_date(s):
    return pd.to_datetime(s, dayfirst=True, format="mixed", errors="coerce")


def build(data_dir):
    D = Path(data_dir)
    parc = pd.read_csv(D / "parc/parc_equipements.csv", dtype={"charge_kg": str})
    parc["charge"] = parc.charge_kg.map(num)
    parc["mes"] = fr_date(parc.date_mise_en_service)
    parc["dernier_ctrl"] = fr_date(parc.dernier_controle_etancheite)
    ii = pd.read_csv(D / "interventions/interventions_idf.csv", parse_dates=["debut_intervention"]).drop_duplicates("intervention_id")
    il = pd.read_csv(D / "interventions/interventions_lyon.csv", sep=";", encoding="utf-8-sig", dtype=str)
    fi = pd.read_csv(D / "finance/factures_idf_sage.csv")
    fl = pd.read_csv(D / "finance/factures_lyon_ebp.csv", sep=";", encoding="utf-8-sig", dtype=str)
    fl["ht"] = fl["Total HT"].map(num)
    dv = pd.read_csv(D / "commerce/devis.csv", parse_dates=["date_demande", "date_envoi"])
    pl = pd.read_csv(D / "interventions/interventions_planifiees.csv")
    sal = pd.read_csv(D / "rh/salaries.csv")

    # pannes et retours par machine (Paris : identifiant ; Lyon : champ Materiel quand c'est un identifiant)
    rep_idf = ii[ii.type.isin(["depannage", "revisite"]) & (ii.statut == "terminee")][["intervention_id", "equipement_id"]]
    rep_ly = il[il.Type.isin(["DEP", "RETOUR"]) & il["Matériel"].fillna("").str.startswith("EQ-")][["N° bon", "Matériel"]]
    rep_ly = rep_ly.rename(columns={"N° bon": "intervention_id", "Matériel": "equipement_id"})
    reps = pd.concat([rep_idf, rep_ly])
    n_rep = reps.equipement_id.value_counts()
    # montants factures sur ces interventions
    f1 = fi[fi.intervention_id.notna()][["intervention_id", "montant_ht"]]
    f2 = fl[fl["Réf. bon"].notna()][["Réf. bon", "ht"]].rename(columns={"Réf. bon": "intervention_id", "ht": "montant_ht"})
    billed = pd.concat([f1, f2]).merge(reps, on="intervention_id").groupby("equipement_id").montant_ht.sum()

    r = parc[parc.fluide == "R404A"].copy()
    r["age_ans"] = ((EXPORT - r.mes).dt.days / 365.25).round(1)
    r["teq"] = (r.charge * PRG["R404A"] / 1000).round(1)
    r["pannes_24m"] = r.equipement_id.map(n_rep).fillna(0).astype(int)
    r["factures_24m"] = r.equipement_id.map(billed).fillna(0).round(0)
    freq = r.teq.apply(lambda t: 6 if t >= 50 else (12 if t >= 5 else None))
    r["ctrl_etancheite_en_retard"] = freq.notna() & ((r.dernier_ctrl + pd.to_timedelta(freq.fillna(0) * 30.44, unit="D") < EXPORT) | r.dernier_ctrl.isna())
    r["sous_contrat"] = r.contrat_id.notna()
    planned = pl.set_index("equipement_id")
    r["rdv_semaine"] = r.equipement_id.map(planned.planif_id)
    clients_semaine = set(pl.client_ref)
    r["client_visite_semaine"] = r.client_ref.isin(clients_semaine)
    r["jours_avant_fin_recharge"] = (FIN_RECYCLE - EXPORT).days
    # score d'urgence, volontairement simple et explicable
    r["score"] = (2 * r.pannes_24m + r.factures_24m / 500 + r.age_ans / 5 + 2 * (r.teq >= 50)
                  + r.ctrl_etancheite_en_retard.astype(int) + 3 * r.client_visite_semaine.astype(int)).round(2)

    # prix de remplacement cales sur les devis acceptes
    acc = dv[(dv.statut == "accepte") & dv.objet.str.startswith("Remplacement")]
    prix = {}
    for obj, g in acc.groupby("objet"):
        prix[obj] = {"n": int(len(g)), "mediane": round(float(g.montant_ht.median())),
                     "p25": round(float(g.montant_ht.quantile(.25))), "p75": round(float(g.montant_ht.quantile(.75)))}
    r["objet_devis"] = r.type.map(OBJET).fillna("Remplacement équipement")
    r["prix_median"] = r.objet_devis.map(lambda o: prix.get(o, {}).get("mediane"))

    # effet de la vitesse sur la signature (devis de remplacement)
    dv["delai"] = (dv.date_envoi - dv.date_demande).dt.days
    dec = dv[dv.objet.str.startswith("Remplacement") & dv.statut.isin(["accepte", "refuse", "sans_reponse"])]
    vitesse = {"signes_si_envoye_sous_2j": round(float((dec[dec.delai <= 2].statut == "accepte").mean()), 3),
               "signes_sinon": round(float((dec[dec.delai > 2].statut == "accepte").mean()), 3),
               "part_envoyee_sous_2j": round(float((dec.delai <= 2).mean()), 3)}

    names = sal.set_index("matricule").apply(lambda x: f"{x.prenom} {x.nom}", axis=1)
    tour = pl[pl.equipement_id.isin(r.equipement_id)].copy()
    tour["technicien_nom"] = tour.technicien.map(names)
    cols = ["equipement_id", "client_ref", "agence", "type", "marque", "modele", "localisation", "age_ans", "charge", "teq",
            "pannes_24m", "factures_24m", "ctrl_etancheite_en_retard", "sous_contrat", "contrat_id", "client_visite_semaine",
            "rdv_semaine", "objet_devis", "prix_median", "score"]
    return r[cols].sort_values("score", ascending=False), prix, vitesse, tour


if __name__ == "__main__":
    radar, prix, vitesse, tour = build(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).resolve().parents[2] / "data")
    OUT = Path(__file__).resolve().parent / "out"; OUT.mkdir(exist_ok=True)
    radar.to_csv(OUT / "radar.csv", index=False)
    (OUT / "prix_remplacement.json").write_text(json.dumps({"prix": prix, "vitesse": vitesse}, ensure_ascii=False, indent=1))
    print("Machines au R404A :", len(radar), "| clients :", radar.client_ref.nunique(), "| >= 3 pannes en 24 mois :", int((radar.pannes_24m >= 3).sum()))
    print("Vitesse de signature :", vitesse)
    print("Top 10 du radar :")
    print(radar.head(10)[["equipement_id", "client_ref", "type", "age_ans", "pannes_24m", "factures_24m", "teq", "prix_median", "score"]].to_string(index=False))
    print("RDV de la semaine sur des machines R404A :", len(tour))
    print(tour[["planif_id", "date_prevue", "creneau_prevu", "client_nom", "equipement_id", "technicien_nom"]].head(10).to_string(index=False))
