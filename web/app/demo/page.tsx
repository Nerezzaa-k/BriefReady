'use client'
import {useState} from 'react'
import {ArrowLeft,ArrowRight,Check,RotateCcw,MessageCircle,CalendarDays,Phone,FileCheck2} from 'lucide-react'
import {blank,schema,type Project} from '../project'
import {approve,draftOf,post,type Proposal} from '../workflow'
import {PdfButton} from '../Sharing'
import './demo.css'

const message='Build a one-page clinic website in Webflow with booking. No payments. We will supply copy and photos. Budget INR 45,000. Launch by 2027-03-12. Done when a visitor can request an appointment.'
const replies=['Just a request form. We will call them back.','Let patients reserve a live slot on our calendar.']
const titles=['What does “booking” mean?','Two ways to book','Check the scope','The agreed brief']
const labels=['Request','Clarify','Review','Approve']
export default function Demo(){
 const [p,setProject]=useState<Project>()
 const [choice,choose]=useState(0)
 const [busy,wait]=useState(false)
 const [error,warn]=useState('')
 const saved=p?.versions[0]
 const step=saved?3:p?.draft?2:p?1:0
 const b=saved??p?.draft
 const question=p?.questions[0]
 function reset(){setProject(undefined);choose(0);warn('')}
 async function advance(){
  wait(true);warn('')
  try{
   if(!p){
    const project=blank('Northside Clinic · Demo')
    project.sources[0].text=message
    const review=await post('extract',{message})
    const questions=await post('questions',{findings:review.findings})
    if(questions.length!==1||!review.findings.some(f=>f.id===questions[0].findingId&&f.evidence?.quote==='booking'))throw Error()
    setProject(schema.parse({...project,analysis:review.semantic?'semantic':'rules',findings:review.findings,questions}))
   }else if(step===1&&question){
    const reply=replies[choice]
    const proposal:Proposal=await post('reply',{reply,questionId:question.id,questions:p.questions,
     finding:p.findings.find(f=>f.id===question.findingId),brief:draftOf(p)})
    if(proposal.action!=='task')throw Error()
    setProject(schema.parse(approve(p,{...question,draft:reply},proposal)))
   }else if(step===2&&b&&!b.unresolved.length){
    setProject(schema.parse({...p,draft:null,versions:[{...b,createdAt:new Date().toISOString()}]}))
   }
  }catch{warn('Could not verify the sample. Check the review service and try again.')}
  finally{wait(false)}
 }
 return <div className="tour"><div className="tourWrap">
 <div className="tourNav"><a href="/"><ArrowLeft/>BriefReady</a><button disabled={busy} onClick={reset}><RotateCcw/>Restart</button></div>
 <div className="tourSteps">{labels.map((s,i)=><div key={s} aria-current={i===step?'step':undefined} data-on={i<=step}><span>{i<step?<Check/>:i+1}</span>{s}</div>)}</div>
 <div className="tourGrid">
 <div className="letter"><div className="tourTag"><MessageCircle/>Client message</div>
 <blockquote>{message.split('booking')[0]}<mark>booking</mark>{message.split('booking')[1]}</blockquote>
 <div className="signature"><span>NC</span><div>Northside Clinic<small>Sample project</small></div></div>
 {b&&<div className="answerDemo"><small>Sample client reply</small>“{replies[choice]}”</div>}
 </div>
 <div className="tourCard">
 <div className="tourTag">{step===0?'Guided demo':step===1?(p?.analysis==='semantic'?'Semantic review':'Rules only'):saved?'Version 1 · Approved in demo':'Draft · 0 open questions'}</div>
 <h1 aria-live="polite">{titles[step]}</h1>
 {!p?<><p>A callback form and a live calendar can both satisfy this request. They take different amounts of work. Find the question to ask before you quote.</p>
 <div className="tourNote"><FileCheck2/><div><b>Try the full workflow</b><p>Review the message, choose a sample reply and approve a brief. Your projects stay untouched.</p></div></div></>:!b?<><p>{question?.text}</p>
 <div className="pickReply"><b>Choose a sample client reply</b>{replies.map((r,i)=><button aria-pressed={choice===i} disabled={busy} key={r} onClick={()=>choose(i)}>{i?<CalendarDays/>:<Phone/>}<span>{r}</span>{choice===i&&<Check/>}</button>)}</div></>:
 <>{([['Deliverables',b.tasks.map(t=>t.text)],['Client responsibilities',b.responsibilities],['Excluded',b.outOfScope],['Confirmed details',b.details]] as [string,string[]][]).map(([name,list])=><div className="tourList" key={name}><b>{name}</b>{list?.map(t=><p key={t}>{t}</p>)}</div>)}
 {saved&&<p>This approval is for the demo only. Download the sample before leaving.</p>}</>}
 {error&&<p role="alert">{error}</p>}
 <div className="tourActions">{saved?<><PdfButton name={p.name} b={saved} approved/><a href="/#workspace">Open workspace <ArrowRight/></a></>:<>
 {step===2&&<button disabled={busy} onClick={()=>{setProject({...p!,questions:p!.questions.map(q=>({...q,answer:'',draft:'',approvedAt:null})),sources:p!.sources.slice(0,1),draft:null});warn('')}}>Change reply</button>}
 <button className="tourGo" disabled={busy} onClick={advance}>{busy?'Checking…':['Review message','Apply reply','Approve sample brief'][step]}<ArrowRight/></button></>}</div>
 </div></div>
 <div className="tourFoot">Temporary demo · Refreshing clears this session. No messages are sent to a client.</div>
 </div></div>
}

