#!/usr/bin/env python3
"""Dependency-free topology and elevation checks for candidate river networks.

This validates the directed river graph and profile data in hydrology.json. It
does not certify polygon clipping, catchment area, seasonal flow, water volume,
or river/lake connectivity; run verify.py for spatial checks.
"""
from __future__ import annotations

import argparse
import json
import math
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "design" / "world" / "hydrology.json"
XY_TOLERANCE_KM = 1e-7
Z_TOLERANCE_M = 1e-6
INTERSECTION_EPSILON = 1e-10


def _cross(a: tuple[float, float], b: tuple[float, float]) -> float:
    return a[0] * b[1] - a[1] * b[0]


def _subtract(a: tuple[float, float], b: tuple[float, float]) -> tuple[float, float]:
    return a[0] - b[0], a[1] - b[1]


def _distance(a: tuple[float, float], b: tuple[float, float]) -> float:
    return math.hypot(a[0] - b[0], a[1] - b[1])


def _on_segment(point: tuple[float, float], a: tuple[float, float], b: tuple[float, float]) -> bool:
    cross = abs(_cross(_subtract(point, a), _subtract(b, a)))
    scale = max(1.0, _distance(a, b))
    if cross > INTERSECTION_EPSILON * scale:
        return False
    return (
        min(a[0], b[0]) - XY_TOLERANCE_KM <= point[0] <= max(a[0], b[0]) + XY_TOLERANCE_KM
        and min(a[1], b[1]) - XY_TOLERANCE_KM <= point[1] <= max(a[1], b[1]) + XY_TOLERANCE_KM
    )


def segment_intersections(
    a: tuple[float, float],
    b: tuple[float, float],
    c: tuple[float, float],
    d: tuple[float, float],
) -> list[tuple[float, float]]:
    """Return distinct point intersections, including shared collinear ends."""
    r = _subtract(b, a)
    s = _subtract(d, c)
    denominator = _cross(r, s)
    q_minus_p = _subtract(c, a)
    scale = max(1.0, math.hypot(*r) * math.hypot(*s))

    if abs(denominator) <= INTERSECTION_EPSILON * scale:
        if abs(_cross(q_minus_p, r)) > INTERSECTION_EPSILON * max(1.0, math.hypot(*r)):
            return []
        candidates = []
        for point in (a, b, c, d):
            if _on_segment(point, a, b) and _on_segment(point, c, d):
                if not any(_distance(point, old) <= XY_TOLERANCE_KM for old in candidates):
                    candidates.append(point)
        return candidates

    t = _cross(q_minus_p, s) / denominator
    u = _cross(q_minus_p, r) / denominator
    tolerance = XY_TOLERANCE_KM / max(1.0, math.hypot(*r), math.hypot(*s))
    if -tolerance <= t <= 1 + tolerance and -tolerance <= u <= 1 + tolerance:
        return [(a[0] + t * r[0], a[1] + t * r[1])]
    return []


def _issue(code: str, **details: Any) -> dict[str, Any]:
    return {"code": code, **details}


def check_network(data: dict[str, Any]) -> dict[str, Any]:
    """Check river IDs, point profiles, confluences, crossings, and lake fields."""
    rivers = data.get("rivers", [])
    lakes = data.get("lakes", [])
    errors: list[dict[str, Any]] = []
    warnings: list[dict[str, Any]] = []

    ids = [river.get("id") for river in rivers]
    if len(ids) != len(set(ids)):
        errors.append(_issue("duplicate-river-id"))
    by_id = {river.get("id"): river for river in rivers if river.get("id") is not None}

    segment_count = 0
    segment_lengths: list[float] = []
    grades: list[float] = []
    outlet_rows: list[dict[str, Any]] = []
    river_lines: dict[str, list[tuple[float, float]]] = {}
    parent_children: dict[frozenset[str], tuple[str, tuple[float, float]]] = {}

    for river in rivers:
        river_id = river.get("id")
        path = river.get("path")
        downstream = river.get("downstream")
        if not isinstance(path, list) or len(path) < 2:
            errors.append(_issue("short-river-path", river=river_id, pointCount=len(path or [])))
            continue

        points: list[tuple[float, float, float]] = []
        malformed = False
        for index, point in enumerate(path):
            if not isinstance(point, list) or len(point) != 3:
                errors.append(_issue("invalid-river-point", river=river_id, index=index, point=point))
                malformed = True
                break
            try:
                values = tuple(float(value) for value in point)
            except (TypeError, ValueError):
                values = ()
            if len(values) != 3 or not all(math.isfinite(value) for value in values):
                errors.append(_issue("non-finite-river-point", river=river_id, index=index, point=point))
                malformed = True
                break
            points.append(values)
        if malformed:
            continue

        xy = [(point[0], point[1]) for point in points]
        river_lines[river_id] = xy
        seen: dict[tuple[float, float], int] = {}
        for index, point in enumerate(xy):
            if point in seen and index - seen[point] > 1:
                errors.append(
                    _issue("repeated-river-vertex", river=river_id, firstIndex=seen[point], secondIndex=index, xy=list(point))
                )
            seen[point] = index

        for index, (a, b) in enumerate(zip(points, points[1:])):
            segment_count += 1
            length = math.hypot(b[0] - a[0], b[1] - a[1])
            if length <= XY_TOLERANCE_KM:
                errors.append(_issue("zero-length-river-segment", river=river_id, segment=index, xy=list(a[:2])))
                continue
            segment_lengths.append(length)
            drop = a[2] - b[2]
            if drop <= Z_TOLERANCE_M:
                errors.append(
                    _issue("non-descending-segment", river=river_id, segment=index, upstream=list(a), downstream=list(b), dropM=drop)
                )
            grades.append(drop / length)

        for first in range(len(xy) - 1):
            for second in range(first + 2, len(xy) - 1):
                crossings = segment_intersections(xy[first], xy[first + 1], xy[second], xy[second + 1])
                if crossings:
                    errors.append(
                        _issue("self-intersecting-river", river=river_id, segments=[first, second], xy=[list(q) for q in crossings])
                    )

        if downstream == "sea":
            outlet_rows.append({"river": river_id, "xy": list(points[-1][:2]), "elevationM": points[-1][2]})
        elif downstream not in by_id:
            errors.append(_issue("missing-downstream-river", river=river_id, downstream=downstream))
        else:
            endpoint = points[-1]
            parent = by_id[downstream]
            parent_path = parent.get("path", [])
            matching_vertices = [
                vertex
                for vertex in parent_path
                if isinstance(vertex, list)
                and len(vertex) == 3
                and _distance((float(vertex[0]), float(vertex[1])), (endpoint[0], endpoint[1])) <= XY_TOLERANCE_KM
            ]
            if not matching_vertices:
                errors.append(
                    _issue("tributary-parent-gap", river=river_id, downstream=downstream, outlet=list(endpoint))
                )
            elif min(abs(float(vertex[2]) - endpoint[2]) for vertex in matching_vertices) > Z_TOLERANCE_M:
                errors.append(
                    _issue(
                        "confluence-height-gap",
                        river=river_id,
                        downstream=downstream,
                        outlet=list(endpoint),
                        parentHeightM=float(matching_vertices[0][2]),
                    )
                )
            parent_children[frozenset((river_id, downstream))] = (river_id, (endpoint[0], endpoint[1]))

    # Directed downstream links must terminate at sea; no disconnected cycles.
    cycles: list[list[str]] = []
    reaches_sea: set[str] = set()
    for start in by_id:
        visited: list[str] = []
        current = start
        while current in by_id:
            if current in visited:
                cycle = visited[visited.index(current):] + [current]
                if cycle not in cycles:
                    cycles.append(cycle)
                break
            visited.append(current)
            next_river = by_id[current].get("downstream")
            if next_river == "sea":
                reaches_sea.update(visited)
                break
            if next_river not in by_id:
                break
            current = next_river
    for cycle in cycles:
        errors.append(_issue("downstream-cycle", rivers=cycle))
    for river_id in sorted(set(by_id) - reaches_sea):
        errors.append(_issue("river-chain-does-not-reach-sea", river=river_id))

    # Any river crossing must be an explicitly declared child-to-parent confluence.
    river_ids = list(river_lines)
    crossing_count = 0
    for i, first_id in enumerate(river_ids):
        first_line = river_lines[first_id]
        for second_id in river_ids[i + 1:]:
            second_line = river_lines[second_id]
            contacts: list[tuple[float, float]] = []
            for a, b in zip(first_line, first_line[1:]):
                for c, d in zip(second_line, second_line[1:]):
                    for point in segment_intersections(a, b, c, d):
                        if not any(_distance(point, old) <= XY_TOLERANCE_KM for old in contacts):
                            contacts.append(point)
            if not contacts:
                continue
            crossing_count += 1
            link = parent_children.get(frozenset((first_id, second_id)))
            if link is None:
                errors.append(
                    _issue("unlinked-river-crossing", rivers=[first_id, second_id], xy=[list(point) for point in contacts])
                )
                continue
            child_id, outlet = link
            if any(_distance(point, outlet) > XY_TOLERANCE_KM for point in contacts):
                errors.append(
                    _issue(
                        "unexpected-extra-confluence",
                        rivers=[first_id, second_id],
                        expectedChild=child_id,
                        expectedXY=list(outlet),
                        intersections=[list(point) for point in contacts],
                    )
                )

    names = [lake[0] for lake in lakes if isinstance(lake, list) and lake]
    if len(names) != len(set(names)):
        errors.append(_issue("duplicate-lake-name"))
    for index, lake in enumerate(lakes):
        if not isinstance(lake, list) or len(lake) != 6:
            errors.append(_issue("invalid-lake-row", index=index, row=lake))
            continue
        try:
            x, y, radius_x, radius_y = (float(value) for value in lake[1:5])
        except (TypeError, ValueError):
            errors.append(_issue("invalid-lake-coordinate", index=index, row=lake))
            continue
        if not all(math.isfinite(value) for value in (x, y, radius_x, radius_y)) or radius_x <= 0 or radius_y <= 0:
            errors.append(_issue("invalid-lake-extent", lake=lake[0], center=[x, y], radii=[radius_x, radius_y]))

    summary = {
        "riverCount": len(by_id),
        "mainRiverCount": sum(river.get("downstream") == "sea" for river in rivers),
        "tributaryCount": sum(river.get("downstream") != "sea" for river in rivers),
        "connectedToSeaCount": len(reaches_sea),
        "segmentCount": segment_count,
        "riverPairIntersectionCount": crossing_count,
        "lakeCount": len(lakes),
        "lakeNamesUnique": len(names) == len(set(names)),
        "nonDescendingSegmentCount": sum(issue["code"] == "non-descending-segment" for issue in errors),
        "cycleCount": len(cycles),
        "gradeMPerKm": {
            "min": min(grades) if grades else None,
            "max": max(grades) if grades else None,
        },
        "segmentLengthKm": {
            "min": min(segment_lengths) if segment_lengths else None,
            "max": max(segment_lengths) if segment_lengths else None,
        },
        "seaOutlets": outlet_rows,
    }
    if not outlet_rows:
        warnings.append(_issue("no-sea-outlets"))
    warnings.append(
        _issue(
            "spatial-hydrology-not-certified",
            detail="This check does not prove river clipping, coast discharge, catchments, seasonal flow, or river/lake connections.",
        )
    )
    return {"ok": not errors, "summary": summary, "errors": errors, "warnings": warnings}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--json", action="store_true", help="print the complete machine-readable report")
    parser.add_argument("--input", type=Path, default=DATA, help="hydrology JSON path")
    args = parser.parse_args()
    result = check_network(json.loads(args.input.read_text()))
    if args.json:
        print(json.dumps(result, ensure_ascii=False, indent=2))
    else:
        summary = result["summary"]
        print(
            f"{'PASS' if result['ok'] else 'FAIL'} {summary['riverCount']} rivers, "
            f"{summary['mainRiverCount']} main, {summary['tributaryCount']} tributaries, "
            f"{summary['segmentCount']} segments; {summary['connectedToSeaCount']} reach sea; "
            f"{summary['riverPairIntersectionCount']} river-pair intersections; {summary['lakeCount']} lakes"
        )
        print(f"segment grade: {summary['gradeMPerKm']['min']:.5f}–{summary['gradeMPerKm']['max']:.5f} m/km")
        for item in result["errors"]:
            print("ERROR", json.dumps(item, ensure_ascii=False))
        for item in result["warnings"]:
            print("LIMIT", json.dumps(item, ensure_ascii=False))
        print("Sea outlets:")
        for outlet in summary["seaOutlets"]:
            print(
                f"  {outlet['river']}: x={outlet['xy'][0]:.6f} km, y={outlet['xy'][1]:.6f} km, "
                f"z={outlet['elevationM']:.6f} m"
            )
    return 0 if result["ok"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
