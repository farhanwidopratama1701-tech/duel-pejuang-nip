"""Create fitted, skinned costume geometry from the original hero GLBs.

Run with Blender in background mode. Arguments after -- are project root and role.
The original mesh, armature, and animation actions are retained.
"""
import bpy
import math
import sys
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import barycentric_transform

root = Path(sys.argv[sys.argv.index("--") + 1])
role = sys.argv[sys.argv.index("--") + 2]
if role not in ("assassin", "tank", "healer"):
    raise ValueError(role)

bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=str(root / "assets" / "models-src" / f"{role}-animated.glb"))
rig = next(o for o in bpy.context.scene.objects if o.type == "ARMATURE")
body = next(o for o in bpy.context.scene.objects if o.type == "MESH" and len(o.vertex_groups) > 20)
rig.animation_data_create()
rig.animation_data.action = None
for track in rig.animation_data.nla_tracks:
    track.mute = True
for bone in rig.pose.bones:
    bone.matrix_basis.identity()
bpy.context.view_layer.update()

def bone_pos(name):
    return rig.matrix_world @ rig.data.bones[name].head_local

left = bone_pos("L_Upperarm")
right = bone_pos("R_Upperarm")
width = (left - right).length
waist = bone_pos("Waist")
neck = bone_pos("NeckTwist01")
center_y = (left.y + right.y) / 2
center_x = (left.x + right.x) / 2

mesh = body.data
mesh.calc_loop_triangles()
verts = [body.matrix_world @ v.co for v in mesh.vertices]
triangles = [tuple(t.vertices) for t in mesh.loop_triangles]
bvh = BVHTree.FromPolygons(verts, triangles, all_triangles=True)
weights = [{g.group: g.weight for g in v.groups} for v in mesh.vertices]
group_names = {g.index: g.name for g in body.vertex_groups}
created = []

def material(name, color, metallic, roughness):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*color, 1)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    return m

colors = {
    "assassin": ((0.025, 0.055, 0.10), (0.055, 0.12, 0.19), (0.025, 0.20, 0.21), (0.46, 0.29, 0.10)),
    "tank": ((0.035, 0.055, 0.075), (0.055, 0.105, 0.16), (0.065, 0.11, 0.16), (0.48, 0.29, 0.095)),
    "healer": ((0.62, 0.55, 0.39), (0.20, 0.38, 0.39), (0.025, 0.24, 0.21), (0.51, 0.36, 0.15)),
}
base, plate, accent, gold = colors[role]
fabric = material("Costume fabric", base, 0.05, 0.78)
armor = material("Costume enamel", plate, 0.48, 0.39)
cloth = material("Costume colored cloth", accent, 0.10, 0.67)
trim = material("Costume edging", gold, 0.64, 0.35)

def fitted(point, axis, sign, offset):
    origin = point.copy()
    origin[axis] += sign * 2
    direction = Vector((0, 0, 0))
    direction[axis] = -sign
    hit, normal, _, _ = bvh.ray_cast(origin, direction, 4)
    # A ray can miss a shoulder and hit a foot or the opposite side of the body.
    if hit is None or abs(hit[axis] - point[axis]) > width * (0.40 if axis == 2 else 0.85):
        probe = point.copy()
        probe[axis] += sign * width * 0.12
        hit, normal, _, distance = bvh.find_nearest(probe)
        if hit is not None and distance > width * 0.30:
            hit = None
    if hit is None:
        fallback = point.copy()
        fallback[axis] += sign * (width * 0.12 + offset)
        return fallback
    # Keep the panel's tangential coordinates stable. Smoothed depth avoids
    # copying tiny ridges from the original body into the new clothing.
    depth = sign * hit[axis]
    total, count = depth * 4, 4
    for tangent in range(3):
        if tangent == axis:
            continue
        for delta in (-1, 1):
            probe = origin.copy()
            probe[tangent] += delta * width * 0.035
            nearby, _, _, _ = bvh.ray_cast(probe, direction, 4)
            if nearby is not None and abs(nearby[axis] - point[axis]) < width * 0.85:
                total += sign * nearby[axis]
                count += 1
    result = point.copy()
    result[axis] = sign * (max(depth, total / count) + offset)
    return result

def skin_object(name, points, faces, mat, smooth=True):
    data = bpy.data.meshes.new("Costume_" + name)
    data.from_pydata([tuple(p) for p in points], [], faces)
    data.update()
    obj = bpy.data.objects.new("Costume_" + name, data)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    for poly in data.polygons:
        poly.use_smooth = smooth
    # Interpolate the original skin weights at the closest source triangle.
    groups = {i: obj.vertex_groups.new(name=n) for i, n in group_names.items()}
    for index, p in enumerate(points):
        hit, _, tri_index, _ = bvh.find_nearest(p)
        if tri_index is None:
            continue
        a, b, c = triangles[tri_index]
        bary = barycentric_transform(hit, verts[a], verts[b], verts[c],
                                     Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1)))
        values = {}
        for vi, factor in zip((a, b, c), bary):
            for group, value in weights[vi].items():
                values[group] = values.get(group, 0) + max(0, factor) * value
        strongest = sorted(values.items(), key=lambda item: item[1], reverse=True)[:4]
        total = sum(value for _, value in strongest)
        if total:
            for group, value in strongest:
                if group in groups:
                    groups[group].add([index], value / total, "REPLACE")
    obj.parent = rig
    obj.matrix_parent_inverse = rig.matrix_world.inverted()
    mod = obj.modifiers.new("Hero rig", "ARMATURE")
    mod.object = rig
    created.append(obj)
    return obj

def shell(name, rows, mat, thickness=0.0015):
    """Closed, thin shell with real edge faces."""
    nr, nc = len(rows), len(rows[0])
    points = [p for row in rows for p in row]
    # Inner surface is displaced toward the body center.
    inner = []
    for p in points:
        q = p.copy()
        nearest, normal, _, _ = bvh.find_nearest(p)
        if normal is not None:
            q -= normal * thickness
        inner.append(q)
    count = len(points)
    faces = []
    for r in range(nr - 1):
        for c in range(nc - 1):
            a = r * nc + c
            face = (a, a + 1, a + nc + 1, a + nc)
            faces.extend((face, tuple(i + count for i in reversed(face))))
    edge = list(range(nc))
    edge += [r * nc + nc - 1 for r in range(1, nr)]
    edge += list(range((nr - 1) * nc + nc - 2, (nr - 1) * nc - 1, -1))
    edge += [r * nc for r in range(nr - 2, 0, -1)]
    for a, b in zip(edge, edge[1:] + edge[:1]):
        faces.append((a, b, b + count, a + count))
    return skin_object(name, points + inner, faces, mat)

def seam(name, points, radius, mat):
    """A round, skinned seam following a surface curve."""
    vertices, faces = [], []
    for i, p in enumerate(points):
        tangent = (points[min(i + 1, len(points) - 1)] - points[max(i - 1, 0)]).normalized()
        axis = tangent.cross(Vector((1, 0, 0)))
        if axis.length < 0.1:
            axis = tangent.cross(Vector((0, 1, 0)))
        axis.normalize()
        other = tangent.cross(axis).normalized()
        for j in range(6):
            angle = 2 * math.pi * j / 6
            vertices.append(p + radius * (axis * math.cos(angle) + other * math.sin(angle)))
        if i:
            for j in range(6):
                a = (i - 1) * 6 + j
                b = (i - 1) * 6 + (j + 1) % 6
                faces.append((a, b, b + 6, a + 6))
    return skin_object(name, vertices, faces, mat)

def torso_panel(name, z0, z1, halfwidth, offset, bulge, mat, sign=1, shift=0, lateral=0):
    rows = []
    for j in range(17):
        v = j / 16
        row = []
        for i in range(25):
            u = i / 12 - 1
            z = z0 + (z1 - z0) * v
            # A pointed lower edge and arched upper edge.
            z += width * (0.085 * abs(u) * (1 - v) - 0.035 * abs(u) * v)
            y = center_y + width * (lateral + shift * (v - 0.5)) + u * halfwidth(v)
            p = Vector((center_x, y, z))
            quilting = 0
            if name == "jacket_front":
                quilting = width * 0.004 * math.sin((u + v) * 8 * math.pi) * math.sin((u - v) * 8 * math.pi)
            row.append(fitted(p, 0, sign, offset + bulge * (1 - u * u) * math.sin(math.pi * v) + quilting))
        rows.append(row)
    shell(name, rows, mat)
    seam(name + "_edge", rows[0], width * 0.007, trim)
    if name in ("jacket_front", "robe_bodice", "jacket_back", "backplate"):
        for edge in (0, -1):
            seam(name + "_piping_" + str(edge), [row[edge] for row in rows], width * 0.005, trim)
    return rows

if role == "tank":
    # Separate pectoral plates form a central ridge.
    for side in (-1, 1):
        rows = torso_panel("pectoral_" + str(side), waist.z + width * 0.42, neck.z - width * 0.035,
                    lambda v: width * (0.125 + 0.035 * v), width * 0.045, width * 0.028,
                    armor, lateral=side * 0.155)
        seam("pectoral_ridge_" + str(side), [row[0 if side > 0 else -1] for row in rows],
             width * 0.006, trim)
    for i in range(3):
        z = waist.z + width * (0.015 + i * 0.13)
        torso_panel("abdominal_lame_" + str(i), z, z + width * 0.15,
                    lambda v: width * (0.23 + 0.04 * v), width * (0.035 + i * 0.006),
                    width * 0.018, armor)
    torso_panel("backplate", waist.z + width * 0.12, neck.z - width * 0.06,
                lambda v: width * (0.27 + 0.12 * v), width * 0.045, width * 0.045, armor, -1)
elif role == "assassin":
    # Tailored jacket panels and diagonal overlapping lapels.
    torso_panel("jacket_front", waist.z + width * 0.02, neck.z - width * 0.04,
                lambda v: width * (0.22 + 0.15 * v), width * 0.025, width * 0.025, fabric)
    torso_panel("lapel", waist.z + width * 0.20, neck.z - width * 0.04,
                lambda v: width * (0.045 + 0.035 * v), width * 0.060, width * 0.012,
                cloth, 1, 0.42)
    torso_panel("jacket_back", waist.z - width * 0.06, neck.z - width * 0.05,
                lambda v: width * (0.28 + 0.10 * v), width * 0.025, width * 0.02, fabric, -1)
else:
    torso_panel("robe_bodice", waist.z + width * 0.02, neck.z - width * 0.03,
                lambda v: width * (0.23 + 0.12 * v), width * 0.025, width * 0.035, fabric)
    torso_panel("woven_stole", waist.z + width * 0.16, neck.z - width * 0.04,
                lambda v: width * (0.07 + 0.08 * v), width * 0.060, width * 0.02, cloth, 1, 0.38)

# Curved shoulder lames, overlapping toward the outside of each arm.
layers = 3 if role == "tank" else 2 if role == "assassin" else 1
for side, shoulder in ((1, left), (-1, right)):
    for layer in range(layers):
        rows = []
        for j in range(7):
            v = (layer + j / 6 * 1.25) / layers
            row = []
            for i in range(17):
                angle = math.pi * i / 16
                rx = width * (0.29 if role == "tank" else 0.22) * (1 - 0.15 * v)
                rz = width * (0.23 if role == "tank" else 0.15) * (1 - 0.22 * v)
                x = shoulder.x + rx * math.cos(angle)
                y = shoulder.y + side * width * (-0.20 + 0.48 * v)
                z = shoulder.z + width * (0.015 - 0.055 * v) + rz * math.sin(angle)
                row.append(Vector((x, y, z)))
            rows.append(row)
        shell("shoulder_%s_%s" % (side, layer), rows, armor if role != "healer" else cloth)
        seam("shoulder_trim_%s_%s" % (side, layer), rows[-1], width * 0.009, trim)

# An open-front standing collar, with a rolled upper edge.
collar = []
for j in range(5):
    v = j / 4
    row = []
    for i in range(33):
        angle = 0.52 + (2 * math.pi - 1.04) * i / 32
        back = (1 - math.cos(angle)) / 2
        x = neck.x + math.cos(angle) * width * (0.22 - 0.025 * v)
        y = neck.y + math.sin(angle) * width * (0.24 - 0.035 * v)
        z = neck.z + width * (-0.14 + v * (0.18 + 0.075 * back))
        row.append(Vector((x, y, z)))
    collar.append(row)
shell("standing_collar", collar, armor if role == "tank" else fabric, width * 0.012)
seam("collar_piping", collar[-1], width * 0.008, trim)

if role != "tank":
    belt = torso_panel("waist_band", waist.z + width * 0.015, waist.z + width * 0.105,
                       lambda v: width * (0.245 + 0.01 * v), width * 0.05,
                       width * 0.01, cloth)
    seam("waist_band_upper", belt[-1], width * 0.006, trim)

# Flared jacket tails and a pleated support mantle are actual surfaces.
if role in ("assassin", "healer"):
    length = width * (0.78 if role == "assassin" else 1.65)
    rows = []
    for j in range(17):
        v = j / 16
        row = []
        for i in range(25):
            u = i / 12 - 1
            z = waist.z + width * 0.02 - length * v + width * 0.10 * abs(u) * v
            y = center_y + u * width * (0.28 + 0.30 * v)
            p = Vector((center_x, y, z))
            pleat = width * (0.020 + 0.024 * v * (0.5 + 0.5 * math.cos(u * 5 * math.pi)))
            row.append(fitted(p, 0, -1, pleat))
        rows.append(row)
    shell("pleated_mantle" if role == "healer" else "jacket_tails", rows,
          fabric if role == "healer" else cloth)
    seam("mantle_hem", rows[-1], width * 0.008, trim)
    for edge in (0, -1):
        seam("mantle_side_" + str(edge), [row[edge] for row in rows], width * 0.007, trim)

# Save the editable scene and export only the rig, source body, and costume.
out = root / "assets" / "models-src" / "costumes"
out.mkdir(parents=True, exist_ok=True)
bpy.ops.object.select_all(action="DESELECT")
for obj in [rig, body, *created]:
    obj.select_set(True)
bpy.context.view_layer.objects.active = rig
bpy.ops.file.pack_all()
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(out / f"{role}-costume-v2.blend"))
# Keep separate pieces in the editable scene, then batch by material for the game.
batches = {}
for obj in created:
    batches.setdefault(obj.data.materials[0].name, []).append(obj)
joined = []
for material_name, objects in batches.items():
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    if len(objects) > 1:
        bpy.ops.object.join()
    active = bpy.context.view_layer.objects.active
    active.name = "Costume_" + material_name.replace(" ", "_")
    joined.append(active)
bpy.ops.object.select_all(action="DESELECT")
for obj in [rig, body, *joined]:
    obj.select_set(True)
bpy.context.view_layer.objects.active = rig
bpy.ops.export_scene.gltf(
    filepath=str(out / f"{role}-costume-v2.glb"), export_format="GLB",
    use_selection=True, export_animations=True, export_animation_mode="ACTIONS",
    export_skins=True, export_materials="EXPORT",
)
print("COSTUME_COMPLETE", role, len(created))
