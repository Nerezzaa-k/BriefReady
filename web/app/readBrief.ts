import {Scanner,readImage,type Progress} from './scan'
const maxFile=5*1024*1024
const maxText=100000
const decoder=new TextDecoder('utf-8',{fatal:true})
class ImportError extends Error {}
const tooLong='This document is too long. Import a shorter extract or paste the relevant sections.'

async function word(data:Uint8Array){
 const {Unzip,UnzipInflate}=await import('fflate')
 let size=0,done=false
 const chunks:Uint8Array[]=[]
 const zip=new Unzip(file=>{
  if(file.name!=='word/document.xml')return
  file.ondata=(error,bytes,last)=>{
   if(error)throw error
   size+=bytes.length
   if(size>4*1024*1024)throw new ImportError(tooLong)
   chunks.push(bytes)
   done=last
  }
  file.start()
 })
 zip.register(UnzipInflate)
 for(let i=0;i<data.length&&!done;i+=4096)
  zip.push(data.subarray(i,i+4096),i+4096>=data.length)
 if(!done)throw Error()
 const bytes=new Uint8Array(size)
 let at=0
 for(const part of chunks){bytes.set(part,at);at+=part.length}
 const xml=decoder.decode(bytes)
 if(/<!DOCTYPE|<!ENTITY/i.test(xml))throw Error()
 const doc=new DOMParser().parseFromString(xml,'application/xml')
 if(doc.querySelector('parsererror')||doc.documentElement.localName!=='document')throw Error()
 const ns=doc.documentElement.namespaceURI
 const paragraphs=Array.from(doc.getElementsByTagNameNS(ns,'p'))
 return paragraphs.map(p=>Array.from(p.getElementsByTagNameNS(ns,'*')).map(n=>{
  if(n.localName==='t')return n.textContent
  if(n.localName==='br'||n.localName==='cr')return '\n'
  return n.localName==='tab'?'\t':''
 }).join('')).join('\n')
}

async function pdf(data:Uint8Array,scanner:Scanner,signal:AbortSignal,progress:Progress){
 const lib=await import('pdfjs-dist')
 lib.GlobalWorkerOptions.workerSrc=new URL('pdfjs-dist/build/pdf.worker.min.mjs',import.meta.url).toString()
 const task=lib.getDocument({data,disableFontFace:true,useWorkerFetch:false})
 const pages:string[]=[],empty:number[]=[]
 try{
  const doc=await task.promise
  if(doc.numPages>35)throw new ImportError('Choose a PDF of 35 pages or fewer.')
  for(let i=1;i<=doc.numPages;i++){
   signal.throwIfAborted()
   progress('Checking page '+i+' of '+doc.numPages+'…')
   const page=await doc.getPage(i)
   const content=await page.getTextContent()
   let text=''
   for(const item of content.items){
    if(!('str' in item))continue
    text+=item.str+(item.hasEOL?'\n':'')
    if(text.length>maxText)throw new ImportError(tooLong)
   }
   if(!text.trim()&&(await page.getOperatorList()).fnArray.length){
    const canvas=document.createElement('canvas')
    try{
     const base=page.getViewport({scale:1})
     const scale=Math.min(3,3000/Math.max(base.width,base.height),Math.sqrt(5000000/(base.width*base.height)))
     const viewport=page.getViewport({scale})
     canvas.width=Math.ceil(viewport.width)
     canvas.height=Math.ceil(viewport.height)
     await page.render({canvas,viewport}).promise
     text=await scanner.read(canvas,i,doc.numPages)
    }finally{canvas.width=canvas.height=0}
   }
   page.cleanup()
   if(!text.trim())empty.push(i)
   pages.push(text.trim())
   if(pages.join('\n').length>maxText)throw new ImportError(tooLong)
  }
  return {text:pages.join('\n\n'),note:empty.length?'No text found on pages '+empty.join(', ')+'. Check for missing content.':'Check the reading order, especially in columns and tables.'}
 }catch(e){
  if(e instanceof Error&&e.name==='PasswordException')throw new ImportError('This PDF is locked. Choose an unlocked copy.')
  throw e
 }finally{await task.destroy()}
}

export async function readBrief(file:File,signal:AbortSignal,progress:Progress){
 if(file.size>maxFile)throw new ImportError('Choose a file up to 5 MB.')
 if(!/\.(pdf|docx|txt|png|jpe?g)$/i.test(file.name))throw new ImportError('Choose PDF, DOCX, TXT, PNG or JPG.')
 if(!file.size)throw new ImportError('This file is empty. Choose another file.')
 const scanner=new Scanner(signal,progress)
 try{
  const image=/\.(png|jpe?g)$/i.test(file.name)
  const data=image?new Uint8Array():new Uint8Array(await file.arrayBuffer())
  const docx=/\.docx$/i.test(file.name)
  const result=image?await readImage(file,scanner):/\.pdf$/i.test(file.name)?await pdf(data,scanner,signal,progress):{
   text:docx?await word(data):decoder.decode(data),
   note:docx?'Main document text only. Check tables and any information inside images.':'Check the text before adding it to the message.'}
  if(result.text.includes('\0'))throw Error()
  if(result.text.length>maxText)throw new ImportError(tooLong)
  if(!result.text.trim())throw new ImportError('No readable text found. Try a clear English image or paste the text.')
  return {...result,scan:scanner.summary(),preview:scanner.preview,text:result.text.replace(/\r\n?/g,'\n').trim()}
 }catch(e){
  if(e instanceof ImportError)throw e
  throw new ImportError('Could not read this file. Check the format or paste the text instead.')
 }finally{await scanner.close()}
}

