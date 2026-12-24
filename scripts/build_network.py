#!/usr/bin/env python3
"""data/pbs/network.json (stop names, from the team's routes PDF) -> data/pbs/network_routes.json (coordinates, road line, durations).
Coordinates: OSM Nominatim (cached in data/pbs/geocache.json, 1 request/second). Road line + durations: OSRM.
Stops that the geocoder clearly misplaced (spikes far off the corridor, duplicates, not found) are DROPPED and listed in 'dropped'. Review them.
Run: python3 scripts/build_network.py   (about 5 minutes the first time)"""
import json, math, os, sys, time, urllib.parse, urllib.request
ROOT = os.path.join(os.path.dirname(__file__), ".."); UA = "safar-saathi-hackathon/1.0 (student project)"
CACHE_PATH = os.path.join(ROOT, "data/pbs/geocache.json"); CACHE = json.load(open(CACHE_PATH)) if os.path.exists(CACHE_PATH) else {}
net = json.load(open(os.path.join(ROOT, "data/pbs/network.json")))
SKIP = {"R10", "BRT-GREEN"}   # GL and R10 already exist in the database with live buses; they stay as they are
COLORS = ["#ef4444", "#f97316", "#8b5cf6", "#0ea5e9", "#14b8a6", "#d946ef", "#84cc16", "#e11d48", "#6366f1", "#059669", "#ca8a04", "#0891b2", "#7c3aed", "#db2777", "#475569", "#b45309"]

def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=45) as r: return json.load(r)
def geocode(name):
    for q in (name, name + " bus stop"):
        key = f"{q}|None"
        if key not in CACHE:
            params = {"q": q + ", Karachi, Pakistan", "format": "json", "limit": 1, "viewbox": "66.8,25.2,67.4,24.7", "bounded": 1}
            time.sleep(1.2)
            try: res = get("https://nominatim.openstreetmap.org/search?" + urllib.parse.urlencode(params))
            except Exception as e: print("  geocode error", name, e, file=sys.stderr); res = []
            CACHE[key] = [float(res[0]["lat"]), float(res[0]["lon"]), res[0]["display_name"][:90]] if res else None
            json.dump(CACHE, open(CACHE_PATH, "w"), ensure_ascii=False)
        if CACHE[key]: return CACHE[key]
    return None
def hav(a, b):
    R = 6371.0; p1, p2 = math.radians(a[0]), math.radians(b[0]); dp = p2 - p1; dl = math.radians(b[1] - a[1])
    x = math.sin(dp/2)**2 + math.cos(p1)*math.cos(p2)*math.sin(dl/2)**2; return 2*R*math.asin(math.sqrt(x))

names = sorted({s for r in net for s in r["stops"] if r["code"] not in SKIP})
print(f"geocoding {len(names)} unique stop names ...", flush=True)
coords = {}
for i, n in enumerate(names):
    g = geocode(n); coords[n] = g
    print(f"[{i+1}/{len(names)}] {n}: {'NOT FOUND' if not g else f'{g[0]:.4f},{g[1]:.4f}  {g[2][:50]}'}", flush=True)

out = []
for ri, r in enumerate(net):
    if r["code"] in SKIP: continue
    dropped = []
    items = [{"name": n, "g": coords.get(n), "est": False} for n in r["stops"]]   # original order, coordinate or None
    for it in items:
        if it["g"] is None: it["why"] = "not found by the geocoder"
    # spike removal on the stops we do have coordinates for: a stop that makes the line detour far off the corridor is a mis-geocode
    while True:
        good = [i for i, it in enumerate(items) if it["g"]]
        if len(good) <= 3: break
        worst, wi = 0.0, -1
        for k in range(1, len(good) - 1):
            a_, b_, c_ = items[good[k-1]]["g"], items[good[k]]["g"], items[good[k+1]]["g"]
            spike = hav(a_[:2], b_[:2]) + hav(b_[:2], c_[:2]) - hav(a_[:2], c_[:2])
            if spike > worst: worst, wi = spike, good[k]
        if worst > 3.0: items[wi]["why"] = f"geocoded {worst:.0f} km off the corridor"; items[wi]["g"] = None
        else: break
    good = [i for i, it in enumerate(items) if it["g"]]
    # trim ends that are far away from the rest
    while len(good) >= 2 and hav(items[good[0]]["g"][:2], items[good[1]]["g"][:2]) > 12: items[good[0]]["why"] = "first stop too far from the next"; items[good[0]]["g"] = None; good.pop(0)
    while len(good) >= 2 and hav(items[good[-1]]["g"][:2], items[good[-2]]["g"][:2]) > 12: items[good[-1]]["why"] = "last stop too far from the previous"; items[good[-1]]["g"] = None; good.pop()
    # fill gaps: a missing stop between two reliable stops (gap up to 10 km) is placed by interpolation and flagged as an estimate
    stops = []
    for i, it in enumerate(items):
        if it["g"]:
            if stops and not stops[-1].get("estimated") and hav((stops[-1]["lat"], stops[-1]["lng"]), it["g"][:2]) < 0.1: dropped.append(f"{it['name']}: same spot as {stops[-1]['name']}"); continue
            stops.append({"name": it["name"], "lat": it["g"][0], "lng": it["g"][1], "geocoded_as": it["g"][2]}); continue
        prev_i = max((j for j in good if j < i), default=None); next_i = min((j for j in good if j > i), default=None)
        if prev_i is not None and next_i is not None and hav(items[prev_i]["g"][:2], items[next_i]["g"][:2]) <= 10:
            f = (i - prev_i) / (next_i - prev_i); a_, b_ = items[prev_i]["g"], items[next_i]["g"]
            stops.append({"name": it["name"], "lat": a_[0] + f * (b_[0] - a_[0]), "lng": a_[1] + f * (b_[1] - a_[1]), "estimated": True,
                          "geocoded_as": f"ESTIMATE between {items[prev_i]['name']} and {items[next_i]['name']} ({it.get('why', 'no coordinates')})"})
            dropped.append(f"{it['name']}: placed by interpolation between {items[prev_i]['name']} and {items[next_i]['name']} ({it.get('why', '')})")
        else: dropped.append(f"{it['name']}: dropped ({it.get('why', 'no coordinates')}, no close reliable neighbours)")
    if len(stops) < 3: print(f"== {r['code']}: too few usable stops, skipped"); continue
    geometry, flags = None, []
    try:
        time.sleep(1)
        j = get("https://router.project-osrm.org/route/v1/driving/" + ";".join(f"{s['lng']},{s['lat']}" for s in stops) + "?overview=full&geometries=geojson&steps=false")
        if j.get("code") == "Ok":
            rt = j["routes"][0]; geometry = rt["geometry"]["coordinates"]
            for i, s in enumerate(stops): s["leg_s"] = 0 if i == 0 else round(rt["legs"][i-1]["duration"])
        else: flags.append("OSRM failed: " + str(j.get("code")))
    except Exception as e: flags.append("OSRM error: " + str(e))
    if geometry is None:   # fall back: straight lines between stops, 25 km/h
        geometry = [[s["lng"], s["lat"]] for s in stops]
        for i, s in enumerate(stops): s["leg_s"] = 0 if i == 0 else round(hav((stops[i-1]["lat"], stops[i-1]["lng"]), (s["lat"], s["lng"])) * 1.3 / 25 * 3600)
    step = max(1, len(geometry) // 500); geometry = geometry[::step] + ([geometry[-1]] if geometry[-1] != geometry[::step][-1] else [])
    out.append({"code": r["code"], "name": r["name"], "color": COLORS[ri % len(COLORS)], "stops": stops, "geometry": geometry, "dropped": dropped, "flags": flags,
                "source": "Stop names/order: team-compiled routes list (docs/karachi_bus_routes_updated.pdf, partly unofficial sources, not an official SMTA map). Coordinates: OSM Nominatim. Road line/durations: OSRM. Verify before production."})
    print(f"== {r['code']}: {len(stops)}/{len(r['stops'])} stops kept, {len(dropped)} dropped", flush=True)
json.dump(out, open(os.path.join(ROOT, "data/pbs/network_routes.json"), "w"), ensure_ascii=False)
print("wrote data/pbs/network_routes.json")
