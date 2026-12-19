"""Recompute what each visit SHOULD have been billed (rate card + contract terms) vs what was billed."""
import pandas as pd, numpy as np, re
import os
C = os.environ.get("RADAR_CACHE", os.path.join(os.path.dirname(os.path.abspath(__file__)), ".cache"))
L = lambda k: pd.read_pickle(f"{C}/{k}.pkl")
pd.set_option("display.width", 250); pd.set_option("display.max_columns", 40); pd.set_option("display.max_colwidth", 140)

done, dl = L("idf_done"), L("lyon_done")
fi, fl, cat, pc = L("fact_idf"), L("fact_lyon"), L("catalogue"), L("pieces")
price = cat.set_index("ref").prix_vente_ht
buy = cat.set_index("ref").prix_achat_ht
REF = re.compile(r"\b([A-Z]{4,5}-[A-Z]{3}-\d{3})\b")

def labor_h(m):
    if pd.isna(m): return np.nan
    return max(1.0, np.ceil(m / 30.0) * 0.5)

parts_val = pc.assign(v=pc.ref_piece.map(price) * pc.quantite).groupby("intervention_id").v.sum()

RATE = {"IDF": dict(trav=79, lab=92, ctrl=145), "LY": dict(trav=69, lab=86, ctrl=135)}

def expected(site, typ, formule, minutes, parts, absent=False):
    r = RATE[site]; h = labor_h(minutes); p = parts if not pd.isna(parts) else 0.0
    hc = formule == "HORS CONTRAT"
    if typ in ("depannage", "DEP"):
        if hc: return r["trav"] + r["lab"] * h + p
        if formule == "Essentiel": return r["lab"] * h + p
        if formule == "Confort": return p
        return 0.0
    if typ in ("revisite", "RETOUR"):
        if hc: return r["lab"] * h + p
        if formule in ("Essentiel", "Confort"): return p
        return 0.0
    if typ in ("controle_etancheite", "CTRL FLUIDE"):
        return r["ctrl"] if hc else 0.0
    return 0.0  # preventive / installation (separate) / visite devis (free)

# ---------- IDF ----------
done["parts_v"] = done.intervention_id.map(parts_val)
done["exp"] = [expected("IDF", t, f, m, p) for t, f, m, p in zip(done.type, done.formule, done.duree_sur_site_min, done.parts_v)]
done["ht"] = done.ht.fillna(0)
done["gap"] = done.exp - done.ht
inv = done[done.invoiced & (done.formule == "HORS CONTRAT") & (done.type == "depannage")]
print("IDF calibration (hors contrat depannage, invoiced): exact match share", (inv.gap.abs() < 0.05).mean().round(3), "median gap", inv.gap.median())
print(inv[inv.gap.abs() >= 0.05][["intervention_id", "duree_sur_site_min", "parts_v", "exp", "ht", "rapport"]].head(8))

# ---------- LYON: map parts from pieces_utilisees AND from free-text Observations ----------
dl["parts_v_tbl"] = dl["N° bon"].map(parts_val)
dl["refs_txt"] = dl.Observations.fillna("").map(lambda s: REF.findall(s))
dl["parts_v_txt"] = dl.refs_txt.map(lambda rs: sum(price.get(r, 0) for r in rs)).where(dl["Résultat"] == "resolu", 0.0)
dl["parts_v"] = dl.parts_v_tbl.fillna(dl.parts_v_txt)
dl["exp"] = [expected("LY", t, f, m, p) for t, f, m, p in zip(dl.Type, dl.formule, dl.duree_min, dl.parts_v)]
dl["ht"] = dl.ht.fillna(0)
inv = dl[dl.invoiced & (dl.formule == "HORS CONTRAT") & (dl.Type == "DEP")]
print("\nLYON calibration (hors contrat DEP, invoiced): exact match share", (inv.gap.abs() < 0.05).mean().round(3) if "gap" in inv else "", )
dl["gap"] = dl.exp - dl.ht
inv = dl[dl.invoiced & (dl.formule == "HORS CONTRAT") & (dl.Type == "DEP")]
print("exact", (inv.gap.abs() < 0.05).mean().round(3))
print(inv[inv.gap.abs() >= 0.05][["N° bon", "duree_min", "parts_v_tbl", "parts_v_txt", "refs_txt", "exp", "ht"]].head(10))

# ---------- Lyon: try to match unlinked INTERVENTION invoices to unbilled visits ----------
un = fl[(fl["Réf. bon"].isna()) & (fl.Nature == "INTERVENTION")].copy()
cand = dl[~dl.invoiced & (dl.exp > 0)].copy()
print("\nLyon unlinked intervention invoices:", len(un), "HT", un["Total HT"].sum().round(0), "| unbilled billable visits:", len(cand), "exp HT", cand.exp.sum().round(0))
m = un.merge(cand[["N° bon", "Code client", "Date interv", "exp"]], on="Code client", how="inner")
m["lag"] = (m["Date"] - m["Date interv"]).dt.days
m = m[(m.lag >= 0) & (m.lag <= 90)]
m["amt_match"] = (m["Total HT"] - m.exp).abs() < 0.05
best = m.sort_values(["amt_match", "lag"], ascending=[False, True]).drop_duplicates("N° pièce").drop_duplicates("N° bon")
print("matched unlinked invoices -> visits:", len(best), "of which exact amount:", best.amt_match.sum())
matched_bons = set(best["N° bon"])
dl["invoiced_any"] = dl.invoiced | dl["N° bon"].isin(matched_bons)

# ---------- Leak summary ----------
def summ(df, site, typecol, invcol):
    x = df[(df.exp > 0) & (~df[invcol])]
    g = x.groupby([typecol, "formule"]).agg(n=("exp", "size"), eur=("exp", "sum")).round(0)
    print(f"\n== {site}: billable visits never invoiced (expected € by rules)"); print(g); print("TOTAL", len(x), round(x.exp.sum()))
    return x
x_idf = summ(done, "IDF", "type", "invoiced")
x_ly = summ(dl, "LYON", "Type", "invoiced_any")
print("\nLYON never-invoiced billable by year:", x_ly.groupby(x_ly["Date interv"].dt.year).exp.agg(["size", "sum"]).round(0).to_dict())
print("IDF never-invoiced billable by rapport:", x_idf.groupby("rapport").exp.agg(["size", "sum"]).round(0).to_dict())
print("LYON billable rate overall (any)", dl[dl.exp > 0].invoiced_any.mean().round(3), "IDF app", done[(done.exp > 0) & (done.rapport == "app")].invoiced.mean().round(3))
# by tech in Lyon: who forgets slips?
lt = dl[dl.exp > 0].groupby("Tech").invoiced_any.agg(["mean", "size"]).sort_values("mean")
print("\nLyon billable invoiced rate by tech initials:\n", lt.round(3).to_string())

# ---------- Over-billing contract customers (dispute generators) ----------
for site, df, typecol in [("IDF", done, "type"), ("LYON", dl, "Type")]:
    ob = df[df.invoiced & (df.ht - df.exp > 0.05) & (df.formule != "HORS CONTRAT")]
    print(f"\n== {site} contract customers OVER-billed vs entitlement: n={len(ob)} € over={round((ob.ht-ob.exp).sum())}")
    print(ob.groupby([typecol, "formule"]).apply(lambda g: pd.Series({"n": len(g), "over": round((g.ht - g.exp).sum())}), include_groups=False))
    ob2 = df[df.invoiced & (df.ht - df.exp > 0.05) & (df.formule == "HORS CONTRAT")]
    print(f"{site} hors-contrat over-billed n={len(ob2)} €={round((ob2.ht-ob2.exp).sum())}")
    ub = df[df.invoiced & (df.exp - df.ht > 0.05)]
    print(f"{site} UNDER-billed (invoiced but less than rules) n={len(ub)} €={round((ub.exp-ub.ht).sum())}")
    print(ub.groupby([typecol, "formule"]).apply(lambda g: pd.Series({"n": len(g), "under": round((g.exp - g.ht).sum())}), include_groups=False))

# client absent: hors contrat should pay travel
for site, df0, st, cl in [("IDF", L("int_idf"), "statut", "client_absent"), ("LYON", L("int_lyon"), "Etat", "CLIENT ABSENT")]:
    print(f"\n{site} client absent visits:", (df0[st] == cl).sum())

done.to_pickle(f"{C}/idf_done2.pkl"); dl.to_pickle(f"{C}/lyon_done2.pkl")

# ---------- Still billable at the export date (6-week invoicing rule) ----------
EXPORT = pd.Timestamp("2026-12-01"); CUT = EXPORT - pd.Timedelta(weeks=6)
ri = done[(done.exp > 0) & (~done.invoiced) & (pd.to_datetime(done.debut_intervention, errors="coerce") >= CUT)]
rl = dl[(dl.exp > 0) & (~dl.invoiced_any) & (pd.to_datetime(dl["Date interv"], errors="coerce") >= CUT)]
print(f"\nStill billable at {EXPORT.date()} (visits since {CUT.date()}): IDF {len(ri)} € {ri.exp.sum():.0f} | LYON {len(rl)} € {rl.exp.sum():.0f}"
      f" | TOTAL {len(ri) + len(rl)} € {ri.exp.sum() + rl.exp.sum():.0f}")
