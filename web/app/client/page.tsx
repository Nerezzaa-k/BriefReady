'use client'
import {useEffect,useState} from 'react'
import {ArrowRight,CheckCircle2,LockKeyhole} from 'lucide-react'
import {post} from '../workflow'

type Session={title:string,expires:number,answered:string[],questions:{id:string,text:string}[]}
export default function Client(){
 const [data,set]=useState<Session|null>(null),[error,warn]=useState('')
 const [answers,fill]=useState<Record<string,string>>({}),[busy,wait]=useState(false)
 const [sent,notify]=useState(false)
 useEffect(()=>{
  const token=location.hash.slice(1)
  const abort=new AbortController()
  function reset(){location.reload()}
  window.addEventListener('hashchange',reset)
  post('client',{token},abort.signal).then(set).catch(()=>{if(!abort.signal.aborted)warn('This link is unavailable. Ask the project owner for a fresh link.')})
  return ()=>{abort.abort();window.removeEventListener('hashchange',reset)}
 },[])
 const pending=data?.questions.filter(q=>!data.answered.includes(q.id))??[]
 const filled=Object.fromEntries(Object.entries(answers).filter(([,v])=>v.trim()))
 async function send(){
  wait(true);warn('')
  try{
   set(await post('client',{token:location.hash.slice(1),answers:filled}))
   fill({});notify(true);window.scrollTo(0,0)
  }catch{warn('Answers could not be saved. The link may have expired or a question was already answered. Copy your text before refreshing.')}
  finally{wait(false)}
 }
 return <div className="welcome clientPage">
 <div className="topLine"><div className="topNav homeWidth"><div className="wordmark"><i><b/><b/><b/></i>BriefReady</div><span><LockKeyhole/>Client review</span></div></div>
 <div className="clientBody">
 {!data?<p role="status">{error||'Opening your questions…'}</p>:<>
 <div className="eyeline">Project clarification</div>
 <h1>{data.title}</h1>
 {sent&&<p className="received" role="status"><CheckCircle2/>Answers received. The project owner will review them.</p>}
 {pending.length?<p>Answer what you know. Leave the rest for later. Each answer can be submitted once and will be reviewed before the scope changes.</p>:<p>All questions answered. You can close this page.</p>}
 <div className="progressLine"><strong>{data.answered.length} of {data.questions.length} answered</strong><small>Link expires {new Date(data.expires*1000).toLocaleDateString()}</small></div>
 <progress max={data.questions.length} value={data.answered.length} aria-label="Questions answered"/>
 <form onSubmit={e=>{e.preventDefault();send()}}>
 {data.questions.map((q,i)=><div className="clientQ" key={q.id}>
 <div className="eyeline">Question {String(i+1).padStart(2,'0')}</div>
 <label htmlFor={'answer'+i}>{q.text}</label>
 {data.answered.includes(q.id)?<strong><CheckCircle2/>Submitted</strong>:<textarea id={'answer'+i} placeholder="Your answer…" disabled={busy} maxLength={6000} value={answers[q.id]||''} onChange={e=>fill({...answers,[q.id]:e.target.value})}/>}
 </div>)}
 {error&&<p role="alert">{error}</p>}
 {!!pending.length&&<button className="inkBtn" disabled={busy||!Object.keys(filled).length}>{busy?'Submitting…':'Submit answers'}<ArrowRight/></button>}
 </form></>}
 </div></div>
}
