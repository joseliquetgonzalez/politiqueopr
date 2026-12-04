"""
Merge validated roll calls (data/votes.json, from votes.py) into measures, legislators and stats.

Only sheets whose individual votes add up exactly to SUTRA's official totals are used.
Voice votes ("Confirmado según regla 47.7") are shown on the measure but excluded from
individual voting statistics, since they do not record an individual position.
"""
import json
from collections import Counter, defaultdict
from itertools import combinations
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
VOTES = ROOT / "data" / "votes.json"
YN = ("yes", "no")


def party_majority(votes, party_of):
    """{party: 'yes'|'no'|None} — majority among the party's members who voted yes/no."""
    tally = defaultdict(Counter)
    for lid, v in votes.items():
        if v in YN:
            tally[party_of.get(lid)][v] += 1
    out = {}
    for p, c in tally.items():
        out[p] = "yes" if c["yes"] > c["no"] else ("no" if c["no"] > c["yes"] else None)
    return out


def apply(measures, leg, stats):
    if not VOTES.exists():
        return
    sheets = json.loads(VOTES.read_text())
    by_doc = {(s["mid"], s["url"]): s for s in sheets}
    party_of = {lid: L["party"] for lid, L in leg.items()}
    mref = {m["id"]: m for m in measures}

    # ---- attach to events
    rollcalls = []
    for m in measures:
        for i, e in enumerate(m["events"]):
            s = by_doc.get((m["id"], (e.get("docs") or [None])[0]))
            if not s or not e.get("votes"):
                continue
            if s["status"] != "ok" or s["official"] != e["votes"]:  # a sheet only counts for the event whose totals it matched
                e["roll_status"] = "unvalidated"
                continue
            votes = {lid: v for lid, v in s["votes"].items() if lid in leg}
            by_party = defaultdict(Counter)
            for lid, v in votes.items():
                by_party[party_of[lid]][v] += 1
            e["roll"] = {
                "method": s["method"], "voice": bool(s.get("voice")), "chamber": s["chamber"],
                "votes": votes, "by_party": {p: dict(c) for p, c in by_party.items()},
            }
            if not s.get("voice"):
                rollcalls.append({"mid": m["id"], "ev": i, "date": e["date"], "chamber": s["chamber"], "votes": votes,
                                  "official": e["votes"], "maj": party_majority(votes, party_of)})

    # ---- per legislator
    agg = defaultdict(lambda: Counter())
    dissents = defaultdict(list)
    pair_shared, pair_agree = Counter(), Counter()
    for rc in rollcalls:
        for lid, v in rc["votes"].items():
            a = agg[lid]
            a["rollcalls"] += 1
            a[v] += 1
            maj = rc["maj"].get(party_of[lid])
            if v in YN and maj:
                a["party_votes"] += 1
                if v != maj:
                    a["dissent"] += 1
                    dissents[lid].append({"mid": rc["mid"], "ev": rc["ev"], "date": rc["date"], "vote": v, "party_vote": maj})
        if not rc["official"]["no"]:  # agreement is measured on divided votes only; unanimous ones say nothing
            continue
        voters = sorted(l for l, v in rc["votes"].items() if v in YN)
        for x, y in combinations(voters, 2):
            pair_shared[(x, y)] += 1
            if rc["votes"][x] == rc["votes"][y]:
                pair_agree[(x, y)] += 1

    agree_of = defaultdict(list)
    for (x, y), n in pair_shared.items():
        if n < 25:
            continue
        r = pair_agree[(x, y)] / n
        agree_of[x].append((y, r, n))
        agree_of[y].append((x, r, n))

    for lid, L in leg.items():
        a = agg.get(lid)
        if not a:
            L["voting"] = None
            continue
        others = [t for t in agree_of[lid] if party_of[t[0]] != L["party"]]
        L["voting"] = {
            "rollcalls": a["rollcalls"], "yes": a["yes"], "no": a["no"], "abstain": a["abstain"], "absent": a["absent"],
            "attendance": round(1 - a["absent"] / a["rollcalls"], 4),
            "party_votes": a["party_votes"], "dissent": a["dissent"],
            "dissent_rate": round(a["dissent"] / a["party_votes"], 4) if a["party_votes"] else 0,
            "dissents": sorted(dissents[lid], key=lambda d: d["date"] or "", reverse=True)[:25],
            "closest_other_party": [{"lid": o, "rate": round(r, 4), "n": n} for o, r, n in sorted(others, key=lambda t: -t[1])[:6]],
            "least_aligned": [{"lid": o, "rate": round(r, 4), "n": n} for o, r, n in sorted(agree_of[lid], key=lambda t: t[1])[:6]],
        }

    # ---- chamber/party level
    cohesion = defaultdict(lambda: [0, 0])  # (chamber, party) -> [with majority, yes/no votes]
    for rc in rollcalls:
        for lid, v in rc["votes"].items():
            maj = rc["maj"].get(party_of[lid])
            if v in YN and maj:
                k = f"{rc['chamber']}|{party_of[lid]}"
                cohesion[k][1] += 1
                cohesion[k][0] += v == maj

    all_vote_events = [(m, e) for m in measures for e in m["events"] if e.get("votes")]
    contested = [(m, e) for m, e in all_vote_events if e["votes"]["no"] > 0]
    divisive = sorted(
        (rc for rc in rollcalls if rc["official"]["no"] > 0),
        key=lambda rc: (abs(rc["official"]["yes"] - rc["official"]["no"]), -(len(rc["date"] or ""))),
    )[:20]
    party_split = Counter()  # rollcalls where majorities of PNP and PPD disagreed
    for rc in rollcalls:
        a, b = rc["maj"].get("PNP"), rc["maj"].get("PPD")
        if a and b:
            party_split["both"] += 1
            party_split["split"] += a != b

    stats["votes"] = {
        "sheets": len(sheets),
        "validated": sum(1 for s in sheets if s["status"] == "ok"),
        "voice": sum(1 for s in sheets if s["status"] == "ok" and s.get("voice")),
        "rollcalls": len(rollcalls),
        "vote_events": len(all_vote_events),
        "unanimous_share": round(1 - len(contested) / len(all_vote_events), 4) if all_vote_events else None,
        "cohesion": {k: round(w / t, 4) for k, (w, t) in cohesion.items() if t >= 200},
        "pnp_ppd": dict(party_split),
        "divisive": [{"mid": rc["mid"], "ev": rc["ev"], "date": rc["date"], "chamber": rc["chamber"], "official": rc["official"],
                      "ref": mref[rc["mid"]]["ref"], "title": mref[rc["mid"]]["title"][:200],
                      "event": mref[rc["mid"]]["events"][rc["ev"]]["name"],
                      "by_party": mref[rc["mid"]]["events"][rc["ev"]]["roll"]["by_party"]} for rc in divisive],
    }
    print(f"votes: {stats['votes']['validated']}/{stats['votes']['sheets']} sheets validated, {len(rollcalls)} roll calls used")
