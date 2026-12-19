"""Règles de facturation Brévane 2026 — fonctions pures.

Sources : `data/documents/grille_tarifaire_2026.md` (tarifs hors contrat) et
`data/documents/conditions_contrats_2026.md` (ce que couvre chaque formule).

- Hors contrat : déplacement (79 € Paris / 69 € Lyon) + main-d'œuvre (92 / 86 € de l'heure, par
  demi-heure entamée, 1 h minimum) + pièces au prix de vente du catalogue.
- Essentiel : main-d'œuvre + pièces. Confort : pièces seules. Premium : rien.
- Retour (revisite) : jamais de déplacement ; main-d'œuvre seulement hors contrat ; pièces hors Premium.
- Contrôle d'étanchéité : inclus sous contrat, forfait hors contrat (145 / 135 €).
- Client absent : déplacement facturé hors contrat (sauf retour, où le déplacement n'est jamais refacturé).
- Préventive, installation (facturée à part), visite avant devis (offerte) : rien à facturer ici.
- Un rapport non facturé 6 semaines après l'intervention ne l'est jamais (`DELAI_FACTURATION_JOURS`).

Chaque calcul rend le détail ligne par ligne : c'est le brouillon de facture.
"""

from __future__ import annotations

import json
import math
from dataclasses import asdict, dataclass, field
from datetime import date, timedelta

GRILLE_2026: dict[str, dict[str, float]] = {
    "paris": {"deplacement": 79.0, "main_oeuvre_h": 92.0, "controle_etancheite": 145.0},
    "lyon": {"deplacement": 69.0, "main_oeuvre_h": 86.0, "controle_etancheite": 135.0},
}
FORMULES = ("HORS CONTRAT", "Essentiel", "Confort", "Premium")
DELAI_FACTURATION_JOURS = 42  # 6 semaines


@dataclass(frozen=True)
class Ligne:
    code: str  # deplacement | main_oeuvre | piece | controle_etancheite
    libelle: str
    quantite: float
    prix_unitaire: float
    montant: float


@dataclass
class Calcul:
    """Résultat d'un calcul de facturation attendue."""

    lignes: list[Ligne] = field(default_factory=list)
    regle: str = ""  # explication courte, en français
    heures: float = 0.0  # heures de main-d'œuvre facturables (même si non facturées)

    @property
    def total(self) -> float:
        return round(sum(li.montant for li in self.lignes), 2)

    def somme(self, code: str) -> float:
        return round(sum(li.montant for li in self.lignes if li.code == code), 2)

    @property
    def deplacement(self) -> float:
        return self.somme("deplacement")

    @property
    def main_oeuvre(self) -> float:
        return self.somme("main_oeuvre")

    @property
    def pieces(self) -> float:
        return self.somme("piece")

    @property
    def main_oeuvre_h(self) -> float:
        return sum(li.quantite for li in self.lignes if li.code == "main_oeuvre")

    def en_dict(self) -> dict:
        return {
            "total": self.total,
            "deplacement": self.deplacement,
            "main_oeuvre_h": self.main_oeuvre_h,
            "main_oeuvre": self.main_oeuvre,
            "pieces": self.pieces,
            "controle": self.somme("controle_etancheite"),
            "regle": self.regle,
            "lignes": [asdict(li) for li in self.lignes],
        }


def heures_facturables(duree_min: float | None) -> float:
    """Heures de main-d'œuvre : demi-heure entamée, 1 h minimum.

    Durée absente ou négative (saisie erronée) : on facture le minimum, 1 h.
    >>> heures_facturables(18), heures_facturables(61), heures_facturables(90), heures_facturables(None)
    (1.0, 1.5, 1.5, 1.0)
    """
    if duree_min is None or (isinstance(duree_min, float) and math.isnan(duree_min)) or duree_min <= 0:
        return 1.0
    return max(1.0, math.ceil(duree_min / 30.0) * 0.5)


def _site(site: str) -> str:
    s = (site or "").lower()
    if s in ("paris", "idf", "gennevilliers"):
        return "paris"
    if s in ("lyon", "ly", "vénissieux", "venissieux"):
        return "lyon"
    raise ValueError(f"site inconnu : {site!r}")


def _formule(formule: str | None) -> str:
    return formule if formule in FORMULES else "HORS CONTRAT"


def lignes_pieces(pieces: list[dict] | None) -> list[Ligne]:
    """Pièces au prix de vente catalogue. `pieces` : [{ref_piece, designation, quantite, prix_vente_ht}].

    Une pièce sans prix catalogue est ignorée (on ne facture pas ce qu'on ne sait pas chiffrer).
    """
    out = []
    for p in pieces or []:
        prix = p.get("prix_vente_ht")
        if prix is None:
            continue
        q = float(p.get("quantite") or 1)
        lib = f"Pièce {p.get('ref_piece')}" + (f" — {p['designation']}" if p.get("designation") else "")
        out.append(Ligne("piece", lib, q, float(prix), round(q * float(prix), 2)))
    return out


def facturation_attendue(
    site: str,
    type_intervention: str,
    formule: str | None,
    duree_min: float | None,
    pieces: list[dict] | None = None,
    statut: str = "terminee",
) -> Calcul:
    """Ce que l'intervention aurait dû facturer, ligne par ligne.

    site : 'paris' | 'lyon' ; type_intervention : depannage, revisite, controle_etancheite,
    preventive, installation, visite_devis ; formule : contrat actif à la date de la visite
    ('HORS CONTRAT', 'Essentiel', 'Confort', 'Premium') ; statut : terminee | client_absent | annulee.
    """
    g = GRILLE_2026[_site(site)]
    f = _formule(formule)
    hc = f == "HORS CONTRAT"
    h = heures_facturables(duree_min)
    c = Calcul(heures=h)
    dep = Ligne("deplacement", "Déplacement (forfait)", 1, g["deplacement"], g["deplacement"])
    mo = Ligne("main_oeuvre", f"Main-d'œuvre ({h:g} h)", h, g["main_oeuvre_h"], round(h * g["main_oeuvre_h"], 2))

    if statut == "annulee":
        c.regle = "Intervention annulée : rien à facturer."
        return c
    if statut == "client_absent":
        if hc and type_intervention not in ("revisite", "visite_devis"):
            c.lignes = [dep]
            c.regle = "Client absent hors contrat : déplacement facturé."
        else:
            c.regle = "Client absent : rien à facturer (sous contrat, retour ou visite avant devis)."
        return c

    t = type_intervention
    if t == "depannage":
        if hc:
            c.lignes = [dep, mo, *lignes_pieces(pieces)]
            c.regle = "Dépannage hors contrat : déplacement + main-d'œuvre + pièces."
        elif f == "Essentiel":
            c.lignes = [mo, *lignes_pieces(pieces)]
            c.regle = "Dépannage sous contrat Essentiel : main-d'œuvre + pièces."
        elif f == "Confort":
            c.lignes = lignes_pieces(pieces)
            c.regle = "Dépannage sous contrat Confort : pièces seules."
        else:
            c.regle = "Dépannage sous contrat Premium : tout est inclus."
    elif t == "revisite":
        if hc:
            c.lignes = [mo, *lignes_pieces(pieces)]
            c.regle = "Retour hors contrat : main-d'œuvre + pièces, déplacement jamais refacturé."
        elif f in ("Essentiel", "Confort"):
            c.lignes = lignes_pieces(pieces)
            c.regle = f"Retour sous contrat {f} : pièces seules."
        else:
            c.regle = "Retour sous contrat Premium : tout est inclus."
    elif t == "controle_etancheite":
        if hc:
            ctl = g["controle_etancheite"]
            c.lignes = [Ligne("controle_etancheite", "Contrôle d'étanchéité réglementaire (forfait)", 1, ctl, ctl)]
            c.regle = "Contrôle d'étanchéité hors contrat : forfait."
        else:
            c.regle = "Contrôle d'étanchéité : inclus dans le contrat."
    else:
        c.regle = {
            "preventive": "Visite préventive : couverte par le contrat.",
            "installation": "Installation : facturée à part (devis).",
            "visite_devis": "Visite avant devis : offerte.",
        }.get(t, f"Type {t!r} : pas de règle de facturation à l'intervention.")
    return c


def date_limite_facturation(date_intervention: date | None) -> date | None:
    """Dernier jour où l'intervention peut encore être facturée (6 semaines)."""
    return None if date_intervention is None else date_intervention + timedelta(days=DELAI_FACTURATION_JOURS)


def encore_facturable(
    montant_attendu: float, facturee: bool, date_intervention: date | None, date_reference: date
) -> bool:
    """Attendu > 0, jamais facturée, et intervention dans les 6 semaines avant la date de référence."""
    if montant_attendu <= 0 or facturee or date_intervention is None:
        return False
    return date_reference - timedelta(days=DELAI_FACTURATION_JOURS) <= date_intervention <= date_reference


def facturation_attendue_json(site, type_intervention, formule, duree_min, pieces_json, statut) -> str:
    """Adaptateur pour UDF DuckDB : pièces en JSON, résultat (total + détail) en JSON."""
    pieces = json.loads(pieces_json) if pieces_json else []
    return json.dumps(
        facturation_attendue(site, type_intervention, formule, duree_min, pieces, statut or "terminee").en_dict(),
        ensure_ascii=False,
    )
