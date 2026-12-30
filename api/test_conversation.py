import pytest
from test_extraction import client

def review(*messages):
    payload={'message':'\n'.join(messages),'messages':messages}
    r=client.post('/extract',json=payload)
    assert r.status_code==200
    rows=r.json()['findings']
    for row in rows:
        for e in row['history']+([row['evidence']] if row['evidence'] else []):
            source=messages[int(e['sourceId'].split('-')[1])-1]
            assert source[e['start']:e['end']]==e['quote']
    return rows

def test_updates():
    rows=review('👋 Build a website with live chat. Budget ₹40,000.',
                'Actually remove live chat. Add a contact form. Budget ₹55,000.',
                'Add a contact form. Analytics after launch.')
    find=lambda quote:next(r for r in rows if r['evidence'] and r['evidence']['quote']==quote)
    assert find('live chat')['status']=='excluded'
    assert find('contact form')['evolution']=='repeated'
    assert find('Analytics')['evolution']=='deferred'
    assert [r['evidence']['quote'] for r in rows if r['status']=='confirmed']==['website','contact form']
    budget=find('Budget ₹55,000')
    assert budget['evolution']=='conflict' and budget['status']=='unclear'
    qs=client.post('/questions',json={'findings':rows}).json()
    assert any('40,000' in q['text'] and '55,000' in q['text'] for q in qs)
    assert not any('budget range' in q['text'] for q in qs)
    assert not any('live chat' in q['text'] for q in qs)

def test_explicit_date_change():
    rows=review('Launch on 2027-03-05.','New deadline 2027-03-10.')
    dates=[r for r in rows if r['type']=='date']
    assert len(dates)==1 and dates[0]['status']=='confirmed'
    assert dates[0]['history'][0]['quote']=='2027-03-05'

def test_unresolved():
    rows=review('Add a gallery.', 'No gallery.')
    assert rows[0]['status']=='unclear' and rows[0]['evolution']=='conflict'

@pytest.mark.parametrize('parts',[['first'],['first',' '],['first','other'],['x']*21])
def test_wrong_thread(parts):
    assert client.post('/extract',json={'message':'first\nsecond','messages':parts}).status_code==422
