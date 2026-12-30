'use client'
import {useState} from 'react'
import {ArrowUpRight,CheckCircle2,ChevronDown,Clock3,FileCheck2,GitPullRequest,MessageSquareText,MessagesSquare,Search} from 'lucide-react'
import type {Project} from './project'
import type {Brief} from './workflow'
import Compare from './Compare'
import {PdfButton} from './Sharing'

const kinds=['Requests','Replies','Versions','Changes'] as const
const icons=[MessageSquareText,MessagesSquare,FileCheck2,GitPullRequest]
type Entry={kind:number,title:string,body:string,date?:string|null,lines:string[],state?:string,version?:number,pending?:string}
function dateLabel(value?:string|null){
 return value?new Date(value).toLocaleString('en-GB',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}):'Date not recorded'
}
function collect(p:Project){
 const events:Entry[]=[]
 const messages=p.sources.filter(s=>s.kind==='message'&&!p.changes.some(c=>c.sourceId===s.id))
 messages.forEach((source,i)=>{
  const lines=p.findings.flatMap(f=>{
   const past=(f.history??[]).filter(e=>e.sourceId===source.id).map(e=>'Earlier wording · '+e.quote)
   if(f.evidence?.sourceId===source.id)past.push(f.status+' · '+f.evidence.quote)
   return past
  })
  events.push({kind:0,title:i?'Follow-up message '+(i+1):'Original client request',body:source.text,date:p.reviewedAt,lines})
 })
 for(const q of p.questions.filter(q=>q.answer)){
  const quote=p.findings.find(f=>f.id===q.findingId)?.evidence?.quote
  events.push({kind:1,title:'Reply approved',body:q.answer,date:q.approvedAt,lines:[q.text,...(quote?['Original wording · '+quote]:[])]})
 }
 const changes=[...p.changes].reverse()
 function changesFor(version:number){
  for(const c of changes){
   const source=p.sources.find(s=>s.id===c.sourceId)
   for(const d of [...c.prior??[],c]){
    const snapshot=p.versions.find(v=>v.number===d.version)
    const baseline=snapshot??p.versions.find(v=>d.affectedTaskIds.every(id=>v.tasks.some(t=>t.id===id)))??p.versions[0]
    if((baseline?.number??0)!==version)continue
    const names=baseline?.tasks.filter(t=>d.affectedTaskIds.includes(t.id)).map(t=>'Linked work · '+t.text)??[]
    const title={pending:d===c?'Change requested':'Previously pending',accepted:'Accepted for draft review',rejected:'Change rejected'}[d.status]
    events.push({kind:3,title,body:source?.text??'',date:d.decidedAt,state:d===c?d.status:undefined,
     pending:d===c&&d.status==='pending'?c.id:undefined,
     lines:[...(snapshot?['Compared with version '+snapshot.number]:[]),...names,...(d.conflicts??[]).map(t=>'Exclusion · '+t),...d.questions??[]]})
   }
  }
 }
 for(const v of p.versions){
  events.push({kind:2,title:'Version '+v.number+' approved',date:v.createdAt,version:v.number,
    body:[v.tasks.length+' deliverables',v.outOfScope.length+' out of scope',v.unresolved.length+' open'].join('  ·  '),
    lines:v.tasks.flatMap(t=>[t.text,...t.evidence.map(e=>'Source · “'+e.quote+'”')])})
  changesFor(v.number)
 }
 if(!p.versions.length)changesFor(0)
 // Undated legacy entries retain their relative workflow positions.
 const dated=events.filter(e=>e.date).sort((a,b)=>Date.parse(a.date!)-Date.parse(b.date!))
 let cursor=0
 return events.map(e=>e.date?dated[cursor++]:e)
}

function items(b:Brief){
 return [...b.tasks.map(t=>'Deliverable · '+t.text),...b.outOfScope.map(t=>'Excluded · '+t),
  ...b.responsibilities?.map(t=>'Responsibility · '+t)??[],...b.details?.map(t=>'Detail · '+t)??[],
  ...b.unresolved.map(t=>'Open · '+t),...b.replies?.map(t=>'Reply · '+t)??[]]
}
function difference(a:string[],b:string[]){
 const other=b.slice()
 return a.filter(x=>{const i=other.indexOf(x);if(i===-1)return true;other.splice(i,1);return false})
}
export default function Timeline({p,go}:{p:Project,go:(tab:number,id?:string)=>void}){
 const [kind,filter]=useState(-1),[query,search]=useState(''),[reverse,sort]=useState(true)
 const [which,select]=useState(p.versions.length-1)
 const events=collect(p)
 const visible=events.filter(e=>(kind<0||kind===e.kind)&&[e.title,e.body,e.state,...e.lines].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
 if(reverse)visible.reverse()
 const v=p.versions[which],prev=p.versions[which-1]
 const added=prev?difference(items(v),items(prev)):[]
 const removed=prev?difference(items(prev),items(v)):[]
 const pending=p.changes.filter(c=>c.status==='pending').length
 function show(n:number){
  select(p.versions.findIndex(row=>row.number===n))
  document.getElementById('versionPanel')?.scrollIntoView({block:'nearest'})
 }
 return <div className="historyView">
 <div className="estimateHead"><div><label>{p.name} / 07</label><h1 id="screenTitle">Scope agreement timeline</h1></div>
 <div className="eventCount"><Clock3/>{pending?pending+' pending '+(pending===1?'change':'changes'):'No pending changes'}</div></div>
 <div className="historyGrid">
 <section className="eventList">
 <div className="toolbar"><h2>Decision history <small>{visible.length}</small></h2><button onClick={()=>sort(!reverse)}>{reverse?'Newest first ↓':'Oldest first ↑'}</button></div>
 <div className="eventSearch"><Search/><input type="search" aria-label="Search history" value={query} onChange={e=>search(e.target.value)} placeholder="Search messages, replies and decisions"/></div>
 <div className="eventTabs">{['All',...kinds].map((k,i)=><button key={k} aria-pressed={kind===i-1} onClick={()=>filter(i-1)}>{k}</button>)}</div>
 {!visible.length&&<p>No matching events. Try another search or filter.</p>}
 {visible.map((e,i)=>{
  const Icon=icons[e.kind]
  return <div className={'event event'+e.kind} key={[kind,query,reverse,i].join('-')}>
  <span className="eventIcon"><Icon/></span>
  <div className="eventBody"><div className="eventMeta"><small>{e.kind===0?'Reviewed':kinds[e.kind]}</small><time>{dateLabel(e.date)}</time></div>
  <h3>{e.title}{e.state&&<span className={'decision '+e.state}>{e.state}</span>}</h3>
  <p>{e.body}</p>
  <div className="eventLinks">
  {e.pending&&<button onClick={()=>go(4,e.pending)}>Review change <ArrowUpRight/></button>}
  {e.version&&<button onClick={()=>show(e.version!)}>View version <ArrowUpRight/></button>}
  </div>
  {!!e.lines.length&&<details><summary><ChevronDown/>{['Review findings','Question and source','Task evidence','Impact details'][e.kind]}</summary>
  {e.lines.map((s,j)=><p key={j}>{s}</p>)}</details>}
  </div></div>
 })}
 <p className="historyNote">Times reflect workspace activity. Undated records follow workflow order. Approval records a workspace decision, not a client signature.</p>
 </section>
 <section id="versionPanel">
 <div className="toolbar"><h2>Approved scope</h2>
 {v&&<select aria-label="Timeline version" value={which} onChange={e=>select(Number(e.target.value))}>{p.versions.map((row,i)=><option key={i} value={i}>Version {row.number}</option>)}</select>}</div>
 {v?<><p>{dateLabel(v.createdAt)}</p>
 <Compare p={p} selected={which}/>
 {prev&&<div className="revisionDelta"><strong>Since version {prev.number}</strong>
 {!added.length&&!removed.length&&<p>No scope items changed.</p>}
 {added.map((s,i)=><p className="addedLine" key={i}>+ {s}</p>)}
 {removed.map((s,i)=><p className="removedLine" key={i}>− {s}</p>)}</div>}
 <h3>Deliverables</h3>{!v.tasks.length&&<p>None recorded</p>}
 {v.tasks.map(t=><p className="agreed" key={t.id}><CheckCircle2/>{t.text}</p>)}
 {([['Confirmed details',v.details],['Client responsibilities',v.responsibilities],['Out of scope',v.outOfScope],['To be confirmed',v.unresolved],['Approved replies',v.replies]] as const).map(([label,rows])=>rows?.length?<div key={label}><h3>{label}</h3>{rows.map((text,i)=><p key={i}>{text}</p>)}</div>:null)}
 <PdfButton name={p.name} b={v} approved/>
 </>:<p>Approve the first version in Brief to preserve a snapshot here.</p>}
 {p.draft&&<p>Unapproved draft edits are separate from this history.</p>}
 <button className="primary mt-4" onClick={()=>go(3)}>Open brief <ArrowUpRight/></button>
 </section></div></div>
}
