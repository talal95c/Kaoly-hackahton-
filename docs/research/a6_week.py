"""Live week Dec 1-5: conflicts in the dispatch board."""
import pandas as pd, numpy as np, re
import os
C = os.environ.get("RADAR_CACHE", os.path.join(os.path.dirname(os.path.abspath(__file__)), ".cache"))
L = lambda k: pd.read_pickle(f"{C}/{k}.pkl")
pd.set_option("display.width", 250); pd.set_option("display.max_columns", 40); pd.set_option("display.max_colwidth", 120)
pl, pt, sm, sv, sal, ct, parc, cat, ii = L("planif"), L("planning"), L("stock_mag"), L("stock_veh"), L("salaries"), L("contrats"), L("parc"), L("catalogue"), L("int_idf")
pl["date_prevue"] = pd.to_datetime(pl.date_prevue)
wk = pt[pt.date >= "2026-12-01"]
print("Roster Dec 1-5 statut:", wk.statut.value_counts().to_dict())
m = pl.merge(wk.rename(columns={"date": "date_prevue", "matricule": "technicien", "statut": "roster"}), on=["date_prevue", "technicien"], how="left")
print("Jobs by roster status of assigned tech:", m.roster.fillna("NOT IN ROSTER").value_counts().to_dict())
bad = m[m.roster.fillna("x") != "travail"]
print(bad[["planif_id", "date_prevue", "creneau_prevu", "agence", "client_nom", "type", "priorite", "technicien", "statut", "roster"]].to_string())
# techs assigned that have left the company
left = set(sal[sal.date_sortie.notna()].matricule)
print("Jobs assigned to employees who LEFT:", pl.technicien.isin(left).sum(), pl[pl.technicien.isin(left)][["planif_id", "technicien", "client_nom"]].to_dict("records"))
nontech = set(sal[~sal.poste.str.contains("Technicien|Chef d'équipe|Monteur")].matricule)
print("Jobs assigned to non-technicians:", pl.technicien.isin(nontech).sum())
print("Unassigned jobs:", pl.technicien.isna().sum())
# slot collisions
col = pl.groupby(["date_prevue", "creneau_prevu", "technicien"]).size()
print("Double-booked tech slots:", (col > 1).sum(), col[col > 1].to_dict())
# awaiting parts: is the part already in a warehouse or in a van?
wp = pl[pl.statut == "en_attente_piece"].copy()
wp["stock_genn"] = wp.piece_attendue.map(sm.set_index("ref").stock_gennevilliers)
wp["stock_ven"] = wp.piece_attendue.map(sm.set_index("ref").stock_venissieux)
vans = sv[sv.quantite > 0].groupby("ref").technicien.apply(list)
wp["in_vans"] = wp.piece_attendue.map(vans)
wp["local_stock"] = np.where(wp.agence == "Gennevilliers", wp.stock_genn, wp.stock_ven)
print("\nAwaiting-part jobs:", len(wp), "| part already in LOCAL warehouse:", (wp.local_stock > 0).sum(), "| in OTHER warehouse:", (((wp.agence == "Gennevilliers") & (wp.stock_ven > 0)) | ((wp.agence == "Vénissieux") & (wp.stock_genn > 0))).sum(), "| in some van:", wp.in_vans.notna().sum())
print(wp[["planif_id", "date_prevue", "agence", "client_nom", "priorite", "piece_attendue", "stock_genn", "stock_ven", "in_vans", "notes_dispatch"]].head(20).to_string())
# P1 stuck waiting on part, contract status
act = ct[ct.statut == "actif"].set_index("client_ref").formule
pl["formule"] = pl.client_ref.map(act).fillna("HORS CONTRAT")
print("\nJobs by formule x priorite:\n", pd.crosstab(pl.formule, pl.priorite))
print("Premium P1 jobs and their status:", pl[(pl.formule == "Premium") & (pl.priorite == "P1")][["planif_id", "date_prevue", "creneau_prevu", "statut", "client_nom", "notes_dispatch"]].to_string())
print("\nNotes dispatch samples:", pl.notes_dispatch.dropna().sample(12, random_state=1).tolist())
print("Preventive scheduled:", (pl.type == "preventive").sum(), "| P1 depannage:", ((pl.type == "depannage") & (pl.priorite == "P1")).sum())
# equipment / leak check due for the clients being visited this week (bundle opportunity)
pf = L("parc_fgas")
vis_cli = set(pl.client_ref)
due = pf[pf.client_ref.isin(vis_cli) & pf.freq_m.notna() & ((pf.due < "2026-12-31") | pf.dernier_controle_etancheite.isna())]
print("\nThis week's visited clients with an F-gas leak check due/overdue:", due.client_ref.nunique(), "units", len(due), "of which out-of-contract units", due.contrat_id.isna().sum())
# warranty: equipment visited this week still under warranty
WM = {"Polarys": 24, "Glacéo": 24, "Vulcane": 24, "Frigonord": 12, "Thermaline": 12, "Inoxa": 12, "Kalda": 12}
eq = parc.set_index("equipement_id")
pl["brand"] = pl.equipement_id.map(eq.marque); pl["mes"] = pl.equipement_id.map(eq.date_mise_en_service)
pl["age_m"] = (pl.date_prevue - pl.mes).dt.days / 30.44
pl["under_warranty"] = pl.age_m <= pl.brand.map(WM)
print("This week's jobs on equipment still under manufacturer warranty:", pl.under_warranty.sum(), pl[pl.under_warranty][["planif_id", "client_nom", "brand", "age_m", "type", "piece_attendue"]].to_string())
# For each tech this week: does the van hold the parts most likely needed? (top families for the equipment types)
pl.to_pickle(f"{C}/planif_enriched.pkl")
