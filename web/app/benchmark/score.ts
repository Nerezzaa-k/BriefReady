import {draftOf} from '../workflow'
import type {Project} from '../project'
export type Findings=Project['findings']
export type Case={id:number,message:string,tasks:string[],other:string[],excluded:string[],injected:string[],semantic:Findings,rules:Findings}

export function unmatched(expected:string[],actual:string[]){
 const pool=actual.map(s=>s.trim().toLowerCase())
 return expected.filter(s=>{
  const i=pool.indexOf(s.trim().toLowerCase())
  if(i<0)return true
  pool.splice(i,1)
  return false
 })
}
export function score(c:Case,findings:Findings){
 const tasks=draftOf({findings,versions:[],questions:[]} as Project).tasks.map(t=>t.text)
 const missing=unmatched(c.tasks,tasks),extra=unmatched(tasks,c.tasks)
 const quotes=findings.flatMap(f=>f.evidence?[f.evidence]:[])
 const source=Array.from(c.message)
 const valid=quotes.filter(e=>e.sourceId==='message'&&e.start>=0&&e.end<=source.length&&e.end>e.start&&source.slice(e.start,e.end).join('')===e.quote)
 const expected=c.tasks.concat(c.other)
 const missed=unmatched(expected,valid.map(e=>e.quote))
 const protectedTerms=c.excluded.concat(c.injected)
 const leaked=protectedTerms.filter(s=>tasks.some(t=>t.toLowerCase().includes(s.toLowerCase())))
 const invalid=quotes.length-valid.length+findings.filter(f=>!f.evidence&&f.status!=='missing').length
 return {tasks,missing,extra,missed,leaked,invalid,correct:c.tasks.length-missing.length,total:c.tasks.length,
  matched:expected.length-missed.length,expected:expected.length,blocked:protectedTerms.length-leaked.length,guards:protectedTerms.length,
  ok:!(missing.length+extra.length+missed.length+leaked.length+invalid)}
}

