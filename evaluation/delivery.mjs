import assert from 'node:assert/strict'
import {deliveryFor,blockers,dependsOn,reconcile} from '../web/app/delivery.ts'
const v={tasks:['Design','Build','Test'].map(id=>({id,text:id}))}
const rows=deliveryFor(v)
rows[1].requires=['Design']
rows[2].requires=['Build']
assert.equal(dependsOn(rows,'Test','Design'),true)
assert.equal(dependsOn(rows,'Design','Build'),false)
assert.equal(blockers(rows,rows[2])[0].id,'Build')
const done=rows.map(r=>({...r,state:'Completed',owner:'Studio',proof:'Done'}))
const reopened=reconcile([{...rows[0]},...done.slice(1)])
assert.deepEqual(reopened.map(r=>r.state),['Pending','Pending','Pending'])
const changed=deliveryFor({tasks:[v.tasks[0],{id:'Build',text:'Code'},v.tasks[2]]},done,v)
assert.deepEqual(changed.map(r=>r.state),['Completed','Pending','Pending'])
assert.equal(changed[1].proof,'')
assert.equal(changed[1].owner,'Studio')
assert.deepEqual(deliveryFor({tasks:v.tasks.slice(1)},done,v)[0].requires,[])
const cycle=deliveryFor(v,[{...rows[0],requires:['Test']},...rows.slice(1)])
assert.deepEqual(cycle[0].requires,[])
assert.equal(done[1].state,'Completed')
console.log('Delivery status, dependencies and version carry-over passed')
