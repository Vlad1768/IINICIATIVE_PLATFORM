"""After npm run build, package the static site and an independent file:// demo."""
import base64
import re
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

project = Path(__file__).resolve().parents[1]
dist = project / "dist"
output = project / "artifacts"
offline = output / "ИИнициатива - открыть демо.html"
archive = output / "iinitiative-netlify.zip"
types = {
    ".svg": "image/svg+xml",
    ".webp": "image/webp",
    ".woff2": "font/woff2",
    ".zip": "application/zip",
    ".txt": "text/plain;charset=utf-8",
    ".mp4": "video/mp4",
}


def local(path):
    name = (dist / path.lstrip("/")).resolve()
    if not name.is_relative_to(dist):
        raise ValueError(path)
    return name


def data_url(path):
    file = local(path)
    encoded = base64.b64encode(file.read_bytes()).decode("ascii")
    return "data:" + types[file.suffix] + ";base64," + encoded


def inline_css(match):
    sheet = local(match[1]).read_text("utf8")
    sheet = re.sub(r'''url\(['"]?(/[^'")]+)['"]?\)''',
                   lambda m: "url(" + data_url(m[1]) + ")", sheet)
    return "<style>" + sheet + "</style>"


def inline_script(match):
    js = local(match[1]).read_text("utf8")
    if "</script" in js.lower() or re.search(r'\bimport[("]', js):
        raise ValueError("Check module dependencies before inlining.")
    return '<script type="module">' + js + '</script>'


def package():
    html = (dist / "index.html").read_text("utf8")
    html = re.sub(r'<link rel="stylesheet" href="(/_astro/[^"]+.css)"\s*/?>', inline_css, html)
    html = re.sub(r'<script type="module" src="(/_astro/[^"]+.js)"></script>', inline_script, html)
    html = re.sub(r'((?:data-src|src|href|poster)=")(/[^"]+)"',
                  lambda m: m[1] + data_url(m[2]) + '"', html)
    if re.search(r'(?:src|href|poster)="/|url\(/', html):
        raise ValueError("Offline file contains an external asset.")
    output.mkdir(exist_ok=True)
    with ZipFile(archive, "w", ZIP_DEFLATED) as bundle:
        for file in sorted(dist.rglob("*")):
            if file.is_file():
                bundle.write(file, file.relative_to(dist).as_posix())
    with ZipFile(archive) as bundle:
        if bundle.testzip() or "index.html" not in bundle.namelist():
            raise ValueError("Invalid hosting archive")
    offline.write_text(html, encoding="utf8")
    for item in [archive, offline]:
        print(item.name, item.stat().st_size)


if __name__ == "__main__":
    package()
