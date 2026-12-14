'use strict'
// Local vector extract, Protomaps / OpenStreetMap contributors (ODbL).
// Source coordinates use 4096 units per Web Mercator tile at zoom 15.
async function addCampusMap(map) {
  const data=await get('campus.json')
  const palette=['#f3f5f8','#cdeacb','#a6d8f5','#a6d8f5','#dce1e9','#ffffff','#ffffff','#ffe4af']
  const CanvasLayer=L.GridLayer.extend({
    createTile(p){
      const el=document.createElement('canvas')
      el.width=el.height=512
      const ctx=el.getContext('2d')
      const z=Math.pow(2,p.z-15),sz=512*z,k=sz/4096
      ctx.fillStyle=palette[0];ctx.fillRect(0,0,512,512)
      for(let x=Math.floor(p.x/z);x<(p.x+1)/z;x++){
        for(let y=Math.floor(p.y/z);y<(p.y+1)/z;y++){
          const shapes=data[x+','+y]
          if(!shapes)continue
          ctx.save()
          ctx.translate(x*sz-p.x*512,y*sz-p.y*512)
          ctx.beginPath();ctx.rect(0,0,sz,sz);ctx.clip()
          for(const [type,...parts] of shapes){
            ctx.beginPath()
            for(const path of parts){
              ctx.moveTo(path[0]*k,path[1]*k)
              for(let i=2;i<path.length;i+=2)ctx.lineTo(path[i]*k,path[i+1]*k)
            }
            if(type===3||type>=5){
              ctx.lineWidth=Math.max(1,(type===7?7:type===6?4:1.6)*z)
              ctx.strokeStyle=palette[type];ctx.stroke()
            }else{
              ctx.fillStyle=palette[type];ctx.fill('evenodd')
              if(type===4&&z>=2){ctx.lineWidth=1;ctx.strokeStyle='#cdd4de';ctx.stroke()}
            }
          }
          ctx.restore()
        }
      }
      return el
    }
  })
  new CanvasLayer({attribution:'<a href="https://protomaps.com/">Protomaps</a> © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',maxZoom:19,keepBuffer:1}).addTo(map)
}
