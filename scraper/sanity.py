"""
Pre-deploy sanity checks. Exits non-zero (blocking the deploy) if the freshly built data looks wrong,
so a bad scrape never replaces a good live site.

Compares against the currently deployed site when SITE_URL is set (skipped on the very first deploy).
"""
import json
import os
import sys
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parent.parent
new = json.loads((ROOT / "web" / "public" / "data" / "index.json").read_text())
stats = json.loads((ROOT / "web" / "data" / "stats.json").read_text())
problems = []

n_measures = len(new["m"])
n_legs = len(new["l"])
n_laws = sum(1 for m in new["m"] if m["s"] == "law")

if n_measures < 1000:
    problems.append(f"only {n_measures} measures parsed")
if n_legs < 70:
    problems.append(f"only {n_legs} legislators found")
v = stats.get("votes") or {}
if v and v["validated"] / max(1, v["sheets"]) < 0.8:
    problems.append(f"vote validation rate dropped to {v['validated']}/{v['sheets']}")

g = stats.get("geo") or {}
if g.get("with_mention", 0) < 300:
    problems.append(f"only {g.get('with_mention')} measures name a municipio (expected hundreds)")
if (stats.get("laws_summary") or {}).get("distinct", 0) < 300:
    problems.append(f"only {(stats.get('laws_summary') or {}).get('distinct')} distinct laws cited")

site = os.environ.get("SITE_URL", "").rstrip("/")
if site:
    try:
        live = requests.get(f"{site}/data/index.json", timeout=60).json()
        live_measures = len(live["m"])
        live_laws = sum(1 for m in live["m"] if m["s"] == "law")
        if n_measures < live_measures * 0.99:
            problems.append(f"measure count fell from {live_measures} (live) to {n_measures}")
        if n_laws < live_laws:
            problems.append(f"law count fell from {live_laws} (live) to {n_laws}")
        print(f"live: {live_measures} measures, {live_laws} laws")
    except Exception as e:  # first deploy or site unreachable: absolute checks still apply
        print(f"could not compare with live site ({e}); using absolute checks only")

print(f"new:  {n_measures} measures, {n_laws} laws, {n_legs} legislators, votes {v.get('validated')}/{v.get('sheets')}")
if problems:
    print("SANITY CHECK FAILED — not deploying:\n  - " + "\n  - ".join(problems))
    sys.exit(1)
print("sanity checks passed")
