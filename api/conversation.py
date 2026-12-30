"""Review ordered client messages without letting evidence cross source boundaries."""
import re
import hindi
from extraction import analyse, finish, unsafe
from semantic import Semantic

CORRECTION = re.compile(r'(?:अब |सुधार |बदलाव )|\b(?:actually|ab|correction|instead|revised|updated?|change[ds]?|replace|move[ds]?|new deadline|new budget|make that|drop|remove)\b',re.I)
POSTPONE = re.compile(r'\b(?:after launch|phase (?:two|2)|later release|next phase|postpone|defer)\b',re.I)

def topic(row):
    value=row['evidence']['quote'].casefold()
    value=hindi.aliases.get(value,value)
    if row['type']=='date':
        return row['label'].lower() if row['label'] in ('First draft','Initial draft','Prototype','Final delivery','Handover') else 'deadline'
    if 'Budget' in row['label']:
        return 'budget'
    if re.fullmatch(r'\d+\s*(?:pages?|screens?)',value):
        return 'pages' if 'page' in value else 'screens'
    if re.fullmatch(r'login|sign[ -]?in|authentication',value):
        return 'login'
    if re.fullmatch(r'(?:online )?payments?',value):
        return 'payments'
    return (row['type'],value)

def thread_review(messages):
    rows=[]
    index={}
    total=0
    semantic=True
    for number,text in enumerate(messages,1):
        engine=Semantic()
        findings=analyse(text,engine)['findings']
        semantic &= engine.used
        for row in findings:
            e=row['evidence']
            if not e:
                continue
            total+=1
            if total>200:
                raise ValueError('Too many findings')
            e['sourceId']=f'message-{number}'
            key=topic(row)
            prior=index.get(key)
            before=re.split(r'[.!?;\n।]',text[:e['start']])[-1]
            after=re.split(r'[.!?;\n]',text[e['end']:])[0]
            deferred=row['label']=='Later release' or (
                row['type']=='feature' and row['status']!='excluded' and
                (POSTPONE.search(before.split(',')[-1]) or POSTPONE.match(after.strip())))
            if deferred:
                row.update(status='unclear',label='Later release',evolution='deferred')
            elif number>1:
                row['evolution']='added'
            if prior is None or prior['evidence']['sourceId']==e['sourceId']:
                rows.append(row)
                index[key]=row
                continue
            old=prior['evidence']
            row['history']=[*prior.get('history',[]),old]
            same=(old['quote'].casefold()==e['quote'].casefold() and
                  prior['status']==row['status'] and prior['label']==row['label'])
            if not deferred:
                if same and prior.get('evolution')!='conflict':
                    row['evolution']='repeated'
                elif CORRECTION.search(before) and row['status']!='unclear' and not unsafe.search(before):
                    row['evolution']='updated'
                else:
                    row.update(status='unclear',evolution='conflict',
                               label='Conflict · '+(key if isinstance(key,str) else 'scope'))
            prior.update(row)
    return dict(finish('\n'.join(messages),rows,[]),semantic=semantic)
