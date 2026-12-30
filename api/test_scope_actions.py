"""Regression tests independent of the dashboard's 32 labelled examples."""
import pytest
from setup_semantic import ROOT
from test_extraction import extract, client

pytestmark=pytest.mark.skipif(not (ROOT/'tokenizer.json').exists(), reason='Install MiniLM for action tests')

def tasks(rows):
    return [r['evidence']['quote'] for r in rows
            if r['status']=='confirmed' and r['type'] in ('feature','deliverable')]

@pytest.mark.parametrize('message,expected',[
    ('Let librarians reserve meeting rooms.', ['reserve meeting rooms']),
    ('Allow students to borrow laptops.', ['borrow laptops']),
    ('Enable nurses to request equipment.', ['request equipment']),
    ('Drivers must report damage and attach pictures.', ['report damage','attach pictures']),
    ('Create a report. Guests must report faults and upload pictures.',
     ['report','report faults','upload pictures']),
    ('Design three conference badges and four directional posters.',
     ['three conference badges','four directional posters']),
    ('Print 8 welcome cards, 4 event flyers and 3 booth signs.',
     ['8 welcome cards','4 event flyers','3 booth signs']),
    ('Design two street signs. No three promotional banners.', ['two street signs']),
    ('👋 Build a portal. Residents need to report outages and submit evidence.',
     ['portal','report outages','submit evidence']),
    ('Let staff reserve rooms and equipment.', ['reserve rooms and equipment']),
    ('Design six festival banners or two wayfinding signs.', []),
    ('Let staff reserve rooms if approved.', []),
    ('Guests may report problems later.', []),
    ('We already have six exhibition banners.', []),
    ('Do not let members reserve equipment.', []),
    ('Members should not report faults or attach photos.', []),
    ('Could staff reserve meeting rooms?', []),
    ('Members need to reserve equipment subject to approval.', []),
])
def test_related_briefs(message,expected):
    rows=extract(message)
    assert tasks(rows)==expected
    if message.startswith('Guests may'):
        assert any(r['status']=='unclear' and r['evidence']['quote']=='report problems later' for r in rows)

def test_thread_offsets():
    messages=['Create a report.','Residents need to report damage and attach pictures.']
    result=client.post('/extract', json={'messages':messages,'message':'\n'.join(messages)}).json()
    assert result['semantic']
    assert tasks(result['findings'])==['report','report damage','attach pictures']
    for row in result['findings']:
        if e:=row['evidence']:
            source=messages[int(e['sourceId'].split('-')[1])-1]
            assert source[e['start']:e['end']]==e['quote']

