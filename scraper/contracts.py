"""Government contracts from the Contralor's public Registro de Contratos (consultacontratos.ocpr.gov.pr).

Every agency, public corporation and municipality must register its contracts (and amendments) with the
Oficina de la Contralora. The registry's own search page loads results from a JSON endpoint; this script
uses that endpoint, one month of grant dates at a time, one request at a time.

  python scraper/contracts.py fetch 2025-01 2026-12     # resumable; months already saved are skipped
                                                        # (the current and previous month are always refreshed)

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


if __name__ == "__main__":
    if sys.argv[1] == "fetch":
        fetch(sys.argv[2], sys.argv[3])
