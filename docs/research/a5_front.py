"""Front office: calls, quotes, receivables, duplicates, initials, emails/teams signals."""
import pandas as pd, numpy as np, re, unicodedata
import os
C = os.environ.get("RADAR_CACHE", os.path.join(os.path.dirname(os.path.abspath(__file__)), ".cache"))
L = lambda k: pd.read_pickle(f"{C}/{k}.pkl")
pd.set_option("display.width", 250); pd.set_option("display.max_columns", 40); pd.set_option("display.max_colwidth", 160)
ap, dv, fi, fl, ci, cl, sal, em, tm, ct = L("appels"), L("devis"), L("fact_idf"), L("fact_lyon"), L("cli_idf"), L("cli_lyon"), L("salaries"), L("emails"), L("teams"), L("contrats")
EXPORT = pd.Timestamp("2026-12-01")

# ---------- Calls ----------
ap["dow"] = ap.date_heure.dt.dayofweek; ap["h"] = ap.date_heure.dt.hour
sav = ap[ap.file.str.startswith("SAV")]
print("Missed share overall:", (ap.decroche == "non").mean().round(3), "| SAV IDF:", (ap[ap.file == "SAV IDF"].decroche == "non").mean().round(3), "| SAV Lyon:", (ap[ap.file == "SAV Lyon"].decroche == "non").mean().round(3))
mon = ap[(ap.file == "SAV IDF") & (ap.dow == 0) & (ap.h >= 8) & (ap.h < 10)]
print("SAV IDF Monday 8-10 missed share:", (mon.decroche == "non").mean().round(3), "n", len(mon))
print("Missed share by hour (SAV IDF):", ap[ap.file == "SAV IDF"].groupby("h").decroche.apply(lambda s: (s == "non").mean()).round(2).to_dict())
print("Missed by dow (SAV IDF):", ap[ap.file == "SAV IDF"].groupby("dow").decroche.apply(lambda s: (s == "non").mean()).round(3).to_dict())
ans = sav[sav.decroche == "oui"]
print("Motif share (answered SAV):", ans.motif.fillna("VIDE").value_counts(normalize=True).round(3).to_dict())
notes = ans.note.fillna("").str.lower()
eta = notes.str.contains("quand passe|tech en retard|heure|arriv|où en est le tech|passe quand|horaire")
part = notes.str.contains("pièce|piece")
print("Notes ETA-ish share:", eta.mean().round(3), "| part-status share:", part.mean().round(3), "| suivi_intervention motif:", (ans.motif == "suivi_intervention").mean().round(3))
print("Top notes:", ans.note.value_counts().head(25).to_dict())
print("Calls per year:", ap.groupby(ap.date_heure.dt.year).size().to_dict(), "| avg talk s", ans.duree_s.mean().round(0), "| avg wait s answered", ans.attente_s.mean().round(0), "| missed wait", ap[ap.decroche == "non"].attente_s.mean().round(0))
# callbacks: same number calling again within 2h after a missed call
s = sav.sort_values("date_heure")
s["next"] = s.groupby("numero_appelant").date_heure.shift(-1)
mm = s[(s.decroche == "non")]
print("Missed calls followed by a callback within 2h:", ((mm.next - mm.date_heure) <= pd.Timedelta(hours=2)).mean().round(3))
# premium customers calling
prem = set(ct[(ct.formule == "Premium") & (ct.statut == "actif")].client_ref)
print("SAV calls from Premium (portal) customers:", sav.client_ref.isin(prem).sum())
# hours of agent time spent on 'suivi' calls
print("Agent hours/yr on suivi_intervention calls:", round(ans[ans.motif == "suivi_intervention"].duree_s.sum() / 3600 / 2))

# ---------- Quotes ----------
dv["delay"] = (dv.date_envoi - dv.date_demande).dt.days
dv["q"] = dv.date_demande.dt.to_period("Q")
print("\nQuote delay (days) median by quarter:", dv.groupby("q").delay.median().to_dict())
print("Quote delay by agence:", dv.groupby("agence").delay.median().to_dict())
dec = dv[dv.statut.isin(["accepte", "refuse", "sans_reponse"])]
dec = dec.assign(b=pd.cut(dec.delay, [-1, 2, 4, 7, 10, 15, 30, 999]))
print("Acceptance by send delay:\n", dec.groupby("b", observed=True).statut.apply(lambda s: (s == "accepte").mean()).round(3).to_string())
print("Acceptance by origine:", dec.groupby("origine").statut.apply(lambda s: (s == "accepte").mean()).round(3).to_dict())
print("Acceptance by objet:", dec.groupby("objet").statut.apply(lambda s: (s == "accepte").mean()).round(2).to_dict())
print("Value of sans_reponse quotes €", round(dv[dv.statut == "sans_reponse"].montant_ht.sum()), "| a_envoyer/en_attente:", dv[dv.statut.isin(["a_envoyer", "en_attente"])].montant_ht.sum().round(0))
print("Mean quote € by objet:", dv.groupby("objet").montant_ht.mean().round(0).to_dict())
# technician-requested quotes (devis_a_faire) -> was a quote ever created?
ii = L("int_idf").drop_duplicates("intervention_id"); il = L("int_lyon")
daf = pd.concat([ii[ii.resultat == "devis_a_faire"][["intervention_id", "client_ref", "debut_intervention"]].rename(columns={"debut_intervention": "d"}),
                 il[il["Résultat"] == "devis a faire"][["N° bon", "Code client", "Date interv"]].rename(columns={"N° bon": "intervention_id", "Code client": "client_ref", "Date interv": "d"})])
linked = set(dv.intervention_liee.dropna())
daf["has_quote"] = daf.intervention_id.isin(linked)
print("Tech 'devis à faire' visits:", len(daf), "with a linked quote:", daf.has_quote.mean().round(3))
print("Quotes origin=intervention count:", (dv.origine == "intervention").sum(), "linked to a visit:", dv.intervention_liee.notna().sum())
# non_resolu (unrepairable / old) equipment -> replacement opportunities
print("Accepted quotes total €", round(dv[dv.statut == "accepte"].montant_ht.sum()), "per year", dv[dv.statut == "accepte"].groupby(dv.date_demande.dt.year).montant_ht.sum().round(0).to_dict())

# ---------- Receivables ----------
fi_ = fi.rename(columns={"date_facture": "d", "date_echeance": "due", "date_reglement": "paid", "montant_ttc": "ttc", "nb_relances": "rel", "client_ref": "cli"})
fl_ = fl.rename(columns={"Date": "d", "Echéance": "due", "Réglée le": "paid", "Total TTC": "ttc", "Relances": "rel", "Code client": "cli"})
inv = pd.concat([fi_[["d", "due", "paid", "ttc", "rel", "cli"]].assign(site="IDF"), fl_[["d", "due", "paid", "ttc", "rel", "cli"]].assign(site="LYON")]).reset_index(drop=True)
inv["rel"] = inv.rel.fillna(0)
open_ = inv[inv.paid.isna()]
print("\nOpen receivables (TTC) €", round(open_.ttc.sum()), "| n", len(open_), "| by site", open_.groupby("site").ttc.sum().round(0).to_dict())
open_ = open_.assign(age=(EXPORT - open_.due).dt.days)
open_["bucket"] = pd.cut(open_.age, [-999, 0, 30, 60, 90, 180, 9999], labels=["not due", "0-30", "30-60", "60-90", "90-180", ">180"])
print(open_.groupby("bucket", observed=True).ttc.agg(["size", "sum"]).round(0))
print("Open overdue invoices with ZERO reminders: n", ((open_.age > 0) & (open_.rel == 0)).sum(), "€", round(open_[(open_.age > 0) & (open_.rel == 0)].ttc.sum()))
small = open_[(open_.age > 0) & (open_.ttc < 500)]
print("Overdue small (<500 TTC): n", len(small), "€", round(small.ttc.sum()), "| reminders mean", small.rel.mean().round(2), "| big (>=500) reminders mean", open_[(open_.age > 0) & (open_.ttc >= 500)].rel.mean().round(2))
paid = inv[inv.paid.notna()]
paid = paid.assign(dtp=(paid.paid - paid.d).dt.days, late=(paid.paid - paid.due).dt.days)
# chains
chain = ci.set_index("id_client").enseigne_groupe
paid["chain"] = paid.cli.map(chain)
print("Days to pay: median", paid.dtp.median(), "| chains vs independents:", paid.groupby(paid.chain.notna()).dtp.median().to_dict())
print("Slowest chains (median days to pay):", paid[paid.chain.notna()].groupby("chain").dtp.median().sort_values(ascending=False).head(8).to_dict())
rev12 = inv[(inv.d >= "2025-12-01")].ttc.sum()
print("DSO approx (open TTC / 12m TTC * 365):", round(open_.ttc.sum() / rev12 * 365, 1))
open_["chain"] = open_.cli.map(chain)
print("Zero-reminder share among overdue by size: small", round(((open_.age>0)&(open_.rel==0)&(open_.ttc<500)).sum()/((open_.age>0)&(open_.ttc<500)).sum(),3), "big", round(((open_.age>0)&(open_.rel==0)&(open_.ttc>=500)).sum()/((open_.age>0)&(open_.ttc>=500)).sum(),3))
eta_notes=["tech en retard","demande quand passe le tech","attend pièce","où en est la pièce ?","client relance, pas de date"]
print("Answered SAV calls with ETA/part-status notes:", ans.note.isin(eta_notes).sum(), "share of answered SAV:", round(ans.note.isin(eta_notes).mean(),3), "share of answered SAV with a note:", round(ans.note.isin(eta_notes).sum()/ans.note.notna().sum(),3))
print("Open overdue by chain (top):", open_[(open_.age > 0)].groupby(open_.chain.fillna("(indépendant)")).ttc.sum().sort_values(ascending=False).head(8).round(0).to_dict())

# ---------- Duplicates ----------
def norm(s):
    s = unicodedata.normalize("NFKD", str(s)).encode("ascii", "ignore").decode().upper()
    return re.sub(r"[^A-Z0-9 ]", " ", s).split()
ci["siret_n"] = ci.siret.astype(str).str.replace(r"\D", "", regex=True)
cl["siret_n"] = cl.Siret.astype(str).str.replace(r"\D", "", regex=True)
d1 = ci[ci.siret_n.duplicated(keep=False) & (ci.siret_n.str.len() == 14)]
print("\nSellsy: accounts sharing a SIRET:", len(d1), "groups", d1.siret_n.nunique())
both = set(ci.siret_n) & set(cl.siret_n)
print("SIRETs present in BOTH Sellsy (Paris) and EBP (Lyon):", len(both))
x = ci[ci.siret_n.isin(both)]
print("Paris accounts for Lyon SIRETs - sample:", x[["id_client", "raison_sociale", "ville", "date_creation"]].head(5).to_dict("records"))
print("their cities:", x.ville.value_counts().head(5).to_dict())
ci["key"] = ci.raison_sociale.map(lambda s: " ".join(norm(s))) + "|" + ci.code_postal.astype(str)
print("Sellsy: same normalized name+CP duplicates:", ci.key.duplicated(keep=False).sum())
cl["key"] = cl.Nom.map(lambda s: " ".join(norm(s))) + "|" + cl.CP.astype(str)
print("EBP: same normalized name+CP duplicates:", cl.key.duplicated(keep=False).sum())
print("Sellsy statut:", ci.statut.value_counts().to_dict(), "| EBP Actif:", cl.Actif.value_counts().to_dict())

# ---------- Initials collisions ----------
s_ = sal.copy()
dupi = s_[s_.initiales.duplicated(keep=False)].sort_values("initiales")
print("\nDuplicate initials:", dupi[["matricule", "initiales", "poste", "site", "date_entree", "date_sortie"]].to_string())
techs_ly = sal[(sal.site == "Vénissieux")]
print("Lyon tech initials in visits not found in HR Lyon roster:", sorted(set(il.Tech.dropna()) - set(techs_ly.initiales)))

# ---------- Emails & Teams quick signals ----------
print("\nsav@ + sav-lyon@ inbound by year:", em[em.boite.str.startswith("sav") & ~em.de.str.contains("brevane")].groupby(em.date.dt.year).size().to_dict())
cmp = em[em.boite.str.startswith("compta") & ~em.de.str.contains("brevane")]
print("compta@ inbound subjects top:", cmp.objet.value_counts().head(12).to_dict())
print("compta@ bodies mentioning contrat (disputes):", cmp.corps.str.contains("contrat", case=False).sum())
dir_ = em[em.boite.str.startswith("direction")]
print("direction@ subjects:", dir_.objet.value_counts().head(10).to_dict())
print("Teams #magasin top phrases:", tm[tm.canal == "#magasin"].texte.str.slice(0, 45).value_counts().head(12).to_dict())
print("Teams #dispatch-lyon samples:", tm[tm.canal == "#dispatch-lyon"].texte.sample(6, random_state=2).tolist())
print("Teams #direction samples:", tm[tm.canal == "#direction"].texte.sample(8, random_state=3).tolist())
print("Teams #commerce samples:", tm[tm.canal == "#commerce"].texte.sample(6, random_state=3).tolist())
print("Teams #lyon samples:", tm[tm.canal == "#lyon"].texte.sample(6, random_state=3).tolist())
