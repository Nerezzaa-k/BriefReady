'use client'
import {language} from './language'
import ImportBrief from './ImportBrief'
import {useRef,useState,useEffect} from 'react'
import {ArrowRight,Check,CheckCircle2,CircleDashed,Copy,GitFork,HelpCircle,MessageSquareText,NotebookText,Pencil,Plus,X} from 'lucide-react'
import Privacy,{Permission} from './Privacy'
import {Project,schema} from './project'
import ReadinessPanel from './ReadinessPanel'
import {auditProject} from './readiness'

type Finding=Project['findings'][number]
type Props={p:Project,update:(p:Project)=>void,sample:()=>void,compare:(id:string)=>void,next:()=>void}
const groups=['confirmed','excluded','unclear','missing'] as const
const kinds=['deliverable','feature','date','constraint','responsibility'] as const

export default function Review({p,update,sample,compare,next}:Props){
 const demo=p.id==='sample'
 const source=p.sources[0]
 const [selected,select]=useState(demo?'2':p.findings.find(f=>f.evolution==='conflict')?.id??p.findings.find(f=>f.status==='unclear')?.id??p.findings[0]?.id??'')
 const [open,filter]=useState(false)
 const [area,setArea]=useState(-1)
 const audit=auditProject(p)
 const visible=audit.areas[area]?.entries??audit.rows
 const filtered=visible.filter(r=>!open||r.status==='unclear'||r.status==='missing')
 function chooseArea(index:number){
  setArea(index);filter(false);setView('')
  const a=audit.areas[index]
  select((a?.pending??a?.entries[0]??(index===-1?audit.rows[0]:undefined))?.f.id??'')
 }
 const [editing,edit]=useState(!p.findings.length)
 const messages=p.sources.filter(s=>s.kind==='message'&&!p.changes.some(c=>c.sourceId===s.id))
 const [entries,setEntries]=useState(()=>messages.map(s=>s.text))
 const draft=entries.join('\n')
 const lang=language(draft)
 const thread=entries.length>1
 const [view,setView]=useState('')
 const sourcesFor=(items:string[])=>items.map((text,i)=>({kind:'message' as const,id:items.length>1?'message-'+(i+1):'message',text}))
 function change(items:string[]){
   setEntries(items);warn('')
   if(!p.findings.length)update({...p,sources:sourcesFor(items)})
 }
 const [busy,setBusy]=useState(false)
 const [error,warn]=useState('')
 const [copied,copy]=useState(false)
 const [proposal,setProposal]=useState<Finding|null>(null)
 const modal=useRef<HTMLDialogElement>(null)
 const finder=useRef<HTMLDialogElement>(null)
 const [needle,search]=useState('')
 const [matchNo,pickMatch]=useState(0)
 const message=useRef<HTMLDivElement>(null)
 const controller=useRef<AbortController|null>(null)
 useEffect(()=>()=>controller.current?.abort(),[])
 const current=p.findings.find(f=>f.id===selected)
 const choice=audit.rows.find(r=>r.f.id===selected)
 const trail=[...(current?.history??[]),...(current?.evidence?[current.evidence]:[])]
 const evidence=view?trail.find(e=>e.sourceId===view):current?.evidence
 const src=p.sources.find(s=>s.id===(view||evidence?.sourceId))??source
 const num=(id:string)=>messages.findIndex(s=>s.id===id)+1
 const chars=Array.from(src.text)
 const matches:number[]=[]
 if(needle.trim()){
   let index=src.text.indexOf(needle)
   while(index>=0){
    matches.push(index)
    index=src.text.indexOf(needle,index+1)
   }
 }
 function found(){
   const offset=matches[matchNo]
   if(offset===undefined)return
   const start=Array.from(src.text.slice(0,offset)).length
   finder.current?.close()
   startFinding(start,start+Array.from(needle).length,needle)
 }
 function focusFinding(f:Finding){
   select(f.id);setView('')
   requestAnimationFrame(()=>{
    const el=message.current?.querySelector('mark')??message.current
    el?.scrollIntoView({block:'nearest'})
   })
 }
 async function review(permission?:Permission){
  if(!draft.trim()||busy)return
  const request=new AbortController()
  controller.current=request
  const timeout=setTimeout(()=>request.abort(),30000)
  warn('');setBusy(true)
  try{
   const response=await fetch('/api/extract',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:draft,...(thread?{messages:entries}:permission)}),signal:request.signal})
   if(!response.ok)throw new Error()
   const data=await response.json()
   const project=schema.parse({...p,sources:sourcesFor(entries),reviewedAt:new Date().toISOString(),analysis:data.semantic?'semantic':'rules',findings:data.findings,changes:[],versions:[],questions:[],draft:null,estimate:p.estimate?{...p.estimate,hours:{},extras:{}}:undefined})
   if(request.signal.aborted)return
   update(project);filter(false);edit(false);setView('');setArea(-1)
   select(project.findings.find(f=>f.evolution==='conflict')?.id??project.findings.find(f=>f.history?.length)?.id??project.findings.find(f=>f.status==='unclear')?.id??project.findings[0]?.id??'')
   if(data.notice)warn(data.notice)
   else if(data.unverified.length)warn('Unclear · No matching quote for '+data.unverified.join(', ')+'. Select the correct wording manually.')
  }catch{warn('Review unavailable. Your text is still here. Check the server or shorten the request and retry.')}
  finally{clearTimeout(timeout);setBusy(false)}
 }
 function start(f:Finding){
   setProposal(f)
   modal.current?.showModal();requestAnimationFrame(()=>modal.current?.querySelector('input')?.focus())
 }
 function manual(){
  const s=window.getSelection()
  if(!s?.rangeCount||!message.current||!message.current.contains(s.anchorNode)||!message.current.contains(s.focusNode)||!s.toString().trim()){
   search('');pickMatch(0);finder.current?.showModal();return
  }
  const range=s.getRangeAt(0)
  const prefix=range.cloneRange()
  prefix.selectNodeContents(message.current)
  prefix.setEnd(range.startContainer,range.startOffset)
  const start=Array.from(prefix.toString()).length
  const quote=range.toString()
  const end=start+Array.from(quote).length
  if(chars.slice(start,end).join('')!==quote){warn('Select a continuous phrase inside the message.');return}
  warn('')
  startFinding(start,end,quote)
 }
 function startFinding(start:number,end:number,quote:string){
  const f:Finding={id:crypto.randomUUID(),label:'',status:'unclear',type:'feature',evidence:{sourceId:src.id,start,end,quote}}
  setProposal(f);modal.current?.showModal();requestAnimationFrame(()=>modal.current?.querySelector('input')?.focus())
 }
 function commit(f:Finding){
   if(!f.label.trim())return
   f={...f,label:f.label.trim()}
   const findings=p.findings.some(t=>t.id===f.id)?p.findings.map(t=>t.id===f.id?f:t):[...p.findings,f]
   const updated=schema.parse({...p,findings})
   update(updated);modal.current?.close();select(f.id);setView('');filter(false);setArea(-1)
 }
 const editable=!demo&&!p.versions.length&&!p.changes.length&&!p.questions.length&&!p.draft
 return <div className="review">
 {!editing&&<ReadinessPanel audit={audit} active={area} choose={chooseArea}/>}
 <section className="original"><h2><MessageSquareText/>{thread?'Client conversation':'Client message'}
 {!editing&&<button aria-label="Copy message" title="Copy message" onClick={async()=>{try{await navigator.clipboard.writeText(src.text);copy(true);setTimeout(()=>copy(false),1500)}catch{warn('Select and copy the message manually.')}}}>{copied?<Check/>:<Copy/>}</button>}</h2>
 {editing?<>
 {thread&&<p>Paste one client message per box, oldest first.</p>}
 {entries.map((value,i)=><div key={i} className={thread?'threadInput':''}>
 {thread&&<div className="toolbar"><strong>Message {i+1}</strong><button disabled={busy} aria-label={'Remove message '+(i+1)} onClick={()=>change(entries.filter((_,j)=>i!==j))}><X/></button></div>}
 <textarea value={value} maxLength={12000} disabled={busy} placeholder={i?'Paste the next client message…':'Paste a client message or email…'} aria-label={thread?'Message '+(i+1):'Client message'} onChange={e=>change(entries.map((s,j)=>j===i?e.target.value:s))}/>
 <ImportBrief disabled={busy} value={value} limit={12000-draft.length+value.length} onUse={text=>change(entries.map((s,j)=>j===i?text:s))}/></div>)}
 <button className="secondary mt-3" disabled={busy||entries.length>=20} onClick={()=>change([...entries,''])}><Plus/>Add message</button>
 <p className="flex justify-between"><span>Reviewed on the BriefReady server · Use sample data</span>{draft.length} / 12000</p>
 {draft.length>12000&&<p role="alert">Shorten the conversation to 12,000 characters.</p>}
 {p.findings.length>0&&<p>Reviewing again replaces your findings, edits and estimated hours. <button className="secondary" disabled={busy} onClick={()=>{setEntries(messages.map(s=>s.text));edit(false);warn('')}}>Cancel</button></p>}
 {!thread&&<Privacy message={draft} busy={busy} send={review}/>}
 <button className="primary mt-4" disabled={entries.some(s=>!s.trim())||draft.length>12000||busy} onClick={()=>review()}>{busy?'Reviewing…':thread?'Review conversation':'Review request'}<ArrowRight/></button></>:
 <>{thread&&<nav aria-label="Client messages" className="threadList">{messages.map((s,i)=><button key={s.id} aria-pressed={src.id===s.id} onClick={()=>setView(s.id)}><b>{String(i+1).padStart(2,'0')}</b><span>{s.text}</span>{trail.some(e=>e.sourceId===s.id)&&<small>{s.id===current?.evidence?.sourceId?'Latest':'Earlier'}</small>}</button>)}</nav>}
 <div className="quote"><div ref={message} className="sourceText" tabIndex={0}>{evidence?<>{chars.slice(0,evidence.start).join('')}<mark>{evidence.quote}</mark>{chars.slice(evidence.end).join('')}</>:src.text}</div><small>{thread?'Message '+num(src.id)+' of '+messages.length+' · ':''}{p.name}</small></div>
 {thread&&trail.length>1&&<div className="trail"><strong>{current?.evolution==='conflict'?'Needs clarification':'Requirement history'}</strong>{trail.map(e=><button key={e.sourceId} aria-pressed={src.id===e.sourceId} onClick={()=>setView(e.sourceId)}>M{num(e.sourceId)} · {e.quote}</button>)}</div>}
 {editable&&<div className="editTools"><button className="secondary" onClick={()=>{edit(true);warn('')}}><Pencil/>{thread?'Edit conversation':'Edit message'}</button><button className="secondary" onMouseDown={e=>e.preventDefault()} onClick={manual}><Plus/>Add selection</button></div>}
 {current&&choice&&(!current.evidence||evidence)&&<div className="hint" aria-live="polite"><GitFork/><div><strong>{demo&&current.id==='2'?'What does “booking” mean?':current.label}</strong><p>{choice.answer?'Approved reply · '+choice.answer:!evidence?'Not stated in the message. Ask the client before including it.':current.status==='excluded'?'Kept out of the checklist and recorded under Out of scope.':current.status==='confirmed'?'Exact wording found. Verify the meaning in context.':'Check the highlighted wording with the client.'}</p>
 <p>{demo&&current.id==='2'?'A request form and a live calendar involve different work.':audit.areas[choice.areas[0]].why}</p></div></div>}
 {p.findings.some(f=>f.status==='unclear'&&(demo||!p.questions.some(q=>q.findingId===f.id&&q.answer)))&&<button className="primary" onClick={()=>compare(selected)}>Compare options <GitFork/></button>}
 {!demo&&<button className="secondary mt-3" onClick={next}>Client questions <ArrowRight/></button>}
 {!demo&&!editable&&<p>Review locked to preserve your questions and brief.</p>}
</>}
 {error&&<p role="alert">{error}</p>}
 </section>
 <section className="results"><div className="toolbar"><h2>Findings <small>{editing?0:filtered.length}</small></h2>
 {!editing&&<div className="filter"><button aria-pressed={!open} onClick={()=>filter(false)}>All</button><button aria-pressed={open} onClick={()=>filter(true)}>Open only</button></div>}</div>
 {!editing?<>
 {lang!=='English'&&<div className="languageNote"><strong>{lang} · Beta</strong> Check the original wording, especially exclusions and dates. New questions use {lang}.</div>}
 {p.analysis&&<details className="analysisReceipt"><summary>{p.analysis==='semantic'?'Semantic review':'Rules only · model unavailable'} <span>· {p.findings.filter(f=>f.evidence).length} source matches</span></summary>
 <p>{p.analysis==='semantic'?'MiniLM checks English wording. Rules also check common Hindi and Hinglish phrases. ':'The local model could not analyse this request. '}Each source match links to the exact words in the message. Check the interpretation before sharing. Missing details are questions.</p></details>}
 {groups.map((g,i)=>{
 const Icon=[CheckCircle2,X,HelpCircle,CircleDashed][i],items=filtered.filter(r=>r.status===g)
 if(!items.length)return null
 return <div key={g} className={'group '+g}><strong><Icon/>{g}<em>{items.length}</em></strong>{items.map(({f,ref,answer,areas})=><div className="finding" key={f.id}>
 <button className="locate" aria-pressed={selected===f.id} onClick={()=>focusFinding(f)}><span><span className="auditRef">{ref} · {areas.map(i=>audit.areas[i].name).join(' / ')}</span>{thread&&f.evidence&&<b className="messageTag">M{num(f.evidence.sourceId)}</b>}{answer||f.evidence?.quote||f.label}</span><small>{answer?'Approved reply':f.evidence?f.label:f.type}{thread&&f.evolution&&<em className="evolution">{f.evolution}</em>}</small></button>
 {editable&&<button className="editFinding" title="Edit finding" aria-label={'Edit '+(f.evidence?.quote||f.label)} onClick={()=>start(f)}><Pencil/></button>}</div>)}</div>
 })}
 {!visible.length?<p>No source matched this dimension. Ask the client before committing to it.</p>:!filtered.length&&<p>No open findings.</p>}
 {editable&&<p>Select a finding to see its source. Use Add selection to highlight or type an exact phrase.</p>}</>:<div className="empty"><NotebookText/><h3>Ready for your request</h3><p>Review the message to see confirmed details, unclear wording and missing decisions.</p><button className="secondary" onClick={sample}>Try sample project</button></div>}</section>
 <dialog ref={finder} aria-label="Find source phrase"><form onSubmit={e=>{e.preventDefault();found()}}>
 <h2>Find source phrase<button type="button" aria-label="Close" onClick={()=>finder.current?.close()}><X/></button></h2>
 <p>Type an exact phrase from the client message to create a finding.</p>
 <label>Source phrase<input required value={needle} onChange={e=>{search(e.target.value);pickMatch(0)}}/></label>
 <p role="status">{matches.length} exact matches</p>
 {matches.length>1&&<label>Occurrence<select value={matchNo} onChange={e=>pickMatch(Number(e.target.value))}>{matches.slice(0,250).map((offset,i)=><option key={offset} value={i}>{i+1}. {src.text.slice(Math.max(0,offset-12),offset+needle.length+12)}</option>)}</select></label>}
 <button className="primary" disabled={!matches.length}>Use phrase</button>
 </form></dialog>
 <dialog aria-label="Review finding" ref={modal} onClose={()=>setProposal(null)}>{proposal&&<form onSubmit={e=>{e.preventDefault();commit(proposal)}}><h2>Review finding<button type="button" aria-label="Close" onClick={()=>modal.current?.close()}><X/></button></h2>
 <p>{proposal.evidence?'“'+proposal.evidence.quote+'”':'Missing details require an exact source before confirmation.'}</p>
 <label>Label<input required maxLength={120} value={proposal.label} onChange={e=>setProposal({...proposal,label:e.target.value})}/></label>
 <label>Type<select value={proposal.type} onChange={e=>setProposal({...proposal,type:e.target.value as Finding['type']})}>{kinds.map(k=><option key={k}>{k}</option>)}</select></label>
 <label>Status<select value={proposal.status} disabled={!proposal.evidence} onChange={e=>setProposal({...proposal,status:e.target.value as Finding['status']})}>{groups.map(g=><option key={g}>{g}</option>)}</select></label>
 <div className="editTools">{p.findings.some(f=>f.id===proposal.id)&&<button type="button" disabled={p.findings.length===1} onClick={()=>{update({...p,findings:p.findings.filter(f=>f.id!==proposal.id)});modal.current?.close()}}>Remove</button>}<button disabled={!proposal.label.trim()} className="primary">Save finding</button></div>
 </form>}</dialog>
 </div>
}
