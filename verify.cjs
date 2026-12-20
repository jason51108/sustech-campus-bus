const favoriteButton=()=>"",currentETA=()=>null,syncCountdown=()=>{};
const resetGuidance=()=>{},beginWalk=()=>{},liveBus=()=>{};
const fs=require('fs'),assert=require('assert'),{journey,makeNetwork}=require('./assets/path')
const read=n=>JSON.parse(fs.readFileSync(n)),R=read('assets/routes'),S=read('assets/stops'),graph=makeNetwork(read('assets/roads.json')),rows=read('schedules'),ll=o=>[o.latitude,o.longitude]
const a=[22.6105,113.997448],b=[22.596967,113.992534]
for(let s of S)assert(graph.snap(ll(s)).gap<12)
let trip=journey(graph,a,b,rows,R,790)
assert(trip.bus&&trip.bus.total===trip.bus.f.min+trip.bus.wait+trip.bus.ride+trip.bus.l.min)
assert(!journey(graph,a,b,[],R,790).bus)
assert(!journey(graph,a,b,rows,R,1439).bus)
const stub={addTo(){return this},clearLayers(){},scrollTop:0,extend(){},on(){}}, L={layerGroup:()=>stub,marker:()=>stub,divIcon:()=>stub,polyline:()=>stub,latLngBounds:()=>stub},m={on(){},fitBounds(){}},size=()=>{},$=()=>stub,esc=String,stop=id=>S.find(s=>s.id==id),nameOf=id=>stop(id).group_name_zh,innerHeight=760,panel=stub
const pinLayer=stub,activeBusControls=()=>{};let html='',show=h=>html=h
const distance=Function(require("fs").readFileSync("assets/path.js","utf8")+";return distance")();eval(fs.readFileSync('assets/progress.js','utf8')+'\n'+fs.readFileSync('assets/travel.js','utf8')+'\nfromPoint={name:"欣园",pt:a};toPoint={name:"行政楼",pt:b};trip={...sample,now:790}; displayTrip("walk");assert(html.includes("1997"));displayTrip("bus");assert(html.includes("候车")&&html.includes("站台下车"));console.log(html.replace(/<[^>]*>/g," "))'.replace('...sample','...journey(graph,a,b,rows,R,790)'))


