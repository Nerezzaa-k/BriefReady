import type {Question} from './workflow'

export type Tone='Friendly'|'Formal'|'Concise'
export function messageFor(name:string,questions:Question[],email:boolean,tone:Tone,follow:boolean){
 const subject=(follow?'Follow-up':'Project questions')+' · '+name.replace(/[\r\n]+/g,' ')
 const intro={
  Friendly:follow?'Hi! Just following up on a few open points.':'Hi! Could you help me confirm a few details?',
  Formal:follow?'Hello,\n\nPlease confirm the remaining items below so I can finalise the scope.':'Hello,\n\nPlease review the questions below so I can prepare an accurate project brief.',
  Concise:follow?'Still awaiting confirmation':'Please confirm'
 }[tone]
 const closing={Friendly:'Thanks! A quick reply by number works well.',Formal:'Thank you for your time. Please reply using the question numbers.',Concise:''}[tone]
 const lines=questions.map((q,i)=>(i+1)+'. '+q.text.trim()).join(email?'\n\n':'\n')
 return [email?'Subject: '+subject:'*'+subject+'*',intro,lines,closing].filter(Boolean).join('\n\n')
}

// A match is only a suggestion. Never manufacture wording or settle a tie by position.
const topics=[
 /book(?:ing)?s?|reserv(?:e|ation)|request form|live slots?|callback|बुकिंग/i,
 /budget|pricing|₹|\$|€|£|\b(?:inr|usd|rs|rupees?)\b|बजट/i,
 /launch|deadline|due date|delivery date|when is the work due|exact date|go live|\b\d{4}-\d\d-\d\d\b|\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d|\b\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)|तारीख/i,
 /hosting|platform|wordpress|webflow|shopify|wix|react|next\.js|होस्टिंग/i,
 /\b(?:photos?|copy|content|assets?|images?|logos?|text)\b|फोटो|कॉपी|कंटेंट/i,
 /approv(?:al|ed by)|sign[ -]?off|acceptance|done when|मंजूरी/i,
 /pages?|screens?|पेज/i,
 /style|reference|modern|design inspiration/i,
 /checkout|payment|भुगतान/i,
 /login|sign[ -]?in|authenticat/i
]
export type Part={text:string,id:string,reason:string}
export function splitReply(raw:string,questions:Question[]):Part[]{
 const lines=raw.split(/\r?\n|;\s*|\s+(?=\d{1,2}[.)]\s)/)
  .flatMap(line=>/^\s*\d{1,2}[.)]\s/.test(line)?[line]:
    line.split(/(?<=[.!?।])\s+(?!we(?: will|['’]ll)? call them back\b)(?!\d{2,})/i))
 return lines.filter(v=>v.trim()).map(line=>{
  const match=line.trim().match(/^(\d{1,2})[.)]\s+(.+)$/)
  const text=match?match[2].trim():line.trim()
  const tags=topics.filter(t=>t.test(text))
  const candidates=questions.filter(q=>tags.some(t=>t.test(q.text)))
  const numbered=match?questions[Number(match[1])-1]:undefined
  if(match&&numbered&&(!candidates.length||candidates.every(q=>q.id===numbered.id)))
   return {text,id:numbered.id,reason:'By number'}
  if(!match&&candidates.length===1)return {text,id:candidates[0].id,reason:'By topic'}
  return {text,id:'',reason:'Check match'}
 })
}
