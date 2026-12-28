import pytest
from test_app import sample
from test_extraction import client

def body(text):
    project=sample().model_dump(mode='json')
    return dict(request=text,brief=project['versions'][0],sources=project['sources'])

def test_booking_impact():
    data=body('Can customers see free slots and book instantly instead?')
    response=client.post('/changes',json=data)
    assert response.status_code==200
    result=response.json()
    assert result['affectedTaskIds']==['form']
    assert result['conflicts']==['Live scheduling']
    assert 'calendar' in result['questions'][0]
    assert 'quote' in result['questions'][-1]
    assert result['traces'][0]['reasons']==['Booking']

def test_shared_evidence():
    data=body('Add calendar integration')
    form=data['brief']['tasks'][1]
    data['brief']['tasks'].append(dict(form,id='callback',text='Contact the customer'))
    result=client.post('/changes',json=data).json()
    assert result['affectedTaskIds']==['form','callback']

def test_no_match():
    result=client.post('/changes',json=body('Add a newsletter')).json()
    assert not result['affectedTaskIds']
    assert 'new deliverable' in result['questions'][0]

@pytest.mark.parametrize('text',['Can we reduce the budget?','Move the launch earlier.'])
def test_whole_project(text):
    assert client.post('/changes',json=body(text)).json()['affectedTaskIds']==['site','form']

def test_bad_quote():
    data=body('Add a calendar')
    data['brief']['tasks'][1]['evidence'][0]['quote']='fake'
    assert client.post('/changes',json=data).status_code==422

def test_empty_request():
    assert client.post('/changes',json=body('   ')).status_code==422
