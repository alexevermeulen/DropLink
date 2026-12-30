import test from 'node:test'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
test('Twee apparaten, acceptatie, weigering en naamconflict',{timeout:90000},async t=>{
 const home=fs.mkdtempSync(path.join(os.tmpdir(),'drop-test-'))
 const children=[]
 const checkExplorer=process.env.DROP_EXE&&process.platform==='win32'
 const profile=checkExplorer?fs.mkdtempSync(path.join(os.tmpdir(),'drop-profile-')):''
 t.after(()=>{children.forEach(c=>c.kill());fs.rmSync(home,{recursive:true,force:true})})
 async function start(){
  const exe=process.env.DROP_EXE
  const ready=path.join(home,'ready-'+children.length)
  const c=spawn(exe||process.execPath,exe?['--share',path.resolve('README.md')]:['server.js'],{env:{...process.env,DROP_TEST:'1',DROP_PROFILE:children.length===0?profile:'',DROP_READY:ready,HOME:home,USERPROFILE:home},stdio:['ignore','pipe','inherit']})
  children.push(c)
  if(exe){
   for(let i=0;i<400&&!fs.existsSync(ready);i++){
    if(c.exitCode!==null)throw Error('Desktop exit '+c.exitCode)
    await new Promise(r=>setTimeout(r,100))
   }
  }
  const [base,token]=(exe?fs.readFileSync(ready,'utf8'):(await once(c.stdout,'data'))[0].toString()).trim().split('#')
  assert.match(await (await fetch(base)).text(),/<title>DropLink<\/title>/)
  assert.equal((await fetch(base+'state')).status,403)
  return (url,body)=>fetch(base+url,{headers:{'x-token':token},method:body===undefined?'GET':'POST',body})
 }
 const [a,b]=await Promise.all([start(),start()])
 const state=async()=>await (await b('state')).json()
 const p=await state()
 await a('peer?p='+encodeURIComponent(JSON.stringify(p)),'')
 if(process.env.DROP_EXE){
  const [picked]=(await (await a('state')).json()).selected
  assert.equal(picked.name,'README.md')
  const delivery=a('native?id='+p.id+'&key='+picked.key,'')
  let pending
  for(let i=0;i<100&&!pending;i++){
   await new Promise(r=>setTimeout(r,40));pending=(await state()).requests[0]?.[0]
  }
  assert.ok(pending)
  await b('answer?key='+pending+'&ok=1','')
  assert.ok((await delivery).ok)
  const copy=path.join(home,'Downloads','DropLink','README.md')
  assert.ok(fs.readFileSync(copy).equals(fs.readFileSync('README.md')))
  fs.unlinkSync(copy)
  if(checkExplorer){
   const file=path.join(home,'Twee woorden é.txt')
   fs.writeFileSync(file,'DropLink')
   const child=spawn(process.env.DROP_EXE,['--share',file,'--original-process-start-time=100'],{
    env:{...process.env,DROP_TEST:'1',DROP_PROFILE:profile,HOME:home,USERPROFILE:home},stdio:'inherit'})
   children.push(child)
   let selected=[]
   for(let i=0;i<200;i++){
    selected=(await (await a('state')).json()).selected
    if(selected.length)break
    await new Promise(r=>setTimeout(r,50))
   }
   assert.deepEqual(selected.map(item=>item.name),[path.basename(file)])
  }
 }
 const data=Buffer.alloc(500000,73)
 for(const ok of [0,1,1]){
  const sent=a('send?id='+p.id+'&file=test.bin',data)
  let key
  for(let i=0;i<100&&!key;i++){
   await new Promise(r=>setTimeout(r,40));key=(await state()).requests[0]?.[0]
  }
  assert.ok(key)
  const request=(await state()).requests[0][1]
  assert.equal(request.sender,(await (await a('state')).json()).id)
  await b('answer?key='+key+'&ok='+ok+'&trust='+ok,'')
  const res=await sent
  assert.equal(res.ok,!!ok,await res.text())
 }
 const folder=path.join(home,'Downloads','DropLink')
 assert.equal(fs.readdirSync(folder).length,2)
 for(const file of fs.readdirSync(folder))assert.ok(data.equals(fs.readFileSync(path.join(folder,file))))
 const sender=(await (await a('state')).json()).id
 assert.equal((await state()).trusted[sender].auto,false)
 await b('trusted?key='+sender+'&auto=1','')
 await a('peer?p='+encodeURIComponent(JSON.stringify(p)),'')
 assert.ok((await a('send?id='+p.id+'&file=automatic.bin',data)).ok)
 assert.ok(fs.readFileSync(path.join(folder,'automatic.bin')).equals(data))
 const other=await start()
 await other('peer?p='+encodeURIComponent(JSON.stringify(p)),'')
 const unknown=other('send?id='+p.id+'&file=unknown.bin',data)
 let offer
 for(let i=0;i<100&&!offer;i++){
  await new Promise(r=>setTimeout(r,50));offer=(await state()).requests[0]
 }
 assert.ok(offer)
 assert.notEqual(offer[1].sender,sender)
 await b('answer?key='+offer[0]+'&ok=0','')
 assert.equal((await unknown).ok,false)
 assert.equal(fs.existsSync(path.join(folder,'unknown.bin')),false)
 await b('trusted?key='+sender+'&forget','')
 assert.deepEqual((await state()).trusted,{})
 assert.equal((await a('send?id='+p.id+'&file=../bad',data)).status,400)
})
