import {makeOrbit} from './orbit.js'
import {bindCamera,clamp,zoomStep,maxZoom} from './view-controls.js'
import {icon} from './icons.js'
import {towers, building, levelOf, visits, scenePhotos, photoPath} from './floors.js'
import {anchors,aspects} from './anchors.js'

const $ = id => document.getElementById(id)
const pad = i => String(i).padStart(2,'0')
const reduce = matchMedia('(prefers-reduced-motion: reduce)')
const touchLayout = matchMedia('(orientation: portrait)')
const visual = $('skyVisual')
const root = $('explore')
const sceneIDs = Object.keys(visits)
const ease = 'cubic-bezier(.21,.77,.23,1)'
const outline = {
  station:'M4 34V4l4-1 6 .3L18 2l3 3v29M8 3l.8 23M14 3.3l-.7 23M18 2v32M3 34v-8h11v8M3 28h11M4 8l4-1 6 .3 4-1 3 3',
  mori:'M4 34V1Q13 9 16 9L21 7v27M4 1l17 6M8 6v22M12 8v21M16 9v19M3 28q2 5 19-1',
  business:'M4 29V10l5-4L21 9v20l2 5M4 29l-2 5M9 6v27'+[10,14,18,22,26,30].map(y=>'M4 '+(y+1)+'L9 '+y+'l12 1').join(''),
  residence:'M6 30V5l7-3 6 4v24l2 4M6 30l-2 4M13 2v32'+[6,9,12,15,18,21,24,27,30].map(y=>'M6 '+(y+1)+'L13 '+y+'l6 1').join(''),
  glass:'M2 34l3-18 15 9 3 9M5 16l6 18M4 23l3-2 14 7M3 28l6-2 6 2v6M15 30h9'
}
function towerIcon(id) {
  return '<svg class="miniTower" viewBox="0 0 25 36" aria-hidden="true"><path d="'+outline[id]+'M1 34h23"/></svg>'
}

// Swap only the requested image. The previous image stays in place while the
// new one is decoding. A later gesture can safely supersede an earlier request.
function changePhoto(container,id,direction=0,entering=false) {
  const path=photoPath(id,document.body.dataset.time)
  if(container.dataset.file===path)return
  container.dataset.file=path
  if(container.lastElementChild?.getAttribute('src')===path)return
  const img=new Image()
  img.alt=''
  img.draggable=false
  img.fetchPriority='high'
  if(container.id==='visitImage')img.style.objectPosition=scenePhotos[id].focus
  img.src=path
  if(container.id==='skyImage')img.style.borderImageSource='url("'+path+'")'
  if(entering){
    container.replaceChildren(img)
    return
  }
  const replace=()=>{
    if(container.dataset.file!==path)return
    const previous=container.lastElementChild
    if(!previous || reduce.matches){
      container.replaceChildren(img)
      return
    }
    container.replaceChildren(previous,img)
    const frames=direction ? [
      {clipPath:direction>0?'inset(100% 0 0)':'inset(0 0 100%)',transform:'scale(1.08)'},
      {clipPath:'inset(0 0 0)',transform:'scale(1)'}
    ] : [{opacity:0},{opacity:1}]
    img.animate(frames,{duration:direction?840:650,easing:ease}).onfinish=()=>previous.remove()
  }
  img.decode().then(replace,()=>{if(img.naturalWidth)replace()})
}

export function makeExplore({map,onLeave,onLocation,openGuide,restoreGuide}){
  let tower=towers[0],floor=levelOf(tower,tower.main),visitID='',visitPhoto='',view=''
  let drag,swiped=false
  let scale=1,panX=0,panY=0,planMode=false
  const orbit=makeOrbit($('liveFloor'),coords=>{
    if(view!=='floor')return
    for(const tag of $('landmarks').children){
      const pt=(coords || anchors[floor.model])[tag.dataset.anchor]
      if(!pt)continue
      tag.style.left=pt[0]+'%'
      tag.style.top=pt[1]+'%'
    }
    positionMarks()
  })
  let focusPoint=[0,0]
  const layers={sky:$('sky'),floor:$('floor'),visit:$('visit'),map:$('guideMap')}
  const animations=new Set()
  function motion(el,frames,duration,delay=0){
    if(reduce.matches)return
    const animation=el.animate(frames,{duration,delay,fill:'backwards',easing:ease})
    animations.add(animation)
    animation.onfinish=()=>animations.delete(animation)
  }
  function stopMotion(){
    for(const animation of animations)animation.cancel()
    animations.clear()
  }
  function fadeOut(layer,duration,delay=0){
    layer.hidden=false
    const end=layer.animate([{opacity:1},{opacity:1,offset:.71},{opacity:0}],{duration,delay})
    animations.add(end)
    end.onfinish=()=>{layer.hidden=true;animations.delete(end)}
  }
  function reveal(next,anchor){
    const prev=view
    if(prev===next)return prev
    drag=null
    stopMotion()
    const fromMap=prev==='map'
    const focus=fromMap?map.anchor(tower.id):null
    if(fromMap)map.cancel()
    if(prev==='floor'){stopCamera();orbit.stop();magnify(1)}
    if(prev)onLeave()
    $('menu').close()
    view=next
    document.body.dataset.view=next
    root.hidden=next==='map'
    for(const [key,el] of Object.entries(layers)){
      el.hidden=key!==next
      el.inert=key!==next
    }
    for(const btn of document.querySelectorAll('header nav [data-to]')){
      if(btn.dataset.to===(next==='visit'?'floor':next))btn.setAttribute('aria-current','page')
      else btn.removeAttribute('aria-current')
    }
    if(next==='map')map.resize()
    if(!prev || reduce.matches)return prev
    // Fly into the actual projected location, including any previous pan,
    // pitch or rotation. A direct floor shortcut passes through the exterior
    // without adding an artificial step to the browser history.
    if(fromMap){
      const [x,y]=focus
      const destX=innerWidth*(touchLayout.matches?.385:.218)
      const move='translate('+(destX-x)+'px,'+(innerHeight*.5-y)+'px)'
      const duration=next==='floor'?640:920
      fadeOut(layers.map,duration)
      layers.map.style.transformOrigin=x+'px '+y+'px'
      motion(layers.map,[{transform:'none'},{transform:move+' scale(3.7)'}],duration)
      for(const el of [$('areaIntro'),$('controls'),$('legend'),$('labels')]){
        motion(el,[{opacity:1},{opacity:0,offset:.28},{opacity:0}],duration)
      }
      if(next==='sky'){
        motion(layers.sky,[{opacity:0},{opacity:1}],550,280)
        for(const el of [$('hero'),$('floorTarget'),$('towerSelector')]){
          motion(el,[{opacity:0},{opacity:1}],450,590)
        }
        return prev
      }
      if(next==='floor'){
        layers.sky.hidden=false
        changePhoto($('skyImage'),tower.id,0,true)
        visual.classList.remove('transition')
        facade()
        motion(layers.sky,[{opacity:0},{opacity:1}],340,185)
      }
    }
    if((prev==='sky'||fromMap) && next==='floor'){
      const lead=fromMap?530:0
      fadeOut(layers.sky,1110,lead)
      const [x,y]=focusPoint
      const center='translate('+(innerWidth/2-x)+'px,'+(innerHeight/2-y)+'px)'
      visual.style.transformOrigin=x+'px '+y+'px'
      motion(visual,[{transform:'none'},{transform:center+' scale(4.15)'}],1140,lead)
      for(const el of [$('hero'),$('floorTarget'),$('towerSelector')]){
        motion(el,[{opacity:fromMap?0:1},{opacity:0,offset:.24},{opacity:0}],1110+lead)
      }
      motion($('floorBackdrop'),[{opacity:0},{opacity:1}],710,390+lead)
      for(const el of [document.querySelector('.floorHead'),$('floorDetails'),document.querySelector('#floor>.visualNote')]){
        motion(el,[{opacity:0,transform:'translateY(9px)'},{opacity:1,transform:'translateY(0)'}],520,650+lead)
      }
      motion($('modelControls'),[{opacity:0},{opacity:1}],520,650+lead)
      motion($('diorama'),[
        {transform:'translate(-20%,9%) scale(.56)',opacity:0},
        {transform:'translate(-5%,6%) scale(.8)',opacity:1,offset:.36},
        {transform:'translate(0,0) scale(1)'}
      ],1030,320+lead)
      motion($('landmarks'),[{opacity:0},{opacity:1}],450,960+lead)
      motion($('levelRail'),[{opacity:0,transform:'translateX(-20px)'},{opacity:1,transform:'none'}],610,630+lead)
    }else if(next==='visit'){
      if(prev==='floor' && anchor){
        fadeOut(layers.floor,800)
        const [x,y]=anchor
        const center='translate('+(innerWidth/2-x)+'px,'+(innerHeight/2-y)+'px)'
        motion(layers.floor,[{transformOrigin:x+'px '+y+'px',transform:'none'},{transformOrigin:x+'px '+y+'px',transform:center+' scale(3.65)'}],890)
        motion(layers.visit,[{opacity:0},{opacity:1}],600,195)
      }
      motion($('visitImage'),[{transform:'scale(1.12)'},{transform:'scale(1)'}],1070)
    }else if(next==='map'){
      const [x,y]=map.anchor(tower.id)
      layers.map.style.transformOrigin=x+'px '+y+'px'
      motion(layers.map,[{opacity:.25,transform:'scale(2.25)'},{opacity:1,transform:'none'}],750)
      for(const el of [$('areaIntro'),$('controls'),$('legend'),$('labels')])motion(el,[{opacity:0},{opacity:1}],380,300)
    }else if(next==='sky'){
      motion(visual,[{opacity:.3,transform:'scale(1.31)'},{opacity:1,transform:'scale(1)'}],810)
    }else{
      motion(layers[next],[{opacity:.2},{opacity:1}],480)
    }
    return prev
  }
  // The browser back button walks between scenes. Scrolling levels only
  // replaces the latest selection, so repeated wheel ticks do not trap users.
  function sync(replace=false) {
    const url=new URL(location.href)
    for(const k of ['tower','floor','place','view','spot','course'])url.searchParams.delete(k)
    if(view!=='map'){
      url.searchParams.set('tower',tower.id)
      if(view!=='sky')url.searchParams.set('floor',floor.id)
      if(view==='visit')url.searchParams.set('place',visitID)
    }
    const action=replace || url.href===location.href?'replaceState':'pushState'
    history[action]({level:floor.id},'',url)
    const heading=view==='map'?'エリアマップ':view==='visit'?visits[visitID][2]:view==='floor'?tower.name+' '+floor.id:tower.name
    document.title=heading+'｜虎ノ門ヒルズ 立体ガイド'
    onLocation()
  }
  function setLocation(id,level){
    tower=building(id)||towers[0]
    floor=levelOf(tower,level)
    $('chooseBuilding').value=tower.id
  }
  function focusHeading(el){
    if(document.activeElement===document.body || document.activeElement?.closest('[inert], [hidden], dialog:not([open])')){
      el.focus({preventScroll:true})
    }
  }

  // Calculate the actual crop of the full-bleed image. The SVG edge and
  // hotspot use the same transform even on tall phones and ultra-wide screens.
  let hoverLevels=[],hoverY
  function facade(){
    if(layers.sky.hidden)return
    const w=visual.clientWidth,h=visual.clientHeight
    if(!w || !h)return
    const tall=touchLayout.matches
    const {width:iw,height:ih}=$('facade').viewBox.baseVal
    const aspect=iw/ih
    const [west,roof,east,base]=tower.bounds
    const glass=tower.id==='glass'
    const thick=glass?20:14
    // Follow the actual folds of the glass and the setbacks of each podium.
    const points=floor.facade
    const d='M'+points.join('L')
    const bottom=points.map(([x,y])=>[x,y+thick]).reverse()
    $('highlight').setAttribute('d',d+'L'+bottom.join('L')+'Z')
    $('rim').setAttribute('d',d)
    function middle({facade:line}){
      const x=(line[0][0]+line.at(-1)[0])/2
      const i=line.findIndex(([u])=>u>=x)
      const [a,b]=line[i-1],[c,d]=line[i]
      return [x/iw,(b+(x-a)*(d-b)/(c-a)+thick/2)/ih]
    }
    const [focus,fraction]=middle(floor)
    const card=$('floorCard')
    const edge=tall?document.querySelector('.towerMeta').offsetTop:$('towerSelector').offsetTop
    const limit=edge-(tall?card.offsetHeight/2+13:20)
    // Keep the roof in view when the lower storeys move above the controls.
    const headerHeight=document.querySelector('header').offsetHeight
    const titleBottom=$('city').offsetTop+$('city').offsetHeight
    const topMargin=tall
      ? Math.max(h*(glass?.275:.24),titleBottom+10-(limit-titleBottom)*roof/base)
      : Math.max(0,headerHeight-limit*roof/ih+(h<=550?3:-17),glass?(limit-w/aspect)*.62:0)
    const available=h-topMargin
    const fullHeight=Math.min(available,(limit-topMargin)*ih/base)
    const heightFor=low=>glass
      ? Math.min(fullHeight,(tall?w/.56:w)/aspect)
      : available+(fullHeight-available)*low
    const lower=clamp((fraction-.57)*4,0,1)
    const height=heightFor(lower),width=height*aspect
    const top=Math.min(topMargin,limit-height*fraction)
    const rightEdge=points.at(-1)[0]/iw
    const desktopLeft=span=>clamp(w*(w/h<1.26?.231:.218)-span*.218,Math.min(0,w-span),0)
    let left=desktopLeft(width)
    if(tall){
      // Leave a gap beside the photo for the floor card on narrow phones.
      const fit=w-card.offsetWidth-23-width*rightEdge
      const offset=glass?w*.45-width*.285:Math.max(10-width*west/iw,Math.min(fit,w*.385-width*.218))
      left=clamp(offset,Math.min(0,w-width),0)
    }
    visual.style.cssText='--photo-w:'+width+'px;--photo-h:'+height+'px;--photo-x:'+left+'px;--photo-y:'+top+'px'
    // Keep the same skyline treatment throughout a zoom across the window width.
    visual.classList.toggle('wide',heightFor(1)*aspect<w)
    visual.classList.toggle('inset',!tall && top>0)
    visual.classList.toggle('lifted',top+height<h-1)
    visual.classList.toggle('lower',lower>.5)
    const fx=left+width*focus
    const fy=top+height*fraction
    focusPoint=[fx,fy]
    const hit=$('touchTower')
    // Hold the desktop hit area steady as the camera moves. A user moving
    // towards the badge can otherwise leave the shrinking building mid-drag.
    const hitHeight=heightFor(0),hitTop=topMargin
    const hitWidth=tall?width:heightFor(clamp((middle(tower.floors[0])[1]-.57)*4,0,1))*aspect
    const hitLeft=tall?left:desktopLeft(hitWidth)
    hit.style.left=hitLeft+hitWidth*west/iw+'px'
    const start=Math.max(headerHeight,hitTop+hitHeight*roof/ih)
    const end=Math.min(edge,hitTop+hitHeight*base/ih)
    hit.style.top=start+'px'
    hit.style.width=hitWidth*(east-west)/iw+'px'
    hit.style.height=Math.max(0,end-start)+'px'
    const n=tower.floors.length
    const gap=clamp((end-start)/n*.69,0,34)
    hoverLevels=[]
    for(const [i,f] of tower.floors.entries()){
      const [,ratio]=middle(f)
      const low=clamp((ratio-.57)*4,0,1)
      const size=heightFor(low)
      const py=topMargin+size*ratio
      hoverLevels.push(clamp(py,i?hoverLevels[i-1]+gap:start+gap/2,end-gap*(n-i-.5)))
    }
    const target=$('floorTarget')
    const right=left+width*rightEdge
    const hero=$('hero').getBoundingClientRect()
    const belowTitle=hero.bottom+card.offsetHeight/2+9
    const lastY=edge-card.offsetHeight/2-9
    const deck=glass && fraction>.6 && belowTitle<=lastY
    const maxX=tall||deck?w-14:hero.left-13
    const x=clamp(right+w*.037,14,maxX-card.offsetWidth)
    const minY=tall||deck?belowTitle:headerHeight+card.offsetHeight/2+6
    const py=clamp(tall&&deck?fy+card.offsetHeight:fy,minY,lastY)
    const px=clamp(fx,10,x-20),by=fy
    target.style.left=x+'px'
    target.style.top=py+'px'
    const line=$('beacon')
    line.style.width=Math.hypot(x-px,py-by)+'px'
    line.style.transform='rotate('+Math.atan2(py-by,x-px)+'rad)'
    visual.style.transformOrigin=fx+'px '+fy+'px'
  }
  function skyLevel(){
    $('levelNumber').textContent=floor.id
    $('levelName').textContent=floor.name
    $('chooseLevel').setAttribute('aria-label',floor.id+' '+floor.name+'の立体図を開く')
    $('above').disabled=floor===tower.floors[0]
    $('below').disabled=floor===tower.floors.at(-1)
    facade()
  }
  function showSky(id=tower.id,level=floor.id,replace=false){
    setLocation(id,level)
    const prev=reveal('sky')
    changePhoto($('skyImage'),tower.id,0,prev!=='sky')
    $('currentBuilding').textContent=tower.name
    $('towerStats').textContent=tower.id==='glass'?'B2F – 4F':'地上'+tower.stats[0].slice(0,-1)+'階　/　'+tower.stats[1]
    $('towerProgress').textContent=pad(towers.indexOf(tower)+1)+'  /  '+pad(towers.length)
    for(const btn of $('buildingTabs').children){
      btn.setAttribute('aria-pressed',String(btn.dataset.tower===tower.id))
    }
    if(prev==='sky')motion($('currentBuilding'),[{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'none'}],420)
    visual.classList.remove('transition')
    skyLevel()
    sync(replace || prev==='sky')
    if(prev && prev!=='sky')focusHeading($('city'))
  }

  function markButton(mark){
    const btn=document.createElement(mark.map?'a':'button')
    const [x,y]=anchors[floor.model][mark.anchor]
    btn.style.left=x+'%'
    btn.style.top=y+'%'
    const action=mark.scene?'scene':mark.spot?'map':mark.tower?'floor':'official'
    btn.className='place '+action
    btn.dataset.anchor=mark.anchor
    const label=document.createElement('span')
    label.textContent=mark.title
    label.innerHTML+=icon(mark.map?'out':mark.scene?'forward':mark.spot?'wave':'arrow')
    if(mark.map){
      btn.href=floor.url
      btn.target='_blank'
      btn.rel='noopener'
    }else if(mark.scene)btn.onclick=()=>see(mark.scene)
    else if(mark.spot)btn.onclick=()=>openGuide('spot',mark.spot)
    else btn.onclick=()=>goFloor(mark.tower,mark.level)
    btn.append(label)
    return btn
  }
  function magnify(next,x,y){
    const box=$('exhibit')
    const old=scale
    const limit=planMode?5:maxZoom
    scale=next<1.001?1:clamp(next,1,limit)
    const zoomed=scale>1
    box.classList.toggle('large',zoomed)
    $('orbitHelp').textContent=zoomed?'ドラッグで移動':planMode?'拡大して区画を確認':'ドラッグで回転'
    $('expandModel').disabled=scale===limit
    $('shrinkModel').disabled=!zoomed
    if(!zoomed){slide(0,0);return}
    const area=box.getBoundingClientRect(),model=$('diorama')
    const px=x==null?0:x-area.left-model.offsetLeft-model.offsetWidth/2
    const py=y==null?0:y-area.top-model.offsetTop-model.offsetHeight/2
    slide(px+(panX-px)*scale/old,py+(panY-py)*scale/old)
  }
  function slide(x,y){
    const model=$('diorama')
    const box=$('exhibit')
    const cx=model.offsetLeft+model.offsetWidth/2,cy=model.offsetTop+model.offsetHeight/2
    const dx=Math.max(0,model.offsetWidth*scale/2-cx+24)
    const dy=Math.max(0,model.offsetHeight*scale/2-cy+26)
    panX=clamp(x,-dx,dx)
    panY=clamp(y,-dy,dy)
    model.style.transform='translate('+panX+'px,'+panY+'px) scale('+scale+')'
    model.style.setProperty('--cancel-scale',1/scale)
    positionMarks()
  }
  function positionMarks(){
    // Fit captions around the projected anchors without covering neighbouring
    // destinations or the zoom and orbit buttons. Only captions are moved.
    if(view!=='floor'||planMode)return
    const model=$('diorama'), box=$('exhibit')
    const w=box.clientWidth,h=box.clientHeight
    const control=$('modelControls').getBoundingClientRect()
    const area=box.getBoundingClientRect()
    const occupied=[{x:control.left-area.left,y:control.top-area.top,w:control.width,h:control.height}]
    const marks=[...$('landmarks').children].map(tag=>({
      tag,
      x:model.offsetLeft+model.offsetWidth/2+panX+(parseFloat(tag.style.left)/100-.5)*model.offsetWidth*scale,
      y:model.offsetTop+model.offsetHeight/2+panY+(parseFloat(tag.style.top)/100-.5)*model.offsetHeight*scale
    })).sort((a,b)=>a.y-b.y)
    for(const {tag,x,y} of marks){
      tag.hidden=x<0||x>w||y<0||y>h
      if(tag.hidden)continue
      const label=tag.firstElementChild
      const tw=label.offsetWidth, th=label.offsetHeight
      const gap=clamp(h*.083,22,58)
      let best=Infinity,left,top
      for(const py of [y-th-gap,y+gap,y-th-14,y+14,4,h-th-4,y-th/2]){
        for(const px of [x-tw/2,x-tw+11,x-11,x-tw-16,x+16,5,w-tw-5]){
          const a=clamp(px,5,w-tw-5), b=clamp(py,4,h-th-4)
          const overlaps=occupied.some(r=>a+tw>r.x-5&&r.x+r.w>a-5&&b+th>r.y-5&&r.y+r.h>b-5)
          const hidesDot=marks.some(p=>p.x>a-11&&p.x<a+tw+11&&p.y>b-11&&p.y<b+th+11)
          const score=(overlaps?10000:0)+(hidesDot?500:0)+Math.abs(a+tw/2-x)+
            Math.abs(Math.abs(b+th/2-y)-gap-th/2)+(b>y?12:0)
          if(score<best){best=score;left=a;top=b}
        }
      }
      occupied.push({x:left,y:top,w:tw,h:th})
      tag.style.setProperty('--sx',(left-x)+'px')
      tag.style.setProperty('--sy',(top-y)+'px')
      const tx=clamp(x,left+5,left+tw-5)-x,ty=clamp(y,top+4,top+th-4)-y
      tag.style.setProperty('--line-height',Math.hypot(tx,ty)+'px')
      tag.style.setProperty('--angle',Math.atan2(tx,-ty)+'rad')
    }
  }
  function revealLevel(){
    const rail=$('levelRail')
    const current=rail.querySelector('[aria-pressed=true]')
    if(!current)return
    if(rail.scrollWidth>rail.clientWidth){
      rail.scrollLeft=current.offsetLeft-(rail.clientWidth-current.offsetWidth)/2
    }else if(current.offsetTop<rail.scrollTop || current.offsetTop+current.offsetHeight>rail.scrollTop+rail.clientHeight){
      rail.scrollTop=current.offsetTop-(rail.clientHeight-current.offsetHeight)/2
    }
  }
  function buildRail(){
    const rail=$('levelRail')
    rail.replaceChildren()
    for(const f of tower.floors){
      const btn=document.createElement('button')
      btn.dataset.level=f.id
      btn.innerHTML='<b>'+f.id+'</b><span>'+f.name+'</span>'+icon('arrow')
      btn.setAttribute('aria-label',f.id+' '+f.name)
      btn.onclick=()=>goFloor(tower.id,f.id,true)
      rail.append(btn)
    }
  }
  function displayFloor(intro=false,delay=0){
    const img=$('cutaway'),mode=$('floorPlan'),model=$('diorama')
    const suffix=planMode?'.svg':'.webp'
    const src='models/'+floor.model+suffix
    model.style.setProperty('--aspect',aspects[floor.model][Number(planMode)])
    model.classList.toggle('plan',planMode)
    $('landmarks').hidden=planMode
    mode.setAttribute('aria-pressed',String(planMode))
    mode.textContent=planMode?'3D':'2D'
    mode.title=planMode?'立体図を表示':'平面図を表示'
    if(img.getAttribute('src')!==src)img.src=src
    img.alt=tower.name+' '+floor.id+' '+floor.name+(planMode?'の平面図':'の立体図')
    if(planMode){
      orbit.stop()
      $('orbitHelp').hidden=false
    }else orbit.load(floor.model,intro,delay)
    magnify(1)
  }
  $('floorPlan').onclick=()=>{
    stopCamera()
    planMode=!planMode
    displayFloor()
  }
  function goFloor(id=tower.id,level=floor.id,replace=false){
    const old=tower
    stopCamera()
    setLocation(id,level)
    const prev=reveal('floor')
    $('floorBuilding').textContent=tower.name
    if(tower!==old || !$('levelRail').childElementCount || prev!=='floor')buildRail()
    const rail=$('levelRail')
    for(const btn of rail.children){
      btn.setAttribute('aria-pressed',String(btn.dataset.level===floor.id))
    }
    revealLevel()
    const img=$('cutaway')
    if(prev!=='floor')planMode=false
    $('floorTitle').innerHTML='<span>'+floor.id+'</span>'+floor.name
    $('floorInfo').textContent=floor.description
    $('officialMap').href=floor.url
    const officialTitle=floor.url.includes('.pdf')?'公式フロア図（PDF）':floor.access?'公式アクセス案内':'公式フロアマップ'
    $('officialMap').innerHTML=officialTitle+icon('out')
    const first=floor.marks[0]
    const action=$('seePlace')
    action.hidden=!!first.map
    action.innerHTML=(first.scene?'スポットを見る':first.spot?'音声ガイド':first.title)+'<span>'+icon('forward')+'</span>'
    action.onclick=()=>$('landmarks').firstElementChild.click()
    $('landmarks').replaceChildren(...floor.marks.map(markButton))
    displayFloor(prev==='sky'||prev==='map',prev==='map'?530:0)
    if(prev==='floor'){
      motion(img,[{opacity:.18,transform:'translateY(5%) scale(.96)'},{opacity:1,transform:'none'}],500)
      motion($('landmarks'),[{opacity:0},{opacity:1}],330,120)
      motion($('floorDetails'),[{opacity:.3},{opacity:1}],320)
    }
    sync(replace)
    if(prev && prev!=='floor')focusHeading($('floorTitle'))
  }
  function see(key,direction=0,replace=false){
    const target=floor.marks.find(m=>m.scene===key)
    const tag=target && [...$('landmarks').children].find(b=>b.dataset.anchor===target.anchor)
    const rect=tag?.getBoundingClientRect()
    const pos=rect && rect.width ? [rect.x+rect.width/2,rect.y+rect.height/2] : null
    const prev=reveal('visit',pos)
    const [towerID,level,title,point]=visits[key]
    if(!target)setLocation(towerID,level)
    visitID=key
    visitPhoto=target?.photo || key
    const {text,source,credit}=scenePhotos[visitPhoto]
    changePhoto($('visitImage'),visitPhoto,direction,prev!=='visit')
    $('visitTitle').textContent=title
    $('visitLevel').textContent=tower.name+'　/　'+floor.id
    $('visitText').textContent=text
    $('visitSource').href=source
    $('visitSource').textContent=title+'の参考写真を見る（'+credit+'）'
    $('visitGuide').onclick=()=>openGuide('spot',point)
    $('visitCount').innerHTML=pad(sceneIDs.indexOf(key)+1)+'<span></span>'+pad(sceneIDs.length)
    motion($('visitContent'),[{opacity:0,transform:'translateY(16px)'},{opacity:1,transform:'none'}],520,direction?310:420)
    sync(replace||prev==='visit')
    if(prev && prev!=='visit')focusHeading($('visitTitle'))
  }

  function showMap(replace=false){
    const prev=reveal('map')
    if(!replace)sync(prev==='map')
    else document.title='エリアマップ｜虎ノ門ヒルズ 立体ガイド'
    if(prev&&prev!=='map')focusHeading($('areaTitle'))
  }
  function relight(){
    if(view==='map')map.relight()
    if(view==='sky')changePhoto($('skyImage'),tower.id)
    if(view==='visit')changePhoto($('visitImage'),visitPhoto)
    if(view==='floor')orbit.relight()
  }
  function changeTower(delta){
    const i=(towers.indexOf(tower)+delta+towers.length)%towers.length
    const next=towers[i]
    if(view==='sky')showSky(next.id,next.main)
    else goFloor(next.id,next.main,true)
  }
  function shift(delta){
    if(view==='visit'){
      const n=sceneIDs.length
      see(sceneIDs[(sceneIDs.indexOf(visitID)+n+delta)%n],delta)
    }else if(view==='sky' || view==='floor'){
      const levels=tower.floors
      const next=levels[clamp(levels.indexOf(floor)+delta,0,levels.length-1)]
      if(next===floor)return
      if(view==='floor'){
        const inRail=$('levelRail').contains(document.activeElement)
        goFloor(tower.id,next.id,true)
        if(inRail)$('levelRail').querySelector('[aria-pressed=true]').focus({preventScroll:true})
      }
      else{
        floor=next
        visual.classList.add('transition')
        skyLevel()
        history.replaceState({level:floor.id},'')
        onLocation()
      }
    }
  }
  for(const t of towers){
    const btn=document.createElement('button')
    btn.dataset.tower=t.id
    btn.innerHTML=towerIcon(t.id)+'<span>'+t.name+'</span>'
    btn.onclick=()=>showSky(t.id,t.main)
    $('buildingTabs').append(btn)
    const item=document.createElement('button')
    item.dataset.building=t.id
    item.innerHTML='<b>'+pad(towers.indexOf(t)+1)+'</b>'+towerIcon(t.id)+t.name+icon('wave')
    item.setAttribute('aria-label',t.name+'の音声ガイドを開く')
    item.setAttribute('aria-controls','guidePanel')
    item.onclick=()=>openGuide('spot',t.id)
    item.onpointerenter=item.onfocus=()=>map.highlight(t.id)
    item.onpointerleave=item.onblur=()=>map.highlight('')
    $('areaTowers').append(item)
    $('chooseBuilding').add(new Option(t.name,t.id))
  }
  for(const btn of document.querySelectorAll('[data-to]')){
    btn.onclick=()=>{
      $('menu').close()
      const target=btn.dataset.to
      if(target===view&&view!=='map')return
      if(target==='sky')showSky()
      else if(target==='floor')goFloor()
      else if(target==='map'){
        if(view==='map'){onLeave(true);map.reset()}
        showMap()
      }
      else openGuide(target)
    }
  }
  $('home').onclick=()=>{
    onLeave(true)
    setLocation(towers[0].id,towers[0].main)
    map.reset(true)
    showMap()
  }
  $('chooseBuilding').onchange=e=>changeTower(towers.indexOf(building(e.target.value))-towers.indexOf(tower))
  $('above').onclick=()=>shift(-1)
  $('below').onclick=()=>shift(1)
  $('prevTower').onclick=()=>changeTower(-1)
  $('nextTower').onclick=()=>changeTower(1)
  $('prevVisit').onclick=()=>shift(-1)
  $('nextVisit').onclick=()=>shift(1)
  $('backFloor').onclick=()=>goFloor()
  $('expandModel').onclick=()=>magnify(scale*zoomStep)
  $('shrinkModel').onclick=()=>magnify(scale/zoomStep)
  $('homeAngle').onclick=()=>{magnify(1);orbit.reset()}
  const stopCamera=bindCamera($('exhibit'),{
    width:()=>$('diorama').offsetWidth,
    canRotate:()=>!planMode&&scale===1&&orbit.ready,
    begin:mode=>{if(mode==='rotate')orbit.begin()},
    turn:(x,y)=>{if(orbit.ready)orbit.move(x,y)},
    pan:(x,y)=>{if(scale>1)slide(panX+x,panY+y)},
    zoom:(factor,x,y)=>magnify(scale*factor,x,y),
    finish:mode=>{if(mode==='rotate'&&orbit.ready)orbit.finish()}
  })
  $('touchTower').onclick=()=>goFloor()
  // Keep a fast swipe from starting a browser fling that eats the next tap.
  layers.sky.addEventListener('touchmove',e=>{
    if(swiped && e.touches.length===1 && e.cancelable)e.preventDefault()
  },{passive:false})
  // A touch drag can still synthesize a click on the building or floor number.
  layers.sky.addEventListener('click',e=>{
    if(!swiped || !e.detail || !e.target.closest('#touchTower,#chooseLevel'))return
    e.preventDefault()
    e.stopPropagation()
  },true)

  let lastWheel=0,total=0
  root.addEventListener('wheel',e=>{
    if(e.ctrlKey||Math.abs(e.deltaY)<Math.abs(e.deltaX) || e.target.closest('#levelRail,select,#exhibit') || scale>1)return
    const now=performance.now()
    if(now-lastWheel<(view==='visit'?820:216))return
    total+=e.deltaY*(e.deltaMode===0?1:22)
    if(Math.abs(total)<17)return
    shift(Math.sign(total))
    total=0
    lastWheel=now
  },{passive:true})
  $('touchTower').onpointerenter=e=>{hoverY=e.clientY}
  $('touchTower').onpointermove=e=>{
    if(e.pointerType!=='mouse' || e.buttons || view!=='sky')return
    // Moving horizontally towards the card should keep the chosen floor.
    if(performance.now()-lastWheel<390 || Math.abs(e.movementX)>Math.abs(e.movementY)*1.6){
      hoverY=e.clientY
      return
    }
    if(Math.abs(e.clientY-hoverY)<5)return
    hoverY=e.clientY
    const distance=y=>Math.abs(y-e.clientY)
    const i=hoverLevels.reduce((best,y,j)=>distance(y)<distance(hoverLevels[best])?j:best,0)
    shift(i-tower.floors.indexOf(floor))
  }

  root.addEventListener('pointerdown',e=>{
    if(!e.isPrimary){
      if(drag?.towerTouch){drag=null;swiped=true}
      return
    }
    if(e.button!==0)return
    swiped=false
    const towerTouch=view==='sky' && e.pointerType==='touch' && e.target.closest('#skyVisual,#chooseLevel')
    if(!towerTouch && e.target.closest('a,button,select,#levelRail,#exhibit'))return
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,towerTouch}
    if(towerTouch)e.target.setPointerCapture(e.pointerId)
  })
  function cancelSwipe(e){
    if(e.pointerId===drag?.id)drag=null
  }
  root.addEventListener('pointercancel',cancelSwipe)
  root.addEventListener('lostpointercapture',cancelSwipe)
  function swipe(e){
    const start=drag
    if(e.pointerId!==start?.id)return
    const end=e.type==='pointerup'
    if(end)drag=null
    const dx=e.clientX-start.x,dy=e.clientY-start.y
    const ax=Math.abs(dx),ay=Math.abs(dy)
    if(start.towerTouch){
      // Lock the first clear direction. Update the floor while the finger
      // is down and consume the gesture so release cannot advance it twice.
      if(Math.max(ax,ay)>10)swiped=true
      if(Math.max(ax,ay)<24)return
      if(ax>ay*1.2)start.horizontal=true
      if(!start.horizontal){
        if(ay<=ax*1.2)return
        drag=null
        shift(dy>0?-1:1)
        return
      }
    }
    const horizontal=start.horizontal || ax>ay
    if(!end || (horizontal?ax:ay)<42)return
    swiped=true
    e.preventDefault()
    if(horizontal && view!=='visit')changeTower(dx>0?-1:1)
    else shift((horizontal?dx:dy)>0?-1:1)
  }
  root.addEventListener('pointermove',swipe)
  root.addEventListener('pointerup',swipe)
  document.addEventListener('keydown',e=>{
    if(e.defaultPrevented||view==='map'||e.metaKey || e.ctrlKey || e.altKey || e.target.closest('select,input,dialog,aside') || document.querySelector('dialog[open]'))return
    switch(e.key){
      case 'ArrowUp': shift(-1);break
      case 'ArrowDown': shift(1);break
      case 'ArrowLeft': view==='visit'?shift(-1):changeTower(-1);break
      case 'ArrowRight': view==='visit'?shift(1):changeTower(1);break
      case 'Escape': if(scale>1)magnify(1);else if(view==='floor'&&planMode)$('floorPlan').click();else if(view==='visit')goFloor();else if(view==='floor')showSky();else showMap();break
      case 'Enter': if(view==='sky'&&!e.target.closest('button,a'))goFloor();else return;break
      default:return
    }
    e.preventDefault()
  })
  new ResizeObserver(()=>{
    if(view==='sky')facade()
    if(view==='floor'){slide(panX,panY);revealLevel()}
  }).observe(root)
  new ResizeObserver(positionMarks).observe($('modelControls'))
  function restore(){
    const q=new URLSearchParams(location.search)
    const id=q.get('tower'),level=q.get('floor')?.toUpperCase()
    if(q.get('view')==='map'||(!building(id)&&!sceneIDs.includes(q.get('place'))&&q.get('view')!=='sky')){
      showMap(true)
      restoreGuide(q)
    }else if(sceneIDs.includes(q.get('place'))){
      setLocation(id,level)
      see(q.get('place'),0,true)
    }else if(building(id) && level)goFloor(id,level,true)
    else showSky(id,history.state?.level || '',true)
  }
  addEventListener('popstate',restore)
  return {
    showSky,goFloor,restore,relight,
    get context(){return {view,tower,floor,spot:view==='visit'?visits[visitID][3]:null}}
  }
}
