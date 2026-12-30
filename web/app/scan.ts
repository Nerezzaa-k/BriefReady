import type {Worker as TextWorker} from 'tesseract.js'

export type Progress=(message:string)=>void
export class Scanner {
 private worker?:TextWorker
 private status=''
 private pages:number[]=[]
 private uncertain:number[]=[]
 preview=''
 constructor(private signal:AbortSignal,private progress:Progress){}
 async read(canvas:HTMLCanvasElement,page:number,total:number){
  this.signal.throwIfAborted()
  this.status='Reading '+(page?'page '+page+' of '+total:'image')
  if(!this.worker){
   this.progress('Preparing English text recognition…')
   const {createWorker}=await import('tesseract.js')
   this.signal.throwIfAborted()
   const root=location.origin+'/ocr'
   this.worker=await createWorker('eng',1,{
    workerPath:root+'/worker.min.js',langPath:root,corePath:root,workerBlobURL:false,
    logger:({status,progress})=>{
     if(status==='recognizing text')this.progress(this.status+' · '+Math.round(progress*100)+'%')
    }
   })
  }
  this.signal.throwIfAborted()
  this.progress(this.status+'…')
  const worker=this.worker
  let cancel:()=>void
  const stopped=new Promise<never>((_,reject)=>{cancel=()=>reject(new Error('Cancelled'))})
  this.signal.addEventListener('abort',cancel!)
  try{
   const {data}=await Promise.race([worker.recognize(canvas),stopped])
   if(!data.text.trim())return ''
   this.pages.push(page)
   if(data.confidence<75)this.uncertain.push(page)
   if(!this.preview)this.preview=canvas.toDataURL('image/jpeg',.86)
   return data.text.trim()
  }finally{this.signal.removeEventListener('abort',cancel!)}
 }
 summary(){
  if(!this.pages.length)return ''
  const pages=this.pages[0]?' · PDF pages '+this.pages.join(', '):''
  return 'English OCR'+pages+(this.uncertain.length?' · Check unclear text'+(pages?' on pages '+this.uncertain.join(', '):''):'')
 }
 async close(){await this.worker?.terminate()}
}

export async function readImage(file:File,scanner:Scanner){
 const bitmap=await createImageBitmap(file)
 const canvas=document.createElement('canvas')
 try{
  const scale=Math.min(2,3000/Math.max(bitmap.width,bitmap.height),Math.sqrt(5000000/(bitmap.width*bitmap.height)))
  canvas.width=Math.ceil(bitmap.width*scale)
  canvas.height=Math.ceil(bitmap.height*scale)
  const ctx=canvas.getContext('2d')!
  ctx.fillStyle='#fff'
  ctx.fillRect(0,0,canvas.width,canvas.height)
  ctx.drawImage(bitmap,0,0,canvas.width,canvas.height)
  return {text:await scanner.read(canvas,0,1),note:'Compare the text with the image, especially names, prices and dates.'}
 }finally{bitmap.close();canvas.width=canvas.height=0}
}

