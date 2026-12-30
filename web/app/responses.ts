import type {Question} from './workflow'
import type {Shared} from './Sharing'

export type PendingMatch={id:string,text:string,clarify?:boolean}
export function responseRows(questions:Question[],portal:Shared|null,matches:PendingMatch[]=[]){
 return questions.map(q=>{
  const shared=portal?.questions.find(item=>item.id===q.id)
  const incoming=shared&&portal?.answers[q.id]||''
  const mismatch=!!shared&&shared.text!==q.text
  const matched=matches.filter(m=>m.id===q.id)
  const draft=q.draft?.trim()||''
  const approved=!!q.answer
  const answer=q.answer||draft||incoming||matched[0]?.text||''
  const conflict=new Set([draft,incoming,...matched.map(m=>m.text)].filter(Boolean)).size>1
  const clarify=!approved&&!!answer&&(mismatch||conflict||!!q.disposition||matched.some(m=>m.clarify))
  const state=approved?'Approved':clarify?q.disposition==='rejected'?'Rejected':'Needs clarification':
   answer?'Awaiting review':mismatch?'Wording changed':shared?'Awaiting client':'Unshared'
  return {q,answer,approved,clarify,state,shared,incoming,mismatch,conflict,matched}
 })
}
export type ResponseRow=ReturnType<typeof responseRows>[number]
export const filters={
 'All questions':(r:ResponseRow)=>true,
 'On portal':(r:ResponseRow)=>!!r.shared,
 'Answered':(r:ResponseRow)=>!!r.answer,
 'Awaiting review':(r:ResponseRow)=>r.state==='Awaiting review',
 'Approved':(r:ResponseRow)=>r.approved,
 'Needs clarification':(r:ResponseRow)=>r.clarify
}
