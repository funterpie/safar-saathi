#!/usr/bin/env python3
"""Build real route data for Safar Saathi.
Stop NAMES and ORDER come from the Think Transportation Karachi Bus Route Map (KHI-MAP-08, docs/karachi-bus-route-map.pdf).
Coordinates: OpenStreetMap Nominatim geocoding. Road geometry + distances: OSRM driving route through the stops in order.
Output: data/pbs/routes.json  (review the 'flags' and the 'geocoded_as' fields, then run scripts/routes_json_to_sql.py)
Usage: python3 scripts/build_pbs_data.py
"""
import json, math, time, urllib.parse, urllib.request, sys, os

UA = "safar-saathi-hackathon/1.0 (student project)"
OUT = os.path.join(os.path.dirname(__file__), "..", "data", "pbs", "routes.json")

NK = "67.03,25.03,67.10,24.94"      # North Karachi box
NN = "67.01,24.95,67.07,24.90"      # North Nazimabad / Nazimabad box
ROUTES = [
    {"code": "GL", "name": "BRT Green Line (Karimi - Numaish)", "color": "#16a34a", "stops": [
        ("Karimi Chowrangi", ["Karimi Chowrangi"], None), ("4K Chowrangi", ["4K Chowrangi"], None),
        ("2 Mint Chowrangi", ["2 Minute Chowrangi"], None), ("Aisha Complex", ["Aisha Complex"], NK),
        ("Power House Chowrangi", ["Power House Chowrangi"], NK),
        ("Nagan Chowrangi", ["Nagan Chowrangi"], None),
        ("Sakhi Hasan Chowrangi", ["Sakhi Hasan Chowrangi", "Sakhi Hassan Chowrangi", "Sakhi Hassan", "Sakhi Hasan"], None),
        ("Five Star Chowrangi", ["Five Star Chowrangi", "Five Star Roundabout", "5 Star Chowrangi", "Five Star"], NN),
        ("Hyderi Market", ["Hyderi Market"], NN), ("KDA Chowrangi", ["KDA Chowrangi", "KDA roundabout"], NN),
        ("Board Office", ["Board Office Chowrangi", "Board Office", "Intermediate Board Karachi"], NN),
        ("Annu Bhai Park", ["Annu Bhai Park"], NN), ("Nazimabad No. 1", ["Nazimabad Number 1", "Nazimabad No 1", "Nazimabad"], NN),
        ("Lasbela", ["Lasbela Chowk", "Lasbela"], None), ("Guru Mandir", ["Guru Mandir", "Gurumandir", "Gurmandir Chowrangi"], None),
        ("Numaish Chowrangi", ["Numaish Chowrangi"], None),
    ]},
    {"code": "R10", "name": "R10 Numaish - Clifton (section of Numaish - Ibrahim Hyderi)", "color": "#eab308", "stops": [
        ("Numaish Chowrangi", ["Numaish Chowrangi"], None), ("Metropole", ["Metropole Hotel Karachi"], None), ("Frere Hall", ["Frere Hall"], None),
        ("Teen Talwar", ["Teen Talwar"], None), ("Do Talwar", ["Do Talwar"], None),
        ("Abdullah Shah Ghazi", ["Abdullah Shah Ghazi Shrine"], None), ("Dolmen Mall Clifton", ["Dolmen Mall Clifton"], None),
    ]},
]

def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=40) as r:
        return json.load(r)

CACHE_PATH = os.path.join(os.path.dirname(__file__), "..", "data", "pbs", "geocache.json")
CACHE = json.load(open(CACHE_PATH)) if os.path.exists(CACHE_PATH) else {}

def geocode(queries, bbox=None):
    for q in queries:
        key = f"{q}|{bbox}"
        if key not in CACHE:
            params = {"q": q + ", Karachi, Pakistan", "format": "json", "limit": 1, "viewbox": bbox or "66.8,25.2,67.4,24.7", "bounded": 1}
            time.sleep(1.2)  # Nominatim policy: max 1 request/second
            res = get("https://nominatim.openstreetmap.org/search?" + urllib.parse.urlencode(params))
            CACHE[key] = [float(res[0]["lat"]), float(res[0]["lon"]), res[0]["display_name"][:90]] if res else None
            json.dump(CACHE, open(CACHE_PATH, "w"), ensure_ascii=False)
        if CACHE[key]: return tuple(CACHE[key])
    return None

def hav(a, b):
    R = 6371.0; p1, p2 = math.radians(a[0]), math.radians(b[0]); dphi = p2 - p1; dl = math.radians(b[1] - a[1])
    x = math.sin(dphi/2)**2 + math.cos(p1)*math.cos(p2)*math.sin(dl/2)**2
    return 2*R*math.asin(math.sqrt(x))

def thin(coords, max_pts=700):
    if len(coords) <= max_pts: return coords
    step = len(coords) / max_pts
    return [coords[int(i*step)] for i in range(max_pts)] + [coords[-1]]

out = []
for r in ROUTES:
    flags, stops = [], []
    for name, queries, bbox in r["stops"]:
        g = geocode(queries, bbox)
        if not g:
            flags.append(f"NOT FOUND: {name}"); print("  !! not found:", name, file=sys.stderr); continue
        stops.append({"name": name, "lat": g[0], "lng": g[1], "geocoded_as": g[2]})
        print(f"{r['code']} {name}: {g[0]:.5f},{g[1]:.5f}  <- {g[2][:60]}", flush=True)
    # OSRM route through stops in order
    coords = ";".join(f"{s['lng']},{s['lat']}" for s in stops)
    time.sleep(1)
    j = get(f"https://router.project-osrm.org/route/v1/driving/{coords}?overview=full&geometries=geojson&steps=false")
    if j.get("code") != "Ok": flags.append("OSRM failed: " + str(j.get("code"))); out.append({**r, "stops": stops, "flags": flags}); continue
    route = j["routes"][0]; cum = 0.0
    for i, s in enumerate(stops):
        if i == 0: s.update(km=0.0, leg_m=0, leg_s=0)
        else:
            leg = route["legs"][i-1]; cum += leg["distance"]/1000
            s.update(km=round(cum, 2), leg_m=round(leg["distance"]), leg_s=round(leg["duration"]))
            straight = hav((stops[i-1]["lat"], stops[i-1]["lng"]), (s["lat"], s["lng"]))
            if leg["distance"]/1000 > max(1.0, straight*3.0): flags.append(f"DETOUR {stops[i-1]['name']} -> {s['name']}: road {leg['distance']/1000:.1f} km vs straight {straight:.1f} km (stop order or geocode may be wrong)")
            if leg["distance"] > 7000: flags.append(f"LONG LEG {stops[i-1]['name']} -> {s['name']}: {leg['distance']/1000:.1f} km")
    out.append({"code": r["code"], "name": r["name"], "color": r["color"], "total_km": round(cum, 2), "total_min_free_flow": round(route["duration"]/60, 1),
                "stops": stops, "geometry": thin(route["geometry"]["coordinates"]), "flags": flags,
                "source": "Stop names/order: Think Transportation Karachi Bus Route Map KHI-MAP-08. Coordinates: OSM Nominatim. Road path/distance: OSRM. Verify before production."})
    print(f"== {r['code']}: {len(stops)} stops, {cum:.1f} km, {len(flags)} flags", flush=True)

with open(OUT, "w") as f: json.dump(out, f, ensure_ascii=False)
print("wrote", OUT)
