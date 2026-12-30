'use client'
import {useEffect,useRef,useState} from 'react'
import {ArrowRight,Check,Clipboard,History,Link2,Plus,X} from 'lucide-react'
import {z} from 'zod'
import ChangeQuote,{SavedQuote} from './ChangeQuote'
import {schema,Project,type Quote} from './project'
import {draftOf,post,Props} from './workflow'

const result=z.object({
 affectedTaskIds:z.array(z.string()),
 traces:z.array(z.object({taskId:z.string(),reasons:z.array(z.string())})),
 conflicts:z.array(z.string()),questions:z.array(z.string())
})
type Analysis=z.infer<typeof result>
type Change=Project['changes'][number]

export default function Changes({p,update,next,initial}:Props&{initial?:string}){
 const demo=p.id==='sample'
 const version=p.versions.at(-1)
 const lookup=(c:Change)=>p.sources.find(s=>s.id===c.sourceId)?.text??''
 const first=p.changes.find(c=>c.status==='pending'&&c.id===initial)??p.changes.find(c=>c.status==='pending')
 const [current,select]=useState<Change|undefined>(first)
 const [text,type]=useState(first?lookup(first):'')
 const [review,show]=useState<Analysis|null>(null)
 const [ids,choose]=useState<string[]>([])
 const [busy,wait]=useState(false)
 const [notice,notify]=useState('')
 const [error,warn]=useState('')
 const [copied,copy]=useState(false)
 const run=useRef(0)
 useEffect(()=>{
  if(first&&version)analyse(first)
  return ()=>{run.current++}
 },[])
 if(!version)return <section><h2>Approve a brief first</h2><p>Changes are compared with an approved version. Review the draft and save the scope you agreed on.</p><button className="primary mt-4" onClick={next}>Open brief <ArrowRight/></button></section>
 const base=version
 const tasks=base.tasks
 async function analyse(c?:Change){
  const request=c?lookup(c):text.trim()
  const token=++run.current
  show(null);wait(true);warn('');notify('');copy(false)
  select(c);type(request)
  try{
   const sourceIds=new Set(base.tasks.flatMap(t=>t.evidence.map(e=>e.sourceId)))
   const data=result.parse(await post('changes',{request,brief:base,sources:p.sources.filter(s=>sourceIds.has(s.id))}))
   if(token!==run.current)return
   show(data)
   choose(c?.version===base.number?c.affectedTaskIds:data.affectedTaskIds)
   if(c?.version&&c.version!==base.number)notify('The approved brief changed. Check the new matches before deciding.')
  }catch{if(token===run.current)warn('Could not verify this comparison. Your request is still here. Please retry.')}
  finally{if(token===run.current)wait(false)}
 }
 function reset(){
  run.current++;select(undefined);type('');show(null);choose([]);warn('');notify('');copy(false);wait(false)
 }
 function decide(status:Change['status'],quote?:Quote){
  if(!review)return
  const source={id:current?.sourceId??crypto.randomUUID(),kind:'message' as const,text}
  const record:Change={quote:quote??(current?.quote?.version===base.number?current.quote:undefined),id:current?.id??crypto.randomUUID(),sourceId:source.id,version:base.number,status,
   decidedAt:new Date().toISOString(),prior:current?[...current.prior??[],{
     quote:current.quote,decidedAt:current.decidedAt,version:current.version,status:current.status,affectedTaskIds:current.affectedTaskIds,
     questions:current.questions,conflicts:current.conflicts}]:[],
   questions:review.questions,conflicts:review.conflicts,affectedTaskIds:ids}
  const project:Project={...p,sources:current?p.sources:[...p.sources,source],
   changes:[record,...p.changes.filter(c=>c.id!==record.id)]}
  if(status==='accepted'){
   const draft=draftOf(p)
   const note=['Request: '+text,...review.conflicts.map(s=>'Check exclusion: '+s),...review.questions].join('\n')
   project.draft={...draft,reviewNotes:[...draft.reviewNotes??[],note],
     tasks:draft.tasks.map(t=>ids.includes(t.id)?{...t,status:'needs_review'}:t)}
  }
  if(demo){
   project.id=crypto.randomUUID()
   project.name='Luna Salon · Change review'
  }
  update(schema.parse(project))
  if(!demo){
   reset()
   notify(status==='accepted'?'Accepted for draft review. The approved brief is unchanged.':
    status==='pending'?'Saved as pending. Reopen it from the request history.':'Rejected. The brief is unchanged.')
  }
 }
 return <div className="changes work">
 <section>
 <div className="toolbar"><h2><History/>Change request</h2><button className="secondary" onClick={reset}><Plus/>New request</button></div>
 <p>Baseline · {p.name} · Approved version {base.number}</p>
 {current?<blockquote>{text}</blockquote>:<textarea maxLength={6000} disabled={busy} aria-label="Change request" value={text} onChange={e=>{type(e.target.value);show(null);warn('');notify('');copy(false)}} placeholder="Paste the client’s later request…"/>}
 {!review&&<button className="primary mt-3" disabled={busy||!text.trim()} onClick={()=>analyse(current)}>{busy?'Checking impact…':'Check impact'}<ArrowRight/></button>}
 {error&&<p role="alert">{error}</p>}
 {notice&&<p role="status">{notice}</p>}
 {p.draft?.reviewNotes?.length?<button className="primary mt-4" onClick={next}>Review draft <ArrowRight/></button>:null}
 </section>
 {review&&<section>
 <div className="toolbar"><h2>Impact on version {base.number}</h2><span className="pending">Awaiting decision</span></div>
 <div className="split">
 <div><label>Current agreement</label>
 {tasks.filter(t=>ids.includes(t.id)).map(t=><p key={t.id}>{t.text}</p>)}
 {!ids.length&&<p>No existing task selected. Check whether this adds new work.</p>}
 {review.conflicts.map((c,i)=><p className="conflict" key={i}>Out of scope · {c}</p>)}
 </div>
 <div><label>Proposed change</label><p>{text}</p></div>
 </div>
 <div className="review">
 <div><h3><Link2/>Affected tasks · {ids.length}</h3>
 <p>Check the suggested matches. Adjust the list before deciding.</p>
 {tasks.map(t=>{
  const trace=review.traces.find(r=>r.taskId===t.id)
  return <label className="match" key={t.id}>
   <input type="checkbox" checked={ids.includes(t.id)} onChange={e=>choose(e.target.checked?[...ids,t.id]:ids.filter(i=>i!==t.id))}/>
   <span>{t.text}<small>{trace?trace.reasons.join(' · '):'No automatic match'}</small>
   {ids.includes(t.id)&&<small>Source · {t.evidence.map(e=>'“'+e.quote+'”').join(' / ')}</small>}</span>
  </label>
 })}
 {!tasks.length&&<p>This brief has no deliverables yet.</p>}
 </div>
 <div><h3>Questions for the client</h3>
 <ol>{review.questions.map(q=><li key={q}>{q}</li>)}</ol>
 <button className="secondary" onClick={async()=>{try{await navigator.clipboard.writeText(review.questions.join('\n'));copy(true)}catch{warn('Select and copy the questions above.')}}}><Clipboard/>{copied?'Copied':'Copy questions'}</button>
 </div>
 </div>
 <p className="boundary">{demo?'Deciding creates an editable copy. ':''}Accepting flags tasks for review in the draft. It never rewrites the approved version or adds a deliverable.</p>
 <div className="forkActions">
 <ChangeQuote p={p} request={text} id={current?.id} conflicts={review.conflicts} save={q=>decide('pending',q)}/>
 <button className="primary" onClick={()=>decide('accepted')}><Check/>Accept change</button>
 <button className="secondary" onClick={()=>decide('pending')}>Keep pending</button>
 <button onClick={()=>decide('rejected')}><X/>Reject</button>
 </div>
 </section>}
 {p.changes.length>0&&<section><h2>Request history</h2>
 {p.changes.map(c=>{
 const saved=p.versions.find(v=>v.number===c.version)??base
 return <div className="row" key={c.id}>
 <div className="toolbar"><label>{c.status}</label><small>Version {saved.number}</small></div>
 <p>{lookup(c)}</p>
 {c.quote&&<SavedQuote quote={c.quote}/>}
 {c.prior?.some(d=>d.quote&&d.quote.createdAt!==c.quote?.createdAt)&&<details><summary>Earlier proposals</summary>{c.prior.filter((d,i,all)=>d.quote&&d.quote.createdAt!==c.quote?.createdAt&&all.findIndex(o=>o.quote?.createdAt===d.quote.createdAt)===i).map(d=><SavedQuote key={d.quote.createdAt} quote={d.quote}/>)}</details>}
 {c.affectedTaskIds.length>0&&<p>Linked work · {saved.tasks.filter(t=>c.affectedTaskIds.includes(t.id)).map(t=>t.text).join(', ')}</p>}
 {c.status==='pending'&&<button className="secondary mt-3" disabled={busy} onClick={()=>{analyse(c);window.scrollTo(0,0)}}>Reopen request</button>}
 </div>
 })}
 </section>}
 </div>
}
