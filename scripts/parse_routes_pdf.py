#!/usr/bin/env python3
"""docs/karachi_bus_routes_updated.pdf -> data/pbs/network.json (route code, name, ordered stop NAMES). Run: python3 scripts/parse_routes_pdf.py
The PDF is a team-compiled list (partly from unofficial sources, see its footer), NOT an official SMTA map. R5-R7 are marked inactive there and skipped."""
import json, os, re, subprocess
ROOT = os.path.join(os.path.dirname(__file__), "..")
txt = subprocess.run(["pdftotext", "-layout", os.path.join(ROOT, "docs/karachi_bus_routes_updated.pdf"), "-"], capture_output=True, text=True).stdout
CODES = ["GREEN", "ORANGE"] + [f"R{i}" for i in range(1, 15)] + ["DD01"] + [f"EV{i}" for i in range(1, 6)]
INACTIVE = {"R5", "R6", "R7"}
lines = [l.rstrip() for l in txt.splitlines()]
head = re.compile(r"^\s*(" + "|".join(CODES) + r")\*?\s{2,}(\S.* – \S.*)$")
stop_re = re.compile(r"→")
routes, cur = [], None
for ln in lines:
    m = head.match(ln)
    if m:
        cur = {"code": m.group(1), "name": m.group(2).strip(), "raw": ""}; routes.append(cur); continue
    if cur is None: continue
    if not ln.strip() or ln.strip().startswith(("Karachi Bus Routes", "Double Decker", "EV Bus", "Peoples Bus", "Underlined")): 
        if not ln.strip(): cur = None if cur and cur["raw"] else cur
        continue
    cur["raw"] += " " + ln.strip()
out = []
for r in routes:
    names = [re.sub(r"\s+", " ", s).strip() for s in r["raw"].split("→") if s.strip()]
    if r["code"] in INACTIVE or len(names) < 3: continue
    out.append({"code": "BRT-GREEN" if r["code"] == "GREEN" else "BRT-ORANGE" if r["code"] == "ORANGE" else r["code"], "name": r["name"], "stops": names})
json.dump(out, open(os.path.join(ROOT, "data/pbs/network.json"), "w"), ensure_ascii=False, indent=1)
for r in out: print(f"{r['code']:10s} {len(r['stops']):3d} stops  {r['name']}")
print("unique stop names:", len({s for r in out for s in r['stops']}))
