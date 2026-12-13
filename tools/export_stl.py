# /// script
# requires-python = ">=3.11,<3.14"
# dependencies = [
#   "cadquery-ocp-novtk==7.9.3.1.1",
#   "numpy>=1.26,<3",
#   "trimesh>=4.5,<6",
#   "scipy>=1.11,<2",
# ]
# ///
"""Tessellate the four saved FreeCAD bodies in print orientation, in millimetres."""

import argparse
import io
from pathlib import Path
from tempfile import TemporaryDirectory
from xml.etree import ElementTree
from zipfile import ZipFile

import numpy as np
import trimesh
from OCP.BRep import BRep_Builder, BRep_Tool
from OCP.BRepCheck import BRepCheck_Analyzer
from OCP.BRepMesh import BRepMesh_IncrementalMesh
from OCP.BRepTools import BRepTools
from OCP.TopAbs import TopAbs_FACE, TopAbs_REVERSED, TopAbs_SOLID
from OCP.TopExp import TopExp_Explorer
from OCP.TopLoc import TopLoc_Location
from OCP.TopoDS import TopoDS, TopoDS_Shape

ROOT = Path(__file__).resolve().parents[1]
PARTS = {
    "R38ServiceHousing": "Main-Housing.stl",
    "R33SmoothBezel": "Smooth-Bezel.stl",
    "R33GripBezel": "Fluted-Bezel.stl",
    "ClampNut": "Underside-Locknut.stl",
}


def subshapes(shape, kind):
    explorer = TopExp_Explorer(shape, kind)
    while explorer.More():
        yield explorer.Current()
        explorer.Next()


def saved_solid(archive, document, name):
    obj = document.find(f"ObjectData/Object[@name='{name}']")
    if obj is None:
        raise ValueError(f"Missing FreeCAD object {name}")
    part = obj.find("Properties/Property[@name='Shape']/Part")
    if part is None or not part.get("file"):
        raise ValueError(f"Recompute and save {name} in FreeCAD before exporting")
    shape = TopoDS_Shape()
    BRepTools.Read_s(shape, io.BytesIO(archive.read(part.get("file"))), BRep_Builder())
    if shape.IsNull() or not BRepCheck_Analyzer(shape).IsValid():
        raise ValueError(f"Invalid B-rep for {name}")
    if len(list(subshapes(shape, TopAbs_SOLID))) != 1:
        raise ValueError(f"{name} must contain exactly one solid")
    # Remove the installation transform, e.g. the nut's position on the thread.
    shape.Location(TopLoc_Location())
    return shape


def tessellate(shape):
    mesher = BRepMesh_IncrementalMesh(shape, 0.012, False, 0.065, True)
    if not mesher.IsDone():
        raise ValueError("Open CASCADE triangulation failed")
    vertices = []
    faces = []
    for surface in subshapes(shape, TopAbs_FACE):
        face = TopoDS.Face_s(surface)
        location = TopLoc_Location()
        triangles = BRep_Tool.Triangulation_s(face, location)
        if triangles is None:
            raise ValueError("An unmeshed face would leave a hole")
        transform = location.Transformation()
        # OCCT indexes nodes from one, locally on each face.
        offset = len(vertices) - 1
        for i in range(1, triangles.NbNodes() + 1):
            vertices.append(triangles.Node(i).Transformed(transform).Coord())
        reverse = face.Orientation() == TopAbs_REVERSED
        for i in range(1, triangles.NbTriangles() + 1):
            a, b, c = triangles.Triangle(i).Get()
            if reverse:
                b, c = c, b
            faces.append((offset + a, offset + b, offset + c))

    # Weld coincident nodes at STL precision and check the serialized mesh below.
    mesh = trimesh.Trimesh(np.asarray(vertices, dtype=np.float32), faces, process=True)
    mesh.update_faces(mesh.unique_faces() & (mesh.area_faces > 1e-14))
    mesh.remove_unreferenced_vertices()
    return mesh


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, default=ROOT / "cad/R39.FCStd")
    parser.add_argument("--output", type=Path, default=ROOT / "build/stl")
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    with ZipFile(args.input) as archive, TemporaryDirectory(dir=args.output) as stage:
        document = ElementTree.fromstring(archive.read("Document.xml"))
        for name, filename in PARTS.items():
            mesh = tessellate(saved_solid(archive, document, name))
            if name != "R38ServiceHousing":
                mesh.apply_transform(np.diag([1, -1, -1, 1]))
            mesh.apply_translation([0, 0, -mesh.bounds[0, 2]])
            path = Path(stage) / filename
            mesh.export(path)
            printed = trimesh.load_mesh(path)
            if not printed.is_volume or len(printed.split(only_watertight=False)) != 1:
                raise ValueError(f"{filename} must be one closed, oriented mesh")
            print(f"{filename}: {len(printed.faces):,} triangles, {printed.extents.round(3)} mm")
        for filename in PARTS.values():
            (Path(stage) / filename).replace(args.output / filename)


if __name__ == "__main__":
    main()
