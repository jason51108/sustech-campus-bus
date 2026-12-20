const fs=require('fs'),assert=require('assert'),read=n=>fs.readFileSync('assets/'+n,'utf8')
const R=JSON.parse(read('routes')),S=JSON.parse(read('stops')),places=JSON.parse(read('index.html').split('const places=')[1].split('const labels')[0].trim())
const stub={style:{},classList:{toggle(){},add(){},remove(){}},querySelectorAll(){return []},on(){return this},bindTooltip(){},addTo(target){target.layers?.push(this);return this},setContent(){return this},extend(){},hidden:false}
const L={layerGroup:()=>({...stub,layers:[],clearLayers(){this.layers=[]},getLayers(){return this.layers}}),divIcon:()=>stub,marker:()=>({...stub}),tooltip:()=>stub,polyline:()=>stub,latLngBounds:()=>stub}
let tab=3,level=1,innerWidth=390,innerHeight=820,sheet={...stub,offsetHeight:146},m={on(){},latLngToContainerPoint(){return {x:156,y:260}},fitBounds(){},panBy(){}},panel={},V=[],riding='',html='',controls={},msg,raw='',document={addEventListener(){},hidden:false}
const $=n=>controls[n]??={...stub},Local={reminder(s){msg=JSON.parse(s);raw=JSON.stringify({token:msg.token,on:msg.on,title:msg.name,text:'测试',urgent:true})},rideState(){return raw},endRide(){raw=''}},show=h=>html=h,setInterval=()=>{},size=n=>level=n,esc=String,api=async()=>JSON.parse(fs.readFileSync('schedules')).map(r=>({...r,departures:r.departures.map(e=>e.time>'13:10'?{...e,status:'PLANNED'}:e)})),day=()=>'',ll=o=>[o.latitude,o.longitude],stop=id=>S.find(s=>s.id==id),nameOf=id=>stop(id)?.group_name_zh,toast=()=>{},paint=()=>{}
Date.now=()=>Date.parse('2026-12-20T13:10:00+08:00')
eval(['path','progress','travel','picker','alerts','guide','estimates'].map(n=>read(n+'.js')).join('\n')+`
const tracker={stats:{}},clock=x=>new Date(x+28800000).toISOString().slice(11,19),store=new Map(),localStorage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)}
const heights=()=>[146];let english=false;const network=makeNetwork(JSON.parse(read('roads.json')))
function header(n){tab=n;planId++;clearDraft();rideBanner()}
;(async()=>{
 editRoute();mapPick('A')
 chooseMap({lat:22.6105,lng:113.997448});assert.equal(picking,'A');assert.equal(pinLayer.layers.length,1);$('donePick').onclick();assert(fromPoint&&!toPoint);mapPick('B')
 chooseMap({lat:22.596967,lng:113.992534});assert.equal(pinLayer.layers.length,2);assert(draft.A&&draft.B)
 $('donePick').onclick();await plan();await new Promise(r=>setImmediate(r));assert(trip.bus&&trip.buses.length===2);assert(html.includes('未发车'));assert(countdown(61000)=='01:01');toggleFavorite();assert.equal(favorites().length,1);toggleFavorite();assert.equal(favorites().length,0);assert(!pointRecord({live:true,pt:[1,2]}).pt);$('busing2').onclick();assert.equal(trip.bus.route.id,'line2');$('revise').onclick();assert(fromPoint&&toPoint&&!trip);await plan()
 $('busing').onclick();$('watchWait').onclick();receiveRide();assert(!msg.on);assert.equal(msg.target,trip.bus.i)
 $('boardNow').onclick();receiveRide();assert(msg.on);assert.equal(msg.target,trip.bus.j);assert(alertState.urgent)
 finishRide();assert($('ride').hidden)
 console.log('PASS: independent pins, two bus options, edit, route, boarding and alighting bridge, cancellation')
})()`)

