import type {Project} from './project'
export type Brief=Project['versions'][number]
export type Task=Brief['tasks'][number]
export type Question=Project['questions'][number]
export type Props={p:Project,update:(p:Project)=>void,next:()=>void}
export type Proposal={action:'task'|'detail'|'responsibility'|'exclude'|'clarify',text:string,exclusion:string,responsibility:string}

export function openItems(p:Project){
 return p.findings.filter(f=>!['confirmed','excluded'].includes(f.status)&&!p.questions.some(q=>q.findingId===f.id&&q.answer)).map(f=>f.evidence?f.label+' — '+f.evidence.quote:f.label)
}
export function draftOf(p:Project):Brief{
 const prev=p.versions.at(-1)
 if(p.draft)return p.draft
 if(prev)return {...prev,number:prev.number+1}
 const confirmed=p.findings.filter(f=>f.status==='confirmed'&&f.evidence)
 return {number:1,createdAt:new Date().toISOString(),
 tasks:confirmed.filter(f=>['deliverable','feature'].includes(f.type)).map(f=>({id:f.id,text:f.evidence!.quote,status:'active',evidence:[f.evidence!]})),
 responsibilities:confirmed.filter(f=>f.type==='responsibility').map(f=>f.evidence!.quote),
 details:confirmed.filter(f=>['constraint','date'].includes(f.type)).map(f=>f.label+' — '+f.evidence!.quote),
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
 const next={...p,sources:[...p.sources,source],questions:p.questions.map(item=>item.id===q.id?{...item,answer,draft:'',approvedAt:new Date().toISOString()}:item)}
 const d=draftOf(p)
 const draft={...d,unresolved:openItems(next),replies:[...d.replies??[],q.text+' — '+answer]}
 const {action,text,exclusion,responsibility}=proposal
 if(action==='task')draft.tasks=[...d.tasks,{id:crypto.randomUUID(),text,evidence:[evidence],status:'active'}]
 if(action==='responsibility'||responsibility)draft.responsibilities=[...d.responsibilities??[],responsibility||text]
 if(action==='exclude'||exclusion)draft.outOfScope=[...d.outOfScope,exclusion||text]
 if(action==='detail')draft.details=[...d.details??[],q.text+' — '+text]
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
 return ['# '+clean(p.name)+' — '+version,'## Deliverables',
 b.tasks.map(t=>'- [ ] '+(t.status==='needs_review'?'[Needs review] ':'')+clean(t.text)+' ('+origin(p,t)+')\n  - Evidence: '+t.evidence.map(e=>'“'+clean(e.quote)+'”').join(' / ')).join('\n')||'To be confirmed',
 '## Client responsibilities',list(b.responsibilities,'To be confirmed'),'## Confirmed details',list(b.details),
 ...(b.reviewNotes?.length?['## Changes needing review',list(b.reviewNotes)]:[]),'## Approved replies',list(b.replies),'## Out of scope',list(b.outOfScope),'## To be confirmed',list(b.unresolved,'No open findings')].join('\n\n')+'\n'
}
export async function post(path:string,payload:unknown,signal?:AbortSignal){
 const res=await fetch('/api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:signal??AbortSignal.timeout(20000)})
 if(!res.ok)throw Error('Review unavailable')
 return res.json()
}

