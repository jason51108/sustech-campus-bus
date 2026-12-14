'use strict'
// Service dates and wall times are always in China Standard Time.
const Trips = (() => {
  const minute=60000, day=86400000
  const date=t=>new Date(t+8*3600000).toISOString().slice(0,10)
  const time=t=>Number.isFinite(t)?new Date(t+8*3600000).toISOString().slice(11,16):'待定'
  const at=(date,hhmm)=>Date.parse(date+'T'+hhmm.slice(0,5)+':00+08:00')
  const dateLabel=(t,now)=>date(t)===date(now)?'':date(t)===date(now+day)?'明日':date(t)===date(now+2*day)?'后天':(new Date(t+8*3600000).getUTCDate()+'日')
  const routeLabel=id=>id.startsWith('line')?id.slice(-1)+' 路':id.toUpperCase()
  function stations(stops) {
    // Keep the two visits on a loop distinct, but combine opposite platforms of one stop.
    const groups=new Map()
    for(const s of stops){
      const loop=['欣园总站','慧园','荔园'].includes(s.group_name_zh)
      const key=loop?s.id:s.group_id
      const label=s.group_name_zh+(loop?' · '+(s.group_name_zh==='欣园总站'?(s.name_zh==='1'?'始发':'终点'):s.name_zh):'')
      if(!groups.has(key))groups.set(key,{key,label,ids:[],lines:new Set()})
      const g=groups.get(key)
      g.ids.push(s.id)
      for(const d of s.directions)g.lines.add(d.route_id)
    }
    return [...groups.values()].sort((a,b)=>b.lines.size-a.lines.size||a.label.localeCompare(b.label,'zh'))
  }
  function directions(routes,stops) {
    const index=new Map(stops.map(s=>[s.id,s.group_name_zh]))
    const table=new Map()
    for(const r of routes)for(const d of r.directions){
      if(!Array.isArray(d.stops))continue
      const stops=d.stops.map(s=>({...s,title:index.get(s.id)||s.name_zh,min:Number(s.cumulative_minutes)})).sort((x,y)=>x.sequence-y.sequence)
      if(stops.length>1)table.set(d.id,{id:d.id,route:r.id,stops})
    }
    return table
  }
  function timetable(groups,serviceDate,dirs){
    const trips=[]
    for(const g of groups){
      const dir=dirs.get(g.route_direction_id)
      if(!dir||dir.route!==g.route_id)continue
      const start=g.actual_start_stop_id?dir.stops.findIndex(s=>s.id===g.actual_start_stop_id):0
      const end=g.actual_end_stop_id?dir.stops.findIndex(s=>s.id===g.actual_end_stop_id):dir.stops.length-1
      if(start<0||end<=start)continue
      const stops=dir.stops.slice(start,end+1).map(s=>({...s,min:s.min-dir.stops[start].min}))
      const entries=g.departures??(g.departure_times||[]).map(time=>({time}))
      for(const entry of entries){
        if(/CANCEL|SUSPEND|DELETE|SKIP|REMOVE|ABORT/.test((entry.status+' '+entry.change).toUpperCase()))continue
        if(!/^\d\d:\d\d/.test(entry.time))continue
        const dep=at(serviceDate,entry.time)
        if(!Number.isFinite(dep))continue
        const uid=entry.daily_departure_id||[serviceDate,dir.id,g.vehicle_type,entry.time].join(':')
        if(/^\d{4}-\d\d-\d\d:/.test(uid)&&!uid.startsWith(serviceDate+':'))continue
        trips.push({dep,uid,dir:dir.id,route:g.route_id,type:g.vehicle_type,stops,status:entry.status})
      }
    }
    return trips.sort((a,b)=>a.dep-b.dep)
  }
  const dist=(a,b)=>Math.hypot((a.latitude-b.latitude)*111200,(a.longitude-b.longitude)*102700)
  // Translate the vehicle's stop sequence into minutes since it left the terminus.
  function locate(v,dir){
    if(!dir||v.route_deviation===true)return null
    const pos=v.current_position||{},stops=dir.stops
    let i=stops.findIndex(s=>s.id===pos.next_stop_id)
    if(i<0&&pos.next_stop_num)i=stops.findIndex(s=>s.sequence===pos.next_stop_num)
    if(i<0&&v.next_stop_name)i=stops.findIndex(s=>s.title===v.next_stop_name.replace(/站$/,'')||s.title===v.next_stop_name)
    if(i<0)return null
    const s=stops[i],prev=stops[i-1],here=pos.type==='at_stop'
    const distance=Number.isFinite(pos.distance_to_next_stop)?pos.distance_to_next_stop:dist(v,s)
    const fraction=here||!prev?0:Math.min(1,distance/Math.max(1,dist(prev,s),distance+dist(v,prev)))
    const progress=s.min-(prev?fraction*(s.min-prev.min):0)
    return {i,here,progress,distance:here?0:distance,estimate:v.t-progress*minute}
  }
  function targetIndex(stops,target,from){
    if(!target)return from
    return stops.findIndex((s,i)=>i>=from&&target.ids.includes(s.id))
  }
  function prediction(v,stop,meters,arrivals,now){
    const matches=(arrivals.get(stop.id)||[]).filter(a=>{
      const age=now-Date.parse(a.updated_at)
      return a.source==='real_time'&&a.route_id===v.route_id&&a.route_direction_id===v.route_direction_id&&
        (!a.vehicle_type||a.vehicle_type===v.vehicle_type)&&Number.isFinite(a.eta_minutes)&&a.eta_minutes>=0&&age<120000&&age>=-60000
    })
    const precise=v.trip_id&&matches.find(a=>a.trip_id===v.trip_id)
    // A bus often has no trip ID. Avoid taking the ETA of a different bus on the same line.
    const candidates=matches.filter(a=>!a.trip_id&&Number.isFinite(a.distance)&&Math.abs(a.distance-meters)<Math.max(100,meters*0.25))
    const a=precise||(candidates.length===1?candidates[0]:null)
    if(!a)return null
    const eta=Date.parse(a.updated_at)+a.eta_minutes*minute
    return eta<now-minute?null:Math.max(eta,now)
  }
  function active(v,dir,pos,trip,target,arrivals,now){
    const stops=dir.stops, next=stops[pos.i]
    const idx=targetIndex(stops,target,pos.i)
    if(idx<0||!stops[idx])return null
    const stop=stops[idx]
    let meters=pos.distance
    for(let i=pos.i+1;i<=idx;i++)meters+=dist(stops[i-1],stops[i])*1.17
    const eta=prediction(v,stop,meters,arrivals,now)
    const arrived=pos.here&&idx===pos.i
    const due=arrived?v.t:(eta??Math.max(now,v.t+(stop.min-pos.progress)*minute))
    return {route:v.route_id,dir:dir.id,stops,v,trip,dep:trip?.dep??pos.estimate,due,stop,next,idx,
      here:pos.here,arrived,source:arrived?'已到站':eta!==null?'实时预报':'定位推算',
      uid:'car:'+v.id,first:stops[0],inService:true}
  }
  function planned(t,target,now){
    if(t.status==='COMPLETED')return null
    const inService=t.dep<=now
    const firstIndex=inService?t.stops.findIndex(s=>t.dep+s.min*minute>=now):0
    if(firstIndex<0)return null
    const idx=targetIndex(t.stops,target,inService?firstIndex:1)
    if(idx<0||!t.stops[idx])return null
    const stop=t.stops[idx]
    return {route:t.route,dir:t.dir,trip:t,dep:t.dep,due:t.dep+stop.min*minute,stop,idx,
      stops:t.stops,next:inService?t.stops[firstIndex]:t.stops[1],first:t.stops[0],inService,
      source:inService?'时刻表推算':'计划到站',uid:t.uid}
  }
  function assignments(route,dirs,plans,vehicles,now){
    const times=plans.filter(t=>t.route===route)
    const inUse=new Set()
    const cars=vehicles.filter(v=>v.route_id===route).map(v=>{
      const dir=dirs.get(v.route_direction_id)
      return {v,dir,pos:locate(v,dir)}
    }).filter(x=>x.pos&&x.dir.route===route)
    // Link only a plausible departure on the same route, direction and vehicle type.
    const links=[]
    for(const car of cars)for(const t of times){
      if(t.dir!==car.dir.id||t.type!==car.v.vehicle_type||t.dep>now||t.status==='COMPLETED')continue
      const delta=Math.abs(t.dep-car.pos.estimate)
      if(delta<=4*minute)links.push({car,t,delta})
    }
    for(const {car,t} of links.sort((a,b)=>a.delta-b.delta)){
      if(!car.trip&&!inUse.has(t.uid)){car.trip=t;inUse.add(t.uid)}
    }
    return {cars,inUse,times}
  }
  function pair(route,dirs,plans,vehicles,arrivals,target,now){
    const {cars,inUse,times}=assignments(route,dirs,plans,vehicles,now)
    const running=[]
    for(const {v,dir,pos,trip} of cars){
      // Unmatched parked vehicles may keep sending coordinates for hours.
      if(!trip&&v.speed===0&&!pos.here)continue
      const result=active(v,dir,pos,trip,target,arrivals,now)
      if(result)running.push(result)
    }
    const schedule=times.filter(t=>!inUse.has(t.uid)).map(t=>planned(t,target,now)).filter(Boolean)
    const future=schedule.filter(c=>!c.inService)
    const inferred=schedule.filter(c=>c.inService)
    const byArrival=(a,b)=>a.due-b.due
    let pair
    if(target){
      // At a chosen stop compare the soonest two arrivals, including two moving vehicles.
      pair=[...running,...inferred,...future].sort(byArrival).slice(0,2)
    }else{
      // With no stop selected, show the latest active run and the next departure.
      const matched=running.filter(c=>c.trip)
      const current=(matched.length?matched:running.length?running:inferred).sort((a,b)=>b.dep-a.dep)[0]
      pair=current?[current,...future.slice(0,1)]:future.slice(0,2)
    }
    for(const [i,c] of pair.entries()){
      const when=dateLabel(c.dep,now)
      const startsDay=times.find(t=>date(t.dep)===date(c.dep))?.dep===c.dep
      c.when=when
      c.tag=when?when+(startsDay?'首班':i===1&&date(c.dep)===date(pair[0].dep)?'次班':'班次'):
        (i===0?(c.inService?'本班':startsDay?'首班':'下一班'):
        (!pair[0].inService&&pair[0].tag==='下一班'?'再下一班':'下一班'))
    }
    return pair
  }
  // Retain the departure identity, never a screen column. A vehicle can serve
  // several runs of one loop. Once bound, never substitute a different vehicle.
  function pin(c){
    return {base:c,vehicle:c.v?.id,tripId:c.v?.trip_id,position:c.next?.sequence,card:c}
  }
  function forVehicle(v,dirs,plans,vehicles,arrivals,now){
    const {cars}=assignments(v.route_id,dirs,plans,vehicles,now)
    const car=cars.find(x=>x.v.id===v.id)
    if(!car)return null
    return active(v,car.dir,car.pos,car.trip,null,arrivals,now)
  }
  function samePlan(a,b){
    return !!a&&!!b&&a.dir===b.dir&&a.dep===b.dep&&a.type===b.type&&
      a.stops[0].id===b.stops[0].id&&a.stops.at(-1).id===b.stops.at(-1).id
  }
  function isPinned(ref,c){
    if(!ref||!c||ref.ended||c.dir!==ref.base.dir)return false
    if(ref.vehicle&&c.v)return ref.vehicle===c.v.id&&(!ref.tripId||!c.v.trip_id||ref.tripId===c.v.trip_id)
    return samePlan(ref.base.trip,c.trip)
  }
  function follow(ref,dirs,plans,vehicles,arrivals,target,now){
    const b=ref.base,dir=dirs.get(b.dir)
    const schedule=plans.find(t=>samePlan(t,b.trip))
    const until=b.dep+(b.stops.at(-1).min+10)*minute
    function unavailable(reason,ended=false){
      if(ended)ref.ended=reason
      return {...b,v:null,arrived:false,inService:now>=b.dep,reason}
    }
    if(ref.ended)return unavailable(ref.ended)
    if(now>until||schedule?.status==='COMPLETED')return unavailable('本班已结束',true)
    if(b.trip&&!schedule&&plans.some(t=>date(t.dep)===date(b.dep)&&t.route===b.route))return unavailable('班次有变，请重选')
    if(now<b.dep&&!ref.vehicle)return {...b,reason:'尚未发车'}
    if(!dir)return unavailable('暂无线路数据')
    if(!ref.vehicle&&schedule){
      const {cars}=assignments(b.route,dirs,plans,vehicles,now)
      const found=cars.find(x=>x.trip===schedule)
      if(found)ref.vehicle=found.v.id
    }
    const v=vehicles.find(v=>v.id===ref.vehicle&&v.route_id===b.route&&v.route_direction_id===b.dir)
    if(!v)return unavailable('暂无实时定位')
    if(ref.tripId&&v.trip_id&&ref.tripId!==v.trip_id)return unavailable('本班已结束',true)
    const pos=locate(v,dir)
    if(!pos)return unavailable('定位待确认')
    const seq=dir.stops[pos.i].sequence
    if(ref.position>dir.stops.length/2&&seq<=2&&ref.position-seq>2)return unavailable('本班已结束',true)
    ref.position=seq
    if(v.trip_id)ref.tripId=v.trip_id
    const current=active(v,dir,pos,schedule||b.trip,target,arrivals,now)||active(v,dir,pos,schedule||b.trip,null,arrivals,now)
    return {...current,tag:b.tag,when:dateLabel(b.dep,now),dep:b.dep,first:b.first,stops:b.stops}
  }
  return {date,time,at,day,minute,dateLabel,routeLabel,stations,directions,timetable,pair,locate,pin,isPinned,follow,forVehicle}
})()
if(typeof module!=='undefined')module.exports=Trips
