'use client'
import type {PendingMatch} from './responses'
import {useEffect,useState} from 'react'
import {Check,Split} from 'lucide-react'
import {splitReply,type Part} from './communication'
import {approve,draftOf,post,type Props,type Proposal} from './workflow'
import {schema} from './project'

type Row=Part & {approved?:boolean,clarify?:boolean}
export default function MultiReply({p,update,busy,setBusy,onMatches}:{p:Props['p'],update:Props['update'],busy:boolean,setBusy:(b:boolean)=>void,onMatches:(m:PendingMatch[])=>void}){
 const [raw,input]=useState('')
 const [rows,setRows]=useState<Row[]>([])
 useEffect(()=>{onMatches(rows.filter(r=>r.id&&!r.approved))},[rows,onMatches])
 const [result,show]=useState<{index:number,proposal:Proposal,question:string}|null>(null)
 const [note,say]=useState('')
 const open=p.questions.filter(q=>!q.answer)
 function replace(i:number,r:Row){
  show(null);setRows(rows.map((v,j)=>i===j?r:v));say('')
 }
 async function review(i:number){
  const r=rows[i],q=open.find(q=>q.id===r.id)
  if(!q||busy)return
  setBusy(true);say('');show(null)
  try{
   const proposal:Proposal=await post('reply',{reply:r.text,questionId:r.id,questions:p.questions,
    finding:p.findings.find(f=>f.id===q.findingId),brief:draftOf(p)})
   setRows(old=>old.map((item,j)=>i===j?{...item,clarify:proposal.action==='clarify'}:item))
   show({index:i,proposal,question:q.text})
  }catch{say('Review unavailable. Check your connection and retry.')}
  finally{setBusy(false)}
 }
 return <div className="multiReply">
  <p>Paste one message. Use a new line for each answer, or keep the client’s numbering. Check every match before approving.</p>
  <textarea disabled={busy} aria-label="Combined client reply" maxLength={6000} placeholder={'Just a request form. We call them back.\nBudget is ₹35,000.\nLaunch on 12 March 2027.'} value={raw}
   onChange={e=>{input(e.target.value);setRows([]);show(null);say('')}}/>
  {!rows.length?<button className="primary mt-3" disabled={!raw.trim()||busy||!open.length} onClick={()=>{
   const parts=splitReply(raw,open)
   if(parts.length>40||!parts.length){say('Paste between 1 and 40 answers at a time.');return}
   setRows(parts);say('')
  }}><Split/>Match answers</button>:<>
  <div className="commOptions"><strong>{rows.length} answers · {rows.filter(r=>r.approved).length} approved</strong>
  <button disabled={busy} onClick={()=>{setRows([]);input('');show(null);say('')}}>Clear message</button></div>
  {rows.map((r,i)=>{
   const q=open.find(q=>q.id===r.id)
   const proposal=result?.index===i&&q&&q.text===result.question?result.proposal:null
   const duplicate=rows.some((other,j)=>j!==i&&!other.approved&&other.id===r.id&&r.id)
   return <div className="matchRow" key={i} data-match={r.id}>
    <div className="matchLabel">Answer {i+1} · {r.approved?'Approved':q?r.reason:'Choose a question'}</div>
    <blockquote>{r.text}</blockquote>
    {!r.approved&&<><select className="pick" disabled={busy} aria-label={'Match answer '+(i+1)} value={q?.id??''}
     onChange={e=>replace(i,{...r,id:e.target.value,reason:'Manual match',clarify:false})}>
     <option value="">Leave unmatched</option>
     {open.map((item,j)=><option key={item.id} value={item.id}>{j+1}. {item.text}</option>)}
    </select>
    {q&&<p>{q.text}</p>}
    {duplicate&&<p>Two answers point to this question. Leave one unmatched or edit the original message to combine them.</p>}
    {proposal?<div className="proposal">
     {proposal.action==='clarify'?<p>Needs clarification. This question stays open.</p>:<>
      <strong>{{task:'Add deliverable',detail:'Record detail',responsibility:'Client responsibility',exclude:'Exclude from scope'}[proposal.action]}</strong>
      <p>{proposal.text}</p>
      {proposal.exclusion&&<p>Out of scope · {proposal.exclusion}</p>}
      {proposal.responsibility&&<p>Client task · {proposal.responsibility}</p>}
      <button className="primary mt-3" disabled={busy||duplicate} onClick={()=>{
       if(!q)return
       update(schema.parse(approve(p,{...q,draft:r.text},proposal)))
       replace(i,{...r,approved:true})
       say('Answer '+(i+1)+' approved. Draft brief updated.')
      }}><Check/>Approve answer {i+1}</button>
     </>}
     <button onClick={()=>show(null)}>Keep pending</button>
    </div>:<button className="secondary mt-3" disabled={busy||!q||duplicate||!q.text.trim()} onClick={()=>review(i)}>Review answer {i+1}</button>}
    </>}
   </div>
  })}
  </>}
  {note&&<p role="status">{note}</p>}
  <p className="commFoot">Only approved answers are saved. Leaving Questions clears this message.</p>
 </div>
}
