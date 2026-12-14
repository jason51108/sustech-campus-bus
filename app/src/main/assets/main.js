'use strict'
const $=id=>document.getElementById(id), panel=$('panel'),q=$('query')

const ids=['line1','line2','k1','k2'], colors=['#1664eb','#009779','#8848da','#e76421']
const color=id=>colors[ids.indexOf(id)]||'#1265fb',name=id=>id.replace('line','').toUpperCase(),badge=id=>'<span class="badge" style="background:'+color(id)+'">'+name(id)+' 路</span>'
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const xy=v=>[v.latitude,v.longitude],clock=t=>new Date(t+28800000).toISOString().slice(11,19)
const station=s=>s.group_name_zh+' · '+s.name_zh+' 站台'
const map=L.map('map',{zoomControl:false,minZoom:13.5,maxZoom:19,zoomSnap:0.1,zoomDelta:0.5,maxBounds:[[22.574,113.977],[22.63,114.015]],maxBoundsViscosity:0.85}).setView([22.6036,113.9945],16)
map.attributionControl.setPrefix(false)
let tileError=false

const roads=L.layerGroup().addTo(map),dots=L.layerGroup().addTo(map),cars=L.layerGroup().addTo(map),trail=L.layerGroup().addTo(map)
let routes=[],stops=[],fleet=[],line='',mode='home',key='',eta=null,updated=0,error=false,offline=false,busy=false,paused=false,paths=JSON.parse(localStorage.tracks||'{}'),record=localStorage.record!=='off'
async function get(path){
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),9000)
 const api=navigator.userAgent.includes('CampusRide/')?'data':'https://buseta.sustcra.com'
 try{const r=await fetch(path.startsWith('/')?api+path:path,{cache:'no-store',signal:ctrl.signal})
 if(!r.ok)throw Error(r.status)
 return await r.json()}finally{clearTimeout(timer)}
}
function notice(){$('tip').textContent=[error?'车辆刷新失败':offline?'使用内置线路':'',tileError?'底图加载不完整':''].filter(Boolean).join(' · ')}
const allowed=id=>ids.includes(id)&&(!line||line===id)
const live=v=>Date.now()-v.t<120000&&v.t<=Date.now()+60000&&v.data_status==='normal'
function list(){
 const c=board.focused()
 if(c)return c.v&&live(c.v)?[c.v]:[]
 return fleet.filter(v=>allowed(v.route_id)&&live(v)&&(mode!=='car'||v.id===key))
}
function focus(p){map.setView(p,Math.max(map.getZoom(),17),{animate:false});map.panBy([0,Math.max(0,(panel.offsetHeight-155-95)/2)],{animate:false})}
function fit(){
 const b=L.latLngBounds(stops.filter(matches).map(xy))
 if(!b.isValid())return
 const compact=board.shown(),c=board.focused()
 if(c){
   roads.eachLayer(path=>b.extend(path.getBounds()))
   if(c.v)b.extend(xy(c.v))
 }
 const top=compact?(c?$('tripInfo').offsetTop+$('tripInfo').offsetHeight+16:76):151
 map.fitBounds(b,{paddingTopLeft:[compact?21:30,Math.min(top,map.getSize().y*.43)],paddingBottomRight:compact?[21,78]:[42,32],maxZoom:17,animate:false})
}
function matches(s){
 const c=board.focused()
 return c?c.stops.some(stop=>stop.id===s.id):s.directions.some(d=>allowed(d.route_id))
}
function mark(group,p,html,size,z,click){
 return L.marker(p,{icon:L.divIcon({className:'',html,iconSize:size}),zIndexOffset:z,interactive:!!click}).addTo(group).on('click',click||(()=>{}))
}
function drawStops(){
 dots.clearLayers()
 const compact=board.shown(),size=map.getSize(),labels=[]
 const visible=stops.filter(matches).sort((a,b)=>Number(!!board.selected(b.id))-Number(!!board.selected(a.id)))
 for(const pt of carPoints())labels.push({x:pt.x-19,width:38,y:pt.y-8})
 for(const s of visible){
 const p=xy(s),selected=compact?board.selected(s.id):mode==='stop'&&s.id===key
 const click=()=>{if(board.shown())board.full();selectStop(s)}
 L.circleMarker(p,{radius:selected?7:compact?3.5:5,color:selected?'#f65522':color(line||s.directions[0].route_id),weight:2,fillColor:'white',fillOpacity:1,bubblingMouseEvents:false}).addTo(dots).on('click',click)
 const point=map.latLngToContainerPoint(p)
 if(point.x<0||point.y<0||point.x>size.x||point.y>size.y)continue
 const width=s.group_name_zh.length*12+8
 const x=Math.max(2,Math.min(size.x-width-2,point.x>size.x/2?point.x-width-5:point.x+5)),y=point.y+3
 if(!labels.some(a=>a.id===s.group_id&&Math.abs(a.y-y)<60||a.x<x+width+4&&x<a.x+a.width+4&&Math.abs(a.y-y)<25)){
 labels.push({x,y,width,id:s.group_id})
 mark(dots,p,'<span class="label" style="position:absolute;left:'+Math.round(x-point.x)+'px;top:3px">'+esc(s.group_name_zh)+'</span>',[0,0],-500,click)
 }
 }
}
function drawRoutes(){
 roads.clearLayers()
 const c=board.focused()
 for(const r of routes.filter(r=>allowed(r.id)))for(const d of r.directions){
 if(c&&d.id!==c.dir)continue
 let pts=JSON.parse(d.geometry_json).map(([x,y])=>[y,x])
 if(c&&c.stops.length<d.stops.length){
   const nearest=s=>pts.reduce((best,p,i)=>map.distance(p,xy(s))<map.distance(pts[best],xy(s))?i:best,0)
   const start=c.first.id===d.stops[0].id?0:nearest(c.first)
   const last=c.stops.at(-1)
   const end=last.id===d.stops.at(-1).id?pts.length-1:nearest(last)
   if(start<end)pts=pts.slice(start,end+1)
 }
 L.polyline(pts,{weight:line?(board.shown()?4:7):board.shown()?3:4,color:color(r.id),opacity:line ? .9 : .68,interactive:false,dashArray:!line&&r.id.startsWith('k')?'6 12':null}).addTo(roads)
 }
 drawStops()
}
function carPoints(){
 const occupied=[]
 if(mode==='track')return occupied
 const size=map.getSize()
 for(const v of list()){
   const p=map.latLngToContainerPoint(xy(v))
   if(p.x<0||p.x>size.x||p.y<0||p.y>size.y)continue
   const x=Math.max(20,Math.min(size.x-20,p.x))
   let y=p.y
   for(let j=0;j<=occupied.length*2;j++){
    y=p.y+Math.ceil(j/2)*27*(j%2?-1:1)
    if(y>=13&&y<=size.y-13&&!occupied.some(o=>Math.abs(o.x-x)<39&&Math.abs(o.y-y)<26))break
   }
   occupied.push({x,y,v,p})
 }
 return occupied
}
function drawCars(){
 cars.clearLayers()
 for(const {v,x,y,p} of carPoints()){
   const end=map.containerPointToLatLng([x,y])
   if(x!==p.x||y!==p.y)L.polyline([xy(v),end],{color:color(v.route_id),weight:2,interactive:false}).addTo(cars)
   mark(cars,end,'<div class="vehicle" style="background:'+color(v.route_id)+'">'+Trips.routeLabel(v.route_id)+'</div>',[37,25],1000,()=>vehicle(v))
 }
}
function choose(id,keepPin=false){
 if(!keepPin)board.clear()
 line=id
 $('lines').replaceChildren()
 for(const i of ['',...ids]){
 const b=document.createElement('button');b.textContent=i?name(i)+' 路':'全部'
 if(i===line){b.className='on';b.style.background=color(i)}
 b.onclick=()=>choose(i);$('lines').append(b)
 }
 openPanel('home');drawRoutes();fit()
}
function openPanel(m,k=''){
 mode=m;key=k;panel.scrollTop=0;trail.clearLayers();q.blur();$('results').replaceChildren();q.value=''
 drawCars();drawStops();render()
}
function vehicle(v){
 const selected=board.pinVehicle(v)
 if(board.shown()){
   if(selected)return
   board.full(v.route_id)
 }
 if(!board.focused()&&line!==v.route_id)choose(v.route_id)
 openPanel('car',v.id)
 if(!selected)focus(xy(v))
}
function selectStop(s){
 eta=null;openPanel('stop',s.id);focus(xy(s));loadEta(s.id)
}
async function loadEta(id){
 try{const a=await get('/arrivals/'+encodeURIComponent(id));if(key===id&&mode==='stop'){eta=a.arrivals.filter(x=>allowed(x.route_id)&&(!board.focused()||x.route_direction_id===board.focused().dir));render()}}
 catch{if(key===id&&mode==='stop'){eta=false;render()}}
}
function button(label,fn,cls='light',parent=panel){
 const b=document.createElement('button');b.className=cls;b.textContent=label;b.onclick=fn;parent.append(b);return b
}
function title(t,sub){
 panel.innerHTML='<div class="row"><div><strong>'+t+'</strong><small>'+sub+'</small></div></div>'
 button(mode==='home'?'刷新':'返回',mode==='home'?poll:()=>backPanel(),'light',panel.firstChild)
}
function actions(...opts){const box=document.createElement('div');box.className='row';box.id='actions';panel.append(box);opts.forEach(([label,fn],i)=>button(label,fn,i?'light':'primary',box))}
const desc=v=>(v.vehicle_type==='SHUTTLE'?'电瓶车 ':'校巴 ')+v.id.slice(-5)
function next(v){
 const p=v.current_position,s=stops.find(x=>x.id===p?.next_stop_id)
 const title=s?.group_name_zh||v.next_stop_name
 return title?(p?.type==='at_stop'?'已到达 ':'即将到达 ')+title:'下一站待更新'
}
function forecast(a){
 if(a.source==='real_time'&&Number.isFinite(a.eta_minutes))return (a.eta_minutes===0?'即将到站':a.eta_minutes+' 分钟')+' · 实时'
 if(a.planned_arrival_at)return Trips.time(Date.parse(a.planned_arrival_at))+' · 计划'
 return a.unavailable_reason==='NOT_OPERATING'?'今日不运营':'暂无预报'
}
function render(){
 const vs=list(),r=routes.find(x=>x.id===line),stamp=updated?'上次获取 '+clock(updated):error?'连接失败，请重试':'正在获取车辆'
 if(mode==='home'){
 const c=board.focused()
 if(c){
   title(esc(board.tripName(c))+' 发车',c.v?esc(next(c.v))+' · 定位于 '+clock(c.v.t):esc(c.reason))
   actions(['班次详情',board.details],['显示全部',()=>choose('')])
   return
 }
 title((line?name(line)+' 路':'南科校巴')+'　<b>'+vs.length+'</b> 辆在线',stamp+' · '+(record?'正在记录轨迹':'轨迹已暂停'))
 if(r)panel.insertAdjacentHTML('beforeend','<small>'+esc(r.service_time)+'</small>')
 actions(['查看车辆',()=>openPanel('fleet')],['站点列表',()=>{q.focus();search()}])
 }else if(mode==='fleet'){
 title('运营车辆',stamp+' · 隐藏超过 2 分钟未更新的位置')
 if(!vs.length)panel.append('暂无有效车辆定位')
 for(const v of vs)button(name(v.route_id)+' 路 · '+desc(v)+'　'+next(v),()=>vehicle(v),'item')
 }else if(mode==='car'){
 const v=vs.find(x=>x.id===key)
 if(!v){title('车辆暂无新定位','可能已停运或数据过期');return}
 title(badge(v.route_id)+' '+esc(desc(v)),esc(next(v))+' · 定位于 '+clock(v.t))
 actions(['定位车辆',()=>focus(xy(v))],['查看轨迹',()=>showTrack(key)])
 }else if(mode==='stop'){
 const s=stops.find(x=>x.id===key)
 title(esc(station(s)),'预计到站 · 仅供参考')
 if(!eta||!eta.length)panel.append(eta===null?'正在查询…':eta===false?'到站查询失败':'暂无到站预报')
 else for(const a of eta.slice(0,6))panel.insertAdjacentHTML('beforeend','<div class="row item">'+badge(a.route_id)+' '+esc(a.direction_name_zh)+'　<b>'+esc(forecast(a))+'</b></div>')
 }else if(mode==='history'){
 title('本机轨迹','仅前台记录 · 保留最近 24 小时，每车最多 1500 点')
 actions([record?'暂停记录':'继续记录',()=>{record=!record;localStorage.record=record?'on':'off';render()}],['清空记录',()=>{mode='confirm';render()}])
 for(const [id,a] of Object.entries(paths))button(name(a.at(-1)[3])+' 路 · '+id.slice(-5)+'　'+a.length+' 点　'+clock(a.at(-1)[0]),()=>showTrack(id),'item')
 panel.insertAdjacentHTML('beforeend','<small>车辆数据来自 <a href="https://sustech.online/transport/bustimer.html">南科手册校园巴士</a> · 非官方应用</small>')
 }else if(mode==='confirm'){
 title('清空全部轨迹？','删除后无法恢复')
 actions(['确认清空',()=>{paths={};localStorage.removeItem('tracks');openPanel('history')}],['取消',()=>openPanel('history')])
 }else if(mode==='track'){
 const a=paths[key]||[]
 title('轨迹 · '+esc(key.slice(-5)),a.length?clock(a[0][0])+' — '+clock(a.at(-1)[0])+' · '+a.length+' 个定位点':'还没有记录到这辆车的位置')
 }
}
function showTrack(id){
 openPanel('track',id)
 const a=paths[id]||[]
 if(!a.length)return
 const pts=a.map(p=>p.slice(1,3))
 let seg=[]
 for(let i=0;i<a.length;i++){
 if(i&&(a[i][0]-a[i-1][0]>120000||a[i][3]!==a[i-1][3])){L.polyline(seg,{color:'#132e60',weight:6}).addTo(trail);seg=[]}
 seg.push(pts[i])
 }
 L.polyline(seg,{color:'#132e60',weight:6}).addTo(trail)
 for(const i of [0,a.length-1])L.circleMarker(pts[i],{radius:8,color:'white',fillColor:i?'#ff6335':'#05ad80',fillOpacity:1}).addTo(trail)
 map.fitBounds(pts,{paddingTopLeft:[25,125],paddingBottomRight:[45,35],maxZoom:18})
}
function backPanel(){
 if(board.close())return true
 if(board.shown()){
   if(board.focused()){board.unpin();return true}
   return false
 }
 if(document.activeElement===q||$('results').children.length){q.blur();q.value='';$('results').replaceChildren();return true}
 if(mode==='home'){board.home();return true}
 const prev=mode;openPanel(['track','confirm'].includes(prev)?'history':'home')
 if(prev==='track')fit()
 return true
}
function search(){
 const box=$('results');box.replaceChildren()
 const term=q.value.trim().toLowerCase()
 const found=stops.filter(s=>matches(s)&&(station(s)+s.group_name_en).toLowerCase().includes(term)).sort((a,b)=>map.distance(xy(a),map.getCenter())-map.distance(xy(b),map.getCenter()))
 if(!found.length)box.textContent='　当前线路没有匹配站点'
 for(const s of found)button(station(s)+'　'+[...new Set(s.directions.filter(d=>allowed(d.route_id)).map(d=>name(d.route_id)))].join(' / '),()=>selectStop(s),'',box)
}
q.oninput=q.onfocus=search
$('historyBtn').onclick=()=>{if(board.focused())choose('');openPanel('history')}
$('plus').onclick=()=>map.zoomIn()
$('minus').onclick=()=>map.zoomOut()
$('center').onclick=()=>{openPanel('home');fit()}
map.on('moveend',()=>{drawStops();drawCars()}).on('click',()=>{if(!board.shown()&&mode!=='home')backPanel();else{q.blur();$('results').replaceChildren()}})
function save(){
 for(const id of Object.keys(paths)){
 paths[id]=paths[id].filter(p=>p[0]>Date.now()-86400000).slice(-1500)
 if(!paths[id].length)delete paths[id]
 }
 try{localStorage.tracks=JSON.stringify(paths)}catch{record=false;$('tip').textContent='存储空间不足，已暂停记录'}
}
function update(data){
 fleet=data.filter(v=>ids.includes(v.route_id)&&v.operating&&Number.isFinite(v.longitude)&&Number.isFinite(v.latitude)).map(v=>({...v,t:Date.parse(v.source_updated_at)||v.source_time*1000}))
 if(record)for(const v of fleet.filter(live)){
 const a=paths[v.id]||(paths[v.id]=[])
 if(!a.length||v.t>a.at(-1)[0])a.push([v.t,...xy(v),v.route_id])
 }
 save()
 updated=Date.now();error=false
}
async function poll(){
 if(busy||paused)return
 busy=true;board.renderBoard()
 if(mode==='stop')loadEta(key)
 try{const data=await get('/vehicles');if(!paused)update(data)}catch{error=true}
 finally{busy=false;notice();board.tick();drawCars();drawStops();if(['home','fleet','car'].includes(mode))render()}
}
function pauseBus(){paused=true}
function resumeBus(){paused=false;board.tick();poll()}
document.addEventListener('visibilitychange',()=>document.hidden?pauseBus():resumeBus())
async function init(){
 save()
 const [baseRoutes,baseStops,plans]=await Promise.all([get('routes.json'),get('stops.json'),get('plans.json').catch(()=>({}))])
 routes=baseRoutes;stops=baseStops
 board.setup(plans);choose('');poll()
 window.addEventListener('resize',()=>{if(board.shown()){map.invalidateSize({pan:false,animate:false});fit()}})
 addCampusMap(map).catch(()=>{tileError=true;notice()})
 setInterval(poll,15000)
 setInterval(()=>{if(!paused){board.renderBoard();drawCars();if(mode==='home'||mode==='car')render()}},5000)
 try{
 const [r,s]=await Promise.all([get('/routes'),get('/stops')])
 if(r.length&&s.length){routes=r;stops=s;board.resetData();board.tick();drawRoutes()}
 }catch{offline=true;notice()}
}
init()

