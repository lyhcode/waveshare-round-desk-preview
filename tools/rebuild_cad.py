"""Validate the desk mount in a FreeCAD Python environment without editing the source."""

import argparse
from pathlib import Path
import runpy

import FreeCAD as App
import Part
import Sketcher
import PartDesign  # Register PartDesign features before opening a headless document.

ROOT = Path(__file__).resolve().parents[1]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, default=ROOT / "cad/R39.FCStd")
    parser.add_argument("--full", action="store_true", help="Rebuild the manufacturing tools as well")
    args = parser.parse_args()

    doc = App.openDocument(str(args.input.resolve(strict=True)))
    try:
        App.setActiveDocument(doc.Name)
        macro = runpy.run_path(str(ROOT / "cad/RecomputeMount.FCMacro"))
        if args.full:
            macro["rebuild_mount"](doc)
        invalid = [obj.Name for obj in doc.Objects if "Invalid" in obj.State]
        if invalid:
            raise ValueError("Failed features: " + ", ".join(invalid))
        for name in ("R38ServiceHousing", "R33SmoothBezel", "R33GripBezel", "ClampNut"):
            shape = doc.getObject(name).Shape
            if shape.isNull() or not shape.isValid() or len(shape.Solids) != 1:
                raise ValueError(f"{name} must be one valid solid")
            print(f"{name}: {shape.Volume:.3f} mm³")
    finally:
        App.closeDocument(doc.Name)


if __name__ == "__main__":
    main()
