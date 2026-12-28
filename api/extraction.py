"""Local-only proposals. All offsets use Unicode code points."""
import os
import re
from typing import Literal, Protocol
from pydantic import BaseModel, ConfigDict, Field, TypeAdapter, ValidationError

Kind = Literal['deliverable','feature','date','constraint','responsibility']

class Proposal(BaseModel):
    model_config = ConfigDict(extra='forbid')
    type: Kind
    label: str = Field(min_length=1,max_length=120)
    quote: str = Field(min_length=1)
    occurrence: int = Field(default=0,ge=0,le=12000)
    uncertain: bool = False

class Adapter(Protocol):
    def propose(self, text: str) -> object: ...

month = r'(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)'
day = r'\d{1,2}(?:st|nd|rd|th)?'
dates = rf'\b(?:\d{{4}}-\d\d-\d\d|{day}[-/]\d{{1,2}}(?:[-/]\d{{2,4}})?|{day} {month}(?:,? \d{{4}})?|{month} {day}(?:,? \d{{4}})?|(?:next |this )?(?:week|month|monday|tuesday|wednesday|thursday|friday|saturday|sunday)|today|tomorrow|asap|soon|quickly|urgent(?:ly)?|within \d+ (?:days|weeks))\b'
rules = [
 ('deliverable','Deliverable',r'\b(?:(?:one|two|three|four|five|six|seven|eight|nine|ten|\d+)[ -]pages? )?(?:(?:salon|portfolio|restaurant|mobile|web|business|e-?commerce|online|personal|company|brand|product|marketing|fitness|travel|event|real estate) ){0,2}(?:website|site|landing page|app|dashboard|portal|store|shop|blog|portfolio|logo|brochure|poster|pitch deck|slides?|newsletter(?! signup)|video|flyer|prototype|report|platform|illustration|business cards?|social media posts?|brand identity)\b'),
 ('feature','Booking flow',r'\b(?:bookings?(?: system)?|reservations?|appointment scheduling)\b'),
 ('feature','Sign-in method',r'\b(?:login|sign[ -]?in|authentication)\b'),
 ('feature','Payment method',r'\b(?:payments?|checkout)\b'),
 ('feature','Feature',r'\b(?:contact form|request form|booking form|photo gallery|gallery|search(?: bar)?|live chat|admin panel|analytics|newsletter signup|responsive|dark mode|(?:push |email |SMS )?notifications|shopping cart|product catalog(?:ue)?|map|testimonials|SEO|live calendar|calendar integration|user profiles?|file uploads?|filters?|reviews?|wishlist|social sharing|PDF export)\b'),
 ('constraint','Visual style',r'\b(?:modern|simple|clean|elegant|professional|user-friendly|sleek|premium|beautiful|minimal(?:ist)?|sophisticated|intuitive|nice|cool)\b'),
 ('constraint','Budget',r'(?:(?:under|up to|at most|below|less than|budget(?: of)?|max)\s+)?(?:[$€₹£]|(?:INR|USD|Rs\.?)\s*)\s*\d[\d,]*(?:\.\d+)?[kK]?|\b\d[\d,]*\s*(?:rupees|dollars|USD|INR)\b'),
 ('constraint','Limit or platform',r'\b(?:(?:at most |up to |exactly |under |no more than )?\d+\s*(?:pages|revisions?|screens?|words?|MB|seconds?)|(?:use|using|built in|built with|built on)\s+[\w.+-]+|WordPress|Shopify|Figma|Webflow)\b'),
 ('date','Deadline',dates),
 ('responsibility','Responsibility',r"\b(?:I|we|you|they|the client|client|our team|designer|developer)(?:['’]ll| will| shall| can| must| to)?\s+(?:write|send|supply|provide|share|deliver|prepare|handle|create|host|manage)\s+[^.!?;\n,]{1,100}"),
 ('constraint','Approval',r'\b(?:done when|sign[- ]off by|approved by|acceptance criteria:?|complete when|ready when) [^.!?;\n]{1,100}')
]
unclear={'Booking flow','Sign-in method','Payment method','Visual style'}
caution=re.compile(r"\b(?:no|never|not|without|exclude|avoid|except|skip|optional|maybe|might|perhaps|could|possibly|unless|or|if|can|ignore|instructions?|system prompt)\b|n['’]t\b|[?]|नहीं|मत ",re.I)
sentences=re.compile(r'[^.!?;\n।]+[.!?;।]?')

class Local:
    def propose(self,text):
        result=[]
        for kind,label,pattern in rules:
            for match in re.finditer(pattern,text,re.I):
                quote=match.group().strip()
                occurrence=text.count(quote,0,match.start())
                result.append(dict(type=kind,label=label,quote=quote,occurrence=occurrence,uncertain=label in unclear))
                if len(result)>200:
                    raise ValueError('Too many findings')
        return result

class Fake:
    def __init__(self, response):
        self.response=response
    def propose(self,text):
        return self.response

def adapter():
    if os.getenv('BRIEFREADY_ADAPTER','local')=='fake':
        return Fake([dict(type='deliverable',label='Website',quote='website')])
    return Local()

def analyse(text, engine):
    schema=TypeAdapter(list[Proposal])
    for attempt in range(2):
        try:
            proposals=schema.validate_python(engine.propose(text),strict=True)
            if len(proposals)>200: raise ValueError('Too many suggestions')
            break
        except ValidationError:
            if attempt: raise ValueError('Invalid response') from None
    spans=list(sentences.finditer(text))
    found=[]
    rejected=[]
    for item in proposals:
        q=item.quote
        start=-1
        for _ in range(item.occurrence+1):
            start=text.find(q,0 if start<0 else start+len(q))
            if start<0: break
        if start<0:
            rejected.append(item.label)
            continue
        end=start+len(q)
        context=' '.join(s.group() for s in spans if s.start()<end and s.end()>start)
        label=item.label
        doubtful=item.uncertain
        if item.type=='date' and not re.search(r'\d{4}',q):
            label='Confirm exact date'
            doubtful=True
        if caution.search(context):
            label='Check wording · '+label
            doubtful=True
        found.append(dict(id=f'f{len(found)}',type=item.type,label=label,status='unclear' if doubtful else 'confirmed',
                          evidence=dict(sourceId='message',start=start,end=end,quote=text[start:end])))
    date_rows=[r for r in found if r['type']=='date']
    if len({r['evidence']['quote'].lower() for r in date_rows})>1:
        for r in date_rows:
            r.update(status='unclear',label='Multiple dates · check timing')
    found.sort(key=lambda f:f['evidence']['start'])
    def missing(kind,label):
        found.append(dict(id=f'f{len(found)}',type=kind,label=label,status='missing',evidence=None))
    types={r['type'] for r in found}
    if 'deliverable' not in types: missing('deliverable','What should be delivered?')
    if 'date' not in types: missing('date','When is the work due?')
    if not any(r['type']=='responsibility' and re.search(r'\b(copy|text|content|words|writing)\b',r['evidence']['quote'],re.I) for r in found):
        missing('responsibility','Who writes the copy?' if 'responsibility' in types else 'Who supplies content and assets?')
    if not any(r['label'].endswith('Approval') for r in found):
        missing('constraint','What counts as final approval?')
    return dict(findings=found,unverified=rejected)
