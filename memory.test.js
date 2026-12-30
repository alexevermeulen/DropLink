import test from 'node:test'
import assert from 'node:assert/strict'
import {duplexPair,Readable} from 'node:stream'
import tls from 'node:tls'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
test('TLS via geheugen zonder netwerkpoort',{timeout:10000},async t=>{
 const home=fs.mkdtempSync(path.join(os.tmpdir(),'drop-memory-'))
 process.env.HOME=process.env.USERPROFILE=home
 process.env.DROP_MEMORY='1'
 const {receive,send,pending,id,options}=await import('./server.js')
 t.after(()=>fs.rmSync(home,{recursive:true,force:true}))
 const data=Buffer.alloc(500000,56)
 for(const accept of [false,true,true]){
  const [a,b]=duplexPair()
  const server=new tls.TLSSocket(a,{isServer:true,secureContext:tls.createSecureContext(options),allowHalfOpen:true})
  const timer=setInterval(()=>{for(const r of pending.values())r.finish(accept)},10)
  try{
   const rx=receive(server)
   const tx=send(Readable.from([data]),{id,ip:'127.0.0.1',port:1234},'demo.bin',data.length,b)
   await Promise.all([rx,accept?tx:assert.rejects(tx,/Geweigerd/)])
  }finally{clearInterval(timer);server.destroy();a.destroy();b.destroy()}
 }
 const folder=path.join(home,'Downloads','DropLink')
 assert.equal(fs.readdirSync(folder).length,2)
 for(const file of fs.readdirSync(folder))assert.ok(data.equals(fs.readFileSync(path.join(folder,file))))
})
