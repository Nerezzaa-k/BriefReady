import assert from 'node:assert/strict'
import {messageFor,splitReply} from '../web/app/communication.ts'

const qs=['Should visitors request a time, reserve a live slot or do something else?',
 'What budget range should we plan for?', 'When is the work due?', 'Who writes the copy?']
 .map((text,i)=>({text,id:String(i+1)}))
const ids=raw=>splitReply(raw,qs).map(r=>r.id)
assert.deepEqual(ids('1. Just a request form. We call them back. 2. ₹35,000\n3) 12 March 2027'),['1','2','3'])
assert.deepEqual(ids('Budget ₹35,000. Launch on 12 March 2027. We provide copy.'),['2','3','4'])
assert.deepEqual(ids('1. Budget is ₹400\n7) A new logo'),['',''])
assert.deepEqual(ids('Budget and launch pending. Thanks!'),['',''])
assert.deepEqual(ids('बजट ₹१२,०००। कॉपी हम देंगे।'),['2','4'])
assert.deepEqual(ids('Just a request form. We call them back.'),['1'])
assert.equal(splitReply('2. USD 30.50',qs)[0].text,'USD 30.50')
assert.equal(splitReply('Budget ₹400',[...qs,qs[1]])[0].id,'')
for(const tone of ['Friendly','Formal','Concise']){
 const email=messageFor('Willow',qs,true,tone,false)
 const chat=messageFor('Willow',qs,false,tone,true)
 assert.ok(email.startsWith('Subject: Project questions · Willow'))
 assert.ok(chat.startsWith('*Follow-up · Willow*'))
 assert.ok(qs.every(q=>chat.includes(q.text)&&email.includes(q.text)))
}
console.log('Message formats and multi-answer matching checks passed')
