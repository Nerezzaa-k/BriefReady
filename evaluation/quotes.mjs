import assert from 'node:assert/strict'
import {quoteNumbers} from '../web/app/quoteMath.ts'
const data={hours:'8',rate:'1500',capacity:'6',buffer:'10',original:'26400',due:'2027-01-15'}
const quote=quoteNumbers(data)
assert.equal(quote.fee,1320000)
assert.equal(quote.total,3960000)
assert.match(quote.timing,/2 additional working days.*19 Jan 2027/)
assert.equal(quoteNumbers({...data,hours:'0.5',rate:'33.33',buffer:'0'}).fee,1667)
assert.equal(quoteNumbers({...data,original:''}).total,null)
for(const bad of [{capacity:'0'},{buffer:'52'},{rate:''},{hours:'-2'},{due:'2027-02-30'},{original:'foo'}])
 assert.equal(quoteNumbers({...data,...bad}),null)
console.log('All quote math checks passed')

