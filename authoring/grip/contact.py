"""Check the final Blender meshes in world millimetres, including occluded fingers."""

import sys
from math import cos, pi, sin
from pathlib import Path

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

sys.path.insert(0, str(Path(__file__).resolve().parent))
from grasp import contact_radius

kind = Path(bpy.data.filepath).stem
assert kind in ("tea", "soda", "unsweetened-oolong", "noodles")
objects = list(bpy.context.scene.objects)


def vertices(obj):
    return [(obj.matrix_world @ v.co) * 1000 for v in obj.data.vertices]


def tree(obj):
    return BVHTree.FromPolygons(vertices(obj), [p.vertices[:] for p in obj.data.polygons])


def pad_checks():
    # Five landmarks per hand. Specify nominal angle and height on the container.
    if kind == "noodles":
        return [(0.94, -10 - 16.8 * i) for i in range(4)] + [(-0.77, -3.5)]
    bottle = kind == "unsweetened-oolong"
    points = [
        (pi + reach + (0.17 if bottle else 0), z + (-5 + i if bottle else 0))
        for i, (reach, z) in enumerate(zip([0.55, 0.66, 0.53, 0.27], [18, -2, -21, -39]))
    ]
    return points + [(-1.15, 10 if bottle else 17)]


hands = [obj for obj in objects if obj.name.startswith("Warm skin")]
assert len(hands) == (2 if kind == "noodles" else 1)
walls = [o for o in objects if o.name == kind or o.name.startswith(("Alloy", "Ceramic", "Roasted tea"))]
assert len(walls) == 2
hand_trees = []
for hand in hands:
    skin = tree(hand)
    hand_trees.append(skin)
    for wall in walls:
        pairs = skin.overlap(tree(wall))
        assert not pairs, f"{hand.name} intersects {wall.name} in {len(pairs)} face pairs"
    side = 1 if sum(p.x for p in vertices(hand)) > 0 else -1
    gaps = []
    for angle, z in pad_checks():
        radius = contact_radius(kind, z)
        target = Vector((side * radius * cos(angle), radius * sin(angle), z))
        gap = skin.find_nearest(target)[3]
        assert gap < 0.6, f"pad too far from the wall at {target}: {gap:.3f} mm"
        gaps.append(round(gap, 3))
    print(kind, hand.name, "shell and label intersections 0, pad distances (mm)", gaps)

# Each connected nail plate must have a seated edge and an exposed centre.
nails = [o for o in objects if o.name.startswith("Nail")]
assert len(nails) == 1
count = 0
for obj in nails:
    points = vertices(obj)
    links = [[] for _ in points]
    for edge in obj.data.edges:
        a, b = edge.vertices
        links[a].append(b)
        links[b].append(a)
    seen = set()
    for start in range(len(points)):
        if start in seen:
            continue
        stack = [start]
        signed = []
        while stack:
            i = stack.pop()
            if i in seen:
                continue
            seen.add(i)
            stack.extend(links[i])
            point = points[i]
            pos, normal, _, _ = min((h.find_nearest(point) for h in hand_trees), key=lambda t: t[3])
            signed.append((point - pos).dot(normal))
        assert -1 < min(signed) < 0 < max(signed) < 1, "detached or buried nail"
        count += 1
assert count == (2 if kind == "noodles" else 5)
print(kind, count, "seated nail plates")
for obj in objects:
    if obj.type == "MESH":
        for attr in obj.data.color_attributes:
            assert all(0 <= c <= 1 for e in attr.data for c in e.color), obj.name
