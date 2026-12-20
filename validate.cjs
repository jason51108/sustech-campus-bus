const fs=require('fs')
global.ll=v=>[v.latitude,v.longitude]
global.distance=Function(fs.readFileSync('assets/path.js','utf8')+';return distance')()
global.locateVehicle=require('./assets/progress').locateVehicle
const routes=JSON.parse(fs.readFileSync('assets/routes')).flatMap(r=>r.directions)
const model=require('./assets/predict').createPredictor(),errors=[],seen=new Map()
for(let file of fs.readdirSync('test-data').sort((a,b)=>parseInt(a)-parseInt(b))){
 let list;try{list=JSON.parse(fs.readFileSync('test-data/'+file))}catch{continue}
 for(let v of list.filter(v=>v.operating)){
 let d=routes.find(d=>d.id===v.route_direction_id),t=v.source_time
 if(!d||seen.get(v.id)>=t)continue
 const last=model.active.get(v.id),p=locateVehicle(d,v)
 if(last&&last.d===d&&p&&t-last.t>=4&&t-last.t<=20&&Math.abs(p.along-last.s)<180){
 errors.push([distance(last.shape.pointAt(model.project(last,t)),ll(v)),distance(last.raw,ll(v))])}
 model.observe(v,d,t);if(model.active.has(v.id))model.active.get(v.id).raw=ll(v);seen.set(v.id,t)
 }}
console.log('pairs',errors.length,'average',errors.reduce((a,v)=>a.map((n,i)=>n+v[i]/errors.length),[0,0]),'p50/p90/max', [.5,.9,1].map(q=>errors.map(e=>e[0]).sort((x,y)=>x-y)[Math.ceil(q*errors.length)-1]),'speed',model.stats.speed,'dwell',model.stats.stop)
fs.writeFileSync('assets/seed.js','const campusSeed='+JSON.stringify(model.stats))

