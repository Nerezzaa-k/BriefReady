'use client'
import {useEffect,useRef,useState} from 'react'
import {Upload,FileText,X,LockKeyhole,ArrowRight} from 'lucide-react'

type Props={disabled:boolean,value:string,limit?:number,onUse:(text:string)=>void}

export default function ImportBrief({disabled,value,limit=12000,onUse}:Props){
 const dialog=useRef<HTMLDialogElement>(null)
 const input=useRef<HTMLInputElement>(null)
 const seq=useRef(0)
 const current=useRef<AbortController|null>(null)
 const [status,progress]=useState('')
 const [scan,setScan]=useState('')
 const [preview,show]=useState('')
 useEffect(()=>()=>{current.current?.abort()},[])
 const [name,setName]=useState('')
 const [text,setText]=useState('')
 const [note,setNote]=useState('')
 const [error,warn]=useState('')
 const [busy,wait]=useState(false)
 const [drag,hover]=useState(false)
 const [append,join]=useState(true)
 const result=value.trim()&&append?value+'\n'+text:text
 function clear(){
  current.current?.abort();progress('');setScan('');show('')
  seq.current++;setName('');setText('');setNote('');warn('');wait(false);hover(false);join(true)
 }
 async function load(file?:File){
  if(!file)return
  clear()
  const id=seq.current
  const controller=new AbortController()
  current.current=controller
  setName(file.name);wait(true)
  try{
   const {readBrief}=await import('./readBrief')
   const data=await readBrief(file,controller.signal,s=>{if(id===seq.current)progress(s)})
   if(id===seq.current){setText(data.text);setNote(data.note);show(data.preview);setScan(data.scan)}
  }catch(e){if(id===seq.current)warn(e instanceof Error?e.message:'Could not open this file.')}
  finally{if(id===seq.current)wait(false)}
 }
 return <div className="docImport">
 <button type="button" disabled={disabled} className="docLink" onClick={()=>{clear();dialog.current?.showModal()}}><Upload/>Import document</button>
 <dialog aria-label="Import document" ref={dialog} onClose={clear} onKeyDown={e=>{if(e.key==='Enter'&&e.target instanceof HTMLInputElement&&e.target.type==='radio')e.preventDefault()}}>
 <div className="docTop"><span>BRIEFREADY　 /　 IMPORT</span><button type="button" aria-label="Close import" onClick={()=>dialog.current?.close()}><X/></button></div>
 <h2>{note?'Check the text':'Import a brief'}</h2>
 <input type="file" aria-label="Brief file" accept=".pdf,.docx,.txt,.png,.jpg,.jpeg" ref={input} onChange={e=>{load(e.target.files?.[0]);e.target.value=''}}/>
 <button type="button" className="fileZone" data-drag={drag} onClick={()=>input.current?.click()} onDragOver={e=>{e.preventDefault();hover(true)}} onDragLeave={()=>hover(false)} onDrop={e=>{e.preventDefault();hover(false);load(e.dataTransfer.files[0])}}>
 <FileText/><span>{name||'Choose a file or drop it here'}<em>{busy?status||'Reading in this browser…':name?'Choose a different file':'PDF, DOCX, TXT, PNG or JPG · Up to 5 MB'}</em></span></button>
 {!name&&<p className="ocrHint">English text recognition runs here for screenshots and scanned PDF pages.</p>}
 {busy&&<button type="button" className="docLink" onClick={clear}>Cancel reading</button>}
 {error&&<p role="alert">{error}</p>}
 {note&&<>
 {scan&&<div className="ocrBox"><strong>{scan}</strong><details open={/\.(png|jpe?g)$/i.test(name)}><summary>{/\.pdf$/i.test(name)?'First recognised page':'Image preview'}</summary>
 <img src={preview} alt="Source used for text recognition"/></details></div>}
 <label>Extracted text<textarea aria-label="Extracted text" value={text} onChange={e=>setText(e.target.value)}/></label>
 <div className="docCount"><span>{note}</span><strong>{result.length.toLocaleString('en-US')} / {Math.max(limit,0).toLocaleString('en-US')}</strong></div>
 {value.trim()&&<div className="docMode">{['Append to message','Replace message'].map((s,i)=><button type="button" key={s} aria-pressed={append===(i===0)} onClick={()=>join(!i)}>{s}</button>)}</div>}
 {result.length>limit&&<p role="alert">Shorten the text or remove other messages before importing.</p>}
 </>}
 <div className="docPrivacy"><LockKeyhole/>Only the text you accept goes into your message. The file stays in this browser.</div>
 {note&&<button type="button" className="docUse" disabled={disabled||!text.trim()||result.length>limit} onClick={()=>{onUse(result);dialog.current?.close()}}>Use text <ArrowRight/></button>}
 </dialog></div>
}

