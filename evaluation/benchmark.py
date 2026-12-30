"""Build a public comparison from fixed synthetic cases, without reading any user projects."""
from pathlib import Path
import sys, json

here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent/'api'))
from extraction import Local, analyse
from main import extract, ExtractInput

def snapshot():
    rows=[]
    for filename in ('challenge.json','requests.json'):
        for case in json.loads((here/filename).read_text(encoding='utf-8-sig')):
            message=case['message']
            for key in ('tasks','other','excluded','injected'):
                assert all(q in message for q in case[key]), case['id']
            result=extract(ExtractInput(message=message))
            if not result.semantic:
                raise RuntimeError('Install MiniLM before generating the comparison')
            rows.append(dict(**case, rules=analyse(message,Local())['findings'],
                             semantic=[f.model_dump(exclude_none=True) | {'evidence': f.evidence.model_dump() if f.evidence else None} for f in result.findings]))
    assert len({r['id'] for r in rows})==len(rows)
    return rows

if __name__=='__main__':
    data=snapshot()
    (here.parent/'web/app/benchmark/snapshot.json').write_bytes(json.dumps(data,ensure_ascii=False).encode())
    print(len(data),'cases generated')

