import pytest
from test_extraction import client,extract
from test_scope import quotes
from test_app import sample

hindi='मेरे क्लिनिक के लिए ५ पेज की वेबसाइट चाहिए। संपर्क फॉर्म जोड़ना है, लेकिन लाइव चैट नहीं चाहिए। फोटो और कॉपी हम देंगे। बजट ४५,००० रुपये है। १२ मार्च २०२७ तक लॉन्च करना है।'
mixed='Mujhe bakery ke liye 5 pages ki website chahiye. Contact form aur booking chahiye, lekin online payment nahi chahiye. Photos aur copy hum denge. Budget ₹35,000 hai. Agle hafte launch karna hai.'

@pytest.mark.parametrize('text,language,expected,excluded',[
 (hindi,'Hindi',['५ पेज','वेबसाइट','संपर्क फॉर्म','फोटो और कॉपी हम देंगे','बजट ४५,००० रुपये','१२ मार्च २०२७'],['लाइव चैट']),
 (mixed,'Hinglish',['5 pages','website','Contact form','Photos aur copy hum denge','Budget ₹35,000'],['online payment'])
])
def test_brief(text,language,expected,excluded):
    rows=extract(text)
    assert quotes(rows,'confirmed')==expected
    assert quotes(rows,'excluded')==excluded
    qs=client.post('/questions',json=dict(findings=rows,language=language)).json()
    assert len(qs)==(2 if language=='Hindi' else 4)
    assert any('होस्टिंग' in q['text'] or 'hosting use' in q['text'] for q in qs)
    if language=='Hinglish':
        assert 'booking' in quotes(rows,'unclear')
        assert any('exact date' in q['text'] for q in qs)

@pytest.mark.parametrize('text,yes,no',[
 ('वेबसाइट चाहिए और पेमेंट नहीं चाहिए।',['वेबसाइट'],['पेमेंट']),
 ('Logo aur website nahi chahiye.',[],['Logo','website']),
 ('Website chahiye, payment mat lagana.',['Website'],['payment']),
 ('👋 ऐप चाहिए लेकिन लॉगिन नहीं चाहिए।',['ऐप'],['लॉगिन']),
 ('Mujhe website chahiye. Logo hum denge.',['website','Logo hum denge'],[]),
 ('मुझे वेबसाइट चाहिए। लाइव चैट शायद बाद में।',['वेबसाइट'],[]),
 ('Budget 50k hai. Website chahiye.',['Budget 50k','Website'],[]),
 ('Website chahiye. वेबसाइट नहीं चाहिए।',[],[]),
 ('३१ फरवरी २०२७ तक।',[],[]),
 ('लाइव चैट हटाना मत।',[],[]),
 ('Contact form nahi chahiye?',[],[]),
 ('Agar budget ho toh gallery chahiye.',[],[]),
])
def test_intent(text,yes,no):
    rows=extract(text)
    assert quotes(rows,'confirmed')==yes
    assert quotes(rows,'excluded')==no

def test_followup():
    messages=['Build a website with live chat.', 'अब लाइव चैट नहीं चाहिए।']
    result=client.post('/extract',json={'message':'\n'.join(messages),'messages':messages}).json()
    row=next(f for f in result['findings'] if f.get('history'))
    assert row['status']=='excluded' and row['history'][0]['quote']=='live chat'
    assert row['evidence']['sourceId']=='message-2'

def test_export():
    b=sample().versions[0].model_dump(mode='json')
    b['details']=[hindi]
    pdf=client.post('/pdf',json=dict(name='क्लिनिक',brief=b,approved=False))
    assert pdf.content.startswith(b'%PDF')

