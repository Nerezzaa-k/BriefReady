import pytest
from pathlib import Path
from fastapi.testclient import TestClient
from main import app, Project

def sample():
    return Project.model_validate_json((Path(__file__).parents[1]/'web/sample.json').read_text())

def test_health():
    assert TestClient(app).get('/health').json()=={'status':'ok'}

def test_sample():
    p=sample()
    assert len(p.findings)==7
    assert p.changes[0].affectedTaskIds==[p.versions[0].tasks[1].id]

@pytest.mark.parametrize('problem',['missing','quote','task'])
def test_reject(problem):
    p=sample().model_dump()
    if problem=='missing': p['findings'][0]['evidence']=None
    if problem=='quote': p['findings'][0]['evidence']['start']=0
    if problem=='task': p['versions'][0]['tasks'][0]['evidence']=[]
    with pytest.raises(ValueError): Project.model_validate(p)
