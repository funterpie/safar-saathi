#!/usr/bin/env python3
"""data/pbs/network_routes.json -> data/pbs/network_import.json (for scripts/import-network.mjs) + public/routes/<CODE>.json (map lines).
Fare distance (stops.km) = cumulative straight-line distance between consecutive stops x 1.2, same rule as the original routes."""
import json, math, os
ROOT = os.path.join(os.path.dirname(__file__), "..")
data = json.load(open(os.path.join(ROOT, "data/pbs/network_routes.json")))
def hav(a, b):
    R = 6371.0; p1, p2 = math.radians(a[0]), math.radians(b[0]); dp = p2 - p1; dl = math.radians(b[1] - a[1])
    x = math.sin(dp/2)**2 + math.cos(p1)*math.cos(p2)*math.sin(dl/2)**2; return 2*R*math.asin(math.sqrt(x))
out = []
for r in data:
    km, stops = 0.0, []
    for i, s in enumerate(r["stops"]):
        if i: km += hav((r["stops"][i-1]["lat"], r["stops"][i-1]["lng"]), (s["lat"], s["lng"])) * 1.2
        stops.append({"name": s["name"], "lat": round(s["lat"], 6), "lng": round(s["lng"], 6), "seq": i + 1, "km": round(km, 2), "leg_seconds": s.get("leg_s", 0), "estimated": bool(s.get("estimated"))})
    total = stops[-1]["km"]; mins = round(sum(s["leg_seconds"] for s in stops) / 60, 1)
    out.append({"code": r["code"], "name": r["name"], "color": r["color"], "total_km": total, "free_flow_min": mins, "source": r["source"], "stops": stops})
    json.dump({"code": r["code"], "name": r["name"], "color": r["color"], "total_km": total, "geometry": r["geometry"], "stops": [{"name": s["name"], "lat": s["lat"], "lng": s["lng"], "km": s["km"], "estimated": s["estimated"]} for s in stops]},
              open(os.path.join(ROOT, "public/routes", r["code"] + ".json"), "w"), ensure_ascii=False)
    print(f"{r['code']:10s} {len(stops):3d} stops {total:6.1f} km  (dropped {len(r['dropped'])})")
json.dump(out, open(os.path.join(ROOT, "data/pbs/network_import.json"), "w"), ensure_ascii=False)
