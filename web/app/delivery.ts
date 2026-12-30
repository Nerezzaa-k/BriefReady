import type {DeliveryItem} from './project'
import type {Brief} from './workflow'

export function dependsOn(rows:DeliveryItem[],from:string,target:string){
 const byId=new Map(rows.map(r=>[r.id,r]))
 const pending=[from],seen=new Set<string>()
 while(pending.length){
  const id=pending.pop()!
  if(id===target)return true
  if(seen.has(id))continue
  seen.add(id)
  for(const dependency of byId.get(id)?.requires??[])pending.push(dependency)
 }
 return false
}

export function blockers(rows:DeliveryItem[],row:DeliveryItem){
 return rows.filter(r=>row.requires.includes(r.id)&&r.state!=='Completed')
}

// A reopened prerequisite invalidates completion downstream, but preserves assignments.
export function reconcile(rows:DeliveryItem[]){
 const done=new Set(rows.filter(r=>r.state==='Completed').map(r=>r.id))
 let changed=true
 while(changed){
  changed=false
  for(const r of rows){
   if(done.has(r.id)&&r.requires.some(id=>!done.has(id))){
    done.delete(r.id);changed=true
   }
  }
 }
 return rows.map(r=>r.state!=='Pending'&&r.requires.some(id=>!done.has(id))?
  {...r,state:'Pending' as const,finished:null}:r)
}

export function deliveryFor(brief:Brief,existing:DeliveryItem[]=[],previous?:Brief):DeliveryItem[]{
 const tasks=new Set(brief.tasks.map(t=>t.id))
 const old=new Map(existing.map(r=>[r.id,r]))
 const rows:DeliveryItem[]=brief.tasks.map(task=>{
  const before=previous?.tasks.find(t=>t.id===task.id)
  const prior=old.get(task.id)
  const reset=!prior||previous&&(!before||before.text!==task.text||!!before.functional!==!!task.functional)
  return {id:task.id,owner:prior?.owner??'',requires:[...new Set(prior?.requires.filter(id=>tasks.has(id))??[])],
   state:reset?'Pending':prior.state,proof:reset?'':prior.proof,finished:reset?null:prior.finished}
 })
 // Drop cyclic links in imported data instead of leaving permanently blocked tasks.
 for(const row of rows)row.requires=row.requires.filter(id=>!dependsOn(rows,id,row.id))
 return reconcile(rows)
}
