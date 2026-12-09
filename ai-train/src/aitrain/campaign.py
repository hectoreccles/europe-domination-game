"""The training campaign: everything from the imitation network to an AI that beats the old one, unattended.

    uv run python -m aitrain.campaign [--games 150] [--search k=6,iters=16,refine=6] [--max-iters 30]
    uv run python -m aitrain.dashboard        # watch it at http://localhost:8765

Stages, each skipped when already done (so a stopped campaign carries on where it was):

  1. imitation  the policy carries on copying the old AI (from runs/bc2/best.pt) to the end of its schedule
  2. baseline   the networks' search and blueprint each play one court against ten courts of the old AI, on the
                same games the old AI itself played (runs/gates/p1-legacy.json): the yardstick for everything after
  3. iterations self-play with the champion's search; both networks train on what the search chose and how the
                games went; the new networks' search is measured against the old AI on the same games, and becomes
                the champion (copied to public/ai) if it plays a court better than the champion did
  4. final      once the champion plays a court surely better than the old AI does in the same seat, the other way
                round: one court of the old AI among ten of the champion's must do surely worse than among its own

"Surely" means the 95% interval of the paired difference (same seed, same seat) lies wholly on one side of zero,
for the court's share of all income when the game ends.

Everything the campaign does is written to runs/campaign/status.json (and events.jsonl), which the dashboard reads.
"""

from __future__ import annotations

import argparse
import json
import math
import os
import shutil
import subprocess
import time
import traceback
from pathlib import Path

from .runs import ROOT, TRAIN, export_dir, train

RUNS = TRAIN / "runs"
CAMP = RUNS / "campaign"
STATUS = CAMP / "status.json"
EVENTS = CAMP / "events.jsonl"
BASE = 300_000  # the seeds every evaluation plays
VALUE_NET = ["--value-only"]


# -------------------------------------------------------------------------------------------------------------
# Status, as the dashboard reads it.


class Status:
    def __init__(self):
        CAMP.mkdir(parents=True, exist_ok=True)
        self.s = json.loads(STATUS.read_text()) if STATUS.exists() else {
            "started": time.time(), "done": [], "iteration": 0, "history": [], "champion": None, "goal": None,
        }
        self.s["pid"] = os.getpid()
        self.s["running"] = True
        self.save()

    def save(self):
        self.s["updated"] = time.time()
        tmp = STATUS.with_suffix(".tmp")
        tmp.write_text(json.dumps(self.s, indent=1))
        tmp.replace(STATUS)

    def stage(self, name: str, detail: str, progress: str | None = None, kind: str = "games"):
        """The stage now running: what it is, and the file its progress is read from (games or training steps)."""
        self.s["stage"] = {"name": name, "detail": detail, "started": time.time(), "progress": progress, "kind": kind}
        self.event(f"{name}: {detail}")

    def event(self, text: str, level: str = "info"):
        print(f"[{time.strftime('%H:%M:%S')}] {text}", flush=True)
        with EVENTS.open("a") as f:
            f.write(json.dumps({"t": time.time(), "text": text, "level": level}) + "\n")
        self.save()

    def mark(self, key: str):
        self.s["done"].append(key)
        self.save()

    def finished(self, key: str) -> bool:
        return key in self.s["done"]


# -------------------------------------------------------------------------------------------------------------
# Playing games (the game's own tools).


def npm(script: str, *args: str):
    cmd = ["npm", "run", "-s", script, "--", *args]
    r = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True)
    if r.returncode:
        raise RuntimeError(f"{' '.join(cmd)} failed:\n{r.stderr[-2000:]}")
    return r.stdout.strip()


def paired(a: dict, b: dict, key: str = "share") -> dict:
    """Agent a's result minus agent b's in the same seat of the same game: mean, 95% half-width, and counts."""
    n = min(len(a["games"]), len(b["games"]))
    d = [a["games"][i][key] - b["games"][i][key] for i in range(n)]
    m = sum(d) / n
    v = sum((x - m) ** 2 for x in d) / max(1, n - 1)
    return {"m": m, "h": 1.96 * math.sqrt(v / n), "better": sum(x > 1e-9 for x in d), "worse": sum(x < -1e-9 for x in d), "n": n}


def evaluate(st: Status, hero: str, field: str, tag: str, games: int, workers: int | None) -> dict:
    """An arena run on the evaluation seeds, kept as runs/campaign/evals/<tag>.json (reused if already played)."""
    out = CAMP / "evals" / f"{tag}.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    if not out.exists():
        prog = CAMP / "progress" / f"{tag}.json"
        prog.parent.mkdir(parents=True, exist_ok=True)
        st.stage("evaluate", f"{hero} as one court against ten of {field}", str(prog))
        args = ["--hero", hero, "--field", field, "--games", str(games), "--base", str(BASE), "--out", str(out), "--progress", str(prog)]
        if workers:
            args += ["--workers", str(workers)]
        npm("arena", *args)
    return json.loads(out.read_text())


def summary(run: dict) -> dict:
    g = run["games"]
    n = len(g)
    return {"score": sum(x["score"] for x in g) / n, "share": sum(x["share"] for x in g) / n, "won": sum(x["won"] for x in g) / n, "n": n}


def promote(src: Path, champion: Path, ship: Path):
    for dst in (champion, ship):
        if dst.exists():
            shutil.rmtree(dst)
        shutil.copytree(src, dst)


# -------------------------------------------------------------------------------------------------------------


def main(argv: list[str] | None = None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--games", type=int, default=150, help="self-play games per iteration")
    ap.add_argument("--eval-games", type=int, default=110)
    ap.add_argument("--search", default="k=6,iters=16,refine=6", help="the search's settings in self-play")
    ap.add_argument("--eval-search", default="k=8,iters=24,refine=8", help="the search's settings when measured")
    ap.add_argument("--steps", type=int, default=3000, help="training steps per iteration")
    ap.add_argument("--window", type=int, default=3)
    ap.add_argument("--max-iters", type=int, default=30)
    ap.add_argument("--workers", type=int, default=None)
    a = ap.parse_args(argv)

    st = Status()
    # Keep the Mac awake while the campaign runs (it ends with this process).
    subprocess.Popen(["caffeinate", "-i", "-w", str(os.getpid())])
    champion, ship = CAMP / "champion", ROOT / "public" / "ai"
    workers = a.workers

    try:
        # 1. Imitation.
        policy, value = RUNS / "bc3" / "best.pt", RUNS / "bc-value2" / "model.pt"
        if not st.finished("imitation"):
            st.stage("imitation", "the policy copies the old AI's plans (8000 steps)", str(RUNS / "bc3" / "progress.json"), "steps")
            train([TRAIN / "data" / "bc"], RUNS / "bc3", RUNS / "bc2" / "best.pt", 8000, 2e-4, ["--workers", "6", "--eval-every", "1000"])
            st.mark("imitation")
        if not st.finished("export-imitation"):
            st.stage("export", "the imitation networks, as the game loads them", None)
            export_dir(policy, value, champion, TRAIN / "data" / "bc")
            shutil.copytree(champion, ship, dirs_exist_ok=True)
            st.s["champion"] = {"iteration": 0, "policy": str(policy), "value": str(value)}
            st.mark("export-imitation")

        # 2. Baseline: the old AI itself, and the networks, on the same games.
        legacy_tag = "legacy"
        legacy_json = CAMP / "evals" / f"{legacy_tag}.json"
        old = RUNS / "gates" / "p1-legacy.json"
        if not legacy_json.exists() and old.exists() and len(json.loads(old.read_text())["games"]) == a.eval_games:
            legacy_json.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy(old, legacy_json)
        legacy = evaluate(st, "legacy", "legacy", legacy_tag, a.eval_games, workers)
        st.s["legacy"] = summary(legacy)
        for kind in ("blueprint", "search"):
            tag = f"it0-{kind}"
            hero = f"blueprint:{champion}" if kind == "blueprint" else f"search:{champion}:{a.eval_search}"
            r = evaluate(st, hero, "legacy", tag, a.eval_games, workers)
            entry = {"iteration": 0, "agent": kind, **summary(r), "paired": paired(r, legacy), "pairedScore": paired(r, legacy, "score"), "t": time.time()}
            if not any(h["iteration"] == 0 and h["agent"] == kind for h in st.s["history"]):
                st.s["history"].append(entry)
                st.event(f"iteration 0 {kind}: share {entry['share']:.1%} (old AI {st.s['legacy']['share']:.1%}), "
                         f"paired {entry['paired']['m']:+.1%} ± {entry['paired']['h']:.1%}")
        champ_eval = CAMP / "evals" / (st.s["champion"].get("eval") or "it0-search.json")
        st.s["champion"]["eval"] = champ_eval.name
        st.save()

        # 3. Iterations of expert iteration.
        cur_policy, cur_value = Path(st.s.get("policy") or policy), Path(st.s.get("value") or value)
        while st.s["iteration"] < a.max_iters:
            champ_vs_legacy = paired(json.loads(champ_eval.read_text()), legacy)
            st.s["goal"] = {"paired": champ_vs_legacy}
            if champ_vs_legacy["m"] - champ_vs_legacy["h"] > 0:
                st.event("the champion plays a court surely better than the old AI: the final check", "good")
                break
            i = st.s["iteration"] + 1
            it = CAMP / f"it{i:03d}"
            sp = TRAIN / "data" / "sp" / f"c{i:03d}"
            if not st.finished(f"selfplay-{i}"):
                prog = CAMP / "progress" / f"selfplay-{i}.json"
                st.stage("self-play", f"iteration {i}: {a.games} games, every court searching with the champion", str(prog))
                args = ["--model", str(champion), "--games", str(a.games), "--out", str(sp), "--search", a.search,
                        "--base", str(2_000_000 + i * 10_000), "--progress", str(prog)]
                if workers:
                    args += ["--workers", str(workers)]
                st.s.setdefault("selfplay", {})[str(i)] = npm("selfplay", *args).splitlines()[-1]
                st.mark(f"selfplay-{i}")
            window = [TRAIN / "data" / "sp" / f"c{j:03d}" for j in range(max(1, i - a.window + 1), i + 1)]
            if not st.finished(f"train-policy-{i}"):
                st.stage("train policy", f"iteration {i}: the policy learns the search's plans", str(it / "policy" / "progress.json"), "steps")
                cur_policy = train(window, it / "policy", cur_policy, a.steps, 1e-4, ["--workers", "6", "--eval-every", "1000"])
                st.s["policy"] = str(cur_policy)
                st.mark(f"train-policy-{i}")
            if not st.finished(f"train-value-{i}"):
                st.stage("train value", f"iteration {i}: the search's value network learns how the games went", str(it / "value" / "progress.json"), "steps")
                cur_value = train(window, it / "value", cur_value, a.steps, 3e-4, ["--workers", "6", "--eval-every", "1000", *VALUE_NET])
                st.s["value"] = str(cur_value)
                st.mark(f"train-value-{i}")
            cand = it / "export"
            if not st.finished(f"export-{i}"):
                st.stage("export", f"iteration {i}: the new networks", None)
                export_dir(Path(st.s["policy"]), Path(st.s["value"]), cand, sp)
                st.mark(f"export-{i}")
            tag = f"it{i}-search"
            r = evaluate(st, f"search:{cand}:{a.eval_search}", "legacy", tag, a.eval_games, workers)
            entry = {"iteration": i, "agent": "search", **summary(r), "paired": paired(r, legacy), "pairedScore": paired(r, legacy, "score"),
                     "vsChampion": paired(r, json.loads(champ_eval.read_text())), "t": time.time()}
            promoted = entry["vsChampion"]["m"] > 0
            entry["promoted"] = promoted
            st.s["history"] = [h for h in st.s["history"] if h["iteration"] != i] + [entry]
            st.event(f"iteration {i}: share {entry['share']:.1%} (old AI {st.s['legacy']['share']:.1%}), paired "
                     f"{entry['paired']['m']:+.1%} ± {entry['paired']['h']:.1%}; "
                     + ("promoted to champion" if promoted else "the champion stays"), "good" if promoted else "info")
            if promoted:
                promote(cand, champion, ship)
                champ_eval = CAMP / "evals" / f"{tag}.json"
                st.s["champion"] = {"iteration": i, "policy": st.s["policy"], "value": st.s["value"], "eval": champ_eval.name}
            st.s["iteration"] = i
            st.save()

        # 4. The final check, the other way round.
        champ_vs_legacy = paired(json.loads(champ_eval.read_text()), legacy)
        if champ_vs_legacy["m"] - champ_vs_legacy["h"] > 0:
            r = evaluate(st, "legacy", f"search:{champion}:{a.eval_search}", f"final-reverse-it{st.s['champion']['iteration']}", a.eval_games, workers)
            rev = paired(r, legacy)
            st.s["final"] = {"reverse": rev, **summary(r)}
            ok = rev["m"] + rev["h"] < 0
            st.event(f"final check: the old AI among the champion's courts does {rev['m']:+.1%} ± {rev['h']:.1%} "
                     "against among its own: " + ("the champion reliably beats the old AI" if ok else "not yet"), "good" if ok else "warn")
            st.s["complete"] = ok
        else:
            st.event(f"stopped after {st.s['iteration']} iterations without surely beating the old AI", "warn")
    except Exception as e:  # noqa: BLE001 - the dashboard shows what went wrong
        st.event(f"failed: {e}", "error")
        st.s["error"] = traceback.format_exc()[-4000:]
        raise
    finally:
        st.s["running"] = False
        st.s["stage"] = {"name": "stopped", "detail": "", "started": time.time(), "progress": None}
        st.save()


if __name__ == "__main__":
    main()
