const journeyLayer=L.layerGroup().addTo(m),gps=L.layerGroup().addTo(m)
let positionNow,follow=false,fixTimer,fromPoint=null,toPoint=null,picking='',trip=null,tripMode='walk',planId=0
function positionError(msg){pendingFavorite=false;clearTimeout(fixTimer);follow=false;toast(msg)}
function locate(){if(picking){clearDraft();editRoute();size(1)}
 follow=true;toast('正在获取当前位置…');Local.locate()
 clearTimeout(fixTimer);fixTimer=setTimeout(()=>{if(follow)toast('尚未收到定位，可在地图上选起点')},18000)
}
function positionFix(lat,lng,accuracy,time){
 if(positionNow&&time<positionNow.time)return
 clearTimeout(fixTimer)
 positionNow={pt:[lat,lng],name:'我的位置',time,accuracy,live:true}
 gps.clearLayers()
 
 if(!inside(positionNow.pt)){if(!follow)return;positionError('位置在校园路网外，请选择校内起点');return}
 L.circle(positionNow.pt,{radius:Math.min(accuracy,250),color:'#3173ef',weight:1,fillOpacity:.09,interactive:false}).addTo(gps)
 L.marker(positionNow.pt,{icon:L.divIcon({className:'gpsPin',iconSize:[16,16]}),interactive:false,zIndexOffset:3000}).addTo(gps)
 if(follow){
 const resume=pendingFavorite;pendingFavorite=false;follow=false;if(resume==="B")toPoint=positionNow;else fromPoint=positionNow
 if(tab==3){trip=null;journeyLayer.clearLayers();editRoute()}
 size(1);centerPoint(positionNow.pt);if(resume&&tab===3&&fromPoint&&toPoint){plan();return}toast('已定位 · 精度约 '+Math.ceil(accuracy)+' 米'+(accuracy>100?'，建议手选起点':''))}
}
function endGPS(){Local.stop();follow=false;clearTimeout(fixTimer);positionNow=null;gps.clearLayers();if(fromPoint?.live)fromPoint=null;if(toPoint?.live)toPoint=null;trip=null;journeyLayer.clearLayers();if(tab==3)editRoute();toast('已停止定位')}
function inside(p){return p[0]>=22.593&&p[0]<=22.613&&p[1]>=113.986&&p[1]<=114.004}
function centerPoint(p){m.setView(p,17,{animate:false});m.panBy([0,innerHeight*.14],{animate:false})}
function choices(){return [...places.map(p=>({name:p[2],en:p[3],aliases:p[5],pt:p.slice(0,2)})),...S.map(s=>({name:s.group_name_zh+' '+s.name_zh+' 站台',pt:ll(s)}))]}
function choosePoint(k,v){
 picking='';$('pickTip').hidden=true;planId++
 if(k=='A')fromPoint=v;else toPoint=v
 trip=null;journeyLayer.clearLayers();editRoute();size(1)
}
function pick(k){
 header(3);size(2)
 show('<div class="row"><button onclick="editRoute();size(1)">返回</button><b>选择'+(k=='A'?'起点':'终点')+'</b><button class=on onclick="mapPick(&quot;'+k+'&quot;)">地图选点</button></div><input id=query placeholder="搜索建筑、校门或站名"><div id=matches></div>')
 const input=$('query'),value=k==='A'?fromPoint:toPoint
 input.value=value?.name||''
 const select=()=>input.setSelectionRange?.(0,input.value.length)
 input.onfocus=select
 input.focus?.()
 select()
 if(input.value)input.addEventListener?.('pointerup',select,{once:true})
 let all=choices()
 const normalize=q=>q.replace(/湖畔(?:宿舍)?([一二三四五六七八九])栋/g,(_,n)=>'湖畔宿舍'+('零一二三四五六七八九'.indexOf(n))+'栋')
 function match(){let q=normalize($('query').value.trim().toLowerCase());$('matches').innerHTML=all.map((v,i)=>(v.name+' '+(v.en||'')+' '+(v.aliases||'')).toLowerCase().replace(/\s/g,'').includes(q.replace(/\s/g,''))?'<div class=choice data-i="'+i+'">'+esc(v.name)+' <small>'+esc(v.en)+'</small></div>':'').join('')||'未找到地点，可用地图选点'}
 $('query').oninput=match;$('matches').onclick=e=>{let el=e.target.closest('.choice');if(el)choosePoint(k,all[+el.dataset.i])};match()
}
m.on('click',e=>{if(picking)chooseMap(e.latlng)})
function editRoute(){journeyLayer.clearLayers();
 header(3);pins({A:fromPoint,B:toPoint})
 show('<div class="row"><button id=start class=point>'+esc(fromPoint?.name||'选择起点')+'</button><button id=swap>⇅</button><button onclick="locate()">我的位置</button></div><div class=row><button id=end class=point>'+esc(toPoint?.name||'选择终点')+'</button><button class=primary onclick="plan()">查路线</button></div>'+favoriteButton()+'<div id=savedList>'+favoriteList()+'</div>')
 $('start').onclick=()=>pick('A');$('end').onclick=()=>pick('B')
 $('swap').onclick=()=>{[fromPoint,toPoint]=[toPoint,fromPoint];trip=null;journeyLayer.clearLayers();editRoute()}
}
const hh=n=>String(Math.floor(n/60)%24).padStart(2,'0')+':'+String(n%60).padStart(2,'0')
async function plan(){
 if(!fromPoint)return pick('A')
 if(!toPoint)return pick('B')
 if(!network)return toast('路网尚未准备好')
 if(fromPoint.live)fromPoint=positionNow
 if(toPoint.live)toPoint=positionNow
 if([fromPoint,toPoint].some(v=>v.live&&(v.accuracy>100||Date.now()-v.time>120000)))return toast('定位精度不足或已过期，请重新定位或手动选点')
 if(![fromPoint,toPoint].every(v=>inside(v.pt)&&network.snap(v.pt).gap<130))return toast('起终点离校园步道较远，请改选道路附近')
 if(distance(fromPoint.pt,toPoint.pt)<10)return toast('起点和终点已在同一位置附近')
 pinLayer.clearLayers();const id=++planId;let rows=[],err=false
 show('<article>正在计算步行路线和可乘班次…</article>')
 try{rows=await api('schedules?date='+day());if(!Array.isArray(rows))throw Error()}catch{rows=[];err=true}
 if(tab!=3||id!=planId)return
 try{
 const reports=new Map()
 // A vehicle feed can include a vehicle class absent from today's timetable.
 for(const v of V){
  const d=R.find(r=>r.id===v.route_id)?.directions.find(x=>x.id===v.route_direction_id)
  if(!d?.stops.length||!usableCar(v,d,Date.now())||rows.some(r=>r.route_direction_id===d.id&&(!r.vehicle_type||r.vehicle_type===v.vehicle_type)))continue
  rows.push({route_id:v.route_id,route_direction_id:d.id,vehicle_type:v.vehicle_type,actual_start_stop_id:d.stops[0].id,actual_end_stop_id:d.stops[d.stops.length-1].id,departure_times:[]})
 }
 function calculate(){
  const stamp=Date.now(),now=(stamp-serviceTime(0))/60000
  const result=journey(network,fromPoint.pt,toPoint.pt,rows,R,now,(d,i,walk,row)=>{
   const data=reports.get(d.stops[i].id)||[]
   return nearby(d,i,walk,stamp,row.vehicle_type,null,arrivalsFor(data,d,stamp))
  })
  return {...result,now:Math.floor(now),err}
 }
 let result=calculate()
 const ids=[...new Set(result.buses.map(x=>x.a.id))]
 await Promise.race([Promise.all(ids.map(async key=>reports.set(key,await readArrivals(key)))),new Promise(resolve=>setTimeout(resolve,1600))])
 if(tab!==3||id!==planId)return
 trip=reports.size?calculate():result
 for(let b of trip.buses){b.plannedAt=serviceTime(b.board);b.boardAt=b.arrival?.due||serviceTime(b.board);b.departAt=serviceTime(b.depart)
 b.wait=Math.ceil(b.wait);b.total=Math.ceil(b.total);b.board=Math.floor(b.board);b.depart=Math.floor(b.depart)}
 displayTrip(trip.bus&&(trip.bus.total<trip.walk.min||(trip.bus.total===trip.walk.min&&tripMode==='bus'))?'bus':'walk')
 }catch{editRoute();toast('暂时无法规划，请换一个地点试试')}
}
function trace(b){
 const routeShape=directionShape(b.d)
 return [ll(b.a),...routeShape.section(routeShape.stops[b.i],routeShape.stops[b.j]),ll(b.b)]
}
function reviseTrip(){
 trip=null;tripMode='walk';editRoute()
 if(level==0)size(1)
}
function displayTrip(mode,keep=false){resetGuidance();
 if(!trip)return editRoute()
 tripMode=mode;if(!keep)size(1);pinLayer.clearLayers();journeyLayer.clearLayers()
 const {walk:w,bus:b,buses,now,err}=trip
 let extent=L.latLngBounds([])
 function path(pts,color,dashArray,weight){
 L.polyline(pts,{color,weight,dashArray,interactive:false}).addTo(journeyLayer);extent.extend(L.latLngBounds(pts))}
 function foot(w){path(w.line,'#1654b8','6 7',5);for(let pair of w.ends)path(pair,'#596b69','2 6',3)}
 function pin(p,s){L.marker(p,{interactive:false,zIndexOffset:5000,icon:L.divIcon({className:'navPin',iconSize:[28,28],html:s})}).addTo(journeyLayer)}
 const via=x=>x.roads.length?' · 经 '+esc(x.roads.filter((r,i,a)=>r!=a[i-1]).join('、')):''
 let h='<div class=tripTitle><strong>'+esc(fromPoint.name)+' → '+esc(toPoint.name)+'</strong>'+favoriteButton()+'<button id=revise type=button>修改</button></div><div class=travelModes>'
 const cards=[{id:'walking',title:'步行',total:w.min,meters:w.meters,selected:mode==='walk'},
  ...buses.map((x,index)=>({id:index?'busing'+(index+1):'busing',title:x.route.name_zh,total:x.total,meters:x.f.meters+x.l.meters,selected:mode==='bus'&&b===x,index,wait:x.wait}))]
 h+=cards.sort((a,b)=>a.total-b.total).map(c=>{
  const bus=c.index!=null
  const info=bus?'到站 <span id=wait'+c.index+'>'+c.wait+'</span> 分 · ':''
  return '<button type="button" id="'+c.id+'" aria-pressed="'+c.selected+'" class="modeCard'+(c.selected?' on':'')+'"><span>'+esc(c.title)+'</span><strong><span'+(bus?' id=total'+c.index:'')+'>'+c.total+'</span> 分</strong><small>'+info+c.meters+' 米</small></button>'
 }).join('')+'</div><article>'
 if(mode=='bus'){
 if(b.departAt>Date.now()&&b.status!='EXECUTING'&&!currentETA(b))h+='<small id=depart'+buses.indexOf(b)+'>未发车 · 预计 '+hh(b.depart)+'</small>'
 foot(b.f);foot(b.l);path(trace(b),b.route.color,null,6);pin(ll(b.a),'上');pin(ll(b.b),'下')
 h+='<div id=liveArrival>正在查询来车…</div><div id=busControls></div><p><strong id=journeyTime>'+hh(now+b.total)+' 预计到达 · 共 '+b.total+' 分钟</strong></p>步行 '+b.f.min+' 分钟（'+b.f.meters+' 米）至 '+esc(nameOf(b.a.id)+' '+stop(b.a.id).name_zh)+' 站台'+via(b.f)+'<p id=waitTime>候车约 '+b.wait+' 分钟 · 预计 '+hh(b.board)+' 上车</p><strong>'+esc(b.route.name_zh+' '+b.d.name_zh)+'</strong> · '+(b.j-b.i)+' 站 · '+b.ride+' 分钟<details><summary>沿途站点</summary>'+esc(b.d.stops.slice(b.i,b.j+1).map(s=>nameOf(s.id)).join(' → '))+'</details><p>'+esc(nameOf(b.b.id)+' '+stop(b.b.id).name_zh)+' 站台下车，再步行 '+b.l.min+' 分钟（'+b.l.meters+' 米）'+via(b.l)+'</p>'
 }else{
 foot(w);h+='<button class=primary id=walkAction>开始导航</button><div id=walkDetails><p><strong>'+hh(now+w.min)+' 预计到达 · '+w.meters+' 米</strong></p>步行约 '+w.min+' 分钟'+via(w)+(b?'':'<p><small>'+(err?'班次查询失败，仅显示步行。':'今日暂无可用直达车。')+'</small></p>')+'</div>'}
 pin(fromPoint.pt,'起');pin(toPoint.pt,'终')
 h+='<button class=on onclick="plan()">重新规划</button></article>'
 show(h);if(mode=='bus'){activeBusControls();syncCountdown()}else $('walkAction').onclick=beginWalk;panel.scrollTop=0;$('walking').onclick=()=>displayTrip('walk');$('revise').onclick=reviseTrip
 buses.forEach((option,i)=>{$(i?'busing'+(i+1):'busing').onclick=()=>{trip.manual=true;trip.bus=option;displayTrip('bus',true)}})
 m.fitBounds(extent,{paddingTopLeft:[28,95],paddingBottomRight:[65,innerHeight*.40+35],maxZoom:18,animate:false})
 if(mode==="bus")liveBus(true)
}
