'use strict'
const board = (()=>{
  const T=Trips, tint=['#e7f0ff','#dff6ee','#f0eaff','#ffeedf'],tone=['#115cd6','#04785e','#7037bf','#b84a09']
  const cache=new Map(),arrivals=new Map(),pending=new Set(),requests=new Map(),checked=new Set()
  let dirs,groups=[],plans=[],selection,visible=true,sheet='',scheduleBusy=false,failed=false,latest=[],dayKey='',lastCheck=0,enabled=false
  const label=T.routeLabel
  const hm=t=>T.time(Math.round(t/60000)*60000)
  const arrivalTime=c=>c.arrived?T.time(c.due):hm(c.due)
  const shown=()=>visible
  let pinned=null
  const focused=()=>pinned?.card||null
  function clear(){
    pinned=null
    $('tripInfo').hidden=true
    $('miniInfo').hidden=false
    $('resetMap').textContent='地图复位'
  }
  function tripName(c){
    return label(c.route)+(c.dir.endsWith('_short')?' 区间':'')+' · '+T.dateLabel(c.dep,Date.now())+(c.trip?T.time(c.dep):'约'+hm(c.dep))
  }
  function syncPin(){
    if(!pinned)return
    const c=pinned.card=T.follow(pinned,dirs,plans,fleet.filter(live),arrivals,selection,Date.now())
    $('tripName').textContent=tripName(c)
    $('tripPlace').textContent=c.v?next(c.v):c.reason
    $('tripStamp').textContent=c.v?'定位 '+clock(c.v.t):c.first.title+'始发'
  }
  function toggle(c){
    if(!c||T.isPinned(pinned,c))clear()
    else{
      pinned=T.pin(c)
      $('miniInfo').hidden=true
      $('tripInfo').hidden=false
      $('resetMap').textContent='显示全部'
    }
    renderBoard()
    choose(focused()?.route||'',true)
  }
  function pinVehicle(v){
    if(!pinned){
      const c=T.forVehicle(v,dirs,plans,fleet.filter(live),arrivals,Date.now())
      if(c){toggle(c);return true}
    }
    return false
  }
  function openDetails(){
    syncPin()
    if(pinned)details(focused())
  }
  function resetData(){
    dirs=T.directions(routes,stops)
    groups=T.stations(stops)
    selection=groups.find(g=>g.key===localStorage.waitAt)
    $('targetName').textContent=selection?'到站 · '+selection.label:'各车下一站'
    if(dayKey)rebuild()
  }
  function rebuild(){
    plans=[...cache.entries()].filter(([date])=>date>=dayKey).sort(([a],[b])=>a.localeCompare(b))
      .flatMap(([date,data])=>T.timetable(data,date,dirs))
  }
  function readCache(){
    try{
      const data=JSON.parse(localStorage.scheduleCache||'{}')
      for(const [date,g] of Object.entries(data))if(date>=dayKey&&Array.isArray(g))cache.set(date,g)
    }catch{}
  }
  function storeCache(){
    try{localStorage.scheduleCache=JSON.stringify(Object.fromEntries(cache))}catch{}
  }
  function compact(result){
    return result.filter(g=>ids.includes(g.route_id)).map(g=>{
      const {route_id,route_direction_id,actual_start_stop_id,actual_end_stop_id,vehicle_type}=g
      const entries=g.departures??(g.departure_times||[]).map(time=>({time}))
      return {route_id,route_direction_id,actual_start_stop_id,actual_end_stop_id,vehicle_type,
        departures:entries.map(({time,status,change,daily_departure_id})=>({time,status,change,daily_departure_id}))}
    })
  }
  async function schedules(force=false){
    const now=Date.now(),today=T.date(now)
    if(!enabled||paused||scheduleBusy||(!force&&today===dayKey&&now-lastCheck<(failed?30000:120000)))return
    scheduleBusy=true;lastCheck=now
    if(today!==dayKey){
      dayKey=today
      for(const d of cache.keys())if(d<today)cache.delete(d)
      readCache();rebuild()
    }
    renderBoard()
    let networkError=false
    try{
      for(let i=0;i<=3;i++){
        const date=T.date(now+i*T.day)
        const cutoff=T.at(date,'00:00')
        if(i>0&&ids.every(id=>plans.filter(p=>p.route===id&&p.dep>now&&p.dep<cutoff&&p.status!=='COMPLETED').length>=2))break
        if(!i||force||!checked.has(date)){
          try{
            const result=await get('/schedules?date='+date)
            if(!Array.isArray(result))throw Error('schedule')
            const rows=compact(result)
            if(rows.length&&!T.timetable(rows,date,dirs).length)throw Error('schedule date')
            cache.set(date,rows);checked.add(date);storeCache()
          }catch{
            networkError=true
            if(!cache.has(date))break
          }
        }
        rebuild();renderBoard()
      }
    }finally{failed=networkError;scheduleBusy=false;renderBoard();refreshArrivals()}
  }
  function rows(now){
    const current=fleet.filter(live)
    return ids.map(id=>T.pair(id,dirs,plans,current,arrivals,selection,now))
  }
  function refreshArrivals(){
    if(!enabled||paused||(!visible&&!pinned))return
    const now=Date.now()
    const idsToLoad=new Set(rows(now).flat().filter(c=>c.v&&!c.arrived).map(c=>c.stop.id))
    const chosen=focused()
    if(chosen?.v&&!chosen.arrived)idsToLoad.add(chosen.stop.id)
    for(const id of idsToLoad){
      if(pending.has(id)||now-(requests.get(id)||0)<14000)continue
      requests.set(id,now);pending.add(id)
      get('/arrivals/'+encodeURIComponent(id)).then(a=>{
        if(Array.isArray(a.arrivals))arrivals.set(id,a.arrivals)
      }).catch(()=>arrivals.delete(id)).finally(()=>{pending.delete(id);renderBoard()})
    }
  }
  function location(c){
    if(c.v)return [c.here?'正在停靠':'即将到达',c.next.title]
    if(c.inService)return ['按表预计到达',c.next.title]
    if(selection)return ['计划始发站',c.first.title]
    return ['预计到达',c.stop.title]
  }
  function empty(id){
    if(selection&&!selection.lines.has(id))return '不经此站'
    if(scheduleBusy)return '正在查班次'
    if(failed&&!cache.has(dayKey))return '请刷新时刻表'
    return '暂无更多班次'
  }
  function cardHtml(id,c,i){
    const head='<div class="tripHead"><span class="route">'+label(id)+'</span><span>'+(c?c.tag:(i?'下一班':'本班'))+'</span></div>'
    if(!c)return head+'<div class="empty">'+empty(id)+'</div>'
    const [near,area]=location(c)
    const dep=c.trip?'<time>'+T.time(c.dep)+'</time> 计划发车':'约 <time>'+hm(c.dep)+'</time> 发车'
    return head+'<div class="arrival"><strong>'+arrivalTime(c)+'</strong>'+(c.arrived?'已到':'到')+'</div>'+
      '<div class="place"><span>'+near+'</span><strong>'+esc(area)+'</strong></div><div class="dep">'+dep+'</div>'
  }
  function renderBoard(){
    if(!enabled)return
    syncPin()
    if(!visible)return
    const now=Date.now()
    latest=rows(now)
    $('sync').textContent=error?'车辆刷新失败':updated?clock(updated)+' 更新':'同步中'
    $('syncBtn').textContent=busy||scheduleBusy?'刷新中':'刷新'
    $('miniInfo').innerHTML='<span>'+(error?'定位暂不可用':updated?fleet.filter(live).length+' 辆在线':'正在定位')+'</span>'
    $('message').textContent=failed?(cache.has(dayKey)?'时刻表更新失败，使用本机缓存':'时刻表获取失败，可点刷新'):''
    const noService=[]
    for(let r=0;r<4;r++){
      const id=ids[r],pair=latest[r]
      if(cache.has(dayKey)&&!plans.some(t=>t.route===id&&T.date(t.dep)===dayKey)&&!pair.some(c=>c.v))noService.push(label(id))
      for(let i=0;i<2;i++){
        const c=pair[i],el=$('slot'+r+i),html=cardHtml(id,c,i)
        if(el._html!==html){el.innerHTML=html;el._html=html}
        el.classList.toggle('moving',!!c?.v)
        el.setAttribute('aria-pressed',String(T.isPinned(pinned,c)))
        el.onclick=()=>c?toggle(c):pick()
      }
    }
    $('notes').textContent=noService.length?noService.join('、')+' 今日无排班':(selection?'按到站先后排列':'到站时间仅供参考')
  }
  function open(title,mode){
    sheet=mode
    $('shade').hidden=false;$('sheetTitle').textContent=title
    const box=$('sheetContent');box.replaceChildren();box.scrollTop=0
    return box
  }
  function close(){
    if(!sheet)return false
    $('shade').hidden=true;sheet='';return true
  }
  function pick(){
    const box=open('选择等车站点','picker')
    const options=document.createElement('div');options.className='options'
    box.append(options)
    for(const g of [null,...groups]){
      const selected=g?.key===selection?.key
      const b=button('',()=>{
        selection=g
        if(g)localStorage.waitAt=g.key
        else localStorage.removeItem('waitAt')
        $('targetName').textContent=g?'到站 · '+g.label:'各车下一站'
        close();toggle(null);refreshArrivals()
      },selected?'picked':'',options)
      b.innerHTML=g?esc(g.label)+'<span>'+ids.filter(id=>g.lines.has(id)).map(label).join('、')+'</span>':'各车下一站'
    }
  }
  function details(c){
    const box=open(tripName(c)+' 发车','card')
    const [near,area]=location(c)
    const dep=c.trip?T.time(c.dep)+' 计划发车':'约 '+hm(c.dep)+' 发车'
    const dt=T.date(c.dep).split('-')
    const type=(c.v?.vehicle_type||c.trip?.type)==='SHUTTLE'?'电瓶车':'校巴'
    const stopped=stops.find(s=>s.id===c.stop.id)
    const platform=stopped?station(stopped):c.stop.title
    const now=Date.now(),minutes=Math.max(0,Math.round((c.due-now)/60000))
    const status=c.arrived?'已到站':(minutes===0?'即将到站':minutes<60?'约 '+minutes+' 分钟后到站':c.source)
    let text='<p>'+Number(dt[1])+' 月 '+Number(dt[2])+' 日 · '+type+(c.dir.endsWith('_short')?'区间车':'')+'</p>'+
      '<h2>'+arrivalTime(c)+(c.arrived?' 在 ':' 到达 ')+esc(platform)+'</h2><p>'+status+(status===c.source?'':' · '+c.source)+'</p>'+
      '<p>'+esc(c.first.title)+' 始发 · '+dep+'</p>'
    if(c.reason&&c.inService){
      text='<p>'+esc(c.reason)+'</p><p>'+esc(c.first.title)+' 始发 · '+dep+'</p>'
    }else if(c.v){
      text+='<p>'+near+' '+esc(area)+' · 定位于 '+clock(c.v.t)+'</p>'+
      '<small>'+(c.trip?'按车辆位置、车型和方向匹配时刻表。计划时间可能与实际发车有出入。':'发车时间按车辆位置和沿途用时推算。')+'</small>'
    }else{
      text+='<p>'+(c.inService?'暂无实时定位，按时刻表预计到达 '+esc(area):'尚未发车，首个停靠站为 '+esc(c.stops[1].title))+'</p>'+
        '<small>到站时间按计划发车时间和各站行程用时推算。</small>'
    }
    box.innerHTML=text
    if(c.v)button('在地图上查看车辆',()=>{
      syncPin()
      const v=focused()?.v
      full(c.route);if(v)vehicle(v)
    },'primary',box)
    if(stopped)button('查看站台到站预报',()=>{full(c.route);selectStop(stopped)},c.v?'light':'primary',box)
    const title=document.createElement('p');title.textContent='沿途站点';box.append(title)
    const route=document.createElement('small');route.textContent=c.stops.map(s=>s.title).join(' → ');box.append(route)
  }
  function full(id=''){
    close();visible=false;document.body.classList.remove('onBoard')
    map.invalidateSize({animate:false,pan:false});choose(focused()?.route||id,true)
  }
  function home(){
    close();visible=true;document.body.classList.add('onBoard')
    map.invalidateSize({animate:false,pan:false});choose(focused()?.route||'',true)
    renderBoard();refreshArrivals();schedules()
  }
  function setup(backup){
    for(const [date,data] of Object.entries(backup))if(date>=T.date(Date.now()))cache.set(date,data)
    for(let r=0;r<ids.length;r++)for(let i=0;i<2;i++){
      const el=document.createElement('button');el.id='slot'+r+i;el.className='trip'
      el.style.setProperty('--tone',tone[r]);el.style.setProperty('--tint',tint[r]);$('cards').append(el)
    }
    $('shade').onclick=e=>{if(e.target===$('shade'))close()}
    $('closeBtn').onclick=close
    $('targetBtn').onclick=pick
    $('syncBtn').onclick=()=>{poll();schedules(true)}
    $('recordBtn').onclick=()=>{clear();full();openPanel('history')}
    $('mapBtn').onclick=()=>full()
    $('homeBtn').onclick=home
    $('resetMap').onclick=()=>pinned?toggle(null):fit()
    $('tripInfo').onclick=openDetails
    resetData();enabled=true;schedules()
  }
  function tick(){if(enabled){renderBoard();schedules();refreshArrivals()}}
  return {setup,tick,renderBoard,resetData,home,full,shown,close,clear,focused,tripName,syncPin,
    unpin:()=>toggle(null),details:openDetails,pinVehicle,selected:id=>selection?.ids.includes(id)}
})()
