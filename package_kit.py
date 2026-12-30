"""Bundle the static export and the API without any developer or user data."""
from pathlib import Path
import json
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parent
out = root / "web/out"
if not (out / "index.html").is_file():
    raise SystemExit("Build the static web export before packaging.")
target = root / "docs/BriefReady-kit.zip"
files = [root / f for f in ("launch.py", "Start BriefReady.cmd", "server.py", "api/requirements.txt")]
files.extend(f for f in (root / "api").glob("*.py") if not f.name.startswith("test_"))
files.extend(f for f in out.rglob("*") if f.is_file())
with ZipFile(target, "w", ZIP_DEFLATED) as kit:
    for f in files:
        kit.write(f, f.relative_to(root))
    for package in [*json.loads((root/"web/package.json").read_text(encoding="utf-8-sig"))["dependencies"],"tesseract.js-core","tailwindcss","scheduler"]:
        for f in (root/"web/node_modules"/package).glob("LICENSE*"):
            if f.is_file():
                kit.write(f, "licenses/"+package+"/"+f.name)
    kit.writestr("START HERE.txt", """BriefReady | Team Epidic | Round 2
Extract this entire ZIP to a writable folder. Use Python 3.11 through 3.13 with pip and internet for the first setup.
Windows: double-click Start BriefReady.cmd or run python launch.py in this folder.
Linux: install python3-venv and DejaVu fonts, then run python3 launch.py.
Leave the terminal open. Visit http://127.0.0.1:8050/ when the server starts.
Select Start a brief and paste:
Build a modern one-page salon site with booking ASAP. I'll send the photos. No online payments.
Review booking. In Questions, enter: Just a request form. We call them back.
Review the reply and approve the update. Approve version 1 under Brief.
In Changes, try: Can customers see free slots and book instantly instead?
Use sample data. Browser history and optional server records persist locally.
Client links only work on this computer. Press Ctrl+C in the terminal to stop.
The optional MiniLM model downloads separately. Rules remain available if it fails.
OCR uses Tesseract English data (Apache 2.0). See licenses and the repository for credits.
https://github.com/Nerezzaa-k/BriefReady
""")
print(target, target.stat().st_size)

