import type {Project,Plan} from './project'
export const axes=['Scope','Timing','Budget','Ownership','Sign-off']
export const levels=['Clear','Low','Medium','High']
export type Risk={key:string,axis:number,rank:number,title:string,reason:string,question?:string,tab:number}

export function assess(p:Project){
 const risks:Risk[]=[]
 for(const f of p.findings){
  const q=p.questions.find(x=>x.findingId===f.id)
  if(q?.answer||f.status==='confirmed'||f.status==='excluded')continue
  const label=f.label.toLowerCase()
  const axis=f.type==='date'?1:/budget|pricing/.test(label)?2:f.type==='responsibility'?3:/approval|sign.off/.test(label)?4:0
  const conflict=f.evolution==='conflict'||label.includes('conflict')
  const rank=conflict||axis===1||axis===2||['feature','deliverable'].includes(f.type)||q?.priceImpact==='high'?3:
    label.includes('style')||q?.priceImpact==='low'?1:2
  const reason=conflict?'Conflicting instructions need a decision.':
   f.evolution==='deferred'?'Keep this out of the current release until confirmed.':
   [rank===1?'Ask for a reference to limit revisions.':'Confirm the boundaries before estimating effort.',
    'Agree on an exact delivery date before scheduling.',
    'Confirm the spending limit before quoting.',
    'Assign ownership to avoid waiting for inputs.',
    'Agree on acceptance criteria to limit rework.'][axis]
  risks.push({key:'finding:'+f.id,axis,rank,title:q?.text||[f.label,f.evidence?.quote].filter(Boolean).join(' · '),reason,question:q?.id,tab:q?2:0})
 }
 for(const c of p.changes.filter(c=>c.status==='pending')){
  const title=p.sources.find(s=>s.id===c.sourceId)?.text||'Pending change'
  risks.push({key:'change:'+c.id,axis:0,rank:3,title,reason:c.conflicts?.length?'Conflicts with an exclusion. Review before quoting.':
    'Pending change · '+c.affectedTaskIds.length+' linked task'+(c.affectedTaskIds.length===1?'':'s')+'. Check extra work before accepting.',tab:4})
 }
 for(const [i,note] of (p.draft?.reviewNotes??[]).entries()){
  risks.push({key:'note:'+i+':'+note,axis:0,rank:3,title:note,reason:'Accepted change awaiting draft review.',tab:3})
 }
 if(!p.draft?.reviewNotes?.length)for(const t of p.draft?.tasks??[]){
  if(t.status==='needs_review')risks.push({key:'review:'+t.id,axis:0,rank:3,title:t.text,reason:'Recheck the task after a scope change.',tab:3})
 }
 const scores=axes.map((_,i)=>risks.reduce((n,r)=>r.axis===i?Math.max(n,r.rank):n,0))
 return {risks:risks.sort((a,b)=>b.rank-a.rank),scores}
}

export function taskKey(t:{id:string,text:string}){return JSON.stringify([t.id,t.text])}
export function calculate(plan:Plan,tasks:{id:string,text:string}[],risks:Risk[]){
 const units=(s?:string)=>Math.round((Number(s)||0)*100)
 const effort=tasks.map(t=>plan.hours[taskKey(t)])
 const enabled=risks.map(r=>plan.extras[r.key]).filter(x=>x?.on)
 const hours=effort.reduce((n,s)=>n+units(s),0)
 const added=enabled.reduce((n,x)=>n+units(x.hours),0)
 const rate=units(plan.rate)
 // Round once at the end, including for fractional hours and rates.
 const price=(time:number)=>Number((BigInt(time)*BigInt(rate)*BigInt(100+plan.buffer)+BigInt(5000))/BigInt(10000))
 const base=price(hours),total=price(hours+added)
 const blank=(s?:string)=>!s||s==='.'
 const partial=!tasks.length||!rate||effort.some(blank)||enabled.some(x=>blank(x.hours))
 const gap=blank(plan.budget)?null:units(plan.budget)-total
 return {base,total,delta:total-base,hours:hours/100,added:added/100,partial,gap}
}
