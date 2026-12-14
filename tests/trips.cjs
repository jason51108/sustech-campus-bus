'use strict'
// Run with Node 18+ from the source directory.
const assert=require('node:assert/strict')
const T=require('../app/src/main/assets/trips.js'),routes=require('../app/src/main/assets/routes.json'),stops=require('../app/src/main/assets/stops.json')
const dirs=T.directions(routes,stops),groups=T.stations(stops)
const schedule=Object.entries(require('../app/src/main/assets/plans.json')).flatMap(([k,v])=>T.timetable(v,k,dirs))
const sunday='2026-12-13',monday='2026-12-14'
const pair=(id,d,hhmm,vs=[],target=null,eta=new Map())=>T.pair(id,dirs,schedule,vs,eta,target,T.at(d,hhmm))
const nextK1=pair('k1',sunday,'11:14')
assert.deepEqual(nextK1.map(c=>[c.tag,T.time(c.dep)]),[['明日首班','07:36'],['明日次班','07:46']])
assert.equal(pair('k2',sunday,'11:14')[0].first.title,'欣园总站')
assert.equal(pair('line1',monday,'06:40')[0].tag,'首班')
assert.equal(pair('line2',monday,'23:50')[0].tag,'明日首班')
assert.equal(pair('k1',monday,'12:16')[0].first.title,'科研楼')
assert.equal(pair('k2',monday,'12:14')[0].first.title,'二号门')
const bus={id:'sample',route_id:'line1',vehicle_type:'BUS',route_direction_id:'line1_cw',t:T.at(sunday,'11:13'),speed:15,latitude:22.6066,longitude:113.9983,current_position:{type:'between_stops',next_stop_id:'stop_hui_yuan_1',distance_to_next_stop:69}}
const parked={...bus,id:'parked',vehicle_type:'SHUTTLE',speed:0}
const a=pair('line1',sunday,'11:14',[bus,parked])
assert.equal(a[0].v.id,'sample')
assert.equal(a[0].next.title,'慧园')
assert.deepEqual(a.map(c=>T.time(c.dep)),['11:12','11:24'])
const dest=groups.find(g=>g.label==='欣园总站 · 终点')
const sorted=pair('line1',sunday,'11:14',[bus],dest)
assert.equal(sorted[0].stop.id,'stop_joy_highland_2')
assert.ok(sorted[0].due<=sorted[1].due)
assert.equal(pair('k1',sunday,'11:14',[],groups.find(g=>g.label==='行政楼')).length,0)
const prediction={...bus,source:'real_time',distance:70,eta_minutes:1,updated_at:new Date(T.at(sunday,'11:14')).toISOString()}
const arrivals=new Map([['stop_hui_yuan_1',[prediction]]])
assert.equal(pair('line1',sunday,'11:14',[bus],null,arrivals)[0].source,'实时预报')
prediction.updated_at=new Date(T.at(sunday,'11:05')).toISOString()
assert.equal(pair('line1',sunday,'11:14',[bus],null,arrivals)[0].source,'定位推算')
const canceled={...require('../app/src/main/assets/plans.json')[sunday][0],departures:[{time:'10:00',status:'CANCELLED'}]}
assert.equal(T.timetable([canceled],sunday,dirs).length,0)
for(const route of ['line1','line2','k1','k2']){
 for(let t=T.at(sunday,'00:00');t<T.at('2026-12-15','00:00');t+=5*T.minute){
  const p=T.pair(route,dirs,schedule,[],new Map(),null,t)
  assert.equal(p.length,2)
  assert.notEqual(p[0].uid,p[1].uid)
  assert.ok(p[1].dep>=p[0].dep&&p.every(c=>c.due>=t))
 }
}
console.log('OK: two days, four lines, 2304 time/route combinations plus ETA, stop, cancellation and GPS checks.')
// A pinned run must not silently change when the rows reorder or GPS drops.
const pinned=T.pin(a[0])
const other={...bus,id:'other'}
const resolve=(ref,vs,hm)=>T.follow(ref,dirs,schedule,vs,new Map(),null,T.at(sunday,hm))
assert.equal(resolve(pinned,[other,bus],'11:14').v.id,bus.id)
assert.equal(resolve(pinned,[other],'11:14').v,null)
const moved={...bus,t:T.at(sunday,'11:15'),longitude:113.9981,current_position:{type:'at_stop',next_stop_id:'stop_chuang_yuan_1'}}
assert.equal(resolve(pinned,[other,moved],'11:15').v.longitude,moved.longitude)
assert.equal(resolve(pinned,[{...moved,route_direction_id:'line2_ccw'}],'11:15').v,null)
const nextRef=T.pin(a[1])
assert.equal(resolve(nextRef,[other],'11:14').reason,'尚未发车')
assert.equal(resolve(nextRef,[],'11:25').reason,'暂无实时定位')
const departed={...bus,id:'departed',t:T.at(sunday,'11:26'),trip_id:'run-a'}
const nowRunning=resolve(nextRef,[departed],'11:26')
assert.equal(nowRunning.v.id,'departed')
assert.ok(T.isPinned(nextRef,nowRunning))
assert.equal(resolve(nextRef,[{...departed,trip_id:'run-b'}],'11:27').v,null)
const short=pair('k1',monday,'12:14')[0]
assert.equal(short.dir,'k1_short')
assert.equal(short.stops.length,6)
console.log('OK: vehicle lock, dropouts, changed directions, scheduled departure, reused vehicle ID and short service.')


