// Interactive version of the same geometry and camera used by Blender.
// A .mesh is a gzipped JSON array of indexed triangles grouped by material.
// The static Cycles render remains available without WebGL or streaming unzip.
// Match the plan-aligned Blender camera. Right on the official map is +X.
const pitch=Math.atan2(34,36)
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]

function basis(a,b){
  const x=Math.sin(a),y=Math.cos(a),c=Math.cos(b),s=Math.sin(b)
  return [[y,x,0],[-x*s,y*s,c],[x*c,-y*c,s]]
}

export function frame(model,dx,dy){
  const [u,v,w]=basis(dx,pitch+dy)
  const {aspect}=model
  let sx=dot(u,model.center),sy=dot(v,model.center),size=model.scale
  if(dx || dy){
    // A small turn can make a narrow floor much wider. The convex hull
    // gives the exact projected bounds without scanning the whole mesh.
    let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity
    for(const point of model.hull){
      const x=dot(u,point),y=dot(v,point)
      minX=Math.min(minX,x)
      maxX=Math.max(maxX,x)
      minY=Math.min(minY,y)
      maxY=Math.max(maxY,y)
    }
    sx=(minX+maxX)/2
    sy=(minY+maxY)/2
    size=Math.max(maxX-minX,aspect*(maxY-minY))*1.046
  }
  const matrix=projection(u,v,w,sx,sy,size,size/aspect)
  const marks={}
  for(const [key,pos] of Object.entries(model.marks)){
    marks[key]=[50+100*(dot(u,pos)-sx)/size,50-100*aspect*(dot(v,pos)-sy)/size]
  }
  return {matrix,marks,eye:w}
}

function projection(u,v,w,x,y,width,height){
  return [
    2*u[0]/width,2*v[0]/height,-w[0]/40,0,
    2*u[1]/width,2*v[1]/height,-w[1]/40,0,
    2*u[2]/width,2*v[2]/height,-w[2]/40,0,
    -2*x/width,-2*y/height,0,1
  ]
}

// The direction also feeds the depth pass, so moving the sun changes cast
// shadows without resetting the visitor's camera.
const lighting={
  morning:{lamp:[-1.18,.60],sun:[1.75,1.03,.55],ambient:[.67,.61,.63],bulbs:.82},
  day:{lamp:[-.45,1.23],sun:[1.03,1.07,1.13],ambient:[.71,.74,.83],bulbs:.64},
  night:{lamp:[-.54,1.09],sun:[1.3,.88,.54],ambient:[.55,.49,.55],bulbs:1}
}

const vertex=`#version 300 es
layout(location=0) in vec3 vertex;
uniform mat4 view;
out vec3 world;
void main(){
  world=vertex*.001;
  gl_Position=view*vec4(world,1.);
}`
const depth=`#version 300 es
precision highp float;
void main(){}`
const shaded=`#version 300 es
precision highp float;
in vec3 world;
uniform mat4 shadow;
uniform vec3 light;
uniform vec3 sunlight;
uniform vec3 ambient;
uniform float bulbs;
uniform vec3 eye;
uniform highp sampler2DShadow depths;
uniform vec4 color;
uniform float emit;
out vec4 fragment;
void main(){
  vec3 normal=normalize(cross(dFdx(world),dFdy(world)));
  float diffuse=max(0.,dot(normal,light));
  vec3 p=(shadow*vec4(world+normal*.024,1.)).xyz*.5+.5;
  p.z-=.00026;
  float sun=0.;
  for(int y=-1;y<=1;y++)
    for(int x=-1;x<=1;x++)sun+=texture(depths,p+vec3(float(x),float(y),0.)/1120.);
  sun/=9.;
  vec3 key=sunlight*diffuse*sun;
  vec3 fill=ambient*(.68+.32*normal.z);
  vec3 warm=vec3(.33,.15,.054)*max(0.,dot(normal,normalize(vec3(-1.,.7,1.))));
  vec3 lit=pow(color.rgb,vec3(2.2))*(fill+key+bulbs*(warm+emit*vec3(1.7,1.35,.98)));
  float reflection=pow(max(0.,dot(normal,normalize(eye+light))),31.);
  lit+=vec3(1.,.82,.53)*reflection*.09*sun;
  vec3 film=pow(lit/(.88+.37*lit),vec3(.4545));
  float rim=pow(1.-max(0.,dot(normal,eye)),3.);
  if(color.a<1.)film+=vec3(.21,.29,.42)*(.42+rim);
  fragment=vec4(film,color.a);
}`

function program(gl,source){
  const p=gl.createProgram()
  for(const [kind,code] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,source]]){
    const shader=gl.createShader(kind)
    gl.shaderSource(shader,code)
    gl.compileShader(shader)
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
    gl.attachShader(p,shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(p)
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
  const bindings={}
  for(const name of ['view','eye','depths','light','shadow','color','emit','sunlight','ambient','bulbs'])bindings[name]=gl.getUniformLocation(p,name)
  return {p,...bindings}
}

function renderer(canvas){
  const gl=canvas.getContext('webgl2',{antialias:true,alpha:true,premultipliedAlpha:true})
  if(!gl)return
  let lamp,lightView,lights
  const pass=program(gl,depth), paint=program(gl,shaded)
  const points=gl.createBuffer(),indices=gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER,points)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indices)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0,3,gl.SHORT,false,0,0)
  gl.enable(gl.DEPTH_TEST)
  gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA)

  // The model is rigid. Rebuild shadows only when the floor or lighting changes.
  const resolution=Math.min(1536,gl.getParameter(gl.MAX_TEXTURE_SIZE))
  const map=gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D,map)
  gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,resolution,resolution)
  for(const side of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,side,gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL)
  const buffer=gl.createFramebuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER,buffer)
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,map,0)
  gl.drawBuffers([gl.NONE])
  gl.readBuffer(gl.NONE)
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)return
  gl.bindFramebuffer(gl.FRAMEBUFFER,null)

  let batches=[],model
  return {
    load(data){
      if(model===data)return
      model=data
      const index=[]
      batches=data.batches.map(([hex,emit,glass,faces])=>{
        const start=index.length
        for(const i of faces)index.push(i)
        const rgb=hex.match(/../g).map(v=>parseInt(v,16)/255)
        return {start:start*2,count:faces.length,color:[...rgb,glass?.27:1],emit,glass}
      })
      gl.bufferData(gl.ARRAY_BUFFER,new Int16Array(model.vertices),gl.STATIC_DRAW)
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(index),gl.STATIC_DRAW)
      this.relight()
    },
    relight(){
      lights=lighting[document.body.dataset.time]
      lamp=basis(...lights.lamp)
      lightView=projection(...lamp,0,0,35,35)
      gl.bindFramebuffer(gl.FRAMEBUFFER,buffer)
      gl.viewport(0,0,resolution,resolution)
      gl.clear(gl.DEPTH_BUFFER_BIT)
      gl.useProgram(pass.p)
      gl.uniformMatrix4fv(pass.view,false,lightView)
      const solid=batches.filter(b=>!b.glass).reduce((n,b)=>n+b.count,0)
      gl.drawElements(gl.TRIANGLES,solid,gl.UNSIGNED_SHORT,0)
      gl.bindFramebuffer(gl.FRAMEBUFFER,null)
    },
    draw(dx,dy){
      const {matrix,eye,marks}=frame(model,dx,dy)
      gl.viewport(0,0,canvas.width,canvas.height)
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
      gl.useProgram(paint.p)
      gl.uniformMatrix4fv(paint.view,false,matrix)
      gl.uniformMatrix4fv(paint.shadow,false,lightView)
      gl.uniform3fv(paint.light,lamp[2])
      gl.uniform3fv(paint.sunlight,lights.sun)
      gl.uniform3fv(paint.ambient,lights.ambient)
      gl.uniform1f(paint.bulbs,lights.bulbs)
      gl.uniform3fv(paint.eye,eye)
      gl.uniform1i(paint.depths,0)
      for(const b of batches){
        if(b.glass){gl.enable(gl.BLEND);gl.depthMask(false)}
        gl.uniform4fv(paint.color,b.color)
        gl.uniform1f(paint.emit,b.emit)
        gl.drawElements(gl.TRIANGLES,b.count,gl.UNSIGNED_SHORT,b.start)
      }
      gl.depthMask(true)
      gl.disable(gl.BLEND)
      return marks
    }
  }
}

async function fetchGeometry(name,signal){
  const res=await fetch('models/'+name+'.mesh',{signal})
  if(!res.ok)throw Error('Geometry missing')
  const bytes=res.body.pipeThrough(new DecompressionStream('gzip'))
  return new Response(bytes).json()
}

export function makeOrbit(canvas,position){
  const container=canvas.parentElement
  const spin=document.getElementById('spin')
  const hint=document.getElementById('orbitHelp')
  let gpu,pending,aspect=1.5,version=0,ready=false,failed=false,raf,dx=0,dy=0
  const limit=y=>Math.max(-pitch+.095,Math.min(1.33-pitch,y))
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  function clear(){
    cancelAnimationFrame(raf)
    dx=dy=0
    container.classList.remove('orbiting','live')
    position()
  }
  function stop(){
    version++
    pending?.abort()
    pending=null
    ready=false
    clear()
    spin.hidden=hint.hidden=true
    container.classList.remove('rotatable')
  }
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault()
    stop()
    gpu=null
  })
  function setSize(){
    const width=Math.round(Math.min(1800*Math.min(1,aspect),container.offsetWidth*Math.min(2,devicePixelRatio*1.26)))
    const height=Math.round(width/aspect)
    if(width && (canvas.width!==width || canvas.height!==height)){
      canvas.width=width
      canvas.height=height
    }
  }
  function paint(x,y){
    dx=x;dy=limit(y)
    const marks=gpu.draw(dx,dy)
    container.classList.add('live')
    return marks
  }
  function settled(){
    container.classList.remove('orbiting')
    if(Math.abs(dx)<.002 && Math.abs(dy)<.002)clear()
    else{
      position(paint(dx,dy))
    }
  }
  function turn(x,y,duration){
    if(!ready)return
    cancelAnimationFrame(raf)
    const start=performance.now(),a=dx,b=dy
    container.classList.add('orbiting')
    function step(now){
      const t=reduced.matches?1:Math.max(0,Math.min(1,(now-start)/duration))
      const k=t*t*(3-2*t)
      paint(a+(x-a)*k,b+(y-b)*k)
      if(t<1)raf=requestAnimationFrame(step)
      else settled()
    }
    raf=requestAnimationFrame(step)
  }
  spin.onclick=()=>turn(dx+Math.PI/4,dy,470)
  new ResizeObserver(()=>{
    if(!ready || !container.clientWidth)return
    setSize()
    if(container.classList.contains('live'))position(paint(dx,dy))
  }).observe(container)
  return {
    get ready(){return ready},
    relight(){
      if(!ready)return
      gpu.relight()
      if(container.classList.contains('live'))position(paint(dx,dy))
    },
    reset(){
      if(!ready)return
      dx-=Math.round(dx/(2*Math.PI))*2*Math.PI
      if(Math.abs(dx)+Math.abs(dy)<.002)clear()
      else turn(0,0,580)
    },
    async load(name,intro,delay=0){
      stop()
      if(failed || !('DecompressionStream' in window))return
      const token=version, begin=performance.now()
      try{
        pending=new AbortController()
        const data=await fetchGeometry(name,pending.signal)
        if(token!==version)return
        if(!data.hull?.length)throw Error('Floor camera data missing')
        pending=null
        gpu ||=renderer(canvas)
        if(!gpu){failed=true;return}
        aspect=data.aspect
        setSize()
        gpu.load(data)
        spin.hidden=hint.hidden=false
        ready=true
        container.classList.add('rotatable')
        if(intro && !reduced.matches && performance.now()-begin<520+delay){
          // An edge-on view of the real floor rises into the initial
          // axonometric perspective, then hands over to the Cycles still.
          const tilt=now=>{
            const t=Math.max(0,Math.min(1,(now-begin-delay-380)/890))
            const k=(1-t)**2*(1+2*t)
            paint(-.35*k,-.53*k)
            if(t<1)raf=requestAnimationFrame(tilt)
            else clear()
          }
          raf=requestAnimationFrame(tilt)
        }
      }catch(err){
        if(token!==version)return
        stop()
        console.warn('立体図を静止画で表示します。',err)
      }
    },
    begin(){
      cancelAnimationFrame(raf)
      container.classList.add('orbiting')
    },
    move(x,y){
      paint(dx+x,dy+y)
    },
    finish:settled,
    stop
  }
}
