# /// script
# requires-python = ">=3.10"
# dependencies = ["numpy>=1.26,<3", "manifold3d==4.0.0"]
# ///
"""Build the Pages viewer from the R39 reference assembly and print-oriented STL files."""

import argparse
from hashlib import sha256
from pathlib import Path
import gzip
import json
import os
import tempfile


ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "viewer"
CHUNK = 1024 * 1024


def checked_read(name):
    data = (ROOT / name).read_bytes()
    if digest(data) != Path(name).name.split(".")[-2]:
        raise ValueError(f"Reference asset failed its hash check: {name}")
    return data


def digest(data):
    return sha256(data).hexdigest()[:12]


def write_asset(target, prefix, data, extension):
    name = f"assets/{prefix}.{digest(data)}.{extension}"
    (target / name).write_bytes(data)
    return name


def render_template(name, token, value):
    template = (SOURCE / name).read_text(encoding="utf-8")
    if template.count(token) != 1:
        raise ValueError(f"Expected one {token} in {name}")
    return template.replace(token, value).encode()


def pack_assets(target, manifest, changed):
    for row in manifest["data"]:
        name = row["id"]
        data = changed.get(name)
        if data is None:
            data = checked_read(row["url"])
            if len(data) != row["size"]:
                raise ValueError(f"Reference size mismatch: {name}")
        row["url"] = write_asset(target, name, data, "bin")
        row["size"] = len(data)
        row.pop("chunks", None)
        if len(data) > CHUNK:
            row["chunks"] = []
            for i in range(0, len(data), CHUNK):
                part = data[i:i + CHUNK]
                path = write_asset(target, name + "-part", part, "bin")
                row["chunks"].append({"url": path, "size": len(part)})
            if b"".join((target / c["url"]).read_bytes() for c in row["chunks"]) != data:
                raise ValueError(f"Chunk verification failed: {name}")


def build(target, stl_dir, force):
    ref = json.loads((SOURCE / "r39.json").read_bytes())
    manifest = json.loads(checked_read(ref["manifest"]))
    files = {key: stl_dir / item["file"] for key, item in ref["printables"].items()}
    rebuild = force
    for key, path in files.items():
        if sha256(path.read_bytes()).hexdigest() != ref["printables"][key]["sha256"]:
            rebuild = True
            print(f"Modified geometry: {path.name}")

    channels = gzip.decompress((SOURCE / "button-channels.json.gz").read_bytes()).decode()
    changed = {}
    if rebuild:
        try:
            from sections import rebuild_geometry
        except ModuleNotFoundError as exc:
            raise SystemExit("Install the graphics dependencies with uv run or pip. See docs/viewer.md.") from exc
        assets = {item["id"]: checked_read(item["url"]) for item in manifest["data"]}
        changed, channels = rebuild_geometry(files, assets, json.loads(channels))
    else:
        print("Four STL checksums match the original R39 release. Using its CAD tessellation.")

    (target / "assets").mkdir(parents=True, exist_ok=True)
    pack_assets(target, manifest, changed)
    vendor = manifest["scripts"][0]
    (target / vendor).write_bytes(checked_read(vendor))
    code = render_template("viewer.js", "window.buttonChannels", channels)
    manifest["scripts"][1] = write_asset(target, "viewer", code, "js")
    payload = (json.dumps(manifest, indent=2) + "\n").encode()
    manifest_name = write_asset(target, "manifest", payload, "json")
    loader = render_template("loader.js", "{{MANIFEST}}", manifest_name)
    loader_name = write_asset(target, "loader", loader, "js")
    (target / "index.html").write_bytes(render_template("index.html.in", "{{LOADER}}", loader_name))
    for name in [".nojekyll", "THIRD_PARTY_NOTICES.txt"]:
        (target / name).write_bytes((ROOT / name).read_bytes())
    print(f"Built {manifest_name}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--stl-dir", type=Path, default=ROOT / "stl")
    parser.add_argument("--rebuild-mesh", action="store_true", help="Retessellate even the reference release")
    dest = parser.add_mutually_exclusive_group()
    dest.add_argument("--output", type=Path, default=ROOT / "build" / "preview")
    dest.add_argument("--publish", action="store_true", help="Update the working tree only, without a Git push")
    args = parser.parse_args()
    output = ROOT if args.publish else args.output.resolve()
    if output == ROOT and not args.publish:
        parser.error("Use --publish to update the repository root")
    if output in ROOT.parents or any(p in output.parents or p == output for p in (SOURCE, ROOT / "assets")):
        parser.error("Choose a separate output directory")
    output.mkdir(parents=True, exist_ok=True)
    # Host hashed files before replacing the page. Old tabs may still request earlier hashes.
    with tempfile.TemporaryDirectory(dir=output) as temp:
        target = Path(temp)
        build(target, args.stl_dir, args.rebuild_mesh)
        (output / "assets").mkdir(exist_ok=True)
        for file in (target / "assets").iterdir():
            dest = output / "assets" / file.name
            if not dest.exists() or digest(dest.read_bytes()) != file.name.split(".")[-2]:
                os.replace(file, dest)
        for name in [".nojekyll", "THIRD_PARTY_NOTICES.txt", "index.html"]:
            os.replace(target / name, output / name)
    print(f"Ready to serve {output}")


if __name__ == "__main__":
    main()
