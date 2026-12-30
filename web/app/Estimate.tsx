'use client'
import {useState} from 'react'
import {ArrowUpRight,Calculator,Copy,Radar,RotateCcw} from 'lucide-react'
import type {Project,Plan} from './project'
import {draftOf} from './workflow'
import {assess,axes,levels,calculate,taskKey} from './pricing'

function RadarPlot({scores}:{scores:number[]}){
 const point=(i:number,r:number)=>[165+Math.sin(i*Math.PI*2/5)*r,125-Math.cos(i*Math.PI*2/5)*r]
 const shape=(values:number[])=>values.map((v,i)=>point(i,29*v).join(',')).join(' ')
 return <svg className="riskPlot" viewBox="0 0 330 252" role="img" aria-label={axes.map((a,i)=>a+' '+levels[scores[i]]).join(', ')}>
 {[3,2,1].map(r=><polygon key={r} points={shape(axes.map(()=>r))} fill="none" stroke="var(--edge)"/>)}
 {axes.map((a,i)=>{
  const [x,y]=point(i,87),[tx,ty]=point(i,114)
  return <g key={a}><path d={'M165 125L'+x+' '+y} stroke="var(--edge)"/>
   <text x={tx} y={ty+5} textAnchor="middle" fill="var(--text)" fontSize="13">{a}</text>
   <text x={tx} y={ty+20} textAnchor="middle" fill="var(--dim)" fontSize="11">{levels[scores[i]]}</text></g>
 })}
 <polygon points={shape(scores)} fill="#f8995840" stroke="#e78347" strokeWidth="2.5" strokeLinejoin="round"/>
 {scores.map((v,i)=><circle key={i} cx={point(i,v*29)[0]} cy={point(i,v*29)[1]} r="4" fill="var(--panel)" stroke="#e78347" strokeWidth="2"/>)}
 </svg>
}

function Amount({name,value,set,hours=false}:{name:string,value?:string,set:(v:string)=>void,hours?:boolean}){
 return <input aria-label={name} inputMode="decimal" placeholder={hours?'Hours':'Enter amount'} value={value??''} onChange={e=>{
  const s=e.target.value
  if(/^\d{0,7}(?:\.\d{0,2})?$/.test(s)&&Number(s||0)<=(hours?10000:9999999)||s==='.')set(s)
 }}/>
}

export default function Estimate({p,update,go}:{p:Project,update:(p:Project)=>void,go:(i:number,id?:string)=>void}){
 const {risks,scores}=assess(p)
 const {tasks}=draftOf(p)
 const demo=p.id==='sample'
 const empty:Plan={currency:'INR',rate:'',budget:'',buffer:0,hours:{},extras:{}}
 const initial:Plan=demo?{...empty,rate:'1500',budget:'35000',buffer:10,
  hours:Object.fromEntries(tasks.map((t,i)=>[taskKey(t),i?'4':'12'])),
  extras:{'change:c':{hours:'8',on:true}}}:empty
 const [example,setExample]=useState(initial)
 const plan=demo?example:p.estimate??empty
 const [notice,tell]=useState('')
 const [filter,select]=useState(0)
 function edit(change:Partial<Plan>){
  const next={...plan,...change}
  tell('')
  if(demo)setExample(next)
  else update({...p,estimate:next})
 }
 const {base,total,delta,hours,added,partial,gap}=calculate(plan,tasks,risks)
 const over=!partial&&gap!==null&&gap<0
 const priority=scores.map((value,i)=>i===2&&over?3:value)
 const fmt=new Intl.NumberFormat(plan.currency==='INR'?'en-IN':'en-US',{style:'currency',currency:plan.currency,minimumFractionDigits:0,maximumFractionDigits:2})
 const money=(n:number)=>fmt.format(n/100)
 const priced=Number(plan.rate)>0
 const version=p.draft?'Working draft':p.versions.length?'Version '+p.versions.at(-1)?.number:'Working draft'
 async function copy(){
  const lines=[p.name+' · '+version+' · Estimate',...tasks.map(t=>t.text+' — '+plan.hours[taskKey(t)]+' h'),
    'Rate: '+money(Math.round(Number(plan.rate)*100))+'/h · Buffer: '+plan.buffer+'%',
    'Base: '+money(base),...risks.filter(r=>plan.extras[r.key]?.on).map(r=>'Optional: '+r.title+' — '+plan.extras[r.key].hours+' h'),
    'Additional: '+money(delta),'Scenario total: '+money(total),'Planning estimate only. Optional work is not approved.']
  try{await navigator.clipboard.writeText(lines.join('\n'));tell('Estimate copied.')}catch{tell('Clipboard unavailable. Select the totals to copy them.')}
 }
 return <div className="estimate">
 <div className="estimateHead"><div><label>{p.name} / {version}</label><h1 id="screenTitle">Scope &amp; pricing</h1></div>
 <p>{demo?'Illustrative rates and hours. Sample edits reset when you leave.':'Private planning only. Your brief and client portal stay unchanged.'}</p></div>
 <div className="estimateGrid">
 <section className="riskCard">
 <div className="toolbar"><h2><Radar/>Scope risk radar</h2><small>{risks.length} open</small></div>
 <RadarPlot scores={priority}/>
 {over&&<div className="riskWarning" role="status">High budget risk · Trim {money(-gap)} or agree on a higher budget.</div>}
 <div className="riskFilters">{['All','High','Medium','Low'].map((label,i)=>{
  const n=i?4-i:0
  return <button key={label} aria-pressed={filter===n} onClick={()=>select(n)}>{label} {risks.filter(r=>!n||r.rank===n).length}</button>
 })}</div>
 <p>Each axis shows its highest open priority, including budget overruns. Select a risk to model extra hours.</p>
 {risks.filter(r=>!filter||filter===r.rank).map(r=>{
  const extra=plan.extras[r.key]??{on:false,hours:''}
  return <div className="riskItem" key={r.key}>
  <div className="toolbar"><small className={'severity rank'+r.rank}>{levels[r.rank]} · {axes[r.axis]}</small>
  <button onClick={()=>go(r.tab,r.question)}>{['Review','','Questions','Brief','Changes'][r.tab]}<ArrowUpRight/></button></div>
  <label><input type="checkbox" checked={extra.on} onChange={()=>edit({extras:{...plan.extras,[r.key]:{...extra,on:!extra.on}}})}/>{r.title}</label><p>{r.reason}</p>
  </div>
 })}
 {!risks.some(r=>!filter||r.rank===filter)&&<p>No matching risks. Check the source before quoting.</p>}
 </section>
 <section className="priceCard">
 <div className="toolbar"><h2><Calculator/>Cost simulator</h2><button onClick={()=>{if(confirm('Reset rates, hours and optional work for this estimate?'))edit(initial)}}><RotateCcw/>Reset</button></div>
 <div className="priceSummary" aria-live="polite">
 <div>{partial?'Partial estimate':'Scenario total'} · {Number((hours+added).toFixed(2))} h</div>
 <strong>{priced?money(total):'Enter a rate'}</strong>
 <div className="costBar"><i style={{width:(total?100*base/total:0)+'%'}}/><i style={{width:(total?100*delta/total:0)+'%'}}/></div>
 <div className="costSplit"><span>Base · {money(base)}</span><span>Optional · +{money(delta)}</span></div>
 {gap!==null&&!partial&&<div className="budgetNote">{gap===0?'Exactly on budget':money(Math.abs(gap))+(gap<0?' over budget':' under budget')}</div>}
 </div>
 <div className="rateGrid"><label>Currency<select aria-label="Currency" value={plan.currency} onChange={e=>edit({currency:e.target.value as Plan['currency']})}>{['INR','USD','EUR','GBP'].map(c=><option key={c}>{c}</option>)}</select></label>
 <label>Hourly rate<Amount name="Hourly rate" value={plan.rate} set={rate=>edit({rate})}/></label>
 <label>Budget (optional)<Amount name="Budget" value={plan.budget} set={budget=>edit({budget})}/></label></div>
 <p>Currency changes the unit only. No exchange rate is applied.</p>
 <h3>Base work <small>{hours} h</small></h3>
 {tasks.map(t=><label key={t.id} className="effort">{t.status==='needs_review'?'Check scope · ':''}{t.text}
 <Amount hours name={'Hours for '+t.text} value={plan.hours[taskKey(t)]} set={v=>edit({hours:{...plan.hours,[taskKey(t)]:v}})}/></label>)}
 {!tasks.length&&<button className="secondary" onClick={()=>go(3)}>Add deliverables in Brief <ArrowUpRight/></button>}
 <h3>Optional work <small>+{added} h</small></h3>
 {!risks.some(r=>plan.extras[r.key]?.on)&&<p>Tick a risk to model its additional effort.</p>}
 {risks.filter(r=>plan.extras[r.key]?.on).map(r=><label key={r.key} className="effort">{r.title}
 <Amount hours name={'Extra hours for '+r.title} value={plan.extras[r.key].hours} set={v=>edit({extras:{...plan.extras,[r.key]:{hours:v,on:true}}})}/></label>)}
 <label className="buffer">Contingency <b>{plan.buffer}%</b><input type="range" aria-label="Contingency" min="0" max="50" value={plan.buffer} onChange={e=>edit({buffer:Number(e.target.value)})}/></label>
 <p>Base and optional hours × hourly rate, plus contingency. Taxes and expenses are excluded.</p>
 {partial&&<p role="status">Enter a positive rate and hours for every item. Use 0 for work included elsewhere.</p>}
 <button className="primary mt-4" disabled={partial} onClick={copy}><Copy/>Copy estimate</button>
 {notice&&<p role="status">{notice}</p>}
 </section></div></div>
}
