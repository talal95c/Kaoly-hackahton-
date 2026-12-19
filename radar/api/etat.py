"""L'état partagé de l'API : la connexion au socle (lecture seule), le journal, les exécutions en cours."""

from __future__ import annotations

import json
import threading
import time
from datetime import UTC, datetime
from pathlib import Path

import duckdb

from radar import config
from radar.contrats import Action, Execution
from radar.journal import Journal
from radar.registre.execution import executer


class Etat:
    def __init__(self) -> None:
        self.journal = Journal(config.CHEMIN_JOURNAL)
        self._verrou = threading.Lock()
        self._chemin = Path(config.CHEMIN_SOCLE)
        if not self._chemin.exists():
            # Normalement construit à la fabrication de l'image ; sinon on le construit au démarrage.
            executer(self._chemin, declencheur="démarrage du service")
        self._con = duckdb.connect(str(self._chemin), read_only=True)
        self.flux: dict[str, dict] = {}
        self._derniere_relance = 0.0
        self._precedent: Path | None = None
        self._charger_brouillons()

    # ---------- socle ----------
    def curseur(self) -> duckdb.DuckDBPyConnection:
        with self._verrou:
            return self._con.cursor()

    def action(self, action_id: str) -> Action | None:
        ligne = self.curseur().execute("SELECT json FROM actions WHERE id = ?", [action_id]).fetchone()
        if ligne:
            return Action.model_validate_json(ligne[0])
        for a in self.journal.actions_terrain():
            if a.id == action_id and a.module in __import__("radar.registre", fromlist=["modules"]).modules():
                return a
        return None

    def executions(self) -> list[Execution]:
        liste = [Execution.model_validate(e.donnees["execution"]) for e in self.journal.derniers("execution", 10)]
        fabrication = self.curseur().execute("SELECT json FROM executions").fetchall()
        liste += [Execution.model_validate_json(j) for (j,) in fabrication if json.loads(j)["id"] not in {e.id for e in liste}]
        return sorted(liste, key=lambda e: e.debut, reverse=True)

    # ---------- brouillons rédigés à l'avance ----------
    def _charger_brouillons(self) -> None:
        """Rejoue dans le journal les brouillons rédigés à l'avance par le vrai modèle
        (radar/redaction/brouillons.jsonl, produit par `python -m radar.redaction.precalculer`)."""
        chemin = config.RACINE / "radar" / "redaction" / "brouillons.jsonl"
        if not chemin.exists() or self.journal.compter("brouillons_charges"):
            return
        n = 0
        for ligne in chemin.read_text(encoding="utf-8").splitlines():
            if not ligne.strip():
                continue
            e = json.loads(ligne)
            h = e.get("horodatage")
            self.journal.ajouter(
                e["type"], e.get("action_id"), e.get("acteur", "radar"), e.get("donnees", {}),
                horodatage=datetime.fromisoformat(h) if h else None,
            )
            n += 1
        self.journal.ajouter("brouillons_charges", donnees={"evenements": n, "fichier": "radar/redaction/brouillons.jsonl"})

    # ---------- Relancer Radar ----------
    def relancer(self) -> tuple[str, bool]:
        """Rejoue toute la chaîne sur les fichiers bruts, dans un nouveau fichier, puis bascule dessus."""
        with self._verrou:
            for ident, f in self.flux.items():
                if not f["fini"]:
                    return ident, True
            if time.monotonic() - self._derniere_relance < config.DELAI_RELANCE_S and self.flux:
                # Relance trop rapprochée : on renvoie l'exécution qui vient de finir (son flux rejoue ses vraies traces).
                return list(self.flux)[-1], True
            self._derniere_relance = time.monotonic()
            ident = datetime.now(UTC).strftime("%H%M%S%f")
            self.flux[ident] = {"traces": [], "fini": False}
        threading.Thread(target=self._executer, args=(ident,), daemon=True).start()
        return ident, False

    def _executer(self, ident: str) -> None:
        flux = self.flux[ident]
        nouveau = self._chemin.with_name(f"socle-{ident}.duckdb")
        try:
            ex = executer(
                nouveau,
                declencheur="bouton « Relancer Radar »",
                tracer=lambda d: flux["traces"].append({"execution_id": ident, "type": "etape", **d}),
            )
            con = duckdb.connect(str(nouveau), read_only=True)
            with self._verrou:
                ancien_chemin = self._chemin
                self._con, self._chemin = con, nouveau
            # L'ancienne connexion n'est pas fermée : des requêtes en cours peuvent encore la lire.
            # Le ramasse-miettes la fermera ; on garde au plus les deux derniers fichiers.
            if ancien_chemin != Path(config.CHEMIN_SOCLE) and self._precedent is not None:
                self._precedent.unlink(missing_ok=True)
            self._precedent = ancien_chemin if ancien_chemin != Path(config.CHEMIN_SOCLE) else None
            self.journal.ajouter("execution", donnees={"execution": ex.model_dump(mode="json")})
            flux["traces"].append(
                {
                    "execution_id": ident,
                    "type": "fin",
                    "lignes": ex.lignes_lues,
                    "actions": ex.actions,
                    "euros": ex.euros,
                    "duree_ms": ex.duree_ms,
                }
            )
        except Exception as e:
            for suffixe in ("", ".wal", ".tmp"):
                Path(str(nouveau) + suffixe).unlink(missing_ok=True)
            flux["traces"].append({"execution_id": ident, "type": "erreur", "detail": str(e)[:300]})
        finally:
            flux["fini"] = True
