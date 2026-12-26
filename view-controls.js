// Both diagrams share one gesture at a time. Capture the original button so
// taps on small labels still activate them, even beside a draggable surface.
export const clamp=(value,min,max)=>Math.max(min,Math.min(max,value))
export const zoomStep=1.32
export const maxZoom=3
const switchDistance=5

export function bindCamera(host,{width,canRotate,begin,turn,pan,zoom,finish}){
  const fingers=new Map()
  let mode='',moved=false
  const pair=()=>{
    const [a,b]=fingers.values()
    return {
      x:(a.clientX+b.clientX)/2,y:(a.clientY+b.clientY)/2,
      distance:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)
    }
  }
  function start(next){
    if(mode===next)return
    if(mode)finish(mode)
    moved=true
    mode=next
    host.classList.add('dragging')
    begin(mode)
  }
  function stop(){
    fingers.clear()
    if(mode)finish(mode)
    host.classList.remove('dragging')
    mode=''
  }
  host.addEventListener('pointerdown',event=>{
    if(event.button!==0||event.target.closest('.camera')||fingers.size>=2)return
    if(!fingers.size)moved=false
    const handle=event.target.closest('button,a')||host
    handle.setPointerCapture(event.pointerId)
    fingers.set(event.pointerId,event)
    if(fingers.size===2)start('pinch')
  })
  host.addEventListener('pointermove',event=>{
    const prev=fingers.get(event.pointerId)
    if(!prev)return
    if(fingers.size===2){
      const a=pair()
      fingers.set(event.pointerId,event)
      const b=pair()
      if(a.distance>2 && b.distance>2)zoom(b.distance/a.distance,a.x,a.y)
      pan(b.x-a.x,b.y-a.y)
      return
    }
    const dx=event.clientX-prev.clientX,dy=event.clientY-prev.clientY
    if(!mode && Math.hypot(dx,dy)<=switchDistance)return
    fingers.set(event.pointerId,event)
    if(!mode)start(canRotate()?'rotate':'pan')
    if(mode==='rotate'){
      const span=Math.max(1,width())
      turn(-dx*4.2/span,dy*2.5/span)
    }else pan(dx,dy)
  })
  function release(event){
    if(!fingers.delete(event.pointerId))return
    if(!fingers.size)stop()
  }
  for(const event of ['pointerup','pointercancel','lostpointercapture'])host.addEventListener(event,release)
  // Consume touch scrolling only during a gesture. Otherwise a fast drag may
  // start a browser fling which swallows the very next tap on a building.
  host.addEventListener('touchmove',event=>{
    if(mode && event.cancelable)event.preventDefault()
  },{passive:false})
  host.addEventListener('click',event=>{
    if(!moved || !event.detail || event.target.closest('.camera'))return
    event.preventDefault()
    event.stopPropagation()
  },true)
  host.addEventListener('dragstart',event=>event.preventDefault())
  host.addEventListener('wheel',event=>{
    if(event.target.closest('.camera')||!event.deltaY)return
    event.preventDefault()
    event.stopPropagation()
    const dy=event.deltaY*(event.deltaMode===0?1:20)
    zoom(Math.exp(-clamp(dy,-150,150)*(event.ctrlKey?.009:.0026)),event.clientX,event.clientY)
  },{passive:false})
  return stop
}