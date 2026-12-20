const assert=require('node:assert/strict'),fs=require('fs'),{journey}=require('./assets/path')
const now=Date.parse('2026-12-20T13:00:00+08:00')
Date.now=()=>now
const V=[],tracker={active:new Map(),stats:{},position:t=>t.s}
const js=['estimates','guide'].map(n=>fs.readFileSync('assets/'+n+'.js','utf8')).join('\n')
const nearby=Function('V','tracker','setInterval','L','m',js+';return nearby')(V,tracker,()=>{},{layerGroup:()=>({addTo(){}})},{})
const routes=[],rows=[]
for(const id of ['line1','line2']){
 const stops=[0,1,2].map(i=>({id:'s'+i,latitude:i,longitude:0,cumulative_minutes:[0,5,id==='line1'?10:11][i]}))
 const d={id,stops}
 routes.push({id,directions:[d]})
 rows.push({route_id:id,route_direction_id:id,actual_start_stop_id:'s0',actual_end_stop_id:'s2',departure_times:[id==='line1'?'12:56':'12:50','13:20']})
}
const network={tree:a=>b=>({gap:0,min:a[0]===b[0]?0:25,meters:a[0]===b[0]?0:2000})}
function run(){return journey(network,[1],[2],rows,routes,780,(d,i,w)=>nearby(d,i,w,now))}
function car(id,line,s,next=1){
 const d=routes[line-1].directions[0]
 V.push({id,route_direction_id:d.id,source_time:now/1000,operating:true})
 tracker.active.set(id,{d,s,next,t:now/1000,rate:4.8,shape:{stops:[0,2400,4000]}})
}
assert.equal(run().bus.route.id,'line1')
car('slow',1,300);car('far',2,500);car('near',2,2256);car('passed',2,2405,2)
assert.equal(run().bus.route.id,'line2')
assert.equal(run().bus.arrival.vehicle,'near')
assert.equal(run().bus.total,6.5)
assert.equal(nearby(routes[1].directions[0],1,1,now).arrival.vehicle,'far')
V[2].source_time-=80
assert.equal(run().bus.route.id,'line1')
assert.equal(run().buses[1].arrival.vehicle,'far')
assert(!fs.readFileSync('assets/alerts.js','utf8').includes('serviceCar'))
console.log('PASS: live line 2 beats scheduled line 1, nearest reachable bus without trip ID, passed and stale buses ignored')
