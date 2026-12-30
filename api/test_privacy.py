import pytest
from test_extraction import client
import privacy

message="👋 नमस्ते Alice! Email a.test+dev@example.org or +91 98765 43210. Build a website by 2027-03-14."

@pytest.fixture
def configured(monkeypatch):
    monkeypatch.setenv('BRIEFREADY_ADAPTER','compatible')
    monkeypatch.setenv('BRIEFREADY_MODEL_URL','https://test.invalid/v1/chat/completions')
    monkeypatch.setenv('BRIEFREADY_MODEL','test')
    monkeypatch.setenv('BRIEFREADY_MODEL_KEY','test-secret')
    calls=[]
    def propose(self,text):
        calls.append(text)
        return [dict(type='feature',label='Greeting',quote='नमस्ते'),dict(type='feature',label='Missing',quote='invented')]
    monkeypatch.setattr(privacy.Compatible,'propose',propose)
    return calls

def request():
    raw={'message':message,'names':['alice']}
    data=client.post('/privacy',json=raw).json()
    return dict(**raw,consent=True,provider=data['provider'],preview=data['masked'])

@pytest.mark.parametrize('value',['+91 98765 43210','(415) 555-2671','a+b@example.in','555.555.0100','9876543210','Alice 👋','नमस्ते'])
def test_mask(value):
    text='Send to '+value+' today'
    masked=privacy.redact(text,['Alice 👋','नमस्ते'])
    assert value not in masked
    assert len(masked)==len(text)
    assert masked.index('today')==text.index('today')

def test_local(configured):
    data=request()
    data['consent']=False
    response=client.post('/extract',json=data)
    assert response.status_code==200 and not configured
    assert response.headers['cache-control']=='no-store'
    assert 'test-secret' not in response.text

def test_opt_in(configured):
    data=request()
    assert '2027-03-14' in data['preview']
    result=client.post('/extract',json=data).json()
    assert configured==[data['preview']]
    for phrase in ['Alice','a.test','98765']:
        assert phrase not in configured[0]
    assert result['unverified']==['Missing']
    item=next(f for f in result['findings'] if f['id'].startswith('m'))
    assert item['status']=='unclear'
    e=item['evidence']
    assert message[e['start']:e['end']]==e['quote']

@pytest.mark.parametrize('field',['message','preview','provider'])
def test_stale(configured,field):
    data=request()
    data[field]+='changed'
    assert client.post('/extract',json=data).status_code==409
    assert not configured

def test_no_provider(monkeypatch):
    monkeypatch.delenv('BRIEFREADY_MODEL_KEY',raising=False)
    monkeypatch.setenv('BRIEFREADY_ADAPTER','compatible')
    data=request()
    assert data['provider'] is None
    assert client.post('/extract',json=data).status_code==200

def test_invalid_input_not_echoed():
    response=client.post('/extract',json={'message':message,'consent':'yes'})
    assert response.status_code==422
    assert 'Alice' not in response.text

def test_invalid_provider_keeps_local_findings(configured,monkeypatch):
    monkeypatch.setattr(privacy.Compatible,'propose',lambda self,text:None)
    result=client.post('/extract',json=request()).json()
    assert result['notice'] and any(f['status']=='confirmed' for f in result['findings'])
