// Position along a directed route, in metres. Only aggregate estimates are persisted.
function createPredictor(stats={},calibration={}){
 const active=new Map(),clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
 function learn(key,x){
  let old=stats[key],count=Math.min(60,(old?.n||0)+1)
  let rate=Math.max(.09,1/count)
  stats[key]={n:count,m:old?old.m+rate*(x-old.m):x}
 }
 function expected(key,prior){
  let s=stats[key];if(!s)return prior
  let w=s.n/(s.n+4)
  return w*s.m+(1-w)*prior
 }
 function observe(v,d,now){
  let id=v.id,t=+v.source_time,old=active.get(id)
  if(!d||!t||now-t>55||now<t-10||v.route_deviation){active.delete(id);return}
  let p=locateVehicle(d,v)
  if(!p){active.delete(id);return false}
  if(old&&old.d===d&&t<=old.t)return t===old.t
  let {shape,along:s,next,at}=p
  // Stop sequence may lag a moving vehicle. Require a better GPS fit beyond the stop.
  if(!at&&v.speed>=10&&next+1<shape.stops.length&&shape.stops[next]-s<3){
   const q=ll(v),limit=Math.min(shape.stops[next+1],s+75)
   const ahead=shape.candidates(q,shape.stops[next],limit).sort((a,b)=>a.gap-b.gap)[0]
   if(ahead&&ahead.s>s+5&&ahead.gap+4<distance(shape.pointAt(s),q)){
    next++;s=ahead.s
   }
  }
  let dt=old?t-old.t:0,ds=old?s-old.s:0
  if(!old||old.d!==d||dt<=0||dt>60||ds < -45||ds>dt*14+45||old.trip&&v.trip_id&&old.trip!=v.trip_id)old=null
  const prefix=d.id+'/'+v.vehicle_type+'/',key=i=>prefix+i
  let speed=v.speed==null?null:clamp(v.speed/3.6,0,11)
  let parked=at&&(speed==null||speed<1.2)
  let entered=parked?(old?.parked&&old.next===next?old.entered:t):null
  if(old&&old.parked&&!parked&&old.observed&&next>=old.next&&dt<26){
   let dwell=t-old.entered-dt/2
   if(dwell>=3&&dwell<=110){learn(key(old.next)+'/stop',dwell);learn('stop',dwell)}
  }
  let observed=parked&&!!old&&(old.parked?old.observed:dt<26)
  if(parked&&old&&!old.parked&&dt<26)entered-=dt/2
  if(old&&!old.parked&&!parked&&dt>=3&&dt<=30&&old.next===next&&ds/dt>1&&ds/dt<11){
   learn(key(next)+'/speed',ds/dt);learn('speed',ds/dt)
  }
  let dest=shape.stops[next],segment=next
  if(at&&next<shape.stops.length-1){segment++;dest=shape.stops[segment]}
  const cruise=clamp(expected(key(segment)+'/speed',expected('speed',4.7)),1.5,9)
  const measured=old&&dt>2&&!old.parked&&!parked&&ds>=0?clamp(ds/dt,0,10):null
  let rate=speed??measured??cruise
  if(rate>.3)rate=rate*.59+(measured??rate)*.23+cruise*.18
  else rate=0
  let wait=0
  if(parked){
   wait=Math.max(0,expected(key(next)+'/stop',expected('stop',14))-(t-entered))
   rate=next===0||segment===next||t-entered>38?0:cruise*.48
  }
  if(at&&!parked&&next<shape.stops.length-1&&v.current_position?.distance_to_next_stop>12){
   const near=shape.candidates(ll(v),shape.stops[Math.max(0,next-1)],dest).sort((a,b)=>a.gap-b.gap)[0]
   if(near&&near.gap<25)s=near.s
  }
  // Learn residual speed from the preceding forecast only, grouped by reported pace.
  if(old?.bucket&&dt>=4&&dt<=20&&ds>=0&&ds<dt*12&&old.next===next&&!parked){
   learn(old.bucket,clamp(ds/dt-old.rawRate,-4,4))
  }
  const rawRate=rate,bucket=!parked&&rate>0?'pace/'+v.vehicle_type+'/'+Math.floor(rate/2):null
  if(bucket)rate=clamp(rate+expected(bucket,0)*.65,.2,11)
  // Calibrate short-horizon motion separately on arrival and departure.
  const phase=at?(old?.parked?'depart':'arrive'):'travel'
  if(!parked&&rate>0&&calibration.directions?.includes(d.id)){
   const k=calibration[phase]??1
   rate=clamp(rate*k,0,11)
  }
  const state={phase,bucket,rawRate,id,d,t,s,next,trip:v.trip_id,shape,dest,rate,wait,parked,observed,entered,stamp:now}
  if(old){
   state.floor=Math.max(old.floor||0,old.displayed||0,position(old,now))
   let previous=position(old,now),delta=previous-project(state,now)
   if(Math.abs(delta)<155){
    state.error=delta;state.correct=clamp(Math.abs(delta)/5,2.2,9)
   }
  }
  active.set(id,state)
  return true
 }
 function project(a,now){
  let age=clamp(now-a.t,0,24)
  let time=Math.max(0,age-a.wait)
  if(a.parked)time=clamp(time,0,4)
  let meters=a.rate*(time>13?13+7*(1-Math.exp(-(time-13)/7)):time)
  if(!a.rate)return a.s
  let remaining=Math.max(0,a.dest-a.s)
  let brake=Math.min(remaining,a.rate*3)
  if(meters>remaining-brake&&brake>.01)meters=remaining-brake*Math.exp(-(meters-remaining+brake)/brake)
  return Math.min(a.dest,a.s+meters)
 }
 function position(a,now){
  let target=project(a,now)
  if(!a.error)return target
  const t=clamp((now-a.stamp)/a.correct,0,1)
  return clamp(target+a.error*(1-t*t*(3-2*t)),0,a.shape.length)
 }
 function sample(v,now){
  let a=active.get(v.id)
  if(!a||a.d.id!=v.route_direction_id)return {pt:ll(v)}
  let s=Math.max(a.floor||0,a.displayed||0,position(a,now))
  a.displayed=s
  return {pt:a.shape.pointAt(s),s,age:now-a.t}
 }
 return {stats,active,observe,sample,project,position}
}
if(typeof module!='undefined')module.exports={createPredictor}
