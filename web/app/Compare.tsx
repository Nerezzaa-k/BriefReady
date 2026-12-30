'use client'
import {useRef,useState} from 'react'
import {ArrowRight,Columns2,Download,X} from 'lucide-react'
import {compare,type Delta,type State} from './versionDiff'
import {origin,type Brief} from './workflow'
import type {Project} from './project'

function example(v:Brief):Brief{
 function task(id:string,text:string){
  return {id,text,status:'active' as const,evidence:[{sourceId:'example',start:0,end:text.length,quote:text}]}
 }
 return {...v,number:2,tasks:[task('site','Build a salon homepage and a services page'),v.tasks[1],task('map','Add a map with directions')],
 details:['Launch on 15 January 2027'],unresolved:v.unresolved.filter(t=>t!=='Launch date')}
}

const filters=['Changes','Added','Edited','Removed','Unchanged','All'] as const
type Filter=typeof filters[number]
function nameOf(v:Brief){return 'Version '+v.number}
function stamp(v:Brief){return new Date(v.createdAt).toLocaleString('en-GB',{dateStyle:'medium',timeStyle:'short'})}
function matches(state:State,filter:Filter){
 return filter==='All'||(filter==='Changes'?state!=='Unchanged':filter===state)
}
export default function Compare({p,selected}:{p:Project,selected:number}){
 const demo=p.id==='sample'&&p.versions.length===1
 const versions=demo?[p.versions[0],example(p.versions[0])]:p.versions
 const modal=useRef<HTMLDialogElement>(null)
 const [active,setActive]=useState(false)
 const [left,from]=useState(0),[right,to]=useState(1)
 const [filter,setFilter]=useState<Filter>('Changes')
 if(versions.length<2)return <p>Approve a second version to compare scope side by side.</p>
 const a=versions[left],b=versions[right]
 const rows=compare(a,b)
 const visible=rows.filter(r=>matches(r.state,filter))
 function open(){
  const last=Math.max(1,selected)
  setActive(true);from(last-1);to(last);setFilter('Changes')
  modal.current?.showModal()
  if(modal.current)modal.current.scrollTop=0
 }
 function download(){
  const lines=[p.name+' · '+(demo?'Illustrative comparison':'Approved scope comparison'),
   nameOf(a)+' → '+nameOf(b),...(demo?['Version 2 is a fictional example.']:[stamp(a)+' → '+stamp(b)]),'']
  for(const r of rows.filter(r=>r.state!=='Unchanged')){
   lines.push(r.section+' · '+r.state)
   if(r.left)lines.push('Before · '+r.left.text)
   if(r.right)lines.push('After · '+r.right.text)
   lines.push('')
  }
  if(!rows.some(r=>r.state!=='Unchanged'))lines.push('No changes.')
  const url=URL.createObjectURL(new Blob([lines.join('\n')],{type:'text/plain;charset=utf-8'}))
  const link=document.createElement('a')
  link.href=url;link.download='BriefReady-'+(demo?'example-':'')+'v'+a.number+'-v'+b.number+'.txt'
  link.click();setTimeout(()=>URL.revokeObjectURL(url),10000)
 }
 function cell(side:Delta['left'],v:Brief){
  return <div className="scopeSide"><small>{nameOf(v)}</small>{side?<>{side.text}
  {side.task&&<details><summary>{side.task.evidence[0]?.sourceId==='example'?'Example wording':origin(p,side.task)} · Source</summary>
  {side.task.evidence.map((e,i)=><div key={i}>“{e.quote}”</div>)}</details>}</>:<span aria-label="Absent">—</span>}</div>
 }
 return <><button className="secondary" onClick={open}><Columns2/>{demo?'Preview comparison':'Compare versions'}</button>
 <dialog ref={modal} className="scopeCompare" aria-label="Scope comparison" onClose={()=>setActive(false)}>
 {active&&<>
 <div className="compareHead"><div><b>{p.name}　 /　 {demo?'SAMPLE':'APPROVED SCOPE'}</b><h2>What changed?</h2></div>
 <button aria-label="Close comparison" onClick={()=>modal.current?.close()}><X/></button></div>
 {demo&&<div className="demoNote">Illustration only. Version 2 is fictional and won’t be added to the timeline.</div>}
 <div className="comparePick">
 <label>Earlier version<select aria-label="Earlier version" value={left} onChange={e=>{from(+e.target.value);setFilter('Changes')}}>{versions.map((v,i)=><option key={i} disabled={i>=right} value={i}>{nameOf(v)} · {demo?'Sample':stamp(v)}</option>)}</select></label>
 <ArrowRight/>
 <label>Later version<select aria-label="Later version" value={right} onChange={e=>{to(+e.target.value);setFilter('Changes')}}>{versions.map((v,i)=><option key={i} disabled={i<=left} value={i}>{nameOf(v)} · {demo?'Example':stamp(v)}</option>)}</select></label>
 </div>
 <div className="compareFilters">{filters.map(f=><button key={f} aria-pressed={f===filter} onClick={()=>setFilter(f)}>{f} <span>{rows.filter(r=>matches(r.state,f)).length}</span></button>)}</div>
 <div className="scopeRows" key={left+'-'+right+filter}>
 {visible.map((r,i)=><div className={'scopeRow '+r.state} key={i}>
 <div className="scopeMeta"><strong>{r.state}</strong>{r.section}</div>
 {cell(r.left,a)}{cell(r.right,b)}</div>)}
 {!visible.length&&<div className="compareEmpty">{filter==='Changes'?'No changes between these versions.':'No items match this filter.'}</div>}
 </div>
 <div className="compareBottom"><span>Task edits keep their history. Other wording changes appear as removals and additions.</span>
 <button className="secondary" onClick={download}><Download/>Download all changes</button></div>
 </>}</dialog></>
}

