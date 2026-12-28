"""Po změnách dílny aktualizujte kontrolní součty příkazem python tests/release.py."""
import base64
import hashlib
import json
from pathlib import Path
import sys
import re

studio = Path(__file__).resolve().parents[1] / "studio"
output = studio / "release.js"
paths = ["index.html", "tablet.css", "art.js", "model.js", "game.js", "audio.js", "audio-assets.js", "audio-assets-2.js", "audio-assets-3.js", "ideas.js", "workshop.js",
         "tools.js", "editor.js", "tablet.js", "manifest.webmanifest", "icons/dilna-192.png",
         "icons/dilna-512.png", "icons/dilna-maskable.png"]
files = {}
for path in paths:
    digest = hashlib.sha256((studio / path).read_bytes()).digest()
    files[path] = "sha256-" + base64.b64encode(digest).decode()
version = hashlib.sha256(json.dumps(files).encode()).hexdigest()[:20]
text = "// Generuje python tests/release.py\nconst release=" + json.dumps(
    {"id": version, "version": re.search(r"Herní dílna ([0-9.]+)", (studio / "index.html").read_text()).group(1), "files": files}, indent=2
) + "\n"
if "--check" in sys.argv:
    if output.read_bytes() != text.encode():
        sys.exit("Neaktuální verze. Spusťte python tests/release.py")
else:
    output.write_bytes(text.encode())
