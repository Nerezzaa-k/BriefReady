"""Trace a proposed change through the evidence of an approved brief."""
import re
from collections import defaultdict

import networkx as nx
from fastapi import APIRouter, HTTPException
from pydantic import Field

from models import Model, BriefVersion, Source

router = APIRouter()

TOPICS = {
    'Booking': r'book(?:ing|ings|ed)?|slots?|calendar|appointments?|reservations?|scheduling|availability',
    'Payments': r'payments?|pay|checkout|stripe|paypal|razorpay|upi|billing|refunds?',
    'Sign-in': r'log[ -]?in|sign[ -]?in|authentication|passwords?|otp|sso',
    'Contact': r'contact(?: form)?|enquir(?:y|ies)|inquir(?:y|ies)',
    'Page count': r'pages?|landing page|website|site',
    'Reporting': r'analytics|tracking|dashboards?|reports?',
    'Notifications': r'notifications?|reminders?|alerts?',
    'Search': r'search|filters?|filtering',
    'Design': r'redesign|styles?|branding|theme|colou?rs?|fonts?|layout',
    'Timing': r'deadlines?|launch date|earlier|asap|expedite|due date|postpone|move the launch',
    'Budget': r'budget|price|cost|discount|cheaper',
}
ASK = {
    'Booking': 'Which calendar sets availability, and who can update it?',
    'Payments': 'Which payment provider and payment methods should we support?',
    'Sign-in': 'How should existing users access their accounts?',
    'Contact': 'Where should submissions go and which fields are required?',
    'Page count': 'Which pages are being added, removed or replaced?',
    'Timing': 'Which deliverables must be ready by the revised date?',
    'Design': 'Which screens and design references does this affect?',
    'Budget': 'Which deliverables should remain within the revised budget?',
}
IGNORE = set('please could would should want need instead include build create make change add remove replace with into from this that they what their when have will also more just like some only send them customers users visitors client simple modern form live page site website team support required request project work'.split())

def topics(text):
    return [name for name,pattern in TOPICS.items() if re.search(r'\b(?:'+pattern+r')\b',text,re.I)]

def words(text):
    return set(re.findall(r'[^\W_]{4,}',text.casefold())) - IGNORE

class ChangeInput(Model):
    request: str = Field(min_length=1,max_length=6000)
    brief: BriefVersion
    sources: list[Source]

class Trace(Model):
    taskId: str
    reasons: list[str]

class Analysis(Model):
    affectedTaskIds: list[str]
    traces: list[Trace]
    conflicts: list[str]
    questions: list[str]

@router.post('/changes',response_model=Analysis)
def analyse_change(data: ChangeInput):
    brief=data.brief
    text=data.request.strip()
    sources={s.id:s.text for s in data.sources}
    if not text or len(sources)!=len(data.sources) or len({t.id for t in brief.tasks})!=len(brief.tasks):
        raise HTTPException(422,'Check the request and project identifiers.')
    graph=nx.DiGraph()
    phrases={}
    for task in brief.tasks:
        for e in task.evidence:
            original=sources.get(e.sourceId,'')
            if e.end>len(original) or original[e.start:e.end]!=e.quote:
                raise HTTPException(422,'An approved source could not be verified.')
            phrase=('phrase',e.sourceId,e.start,e.end)
            # Tasks citing the same exact decision must be reviewed together.
            decision=('decision',e.sourceId,e.start,e.end)
            graph.add_edge(phrase,decision)
            graph.add_edge(decision,('task',task.id))
            phrases.setdefault(phrase,[]).extend([e.quote,task.text])
    requested=topics(text)
    terms=words(text)
    reasons=defaultdict(set)
    for phrase,parts in phrases.items():
        context=' '.join(parts)
        labels=set(requested).intersection(topics(context))
        labels.update(set(requested)&{'Timing','Budget'})
        shared=terms&words(context)
        if not labels and shared:
            labels.add('Matching wording: '+', '.join(sorted(shared)[:3]))
        if labels:
            for kind,task_id,*_ in nx.descendants(graph,phrase):
                if kind=='task':
                    reasons[task_id].update(labels)
    conflicts=[line for line in brief.outOfScope if
               set(requested).intersection(topics(line)) or terms.intersection(words(line))]
    ids=[task.id for task in brief.tasks if task.id in reasons]
    questions=[ASK[t] for t in requested if t in ASK][:2]
    if conflicts:
        questions.append('Should this replace the existing exclusion?')
    if not ids:
        questions.append('Is this a new deliverable or a revision to an existing task?')
    elif not questions:
        questions.append('What should change in the affected work, and what stays the same?')
    questions.append('Does the original quote still apply, or should we revise the price and timeline?')
    return Analysis(affectedTaskIds=ids,conflicts=conflicts,questions=questions,
                    traces=[Trace(taskId=i,reasons=sorted(reasons[i])) for i in ids])
