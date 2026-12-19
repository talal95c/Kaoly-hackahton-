"""Repeat visits, missing parts, van kit relevance, warranty claims missed."""
import pandas as pd, numpy as np, re
import os
C = os.environ.get("RADAR_CACHE", os.path.join(os.path.dirname(os.path.abspath(__file__)), ".cache"))
L = lambda k: pd.read_pickle(f"{C}/{k}.pkl")
pd.set_option("display.width", 250); pd.set_option("display.max_columns", 40); pd.set_option("display.max_colwidth", 160)
REF = re.compile(r"\b([A-Z]{4,5}-[A-Z]{3}-\d{3})\b")

ii, il, pc, cat, sv, parc, g, sal = L("int_idf"), L("int_lyon"), L("pieces"), L("catalogue"), L("stock_veh"), L("parc"), L("garanties"), L("salaries")
price = cat.set_index("ref").prix_vente_ht; buy = cat.set_index("ref").prix_achat_ht; fam = cat.set_index("ref").famille

# ---------- First-time fix ----------
dep = ii[(ii.type == "depannage") & (ii.statut == "terminee")]
print("IDF depannage outcomes:\n", dep.resultat.value_counts(normalize=True).round(3).to_string())
dly = il[(il.Type == "DEP") & (il.Etat == "TERMINEE")]
print("LYON DEP outcomes:\n", dly["Résultat"].value_counts(normalize=True).round(3).to_string())
print("IDF revisites / depannages:", round((ii.type == "revisite").sum() / (ii.type == "depannage").sum(), 3),
      "| LYON RETOUR / DEP:", round((il.Type == "RETOUR").sum() / (il.Type == "DEP").sum(), 3))
# summer seasonality of FTF
dep = dep.assign(m=dep.date_demande.dt.month)
print("IDF FTF (resolu share) by month:", dep.groupby("m").resultat.apply(lambda s: (s == "resolu").mean()).round(3).to_dict())
dly = dly.assign(m=dly["Date demande"].dt.month)
print("LYON FTF by month:", dly.groupby("m")["Résultat"].apply(lambda s: (s == "resolu").mean()).round(3).to_dict())
print("Breakdowns per month IDF:", dep.groupby("m").size().to_dict())

# ---------- Why parts are missing: refs in reports for piece_a_commander ----------
pac = ii[ii.resultat == "piece_a_commander"].copy()
pac["refs"] = pac.compte_rendu.fillna("").map(REF.findall)
print("\nIDF piece_a_commander report samples:", pac.compte_rendu.head(4).tolist())
r = pac.explode("refs").dropna(subset=["refs"])
kit = set(sv[sv.quantite_cible_kit > 0].ref.unique())
r["in_kit"] = r.refs.isin(kit); r["fam"] = r.refs.map(fam)
print("IDF missing-part refs that are IN the 2019 kit:", r.in_kit.mean().round(3), "n", len(r))
print("Top missing families:\n", r.fam.value_counts().head(12).to_string())
print("Top missing refs:\n", r.refs.value_counts().head(15).to_string())
pacl = il[il["Résultat"] == "piece a commander"].copy()
pacl["refs"] = pacl.Observations.fillna("").map(REF.findall)
rl = pacl.explode("refs").dropna(subset=["refs"]); rl["fam"] = rl.refs.map(fam)
print("LYON missing families:\n", rl.fam.value_counts().head(10).to_string())

# ---------- Parts actually used vs kit ----------
pc["fam"] = pc.ref_piece.map(fam); pc["in_kit"] = pc.ref_piece.isin(kit)
print("\nParts used by origin:\n", pd.crosstab(pc.fam, pc.origine).sort_values("vehicule", ascending=False).head(20))
print("Share of parts used that are in kit:", pc.in_kit.mean().round(3))
kit_refs = sorted(kit)
used = pc.groupby("ref_piece").quantite.sum()
print("Kit refs never used in 24 months:", [k for k in kit_refs if used.get(k, 0) == 0][:40], "count", sum(used.get(k, 0) == 0 for k in kit_refs), "of", len(kit_refs))
# van stock value tied in kit refs barely used
sv["val"] = sv.ref.map(buy) * sv.quantite
print("Van stock total value (purchase):", round(sv.val.sum()), "| kit-target value", round((sv.ref.map(buy) * sv.quantite_cible_kit).sum()))
print("Van stock below target share:", (sv.quantite < sv.quantite_cible_kit).mean().round(3), "| zero-qty kit lines:", ((sv.quantite == 0) & (sv.quantite_cible_kit > 0)).mean().round(3))
nonkit_in_van = sv[sv.quantite_cible_kit == 0]
print("Non-kit refs carried in vans:", nonkit_in_van.ref.nunique(), "lines", len(nonkit_in_van))

# ---------- Cost of a revisit ----------
rv = ii[(ii.type == "revisite") & (ii.statut == "terminee")]
print("\nIDF revisit trajet_min mean", rv.trajet_min.mean().round(1), "on-site mean", rv.duree_sur_site_min.clip(lower=0).mean().round(1))
print("Revisits per year IDF:", rv.groupby(rv.date_demande.dt.year).size().to_dict())
# link revisit -> origin result
o = ii.drop_duplicates("intervention_id").set_index("intervention_id")
rv2 = rv.dropna(subset=["intervention_origine"])
print("revisit origin result:", o.reindex(rv2.intervention_origine).resultat.value_counts(normalize=True).round(3).to_dict())
lag = (rv2.debut_intervention.values - o.reindex(rv2.intervention_origine).debut_intervention.values)
print("days from origin to revisit: median", pd.Series(lag).dt.days.median(), "p90", pd.Series(lag).dt.days.quantile(.9))

# ---------- Warranty ----------
WMONTHS = {"Polarys": 24, "Glacéo": 24, "Vulcane": 24, "Frigonord": 12, "Thermaline": 12, "Inoxa": 12, "Kalda": 12}
CONSUM = {"FLUID", "FILTR", "JOINT", "SONDE", "THERM", "CONTA", "CONDO"}
eq = parc.set_index("equipement_id")
pv = pc.merge(ii[["intervention_id", "equipement_id", "debut_intervention"]], on="intervention_id", how="left")
# Lyon: equipment id if Matériel is EQ-
ilx = il[["N° bon", "Matériel", "Date interv"]].rename(columns={"N° bon": "intervention_id"})
ilx["equipement_id_ly"] = ilx["Matériel"].where(ilx["Matériel"].fillna("").str.startswith("EQ-"))
pv = pv.merge(ilx[["intervention_id", "equipement_id_ly", "Date interv"]], on="intervention_id", how="left")
pv["eqid"] = pv.equipement_id.fillna(pv.equipement_id_ly); pv["when"] = pv.debut_intervention.fillna(pv["Date interv"])
pv["brand_part"] = pv.ref_piece.map(cat.set_index("ref").marque)
pv["brand_eq"] = pv.eqid.map(eq.marque); pv["mes"] = pv.eqid.map(eq.date_mise_en_service)
pv["wm"] = pv.brand_eq.map(WMONTHS)
pv["age_m"] = (pv.when - pv.mes).dt.days / 30.44
pv["eligible"] = (~pv.fam.isin(CONSUM)) & pv.age_m.notna() & (pv.age_m <= pv.wm) & (pv.age_m >= 0)
el = pv[pv.eligible].copy()
el["value"] = el.ref_piece.map(buy) * el.quantite + 65
claimed = set(g.intervention_id)
el["claimed"] = el.intervention_id.isin(claimed)
print("\nWARRANTY: eligible part replacements:", len(el), "value €", round(el.value.sum()), "| claimed:", el.claimed.sum(), "| claims in file:", len(g), "credit notes €", g.avoir_ht.sum())
print("eligible by manufacturer:\n", el.groupby("brand_eq").agg(n=("value", "size"), eur=("value", "sum"), claimed=("claimed", "sum")).round(0))
print("eligible by year:", el.groupby(el.when.dt.year).value.agg(["size", "sum"]).round(0).to_dict())
print("missing commissioning date share in parc:", parc.date_mise_en_service.isna().groupby(parc.agence).mean().round(3).to_dict())
recent = el[(el.when >= "2026-10-02") & (~el.claimed)]
print("Still claimable now (replaced < 60 days before 2026-12-01):", len(recent), "€", round(recent.value.sum()))
g["delay"] = (g.date_demande - g.intervention_id.map(ii.drop_duplicates("intervention_id").set_index("intervention_id").debut_intervention)).dt.days
print("Claim filing delay (days):", g.delay.describe().round(1).to_dict())
print("Claims by statut x fabricant:\n", pd.crosstab(g.fabricant, g.statut))
el.to_pickle(f"{C}/warranty_eligible.pkl")
