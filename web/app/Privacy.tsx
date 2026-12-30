'use client'
import {ShieldCheck,Eye,ArrowRight} from 'lucide-react'
import {useState,useRef,useEffect} from 'react'
import {post} from './workflow'

export type Permission={consent:true,preview:string,names:string[],provider:string}
type Props={message:string,busy:boolean,send:(authorization:Permission)=>void}
export default function Privacy({message,busy,send}:Props){
 const [names,setNames]=useState('')
 const [preview,setPreview]=useState<{masked:string,provider:string|null}|null>(null)
 const [consent,allow]=useState(false)
 const [error,warn]=useState('')
 const [loading,wait]=useState(false)
 const seq=useRef(0)
 const phrases=names.split(',').map(n=>n.trim()).filter(Boolean)
 useEffect(()=>{seq.current++;setPreview(null);allow(false);wait(false);warn('')},[message,names])
 async function check(){
  const id=++seq.current
  wait(true);warn('');allow(false)
  try{
   const result=await post('privacy',{message,names:phrases})
   if(seq.current===id)setPreview(result)
  }catch{if(seq.current===id)warn('Preview unavailable. Check the API and use at most 40 short phrases.')}
  finally{if(seq.current===id)wait(false)}
 }
 return <details className="privacy" onToggle={e=>{if(!e.currentTarget.open)allow(false)}}>
 <summary><ShieldCheck/>Privacy &amp; masking</summary>
 <p>Review request uses the BriefReady API for processing. Only an optional external review shares a masked copy with a provider.</p>
 <label htmlFor="private-terms">Names or phrases to mask</label>
 <input id="private-terms" value={names} disabled={busy} onChange={e=>setNames(e.target.value)} placeholder="Separate names with commas" maxLength={1200}/>
 <p>Email addresses and phone numbers are masked automatically where detected. Check for missed details.</p>
 <button className="secondary mt-3" disabled={loading||busy||!message.trim()} onClick={check}><Eye/>{loading?'Checking…':'Preview masked text'}</button>
 {error&&<p role="alert">{error}</p>}
 {preview&&<><div className="redacted" role="status" aria-label="Masked preview">{preview.masked}</div>
 {preview.provider?<><label className="consent"><input type="checkbox" disabled={busy} checked={consent} onChange={e=>allow(e.target.checked)}/>Allow {preview.provider} to process this preview for this review only. Its own retention rules may apply.</label>
 <button className="primary mt-3" disabled={!consent||busy} onClick={()=>{if(consent&&preview.provider){allow(false);send({provider:preview.provider,preview:preview.masked,consent:true,names:phrases})}}}>Review masked copy <ArrowRight/></button></>:<p>No provider configured. Only local review is available.</p>}</>}
 </details>
}
