import type {Brief,Task} from './workflow'

export type State='Added'|'Removed'|'Edited'|'Unchanged'
type Side={text:string,task?:Task}
export type Delta={section:string,state:State,left?:Side,right?:Side}
const sections={overview:'Project overview',objectives:'Business objectives',audience:'Target audience',quality:'Non-functional requirements',technology:'Technology and hosting',deadline:'Timeline and deadlines',budget:'Budget',payments:'Payment milestones',criteria:'Acceptance criteria',signoff:'Definition of done',responsibilities:'Client responsibilities',details:'Confirmed details',outOfScope:'Out of scope',unresolved:'To be confirmed',replies:'Approved replies',reviewNotes:'Review notes'} as const
function same(a:Task,b:Task){
 return !!a.functional===!!b.functional&&a.text===b.text&&a.status===b.status&&a.evidence.length===b.evidence.length&&a.evidence.every((e,i)=>{
  const f=b.evidence[i]
  return e.sourceId===f.sourceId&&e.quote===f.quote&&e.start===f.start&&e.end===f.end
 })
}

// A task keeps its ID through edits. Other sections only store strings.
// Consume each exact match once so duplicates and reordering are handled independently.
export function compare(a:Brief,b:Brief){
 const rows:Delta[]=[]
 const section='Deliverables'
 const tasks=b.tasks.slice()
 for(const old of a.tasks){
  const index=tasks.findIndex(t=>t.id===old.id)
  const next=index<0?undefined:tasks.splice(index,1)[0]
  rows.push({section:old.functional?'Functional requirements':section,left:{text:old.text,task:old},right:next&&{text:next.text,task:next},
   state:!next?'Removed':same(old,next)?'Unchanged':'Edited'})
 }
 for(const task of tasks)rows.push({section:task.functional?'Functional requirements':section,state:'Added',right:{text:task.text,task}})
 for(const key of Object.keys(sections) as (keyof typeof sections)[]){
  const section=sections[key]
  const pool=b[key]?.slice()??[]
  for(const text of a[key]??[]){
   const idx=pool.indexOf(text)
   if(idx<0)rows.push({section,state:'Removed',left:{text}})
   else{
    pool.splice(idx,1)
    rows.push({section,state:'Unchanged',left:{text},right:{text}})
   }
  }
  for(const text of pool)rows.push({section,state:'Added',right:{text}})
 }
 return rows
}

