import {z} from 'zod'
const id=z.string().min(1)
const evidence=z.object({sourceId:id,start:z.number().int().nonnegative(),end:z.number().int().positive(),quote:id})
const task=z.object({id,text:id,status:z.enum(['active','needs_review']),evidence:z.array(evidence).min(1)})
const brief=z.object({number:z.number().int().positive(),tasks:z.array(task),outOfScope:z.array(id),unresolved:z.array(id),createdAt:z.iso.datetime({offset:true}),details:z.array(id).optional(),responsibilities:z.array(id).optional(),replies:z.array(id).optional(),reviewNotes:z.array(id).optional()})
export const schema=z.object({
 id,name:id.max(70),
 sources:z.array(z.object({id,kind:z.enum(['message','manual','reply']),text:z.string()})).min(1),
 findings:z.array(z.object({id,label:id,type:z.enum(['deliverable','feature','constraint','date','responsibility']),status:z.enum(['confirmed','unclear','missing']),evidence:evidence.nullable()})),
 questions:z.array(z.object({id,findingId:id,text:z.string(),priceImpact:z.enum(['high','medium','low']),answer:z.string(),draft:z.string().optional()})),
 versions:z.array(brief),draft:brief.nullish(),
 changes:z.array(z.object({id,sourceId:id,affectedTaskIds:z.array(id),version:z.number().int().positive().optional(),questions:z.array(id).optional(),conflicts:z.array(id).optional(),status:z.enum(['pending','accepted','rejected'])}))
}).refine(p=>{
 const sources=new Map(p.sources.map(s=>[s.id,Array.from(s.text)]))
 const check=(e:z.infer<typeof evidence>)=>{
   const t=sources.get(e.sourceId)
   return t && e.end<=t.length && t.slice(e.start,e.end).join('')===e.quote
 }
 return sources.size===p.sources.length && p.sources[0].kind==='message' &&
 p.findings.every(f=>f.evidence?check(f.evidence):f.status==='missing') &&
 [...p.versions,...(p.draft?[p.draft]:[])].every(v=>v.tasks.every(t=>t.evidence.every(check))) &&
 p.questions.every(q=>p.findings.some(f=>f.id===q.findingId)) &&
 p.changes.every(c=>sources.has(c.sourceId)&&c.affectedTaskIds.every(i=>p.versions.some(v=>v.tasks.some(t=>t.id===i))))
})
export type Project=z.infer<typeof schema>
export function blank(name:string):Project{
 return {id:crypto.randomUUID(),name,sources:[{id:'message',kind:'message',text:''}],findings:[],questions:[],versions:[],changes:[]}
}
