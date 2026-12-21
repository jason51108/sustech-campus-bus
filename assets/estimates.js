const savedKey='bus-favorites-1'
let pendingFavorite=false
function favorites(){
 try{return JSON.parse(localStorage.getItem(savedKey)||'[]')}catch{return []}
}
function pointRecord(p){return p.live?{live:true,name:'我的位置'}:{name:p.name,pt:p.pt}}
function favoriteKey(a,b){return [a,b].map(p=>p.live?'gps':p.pt.map(x=>x.toFixed(5)).join(',')).join('>')}
function favoriteButton(){
 if(!fromPoint||!toPoint)return ''
 let saved=favorites().some(f=>f.id===favoriteKey(fromPoint,toPoint))
 return '<button id=saveTrip class="saveTrip" onclick="toggleFavorite()">'+(saved?'★ 已收藏':'☆ 收藏')+'</button>'
}
function toggleFavorite(){
 const id=favoriteKey(fromPoint,toPoint),all=favorites(),has=all.some(x=>x.id===id)
 if(!has)all.unshift({id,a:pointRecord(fromPoint),b:pointRecord(toPoint)})
 try{localStorage.setItem(savedKey,JSON.stringify(has?all.filter(x=>x.id!==id):all))}catch{return toast('收藏保存失败')}
 toast(has?'已取消收藏':'已收藏')
 if($('saveTrip'))$('saveTrip').outerHTML=favoriteButton()
 if($('savedList'))$('savedList').innerHTML=favoriteList()
}
function favoriteList(){
 let rows=favorites()
 return '<div class=savedTitle>常用路线</div>'+(rows.map((x,i)=>'<div class="row savedRow"><button class=point onclick="openFavorite('+i+')">'+esc(x.a.name)+' → '+esc(x.b.name)+'</button><button aria-label="取消收藏" onclick="deleteFavorite('+i+')">★</button></div>').join('')||'<div class=emptySaved>暂无收藏</div>')
}
function deleteFavorite(i){
 let a=favorites();a.splice(i,1);localStorage.setItem(savedKey,JSON.stringify(a));editRoute();toast('已取消收藏')
}
function openFavorite(i){
 let f=favorites()[i];if(!f)return
 trip=null;fromPoint=f.a.live?null:f.a;toPoint=f.b.live?null:f.b;editRoute()
 if(f.a.live||f.b.live){pendingFavorite=f.a.live?'A':'B';locate()}else plan()
}
function serviceTime(minutes){return Math.floor((Date.now()+28800000)/86400000)*86400000-28800000+minutes*60000}
function countdown(ms){
 let s=Math.max(0,Math.ceil(ms/1000))
 return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')
}
function modelArrival(b,v,now){
 if(!v)return null
 const t=tracker.active.get(v.id)
 if(!t||t.d.id!==b.d.id||now/1000-t.t>34||t.next>b.i)return null
 const stops=t.shape.stops
 let s=tracker.position(t,now/1000),sec=0
 if(t.parked&&t.next===b.i)return now
 const prefix=b.d.id+'/'+v.vehicle_type+'/'
 function estimate(k,base){const item=tracker.stats[k];return item?(item.m*item.n+4*base)/(item.n+4):base}
 for(let i=1;i<=b.i;i++){
  if(stops[i]<=s)continue
  let d=stops[i]-Math.max(s,stops[i-1]),cruise=estimate(prefix+i+'/speed',tracker.stats.speed?.m||4.8)
  let speed=cruise
  if(s>=stops[i-1]){
   if(t.parked)sec+=Math.max(0,t.wait-(now/1000-t.t))
   else if(t.rate>0)speed=.62*cruise+.38*t.rate
   else sec+=8
  }
  sec+=d/Math.max(1.5,speed)
  if(i<b.i)sec+=estimate(prefix+i+'/stop',tracker.stats.stop?.m||14)
 }
 return now+1000*sec
}
function predictArrival(b,row,v,now){
 const previous=b.arrival
 if(!row){
  if(previous?.tripId&&now-previous.fetched<30000)return previous
  return null
 }
 const stamp=Date.parse(row.updated_at)||now
 let base=stamp+row.eta_minutes*60000
 let model=modelArrival(b,v,now)
 let target=model==null?base:model*.65+base*.35
 if(model!=null&&model<=now+1500)target=now
 const same=previous&&previous.tripId===row.trip_id
 if(same&&target>now+5000&&Math.abs(target-previous.due)<90000)target=.65*target+.35*previous.due
 return {fetched:now,due:Math.max(now,target),tripId:row.trip_id||'',vehicle:v?.id||'',model:model!=null}
}
function syncCountdown(){
 if(document.hidden)return
 let now=Date.now()
 if(tab===3&&trip&&$('liveArrival')&&tripMode==='bus'){
  let b=trip.bus,a=currentETA(b),due=a?.due||(watchBus===b&&!alertState?.on&&alertState?.due)||b.boardAt,remaining=due-now
  let pending=!a&&!b.seenLive&&b.departAt>now&&b.status!=='EXECUTING'
  const badge=$('depart'+trip.buses.indexOf(b));if(badge)badge.hidden=!pending;let title=pending?'未发车 · 预计 '+hh(b.depart)+' 发车':a?(a.model?'动态预测':'实时预报'):'计划到站'
  let label=remaining>0?countdown(remaining):a?'即将到站':'等待更新'
  $('liveArrival').innerHTML='<span>'+esc(title)+'<br>'+esc(nameOf(b.a.id))+' · '+clock(due).slice(0,5)+'</span><b>'+label+'</b>'
  if($('waitTime'))$('waitTime').textContent=(a?'预计 ':'计划 ')+clock(due).slice(0,5)+' 上车'
  if($('journeyTime'))$('journeyTime').textContent=clock(due+(b.ride+b.l.min)*60000).slice(0,5)+' 预计到达'
  updateTimes({...b,arrival:a,plannedAt:due},trip.buses.indexOf(b),now)
 if(b.pin&&b.pin.getTooltip())b.pin.setTooltipContent(label)
 }
 const badge=$('waitClock')
 if(badge&&alertState?.due&&!alertState.on&&!alertState.urgent)badge.textContent=countdown(alertState.due-now)
}
setInterval(syncCountdown,1000)
function submitPrediction(b){
 let a=currentETA(b)
 if(!a||b!==watchBus||!alertState||alertState.on||alertState.urgent||alertState.token!==alertToken)return
 Local.correctETA(alertToken,Math.round(a.due),a.tripId)
}
