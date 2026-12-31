// THM1: magic, little-endian u32 JSON length, UTF-8 metadata, then u16
// deltas (X, Y, Z, indices). Rust checks indices before any WebGL upload.
import {core,view} from './core.js'

export function decodeMesh(buffer){
  const header=new DataView(buffer)
  if(buffer.byteLength<8||header.getUint32(0)!==0x54484d31)throw Error('Invalid mesh header')
  const length=header.getUint32(4,true)
  if(length>buffer.byteLength-8)throw Error('Truncated mesh header')
  const model=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,8,length)))
  const n=model.vertexCount
  let count=0
  for(const [,,,size] of model.batches){
    if(!Number.isSafeInteger(size)||size<0||size%3)throw Error('Invalid batch size')
    count+=size
  }
  const bytes=buffer.byteLength-8-length
  if(!Number.isInteger(n)||n<=0||n>65535||count>65535*12||bytes!==2*(n*3+count))
    throw Error('Invalid mesh dimensions')
  view('DELTAS',Uint8Array,bytes).set(new Uint8Array(buffer,8+length))
  if(!core.decode_mesh(n,count))throw Error('Invalid triangle index')
  // Stable copies keep the current floor intact if a later load is cancelled.
  model.vertices=view('XYZ',Int16Array,n*3).slice()
  model.indices=new Uint16Array(core.memory.buffer,core.DELTAS.value+n*6,count).slice()
  return model
}
