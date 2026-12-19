"""Premier Coup - moteur de prediction de pieces (Kaoly Hackathon 2026, Brevane).

L'IA multimodale DECRIT la panne (indices observables) ; ce moteur CHIFFRE les pieces
a partir de l'historique reel de Brevane, puis trouve qui a la piece (camions, magasins).

Usage :
    python3 docs/research/premier_coup_engine.py [dossier_data]   # backtest + demo + export out/engine.json
    from premier_coup_engine import Engine          # dans l'API

Tout est recalcule a partir des CSV bruts : aucun chiffre en dur.
"""
import json, re, sys, unicodedata
from collections import Counter, defaultdict
from pathlib import Path

import pandas as pd

REF = re.compile(r"\b([A-Z]{4,5}-[A-Z]{3}-\d{3})\b")

# Indices observables : ce qu'une video (image + son) peut constater.
# Les regex sont appliquees au texte des symptomes de l'historique pour apprendre leur poids.
CUES = {
    "givre": r"givr|pris en glace",
    "eau": r"fuite|eau par terre|goutte|flaque",
    "bruit": r"bruit|vibr|claqu|siffl|grinc|ferraille",
    "affichage_alarme": r"affich|alarme|\bhi\b",
    "ne_demarre_pas": r"demarre|allume|eteint|disjonct",
    "pas_de_glacons": r"glacon",
    "pas_de_froid": r"refroidit|chaud|temperature|degres",
}
CUE_LABELS = {
    "givre": "givre / glace sur l'evaporateur",
    "eau": "eau ou fuite visible",
    "bruit": "bruit anormal",
    "affichage_alarme": "code ou alarme sur l'afficheur",
    "ne_demarre_pas": "la machine ne demarre pas",
    "pas_de_glacons": "pas de glacons",
    "pas_de_froid": "ne fait plus de froid",
}
BRANDS = {"POL": "Polarys", "GLA": "Glacéo", "VUL": "Vulcane", "FRI": "Frigonord",
          "THE": "Thermaline", "INO": "Inoxa", "KAL": "Kalda"}


def norm(s):
    s = unicodedata.normalize("NFKD", str(s)).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9 ]", " ", s)


def cue_flags(text):
    t = norm(text)
    return tuple(k for k, p in CUES.items() if re.search(p, t))


def fr_date(s):
    return pd.to_datetime(s, dayfirst=True, format="mixed", errors="coerce")


class Engine:
    def __init__(self, data_dir):
        D = Path(data_dir)
        self.parc = pd.read_csv(D / "parc/parc_equipements.csv", dtype={"charge_kg": str})
        self.parc["date_mise_en_service"] = fr_date(self.parc["date_mise_en_service"])
        self.cat = pd.read_csv(D / "stock/catalogue_pieces.csv").set_index("ref")
        self.sv = pd.read_csv(D / "stock/stock_vehicules.csv")
        self.sm = pd.read_csv(D / "stock/stock_magasins.csv").set_index("ref")
        self.sal = pd.read_csv(D / "rh/salaries.csv")
        self.ct = pd.read_csv(D / "contrats/contrats_maintenance.csv", parse_dates=["date_debut", "date_fin"])
        self.planif = pd.read_csv(D / "interventions/interventions_planifiees.csv", parse_dates=["date_prevue"])
        self.planning = pd.read_csv(D / "rh/planning_techniciens.csv", parse_dates=["date"])
        self.calls = pd.read_csv(D / "telephonie/appels_aircall.csv", usecols=["numero_appelant", "client_ref"])
        ii = pd.read_csv(D / "interventions/interventions_idf.csv", parse_dates=["date_demande", "debut_intervention"])
        il = pd.read_csv(D / "interventions/interventions_lyon.csv", sep=";", encoding="utf-8-sig", dtype=str)
        self.eq = self.parc.set_index("equipement_id")
        self.events = self._events(ii.drop_duplicates("intervention_id"), il)
        self.fit(self.events)

    # ---------- training events: breakdowns where a part was needed ----------
    def _events(self, ii, il):
        a = ii[(ii.type == "depannage") & (ii.statut == "terminee")].copy()
        a["ref"] = a.compte_rendu.fillna("").map(lambda s: (REF.findall(s) or [None])[0])
        a = a.rename(columns={"debut_intervention": "when", "symptome_client": "symptom"})
        a["result"] = a.resultat
        b = il[(il.Type == "DEP") & (il.Etat == "TERMINEE")].copy()
        b["ref"] = b.Observations.fillna("").map(lambda s: (REF.findall(s) or [None])[0])
        b["equipement_id"] = b["Matériel"].where(b["Matériel"].fillna("").str.startswith("EQ-"))
        b["when"] = fr_date(b["Date interv"])
        b["symptom"] = b["Panne signalée"]
        b["result"] = b["Résultat"].str.replace(" ", "_")
        ev = pd.concat([a[["when", "equipement_id", "symptom", "ref", "result"]],
                        b[["when", "equipement_id", "symptom", "ref", "result"]]], ignore_index=True)
        ev = ev[ev.ref.notna() & ev.equipement_id.notna() & ev.equipement_id.isin(self.eq.index)].copy()
        ev["etype"] = ev.equipement_id.map(self.eq["type"])
        ev["brand"] = ev.equipement_id.map(self.eq["marque"])
        ev["cues"] = ev.symptom.map(cue_flags)
        return ev

    def fit(self, ev):
        self.t_full = defaultdict(Counter)   # (type, brand, cues) -> ref
        self.t_cue = defaultdict(Counter)    # (type, brand, cue) -> ref
        self.t_tb = defaultdict(Counter)     # (type, brand) -> ref
        self.t_t = defaultdict(Counter)      # type -> family
        for r in ev.itertuples():
            self.t_full[(r.etype, r.brand, r.cues)][r.ref] += 1
            for c in r.cues:
                self.t_cue[(r.etype, r.brand, c)][r.ref] += 1
            self.t_tb[(r.etype, r.brand)][r.ref] += 1
            self.t_t[r.etype][r.ref.split("-")[0]] += 1
        return self

    # ---------- prediction with back-off, explainable ----------
    def predict(self, etype, brand, cues, k=5):
        cues = tuple(c for c in CUES if c in set(cues))
        score, basis = Counter(), []
        full = self.t_full.get((etype, brand, cues))
        if full and sum(full.values()) >= 5:
            for ref, n in full.items():
                score[ref] += 3 * n
            basis.append(f"{sum(full.values())} pannes identiques (meme machine, memes indices)")
        for c in cues:
            sub = self.t_cue.get((etype, brand, c), Counter())
            for ref, n in sub.items():
                score[ref] += n
            if sub:
                basis.append(f"{sum(sub.values())} pannes avec '{CUE_LABELS[c]}'")
        if not score:
            sub = self.t_tb.get((etype, brand), Counter())
            for ref, n in sub.items():
                score[ref] += n
            basis.append(f"{sum(sub.values())} pannes de {etype} {brand} (aucun indice exploitable)")
        tot = sum(score.values()) or 1
        out = [{"ref": ref, "libelle": self.cat.libelle.get(ref, ref), "proba": round(n / tot, 3),
                "prix_vente_ht": float(self.cat.prix_vente_ht.get(ref, 0) or 0)}
               for ref, n in score.most_common(k)]
        return {"pieces": out, "base": basis}

    # ---------- who has the part ----------
    def where_is(self, ref, agence, day=None, techs_on=None):
        vans = self.sv[(self.sv.ref == ref) & (self.sv.quantite > 0)].technicien.tolist()
        if techs_on is not None:
            vans = [t for t in vans if t in techs_on]
        names = self.sal.set_index("matricule")
        site = "Gennevilliers" if agence == "Gennevilliers" else "Vénissieux"
        vans = [t for t in vans if names.site.get(t) == site]
        col = "stock_gennevilliers" if site == "Gennevilliers" else "stock_venissieux"
        return {"camions": [{"technicien": t, "nom": f"{names.prenom.get(t)} {names.nom.get(t)}"} for t in vans],
                "magasin": {"site": site, "quantite": int(self.sm[col].get(ref, 0) or 0)}}

    def techs_working(self, day):
        p = self.planning[(self.planning.date == pd.Timestamp(day)) & (self.planning.statut == "travail")]
        return set(p.matricule)

    def client_from_phone(self, phone):
        m = self.calls[self.calls.numero_appelant == phone].client_ref.dropna()
        return m.mode().iloc[0] if len(m) else None

    def client_machines(self, client_ref):
        cols = ["equipement_id", "type", "marque", "modele", "localisation", "date_mise_en_service", "fluide", "charge_kg", "contrat_id"]
        return self.parc[self.parc.client_ref == client_ref][cols]

    def contract_at(self, client_ref, day):
        c = self.ct[self.ct.client_ref == client_ref].copy()
        c["fin"] = c.date_fin.fillna(pd.Timestamp("2099-01-01"))
        c = c[(c.date_debut <= pd.Timestamp(day)) & (c.fin >= pd.Timestamp(day))]
        if c.empty:
            return {"formule": "hors contrat", "delai": "sans engagement"}
        f = c.iloc[0].formule
        return {"formule": f, "contrat_id": c.iloc[0].contrat_id,
                "delai": {"Essentiel": "48 h ouvrees", "Confort": "24 h ouvrees", "Premium": "4 h (P1)"}[f]}

    # ---------- the full decision for one video ----------
    def decide(self, equipement_id, cues, day, agence=None):
        e = self.eq.loc[equipement_id]
        agence = agence or e.agence
        pred = self.predict(e.type, e.marque, cues)
        on = self.techs_working(day)
        for p in pred["pieces"]:
            p["ou"] = self.where_is(p["ref"], agence, day, on)
        return {"equipement": {"id": equipement_id, "type": e.type, "marque": e.marque, "modele": e.modele},
                "contrat": self.contract_at(e.client_ref, day), **pred}

    # ---------- honest backtest ----------
    def backtest(self, cut="2026-06-01"):
        ev = self.events
        tr, te = ev[ev.when < cut], ev[ev.when >= cut]
        full = Engine.__new__(Engine)
        full.cat = self.cat
        full.fit(tr)
        res = {}
        for k in (1, 3, 5, 8):
            hits = [r.ref in [p["ref"] for p in full.predict(r.etype, r.brand, r.cues, k)["pieces"]] for r in te.itertuples()]
            res[f"top{k}"] = round(sum(hits) / len(hits), 3)
        pac = te[te.result.fillna("").str.startswith("piece")]
        hits = [r.ref in [p["ref"] for p in full.predict(r.etype, r.brand, r.cues, 5)["pieces"]] for r in pac.itertuples()]
        res["top5_sur_pieces_a_commander"] = round(sum(hits) / max(len(hits), 1), 3)
        res["n_train"], res["n_test"] = len(tr), len(te)
        return res

    def export(self, path):
        def dump(t):
            return {" | ".join([str(x) if not isinstance(x, tuple) else "+".join(x) for x in k]) if isinstance(k, tuple) else str(k): dict(v.most_common(12))
                    for k, v in t.items()}
        Path(path).write_text(json.dumps({"cues": CUE_LABELS, "full": dump(self.t_full), "per_cue": dump(self.t_cue),
                                          "type_brand": dump(self.t_tb)}, ensure_ascii=False))


if __name__ == "__main__":
    eng = Engine(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).resolve().parents[2] / "data")
    print("Evenements d'apprentissage :", len(eng.events))
    print("Backtest (appris avant juin 2026, teste apres) :", eng.backtest())
    demo = [("EQ-133534", ["pas_de_glacons"], "2026-12-01"),   # Le Kebab Istanbul Nord 21, machine a glacons Inoxa
            ("EQ-139705", ["bruit"], "2026-12-01"),            # Le Bistrot Saigon Nord 9, armoire Glaceo
            ("EQ-137059", ["eau"], "2026-12-01")]              # La Olivier, lave-vaisselle Vulcane
    for eqid, cues, day in demo:
        print(json.dumps(eng.decide(eqid, cues, day), ensure_ascii=False, indent=1, default=str)[:1500])
    OUT = Path(__file__).resolve().parent / "out"; OUT.mkdir(exist_ok=True)
    eng.export(OUT / "engine.json")
    print("out/engine.json ecrit")
