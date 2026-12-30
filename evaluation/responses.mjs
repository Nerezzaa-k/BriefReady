import assert from 'node:assert/strict'
import {responseRows,filters} from '../web/app/responses.ts'

const questions=['Booking','Launch','Budget','Content','Style','Assets'].map((text,id)=>({text,id:String(id)}))
const portal={questions:questions.slice(0,4),answers:{0:'Request form',1:'March',2:'INR 50k'}}
const counts=rows=>Object.values(filters).map(filter=>rows.filter(filter).length)
assert.deepEqual(counts(responseRows([],null)),[0,0,0,0,0,0])
assert.deepEqual(counts(responseRows(questions,portal)),[6,4,3,3,0,0])
const changed=questions.map(q=>({...q}))
Object.assign(changed[0],{answer:'Request form'})
Object.assign(changed[1],{draft:'March',disposition:'rejected'})
changed[2].text='New budget?'
changed[4].draft='Neutral'
assert.deepEqual(counts(responseRows(changed,portal)),[6,4,4,1,1,2])
assert.deepEqual(counts(responseRows(changed,null)),[6,0,3,1,1,1])
assert.deepEqual(counts(responseRows(changed,null,[{id:'3',text:'Yes',clarify:true}])),[6,0,4,1,1,2])
assert.equal(responseRows(questions,portal,[{id:'1',text:'May'}])[1].state,'Needs clarification')
assert.equal(responseRows(questions,portal,[{id:'1',text:'March'}])[1].state,'Awaiting review')
console.log('Response counts and conflict checks passed')
