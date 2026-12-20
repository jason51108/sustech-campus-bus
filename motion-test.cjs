const fs=require('fs'),assert=require('assert')
global.ll=v=>[v.latitude,v.longitude]
global.distance=Function(fs.readFileSync('assets/path.js','utf8')+';return distance')()
const geo=require('./assets/progress')
global.locateVehicle=geo.locateVehicle
const model=require('./assets/predict').createPredictor()
for(let d of JSON.parse(fs.readFileSync('assets/routes')).flatMap(r=>r.directions)){
 const shape=geo.directionShape(d)
 let id=d.id,len=shape.stops[1]
 function v(s,t,speed=18,at=false){let [latitude,longitude]=shape.pointAt(s);return {id,latitude,longitude,speed,vehicle_type:'BUS',route_direction_id:id,source_time:t,current_position:{next_stop_id:d.stops[1].id,type:at?'at_stop':'between_stops'}}}
 let start=v(5,100)
 model.observe(start,d,100)
 assert(model.sample(start,105).s>5)
 assert(model.sample(start,125).s<=len)
 assert.equal(model.sample(start,125).s,model.sample(start,150).s)
 let t=110,last=model.sample(start,t).s
 model.observe(v(40,t),d,t)
 assert(Math.abs(model.sample(start,t).s-last)<.001)
 model.observe(start,d,111)
 assert.equal(model.active.get(id).t,110)
 model.observe(v(60,120,0),d,120)
 assert.equal(model.sample(start,131).s,model.sample(start,143).s)
 model.observe({...v(66,130),route_deviation:true},d,130)
 assert(!model.active.has(id))
}
let args,trip={walk:{}},fromPoint={pt:[22.61,113.99]},toPoint={pt:[22.6,113.995]},english=false,Local={walkMaps(...a){args=a}}
eval('function beginWalk()'+fs.readFileSync('assets/guide.js','utf8').split('function beginWalk()')[1]+';beginWalk()')
assert.deepEqual(args,[...fromPoint.pt,...toPoint.pt,false])
console.log('PASS: motion, correction, stop, duplicate reports, timeout, deviation, external walking coordinates')
