"""Bundle the current Pages build, CAD, printable files and checksums for a release."""
import argparse
from base64 import b64encode
from hashlib import sha256
from pathlib import Path
import json
import re
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parents[1]


def offline_viewer(site):
    html = (site / "index.html").read_text(encoding="utf-8")
    tag = re.search(r'<script src="\./(assets/loader\.[a-f0-9]+\.js)" defer></script>', html)
    if not tag:
        raise ValueError("Expected the Pages loader in index.html")
    loader = (site / tag[1]).read_text(encoding="utf-8")
    manifest = json.loads((site / re.search(r"assets/manifest\.[a-f0-9]+\.json", loader)[0]).read_bytes())
    scripts = []
    for filename in manifest["scripts"]:
        source = (site / filename).read_text(encoding="utf-8")
        scripts.append("<script>" + source.replace("</script", "<\\/script") + "\n</script>")
    lines = ["<script>", "window.viewerAssets = {};", "try {"]
    for asset in manifest["data"]:
        data = (site / asset["url"]).read_bytes()
        if len(data) != asset["size"] or not sha256(data).hexdigest().startswith(Path(asset["url"]).name.split(".")[-2]):
            raise ValueError("Asset differs from the published manifest: " + asset["url"])
        key = json.dumps(asset["id"])
        encoded = b64encode(data).decode("ascii")
        value = f"Uint8Array.from(atob('{encoded}'), c => c.charCodeAt(0))"
        if asset["binary"]:
            lines.append(f"window.viewerAssets[{key}] = {value};")
        else:
            lines.append(f"document.getElementById({key}).textContent = new TextDecoder().decode(window.ViewLib.gunzipSync({value}));")
    lines += [
        "window.startViewer();",
        "window.viewerAssets = {};",
        "document.getElementById('loading-panel').hidden = true;",
        "} catch (error) {",
        "document.getElementById('loading-title').textContent = 'Could not open the 3D model';",
        "document.getElementById('loading-message').textContent = error.message;",
        "throw error;",
        "} finally { document.getElementById('stage').setAttribute('aria-busy', 'false'); }",
        "</script>",
    ]
    notices = (site / "THIRD_PARTY_NOTICES.txt").read_text(encoding="utf-8")
    scripts.append('<script type="text/plain" id="third-party-notices">' + notices + '</script>')
    return html.replace(tag[0], "\n".join(scripts + lines))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--site", type=Path, default=ROOT / "build/preview")
    parser.add_argument("--revision", default="R39")
    args = parser.parse_args()
    if not re.fullmatch(r"R[0-9]+", args.revision):
        parser.error("Use a revision such as R39")
    output = ROOT / "build/release"
    output.mkdir(parents=True, exist_ok=True)
    prefix = "Waveshare-" + args.revision
    page = output / f"{prefix}-3D.html"
    page.write_text(offline_viewer(args.site), encoding="utf-8")
    files = [page]
    for label, paths in {
        "CAD": [f"cad/{args.revision}.FCStd", "cad/RecomputeMount.FCMacro", "tools/export_stl.py", "tools/rebuild_cad.py", "docs/cad.md", "docs/mechanical-design.md", "docs/images/clamp.png"],
        "STL": ["stl/*.stl", "docs/assembly.md", "docs/mechanical-design.md", "docs/images/*.png"],
        "Creality-Print": ["printing/ender-3-v3-ke/*.3mf", "printing/*.md", "printing/verify.py", "stl/*.stl"],
    }.items():
        archive = output / f"{prefix}-{label}.zip"
        with ZipFile(archive, "w", ZIP_DEFLATED) as bundle:
            for pattern in paths:
                matches = sorted(ROOT.glob(pattern))
                if not matches:
                    raise FileNotFoundError(pattern)
                for path in matches:
                    bundle.write(path, path.relative_to(ROOT).as_posix())
        files.append(archive)
    checksums = [f"{sha256(path.read_bytes()).hexdigest()}  {path.name}\n" for path in files]
    (output / "SHA256SUMS.txt").write_text("".join(checksums), encoding="ascii")
    print(output)


if __name__ == "__main__":
    main()
