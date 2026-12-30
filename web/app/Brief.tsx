'use client'
import {useRef,useState} from 'react'
import {Copy,Download,Check,Plus,Pencil,X,ListChecks} from 'lucide-react'
import './briefSections.css'
import {briefFields,draftOf,markdown,origin,sourceFor,Props,Brief as Version,Task} from './workflow'
import {schema} from './project'
import {PdfButton} from './Sharing'
import DeliveryChecklist from './DeliveryChecklist'
import {deliveryFor} from './delivery'

const headings={...briefFields,features:'Functional requirements',tasks:'Deliverables',responsibilities:'Client responsibilities',details:'Confirmed details',outOfScope:'Out of scope'}
type Field=keyof typeof headings

export default function Brief({p,update,next}:Props){
 const sample=p.id==='sample'
 const [snapshot,setSnapshot]=useState(sample?p.versions.at(-1)?.number??0:0)
 const [note,notify]=useState('')
 const [field,choose]=useState<Field>('tasks')
 const [index,at]=useState(-1)
 const [text,type]=useState('')
 const dialog=useRef<HTMLDialogElement>(null)
 const latest=p.versions.at(-1)
 const saved=p.versions.find(v=>v.number===snapshot)
 const b=saved??draftOf(p)
 const version=saved?'Version '+saved.number:'Draft'
 const blocked=b.tasks.some(t=>t.status==='needs_review')||!!b.reviewNotes?.length
 const output=markdown(p,b,version)
 function write(draft:Version,sources=p.sources){
  update(schema.parse({...p,sources,draft}));notify('Draft updated.')
 }
 function edit(key:Field,i:number,value:string){
  choose(key);at(i);type(value.replace(/^Manual · /,''));dialog.current?.showModal()
 }
 function apply(remove=false){
   let sources=p.sources
   const value=text.trim()
   if(field==='tasks'||field==='features'){
     const tasks=b.tasks.slice()
     const prev=tasks[index]
     if(remove)tasks.splice(index,1)
     else if(value&&value!==prev?.text){
       const {source,evidence}=sourceFor('manual',value)
       sources=[...sources,source]
       const task:Task={functional:field==='features',id:prev?.id??crypto.randomUUID(),text:value,status:'active',evidence:[evidence]}
       if(prev)tasks[index]=task;else tasks.push(task)
     }
     write({...b,tasks},sources)
   }else{
     const lines=[...b[field]??[]]
     if(remove)lines.splice(index,1)
     else if(value&&value!==lines[index]){
       const line='Manual · '+value
       if(index<0)lines.push(line);else lines[index]=line
     }
     write({...b,[field]:lines})
   }
   dialog.current?.close()
 }
 function save(){
   const v={...b,createdAt:new Date().toISOString()}
   const progress=deliveryFor(v,latest?p.delivery?.[latest.number]:[],latest)
   update(schema.parse({...p,versions:[...p.versions,v],draft:null,delivery:{...p.delivery,[v.number]:progress}}))
   setSnapshot(v.number);notify('Version '+v.number+' approved and saved.')
 }
 function download(){
   const url=URL.createObjectURL(new Blob([output],{type:'text/markdown;charset=utf-8'}))
   const a=document.createElement('a');a.href=url;a.download='BriefReady-'+p.name.replace(/[^\p{L}\p{N} -]/gu,'_')+'-'+version+'.md';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
 }
 function renderField(key:Field){
 const taskField=key==='tasks'||key==='features'
 const items=taskField?b.tasks.filter(t=>!!t.functional===(key==='features')):b[key]??[]
 return <div className="row briefField" key={key}>
 <div className="toolbar"><h3>{headings[key]}</h3>{!saved&&<button className="secondary" aria-label={'Add '+headings[key]} onClick={()=>edit(key,-1,'')}><Plus/>Add</button>}</div>
 {!items.length&&<p className="briefUnknown">{key==='details'?'None recorded':'To be confirmed'}</p>}
 {taskField?b.tasks.map((t,i)=>!!t.functional===(key==='features')&&<div className="task" key={t.id}><div className="toolbar"><strong>{t.text}</strong>{!saved&&<button aria-label={'Edit '+t.text} onClick={()=>edit(key,i,t.text)}><Pencil/></button>}</div>
 {!saved&&t.status==='needs_review'&&<div className="toolbar"><span className="pending">Needs review</span><button className="secondary" onClick={()=>write({...b,tasks:b.tasks.map(item=>item.id===t.id?{...item,status:'active'}:item)})}>Keep as written</button></div>}
 <p>{origin(p,t)} · {t.evidence.map(e=>'“'+e.quote+'”').join(' / ')}</p></div>):
 b[key]?.map((line,i)=><div className="toolbar task" key={i}><span>{line}</span>{!saved&&<button aria-label={'Edit '+line} onClick={()=>edit(key,i,line.replace(/^Manual · /,''))}><Pencil/></button>}</div>)}
 </div>
 }
 function group(num:string,title:string,keys:Field[]){
  return <section className="briefSheet">
  <h2><span>{num}</span>{title}</h2>{keys.map(renderField)}
  </section>
 }
 return <div className="work">
 <section className="actions">
 <select className="pick" aria-label="Brief version" value={snapshot} onChange={e=>{setSnapshot(Number(e.target.value));notify('')}}>
 {!sample&&<option value={0}>Working draft</option>}{p.versions.map(v=><option key={v.number} value={v.number}>Version {v.number}</option>)}</select>
 <button className="secondary" onClick={async()=>{try{await navigator.clipboard.writeText(output);notify('Brief copied.')}catch{notify('Copy unavailable. Download the Markdown file instead.')}}}><Copy/>Copy brief</button>
 <button className="secondary" onClick={download}><Download/>Markdown</button>
 <PdfButton name={p.name} b={b} approved={!!saved}/>
 {sample?null:saved?<button className="primary" onClick={()=>{setSnapshot(0);notify('')}}>Edit draft</button>:<button className="primary" disabled={blocked||!!latest&&!p.draft} onClick={save}><Check/>Approve version {b.number}</button>}
 </section>
 {!saved&&blocked&&<section className="mt-4 changeNotes"><h2>Changes need review</h2>
 <p>Check the tasks and exclusions below. Edit the draft as needed, then mark each decision reviewed before approving a version.</p>
 {b.reviewNotes?.map((line,i)=><div className="row" key={i}><p>{line}</p>
 <button className="secondary mt-3" onClick={()=>write({...b,reviewNotes:b.reviewNotes?.filter((_,j)=>i!==j)})}>Mark request reviewed</button></div>)}</section>}
 {note&&<p role="status">{note}</p>}
 <DeliveryChecklist key={saved?.number??latest?.number??'preview'} version={saved??latest??b} latest={!saved||saved===latest} p={p} update={update}/>
 <div className="briefIntro"><ListChecks/><h2>{p.name} · {version}</h2>
 <span>{saved?'Approved '+new Date(saved.createdAt).toLocaleDateString():'Manual entries stay labelled. Verify before approval.'}</span></div>
 <div className="briefColumns">
 <div>
 {group('01','Project context',['overview','objectives','audience'])}
 {group('02','Scope of work',['tasks','features','quality','technology','outOfScope'])}
 {group('03','Delivery terms',['responsibilities','deadline','budget','payments','details'])}
 </div>
 <div>
 <section className="briefSheet briefChecks">
 <h2><span>04</span>Acceptance and sign-off</h2>
 <p>What should the client test, and who approves delivery?</p>
 {renderField('criteria')}{renderField('signoff')}
 </section>
 <section className="briefSheet"><h2><span>05</span>Approved replies</h2>
 {b.replies?.length?b.replies.map((r,i)=><p className="answer" key={i}>{r}</p>):<p>No replies approved yet.</p>}
 <div className="row"><h2>To be confirmed <small>{b.unresolved.length}</small></h2>
 {b.unresolved.length?b.unresolved.map((r,i)=><p key={i}>{r}</p>):<p>No open findings.</p>}</div>
 <button className="secondary mt-4" onClick={next}>Review questions</button>
 </section></div></div>
 <dialog aria-label="Edit brief entry" ref={dialog}><form onSubmit={e=>{e.preventDefault();apply()}}><h2>{headings[field]}<button type="button" aria-label="Close" onClick={()=>dialog.current?.close()}><X/></button></h2>
 <p>Your entry will be labelled manual. Earlier approved versions stay unchanged.</p>
 <textarea placeholder={field==='criteria'?'Example: A valid request sends one confirmation email.':field==='signoff'?'Example: The client approves the staging site after all agreed checks pass.':field==='objectives'?'What outcome does the client want?':field==='payments'?'Which payment is due at each milestone?':headings[field]} aria-label="Manual entry"  value={text} onChange={e=>type(e.target.value)} maxLength={2000}/>
 <div className="editTools">{index>=0&&<button type="button" onClick={()=>apply(true)}>Remove</button>}<button className="primary" disabled={!text.trim()}>Save entry</button></div>
 </form></dialog></div>
}
