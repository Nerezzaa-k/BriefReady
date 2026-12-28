'use client'
import {useEffect,useRef,useState} from 'react'
import {ArrowRight,Check,Copy,GitFork,PenLine} from 'lucide-react'
import {z} from 'zod'
import {Project,schema,blank} from './project'
import {post} from './workflow'

const option=z.object({title:z.string(),outcome:z.string(),requires:z.string(),wording:z.string()})
const fork=z.object({title:z.string(),options:z.tuple([option,option])})
type Props={p:Project,initial:string,send:(project:Project,id:string)=>void,next:()=>void}
type Finding=Project['findings'][number]
type Choice='both'|'first'|'second'|'other'

export default function Forks(props:Props){
 const {p,initial,next}=props
 const demo=p.id==='sample'
 const unanswered=p.findings.filter(f=>f.status==='unclear'&&(demo||!p.questions.some(q=>q.findingId===f.id&&q.answer)))
 const [id,change]=useState(initial)
 const selected=unanswered.find(f=>f.id===id)??unanswered.find(f=>f.type==='feature')??unanswered[0]
 if(!selected)return <section><h2>No open alternatives</h2><p>There are no unanswered unclear findings. Missing details can still be resolved in Questions.</p><button className="primary mt-4" onClick={next}>Client questions <ArrowRight/></button></section>
 return <div className="forks">
 <div className="topics" aria-label="Unclear findings">{unanswered.map(f=>
 <button key={f.id} aria-pressed={selected.id===f.id} onClick={()=>change(f.id)}>{f.evidence?.quote}</button>)}</div>
 <Comparison key={selected.id} {...props} finding={selected}/>
 </div>
}

function Comparison({p,send,finding:f}:Props&{finding:Finding}){
 const [data,show]=useState<z.infer<typeof fork>|null>(null)
 const [choice,pick]=useState<Choice>('both')
 const [custom,write]=useState('')
 const [retry,again]=useState(0)
 const [error,warn]=useState('')
 const [busy,wait]=useState(false)
 const [copied,copy]=useState(false)
 const active=useRef(false)
 const demo=p.id==='sample'
 const ev=f.evidence!
 const source=p.sources.find(s=>s.id===ev.sourceId)!
 const chars=Array.from(source.text)
 useEffect(()=>{
   const controller=new AbortController()
   active.current=true
   post('forks',{source,finding:f},controller.signal).then(result=>{
     if(!controller.signal.aborted)show(fork.parse(result))
   }).catch(()=>{if(!controller.signal.aborted)warn('Unable to load this comparison. Check the local API and retry.')})
   return ()=>{active.current=false;controller.abort()}
 },[retry])
 if(!data)return <section>{error?<><p role="alert">{error}</p><button className="secondary" onClick={()=>{warn('');again(retry+1)}}>Retry</button></>:<p role="status">Loading the comparison…</p>}</section>
 const [a,b]=data.options
 const topic='For “'+ev.quote+'”, '
 const both=topic+'would you prefer '+a.wording+', '+b.wording+', or something else?'
 const single=choice==='first'?a:b
 const question=choice==='both'?both:choice==='other'?custom.trim()?topic+'would this work for you: '+custom.trim().replace(/[?.!]+$/,'')+'?':topic+'what other approach would you prefer?':
 topic+'would you prefer '+single.wording+', or should we take a different approach?'
 const message=f.type==='date'?question+' What exact date should we use?':question
 const previous=!demo&&p.questions.find(q=>q.findingId===f.id)
 async function transfer(){
  if(previous&&(previous.draft||previous.text!==message)&&!confirm('Replace this question’s wording? Any unsent reply will remain attached for you to review.'))return
  wait(true);warn('')
  try{
    const base=demo?{...blank('Luna Salon copy'),sources:[p.sources[0]],findings:p.findings}:p
    const questions=base.questions.length?base.questions:schema.shape.questions.parse(await post('questions',{findings:base.findings}))
    if(!active.current)return
    const q=questions.find(item=>item.findingId===f.id)
    if(!q||q.answer)throw Error()
    send(schema.parse({...base,questions:questions.map(item=>item.id===q.id?{...item,text:message}:item)}),q.id)
  }catch{warn('Could not prepare the question. Your brief has not changed.')}
  finally{if(active.current)wait(false)}
 }
 function choose(c:Choice){pick(c);copy(false);warn('')}
 return <section>
 <h2><GitFork/>{data.title}</h2>
 <p className="excerpt">{ev.start>48?'…':''}{chars.slice(Math.max(0,ev.start-48),ev.start).join('')}<mark>{ev.quote}</mark>{chars.slice(ev.end,ev.end+50).join('')}{chars.length>ev.end+50?'…':''}</p>
 <div className="options">{[a,b].map((o,i)=>{
  const key=i?'second':'first'
  return <button key={key} aria-pressed={choice===key} disabled={busy} onClick={()=>choose(key)}>
   <span className="letter">Option {i?'B':'A'}{choice===key&&<Check/>}</span>
   <strong>{o.title}</strong><span>{o.outcome}</span>
   <span className="requires">Requires</span><span>{o.requires}</span>
  </button>
 })}</div>
 <div className="forkActions">
 <button className="secondary" disabled={busy} aria-pressed={choice==='both'} onClick={()=>choose('both')}>Ask about both</button>
 <button className="secondary" disabled={busy} aria-pressed={choice==='other'} onClick={()=>choose('other')}><PenLine/>Something else</button>
 </div>
 {choice==='other'&&<textarea aria-label="Alternative approach" maxLength={260} disabled={busy} value={custom} onChange={e=>{write(e.target.value);copy(false)}} placeholder="Suggest another approach, or leave blank for an open question."/>}
 <div className="preview">
 <label>Question preview</label>
 <p>{message}</p>
 <div className="forkActions">
 <button className="secondary" onClick={async()=>{try{await navigator.clipboard.writeText(message);copy(true)}catch{warn('Please select and copy the question above.')}}}>{copied?<Check/>:<Copy/>}{copied?'Copied':'Copy question'}</button>
 <button className="primary" disabled={busy} onClick={transfer}>{demo?'Use in editable copy':'Use in questions'}<ArrowRight/></button>
 </div></div>
 {error&&<p role="alert">{error}</p>}
 <p>Choosing an option only drafts a question. The brief changes after you approve a client reply.</p>
 </section>
}
