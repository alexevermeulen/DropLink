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

test('Identiteit, voorkeuren en ontvangstmap blijven behouden',async t=>{
 const home=fs.mkdtempSync(path.join(os.tmpdir(),'drop-profile-'))
 process.env.HOME=process.env.USERPROFILE=home
 process.env.DROP_MEMORY='1'
 t.after(()=>fs.rmSync(home,{recursive:true,force:true}))
 const a=await import('./server.js?first')
 const dir=path.join(home,'Inkomend')
 a.save({dir,trusted:{[a.id]:{name:'test',auto:true}}})
 const b=await import('./server.js?restart')
 assert.equal(a.id,b.id)
 assert.equal(b.folder(),dir)
 const [left,right]=duplexPair()
 const server=new tls.TLSSocket(left,{isServer:true,requestCert:true,rejectUnauthorized:false,secureContext:tls.createSecureContext(b.options),allowHalfOpen:true})
 b.events.on('offer',()=>{for(const r of b.pending.values())r.finish(false)})
 try{
  await Promise.all([b.receive(server),a.send(Readable.from([Buffer.from('abc')]),{id:b.id,ip:'127.0.0.1',port:1234},'demo.txt',3,right)])
  assert.equal(fs.readFileSync(path.join(dir,'demo.txt'),'utf8'),'abc')
 }finally{server.destroy();left.destroy();right.destroy()}
})
