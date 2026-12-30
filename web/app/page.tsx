'use client'
import {useState,useEffect,useRef} from 'react'
import {FileText,GitFork,MessagesSquare,ListChecks,History,Plus,FolderOpen,ChevronDown,ChevronRight,ArrowRight,ArrowLeft,Download,Upload,MonitorCheck,LockKeyhole,Trash2,X,Sun,Moon} from 'lucide-react'
import Estimate from './Estimate'
import Timeline from './Timeline'
import {ListTree} from 'lucide-react'
import {ChartNoAxesCombined} from 'lucide-react'
import Changes from './Changes'
import Forks from './Forks'
import Questions from './Questions'
import Brief from './Brief'
import Review from './Review'
import sample from '../sample.json'
import {Project,schema,blank} from './project'
import Landing from './Landing'
import {Backups,PdfButton} from './Sharing'

const demo=schema.parse(sample)
const sections=['Review','Scope Forks','Questions','Brief','Changes','Estimate','Timeline']
const icons=[FileText,GitFork,MessagesSquare,ListChecks,History,ChartNoAxesCombined,ListTree]
const titles=['Project review','Scope Forks','Client questions','Project brief','Change review']
const descriptions=['Select a finding to check its source, then open Client questions.','Compare possible meanings before agreeing to a scope.','Start with the decisions most likely to affect the price.','Review the sample after the client confirms a request form.','Compare a later client message with the agreed work.']
const key='briefready.m1'
type Store={projects:Project[],current:string}
const initial={projects:[demo],current:demo.id}

export default function Dashboard(){
 const [inside,setInside]=useState(false)
 const [store,setStore]=useState<Store>(initial)
 const [focusId,focus]=useState('')
 const [tab,go]=useState(0),[saved,status]=useState('Opening workspace'),[ready,setReady]=useState(false)
 const [light,setLight]=useState(true)
 const [error,alertUser]=useState('')
 const temporary=useRef(new Set<string>())
 const privacy=useRef<HTMLDialogElement>(null)
 const modal=useRef<HTMLDialogElement>(null),file=useRef<HTMLInputElement>(null)
 const p=store.projects.find(v=>v.id===store.current)??demo
 const isTemporary=temporary.current.has(p.id)
 const isSample=p.id==='sample'
 const v=p.versions.at(-1)
 useEffect(()=>{
  const route=()=>{
   const estimate=location.hash==='#estimate'
   const timeline=location.hash==='#timeline'
   const changes=location.hash==='#changes'
   setInside(estimate||timeline||changes||location.hash==='#workspace')
   if(changes)go(4)
   if(estimate||timeline)go(timeline?6:5)
  }
  route()
  window.addEventListener('hashchange',route)
  try{
   setLight(localStorage.getItem("briefready.theme")!=="dark")
   const raw=localStorage.getItem(key)
   if(raw){
    const data=JSON.parse(raw)
    const projects=[demo,...schema.array().parse(data.projects).filter(t=>t.id!==demo.id)]
    setStore({projects,current:projects.some(t=>t.id===data.current)?data.current:demo.id})
   }
   status('Saved locally')
  }catch{alertUser('Saved workspace unavailable. Export new drafts before closing.');status('Session only')}
  setReady(true)
  return ()=>window.removeEventListener('hashchange',route)
 },[])
 function save(next:Store){
  setStore(next)
  const privateNow=temporary.current.has(next.current)
  const persistent={projects:next.projects.filter(t=>!temporary.current.has(t.id)),current:privateNow?demo.id:next.current}
  try{localStorage.setItem(key,JSON.stringify(persistent));status(privateNow?'Temporary':'Saved locally')}
  catch{status('Session only');alertUser('Storage unavailable. Export a JSON copy before closing.')}
 }
 function deleteProject(){
  if(!isSample&&confirm('Remove this project and all its versions from this browser?')){
    privacy.current?.close()
    temporary.current.delete(p.id)
    switchTo('sample',store.projects.filter(t=>t.id!==p.id))
  }
 }
 function switchTo(current:string,projects=store.projects){
  focus('');alertUser('');save({current,projects});navigate(0)
 }
 function add(t:Project){switchTo(t.id,[...store.projects,t])}
 function exportFile(){
  if(isTemporary&&!confirm('Export the original, unmasked project to a file outside this tab?'))return
  const url=URL.createObjectURL(new Blob([JSON.stringify(p,null,2)],{type:'application/json'}))
  const a=document.createElement('a');a.href=url;a.download=p.name.replace(/[^\p{L}\p{N} -]/gu,'_')+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1500)
 }
 function navigate(i:number,id=""){
  if(i>=4||['#changes','#estimate','#timeline'].includes(location.hash))history.replaceState(history.state,'',i===6?'#timeline':i===5?'#estimate':i===4?'#changes':'#workspace')
  focus(id);go(i);window.scrollTo(0,0);requestAnimationFrame(()=>document.getElementById('workspace')?.focus({preventScroll:true}))}
 const steps=<div className="steps">{sections.map((s,i)=>{
  const Icon=icons[i]
  return <button key={s} aria-current={i===tab?'step':undefined} disabled={!isSample&&i>0&&!p.findings.length} onClick={()=>navigate(i)}><Icon size={19}/>{s}<small aria-hidden="true">0{i+1}</small></button>
 })}</div>
 if(!inside)return <Landing ready={ready} returning={!isSample} start={(project,temp)=>{
   if(project){
    if(temp)temporary.current.add(project.id)
    add(project)
   }
   setInside(true)
   location.hash='workspace'
   window.scrollTo(0,0)
 }}/>
 return <div className={light?"shell light":"shell"}>
 <a className="skip" href="#workspace">Skip to project</a>
 <aside><a href="#home" className="brand" aria-label="BriefReady home"><i><b/><b/><b/></i>BriefReady</a>
 <button className="new" disabled={!ready} onClick={()=>modal.current?.showModal()}><Plus size={18}/>New project</button>
 <nav aria-label="Workflow"><label>Workflow</label>{steps}</nav>
 <div className="projects"><label>Projects</label>{store.projects.map(t=><button key={t.id} aria-current={t.id===p.id?'true':undefined} onClick={()=>switchTo(t.id)}><span className="dot"/><span>{t.name}</span></button>)}</div>
 <div className="tools">
 <button onClick={()=>file.current?.click()}><Upload/>Import JSON</button>
 <button onClick={exportFile}><Download/>Export JSON</button>
 {!isSample&&<button onClick={deleteProject}><Trash2/>Delete project</button>}
 </div>
 <div className="profile"><strong>N</strong><div>Nandini<small>Epidic workspace</small></div></div></aside>
 <main><header><FolderOpen size={19}/><span>Projects</span><ChevronRight size={15}/><div className="select"><select aria-label="Current project" value={p.id} onChange={e=>switchTo(e.target.value)}>{store.projects.map(t=><option value={t.id} key={t.id}>{t.name}</option>)}</select><ChevronDown size={15}/></div>
 {isSample&&<small className="sample">Sample</small>}
 <div className="saved" aria-live="polite"><MonitorCheck size={17}/>{saved}</div>
 <Backups key={p.id} p={p} temporary={isTemporary} restore={add}/>
 <button className="mobile" aria-label="Import JSON" onClick={()=>file.current?.click()}><Upload/></button>
 <button className="mobile" aria-label="Export JSON" onClick={exportFile}><Download/></button><button className="privacyButton" aria-label="Privacy settings" title="Privacy settings" onClick={()=>privacy.current?.showModal()}><LockKeyhole/></button><button className="theme" aria-label={light?'Dark mode':'Light mode'} title={light?'Dark mode':'Light mode'} onClick={()=>{setLight(!light);try{localStorage.setItem('briefready.theme',light?'dark':'light')}catch{}}}>{light?<Moon/>:<Sun/>}</button></header>
 <article id="workspace" tabIndex={-1} aria-labelledby="screenTitle">
 {isTemporary&&<p className="temporary" role="status"><LockKeyhole/>Temporary project · Cleared on refresh or close</p>}
 {error&&<p role="alert">{error}</p>}
 {tab<5&&<div className="heading"><div><label>Workspace &nbsp; / &nbsp; 0{tab+1}</label><h1 id="screenTitle" aria-live="polite">{titles[tab]}</h1><p>{tab===0&&!p.findings.length?'Keep the original client request in your workspace.':tab===3&&!isSample?'Check the evidence, edit the scope and save an approved version.':descriptions[tab]}</p></div>
 <svg className="paper" viewBox="0 0 400 185" fill="none" stroke="#193e34" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
 <circle cx="156" cy="93" r="78" fill="#ffba80" stroke="none"/>
 <path d="M25 159h353m-270 9h96m-144 0h30m158 5h49"/>
 <path d="M112 157 88 58q-2-9 6-9h52l16 15h113l21 93Z" fill="#27654e"/>
 <g transform="rotate(-10 170 100)"><path d="M131 24h109v124H131z" fill="#fff9e9"/><path d="M143 38h58m-58 8h32"/></g>
 <g transform="rotate(8 217 90)"><path d="M163 19h108l18 20v105H163z" fill="#fffdf6"/><path d="M271 19v20h18M179 34h45m-45 7h32" /><path d="M177 55h11v11h-11zM177 76h11v11h-11zM197 60h65m-65 20h39"/><path d="m179 59 5 4 9-12m-14 28 5 5 9-13" strokeWidth="3" stroke="#368462"/></g>
 <path d="m111 158 28-69q2-6 9-6h157q8 0 5 8l-27 67Z" fill="#ff8856"/>
 <path d="m117 158 27-65q2-5 9-5h157q7 0 4 7l-26 63Z" fill="#ffab6a"/>
 <path d="m158 103-7 17h46l7-17Z" fill="#fff4d6"/><path d="M160 111h32"/>
 <g transform="rotate(29 330 116)"><path d="M324 54h12v97l-6 16-6-16z" fill="#ffe593"/><path d="M324 65h12v86h-12z" fill="#32674f"/><path d="M330 66v84m-3 11h6"/></g>
 <path d="M70 73q0 14-13 14 13 0 13 14 0-14 13-14-13 0-13-14ZM316 21q0 11-10 11 10 0 10 11 0-11 10-11-10 0-10-11Z" fill="#fff7d6"/>
 </svg></div>}
 {tab===5&&<Estimate key={p.id} p={p} go={navigate} update={next=>save({...store,projects:store.projects.map(t=>t.id===p.id?next:t)})}/>}
 {tab===0&&<Review key={p.id} p={p} update={next=>save({...store,projects:store.projects.map(t=>t.id===p.id?next:t)})} sample={()=>switchTo('sample')} compare={id=>navigate(1,id)} next={()=>navigate(2)}/>}
 {tab===1&&<Forks key={p.id} p={p} initial={focusId} next={()=>navigate(2)} send={(next,id)=>{
  if(isSample)add(next)
  else save({...store,projects:store.projects.map(t=>t.id===p.id?next:t)})
  navigate(2,id)
 }}/>}
 {tab===2&&!isSample&&<Questions temporary={isTemporary} initial={focusId} key={p.id} p={p} update={next=>save({...store,projects:store.projects.map(t=>t.id===p.id?next:t)})} next={()=>navigate(3)}/>}
 {isSample&&tab===3&&v&&<PdfButton b={v} name={p.name} approved/>}
 {tab===3&&!isSample&&<Brief key={p.id} p={p} update={next=>save({...store,projects:store.projects.map(t=>t.id===p.id?next:t)})} next={()=>navigate(2)}/>}
 {isSample&&tab===2&&<section><h2>Questions by price impact</h2>{p.questions.map(q=><div className="row" key={q.id}><label>{q.priceImpact} impact</label><h3>{q.text}</h3>{q.answer&&<p>Approved client reply — “{q.answer}”</p>}</div>)}</section>}
 {isSample&&tab===3&&<section><h2>Deliverables · Version {v?.number}</h2>{v?.tasks.map(t=><div className="row" key={t.id}><h3>{t.text}</h3><p>Evidence · “{t.evidence[0].quote}”</p></div>)}<div className="row"><h3>Client responsibilities</h3><p>{isSample?'Supply photos and call visitors back.':p.findings.filter(f=>f.type==='responsibility'&&f.status==='confirmed').map(f=>f.evidence?.quote).join(', ')}</p></div><h3>Out of scope</h3><p>{v?.outOfScope.join(', ')}</p><h3>To be confirmed</h3><p>{v?.unresolved.join(', ')}</p></section>}
 {tab===6&&<Timeline key={p.id} p={p} go={navigate}/>}
 {tab===4&&<Changes key={p.id} p={p} initial={focusId} update={next=>{
   if(isSample){add(next);navigate(4)}
   else save({...store,projects:store.projects.map(t=>t.id===p.id?next:t)})
 }} next={()=>navigate(3)}/>}
 {isSample&&tab>0&&<div className="flex justify-between mt-6"><button className="secondary" onClick={()=>navigate(tab-1)}><ArrowLeft/>Back</button><button className="primary" onClick={()=>navigate((tab+1)%sections.length)}>{sections[(tab+1)%sections.length]} <ArrowRight/></button></div>}
 {isSample&&<button className="secondary mx-auto mt-6" onClick={()=>add({...blank('Luna Salon copy'),sources:[demo.sources[0]],findings:demo.findings})}>Try with an editable copy</button>}
 <footer><LockKeyhole size={14}/>{isTemporary?'Temporary project. Export before refreshing.':'Projects stay in this browser. Exports include original text.'}</footer>
 </article></main>
 <input type="file" hidden accept=".json" ref={file} onChange={async e=>{
 const f=e.target.files?.[0];e.target.value='';if(!f)return
 try{if(f.size>2000000)throw Error();const t=schema.parse(JSON.parse(await f.text()))
 add({...t,id:crypto.randomUUID(),name:(t.name.slice(0,61)+' (import)')})}
 catch{alertUser('Invalid project. Choose a BriefReady JSON file under 2 MB.')}
 }}/>
 <dialog aria-label="Privacy settings" ref={privacy}><h2>Privacy settings<button aria-label="Close" onClick={()=>privacy.current?.close()}><X/></button></h2>
 <h3>How review works</h3><p>BriefReady processes requests and PDFs without saving them by default. Local rules are the default, and model review requires permission for each masked preview.</p>
 <h3>Database backups</h3><p>Optional backups and shared questions are stored in SQLite. Deleting a browser project does not delete its backup or revoke an active link. Revoke links under Questions before deleting projects.</p>
 <h3>Browser storage</h3><p>Standard projects use local storage on this device. Select Temporary project when creating a project to keep it in this tab until refresh or close.</p>
 <h3>Sharing</h3><p>Clipboard text, Markdown and JSON may contain personal details. Masking applies only to optional model requests.</p>
 {!isSample&&<button className="secondary mt-4" onClick={deleteProject}><Trash2/>Delete current project</button>}
 </dialog>
 <dialog aria-label="New project" ref={modal}><form onSubmit={e=>{e.preventDefault();const name=String(new FormData(e.currentTarget).get('name')).trim();if(!name)return;const project=blank(name);if(new FormData(e.currentTarget).has('temporary'))temporary.current.add(project.id);add(project);e.currentTarget.reset();modal.current?.close()}}><h2>New project<button type="button" aria-label="Close" onClick={()=>modal.current?.close()}><X/></button></h2><label htmlFor="name">Project name</label><input id="name" name="name" placeholder="e.g. Willow Studio" required maxLength={70}/><label className="consent"><input name="temporary" type="checkbox"/>Temporary project</label>
 <p>Temporary projects disappear on refresh or close. Otherwise this browser saves your work.</p>
 <button className="primary">Create project <ArrowRight/></button></form></dialog>
 </div>
}
