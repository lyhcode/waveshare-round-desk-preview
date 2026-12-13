"""Check the four R39 projects. Optional local slicing never contacts a printer."""

import argparse
import json
import math
from pathlib import Path
import re
import struct
import subprocess
import tempfile
import xml.etree.ElementTree as ET
from zipfile import ZipFile


HERE = Path(__file__).resolve().parent
PROJECTS = HERE / "ender-3-v3-ke"
HEIGHTS = {
    "Main-Housing": 41.30,
    "Smooth-Bezel": 12.50,
    "Fluted-Bezel": 12.50,
    "Underside-Locknut": 9.00,
}
# Deposited filament in mm, excluding purges, wipes and retractions.
# The first and second layers have different paths and different expected totals.
FACE_FLOW = {
    "Smooth-Bezel": (52.7674, 53.6410),
    "Fluted-Bezel": (50.7522, 51.7448),
}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def check_mesh(archive, name):
    """Compare ordered vertices of every triangle in the print orientation."""
    source = (HERE.parent / "stl" / (name + ".stl")).read_bytes()
    count = struct.unpack_from("<I", source, 80)[0]
    require(len(source) == 84 + count * 50, "Invalid binary STL length")
    vertices = []
    index = 0
    with archive.open("3D/Objects/object_2.model") as stream:
        for _, node in ET.iterparse(stream):
            if node.tag.endswith("}vertex"):
                vertices.append(struct.pack("<3f", *(float(node.get(k)) for k in "xyz")))
            elif node.tag.endswith("}triangle"):
                triangle = b"".join(vertices[int(node.get(k))] for k in ("v1", "v2", "v3"))
                start = 84 + 50 * index + 12
                require(source[start:start + 36] == triangle, f"STL mismatch at triangle {index}")
                index += 1
            node.clear()
    require(index == count > 0, "3MF and STL have different triangle counts")


def check_project(project):
    with ZipFile(project) as archive:
        check_mesh(archive, project.stem)
        settings = json.loads(archive.read("Metadata/project_settings.config"))
        require(settings["nozzle_diameter"] == ["0.4"], "Expected a 0.4 mm nozzle")
        require(settings["brim_type"] == "no_brim", "Unexpected brim")
        require(settings["wall_loops"] == "4", "Expected four walls")
        start = settings["machine_start_gcode"]
        require("G28\nBED_MESH_PROFILE LOAD=default" in start, "Check KE homing and mesh")
        if project.stem in FACE_FLOW:
            require(settings["bottom_surface_pattern"] == "monotonicline", "Wrong face pattern")
            require(settings["only_one_wall_first_layer"] == "0", "First layer lost wall loops")
            require(settings["filament_flow_ratio"] == ["0.95"], "Incorrect base filament flow")
            require(settings["print_flow_ratio"] == "1", "Global flow override detected")
            ranges = ET.fromstring(archive.read("Metadata/layer_config_ranges.xml"))
            overrides = [(r.get("min_z"), r.get("max_z"), opt.text)
                         for r in ranges.iter("range")
                         for opt in r.findall("option[@opt_key='print_flow_ratio']")]
            require(overrides == [("0", "0.12", "1.03")], "Check the sample 5 height modifier")


def layer_consumption(layer, first_layer):
    x = y = speed = None
    extrusion = 0.0
    for line in layer.splitlines():
        if not line.startswith(("G0 ", "G1 ")):
            continue
        values = {k: float(v) for k, v in re.findall(r"([XYEF])(-?[\d.]+)", line.split(";")[0])}
        end = values.get("X", x), values.get("Y", y)
        speed = values.get("F", speed)
        if x is not None and y is not None and end != (x, y) and values.get("E", 0) > 0:
            if first_layer:
                require(speed == 900, f"Unexpected deposition speed: {speed} mm/min")
            extrusion += values["E"]
        x, y = end
    return extrusion


def trial_slice(project, slicer):
    with tempfile.TemporaryDirectory() as folder:
        cmd = [slicer, "--cli", "--slice", "1", "--need-gcode-file",
               "--outputdir", folder, str(project)]
        run = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
        path = Path(folder) / "plate_1.gcode"
        if run.returncode or not path.exists():
            raise RuntimeError(run.stdout[-2000:])
        code = path.read_text(encoding="utf-8")
    require(code.count("EXCLUDE_OBJECT_DEFINE NAME=") == 1 and " CENTER=110,110 " in code,
            "Expected one part at bed centre")
    layers = code.split(";LAYER_CHANGE\n")[1:]
    z = float(re.search(r"^;Z:([\d.]+)", layers[-1], re.M)[1])
    require(abs(z - HEIGHTS[project.stem]) < 0.08, f"Unexpected final height {z}")
    if project.stem in FACE_FLOW:
        for key in ("initial_layer_print_height = 0.12", "initial_layer_speed = 15",
                    "initial_layer_infill_speed = 15", "initial_layer_line_width = 0.5",
                    "initial_layer_acceleration = 300", "bottom_surface_pattern = monotonicline"):
            require("; " + key + "\n" in code, f"Missing setting: {key}")
        require("M109 S215" in code and "M190 S60" in code, "Unexpected temperatures")
        actual = [layer_consumption(layer, i == 0) for i, layer in enumerate(layers[:2])]
        for measured, target in zip(actual, FACE_FLOW[project.stem]):
            require(math.isclose(measured, target, abs_tol=0.10), f"Unexpected extrusion: {actual}")
        print(f"  E1 {actual[0]:.4f} mm, E2 {actual[1]:.4f} mm")
    print(f"  {len(layers)} layers, final Z {z:.2f} mm")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--slicer", help="Path to the Creality Print executable for an offline test")
    args = parser.parse_args()
    for name in HEIGHTS:
        project = PROJECTS / (name + ".3mf")
        check_project(project)
        print(f"{name} matches STL", flush=True)
        if args.slicer:
            trial_slice(project, args.slicer)


if __name__ == "__main__":
    main()
