'use client'
import {useState,useRef,useEffect} from 'react'
import {Database,FileDown,Link2,RefreshCw,X,ArrowUpRight,Copy} from 'lucide-react'
import {schema,Project} from './project'
import {post,Brief} from './workflow'

function secret(){
 return Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('')
}
function owner(){
 const id=localStorage.getItem('briefready.owner')||secret()
 localStorage.setItem('briefready.owner',id)
 return id
}

export function PdfButton({name,b,approved}:{name:string,b:Brief,approved:boolean}){
 const modal=useRef<HTMLDialogElement>(null)
 const [busy,wait]=useState(false),[error,warn]=useState('')
 const [evidence,include]=useState(false)
 async function download(){
  wait(true);warn('')
  try{
   const res=await fetch('/api/pdf',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({name,brief:b,approved,evidence}),signal:AbortSignal.timeout(30000)})
   if(!res.ok||!res.headers.get('content-type')?.includes('application/pdf'))throw Error()
   const a=document.createElement('a')
   a.href=URL.createObjectURL(await res.blob())
   a.download='BriefReady-'+name.replace(/[^a-zA-Z0-9-]+/g,'-')+'-'+(approved?'v'+b.number:'draft')+'.pdf'
   a.click();setTimeout(()=>URL.revokeObjectURL(a.href),15000);modal.current?.close()
  }catch{warn('PDF unavailable. Check the API and try again.')}finally{wait(false)}
 }
 return <><button className="secondary" onClick={()=>{warn('');modal.current?.showModal()}}><FileDown/>Export PDF</button>
 <dialog ref={modal} aria-label="Export PDF"><h2>Export PDF<button aria-label="Close" onClick={()=>modal.current?.close()}><X/></button></h2>
 <h3>{name} · {approved?'Approved version '+b.number:'Working draft'}</h3>
 <p>{b.tasks.length} deliverables · {b.unresolved.length} open items. Check the brief and approved replies for private details before sharing.</p>
 <label className="consent"><input type="checkbox" checked={evidence} onChange={e=>include(e.target.checked)}/>Include task source quotes</label>
 <button className="primary mt-4" disabled={busy} onClick={download}>{busy?'Preparing…':'Download PDF'}</button>
 {error&&<p role="alert">{error}</p>}</dialog></>
}

type Snapshot={title:string,project:string,saved:number}
export function Backups({p,restore,temporary}:{p:Project,restore:(p:Project)=>void,temporary:boolean}){
 const ref=useRef<HTMLDialogElement>(null)
 const [rows,list]=useState<Snapshot[]>([]),[note,say]=useState(''),[busy,wait]=useState(false)
 async function run(action:string,id=p.id){
  wait(true);say('')
  try{
   const data=await post('backup',{owner:owner(),project:id,action,data:action==='save'?p:undefined})
   if(action==='restore'){
    const copy=schema.parse(data)
    restore({...copy,id:crypto.randomUUID(),name:copy.name.slice(0,58)+' (restored)'})
    ref.current?.close()
   }else{list(data);if(action==='save')say('Backup saved.');if(action==='delete')say('Backup deleted.')}
  }catch{say('Database unavailable. Check browser storage, the API and the 2 MB project limit.')}finally{wait(false)}
 }
 return <><button className="secondary" title="Database backups" aria-label="Database backups" onClick={()=>{ref.current?.showModal();run('list')}}><Database/></button>
 <dialog ref={ref} aria-label="Database backups" className="backupBox"><h2>Database backups<button aria-label="Close" onClick={()=>ref.current?.close()}><X/></button></h2>
 <p>Save a full copy including original messages and versions in the project database. Saving replaces the last backup for this project. Restoring creates a separate project.</p>
 <p>Access depends on this browser’s local key. Keep a JSON export before clearing browser data.</p>
 {temporary||p.id==='sample'?<p>Only standard projects can be backed up.</p>:<button disabled={busy} className="primary mt-4" onClick={()=>run('save')}>Back up this project</button>}
 <p role="status">{busy?'Working…':note||(!rows.length?'No backups yet.':'')}</p>
 {rows.map(r=><div key={r.project} className="row"><strong>{r.title}</strong><p>{new Date(r.saved*1000).toLocaleString()}</p><div className="toolbar"><button disabled={busy} className="secondary" onClick={()=>run('restore',r.project)}>Restore copy</button><button disabled={busy} onClick={()=>{if(confirm('Delete this database backup?'))run('delete',r.project)}}>Delete backup</button></div></div>)}
 </dialog></>
}

export type Shared={questions:{id:string,text:string}[],answers:Record<string,string>,expires:number,matches:boolean}
export function Share({p,load,disabled,data,set}:{p:Project,load:(id:string,value:string)=>void,disabled:boolean,data:Shared|null,set:(data:Shared|null)=>void}){
 const ref=useRef<HTMLDialogElement>(null)
 const open=p.questions.filter(q=>!q.answer)
 const [ids,pick]=useState<string[]>([])
 const [link,url]=useState(''),[note,say]=useState(''),[busy,wait]=useState(false)
 const running=useRef(false)
 const key='briefready.link.'+p.id
 async function run(action:string,background=false){
  if(running.current)return
  running.current=true
  wait(true);if(!background)say('')
  try{
   const token=action==='create'?secret():localStorage.getItem(key)
   const result:Shared|null=await post('portal',{owner:owner(),action,token,project:p.id,
     ...(action==='create'?{title:p.name,questions:open.filter(q=>ids.includes(q.id)).map(({id,text})=>({id,text}))}:{})})
   set(result)
   if(action==='read'&&!result)say('The link expired or was revoked. Portal replies are no longer available.')
   if(result?.matches&&token){localStorage.setItem(key,token);url(location.origin+'/client#'+token)}
   else{localStorage.removeItem(key);url('')}
   if(action==='create')ref.current?.close()
   if(action==='revoke')say('Link revoked. Shared questions and replies removed from the database.')
  }catch{say('Could not refresh the portal. Counts may be outdated. Check storage and the API.')}finally{running.current=false;wait(false)}
 }
 useEffect(()=>{try{if(localStorage.getItem(key))run('read')}catch{say('Browser storage unavailable.')}},[key])
 useEffect(()=>{
  if(!data)return
  function refresh(){if(!document.hidden)run('read',true)}
  const timer=setInterval(refresh,20000)
  document.addEventListener('visibilitychange',refresh)
  return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',refresh)}
 },[data?.expires,key])
 const count=data?Object.keys(data.answers).length:0
 return <div className="sharing">
 <div className="toolbar"><h3><Link2/>Client portal</h3>
 {data?<button className="secondary" disabled={busy} onClick={()=>run('read')}><RefreshCw/>Check replies</button>:
 <button className="secondary" disabled={busy||!open.length} onClick={()=>{pick(open.slice(0,5).map(q=>q.id));say('');ref.current?.showModal()}}>Share questions</button>}</div>
 {!data?<p>Create a private link for selected questions.</p>:<>
 <p>{count} of {data.questions.length} answered · Expires {new Date(data.expires*1000).toLocaleDateString()}</p>
 {link&&<div className="linkTools"><a href={link} target="_blank" rel="noreferrer">Open portal <ArrowUpRight/></a>
 <button onClick={async()=>{try{await navigator.clipboard.writeText(link);say('Link copied.')}catch{say('Right-click Open portal to copy the link.')}}}><Copy/>Copy link</button></div>}
 <p>{['localhost','127.0.0.1','[::1]'].includes(location.hostname)?'Local preview · This link works on this computer only.':'Anyone with this link can view and answer the shared questions.'}</p>
 {data.questions.map(item=>{
  const answer=data.answers[item.id],q=open.find(v=>v.id===item.id)
  if(!answer)return null
  return <div className="incoming" key={item.id}><small>{item.text}</small><p>{answer}</p>
  {!q?<small>Already resolved</small>:q.text!==item.text?<small>Question edited. Verify the original before copying the answer.</small>:
  <button disabled={disabled} className="secondary" onClick={()=>{
   if(!q.draft||q.draft===answer||confirm('Replace the draft reply with this client answer?'))load(q.id,answer)
  }}>Use reply</button>}</div>
 })}
 <button disabled={busy} onClick={()=>{if(confirm('Revoke this link and erase its shared replies? Approved project records will remain.'))run('revoke')}}>Revoke link</button>
 </>}
 {note&&!ref.current?.open&&<p role="status">{note}</p>}
 <dialog ref={ref} aria-label="Share questions"><h2>Share questions<button aria-label="Close" disabled={busy} onClick={()=>ref.current?.close()}><X/></button></h2>
 <p>Anyone with the link can answer once per question for seven days. Only “{p.name}” and the selected questions are shared. Answers stay in the project database until revocation or expiry.</p>
 {open.map(q=><label className="consent" key={q.id}><input type="checkbox" checked={ids.includes(q.id)} onChange={e=>pick(e.target.checked?[...ids,q.id]:ids.filter(i=>i!==q.id))}/>{q.text}</label>)}
 <button className="primary mt-4" disabled={busy||!ids.length||ids.length>30} onClick={()=>run('create')}>Create link</button>
 {ids.length>30&&<p>Choose up to 30 questions.</p>}{note&&<p role="alert">{note}</p>}</dialog></div>
}
