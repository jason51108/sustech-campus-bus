let alertState=null,watchBus=null,alertToken='',lastRideRaw='',watchedVehicle=''
function activeBusControls(){
 const b=trip?.bus
 if(!b||tripMode!='bus'||!$('busControls'))return
 const options=V.filter(v=>v.route_direction_id==b.d.id&&Date.now()/1000-v.source_time<60)
 $('busControls').innerHTML='<div class=notifyRow><button id=watchWait class=on>上车提醒</button><button id=watchTrip class=primary>我已上车</button></div><select id=serviceCar aria-label="选择实际乘坐的车辆"><option value="">未选车辆 · 按乘车时间估算下车</option>'+options.map(v=>'<option value="'+esc(v.id)+'">'+esc(v.display_name_zh||v.id)+' · 下一站 '+next(v)+'</option>').join('')+'</select>'
 $('watchWait').onclick=()=>startReminder(false,b)
 $('watchTrip').onclick=()=>startReminder(true,b)
}
function startReminder(on,b){
 if(!b)return
 const now=Date.now(),today=Math.floor((now+28800000)/86400000)*86400000-28800000
 const arrival=currentETA(b);const due=Math.round(on?now+b.ride*60000:(arrival?.due||b.boardAt||today+b.board*60000))
 if(!on&&(due<now-60000||due>now+3300000))return toast('请在发车前 55 分钟内重新规划后开启')
 if(!on&&alertState?.on)return toast('请先结束当前乘车')
 let vehicle=trip?.bus===b?($('serviceCar')?.value||''):''
 if(b===watchBus&&!vehicle)vehicle=watchedVehicle
 const target=on?b.j:b.i
 const index=b.d.stops.map(s=>s.id)
 if(on&&vehicle){
 let v=V.find(v=>v.id==vehicle)
 if(!v||v.route_direction_id!=b.d.id||Date.now()/1000-v.source_time>60)return toast('车辆状态已变化，请重新选择或按时间估算')
 let ni=index.indexOf(v.current_position?.next_stop_id)
 if(ni>target)return toast('这辆车已经过目标站，请核对车辆')
 }
 alertToken=String(now);watchBus=b;watchedVehicle=vehicle;riding=''
 const cfg={speed:tracker.stats.speed?.m||4.7,dwell:tracker.stats.stop?.m||14,predicted:!!arrival?.model,english:english,enTitle:english?translate(b.route.name_zh+" · "+nameOf(index[target]))+(on?" · Exit":" · Board"):"",tripId:arrival?.tripId||'',token:alertToken,on,vehicle:on?vehicle:'',due,target,stops:index,direction:b.d.id,line:b.route.name_zh+' '+b.d.name_zh,name:nameOf(index[target])}
 Local.reminder(JSON.stringify(cfg))
 if(!on&&$('watchWait')){$('watchWait').textContent='提醒已开启 ✓';$('watchWait').disabled=true}
 alertState={due,token:alertToken,on,title:cfg.line+' · '+cfg.name,text:on?'已上车':'已开启到站前一分钟提醒'}
 rideBanner()
 toast(on?(vehicle?'已上车 · 跟踪所选车辆':'已上车 · 将按预计时间提醒下车'):'已开启上车提醒')
 if(level==2)size(1)
}
function finishRide(){if($('watchWait')){$('watchWait').disabled=false;$('watchWait').textContent='上车提醒'}
 Local.endRide();watchBus=null;watchedVehicle='';alertToken='';alertState=null;riding=''
 $('ride').classList.remove('urgent');$('ride').hidden=true;paint()
}
function rideBanner(){
 $('avoid').hidden=tab==3||!!riding||!!alertState
 const el=$('ride')
 el.hidden=(!riding&&!alertState)||!!picking
 el.classList.toggle('urgent',!!alertState?.urgent)
 if(el.hidden)return
 if(alertState){
 const boarding=!alertState.on&&alertState.token==alertToken&&watchBus
 el.innerHTML='<button class="right on" onclick="finishRide()">'+(alertState.on?'下车':'取消')+'</button><strong>'+esc(alertState.on?'乘车中 · ':'候车中 · ')+esc(alertState.title)+'</strong><br>'+esc(alertState.text)+(!alertState.on&&!alertState.urgent?'<span id=waitClock></span>':'')+(boarding?'<br><button class=primary id=boardNow>我已上车</button>':'')
 syncCountdown();if(boarding)$('boardNow').onclick=()=>startReminder(true,watchBus)
 }else{
 const v=V.find(v=>v.id==riding)
 el.innerHTML='<button class="right on" onclick="finishRide()">下车</button><strong>乘车中</strong><br>'+(v?esc(route(v.route_id).name_zh)+' · 下一站 '+next(v):'车辆信息暂缺')
 }
}
function receiveRide(){
 if(document.hidden||!R||typeof Local=='undefined')return
 const state=Local.rideState()||''
 if(lastRideRaw===state)return
 lastRideRaw=state;alertState=state?JSON.parse(state):null
 if(!alertState){watchBus=null;watchedVehicle='';alertToken=''}
 rideBanner()
}
setInterval(receiveRide,1200)
document.addEventListener('visibilitychange',receiveRide)

