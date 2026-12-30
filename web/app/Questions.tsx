'use client'
import {useEffect,useState,useRef} from 'react'
import {ArrowRight,Check,Copy,MessagesSquare,Reply} from 'lucide-react'
import {approve,draftOf,post,Props,Proposal,Question} from './workflow'
import {schema} from './project'
import {language} from './language'
import Compose from './Compose'
import MultiReply from './MultiReply'
import ResponseDashboard from './ResponseDashboard'
import type {PendingMatch,ResponseRow} from './responses'
import {Share,type Shared} from './Sharing'

export default function Questions({p,update,next,initial,temporary}:Props&{initial:string,temporary:boolean}){
 const [portal,setPortal]=useState<Shared|null>(null)
 const [matches,setMatches]=useState<PendingMatch[]>([])
 const [multi,setMulti]=useState(false)
 const [retry,again]=useState(0)
 const [selected,select]=useState(initial)
 const [proposal,setProposal]=useState<Proposal|null>(null)
 const [busy,setBusy]=useState(false)
 const [error,warn]=useState('')
 const [note,notify]=useState('')
 const replyBox=useRef<HTMLElement>(null)
 const active=useRef(true)
 const open=p.questions.filter(q=>!q.answer)
 const done=p.questions.filter(q=>q.answer)
 const current=open.find(q=>q.id===selected)??open[0]
 const loading=!p.questions.length&&p.findings.some(f=>!['confirmed','excluded'].includes(f.status))
 useEffect(()=>{
  active.current=true
  const abort=new AbortController()
  if(loading)post('questions',{findings:p.findings,language:language(p.sources.filter(s=>s.kind==='message').map(s=>s.text).join(' '))},abort.signal).then(questions=>{
   if(!abort.signal.aborted)update(schema.parse({...p,questions}))
  }).catch(()=>{if(!abort.signal.aborted)warn('Could not generate questions. Check the server and retry.')})
  return ()=>{active.current=false;abort.abort()}
 },[retry,loading])
 function edit(q:Question,change:Partial<Question>){
  setProposal(null);notify('');warn('')
  update({...p,questions:p.questions.map(v=>q.id===v.id?{...v,disposition:null,...change}:v)})
 }
 function choose(id:string){
   setMulti(false);select(id);setProposal(null);notify('');warn('')
 }
 function inspect({q,mismatch,incoming,matched}:ResponseRow){
   if(mismatch){document.querySelector('.sharing')?.scrollIntoView({block:'center'});return}
   choose(q.id)
   if(matched.length&&!q.draft&&!incoming){
    setMulti(true)
    requestAnimationFrame(()=>replyBox.current?.querySelector('[data-match="'+CSS.escape(q.id)+'"]')?.scrollIntoView({block:'center'}))
    return
   }
   if(incoming&&!q.draft)edit(q,{draft:incoming})
   requestAnimationFrame(()=>{replyBox.current?.scrollIntoView({block:'center'});replyBox.current?.querySelector<HTMLTextAreaElement>('[aria-label="Client reply"]')?.focus()})
 }
 async function review(){
   if(!current?.draft?.trim())return
   setBusy(true);warn('');notify('')
   try{
    const result=await post('reply',{reply:current.draft,questionId:current.id,questions:p.questions,
      finding:p.findings.find(f=>f.id===current.findingId),brief:draftOf(p)})
    if(active.current){
     if(result.action==='clarify')edit(current,{disposition:'clarify'})
     setProposal(result)
    }
   }catch{warn('Could not review the reply. Your text is saved. Please retry.')}
   finally{setBusy(false)}
 }
 async function copy(){
  try{
   await navigator.clipboard.writeText(open.slice(0,5).map((q,i)=>(i+1)+'. '+q.text).join('\n\n'))
   notify('Questions copied.');warn('')
  }catch{warn('Clipboard access unavailable. Select the questions to copy them.')}
 }
 if(loading)return <section>{error?<><p role="alert">{error}</p><button onClick={()=>{warn('');again(retry+1)}}>Retry</button></>:<p role="status">Preparing your questions…</p>}</section>
 return <div className="review work commLayout">
 <ResponseDashboard questions={p.questions} portal={portal} matches={matches} inspect={inspect} busy={busy}/>
 <section><h2><MessagesSquare/>Questions <small>{open.length} open</small></h2>
 {!temporary&&<Share p={p} data={portal} set={setPortal} disabled={busy} load={(id,value)=>{
   const q=open.find(row=>row.id===id)
   if(q){choose(id);edit(q,{draft:value});replyBox.current?.scrollIntoView({block:'nearest'})}
 }}/>}
 {open.length>0?<><Compose name={p.name} open={open}/>
 <details className="commEdit" open><summary>Edit individual questions</summary><p>Edit the wording before copying {open.length>5?'the first five questions.':'your message.'}</p>
 <button className="secondary mt-4" onClick={copy}><Copy/>Copy questions</button>
 {open.map((q,i)=><div className="row" key={q.id}>
 <div className="toolbar"><label htmlFor={q.id}>{i+1} · {q.priceImpact} impact</label>
 <button className="commCopy" aria-label={'Copy question '+(i+1)} disabled={!q.text.trim()} onClick={async()=>{
  try{await navigator.clipboard.writeText(q.text);notify('Question '+(i+1)+' copied.');warn('')}
  catch{warn('Select the question text to copy it manually.')}
 }}><Copy/>Copy</button>
 <button className="respond" disabled={busy} aria-pressed={!multi&&current.id===q.id} onClick={()=>{choose(q.id);replyBox.current?.scrollIntoView({block:'nearest'})}}><Reply/>Reply</button></div>
 <textarea id={q.id} disabled={busy} aria-label={'Question '+(i+1)} value={q.text} maxLength={500} onChange={e=>edit(q,{text:e.target.value})} onBlur={()=>{if(!q.text.trim())edit(q,{text:'Could you clarify this requirement?'})}}/>
 </div>)}</details></>:<p>No open questions. Check the brief before sharing it.</p>}
 {done.length>0&&<div className="row"><h2>Approved replies</h2>{done.map(q=><div className="answer" key={q.id}><p>{q.text}</p><strong>{q.answer}</strong></div>)}</div>}
 </section>
 <section className="original" ref={replyBox}><h2>Client reply</h2>
 {(current||multi)&&<div className="commSwitch" role="group" aria-label="Reply mode">
 <button disabled={busy} aria-pressed={!multi} onClick={()=>setMulti(false)}>One answer</button>
 <button disabled={busy} aria-pressed={multi} onClick={()=>{setProposal(null);setMulti(true);notify('');warn('')}}>Multiple answers</button>
 </div>}
 <div hidden={!multi}><MultiReply p={p} onMatches={setMatches} update={update} busy={busy} setBusy={setBusy}/></div>
 {!multi&&(current?<><p>Choose one question and paste the client’s exact answer.</p>
 <select className="pick" disabled={busy} aria-label="Question to answer" value={current.id} onChange={e=>choose(e.target.value)}>{open.map((q,i)=><option value={q.id} key={q.id}>{i+1}. {q.text}</option>)}</select>
 <p className="context">{current.text}</p>
 <textarea aria-label="Client reply" placeholder="Paste the reply here…" maxLength={6000} disabled={busy} value={current.draft??''} onChange={e=>edit(current,{draft:e.target.value})}/>
 {current.disposition&&<p className="responseFlag">{current.disposition==='rejected'?'Reply rejected':'Needs clarification'} · This question stays open. Replace the reply or review it again.</p>}
 {!proposal?<button className="primary mt-4" onClick={review} disabled={busy||!current.draft?.trim()||!current.text.trim()}>{busy?'Reviewing…':'Review reply'}<ArrowRight/></button>:
 <div className="proposal"><label>Proposed update</label>
 <h3>{{task:'Add to deliverables',detail:'Record a confirmed detail',exclude:'Mark out of scope',responsibility:'Add a client responsibility',clarify:'Keep this question open'}[proposal.action]}</h3>
 <p>{proposal.action==='clarify'?'This answer needs clarification. Ask for a specific decision before approving.':proposal.text}</p>
 {proposal.exclusion&&<p>Out of scope · {proposal.exclusion}</p>}
 {proposal.responsibility&&<p>Client task · {proposal.responsibility}</p>}
 {proposal.action!=='clarify'&&<button className="primary mt-4" onClick={()=>{
   update(schema.parse(approve(p,current,proposal)));choose('');notify('Reply approved. Draft brief updated.')
 }}><Check/>Approve reply</button>}
 <button className="mt-2" onClick={()=>setProposal(null)}>Keep pending</button></div>}
 {current.draft?.trim()&&<div className="responseActions">
 {current.disposition?<button disabled={busy} onClick={()=>edit(current,{disposition:null})}>Return to review</button>:<>
 <button disabled={busy} onClick={()=>edit(current,{disposition:'clarify'})}>Flag for clarification</button>
 <button disabled={busy} onClick={()=>edit(current,{disposition:'rejected'})}>Reject reply</button></>}
 </div>}</>:<p>{done.length?'All recorded replies have been approved.':'No replies needed yet.'}</p>)}
 {error&&<p role="alert">{error}</p>}{note&&<p role="status">{note}</p>}
 <button className="secondary mt-4" disabled={busy} onClick={next}>Open brief <ArrowRight/></button>
 </section></div>
}
