import assert from 'node:assert/strict'
import {compare} from '../web/app/versionDiff.ts'

const task={id:'a',text:'Design the shop',status:'active',evidence:[{sourceId:'message',quote:'shop',start:0,end:4}]}
const v={tasks:[task],outOfScope:['chat','chat','checkout'],unresolved:['budget']}
const before=JSON.stringify(v)
assert.deepEqual(compare(v,{...v,criteria:['Confirmation arrives']}).filter(r=>r.state==='Added').map(r=>r.section),['Acceptance criteria'])
assert.equal(compare(v,{...v,tasks:[{...task,functional:true}]})[0].state,'Edited')
const rows=compare(v,{...v,tasks:[{...task,text:'Design the catalogue'}],outOfScope:['checkout','chat']})
assert.deepEqual(rows.map(r=>r.state),['Edited','Unchanged','Removed','Unchanged','Unchanged'])
assert.equal(compare(v,{...v,tasks:[{...task,id:'other'}]}).filter(r=>r.state!=='Unchanged').length,2)
assert.equal(compare(v,{...v,tasks:[{...task,evidence:[{...task.evidence[0],sourceId:'reply'}]}]})[0].state,'Edited')
assert.ok(compare(v,structuredClone(v)).every(r=>r.state==='Unchanged'))
assert.equal(JSON.stringify(v),before)
console.log('Version comparison checks passed')

