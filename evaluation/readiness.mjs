import assert from 'node:assert/strict'
import {auditProject} from '../web/app/readiness.ts'

function row(id,type,label,status='confirmed',quote=label){
 return {id,type,label,status,evidence:status==='missing'?null:{quote}}
}
const base=[
 row('a','deliverable','Website'),row('b','feature','Contact form'),
 row('c','date','April 3'),row('d','constraint','Budget'),
 row('e','constraint','Limit or platform','confirmed','WordPress'),
 row('f','constraint','Assets ready'),row('g','constraint','Approval'),
 row('h','responsibility','Client handles reviews')
]
const check=(findings,questions=[])=>auditProject({findings,questions})
assert.equal(check([]).percent,0)
assert.equal(check(base).percent,100)
assert.equal(check(base).blockers.length,0)
const partial=[...base,row('i','constraint','Budget pending','unclear')]
assert.equal(check(partial).percent,88)
assert.equal(check(partial).blockers[0].name,'Budget')
assert.equal(check(partial,[{findingId:'i',draft:'500',answer:''}]).percent,88)
assert.equal(check(partial,[{findingId:'i',answer:'500'}]).percent,100)
assert.equal(check([row('p','feature','Payments','excluded')]).percent,0)
assert.equal(check([row('p','constraint','Limit or platform','confirmed','4 pages')]).areas[4].status,'missing')
assert.equal(check([...base,row('m','responsibility','Who writes the copy?','missing')]).confirmed,6)
assert.equal(check([row('a','feature','Booking'),row('b','feature','Forms')]).confirmed,1)
console.log('Readiness checks passed')
