"""Run against the aa75429 backend in a disposable archive of that revision."""
import base64
from contextlib import closing
import json
import os
from pathlib import Path
import sqlite3
from tempfile import TemporaryDirectory


def capture(output):
    from fastapi.testclient import TestClient

    from app.backup.database import schema
    from app.config import DB_PATH
    from app.main import app
    from test_backups import export, item

    retries = json.loads(Path(__file__).with_name("retries.json").read_text())
    address = "/items/1/copies"
    retired = {"request_id": "30000000-0000-4000-8000-000000000003"}
    edit = {"copy_id": 2, "notes": "Inspected", "descriptions": ["Back"],
            "request_id": "40000000-0000-4000-8000-000000000004"}
    with TestClient(app) as client:
        for number, title in enumerate(("Test Cartridge", "Test Handheld"), start=1):
            item(client, titles=[{"title_text": title, "language_code": "en"}])
            client.put(f"/wanted/{number}").raise_for_status()
            for position, name in enumerate(("Boxed", "Loose")):
                search_id = f"50000000-0000-4000-8000-{number:011d}{position}"
                search = f"/wanted/{number}/searches/{search_id}"
                url = f"https://example.org/?item={number}&condition={name}"
                client.put(search, json={"name": name, "url": url}).raise_for_status()
                if position == 0:
                    check = {"url": url, "checked_at": f"2026-01-0{number}T13:00:00.123456+03:00"}
                    client.post(search + "/check", json=check).raise_for_status()

        client.post(address, json=retries["draft"]).raise_for_status()
        for draft, filename in ((retries["multipart"], "front.png"), (edit, "back.png")):
            files = {"files": (filename, base64.b64decode(retries["photo"]), "image/png")}
            client.post(address + "/with-photos", data={"draft": json.dumps(draft)}, files=files).raise_for_status()
        client.post(address, json=retired).raise_for_status()
        client.delete(address + "/3").raise_for_status()
        for mode in ("full", "database"):
            (output / f"{mode}.zip").write_bytes(export(client, mode))
        wanted = client.get("/wanted/").json()

    with closing(sqlite3.connect(DB_PATH)) as database:
        if database.execute("PRAGMA user_version").fetchone() != (2,):
            raise RuntimeError("Use the schema 2 producer at aa75429.")
        objects = schema(database)
        (output / "schema_two.json").write_text(json.dumps(objects, indent=2) + "\n")
        rows = {}
        for kind, table, *_ in objects:
            if kind == "table":
                records = database.execute(f'SELECT * FROM "{table}" ORDER BY rowid').fetchall()
                if records:
                    rows[table] = records
        fixture = dict(retired=retired, edit=edit, wanted=wanted, rows=rows)
        (output / "tracker_fixture.json").write_text(json.dumps(fixture, indent=2) + "\n")


if __name__ == "__main__":
    with TemporaryDirectory() as root:
        os.environ["HOARDER_DATA_DIR"] = str(Path(root).resolve())
        capture(Path.cwd())
