let referenceMap,referenceReady=false,streetFailed=false
const systemTheme=matchMedia('(prefers-color-scheme:dark)')
let themeMode=localStorage.getItem('campusTheme')||'auto',night,styleSeq=0
function cycleTheme(){
 themeMode=({auto:'day',day:'night',night:'auto'})[themeMode]||'auto'
 localStorage.setItem('campusTheme',themeMode)
 applyTheme()
 toast((english?{auto:'System',day:'Light',night:'Dark'}:{auto:'跟随系统',day:'日间模式',night:'夜间模式'})[themeMode])
}
function applyTheme(){
 const dark=themeMode==='auto'?(typeof Local!=='undefined'&&Local.systemNight?Local.systemNight():systemTheme.matches):themeMode==='night'
 $('themeSwitch').textContent=({auto:'◐',day:'☀',night:'☾'})[themeMode]
 document.documentElement.dataset.night=String(dark)
 if(night===dark)return
 night=dark
 if(campusData&&(!referenceReady||streetFailed))renderCampus(...campusData)
 const seq=++styleSeq
 if(referenceMap&&!streetFailed)get('gl/'+(night?'dark':'light')+'-style.json').then(style=>{
  if(seq!==styleSeq)return
  referenceReady=false
  referenceMap.setStyle(style,{diff:false})
 }).catch(revertMap)
}
systemTheme.addEventListener('change',applyTheme)
applyTheme()
const fc=features=>({type:'FeatureCollection',features})
function feature(x,y,name,rank=0){return {type:'Feature',geometry:{type:'Point',coordinates:[y,x]},properties:{name,rank}}}
function groupedStops(){
 const groups=[]
 for(const s of activeStops){
 let rank=groups.find(g=>g.name===s.group_name_zh&&distance(g.pt,ll(s))<0.1)
 if(rank){rank.names.push(s.name_zh);rank.pt=rank.pt.map((x,i)=>(x+ll(s)[i])/2)}
 else groups.push({pt:ll(s),name:s.group_name_zh,names:[s.name_zh]})}
 return fc(groups.map(g=>feature(...g.pt,g.names.map(n=>g.name+n).join(' / '))))
}
function syncStops(){
 if(!referenceReady)return
 referenceMap.getSource('platforms')?.setData(tab==3?fc([]):groupedStops())
}
function revertMap(){
 if(streetFailed)return
 if(campusData)renderCampus(...campusData);streetFailed=true;referenceReady=false
 $('streets').hidden=true;$('map').classList.remove('over-street');base.addTo(m);renderLanes();labelMap();if(focusId)focusedMap()
}
async function streets(){
 try{
 const requestedNight=night;let [style,points]=await Promise.all([get('gl/'+(night?'dark':'light')+'-style.json'),get('points.json')])
 if(requestedNight!==night)style=await get('gl/'+(night?'dark':'light')+'-style.json')
 const c=m.getCenter()
 maplibregl.setWorkerCount?.(1)
 const gl=referenceMap=new maplibregl.Map({container:'streets',interactive:false,attributionControl:false,style,center:[c.lng,c.lat],zoom:m.getZoom()-1,minZoom:12,maxZoom:20,renderWorldCopies:false,fadeDuration:0,localIdeographFontFamily:'sans-serif',transformRequest:(url,type)=>{
 
 return {url}
 }})
 gl.getCanvas().addEventListener('webglcontextlost',revertMap)
 gl.on('error',e=>console.warn('Basemap',e.error?.message))
 function sync(){
 if(streetFailed)return
 let p=m.getCenter()
 gl.jumpTo({center:[p.lng,p.lat],zoom:m.getZoom()-1})
 }
 // The GL canvas sits outside Leaflet's map pane. Mirror its animated
 // transform until the final camera position is committed on zoomend.
 const host=$('streets')
 let animating=false
 m.on('zoomanim',({center,zoom})=>{
  if(streetFailed)return
  const scale=m.getZoomScale(zoom)
  const offset=m.getSize().divideBy(2).subtract(m.latLngToContainerPoint(center).multiplyBy(scale))
  animating=true
  host.style.transformOrigin='0 0'
  host.style.transition='transform .25s cubic-bezier(0,0,.25,1)'
  host.style.transform='translate('+offset.x+'px,'+offset.y+'px) scale('+scale+')'
 })
 m.on('zoomend',()=>{
  if(!animating)return
  animating=false
  host.style.transition='none'
  host.style.transform=''
  sync()
 })
 m.on('move',()=>{if(!animating)sync()});m.on('resize',()=>{gl.resize();sync()})
 gl.on('style.load',()=>{
 if(streetFailed)return
 for(const [key,sz,minzoom] of [['extra',11,15.5],['bldg',11,12],['gate',10,12],['platforms',12,16.5]]){
 let station=key=='platforms',gate=key=='gate',data=station?fc([]):fc(points.filter(p=>p[3]==key).map(([x,y,name,,z])=>feature(x,y,name,z||0)))
 gl.addSource(key,{type:'geojson',data})
 if(!station)gl.addLayer({id:key+'-dot',type:'circle',source:key,minzoom,paint:{'circle-radius':gate?3.5:2,'circle-color':gate?'#238f66':'#09bfc0','circle-stroke-width':.9,'circle-stroke-color':'#fff'}})
 gl.addLayer({id:key+'-text',type:'symbol',source:key,minzoom,layout:{'text-field':['get','name'],'text-font':['Noto Sans Regular'],'text-size':sz,'text-anchor':'top','text-offset':[0,station?1:gate?.6:.3],'text-max-width':station?7:10,'text-padding':3,'symbol-sort-key':['get','rank']},paint:{'text-color':night?'#ebebf5':'#333','text-halo-width':station?2:1,'text-halo-color':night?'#202127':'#fff'}})
 }
 referenceReady=true;sync();renderLanes();labelMap()
 gl.once('idle',()=>{if(!streetFailed){$('map').classList.add('over-street');base.remove();$('streets').style.visibility='visible';if(focusId)focusedMap()}})
 })
 setTimeout(()=>{if(!$('map').classList.contains('over-street'))revertMap()},12000)
 }catch(e){console.warn('map init',e);revertMap()}
}
