"""Authoring primitives in Blender Z-up millimetres. The GLB export uses metres."""

import math
from math import cos, hypot, pi, sin

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ops = bpy.ops.object


def surface(name, material, vertices, faces, colors=None):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    mesh.materials.append(material)
    for poly in mesh.polygons:
        poly.use_smooth = True
    if colors:
        layer = mesh.color_attributes.new(name="Tint", type="FLOAT_COLOR", domain="POINT")
        for entry, color in zip(layer.data, colors):
            entry.color = (*color, 1)
    return obj


def manifold_rings(rows, resolution):
    return [
        (i + j, i + (j + 1) % resolution, i + resolution + (j + 1) % resolution, i + resolution + j)
        for i in range(0, (rows - 1) * resolution, resolution)
        for j in range(resolution)
    ]


def lathe(material, profile, sides=80, shades=None, ribs=0):
    """Spin a profile, merging poles and tinting recesses that receive little light."""
    vertices, colors, faces, prev = [], [], [], []
    for j, (r, z) in enumerate(profile):
        row = []
        for i in range(sides if r else 1):
            a = 2 * pi * i / sides
            f = 0.5 + 0.5 * cos(ribs * a) if ribs and 88.5 <= z <= 103 else 0
            row.append(len(vertices))
            vertices.append(((r + 0.47 * f) * cos(a), (r + 0.47 * f) * sin(a), z))
            shade = shades[j] if shades else 1
            colors.append(tuple(min(1, shade * (0.88 + 0.12 * f if ribs else 1)) for _ in range(3)))
        if prev:
            for i in range(sides):
                k = (i + 1) % sides
                if len(prev) == 1:
                    faces.append((prev[0], row[k], row[i]))
                elif len(row) == 1:
                    faces.append((prev[i], prev[k], row[0]))
                else:
                    faces.append((prev[i], prev[k], row[k], row[i]))
        prev = row
    return surface(material.name, material, vertices, faces, colors)


def contact_radius(kind, z):
    if kind == "noodles":
        if not -72 <= z <= 16.6:
            return 0
        wall = 58 + (z + 72) * 22 / 85 if z <= 13 else 0
        paper = 59.4 + (z + 68) * 19.6 / 76 if -68 <= z <= 8 else 0
        rim = 79 + math.sqrt(max(0, 2.6**2 - (z - 14) ** 2)) if z >= 11.4 else 0
        return max(wall, paper, rim)
    if kind == "unsweetened-oolong":
        return 33.65
    return 37.2


def skin_tree(obj):
    return BVHTree.FromPolygons(
        [obj.matrix_world @ v.co for v in obj.data.vertices], [p.vertices[:] for p in obj.data.polygons]
    )


def nail(tree, material, position, outward, tangent, length, width):
    """Contoured nail plate. Seat the edge in the skin instead of gluing a sphere on it."""
    p, n = Vector(position), Vector(outward).normalized()
    u = Vector(tangent)
    u = (u - u.dot(n) * n).normalized()
    v = n.cross(u)
    vertices, colors, faces = [], [], []
    # Clipped fingertip, rounder root, a narrow free edge and a warm translucent bed.
    for j in range(19):
        t = j / 18
        edge = abs((t - 0.5) * 2) ** (1.96 if t < 0.5 else 2.36)
        half = width * 0.5 * (0.98 + 0.06 * t) * math.sqrt(1 - edge * 0.957)
        for i in range(15):
            s = i / 7 - 1
            ray = p + (t - 0.5) * length * u + half * s * v + n * 16
            hit, _, _, _ = tree.ray_cast(ray, -n, 32)
            if hit is None:
                raise ValueError(f"misplaced nail at {p}")
            height = 0.095 + 0.47 * (1 - s * s) * sin(t * pi) ** 0.5
            if j in (0, 18) or i in (0, 14):
                height = -0.31
            vertices.append(hit + n * height)
            tip = min(1, max(0, (t - 0.831 + s * s * 0.054) * 13))
            root = max(0, 1 - t * 3.7 - s * s * 1.4)
            border = min(1, (1 - abs(s)) * 5, t * 9)
            tint = (
                0.91 + 0.09 * tip + 0.077 * root,
                0.66 + 0.32 * tip + 0.216 * root,
                0.594 + 0.36 * tip + 0.197 * root,
            )
            colors.append(tuple(c * (0.49 + 0.51 * border) for c in tint))
            a = len(vertices) - 1
            if i and j:
                faces.append((a - 16, a - 1, a, a - 15))
    return surface("Nail", material, vertices, faces, colors)


def sleeve(wrist, end, cloth, cuff, trim):
    """Loft an oval knitted wrist and gather fabric into its seam."""
    axis = (end - wrist).normalized()
    ux = axis.cross(Vector((0, 0, 1))).normalized()
    uy = axis.cross(ux)

    def loft(material, profile, ribs=False):
        vertices, colors = [], []
        resolution = 144 if ribs else 72
        for d, radius, folds in profile:
            for i in range(resolution):
                a = 2 * pi * i / resolution
                weave = cos(36 * a)
                wave = (
                    sin(5 * a + 0.023 * d) * 0.52
                    + sin(9 * a - 0.052 * d) * 0.31
                    + sin(3 * a - 0.07 * d) * 0.4
                )
                r = radius + folds * wave + (0.33 * weave if ribs else 0)
                center = wrist + (d + 1.0 * sin(a * 2) + 0.3 * sin(6 * a)) * axis
                vertices.append(center + r * (ux * cos(a) * 1.04 + uy * sin(a) * 0.96))
                val = min(1, (0.76 + 0.15 * weave if ribs else 0.90) + 0.065 * wave)
                colors.append((val, val, val))
        surface(material.name, material, vertices, manifold_rings(len(profile), resolution), colors)

    loft(
        cuff,
        [
            (4, 21, 0.1),
            (3, 24, 0.2),
            (4, 25, 0.27),
            (6, 25.6, 0.32),
            (9, 25.8, 0.5),
            (22, 27, 0.62),
            (26, 27.4, 0.48),
            (30, 26, 0.42),
        ],
        True,
    )
    loft(trim, [(4.9, 25.37, 0.32), (5.45, 26.28, 0.33), (6.6, 26.36, 0.33), (7.4, 25.30, 0.34)])
    loft(trim, [(20.4, 26.45, 0.6), (20.9, 27.68, 0.6), (22.4, 27.89, 0.6), (23.0, 26.6, 0.6)])
    loft(
        cloth,
        [
            (23, 25.2, 0.72),
            (23.4, 27, 0.85),
            (25, 29, 1.1),
            (27, 30, 1.6),
            (30, 31.4, 2.55),
            (35, 31.3, 3.1),
            (39, 30.9, 3.3),
            (46, 32.2, 2.6),
            (52, 33.1, 2.1),
            (58, 33, 1.2),
            (63, 32.8, 1.6),
            (68, 34, 1.6),
            (77, 35.5, 1.4),
            (95, 37, 1.15),
            (116, 38, 0.65),
            ((end - wrist).length, 39, 0.58),
        ],
    )


def hand(side, kind, skin, rose, cloth, cuff, trim, ball, link):
    bowl = kind == "noodles"
    bottle = kind == "unsweetened-oolong"
    nails, joints = [], []

    def point(p):
        return Vector((p[0] * side, *p[1:]))

    def pad(p, size):
        return ball(skin, point(p), size)

    def finger(points, radii):
        for i, (p, r) in enumerate(zip(points, radii)):
            pad(p, (r, r, r))
            if i:
                link(skin, point(points[i - 1]), point(p), radii[i - 1], r)

    if bowl:
        wrist, end = (88, -18, -63), (173, -109, -149)
        pad((80, -3, -42), (17, 34, 28))
        pad((78, 6, -47), (17, 27, 23))
        # Fingers fan around the taper behind the bowl. The little finger sits lower.
        for i, radius in enumerate((8.1, 8.4, 7.8, 6.8)):
            z = -13 - 16.8 * i
            pts = []
            for j, a in enumerate((0.13, 0.35, 0.55, 0.76, 0.94)):
                h = z + (-7, -3, 1, 2, 3)[j]
                r = contact_radius(kind, h) + radius - 1.4
                pts.append((r * cos(a), r * sin(a), h))
            finger(pts, [radius * f for f in (1.18, 1, 1.01, 0.89, 0.82)])
        shift = 1.8 if side < 0 else 0
        thumb = [
            (85, -15, -45),
            (82, -25, -31),
            (78, -34, -21),
            (73, -43, -12 + shift),
            (65, -52, -6 + shift),
            (60, -58, -2 + shift),
        ]
        pad((81, -24, -37), (15, 17, 21))
        finger(thumb, [15, 12.9, 10.8, 10.55, 9.25, 9.15])
        nails.append(((62, -56, -3 + shift), (0.54, -0.83, 0.18), (-8, -9, 5), 14.5, 13.3))
        joints.append((thumb[3], (-0.7, -0.66, 0.5), 11))
    else:
        r = contact_radius(kind, 0)
        wrist, end = (r + 30, -17, -55), (157, -96, -145)
        pad((r + 15, 3, -20), (16, 34, 39))
        pad((r + 17, -16, -31), (16, 21, 28))
        pad((r + 6, 19, -13), (19, 22, 34))
        # Metacarpals span the far side. Each distal phalanx has an independent arc.
        for i, (z, width, reach) in enumerate(
            ((18, 8.85, 0.55), (-2, 9.1, 0.66), (-21, 8.4, 0.53), (-39, 7.3, 0.27))
        ):
            z += -5 + 1.0 * i if bottle else 0
            tip = pi + reach + (0.17 if bottle else 0)
            start = tip - (1.65, 1.77, 1.64, 1.31)[i]
            # The last millimetres form a flatter pad on the container.
            angles = [0.56, 0.91, 1.28, 1.67, start, tip - 0.91, tip - 0.55, tip - 0.32, tip]
            radii = [width * f for f in (1.32, 1.28, 1.21, 1.15, 1.12, 1, 0.94, 0.87, 0.84)]
            pts = []
            for a, rad, dz, pressure in zip(
                angles,
                radii,
                (-7, 0, 3, 4, 5, 4, 2, 0.8, 0),
                (0, 0.1, 0.4, 0.55, 0.8, 0.8, 0.8, 0.6, 0.85),
            ):
                pts.append(((r + rad - pressure) * cos(a), (r + rad - pressure) * sin(a), z + dz))
            finger(pts, radii)
            center = tip - 0.05
            nails.append(
                (
                    ((r + width * 0.8) * cos(center), (r + width * 0.8) * sin(center), z + 0.18),
                    (cos(tip + 0.21), sin(tip + 0.21), 0.12),
                    (-sin(tip), cos(tip), -0.15 + 0.045 * i),
                    width * (1.35 + 0.045 * sin(i)),
                    width * (1.23 + 0.075 * cos(i)),
                )
            )
            joints.append((pts[-3], (-sin(tip - 0.55), cos(tip - 0.55), -0.1), width))
        # Opposing thumb and thenar eminence. Narrow bottle requires more opposition.
        lift = -7 if bottle else 0
        thumb = [
            (r + 18, -18, -36),
            (r + 13, -28, -26),
            (r + 7, -31, -14),
            (r + 3, -32, -3 + lift),
            (r - 4, -34, 7 + lift),
            (r - 13, -39, 14 + lift),
            (r - 18, -41 + (3 if bottle else 0), 17 + lift),
        ]
        finger(thumb, [16, 14.2, 12.4, 10.65, 10.55, 9.22, 9.12])
        pad((r + 11, -24, -22), (14, 16, 22))
        pad((r + 10, -12, -8), (14, 20, 22))
        # The thumb web meets the index metacarpal at a shallower angle.
        pad((r + 8, -10, 2 + lift), (12.6, 18, 14.3))
        pad((r + 11, -20, -6 + lift), (11.3, 14, 15))
        nails.append(
            (
                (r - 15.6, -40 + (3 if bottle else 0), 15.8 + lift),
                (0.31, -0.935, 0.235),
                (-10, -4, 7),
                14.75,
                13.05,
            )
        )
        joints.append((thumb[4], (-0.78, -0.42, 0.6), 11))

    finger(
        [
            (wrist[0] - 11, wrist[1] + 4, wrist[2] + 13),
            wrist,
            (wrist[0] + 13, wrist[1] - 14, wrist[2] - 13),
        ],
        [21.3, 20.3, 22],
    )
    pad((wrist[0] - 6, wrist[1] + 6, wrist[2] + 12), (21, 21, 23))
    # Ridge of the radius flows into the palm. The cuff shades its own edge.
    pad((wrist[0] + 4, wrist[1] + 3, wrist[2] + 9), (16, 18, 17))
    ops.select_all(action="DESELECT")
    for obj in bpy.context.scene.objects:
        if obj.data.materials[0] == skin and not obj.get("done"):
            obj.select_set(True)
            bpy.context.view_layer.objects.active = obj
    ops.join()
    obj = bpy.context.object
    obj["done"] = 1
    ops.transform_apply(location=True, rotation=True, scale=True)
    obj.data.remesh_voxel_size = 0.99
    ops.voxel_remesh()
    for typ, props in [
        ("SMOOTH", {"factor": 0.77, "iterations": 12}),
        ("DECIMATE", {"ratio": 0.211, "use_collapse_triangulate": True}),
    ]:
        md = obj.modifiers.new("Finish", typ)
        for prop, value in props.items():
            setattr(md, prop, value)
        ops.modifier_apply(modifier=md.name)
    ops.shade_smooth()
    colors = obj.data.color_attributes.new(name="Contact", type="FLOAT_COLOR", domain="POINT")
    joint_marks = [(point(pos), point(axis).normalized(), width) for pos, axis, width in joints]
    nail_marks = [point(n[0]) for n in nails]
    cuff_axis = (point(end) - point(wrist)).normalized()
    for vertex in obj.data.vertices:
        p = vertex.co
        radius = contact_radius(kind, p.z)
        d = hypot(p.x, p.y)
        gap = d - radius
        # Compress the soft pads against the printed surface. Smooth out voxel noise.
        if radius and gap < 1.1:
            reach = radius + 0.13 + max(0, gap + 0.78) ** 2 / 3.65
            p.x *= reach / d
            p.y *= reach / d
        occlusion = max(0, min(1, gap / 17))
        crease = 0
        # A pair of gently bowed creases at the wrist and the thumb IP joint.
        proximal = (p - point(wrist)).dot(cuff_axis)
        flex = proximal + 7.3 + 2.7 * sin(0.092 * p.z)
        cuff_shadow = min(1, max(0, (proximal + 8) / 12))
        bend = 0.073 * math.exp(-flex * flex / 2.2) + 0.037 * math.exp(-((flex - 4) ** 2) / 3.0)
        for pos, axis, width in joint_marks:
            offset = p - pos
            if offset.length < width * 1.3:
                h = offset.dot(axis) + 0.69 * sin(0.24 * p.z)
                weight = min(1, (width * 1.3 - offset.length) / 2.05)
                crease = max(
                    crease, weight * (math.exp(-h * h / 1.62) + 0.45 * math.exp(-((h - 2.3) ** 2) / 1.3))
                )
        blush = max(0, 1 - min((p - n).length for n in nail_marks) / 19)
        # Subtle warmth on the distal phalanges, cooler folds and no out-of-range colors.
        mottling = 0.009 * (sin(2.2 * p.x + 1.6 * p.y) + sin(1.1 * p.y - 1.8 * p.z))
        # Thin, warm joint furrows and contact shadows, keeping the wider thenar area soft.
        value = (0.41 + 0.56 * occlusion) * (1 - 0.245 * crease - bend - 0.31 * cuff_shadow + mottling)
        if crease > 0 and gap > 3.0:
            p -= vertex.normal * 0.32 * crease
        colors.data[vertex.index].color = (
            min(value * (1 + 0.14 * blush), 1.0),
            value * (0.91 + 0.09 * occlusion - 0.236 * blush - 0.065 * crease),
            value * (0.87 + 0.13 * occlusion - 0.035 * blush),
            1,
        )
    # Skin triangles span chords of a curved object. Leave enough room for
    # the entire chord, including the low-poly back of each distal joint.
    verts = obj.data.vertices
    clearances = [0.13] * len(verts)
    for edge in obj.data.edges:
        i, j = edge.vertices
        a, b = verts[i].co, verts[j].co
        cosine = (a.x * b.x + a.y * b.y) / (hypot(a.x, a.y) * hypot(b.x, b.y))
        factor = math.sqrt(2 / (1 + cosine)) - 1
        for idx, p in ((i, a), (j, b)):
            clearances[idx] = max(clearances[idx], 0.061 + factor * contact_radius(kind, p.z))
    for vertex, margin in zip(verts, clearances):
        p = vertex.co
        # Continue the paper slope at the foot of the bowl to clear the base.
        radius = 59.4 + (p.z + 68) * 19.6 / 76 if bowl and p.z <= 8 else contact_radius(kind, p.z)
        scale = max(1, (radius + margin) / hypot(p.x, p.y))
        p.x *= scale
        p.y *= scale
    obj.data.update()
    tree = skin_tree(obj)
    for origin, normal, tangent, length, width in nails:
        nail(tree, rose, point(origin), point(normal), point(tangent), length, width)
    sleeve(point(wrist), point(end), cloth, cuff, trim)
    return obj, tree
