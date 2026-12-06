"""Government contracts from the Contralor's public Registro de Contratos (consultacontratos.ocpr.gov.pr).

Every agency, public corporation and municipality must register its contracts (and amendments) with the
Oficina de la Contralora. The registry's own search page loads results from a JSON endpoint; this script
uses that endpoint, one month of grant dates at a time, one request at a time.

  python scraper/contracts.py fetch 2025-01 2026-12     # resumable; months already saved are skipped
                                                        # (the current and previous month are always refreshed)
  python scraper/contracts.py amend 30                  # amendments of amended contracts, for up to 30 minutes

Raw: data/contracts/<YYYY-MM>.json
"""
import calendar
import json
import re
import sys
import time
from datetime import date
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "contracts"
BASE = "https://consultacontratos.ocpr.gov.pr/"
HEADERS = {"User-Agent": "politiqueo-civic-tracker/0.1 (open legislative data project)"}
PAGE = 1000


class Registry:
    def __init__(self):
        self.s = requests.Session()
        self.s.headers.update(HEADERS)
        self.token = None

    def refresh(self):
        home = self.s.get(BASE, timeout=60).text
        self.token = re.search(r'name="__RequestVerificationToken" type="hidden" value="([^"]+)"', home).group(1)

    def search(self, d_from, d_to, start):
        if not self.token:
            self.refresh()
        body = {"draw": 1, "start": start, "length": PAGE, "columns": [], "order": [], "search": {"value": "", "regex": False},
                "EntityId": None, "ContractNumber": None, "ContractorName": None, "DateOfGrantFrom": d_from, "DateOfGrantTo": d_to,
                "EffectiveDateFrom": None, "EffectiveDateTo": None, "AmountFrom": None, "AmountTo": None, "ServiceGroupId": None,
                "ServiceId": None, "FundId": None, "ContractingFormId": None, "PCONumber": None}
        for i in range(5):
            try:
                r = self.s.post(BASE + "contract/search", data=json.dumps(body), timeout=180,
                                headers={"Content-Type": "application/json; charset=utf-8", "__RequestVerificationToken": self.token,
                                         "X-Requested-With": "XMLHttpRequest"})
                if r.status_code == 200:
                    return r.json()
            except (requests.RequestException, ValueError):
                pass
            time.sleep(5 * (i + 1))
            self.refresh()
        raise RuntimeError(f"registry search failed {d_from}-{d_to} @{start}")


def month_range(a, b):
    y, m = map(int, a.split("-"))
    y2, m2 = map(int, b.split("-"))
    while (y, m) <= (y2, m2):
        yield y, m
        y, m = (y + 1, 1) if m == 12 else (y, m + 1)


def fetch(a, b):
    RAW.mkdir(parents=True, exist_ok=True)
    reg = Registry()
    today = date.today()
    recent = {(today.year, today.month), ((today.year, today.month - 1) if today.month > 1 else (today.year - 1, 12))}
    for y, m in month_range(a, b):
        out = RAW / f"{y}-{m:02d}.json"
        if out.exists() and (y, m) not in recent:
            continue
        if date(y, m, 1) > today:
            break
        last = calendar.monthrange(y, m)[1]
        d_from, d_to = f"01/{m:02d}/{y}", f"{last:02d}/{m:02d}/{y}"
        rows, start, total = [], 0, None
        while total is None or start < total:
            d = reg.search(d_from, d_to, start)
            total = d["recordsFiltered"]
            rows += d["data"]
            start += PAGE
            time.sleep(1)
        out.write_text(json.dumps(rows, ensure_ascii=False))
        print(f"{y}-{m:02d}: {len(rows)} of {total}", flush=True)


AMEND = RAW / "amendments.json"
SEED = ROOT / "scraper" / "seed" / "amendments.json"
STALE_DAYS = 45


def compact_amendment(a):
    """Keep what the site uses. AmountToPay on an amendment is the change it makes (often 0 for a time
    extension, sometimes negative), not the new total."""
    return {"l": a["Amendment"], "id": a["ContractId"], "grant": a["DateOfGrant"], "from": a["EffectiveDateFrom"],
            "to": a["EffectiveDateTo"], "amt": a["AmountToPay"], "doc": a["DocumentWithoutSocialSecurityId"],
            "cancel": a["CancellationDate"]}


def load_amendments():
    have = json.loads(SEED.read_text()) if SEED.exists() else {}
    if AMEND.exists():
        have.update(json.loads(AMEND.read_text()))
    return have


def amend(max_minutes):
    """Fetch the amendments of every contract the registry marks as amended: never-fetched contracts first
    (largest first), then ones not checked in STALE_DAYS. Stops cleanly after max_minutes; rerun to continue."""
    rows = [r for f in sorted(RAW.glob("20*.json")) for r in json.loads(f.read_text()) if r["HasAmendments"]]
    have = load_amendments()
    today = date.today()
    key = lambda r: f'{r["EntityId"]}|{r["ContractNumber"]}'
    new = sorted((r for r in rows if key(r) not in have), key=lambda r: -(r["AmountToPay"] or 0))
    stale = sorted((r for r in rows if key(r) in have and (today - date.fromisoformat(have[key(r)]["t"])).days >= STALE_DAYS),
                   key=lambda r: have[key(r)]["t"])
    todo = new + stale
    print(f"amendments: {len(rows)} amended contracts, {len(new)} new, {len(stale)} stale", flush=True)
    reg, t0, done = Registry(), time.time(), 0
    reg.refresh()
    for r in todo:
        if time.time() - t0 > max_minutes * 60:
            break
        body = json.dumps({"model": {"ContractNumber": r["ContractNumber"], "EntityId": r["EntityId"]}})
        for i in range(4):
            try:
                x = reg.s.post(BASE + "contract/getamendments", data=body, timeout=60,
                               headers={"Content-Type": "application/json; charset=utf-8", "__RequestVerificationToken": reg.token,
                                        "X-Requested-With": "XMLHttpRequest"})
                if x.status_code == 200:
                    have[key(r)] = {"t": today.isoformat(), "a": [compact_amendment(a) for a in x.json()]}
                    break
            except (requests.RequestException, ValueError):
                pass
            time.sleep(5 * (i + 1))
            reg.refresh()
        done += 1
        if done % 500 == 0:
            AMEND.write_text(json.dumps(have, ensure_ascii=False))
            print(f"  {done}/{len(todo)}", flush=True)
        time.sleep(0.2)
    AMEND.write_text(json.dumps(have, ensure_ascii=False))
    print(f"amendments: fetched {done}, {len(todo) - done} left for the next run", flush=True)


if __name__ == "__main__":
    if sys.argv[1] == "fetch":
        fetch(sys.argv[2], sys.argv[3])
    elif sys.argv[1] == "amend":
        amend(float(sys.argv[2]) if len(sys.argv) > 2 else 30)
