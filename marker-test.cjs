const fs=require('fs'),assert=require('assert/strict')
const read=n=>fs.readFileSync('assets/'+n+'.js','utf8')
const innerHeight=820;let markers=[],frames=[],pending=[],tab=3,tripMode='bus',watchBus=null,positionNow=null,english=false
const now=Date.now(),box={},$=key=>key==='liveArrival'?box:null
const m={fitBounds(points){frames.push(points)},hasLayer:()=>true}
const L={layerGroup:()=>({addTo(){return this},clearLayers(){markers=[]},hasLayer:x=>markers.includes(x)}),
 divIcon:x=>x,polyline:()=>({addTo(){}}),marker:pt=>({pt,addTo(){markers.push(this);return this},bindTooltip(t){this.label=t;return this},setLatLng(p){this.pt=p}})}
const V=[1,2].map(i=>({id:'bus'+i,route_direction_id:i,latitude:22+i/100,longitude:114,source_time:now/1000}))
const options=V.map((v,k)=>({d:{id:k+1},route:{id:'line'+(k+1),name_zh:String(k+1)},i:1,a:{id:k},f:{min:0},l:{min:0},ride:5,arrival:{vehicle:v.id,due:now+90000,fetched:now}}))
const trip={manual:true,buses:options,bus:options[0]},fromPoint={pt:[22,114]},toPoint={pt:[23,114]}
const api=()=>new Promise(r=>pending.push(r)),trace=()=>[],esc=String,countdown=()=> '01:30',submitPrediction=()=>{},syncCountdown=()=>{},predictArrival=b=>b.arrival
const document={hidden:false},requestAnimationFrame=()=>{},distance=()=>100,locateVehicle=()=>({next:1,along:12,shape:{stops:[0,20],section:()=>[]}})
const tracker={active:new Map(),sample:v=>({pt:[v.latitude,v.longitude]})}
eval(read('motion').slice(read('motion').indexOf('const bindings'))+'\n'+read('guide')+`
;(async()=>{
 const first=liveBus(true)
 assert.equal(markers[0].pt[0],22.01)
 resetGuidance();trip.bus=options[1]
 const second=liveBus(true)
 assert.equal(markers.length,1)
 assert.equal(markers[0].pt[0],22.02)
 assert.equal(frames.at(-1)[0][0],22.02)
 pending.reverse().forEach(resolve=>resolve({arrivals:[]}))
 await Promise.all([first,second])
 assert.equal(markers[0].pt[0],22.02)
 V[1].latitude+=.001
 animateVehicles(100)
 assert.equal(markers[0].pt[0],V[1].latitude)
 trip.bus.arrival=null
 drawNavigationCar(trip.bus,box,false)
 assert.equal(markers[0].label,'同向来车')
 V[1].source_time-=100
 drawNavigationCar(trip.bus,box,false)
 assert.equal(markers.length,0)
 console.log('PASS immediate marker, line switch, late requests, movement, unmatched and expired GPS')
})()`)

