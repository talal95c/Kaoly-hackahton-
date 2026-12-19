# Notes infra Radar (faits mesurés le 2026-12-19)

## Railway
- CLI : `npm config set prefix ~/.npm-global && npm i -g @railway/cli` (v5.91.2). Ajouter `~/.npm-global/bin` au PATH.
- Auth : `RAILWAY_API_TOKEN` (jeton de compte) en variable d'environnement suffit, aucune interaction (`railway whoami` OK).
- Projet `radar` : id `da9f7b21-d7ce-42fa-8f60-e2cc5a5d0e33`, env `production` id `87ad78dd-3f59-4ad2-ac32-b22d534da05e`, service `radar` id `2bdad0f1-7856-4fc6-8160-cfc4e3e2a8f8`.
- **URL publique : https://radar-production-6553515a.up.railway.app** (domaine généré, port cible = `$PORT`). Pas encore déployé (aucun build lancé).
- Variables posées sur le service : `GEMINI_API_KEY`, `RADAR_DATE_REFERENCE=2026-12-01` (le déploiement se fait à `railway up`, posées avec `--skip-deploys`).
- Commandes qui ont marché (le dépôt est lié via `railway init` ; sinon passer `--project/--environment/--service`) :
  - `railway init --name radar --json` ; `railway add --service radar --json`
  - `printf '%s' "$X" | railway variable set GEMINI_API_KEY --stdin --service radar --skip-deploys`
  - `railway variable set K=V --service radar --skip-deploys`
  - `railway domain --service radar --json`
  - déployer : `railway up --ci --project <id> --environment <id> --service radar` (stream les logs de build puis sort) ; `--detach` pour ne pas attendre
  - statut : `railway deployment list --service radar --json` ; logs : `railway logs --service radar --lines 100` (`--build` pour les logs de build)
  - ATTENTION : `railway variable list` AFFICHE les valeurs en clair : ne pas l'utiliser en sortie partagée.
- `railway.json` : builder DOCKERFILE, `healthcheckPath=/api/sante`, timeout 300, restart ON_FAILURE x5, `sleepApplication:false`. La CLI avertit que railway.json est « déprécié » (IaC `.railway/railway.ts`) mais il fonctionne jusqu'au 2027-01-01 : suffisant. Les services Railway standard ne s'endorment que si « App Sleeping » est activé ; il est off par défaut.
- Le Dockerfile exige `web/pnpm-lock.yaml`, construit `web/dist` à l'étape Node, copie `data/`, exécute `python -m radar.socle.construire` au build (`var/socle.duckdb`), écoute `$PORT`. `.dockerignore` exclut `.git`, `node_modules`, `var`, `docs/research/.cache`. Non testé (pas de Docker local).
- `pyproject.toml` : `requires-python >=3.12,<3.14` ; l'image utilise python:3.13-slim.
- `orchestration/scripts/deployer.sh` : `bash orchestration/scripts/deployer.sh ["message"]` depuis la racine ; `railway up --ci`, attend SUCCESS, puis `curl /api/sante` (code + durée). Syntaxe vérifiée, jamais exécuté de bout en bout.

## Gemini (SDK google-genai 3.12.0, clé AI Studio)
**Les alias demandés n'existent PAS pour cette clé** : `gemini-flash-lite-latest`, `gemini-flash-latest`, `gemini-pro-latest` -> 404 NOT_FOUND. Aucun modèle « pro » utilisable : `gemini-2.5-pro` et `gemini-2.5-flash-lite` -> 404 « no longer available to new users » ; `gemini-3.1-pro-preview` -> 404. `models.list()` donne notamment : `gemini-3.1-flash-lite`, `gemini-3.5-flash-lite`, `gemini-3.5-flash`, `gemini-3.6-flash`, `gemini-3.7-flash`, `gemini-3.8-flash`, `gemini-4-*`, `gemma-4-*`.

| Modèle | Résultat | Latence |
|---|---|---|
| `gemini-3.5-flash-lite` | OK, 0,3-0,8 s ; 5 appels rapprochés : 0 erreur 429 | 0,27-0,77 s |
| `gemini-3.1-flash-lite` | OK | 0,63 s |
| `gemini-3.8-flash` (alias réel de 3.5/3.7-flash, `model_version` renvoyé = 3.8 ou 3.6) | OK mais LENT et irrégulier : 2,3 s, 21 s, 27 s, 36 s, un pic à 247 s ; `gemini-3.6-flash` -> 504 après 60 s | 2 à 247 s |
| `gemini-4-carbon` | 429 RESOURCE_EXHAUSTED (quota nul) | |
| `gemini-4-argon` | 404 | |

- Les modèles flash sont des modèles « thinking » : `thoughts_token_count` ~70-230 jetons même pour une question triviale, facturés en sortie. Flash-lite ne réfléchit pas (None).
- Recommandation : flash-lite (`gemini-3.5-flash-lite`) pour tout le chemin chaud ; `gemini-3.8-flash` seulement en arrière-plan avec timeout 60 s + repli sur flash-lite. Prévoir un timeout client (`HttpOptions(timeout=60000)`, en ms).
- Code minimal (sortie structurée + usage + erreurs) :
```python
from google import genai
from google.genai import types, errors
from pydantic import BaseModel
c = genai.Client(api_key=os.environ["GEMINI_API_KEY"], http_options=types.HttpOptions(timeout=60000))
class R(BaseModel): ville: str; pays: str
r = c.models.generate_content(model="gemini-3.5-flash-lite", contents="...",
    config=types.GenerateContentConfig(response_mime_type="application/json", response_schema=R, temperature=0))
r.parsed          # instance R ; r.text = JSON brut
u = r.usage_metadata  # prompt_token_count, candidates_token_count, thoughts_token_count, total_token_count
r.model_version   # modèle résolu
try: ...
except errors.APIError as e:  # e.code 429 = quota, 404 = modèle, 504 = délai
    ...  # 429/5xx : reprise avec backoff exponentiel + jitter (2 s, 4 s, 8 s), puis repli
```
- Sur 5 appels flash-lite et plusieurs flash : aucun 429 (seul 429 : `gemini-4-carbon`, quota 0). Clé de type `AQ.…` ; `vertexai=True` refuse la clé (401) : rester sur l'API AI Studio.

### Tarifs (USD / million de jetons, palier payant standard) — source https://aistudio.google.com/docs/pricing (ex ai.google.dev/gemini-api/docs/pricing)
- `gemini-3.5-flash-lite` : 0,30 entrée / 2,50 sortie ; `gemini-3.1-flash-lite` : 0,25 / 1,50 ; `gemini-2.5-flash-lite` : 0,10 / 0,40.
- `gemini-3.8-flash` et `gemini-3.6-flash` : 0,75 / 3,75 jusqu'au 31/12/2026 puis 1,50 / 7,50 ; `gemini-3-flash-preview` : 0,50 / 3,00.
- `gemini-3.1-pro-preview` : 2,00 / 12,00 (<=200k) ; 4,00 / 18,00 (>200k) — indisponible sur cette clé.
- Sortie = jetons de réflexion inclus. Un appel flash-lite typique (2 000 jetons in, 500 out) coûte ~0,002 $.

## Keenable
- Clé dans `KEENABLE_API_KEY`. MCP `https://api.keenable.ai/mcp` (JSON-RPC, `Authorization: Bearer <clé>`) fonctionne, mais **une API REST simple existe** : en-tête `X-API-Key`.
  - Recherche : `POST https://api.keenable.ai/v1/search` corps `{"query": "...", "max_results": 3, "objective": "2-3 phrases décrivant la page idéale"}` -> `{id, query, mode, results:[{id,title,url,description,snippet,published_at,acquired_at}], usage}`. Mesuré : 0,5 s. Options : `site`, `exclude_domains`, `published_after`, `mode` (`pro` défaut / `realtime`).
  - Lecture : `POST https://api.keenable.ai/v1/fetch` corps `{"urls": ["..."], "content": {"prompt": "question", "max_chars": 2000}}` -> `{status, results:[{url,title,content}|{error:{code,message}}]}`. Mesuré : 8 s (page EUR-Lex).
  - Erreurs : 402 crédits épuisés (ne pas retenter), 429 attendre `Retry-After`. Quota : 100 000 requêtes/mois gratuites ; solde observé ~700 $ (0,004 $/recherche).
```python
r = httpx.post("https://api.keenable.ai/v1/search", headers={"X-API-Key": os.environ["KEENABLE_API_KEY"]},
    json={"query": "règlement UE 2024/573 article 13 R404A", "max_results": 3, "objective": "..."}, timeout=60)
for x in r.json()["results"]: x["url"], x["snippet"]
```
- Test réel « règlement UE 2024/573 article 13 R404A » : renvoie eur-lex.europa.eu (PDF du règlement, texte de l'article 13), fgasguide.com/bans/servicing (« GWP >= 2 500 interdit en maintenance frigorifique depuis le 1er janvier 2025 »), egolog.ro (« No R-404A or R-507A for servicing »).
