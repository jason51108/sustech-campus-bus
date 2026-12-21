// Leaflet handles gestures. Once the street map is visible, only a completed
// MapLibre render may advance the viewport used to position these markers.
let streetVisible=false,streetFramePending=false
function connectStreetCamera(gl){
 let stalled
 function awaitFrame(){
  if(streetFramePending)return
  streetFramePending=true
  // Don't leave a frozen WebGL surface over a working offline map.
  stalled=setTimeout(()=>{
   if(streetFramePending&&streetVisible&&!document.hidden)revertMap()
  },2000)
 }
 function sync(){
  if(streetFailed||document.hidden)return
  const c=m.getCenter(),z=m.getZoom()-1,p=gl.getCenter()
  if(z===gl.getZoom()&&Math.abs(c.lng-p.lng)<1e-10&&Math.abs(c.lat-p.lat)<1e-10)return
  awaitFrame()
  gl.jumpTo({center:[c.lng,c.lat],zoom:z})
 }
 function resize(){
  if(streetFailed||document.hidden)return
  awaitFrame()
  gl.resize()
  sync()
  gl.triggerRepaint()
 }
 function resume(){
  if(streetFailed||document.hidden)return
  m.invalidateSize({pan:false})
  resize()
 }
 m.on('move moveend zoomend',sync)
 m.on('resize',resize)
 window.addEventListener('pageshow',resume)
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden){
   clearTimeout(stalled)
   streetFramePending=false
  }else resume()
 })
 gl.on('render',()=>{
  if(streetFailed)return
  clearTimeout(stalled)
  streetFramePending=false
  if(streetVisible)drawMapFrame()
 })
 return sync
}

// This pane is a sibling of the moving Leaflet pane. Neither a pan nor a CSS
// zoom can transform its children a second time between GL frames.
m.createPane('viewport',m.getContainer())
const ViewportMarker=L.Marker.extend({
 options:{pane:'viewport',autoPanOnFocus:false},
 getEvents(){return this.options.bus?{}:{mapframe:this.update}},
 update(){
  const el=this.getElement()
  if(!el||m.getZoom()==null||(streetVisible&&streetFramePending))return this
  const point=this.getLatLng()
  const origin=streetVisible?referenceMap.project([point.lng,point.lat]):m.latLngToContainerPoint(point)
  const pos=L.point(origin.x,origin.y)
  L.DomUtil.setPosition(el,pos)
  el.style.visibility='visible'
  el.style.zIndex=this.options.zIndexOffset
  if(this.options.accuracy!=null){
   const z=streetVisible?referenceMap.getZoom()+1:m.getZoom()
   const radius=this.options.accuracy*256*2**z/(40075016.69*Math.cos(point.lat*Math.PI/180))
   el.style.setProperty('--accuracy',Math.round(radius)+'px')
  }
  return this
 }
})

function updateCarPositions(now=Date.now()/1000){
 if(!m.hasLayer(cars)||m.getZoom()==null||(streetVisible&&streetFramePending))return
 cars.eachLayer(marker=>marker.setLatLng(tracker.sample(marker.options.bus,now).pt))
}
function vehicles(list){
 const sorted=list.slice().sort((a,b)=>String(a.id).localeCompare(String(b.id)))
 const existing=cars.getLayers()
 // A live refresh during a pinch must leave the last rendered badges visible.
 if(existing.length===sorted.length&&existing.every(({options:{bus}},i)=>
  bus.id===sorted[i].id&&bus.route_id===sorted[i].route_id)){
  existing.forEach((marker,i)=>marker.options.bus=sorted[i])
  updateCarPositions()
  return
 }
 cars.clearLayers()
 for(const v of sorted){
  const r=route(v.route_id)
  const html='<div class="bus" style="background:'+
   (r.id.startsWith('k')?'#146da9':'#bd4615')+'">'+esc(r.name_zh.replace(' 路',''))+'</div>'
  new ViewportMarker(movingPoint(v),{bus:v,title:r.name_zh,zIndexOffset:1,icon:L.divIcon({className:'vehiclePin',iconSize:[32,32],html})})
   .addTo(cars).on('click',()=>vehicle(v.id))
 }
 updateCarPositions()
}
function drawMapFrame(){
 m.fire('mapframe')
 updateCarPositions()
}
m.on('move',()=>{if(!streetVisible)drawMapFrame()})
cars.on('add',()=>updateCarPositions())
