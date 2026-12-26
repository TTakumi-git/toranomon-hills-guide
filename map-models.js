// Geometry for the five buildings on the area map. Heights use the guide's
// approximate metres and one vertical scale. All horizontal dimensions are
// diagram units, chosen from the aerial and facade references for legibility.
const rise=1.12
const ring=(w,d,z,x=0,y=0)=>[
  [x-w/2,y-d/2,z],[x+w/2,y-d/2,z],[x+w/2,y+d/2,z],[x-w/2,y+d/2,z]
]
const at=(path,z)=>path.map(([x,y])=>[x,y,z])
const shrink=(path,k,z)=>path.map(([x,y])=>[x*k,y*k,z])
const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)

// Use the building itself to cast a shadow on the street plane. Projecting
// that footprint with the rest of the map keeps it attached during a turn.
function shadow(vertices,reach){
  const points=vertices.map(([x,y,z])=>[x+z*reach,y-z*reach*.75])
  points.sort((a,b)=>a[0]-b[0]||a[1]-b[1])
  const cross=([x,y],[u,v],[a,b])=>(u-x)*(b-y)-(v-y)*(a-x)
  function boundary(path){
    const side=[]
    for(const pt of path){
      while(side.length>1&&cross(side.at(-2),side.at(-1),pt)<=0)side.pop()
      side.push(pt)
    }
    side.pop()
    return side
  }
  return boundary(points).concat(boundary(points.reverse()))
}

// Make the geometry once in local coordinates. All three lighting modes,
// the plan, camera bounds and point picking share these vertices.
function building(id,x,y,metres,make){
  const h=metres*rise,parts=[],roofs=[]
  const world=([u,v,z])=>[x+u,y+v,z]
  let marker=[0,0,h],serial=0,detail=false
  function add(pts,material,edge,width,extra){
    parts.push({pts:pts.map(world),material,edge,width,detail,...extra})
  }
  const cap=(pts,material,edge,width=.8)=>add(pts,material,edge,width)
  const stroke=(pts,edge,width=1)=>add(pts,null,edge,width,{stroke:true})
  function wrap(low,high,style,levels=0,spacing=4){
    for(let i=0;i<low.length;i++){
      const j=(i+1)%low.length
      const type=Array.isArray(style)?style[i]:style
      if(!type)continue
      const width=Math.hypot(low[j][0]-low[i][0],low[j][1]-low[i][1])
      const cols=Math.max(1,Math.round(width/spacing))
      add([low[j],high[j],high[i],low[i]],type,null,0,
          {wall:true,levels,cols,seed:++serial*917+id.charCodeAt(0)*221})
    }
  }
  function slab(low,high,side,top,edge,levels=0,spacing){
    wrap(low,high,side,levels,spacing)
    if(top)cap(high,top,edge)
  }
  function box(w,d,z,t,side,top,edge,u=0,v=0,levels=0,spacing){
    slab(ring(w,d,z,u,v),ring(w,d,t,u,v),side,top,edge,levels,spacing)
  }
  function railing(path,height,spacing,ink='rim',width=.65){
    const rail=path.map(([u,v,z])=>[u,v,z+height])
    for(let i=0;i<path.length;i++){
      const j=(i+1)%path.length,a=path[i],b=path[j]
      const n=Math.max(1,Math.round(Math.hypot(a[0]-b[0],a[1]-b[1])/spacing))
      for(let k=0;k<n;k++)stroke([lerp(a,b,k/n),lerp(rail[i],rail[j],k/n)],ink,width*.7)
    }
    stroke([...rail,rail[0]],ink,width)
  }
  const pin=(u,v,z)=>{marker=[u,v,z]}
  function roof(u,v,draw){
    const start=parts.length
    draw()
    roofs.push({x:x+u,y:y+v,parts:parts.splice(start)})
  }
  const small=draw=>{detail=true;draw();detail=false}
  make({h,wrap,box,cap,slab,stroke,railing,roof,pin,small})
  const vertices=[...parts,...roofs.flatMap(group=>group.parts)]
    .filter(part=>!part.detail&&!part.wall&&!part.stroke).flatMap(part=>part.pts)
  const footprint=shadow(vertices,0)
  const bounds=[...at(footprint,0),...at(footprint,h)]
  const shadows={morning:shadow(vertices,.55),day:shadow(vertices,.3),night:shadow(vertices,.14)}
  return {id,x,y,h,metres,parts,roofs,pin:world(marker),bounds,shadows}
}

// Opposite outer bands widen in opposite directions as they rise. The
// inset strip between them stays vertical and continues into the sky lobby.
function station({h,box,wrap,cap,railing,pin}){
  const plan=z=>{
    const t=(z-45)/(h-45)
    const west=43-13*t,east=30+13*t
    return [[-47,-west,z],[-16,-28,z],[16,-28,z],[47,-east,z],
            [47,east,z],[16,28,z],[-16,28,z],[-47,west,z]]
  }
  box(113,99,0,3,'metal','pale','rim')
  box(86,70,3,35,'lobby','plant',null,-5,-2,5,5)
  for(const y of [-40,40])for(const x of [-43,-16,17,43]){
    box(2.5,2.5,3,35,'metal','pale',null,x,y)
  }
  // The landing meets the western approach of the T-Deck at the lobby.
  box(24,24,deckHeight-1.7,deckHeight,'trim','walk','line',48,-19)
  for(const v of [-32,-6])box(2,2,3,35,'metal','pale',null,54,v)
  // Terrace on the projecting 7F/8F box, supported over the entrance.
  box(111,91,34,36,'metal','pale','rim',5,1)
  box(110,90,36,46,'office','roof','rim',5,1,2,4.2)
  box(113,93,46,47.5,'metal','pale','rim',5,1)
  cap(ring(6,76,47.6,55,1),'garden')
  cap(ring(61,5,47.6,-2,41),'garden')
  railing(ring(112,92,47.5,5,1),2.2,11,'line')
  const faces=['silver','mirror','silver','office','silver','mirror','silver','office']
  const neck=h-35,screen=h-10
  wrap(plan(47.5),plan(neck),faces,37,3.9)
  wrap(plan(neck),plan(neck+5),['vent','mirror','vent','vent','vent','mirror','vent','vent'],1,3.9)
  wrap(plan(neck+5),plan(screen),faces,3,3.9)
  cap(plan(screen),'plant','rim')
  // Open lattice parapet around the recessed roof garden and narrow pool.
  const court=shrink(plan(screen),.82,screen+.2)
  cap(court,'garden','line')
  box(30,32,screen+.25,h-4,'metal','pale','line',0,-5)
  box(23,11,h-4,h-2.2,'trim','roof','line',0,-9)
  box(22,13,screen+.25,h-6.5,'metal','pale','line',0,18)
  cap(ring(19,7,h-6.4,0,19),'pool','rim',.7)
  for(const x of [-32,32]){
    box(14,22,screen+.4,h-5,'trim','roof','line',x,-5)
    for(let k=-1;k<=1;k++)cap(ring(11,3,h-4.9,x,-5+k*6),'plant')
  }
  const crown=plan(screen+.35)
  wrap(crown,plan(h-4),['frost','frost','frost',null,'frost',null,'frost',null],1,3.3)
  railing(crown,h-screen-.35,5,'rim',1.05)
  pin(0,0,h-4)
}

// Two rounded triangular roof planes rise to opposite corners above the
// curved facades. The diagonal gap exposes the inset core of the building.
function mori({h,box,wrap,slab,cap,stroke,roof,pin}){
  const lip=h-30
  const wing=[[-43,-35],[31,35],[22,39],[10,42],[-5,43],[-19,42],
    [-32,39],[-40,35],[-45,29],[-48,20],[-50,6],[-50,-8],[-47,-23]]
  const other=wing.map(([x,y])=>[-x,-y])
  const flank=path=>[...path.slice(1),path[0]]
  const outline=[...flank(wing),[-37,-30],...flank(other),[37,30]]
  const canopy=Array.from({length:36},(_,i)=>{
    const a=Math.PI*i/18
    return [64*Math.cos(a),56*Math.sin(a)+7,27+7*Math.cos(a+.75)]
  })
  slab(shrink(outline,1.16,0),shrink(outline,1.16,3),'metal','pale','rim')
  slab(shrink(outline,.86,3),shrink(outline,.86,30),'lobby','plant',null,4,5)
  for(let i=0;i<canopy.length;i+=4){
    const [x,y,z]=canopy[i]
    box(1.8,1.8,3,z,'metal','pale',null,x*.9,y*.91)
  }
  const lower=canopy.map(([x,y,z])=>[x,y,z-2.6])
  slab(lower,canopy,'metal','skylight','rim')
  for(const a of canopy)stroke([[0,0,27],a],'line',.56)
  for(const k of [.87,.95,1]){
    const path=canopy.map(([x,y,z])=>[x*k,y*k,z])
    stroke([...path,path[0]],k===1?'rim':'line',k===1?1.75:.55)
  }
  const skirt=outline.map(([x,y])=>[x,y,27+7*(x/52*.73-y/42*.68)])
  const glass=outline.map((_,i)=>i%(wing.length+1)<wing.length-1?'curve':'recess')
  wrap(skirt,at(outline,lip),glass,45,3.1)
  cap(at(outline,lip),'plant','line')
  // The roof surface and its grid are coplanar, including when tilted.
  for(const [i,path] of [wing,other].entries()){
    const sign=i?-1:1
    const roofAt=([x,y])=>[x,y,lip+2+28*(43-y*sign)/78]
    const apex=roofAt(path[0])
    const folded=path.map(roofAt)
    roof(-20*sign,19*sign,()=>{
      wrap(at(path,lip),folded,['recess',...path.slice(1).map(()=>'spire')],0,3.1)
      cap(folded,i?'slope':'slopeShade','rim',1.2)
      const a=folded[1],b=folded[7]
      for(let row=1;row<12;row++){
        const t=row/12
        stroke([lerp(apex,b,t),lerp(a,b,t)],'lattice',.48)
        stroke([lerp(b,apex,t),lerp(a,apex,t)],'lattice',.48)
      }
      stroke([...folded,apex],'rim',1.2)
    })
  }
  pin(0,0,lip+1)
}

// Both Ingenhoven towers use actual floor plates. Business has long sun
// shades above office glazing. Residence has deeper wraparound balconies.
function terraces(residential){
  return ({h,box,cap,stroke,railing,pin,small})=>{
    const [w,d,levels,tiers,top,base]=residential
      ? [55,57,54,6,h-6,37]
      : [85,78,36,7,h-10,49]
    const step=residential?2.55:3.25
    const depth=residential?1.7:1.32
    const side=residential?'apartment':'work'
    const spacing=residential?4.2:4.5
    // The low floors recede on all sides. The street storey is taller.
    let bottom=0
    for(let i=0;i<levels;i++){
      const t=Math.max(0,tiers-i)
      const roof=i<tiers ? 11+(base-11)*i/(tiers-1)
                         : base+(top-base)*(i+1-tiers)/(levels-tiers)
      const width=w+2*step*t,length=d+2*step*t
      const slab=roof-(t?1.25:residential?.62:.78)
      box(width-depth*2,length-depth*2,bottom,slab,i?side:'lobby',null,null,0,0,1,spacing)
      box(width,length,slab,roof,t?'metal':'ledge',t?'pale':'balcony',null)
      if(t){
        cap(ring(width-1.6,length-1.6,roof+.04),'garden','leaf',.6)
        cap(ring(width-step*2,length-step*2,roof+.1),'plant')
        // Low hedges and planter gaps following the outer terrace edges.
        small(()=>{
          for(const sign of [-1,1]){
            const x=sign*(width/2-2.05),y=sign*(length/2-2.05)
            for(let k=-1;k<=1;k++){
              const u=k*(width-4)/3,v=k*(length-8)/3
              box(width*.266,1.95,roof,roof+1.5,'hedge',(i+k)%3?'leaf':'garden',null,u,y)
              box(1.95,length*.26,roof,roof+1.5,'hedge',(i-k)%2?'leaf':'garden',null,x,v)
            }
          }
        })
      }
      bottom=roof
    }
    cap(ring(w-3,d-3,top+.1),'plant','line')
    if(residential){
      box(w*.7,d*.81,top+.2,h-2.5,'trim','roof','line',1,-1)
      box(17,36,h-2.45,h,'metal','pale',null,-5,0)
      for(let s=-1;s<=1;s+=2)for(let k=-2;k<=2;k++)
        cap(ring(6,4,h,-5+s*4,k*6),'plant')
      railing(ring(w-1,d-1,top+.2),2.7,8)
    }else{
      // Open perimeter screen with rows of rooftop equipment set below it.
      cap(ring(w-9,d-9,top+.2),'roof','line')
      box(48,15,top+.3,h-3,'trim','pale','line',-1,1)
      small(()=>{
        for(const s of [-1,1])for(let k=-3;k<=3;k++){
          const u=k*9.6,v=s*21
          box(8.1,14,top+.3,h-6,'trim','roof','line',u,v)
          cap(ring(5,10,h-5.9,u,v),'plant')
          stroke([[u-2,v,h-5.9],[u+2,v,h-5.9]],'line',.7)
        }
      })
      railing(ring(w-2,d-2,top+.15),h-top-.15,8,'rim',1.2)
      railing(ring(w-4,d-4,top+.15),3.1,11,'line',.8)
    }
    pin(0,0,h-2)
  }
}

// The deck runs along v. The glass body is skewed across the street. The
// upper skin leans away from the pavement, with a changing slope along u.
const rockXY=(u,v)=>[.4*u+v,-u-.33*v]
const rockX=-29,rockY=149
export const deckHeight=11
export const deckPoint=(v,u=0,z=deckHeight)=>{
  const [x,y]=rockXY(u,v)
  return [rockX+x,rockY+y,z]
}
function glass({h,wrap,cap,slab,stroke,pin}){
  const surface=(u,v,z)=>{
    const t=(z-deckHeight)/(h-deckHeight),r=u/42
    const lean=t*(9.5-4.9*r)
    const [x,y]=rockXY(u+2*t,v-lean+1.8*r*r*t)
    return [x,y,z]
  }
  const contour=(a,b,z)=>[surface(a,-21,z),surface(b,-21,z),surface(b,21,z),surface(a,21,z)]
  const sill=deckHeight,lintel=19.3
  // There is no wall across the passage. Its floor and side returns are
  // geometry shared with the adjoining bridge, including at shallow views.
  slab(contour(-42,42,0),contour(-42,42,sill),'opal','paving','rim',2,4.6)
  cap(contour(-13,13,sill+.05),'portalShade','line')
  cap(contour(-9,9,sill+.12),'walk')
  for(const [a,b] of [[-42,-13],[13,42]]){
    const materials=['opal',a<0?'portal':'opal','opal',a>0?'portal':'opal']
    slab(contour(a,b,sill),contour(a,b,lintel),materials,'plant',null,1,4.6)
  }
  const roof=(u,v)=>surface(u,v,h-4.4-u*.093-v*.023)
  const us=[-42,-21,0,21,42]
  const top=[...us.map(u=>roof(u,-21)),...us.slice().reverse().map(u=>roof(u,21))]
  const bottom=[...us.map(u=>surface(u,-21,lintel)),...us.slice().reverse().map(u=>surface(u,21,lintel))]
  wrap(bottom,top,'opal',2,4.6)
  cap(top,'porcelain','rim',1.2)
  for(const v of [-21,21])stroke(us.map(u=>roof(u,v)),'rim',.9)
  // Recessed strip of plant along the back of the white folded roof.
  cap([roof(-34,-18),roof(31,-18),roof(28,-11),roof(-34,-11)],'roof','line',.65)
  for(const u of [-28,-18,-8])cap([roof(u,-17),roof(u+6,-17),roof(u+6,-12),roof(u,-12)],'plant')
  cap([roof(21,-16),roof(37,-15),roof(37,6)],'garden','line',.7)
  for(let u=-35;u<40;u+=7)stroke([roof(u,-9),roof(u,21)],'joint',.4)
  pin(...roof(0,0))
}
export const buildings=[
  building('station',-184,210,266,station),
  building('mori',83,24,247,mori),
  building('business',202,-162,185,terraces(false)),
  building('residence',148,407,220,terraces(true)),
  building('glass',rockX,rockY,30,glass)
]
