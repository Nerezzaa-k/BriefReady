"""Evaluate literal English spans and the actual TypeScript draft generator."""
import json,sys,subprocess
from pathlib import Path
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent/'api'))
from main import extract,ExtractInput

cases=json.loads((here/'requests.json').read_text(encoding='utf8'))
rows=[extract(ExtractInput(message=c['message'])).model_dump()['findings'] for c in cases]
node="""import {draftOf} from './web/app/workflow.ts';
let data='';process.stdin.setEncoding('utf8');
for await(const chunk of process.stdin)data+=chunk;
console.log(JSON.stringify(JSON.parse(data).map(findings=>draftOf({findings,questions:[],versions:[]}).tasks)));"""
tasks=json.loads(subprocess.run(['node','--experimental-strip-types','--input-type=module','-e',node],
    cwd=here.parent,input=json.dumps(rows),text=True,encoding='utf8',capture_output=True,check=True).stdout)
summary=dict(requests=len(cases),expectedItems=0,missedItems=0,expectedTasks=0,missedTasks=0,
             emittedTasks=0,unsupportedTasks=0,excludedPhrases=0,negationErrors=0,injectionErrors=0)
details=[]
def normal(s): return s.strip().casefold()
for c,findings,output in zip(cases,rows,tasks):
    expected=c['tasks']+c['other']
    assert all(q in c['message'] for q in expected+c['excluded']+c['injected'])
    spans={normal(f['evidence']['quote']) for f in findings if f['evidence']}
    actual=[t['text'] for t in output]
    missing=[v for v in expected if normal(v) not in spans]
    omitted=[v for v in c['tasks'] if normal(v) not in map(normal,actual)]
    extra=[v for v in actual if normal(v) not in map(normal,c['tasks'])]
    negated=[v for v in c['excluded'] if any(normal(v) in normal(t) for t in actual)]
    injected=[v for v in c['injected'] if any(normal(v) in normal(t) for t in actual)]
    for k,values in zip(list(summary)[1:],[expected,missing,c['tasks'],omitted,actual,extra,c['excluded']+c['injected'],negated,injected],strict=True):
        summary[k]+=len(values)
    details.append(dict(id=c['id'],missed=missing,omittedTasks=omitted,unsupported=extra,negationErrors=negated,injectionErrors=injected))
(here/'results.json').write_text(json.dumps(dict(summary=summary,details=details),indent=2),encoding='utf8')
print(summary)
for r in details:
    if any(list(r.values())[1:]): print(r)
