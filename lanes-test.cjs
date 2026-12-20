const fs=require('fs'),assert=require('assert'),r=JSON.parse(fs.readFileSync('assets/routes'))
let roads=Object.fromEntries(r.map(x=>[x.id,JSON.parse(x.directions[0].geometry_json)]))
let src=fs.readFileSync('assets/lanes.js','utf8')
const separate=Function(src.slice(src.indexOf('function laneCoordinates'),src.indexOf('function renderLanes'))+';return separate')()
for(let z=14;z<=20;z+=.25){
 const project=([x,y])=>[(x+180)/360*256*2**z,(1-Math.asinh(Math.tan(y*Math.PI/180))/Math.PI)*128*2**z]
 let red=roads.line1.map(project),blue=roads.k1.map(project)
 assert(Math.hypot(...red[25].map((x,i)=>x-blue[32][i]))<2)
 let [a,b]=separate(red,blue,z)
 for(let group of [0,1])for(let j in a[group]){
 let A=a[group][j],B=b[group][j],d=Math.hypot(A[0]-B[0],A[1]-B[1])
 assert(d>4.7&&d<13,'z='+z+' group='+group+' index='+j+' gap='+d)
 }
 assert.deepEqual(a[2][0],a[0].at(-1));assert.deepEqual(b[2][0],b[0].at(-1))
 assert.deepEqual(a[2].at(-1),a[0][22]);assert.deepEqual(b[2].at(-1),b[0][25])
}
console.log('Parallel spacing and junctions passed at 25 zoom levels')
