"""Curated alternatives for discussion. No endpoint here writes to a project."""
import re
from fastapi import APIRouter, HTTPException
from models import Model, Finding, Source
from extraction import caution, sentences

router = APIRouter()


class ForkRequest(Model):
    source: Source
    finding: Finding


class Option(Model):
    title: str
    outcome: str
    requires: str
    wording: str


class Fork(Model):
    title: str
    options: tuple[Option, Option]


def pair(title, left, right):
    def option(row):
        return Option(title=row[0], outcome=row[1], requires=row[2], wording=row[3])
    return Fork(title=title, options=(option(left), option(right)))


BOOKING = pair('How should visitors book?',
    ('Request a time', 'Visitors suggest a time. Staff get back to them to confirm it.',
     'A request form, contact details and someone to handle replies.', 'a request form with staff confirmation'),
    ('Reserve a live slot', 'Visitors choose an available time and get an immediate confirmation.',
     'A live availability calendar and a way to prevent double bookings.', 'instant reservations against a live calendar'))
PAYMENT = pair('When should customers pay?',
    ('Pay online', 'Customers pay as they place their order.',
     'A payment provider, checkout page and failed payment handling.', 'online payment at checkout'),
    ('Pay on delivery', 'Customers submit an order and pay when they receive it.',
     'An order record and a way for staff to track collection.', 'payment on delivery'))
LOGIN = pair('How should people sign in?',
    ('Email link', 'Users open a sign-in link from their inbox.',
     'An email service, expiring links and a resend flow.', 'sign-in by email link'),
    ('Existing account', 'Users sign in through a provider such as Google.',
     'A provider account, consent screen and account linking rules.', 'sign-in with an existing provider account'))
STYLE = pair('Which design direction fits?',
    ('Quiet and minimal', 'Use whitespace, simple typography and a restrained palette.',
     'Brand colours, a type reference and one example page.', 'a minimal design with restrained typography'),
    ('Bold and expressive', 'Use large visuals, strong colour and prominent headlines.',
     'Approved photography or artwork and a visual reference.', 'an image-led design with bold colours'))
DATE = pair('What needs to be ready first?',
    ('Review draft', 'The first milestone is a draft for feedback.',
     'A review date, a reviewer and time for revisions.', 'a first draft for review'),
    ('Final delivery', 'The deadline is for completed, approved work.',
     'A firm delivery date and earlier deadlines for assets and sign-off.', 'a finished, approved delivery'))
OWNER = pair('Who prepares the materials?',
    ('Client supplies', 'The client sends material ready to use.',
     'A list of assets, file formats and a handoff date.', 'client-supplied materials'),
    ('Freelancer prepares', 'Creating the materials becomes part of the work.',
     'A content brief, time for production and a review round.', 'materials prepared by the freelancer'))
SCOPE = pair('Does this belong in the current quote?',
    ('Include now', 'Plan this item as part of the initial delivery.',
     'A description of the expected result and acceptance criteria.', 'inclusion in the initial quote'),
    ('Leave it out', 'Keep it outside this delivery unless agreed separately.',
     'Confirmation of the exclusion and any impact on the remaining work.', 'exclusion from the current quote'))


@router.post('/forks', response_model=Fork)
def compare(payload: ForkRequest):
    f, s = payload.finding, payload.source
    e = f.evidence
    if f.status != 'unclear' or not e or e.sourceId != s.id or e.end > len(s.text) or s.text[e.start:e.end] != e.quote:
        raise HTTPException(422, 'Select an unclear finding with an exact source quote.')
    context = ' '.join(m.group() for m in sentences.finditer(s.text)
                       if m.start()<e.end and m.end()>e.start)
    if caution.search(context) and re.search(r"\b(no|never|not|without|skip|avoid|exclude)\b|n['’]t\b|नहीं|मत ", context, re.I):
        return SCOPE
    if f.type == 'date':
        return DATE
    if f.type == 'responsibility':
        return OWNER
    for pattern,choice in [(r'\b(bookings?|reservations?|scheduling)\b',BOOKING),
                           (r'\b(payments?|checkout)\b',PAYMENT),
                           (r'\b(log[ -]?in|sign[ -]?in|authentication)\b',LOGIN),
                           (r'\b(modern|clean|sleek|minimalist|premium|beautiful|elegant)\b',STYLE)]:
        if re.search(pattern,e.quote,re.I):
            return choice
    return STYLE if f.label.lower()=='visual style' else SCOPE
