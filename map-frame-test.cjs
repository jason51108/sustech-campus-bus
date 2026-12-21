const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')

function events(){
 const listeners={}
 return {
  on(names,fn){for(const name of names.split(' '))(listeners[name]??=[]).push(fn)},
  addEventListener(name,fn){this.on(name,fn)},
  fire(name){for(const fn of listeners[name]||[])fn()}
 }
}
class Point{
 constructor(x,y){this.x=x;this.y=y}
}
let zoom=15,center={lng:114,lat:22.6},timer,repaints=0,reverted=false
const m={...events(),getZoom:()=>zoom,getCenter:()=>center,getContainer(){},createPane(){},
 invalidateSize(){},hasLayer:()=>true,latLngToContainerPoint:()=>new Point(10,20)}
const gl={...events(),center,zoom:14,getCenter(){return this.center},getZoom(){return this.zoom},
 jumpTo({center:[lng,lat],zoom}){this.center={lng,lat};this.zoom=zoom},
 project:()=>new Point(gl.zoom,gl.center.lng),resize(){},triggerRepaint(){repaints++}}
const L={point:(x,y)=>new Point(x,y),Marker:{extend:props=>props},
 DomUtil:{setPosition(el,p){el.pos=p}}}
const cars={...events(),getLayers:()=>[bus],eachLayer:fn=>fn(bus)}
const document={...events(),hidden:false}
const context=vm.createContext({
 m,L,document,cars,window:events(),referenceMap:gl,streetFailed:false,tracker:{sample:v=>({pt:v.pt})},
 setTimeout(fn){timer=fn;return fn},clearTimeout(id){if(timer===id)timer=null},
 revertMap(){reverted=true;vm.runInContext('streetVisible=false;streetFramePending=false',context)}
})
const code=fs.readFileSync('assets/map-frame.js','utf8')
const {ViewportMarker,updateCarPositions,vehicles}=vm.runInContext(code+`
 streetVisible=true
 connectStreetCamera(referenceMap)
 ;({ViewportMarker,updateCarPositions,vehicles})`,context)
function pin(options){
 const el={style:{}}
 return {...ViewportMarker,options,getElement:()=>el,getLatLng:()=>center,setLatLng(){this.update()}}
}
const stop=pin({}),bus=pin({bus:{id:'test',route_id:'line1'}})
m.on('mapframe',()=>stop.update())
gl.fire('render')
function aligned(x,y){
 for(const pin of [stop,bus])assert.deepEqual(pin.getElement().pos,new Point(x,y))
}
aligned(14,114)
// A pinch can reverse repeatedly without delivering a zoomend. A live update
// between the input and the GL render must not move the vehicle in advance.
for(zoom of [16,16.9,15.1,17,15.75]){
 m.fire('move')
 vehicles([{id:'test',route_id:'line1'}])
 updateCarPositions()
 aligned(14,114)
 assert.equal(gl.zoom,zoom-1)
}
gl.fire('render')
aligned(14.75,114)
assert.equal(timer,null)
center={lng:113.99,lat:22.61}
m.fire('move')
document.hidden=true
document.fire('visibilitychange')
assert.equal(timer,null)
zoom=16.25
document.hidden=false
document.fire('visibilitychange')
assert.ok(repaints)
gl.fire('render')
aligned(15.25,113.99)
m.fire('resize')
assert.ok(timer)
timer()
assert.ok(reverted)
m.fire('move')
aligned(10,20)

console.log('PASS rendered camera, pinch reversal, refresh, resume and fallback')
