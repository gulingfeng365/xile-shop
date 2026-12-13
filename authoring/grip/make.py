import math
import random
import sys
from math import cos, pi, sin
from pathlib import Path

import bpy as B
from mathutils import Vector

P = Path(__file__).resolve().parent
out = P.parents[1] / "site/three-walk/assets/grip"
O = B.ops.object


def mat(name, rgb, rough=0.55, metal=0):
    m = B.data.materials.new(name)
    m.use_nodes = True
    bs = m.node_tree.nodes.get("Principled BSDF")
    bs.inputs["Base Color"].default_value = (*rgb, 1)
    bs.inputs["Roughness"].default_value = rough
    bs.inputs["Metallic"].default_value = metal
    return m


def finish(m):
    o = B.context.object
    o.name = m.name
    o.data.materials.append(m)
    for p in o.data.polygons:
        p.use_smooth = True
    return o


def ball(m, p, s):
    B.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12, location=p)
    o = finish(m)
    o.scale = s
    return o


def link(m, a, b, r, r2=None):
    a, b = Vector(a), Vector(b)
    v = b - a
    B.ops.mesh.primitive_cone_add(
        vertices=32, radius1=r, radius2=r2 or r, depth=v.length, location=(a + b) / 2
    )
    o = finish(m)
    o.rotation_euler = v.to_track_quat("Z", "Y").to_euler()
    return o


def ring(m, r, z, t):
    B.ops.mesh.primitive_torus_add(
        major_radius=r, minor_radius=t, major_segments=80, minor_segments=10, location=(0, 0, z)
    )
    finish(m)


def wrap(k, r1, r2, z1, z2):
    m = mat("Printed " + k, (1, 1, 1), 0.63 if k == "noodles" else 0.33, 0 if k == "noodles" else 0.105)
    tex = m.node_tree.nodes.new("ShaderNodeTexImage")
    tex.image = B.data.images.load(str(P / (k + ".png")))
    m.node_tree.links.new(tex.outputs[0], m.node_tree.nodes.get("Principled BSDF").inputs[0])
    mesh = B.data.meshes.new(k)
    verts = []
    # A faint contact shadow follows the pads around the printed sleeve.
    n, h = 120, 44
    for i in range(n + 1):
        a = (i / n - 0.5) * 2 * pi
        for j in range(h + 1):
            r = r1 + (r2 - r1) * j / h
            verts.append((r * sin(a), -r * cos(a), z1 + (z2 - z1) * j / h))
    mesh.from_pydata(
        verts, [], [(i, i + h + 1, i + h + 2, i + 1) for i in range(n * (h + 1)) if i % (h + 1) != h]
    )
    uv = mesh.uv_layers.new()
    for l in mesh.loops:
        uv.data[l.index].uv = (l.vertex_index // (h + 1) / n, l.vertex_index % (h + 1) / h)
    colors = mesh.color_attributes.new(name="Contact", type="FLOAT_COLOR", domain="POINT")
    for entry, p in zip(colors.data, verts):
        d = min(tree.find_nearest(p)[3] for tree in trees)
        t = (1 - 0.55 * math.exp(-d / 4.5)) * (1 - 0.16 * math.exp(-abs(p[2] - z2) / 3.1))
        entry.color = (t, t, t, 1)
    ob = B.data.objects.new(k, mesh)
    B.context.collection.objects.link(ob)
    mesh.materials.append(m)
    for p in mesh.polygons:
        p.use_smooth = True


sys.path.insert(0, str(P))
from grasp import hand, lathe, manifold_rings, surface

for k in ["tea", "noodles", "soda", "unsweetened-oolong"]:
    O.select_all(action="SELECT")
    O.delete()
    random.seed(21)
    skin = mat("Warm skin", (0.591, 0.30, 0.184), 0.51)
    rose = mat("Nail", (0.763, 0.52, 0.447), 0.34)
    cloth = mat("Twill", (0.029, 0.072, 0.067))
    cuff = mat("Rib", (0.064, 0.135, 0.113))
    edge = mat("Knit", (0.042, 0.092, 0.08))
    metal = mat("Alloy", (0.565, 0.616, 0.649), 0.29, 0.51)
    dark = mat("Recess", (0.028, 0.033, 0.032))
    args = (k, skin, rose, cloth, cuff, edge, ball, link)
    right, right_tree = hand(1, *args)
    right.name = {"tea": "Warm skin.067", "noodles": "Warm skin.039"}.get(k, "Warm skin.068")
    trees = [right_tree]
    if k == "noodles":
        left, left_tree = hand(-1, *args)
        left.name = "Warm skin.040"
        trees.append(left_tree)
        ivory = mat("Ceramic", (0.94, 0.85, 0.663), 0.54)
        soup = mat("Broth", (0.45, 0.115, 0.014), 0.27)
        # Continuous wall, rolled paper lip, inner liner and a recessed floor.
        lathe(
            ivory,
            [
                (0, -71.2),
                (52, -71.2),
                (56, -72),
                (58, -72),
                (80, 13),
                (79, 15.3),
                (78, 15.8),
                (77, 15),
                (76.5, 13),
                (75, 6),
                (54, -68),
                (0, -68),
            ],
            shades=[0.64, 0.64, 0.71, 0.88, 1, 1, 0.99, 0.94, 0.85, 0.62, 0.54, 0.54],
        )
        wrap(k, 59.4, 79, -68, 8)
        ring(ivory, 79, 14, 2.35)
        ring(ivory, 57.5, -70, 0.64)
        lathe(
            soup,
            [(75.95, 8), (75.8, 10.5), (73, 10.1), (63, 10.15), (41, 10.25), (0, 10.25)],
            shades=[0.32, 0.39, 0.56, 0.82, 0.99, 0.87],
        )
        wheat = mat("Wheat", (0.83, 0.482, 0.174), 0.37)
        green = mat("Scallion", (0.15, 0.39, 0.036), 0.4)
        # Open, uneven strands tumble through one another and dip into the broth.
        for i in range(22):
            a = i * 2.39996
            r = 11 + i * 2.23
            cu = B.data.curves.new("Noodle", "CURVE")
            cu.dimensions = "3D"
            cu.bevel_depth = 1.12 + 0.2 * sin(i)
            cu.bevel_resolution = 1
            sp = cu.splines.new("POLY")
            sp.points.add(66)
            for j, p in enumerate(sp.points):
                t = j * pi / 27
                d = r + 7 * sin(3 * t + a) + 4 * sin(7 * t + 1.3 * a)
                z = 10.7 + 1.65 * sin(4 * t + 1.2 * a) + 1.19 * sin(7 * t - a) + 0.7 * cos(t + a)
                z -= max(0, 5 - min(j, 66 - j))
                p.co = (d * cos(t + a) + 3 * sin(a), d * sin(t + a) + 3 * cos(a), z, 1)
            ob = B.data.objects.new("Strand", cu)
            B.context.collection.objects.link(ob)
            cu.materials.append(wheat)
        # A soft egg, finely sliced bunching onions and tiny toasted sesame seeds.
        egg = ball(ivory, (-25, 14, 13.7), (27, 22, 5.6))
        egg.rotation_euler.z = -0.58
        yolk = mat("Yolk", (0.95, 0.31, 0.012), 0.25)
        ball(yolk, (-21, 14, 18.4), (13, 12, 4.2))
        for i in range(34):
            a = random.random() * 2 * pi
            r = random.uniform(22, 63)
            x, y = r * cos(a), r * sin(a)
            if ((x + 25) / 27) ** 2 + ((y - 14) / 22) ** 2 < 1:
                continue
            B.ops.mesh.primitive_torus_add(
                major_radius=random.uniform(2.2, 3.5),
                minor_radius=0.96,
                major_segments=12,
                minor_segments=6,
                location=(x, y, 11.7 + 0.85 * sin(a * 4 + i)),
            )
            ob = finish(green)
            ob.scale.y = 0.67
            ob.rotation_euler = (0.41 * sin(i), 0.35 * cos(a), a + i)
        for i in range(41):
            a = random.random() * 2 * pi
            r = random.uniform(32, 70)
            x, y = r * cos(a), r * sin(a)
            if ((x + 25) / 27) ** 2 + ((y - 14) / 22) ** 2 < 1:
                continue
            B.ops.mesh.primitive_uv_sphere_add(
                segments=7, ring_count=4, location=(x, y, 11.4 + 1.6 * sin(i))
            )
            ob = finish(ivory)
            ob.scale = (1.7, 0.72, 0.49)
            ob.rotation_euler.z = a + i
    elif k == "unsweetened-oolong":
        amber = mat("Roasted tea", (0.203, 0.067, 0.011), 0.23)
        lid = mat("Cap", (0.292, 0.129, 0.035), 0.48)
        # A recessed kick-up, moulded ribs, rounded shoulders, neck and tamper evidence.
        lathe(
            amber,
            [
                (0, -81),
                (17, -82),
                (23, -86),
                (28, -86),
                (31, -85),
                (33, -81),
                (33.4, -78),
                (33.4, -77),
                (32.95, -75),
                (33.4, -73),
                (33.4, -71),
                (32.95, -69),
                (33.4, -67),
                (33.4, 44),
                (33.5, 46),
                (33.1, 50),
                (33.4, 52),
                (33.1, 54),
                (32, 56),
                (30, 59),
                (25, 65),
                (20, 71),
                (18, 74),
                (17, 78),
                (17, 89),
                (0, 89),
            ],
            shades=[
                0.24,
                0.34,
                0.47,
                0.7,
                0.82,
                0.92,
                0.65,
                0.96,
                0.4,
                0.68,
                0.96,
                0.51,
                0.68,
                0.68,
                1,
                0.71,
                0.98,
                0.81,
                0.77,
                0.73,
                0.68,
                0.81,
                0.89,
                0.43,
                0.36,
                0.42,
            ],
        )
        wrap(k, 33.65, 33.65, -65, 43)
        lathe(
            lid,
            [
                (16, 84),
                (18.7, 84),
                (19.4, 84.45),
                (19.4, 86),
                (18.4, 86.45),
                (18.4, 87.15),
                (19.3, 87.5),
                (19.3, 88.1),
                (19.2, 88.9),
                (19.2, 102.8),
                (19.1, 103.5),
                (18.2, 104.8),
                (17.4, 105.1),
                (16.2, 105.1),
                (15.6, 104.65),
                (13, 104.8),
                (0, 104.8),
            ],
            sides=192,
            ribs=48,
            shades=[
                0.33,
                0.49,
                0.8,
                0.77,
                0.32,
                0.35,
                0.7,
                0.92,
                0.84,
                0.92,
                0.95,
                1,
                0.95,
                0.84,
                0.67,
                0.85,
                0.89,
            ],
        )
        ring(amber, 33.24, 46.5, 0.69)
        ring(amber, 33.18, 52, 0.76)
        ring(amber, 17.6, 80.2, 1.95)
        ring(amber, 16.95, 82.8, 1.1)
        for side in (-1, 1):
            stamp = ball(lid, (side * 3.4, 0, 104.83), (2, 5.9, 0.53))
            stamp.rotation_euler.z = -side * 0.49
    else:
        # Separate rolled rim, recess, opened aperture and a pressed metal stay-on tab.
        lathe(
            metal,
            [
                (0, -72),
                (20, -72),
                (25, -73),
                (30, -74),
                (32, -74),
                (35, -72),
                (36.8, -69),
                (37, -67),
                (37, 62),
                (36.7, 64),
                (35.3, 66),
                (32, 69),
                (32, 71),
                (30.5, 71),
                (29.5, 68.2),
                (28.7, 67.6),
                (27, 68.5),
                (25.7, 69),
                (25, 69),
                (0, 69),
            ],
            shades=[
                0.53,
                0.59,
                0.64,
                0.64,
                0.78,
                0.85,
                0.87,
                1,
                1,
                0.96,
                0.79,
                0.72,
                1,
                0.83,
                0.47,
                0.32,
                0.71,
                0.83,
                0.84,
                0.84,
            ],
        )
        wrap(k, 37.2, 37.2, -67, 62)
        ring(metal, 32, 71, 1.35)
        ring(metal, 27.8, 68.6, 0.42)

        def oval(m, x, y, z, rx, ry, t):
            ring(m, rx, z, t)
            ob = B.context.object
            ob.location.x = x
            ob.location.y = y
            ob.scale.y = ry / rx

        ball(dark, (0, -14, 69.08), (10.8, 10.1, 0.28))
        oval(metal, 0, -14, 69.3, 10.8, 10.2, 0.55)
        # Stamp the flat tab around a through-hole. The front tongue overlaps the rivet.
        verts = []
        colors = []
        for rx, ry, y, z, value in [
            (9.5, 14.1, 6.2, 69.45, 0.45),
            (10.2, 14.6, 6.2, 70.25, 0.82),
            (9.5, 14.2, 6.2, 70.84, 1),
            (6.2, 6.8, 11.6, 70.85, 0.95),
            (5.6, 6.2, 11.6, 70.34, 0.52),
            (5.7, 6.25, 11.6, 69.5, 0.41),
        ]:
            for i in range(48):
                a = i * pi / 24
                x = math.copysign(abs(cos(a)) ** 0.74, cos(a)) * rx
                along = math.copysign(abs(sin(a)) ** 0.8, sin(a)) * ry
                verts.append((x, y + along, z + 0.037 * along))
                colors.append((value,) * 3)
        surface("Alloy", metal, verts, manifold_rings(6, 48), colors)
        oval(dark, 0, 11.6, 69.16, 6.2, 6.75, 0.44)
        ball(metal, (0, 0.4, 71.1), (2.65, 2.65, 1.03))
        ring(dark, 2.68, 70.94, 0.23)
        ring(metal, 32, -74, 1)
    for ob in B.context.scene.objects:
        ob.scale *= 0.001
        ob.location *= 0.001
    # Keep each hand separate and consolidate small details by material.
    for m in list(B.data.materials):
        group = [
            o
            for o in B.context.scene.objects
            if o.type == "MESH" and o.data.materials and o.data.materials[0] == m
        ]
        if len(group) > 1 and m != skin:
            O.select_all(action="DESELECT")
            for obj in group:
                obj.select_set(True)
            B.context.view_layer.objects.active = group[0]
            O.join()
    # Preserve adapter-facing names across source edits and remeshing.
    for obj in B.context.scene.objects:
        if obj.active_material and obj.active_material.name.split(".")[0] in (
            "Nail",
            "Twill",
            "Rib",
            "Knit",
            "Alloy",
            "Recess",
            "Roasted tea",
            "Cap",
            "Ceramic",
            "Broth",
            "Yolk",
            "Scallion",
        ):
            obj.name = obj.active_material.name
    B.ops.file.pack_all()
    B.ops.wm.save_as_mainfile(filepath=str(P / (k + ".blend")), compress=True)
    B.ops.export_scene.gltf(
        filepath=str(out / (k + ".glb")),
        export_format="GLB",
        export_animations=False,
        export_yup=True,
        export_vertex_color="ACTIVE",
    )
