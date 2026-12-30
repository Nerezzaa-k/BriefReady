import type {Project} from './project'
export type Brief=Project['versions'][number]
export type Task=Brief['tasks'][number]
export type Question=Project['questions'][number]
export type Props={p:Project,update:(p:Project)=>void,next:()=>void}
export type Proposal={action:'task'|'detail'|'responsibility'|'exclude'|'clarify',text:string,exclusion:string,responsibility:string}

export const briefFields={'overview': 'Project overview', 'objectives': 'Business objectives', 'audience': 'Target audience', 'quality': 'Non-functional requirements', 'technology': 'Technology and hosting', 'deadline': 'Timeline and deadlines', 'budget': 'Budget', 'payments': 'Payment milestones', 'criteria': 'Acceptance criteria', 'signoff': 'Definition of done'} as const
type DetailKey=keyof typeof briefFields|'details'
function detailKey(f:Project['findings'][number],text:string):DetailKey{
 if(f.type==='date')return 'deadline'
 if(/budget|pricing|बजट/i.test(f.label))return 'budget'
 if(/approval|acceptance|sign.off/i.test(f.label))
  return /approved by|sign.off by|done when|complete when|ready when/i.test(text)?'signoff':'criteria'
 if(/platform|hosting|technology/i.test(f.label)&&!/\b(pages?|screens?|revisions?|words?|seconds?|MB)\b/i.test(text))return 'technology'
 return 'details'
}

export function openItems(p:Project){
 return p.findings.filter(f=>!['confirmed','excluded'].includes(f.status)&&!p.questions.some(q=>q.findingId===f.id&&q.answer)).map(f=>f.evidence?f.label+' — '+f.evidence.quote:f.label)
}
export function draftOf(p:Project):Brief{
 const prev=p.versions.at(-1)
 if(p.draft)return p.draft
 if(prev)return {...prev,number:prev.number+1}
 const confirmed=p.findings.filter(f=>f.status==='confirmed'&&f.evidence)
 const sections:Partial<Record<DetailKey,string[]>>={}
 for(const f of confirmed){
  if(f.type!=='constraint'&&f.type!=='date')continue
  const quote=f.evidence!.quote
  const key=detailKey(f,quote)
  ;(sections[key]??=[]).push(key==='details'?f.label+' — '+quote:quote)
 }
 return {...sections,number:1,createdAt:new Date().toISOString(),
 tasks:confirmed.filter(f=>['deliverable','feature'].includes(f.type)).map(f=>({id:f.id,functional:f.type==='feature',text:f.evidence!.quote,status:'active',evidence:[f.evidence!]})),
 responsibilities:confirmed.filter(f=>f.type==='responsibility').map(f=>f.evidence!.quote),

 outOfScope:p.findings.filter(f=>f.status==='excluded'&&f.evidence).map(f=>f.evidence!.quote),unresolved:openItems(p),replies:[]}
}
export function sourceFor(kind:'manual'|'reply',text:string){
 const source={id:crypto.randomUUID(),kind,text}
 return {source,evidence:{sourceId:source.id,start:0,end:Array.from(text).length,quote:text}}
}
export function approve(p:Project,q:Question,proposal:Proposal){
 if(proposal.action==='clarify'||!q.draft?.trim())return p
 const answer=q.draft.trim()
 const {source,evidence}=sourceFor('reply',answer)
 const next={...p,sources:[...p.sources,source],questions:p.questions.map(item=>item.id===q.id?{...item,answer,draft:'',disposition:null,approvedAt:new Date().toISOString()}:item)}
 const d=draftOf(p)
 const draft={...d,unresolved:openItems(next),replies:[...d.replies??[],q.text+' — '+answer]}
 const finding=p.findings.find(f=>f.id===q.findingId)!
 const {action,text,exclusion,responsibility}=proposal
 if(action==='task')draft.tasks=[...d.tasks,{functional:finding.type==='feature',id:crypto.randomUUID(),text,evidence:[evidence],status:'active'}]
 if(action==='responsibility'||responsibility)draft.responsibilities=[...d.responsibilities??[],responsibility||text]
 if(action==='exclude'||exclusion)draft.outOfScope=[...d.outOfScope,exclusion||text]
 if(action==='detail'){
   const key=detailKey(finding,text)
   draft[key]=[...d[key]??[],key==='details'?q.text+' — '+text:'Approved reply · '+answer]
 }
 return {...next,draft}
}
export function origin(p:Project,task:Task){
 const kinds=task.evidence.map(e=>p.sources.find(s=>s.id===e.sourceId)?.kind)
 const numbered=task.evidence[0]?.sourceId.match(/^message-(\d+)$/)
 if(numbered)return 'Client message '+numbered[1]
 return kinds.includes('manual')?'Manual':kinds.includes('reply')?'Approved reply':'Client message'
}
export function markdown(p:Project,b:Brief,version:string){
 const clean=(s:string)=>s.replace(/[\r\n]+/g,' ').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replace(/([\[\]*_`])/g,'\\$1')
 const list=(a?:string[],empty='None recorded')=>a?.length?a.map(t=>'- '+clean(t)).join('\n'):empty
 const fields=Object.entries(briefFields).map(([key,title])=>'## '+title+'\n\n'+list(b[key as keyof typeof briefFields],'To be confirmed'))
 const tasks=(functional:boolean)=>b.tasks.filter(t=>!!t.functional===functional).map(t=>'- [ ] '+(t.status==='needs_review'?'[Needs review] ':'')+clean(t.text)+' ('+origin(p,t)+')\n  - Evidence: '+t.evidence.map(e=>'“'+clean(e.quote)+'”').join(' / ')).join('\n')||'To be confirmed'
 return ['# '+clean(p.name)+' — '+version,...fields.slice(0,3),'## Deliverables',tasks(false),'## Functional requirements',tasks(true),...fields.slice(3),
 '## Client responsibilities',list(b.responsibilities,'To be confirmed'),'## Confirmed details',list(b.details),
 ...(b.reviewNotes?.length?['## Changes needing review',list(b.reviewNotes)]:[]),'## Approved replies',list(b.replies),'## Out of scope',list(b.outOfScope),'## To be confirmed',list(b.unresolved,'No open findings')].join('\n\n')+'\n'
}
export async function post(path:string,payload:unknown,signal?:AbortSignal){
 const res=await fetch('/api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:signal??AbortSignal.timeout(20000)})
 if(!res.ok)throw Error('Review unavailable')
 return res.json()
}

