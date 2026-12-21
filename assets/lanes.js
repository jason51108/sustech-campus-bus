// Draw one corridor per service family, independently of bus direction.
const corridor=L.layerGroup()

function laneCoordinates(points,amount){
 const normals=[]
 for(let j=1;j<points.length;j++){
 let [x,y]=points[j],a=x-points[j-1][0],b=y-points[j-1][1],len=Math.hypot(a,b)||1
 normals.push([-b/len,a/len])}
 return points.map(([x,y],i)=>{
 let n=normals[i-1]||normals[0],k=normals[i]||n
 let f=amount/Math.max(.85,1+n[0]*k[0]+n[1]*k[1])
 return [x+(n[0]+k[0])*f,y+(n[1]+k[1])*f]})
}
function separate(r,k,z,centerline=false){
 // These junctions are tied to the packaged December 2026 campus routes.
 // Both full directions traverse the same roads, including the northern fork.
 let [a,b]=[r[77],r[78]],v=b.map((x,i)=>x-a[i])
 let t=Math.max(0,Math.min(1,v.reduce((s,u,i)=>s+u*(k[106][i]-a[i]),0)/(v[0]**2+v[1]**2)))
 const fork=v.map((x,i)=>x*t+a[i])
 const main=[...r.slice(0,78),fork],spur=[...r.slice(90,99).reverse().slice(1,-1)]
 let gap=centerline?0:Math.min(3.6,2.45+Math.max(0,z-14)*.29)
 return [-gap,gap].map((shift,i)=>{
 let line=laneCoordinates(main,shift)
 let other=laneCoordinates([r[11],...spur,r[20]],shift)
 let branch=i?[...k.slice(107,118),line[25]]:[...r.slice(78,88),line[22]]
 return [line,[line[11],...other.slice(1,-1),line[20]],[line.at(-1),...branch]]})
}
// Render route geometry inside the GL camera. The source stays unchanged during zoom.
let laneKey=''
function syncLaneVisibility(){
 if(!referenceReady||streetFailed)return
 for(const id of ['route-case','route-ink']){
  if(referenceMap.getLayer(id))referenceMap.setLayoutProperty(id,'visibility',m.hasLayer(corridor)?'visible':'none')
 }
}
function drawStreetLanes(out){
 const gl=referenceMap
 const data=fc(out.map(([points,color,side=0])=>({
  type:'Feature',properties:{color,side},
  geometry:{type:'LineString',coordinates:points.map(p=>[p.lng??p[1],p.lat??p[0]])}
 })).filter(f=>f.geometry.coordinates.length>1))
 const key=JSON.stringify(data)
 if(gl.getSource('bus-lines')){
  if(laneKey!==key)gl.getSource('bus-lines').setData(data)
  laneKey=key
  return
 }
 laneKey=key
 gl.addSource('bus-lines',{type:'geojson',data,tolerance:0})
 const before=gl.getStyle().layers.find(l=>l.type==='symbol')?.id
 for(const outer of [true,false]){
  const extra=outer?2.3:0
  gl.addLayer({id:outer?'route-case':'route-ink',type:'line',source:'bus-lines',
   layout:{'line-cap':'round','line-join':'round'},
   paint:{'line-color':outer?(night?'#152238':'#ffffff'):['get','color'],
    'line-width':['interpolate',['linear'],['zoom'],13,3.1+extra,17,4.4+extra],
    'line-offset':['*',3.1,['get','side']]}},before)
 }
 syncLaneVisibility()
}
function renderLanes(){
 if(!R||m.getZoom()==null)return
 corridor.clearLayers()
 const native=referenceReady&&!streetFailed
 const z=native?16:m.getZoom(),routes=lines(),out=[]
 let line=id=>JSON.parse(route(id).directions[0].geometry_json).map(([x,y])=>{let p=m.project([y,x],z);return [p.x,p.y]})
 if(!filter&&route('line1')&&route('k1')){
 let r=line('line1'),k=line('k1')
 if(r.length==110&&k.length==150&&Math.hypot(...r[25].map((x,i)=>x-k[32][i]))<2){
 let result=separate(r,k,z,native)
 result.forEach((set,i)=>set.forEach(group=>out.push([group.map(p=>m.unproject(p,z)),route(i?'k1':'line1').color,i?1:-1])))}
 }
 if(!out.length)for(let r of routes)for(let d of r.directions){
 let pts=JSON.parse(d.geometry_json||'[]').map(([x,y])=>[y,x]);out.push([pts.length?pts:d.stops.map(ll),r.color])}
 if(native){drawStreetLanes(out);return}
 let w=Math.max(3.1,Math.min(4.4,3.1+(z-14)*.32))
 for(let outer of [true,false])for(let [pts,color] of out){
 L.polyline(pts,{renderer:pen,color:outer?(night?'#272a30':'#fff'):color,weight:w+(outer?2.3:0),lineJoin:'round',lineCap:'round',smoothFactor:0,interactive:false}).addTo(corridor)}
}
function vehicles(list){
 let occupied=[]
 for(let v of list){
 let point=movingPoint(v),orig=m.latLngToLayerPoint(point),dest=orig,leader,anchor
 for(let i=0;i<25&&occupied.some(p=>p.distanceTo(dest)<34);i++){
 let angle=i*Math.PI/3,rad=36*(1+Math.floor(i/6))
 dest=orig.add([rad*Math.cos(angle),rad*Math.sin(angle)])}
 occupied.push(dest)
 if(orig.distanceTo(dest)>1){
 leader=L.polyline([point,m.layerPointToLatLng(dest)],{color:'#455560',weight:1.7,dashArray:'3 3',interactive:false}).addTo(cars)
 anchor=L.circleMarker(point,{radius:3,weight:1,color:'#fff',fillColor:route(v.route_id).color,fillOpacity:1,interactive:false}).addTo(cars)}
 let r=route(v.route_id)
 let marker=L.marker(m.layerPointToLatLng(dest),{icon:L.divIcon({className:'',iconSize:[32,32],html:'<div class=bus style="background:'+(r.id.startsWith('k')?'#146da9':'#bd4615')+'">'+esc(r.name_zh.replace(' 路',''))+'</div>'})}).addTo(cars).on('click',()=>vehicle(v.id))
 followMarker(cars,marker,v,leader?dest.subtract(orig):null,leader,anchor)
 }
}
function redrawMap(){renderLanes();labelMap();paint()}

corridor.on("add remove",syncLaneVisibility)
