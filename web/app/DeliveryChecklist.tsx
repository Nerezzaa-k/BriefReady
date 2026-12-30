'use client'
import {useState} from 'react'
import {Check,ChevronDown,ClipboardList,LockKeyhole,RotateCcw,UserRound} from 'lucide-react'
import {blockers,deliveryFor,dependsOn,reconcile} from './delivery'
import {origin,type Brief,type Props} from './workflow'
import type {DeliveryItem} from './project'
import './delivery.css'

type State=DeliveryItem['state']
const states:State[]=['Pending','In progress','Completed']
export default function DeliveryChecklist({p,update,version,latest}:{p:Props['p'],update:Props['update'],version:Brief,latest:boolean}){
 const sample=p.id==='sample'
 const [trial,setTrial]=useState<DeliveryItem[]>([])
 const [expanded,expand]=useState('')
 const [filter,select]=useState('All tasks')
 const [notice,say]=useState('')
 const preview=!p.versions.length
 const locked=preview||!latest
 const rows=deliveryFor(version,sample?trial:p.delivery?.[version.number])
 const done=rows.filter(r=>r.state==='Completed').length
 const percent=rows.length?Math.round(100*done/rows.length):0
 const blocked=rows.filter(r=>blockers(rows,r).length)
 const visible=rows.filter(r=>filter==='All tasks'||r.state===filter||filter==='Blocked'&&blocked.includes(r))
 const task=(id:string)=>version.tasks.find(t=>t.id===id)!
 function change(r:DeliveryItem,patch:Partial<DeliveryItem>){
  if(locked)return
  const next={...r,...patch}
  if(next.requires.some(id=>dependsOn(rows,id,r.id)))return
  if(patch.state&&patch.state!=='Pending'&&blockers(rows,next).length)return
  if(patch.state)next.finished=patch.state==='Completed'?new Date().toISOString():null
  const proposed=rows.map(v=>v===r?next:v)
  const updated=reconcile(proposed)
  const reopened=updated.filter((v,i)=>v.state!==proposed[i].state)
  if(reopened.length&&!confirm('This will move '+reopened.length+' dependent task(s) back to Pending. Continue?'))return
  if(sample)setTrial(updated)
  else update({...p,delivery:{...p.delivery,[version.number]:updated}})
  say(reopened.length?'Dependent tasks reopened.':patch.state?task(r.id).text+' · '+patch.state:'')
 }
 return <section className="delivery" aria-label="Delivery checklist">
  <div className="deliveryHead">
   <h2><ClipboardList/>Delivery checklist</h2>
   <div className="deliveryTools">
    {sample&&<button onClick={()=>{setTrial([]);expand('');select('All tasks');say('')}}><RotateCcw/>Reset sample</button>}
    <select aria-label="Filter deliverables" value={filter} onChange={e=>select(e.target.value)}>
     {['All tasks',...states,'Blocked'].map(s=><option key={s}>{s}</option>)}
    </select>
   </div>
  </div>
  <div className="deliveryMeta">{sample?'Interactive sample · Changes reset when you leave this screen.':preview?'Draft preview · Approve this brief to start tracking delivery.':
   'Approved scope · Version '+version.number+(latest?' · Internal tracking stays out of client exports.':' · Read-only history')}</div>
  {rows.length>0&&<div className="deliveryMeter">
   <strong>{percent}%</strong><progress aria-label="Delivery completion" max={rows.length} value={done}/>
   <span>{done} of {rows.length} complete · {blocked.length} blocked</span>
  </div>}
  {visible.map(r=>{
   const t=task(r.id),waiting=blockers(rows,r),show=expanded===r.id
   const complete=r.state==='Completed'
   return <div key={r.id} className="deliveryLine">
    <div className="deliveryMain">
     <button className="deliveryTick" aria-label={'Complete '+t.text} aria-pressed={complete}
      disabled={locked||!!waiting.length} onClick={()=>change(r,{state:complete?'Pending':'Completed'})}>{complete&&<Check/>}</button>
     <button className="deliveryName" aria-label={'Task details for '+t.text} aria-expanded={show} onClick={()=>expand(show?'':r.id)}>
      <span><b>{String(version.tasks.indexOf(t)+1).padStart(2,'0')}</b> {t.text}{!!waiting.length&&<small><LockKeyhole/>Waiting for {waiting.map(d=>task(d.id).text).join(', ')}</small>}</span>
      <ChevronDown/>
     </button>
     <button className="deliveryOwner" disabled={locked} aria-label={'Assign '+t.text} onClick={()=>{
      expand(r.id);requestAnimationFrame(()=>document.getElementById('owner-'+r.id)?.focus())
     }}><UserRound/><span>{r.owner.trim()||'Unassigned'}</span></button>
     <select className="deliveryState" data-phase={waiting.length?'Blocked':r.state} aria-label={'Status for '+t.text} disabled={locked||!!waiting.length}
      value={r.state} onChange={e=>change(r,{state:e.target.value as State})}>
      {states.map(s=><option key={s}>{s}</option>)}
     </select>
    </div>
    {show&&<div className="deliveryDetail">
     <div className="deliverySource"><strong>{origin(p,t)}</strong> {t.evidence.map(e=>'“'+e.quote+'”').join(' / ')}</div>
     <div>
      <label>Task owner<input id={'owner-'+r.id} disabled={locked} placeholder="Name or role" maxLength={90} value={r.owner}
       onChange={e=>change(r,{owner:e.target.value})}/></label>
      <fieldset disabled={locked}><legend>Depends on</legend>
       {rows.length===1&&<p>No other tasks in this version.</p>}
       {rows.filter(v=>v!==r).map(v=>{
        const cycle=dependsOn(rows,v.id,r.id)
        return <label key={v.id}><input type="checkbox" disabled={cycle} checked={r.requires.includes(v.id)}
         onChange={e=>change(r,{requires:e.target.checked?[...r.requires,v.id]:r.requires.filter(id=>id!==v.id)})}/>
         <span>{task(v.id).text}{cycle?' · Would create a loop':''}</span></label>
       })}
      </fieldset>
     </div>
     <div><label>Completion evidence<textarea placeholder="Record a test result, handover note or proof link" maxLength={1000} value={r.proof}
      disabled={locked} onChange={e=>change(r,{proof:e.target.value})}/></label>
      {complete&&r.finished&&<small>Completed {new Date(r.finished).toLocaleString()}</small>}
     </div>
    </div>}
   </div>
  })}
  {!visible.length&&<p>{rows.length?'No tasks match this filter.':'Add deliverables or functional requirements to the brief to track them here.'}</p>}
  <span className="sr-only" aria-live="polite">{notice}</span>
 </section>
}
