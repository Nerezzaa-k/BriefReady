import type {Project} from './project'

type Finding=Project['findings'][number]
export const dimensions=[
 ['Scope','The deliverables set the boundary for the quote.','What exactly should we deliver, and what is outside this phase?'],
 ['Features','Different behaviours can change implementation time.','What should people be able to do at launch?'],
 ['Timeline','A fixed date determines what can fit in the first release.','What is the target delivery date?'],
 ['Budget','A spending limit helps separate essentials from optional work.','What budget range is approved?'],
 ['Technology','Platform and hosting constraints can limit implementation choices.','Are there platform or hosting requirements?'],
 ['Content','Missing copy or visuals can delay handover.','Which text, images and brand files are ready?'],
 ['Acceptance','Clear acceptance criteria reduce disputes over revisions.','How will we decide that the work is complete?'],
 ['Responsibilities','Unassigned work can hold up delivery.','Who will provide inputs and handle feedback?']
] as const

function categories(f:Finding):number[]{
 const text=f.label+' '+(f.evidence?.quote??'')
 if(f.type==='date')return [2]
 if(f.type==='deliverable')return [0]
 if(f.type==='feature')return [1]
 if(f.type==='responsibility')return /copy|assets?|photos?|content|images?|logo|text|writing|कंटेंट|कॉपी|फोटो|सामग्री/i.test(text)?[5,7]:[7]
 if(/budget|pricing|₹|\$|£|€|बजट/i.test(text))return [3]
 if(/approval|acceptance|sign[- ]off|done when|मंजूरी/i.test(text))return [6]
 if(/assets ready|content ready|सामग्री/i.test(text))return [5]
 if(/\b(pages?|screens?|revisions?|words?|seconds?|MB)\b/i.test(f.evidence?.quote??''))return [0]
 if(/platform|hosting|technology|wordpress|shopify|webflow|figma|wix|woocommerce|next\.js|react|squarespace|framer/i.test(text))return [4]
 return [0]
}

export function auditProject(p:Pick<Project,'findings'|'questions'>){
 const rows=p.findings.map((f,i)=>{
  const q=p.questions.find(q=>q.findingId===f.id)
  const answer=q?.answer.trim()??''
  const status=answer?'confirmed':f.status
  return {f,status,answer,question:q?.text,areas:categories(f),ref:'REQ-'+String(i+1).padStart(3,'0')}
 })
 const areas=dimensions.map(([name,why,ask],i)=>{
  const entries=rows.filter(r=>r.areas.includes(i))
  const active=entries.filter(r=>r.status!=='excluded')
  const pending=active.find(r=>r.status==='unclear')??active.find(r=>r.status==='missing')
  const status=pending?.status??(active.length?'confirmed':'missing')
  const blocker=status!=='confirmed'&&[0,1,2,3,6].includes(i)
  const prompt=pending?.f.label.endsWith('?')?pending.f.label:
   pending?.f.label.includes('Visual style')?'Which examples show the visual style you want?':
   pending?.f.type==='feature'&&pending.f.evidence?'What should “'+pending.f.evidence.quote+'” let users do?':ask
  return {name,why,ask:pending?.question||prompt,status,entries,blocker,pending}
 })
 const confirmed=areas.filter(a=>a.status==='confirmed').length
 const blockers=areas.filter(a=>a.blocker)
 return {rows,areas,confirmed,blockers,percent:Math.round(100*confirmed/areas.length)}
}
