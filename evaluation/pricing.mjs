import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {assess,calculate,taskKey} from '../web/app/pricing.ts'

const project=JSON.parse(readFileSync(new URL('../web/sample.json',import.meta.url)))
const tasks=project.versions[0].tasks
const plan={currency:'INR',rate:'1500',budget:'35000',buffer:10,
  hours:Object.fromEntries(tasks.map((t,i)=>[taskKey(t),i?'4':'12'])),
  extras:{'change:c':{on:true,hours:'8'}}}
const quote=()=>calculate(plan,tasks,assess(project).risks)
assert.deepEqual(quote(),{base:2640000,total:3960000,delta:1320000,hours:16,added:8,partial:false,gap:-460000})
assert.equal(assess(project).risks.length,5)
project.changes[0].status='rejected'
assert.equal(quote().delta,0)
assert.equal(quote().gap,860000)
plan.budget=''
assert.equal(quote().gap,null)
plan.rate='0.01'
plan.buffer=0
plan.hours[taskKey(tasks[0])]='0.5'
assert.equal(quote().base,5)
tasks[0].text='Revised task'
assert.equal(quote().partial,true)
assert.equal(quote().hours,4)
console.log('Pricing checks passed')
