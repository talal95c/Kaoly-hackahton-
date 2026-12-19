"""Le routeur de modèles.

Chaque module déclare un niveau de rédaction dans son manifeste ; le routeur choisit le modèle :
- « masse » : un modèle rapide et peu cher pour les documents courts et nombreux (relances) ;
- « argumente » : un modèle fort pour les documents qui doivent convaincre (devis R404A, litiges).
Le client est une interface : brancher un autre fournisseur est un changement de configuration.
"""

from __future__ import annotations

import os
import time
from dataclasses import dataclass
from typing import Protocol

from radar import config

# Tarifs publics en dollars par million de jetons (entrée, sortie), dans tarifs.json avec leur source.
# Un modèle absent du fichier a un coût « non mesuré » (None), jamais 0.
TARIFS_USD_PAR_MILLION: dict[str, tuple[float, float]] = {}
USD_EN_EUR = float(os.environ.get("RADAR_USD_EUR", "0.92"))


def _charger_tarifs() -> None:
    """Les tarifs vivent dans un fichier de configuration versionné, pas dans le code."""
    import json
    from pathlib import Path

    chemin = Path(__file__).with_name("tarifs.json")
    if chemin.exists():
        for modele, t in json.loads(chemin.read_text(encoding="utf-8")).get("modeles", {}).items():
            TARIFS_USD_PAR_MILLION[modele] = (float(t["entree"]), float(t["sortie"]))


_charger_tarifs()


@dataclass
class ReponseIA:
    texte: str
    modele: str
    jetons_entree: int
    jetons_sortie: int
    duree_ms: int

    @property
    def cout_eur(self) -> float | None:
        if self.modele not in TARIFS_USD_PAR_MILLION:
            return None
        entree, sortie = TARIFS_USD_PAR_MILLION[self.modele]
        return round((self.jetons_entree * entree + self.jetons_sortie * sortie) / 1_000_000 * USD_EN_EUR, 6)


class QuotaAtteint(Exception):
    """Le fournisseur refuse (429) ou le plafond quotidien de Radar est atteint."""


class ClientIA(Protocol):
    def generer(self, modele: str, systeme: str, contenu: str) -> ReponseIA: ...


class ClientGemini:
    """Client de l'API Gemini (Google AI Studio), SDK google-genai. Sortie JSON imposée."""

    def __init__(self, cle: str):
        from google import genai

        from google.genai import types

        self._client = genai.Client(api_key=cle, http_options=types.HttpOptions(timeout=config.DELAI_IA_S * 1000))

    def generer(self, modele: str, systeme: str, contenu: str) -> ReponseIA:
        from google.genai import errors, types

        debut = time.monotonic()
        try:
            r = self._client.models.generate_content(
                model=modele,
                contents=contenu,
                config=types.GenerateContentConfig(
                    system_instruction=systeme,
                    response_mime_type="application/json",
                    response_schema={
                        "type": "OBJECT",
                        "properties": {"objet": {"type": "STRING"}, "corps": {"type": "STRING"}},
                        "required": ["objet", "corps"],
                    },
                    temperature=0.4,
                ),
            )
        except errors.APIError as e:  # 429 : quota par minute ou par jour
            if getattr(e, "code", None) == 429:
                raise QuotaAtteint("quota du fournisseur atteint") from e
            raise
        usage = r.usage_metadata
        return ReponseIA(
            texte=r.text or "",
            modele=modele,
            jetons_entree=(usage.prompt_token_count or 0) if usage else 0,
            jetons_sortie=((usage.candidates_token_count or 0) + (getattr(usage, "thoughts_token_count", 0) or 0)) if usage else 0,
            duree_ms=int((time.monotonic() - debut) * 1000),
        )


def modele_pour(niveau: str) -> str:
    return config.MODELES[niveau]


_client: ClientIA | None = None


def client() -> ClientIA | None:
    """Le client configuré, ou None si aucune clé n'est posée (les gabarits prennent alors le relais)."""
    global _client
    if _client is None:
        cle = os.environ.get("GEMINI_API_KEY")
        if cle:
            _client = ClientGemini(cle)
    return _client


def ia_disponible() -> bool:
    return bool(os.environ.get("GEMINI_API_KEY"))
