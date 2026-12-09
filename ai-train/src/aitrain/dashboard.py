"""A live view of the training campaign (campaign.py) in the browser.

    uv run python -m aitrain.dashboard [--port 8765]

Serves one page (dashboard.html) and /api/state, which gathers what the campaign has written: its status and
events, the running stage's progress, the training curves, the evaluations, and the Mac's power and load.
Read-only: it never touches the campaign.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import time
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from .campaign import CAMP, EVENTS, RUNS, STATUS

PAGE = Path(__file__).with_name("dashboard.html")


def read_json(p: Path | str | None):
    try:
        return json.loads(Path(p).read_text()) if p else None
    except (OSError, ValueError):
        return None


def tail_jsonl(p: Path, n: int) -> list[dict]:
    try:
        lines = p.read_text().splitlines()[-n:]
    except OSError:
        return []
    out = []
    for line in lines:
        try:
            out.append(json.loads(line))
        except ValueError:
            pass
    return out


def curve(run: Path) -> list[dict]:
    """A training run's stats every 100 steps (the latest attempt only, if it was restarted)."""
    pts = tail_jsonl(run / "steps.jsonl", 100_000)
    start = 0
    for i in range(1, len(pts)):
        if pts[i]["step"] <= pts[i - 1]["step"]:
            start = i
    return pts[start:]


def held_out(run: Path) -> list[dict]:
    return [{"step": r["step"], **r["val"]} for r in tail_jsonl(run / "log.jsonl", 1000)]


def system() -> dict:
    out: dict = {"load": os.getloadavg()[0], "cpus": os.cpu_count()}
    try:
        b = subprocess.run(["pmset", "-g", "batt"], capture_output=True, text=True, timeout=5).stdout
        out["power"] = "battery" if "Battery Power" in b else "mains"
        m = re.search(r"(\d+)%", b)
        out["battery"] = int(m.group(1)) if m else None
    except (OSError, subprocess.SubprocessError):
        pass
    return out


def alive(pid: int | None) -> bool:
    if not pid:
        return False
    try:
        os.kill(pid, 0)
        return True
    except OSError:
        return False


def training_runs(status: dict) -> list[dict]:
    """The training runs of the campaign, oldest first: the imitation run, then each iteration's two."""
    runs = [("imitation · policy", RUNS / "bc3")]
    for d in sorted(CAMP.glob("it[0-9][0-9][0-9]")):
        i = int(d.name[2:])
        runs += [(f"iteration {i} · policy", d / "policy"), (f"iteration {i} · value", d / "value")]
    out = []
    for name, path in runs:
        pts = curve(path)
        if pts:
            out.append({"name": name, "kind": "value" if name.endswith("value") else "policy", "steps": pts, "heldOut": held_out(path),
                        "progress": read_json(path / "progress.json")})
    return out


def state() -> dict:
    s = read_json(STATUS) or {}
    stage = s.get("stage") or {}
    prog = read_json(stage.get("progress"))
    running = bool(s.get("running")) and alive(s.get("pid"))
    return {
        "now": time.time(),
        "status": s,
        "running": running,
        "stage": stage,
        "progress": prog,
        "events": tail_jsonl(EVENTS, 200),
        "training": training_runs(s),
        "system": system(),
    }


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):  # noqa: N802 - the http.server name
        if self.path.startswith("/api/state"):
            body, kind = json.dumps(state()).encode(), "application/json"
        elif self.path in ("/", "/index.html"):
            body, kind = PAGE.read_bytes(), "text/html; charset=utf-8"
        else:
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header("Content-Type", kind)
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *args):  # quiet
        pass


def main(argv: list[str] | None = None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", type=int, default=8765)
    ap.add_argument("--no-open", action="store_true")
    a = ap.parse_args(argv)
    srv = ThreadingHTTPServer(("127.0.0.1", a.port), Handler)
    url = f"http://localhost:{a.port}"
    print(f"training dashboard at {url}", flush=True)
    if not a.no_open:
        webbrowser.open(url)
    srv.serve_forever()


if __name__ == "__main__":
    main()
