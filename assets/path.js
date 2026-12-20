const distance=(a,b)=>Math.hypot((a[0]-b[0])*111195,(a[1]-b[1])*102690)
const xy=p=>[p.lat,p.lon]
function makeNetwork(data){
 const points=[],edges=[],index=new Map(),segments=[]
 function id(n,p){if(!index.has(n)){index.set(n,points.length);points.push(xy(p));edges.push([])}return index.get(n)}
 for(const w of data.elements){
 let t=w.tags
 if(['construction','primary','secondary','secondary_link','corridor'].includes(t.highway)||['no','private'].includes(t.foot||t.access)||t.indoor=='yes'||(t.highway=='cycleway'&&!t.foot))continue
 let last
 w.geometry.forEach((p,i)=>{
 if(!p||p.lat<22.592||p.lat>22.614||p.lon<113.985||p.lon>114.005){last=undefined;return}
 let v=id(w.nodes[i],p)
 if(last!=null){
 let d=distance(points[v],points[last]),name=t.name||(t.highway=='steps'?'台阶':'校园道路')
 edges[last].push([v,d,name]);edges[v].push([last,d,name]);segments.push([last,v,name])}
 last=v})
 }
 let seen=new Set(),big=[]
 for(let i=0;i<points.length;i++)if(!seen.has(i)){let group=[i];seen.add(i);for(let v of group)for(let [u] of edges[v])if(!seen.has(u)){seen.add(u);group.push(u)}if(group.length>big.length)big=group}
 let valid=new Set(big),ways=segments.filter(s=>valid.has(s[0]))
 function snap(q){
 let best={gap:Infinity}
 for(let [a,b,name] of ways){
 let p=points[a],r=points[b],x=(r[0]-p[0])*111195,y=(r[1]-p[1])*102690
 let k=Math.max(0,Math.min(1,((q[0]-p[0])*111195*x+(q[1]-p[1])*102690*y)/(x*x+y*y||1)))
 let foot=[p[0]+k*(r[0]-p[0]),p[1]+k*(r[1]-p[1])],gap=distance(q,foot)
 if(gap<best.gap)best={a,b,foot,gap,name,q}
 }return best}
 function tree(q){
 let start=snap(q),dist=points.map(()=>Infinity),prev=[],names=[],open=[]
 for(let v of [start.a,start.b]){dist[v]=distance(start.foot,points[v]);open.push(v)}
 while(open.length){
 let j=0;for(let i=1;i<open.length;i++)if(dist[open[i]]<dist[open[j]])j=i
 let v=open.splice(j,1)[0]
 for(let [u,d,name] of edges[v])if(dist[u]>dist[v]+d){dist[u]=dist[v]+d;prev[u]=v;names[u]=name;open.push(u)}
 }
 return dest=>{
 let end=snap(dest),cost=v=>dist[v]+distance(points[v],end.foot),v=cost(end.a)<cost(end.b)?end.a:end.b
 let path=[],roads=[]
 if(start.a!=end.a||start.b!=end.b){
 for(;v!=null;v=prev[v]){path.unshift(points[v]);if(names[v])roads.unshift(names[v])}}
 let line=[start.foot,...path,end.foot],meters=start.gap+end.gap
 for(let i=1;i<line.length;i++)meters+=distance(line[i-1],line[i])
 if(distance(q,dest)<8)meters=0
 return {meters:Math.round(meters),min:Math.ceil(meters/75),line,ends:[[q,start.foot],[end.foot,dest]],gap:Math.max(start.gap,end.gap),roads:[start.name,...roads,end.name].filter((r,i,a)=>r!=a[i-1]&&r!='校园道路')}
 }}
 return {tree,snap,count:big.length}
}
function journey(network,A,B,rows,routes,now,live){
 const from=network.tree(A),to=network.tree(B),walk=from(B),first={},last={},options=[]
 if(live){
  rows=rows.slice()
  for(const r of routes)for(const d of r.directions){
   if(!rows.some(x=>x.route_direction_id===d.id)&&d.stops.length>1)
    rows.push({route_id:r.id,route_direction_id:d.id,actual_start_stop_id:d.stops[0].id,actual_end_stop_id:d.stops[d.stops.length-1].id,departure_times:[]})
  }
 }
 for(let row of rows){
 let route=routes.find(r=>r.id==row.route_id),d=route?.directions.find(x=>x.id==row.route_direction_id)
 if(!d)continue
 let start=d.stops.findIndex(s=>s.id==row.actual_start_stop_id),end=d.stops.map(s=>s.id).lastIndexOf(row.actual_end_stop_id)
 if(start<0||end<=start)continue
 let times=row.departure_times.filter(time=>!["MISSED","CANCELLED","CANCELED"].includes(row.departures?.find(d=>d.time===time)?.status)).map(t=>+t.slice(0,2)*60 + +t.slice(3,5)).sort((a,b)=>a-b)
 for(let i=start;i<end;i++){
 let a=d.stops[i],f=first[a.id]??=from([a.latitude,a.longitude])
 if(f.gap>130||f.min>18)continue
 let offset=a.cumulative_minutes-d.stops[start].cumulative_minutes
 const actual=live?.(d,i,f.min,row)
 let bus=times.find(t=>{
  const status=row.departures?.find(e=>+e.time.slice(0,2)*60 + +e.time.slice(3,5)===t)?.status
  if(live&&(status==='COMPLETED'||((actual?.tracked||actual?.arrival)&&(t<now||status==='EXECUTING'))))return false
  return t+offset>=now+f.min+1
 })
 const arrival=actual?.arrival
 const useLive=arrival&&(bus==null||actual.board<=bus+offset)
 if(!useLive&&bus==null)continue
 let board=useLive?actual.board:bus+offset,wait=Math.max(0,board-now-f.min)
 if(useLive)bus=board-offset
 for(let j=i+1;j<=end;j++){
 let b=d.stops[j],l=last[b.id]??=to([b.latitude,b.longitude])
 if(l.gap>130||l.min>18)continue
 let ride=Math.max(1,Math.round(b.cumulative_minutes-a.cumulative_minutes))
 let total=board-now+ride+l.min
 if(f.meters+l.meters>=walk.meters)continue
 options.push({arrival:useLive?arrival:null,vehicleType:row.vehicle_type,end,depart:bus,status:useLive?'EXECUTING':row.departures?.find(e=>parseInt(e.time)*60+Number(e.time.slice(3,5))===bus)?.status,route,d,a,b,i,j,f,l,board,wait,ride,total,score:total})}
 }}
 options.sort((x,y)=>x.score-y.score||Number(!!y.arrival)-Number(!!x.arrival)||x.f.min+x.l.min-y.f.min-y.l.min)
 const buses=[]
 for(let b of options){
  if(buses.some(prev=>prev.d.id===b.d.id))continue
  buses.push(b)
  if(buses.length===2)break
 }
 // Keep the quickest and least walking stop pairs independently.
 const meters=x=>x.f.meters+x.l.meters
 for(const fast of buses.slice()){
  const lazy=options.filter(x=>x.d.id===fast.d.id).sort((a,b)=>meters(a)-meters(b)||a.total-b.total)[0]
  lazy.lazy=true
  if(lazy!==fast)buses.push(lazy)
 }
 return {walk,bus:buses[0],buses}
}
if(typeof module!='undefined')module.exports={journey,makeNetwork}
