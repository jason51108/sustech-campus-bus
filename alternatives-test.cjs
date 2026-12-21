const assert = require('node:assert/strict')
const {journey} = require('./assets/path')
const stops = ['A','B'].map((id,i)=>({id,latitude:i+1,longitude:0,cumulative_minutes:i*4}))
const routes = [{id:'line1',directions:[{id:'cw',stops}]}]
const rows = [{route_id:'line1',route_direction_id:'cw',actual_start_stop_id:'A',actual_end_stop_id:'B',departure_times:['08:25']}]
function compare(access,exit,direct){
 const network={tree:([start])=>([end])=>{
  const min=end===3?direct:start===0?access:exit
  return {min,meters:min*75,gap:0}
 }}
 return journey(network,[0],[3],rows,routes,480)
}
for(const [access,exit,direct] of [[2,3,5],[19,1,35],[2,19,45],[3,2,31]]){
 const {walk,bus}=compare(access,exit,direct)
 assert.equal(walk.min,direct)
 assert.ok(bus)
 assert.equal(bus.total,access+bus.wait+4+exit)
}
assert.equal(compare(27,1,35).bus,undefined)
console.log('Walking and bus alternatives passed')
