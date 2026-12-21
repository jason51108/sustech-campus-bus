const fs=require('node:fs'),assert=require('node:assert/strict')
const source=fs.readFileSync('assets/focus.js','utf8').split('let focusCanvas=null')[1]
let zoom=1,listener,marker,point,removed=false
const ctx=new Proxy({
 measureText:()=>({width:10}),
 fillText:(text,x,y)=>{if(text==='K1')marker=[x,y]},
 arc:(x,y)=>{point=[x,y]}
},{get:(obj,key)=>obj[key]||(()=>{})})
const canvas={clientWidth:400,clientHeight:800,getContext:()=>ctx,remove(){removed=true}}
const map={project:([x,y])=>({x:x*zoom+5,y:y*zoom-10}),
 on:(event,fn)=>{assert.equal(event,'render');listener=fn},
 off:(event,fn)=>{assert.equal(fn,listener);listener=null}}
canvas.style={}
const [start,stop]=Function('referenceMap','document','window','$','tracker','ll','night',
 'let focusCanvas=null'+source+';return [startFocusCanvas,stopFocusCanvas]')(
 map,{createElement:()=>canvas},{devicePixelRatio:2},()=>({appendChild(){}}),
 {sample:()=>({pt:[10,20],s:0})},x=>x,false)
const points=[[10,20],[12,22]]
start({v:{},r:{id:'k1',name_zh:'K1'},p:{first:1,along:0,shape:{points,length:30,section:()=>points}},d:{stops:[points[0]]}})
for(const z of [1,1.03,1.4,1.91,2,1.6,1,.7,.5]){
 zoom=z;listener()
 assert.deepEqual(marker,[20*z+5,10*z-10])
 assert.deepEqual(point,marker)
}
stop()
assert(removed&&listener===null)
console.log('Focus route and vehicle follow fractional zoom in both directions')
