import {core,view} from './core.js'
import {towerNames,towerIcon} from './towers.js'
import {buildings,deckPoint,deckHeight} from './map-models.js'
import {bindCamera,clamp,zoomStep,maxZoom} from './view-controls.js'

// Keep the immutable geometry on the Rust side. JS only reads projected
// points belonging to visible faces, retaining each Path2D for hit testing.
const world=view('WORLD',Float64Array,16384*3)
const screen=view('SCREEN',Float64Array,16384*2)
const faces=view('FACES',Uint32Array,4096)
const visible=view('VISIBLE',Uint8Array,4096)
const cameraData=view('VIEW',Float64Array,9)
const cityData=view('CITY',Float32Array,625*37*9)
const layout=view('LABELS',Float64Array,8*6)
const boxes=view('BOXES',Float64Array,5*4)
let vertices=0,faceCount=0
function append(points){
 for(const p of points)world.set(p,vertices++*3)
}
for(const model of buildings)append(model.bounds)
const bounds=vertices
for(const [index,model] of buildings.entries()){
 model.index=index
 for(const part of model.parts.concat(...model.roofs.map(g=>g.parts))){
   if(faceCount>=faces.length)throw Error('Too many building faces')
   const detail=part.detail||part.stroke&&part.width<.8
   part.face=faceCount
   part.offset=vertices*2
   part.projected=part.pts.map(()=>[0,0])
   faces[faceCount++]=part.pts.length*8+(part.wall?1:0)+(detail?2:0)+(part.stroke?4:0)
   append(part.pts)
 }
}
core.init_city()

const $=id=>document.getElementById(id)
const homePitch=Math.asin(.58)
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const palettes={
  night:{
    ground:'#0c213a',plot:'#172e46',border:'#253c53',shadow:'#03122777',mist:'#152d492f',
    block:['#193752','#0b223c','#274764'],ac:['#172f49','#152c44','#375069'],
    stone:['#627589','#2d415a','#8291a2'],trim:['#57677c','#273e58','#6b8297'],
    pavement:'#454b57',paving:'#374457',street:'#14273a',markings:'#b6c7db8c',crossing:'#aeb7bd',
    grass:['#285741','#699549','#347858'],trees:['#82a15b','#386b50','#103133'],
    glaze:['#102846','#396690','#244772','#3f6b91','#153355'],shade:['#0b1c38','#143055','#0a1e3c','#213d5f'],
    rim:'#cbdef4',line:'#d4e5fc95',roof:'#66839d',plant:'#405b72',light:'#ffdb94'
  },
  morning:{
    ground:'#c1c6c9',plot:'#f3e7dc',border:'#fffbf1',shadow:'#67587226',mist:'#fee9d954',
    block:['#e3c7b4','#a9afbe','#fff0dd'],ac:['#f0d6c2','#b9bbc4','#fff9ec'],
    stone:['#e6cab6','#a3b5c0','#fff0db'],trim:['#a69b95','#617c93','#f6e2cd'],
    pavement:'#efdfd0',paving:'#ebe1cb',street:'#afb3bf',markings:'#fff9e9db',crossing:'#fff9eb',
    grass:['#98b765','#e4dc89','#a3be67'],trees:['#e3d688','#7b9b54','#3d6749'],
    glaze:['#8b7779','#ffdcac','#d3a886','#ffdfb4','#af8872'],shade:['#425b77','#7894b2','#526b88','#94acc0'],
    rim:'#ffefca',line:'#fff4ddc0',roof:'#c1b8b0',plant:'#857f82',light:'#ad5809'
  },
  day:{
    ground:'#c9d8e0',plot:'#eaf1f5',border:'#f9fcff',shadow:'#55849e24',mist:'#e7f1f749',
    block:['#c7dce6','#abbdca','#f7fcff'],ac:['#d6e6eb','#b6c7d2','#f7fbff'],
    stone:['#cedada','#a2b5c4','#f9fcfa'],trim:['#9baeb3','#58788c','#e2eded'],
    pavement:'#dce6df',paving:'#ebe9df',street:'#acbfcd',markings:'#ffffffdb',crossing:'#fff',
    grass:['#79b062','#c1dc85','#8ac979'],trees:['#acce71','#549764','#2f6656'],
    glaze:['#4b889f','#afdaed','#75b3d4','#d1e8ee','#6a9aac'],shade:['#204263','#5084a9','#2e5d7d','#7198aa','#365667'],
    rim:'#f9ffff',line:'#eaf9ffdc',roof:'#b6cdd4',plant:'#8ca4ab',light:'#005b8b'
  }
}
// Orthographic model. Horizontal coordinates are diagram units, not survey data.
export function makeMap(select,icon){
 const canvas=document.querySelector('#map canvas'),host=canvas.parentElement
 const ctx=canvas.getContext('2d'), labels=document.querySelector('#labels')
 const overlay=document.createElement('canvas')
 overlay.setAttribute('aria-hidden','true')
 overlay.style.pointerEvents='none'
 canvas.after(overlay)
 const accent=overlay.getContext('2d')
 const pins=buildings.map(({pin,id})=>[...pin,id,'tower']).concat([
  [155,176,14,'oval','leaf'],[...deckPoint(-60),'deck','bridge'],[-174,345,1,'metro','train']
 ])
 let W,H,S,A,B,C,Z,ox,oy,ratio,frame,seed,colors,night,morning,animation
 let scale=1,angle=0,pitch=homePitch,dx=0,dy=0,flat=false,moving=false
 let selected='',hovered=''
 const anchors=new Map()
 const shapes=[]
 let markerPoints=[]
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const depth=(x,y)=>B*x+A*y
 const p=(x,y,z=0)=>[A*x-B*y,depth(x,y)*C-z*Z]
 const offset=([x,y],a,b)=>[x+a,y+b]
 const rect=(x,y,w,d,z=0)=>[[x-w/2,y-d/2],[x+w/2,y-d/2],[x+w/2,y+d/2],[x-w/2,y+d/2]].map(([a,b])=>p(a,b,z))
 function shape(pts,fill,line,width=1){
  ctx.beginPath()
  for(const [x,y] of pts)ctx.lineTo(x,y)
  if(fill){ctx.closePath();ctx.fillStyle=fill;ctx.fill()}
  if(line){ctx.strokeStyle=line;ctx.lineWidth=width;ctx.stroke()}
 }
 const line=(a,b,c,w=1)=>shape([a,b],null,c,w)
 function oval([x,y],r,t,c){
  ctx.beginPath();ctx.ellipse(x,y,r,t,0,0,Math.PI*2);ctx.fillStyle=c;ctx.fill()
 }
 function grad(a,b,colors){
  const g=ctx.createLinearGradient(...a,...b)
  colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c))
  return g
 }
 function faces(bottom,top,fn){
  bottom.forEach((v,i)=>{
    const j=(i+1)%bottom.length
    if(v[0]>bottom[j][0])fn(bottom[j],v,top[i],top[j],i)
  })
 }
 function block(x,y,w,d,h,colors,z=0){
  const lo=rect(x,y,w,d,z),hi=rect(x,y,w,d,z+h)
  faces(lo,hi,(a,b,c,d)=>shape([a,b,c,d],b[1]>a[1]?colors[0]:colors[1],colors[1],.18))
  shape(hi,colors[2])
 }
 function city(){
   ctx.fillStyle=colors.ground
   ctx.fillRect(-6000,-6000,12000,12000)
   const end=core.city(host.offsetLeft,host.offsetTop,W,canvas.clientHeight,night&&!flat&&!moving)*9
   const fill=[colors.plot,colors.shadow,...colors.block,...colors.ac]
   const stroke=[colors.border,null,colors.block[1],colors.block[1],null,colors.ac[1],colors.ac[1],null,'#97c6fa33','#ffd99d50']
   const width=[1.8,0,.18,.18,0,.18,.18,0,1.5,2]
   const a=cityData
   for(let i=0;i<end;i+=9){
     const ink=a[i]
     ctx.beginPath()
     ctx.moveTo(a[i+1],a[i+2]);ctx.lineTo(a[i+3],a[i+4])
     if(ink<8){
       ctx.lineTo(a[i+5],a[i+6]);ctx.lineTo(a[i+7],a[i+8])
       ctx.closePath()
       ctx.fillStyle=fill[ink]
       ctx.fill()
     }
     if(stroke[ink]){
       ctx.strokeStyle=stroke[ink]
       ctx.lineWidth=width[ink]
       ctx.stroke()
     }
   }
   ctx.fillStyle=colors.mist
   ctx.fillRect(-6000,-6000,12000,12000)
 }
 function glow([x,y],r,color){
   if(!moving){
     const g=ctx.createRadialGradient(x,y,0,x,y,r)
     g.addColorStop(0,color+'a0')
     g.addColorStop(.32,color+'49')
     g.addColorStop(1,color+'00')
     oval([x,y],r,r,g)
   }
   oval([x,y],1.55,1.55,'#ffebc5')
 }
 function street(x,y,w,d){
  shape(rect(x,y,w+7,d+7),colors.pavement,colors.border,1.5)
  shape(rect(x,y,w,d),colors.street)
  const hor=w>d
  const l=Math.max(w,d),at=(a,b)=>hor?p(x+a,y+b):p(x+b,y+a)
  for(const b of [-.39,-.14,.14,.39]){
    if(Math.abs(b)<.2)ctx.setLineDash([6,7])
    line(at(-l/2,Math.min(w,d)*b),at(l/2,Math.min(w,d)*b),colors.markings,1)
    ctx.setLineDash([])
  }
  for(let k=-l/2+33;k<l/2;k+=45+rand()*82){
   const a=hor?[x+k,y+7]:[x-7,y+k]
   block(...a,hor?10:5,hor?5:10,3,['#8ea2aa','#b1bec2',rand()>.4?'#fff':'#8b9da4'])
  }
 }
 function tree(x,y,r,z=0){
  const base=p(x,y,z),center=p(x,y,z+r*1.55)
  oval(offset(base,3,0),r*1.16,r*.58,'#3e756632')
  line(base,center,'#77867a',1.5)
  const pal=colors.trees
  if(moving || flat){
   ctx.fillStyle=pal[rand()<.58?1:2]
   oval(center,r,r*.98,ctx.fillStyle)
   for(let i=0;i<13;i++)rand()
   return
  }
  const tone=rand()
  oval(center,r,r*.98,grad(offset(center,-r*(tone+.2),-r*.8),offset(center,r*.45,r),pal))
  for(let j=0;j<13;j++){
    const a=rand()*6.28
    if(j>=6)continue
    const u=Math.sin(a)*r*.7,v=Math.cos(a)*r*.73
    oval(offset(center,u,v),r*.37,r*.33,pal[u+v<0?0:1]+'69')
  }
 }
 function bridge(front=false){
   // The same local axis defines the bridge, its opening and its marker.
   // Project all four corners instead of using a constant screen-line width.
   const span=(start,end)=>{
     const point=(v,u,z=deckHeight)=>p(...deckPoint(v,u,z))
     const path=(u,v,z)=>[point(start,u,z),point(start,v,z),point(end,v,z),point(end,u,z)]
     if(!front)shape(path(-11,11,0),colors.shadow)
     const bottom=path(-11,11,deckHeight-3.2),top=path(-11,11,deckHeight)
     faces(bottom,top,(a,b,c,d)=>shape([a,b,c,d],colors.trim[1]))
     shape(top,night?'#d9b178':'#ecdfc8',colors.rim,.95)
     shape(path(-6,6,deckHeight),night?'#ffdfa8':'#f3e9d8')
     for(const side of [-1,1]){
       for(let i=start+3;i<end-3;i+=23){
         const a=i,b=Math.min(i+16,end-3)
         const u=side*7.6
         shape([point(a,u-1.2),point(b,u-1.2),point(b,u+1.2),point(a,u+1.2)],colors.trees[1])
       }
       const u=side*10.5
       for(let i=start;i<end;i+=9)line(point(i,u),point(i,u,deckHeight+2.5),colors.rim,.7)
       line(point(start,u,deckHeight+2.5),point(end,u,deckHeight+2.5),colors.rim,1.26)
     }
   }
   // Only the near end passes in front of the wall below the portal.
   // The camera direction expressed in the building's local v axis gives
   // which of the two thresholds is nearer, even when the view is reversed.
   if(front){
     if(B+.4*A>0)span(21,72)
     else span(-72,-21)
   }else{
     span(-143,-72);span(-72,-21);span(21,72);span(72,130)
   }
 }
 function landscape(){
  // Gardens and accessible podiums are connected by the raised deck.
  for(const [x,y,w,d] of [[-185,250,170,207],[121,93,267,272],[195,-155,145,155],[144,391,142,158],[-24,146,79,116]]){
   shape(rect(x,y,w,d),colors.pavement,colors.border,4)
   shape(rect(x,y,w-16,d-16),colors.paving,colors.pavement,3)
  }
  street(105,287,336,32);street(281,68,29,407)
  street(84,-47,368,21);street(-88,112,43,722)
  for(const [x,y] of [[-88,303],[-88,243],[-88,-23],[-88,-70],[281,246]]){
   for(let i=-16;i<=16;i+=3)shape(rect(x+i,y,1.6,9),colors.crossing)
  }
  ctx.lineJoin='round'
  const spine=[p(109,97,14),p(154,-16,14),p(178,-124,14)]
  shape(spine,null,colors.trim[1],22)
  shape(spine,null,night?'#dbc194':'#eadfc9',17)
  shape([p(198,92,15),p(246,188,15),p(146,389,15)],null,colors.trim[1],26)
  shape([p(198,92,15),p(246,188,15),p(146,389,15)],null,night?'#dbc194':'#eadfc9',19)
  block(145,167,191,150,13,colors.stone)
  const lawn=p(144,172,14)
  oval(lawn,87,83*C,colors.trees[1])
  oval(lawn,77,73*C,night?'#fce3ae':'#fffdf1')
  oval(lawn,70,67*C,grad(offset(lawn,-50,-35),offset(lawn,40,37),colors.grass))
  for(let i=0;i<78;i++){
    const t=rand()*Math.PI*2,r=79+rand()*14
    if(t>4&&t<5.4)continue
    tree(144+Math.cos(t)*r,172+Math.sin(t)*r,5+rand()*7,13)
  }
  for(let i=0;i<34;i++){
   if(i<20||i>24)tree(-56,-180+i*17,5+rand()*6)
   if(i<21||i>25)tree(-121,-190+i*18,6+rand()*6)
   tree(253,-205+i*16,5+rand()*6)
   tree(309,-156+i*13,6+rand()*6)
   tree(-205+i*17,312,5+rand()*5)
  }
  for(let i=0;i<105;i++){
   const [x,y,w,d]=[[-247,232,28,188],[160,457,144,24],[202,-219,133,17],[48,180,44,76],[-178,345,123,11]][i%5]
   tree(x+w*(rand()-.5),y+d*(rand()-.5),5+rand()*8)
  }
  bridge()
  if(night){
   for(let i=0;i<20;i++){
    glow(p(-66,-180+i*28,5),11,'#ffac53')
    glow(p(263,-190+i*23,5),11,'#ffb159')
    const a=i*Math.PI/10
    glow(p(144+Math.cos(a)*76,172+Math.sin(a)*76,17),9,'#ffcf72')
   }
  }
 }

 // Face order is from the plinth upwards. Explicit ledge geometry hides the
 // recessed windows beneath it. Only exposed polygons enter the hit path.
 function finishes(){
   const {trees,trim,stone,roof,plant,rim,line,paving}=colors
   return {
     rim,line,roof,plant,paving,
     porcelain:night?'#d5e9ff':morning?'#fff3d7':'#fafcff',
     lattice:night?'#d8efff79':'#3a678b70',pale:stone[2],metal:stone[0],metalShade:stone[1],
     trim:trim[0],trimShade:trim[1],joint:night?'#22395170':'#42647e69',
     garden:trees[1],hedge:trees[1],hedgeShade:trees[2],leaf:trees[0],
     balcony:night?'#4a6682':morning?'#c4bcb4':'#8aafbc',
     ledge:night?'#b1c8d9':morning?'#fff0da':'#f9fdff',
     ledgeShade:night?'#5d7693':morning?'#b7a8a0':'#95aabc',
     pool:night?'#6bd9e4':'#32bed2',skylight:night?'#41769e':morning?'#ffe5b0':'#a5d4e1',
     slope:night?'#91b7d2':morning?'#ffe7bb':'#dcebf2',
     slopeShade:night?'#6a89a8':morning?'#bcc1c9':'#aac5d0',
     walk:night?'#ffda98':'#ecd6b0',
     portal:night?'#7c4a27':'#6b7885',portalShade:night?'#493121':'#2c485d'
   }
 }
 function facade(points,part,bright,tones,mirror){
   const [a,d,c,b]=points,{material:type,levels,cols}=part
   const opal=type==='opal',curved=type==='curve'||type==='spire'
   const apartment=type==='apartment',slats=type==='work'||apartment
   const central=type==='mirror',fin=type==='silver',dark=type==='recess',vent=type==='vent'
   // Interpolate on the tapered face without allocating two temporary points.
   const at=(u,v)=>{
     const x=a[0]+(b[0]-a[0])*u,y=a[1]+(b[1]-a[1])*u
     return [x+(d[0]+(c[0]-d[0])*u-x)*v,y+(d[1]+(c[1]-d[1])*u-y)*v]
   }
   let fill
   if(opal){
     const pearl=night?['#6287ac','#f7fcff','#9dbfde']:morning?['#adbdce','#fff2d6','#e9ecf1']:['#b4ccdc','#ffffff','#d4e6f0']
     fill=grad(a,c,bright?pearl:night?['#31557c','#93afcf']:['#819db9','#d7e4ed','#f1f7fb'])
   }else if(dark)fill=night?'#081729':morning?'#515c6b':'#234459'
   else if(curved||slats)fill=bright?mirror.light:mirror.dark
   else if(central)fill=bright?mirror.dark:mirror.light
   else fill=grad(a,b,bright?colors.glaze:colors.shade)
   shape(points,fill,fill,.46)
   const w=Math.abs(b[0]-a[0])
   if(w<.4)return
   if(!slats&&!dark&&!opal){
     if(!moving)shape(points,mirror.sky)
     if(fin||central||type==='office'){
       shape([at(.12,0),at(.29,0),at(.92,1),at(.72,1)],'#f1ffff22')
     }
   }
   if(slats)shape(points,night?(apartment?'#1919235c':'#04142a38'):apartment?'#06353384':'#0e385259')
   const light=night?'#fff2c0':'#ffffff'
   seed=part.seed
   const skyRows=[],posts=[]
   const detail=!moving&&S>.46
   const thin=type==='spire'
   if(levels>0)for(let i=0;i<levels;i++){
     const v=i/levels
     if(!slats && (!moving || i%2===0))skyRows.push([at(0,v),at(1,v)])
     if(dark||vent||opal||moving&&(!night||i%2===0))continue
     const n=Math.floor(cols*(night?(apartment?.16:.113):.09)+rand())
     for(let k=0;k<n;k++){
       const j=Math.floor(rand()*cols)
       const u1=j/cols,u2=Math.min(1,(j+1+Math.floor(rand()*(apartment?1.5:2.7)))/cols)
       const q=rand(),low=v+.16/levels,high=v+.83/levels
       const color=night?(q<.19?'#f7fcffda':q<.4?'#ffca77de':q<.72?'#ffdf98b8':'#ffebbd64')
                          :(q<.45?'#ffffff3d':'#102c4b4b')
       shape([at(u1,low),at(u2,low),at(u2,high),at(u1,high)],color)
     }
   }
   if(vent){
     const margin=cols>15?.24:.12
     shape([at(margin,.06),at(1-margin,.06),at(1-margin,.97),at(margin,.97)],night?'#05152b':'#21384a')
   }
   // Batch the mullions so 54 separate balcony floors stay responsive.
   function lines(pairs,ink,thickness){
     if(!pairs.length)return
     ctx.beginPath()
     for(const [u,v] of pairs){ctx.moveTo(...u);ctx.lineTo(...v)}
     ctx.strokeStyle=ink;ctx.lineWidth=thickness;ctx.stroke()
   }
   const frame=opal?'#5878978c':curved?night?'#c3dcf992':'#efffffca':dark?'#a8bace6b':night?'#a1c4e368':'#f2feff91'
   lines(skyRows,opal?'#517b9d9c':curved?'#122e5069':'#102640a1',opal?.58:curved?.56:.88)
   const spacing=moving||w*S/cols<1.3?2:1
   if(!moving||!slats)for(let i=0;i<cols;i+=spacing)posts.push([at(i/cols,0),at(i/cols,1)])
   lines(posts,slats?'#0b304369':frame,curved||fin?.82:opal?.64:.58)
   if(detail&&(fin||curved||central)){
     for(let k=0;k<cols;k+=curved?2:4)line(at(k/cols,0),at(k/cols,1),'#f5ffffa0',.74)
   }
   if(!slats&&!opal&&!thin&&levels>9){
     for(const i of [2,Math.floor(levels*.34),Math.floor(levels*.68),levels-2]){
       const v=i/levels
       line(at(0,v),at(1,v),'#18395870',curved?1.4:1.95)
       line(at(0,v),at(1,v),colors.line,.5)
     }
   }
   if(fin||central||opal||thin){
     line(a,d,tones.rim,opal?.7:1.12)
     line(d,c,opal?light:tones.line,.73)
     if(fin||central)line(b,c,tones.rim,.95)
   }else if(slats){
     line(a,b,night?'#000e24df':'#1d3749b8',.76)
     if(apartment&&detail){
       const v=.45
       line(at(.015,v),at(.985,v),'#aed3dfa1',.55)
     }
   }
 }

 function tower(model,tones){
   const {id,x,y,h}=model
   const hit=new Path2D()
   const [cx,cy]=p(x,y,h*.5)
   const r=id==='residence'?37:55
   const start=[cx-r,cy],end=[cx+r,cy]
   const mirror={
     light:grad(start,end,colors.glaze),dark:grad(start,end,colors.shade),
     sky:grad(p(x,y),p(x,y,h),night?['#041a3e6e','#1123470c','#71b3f345']:['#162f4b5b','#21558213','#ffffff45'])
   }
   const parts=model.roofs.length?model.parts.concat(...[...model.roofs]
     .sort((a,b)=>depth(a.x,a.y)-depth(b.x,b.y)).map(g=>g.parts)):model.parts
   let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity
   for(const part of parts){
     const {wall,material,edge,stroke,width}=part
     if(!visible[part.face])continue
     const q=part.projected
     let pos=part.offset
     for(const point of q){
       point[0]=screen[pos++]
       point[1]=screen[pos++]
     }
     if(stroke){
       shape(q,null,tones[edge],width)
       continue
     }
     for(const [x,y] of q){
       left=Math.min(x,left);right=Math.max(x,right)
       top=Math.min(y,top);bottom=Math.max(y,bottom)
     }
     hit.moveTo(...q[0])
     for(let i=1;i<q.length;i++)hit.lineTo(...q[i])
     hit.closePath()
     if(wall){
       const bright=q[3][1]>q[0][1]
       if(tones[material]){
         const fill=bright?tones[material]:tones[material+'Shade']||tones[material]
         shape(q,fill,fill,.38)
       }else facade(q,part,bright,tones,mirror)
     }else{
       const color=tones[material]
       shape(q,color,edge?tones[edge]:color,edge?width:.33)
     }
   }
   if(id==='glass')bridge(true)
   const box=[ox+left*S,oy+top*S,ox+right*S,oy+bottom*S]
   shapes.push({id,hit,box})
   boxes.set(box,model.index*4)
 }

 // A small overlay isolates the highlight from the thousands of paths in
 // the static city. Mask closer towers to preserve depth when they overlap.
 function paintHighlight(){
   const i=shapes.findIndex(s=>s.id===(hovered||selected))
   overlay.hidden=i<0
   if(i<0)return
   const {hit,box:[a,b,c,d]}=shapes[i]
   const x=Math.floor(a)-1,y=Math.floor(b)-1
   const w=Math.ceil(c-x)+1,h=Math.ceil(d-y)+1
   if(!Number.isFinite(w+h))return
   overlay.width=Math.ceil(w*ratio)
   overlay.height=Math.ceil(h*ratio)
   Object.assign(overlay.style,{left:x+'px',top:y+'px',width:overlay.width/ratio+'px',height:overlay.height/ratio+'px'})
   accent.setTransform(ratio*S,0,0,ratio*S,(ox-x)*ratio,(oy-y)*ratio)
   accent.fillStyle=night?'#ffcd7754':'#ffce675c'
   accent.fill(hit)
   accent.globalCompositeOperation='destination-out'
   accent.fillStyle='#000'
   for(let j=i+1;j<shapes.length;j++){
     const [l,t,r,bottom]=shapes[j].box
     if(r>a&&l<c&&bottom>b&&t<d)accent.fill(shapes[j].hit)
   }
 }
 for(const [i,{id}] of buildings.entries()){
    const name=towerNames[id]
    const item=document.createElement('button')
    item.dataset.building=id
    item.innerHTML='<b>0'+(i+1)+'</b>'+towerIcon(id)+name+icon('wave')
    item.setAttribute('aria-label',name+'の音声ガイドを開く')
    item.setAttribute('aria-controls','guidePanel')
    item.onclick=()=>select(id)
    item.onpointerenter=item.onfocus=()=>highlight(id)
    item.onpointerleave=item.onblur=()=>highlight('')
    $('areaTowers').append(item)
 }
 const tags=pins.map(([, , ,id,type],i)=>{
   const b=document.createElement('button')
   b.className='pin '+type
   b.dataset.pin=id
   const name=towerNames[id]||{oval:'オーバル広場',deck:'T-デッキ',metro:'虎ノ門ヒルズ駅'}[id]
   b.innerHTML='<span>'+(i<5?'0'+(i+1):icon(type))+'</span>'+name+
     (i<5?icon('wave'):'')+'<i class="leader" aria-hidden="true"></i>'
   if(i<5)b.setAttribute('aria-label',name+'の音声ガイドを開く')
   b.setAttribute('aria-controls','guidePanel')
   b.onclick=()=>select(id)
   b.onpointerenter=e=>{if(e.pointerType==='mouse'&&!moving)highlight(id)}
   b.onpointerleave=b.onblur=()=>highlight('')
   b.onfocus=()=>highlight(id)
   labels.append(b)
   return b
 })
 function project(x,y,z){
   const [u,v]=p(x,y,z)
   return [ox+u*S,oy+v*S]
 }
 function placeLabels(){
   const dots=pins.map(([x,y,z])=>project(x,y,z))
   markerPoints=dots.slice(0,buildings.length)
   for(const tag of tags)tag.hidden=false
   for(const [i,tag] of tags.entries()){
     layout.set([...dots[i],tag.offsetWidth,tag.offsetHeight],i*6)
   }
   core.map_labels(W,H,flat,pins.findIndex(p=>p[3]===selected))
   for(const [i,tag] of tags.entries()){
     const [X,Y,w,h,left,top]=layout.subarray(i*6,i*6+6)
     if(left<0){tag.hidden=true;continue}
     tag.style.transform='translate('+Math.round(left)+'px,'+Math.round(top)+'px)'
     const tx=clamp(X,left+10,left+w-10)-X,ty=clamp(Y,top+6,top+h-6)-Y
     const line=tag.lastElementChild
     line.style.left=(X-left-1)+'px'
     line.style.top=(Y-top-1)+'px'
     line.style.height=Math.hypot(tx,ty)+'px'
     line.style.transform='translateY(-100%) rotate('+Math.atan2(tx,-ty)+'rad)'
   }
 }
 function camera(){
   core.map_frame(W,H,scale,angle,pitch,dx,dy,flat,moving,bounds,faceCount)
   ;[A,B,C,Z,S,ox,oy,dx,dy]=cameraData
   anchors.clear()
   for(const {x,y,h,id} of buildings){
     const [u,v]=project(x,y,h*.59)
     anchors.set(id,[host.offsetLeft+clamp(u,0,W),host.offsetTop+clamp(v,0,H)])
   }
 }
 function draw(){
   frame=null
   if(!W||!H||!host.clientWidth)return
   const time=document.body.dataset.time
   night=time==='night'
   morning=time==='morning'
   colors=palettes[time]
   camera()
   ctx.setTransform(ratio*S,0,0,ratio*S,ratio*(ox+host.offsetLeft),ratio*(oy+host.offsetTop))
   city()
   seed=313
   landscape()
   if(!flat)for(const model of buildings){
     const shadow=model.shadows[time].map(([x,y])=>p(x,y))
     shape(shadow,night?'#04102262':'#374a683d')
   }
   shapes.length=0
   const tones=finishes()
   const sorted=[...buildings].sort((a,b)=>depth(a.x,a.y)-depth(b.x,b.y))
   for(const model of sorted)tower(model,tones)
   paintHighlight()
   if(!moving)placeLabels()
 }
 function schedule(){if(!frame&&host.offsetWidth)frame=requestAnimationFrame(draw)}
 function resize(force=true){
   const width=host.clientWidth,height=host.clientHeight
   if(!width||!height)return
   ratio=Math.min(2,Math.max(devicePixelRatio,1.3),Math.sqrt(5000000/(canvas.clientWidth*canvas.clientHeight)))
   const w=Math.round(canvas.clientWidth*ratio),h=Math.round(canvas.clientHeight*ratio)
   if(!force&&W===width&&H===height&&canvas.width===w&&canvas.height===h)return
   if(W&&H){dx*=width/W;dy*=height/H}
   W=width;H=height
   if(canvas.width!==w)canvas.width=w
   if(canvas.height!==h)canvas.height=h
   host.classList.toggle('compact',H<325||W<385)
   // Resizing clears the backing store. Redraw in this layout pass so
   // neither an empty canvas nor captions from the previous size can flash.
   if(frame)cancelAnimationFrame(frame)
   draw()
 }
 new ResizeObserver(()=>resize(false)).observe(host)
 function syncControls(){
   $('zoomIn').disabled=scale>=maxZoom
   $('zoomOut').disabled=scale<=1
   $('mapHelp').textContent=flat||scale>1?'ドラッグで移動':'ドラッグで回転'
   $('flat').textContent=flat?'3D':'2D'
   $('flat').setAttribute('aria-pressed',String(flat))
   $('flat').setAttribute('aria-label',flat?'立体図を表示':'平面図を表示')
 }
 function pan(x,y){
   if(!flat&&scale===1)return
   dx+=x
   dy+=y
   schedule()
 }
 function zoom(factor,x,y){
   cancelTurn()
   const v=scale*factor<1.001?1:clamp(scale*factor,1,maxZoom)
   // Account for the vertical room reserved for the labels above the roofs.
   const px=x==null?0:x-host.offsetLeft-W*.5
   const py=y==null?0:y-host.offsetTop-(H+clamp(H*.14,34,81)-15)/2
   const shift=v/scale-1
   scale=v
   if(scale===1&&!flat)dx=dy=0
   else pan((dx-px)*shift,(dy-py)*shift)
   syncControls()
   schedule()
 }
 function setMoving(value){
   moving=value
   host.classList.toggle('moving',moving)
   schedule()
 }
 function cancelTurn(){
   if(!animation)return
   cancelAnimationFrame(animation)
   animation=null
   setMoving(false)
 }
 function reset(solid=false){
   cancelTurn()
   if(solid)flat=false
   dx=dy=angle=0
   pitch=homePitch
   scale=1
   syncControls()
   schedule()
 }
 function spin(){
   cancelTurn()
   const start=performance.now(),from=angle
   setMoving(true)
   function step(now){
     const t=reduced.matches?1:clamp((now-start)/470,0,1)
     angle=from+Math.PI/4*t*t*(3-2*t)
     if(t<1)animation=requestAnimationFrame(step)
     else{animation=null;setMoving(false)}
     schedule()
   }
   animation=requestAnimationFrame(step)
 }
 function highlight(id){
   if(hovered===id)return
   hovered=id
   for(const el of [...tags,...$('areaTowers').children]){
     el.classList.toggle('highlighted',!!id&&(el.dataset.pin||el.dataset.building)===id)
   }
   paintHighlight()
 }
 function hit(event){
   // A short building can be behind another at some angles. Honour the
   // visible end of its leader, while normal facade hits use depth order.
   if(!moving){
     const {left,top}=host.getBoundingClientRect()
     const i=markerPoints.findIndex(([u,v],index)=>!tags[index].hidden&&
       Math.hypot(event.clientX-left-u,event.clientY-top-v)<=5)
     if(i>=0)return pins[i][3]
   }
   const box=canvas.getBoundingClientRect()
   const x=(event.clientX-box.x)*canvas.width/box.width
   const y=(event.clientY-box.y)*canvas.height/box.height
   return shapes.findLast(({hit})=>ctx.isPointInPath(hit,x,y))?.id||''
 }
 $('zoomIn').onclick=()=>zoom(zoomStep)
 $('zoomOut').onclick=()=>zoom(1/zoomStep)
 $('reset').onclick=()=>reset()
 $('rotate').onclick=spin
 $('flat').onclick=()=>{flat=!flat;reset()}
 host.onclick=e=>{
   if(e.target.closest('button'))return
   const id=hit(e)
   if(id)select(id)
 }
 canvas.onpointermove=e=>{
   if(e.pointerType!=='mouse'||e.buttons||moving)return
   const id=hit(e)
   canvas.style.cursor=id?'pointer':''
   highlight(id)
 }
 canvas.onpointerleave=()=>highlight('')
 const stopCamera=bindCamera(host,{
   width:()=>Math.min(W,H*1.45),
   canRotate:()=>!flat&&scale===1,
   begin(){cancelTurn();highlight('');setMoving(true)},
   turn(x,y){
     angle+=x
     pitch=clamp(pitch+y,.32,1.15)
     schedule()
   },
   pan,zoom,finish:()=>setMoving(false)
 })
 syncControls()
 return {
   mark(id){
     if(id===selected)return
     selected=id
     for(const tag of tags)tag.classList.toggle('chosen',tag.dataset.pin===id)
     if(W&&!frame&&host.clientWidth){
       paintHighlight()
       if(!moving)placeLabels()
     }
   },
   anchor(id){return anchors.get(id)||[innerWidth/2,innerHeight/2]},
   cancel(){stopCamera();cancelTurn();highlight('')},
   relight:schedule,highlight,resize,reset
 }
}
