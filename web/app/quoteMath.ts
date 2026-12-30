type Inputs={hours:string,rate:string,capacity:string,buffer:string,original:string,due:string}
export function quoteNumbers({hours,rate,capacity,buffer,original,due}:Inputs){
 const decimal=(s:string,max:number)=>/^\d{1,7}(?:\.\d{1,2})?$/.test(s)&&Number(s)<=max
 if(!decimal(hours,10000)||!Number(hours)||!decimal(rate,9999999)||!Number(rate)||
    !decimal(capacity,24)||Number(capacity)<0.25||!/^\d{1,2}$/.test(buffer)||Number(buffer)>50||
    (original!==''&&!decimal(original,9999999)))return null
 const hundred=(s:string)=>Math.round(Number(s)*100)
 const work=hundred(hours)*(100+Number(buffer))
 const fee=Number((BigInt(work)*BigInt(hundred(rate))+BigInt(5000))/BigInt(10000))
 const days=Math.ceil(work/(100*hundred(capacity)))
 if(!fee)return null
 let timing=days+' additional working day'+(days===1?'':'s')
 if(due){
  const date=new Date(due+'T00:00:00Z')
  if(!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==due)return null
  const label=()=>date.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})
  const start=label()
  let n=days
  while(n>0){
   date.setUTCDate(date.getUTCDate()+1)
   if(date.getUTCDay()!==0&&date.getUTCDay()!==6)n--
  }
  if(date.getUTCFullYear()>9999)return null
  timing+=' · '+start+' → '+label()+' (Mon–Fri, holidays not adjusted)'
 }
 return {fee,total:original?hundred(original)+fee:null,timing}
}

