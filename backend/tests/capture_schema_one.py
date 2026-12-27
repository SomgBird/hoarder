"""Run with PYTHONPATH pointing at the archived b4610cb or 85c6eeb backend."""
import base64
from io import BytesIO
import json
import os
from pathlib import Path
import sqlite3
from tempfile import TemporaryDirectory

from PIL import Image


def capture(output):
    from app.backup.database import schema
    from app.config import DB_PATH
    from fastapi.testclient import TestClient
    from app.main import app
    from test_backups import export, item

    photo = BytesIO()
    Image.new("RGB", (2, 2), "blue").save(photo, "PNG")
    draft = {"notes": "Boxed", "request_id": "10000000-0000-4000-8000-000000000001"}
    multipart = {"descriptions": ["Front"], "request_id": "20000000-0000-4000-8000-000000000002"}
    with TestClient(app) as client:
        item(client)
        address = "/items/1/copies"
        client.post(address, json=draft).raise_for_status()
        client.post(address + "/with-photos", data={"draft": json.dumps(multipart)},
                    files={"files": ("front.png", photo.getvalue(), "image/png")}).raise_for_status()
        client.post(address, json={"request_id": "30000000-0000-4000-8000-000000000003"}).raise_for_status()
        client.delete(address + "/3").raise_for_status()
        for mode in ("full", "database"):
            (output / f"{mode}.zip").write_bytes(export(client, mode))
    connection = sqlite3.connect(DB_PATH)
    try:
        (output / "schema_one.json").write_text(json.dumps(schema(connection), indent=2) + "\n")
        fixture = dict(draft=draft, multipart=multipart, photo=base64.b64encode(photo.getvalue()).decode(),
                       receipts=connection.execute("SELECT payload_hash FROM copy_submission ORDER BY request_id").fetchall())
        (output / "retries.json").write_text(json.dumps(fixture, indent=2) + "\n")
    finally:
        connection.close()


if __name__ == "__main__":
    with TemporaryDirectory() as root:
        os.environ["HOARDER_DATA_DIR"] = str(Path(root).resolve())
        capture(Path.cwd())
