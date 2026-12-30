import pytest
from fastapi.testclient import TestClient
from main import app
from test_app import sample
import storage

client=TestClient(app)
owner=dict(owner='a'*64,project='sample')
token='b'*64

@pytest.fixture(autouse=True)
def isolated(tmp_path,monkeypatch):
    monkeypatch.setenv('BRIEFREADY_DB',str(tmp_path/'test.sqlite3'))

def create():
    req=dict(**owner,token=token,title='Test',action='create',questions=[dict(id='q',text='When?')])
    assert client.post('/portal',json=req).json()['matches']

def test_sessions():
    create()
    assert client.post('/portal',json={**owner,'owner':'c'*64,'action':'read'}).json() is None
    assert client.post('/client',json={'token':'c'*64}).status_code==404
    assert client.post('/client',json=dict(token=token,answers={'x':'Unknown'})).status_code==422
    reply=dict(token=token,answers={'q':'March 5'})
    response=client.post('/client',json=reply)
    assert response.json()['answered']==['q'] and 'March 5' not in response.text and owner['owner'] not in response.text
    assert client.post('/client',json=reply).status_code==409
    assert client.post('/portal',json=dict(**owner,action='read')).json()['answers']==reply['answers']
    client.post('/portal',json=dict(**owner,action='revoke'))
    assert client.post('/client',json=reply).status_code==404

def test_expiry(monkeypatch):
    create()
    future=storage.time.time()+8*86400
    monkeypatch.setattr(storage.time,'time',lambda:future)
    assert client.post('/client',json=dict(token=token)).status_code==404

def test_backup():
    data=sample().model_dump(mode='json')
    assert client.post('/backup',json=dict(**owner,action='save',data=data)).status_code==200
    assert client.post('/backup',json={**owner,'owner':'f'*64,'action':'restore'}).status_code==404
    assert client.post('/backup',json=dict(**owner,action='restore')).json()==data
    assert client.post('/backup',json=dict(**owner,action='delete')).json()==[]

def test_delivery_backup():
    data=sample().model_dump(mode='json')
    data['delivery']={'1':[dict(id='site',state='Completed',owner='Studio',requires=[],
                  proof='Staging check passed',finished=None)]}
    assert client.post('/backup',json=dict(**owner,action='save',data=data)).status_code==200
    restored=client.post('/backup',json=dict(**owner,action='restore')).json()
    assert restored['delivery']==data['delivery']
    assert restored['versions']==data['versions']
    data['delivery']['1'][0]['state']='Invalid'
    assert client.post('/backup',json=dict(**owner,action='save',data=data)).status_code==422

def test_pdf():
    b=sample().versions[0].model_dump(mode='json')
    b['details']=['Budget ₹15,000 <approval> & 50%']*80
    response=client.post('/pdf',json=dict(name='A & B',brief=b,approved=False))
    assert response.headers['content-type']=='application/pdf'
    assert response.content.startswith(b'%PDF') and response.content.count(b'/Type /Page')>2
