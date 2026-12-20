const approaching=L.layerGroup().addTo(m)
let arrivalSeq=0
function resetGuidance(){
 arrivalSeq++;approaching.clearLayers()
}
function currentETA(b){return b?.arrival&&Date.now()-b.arrival.fetched<38000?b.arrival:null}
function usableCar(v,d,now){
 return v.route_direction_id===d.id&&v.operating!==false&&!v.route_deviation&&Math.abs(now/1000-v.source_time)<34
}
function nearby(d,i,walk,now,type,locked,rows=[]){
 const choices=[]
 let tracked=false
 for(const v of V){
  if(!usableCar(v,d,now)||(type&&v.vehicle_type!==type)||(locked&&locked!==v.trip_id))continue
  const t=tracker.active.get(v.id)
  if(!t||t.d.id!==d.id||now/1000-t.t>34)continue
  tracked=true
  if(t.next>i)continue
  let due=modelArrival({d,i},v,now)
  if(due==null||due<now+walk*60000)continue
  const row=v.trip_id&&rows.find(r=>r.trip_id===v.trip_id)
  const a=row?predictArrival({d,i},row,v,now):{vehicle:v.id,tripId:v.trip_id||'',due,model:true,fetched:now}
  if(a.due>=now+walk*60000)choices.push(a)
 }
 for(const row of rows){
  if(locked&&locked!==row.trip_id)continue
  if(row.trip_id&&V.some(v=>v.trip_id===row.trip_id&&usableCar(v,d,now)&&tracker.active.has(v.id)))continue
  if(type&&row.vehicle_type&&type!==row.vehicle_type)continue
  const vehicle=row.trip_id&&V.find(v=>v.trip_id===row.trip_id&&usableCar(v,d,now))
  if(vehicle){
   const p=locateVehicle(d,vehicle)
   if(p&&p.next>i)continue
  }
  const a=predictArrival({d,i},row,vehicle||null,now)
  if(a.due>=now+walk*60000)choices.push(a)
 }
 const arrival=choices.sort((x,y)=>x.due-y.due)[0]
 return {tracked,arrival,board:arrival?(arrival.due-serviceTime(0))/60000:null}
}
function arrivalsFor(rows,d,now){
 return rows.filter(x=>x.route_direction_id===d.id&&x.source==='real_time'&&Number.isFinite(x.eta_minutes)&&x.eta_minutes>=0&&(!x.updated_at||Math.abs(now-Date.parse(x.updated_at))<120000))
}
async function readArrivals(id){
 try{return (await api('arrivals/'+encodeURIComponent(id))).arrivals||[]}catch{return []}
}
async function liveBus(frame=false){
 const b=trip?.bus,box=$('liveArrival')
 if(!b||tab!=3||tripMode!='bus'||!box)return
 const run=++arrivalSeq
 const options=trip.buses
 const stamp=Date.now()
 const lock=watchBus===b&&!alertState?.on&&(alertState?.tripId||b.arrival?.tripId)
 const local=nearby(b.d,b.i,watchBus===b?0:b.f.min,stamp,null,lock).arrival
 if(local&&!currentETA(b))b.arrival=chooseArrival(b,local,stamp)
 drawNavigationCar(b,box,frame)
 const requests=new Map()
 const data=await Promise.all(options.map(x=>{
  if(!requests.has(x.a.id))requests.set(x.a.id,Promise.race([readArrivals(x.a.id),new Promise(resolve=>setTimeout(()=>resolve([]),2500))]))
  return requests.get(x.a.id)
 }))
 if(run!=arrivalSeq||b!==trip?.bus||box!==$('liveArrival'))return
 const now=Date.now()
 const walk=watchBus===b?0:positionNow&&fromPoint?.live&&now-positionNow.time<120000&&distance(positionNow.pt,ll(b.a))<70?0:b.f.min
 const predictions=arrivalsFor(data[options.indexOf(b)],b.d,now)
 for(const [k,x] of options.entries()){
  if(x===b)continue
  const other=nearby(x.d,x.i,x.f.min,now,null,null,arrivalsFor(data[k],x.d,now)).arrival
  x.arrival=chooseArrival(x,other,now)
  updateTimes(x,k,now)
 }
 const locked=watchBus===b&&!alertState?.on&&(alertState?.tripId||b.arrival?.tripId)
 const result=nearby(b.d,b.i,walk,now,null,locked,predictions)
 const a=locked?result.arrival:chooseArrival(b,result.arrival,now)
 b.arrival=a||(!result.tracked?predictArrival(b,null,null,now):null);
 updateTimes(b,options.indexOf(b),now)
 if(b.arrival){b.seenLive=true}
 if(!trip.manual&&!watchBus&&!frame&&options.length>1){
  const best=options.reduce((x,y)=>x.total<=y.total?x:y)
  if(best!==b&&best.arrival&&best.total<b.total){
   trip.bus=best
   displayTrip('bus',true)
   return
  }
 }
 submitPrediction(b);syncCountdown()
 drawNavigationCar(b,box,false)
}

function drawNavigationCar(b,box,frame){
 const now=Date.now(),eta=currentETA(b)
 const cars=V.filter(v=>usableCar(v,b.d,now)&&Number.isFinite(v.latitude)&&Number.isFinite(v.longitude))
 const ridingNow=watchBus===b&&alertState?.on
 const id=ridingNow?watchedVehicle:eta?.vehicle
 let v=cars.find(x=>id&&x.id===id)||cars.find(x=>eta?.tripId&&x.trip_id===eta.tripId)
 const matched=!!v
 if(!v){
  // A vehicle on the same line is useful context, but cannot inherit another trip's ETA.
  const candidates=cars.map(x=>{
   const p=locateVehicle(b.d,x)
   if(!p||p.next>b.i||p.along>p.shape.stops[b.i]+10)return null
   return {x,gap:p.shape.stops[b.i]-p.along}
  }).filter(Boolean).sort((a,b)=>a.gap-b.gap)
  v=candidates[0]?.x
 }
 const previous=b.visibleCar
 b.visibleCar=v?.id
 b.pin=null;box.onclick=null
 approaching.clearLayers()
 if(!v)return
 const point=movingPoint(v)
 const text=ridingNow&&matched?(english?'On board':'乘坐中'):matched?countdown(eta.due-now):(english?'Same direction':'同向来车')
 const p=locateVehicle(b.d,v)
 if(p&&p.along<p.shape.stops[b.i])L.polyline(p.shape.section(p.along,p.shape.stops[b.i]),{weight:4,color:b.route.color,dashArray:'5 6',interactive:false}).addTo(approaching)
 const icon=L.divIcon({className:'liveBus',iconSize:[36,36],html:'<div class=bus style="background:'+(b.route.id.startsWith('k')?'#166399':'#b74116')+'">'+esc(b.route.name_zh.replace(' 路',''))+'</div>'})
 const marker=L.marker(movingPoint(v),{icon,zIndexOffset:7000}).addTo(approaching).bindTooltip(text,{permanent:true,direction:'top',offset:[0,-19]})
 if(matched&&!ridingNow)b.pin=marker
 followMarker(approaching,marker,v)
 if(frame||!previous)m.fitBounds([...trace(b),point,fromPoint.pt,toPoint.pt],{paddingTopLeft:[44,128],paddingBottomRight:[54,innerHeight*.40+55],maxZoom:18,animate:false})
 box.onclick=()=>centerPoint(movingPoint(v))
}

function beginWalk(){
 if(!trip?.walk||!fromPoint||!toPoint)return
 const start=fromPoint.live&&positionNow&&Date.now()-positionNow.time<60000?positionNow:fromPoint
 Local.walkMaps(...start.pt,...toPoint.pt,english)
}

function chooseArrival(b,a,now){
 if(!a)return null
 if(b.status!=='EXECUTING'&&b.departAt>now&&b.plannedAt<a.due)return null
 return a
}
function updateTimes(b,k,now){
 const due=b.arrival?.due||b.plannedAt
 if(!due)return
 b.boardAt=due
 b.total=Math.max(0,Math.ceil((due-now)/60000))+b.ride+b.l.min
 b.wait=Math.max(0,Math.ceil((due-now)/60000)-b.f.min)
 if($('total'+k))$('total'+k).textContent=b.total
 if($('wait'+k))$('wait'+k).textContent=b.wait
 if($('depart'+k))$('depart'+k).hidden=!!b.arrival||b.departAt<=now
}
