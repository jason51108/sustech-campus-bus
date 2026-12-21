const fs=require('fs'),data=fs.readdirSync('test-data').filter(n=>n.endsWith('.json')).flatMap(n=>JSON.parse(fs.readFileSync('test-data/'+n))).sort((a,b)=>a.source_time-b.source_time),dirs=JSON.parse(fs.readFileSync('assets/routes')).flatMap(r=>r.directions)
global.ll=v=>[v.latitude,v.longitude]
global.distance=Function(fs.readFileSync('assets/path.js','utf8')+';return distance')()
global.locateVehicle=require('./assets/progress').locateVehicle

const {createPredictor}=require('./assets/predict')
const cut=data[0].source_time+.7*(data.at(-1).source_time-data[0].source_time)
const directions=[...new Set(data.filter(v=>v.source_time<=cut).map(v=>v.route_direction_id))]
function replay(calibration){
 const model=createPredictor({},calibration),pairs=[],seen=new Map()
 for(const v of data){
  const t=v.source_time,d=dirs.find(d=>d.id===v.route_direction_id)
  if(!v.operating||!d||seen.get(v.id)>=t)continue
  seen.set(v.id,t)
  const old=model.active.get(v.id)
  if(!model.observe(v,d,t)||!old||old.d!==d)continue
  const cur=model.active.get(v.id),dt=t-old.t,ds=cur.s-old.s
  if(dt<4||dt>20||ds< -45||ds>dt*14+45||old.trip&&cur.trip&&old.trip!==cur.trip)continue
  const pt=old.shape.pointAt(model.project(old,t))
  pairs.push({train:t<=cut,phase:old.parked?'parked':old.phase,error:distance(pt,ll(v))})
 }
 return {pairs,stats:model.stats}
}
const mean=a=>a.reduce((s,p)=>s+p.error,0)/a.length
const baseline=replay({}),calibration={directions}
// Fit one bounded speed multiplier per phase. Penalize large changes on sparse samples.
for(const phase of ['arrive','depart','travel']){
 const select=p=>p.train&&p.phase===phase
 const records=baseline.pairs.filter(select)
 if(records.length<4)continue
 let best=mean(records),factor=1
 for(let step=2;step<=15;step++){
  const k=step/10
  const score=mean(replay({directions,[phase]:k}).pairs.filter(select))+20*(k-1)**2/records.length
  if(score<best){best=score;factor=k}
 }
 calibration[phase]=factor
}
const trained=replay(calibration)
console.log('snapshots',data.length,'calibration',calibration)
for(const train of [true,false]){
 const metrics=res=>{
  const rows=res.pairs.filter(p=>p.train===train).sort((a,b)=>a.error-b.error)
  return {n:rows.length,mean:mean(rows),p90:rows[Math.ceil(rows.length*.9)-1].error}
 }
 console.log(train?'train':'holdout',metrics(baseline),metrics(trained))
}
const seed='const campusSeed='+JSON.stringify(trained.stats)+'\nconst campusCalibration='+JSON.stringify(calibration)+'\n'
if(process.argv.includes('--write'))fs.writeFileSync('assets/seed.js',seed)
if(process.argv.includes('--check'))require('node:assert/strict').equal(fs.readFileSync('assets/seed.js','utf8'),seed)
