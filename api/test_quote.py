from test_extraction import client
from test_app import sample
from models import Project

def test_proposal():
    quote=dict(name='Juniper Studio',scope='Add a calendar & reminders <email>',fee='INR 13,200.00',total='INR 39,600.00',
               timing='2 additional working days',version=1,createdAt='2027-01-02T00:00:00Z',terms='One calendar')
    data=sample().model_dump(mode='json')
    data['changes'][0]['quote']=quote
    assert Project.model_validate(data).changes[0].quote.fee==quote['fee']
    pdf=client.post('/quote',json=quote)
    assert pdf.status_code==200 and pdf.content.startswith(b'%PDF')
    assert client.post('/quote',json={**quote,'rate':120}).status_code==422
    assert client.post('/quote',json={**quote,'scope':''}).status_code==422

