const fs=require('fs'),assert=require('assert')
const read=n=>JSON.parse(fs.readFileSync('assets/'+n))
global.ll=v=>[v.latitude,v.longitude]
global.distance=Function(fs.readFileSync('assets/path.js','utf8')+';return distance')()
const {directionShape,locateVehicle}=require('./assets/progress')
for(let d of read('routes').flatMap(r=>r.directions)){
 const p=directionShape(d)
 assert.equal(p.stops.length,d.stops.length)
 let gaps=[]
 for(let i=0;i<p.stops.length;i++){
  let t=p.stops[i]
  gaps.push(Math.round(distance(p.pointAt(t),ll(d.stops[i]))))
  if(!i)continue
  let s=(t+p.stops[i-1])/2,[latitude,longitude]=p.pointAt(s)
  let live={latitude,longitude,current_position:{type:'between_stops',next_stop_id:d.stops[i].id}}
  let a=locateVehicle(d,live)
  assert(a&&a.next==i&&Math.abs(a.along-s)<1)
  assert.deepStrictEqual(a.passed.at(-1),a.ahead[0])
  assert.deepStrictEqual(a.ahead.at(-1),p.points.at(-1))
  let parked=locateVehicle(d,{...d.stops[i],current_position:{type:'at_stop',next_stop_id:d.stops[i].id}})
  assert(parked&&parked.first==i+1)
 }
 console.log(d.id,Math.round(p.length),gaps.join('/'))
}
