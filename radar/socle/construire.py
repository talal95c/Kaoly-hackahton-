"""Construit le socle DuckDB de Radar à partir des 20 fichiers bruts de `data/`.

    uv run python -m radar.socle.construire          # écrit var/socle.duckdb (ou $RADAR_SOCLE)
    uv run python -m radar.socle.construire --vues   # + régénère radar/socle/VUES.md

Chaque ligne de chaque table garde `src_fichier` (chemin relatif) et `src_ligne` (ligne du fichier
brut : en-tête = 1, première donnée = 2 ; pour les JSONL, première ligne = 1).
Réécriture propre en DuckDB de docs/research/{load,a1_billing,a2_expected}.py.
"""

from __future__ import annotations

import json
import os
import sys
import time
from collections.abc import Callable
from datetime import date, datetime
from pathlib import Path

import duckdb

from radar.regles import facturation as R
from radar.regles.fluides import PRG
from radar.socle import RACINE, chemin_socle

DATE_REFERENCE = date(2026, 12, 1)

# table brute -> (chemin relatif sous data/, séparateur, lecture typée automatique ?)
CSV = {
    "devis": ("commerce/devis.csv", ",", True),
    "contrats": ("contrats/contrats_maintenance.csv", ",", False),
    "clients_idf": ("crm/clients_idf_sellsy.csv", ",", False),
    "clients_lyon": ("crm/clients_lyon_ebp.csv", ";", False),
    "factures_idf": ("finance/factures_idf_sage.csv", ",", False),
    "factures_lyon": ("finance/factures_lyon_ebp.csv", ";", False),
    "int_idf": ("interventions/interventions_idf.csv", ",", False),
    "int_lyon": ("interventions/interventions_lyon.csv", ";", False),
    "planifiees": ("interventions/interventions_planifiees.csv", ",", True),
    "pieces": ("interventions/pieces_utilisees.csv", ",", False),
    "parc": ("parc/parc_equipements.csv", ",", False),
    "planning": ("rh/planning_techniciens.csv", ",", True),
    "salaries": ("rh/salaries.csv", ",", True),
    "catalogue": ("stock/catalogue_pieces.csv", ",", True),
    "garanties": ("stock/garanties_constructeur.csv", ",", True),
    "stock_magasins": ("stock/stock_magasins.csv", ",", True),
    "stock_vehicules": ("stock/stock_vehicules.csv", ",", True),
    "appels": ("telephonie/appels_aircall.csv", ",", True),
}
JSONL = {"courriels": "messagerie/courriels.jsonl", "teams": "messagerie/teams.jsonl"}
SIMPLES = ["devis", "catalogue", "garanties", "planifiees", "planning", "salaries",
           "stock_magasins", "stock_vehicules", "appels"]

# Ordre des tables canoniques (et de VUES.md)
TABLES = ["clients", "machines", "contrats", "interventions", "factures", "pieces_posees", "facturation",
          "devis", "catalogue", "garanties", "planifiees", "planning", "salaries", "stock_magasins",
          "stock_vehicules", "appels", "courriels", "teams", "prg_fluides", "socle_meta"]

MACROS = r"""
CREATE OR REPLACE TEMP MACRO fr_num(s) AS TRY_CAST(replace(replace(replace(replace(trim(s), chr(160), ''),
    chr(8239), ''), ' ', ''), ',', '.') AS DOUBLE);
CREATE OR REPLACE TEMP MACRO fr_ts(s) AS CASE
    WHEN s IS NULL OR trim(s) = '' THEN NULL
    WHEN regexp_matches(trim(s), '^\d{4}-\d{2}-\d{2}') THEN TRY_CAST(trim(s) AS TIMESTAMP)
    WHEN regexp_matches(trim(s), '^\d{1,2}/\d{1,2}/\d{4}') THEN
        coalesce(try_strptime(trim(s), '%d/%m/%Y %H:%M'), try_strptime(trim(s), '%d/%m/%Y'))
    ELSE coalesce(try_strptime(trim(s), '%d/%m/%y %H:%M'), try_strptime(trim(s), '%d/%m/%y')) END;
CREATE OR REPLACE TEMP MACRO fr_date(s) AS CAST(fr_ts(s) AS DATE);
CREATE OR REPLACE TEMP MACRO norm_txt(s) AS regexp_replace(lower(strip_accents(coalesce(s, ''))), '[^a-z0-9]', '', 'g');
CREATE OR REPLACE TEMP MACRO lyon_duree(d) AS CASE
    WHEN regexp_matches(trim(d), '^\d+h\d*$') THEN CAST(split_part(trim(d), 'h', 1) AS INTEGER) * 60
         + coalesce(TRY_CAST(nullif(split_part(trim(d), 'h', 2), '') AS INTEGER), 0)
    WHEN regexp_matches(trim(d), '^\d+$') THEN CAST(trim(d) AS INTEGER) END;
CREATE OR REPLACE TEMP MACRO type_depuis_texte(t) AS CASE
    WHEN t IS NULL THEN NULL
    WHEN regexp_matches(lower(strip_accents(t)), 'glac') THEN 'Machine à glaçons'
    WHEN regexp_matches(lower(strip_accents(t)), 'congel|cf neg|chambre froide neg|negative') THEN 'Chambre froide négative'
    WHEN regexp_matches(lower(strip_accents(t)), 'chambre|cf ') THEN 'Chambre froide positive'
    WHEN regexp_matches(lower(strip_accents(t)), 'vitrine|tour refrig') THEN 'Vitrine réfrigérée'
    WHEN regexp_matches(lower(strip_accents(t)), 'saladette|table froide|table refrig') THEN 'Saladette / table réfrigérée'
    WHEN regexp_matches(lower(strip_accents(t)), 'armoire|frigo') THEN 'Armoire réfrigérée'
    WHEN regexp_matches(lower(strip_accents(t)), 'groupe') THEN 'Groupe de condensation'
    WHEN regexp_matches(lower(strip_accents(t)), 'cellule') THEN 'Cellule de refroidissement'
    WHEN regexp_matches(lower(strip_accents(t)), 'lave|plonge') THEN 'Lave-vaisselle à capot'
    WHEN regexp_matches(lower(strip_accents(t)), 'piano|feux|fourneau|plaque') THEN 'Fourneau / plaque'
    WHEN regexp_matches(lower(strip_accents(t)), 'four') THEN 'Four mixte'
    WHEN regexp_matches(lower(strip_accents(t)), 'hotte|extraction') THEN 'Hotte d''extraction' END;
CREATE OR REPLACE TEMP MACRO metier(type_eq) AS CASE
    WHEN type_eq IN ('Lave-vaisselle à capot', 'Four mixte', 'Hotte d''extraction', 'Fourneau / plaque') THEN 'cuisine'
    WHEN type_eq IS NOT NULL THEN 'froid' END;
"""

REF_PIECE = r"\b([A-Z]{4,5}-[A-Z]{3}-\d{3})\b"


def _q(s: str) -> str:
    return s.replace("'", "''")


class _Traceur:
    def __init__(self, tracer: Callable[[dict], None] | None):
        self.tracer = tracer
        self.evenements: list[dict] = []

    def __call__(self, etape: str, objet: str, lignes: int, t0: float, detail: str = "") -> None:
        ev = {"etape": etape, "objet": objet, "lignes": int(lignes or 0),
              "duree_ms": round((time.perf_counter() - t0) * 1000, 1), "detail": detail}
        self.evenements.append(ev)
        if self.tracer:
            self.tracer(ev)


def _n(con, table: str, where: str = "") -> int:
    return con.execute(f"SELECT count(*) FROM {table} {('WHERE ' + where) if where else ''}").fetchall()[0][0]


def _v(con, sql: str):
    return con.execute(sql).fetchall()[0][0]


def _fmt(x: float) -> str:
    return f"{x:,.0f}".replace(",", " ")


# --------------------------------------------------------------------------- lecture
def _lire(con, dossier: Path, trace: _Traceur) -> None:
    con.execute("SET threads = 1")  # lecture séquentielle : row_number() suit l'ordre du fichier
    for nom, (rel, sep, type_auto) in CSV.items():
        t0 = time.perf_counter()
        opts = f"delim='{sep}', header=true, " + ("sample_size=-1" if type_auto else "all_varchar=true")
        con.execute(
            f"CREATE OR REPLACE TEMP TABLE _b_{nom} AS SELECT *, 'data/{rel}' AS src_fichier, "
            f"CAST(row_number() OVER () + 1 AS INTEGER) AS src_ligne "
            f"FROM read_csv('{_q(str(dossier / rel))}', {opts})"
        )
        detail = "séparateur ';', BOM UTF-8, décimales à virgule" if sep == ";" else "CSV ','"
        trace("lecture", f"data/{rel}", _n(con, f"_b_{nom}"), t0, detail)
    for nom, rel in JSONL.items():
        t0 = time.perf_counter()
        con.execute(
            f"CREATE OR REPLACE TEMP TABLE _b_{nom} AS SELECT *, 'data/{rel}' AS src_fichier, "
            f"CAST(row_number() OVER () AS INTEGER) AS src_ligne "
            f"FROM read_json('{_q(str(dossier / rel))}', format='newline_delimited')"
        )
        trace("lecture", f"data/{rel}", _n(con, f"_b_{nom}"), t0, "JSON Lines")
    con.execute("RESET threads")


# --------------------------------------------------------------------------- tables simples
def _simples(con, trace: _Traceur) -> None:
    for nom in SIMPLES:
        t0 = time.perf_counter()
        con.execute(f"CREATE OR REPLACE TABLE {nom} AS SELECT * FROM _b_{nom} ORDER BY src_ligne")
        trace("normalisation", nom, _n(con, nom), t0, "colonnes du fichier, dates typées")
    t0 = time.perf_counter()
    con.execute("""CREATE OR REPLACE TABLE courriels AS
        SELECT id, thread, boite, TRY_CAST(date AS TIMESTAMP) AS date, de, a, objet, corps, pieces_jointes,
               src_fichier, src_ligne FROM _b_courriels ORDER BY src_ligne""")
    trace("normalisation", "courriels", _n(con, "courriels"), t0, "pièces jointes : noms de fichiers seulement")
    t0 = time.perf_counter()
    con.execute("""CREATE OR REPLACE TABLE teams AS
        SELECT id, canal, TRY_CAST(date AS TIMESTAMP) AS date, auteur, texte, nullif(reponse_a, '') AS reponse_a,
               src_fichier, src_ligne FROM _b_teams ORDER BY src_ligne""")
    trace("normalisation", "teams", _n(con, "teams"), t0, "fils de discussion via reponse_a")
    vals = ", ".join(f"('{k}', {v})" for k, v in PRG.items())
    con.execute(f"""CREATE OR REPLACE TABLE prg_fluides AS
        SELECT fluide, prg, 'data/documents/memo_fluides_frigorigenes_2026.md' AS src_fichier, 7 AS src_ligne
        FROM (VALUES {vals}) t(fluide, prg)""")


# --------------------------------------------------------------------------- clients / machines / contrats
def _clients(con, trace: _Traceur) -> None:
    t0 = time.perf_counter()
    con.execute(r"""CREATE OR REPLACE TABLE clients AS
    WITH u AS (
        SELECT id_client AS client_id, 'paris' AS site, raison_sociale AS nom, nullif(enseigne_groupe, '') AS enseigne,
               segment, adresse, code_postal, ville, regexp_replace(coalesce(siret, ''), '\s', '', 'g') AS siret_n,
               telephone, email, contact_principal AS contact, commercial_id AS commercial, statut = 'actif' AS actif,
               fr_date(date_creation) AS date_creation, CAST(NULL AS DOUBLE) AS encours_autorise, src_fichier, src_ligne
        FROM _b_clients_idf
        UNION ALL
        SELECT l."Code", 'lyon', l."Nom", NULL, coalesce(seg.segment, l."Catégorie"), l."Adresse 1", l."CP", l."Ville",
               regexp_replace(coalesce(l."Siret", ''), '\s', '', 'g'), l."Tél", NULL, NULL, l."Représentant",
               l."Actif" = 'Oui', fr_date(l."Date création"), fr_num(l."Encours autorisé"), l.src_fichier, l.src_ligne
        FROM _b_clients_lyon l
        LEFT JOIN (SELECT DISTINCT segment FROM _b_clients_idf) seg ON lower(seg.segment) = lower(l."Catégorie")
    ), k AS (
        SELECT *, CASE WHEN regexp_matches(siret_n, '^\d{14}$') THEN siret_n END AS siret,
               norm_txt(nom) || '|' || coalesce(code_postal, '') AS cle_nom FROM u
    ), g AS (
        SELECT *, coalesce('SIRET:' || siret, 'SIRET:' || max(siret) OVER (PARTITION BY cle_nom), 'NOM:' || cle_nom)
               AS groupe_id FROM k
    )
    SELECT client_id, site, nom, coalesce(enseigne, max(enseigne) OVER (PARTITION BY groupe_id)) AS enseigne,
           segment, adresse, code_postal, ville, siret, telephone, email, contact, commercial, actif, groupe_id,
           count(*) OVER (PARTITION BY groupe_id) AS nb_comptes_groupe,
           count(DISTINCT site) OVER (PARTITION BY groupe_id) > 1 AS doublon_paris_lyon,
           date_creation, encours_autorise, src_fichier, src_ligne
    FROM g ORDER BY site DESC, src_ligne""")
    nd = _v(con, "SELECT count(DISTINCT groupe_id) FROM clients WHERE nb_comptes_groupe > 1")
    npl = _v(con, "SELECT count(DISTINCT groupe_id) FROM clients WHERE doublon_paris_lyon")
    trace("normalisation", "clients", _n(con, "clients"), t0,
          f"Sellsy + EBP unifiés ; {nd} groupes de comptes en double (SIRET sans espaces, sinon nom + CP), "
          f"dont {npl} présents à Paris et à Lyon")


def _contrats(con, trace: _Traceur) -> None:
    t0 = time.perf_counter()
    con.execute("""CREATE OR REPLACE TABLE contrats AS
        SELECT contrat_id, client_ref AS client_id, CASE WHEN contrat_id LIKE 'CT-LY%' THEN 'lyon' ELSE 'paris' END AS site,
               formule, fr_date(date_debut) AS date_debut, reconduction, TRY_CAST(prix_annuel_ht AS DOUBLE) AS prix_annuel_ht,
               TRY_CAST(nb_equipements AS INTEGER) AS nb_equipements, fr_date(date_fin) AS date_fin, statut,
               fr_date(dernier_renouvellement) AS dernier_renouvellement, src_fichier, src_ligne
        FROM _b_contrats ORDER BY src_ligne""")
    trace("normalisation", "contrats", _n(con, "contrats"), t0, "Essentiel / Confort / Premium, dates typées")


def _machines(con, trace: _Traceur, dref: date) -> None:
    t0 = time.perf_counter()
    con.execute(f"""CREATE OR REPLACE TABLE machines AS
    WITH p AS (
        SELECT p.*, fr_num(p.charge_kg) AS charge, nullif(trim(p.fluide), '') AS fl,
               fr_date(p.dernier_controle_etancheite) AS dctl, fr_date(p.date_mise_en_service) AS mes
        FROM _b_parc p
    ), t AS (
        SELECT p.*, g.prg, round(p.charge * g.prg / 1000.0, 3) AS teq FROM p LEFT JOIN prg_fluides g ON g.fluide = p.fl
    ), f AS (
        SELECT t.*, CASE WHEN teq >= 50 THEN 6 WHEN teq >= 5 THEN 12 END AS freq FROM t
    )
    SELECT f.equipement_id, f.client_ref AS client_id, CASE f.agence WHEN 'Vénissieux' THEN 'lyon' ELSE 'paris' END AS site,
           f.type AS type_equipement, metier(f.type) AS metier, f.marque, f.modele, f.numero_serie, f.fl AS fluide,
           f.charge AS charge_kg, f.prg, f.teq AS teq_co2, f.freq AS frequence_controle_mois, f.dctl AS dernier_controle,
           CASE WHEN f.freq IS NOT NULL AND f.dctl IS NOT NULL THEN CAST(f.dctl + to_months(f.freq) AS DATE) END
               AS prochain_controle,
           (f.freq IS NOT NULL AND (f.dctl IS NULL OR f.dctl + to_months(f.freq) < DATE '{dref}')) AS controle_en_retard,
           f.mes AS date_mise_en_service, round(date_diff('day', f.mes, DATE '{dref}') / 365.25, 1) AS age_ans,
           f.vendu_par_brevane = 'oui' AS vendu_par_brevane, f.localisation AS emplacement,
           f.contrat_id, c.formule AS contrat_formule, c.statut AS contrat_statut,
           f.src_fichier, f.src_ligne
    FROM f LEFT JOIN contrats c ON c.contrat_id = f.contrat_id ORDER BY f.src_ligne""")
    sans_charge = _n(con, "machines", "charge_kg IS NULL")
    r404 = _n(con, "machines", "fluide = 'R404A'")
    trace("normalisation", "machines", _n(con, "machines"), t0,
          f"charge à virgule convertie, {sans_charge} charges absentes (NULL) ; t éq. CO2 = charge × PRG ÷ 1000 ; "
          f"{r404} machines au R404A")


# --------------------------------------------------------------------------- interventions
def _interventions(con, trace: _Traceur) -> None:
    t0 = time.perf_counter()
    brut_idf = _n(con, "_b_int_idf")
    con.execute(r"""CREATE OR REPLACE TEMP TABLE _int AS
    SELECT intervention_id, 'paris' AS site, client_ref AS client_id, CAST(NULL AS VARCHAR) AS client_nom_brut,
           nullif(equipement_id, '') AS equipement_id, CAST(NULL AS VARCHAR) AS materiel_texte, type, priorite,
           symptome_client AS symptome, technicien AS technicien_brut, fr_ts(date_demande) AS date_demande,
           CAST(fr_ts(debut_intervention) AS DATE) AS date_intervention, fr_ts(debut_intervention) AS debut_intervention,
           TRY_CAST(duree_sur_site_min AS INTEGER) AS duree_brute, TRY_CAST(trajet_min AS INTEGER) AS trajet_min,
           statut, resultat, code_panne, compte_rendu, rapport, nullif(intervention_origine, '') AS intervention_origine,
           nullif(contrat_id, '') AS contrat_id_saisi, canal, TRY_CAST(nb_equipements AS INTEGER) AS nb_equipements,
           CAST(NULL AS DATE) AS date_saisie, src_fichier, src_ligne
    FROM _b_int_idf
    QUALIFY row_number() OVER (PARTITION BY intervention_id ORDER BY src_ligne) = 1
    UNION ALL
    SELECT "N° bon", 'lyon', "Code client", nullif("Client", ''),
           CASE WHEN regexp_matches(coalesce("Matériel", ''), '^EQ-\d+$') THEN "Matériel" END,
           CASE WHEN NOT regexp_matches(coalesce("Matériel", ''), '^EQ-\d+$') THEN nullif("Matériel", '') END,
           CASE "Type" WHEN 'DEP' THEN 'depannage' WHEN 'RETOUR' THEN 'revisite' WHEN 'CTRL FLUIDE' THEN 'controle_etancheite'
                WHEN 'PREV' THEN 'preventive' WHEN 'INSTAL' THEN 'installation' WHEN 'VISITE' THEN 'visite_devis'
                ELSE lower("Type") END,
           nullif("Prio", ''), "Panne signalée", "Tech", fr_ts("Date demande"), fr_date("Date interv"), NULL,
           lyon_duree("Durée"), NULL,
           CASE "Etat" WHEN 'TERMINEE' THEN 'terminee' WHEN 'CLIENT ABSENT' THEN 'client_absent' WHEN 'ANNULEE' THEN 'annulee'
                ELSE lower("Etat") END,
           replace(nullif("Résultat", ''), ' ', '_'), NULL, "Observations", 'papier', NULL, NULL, "Canal", NULL,
           fr_date("Saisi le"), src_fichier, src_ligne
    FROM _b_int_lyon""")
    # type de machine : parc si identifiant EQ-, sinon déduit du texte libre
    con.execute("""CREATE OR REPLACE TEMP TABLE _int2 AS
    WITH uniq AS (
        SELECT client_id, type_equipement, CASE WHEN count(*) = 1 THEN min(equipement_id) END AS eq_unique
        FROM machines GROUP BY ALL
    )
    SELECT i.*, coalesce(m.type_equipement, type_depuis_texte(i.materiel_texte)) AS type_equipement,
           CASE WHEN i.equipement_id IS NULL THEN u.eq_unique END AS equipement_id_probable
    FROM _int i
    LEFT JOIN machines m ON m.equipement_id = i.equipement_id
    LEFT JOIN uniq u ON i.equipement_id IS NULL AND u.client_id = i.client_id
         AND u.type_equipement = type_depuis_texte(i.materiel_texte)""")
    # technicien lyonnais : initiales -> matricule (site, emploi, planning du jour, métier)
    con.execute("""CREATE OR REPLACE TEMP TABLE _tech AS
    WITH cand AS (
        SELECT i.intervention_id, s.matricule,
               (s.date_entree <= i.date_intervention AND (s.date_sortie IS NULL OR s.date_sortie >= i.date_intervention))
                   AS en_poste,
               coalesce(pl.statut = 'travail', false) AS au_planning,
               CASE metier(i.type_equipement) WHEN 'cuisine' THEN s.poste ILIKE '%cuisine%'
                    WHEN 'froid' THEN s.poste ILIKE '%frigoriste%' ELSE false END AS bon_metier
        FROM _int2 i
        JOIN salaries s ON s.initiales = i.technicien_brut AND s.site = 'Vénissieux'
             AND s.service IN ('Technique', 'Installation')
        LEFT JOIN planning pl ON pl.matricule = s.matricule AND pl.date = i.date_intervention
        WHERE i.site = 'lyon'
    ), sc AS (
        SELECT *, 4 * en_poste::INT + 2 * au_planning::INT + bon_metier::INT AS score FROM cand
    ), sc2 AS (
        SELECT *, max(score) OVER (PARTITION BY intervention_id) AS best FROM sc
    )
    SELECT intervention_id, list(matricule ORDER BY matricule) AS candidats, count(*) AS n,
           count(*) FILTER (WHERE score = best) AS n_best, min(matricule) FILTER (WHERE score = best) AS choisi,
           count(*) FILTER (WHERE en_poste) AS n_poste, count(*) FILTER (WHERE en_poste AND au_planning) AS n_planning
    FROM sc2 GROUP BY intervention_id""")
    # contrat actif à la date de la demande (logique a1_billing : premier contrat du client couvrant la date)
    con.execute("""CREATE OR REPLACE TEMP TABLE _formule AS
    SELECT i.intervention_id, arg_min(c.contrat_id, c.src_ligne) AS contrat_id, arg_min(c.formule, c.src_ligne) AS formule
    FROM _int2 i JOIN contrats c ON c.client_id = i.client_id
         AND CAST(c.date_debut AS TIMESTAMP) <= coalesce(i.date_demande, i.date_intervention)
         AND CAST(coalesce(c.date_fin, DATE '2099-01-01') AS TIMESTAMP) >= coalesce(i.date_demande, i.date_intervention)
    GROUP BY i.intervention_id""")
    con.execute("""CREATE OR REPLACE TABLE interventions AS
    SELECT i.intervention_id, i.site, i.client_id, coalesce(i.client_nom_brut, cl.nom) AS client_nom,
           i.equipement_id, i.materiel_texte, i.equipement_id_probable, i.type_equipement, i.type, i.priorite, i.symptome,
           i.technicien_brut,
           CASE WHEN i.site = 'paris' THEN i.technicien_brut WHEN t.n_best = 1 THEN t.choisi END AS technicien_id,
           coalesce(t.n > 1, false) AS technicien_ambigu, t.candidats AS technicien_candidats,
           CASE WHEN i.site = 'paris' THEN 'matricule'
                WHEN t.n IS NULL THEN 'initiales inconnues'
                WHEN t.n = 1 THEN 'initiales uniques'
                WHEN t.n_best > 1 THEN 'initiales ambiguës, non résolu'
                WHEN t.n_poste = 1 THEN 'initiales partagées, départagé par les dates d''emploi'
                WHEN t.n_planning = 1 THEN 'initiales partagées, départagé par le planning du jour'
                ELSE 'initiales partagées, départagé par le métier (type de machine)' END AS technicien_resolution,
           i.date_demande, i.date_intervention, i.debut_intervention,
           CASE WHEN i.duree_brute >= 0 THEN i.duree_brute END AS duree_min, i.duree_brute,
           abs(i.duree_brute) AS duree_facturable, i.trajet_min,
           i.statut, i.resultat, i.code_panne, i.compte_rendu, i.rapport, i.intervention_origine,
           coalesce(f.formule, 'HORS CONTRAT') AS formule_a_date, f.contrat_id AS contrat_id_a_date, i.contrat_id_saisi,
           i.canal, i.nb_equipements, i.date_saisie, i.src_fichier, i.src_ligne
    FROM _int2 i
    LEFT JOIN _tech t ON t.intervention_id = i.intervention_id
    LEFT JOIN _formule f ON f.intervention_id = i.intervention_id
    LEFT JOIN clients cl ON cl.client_id = i.client_id
    ORDER BY i.site DESC, i.src_ligne""")
    n = _n(con, "interventions")
    nb_dup = brut_idf - _n(con, "interventions", "site = 'paris'")
    neg = _n(con, "interventions", "duree_brute < 0")
    amb = _n(con, "interventions", "technicien_ambigu")
    amb_ok = _n(con, "interventions", "technicien_ambigu AND technicien_id IS NOT NULL")
    trace("normalisation", "interventions", n, t0,
          f"Paris + Lyon unifiés ; {nb_dup} doublons Paris retirés ; {neg} durées négatives -> NULL ; "
          f"durées '1h16' converties ; {amb} bons à initiales partagées dont {amb_ok} résolus ; "
          f"formule du contrat actif à la date de la demande")


def _factures(con, trace: _Traceur) -> None:
    t0 = time.perf_counter()
    con.execute("""CREATE OR REPLACE TABLE factures AS
    SELECT numero AS facture_id, 'paris' AS site, client_ref AS client_id, nullif(client_libelle, '') AS client_libelle,
           lower(nature) AS nature, nullif(intervention_id, '') AS intervention_id,
           CASE WHEN nullif(intervention_id, '') IS NOT NULL THEN 'reference' END AS rapprochement,
           CAST(NULL AS BOOLEAN) AS rapprochement_montant_exact,
           nullif(contrat_id, '') AS contrat_id, TRY_CAST(montant_ht AS DOUBLE) AS montant_ht, TRY_CAST(tva AS DOUBLE) AS tva,
           TRY_CAST(montant_ttc AS DOUBLE) AS montant_ttc, fr_date(date_facture) AS date_facture,
           fr_date(date_echeance) AS date_echeance, fr_date(date_reglement) AS date_reglement,
           TRY_CAST(nb_relances AS INTEGER) AS nb_relances, src_fichier, src_ligne
    FROM _b_factures_idf
    UNION ALL
    SELECT "N° pièce", 'lyon', "Code client", NULL, lower("Nature"), nullif("Réf. bon", ''),
           CASE WHEN nullif("Réf. bon", '') IS NOT NULL THEN 'reference' END, NULL, NULL,
           fr_num("Total HT"), round(fr_num("Total TTC") - fr_num("Total HT"), 2), fr_num("Total TTC"), fr_date("Date"),
           fr_date("Echéance"), fr_date("Réglée le"), coalesce(TRY_CAST("Relances" AS INTEGER), 0), src_fichier, src_ligne
    FROM _b_factures_lyon
    ORDER BY site DESC, src_ligne""")
    sans = _n(con, "factures", "site = 'lyon' AND nature = 'intervention' AND intervention_id IS NULL")
    trace("normalisation", "factures", _n(con, "factures"), t0,
          f"Sage + EBP unifiés, montants '1 140,00' convertis ; {sans} factures lyonnaises sans numéro de bon")


def _pieces(con, trace: _Traceur) -> None:
    t0 = time.perf_counter()
    con.execute(f"""CREATE OR REPLACE TABLE pieces_posees AS
    SELECT p.intervention_id, p.ref_piece, TRY_CAST(p.quantite AS INTEGER) AS quantite, 'table' AS source, p.origine,
           c.prix_vente_ht, c.prix_achat_ht, c.libelle AS designation, p.src_fichier, p.src_ligne
    FROM _b_pieces p LEFT JOIN catalogue c ON c.ref = p.ref_piece
    UNION ALL
    SELECT x.intervention_id, x.ref, 1, 'texte_libre', NULL, c.prix_vente_ht, c.prix_achat_ht, c.libelle,
           x.src_fichier, x.src_ligne
    FROM (SELECT intervention_id, unnest(regexp_extract_all(compte_rendu, '{REF_PIECE}', 1)) AS ref, src_fichier, src_ligne
          FROM interventions
          WHERE site = 'lyon' AND resultat = 'resolu'
            AND intervention_id NOT IN (SELECT intervention_id FROM _b_pieces)) x
    JOIN catalogue c ON c.ref = x.ref
    ORDER BY source, src_fichier, src_ligne""")
    txt = _n(con, "pieces_posees", "source = 'texte_libre'")
    trace("normalisation", "pieces_posees", _n(con, "pieces_posees"), t0,
          f"{txt} pièces lyonnaises retrouvées dans le texte libre des observations (bons 'résolu' seulement)")


# --------------------------------------------------------------------------- règles + rapprochement
def _facturation(con, trace: _Traceur, dref: date, tmp_dir: Path) -> None:
    t0 = time.perf_counter()
    # Boucle Python sur les règles pures (les UDF natives DuckDB 2.0 exigent numpy, absent ici).
    rows = con.execute("""
        WITH pj AS (
            SELECT intervention_id,
                   CAST(to_json(list({'ref_piece': ref_piece, 'designation': designation, 'quantite': quantite,
                                      'prix_vente_ht': prix_vente_ht} ORDER BY src_ligne)) AS VARCHAR) AS pieces_json,
                   min(source) AS pieces_source
            FROM pieces_posees GROUP BY intervention_id
        )
        SELECT i.intervention_id, i.site, i.type, i.formule_a_date, i.duree_facturable, pj.pieces_json, i.statut,
               pj.pieces_source
        FROM interventions i LEFT JOIN pj USING (intervention_id)
        WHERE i.statut IN ('terminee', 'client_absent')""").fetchall()
    fichier = Path(tmp_dir) / f"_calc-{os.getpid()}.jsonl"
    with open(fichier, "w", encoding="utf-8") as out:
        for iid, site, typ, formule, duree, pieces_json, statut, src in rows:
            pieces = json.loads(pieces_json) if pieces_json else []
            d = R.facturation_attendue(site, typ, formule, duree, pieces, statut).en_dict()
            out.write(json.dumps({
                "intervention_id": iid, "pieces_source": src, "total": d["total"], "deplacement": d["deplacement"],
                "main_oeuvre_h": d["main_oeuvre_h"], "main_oeuvre": d["main_oeuvre"], "pieces": d["pieces"],
                "controle": d["controle"], "regle": d["regle"],
                "detail": json.dumps(d["lignes"], ensure_ascii=False)}, ensure_ascii=False) + "\n")
    con.execute(f"""CREATE OR REPLACE TEMP TABLE _calc AS SELECT * FROM read_json('{_q(str(fichier))}',
        format='newline_delimited', columns={{intervention_id: 'VARCHAR', pieces_source: 'VARCHAR', total: 'DOUBLE',
        deplacement: 'DOUBLE', main_oeuvre_h: 'DOUBLE', main_oeuvre: 'DOUBLE', pieces: 'DOUBLE', controle: 'DOUBLE',
        regle: 'VARCHAR', detail: 'VARCHAR'}})""")
    fichier.unlink(missing_ok=True)
    trace("regles", "facturation attendue", _n(con, "_calc"), t0,
          "grille 2026 + formule du contrat à date : déplacement, main-d'œuvre à la demi-heure (1 h min), pièces")

    # Rapprochement des factures lyonnaises sans numéro de bon (logique a2_expected)
    t0 = time.perf_counter()
    con.execute("""CREATE OR REPLACE TEMP TABLE _rappro AS
    WITH un AS (
        SELECT * FROM factures WHERE site = 'lyon' AND nature = 'intervention' AND intervention_id IS NULL
    ), cand AS (
        SELECT i.intervention_id, i.client_id, i.date_intervention, c.total AS attendu, i.src_ligne
        FROM interventions i JOIN _calc c USING (intervention_id)
        WHERE i.site = 'lyon' AND i.statut = 'terminee' AND c.total > 0
          AND i.intervention_id NOT IN (SELECT intervention_id FROM factures WHERE intervention_id IS NOT NULL)
    ), m AS (
        SELECT un.facture_id, un.src_ligne AS f_ligne, cand.intervention_id, cand.src_ligne AS i_ligne,
               date_diff('day', cand.date_intervention, un.date_facture) AS ecart_jours,
               abs(un.montant_ht - cand.attendu) < 0.05 AS montant_exact
        FROM un JOIN cand ON cand.client_id = un.client_id
    ), a AS (
        SELECT * FROM m WHERE ecart_jours BETWEEN 0 AND 90
        QUALIFY row_number() OVER (PARTITION BY facture_id ORDER BY montant_exact DESC, ecart_jours, i_ligne) = 1
    )
    SELECT * FROM a
    QUALIFY row_number() OVER (PARTITION BY intervention_id ORDER BY montant_exact DESC, ecart_jours, f_ligne) = 1""")
    con.execute("""UPDATE factures SET intervention_id = r.intervention_id, rapprochement = 'client_date_montant',
                          rapprochement_montant_exact = r.montant_exact
                   FROM _rappro r WHERE factures.facture_id = r.facture_id""")
    n_un = _n(con, "factures", "site = 'lyon' AND nature = 'intervention' AND rapprochement IS DISTINCT FROM 'reference'")
    n_r = _n(con, "_rappro")
    n_ex = _n(con, "_rappro", "montant_exact")
    trace("rapprochement", "factures", n_r, t0,
          f"{n_r} des {n_un} factures lyonnaises sans bon rattachées (même client, 0 à 90 jours après la visite), "
          f"dont {n_ex} au centime près")

    t0 = time.perf_counter()
    con.execute(f"""CREATE OR REPLACE TABLE facturation AS
    WITH f AS (
        SELECT intervention_id, count(*) AS nb_factures, round(sum(montant_ht), 2) AS ht,
               arg_min(facture_id, date_facture) AS facture_id,
               CASE WHEN bool_or(rapprochement = 'reference') THEN 'reference' ELSE 'client_date_montant' END AS par,
               round(sum(montant_ht) FILTER (WHERE rapprochement = 'reference'), 2) AS ht_ref
        FROM factures WHERE intervention_id IS NOT NULL GROUP BY intervention_id
    )
    SELECT i.intervention_id, i.site, i.client_id, i.type, i.statut, i.formule_a_date, i.date_intervention,
           i.technicien_id, i.duree_facturable,
           c.total AS montant_attendu_ht, c.deplacement, c.main_oeuvre_h, c.main_oeuvre, c.pieces, c.controle,
           c.pieces_source, c.regle, c.detail,
           f.intervention_id IS NOT NULL AS facturee, f.par AS facturee_par, f.facture_id, coalesce(f.nb_factures, 0)
               AS nb_factures, coalesce(f.ht, 0) AS montant_facture_ht, coalesce(f.ht_ref, 0) AS montant_facture_ref_ht,
           round(coalesce(f.ht, 0) - c.total, 2) AS ecart,
           (c.total > 0 AND f.intervention_id IS NULL
            AND i.date_intervention BETWEEN DATE '{dref}' - INTERVAL {R.DELAI_FACTURATION_JOURS} DAY AND DATE '{dref}')
               AS encore_facturable,
           CAST(i.date_intervention + INTERVAL {R.DELAI_FACTURATION_JOURS} DAY AS DATE) AS date_limite_facturation,
           CASE
             WHEN c.total > 0 AND f.intervention_id IS NULL
                  AND i.date_intervention >= DATE '{dref}' - INTERVAL {R.DELAI_FACTURATION_JOURS} DAY
                  THEN 'encore_facturable'
             WHEN c.total > 0 AND f.intervention_id IS NULL THEN 'jamais_facturee'
             WHEN f.par = 'reference' AND i.formule_a_date <> 'HORS CONTRAT' AND f.ht_ref - c.total > 0.05
                  THEN 'facturee_a_tort_contrat'
             WHEN f.par = 'reference' AND c.pieces_source = 'texte_libre' AND f.ht_ref - c.total < -0.05
                  THEN 'pieces_non_facturees'
             WHEN f.intervention_id IS NOT NULL AND f.ht - c.total < -0.05 THEN 'sous_facturee'
             WHEN f.intervention_id IS NOT NULL AND f.ht - c.total > 0.05 THEN 'sur_facturee'
           END AS anomalie,
           i.src_fichier, i.src_ligne
    FROM interventions i JOIN _calc c USING (intervention_id)
    LEFT JOIN f ON f.intervention_id = i.intervention_id
    ORDER BY i.site DESC, i.src_ligne""")
    n_ef, eur = con.execute(
        "SELECT count(*), coalesce(sum(montant_attendu_ht), 0) FROM facturation WHERE encore_facturable").fetchall()[0]
    trace("regles", "facturation", _n(con, "facturation"), t0,
          f"{n_ef} interventions encore facturables au {dref:%d/%m/%Y} ({_fmt(eur)} € HT), "
          f"délai de {R.DELAI_FACTURATION_JOURS // 7} semaines")


# --------------------------------------------------------------------------- point d'entrée
def construire(chemin_db: str, dossier_data: str = "data", date_reference: date = DATE_REFERENCE,
               tracer: Callable[[dict], None] | None = None) -> dict:
    """Construit le socle DuckDB `chemin_db` à partir des fichiers bruts de `dossier_data`.

    Écrit d'abord un fichier temporaire puis le renomme : les lecteurs du socle précédent ne voient
    jamais un fichier à moitié construit. Retourne {"tables": {nom: lignes}, "duree_s": ..., ...}.
    """
    debut = time.perf_counter()
    dossier = Path(dossier_data)
    if not dossier.is_absolute() and not dossier.exists():
        dossier = RACINE / dossier_data
    dossier = dossier.resolve()
    cible = Path(chemin_db)
    cible.parent.mkdir(parents=True, exist_ok=True)
    tmp = cible.with_name(cible.name + f".tmp-{os.getpid()}")
    for p in (tmp, Path(str(tmp) + ".wal")):
        p.unlink(missing_ok=True)
    trace = _Traceur(tracer)
    con = duckdb.connect(str(tmp))
    try:
        con.execute(MACROS)
        _lire(con, dossier, trace)
        _simples(con, trace)
        _clients(con, trace)
        _contrats(con, trace)
        _machines(con, trace, date_reference)
        _interventions(con, trace)
        _factures(con, trace)
        _pieces(con, trace)
        _facturation(con, trace, date_reference, cible.parent)
        lignes = {t: _n(con, t) for t in TABLES if t != "socle_meta"}
        duree = round(time.perf_counter() - debut, 2)
        construit_le = datetime.now().replace(microsecond=0)
        vals = ", ".join(f"('{t}', {n})" for t, n in lignes.items())
        con.execute(f"""CREATE OR REPLACE TABLE socle_meta AS
            SELECT objet, CAST(lignes AS BIGINT) AS lignes, DATE '{date_reference}' AS date_reference,
                   TIMESTAMP '{construit_le}' AS construit_le, CAST({duree} AS DOUBLE) AS duree_construction_s
            FROM (VALUES {vals}) t(objet, lignes)""")
        con.execute("CHECKPOINT")
    finally:
        con.close()
    os.replace(tmp, cible)
    Path(str(tmp) + ".wal").unlink(missing_ok=True)
    return {"chemin": str(cible), "date_reference": date_reference.isoformat(), "duree_s": duree,
            "construit_le": construit_le.isoformat(), "tables": lignes, "traces": trace.evenements}


ENTETE_VUES = """# Socle Radar — contrat des tables

Généré par `uv run python -m radar.socle.construire --vues` (colonnes et types : `DESCRIBE`).
Ouvrir : `from radar.socle import connexion; con = connexion()` (lecture seule ; `var/socle.duckdb` ou
`$RADAR_SOCLE`). Date de référence : 1er décembre 2026 (`socle_meta`). Sites : `'paris'` | `'lyon'`.
Toutes les tables ont `src_fichier` + `src_ligne` (ligne du fichier brut, en-tête = 1 ; JSONL : 1re ligne = 1) :
c'est la preuve à citer.

## Pièges traités

- Lyon : `;`, BOM, décimales à virgule, dates `13/07/22` / `13/07/2022`, durées `1h16` : tout est typé ici.
- `interventions` : 326 doublons Paris retirés. Durée négative : `duree_min` NULL, `duree_brute` garde la saisie,
  `duree_facturable` = |durée| (les factures réelles confirment un signe inversé). `formule_a_date` = contrat
  actif à la date de la DEMANDE (logique a1). Lyon : `equipement_id` NULL si texte libre ; `type_equipement`
  est alors déduit du texte et `equipement_id_probable` = la seule machine de ce type chez le client.
- Techniciens lyonnais : initiales → matricule (site, dates d'emploi, planning du jour, puis métier vs type de
  machine). DDE souvent non résolu (deux frigoristes) : `technicien_id` NULL, voir `technicien_candidats`.
- `pieces_posees` : à Lyon, si le bon n'a rien dans pieces_utilisees, réf. du texte libre (bons `resolu`
  seulement, réf. au catalogue) → `source='texte_libre'`. Dans un bon « pièce à commander », la réf. citée est la
  pièce manquante : jamais comptée.
- `factures` : 1 721 factures lyonnaises sans bon, 1 582 rattachées (même client, 0-90 j, montant)
  → `rapprochement='client_date_montant'`. `facturation.facturee` les inclut ; `ecart` = facturé − attendu ;
  `anomalie` ∈ encore_facturable | jamais_facturee | facturee_a_tort_contrat | pieces_non_facturees |
  sous_facturee | sur_facturee. Novembre 2026 n'est pas fini de facturer : encore facturable, pas perdu.
- `clients.groupe_id` relie les doublons (SIRET sans espaces, sinon nom normalisé + CP). `machines.charge_kg`
  NULL sur une bonne partie de Lyon : `teq_co2` et `frequence_controle_mois` alors NULL.

## Tables
"""


def ecrire_vues(chemin_db: str, chemin_md: str | Path = RACINE / "radar" / "socle" / "VUES.md") -> None:
    """Régénère VUES.md (colonnes et types exacts, via DESCRIBE)."""
    con = duckdb.connect(chemin_db, read_only=True)
    lignes = dict(con.execute("SELECT objet, lignes FROM socle_meta").fetchall())
    out = [ENTETE_VUES]
    for t in TABLES:
        cols = con.execute(f"DESCRIBE {t}").fetchall()
        out.append(f"### `{t}` — {lignes.get(t, _n(con, t)):,} lignes".replace(",", " "))
        out.append("")
        out.append(" · ".join(f"`{c[0]}` {c[1]}" for c in cols))
        out.append("")
    con.close()
    Path(chemin_md).write_text("\n".join(out), encoding="utf-8")


def _principal(argv: list[str]) -> int:
    chemin = chemin_socle()

    def afficher(ev: dict) -> None:
        print(f"[{ev['etape']:<13}] {ev['objet']:<45} {ev['lignes']:>7} lignes {ev['duree_ms']:>8.0f} ms  {ev['detail']}",
              flush=True)

    res = construire(chemin, tracer=afficher)
    print(f"Socle écrit : {res['chemin']} en {res['duree_s']} s")
    if "--vues" in argv:
        ecrire_vues(chemin)
        print("VUES.md régénéré")
    print(json.dumps(res["tables"], ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(_principal(sys.argv[1:]))
