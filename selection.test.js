import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {add,selection,transmit,remove} from './selection.js'
test('Contextmenu: bestand en map met spaties',async t=>{
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),'DropLink test '))
 t.after(()=>fs.rmSync(folder,{recursive:true,force:true}))
 const file=path.join(folder,'één bestand.txt')
 fs.writeFileSync(file,'inhoud')
 add(file);add(folder)
 const [a,b]=selection()
 await transmit(a.key,async(stream,name,size)=>{
  assert.equal(size,6)
  for await(const part of stream)assert.equal(part.toString(),'inhoud')
 })
 await transmit(b.key,async(stream,name,size)=>{
  assert.ok(name.endsWith('.zip'))
  const chunks=[]
  for await(const part of stream)chunks.push(part)
  const data=Buffer.concat(chunks)
  assert.equal(data.length,size);assert.equal(data.toString('ascii',0,2),'PK')
 })
 assert.equal(selection().length,0)
 add(file);remove(selection()[0].key);assert.equal(selection().length,0)
})
