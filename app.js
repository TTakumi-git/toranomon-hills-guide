import {makeMap} from './map.js'
import {icon} from './icons.js'
const $=id=>document.getElementById(id)
document.querySelectorAll('[data-i]').forEach(el=>el.innerHTML=icon(el.dataset.i))
for(const key of ['auto','tone','voice']){
 const el=$(key),prop=key==='auto'?'checked':'value'
 try{
  const data=localStorage.getItem('th.'+key)
  if(data!==null&&(key==='auto'||[...el.options].some(o=>o.value===data)))el[prop]=key==='auto'?data==='true':data
 }catch{}
 el.onchange=()=>{
  try{localStorage.setItem('th.'+key,el[prop])}catch{}
  guideUI?.changed()
 }
}

const status=$('loadStatus')
const params=new URLSearchParams(location.search)
const direct=params.get('view')!=='map'&&(params.has('tower')||params.has('place')||params.get('view')==='sky')
if(direct)$('guideMap').hidden=true
const map=makeMap(id=>openGuide('spot',id),icon)
let explorer,guideUI,loadingViews,loadingGuide,request=0

function styles(){
  const link=document.createElement('link')
  link.rel='stylesheet'
  link.href='explore.css'
  return new Promise((resolve,reject)=>{
    link.onload=resolve
    link.onerror=()=>{link.remove();reject(Error('explore.css'))}
    document.querySelector('link[href="area.css"]').before(link)
  })
}
function loadViews(){
  loadingViews??=Promise.all([import('./explore.js'),styles()]).then(([module])=>{
    explorer=module.makeExplore({
      map,openGuide,
      onLeave(reset){cancelOpen();guideUI?.leaveView(reset)},
      onLocation(){guideUI?.update()},
      restoreGuide(query){
        if(query.has('spot')||query.has('course'))activate(true,ui=>ui.restoreGuide(query))
        else guideUI?.leaveView()
      }
    },$('guideMap').hidden?'':'map')
    if($('guideMap').hidden)explorer.restore()
    return explorer
  }).catch(error=>{loadingViews=null;throw error})
  return loadingViews
}
function loadGuide(){
  loadingGuide??=Promise.all([import('./guide.js'),loadViews()]).then(([module,views])=>{
    guideUI=module.makeGuide(map,views)
    return guideUI
  }).catch(error=>{loadingGuide=null;throw error})
  return loadingGuide
}
// A newer gesture or history entry always wins over an outstanding import.
function cancelOpen(){
  request++
  status.hidden=true
}
async function activate(guide,action){
  cancelOpen()
  const ready=guide?guideUI:explorer
  if(ready)return action(ready)
  const token=request
  const timer=setTimeout(()=>{
    if(token!==request)return
    status.textContent=guide?'音声ガイドを準備中…':'フロアガイドを準備中…'
    status.hidden=false
  },170)
  let loaded
  try{
    loaded=await (guide?loadGuide():loadViews())
  }catch(error){
    console.warn(error)
    if(token===request){
      if(!explorer)startMap()
      status.textContent='案内を読み込めません。再読み込みしてください。'
      status.hidden=false
    }
    return
  }finally{clearTimeout(timer)}
  if(token!==request)return
  status.hidden=true
  action(loaded)
}
function startMap(){
  $('guideMap').hidden=false
  document.title='エリアマップ｜虎ノ門ヒルズ 立体ガイド'
  map.resize()
}
function openGuide(mode,id){
  return activate(true,ui=>ui.open(mode,id))
}
for(const btn of document.querySelectorAll('[data-to]')){
  btn.onclick=()=>{
    $('menu').close()
    const target=btn.dataset.to
    if(target==='list')return openGuide('list')
    if(target==='map'&&!explorer){
      cancelOpen()
      map.reset()
      if($('guideMap').hidden)startMap()
      return
    }
    activate(false,views=>views.changeView(target))
  }
}
$('home').onclick=()=>{
  cancelOpen()
  if(explorer)explorer.home()
  else{
    map.reset(true)
    if($('guideMap').hidden)startMap()
  }
}
addEventListener('popstate',()=>activate(false,views=>views.restore()))
$('audioGuide').onclick=()=>openGuide('audio')
document.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>{
  const target=b.dataset.open
  if(target!=='menu')$('menu').close()
  if(target==='tours'||target==='settings')return openGuide(target)
  cancelOpen()
  guideUI?.silence()
  $(target).showModal()
})
document.querySelectorAll('dialog .x').forEach(b=>b.onclick=()=>b.closest('dialog').close())
document.addEventListener('keydown',e=>{if(e.key==='Escape')cancelOpen()})
window.addEventListener('pagehide',cancelOpen)
const times=[...$('daylight').children]
function setTime(time){
 if(!times.some(btn=>btn.dataset.time===time))time='night'
 document.body.dataset.time=time
 document.querySelector('meta[name=theme-color]').content=getComputedStyle(document.body).getPropertyValue('--haze').trim()
 for(const btn of times)btn.setAttribute('aria-pressed',String(btn.dataset.time===time))
 if(explorer)explorer.relight()
 else if(!$('guideMap').hidden)map.relight()
}
for(const btn of times)btn.onclick=()=>{
 setTime(btn.dataset.time)
 try{localStorage.setItem('th.time',btn.dataset.time)}catch{}
}
let preferred
try{preferred=localStorage.getItem('th.time')}catch{}
setTime(preferred)
if(direct)activate(false,()=>{})
else{
  startMap()
  if(params.has('spot')||params.has('course'))activate(true,ui=>ui.restoreGuide(params))
}
