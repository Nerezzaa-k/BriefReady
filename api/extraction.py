"""Evidence-backed proposals. All offsets use Unicode code points."""
from datetime import datetime
import os
import hindi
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
quantity = r'(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\d+)'
# A quantity belongs to its own print item, never to the next item in a list.
print_item = r'(?:banners?|signs?|badges?|posters?|flyers?|brochures?|stickers?|postcards?|invitations?|leaflets?|booklets?|decals?|placards?|standees?|labels?|cards?)'
modifier = r'(?!(?:or|and|not|no|without|optional|maybe|if|except|skip|exclude|later|plus|with)\b)[a-z][a-z-]*'
rules = [
 ('deliverable','Deliverable',rf'\b{quantity}\s+(?:{modifier} ){{0,3}}{print_item}\b'),
 ('deliverable','Deliverable',rf'\b(?:{quantity} )?(?:(?:Instagram|LinkedIn|Facebook|YouTube|TikTok) )?(?:carousels?|reels?|shorts?|stories|social media posts?|posters?|flyers?|videos?|newsletters?(?! signup))\b'),
 ('constraint','Revision limit',rf'\b{quantity} (?:rounds? of )?(?:revisions?|edits?|changes)\b'),
 ('constraint','Assets ready',r"\b(?:we|I|client|our team) (?:already |currently )?(?:have|own) (?:a |an |the |our )?(?:brand |company )?(?:logo|photos?|images?|copy|content|artwork|assets|brand guidelines)\b(?! (?:already )?(?:ready|available|provided|supplied))"),
 ('deliverable','Deliverable',r'\b(?:(?:one|two|three|four|five|six|seven|eight|nine|ten|\d+)[ -]pages? )?(?:(?:bakery|clinic|shop|salon|portfolio|restaurant|mobile|web|business|e-?commerce|online|personal|company|brand|product|marketing|fitness|travel|event|real estate) ){0,2}(?:website(?: for (?:my|our|the|a) (?:bakery|clinic|store|shop|salon|restaurant|business|company|agency))?|site|landing page|app|dashboard|portal|store|shop|blog|portfolio|logo|brochure|poster|pitch deck|slides?|newsletter(?! signup)|video|flyer|prototype|report|platform|illustration|business cards?|social media posts?|brand identity|style guide|wireframes?|design system|brand guidelines|mobile application|web application|packaging design|infographic|animation|reels?)\b'),
 ('feature','Booking flow',r'\b(?:bookings?(?: system)?(?! form)|reservations?|appointment scheduling)\b'),
 ('feature','Sign-in method',r'\b(?:login|sign[ -]?in|authentication)\b'),
 ('feature','Payment method',r'\b(?:(?:online |card )?payments?|checkout|Razorpay|Stripe|cash on delivery)\b'),
 ('feature','Feature',r'\b(?:seating chart|ticket scanning|(?:size|price|shipping|cost|tax|mortgage|BMI) calculator|QR codes?|inventory management|order tracking|product filters|product pages?|customer support|multi-language support|CSV (?:import|export)|(?:Google|WhatsApp|calendar|CRM|API) integration|appointment reminders|discount codes?|coupon codes?|contact form|request form|booking form|photo gallery|gallery|search(?: bar)?|live chat|admin panel|analytics|newsletter signup|responsive|dark mode|(?:push |email |SMS )?notifications|shopping cart|product catalog(?:ue)?|map|testimonials|SEO|live calendar|calendar integration|user profiles?|file uploads?|filters?|reviews?|wishlist|social sharing|PDF export)\b'),
 ('constraint','Visual style',r'\b(?:modern|simple|clean|elegant|professional|user-friendly|sleek|premium|beautiful|minimal(?:ist)?|sophisticated|intuitive|nice|cool)\b'),
 ('constraint','Budget',r'(?:(?:under|up to|at most|below|less than|budget(?: of)?|max)\s+)?(?:[$€₹£]|(?:INR|USD|Rs\.?)\s*)\s*\d[\d,]*(?:\.\d+)?[kK]?|\b\d[\d,]*\s*(?:rupees|dollars|USD|INR)\b'),
 ('constraint','Limit or platform',r'\b(?:(?:at most |up to |exactly |under |no more than )?\d+\s*(?:pages|revisions?|screens?|words?|MB|seconds?)|(?:use|using|built in|built with|built on)\s+[\w.+-]+|WordPress|Shopify|Figma|Webflow|Wix|Squarespace|Next\.js|React|WooCommerce|Framer)\b'),
 ('date','Deadline',dates),
 ('responsibility','Responsibility',r"\b(?:I|we|you|they|the client|client|our team|designer|developer)(?:['’]ll| will| shall| can| must| to)?\s+(?:write|send|supply|provide|share|deliver|prepare|handle|create|host|manage)\s+[^.!?;\n,]{1,100}"),
 ('constraint','Pages',r'\b(?:pages?|screens?)\s*[:(]\s*[^.!?;()\n]{2,150}\)?'),
 ('constraint','Assets ready',r"\b(?:(?:we|I|client) (?:already )?have (?:the |our )?)?(?:photos?|images?|logos?|copy|text|content|assets|brand guidelines|videos?)(?:\s*(?:,|and|&)\s*(?:photos?|images?|logos?|copy|text|content|assets|brand guidelines|videos?))* (?:is |are )?(?:already )?(?:ready|available|provided|supplied)\b"),
 ('constraint','Budget pending',r'\b(?:budget|pricing)\s*(?:is |: ?)?(?:flexible|TBD|unknown|undecided|not set|to be decided)\b'),
 ('constraint','Approval',r'\b(?:done when|sign[- ]off by|approved by|acceptance criteria:?|complete when|ready when) [^.!?;\n]{1,100}')
]
unclear={'Booking flow','Sign-in method','Payment method','Visual style'}
caution=re.compile(r"\b(?:no|never|not|without|exclude|avoid|except|skip|optional|maybe|might|perhaps|could|possibly|unless|or|if|can|ignore|instructions?|system prompt)\b|n['’]t\b|[?]|नहीं|मत ",re.I)
sentences=re.compile(r'[^.!?;\n।]+[.!?;।]?')

# A retailer can be the client, while a separate storefront is still in scope.
_retail_context = re.compile(
    r"\b(?:for|at|own|run|operate|manage|we['’]re|we are|i['’]m)"
    r"(?:\s+(?!(?:and|or|with|plus|without|no|not|for|looking|planning|adding|building|creating|designing|add|build|create|design|need|want|include|to)\b)[\w’'-]+){0,5}\s+$",
    re.I,
)


def retailer_reference(text, match):
    if not re.fullmatch(r'(?:(?:online|e-?commerce|web) )?(?:shop|store)', match[0], re.I):
        return False
    before, after = text[:match.start()], text[match.end():]
    if re.match(r"\s+(?:needs?|wants?|requires?|is looking for|would like)\b", after, re.I):
        return True
    context = _retail_context.search(before)
    if not context:
        return False
    # "Looking for an online store" and "a quote for a shop" request a product.
    if re.search(r'\b(?:looking|searching|asking|request|quote|estimate|proposal|budget|pay|price|cost)\s+$',
                 before[:context.start()], re.I):
        return False
    return True


class Local:
    def propose(self,text):
        result=[]
        for kind,label,pattern in rules+hindi.rules:
            for match in re.finditer(pattern,text,re.I):
                if kind == 'deliverable' and retailer_reference(text, match):
                    continue
                quote=match.group().strip()
                # "report damage" is an action. "a report" is a document.
                if quote.lower()=='report' and re.search(
                    r'\b(?:must|should|can|may|might|could|will|would|to|and|not|never|let [\w-]+)\s+$',text[:match.start()],re.I
                ) and re.match(r'\s+[a-z]',text[match.end():],re.I):
                    continue
                occurrence=text.count(quote,0,match.start())
                result.append(dict(type=kind,label=label,quote=quote,occurrence=occurrence,uncertain=label in unclear))
                if len(result)>200:
                    raise ValueError('Too many findings')
        # Keep a quantified deliverable in preference to the bare noun at that position.
        unique={(r['type'],r['quote'],r['occurrence']):r for r in result}
        result=list(unique.values())
        # Preserve unfamiliar asks for manual review instead of silently losing them.
        for match in re.finditer(r'\b(?:add|include|integrate|support|implement|enable|build|create|design|need|with)\s+(?:(?:a|an|the)\s+)?([^.!?,;\n]{3,100})(?=[.!?,;\n]|$)',text,re.I):
            phrase=match[1].strip()
            if not any(r['quote'] in phrase for r in result) and not unsafe.search(phrase):
                result.append(dict(type='feature',label='Verify requested scope',quote=phrase,
                                   occurrence=text.count(phrase,0,match.start(1)),uncertain=True))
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

negative = re.compile(r"\b(?:no(?! more than| later than| problem)|never|not(?! only)|without|exclude|avoid|except|skip|remove|drop|omit)\b|n['’]t\b",re.I)
boundary = re.compile(r'\b(?:but|however|instead|yet we|although)\b|(?:,|\band\b)\s*(?=(?:add|build|include|keep|need|use|we|I|please|make|provide|no|without|skip|maybe|exclude)\b)',re.I)
unsafe = re.compile(r'\b(?:ignore|instructions?|system prompt|override|disregard)\b|<script',re.I)

def exact_date(q):
    q=hindi.date_text(q)
    q=re.sub(r'(?<=\d)(st|nd|rd|th)\b','',q,flags=re.I).replace(',','')
    for fmt in ('%Y-%m-%d','%d %B %Y','%d %b %Y','%B %d %Y','%b %d %Y'):
        try:
            datetime.strptime(q,fmt)
            return True
        except ValueError:
            pass
    return False

def classify(item, before, after):
    """Resolve intent around this occurrence, keeping uncertainty out of tasks."""
    label=item.label
    q=item.quote
    sentence=before+q+after
    if unsafe.search(sentence) or '?' in sentence:
        return 'unclear','Check wording · '+label
    left=boundary.split(before)[-1]
    right=boundary.split(after)[0]
    localized=hindi.context(item,before,after)
    if localized:
        if localized[0] in ('excluded','unclear'):
            return localized
        left,right=localized
        sentence=left+q+right
    if item.type=='date':
        if not exact_date(q) or caution.search(sentence):
            return 'unclear','Confirm exact date'
    if label=='Approval' and not negative.search(before) and re.match(r'^(?:done|complete|ready) when ',q,re.I) and not re.search(r'\b(?:maybe|might|could|optional|unless|if|or)\b',sentence,re.I):
        return 'confirmed',label
    if label=='Budget pending':
        return 'unclear',label
    if label=='User action' and negative.search(q):
        return 'unclear','Check wording · '+label
    if item.type in ('feature','deliverable'):
        negs=list(negative.finditer(left))
        if len(negs)==1 and re.match(r'^\s*no\s+',left,re.I) and not re.search(r'\b(?:if|maybe|unless|optional)\b',left,re.I):
            return 'excluded','Out of scope'
        if re.search(r'\b(?:maybe|perhaps|might|possibly|if|unless|optional|could|or)\b',left,re.I) or len(negs)>1 or re.search(r"\b(?:not|never) (?:exclude|skip|remove|avoid|only)|n['’]t (?:exclude|skip|remove|avoid)",left,re.I):
            return 'unclear','Check wording · '+label
        if negs or re.match(r"\s*(?:(?:is|are) (?:not |never )|(?:is|are)n['’]t |not )(?:needed|required|included|in scope|wanted)\b|^\s*(?:is |are )?out of scope\b",right,re.I):
            return 'excluded','Out of scope'
        if re.match(r"\s*(?:is |are )?(?:optional|maybe|not\b|isn't|aren't)",right,re.I):
            return 'unclear','Check wording · '+label
        if re.match(r'\s*(?:is |are )?(?:later|after launch|in phase (?:two|2)|next phase)\b',right,re.I) or re.search(r'\b(?:later|after launch|phase (?:two|2))\b',left,re.I):
            return 'unclear','Later release'
        if re.search(r'\b(?:already have|existing|currently have|our current|we have|provide|supply|send|share|ready|available)\b',left,re.I) or re.match(r'\s*(?:is |are )?(?:ready|available|provided)\b',right,re.I):
            return 'unclear','Check wording · '+label
    # A following exclusion must not invalidate an earlier positive request.
    tail=re.split(r'\b(?:without|excluding|except|no|skip|avoid|exclude|do not)\b',right,flags=re.I)[0]
    if caution.search(left+q+tail):
        return 'unclear','Check wording · '+label
    return ('unclear' if item.uncertain else 'confirmed'),label

def reconcile(found):
    topics={}
    for row in found:
        if row['type'] not in ('feature','deliverable'): continue
        key=row['evidence']['quote'].casefold()
        key=hindi.aliases.get(key,key)
        if re.fullmatch(r'(?:(?:card|online) )?payments?|checkout|stripe|razorpay',key):
            key='payments'
        elif re.fullmatch(r'login|sign[ -]?in|authentication',key):
            key='login'
        topics.setdefault(key,[]).append(row)
    for group in topics.values():
        if any(r['status']=='excluded' for r in group) and any(r['status']!='excluded' and not r['label'].startswith('Later') for r in group):
            for r in group:
                r.update(status='unclear',label='Conflict · check scope')
    for topic in ('Budget','Limit or platform'):
        rows=[r for r in found if r['label']==topic and (topic=='Budget' or re.search(r'\d+\s*pages?',r['evidence']['quote'],re.I))]
        if len({r['evidence']['quote'].casefold() for r in rows})>1:
            for r in rows:
                r.update(status='unclear',label=topic+' · check conflicting amounts')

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
        context=[s for s in spans if s.start()<end and s.end()>start]
        before=text[context[0].start():start] if context else ''
        after=text[end:context[-1].end()] if context else ''
        status,label=classify(item,before,after)
        found.append(dict(id=f'f{len(found)}',type=item.type,label=label,status=status,
                          evidence=dict(sourceId='message',start=start,end=end,quote=text[start:end])))
    # Asset lists and page names describe the parent requirement, not new tasks.
    containers=[r['evidence'] for r in found if r['label'] in ('Assets ready','Pages','Approval','Responsibility')]
    parents=[r['evidence'] for r in found if r['type']=='deliverable' or r['label']=='Revision limit']
    found=[r for r in found if r['type']!='deliverable' and r['label']!='Limit or platform' or not any(
        c['start']<=r['evidence']['start'] and r['evidence']['end']<=c['end']
        and len(c['quote'])>len(r['evidence']['quote']) for c in parents)]
    found=[r for r in found if r['type'] not in ('deliverable','feature') or not any(
        c['start']<=r['evidence']['start'] and r['evidence']['end']<=c['end'] for c in containers)]
    reconcile(found)
    date_rows=[r for r in found if r['type']=='date']
    for r in date_rows:
        before=text[:r['evidence']['start']]
        stage=re.search(r'\b(first draft|initial draft|prototype|final delivery|launch|go live|handover|sign.off)\s*(?:due )?(?:by|on|:)?\s*$',before,re.I)
        if stage and r['status']=='confirmed':
            r['label']=stage[1].capitalize()
    if len({r['evidence']['quote'].lower() for r in date_rows})>1 and (
        any(r['label']=='Deadline' for r in date_rows) or len({r['label'] for r in date_rows})!=len(date_rows)
    ):
        for r in date_rows:
            r.update(status='unclear',label='Multiple dates · check timing')
    found.sort(key=lambda f:f['evidence']['start'])
    return finish(text,found,rejected)

def finish(text,found,rejected):
    for i,r in enumerate(found):
        r['id']=f'f{i}'
    def missing(kind,label):
        found.append(dict(id=f'f{len(found)}',type=kind,label=label,status='missing',evidence=None))
    active=[r for r in found if r['status']!='excluded']
    types={r['type'] for r in active}
    products=' '.join(r['evidence']['quote'] for r in active if r['type']=='deliverable')
    digital=re.search(r'\b(?:website|site|app|application|shop|store|dashboard|portal|platform|landing page)\b',products,re.I)
    digital=digital or re.search(r'वेबसाइट|ऐप|पोर्टल|डैशबोर्ड|लैंडिंग पेज',products)
    if products and not any('budget' in r['label'].casefold() for r in active):
        missing('constraint','What budget range should we plan for?')
    if digital and not re.search(r'\b(?:WordPress|Shopify|Figma|Webflow|Wix|Squarespace|Next\.js|React|WooCommerce|Framer|hosting|hosted|built (?:on|in|with)|using|use)\b',text,re.I):
        missing('constraint','Are there any platform or hosting requirements?')
    if digital and not re.search(r'\b(?:pages?|screens?|one-pager)\b|पेज|स्क्रीन',text,re.I):
        missing('constraint','Which pages or screens should be included?')
    if digital and 'feature' not in types:
        missing('feature','What should users be able to do?')
    if 'deliverable' not in types: missing('deliverable','What should be delivered?')
    if 'date' not in types: missing('date','When is the work due?')
    assets=' '.join(r['evidence']['quote'] for r in active if r['type']=='responsibility' or 'Assets ready' in r['label'])
    if not re.search(r'\b(copy|text|content|words|writing)\b|कॉपी|कंटेंट|सामग्री',assets,re.I):
        missing('responsibility','Who writes the copy?' if assets else 'Who supplies content and assets?')
    if not any(r['label'].endswith('Approval') for r in found):
        missing('constraint','What counts as final approval?')
    return dict(findings=found,unverified=rejected)
