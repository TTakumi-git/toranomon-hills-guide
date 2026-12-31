import {makeExplore} from './explore.js'
import {building,describeFloor,floorForSpot,visits} from './floors.js'
import {makeMap} from './map.js'
import {icon} from './icons.js'
import {find,lookup,semanticResult} from './query.js'
import {makeRewrite} from './rewrite.js'
const $=id=>document.getElementById(id)
const panel=$('guidePanel')
document.querySelectorAll('[data-i]').forEach(el=>el.innerHTML=icon(el.dataset.i))
document.querySelectorAll('.waveBars').forEach(el=>{
 ;[3,6,10,18,10,24,33,16,7,17,30,49,27,13,21].forEach((n,i)=>{
  const b=document.createElement('b')
  b.style.cssText='height:'+n+'px;opacity:'+(.34+i*.043)
  el.append(b)
 })
})
for(const key of ['auto','tone','voice']){
 const el=$(key),prop=key==='auto'?'checked':'value'
 try{
  const data=localStorage.getItem('th.'+key)
  if(data!==null&&(key==='auto'||[...el.options].some(o=>o.value===data)))el[prop]=key==='auto'?data==='true':data
 }catch{}
 el.onchange=()=>{
  try{localStorage.setItem('th.'+key,el[prop])}catch{}
  stop();voice.resume()
 }
}
let current=null,question='',playing=null,lastText=''
const note=s=>$('note').textContent=s
const map=makeMap(id=>show(lookup(id)),icon)
const search=makeSearch({docs:guide.documents,names:points.map(p=>p.name),report:s=>$('searchStatus').textContent=s,waiting:note})
const narration=makeNarration({player:$('player'),status:$('ttsStatus'),timing:()=>{},continuous:()=>voice.continuous})
const voice=makeVoiceInput({ask,silence:stop,note,prime:narration.prime,prepareSearch:()=>{},started:()=>note('')})
function stop(){
 search.cancel()
 narration.stop()
 $('player').hidden=true
 if(playing){
   playing.innerHTML=playing.dataset.original
   playing=null
   updateMiniPlayer()
 }
 note('')
}
function speak(text,btn){
 const same=btn===playing
 stop()
 if(same){voice.resume();return}
 voice.pause()
 playing=btn
 btn.dataset.original=btn.innerHTML
 btn.innerHTML=icon('stop')+'停止'
 updateMiniPlayer()
 function finish(message=''){
   stop()
   if(message){
    foldGuide(false)
    if($('settings').open)$('ttsStatus').textContent=message
    else if($('rewrite').open)$('rewriteStatus').textContent=message
    else note(message)
   }
   voice.resume()
 }
 narration.play({text,voice:$('voice').value,tone:$('tone').value,
  playing:note,done:finish,error:finish,unavailable:()=>finish('音声が利用できません。'),
  controls:()=>{foldGuide(false);$('player').hidden=false;note('再生ボタンを押してください。')}})
}
const rewrite=makeRewrite(speak,stop)
const symbols={'食事・買い物':'food','見どころ':'leaf','タワー':'tower','館内設備':'layers','アクセス':'train','宿泊':'tower'}
const symbol=type=>'<span class="sym '+type+'">'+icon(type)+'</span>'
const arrow='<i class="arrow">'+icon('arrow')+'</i>'
function questions(){
 $('questions').replaceChildren()
 const list=current?current.related.map(id=>[id,lookup(id).name]):[
  ['alley','虎ノ門横丁はどこ？'],['oval','緑のある場所は？'],['metro','最寄り駅は？']
 ]
 $('suggestions').querySelector('h3').textContent=current?'関連スポット':'よくある質問'
 for(const [id,label] of list){
  const p=lookup(id),btn=document.createElement('button')
  btn.innerHTML=symbol(symbols[p.category])+label+arrow
  btn.onclick=()=>show(p,current?'':label)
  $('questions').append(btn)
 }
}
function openDirectory(){
 voice.stop();stop()
 populate()
 $('directory').showModal()
}
$('guideDirectory').onclick=openDirectory
function populate(category='すべて'){
 $('filters').replaceChildren()
 for(const type of ['すべて',...new Set(points.map(p=>p.category))]){
  const btn=document.createElement('button')
  btn.textContent=type
  btn.classList.toggle('on',type===category)
  btn.setAttribute('aria-pressed',String(type===category))
  btn.onclick=()=>populate(type)
  $('filters').append(btn)
 }
 $('entries').replaceChildren()
 for(const p of points.filter(p=>category==='すべて'||p.category===category)){
  const btn=document.createElement('button')
  btn.innerHTML=symbol(symbols[p.category])+'<span>'+p.name+'<small>'+locationLabel(p)+'</small></span>'+arrow
  btn.onclick=()=>{$('directory').close();show(p)}
  $('entries').append(btn)
 }
 $('entries').scrollTop=0
}
function locationLabel(p){
 return p.loc<=5?'0'+p.loc+'　'+p.category:[guide.towers[p.tower],p.floor].filter(Boolean).join('  ')
}
const tours=[
 {title:'芝生とアートを巡る',symbol:'leaf',stops:['metro','deck','oval','roots']},
 {title:'駅直結のグルメと買い物',symbol:'food',stops:['metro','atrium','market','shopping','cafe']},
 {title:'デッキを歩いて横丁へ',symbol:'bridge',stops:['metro','station','deck','books','business','alley']}
]
let tour,step
function start(t,i=0,play=true){
 tour=t
 step=i
 $('tours').close()
 show(lookup(t.stops[i]),'',play,false,true)
}
function drawTour(){
 const el=$('tour')
 el.hidden=!tour
 panel.classList.toggle('touring',!!tour)
 if(!tour)return
 const last=step===tour.stops.length-1
 el.innerHTML='<span>'+tour.title+'　'+(step+1)+' / '+tour.stops.length+'</span>'+
 '<div><button id="exitTour">コース終了</button><button id="previous">前へ</button>'+
 '<button id="next">'+(last?'別のコース':'次へ')+icon('arrow')+'</button></div>'
 $('previous').disabled=!step
 $('previous').onclick=()=>start(tour,step-1)
 $('next').onclick=()=>last?openTours():start(tour,step+1)
 $('exitTour').onclick=clearAnswer
}
function openTours(){
 stop();voice.stop();$('tours').showModal()
}
for(const t of tours){
 const button=document.createElement('button')
 button.innerHTML=symbol(t.symbol)+'<span>'+t.title+'<small>'+t.stops.map(id=>lookup(id).name).join(' → ')+'</small></span>'+arrow
 button.onclick=()=>start(t)
 $('tourList').append(button)
}
// An answer is a layer on the current view. Only the map has shareable
// spot/course links. Questions elsewhere never rewrite a tower, floor or place.
function guideUrl(id){
 if(document.body.dataset.view!=='map')return
 const url=new URL(location.href)
 const params=url.searchParams
 if(id)params.delete('view')
 if(tour)params.set('course',String(tours.indexOf(tour)+1))
 else params.delete('course')
 if(id&&lookup(id))params.set('spot',id)
 else params.delete('spot')
 history.replaceState(history.state,'',url)
}

// Keep playback within reach while leaving the diagram free to explore.
// A microphone session must always keep its recording UI visible.
function updateMiniPlayer(){
 const btn=$('miniPlay'),active=!!playing&&playing===$('listen')
 btn.innerHTML=icon(active?'stop':'play')
 btn.title=active?'読み上げを停止':'案内を聞く'
 btn.setAttribute('aria-label',btn.title)
}
function foldGuide(fold){
 if(fold && (!current||voice.active))return
 if(fold===panel.classList.contains('folded'))return
 panel.classList.toggle('folded',fold)
 $('guideTitle').textContent=fold?(current.spoken?current.floor+' ':'')+current.name:'音声ガイド'
 const btn=$('foldGuide')
 btn.title=fold?'音声ガイドを広げる':'音声ガイドをたたむ'
 btn.setAttribute('aria-label',btn.title)
 btn.setAttribute('aria-expanded',String(!fold))
 panel.scrollTop=0
}
$('foldGuide').onclick=()=>foldGuide(!panel.classList.contains('folded'))
$('miniPlay').onclick=()=>speak(lastText,$('listen'))
let opener
function revealPanel(){
 foldGuide(false)
 if(!panel.hidden)return
 opener=document.activeElement
 panel.hidden=false
 $('audioGuide').setAttribute('aria-expanded','true')
 panel.scrollTop=0
}
function closeGuide(focus=true){
 if(panel.hidden)return
 panel.hidden=true
 const target=opener?.isConnected&&opener!==document.body&&opener.offsetWidth&&!opener.closest('[inert]')?opener:$('audioGuide')
 $('audioGuide').setAttribute('aria-expanded','false')
 clearAnswer()
 if(focus)target.focus({preventScroll:true})
}
function leaveView(reset=false){
 // Only a deliberately minimized player follows the visitor to a new view.
 // Never take an open microphone into another screen.
 if(!reset&&panel.classList.contains('folded')&&playing&&!voice.active){
   map.mark('')
   return
 }
 closeGuide(false)
}
function contextPoint(){
 const {view,tower,floor,spot}=explorer.context
 if(view==='map')return lookup('about')
 if(view!=='floor')return lookup(spot||tower.id)
 const base=lookup(tower.id)
 const nearby=floor.marks.map(m=>m.spot||visits[m.scene]?.[3]).filter(Boolean)
 return {
   id:'level-'+floor.model,tower:base.tower,floor:floor.id,name:floor.name,
   text:floor.description,summary:floor.description.split('。')[0]+'。',
   spoken:describeFloor(tower,floor),
   source:floor.url,related:[...new Set([...nearby,tower.id,...base.related])].slice(0,3)
 }
}
function contextPrompt(){
 const {view,floor}=explorer.context
 const p=contextPoint()
 const name=view==='floor'?floor.id+' '+floor.name:view==='map'?'エリア全体':p.name
 $('here').innerHTML=icon('play')+name+'の案内を聞く'
 $('here').onclick=()=>show(p,'',true,false,false,true)
}
$('audioGuide').onclick=()=>{
 if(panel.classList.contains('folded')){
   foldGuide(false)
   $('listen').focus({preventScroll:true})
   return
 }
 if(!panel.hidden){closeGuide();return}
 contextPrompt()
 revealPanel()
 $('mic').focus({preventScroll:true})
}
$('closeGuide').onclick=()=>closeGuide()
function show(p,q='',play=true,semantic=false,inTour=false,listenNow=false){
 revealPanel()
 if(!inTour)tour=null
 drawTour()
 stop()
 voice.pause()
 current=p
 question=q
 guideUrl(p.id)
 const a=$('answer')
 panel.classList.add('answered')
 $('intro').hidden=true
 $('askBox').classList.remove('unresolved')
 a.hidden=false
 a.innerHTML='<div class="answerNav"><button class="back">'+icon('back')+'質問に戻る</button></div><p class="asked"></p>'+
 '<span class="badge">'+(semantic?'意味検索の候補 · ':'')+locationLabel(p)+'</span>'+
 '<h2>'+p.name+'</h2><p id="text"></p><div class="actions">'+
 '<button class="primary" id="listen">'+icon('play')+'聞く</button><button id="shorten">'+icon('spark')+'言い換え</button>'+
 '<a class="external" target="_blank" rel="noopener" href="'+p.source+'">公式情報'+icon('out')+'</a></div>'
 const {view,tower,floor}=explorer.context
 const levelTarget=floorForSpot(p)
 if(levelTarget&&(view!=='sky'||tower.id!==levelTarget[0])){
   const [id,level]=levelTarget
   const target=building(id)
   const btn=document.createElement('button')
   btn.className='toTower'
   btn.title=target.name+'の外観を見る'
   btn.innerHTML=icon('tower')+'タワーを見る'+icon('forward')
   btn.onclick=()=>{
     closeGuide(false)
     explorer.showSky(id,p.id===id?target.main:level)
   }
   a.querySelector('.answerNav').append(btn)
 }
 if(levelTarget&&(view!=='floor'||tower.id!==levelTarget[0]||floor.id!==levelTarget[1])){
   const btn=document.createElement('button')
   btn.className='localFloor'
   btn.innerHTML=icon('layers')+levelTarget[1]+' の立体図を見る'+icon('forward')
   btn.onclick=()=>{
     closeGuide(false)
     explorer.goFloor(...levelTarget)
   }
   a.append(btn)
 }
 if(p.map){
  const link=document.createElement('a')
  link.className='floorLink'
  link.href=p.map
  link.target='_blank'
  link.rel='noopener'
  const level=p.map.match(/(?:_(b\d|f\d|\df))\.html/)[1].replace(/^f(\d)/,'$1f').replace(/^b(\d)/,'b$1f').toUpperCase()
  link.innerHTML=icon('layers')+guide.towers[p.tower||1]+' '+level+' の地図'+icon('out')
  a.append(link)
 }
 a.querySelector('.back').onclick=clearAnswer
 a.querySelector('.asked').textContent=q?'「'+q+'」':''
 $('text').textContent=p.text
 lastText=p.spoken||p.text
 $('listen').onclick=()=>speak(lastText,$('listen'))
 $('shorten').onclick=()=>{voice.stop();stop();rewrite.open(current,question)}
 if(explorer.context.view==='map')map.mark(p.id==='roots'?'oval':['deck','oval','metro'].includes(p.id)?p.id:p.tower?points[p.tower-1].id:'')
 questions()
 panel.scrollTop=0
 if(!voice.continuous)$('listen').focus({preventScroll:true})
 if(play&&(listenNow||$('auto').checked||voice.continuous))speak(lastText,$('listen'))
 else voice.resume()
}
function clearAnswer(){
 foldGuide(false)
 $('askBox').classList.remove('unresolved')
 voice.stop();stop()
 current=null
 tour=null
 drawTour()
 question=''
 guideUrl('')
 $('input').value=''
 $('intro').hidden=false
 $('answer').hidden=true
 panel.classList.remove('answered')
 map.mark('')
 if(!panel.hidden){
   contextPrompt()
   $('mic').focus({preventScroll:true})
 }
 questions()
 panel.scrollTop=0
}
function ask(text,end,kana){
 const q=text.trim()
 if(!q)return
 stop()
 voice.pause()
 $('input').value=''
 $('input').blur()
 if($('auto').checked||voice.continuous)narration.prime()
 $('askBox').classList.remove('unresolved')
 if(tour&&/^(次|つぎ|ツギ|進ん)/.test(q)){if(step+1<tour.stops.length)start(tour,step+1);else openTours();return}
 if(tour&&/^(前|まえ|戻)/.test(q)){start(tour,Math.max(0,step-1));return}
 if(/コース|ルート|街歩き/.test(q)){openTours();return}
 const here=contextPoint()
 const match=find(q,kana,current||here,here)
 if(match){show(match,q,true,false,tour&&match===current);return}
 search.run(q,0,matches=>{
  const p=semanticResult(matches)
  if(p){show(p,q,true,true);return}
  const msg='該当する案内が見つかりません。施設名で聞くか、スポット一覧から選んでください。'
  $('askBox').classList.add('unresolved')
  note(msg)
  if(!voice.continuous)$('input').value=q
  $('note').scrollIntoView({block:'nearest'})
  if(voice.continuous)voice.resume()
 })
}
$('ask').onsubmit=e=>{e.preventDefault();ask($('input').value)}
$('preview').onclick=()=>speak('虎ノ門ヒルズへようこそ。今日の街歩きをご案内します。',$('preview'))
document.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>{
 if(b.dataset.open!=='menu')$('menu').close()
 voice.stop();stop();$(b.dataset.open).showModal()
})
document.querySelectorAll('dialog .x').forEach(b=>b.onclick=()=>b.closest('dialog').close())
$('settings').onclose=stop
document.addEventListener('keydown',e=>{
 if(e.key!=='Escape'||panel.hidden||document.querySelector('dialog[open]'))return
 e.preventDefault()
 closeGuide()
})
window.addEventListener('pagehide',stop)
const explorer=makeExplore({
 map,
 onLeave:leaveView,
 onLocation(){if(!panel.hidden&&!current)contextPrompt()},
 openGuide(mode,id){
   if(mode==='spot')show(lookup(id))
   else if(mode==='list')openDirectory()
 },
 restoreGuide(params){
   const target=lookup(params.get('spot')),initial=tours[Number(params.get('course'))-1]
   if(initial)start(initial,Math.max(0,initial.stops.indexOf(target?.id)),false)
   else if(target)show(target,'',false)
   else leaveView()
 }
})
const times=[...$('daylight').children]
function setTime(time){
 if(!times.some(btn=>btn.dataset.time===time))time='night'
 document.body.dataset.time=time
 document.querySelector('meta[name=theme-color]').content=getComputedStyle(document.body).getPropertyValue('--haze').trim()
 for(const btn of times)btn.setAttribute('aria-pressed',String(btn.dataset.time===time))
 explorer.relight()
}
for(const btn of times)btn.onclick=()=>{
 setTime(btn.dataset.time)
 try{localStorage.setItem('th.time',btn.dataset.time)}catch{}
}
let preferred
try{preferred=localStorage.getItem('th.time')}catch{}
setTime(preferred)
questions()
explorer.restore()
