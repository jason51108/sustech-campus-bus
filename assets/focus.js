const trackLayer=L.layerGroup()
let focusId='',savedCamera=null,focusBounds=null
function exitFocus(restore=true){
 if(!focusId)return
 focusId='';trackLayer.clearLayers().remove()
 document.body.classList.remove('tracking')
 paths.addTo(m);cars.addTo(m)
 if(restore&&savedCamera)m.setView(savedCamera.center,savedCamera.zoom,{animate:false})
 savedCamera=null;focusBounds=null;paint()
}
function vehicle(id){
 header(0);key='@'+id;focusId=id
 savedCamera={center:m.getCenter(),zoom:m.getZoom()}
 document.body.classList.add('tracking')
 paths.remove();cars.remove();trackLayer.addTo(m);size(1)
 labelMap();card(id);frameFocus()
}
function frameFocus(){
 if(!focusBounds?.isValid())return
 size(1)
 m.fitBounds(focusBounds,{paddingTopLeft:[35,100],paddingBottomRight:[64,innerHeight*.40+43],maxZoom:18,animate:false})
}
function arrows(line,ink){
 let px=line.map(p=>m.project(p)),remaining=35
 for(let i=1;i<px.length;i++){
  let a=px[i-1],b=px[i],len=a.distanceTo(b)
  if(len<.01)continue
  let angle=Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI
  while(remaining<=len){
   let pos=m.unproject(a.add(b.subtract(a).multiplyBy(remaining/len)))
   if(m.getBounds().pad(.25).contains(pos)){
    const svg='<svg width="20" height="20" viewBox="0 0 20 20" style="transform:rotate('+angle+'deg)"><path d="M6 4L13 10L6 16" fill="none" stroke="white" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><path d="M6 4L13 10L6 16" fill="none" stroke="'+ink+'" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
    L.marker(pos,{interactive:false,keyboard:false,zIndexOffset:-1500,icon:L.divIcon({className:'arrowMark',iconSize:[20,20],html:svg})}).addTo(trackLayer)
   }
   remaining+=72
  }
  remaining-=len
 }
}
function focusData(id){
 const v=V.find(x=>x.id==id),r=v&&route(v.route_id),d=r?.directions.find(x=>x.id==v.route_direction_id)
 let progress=d&&locateVehicle(d,v)
 return {v,r,d,progress}
}
function focusedMap(info){
 if(!focusId)return
 const {v,r,d,progress:p}=info||focusData(focusId)
 trackLayer.clearLayers()
 if(!v)return
 const color=r.color,gray=night?'#848b94':'#92989e'
 let segments;let ext=L.latLngBounds([ll(v)])
 function stroke(line,c,w,dashArray){
  return L.polyline(line,{color:c,weight:w,dashArray,smoothFactor:0,interactive:false,lineJoin:'round',lineCap:'round'}).addTo(trackLayer)
 }
 if(p){
  ext.extend(L.latLngBounds(p.shape.points))
  stroke(p.shape.points,night?'#1e282a':'white',9)
  const past=stroke(p.passed,gray,5)
  if(p.shape.length-p.along>1){
   const ahead=stroke(p.ahead,color,5.5);segments={past,ahead,shape:p.shape}
   arrows(p.ahead,color)
  }
  d.stops.forEach((s,i)=>{
   let next=i===p.first
   let dot=L.circleMarker(ll(s),{radius:next?7:4,color:i<p.first?gray:color,weight:next?3:2,fillColor:'white',fillOpacity:1,interactive:false}).addTo(trackLayer)
   if(next)dot.bindTooltip('下一站 · '+esc(nameOf(s.id)),{permanent:true,className:'upNext',direction:'top',offset:[0,-11]})
  })
 }else if(d){
  let shape=directionShape(d)
  ext.extend(L.latLngBounds(shape.points));stroke(shape.points,gray,3,'6 6')
 }
 focusBounds=ext
 const marker=L.marker(movingPoint(v),{interactive:false,zIndexOffset:4000,icon:L.divIcon({className:'selectedCar',iconSize:[40,40],html:'<div class=bus style="background:'+(r.id.startsWith('k')?'#146da9':'#bd4615')+'">'+esc(r.name_zh.replace(' 路',''))+'</div>'})}).addTo(trackLayer)
 followMarker(trackLayer,marker,v,null,null,null,segments)
}
function card(id){
 const info=focusData(id),{v,r,d,progress:p}=info
 focusedMap(info)
 let scroll=panel.scrollTop,close='<button class=right onclick="page(0)">关闭</button>'
 if(!v)return show('<article>'+close+'车辆位置已失效，请稍后刷新。</article>')
 let remaining=p?d.stops.slice(p.first):[]
 let status=p?(p.at?'停靠 '+esc(nameOf(d.stops[p.next].id))+' · ':'')+(remaining.length?'下一站 '+esc(nameOf(remaining[0].id)):'已到终点'):'车辆偏离线路或站序不明，暂不显示进度'
 let html='<article>'+close+'<b>'+dot(r)+esc(r.name_zh+' '+(d?.name_zh||''))+'</b><br><small>'+type(v)+' · '+esc(v.display_name_zh||v.id)+(v.speed==null?'':' · '+Number(v.speed)+' km/h')+'</small><p><strong>'+status+'</strong></p>'
 if(p)html+='<div class=legend><span><i style="background:#92989e"></i>已驶过</span><span>'+dot(r)+'前方 '+remaining.length+' 站</span><small>站序推算</small></div>'
 if(remaining.length)html+='<p>'+remaining.map(s=>esc(nameOf(s.id))).join(' → ')+'</p>'
 html+='<button class=on onclick="finishRide();riding=key.slice(1);page(0);size(0)">我已上车</button></article>'
 show(html);panel.scrollTop=scroll
}
m.on('moveend',()=>{if(focusId)focusedMap()})
