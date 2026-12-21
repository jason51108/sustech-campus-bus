const trackLayer=L.layerGroup()
let focusId='',savedCamera=null,focusBounds=null
function exitFocus(restore=true){
 if(!focusId)return
 stopFocusCanvas()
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
 if(!v){stopFocusCanvas();return}
 if(!streetFailed&&referenceMap&&$('map').classList.contains('over-street')){
  focusBounds=L.latLngBounds([ll(v)])
  if(d)focusBounds.extend(L.latLngBounds(directionShape(d).points))
  startFocusCanvas({v,r,d,p});return
 }
 stopFocusCanvas()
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
m.on('moveend',()=>{if(focusId&&!focusCanvas)focusedMap()})

// The overlay shares the GL host's CSS transform during animated zoom.
// On pinch frames, project every feature with the camera that just rendered.
let focusCanvas=null,focusScene=null
function stopFocusCanvas(){
 if(!focusCanvas)return
 referenceMap.off('render',drawFocusFrame)
 focusCanvas.remove()
 focusCanvas=null
 focusScene=null
}
function startFocusCanvas(scene){
 focusScene=scene
 if(!focusCanvas){
  focusCanvas=document.createElement('canvas')
  focusCanvas.className='focusCanvas'
  focusCanvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1'
  $('streets').appendChild(focusCanvas)
  referenceMap.on('render',drawFocusFrame)
 }
 drawFocusFrame()
}
function drawFocusFrame(){
 if(!focusScene||!focusCanvas||document.hidden)return
 const {v,r,d,p}=focusScene
 const {pt,s}=tracker.sample(v,Date.now()/1000)
 const width=focusCanvas.clientWidth,height=focusCanvas.clientHeight
 if(!width||!height)return
 const scale=Math.min(2,window.devicePixelRatio||1)
 const w=Math.round(width*scale),h=Math.round(height*scale)
 if(focusCanvas.width!==w||focusCanvas.height!==h){focusCanvas.width=w;focusCanvas.height=h}
 const ctx=focusCanvas.getContext('2d')
 ctx.setTransform(scale,0,0,scale,0,0)
 ctx.clearRect(0,0,width,height)
 ctx.lineJoin='round';ctx.lineCap='round'
 const project=([lat,lng])=>referenceMap.project([lng,lat])
 const gray=night?'#848b94':'#92989e',ink=r.color
 function line(points,color,size){
  ctx.beginPath()
  points.forEach(({x,y},i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y))
  ctx.strokeStyle=color;ctx.lineWidth=size;ctx.stroke()
 }
 function tag(text,pos,bg,fg,font,height,minWidth){
  ctx.font=font
  const width=Math.max(minWidth,ctx.measureText(text).width+14)
  const x=pos.x-width/2,y=pos.y-height/2
  ctx.beginPath()
  if(ctx.roundRect)ctx.roundRect(x,y,width,height,Math.min(13,height/2))
  else ctx.rect(x,y,width,height)
  ctx.fillStyle=bg;ctx.fill();ctx.strokeStyle='white';ctx.lineWidth=2;ctx.stroke()
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=fg
  ctx.fillText(text,pos.x,pos.y)
 }
 if(p){
  const along=s??p.along
  const ahead=p.shape.section(along,p.shape.length).map(project)
  line(p.shape.points.map(project),night?'#19273d':'white',9)
  line(p.shape.section(0,along).map(project),gray,5)
  line(ahead,ink,5.5)
  let offset=35
  for(let i=1;i<ahead.length;i++){
   const a=ahead[i-1],b=ahead[i],dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)
   if(!len)continue
   for(;offset<=len;offset+=72){
    const x=a.x+dx*offset/len,y=a.y+dy*offset/len
    if(x<0||y<0||x>width||y>height)continue
    ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(dy,dx))
    const arrow=[{x:-4,y:-6},{x:3,y:0},{x:-4,y:6}]
    line(arrow,'white',6);line(arrow,ink,3);ctx.restore()
   }
   offset-=len
  }
  d.stops.forEach((stop,i)=>{
   const q=project(ll(stop))
   ctx.beginPath();ctx.arc(q.x,q.y,i===p.first?7:4,0,Math.PI*2)
   ctx.fillStyle='white';ctx.fill();ctx.strokeStyle=i<p.first?gray:ink;ctx.lineWidth=2;ctx.stroke()
   if(i===p.first)tag((english?'Next · ':'下一站 · ')+nameOf(stop.id),{x:q.x,y:q.y-30},night?'#19273d':'white',night?'white':'#142641','bold 13px sans-serif',26,40)
  })
 }else if(d){
  ctx.setLineDash([6,6]);line(directionShape(d).points.map(project),gray,3);ctx.setLineDash([])
 }
 tag(r.name_zh.replace(' 路',''),project(pt),r.id.startsWith('k')?'#146da9':'#bd4615','white','bold 16px sans-serif',36,38)
}
