'use client'
import {useRef,useState,useEffect} from 'react'
import {ArrowRight,Check,CheckCircle2,CircleDashed,Copy,GitFork,HelpCircle,MessageSquareText,NotebookText,Pencil,Plus,X} from 'lucide-react'
import Privacy,{Permission} from './Privacy'
import {Project,schema} from './project'

type Finding=Project['findings'][number]
type Props={p:Project,update:(p:Project)=>void,sample:()=>void,compare:(id:string)=>void,next:()=>void}
const groups=['confirmed','unclear','missing'] as const
const kinds=['deliverable','feature','date','constraint','responsibility'] as const

export default function Review({p,update,sample,compare,next}:Props){
 const demo=p.id==='sample'
 const source=p.sources[0]
 const [selected,select]=useState(demo?'2':'')
 const [open,filter]=useState(false)
 const [editing,edit]=useState(!p.findings.length)
 const [draft,setDraft]=useState(source.text)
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
 const evidence=current?.evidence
 const src=p.sources.find(s=>s.id===evidence?.sourceId)??source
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
   select(f.id)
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
   const response=await fetch('/api/extract',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:draft,...permission}),signal:request.signal})
   if(!response.ok)throw new Error()
   const data=await response.json()
   const project=schema.parse({...p,sources:[{...source,text:draft}],findings:data.findings.map((f:Finding)=>({...f,evidence:f.evidence?{...f.evidence,sourceId:source.id}:null})),changes:[],versions:[],questions:[]})
   if(request.signal.aborted)return
   update(project);filter(false);edit(false)
   select(project.findings.find(f=>f.status==='unclear')?.id??project.findings[0]?.id??'')
   if(data.unverified.length)warn('Unclear · No matching quote for '+data.unverified.join(', ')+'. Select the correct wording manually.')
  }catch{warn('Review unavailable. Your text is still here. Check the local API or shorten the request and retry.')}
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
   update(updated);modal.current?.close();select(f.id);filter(false)
 }
 const editable=!demo&&!p.versions.length&&!p.changes.length&&!p.questions.length
 return <div className="review">
 <section className="original"><h2><MessageSquareText/>Client message
 {!editing&&<button aria-label="Copy message" title="Copy message" onClick={async()=>{try{await navigator.clipboard.writeText(src.text);copy(true);setTimeout(()=>copy(false),1500)}catch{warn('Select and copy the message manually.')}}}>{copied?<Check/>:<Copy/>}</button>}</h2>
 {editing?<><textarea value={draft} maxLength={12000} disabled={busy} placeholder="Paste a client message or email…" aria-label="Client message" onChange={e=>{
 setDraft(e.target.value);warn('')
 if(!p.findings.length)update({...p,sources:[{...source,text:e.target.value}]})
 }}/>
 <p className="flex justify-between"><span>Local rules · No external model</span>{draft.length} / 12000</p>
 {p.findings.length>0&&<p>Reviewing again replaces your findings and edits. <button className="secondary" disabled={busy} onClick={()=>{setDraft(source.text);edit(false);warn('')}}>Cancel</button></p>}
 <Privacy message={draft} busy={busy} send={review}/>
 <button className="primary mt-4" disabled={!draft.trim()||busy} onClick={()=>review()}>{busy?'Reviewing…':'Review request'}<ArrowRight/></button></>:
 <><div className="quote"><div ref={message} className="sourceText" tabIndex={0}>{evidence?<>{chars.slice(0,evidence.start).join('')}<mark>{evidence.quote}</mark>{chars.slice(evidence.end).join('')}</>:src.text}</div><small>{p.name}</small></div>
 {editable&&<div className="editTools"><button className="secondary" onClick={()=>{edit(true);warn('')}}><Pencil/>Edit message</button><button className="secondary" onMouseDown={e=>e.preventDefault()} onClick={manual}><Plus/>Add selection</button></div>}
 {current&&<div className="hint" aria-live="polite"><GitFork/><div><strong>{demo&&current.id==='2'?'What does “booking” mean?':current.label}</strong><p>{!evidence?'Not stated in the message. Ask the client before including it.':demo&&current.id==='2'?'A request form and a live calendar involve different work.':current.status==='confirmed'?'Exact wording found. Verify the meaning in context.':'Check the highlighted wording with the client.'}</p></div></div>}
 {p.findings.some(f=>f.status==='unclear'&&(demo||!p.questions.some(q=>q.findingId===f.id&&q.answer)))&&<button className="primary" onClick={()=>compare(selected)}>Compare options <GitFork/></button>}
 {!demo&&<button className="secondary mt-3" onClick={next}>Client questions <ArrowRight/></button>}
 {!demo&&!editable&&<p>Review locked to preserve your questions and brief.</p>}
</>}
 {error&&<p role="alert">{error}</p>}
 </section>
 <section className="results"><div className="toolbar"><h2>Findings <small>{editing?0:p.findings.filter(f=>!open||f.status!=='confirmed').length}</small></h2>
 {!editing&&<div className="filter"><button aria-pressed={!open} onClick={()=>filter(false)}>All</button><button aria-pressed={open} onClick={()=>filter(true)}>Open only</button></div>}</div>
 {!editing?<>
 {groups.map((g,i)=>{
 const Icon=[CheckCircle2,HelpCircle,CircleDashed][i],items=p.findings.filter(f=>f.status===g)
 if(!items.length||(open&&!i))return null
 return <div key={g} className={'group '+g}><strong><Icon/>{g}<em>{items.length}</em></strong>{items.map(f=><div className="finding" key={f.id}>
 <button className="locate" aria-pressed={selected===f.id} onClick={()=>focusFinding(f)}><span>{f.evidence?.quote||f.label}</span><small>{f.evidence?f.label:f.type}</small></button>
 {editable&&<button className="editFinding" title="Edit finding" aria-label={'Edit '+(f.evidence?.quote||f.label)} onClick={()=>start(f)}><Pencil/></button>}</div>)}</div>
 })}
 {open&&p.findings.every(f=>f.status==='confirmed')&&<p>No open findings.</p>}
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
