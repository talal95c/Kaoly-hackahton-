"""Écrit l'OpenAPI de l'API sur la sortie standard : `uv run python -m radar.api.openapi > web/openapi.json`."""

import json

from radar.api.app import app

if __name__ == "__main__":
    print(json.dumps(app.openapi(), ensure_ascii=False, indent=1))
