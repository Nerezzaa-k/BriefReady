import re
import hindi
from typing import Literal
from fastapi import APIRouter, HTTPException
from pydantic import Field
from models import Model, Finding, Question, BriefVersion

router = APIRouter()

class QuestionInput(Model):
    findings: list[Finding]
    language: Literal['English','Hindi','Hinglish']='English'

def prompt(f):
    quote = f.evidence.quote if f.evidence else ''
    word = quote.lower()
    if f.status == 'missing':
        return f.label if f.label.endswith('?') else f'Could you clarify {f.label}?'
    if f.label.startswith('Conflict'):
        if f.history and f.type in ('constraint','date'):
            return f'We have both “{f.history[-1].quote}” and “{quote}”. Which applies to this release?'
        return f'We have conflicting instructions about “{quote}”. Should this be included in this release?'
    if f.label.startswith('Later'):
        return f'When should we revisit “{quote}” after this release?'
    if f.label.startswith('Budget'):
        return 'What budget range should we use for this release?'
    if 'check wording' in f.label.lower():
        return f'Should “{quote}” be included or left out?'
    if f.type == 'date':
        return f'You mentioned “{quote}”. What exact date should the work be ready?'
    if f.type == 'responsibility':
        return f'Who will handle this, and by when — “{quote}”?'
    if re.search(r'book|reservat|schedul',word):
        return 'Should visitors request a time, reserve a live slot or do something else?'
    if re.search(r'payment|checkout',word):
        return 'How should checkout work and which payment methods are required?'
    if re.search(r'login|sign.in|authentication',word):
        return 'How should users sign in, and which roles need access?'
    if 'style' in f.label.lower():
        return f'Which reference best shows what “{quote}” means to you?'
    return f'What would you expect “{quote or f.label}” to include?'

@router.post('/questions',response_model=list[Question])
def questions(payload: QuestionInput):
    ranked = []
    for f in payload.findings:
        if f.status in ('confirmed','excluded'):
            continue
        impact = 'medium'
        if f.type in ('deliverable','feature','date') or 'budget' in f.label.lower():
            impact = 'high'
        elif 'style' in f.label.lower():
            impact = 'low'
        ranked.append(Question(id='q-'+f.id,findingId=f.id,priceImpact=impact,
                               text=prompt(f) if payload.language=='English' else hindi.question(f,payload.language),answer=''))
    return sorted(ranked,key=lambda q:(['high','medium','low'].index(q.priceImpact),
                                      not bool(re.search('reserve|checkout|sign in',q.text))))

class ReplyInput(Model):
    reply: str = Field(min_length=1,max_length=6000)
    questionId: str
    questions: list[Question]
    finding: Finding
    brief: BriefVersion

class Proposal(Model):
    action: Literal['task','detail','responsibility','exclude','clarify']
    text: str
    exclusion: str = ''
    responsibility: str = ''

@router.post('/reply',response_model=Proposal)
def propose(payload: ReplyInput):
    q=next((q for q in payload.questions if q.id==payload.questionId),None)
    f=payload.finding
    text=payload.reply.strip()
    if not text or not q or q.answer or q.findingId!=f.id:
        raise HTTPException(422,'Choose an open question and paste its reply.')
    if hindi.negative.search(text) or hindi.maybe.search(text) or re.fullmatch(r'haan?|ji|हाँ|हां|जी|theek hai|ठीक है|kal|कल|जल्दी|jaldi',text,re.I):
        return Proposal(action='clarify',text=text)
    topic=f.evidence.quote if f.evidence else f.label
    if (re.fullmatch(r'(?:option\s*)?(?:a|b|c|1|2|3|first|second|third|something else|either|both)[.! ]*',text,re.I)
            or text.casefold()==q.text.strip().casefold()):
        return Proposal(action='clarify', text=text)
    if re.search(r"\b(maybe|perhaps|possibly|asap|soon|later|next week|unsure|not sure|tbd|probably|ignore|instead|or)\b|\?",text,re.I):
        return Proposal(action='clarify',text=text)
    if re.search(r"\b(no|not|never|skip|without|exclude|avoid)\b|n['’]t\b",text,re.I):
        if re.fullmatch(r'no[.! ]*',text,re.I) and f.type=='feature' and 'included or left out' not in q.text and ' or ' not in q.text:
            return Proposal(action='exclude',text=topic)
        return Proposal(action='clarify',text=text)
    if re.search('book|reservat|schedul',topic,re.I) and re.fullmatch(
        r'(?:just |only )?(?:a )?request form[.! ]*(?:we(?: will|[’\']ll)? call them back[.! ]*)?',text,re.I):
        return Proposal(action='task',text='Add a booking request form',
                        exclusion='Live scheduling' if re.match('just |only ',text,re.I) else '',
                        responsibility='Return booking calls' if 'call them back' in text.lower() else '')
    if re.fullmatch(r'(yes|ok|okay|sure|fine|sounds good)[.! ]*',text,re.I):
        return Proposal(action='clarify',text=text)
    action={'feature':'task','deliverable':'task','responsibility':'responsibility'}.get(f.type,'detail')
    if any(t.text.casefold()==text.casefold() for t in payload.brief.tasks):
        action='detail'
    return Proposal(action=action,text=text)
