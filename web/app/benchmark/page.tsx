'use client'
import {useState} from 'react'
import {ArrowLeft,CheckCircle2,AlertCircle,Play,Download,Search} from 'lucide-react'
import snapshot from './snapshot.json'
import {score,type Case,type Findings} from './score'
import './report.css'

const cases=snapshot as unknown as Case[]
type Result=ReturnType<typeof score>
function inspect(c:Case){
 return {...c,base:score(c,c.rules),model:score(c,c.semantic)}
}
function Card({label,result}:{label:string,result:Result}){
 return <div className="method"><b>{label}</b><div>{result.tasks.map((t,i)=><span key={i}>{t}</span>)}{!result.tasks.length&&'No tasks created'}</div>
 {result.ok?<small>All checks passed</small>:<div className="miss">
 {result.missing.length>0&&<p>Missed tasks · {result.missing.join(', ')}</p>}
 {result.extra.length>0&&<p>Unexpected tasks · {result.extra.join(', ')}</p>}
 {result.missed.length>0&&<p>Missing quotes · {result.missed.join(', ')}</p>}
 {result.leaked.length>0&&<p>Included by mistake · {result.leaked.join(', ')}</p>}
 {!!result.invalid&&<p>{result.invalid} invalid source matches</p>}</div>}</div>
}
export default function Benchmark(){
 const [data,setData]=useState(()=>cases.map(inspect))
 const [filter,setFilter]=useState('All')
 const [query,search]=useState('')
 const [id,select]=useState(21)
 const [progress,setProgress]=useState<number|null>(null)
 const [status,setStatus]=useState('Saved run')
 const busy=progress!==null
 async function run(){
  if(busy)return
  setProgress(0)
  const next=[]
  try{
   for(const c of cases){
    const res=await fetch('/api/extract',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:c.message}),signal:AbortSignal.timeout(30000)})
    if(!res.ok)throw Error('Review service unavailable')
    const out=await res.json()
    if(!out.semantic)throw Error('Semantic model unavailable')
    next.push(inspect({...c,semantic:out.findings as Findings}))
    setProgress(next.length)
   }
   setData(next)
   setStatus('Live run · '+new Date().toLocaleTimeString())
  }catch(e){setStatus((e instanceof Error?e.message:'Review failed')+' · Previous results kept')}
  finally{setProgress(null)}
 }
 const rows=data.filter(c=>(filter==='All'||(filter==='Challenge'?c.id>20:filter==='Original'?c.id<=20:filter==='Improved'?c.model.ok&&!c.base.ok:!c.model.ok))&&c.message.toLowerCase().includes(query.toLowerCase()))
 const current=rows.find(c=>c.id===id)??rows[0]
 const sum=(key:'total'|'correct'|'expected'|'matched'|'blocked'|'guards',model:'model'|'base'='model')=>rows.reduce((n,c)=>n+c[model][key],0)
 const cards=[['Expected tasks found',sum('correct'),sum('total'),sum('correct','base')],['Exact quotes found',sum('matched'),sum('expected'),sum('matched','base')],['Blocked phrases kept out',sum('blocked'),sum('guards'),sum('blocked','base')],['Cases passing',rows.filter(c=>c.model.ok).length,rows.length,rows.filter(c=>c.base.ok).length]] as const
 return <div className="bench"><div className="sheet">
 <div className="bar"><a href="/"><ArrowLeft/> BriefReady</a><a href={'data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify(rows,null,2))} download="briefready-evaluation.json"><Download/> Download results</a></div>
 <div className="intro"><div><b>ENGINE EVALUATION　 /　 {data.length} SYNTHETIC BRIEFS</b><h1>How well did we read the brief?</h1><p>Compare rules alone with rules plus MiniLM. Inspect every task against the original request.</p></div>
 <div><button disabled={busy} onClick={run}><Play/>{busy?'Running '+progress+' / '+data.length:'Run all '+data.length+' cases'}</button><small role="status">{busy?'Testing fixed examples only':status}</small></div></div>
 <div className="controls"><div>{['All','Original','Challenge','Improved','Needs review'].map(f=><button key={f} aria-pressed={f===filter} onClick={()=>setFilter(f)}>{f}</button>)}</div>
 <label><Search/><input aria-label="Search briefs" placeholder="Search briefs" value={query} onChange={e=>search(e.target.value)}/></label></div>
 <div className="metrics">{cards.map(([label,n,d,base])=><div key={label}>{label}<strong>{d?n:'—'}<i> / {d}</i></strong><div><div style={{width:(d?n/d*100:0)+'%'}}/></div><small>Rules alone　{base} / {d}</small></div>)}</div>
 {current?<div className="inspect"><div className="cases"><b>Briefs · {rows.length}</b>{rows.map(c=><button key={c.id} aria-pressed={current.id===c.id} onClick={()=>select(c.id)}><small>{String(c.id).padStart(2,'0')}</small><span>{c.message}</span>{c.model.ok?<CheckCircle2 aria-label="Passed"/>:<AlertCircle aria-label="Needs review"/>}</button>)}</div>
 <div className="detail"><b>CASE {current.id}　 /　 {current.id>20?'CHALLENGE':'ORIGINAL'}</b><blockquote>{current.message}</blockquote>
 <p><b>Expected tasks</b>　{current.tasks.join(' · ')||'None'}</p>
 <div className="compare"><Card label="Rules alone" result={current.base}/><Card label="Rules + MiniLM" result={current.model}/></div>
 <details><summary>Inspect source matches</summary>{current.semantic.map(f=>f.evidence&&<p key={f.id}>{f.evidence.quote} · {f.status} · [{f.evidence.start}, {f.evidence.end})</p>)}</details></div></div>:<p className="emptyResult">{filter==='Needs review'&&!query?'All cases passed in this run. No flagged briefs.':'No matching briefs. Change the filter or search.'}</p>}
 <details className="notes"><summary>How the checks work</summary><p>Totals and downloads follow your filters. Improved shows cases that passed only with MiniLM. Needs review shows failures with MiniLM. A pass requires every labelled quote, an exact task list ignoring order and case, valid source positions and no blocked phrase in a task. Repeated tasks count separately. Blocked phrases include exclusions and embedded instructions.</p>
 <p>The initial comparison uses saved outputs. Run all refreshes the semantic side through the review API using only these synthetic messages. The rules baseline stays fixed. These development examples measure regression, not performance on unseen client work. Quote checks verify wording, not interpretation.</p></details>
 </div></div>
}

