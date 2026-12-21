const assert=require('node:assert/strict')
const fs=require('node:fs')
const R=JSON.parse(fs.readFileSync('assets/routes'))
let zoom=14,visible=true,filter='',source,updates=0
const layers=new Map()
const gl={
 getSource:()=>source,
 addSource(id,obj){source={...obj,setData(data){this.data=data;updates++}}},
 getStyle:()=>({layers:[]}),
 addLayer(layer){layers.set(layer.id,layer)},
 getLayer:id=>layers.get(id),
 setLayoutProperty(id,key,value){layers.get(id).layout[key]=value}
}
const m={getZoom:()=>zoom,hasLayer:()=>visible,
 project:([y,x],z)=>({x:x*2**z,y:y*2**z}),
 unproject:([x,y],z)=>({lat:y/2**z,lng:x/2**z})}
const L={layerGroup:()=>({clearLayers(){},on(){}})}
const src=fs.readFileSync('assets/lanes.js','utf8')
const run=Function('m','L','referenceMap','R',src+`
 const fc=features=>({type:'FeatureCollection',features}),referenceReady=true,streetFailed=false,night=false
 let filter=''
 const route=id=>R.find(r=>r.id===id),lines=()=>R.filter(r=>!filter||r.id===filter)
 return id=>{filter=id;renderLanes();syncLaneVisibility()}
`)(m,L,gl,R)
for(zoom=14;zoom<=20;zoom+=.25)run('')
assert.equal(layers.size,2)
assert.equal(updates,0)
assert.equal(new Set(source.data.features.map(f=>f.properties.color)).size,2)
visible=false;run('')
assert.equal(layers.get('route-ink').layout.visibility,'none')
visible=true;run('line1')
assert.equal(updates,1)
assert.equal(layers.get('route-ink').layout.visibility,'visible')
assert.equal(new Set(source.data.features.map(f=>f.properties.color)).size,1)
console.log('Stable GL source, route filtering and visibility passed')
