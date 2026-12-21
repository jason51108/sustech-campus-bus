const assert=require('node:assert/strict')
const fs=require('node:fs')
global.ll=v=>[v.latitude,v.longitude]
global.distance=Function(fs.readFileSync('assets/path.js','utf8')+';return distance')()
const {locateVehicle,directionShape}=require('./assets/progress')
global.locateVehicle=locateVehicle
const {createPredictor}=require('./assets/predict')
const routes=JSON.parse(fs.readFileSync('assets/routes'))
const route=id=>routes.find(r=>r.id===id)
const localStorage={getItem(){return null},setItem(){}}
const motion=fs.readFileSync('assets/motion.js','utf8').split('function movingPoint')[0]
const record=Function('localStorage','route','createPredictor',fs.readFileSync('assets/seed.js','utf8')+'\n'+motion+';return recordObservations')(localStorage,route,createPredictor)
for(const r of routes)for(const d of r.directions){
 const shape=directionShape(d),[latitude,longitude]=shape.pointAt(shape.stops[1]/2)
 const current_position={next_stop_id:d.stops[1].id,next_stop_num:d.stops[1].sequence,type:'between_stops'}
 const v={id:d.id,route_id:r.id,route_direction_id:d.id,current_position,latitude,longitude,source_time:Date.now()/1000}
 for(const bad of [{route_deviation:true},{current_position:null},{latitude:NaN},{longitude:longitude+.01},
  {route_direction_id:'unknown'},{current_position:{...current_position,next_stop_num:999}},
  {current_position:{...current_position,next_stop_num:d.stops[0].sequence}},
  {current_position:{...current_position,route_deviation_meters:70}}]){
  assert.deepEqual(record([v]),[v])
  assert.deepEqual(record([{...v,...bad}]),[])
  assert.deepEqual(record([v]),[v])
 }
}
console.log('PASS hide invalid reports and restore valid vehicles for all directions')
