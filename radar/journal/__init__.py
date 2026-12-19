"""Le journal en ajout seul.

Tout ce qui arrive à une action (créée, rédigée, contrôlée, validée, déposée, encaissée…) est une ligne
ajoutée ici et jamais modifiée. La file d'actions, le compteur et la boîte d'envoi sont des projections
de ce journal. Il vit dans un SQLite séparé du socle : une écriture ne verrouille jamais la lecture.
"""

from __future__ import annotations

import json
import sqlite3
import threading
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from radar.contrats import Action, Document, Evenement, Statut

# Dernier événement d'état → statut de l'action.
_ETATS: dict[str, Statut] = {
    "validee": "validee",
    "deposee": "deposee",
    "encaissee": "encaissee",
    "ignoree": "ignoree",
    "retablie": "a_valider",
}


class Journal:
    def __init__(self, chemin: str | Path):
        Path(chemin).parent.mkdir(parents=True, exist_ok=True)
        self._verrou = threading.Lock()
        self._base = sqlite3.connect(str(chemin), check_same_thread=False)
        self._base.execute("PRAGMA journal_mode=WAL")
        self._base.execute(
            """CREATE TABLE IF NOT EXISTS evenements (
                 id INTEGER PRIMARY KEY AUTOINCREMENT,
                 horodatage TEXT NOT NULL,
                 action_id TEXT,
                 type TEXT NOT NULL,
                 acteur TEXT NOT NULL,
                 donnees TEXT NOT NULL)"""
        )
        self._base.execute("CREATE INDEX IF NOT EXISTS ix_action ON evenements(action_id)")
        self._base.execute("CREATE INDEX IF NOT EXISTS ix_type ON evenements(type)")
        # Interdit toute modification : le journal est en ajout seul, la base le garantit.
        for verbe in ("UPDATE", "DELETE"):
            self._base.execute(
                f"""CREATE TRIGGER IF NOT EXISTS ajout_seul_{verbe.lower()} BEFORE {verbe} ON evenements
                    BEGIN SELECT RAISE(ABORT, 'journal en ajout seul'); END"""
            )
        self._base.commit()

    # ---------- écriture ----------
    def ajouter(
        self,
        type: str,
        action_id: str | None = None,
        acteur: str = "radar",
        donnees: dict[str, Any] | None = None,
        horodatage: datetime | None = None,
    ) -> Evenement:
        ev = Evenement(horodatage=horodatage or datetime.now(UTC), action_id=action_id, type=type, acteur=acteur, donnees=donnees or {})
        with self._verrou:
            cur = self._base.execute(
                "INSERT INTO evenements(horodatage, action_id, type, acteur, donnees) VALUES (?,?,?,?,?)",
                (ev.horodatage.isoformat(), action_id, type, acteur, json.dumps(ev.donnees, ensure_ascii=False, default=str)),
            )
            self._base.commit()
            ev.id = cur.lastrowid
        return ev

    # ---------- lecture ----------
    # ---------- « Rejouer la démo » ----------
    # Le journal reste en ajout seul : rejouer ajoute un événement `demo_rejouee`, et les lectures ignorent
    # ce qui le précède pour les traces de terrain (gestes, fiches machine, actions nées d'un geste).
    def coupure(self) -> int:
        with self._verrou:
            r = self._base.execute("SELECT coalesce(max(id), 0) FROM evenements WHERE type = 'demo_rejouee'").fetchall()
        return int(r[0][0])

    def _actif(self) -> str:
        c = self.coupure()
        if not c:
            return "1=1"
        return (
            "NOT ((coalesce(action_id, '') LIKE '%:terrain:%' OR type IN ('geste_terrain', 'machine_completee')) "
            f"AND id <= {c})"
        )

    def _lire(self, where: str = "", params: tuple = (), ordre: str = "id", limite: int | None = None) -> list[Evenement]:
        actif = self._actif()
        where = f"{where} AND {actif}" if where else f"WHERE {actif}"
        sql = f"SELECT id, horodatage, action_id, type, acteur, donnees FROM evenements {where} ORDER BY {ordre}"
        if limite:
            sql += f" LIMIT {int(limite)}"
        with self._verrou:
            lignes = self._base.execute(sql, params).fetchall()
        return [
            Evenement(id=i, horodatage=datetime.fromisoformat(h), action_id=a, type=t, acteur=ac, donnees=json.loads(d))
            for i, h, a, t, ac, d in lignes
        ]

    def evenements(self, action_id: str | None = None, type: str | None = None, limite: int | None = None) -> list[Evenement]:
        cond, params = [], []
        if action_id is not None:
            cond.append("action_id = ?")
            params.append(action_id)
        if type is not None:
            cond.append("type = ?")
            params.append(type)
        where = ("WHERE " + " AND ".join(cond)) if cond else ""
        return self._lire(where, tuple(params), limite=limite)

    def derniers(self, type: str, limite: int = 20) -> list[Evenement]:
        return self._lire("WHERE type = ?", (type,), ordre="id DESC", limite=limite)

    def compter(self, type: str, depuis: datetime | None = None) -> int:
        sql, params = "SELECT count(*) FROM evenements WHERE type = ?", [type]
        if depuis:
            sql += " AND horodatage >= ?"
            params.append(depuis.isoformat())
        with self._verrou:
            return self._base.execute(sql, params).fetchone()[0]

    # ---------- projections ----------
    def statuts(self) -> dict[str, Statut]:
        """Statut courant de chaque action qui a bougé (les autres sont « à valider »)."""
        types = tuple(_ETATS)
        marques = ",".join("?" * len(types))
        actif = self._actif()
        with self._verrou:
            lignes = self._base.execute(
                f"SELECT action_id, type FROM evenements WHERE type IN ({marques}) AND action_id IS NOT NULL AND {actif} ORDER BY id",
                types,
            ).fetchall()
        return {a: _ETATS[t] for a, t in lignes}

    def statut(self, action_id: str) -> Statut:
        return self.statuts().get(action_id, "a_valider")

    def document(self, action_id: str) -> Document | None:
        """Le dernier document de l'action : rédigé, ou modifié par l'utilisateur."""
        actif = self._actif()
        with self._verrou:
            ligne = self._base.execute(
                f"SELECT donnees FROM evenements WHERE action_id = ? AND type IN ('redigee','modifiee') AND {actif} ORDER BY id DESC LIMIT 1",
                (action_id,),
            ).fetchone()
        return Document.model_validate(json.loads(ligne[0])["document"]) if ligne else None

    def origines_documents(self) -> dict[str, str]:
        actif = self._actif()
        with self._verrou:
            lignes = self._base.execute(
                f"SELECT action_id, donnees FROM evenements WHERE type IN ('redigee','modifiee') AND {actif} ORDER BY id"
            ).fetchall()
        return {a: json.loads(d)["document"]["origine"] for a, d in lignes}

    def brouillon_en_cache(self, action_id: str, modele: str, version: str) -> Document | None:
        """Cache des brouillons : clé (action, modèle, version du prompt)."""
        doc = self.document(action_id)
        if doc and doc.origine == "ia" and doc.modele == modele and doc.version_prompt == version:
            return doc
        return None

    def actions_terrain(self) -> list[Action]:
        """Les actions nées d'un geste de technicien : elles vivent dans le journal, pas dans le socle."""
        # Un geste rejoué remplace l'action : on garde la dernière version de chaque identifiant.
        derniers: dict[str, Action] = {}
        for e in self.evenements(type="creee"):
            if "action" in e.donnees:
                a = Action.model_validate(e.donnees["action"])
                derniers.pop(a.id, None)
                derniers[a.id] = a
        return list(derniers.values())
