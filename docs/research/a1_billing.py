"""Billing coverage: which completed field visits never got invoiced (Paris vs Lyon)."""
import pandas as pd, numpy as np
import os
C = os.environ.get("RADAR_CACHE", os.path.join(os.path.dirname(os.path.abspath(__file__)), ".cache"))
L = lambda k: pd.read_pickle(f"{C}/{k}.pkl")
pd.set_option("display.width", 250); pd.set_option("display.max_columns", 40); pd.set_option("display.max_colwidth", 100)

ii, il, fi, fl = L("int_idf"), L("int_lyon"), L("fact_idf"), L("fact_lyon")
parc, ct, cat, pc = L("parc"), L("contrats"), L("catalogue"), L("pieces")

# ---------- Contract status at visit time (authoritative link = parc.contrat_id) ----------
ctx = ct.set_index("contrat_id")
def contract_at(eq_contract, client, when, ct_by_client):
    return None

# Build per-client active-contract intervals
ct["date_fin_eff"] = ct["date_fin"].fillna(pd.Timestamp("2099-01-01"))
def active_contract(client, when):
    sub = ct_cli.get(client)
    if sub is None: return (None, None)
    m = sub[(sub.date_debut <= when) & (sub.date_fin_eff >= when)]
    if len(m) == 0: return (None, None)
    r = m.iloc[0]; return (r.contrat_id, r.formule)
ct_cli = {k: g for k, g in ct.groupby("client_ref")}

# ---------- IDF ----------
inv_idf = fi[fi.intervention_id.notna()].groupby("intervention_id").agg(n_inv=("numero", "count"), ht=("montant_ht", "sum"))
ii = ii.merge(inv_idf, left_on="intervention_id", right_index=True, how="left")
ii["invoiced"] = ii.n_inv.notna()
ii["month"] = ii.date_demande.dt.to_period("M")
done = ii[ii.statut == "terminee"].copy()
ac = [active_contract(c, w) for c, w in zip(done.client_ref, done.date_demande)]
done["ct_active"] = [a[0] for a in ac]; done["formule"] = [a[1] or "HORS CONTRAT" for a in ac]
print("IDF completed visits:", len(done))
print("\n== IDF invoiced share by type x formule")
print(pd.crosstab([done.type], done.formule, values=done.invoiced, aggfunc="mean").round(3))
print(pd.crosstab([done.type], done.formule))
print("\n== IDF invoiced share by rapport (app vs papier), depannage hors contrat")
d = done[(done.type == "depannage") & (done.formule == "HORS CONTRAT")]
print(d.groupby("rapport").invoiced.agg(["mean", "count"]))
print("\n== IDF depannage HORS CONTRAT invoiced share by month")
print(d.groupby("month").invoiced.mean().round(3).to_string())
print("\n== IDF visit recorded contrat_id vs active contract (from contracts table)")
done["rec_ct"] = done.contrat_id.notna()
print(pd.crosstab(done.formule != "HORS CONTRAT", done.rec_ct, margins=True))
# Premium visits that got invoiced (should be free) -> errors
print("\n== IDF invoices on visits where contract should cover everything (Premium) by type")
print(done[(done.formule == "Premium")].groupby("type").agg(inv=("invoiced", "mean"), n=("invoiced", "size"), ht=("ht", "sum")))
print("\n== IDF Confort depannage invoiced: amount stats (should be parts only)")
print(done[(done.formule == "Confort") & (done.type == "depannage") & done.invoiced].ht.describe())
print("\n== IDF HORS CONTRAT depannage invoiced amount stats")
print(d[d.invoiced].ht.describe())

# ---------- LYON ----------
inv_ly = fl[fl["Réf. bon"].notna()].groupby("Réf. bon").agg(n_inv=("N° pièce", "count"), ht=("Total HT", "sum"), inv_date=("Date", "min"))
il = il.merge(inv_ly, left_on="N° bon", right_index=True, how="left")
il["invoiced"] = il.n_inv.notna()
il["delay_saisie_d"] = (il["Saisi le"] - il["Date interv"]).dt.days
il["month"] = il["Date demande"].dt.to_period("M")
dl = il[il.Etat == "TERMINEE"].copy()
ac = [active_contract(c, w) for c, w in zip(dl["Code client"], dl["Date demande"])]
dl["ct_active"] = [a[0] for a in ac]; dl["formule"] = [a[1] or "HORS CONTRAT" for a in ac]
print("\nLYON completed visits:", len(dl))
print("\n== LYON invoiced share by Type x formule")
print(pd.crosstab(dl.Type, dl.formule, values=dl.invoiced, aggfunc="mean").round(3))
print(pd.crosstab(dl.Type, dl.formule))
print("\n== LYON re-keying delay (days) distribution")
print(dl.delay_saisie_d.describe(percentiles=[.5, .75, .9, .95, .99]))
dd = dl[(dl.Type == "DEP") & (dl.formule == "HORS CONTRAT")]
bins = [-1, 7, 14, 21, 28, 35, 42, 60, 90, 1000]
dd = dd.assign(bucket=pd.cut(dd.delay_saisie_d, bins))
print("\n== LYON DEP HORS CONTRAT invoiced share by re-keying delay bucket")
print(dd.groupby("bucket", observed=True).invoiced.agg(["mean", "count"]))
print("\n== LYON invoices on Confort/Premium DEP visits (disputes?) amount")
for f in ["Essentiel", "Confort", "Premium"]:
    s = dl[(dl.formule == f) & (dl.Type == "DEP") & dl.invoiced]
    print(f, len(s), s.ht.describe().round(1).to_dict())
print("\n== Lyon unlinked invoices (no Réf. bon) by nature")
print(fl[fl["Réf. bon"].isna()].Nature.value_counts())
print("\n== Lyon invoice delay (invoice date - visit date) for invoiced DEP")
x = dl[dl.invoiced]; print(((x.inv_date - x["Date interv"]).dt.days).describe(percentiles=[.5, .9]))
x = done[done.invoiced].merge(fi.groupby("intervention_id").date_facture.min(), left_on="intervention_id", right_index=True)
print("\n== IDF invoice delay by rapport");
x["lag"] = (x.date_facture - x.debut_intervention).dt.days
print(x.groupby("rapport").lag.describe(percentiles=[.5, .9]))

done.to_pickle(f"{C}/idf_done.pkl"); dl.to_pickle(f"{C}/lyon_done.pkl")
