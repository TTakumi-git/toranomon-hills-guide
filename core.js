// One instance per page. Only arithmetic crosses back into JS from Rust.
const imports={math:Math}
const url=new URL('./guide.wasm',import.meta.url)
async function load(){
  if(url.protocol==='file:'){
    // tools/check.mjs runs the production module against every floor.
    const {readFile}=await import('node:fs/promises')
    return WebAssembly.instantiate(await readFile(url),imports)
  }
  const response=await fetch(url)
  if(!response.ok)throw Error('guide.wasm: HTTP '+response.status)
  if(WebAssembly.instantiateStreaming && response.headers.get('content-type')?.startsWith('application/wasm'))
    return WebAssembly.instantiateStreaming(response,imports)
  return WebAssembly.instantiate(await response.arrayBuffer(),imports)
}
export const core=(await load().catch(error=>{
  if(typeof document!=='undefined'){
    const status=document.getElementById('loadStatus')
    status.textContent='地図を読み込めません。WebAssembly対応のブラウザで再読み込みしてください。'
    status.hidden=false
  }
  throw error
})).instance.exports
export const view=(name,Type,length)=>new Type(core.memory.buffer,core[name].value,length)
