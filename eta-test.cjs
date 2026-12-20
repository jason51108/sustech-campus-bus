const fs=require('fs'),assert=require('assert')
global.ll=v=>[v.latitude,v.longitude]
global.distance=Function(fs.readFileSync('assets/path.js','utf8')+';return distance')()
const geo=require('./assets/progress')
global.locateVehicle=geo.locateVehicle
const tracker=require('./assets/predict').createPredictor()
const d=JSON.parse(fs.readFileSync('assets/routes')).flatMap(r=>r.directions).find(x=>x.id==='line2_ccw')
const b={d,i:7}
let last=null,changed=false,tests=0,token='42',forwarded
const Local={correctETA:(...values)=>forwarded=values},setInterval=()=>{},watchBus=b,alertState={token},alertToken=token,currentETA=b=>b.arrival
let {predictArrival,submitPrediction,countdown}=Function('tracker','setInterval','currentETA','watchBus','alertState','alertToken','Local',fs.readFileSync('assets/estimates.js','utf8')+';return {predictArrival,submitPrediction,countdown}')(tracker,setInterval,currentETA,watchBus,alertState,alertToken,Local)
for(let n=1;n<=50;n++){
 let v=require('./test-data/'+n+'.json').find(v=>v.route_direction_id==d.id&&v.current_position?.next_stop_num>=3&&v.current_position.next_stop_num<=8&&v.vehicle_type=='BUS')
 if(!v)continue
 let now=v.source_time*1000
 tracker.observe(v,d,now/1000)
 let row={trip_id:'example',eta_minutes:Math.max(1,8-v.current_position.next_stop_num),updated_at:new Date(now).toISOString()}
 b.arrival=predictArrival(b,row,v,now)
 assert(Number.isFinite(b.arrival.due)&&b.arrival.due>=now)
 if(b.arrival.model)tests++
 if(last&&last.due!==b.arrival.due)changed=true
 last=b.arrival
 submitPrediction(b)
 assert.equal(forwarded[1],Math.round(last.due))
}
assert(tests>1&&changed)
assert(predictArrival(b,null,null,last.fetched+10000)===last)
assert(predictArrival(b,null,null,last.fetched+40000)===null)
assert.equal(countdown(60000),'01:00')
assert.equal(countdown(-4000),'00:00')
console.log('PASS: '+tests+' model forecasts, correction, matching reminder deadline, expiry and countdown')
