"""Rebuild the four mount components and their clipped solids in viewer coordinates."""

import base64
import gzip
import json
import math
import struct

import manifold3d as md
import numpy as np


STL_RECORD = np.dtype([("normal", "<f4", 3), ("xyz", "<f4", (3, 3)), ("extra", "<u2")])
CAPS = ("smooth-cap", "fluted-cap")
DESK_OFFSET = 0.30
NUT_PITCH = 3.0


def as_json(value):
    return json.dumps(value, separators=(",", ":"), allow_nan=False)


def compress(data):
    return gzip.compress(data, compresslevel=6, mtime=0)


def read_printable(key, path):
    data = path.read_bytes()
    if len(data) < 84 or len(data) != 84 + STL_RECORD.itemsize * struct.unpack_from("<I", data, 80)[0]:
        raise ValueError(f"{path}: expected a binary STL")
    points = np.frombuffer(data, STL_RECORD, offset=84)["xyz"].reshape(-1, 3)
    if not np.isfinite(points).all() or abs(points[:, 2].min()) > 0.01:
        raise ValueError(f"{path}: expected a print-oriented solid starting on Z=0")
    vertices, indices = np.unique(points, axis=0, return_inverse=True)
    solid = md.Manifold(md.Mesh(vertices, indices.astype("uint32").reshape(-1, 3)))
    if solid.status() != md.Error.NoError or solid.volume() <= 0 or len(solid.decompose()) != 1:
        raise ValueError(f"{path}: expected a single watertight, outward-facing volume")
    print(f"{path.name}: {solid.num_tri():,} triangles, {solid.volume():.2f} mm³", flush=True)
    # These inverse print transforms match the CAD export. The JS scene applies
    # the desktop shift to housing/caps and animates the nut about the helix.
    if key == "housing":
        return solid.translate((0, 0, -30.5))
    if key in CAPS:
        return solid.rotate((180, 0, 0)).translate((0, 0, 12.4))
    return solid.rotate((180, 0, 0)).translate((0, 0, -18))


def mesh_arrays(solid):
    if solid.status() != md.Error.NoError or solid.is_empty():
        raise ValueError("A clipping region missed its part. Check registration and section bounds.")
    mesh = solid.calculate_normals(35).to_mesh()
    return mesh.vert_properties[:, :3].astype("<f4"), mesh.tri_verts.astype("<u4")


def clipped(solid, low, high, face):
    """Separate cut surfaces from original faces for the two viewer materials."""
    box = md.Manifold.cube(tuple(b - a for a, b in zip(low, high))).translate(low)
    verts, tris = mesh_arrays(solid ^ box)
    axis, plane = face
    is_cut = np.all(np.abs(verts[tris, axis] - plane) < 0.00002, axis=1)
    surface, section = tris[~is_cut], tris[is_cut]
    return {
        "v": verts.astype(float).round(6).ravel().tolist(),
        "n": int(surface.size),
        "f": np.concatenate((surface, section)).ravel().tolist(),
    }


def update_parts(model, rows, printables):
    packed = bytearray()
    for row in rows:
        key = row["id"]
        if key in printables:
            verts, tris = mesh_arrays(printables[key])
            positions, indices = verts.tobytes(), tris.tobytes()
            row.pop("normalOffset", None)
        else:
            p, i = row["positionOffset"], row["indexOffset"]
            positions = model[p:p + 12 * row["vertexCount"]]
            indices = model[i:i + 4 * row["indexCount"]]
            if "normalOffset" in row:
                raise ValueError(f"Unexpected external normal buffer for {key}")
        row.update(positionOffset=len(packed), vertexCount=len(positions) // 12)
        packed.extend(positions)
        row.update(indexOffset=len(packed), indexCount=len(indices) // 4)
        packed.extend(indices)
    return bytes(packed)


def wall_cut(row):
    return {
        "positions": row["v"],
        "indices": row["f"],
        "counts": [row["n"], len(row["f"]) - row["n"], 0],
    }


def nut_section(nut):
    # In the viewer the hand-side detail and dimensions are on the 15° datum.
    angle = math.radians(15)
    normal = np.array([-math.sin(angle), math.cos(angle), 0.0])
    v, f = mesh_arrays(nut.trim_by_plane(tuple(normal), 0))
    is_cut = np.all(np.abs((v @ normal)[f]) < 0.00002, axis=1)
    faces = np.concatenate((f[~is_cut], f[is_cut]))
    return {
        "p": base64.b64encode(compress(v.tobytes())).decode(),
        "i": base64.b64encode(compress(faces.tobytes())).decode(),
        "count": int(f[~is_cut].size),
    }


def rebuild_geometry(files, assets, channels):
    def unpack(name):
        return json.loads(gzip.decompress(assets[name]))

    solids = {key: read_printable(key, path) for key, path in files.items()}
    parts = unpack("model-parts")
    packed = update_parts(gzip.decompress(assets["model-mesh"]), parts, solids)
    walls = unpack("housing-views")
    housing = solids["housing"]
    walls["wall"] = wall_cut(clipped(housing, (-45, -0.3, -45), (45, 45, 25), (1, -0.3)))
    walls["wall-section"] = wall_cut(clipped(housing, (-45, -45, -12.2), (45, 45, -11.3), (2, -11.3)))
    radial = unpack("native-sections")
    seat = unpack("bearing-data")
    usb = unpack("usb-exit-mesh")
    for key in ("housing", *CAPS):
        section = clipped(solids[key], (12, 0.4, 6), (40, 2.4, 18), (1, 0.4))
        radial[key] = {"position": section["v"], "index": section["f"]}
        # The other detail scenes are already expressed relative to the desktop.
        part = solids[key].translate((0, 0, DESK_OFFSET))
        seat["section"][key] = clipped(part, (17.5, 0, -5.7), (36.5, 1.8, 18), (1, 0))
        seat["clamp"][key] = clipped(part, (17.5, 0, -35), (36.5, 1.8, 18), (1, 0))
        seat["underside"][key] = clipped(part, (-40, -40, -1.25), (40, 40, 2.4), (2, -1.25))
        usb[key] = [clipped(part, (-1.4, -40, -19.7), (0.2, -12, 18), (0, 0.2))]
        channels[key] = clipped(part, (17.8, -18.8, 3.65), (35, 5.4, 5.2), (2, 5.2))
    for name in seat["clamp"]:
        if name.startswith("nut:"):
            travel = 18.0 - float(name.split(":")[1])
            angle = (travel - DESK_OFFSET) * 360 / NUT_PITCH
            nut = solids["nut"].rotate((0, 0, angle)).translate((0, 0, travel))
            seat["clamp"][name] = clipped(nut, (17.5, 0, -35), (36.5, 1.8, 0), (1, 0))
    updates = {
        "model-parts": parts,
        "housing-views": walls,
        "native-sections": radial,
        "bearing-data": seat,
        "usb-exit-mesh": usb,
        "nut-section-mesh": nut_section(solids["nut"]),
    }
    result = {name: compress(as_json(data).encode()) for name, data in updates.items()}
    result["model-mesh"] = compress(packed)
    return result, as_json(channels)
