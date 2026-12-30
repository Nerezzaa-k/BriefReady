'use client'
import {languageSamples} from './language'
import ImportBrief from './ImportBrief'
import {useRef,useState} from 'react'
import {ArrowRight,ArrowUpRight,CheckCircle2,CircleDashed,HelpCircle,LockKeyhole,Plus,X,FileText,MessageSquareText,GitFork,History,Play,Menu} from 'lucide-react'
import {blank,Project,schema} from './project'

const examples=[
 {type:'Website',name:'Maple Bakery',lead:'We need a ',scope:'website for our bakery',middle:' with a contact form. Can you make it feel ',style:'modern',end:'? We have photos ready and want to launch ',time:'ASAP',gap:'Budget',question:'What budget range should we plan for?',detail:'A website and contact form are in scope.'},
 {type:'Mobile app',name:'Stride Club',lead:'We need a ',scope:'fitness app',middle:' with push notifications. Keep it ',style:'simple',end:' and launch ',time:'next month',gap:'Platforms',question:'Which devices should the first release support?',detail:'The app needs push notifications.'},
 {type:'Branding',name:'Field Studio',lead:'Please design a ',scope:'brand identity',middle:' and a style guide. We want something ',style:'premium',end:'. We need the files by ',time:'Friday',gap:'Approval',question:'Who will give final approval?',detail:'The identity and style guide are in scope.'}
]
const steps=[
 [MessageSquareText,'Paste the conversation','Add a client email or a series of messages. Trace each requirement back to the words your client used.'],
 [GitFork,'Clarify the scope','Compare two interpretations of a vague request. Copy the questions that affect the quote and review each reply.'],
 [History,'Keep a record','Approve a version of the brief. When a new request arrives, see which tasks and exclusions it affects.']
] as const
const questions=[
 ['Do I need an account?','No. You can review a request straight away. Standard projects stay in this browser. Export a JSON backup to move a project to another device.'],
 ['Where does my client’s message go?','Projects stay in this browser unless you choose a database backup. A client link shares the project name and selected questions. Shared questions and responses are stored for up to seven days. Temporary projects disappear on refresh or close.'],
 ['Can I edit the findings?','Yes. Select a finding to check its source. Use the pencil to correct it, or highlight a phrase to add a requirement before generating questions.'],
 ['How do I share the brief?','In Brief, choose a draft or approved version and download a PDF or Markdown file. Check for private details before sharing.']
]
function Wordmark(){return <a href="#home" className="wordmark"><i aria-hidden="true"><b/><b/><b/></i>BriefReady</a>}
function Sketches(){return <>
 <svg className="planeArt" viewBox="0 0 260 240" fill="none" stroke="#21493e" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" aria-hidden="true">
 <path d="M3 199C78 238 148 144 91 143C41 142 80 240 155 114" strokeDasharray="5 8" strokeWidth="1.7"/>
 <g transform="rotate(-9 159 92)"><path d="M85 70 227 33 162 141 144 101Z" fill="#ffac78"/><path d="M85 70 227 33 137 92Z" fill="#fffdfa"/><path d="m137 92 90-59-70 74-7 27Z" fill="#f89965"/><path d="m150 134 11-31 19 10Z" fill="#244e43"/><path d="m153 99 74-66-33 101Z" fill="#ffce99"/><path d="m94 76 38 17m31 10 30 24" strokeWidth="1.2"/></g>
 <path d="m69 38 11 10m13-23 2 14m-42 24 16 1M215 160q0 12-11 12 11 0 11 12 0-12 11-12-11 0-11-12Z"/>
 </svg>
 <svg className="noteArt" viewBox="0 0 240 245" stroke="#21493e" fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" aria-hidden="true">
 <g transform="rotate(12 120 130)"><path d="M51 62h119v143H51z" fill="#225748"/><path d="M44 55h120v140H44z" fill="#ffdf97"/><path d="M52 62h107m-103 125h97" stroke="#e6b964" strokeWidth="1.3"/>
 <path d="M65 88h13v13H65zm0 32h13v13H65zm0 32h13v13H65z" fill="#fffaf0"/><path d="M89 93h53m-53 6h34m-34 26h54m-54 6h23m-23 26h39m-39 6h21" strokeWidth="1.65"/>
 <path d="m66 92 7 6 11-18m-18 46 6 5 12-19" strokeWidth="3.5" stroke="#14694d"/><path d="m77 45 59-1-3 5 3 4-3 5 3 5-59 2 2-5-3-4 3-6Z" fill="#fefcf3" strokeWidth="1.5"/></g>
 <g transform="rotate(31 179 139)"><path d="M169 66q0-5 5-5h9q5 0 5 5v110l-10 22-9-22Z" fill="#ff985f"/><path d="M169 77h19v9h-19Z" fill="#fdf8de"/><path d="m169 176 9 22 10-22-6 2-4-3-4 3Z" fill="#fff9e8"/><path d="m175 191 3 7 3-7Z" fill="#21493e"/><path d="M175 87v90m7-90v90"/></g>
 <path d="M185 19q0 18-13 18 13 0 13 18 0-18 13-18-13 0-13-18Z" fill="#ffb080"/><path d="m200 173 12 3m-20 9 8 9M31 93l-13-6m17-8-8-10"/>
 </svg></>}

type Props={ready:boolean,returning:boolean,start:(project?:Project,temp?:boolean)=>void}
export default function Landing({ready,returning,start}:Props){
 const [index,pick]=useState(0),[active,choose]=useState(0)
 const [menu,toggle]=useState(false)
 const [name,setName]=useState(''),[message,setMessage]=useState(''),[temp,setTemp]=useState(false)
 const [busy,wait]=useState(false),[error,warn]=useState('')
 const dialog=useRef<HTMLDialogElement>(null),request=useRef<AbortController|null>(null)
 const ex=examples[index]
 const sample=ex.lead+ex.scope+ex.middle+ex.style+ex.end+ex.time+'.'
 const rows=[
  [CheckCircle2,'Confirmed',ex.scope,ex.detail],
  [HelpCircle,'Unclear','“'+ex.style+'” and “'+ex.time+'”','Which reference captures the look, and what is the exact launch date?'],
  [CircleDashed,'Missing',ex.gap,ex.question]
 ] as const
 function open(example=false){
  toggle(false);warn('')
  if(example){setName(ex.name);setMessage(sample)}
  else if(languageSamples.some(s=>s.text===message)||examples.some(v=>v.lead+v.scope+v.middle+v.style+v.end+v.time+'.'===message)){setName('');setMessage('')}
  dialog.current?.showModal()
 }
 async function review(){
  if(!message.trim()||busy)return
  const controller=new AbortController()
  request.current=controller
  const timer=setTimeout(()=>controller.abort(),20000)
  wait(true);warn('')
  try{
   const res=await fetch('/api/extract',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message}),signal:controller.signal})
   if(!res.ok)throw Error()
   const data=await res.json()
   if(request.current!==controller)return
   const project=blank(name.trim()||'Untitled project')
   project.sources[0].text=message
   start(schema.parse({...project,analysis:data.semantic?'semantic':'rules',findings:data.findings,reviewedAt:new Date().toISOString()}),temp)
  }catch{if(request.current===controller)warn('Review unavailable. Check the API or shorten the request and try again.')}
  finally{clearTimeout(timer);if(request.current===controller)wait(false)}
 }
 return <div id="home" className="welcome">
 <div className="topLine"><div className="homeWidth topNav">
 <Wordmark/>
 <nav aria-label="Main navigation" data-open={menu} onClick={()=>toggle(false)}><a href="#examples">Examples</a><a href="#process">How it works</a><a href="/benchmark">Evaluation</a><a href="#faq">FAQ</a></nav>
 <button className="enterBtn" disabled={!ready} onClick={()=>start()}>{returning?'Resume workspace':'Open workspace'}<ArrowUpRight/></button>
 <button className="homeMenu" aria-label="Toggle navigation" aria-expanded={menu} onClick={()=>toggle(!menu)}>{menu?<X/>:<Menu/>}</button>
 </div></div>
 <div className="homeWidth">
 <div className="welcomeHero">
 <Sketches/>
 <div className="heroCopy">
 <h1>Messy requests.<br/><em>Clear</em> project briefs.</h1>
 <p>Turn client messages into a checklist of deliverables and catch missing details before you quote.</p>
 <div className="homeActions"><button className="inkBtn" disabled={!ready} onClick={()=>open()}>Start a brief <ArrowRight/></button><a href="#examples" className="lineBtn"><Play/>Try an example</a></div><a href="/demo" style={{display:"inline-flex",alignItems:"center",gap:6,marginTop:16,fontWeight:550,fontSize:14}}>Walk through a project <ArrowRight/></a>
 </div></div>
 <div className="previewFrame" id="examples">
 <div className="previewCard">
 <div className="previewHead"><strong><FileText/>Brief preview</strong><div className="exampleTabs">{examples.map((item,i)=><button key={item.type} aria-pressed={i===index} onClick={()=>{pick(i);choose(0)}}>{item.type}</button>)}</div></div>
 <div className="previewGrid">
 <div className="requestPane"><div className="miniTitle"><MessageSquareText/>Client message</div>
 <div className="requestText">{ex.lead}<button aria-pressed={active===0} onClick={()=>choose(0)}>{ex.scope}</button>{ex.middle}<button aria-pressed={active===1} onClick={()=>choose(1)}>{ex.style}</button>{ex.end}<button aria-pressed={active===1} onClick={()=>choose(1)}>{ex.time}</button>.</div>
 <div className="clientBy"><b>{ex.name.split(' ').map(v=>v[0]).join('')}</b>{ex.name}</div></div>
 <div className="findingPane"><div className="miniTitle"><GitFork/>Key findings</div>
 {rows.map(([Icon,label,value],i)=><button className={'previewRow state'+i} key={label} aria-pressed={active===i} onClick={()=>choose(i)}><span><Icon/>{label}</span>{value}</button>)}
 <div className="answerLine" aria-live="polite">{rows[active][3]}</div></div>
 <div className="flowArrow"><ArrowRight/></div>
 </div>
 <div className="previewFoot"><span>Choose a finding to explore the example.</span><button disabled={!ready} onClick={()=>open(true)}>Review this example <ArrowUpRight/></button></div>
 </div></div>
 <div className="homeBlock" id="process"><div className="eyeline">How it works</div><h2>From first message to final scope.</h2>
 <div className="processGrid">{steps.map(([Icon,title,body],i)=><div key={title}><div><Icon/>0{i+1}</div><h3>{title}</h3><p>{body}</p></div>)}</div></div>
 <div className="homeBlock faqBlock" id="faq"><div><div className="eyeline">FAQ</div><h2>Before you start</h2></div>
 <div>{questions.map(([q,a])=><details key={q}><summary>{q}<Plus/></summary><p>{a}</p></details>)}</div></div>
 <div className="homeEnd"><Wordmark/><span>Built by Epidic</span><button className="inkBtn" disabled={!ready} onClick={()=>open()}>Start a brief <ArrowRight/></button></div>
 </div>
 <dialog ref={dialog} aria-labelledby="intro-title" onClose={()=>{request.current?.abort();request.current=null;wait(false)}}>
 <form onSubmit={e=>{e.preventDefault();review()}}>
 <div className="modalTop"><div className="eyeline">New project</div><button type="button" aria-label="Close" onClick={()=>dialog.current?.close()}><X/></button></div>
 <h2 id="intro-title">Start with the request</h2>
 <p>Paste the client’s exact words. You can check every finding before approving the brief.</p>
 <label>Project name <small>Optional</small><input value={name} disabled={busy} onChange={e=>setName(e.target.value)} maxLength={70} placeholder="e.g. Maple Bakery"/></label>
 <label>Client message<textarea required value={message} disabled={busy} onChange={e=>setMessage(e.target.value)} maxLength={12000} placeholder="Paste an email or chat message…"/></label>
 <ImportBrief disabled={busy} value={message} onUse={setMessage}/>
 <div className="quickExamples">{!message.trim()?<><span>Try a sample</span>{examples.map(item=><button type="button" key={item.type} onClick={()=>{if(!name)setName(item.name);setMessage(item.lead+item.scope+item.middle+item.style+item.end+item.time+'.')}}>{item.type}</button>)}{languageSamples.map(s=><button key={s.label} type="button" onClick={()=>{if(!name)setName(s.name);setMessage(s.text)}}>{s.label}</button>)}</>:<span>{message.length} / 12,000 characters</span>}</div>
 <label className="tempChoice"><input type="checkbox" disabled={busy} checked={temp} onChange={e=>setTemp(e.target.checked)}/> Temporary project</label>
 <p className="privacyLine"><LockKeyhole/>{temp?'Cleared on refresh or close.':'Saved in this browser.'} Processed by the BriefReady API without an external model.</p>
 {error&&<p role="alert">{error}</p>}
 <button className="inkBtn" disabled={busy||!message.trim()}>{busy?'Reviewing…':'Review request'}<ArrowRight/></button>
 <button type="button" className="threadStart" disabled={busy} onClick={()=>{
  const project=blank(name.trim()||'Untitled project')
  project.sources=[{id:'message-1',kind:'message',text:message},{id:'message-2',kind:'message',text:''}]
  start(project,temp)
 }}>Continue with multiple messages <ArrowRight/></button>
 </form></dialog>
 </div>
}
