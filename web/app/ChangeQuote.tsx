'use client'
import {useRef,useState} from 'react'
import {Copy,FileDown,ReceiptText,X} from 'lucide-react'
import type {Project,Quote} from './project'
import {quoteNumbers} from './quoteMath'

function Preview({q}:{q:Quote}){
 const [status,tell]=useState('')
 const [busy,wait]=useState(false)
 const message=[q.name+' · Proposed change to version '+q.version,q.scope,'Additional fee · '+q.fee,
  q.total&&'Revised project total · '+q.total,q.timing,q.terms,
  'Please confirm the extra work, price and timing in writing before work begins. The current agreement remains unchanged until then.'].filter(Boolean).join('\n\n')
 async function pdf(){
  wait(true);tell('')
  try{
   const result=await fetch('/api/quote',{method:'POST',body:JSON.stringify(q),headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(30000)})
   if(!result.ok||!result.headers.get('content-type')?.includes('application/pdf'))throw Error()
   const url=URL.createObjectURL(await result.blob())
   const a=document.createElement('a')
   a.href=url;a.download='BriefReady-change-v'+q.version+'.pdf';a.click()
   setTimeout(()=>URL.revokeObjectURL(url),15000)
  }catch{tell('PDF unavailable. Retry or copy the quote.')}finally{wait(false)}
 }
 return <div className="quotePaper">
 <div className="quoteHero"><small>PROPOSED CHANGE　 /　 VERSION {q.version}</small><h3>{q.name}</h3>
 <span>Additional fee</span><strong>{q.fee}</strong>{q.total&&<span>Revised project total · {q.total}</span>}</div>
 <div className="quoteBody">
 <b>Requested work</b><div>{q.scope}</div><b>Delivery impact</b><div>{q.timing}</div>
 {q.terms&&<><b>Assumptions</b><div>{q.terms}</div></>}
 <div className="quoteConsent">Please confirm the extra work, price and timing in writing before work begins. The current agreement remains unchanged until then.</div>
 <div className="quoteButtons"><button className="secondary" onClick={async()=>{try{await navigator.clipboard.writeText(message);tell('Quote copied.')}catch{tell('Could not copy. Download the PDF instead.')}}}><Copy/>Copy quote</button>
 <button className="secondary" disabled={busy} onClick={pdf}><FileDown/>{busy?'Preparing…':'Quote PDF'}</button></div>
 {status&&<p role="status">{status}</p>}
 </div></div>
}
export function SavedQuote({quote}:{quote:Quote}){
 const modal=useRef<HTMLDialogElement>(null)
 return <><button className="secondary mt-3" onClick={()=>modal.current?.showModal()}><ReceiptText/>View quote · {quote.fee}</button>
 <dialog className="quoteDialog savedQuote" aria-label="Saved change quote" ref={modal}>
 <div className="toolbar"><h2>Saved proposal</h2><button aria-label="Close quote" onClick={()=>modal.current?.close()}><X/></button></div>
 <Preview q={quote}/></dialog></>
}
type Props={p:Project,request:string,id?:string,conflicts:string[],save:(q:Quote)=>void}
export default function ChangeQuote({p,request,id,conflicts,save}:Props){
 const modal=useRef<HTMLDialogElement>(null)
 const demo=p.id==='sample'&&id==='c'
 const plan=p.estimate
 const [inputs,set]=useState({
  scope:demo?'Replace the booking request form with live availability and instant booking.':request,
  hours:demo?'8':plan?.extras['change:'+id]?.hours??'',rate:demo?'1500':plan?.rate??'',
  buffer:demo?'10':String(plan?.buffer??0),capacity:'6',currency:plan?.currency??'INR',
  original:demo?'26400':'',due:demo?'2027-01-15':'',
  terms:demo?'One shared calendar. The salon provides access before development starts.':''
 })
 const [open,show]=useState(false)
 const [createdAt,stamp]=useState('')

 function edit(key:keyof typeof inputs,value:string){
  set({...inputs,[key]:value})
 }
 const costs=quoteNumbers(inputs)
 const money=(cents:number)=>inputs.currency+' '+(cents/100).toLocaleString(inputs.currency==='INR'?'en-IN':'en-US',{minimumFractionDigits:2,maximumFractionDigits:2})
 const quote:Quote=costs&&inputs.scope.trim()?{name:p.name,scope:inputs.scope.trim(),fee:money(costs.fee),
  total:costs.total===null?'':money(costs.total),timing:costs.timing,version:p.versions.at(-1)!.number,terms:inputs.terms.trim(),createdAt}:null
 function field(key:keyof typeof inputs,label:string,placeholder=''){
  return <label>{label}<input type={key==='due'?'date':'text'} inputMode={key==='due'?undefined:'decimal'} placeholder={placeholder} value={inputs[key]} onChange={e=>edit(key,e.target.value)}/></label>
 }
 return <><button className="secondary" onClick={()=>{stamp(new Date().toISOString());show(true);modal.current?.showModal()}}><ReceiptText/>Create quote</button>
 <dialog className="quoteDialog" aria-label="Change quote" ref={modal} onClose={()=>show(false)}>
 {open&&<><div className="toolbar"><h2>Quote this change</h2><button aria-label="Close quote" onClick={()=>modal.current?.close()}><X/></button></div>
 <div className="quoteGrid"><div className="quoteFields">
 <p>{demo?'Sample figures. Edit them to try another scenario. ':''}Only the preview goes into the PDF. Review the wording before sharing.</p>
 {conflicts.length>0&&<div className="quoteWarn">Currently excluded · {conflicts.join(', ')}</div>}
 <label>Proposed work<textarea maxLength={6000} value={inputs.scope} onChange={e=>edit('scope',e.target.value)}/></label>
 <div className="quoteInputs">
 <label>Currency<select value={inputs.currency} onChange={e=>edit('currency',e.target.value)}>{['INR','USD','EUR','GBP'].map(c=><option key={c}>{c}</option>)}</select></label>
 {field('rate','Hourly rate')}{field('hours','Extra hours')}{field('capacity','Hours per workday')}{field('buffer','Buffer (%)')}{field('original','Original fee','Optional')}
 </div>
 {field('due','Current delivery date (optional)')}
 <label>Client assumptions<textarea value={inputs.terms} maxLength={1200} onChange={e=>edit('terms',e.target.value)}/></label>
 <p>Buffer applies to cost and effort. Extra days round up and start after the current deadline. Rates and hours stay private.</p>
 </div>
 <div>{quote?<Preview key={JSON.stringify(quote)} q={quote}/>:<div className="quoteEmpty">Describe the work and enter a positive rate, up to 10,000 extra hours, 0.25–24 hours per day and a whole buffer of 0–50%. Use at most two decimal places for amounts.</div>}
 <button className="primary saveQuote" disabled={!quote} onClick={()=>{if(quote){modal.current?.close();save(quote)}}}>Save quote as pending</button>
 <p>{demo?'Saving creates an editable copy. ':''}Nothing is sent or approved.</p></div></div></>}
 </dialog></>
}

