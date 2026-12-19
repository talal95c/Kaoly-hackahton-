"""Le préchauffage du mode démo : le parcours ne dépend pas de la latence des modèles.

Au clic sur « Démo », deux appels réels sont lancés en tâche de fond, avant que la personne qui présente
n'en ait besoin :

- la rédaction IA du devis de l'Hôtel Le Opale. Le geste du technicien écrit le gabarit au journal, puis
  l'écran appelle POST /api/actions/{id}/rediger (forcer=True, donc sans le cache du journal). On calcule ici
  exactement les mêmes faits et la même consigne que ce geste produira, on appelle le vrai modèle, et la réponse
  (conforme au contrôleur) est gardée en mémoire, clé = (modèle, hachage du prompt complet). Le client du
  routeur est enveloppé : quand /rediger envoie ce même prompt, il reçoit la réponse déjà obtenue, une seule
  fois (un « Régénérer » suivant rappelle le modèle en direct). Tout autre prompt passe tel quel.
  La rédaction n'écrit rien au journal avant le geste : la frise reste vide.
- la synthèse vocale du script d'appel R404A, dont ia.synthetiser garde déjà un cache disque par texte.

Sans clé (en local, dans les tests), rien n'est lancé et rien ne casse : prechauffe = faux.
"""

from __future__ import annotations

import hashlib
import json
import os
import threading
from typing import Any

from radar import config
from radar.redaction import routeur


class ClientPrechauffe:
    """Enveloppe du client du routeur : sert une fois une réponse obtenue à l'avance pour un prompt identique."""

    def __init__(self, reel: Any):
        self._reel = reel
        self._memo: dict[str, Any] = {}
        self._en_cours: dict[str, threading.Event] = {}
        self._verrou = threading.Lock()

    def __getattr__(self, nom: str) -> Any:  # radar/terrain/ia.py lit `_client` : on délègue au vrai client
        return getattr(self._reel, nom)

    @staticmethod
    def cle(modele: str, systeme: str, contenu: str) -> str:
        return hashlib.sha256(f"{modele}\x00{systeme}\x00{contenu}".encode()).hexdigest()

    def en_cache(self, cle: str) -> bool:
        with self._verrou:
            return cle in self._memo or cle in self._en_cours

    def generer(self, modele: str, systeme: str, contenu: str):
        cle = self.cle(modele, systeme, contenu)
        with self._verrou:
            attente = self._en_cours.get(cle)
        if attente is not None:  # le préchauffage est en vol : on l'attend plutôt que de doubler l'appel
            attente.wait(config.DELAI_IA_S)
        with self._verrou:
            rep = self._memo.pop(cle, None)
        return rep if rep is not None else self._reel.generer(modele, systeme, contenu)

    def prechauffer(self, modele: str, systeme: str, contenu: str, conforme) -> bool:
        """Lance l'appel en tâche de fond. Faux si déjà en cache ou en vol (rien de nouveau n'est lancé)."""
        cle = self.cle(modele, systeme, contenu)
        with self._verrou:
            if cle in self._memo or cle in self._en_cours:
                return False
            ev = self._en_cours[cle] = threading.Event()

        def travail():
            try:
                rep = self._reel.generer(modele, systeme, contenu)
                if conforme(rep):
                    with self._verrou:
                        self._memo[cle] = rep
            except Exception:  # noqa: BLE001, S110 — quota, panne, délai : /rediger appellera le modèle en direct, comme sans préchauffage
                pass
            finally:
                with self._verrou:
                    self._en_cours.pop(cle, None)
                ev.set()

        threading.Thread(target=travail, name="prechauffe-devis", daemon=True).start()
        return True


def client_prechauffe() -> ClientPrechauffe | None:
    """Le client du routeur, enveloppé une fois pour toutes ; None sans clé Gemini."""
    cli = routeur.client()
    if cli is None:
        return None
    if not isinstance(cli, ClientPrechauffe):
        cli = ClientPrechauffe(cli)
        routeur._client = cli
    return cli


def _prompt_devis(etat, planif_id: str, technicien_id: str) -> tuple[str, str, str, Any] | None:
    """Le prompt exact que /rediger enverra pour le devis né du geste « C'est fait, lance le devis »."""
    from radar.redaction import SYSTEME, _contenu
    from radar.registre import modules
    from radar.terrain import fil, gestes

    cur = etat.curseur()
    v = fil.planifiee(cur, planif_id)
    if v is None or not v.get("equipement_id"):
        return None
    action = gestes._action_devis(cur, v, etat.journal, gestes.nom_technicien(cur, technicien_id), None)
    mod = modules().get(action.module)
    if mod is None:
        return None
    # Même choix que radar/api/app.py (regenerer) pour un devis demandé sur place : modèle de masse, consigne terrain.
    manifeste = mod.manifeste.model_copy(update={"niveau_redaction": "masse"})
    return routeur.modele_pour("masse"), SYSTEME, _contenu(action, manifeste, gestes.REDACTION_DEVIS, None), action


def prechauffer_devis(etat, planif_id: str, technicien_id: str) -> bool:
    cli = client_prechauffe()
    if cli is None:
        return False
    try:
        p = _prompt_devis(etat, planif_id, technicien_id)
    except Exception:  # noqa: BLE001
        return False
    if p is None:
        return False
    modele, systeme, contenu, action = p

    def conforme(rep) -> bool:
        from radar.controle import controler
        from radar.formats import remplir

        try:
            brut = json.loads(rep.texte)
            return controler(remplir(str(brut["objet"]), action.faits), remplir(str(brut["corps"]), action.faits), action.faits).conforme
        except (ValueError, KeyError, TypeError):
            return False

    cli.prechauffer(modele, systeme, contenu, conforme)
    return cli.en_cache(cli.cle(modele, systeme, contenu))


def prechauffer_voix(etat, texte: str | None) -> bool:
    """Synthèse du script R404A dans le cache disque de ia.synthetiser. Vrai si déjà en cache ou lancée."""
    from radar.terrain import ia

    if not texte:
        return False
    chemin = ia.DOSSIER_VOIX / f"{hashlib.sha256(f'{ia.GRADIUM_VOIX}|{texte}'.encode()).hexdigest()[:32]}.wav"
    if chemin.exists():
        return True
    if not os.environ.get("GRADIUM_API_KEY"):
        return False

    def travail():
        try:
            ia.synthetiser(etat.journal, texte)
        except Exception:  # noqa: BLE001, S110
            pass

    threading.Thread(target=travail, name="prechauffe-voix", daemon=True).start()
    return True
