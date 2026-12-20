const pinLayer=L.layerGroup().addTo(m)
let draft=null
function pointName(pt){
 const sorted=choices().filter(c=>c.aliases!='区域').sort((a,b)=>distance(a.pt,pt)-distance(b.pt,pt))
 const v=sorted[0],dist=Math.round(distance(pt,v.pt))
 return {pt,name:v.name+(dist<=12?'':'附近 · '+dist+' 米')}
}
function pins(points,editing=false){
 pinLayer.clearLayers()
 for(let k of ['A','B']){
 let v=points[k];if(!v)continue
 let text=k=='A'?'起':'终'
 let pin=L.marker(v.pt,{draggable:editing&&k===picking,interactive:editing&&k===picking,zIndexOffset:6100,autoPan:true,title:text+'点 · '+v.name,icon:L.divIcon({className:'placePin '+k,iconSize:[34,44],iconAnchor:[17,43],html:'<span>'+text+'</span>'})}).addTo(pinLayer)
 if(editing){
 let tag=L.tooltip({permanent:true,direction:'top',offset:[0,-47],className:'pickName'}).setContent(esc(v.name))
 pin.bindTooltip(tag)
 pin.on('dragend',()=>setDraft(k,pin.getLatLng(),false))
 
 }
 }
}
function clearDraft(){sheet.classList.remove('selecting');$('pickBar').hidden=true;draft=null;picking='';pinLayer.clearLayers();$('pickTip').hidden=true}
function mapPick(k){
 follow=false;trip=null;journeyLayer.clearLayers()
 draft={A:fromPoint,B:toPoint};picking=k;draft[k]=null
 rideBanner();size(0);$('pickTip').hidden=false;pickSummary()
 let pts=Object.values(draft).filter(Boolean).map(v=>v.pt)
 if(pts.length)m.fitBounds(pts,{paddingTopLeft:[75,170],paddingBottomRight:[78,heights()[0]+48],maxZoom:17,animate:false})
}
function pickSummary(){
 pins(draft,true)
 $('pickTip').textContent='点选'+(picking=='A'?'起点':'终点')+' · 可拖动图钉'
 const name=picking=='A'?'起点':'终点'
 $('pickTip').textContent='选择'+name+' · 点击地图或拖动图钉'
 $('pickBar').innerHTML='<div class=row><b>'+name+' · '+esc(draft[picking]?.name||'请在地图上选点')+'</b></div><div class=row><button id=undoPick>取消</button><button id=donePick class=primary>确定</button></div>'
 $('pickBar').hidden=false;sheet.classList.add('selecting')
 $('undoPick').onclick=()=>{editRoute();size(1)}
 $('donePick').onclick=()=>{if(!draft[picking])return toast('请在地图上选点');choosePoint(picking,draft[picking])}
}
function setDraft(k,p,advance){
 if(!draft)return
 let pt=[p.lat,p.lng]
 if(!inside(pt)){pins(draft,true);return toast('请选择校园范围内的位置')}
 if(network&&network.snap(pt).gap>130){pins(draft,true);return toast('请在校园步道附近选点')}
 const other=k=='A'?'B':'A'
 if(draft[other]&&distance(pt,draft[other].pt)<10){pins(draft,true);return toast('两个地点太近，请重新选择')}
 draft[k]=pointName(pt)
 picking=k
 pickSummary()
 let point=m.latLngToContainerPoint(p)
 let dx=point.x-Math.min(innerWidth-100,Math.max(95,point.x)),dy=point.y-Math.min(innerHeight-sheet.offsetHeight-30,Math.max(175,point.y))
 if(dx||dy)m.panBy([dx,dy],{animate:false})
}
function chooseMap(p){setDraft(picking,p,true)}
