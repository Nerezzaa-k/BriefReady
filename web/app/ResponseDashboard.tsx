'use client'
import {useState} from 'react'
import {ArrowRight,CheckCircle2,Inbox,Link2,MessagesSquare,MessageSquareWarning,ScanEye,X} from 'lucide-react'
import {filters,responseRows,type PendingMatch,type ResponseRow} from './responses'
import type {Question} from './workflow'
import type {Shared} from './Sharing'
import './responses.css'

type Filter=keyof typeof filters
const icons=[MessagesSquare,Link2,Inbox,ScanEye,CheckCircle2,MessageSquareWarning]
export default function ResponseDashboard({questions,portal=null,matches=[],inspect,busy=false}:{
 questions:Question[],portal?:Shared|null,matches?:PendingMatch[],inspect?:(r:ResponseRow)=>void,busy?:boolean
}){
 const [filter,select]=useState<Filter|null>(null)
 const rows=responseRows(questions,portal,matches)
 const approved=rows.filter(filters.Approved).length
 const awaiting=rows.filter(filters['Awaiting review']).length
 const clarify=rows.filter(filters['Needs clarification']).length
 const visible=filter?rows.filter(filters[filter]):[]
 const percentage=rows.length?Math.round(100*approved/rows.length):0
 if(!rows.length)return null
 return <section className="responseDash" aria-label="Client responses">
  <div className="responseTitle"><h2>Client responses</h2>
   <span aria-live="polite">{approved} of {rows.length} approved · {rows.length-approved} open</span></div>
  <div className="responseTrack" aria-hidden="true">
   {[approved,awaiting,clarify].map((n,i)=><span key={i} style={{width:100*n/rows.length+'%'}}/>)}
  </div>
  <div className="responseStats" role="group" aria-label="Filter client responses">
   {(Object.keys(filters) as Filter[]).map((key,i)=>{
    const Icon=icons[i],count=rows.filter(filters[key]).length
    return <button key={key} aria-pressed={filter===key} onClick={()=>select(filter===key?null:key)}>
     <span><Icon/>{count}</span>{key}
    </button>
   })}
  </div>
  <div className="responseInfo">
   <span>{percentage}% approved{portal?' · Portal checks every 20 seconds while visible':''}</span>
   <details><summary>How counts work</summary>
    On portal counts questions on the active link. Answered includes portal replies, pasted answers and matched text, including approved replies. Rejected answers stay open under Needs clarification. Counts overlap. Copying a message does not mark it as sent.
   </details>
  </div>
  {filter&&<div className="responseList">
   <div className="responseTitle"><strong>{filter} · {visible.length}</strong>
   <button onClick={()=>select(null)}><X/>Close list</button></div>
   {!visible.length&&<p>No questions in this view.</p>}
   {visible.map(row=><div className="responseItem" key={row.q.id}>
    <div><small>{row.state} · {row.q.priceImpact} impact</small>
     <strong>{row.q.text}</strong>
     {row.mismatch&&<p>Shared wording · {row.shared?.text}</p>}
     {row.answer&&<p>{row.answer}</p>}
     {row.conflict&&!row.approved&&<p>Different answers found. Check the original before approval.</p>}
     {row.q.approvedAt&&<small>{new Date(row.q.approvedAt).toLocaleString()}</small>}
    </div>
    {!row.approved&&inspect&&<button className="secondary" disabled={busy} onClick={()=>inspect(row)}>
     {row.mismatch?'Check wording':row.answer?'Review':'Reply'}<ArrowRight/>
    </button>}
   </div>)}
  </div>}
 </section>
}
