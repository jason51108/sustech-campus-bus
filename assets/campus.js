const sheet=$('sheet'),panel=$('panel')
const heights=()=>[Math.min(146,innerHeight*.29),innerHeight*.40,innerHeight*.86]
function setHeight(px){sheet.style.height=px+'px';$('credit').style.bottom=(px+4)+'px'}
function size(n){level=n;setHeight(heights()[n])}
let drag,blockClick=0
sheet.addEventListener('pointerdown',e=>{
 if(!e.isPrimary||panel.contains(e.target))return
 drag={id:e.pointerId,y:e.clientY,h:sheet.offsetHeight,at:performance.now()}
})
sheet.addEventListener('pointermove',e=>{
 if(!drag||drag.id!=e.pointerId)return
 let d=drag.y-e.clientY
 if(!drag.moved&&Math.abs(d)<4)return
 drag.moved=true;sheet.setPointerCapture(e.pointerId);sheet.style.transition='none'
 setHeight(Math.max(heights()[0],Math.min(heights()[2],drag.h+d)))
})
function finishDrag(e){
 if(!drag||drag.id!=e.pointerId)return
 let d=drag;drag=null;sheet.style.transition=''
 if(!d.moved){if(e.type=='pointerup'&&e.target.id=='grip')size((level+1)%3);return}
 blockClick=performance.now()+350
 let diff=sheet.offsetHeight-d.h, aim=sheet.offsetHeight+Math.max(-110,Math.min(110,diff*135/(performance.now()-d.at+1)))
 let n=heights().reduce((best,h,i)=>Math.abs(h-aim)<Math.abs(heights()[best]-aim)?i:best,0)
 if(n==level&&Math.abs(diff)>42)n=Math.min(2,Math.max(0,n+Math.sign(diff)))
 size(n)
}
sheet.onpointerup=sheet.onpointercancel=finishDrag
sheet.addEventListener('click',e=>{if(performance.now()<blockClick){e.preventDefault();e.stopPropagation()}},true)
window.addEventListener('resize',()=>size(level));size(1)
let swipe=null
panel.addEventListener('touchstart',e=>{swipe=e.touches.length==1?{y:e.touches[0].clientY,scroll:panel.scrollTop,h:sheet.offsetHeight}:null},{passive:true})
panel.addEventListener('touchmove',e=>{
 if(!swipe||e.touches.length!=1)return
 let dy=swipe.y-e.touches[0].clientY
 if(!swipe.active&&(Math.abs(dy)<7||!((dy>0&&level<2)||(dy<0&&level>0&&swipe.scroll<=0))))return
 if(e.cancelable)e.preventDefault()
 swipe.active=true;sheet.style.transition='none';setHeight(Math.max(heights()[0],Math.min(heights()[2],swipe.h+dy)))
},{passive:false})
panel.ontouchend=panel.ontouchcancel=()=>{
 if(swipe?.active){
 let offset=sheet.offsetHeight,delta=offset-swipe.h
 sheet.style.transition='';blockClick=performance.now()+250
 let n=heights().reduce((b,h,i)=>Math.abs(h-offset)<Math.abs(heights()[b]-offset)?i:b,level)
 if(n==level&&Math.abs(delta)>34)n=Math.max(0,Math.min(2,level+Math.sign(delta)))
 size(n)
 }
 swipe=null
}
const base=L.layerGroup().addTo(m)
m.createPane('campus');m.getPane('campus').style.cssText='z-index:250;pointer-events:none'
const pen=L.canvas({pane:'campus',padding:.35})
let network,baseDate='',busyMap=false
let campusData
function renderCampus(roads,areas){
 campusData=[roads,areas]
 const graph=makeNetwork(roads)
 if(graph.count<1500)throw Error('incomplete')
 network=graph;base.clearLayers();baseDate=roads.osm3s.timestamp_osm_base.slice(0,10)
 const dark=document.documentElement.dataset.night==='true'
 const poly=(w,c,width=0)=>{
 let points=w.geometry.filter(Boolean).map(xy)
 let cfg={interactive:false,renderer:pen,color:c,weight:width,opacity:1,fillOpacity:1,stroke:!!width}
 if(points.length>1)(width?L.polyline(points,cfg):L.polygon(points,cfg)).addTo(base)}
 for(let w of areas.elements){
 let t=w.tags
 if(t.waterway&&!t.natural)poly(w,dark?'#214c59':'#bedee9',4)
 else poly(w,t.building?(dark?'#303b49':'#dce5e1'):t.leisure?(dark?'#223c30':'#d2ead9'):(dark?'#274857':'#c5e3ef'))}
 for(let w of roads.elements){
 let h=w.tags.highway;if(h=='construction'||h=='corridor')continue
 let minor=['path','footway','pedestrian','steps','cycleway'].includes(h)
 poly(w,dark?'#505f70':'#fff',minor?1.4:h=='service'?3:5)}
}
async function mapUpdate(){
 if(busyMap)return
 busyMap=true;toast('正在更新校园路网…')
 try{let a=await get('mapUpdate'),roads=a.elements.filter(w=>w.tags.highway),areas=a.elements.filter(w=>!w.tags.highway)
 if(areas.length<100)throw Error()
 renderCampus({...a,elements:roads},{elements:areas});toast('本次地图已更新 · '+baseDate)}
 catch{toast('更新失败，继续使用本地校园地图')}finally{busyMap=false}}
let timer
function toast(t){$('tip').textContent=t;$('tip').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('tip').hidden=true,4200)}
