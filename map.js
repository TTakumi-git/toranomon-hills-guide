import {bindCamera,clamp,zoomStep,maxZoom} from './view-controls.js'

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
    bronze:['#554535','#94785c','#514231','#9c846a'],bronzeShade:['#292336','#5a4c4b','#3c3137'],
    rim:'#cbdef4',line:'#d4e5fc95',roof:'#66839d',plant:'#405b72',light:'#ffdb94'
  },
  morning:{
    ground:'#c1c6c9',plot:'#f3e7dc',border:'#fffbf1',shadow:'#67587226',mist:'#fee9d954',
    block:['#e3c7b4','#a9afbe','#fff0dd'],ac:['#f0d6c2','#b9bbc4','#fff9ec'],
    stone:['#e6cab6','#a3b5c0','#fff0db'],trim:['#a69b95','#617c93','#f6e2cd'],
    pavement:'#efdfd0',paving:'#ebe1cb',street:'#afb3bf',markings:'#fff9e9db',crossing:'#fff9eb',
    grass:['#98b765','#e4dc89','#a3be67'],trees:['#e3d688','#7b9b54','#3d6749'],
    glaze:['#8b7779','#ffdcac','#d3a886','#ffdfb4','#af8872'],shade:['#425b77','#7894b2','#526b88','#94acc0'],
    bronze:['#9e7e67','#edc996','#a58468','#f5d5a9'],bronzeShade:['#6a646a','#a48f84','#746360'],
    rim:'#ffefca',line:'#fff4ddc0',roof:'#c1b8b0',plant:'#857f82',light:'#ad5809'
  },
  day:{
    ground:'#c9d8e0',plot:'#eaf1f5',border:'#f9fcff',shadow:'#55849e24',mist:'#e7f1f749',
    block:['#c7dce6','#abbdca','#f7fcff'],ac:['#d6e6eb','#b6c7d2','#f7fbff'],
    stone:['#cedada','#a2b5c4','#f9fcfa'],trim:['#9baeb3','#58788c','#e2eded'],
    pavement:'#dce6df',paving:'#ebe9df',street:'#acbfcd',markings:'#ffffffdb',crossing:'#fff',
    grass:['#79b062','#c1dc85','#8ac979'],trees:['#acce71','#549764','#2f6656'],
    glaze:['#4b889f','#afdaed','#75b3d4','#d1e8ee','#6a9aac'],shade:['#204263','#5084a9','#2e5d7d','#7198aa','#365667'],
    bronze:['#a59f94','#d8cbb9','#968d7f','#cec5b0'],bronzeShade:['#665f56','#a09684','#686458'],
    rim:'#f9ffff',line:'#eaf9ffdc',roof:'#b6cdd4',plant:'#8ca4ab',light:'#005b8b'
  }
}
// Orthographic model. Horizontal coordinates are diagram units, not survey data.
export function makeMap(select,icon){
 const canvas=document.querySelector('#map canvas'),host=canvas.parentElement
 const ctx=canvas.getContext('2d'), labels=document.querySelector('#labels')
 const towers=[
  // center x,y, width, depth, height, id
  [-174,240,116,101,281,'station'],
  [84,31,124,108,251,'mori'],
  [209,-162,113,110,196,'business'],
  [148,416,90,83,227,'residence'],
  [-47,125,60,60,48,'glass']
 ]
 const pins=towers.map(([x,y,w,d,h,id])=>[x,y,h,id,'tower']).concat([
  [155,176,14,'oval','leaf'],[-76,181,24,'deck','bridge'],[-174,345,1,'metro','train']
 ])
 let W,H,S,A,B,C,Z,ox,oy,ratio,frame,seed,colors,night,morning,animation
 let scale=1,angle=0,pitch=homePitch,dx=0,dy=0,flat=false,moving=false
 let selected='',hovered=''
 const anchors=new Map()
 const shapes=[]
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const depth=(x,y)=>B*x+A*y
 const p=(x,y,z=0)=>[A*x-B*y,depth(x,y)*C-z*Z]
 const offset=([x,y],a,b)=>[x+a,y+b]
 const mix=([x,y],[u,v],r)=>[x+(u-x)*r,y+(v-y)*r]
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
 const plots=[],blocks=[]
 // Generate the neighbourhood once. Culling a block at the edge must not
 // change the shapes or lighting of other blocks as the camera turns.
 seed=2894
 for(let i=-12;i<=12;i++)for(let j=-12;j<=12;j++){
   let x=i*161+44,y=j*153+36,w=143,d=136
   if(i===-1||i===0){w-=20;x+=i===0?10:-10}
   plots.push([x,y,w,d])
   if((i>=-2&&i<=1&&j>=-1&&j<=2&&!(i===-2&&j===-1))||(j===3&&i===1))continue
   for(let m=-1;m<=1;m+=2)for(let n=-1;n<=1;n+=2){
     blocks.push([x+m*w/4,y+n*d/4,w*(.29+rand()*.15),d*(.3+rand()*.14),12+rand()**2*86])
   }
 }
 function city(){
   const minX=-host.offsetLeft-150*S,minY=-host.offsetTop-140*S,maxY=canvas.clientHeight+180*S
   const outside=([x,y])=>{
     const px=ox+(A*x-B*y)*S,py=oy+depth(x,y)*C*S
     return px<minX||px>W+150*S||py<minY||py>maxY
   }
   ctx.fillStyle=colors.ground
   ctx.fillRect(-6000,-6000,12000,12000)
   for(const plot of plots)if(!outside(plot))shape(rect(...plot),colors.plot,colors.border,1.8)
   const visible=blocks.filter(b=>!outside(b)).sort((a,b)=>depth(...a)-depth(...b))
   for(const [x,y,w,d,h] of visible){
     shape(rect(x+h*.19,y-h*.13,w,d),colors.shadow)
     block(x,y,w,d,h,colors.block)
     if(h>32)block(x-3,y+2,w*.52,d*.63,6,colors.ac,h)
     if(night&&!flat&&h>43&&!moving){
       const z=h*.64
       line(p(x-w*.34,y+d/2,z),p(x+w*.29,y+d/2,z),'#97c6fa33',1.5)
       line(p(x+w/2,y-d*.22,z*.4),p(x+w/2,y+d*.1,z*.4),'#ffd99d50',2)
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
    const a=rand()*6.28,u=Math.sin(a)*r*.7,v=Math.cos(a)*r*.73
    if(j<6)oval(offset(center,u,v),r*.37,r*.33,pal[u+v<0?0:1]+'69')
  }
 }
 function landscape(){
  // Gardens and accessible podiums are connected by the raised deck.
  for(const [x,y,w,d] of [[-185,250,170,207],[121,93,267,272],[191,-145,151,146],[144,391,142,158],[-28,128,82,131]]){
   shape(rect(x,y,w,d),colors.pavement,colors.border,4)
   shape(rect(x,y,w-16,d-16),colors.paving,colors.pavement,3)
  }
  street(105,287,336,32);street(281,68,29,407)
  street(84,-47,368,21);street(-88,112,43,722)
  for(const [x,y] of [[-88,303],[-88,243],[-88,-23],[-88,-70],[281,246]]){
   for(let i=-16;i<=16;i+=3)shape(rect(x+i,y,1.6,9),colors.crossing)
  }
  const deck=[p(-164,222,21),p(-84,184,21),p(-14,148,21),p(44,112,21),p(102,57,21),p(178,-124,21)]
  ctx.lineJoin='round'
  for(const [color,width,drop] of [[colors.shadow,32,18],[colors.trim[1],32,6],[colors.rim,32,0],[night?'#b98c54':'#d8c096',25,0],[night?'#fee2b0':'#f4e1bd',19,0]])shape(deck.map(a=>offset(a,0,drop)),null,color,width)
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
  if(night){
   for(let i=0;i<20;i++){
    glow(p(-66,-180+i*28,5),11,'#ffac53')
    glow(p(263,-190+i*23,5),11,'#ffb159')
    const a=i*Math.PI/10
    glow(p(144+Math.cos(a)*76,172+Math.sin(a)*76,17),9,'#ffcf72')
   }
  }
 }

 function facade(a,b,c,d,floors,cols,type){
  const bright=b[1]>a[1],warm=type==='residence',fins=type==='business'
  const palette=warm?(bright?colors.bronze:colors.bronzeShade):(bright?colors.glaze:colors.shade)
  shape([a,b,c,d],grad(a,b,palette),'#30486588',.5)
  const at=(u,v)=>mix(mix(a,b,u),mix(d,c,u),v)
  if(!moving){
   const sky=grad(a,d,night?['#02163599','#0a295411','#4e95ea50']:['#18375063','#ffffff0a','#ffffff33'])
   shape([a,b,c,d],sky)
  }
  for(let i=0;i<floors;i++){
   const v=i/floors
   line(at(0,v),at(1,v),'#102941a5',warm?2.7:1.25)
   if(!moving||warm)line(at(0,v+.27/floors),at(1,v+.27/floors),warm?colors.rim:colors.line,warm?1.3:.42)
   // Short runs of neighbouring windows make the individual floors legible.
   const n=night?Math.max(1,Math.round(cols*(.04+rand()*.13))):3
   for(let k=0;k<n;k++){
    const j=Math.floor(rand()*cols)
    const u1=j/cols,u2=Math.min(1,(j+1+Math.floor(rand()*3))/cols)
    const lights=rand()
    const color=night?(lights<.2?'#fff4d4ed':lights<.5?'#ffd391cd':lights<.68?'#d5eeffa6':'#ffdf9855'):(lights<.47?'#ffffff33':'#0c1d4238')
    shape([at(u1,v+.26/floors),at(u2,v+.26/floors),at(u2,v+.85/floors),at(u1,v+.85/floors)],color)
   }
  }
  for(let i=1;i<cols;i++){
   const u=i/cols
   line(at(u,0),at(u,1),i%4===0?colors.line:night?'#03183a9c':'#234e665e',fins?1.35:.65)
   if(i%4===0&&!moving)line(at(u-.014,0),at(u-.014,1),'#12193260',.65)
  }
  if(type==='station'||type==='mori'){
   shape([a,at(.25,0),at(.93,1),at(.65,1)],'#e8faff1e')
   line(a,d,colors.rim,1.15)
   line(b,c,colors.rim,1.15)
  }
  if(fins||warm){
   for(let i=0;i<=cols;i+=fins?2:5)line(at(i/cols,0),at(i/cols,1),warm?'#ffe4bda1':colors.line,warm?1.55:1.45)
  }
  if(night)line(d,c,warm?'#ffd399':colors.rim,1.25)
 }
 function tower([x,y,w,d,h,id]){
  const {stone,trim}=colors
  const glass=id==='glass',mori=id==='mori',st=id==='station',res=id==='residence'
  const base=glass?12:27
  // Use precisely the painted faces, all wound in the same direction.
  // This keeps both the plinth and the sloping sides clickable from any angle.
  const hit=new Path2D()
  function include(points){
    hit.moveTo(...points[0])
    for(let i=1;i<points.length;i++)hit.lineTo(...points[i])
    hit.closePath()
  }
  if(!flat){
    const podium=rect(x,y,w+17,d+17,base+2)
    faces(rect(x,y,w+17,d+17),podium,(a,b,c,d)=>include([a,d,c,b]))
    include(podium)
    block(x,y,w+15,d+15,base,trim)
    for(let i=1;i<base;i+=6)block(x,y,w+17,d+17,1.5,stone,i)
    block(x,y,w+15,d+15,2,stone,base)
  }
  function layer(z){
   const t=(z-base)/(h-base)
   if(st){
    // The two inclined halves meet at the narrow middle of Station Tower.
    const inset=1-Math.abs(2*t-1)
    return [[-.5+.16*inset,-.5], [.5,-.5+.17*inset],[.5-.16*inset,.5],[-.5,.5-.17*inset]].map(([u,v])=>p(x+w*u,y+d*v,z))
   }
   if(mori){
    return [[-.5,-.31],[-.28,-.5],[.29,-.5],[.5,-.26],[.5,.31],[.28,.5],[-.31,.5],[-.5,.27]].map(([u,v],i)=>p(x+w*u,y+d*v,z+(i===7||i===0?17:0)*t))
   }
   return rect(x,y,w,d,z)
  }
  const levels=st?[base,(h+base)/2,h]:[base,h]
  if(!flat)for(let i=1;i<levels.length;i++){
   const bottom=layer(levels[i-1]),top=layer(levels[i])
   faces(bottom,top,(a,b,c,d,side)=>{
    include([a,d,c,b])
    seed=15713+id.length*99+side*574+i*212
    const n=Math.round((levels[i]-levels[i-1])/(res?4.5:5.7))
    facade(a,b,c,d,n,Math.round((mori?12:glass?15:26)*(res?.75:1)),id)
    if(!glass){
     for(const v of st?[.02,.96]:[.04,.36,.69,.965]){
      line(mix(a,d,v),mix(b,c,v),'#2f50678c',res?2:3.6)
      line(mix(a,d,v+.009),mix(b,c,v+.009),colors.line,.9)
     }
    }
   })
  }
  const roof=layer(h)
  include(roof)
  shapes.push({id,hit})
  const lit=(hovered||selected)===id
  if(lit){ctx.fillStyle='#ffcf774f';ctx.fill(hit)}
  shape(roof,colors.roof,lit?colors.light:colors.rim,lit?3.2:1.65)
  const center=p(x,y,h)
  shape(roof.map(a=>mix(a,center,.1)),colors.plant,colors.line,1.5)
  if(!flat){
   if(st||glass){
    shape(rect(x,y,w*.74,d*.68,h+1),colors.trees[1],colors.line,1.6)
    if(st){
     oval(p(x+8,y,h+2),28,28*C,colors.roof)
     oval(p(x+8,y,h+2),24,24*C,colors.plant)
    }
   }
   block(x-11,y-10,w*.45,d*.32,6,trim,h+1)
   for(let j=0;j<4;j++)block(x-w*.28+w*.1*j,y-12,w*.075,d*.19,2,stone,h+7)
   if(!glass&&!st)block(x+13,y+12,w*.44,d*.29,4,stone,h)
   if(mori||st)line(p(x-19,y-9,h+6),p(x-19,y-9,h+21),'#91a6b2',1.4)
   if(night&&(mori||st))glow(p(x-19,y-9,h+21),6,'#ff6633')
   seed=1827+h
   for(let i=0;i<16;i++)tree(x-w/2+rand()*w,y+d/2+rand()*15,4+rand()*5)
  }
 }
 const tags=pins.map(([, , ,id,type],i)=>{
   const b=document.createElement('button')
   b.className='pin '+type
   b.dataset.pin=id
   const name=points.find(p=>p.id===id).name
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
   const small=W<620,compact=H<325
   const dots=pins.map(([x,y,z])=>project(x,y,z))
   const occupied=[]
   // Measure together before moving any captions. Reuse the actual button
   // dimensions, including font substitutions on Japanese phones.
   for(const tag of tags)tag.hidden=false
   const sizes=tags.map(tag=>[tag.offsetWidth,tag.offsetHeight])
   const priority=[0,1,2,4,3,7,5,6].sort((a,b)=>Number(pins[b][3]===selected)-Number(pins[a][3]===selected))
   for(const i of priority){
     const tag=tags[i],[X,Y]=dots[i],[w,h]=sizes[i]
     if(X<0||X>W||Y<0||Y>H){tag.hidden=true;continue}
     const gap=compact?12:small?clamp(H*.07,20,58):clamp(H*.061,28,55)
     let x=X-w/2,y=Y-gap-h
     if(!flat&&i===3){x=X+gap*.7;y=Y-gap*.5-h}
     if(!flat&&i===4){x=X-w*.96;y=Y-gap-h}
     if(i>=5){y=Y+gap*.76;x+=i===5?gap:i===6?-gap*.85:0}
     const margin=small?4:9
     const fitX=v=>clamp(v,margin,W-margin-w), fitY=v=>clamp(v,4,H-4-h)
     let best=Infinity,left,top
     const candidatesX=[fitX(x),fitX(X-w/2),fitX(X-w-18),fitX(X+18),margin,W-w-margin]
     const candidatesY=[fitY(y),fitY(Y+gap),fitY(Y-h-gap),fitY(Y-h/2),4,H-h-4]
     for(let n=1;n<5;n++)candidatesY.push(fitY(y+n*(h+7)),fitY(y-n*(h+7)))
     for(const u of candidatesX)for(const v of candidatesY){
       if(occupied.some(([a,b,c,d])=>u+w+5>a&&u<c+5&&v+h+5>b&&v<d+5))continue
       const covers=dots.some(([x,y])=>x>u-7&&x<u+w+7&&y>v-7&&y<v+h+7)
       const score=Math.hypot(u-x,v-y)+(covers?360:0)
       if(score<best){left=u;top=v;best=score}
     }
     if(best===Infinity){tag.hidden=true;continue}
     occupied.push([left,top,left+w,top+h])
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
   const a=Math.PI/10+angle
   A=Math.cos(a);B=Math.sin(a)
   C=flat?1:Math.sin(pitch)
   Z=flat?0:Math.cos(pitch)/Math.cos(homePitch)
   // Fit the rotating group, including roofs and bases, in the unobstructed
   // part of the screen. An expanded view has a separate screen-space pan.
   const vertices=towers.flatMap(([x,y,w,d,h])=>[...rect(x,y,w,d),...rect(x,y,w,d,h)])
   const xs=vertices.map(pt=>pt[0]),ys=vertices.map(pt=>pt[1])
   const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys)
   const headroom=clamp(H*.14,34,81)
   S=scale*Math.max(.12,Math.min((W-clamp(W*.08,20,88))/Math.max(675,right-left+45),
     (H-headroom-15)/Math.max(565,bottom-top+32)))
   // Keep a substantial part of the site in sight, even on very wide
   // displays where the city is fitted by height rather than width.
   const maxX=Math.min(W*.46*scale,Math.max(W*.5,(right-left)*S*.5))
   const maxY=Math.min(H*.46*scale,Math.max(H*.5,(bottom-top)*S*.5))
   dx=clamp(dx,-maxX,maxX)
   dy=clamp(dy,-maxY,maxY)
   ox=W/2-(left+right)*S/2+dx
   oy=(H+headroom-15)/2-(top+bottom)*S/2+dy
   anchors.clear()
   for(const [x,y,,,h,id] of towers){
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
   for(const [x,y,w,d,h] of towers){
     const base=rect(x,y,w,d)
     const r=flat?4:h*(morning?.78:night?.25:.36)
     const shadow=base.map(v=>offset(v,r,-r*.38))
     shape([base[3],base[0],shadow[0],shadow[1],shadow[2],base[2]],night?'#04102262':'#374a683d')
   }
   shapes.length=0
   ;[...towers].sort((a,b)=>depth(...a)-depth(...b)).forEach(tower)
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
   schedule()
 }
 function hit(event){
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
     selected=id
     for(const tag of tags)tag.classList.toggle('chosen',tag.dataset.pin===id)
     schedule()
   },
   anchor(id){return anchors.get(id)||[innerWidth/2,innerHeight/2]},
   cancel(){stopCamera();cancelTurn();highlight('')},
   relight:schedule,highlight,resize,reset
 }
}
