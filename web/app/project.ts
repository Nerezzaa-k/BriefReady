import {z} from 'zod'
const id=z.string().min(1)
const timestamp=z.iso.datetime({offset:true}).nullish()
const quote=z.object({
 name:id.max(70),scope:id.max(6000),fee:id.max(50),total:z.string().max(50),timing:id.max(200),
 version:z.number().int().positive(),createdAt:z.iso.datetime({offset:true}),terms:z.string().max(1200)
})
export type Quote=z.infer<typeof quote>
const decision=z.object({quote:quote.nullish(),decidedAt:timestamp,affectedTaskIds:z.array(id),version:z.number().int().positive().optional(),questions:z.array(id).optional(),conflicts:z.array(id).optional(),status:z.enum(['pending','accepted','rejected'])})
const amount=z.string().regex(/^\d{0,7}(?:\.\d{0,2})?$/)
const plan=z.object({
 currency:z.enum(['INR','USD','EUR','GBP']),rate:amount,budget:amount,buffer:z.number().int().min(0).max(50),
 hours:z.record(id,amount),extras:z.record(id,z.object({hours:amount,on:z.boolean()}))
})
export type Plan=z.infer<typeof plan>
const evidence=z.object({sourceId:id,start:z.number().int().nonnegative(),end:z.number().int().positive(),quote:id})
const task=z.object({functional:z.boolean().optional(),id,text:id,status:z.enum(['active','needs_review']),evidence:z.array(evidence).min(1)})
const brief=z.object({
 overview:z.array(id).optional(),
 objectives:z.array(id).optional(),
 audience:z.array(id).optional(),
 quality:z.array(id).optional(),
 technology:z.array(id).optional(),
 deadline:z.array(id).optional(),
 budget:z.array(id).optional(),
 payments:z.array(id).optional(),
 criteria:z.array(id).optional(),
 signoff:z.array(id).optional(),
 number:z.number().int().positive(),tasks:z.array(task),outOfScope:z.array(id),unresolved:z.array(id),createdAt:z.iso.datetime({offset:true}),details:z.array(id).optional(),responsibilities:z.array(id).optional(),replies:z.array(id).optional(),reviewNotes:z.array(id).optional()})
const deliveryItem=z.object({
 id,state:z.enum(['Pending','In progress','Completed']),owner:z.string().max(90),
 requires:z.array(id),proof:z.string().max(1000),finished:timestamp
})
export type DeliveryItem=z.infer<typeof deliveryItem>
export const schema=z.object({
 delivery:z.record(z.string(),z.array(deliveryItem)).optional(),
 id,name:id.max(70),
 reviewedAt:timestamp,
 analysis:z.enum(['semantic','rules']).nullish(),
 estimate:plan.optional(),
 sources:z.array(z.object({id,kind:z.enum(['message','manual','reply']),text:z.string()})).min(1),
 findings:z.array(z.object({id,label:id,type:z.enum(['deliverable','feature','constraint','date','responsibility']),status:z.enum(['confirmed','unclear','missing','excluded']),evidence:evidence.nullable(),history:z.array(evidence).optional(),evolution:z.enum(['added','updated','repeated','conflict','deferred']).nullish()})),
 questions:z.array(z.object({id,findingId:id,text:z.string(),priceImpact:z.enum(['high','medium','low']),answer:z.string(),draft:z.string().optional(),approvedAt:timestamp,disposition:z.enum(['clarify','rejected']).nullish()})),
 versions:z.array(brief),draft:brief.nullish(),
 changes:z.array(decision.extend({id,sourceId:id,prior:z.array(decision).optional()}))
}).refine(p=>{
 const sources=new Map(p.sources.map(s=>[s.id,Array.from(s.text)]))
 const check=(e:z.infer<typeof evidence>)=>{
   const t=sources.get(e.sourceId)
   return t && e.end<=t.length && t.slice(e.start,e.end).join('')===e.quote
 }
 return sources.size===p.sources.length && p.sources[0].kind==='message' &&
 p.findings.every(f=>(f.evidence?check(f.evidence):f.status==='missing') && (!f.history||f.history.every(check))) &&
 [...p.versions,...(p.draft?[p.draft]:[])].every(v=>v.tasks.every(t=>t.evidence.every(check))) &&
 p.questions.every(q=>p.findings.some(f=>f.id===q.findingId)) &&
 p.changes.every(c=>sources.has(c.sourceId)&&c.affectedTaskIds.every(i=>p.versions.some(v=>v.tasks.some(t=>t.id===i))))
})
export type Project=z.infer<typeof schema>
export function blank(name:string):Project{
 return {id:crypto.randomUUID(),name,sources:[{id:'message',kind:'message',text:''}],findings:[],questions:[],versions:[],changes:[]}
}
