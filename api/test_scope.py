import pytest
from test_extraction import client, extract

BAKERY = ('Hi! Looking for a simple website for our bakery with 4 pages (Home, Menu, About, Contact) '
          'and a contact form. No payments needed right now. We have photos ready, and want it launched ASAP.')

def quotes(rows, status):
    return [r['evidence']['quote'] for r in rows if r['status']==status]

def test_bakery():
    rows=extract(BAKERY)
    assert quotes(rows,'confirmed')==['website for our bakery','4 pages','pages (Home, Menu, About, Contact)','contact form','We have photos ready']
    assert quotes(rows,'excluded')==['payments']
    assert quotes(rows,'unclear')==['simple','ASAP']
    qs=client.post('/questions',json={'findings':rows}).json()
    questions=' '.join(q['text'] for q in qs)
    assert 'budget' in questions and 'hosting' in questions and 'copy' in questions
    assert 'payment' not in questions and 'photos' not in questions

@pytest.mark.parametrize('text,yes,no',[
    ('Build an app without login.',['app'],['login']),
    ('Skip live chat and analytics but add a map.',['map'],['live chat','analytics']),
    ('Build a portal, no checkout, include a wishlist.',['portal','wishlist'],['checkout']),
    ('Search is not required. Add reviews.',['reviews'],['Search']),
    ('I need a dashboard and a CSV export, without notifications.',['dashboard','CSV export'],['notifications']),
])
def test_independent_clauses(text,yes,no):
    rows=extract(text)
    assert quotes(rows,'confirmed')==yes
    assert quotes(rows,'excluded')==no

@pytest.mark.parametrize('text',[
    'Maybe skip live chat.', 'Add analytics after launch.', 'Build a dashboard?',
    'Do not remove the gallery.', 'Wishlist is optional.', 'Include a crop rotation planner.',
    'Launch on 2027-02-30.', 'No payments. Include checkout.', 'Budget $500. Budget $800.',
    'Add a gallery. Remove the gallery.', 'Launch on 03/04/2027.',
])
def test_review_instead_of_commitment(text):
    rows=extract(text)
    assert quotes(rows,'unclear')
    assert not quotes(rows,'confirmed')

def test_owned_assets_and_budget():
    rows=extract('Build a Shopify website. We have logo and photos ready. Budget ₹25,000.')
    assert 'logo' not in quotes(rows,'confirmed')
    assert 'We have logo and photos ready' in quotes(rows,'confirmed')
    assert not any('budget' in r['label'] or 'hosting' in r['label'] for r in rows if r['status']=='missing')
