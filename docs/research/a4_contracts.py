"""Contracts: renewals lapsing, preventive visits owed vs done, upsell prospects, F-gas compliance."""
import pandas as pd, numpy as np, re
import os
C = os.environ.get("RADAR_CACHE", os.path.join(os.path.dirname(os.path.abspath(__file__)), ".cache"))
L = lambda k: pd.read_pickle(f"{C}/{k}.pkl")
pd.set_option("display.width", 250); pd.set_option("display.max_columns", 40); pd.set_option("display.max_colwidth", 160)
ct, ii, il, parc, em, done, dl = L("contrats"), L("int_idf"), L("int_lyon"), L("parc"), L("emails"), L("idf_done2"), L("lyon_done2")
ii = ii.drop_duplicates("intervention_id")
EXPORT = pd.Timestamp("2026-12-01")

# ---------- Express renewals ----------
ex = ct[ct.reconduction == "expresse"]
print("Express contracts:", len(ex), ex.statut.value_counts().to_dict())
lapsed = ex[ex.statut == "échu non renouvelé"]
print("Lapsed (express, not renewed): n", len(lapsed), "ARR lost €", lapsed.prix_annuel_ht.sum(), "| by formule", lapsed.groupby("formule").prix_annuel_ht.agg(["size", "sum"]).to_dict())
print("lapse end dates by quarter:", lapsed.date_fin.dt.to_period("Q").value_counts().sort_index().to_dict())
# Did they receive a renewal proposal? look in contrats@ mailbox
ce = em[em.boite.str.startswith("contrats")]
print("\ncontrats@ subjects:", ce.objet.value_counts().head(15).to_string())
# match by client email domain is hard; check how many lapsed clients kept calling for breakdowns after lapse
cli_after = pd.concat([done[["client_ref", "date_demande", "type", "exp", "ht"]].rename(columns={"date_demande": "d"}),
                       dl[["Code client", "Date demande", "Type", "exp", "ht"]].rename(columns={"Code client": "client_ref", "Date demande": "d", "Type": "type"})])
la = lapsed[["client_ref", "date_fin", "prix_annuel_ht", "formule"]]
x = cli_after.merge(la, on="client_ref")
x = x[x.d > x.date_fin]
print("Lapsed clients still getting visits after lapse:", x.client_ref.nunique(), "of", len(la), "| visits", len(x))
# Upcoming express expiries (next 6 months) among active
act = ct[ct.statut == "actif"].copy()
act["next_end"] = act.apply(lambda r: (r.dernier_renouvellement if pd.notna(r.dernier_renouvellement) else r.date_debut), axis=1)
def next_anniv(start):
    n = start
    while n <= EXPORT: n = n + pd.DateOffset(years=1)
    return n - pd.Timedelta(days=1)
act["next_expiry"] = act.date_debut.map(next_anniv)
soon = act[(act.reconduction == "expresse") & (act.next_expiry <= EXPORT + pd.Timedelta(days=183))]
print("Active EXPRESS contracts expiring within 6 months:", len(soon), "ARR at risk €", soon.prix_annuel_ht.sum())
print(soon.groupby(soon.next_expiry.dt.to_period("M")).prix_annuel_ht.agg(["size", "sum"]).to_string())
soon.to_pickle(f"{C}/renewals_soon.pkl")

# ---------- Preventive visits owed vs done (rolling 12 months to Nov 2026) ----------
prev_idf = ii[(ii.type == "preventive") & (ii.statut == "terminee")][["client_ref", "debut_intervention"]].rename(columns={"debut_intervention": "d"})
prev_ly = il[(il.Type == "PREV") & (il.Etat == "TERMINEE")][["Code client", "Date interv"]].rename(columns={"Code client": "client_ref", "Date interv": "d"})
prev = pd.concat([prev_idf, prev_ly])
win0, win1 = pd.Timestamp("2025-12-01"), EXPORT
p12 = prev[(prev.d >= win0) & (prev.d < win1)].groupby("client_ref").size()
a = ct[(ct.date_debut <= win0)].copy()
a = a[(a.statut == "actif") | (a.date_fin >= win1)]
a["owed"] = a.formule.map({"Essentiel": 1, "Confort": 2, "Premium": 2})
a["done"] = a.client_ref.map(p12).fillna(0)
a["short"] = (a.owed - a.done).clip(lower=0)
print("\nPreventive visits owed (contracts active whole Dec25-Nov26):", int(a.owed.sum()), "done", int(a.done.clip(upper=a.owed).sum()), "missing", int(a.short.sum()), "| contracts with >=1 missing:", (a.short > 0).sum(), "of", len(a))
print(a.groupby("formule")[["owed", "done", "short"]].sum())
a["site"] = np.where(a.client_ref.str.startswith("CLI"), "IDF", "LYON")
print(a.groupby("site")[["owed", "short"]].sum())
# seasonality of preventive
print("Preventive done per month (all 24m):", prev.groupby(prev.d.dt.month).size().to_dict())
# churn vs missed preventive: for contracts that ended (lapsed/resilie) - preventive in the 12m before end
ended = ct[ct.statut != "actif"].copy()
def prev_before(r):
    s = prev[(prev.client_ref == r.client_ref) & (prev.d < r.date_fin) & (prev.d >= r.date_fin - pd.DateOffset(years=1))]
    return len(s)
ended["prev_12m"] = ended.apply(prev_before, axis=1)
ended["owed"] = ended.formule.map({"Essentiel": 1, "Confort": 2, "Premium": 2})
ended = ended[ended.date_fin >= pd.Timestamp("2025-12-01")]
print("Ended contracts (last 12m): preventive delivered vs owed:", ended.prev_12m.sum(), "/", ended.owed.sum(), "| fully served share:", (ended.prev_12m >= ended.owed).mean().round(3))
a["fully"] = a.done >= a.owed
print("Active contracts fully served share:", a.fully.mean().round(3))

# ---------- Upsell: out-of-contract customers with repeated breakdowns ----------
hc = pd.concat([done[(done.formule == "HORS CONTRAT") & done.type.isin(["depannage"])][["client_ref", "date_demande", "ht", "exp"]].rename(columns={"date_demande": "d"}),
                dl[(dl.formule == "HORS CONTRAT") & (dl.Type == "DEP")][["Code client", "Date demande", "ht", "exp"]].rename(columns={"Code client": "client_ref", "Date demande": "d"})])
h12 = hc[(hc.d >= win0)].groupby("client_ref").agg(n=("d", "size"), spent=("exp", "sum"))
eqn = parc.groupby("client_ref").size()
h12["n_eq"] = h12.index.map(eqn).fillna(1)
h12["confort_price"] = 890 + 110 * h12.n_eq
print("\nOut-of-contract clients with >=3 breakdowns in last 12m:", (h12.n >= 3).sum(), "| >=4:", (h12.n >= 4).sum(), "| total hors-contrat breakdown clients:", len(h12))
pros = h12[h12.n >= 3].sort_values("n", ascending=False)
print("their spend last 12m €", round(pros.spent.sum()), "| if all signed Confort, ARR €", round(pros.confort_price.sum()), "| at 25% conversion €", round(.25 * pros.confort_price.sum()))
print(pros.head(10))
pros.to_pickle(f"{C}/upsell_prospects.pkl")

# ---------- F-gas ----------
GWP = {"R404A": 3922, "R134a": 1430, "R452A": 2140, "R449A": 1397, "R290": 3, "R744": 1}
pf = parc.copy()
pf["gwp"] = pf.fluide.map(GWP); pf["teq"] = pf.charge_kg_num * pf.gwp / 1000
pf["freq_m"] = np.where(pf.teq >= 50, 6, np.where(pf.teq >= 5, 12, np.nan))
pf["due"] = pf.dernier_controle_etancheite + pd.to_timedelta(pf.freq_m * 30.44, unit="D")
subj = pf[pf.freq_m.notna()]
print("\nF-GAS: equipment subject to leak checks:", len(subj), "| >=50t (6-monthly):", (pf.teq >= 50).sum())
print("Fluorinated equipment with UNKNOWN charge (can't tell):", pf[pf.fluide.isin(["R404A", "R134a", "R452A", "R449A"]) & pf.charge_kg_num.isna()].groupby("agence").size().to_dict())
subj = subj.assign(contract=subj.contrat_id.notna(), overdue=(subj.due < EXPORT) | subj.dernier_controle_etancheite.isna())
print(pd.crosstab([subj.agence, subj.contract], subj.overdue, margins=True))
hc_subj = subj[~subj.contract]
rate = np.where(hc_subj.agence == "Gennevilliers", 145, 135)
print("Out-of-contract subject equipment:", len(hc_subj), "→ annual leak-check revenue if sold € (12-monthly; 6-monthly doubled):",
      round((rate * np.where(hc_subj.freq_m == 6, 2, 1)).sum()), "| clients:", hc_subj.client_ref.nunique())
print("of which overdue now:", hc_subj.overdue.sum())
# Lyon: estimate how many unknown-charge units would be subject, using IDF distribution by type+fluide
kn = pf[pf.charge_kg_num.notna() & pf.gwp.notna()]
share = kn.groupby(["type", "fluide"]).apply(lambda g: (g.teq >= 5).mean(), include_groups=False)
unk = pf[pf.charge_kg_num.isna() & pf.fluide.isin(list(GWP))]
est = unk.apply(lambda r: share.get((r.type, r.fluide), np.nan), axis=1)
print("Unknown-charge units:", len(unk), "estimated subject:", round(est.sum()))
pf.to_pickle(f"{C}/parc_fgas.pkl")
# R404A note: phase-down; R404A share of parc
print("R404A units:", (pf.fluide == "R404A").sum(), "avg age years", round(((EXPORT - pf[pf.fluide == 'R404A'].date_mise_en_service).dt.days / 365).mean(), 1))
