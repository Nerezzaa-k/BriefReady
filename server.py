"""Run a prebuilt BriefReady UI and API on one localhost port."""
import sys
from pathlib import Path
from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

root = Path(__file__).resolve().parent
sys.path.insert(0, str(root / 'api'))
from main import app as api

site = root / 'web' / 'out'
if not (site / 'index.html').is_file():
    raise RuntimeError('Run python launch.py to build the website first.')

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
app.mount('/api', api)

def page(name):
    def respond():
        return FileResponse(site / (name + '.html'), headers={'Cache-Control':'no-cache'})
    return respond

for route in ('demo', 'benchmark', 'client'):
    app.add_api_route('/' + route, page(route), methods=['GET'])
app.mount('/', StaticFiles(directory=site, html=True), name='website')

