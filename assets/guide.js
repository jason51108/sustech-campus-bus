const approaching=L.layerGroup().addTo(m)
let arrivalSeq=0
function resetGuidance(){
 arrivalSeq++;approaching.clearLayers()
}
function currentETA(b){return b?.arrival&&Date.now()-b.arrival.fetched<38000?b.arrival:null}
async function liveBus(frame=false){
 const b=trip?.bus,box=$('liveArrival')
 if(!b||tab!=3||tripMode!='bus'||!box)return
 const run=++arrivalSeq
 let rows=[]
 try{rows=(await api('arrivals/'+encodeURIComponent(b.a.id))).arrivals||[]}catch{}
 if(run!=arrivalSeq||b!==trip?.bus||box!==$('liveArrival'))return
 const now=Date.now()
 const walk=watchBus===b?0:positionNow&&fromPoint?.live&&now-positionNow.time<120000&&distance(positionNow.pt,ll(b.a))<70?0:b.f.min
 const predictions=rows.filter(x=>x.route_direction_id===b.d.id&&x.source==='real_time'&&Number.isFinite(x.eta_minutes)&&x.eta_minutes>=walk&&(!x.updated_at||Math.abs(now-Date.parse(x.updated_at))<120000)).sort((a,b)=>a.eta_minutes-b.eta_minutes)
 const locked=watchBus===b&&!alertState?.on&&(alertState?.tripId||b.arrival?.tripId);const row=locked?predictions.find(x=>x.trip_id===locked):predictions[0]
 const v=row?.trip_id&&V.find(x=>x.trip_id===row.trip_id&&x.route_direction_id===b.d.id&&Math.abs(now/1000-x.source_time)<65)
 approaching.clearLayers()
 b.arrival=predictArrival(b,row,v,now);if(b.arrival){b.seenLive=true}
 b.pin=null;box.onclick=null;submitPrediction(b);syncCountdown()
 const text=countdown((b.arrival?.due||b.boardAt)-now)
 if(!v)return
 let p=locateVehicle(b.d,v)
 if(p&&p.along<p.shape.stops[b.i])L.polyline(p.shape.section(p.along,p.shape.stops[b.i]),{weight:4,color:b.route.color,dashArray:'5 6',interactive:false}).addTo(approaching)
 const icon=L.divIcon({className:'liveBus',iconSize:[36,36],html:'<div class=bus style="background:'+(b.route.id.startsWith('k')?'#166399':'#b74116')+'">'+esc(b.route.name_zh.replace(' 路',''))+'</div>'})
 const marker=L.marker(movingPoint(v),{icon,zIndexOffset:7000}).addTo(approaching).bindTooltip(text,{permanent:true,direction:'top',offset:[0,-19]})
 b.pin=marker;followMarker(approaching,marker,v)
 if(frame&&!m.getBounds().contains(ll(v)))m.fitBounds([...trace(b),ll(v),fromPoint.pt,toPoint.pt],{paddingTopLeft:[36,110],paddingBottomRight:[60,innerHeight*.40+45],maxZoom:18,animate:false})
 box.onclick=()=>centerPoint(ll(v))
}

function beginWalk(){
 if(!trip?.walk||!fromPoint||!toPoint)return
 const start=fromPoint.live&&positionNow&&Date.now()-positionNow.time<60000?positionNow:fromPoint
 Local.walkMaps(...start.pt,...toPoint.pt,english)
}
