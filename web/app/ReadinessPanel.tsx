import {CheckCircle2,CircleDashed,HelpCircle,ArrowRight,X} from 'lucide-react'
import type {auditProject} from './readiness'
import './readiness.css'

type Audit=ReturnType<typeof auditProject>
export default function ReadinessPanel({audit,active,choose}:{audit:Audit,active:number,choose:(index:number)=>void}){
 const {areas,percent,confirmed,blockers}=audit
 const next=blockers[0]??areas.find(a=>a.status!=='confirmed')
 const area=areas[active]
 return <section className="auditPanel" aria-label="Brief readiness">
  <div className="auditSummary">
   <div className="auditRing" style={{background:'conic-gradient(var(--mint) '+percent+'%,var(--rule) 0)'}}>
    <strong>{percent}%</strong>
   </div>
   <div><h2>Brief readiness</h2>
    <div aria-live="polite">{confirmed} of 8 confirmed · <b>{blockers.length} blocker{blockers.length===1?'':'s'}</b></div>
    {next?<button className="auditNext" onClick={()=>choose(areas.indexOf(next))}>Clarify {next.name.toLowerCase()} <ArrowRight/></button>:<span>Review before sign-off</span>}
   </div>
  </div>
  <div className="auditGrid" role="group" aria-label="Filter findings by dimension">
   {areas.map((a,i)=>{
    const Icon=a.status==='confirmed'?CheckCircle2:a.status==='unclear'?HelpCircle:CircleDashed
    return <button key={a.name} data-state={a.status} aria-pressed={active===i} onClick={()=>choose(active===i?-1:i)}>
     <Icon/><span>{a.name}<small>{a.status}</small></span>
    </button>
   })}
  </div>
  {area&&<div className="auditDetail">
   <div><strong>{area.name}{area.blocker?' · Blocker':''}</strong> {area.why}
    {area.status!=='confirmed'&&<div className="auditAsk">{area.ask}</div>}
   </div>
   <button onClick={()=>choose(-1)}><X/>Clear filter</button>
  </div>}
  <details className="auditHelp"><summary>How is this scored?</summary>
   Each dimension counts once. It needs at least one confirmed finding or approved reply and no open items. Exclusions alone don’t confirm a dimension. An asset commitment can cover both content and ownership. Unresolved scope, features, timeline, budget or acceptance block a firm quote. This measures the request and approved answers, not project progress.
  </details>
 </section>
}
