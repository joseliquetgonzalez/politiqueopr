"""Find the SUTRA measure-id range of a past cuatrienio by binary search (ids are assigned in load order).

usage: python scraper/tools/term_bounds.py 2021-2024 135000 147000
"""
import re
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import sutra  # noqa: E402


def term(i):
    """Term of the nearest existing measure at or after id i (skips missing ids)."""
    for j in range(i, i + 15):
        html = sutra.get(f"{sutra.BASE}/medidas/{j}")
        time.sleep(0.3)
        if not html:
            continue
        m = re.search(r"Cuatrienio:\s*(\d{4}-\d{4})", sutra.clean(re.sub(r"<[^>]+>", " ", html)))
        if m:
            return m.group(1)
    return None


def bound(target, lo, hi, first):
    """first=True: smallest id in target; else largest id in target. lo/hi bracket the edge."""
    while hi - lo > 1:
        mid = (lo + hi) // 2
        t = term(mid)
        inside = t == target
        if first:
            lo, hi = (lo, mid) if inside else (mid, hi)
        else:
            lo, hi = (mid, hi) if inside else (lo, mid)
        print(f"  {mid}: {t}")
    return hi if first else lo


if __name__ == "__main__":
    target, lo, hi = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
    known = int(sys.argv[4]) if len(sys.argv) > 4 else (lo + hi) // 2
    a = bound(target, lo, known, True)
    b = bound(target, known, hi, False)
    print(f"{target}: ids {a}..{b}")
