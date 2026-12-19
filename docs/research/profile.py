import pandas as pd, numpy as np
import os
C = os.environ.get("RADAR_CACHE", os.path.join(os.path.dirname(os.path.abspath(__file__)), ".cache"))
L = lambda k: pd.read_pickle(f"{C}/{k}.pkl")
pd.set_option("display.width", 250); pd.set_option("display.max_columns", 40); pd.set_option("display.max_colwidth", 120)

def vc(df, col, n=25):
    print(f"--- {col}"); print(df[col].value_counts(dropna=False).head(n).to_string())

ii = L("int_idf"); il = L("int_lyon")
print("== INT IDF"); [vc(ii, c) for c in ["canal", "type", "priorite", "statut", "resultat", "rapport", "code_panne"]]
print("dates", ii.date_demande.min(), ii.date_demande.max())
print("contrat_id non-null", ii.contrat_id.notna().mean(), "origine non-null", ii.intervention_origine.notna().mean(), "equip null", ii.equipement_id.isna().mean())
print("== INT LYON"); [vc(il, c) for c in ["Canal", "Type", "Prio", "Etat", "Résultat", "Tech"]]
print("Matériel EQ share", il["Matériel"].fillna("").str.startswith("EQ-").mean(), "Code client null", il["Code client"].isna().mean(), "Client null", il["Client"].isna().mean())
print("Durée unparsed", il.duree_min.isna().sum(), il["Durée"][il.duree_min.isna()].head(5).tolist())
fi = L("fact_idf"); fl = L("fact_lyon")
print("== FACT IDF"); vc(fi, "nature"); print("unpaid", fi.date_reglement.isna().mean(), "interv_id nonnull", fi.intervention_id.notna().mean())
print("== FACT LYON"); vc(fl, "Nature"); print("unpaid", fl["Réglée le"].isna().mean(), "Réf. bon nonnull", fl["Réf. bon"].notna().mean())
ct = L("contrats"); print("== CONTRATS"); [vc(ct, c) for c in ["formule", "reconduction", "statut"]]
print(ct.client_ref.str[:3].value_counts())
dv = L("devis"); print("== DEVIS"); [vc(dv, c) for c in ["agence", "origine", "objet", "statut"]]
parc = L("parc"); print("== PARC"); [vc(parc, c, 15) for c in ["agence", "type", "marque", "fluide", "vendu_par_brevane", "localisation"]]
print("contrat null", parc.contrat_id.isna().mean(), "charge null by agence", parc.groupby("agence").charge_kg_num.apply(lambda s: s.isna().mean()).to_dict())
pl = L("planif"); print("== PLANIF"); [vc(pl, c) for c in ["agence", "type", "priorite", "statut", "creneau_prevu", "date_prevue"]]
ap = L("appels"); print("== APPELS"); [vc(ap, c) for c in ["file", "decroche", "motif"]]
print("note sample", ap.note.dropna().sample(8, random_state=1).tolist())
em = L("emails"); print("== EMAILS"); vc(em, "boite"); print("attach share", (em.pieces_jointes.str.len() > 0).mean())
tm = L("teams"); print("== TEAMS"); vc(tm, "canal")
g = L("garanties"); print("== GARANTIES"); vc(g, "statut"); vc(g, "fabricant"); print("avoir total", g.avoir_ht.sum(), "claimed", g.montant_reclame_ht.sum())
sal = L("salaries"); print("== SALARIES"); vc(sal, "poste", 40); vc(sal, "site"); vc(sal, "contrat"); vc(sal, "cout_annuel_charge_tranche"); vc(sal, "niveau_technique")
pt = L("planning"); print("== PLANNING"); vc(pt, "statut"); vc(pt, "astreinte"); print(pt.date.min(), pt.date.max())
cat = L("catalogue"); print("== CATALOGUE"); vc(cat, "famille", 40); vc(cat, "marque")
sv = L("stock_veh"); print("== STOCK VEH techs", sv.technicien.nunique(), "refs", sv.ref.nunique()); print(sv.describe())
pc = L("pieces"); print("== PIECES"); vc(pc, "origine"); print(pc.intervention_id.str[:4].value_counts())
