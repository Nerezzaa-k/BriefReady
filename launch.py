"""BriefReady local launcher. Only the first setup needs internet."""
import os
import shutil
import subprocess
import sys
from pathlib import Path
from hashlib import sha256

root = Path(__file__).resolve().parent
os.chdir(root)
if sys.version_info < (3, 11):
    raise SystemExit('Please install Python 3.11 to 3.13 first.')
env = root / '.venv'
python = env / ('Scripts/python.exe' if os.name == 'nt' else 'bin/python')
req = root / 'api/requirements.txt'
stamp = env / 'briefready-requirements'
digest = sha256(req.read_bytes()).hexdigest()

def run(*args, **kwargs):
    subprocess.run(args, check=True, **kwargs)

if not python.exists():
    run(sys.executable, '-m', 'venv', env)
if not stamp.exists() or stamp.read_text() != digest:
    print('Installing BriefReady dependencies in .venv...', flush=True)
    run(python, '-m', 'pip', 'install', '-r', req)
    stamp.write_text(digest)
if subprocess.run([python,'api/setup_semantic.py']).returncode:
    print('The optional MiniLM download failed. Continuing with local rules.', flush=True)
if '--build' in sys.argv or not (root/'web/out/index.html').exists():
    npm = shutil.which('npm.cmd' if os.name == 'nt' else 'npm')
    if not npm:
        raise SystemExit('Install Node.js 24+ or download the prebuilt judge kit.')
    run(npm, 'ci', cwd='web')
    run(npm, 'run', 'build', cwd='web', env={**os.environ,'BRIEFREADY_EXPORT':'1'})
print('Open http://127.0.0.1:8050/ in your browser. Stop with Ctrl+C.', flush=True)
try:
    run(python, '-m','uvicorn','server:app','--host','127.0.0.1','--port','8050','--no-access-log')
except KeyboardInterrupt:
    pass

