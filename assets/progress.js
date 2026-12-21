// Distances are measured along the directed shape, including repeated stretches.
const profiles=new WeakMap()
function directionShape(d){
 if(profiles.has(d))return profiles.get(d)
 let points=JSON.parse(d.geometry_json||'[]').map(([x,y])=>[y,x])
 if(points.length<2)points=d.stops.map(ll)
 const marks=[0]
 for(let i=1;i<points.length;i++)marks.push(marks[i-1]+distance(points[i-1],points[i]))
 let length=marks.at(-1)
 function pointAt(meters){
  let i=1;while(i<marks.length-1&&marks[i]<meters)i++
  let k=Math.min(1,Math.max(0,(meters-marks[i-1])/(marks[i]-marks[i-1]||1)))
  return points[i].map((x,j)=>points[i-1][j]+(x-points[i-1][j])*k)
 }
 function candidates(p,lo=0,hi=length){
  const res=[]
  for(let i=1;i<points.length;i++){
   if(marks[i]<lo||marks[i-1]>hi)continue
   let a=points[i-1],b=points[i],len=marks[i]-marks[i-1]
   if(len<.001)continue
   let delta=((p[0]-a[0])*(b[0]-a[0])*111195**2+(p[1]-a[1])*(b[1]-a[1])*102690**2)/len
   let s=Math.max(lo,marks[i-1],Math.min(hi,marks[i],marks[i-1]+delta))
   let q=a.map((x,j)=>x+(b[j]-x)*(s-marks[i-1])/len)
   res.push({s,gap:distance(p,q)})
  }
  return res
 }
 // Optimize all stops together. Greedy nearest-point matching fails on a loop.
 let prev=[{s:0,cost:0}]
 for(let j=1;j<d.stops.length-1;j++){
  let current=[],last=0,best
  for(let v of candidates(ll(d.stops[j]))){
   while(last<prev.length&&prev[last].s+2<v.s){
    if(!best||prev[last].cost<best.cost)best=prev[last]
    last++
   }
   if(best&&v.s<length-2)current.push({s:v.s,cost:best.cost+v.gap**2,parent:best})
  }
  if(!current.length)throw Error('站点和线路无法匹配')
  prev=current
 }
 const stops=[length]
 for(let best=prev.reduce((a,b)=>a.cost<=b.cost?a:b);best;best=best.parent)stops.unshift(best.s)
 function section(a,b){
  return [pointAt(a),...points.filter((_,i)=>marks[i]>a&&marks[i]<b),pointAt(b)]
 }
 const shape={points,length,stops,pointAt,section,candidates}
 profiles.set(d,shape);return shape
}
function locateVehicle(d,v){
 if(!d||!Number.isFinite(v.latitude)||!Number.isFinite(v.longitude)||v.route_deviation)return null
 const p=v.current_position||{},q=ll(v),last=d.stops.length-1
 const byId=d.stops.findIndex(s=>s.id===p.next_stop_id)
 const byNum=Number.isInteger(p.next_stop_num)?d.stops.findIndex(s=>s.sequence===p.next_stop_num):-1
 if(p.next_stop_id!=null&&byId<0||p.next_stop_num!=null&&byNum<0||byId>=0&&byNum>=0&&byId!==byNum)return null
 let next=byId>=0?byId:byNum
 const at=p.type==='at_stop'
 let estimated=next<0
 if(next<0&&Number.isInteger(v.route_sequence)&&v.route_sequence>=0&&v.route_sequence<=last)next=v.route_sequence
 // GPS alone cannot establish stop order on shared stretches.
 if(next<0||p.route_deviation_meters>65)return null
 const shape=directionShape(d)
 // A terminal can retain the previous trip's last stop on the outbound leg.
 // Only disambiguate if both headings and the opposite shape support it.
 if(!at&&last>1&&(next===last||next===1)&&v.speed>=8&&v.heading>0&&v.heading<360&&distance(shape.points[0],shape.points.at(-1))<35){
  const fit=i=>{
   let best=shape.candidates(q,shape.stops[i-1],shape.stops[i]).sort((a,b)=>a.gap-b.gap)[0]
   if(!best)return {gap:Infinity}
   let a=shape.pointAt(best.s-7),b=shape.pointAt(best.s+7)
   const heading=Math.atan2((b[1]-a[1])*102690,(b[0]-a[0])*111195)
   return {gap:best.gap,score:Math.cos(heading-v.heading*Math.PI/180)}
  }
  const alt=next===last?1:last,original=fit(next),other=fit(alt)
  if(other.gap<20&&other.gap<original.gap+9&&original.score<-.65&&other.score>.8){next=alt;estimated=true}
 }
 let lo=next>0?shape.stops[next-1]:0,hi=next>=0?shape.stops[next]:shape.length
 const near=shape.candidates(q,lo,hi).sort((a,b)=>a.gap-b.gap)
 let selected=near[0]
 if(!selected||selected.gap>65)return null
 if(at&&distance(shape.pointAt(shape.stops[next]),q)>65)return null
 let along=at?shape.stops[next]:selected.s
 return {shape,next,at,along,estimated,passed:shape.section(0,along),ahead:shape.section(along,shape.length),first:at?next+1:next}
}
if(typeof module!='undefined')module.exports={directionShape,locateVehicle}
