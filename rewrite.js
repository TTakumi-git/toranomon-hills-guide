// Generate within a grammar of factual variants. Never display unchecked model output.
export function makeRewrite(speak,stop){
 const $=id=>document.getElementById(id)
 const dlg=$('rewrite'),status=$('rewriteStatus'),btn=$('generate'),meter=$('progress')
 let model,card,query,job
 const update=()=>{
  btn.textContent=job?'中止':model?'もう一度生成':'端末で生成する'
  meter.hidden=!job
  $('gguf').disabled=$('erase').disabled=!!job
 }
 function cancel(){
  job?.abort()
  job=null
  update()
 }
 function open(p,q){
  card=p;query=q
  $('original').textContent=p.text
  $('shortLabel').textContent='短い案内の例'
  $('short').textContent=p.summary
  status.textContent=model?'モデルを準備できました。':''
  update()
  dlg.showModal()
 }
 async function generate(file){
  stop()
  if(job){cancel();status.textContent='中止しました。';return}
  const ac=job=new AbortController()
  const timeout=setTimeout(()=>{if(job===ac){cancel();status.textContent='時間がかかっています。再試行してください。'}},model?45000:240000)
  meter.value=0
  update()
  try{
   if(file){model?.close();model=null}
   if(!model){
    status.textContent='モデルを確認しています…'
    const {openModel}=await import('./qwen/engine.js')
    const instance=await openModel(ac.signal,r=>{
     if(job!==ac)return
     if(typeof r==='number'){meter.value=r;status.textContent='モデルを読み込み中 '+Math.round(r*100)+'%'}
     else{meter.removeAttribute('value');status.textContent='起動しています…'}
    },file)
    if(job!==ac){instance.close();return}
    model=instance
   }
   status.textContent='端末で生成しています…'
   meter.removeAttribute('value')
   const q=(query||card.name).replace(/[<>\x00-\x1f]/g,' ').slice(0,50)
   const allowed=[card.name+'については、'+card.summary,card.name+'のご案内です。'+card.summary,
    card.summary,card.text.split('。')[0]+'。'].filter(s=>s!==$('short').textContent)
   const result=await model.generate({allowed,abortSignal:ac.signal,
    prompt:'<|im_start|>system\n虎ノ門ヒルズの案内を簡潔に。<|im_end|>\n<|im_start|>user\n'+card.name+' '+q+'<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n',
    grammar:'root ::= '+allowed.map(s=>JSON.stringify(s)).join(' | '),temperature:0,max_tokens:96,cache_prompt:true})
   if(job!==ac)return
   const line=result.choices[0].text
   if(!allowed.includes(line))throw Error('Invalid answer')
   $('short').textContent=line
   $('shortLabel').textContent='Qwen3 による案内'
   status.textContent=''
  }catch{
   if(job===ac)status.textContent='生成できませんでした。接続や指定ファイルを確認してください。'
  }finally{
   clearTimeout(timeout)
   if(job===ac){job=null;update()}
  }
 }
 btn.onclick=()=>generate()
 $('gguf').onchange=e=>{
  const file=e.target.files[0];e.target.value=''
  if(file)generate(file)
 }
 $('listenShort').onclick=()=>speak($('short').textContent,$('listenShort'))
 $('erase').onclick=async()=>{
  model?.close();model=null;update()
  try{await (await import('./qwen/engine.js')).clearModel();status.textContent='保存済みの言い換えモデルを削除しました。'}
  catch{status.textContent='ブラウザのサイトデータを確認してください。'}
 }
 dlg.onclose=()=>{stop();cancel()}
 return {open}
}