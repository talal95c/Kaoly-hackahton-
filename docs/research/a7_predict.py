"""Backtest: can we predict the part a breakdown needs (-> right part in the van, fewer revisits)?
Plus quotes uplift, seasonality, Lyon vs Paris productivity, out-of-hours calls."""
import pandas as pd, numpy as np, re, unicodedata
from collections import Counter, defaultdict
import os
C = os.environ.get("RADAR_CACHE", os.path.join(os.path.dirname(os.path.abspath(__file__)), ".cache"))
L = lambda k: pd.read_pickle(f"{C}/{k}.pkl")
pd.set_option("display.width", 250); pd.set_option("display.max_colwidth", 120)
REF = re.compile(r"\b([A-Z]{4,5}-[A-Z]{3}-\d{3})\b")
ii, il, parc, sv, pc, dv, ap, sal, pt, fi, fl = L("int_idf").drop_duplicates("intervention_id"), L("int_lyon"), L("parc"), L("stock_veh"), L("pieces"), L("devis"), L("appels"), L("salaries"), L("planning"), L("fact_idf"), L("fact_lyon")
eq = parc.set_index("equipement_id")

def norm(s):
    s = unicodedata.normalize("NFKD", str(s)).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z ]", " ", s)

# Build dataset: breakdown visits where a part was needed (installed or to order), with the ref
d = ii[(ii.type == "depannage") & (ii.statut == "terminee")].copy()
d["ref"] = d.compte_rendu.fillna("").map(lambda s: (REF.findall(s) or [None])[0])
d = d[d.ref.notna() & d.equipement_id.notna()].copy()
d["etype"] = d.equipement_id.map(eq.type); d["brand"] = d.equipement_id.map(eq.marque); d["model"] = d.equipement_id.map(eq.modele)
d["sym"] = d.symptome_client.map(norm)
d["fam"] = d.ref.str.split("-").str[0]; d["suffix"] = d.ref.str.split("-").str[2]
d = d.sort_values("debut_intervention")
print("Breakdowns with a part ref:", len(d), "| needing order:", (d.resultat == "piece_a_commander").sum())
# Does the suffix follow the model?
print("ref suffix by model unique share:", d.groupby("model").suffix.nunique().describe().round(2).to_dict())
print("suffix distribution:", d.suffix.value_counts().head(10).to_dict())
# Does the part brand match equipment brand?
br = {"POL": "Polarys", "GLA": "Glacéo", "VUL": "Vulcane", "FRI": "Frigonord", "THE": "Thermaline", "INO": "Inoxa", "KAL": "Kalda", "UNI": None}
d["pbrand"] = d.ref.str.split("-").str[1].map(br)
print("part brand == equipment brand (non-universal):", (d[d.pbrand.notna()].pbrand == d[d.pbrand.notna()].brand).mean().round(3))

# Train on first 18 months, test on last 6
cut = pd.Timestamp("2026-06-01")
tr, te = d[d.debut_intervention < cut], d[d.debut_intervention >= cut]
# model: P(ref | etype, brand, model) and P(fam | etype, symptom-keywords)
by_model = defaultdict(Counter); by_tb = defaultdict(Counter); by_t = defaultdict(Counter); by_sym = defaultdict(Counter)
for r in tr.itertuples():
    by_model[r.model][r.ref] += 1; by_tb[(r.etype, r.brand)][r.ref] += 1; by_t[r.etype][r.fam] += 1
    by_sym[(r.etype, r.sym)][r.fam] += 1
def topk_refs(r, k):
    c = Counter()
    for ref, n in by_model.get(r.model, {}).items(): c[ref] += 3 * n
    for ref, n in by_tb.get((r.etype, r.brand), {}).items(): c[ref] += n
    # symptom boosts family
    fam_s = by_sym.get((r.etype, r.sym), Counter())
    tot = sum(fam_s.values()) or 1
    for ref in list(c):
        c[ref] *= (0.2 + fam_s.get(ref.split("-")[0], 0) / tot)
    return [x for x, _ in c.most_common(k)]
for k in (1, 3, 5, 8):
    hits = [r.ref in topk_refs(r, k) for r in te.itertuples()]
    print(f"top-{k} exact ref hit rate (test, all breakdowns w/ part): {np.mean(hits):.3f}")
tp = te[te.resultat == "piece_a_commander"]
for k in (3, 5, 8):
    hits = [r.ref in topk_refs(r, k) for r in tp.itertuples()]
    print(f"top-{k} hit on breakdowns that ended 'piece_a_commander' (avoidable revisits): {np.mean(hits):.3f} of {len(tp)}")
# family-level from symptom only
famhit = [max(by_sym.get((r.etype, r.sym), Counter({"?": 1})), key=by_sym.get((r.etype, r.sym), Counter({"?": 1})).get) == r.fam for r in te.itertuples()]
print("family predicted from (equipment type, symptom) top-1:", round(np.mean(famhit), 3))
# How many distinct refs would a van need to cover X% of needs in a tech's territory? (global coverage curve)
cnt = tr.ref.value_counts()
cov = cnt.cumsum() / cnt.sum()
for n in (20, 40, 60, 100, 150):
    print(f"top {n} refs cover {cov.iloc[min(n, len(cov))-1]:.2%} of part needs (global)")
print("distinct refs needed in training:", cnt.size)
# per-route: for each tech-day in test, how many refs would be needed if we pre-load by the day's equipment (known in advance for revisits/preventive, not for breakdowns)
# Symptom vocabulary size
print("distinct normalized symptoms:", d.sym.nunique())
print("Top symptom->family examples:", {k: v.most_common(2) for k, v in list(by_sym.items())[:6]})

# ---------- Quotes uplift ----------
dv["delay"] = (dv.date_envoi - dv.date_demande).dt.days
dec = dv[dv.statut.isin(["accepte", "refuse", "sans_reponse"]) & (dv.date_demande >= "2025-12-01")]
fast = (dec[dec.delay <= 2].statut == "accepte").mean()
slow = dec[dec.delay > 2]
gap = fast - (slow.statut == "accepte").mean()
print(f"\nQuotes last 12m decided: n={len(dec)} value €{dec.montant_ht.sum():,.0f} | accept rate <=2d {fast:.3f} vs >2d {(slow.statut=='accepte').mean():.3f}")
print(f"Share sent within 2 days: {(dec.delay <= 2).mean():.3f} | value of >2d quotes €{slow.montant_ht.sum():,.0f} -> uplift if sent <=2d ≈ €{slow.montant_ht.sum()*gap:,.0f} revenue/yr")
small = slow[slow.objet.isin(["Réparation lourde", "Remplacement équipement"]) | slow.objet.str.startswith("Remplacement")]
print(f"  of which simple replacement/repair quotes (templatable): n={len(small)} €{small.montant_ht.sum():,.0f} -> uplift ≈ €{small.montant_ht.sum()*gap:,.0f}")
print("Quote delay median by redige_par (top 6 volume):", dv.groupby("redige_par").delay.agg(["median", "size"]).sort_values("size", ascending=False).head(6).to_dict("index"))

# ---------- Seasonality ----------
dep = ii[ii.type == "depannage"]
m = dep.groupby(dep.date_demande.dt.to_period("M")).size()
print("\nBreakdowns/month IDF:", m.to_dict())
p1 = dep.groupby(dep.date_demande.dt.month).priorite.apply(lambda s: (s == "P1").mean()).round(3)
print("P1 share by month:", p1.to_dict())
lagd = (dep.debut_intervention - dep.date_demande).dt.total_seconds() / 3600
print("Response time hours median by month (P1):", lagd[dep.priorite == "P1"].groupby(dep.date_demande.dt.month).median().round(1).to_dict())
# daily peaks: top days
dd = dep.groupby(dep.date_demande.dt.date).size().sort_values(ascending=False)
print("Top breakdown days:", dd.head(8).to_dict())

# ---------- Productivity Lyon vs Paris ----------
work = pt[(pt.statut == "travail") & (pt.date < "2026-12-01")].groupby("matricule").size()
techs = sal[sal.poste.str.contains("Technicien|Chef d'équipe")]
ivis = ii[ii.statut == "terminee"].groupby("technicien").size()
tdf = techs.assign(days=techs.matricule.map(work), visits=techs.matricule.map(ivis))
print("\nIDF visits per worked day (techs w/ data):", round(tdf[tdf.site == "Gennevilliers"].visits.sum() / tdf[tdf.site == "Gennevilliers"].days.sum(), 2))
ly_days = tdf[tdf.site == "Vénissieux"].days.sum()
print("LYON visits per worked day:", round((il.Etat == "TERMINEE").sum() / ly_days, 2), "| Lyon tech worked days", ly_days)
rev_idf = fi[fi.date_facture >= "2025-12-01"].montant_ht.sum(); rev_ly = fl[fl.Date >= "2025-12-01"]["Total HT"].sum()
n_idf = (techs.site == "Gennevilliers").sum() - techs[(techs.site == "Gennevilliers") & techs.date_sortie.notna()].shape[0]
n_ly = (techs.site == "Vénissieux").sum() - techs[(techs.site == "Vénissieux") & techs.date_sortie.notna()].shape[0]
print(f"Invoiced revenue last 12m IDF €{rev_idf:,.0f} ({n_idf} techs) vs LYON €{rev_ly:,.0f} ({n_ly} techs) | per tech IDF €{rev_idf/n_idf:,.0f} vs LYON €{rev_ly/n_ly:,.0f}")
staff_idf = (sal.site == "Gennevilliers").sum(); staff_ly = (sal.site == "Vénissieux").sum()
print(f"per employee: IDF €{rev_idf/(sal[(sal.site=='Gennevilliers') & sal.date_sortie.isna()].shape[0]):,.0f} vs LYON €{rev_ly/(sal[(sal.site=='Vénissieux') & sal.date_sortie.isna()].shape[0]):,.0f}")

# ---------- Out-of-hours calls ----------
ap["h"] = ap.date_heure.dt.hour; ap["dow"] = ap.date_heure.dt.dayofweek
ooh = ap[ap.file.str.startswith("SAV") & ((ap.h >= 18) | (ap.h < 8) | (ap.dow >= 5))]
print(f"\nOut-of-hours SAV calls: {len(ooh)} ({len(ooh)/len(ap[ap.file.str.startswith('SAV')]):.1%}) missed {(ooh.decroche=='non').mean():.1%}")
mon = ap[(ap.file.str.startswith("SAV")) & (ap.dow == 0) & (ap.h.between(8, 9))]
print(f"Monday 8-10 SAV calls per Monday ≈ {len(mon)/104:.0f}, missed {(mon.decroche=='non').mean():.1%}")
# tech turnover
left = sal[sal.date_sortie.notna()]
print("\nLeavers:", left[["poste", "site", "date_entree", "date_sortie", "contrat"]].to_string())
print("Junior techs:", (techs.niveau_technique == "junior").sum(), "| non_resolu share by niveau (IDF):", ii.merge(sal[["matricule", "niveau_technique"]], left_on="technicien", right_on="matricule").query("type=='depannage' and statut=='terminee'").groupby("niveau_technique").resultat.apply(lambda s: (s == "non_resolu").mean()).round(3).to_dict())
