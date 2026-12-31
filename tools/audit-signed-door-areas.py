"""Read the 296-district files as data. No game modules, requests or generated worlds.

Run from the repository with Python 3. Optionally pass --cards FILE, a JSON object
containing revision, manifestDigest and cards. Each card is {id, text} with the
public door ID and its one visible area line collected on the official site.
The pin must be independently checked against the release under review.
Never supply a session dump. This audit cannot establish title or tenancy.
"""
import argparse
from collections import Counter, defaultdict
from decimal import Decimal, ROUND_HALF_UP
from hashlib import sha256
import json
from math import isclose, isfinite
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1] / "development/map-versioning/rebuild/rail-map"
GROUPS = ("housing", "services")
FORMAT = {"world": "YD", "major": 1, "minor": 0, "frame": "XL-KM-SE-1", "unitsPerMetre": 24}
M2 = FORMAT["unitsPerMetre"] ** 2


def check(condition, message):
    if not condition:
        raise ValueError(message)


def raw(path, mib):
    check(not path.is_symlink() and path.is_file() and 0 < path.stat().st_size <= mib * 1024 * 1024,
          "invalid input file " + path.name)
    return path.read_bytes()


def read(name, desc):
    limit = {"manifest.json": 4, "directory.json": 32}.get(name, 16)
    data = raw(ROOT / name, limit)
    size_ok = name == "manifest.json" or (positive(desc["bytes"]) and len(data) == desc["bytes"])
    check(size_ok and sha256(data).hexdigest() == desc["digest"],
          "wrong byte count or digest for " + name)
    return json.loads(data)


def require_format(record):
    check(all(type(record.get(k)) is type(v) and record[k] == v for k, v in FORMAT.items()),
          "expected YD v1.0, XL-KM-SE-1, 24 units per metre")


def valid_id(value):
    return (isinstance(value, str) and 0 < len(value) <= 256 and value.strip() == value
            and not re.search(r"[\x00-\x1f\x7f]", value))


def positive(x):
    return type(x) is int and 0 < x < 2 ** 53


def close(a, b):
    return type(a) in (float, int) and isfinite(a) and abs(a-b) < 1e-6


def one_decimal(value):
    # Browser Number.toFixed(1) rounds the binary value, ties away from zero.
    return str(Decimal.from_float(float(value)).quantize(Decimal("0.1"), rounding=ROUND_HALF_UP))


def measurement(district, design):
    footprint = design["frontage"] * design["depth"] / M2
    check(abs(footprint * design["levels"] - design["grossM2"]) <= 1e-6, "unverified card area")
    line = (f"占地 {one_decimal(footprint)} ㎡ · {design['levels']} 层 · "
            f"总楼面 {one_decimal(design['grossM2'])} ㎡")
    return {"district": district, "kind": design["kind"], "frontage": design["frontage"],
            "depth": design["depth"], "levels": design["levels"], "footprintM2": footprint,
            "grossM2": design["grossM2"], "expected": line}


def verify_cards(cards, found):
    verified = []
    for door, text in cards.items():
        check(door in found, "card has no matching reference")
        entry = found[door]
        check(entry["expected"] == text, "card differs from the measured design in " + entry["district"])
        verified.append(dict(entry, id=door, text=text))
    return verified


def prefix(key):
    if re.fullmatch(r"[A-Z0-9-]+/[a-z]+/[0-9]+", key):
        return "xlb-" + key.lower().replace("/", "-") + "-"
    return "xlb-z" + key.encode().hex() + "-"


def read_cards(path, pin):
    if path is None:
        return {}
    data = json.loads(raw(path, 1))
    check(set(data) == {"revision", "manifestDigest", "cards"} and
          all(data[k] == pin[k] for k in ("revision", "manifestDigest")), "unmatched card revision")
    check(isinstance(data["cards"], list) and data["cards"], "no cards")
    cards = {}
    for card in data["cards"]:
        check(set(card) == {"id", "text"} and isinstance(card["text"], str)
              and valid_id(card["id"]) and card["id"] not in cards, "invalid or duplicate card")
        cards[card["id"]] = card["text"]
    return cards


def ledger(shard, index, cards, lookups, found, prefixes):
    designs, old = shard["specs"], shard["legacy"]
    old_ids = [entry[0] for entry in old]
    district = shard["district"]
    check(len(set(old_ids)) == len(old_ids) and sorted(old_ids) == sorted(index["doors"])
          and all(valid_id(k) and not k.startswith("xlb-") for k in old_ids), district + " retained door list")
    check(sorted(p["id"] for p in shard["places"]) == sorted(index["places"]), district + " place list")
    used = Counter()
    retained = Counter()
    seen = set()
    for place in shard["places"]:
        key = prefix(place["id"])
        check(valid_id(place["id"]) and valid_id(key) and key not in prefixes, "duplicate place")
        prefixes.add(key)
        wanted = lookups.get(key, {})
        serial = 1
        for block in place["blocks"]:
            check(isinstance(block, list) and len(block) >= 8 and positive(block[7])
                  and block[7] == serial and block[5:7] != [[], []], district + " allocation")
            i, j, width, height, axis = block[:5]
            # XL-KM-SE-1 national grid, as in city2d-grid.js. No world initialization.
            check(all(type(v) is int for v in block[:5]) and axis in (0, 1) and
                  1 <= width <= 4 and 1 <= height <= 4 and i >= 0 and j >= 0
                  and i + width < 20829 and j + height < 22901, district + " invalid block")
            for row in block[5:7]:
                check(isinstance(row, list), district + " invalid row")
                for code in row:
                    if type(code) is not int:
                        raise ValueError(district + " invalid reference")
                    if code < 0:
                        k = -code-1
                        check(k < len(old) and k not in seen, district + " reused or missing old door")
                        seen.add(k)
                        door, design = old[k][:2]
                        check(type(design) is int and design >= 0, district + " invalid retained design")
                        retained[design] += 1
                    else:
                        door, design = wanted.get(serial), code
                        serial += 1
                    used[design] += 1
                    if door in cards:
                        check(door not in found and design < len(designs), district + " ambiguous door")
                        found[door] = measurement(district, designs[design])
        check(type(place["highWater"]) is int and place["highWater"] == serial - 1, district + " last serial")
    check(len(seen) == len(old) and all(i < len(designs) for i in used), district + " unresolved codes")
    result = {g: Counter() for g in GROUPS}
    for n, spec in enumerate(designs):
        label = f"{district} design {n}"
        check(spec["kind"] in ("housing", "service") and
              all(positive(spec[k]) for k in ("frontage", "depth", "levels")), label + " dimensions")
        foot = spec["frontage"] * spec["depth"]
        gross = foot * spec["levels"]
        check(gross < 2**53, label + " exceeds exact integer range")
        check(close(spec["grossM2"], gross/M2), label + " gross")
        if spec["kind"] == "housing" or "footprintM2" in spec:
            check(close(spec.get("footprintM2"), foot/M2), label + " footprint")
        check(all(type(spec[k]) in (int, float) and 0 <= spec[k] <= spec["grossM2"] + 1e-6
                  for k in ("usableM2", "freeM2", "walkableM2")) and
              spec["walkableM2"] <= spec["freeM2"] + 1e-6, label + " usable bounds")
        totals = result["housing" if spec["kind"] == "housing" else "services"]
        count = used[n]
        totals.update(buildings=count, legacyBuildings=retained[n], footprint=foot*count, gross=gross*count)
    return result


def compare(counts, summary, label):
    for group in GROUPS:
        row, expected = counts[group], summary[group]
        for key in ("buildings", "legacyBuildings"):
            check(type(expected[key]) is int and row[key] == expected[key], f"{label} {group} {key}")
        for key in ("footprint", "gross"):
            value = expected[key + "M2"]
            check(type(value) in (int, float) and isclose(row[key]/M2, value, rel_tol=0, abs_tol=0.0001),
                  f"{label} {group} {key}")


def public(counts):
    return {g: dict(buildings=row["buildings"], legacyBuildings=row["legacyBuildings"],
                    footprintM2=row["footprint"]/M2, grossM2=row["gross"]/M2)
            for g, row in counts.items()}


def audit(path=None):
    shards = ROOT / "districts"
    check(not ROOT.is_symlink() and not shards.is_symlink() and shards.is_dir()
          and {p.name for p in ROOT.iterdir()} == {"pin.json", "manifest.json", "directory.json", "districts"},
          "unexpected map layout")
    pin = json.loads(raw(ROOT / "pin.json", 1))
    manifest = read("manifest.json", {"digest": pin["manifestDigest"]})
    require_format(pin)
    require_format(manifest["format"])
    check(valid_id(pin["revision"]) and manifest["revision"] == pin["revision"]
          and manifest["status"] in ("candidate", "approved") and manifest["seams"] == 405,
          "unexpected national snapshot")
    directory = read("directory.json", manifest["directory"])
    by_id = {row["id"]: row for row in directory}
    check(len(by_id) == len(directory) == len(manifest["districts"]) == manifest["summary"]["districts"] == 296,
          "wrong district count")
    check({p.name for p in shards.iterdir()} == {key+".json" for key in by_id}, "unlisted or missing shard")
    cities, states = set(), set()
    cards = read_cards(path, pin)
    lookups = defaultdict(dict)
    for door in cards:
        if door.startswith("xlb-"):
            key, _, suffix = door.rpartition("-")
            check(re.fullmatch("[1-9a-z][0-9a-z]*", suffix), "invalid door serial")
            lookups[key+"-"][int(suffix, 36)] = door
    districts, found, old, prefixes = {}, {}, set(), set()
    totals = {g: Counter() for g in GROUPS}
    for ref in manifest["districts"]:
        key = ref["id"]
        check(key not in districts and key in by_id and
              re.fullmatch("YD-[A-Z0-9]+-[A-Z0-9]+-[A-Z0-9]+", key), "invalid district")
        index = by_id[key]
        city, state = key.rsplit("-", 1)[0], key.rsplit("-", 2)[0]
        cities.add(city)
        states.add(state)
        shard = read("districts/"+key+".json", ref)
        require_format(shard["format"])
        check(shard["city"] == ref["city"] == city and shard["state"] == ref["state"] == state
              and shard["district"] == key and positive(ref["settlements"]) and len(index["places"]) == ref["settlements"]
              and old.isdisjoint(index["doors"]), key + " index")
        old.update(index["doors"])
        counts = ledger(shard, index, cards, lookups, found, prefixes)
        compare(counts, ref["summary"], key)
        districts[key] = public(counts)
        for group in GROUPS:
            totals[group].update(counts[group])
    compare(totals, manifest["summary"], "national")
    check(len(prefixes) == manifest["summary"]["settlements"] == 18138 and
          len(cities) == manifest["summary"]["cities"] == 63 and
          len(states) == manifest["summary"]["states"] == 12, "incomplete hierarchy")
    checked = verify_cards(cards, found)
    return {"revision": pin["revision"], "manifestDigest": pin["manifestDigest"],
            "manifestStatus": manifest["status"], "unitsPerMetre": FORMAT["unitsPerMetre"],
            "scope": "Static rectangular designs and reference counts only. No ownership or game acceptance.",
            "districts": districts, "settlements": len(prefixes), "totals": public(totals),
            "cardsVerified": len(checked), "checkedCards": checked}


if __name__ == "__main__":
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument("--cards", type=Path)
    try:
        report = audit(args.parse_args().cards)
    except (ValueError, TypeError, IndexError, KeyError, OSError, OverflowError) as exc:
        args.error(f"area audit failed: {exc}")
    print(json.dumps(report, indent=2, ensure_ascii=False, allow_nan=False))
