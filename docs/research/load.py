"""Load and normalize all Brévane data into pandas DataFrames, cache as pickles."""
import json, os, re, sys, pickle
import pandas as pd
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
D = sys.argv[1] if len(sys.argv) > 1 else os.environ.get("RADAR_DATA", os.path.join(HERE, "..", "..", "data"))
OUT = os.environ.get("RADAR_CACHE", os.path.join(HERE, ".cache"))
os.makedirs(OUT, exist_ok=True)


def fr_num(v):
    if pd.isna(v) or str(v).strip() == "":
        return np.nan
    s = str(v).replace("\u00a0", "").replace("\u202f", "").replace(" ", "").replace(",", ".")
    try:
        return float(s)
    except ValueError:
        return np.nan


def fr_date(s):
    return pd.to_datetime(s, dayfirst=True, format="mixed", errors="coerce")


def lyon_duration(v):
    if pd.isna(v):
        return np.nan
    s = str(v).strip().lower()
    m = re.match(r"^(\d+)h(\d*)$", s)
    if m:
        return int(m.group(1)) * 60 + (int(m.group(2)) if m.group(2) else 0)
    m = re.match(r"^(\d+)\s*(min|mn)?$", s)
    if m:
        return int(m.group(1))
    return np.nan


t = {}
t["devis"] = pd.read_csv(f"{D}/commerce/devis.csv", parse_dates=["date_demande", "date_envoi", "date_reponse"])
t["contrats"] = pd.read_csv(f"{D}/contrats/contrats_maintenance.csv", parse_dates=["date_debut", "date_fin", "dernier_renouvellement"])
t["cli_idf"] = pd.read_csv(f"{D}/crm/clients_idf_sellsy.csv", dtype={"siret": str, "code_postal": str})
cl = pd.read_csv(f"{D}/crm/clients_lyon_ebp.csv", sep=";", encoding="utf-8-sig", dtype=str)
cl["Date création"] = fr_date(cl["Date création"])
cl["Encours autorisé"] = cl["Encours autorisé"].map(fr_num)
t["cli_lyon"] = cl

fi = pd.read_csv(f"{D}/finance/factures_idf_sage.csv", parse_dates=["date_facture", "date_echeance", "date_reglement"])
t["fact_idf"] = fi
fl = pd.read_csv(f"{D}/finance/factures_lyon_ebp.csv", sep=";", encoding="utf-8-sig", dtype=str)
for c in ["Date", "Echéance", "Réglée le"]:
    fl[c] = fr_date(fl[c])
for c in ["Total HT", "Total TTC"]:
    fl[c] = fl[c].map(fr_num)
fl["Relances"] = pd.to_numeric(fl["Relances"], errors="coerce")
t["fact_lyon"] = fl

ii = pd.read_csv(f"{D}/interventions/interventions_idf.csv", parse_dates=["date_demande", "debut_intervention"])
t["int_idf"] = ii
il = pd.read_csv(f"{D}/interventions/interventions_lyon.csv", sep=";", encoding="utf-8-sig", dtype=str)
il["Date demande"] = fr_date(il["Date demande"])
il["Date interv"] = fr_date(il["Date interv"])
il["Saisi le"] = fr_date(il["Saisi le"])
il["duree_min"] = il["Durée"].map(lyon_duration)
t["int_lyon"] = il

t["planif"] = pd.read_csv(f"{D}/interventions/interventions_planifiees.csv", parse_dates=["date_prevue"])
t["pieces"] = pd.read_csv(f"{D}/interventions/pieces_utilisees.csv")
parc = pd.read_csv(f"{D}/parc/parc_equipements.csv", dtype={"charge_kg": str})
parc["charge_kg_num"] = parc["charge_kg"].map(fr_num)
parc["date_mise_en_service"] = fr_date(parc["date_mise_en_service"])
parc["dernier_controle_etancheite"] = fr_date(parc["dernier_controle_etancheite"])
t["parc"] = parc
t["planning"] = pd.read_csv(f"{D}/rh/planning_techniciens.csv", parse_dates=["date"])
t["salaries"] = pd.read_csv(f"{D}/rh/salaries.csv", parse_dates=["date_entree", "date_sortie"])
t["catalogue"] = pd.read_csv(f"{D}/stock/catalogue_pieces.csv")
t["garanties"] = pd.read_csv(f"{D}/stock/garanties_constructeur.csv", parse_dates=["date_demande"])
t["stock_mag"] = pd.read_csv(f"{D}/stock/stock_magasins.csv")
t["stock_veh"] = pd.read_csv(f"{D}/stock/stock_vehicules.csv")
t["appels"] = pd.read_csv(f"{D}/telephonie/appels_aircall.csv", parse_dates=["date_heure"])


def jl(p):
    with open(p, encoding="utf-8") as f:
        return pd.DataFrame([json.loads(l) for l in f if l.strip()])


em = jl(f"{D}/messagerie/courriels.jsonl")
em["date"] = pd.to_datetime(em["date"], errors="coerce")
t["emails"] = em
tm = jl(f"{D}/messagerie/teams.jsonl")
tm["date"] = pd.to_datetime(tm["date"], errors="coerce")
t["teams"] = tm

for k, v in t.items():
    v.to_pickle(f"{OUT}/{k}.pkl")
    print(f"{k:12s} {v.shape}")
