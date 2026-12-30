'use client'
import {useEffect,useState} from 'react'
import {Mail,MessageCircle,Copy,RotateCcw} from 'lucide-react'
import {messageFor,type Tone} from './communication'
import type {Question} from './workflow'
import './communication.css'

export default function Compose({name,open}:{name:string,open:Question[]}){
 const [email,format]=useState(true)
 const [tone,setTone]=useState<Tone>('Friendly')
 const [follow,remind]=useState(false)
 const [edit,change]=useState<{base:string,value:string}|null>(null)
 const [status,say]=useState('')
 const original=messageFor(name,open,email,tone,follow)
 const custom=edit?.base===original?edit.value:null
 useEffect(()=>{change(null);say('')},[original])
 const value=custom??original
 function reset(){
  if(custom!==null&&custom!==original&&!confirm('Replace your message edits with the new format?'))return false
  change(null);say('');return true
 }
 async function copy(){
  try{await navigator.clipboard.writeText(value);say('Message copied.')}
  catch{say('Select the preview text to copy it manually.')}
 }
 if(!open.length)return null
 return <div className="compose">
  <div className="commSwitch" role="group" aria-label="Message format">
   <button aria-pressed={email} onClick={()=>{if(!email&&reset())format(true)}}><Mail/>Email</button>
   <button aria-pressed={!email} onClick={()=>{if(email&&reset())format(false)}}><MessageCircle/>WhatsApp</button>
  </div>
  <div className="commOptions">
   <label>Tone<select aria-label="Message tone" value={tone} onChange={e=>{if(reset())setTone(e.target.value as Tone)}}>
    {['Friendly','Formal','Concise'].map(t=><option key={t}>{t}</option>)}
   </select></label>
   <button aria-pressed={follow} onClick={()=>{if(reset())remind(!follow)}}><RotateCcw/>Follow-up</button>
  </div>
  <textarea aria-label="Message preview" value={value} onChange={e=>{change({base:original,value:e.target.value});say('')}}/>
  <div className="commOptions">
   <button className="primary" disabled={!value.trim()} onClick={copy}><Copy/>Copy message</button>
   {custom!==null?<button onClick={()=>{change(null);say('')}}>Reset preview</button>:<span>Only open questions</span>}
  </div>
  {status&&<p role="status">{status}</p>}
  <p className="commFoot">Review before sharing. Nothing is sent automatically. Editing questions or approving replies resets the preview.</p>
 </div>
}
