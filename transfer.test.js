import test from 'node:test'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
test('Twee apparaten, acceptatie, weigering en naamconflict',{timeout:30000},async t=>{
 const home=fs.mkdtempSync(path.join(os.tmpdir(),'drop-test-'))
 const children=[]
 t.after(()=>{children.forEach(c=>c.kill());fs.rmSync(home,{recursive:true,force:true})})
 async function start(){
  const c=spawn(process.execPath,['server.js'],{env:{...process.env,DROP_TEST:'1',HOME:home,USERPROFILE:home},stdio:['ignore','pipe','inherit']})
  children.push(c)
  const [base,token]=(await once(c.stdout,'data'))[0].toString().trim().split('#')
  assert.equal((await fetch(base+'state')).status,403)
  return (url,body)=>fetch(base+url,{headers:{'x-token':token},method:body===undefined?'GET':'POST',body})
 }
 const [a,b]=await Promise.all([start(),start()])
 const state=async()=>await (await b('state')).json()
 const p=await state()
 await a('peer?p='+encodeURIComponent(JSON.stringify(p)),'')
 const data=Buffer.alloc(500000,73)
 for(const ok of [0,1,1]){
  const sent=a('send?id='+p.id+'&file=test.bin',data)
  let key
  for(let i=0;i<100&&!key;i++){
   await new Promise(r=>setTimeout(r,40));key=(await state()).requests[0]?.[0]
  }
  assert.ok(key)
  await b('answer?key='+key+'&ok='+ok,'')
  const res=await sent
  assert.equal(res.ok,!!ok,await res.text())
 }
 const folder=path.join(home,'Downloads','DropLink')
 assert.equal(fs.readdirSync(folder).length,2)
 for(const file of fs.readdirSync(folder))assert.ok(data.equals(fs.readFileSync(path.join(folder,file))))
 assert.equal((await a('send?id='+p.id+'&file=../bad',data)).status,400)
})
