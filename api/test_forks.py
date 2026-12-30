import pytest
from test_extraction import client,extract
from test_workflow import payload

def request(text,quote):
    f=next(r for r in extract(text) if r['evidence'] and r['evidence']['quote']==quote)
    return dict(source=dict(id='message',text=text,kind='message'),finding=f)

@pytest.mark.parametrize('text,quote,option',[
 ('👋 नमस्ते booking please.','booking','Request a time'),
 ('Add payments.','payments','Pay online'),
 ('Include login.','login','Email link'),
 ('Make it modern.','modern','Quiet and minimal'),
 ('Send ASAP.','ASAP','Review draft'),
 ('Maybe skip booking.','booking','Include now'),
 ('Maybe a logo.','logo','Include now'),
 ('We can send the photos.','We can send the photos','Client supplies')
])
def test_pairs(text,quote,option):
    r=client.post('/forks',json=request(text,quote))
    assert r.status_code==200
    data=r.json()
    assert data['options'][0]['title']==option
    assert len(data['options'])==2
    assert all(o['outcome'] and o['requires'] for o in data['options'])

def test_exclusion_is_not_a_fork():
    assert client.post('/forks',json=request('No booking needed.','booking')).status_code==422

def test_wrong_source():
    data=request('We want booking.','booking')
    data['source']['text']='No requirements'
    assert client.post('/forks',json=data).status_code==422

def test_not_ambiguous():
    assert client.post('/forks',json=request('Build a website.','website')).status_code==422

@pytest.mark.parametrize('reply',['Option A','B','Something else','Both'])
def test_bare_choice_is_not_a_task(reply):
    assert client.post('/reply',json=payload(reply)).json()['action']=='clarify'
