let historyStats
try{historyStats=JSON.parse(localStorage.getItem('stationStats-v1'))}catch{}
const tracker=createPredictor({...campusSeed,...historyStats})
const bindings=new Map()
function recordObservations(rows){
 const now=Date.now()/1000
 for(let v of rows){
 let d=route(v.route_id)?.directions.find(d=>d.id===v.route_direction_id)
 tracker.observe(v,d,now)
 }
 for(let [id,a] of tracker.active)if(now-a.t>180)tracker.active.delete(id)
 try{localStorage.setItem('stationStats-v1',JSON.stringify(tracker.stats))}catch{}
}
function movingPoint(v){return tracker.sample(v,Date.now()/1000).pt}
function followMarker(layer,marker,v,offset,leader,anchor,segments){
 let group=bindings.get(layer)
 if(!group){group=new Map();bindings.set(layer,group)}
 group.set(v.id,{v,marker,offset,leader,anchor,segments})
 return marker
}
let frameTime=0
function animateVehicles(ts){
 requestAnimationFrame(animateVehicles)
 if(document.hidden||ts-frameTime<45)return
 frameTime=ts
 if(typeof focusCanvas!=='undefined'&&focusCanvas)drawFocusFrame()
 let now=Date.now()/1000
 for(let [layer,group] of bindings){
 if(!m.hasLayer(layer))continue
 for(let [id,b] of group){
 if(!layer.hasLayer(b.marker)){group.delete(id);continue}
 const v=V.find(v=>v.id===id)
 if(!v||v.route_direction_id!==b.v.route_direction_id){if(layer===approaching)layer.clearLayers();continue}
 const {pt,s}=tracker.sample(v,now)
 if(b.last&&distance(pt,b.last)<.04)continue
 b.last=pt
 let pos=b.offset?m.layerPointToLatLng(m.latLngToLayerPoint(pt).add(b.offset)):pt
 b.marker.setLatLng(pos)
 if(b.leader){b.leader.setLatLngs([pt,pos]);b.anchor.setLatLng(pt)}
 if(b.segments&&s!=null){
 let {past,ahead,shape}=b.segments
 past.setLatLngs(shape.section(0,s));ahead.setLatLngs(shape.section(s,shape.length))
 }
 }
 }
}
requestAnimationFrame(animateVehicles)
