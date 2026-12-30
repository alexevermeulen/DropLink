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

import sharePaths from './share-args.cjs'
test('Verkenner: alleen paden, geen extra Electron-opties',()=>{
 const file='C:\\Mijn bestanden\\één bestand.txt'
 const folder='\\\\server\\delen\\Mijn map'
 const flags=['--original-process-start-time=100','--allow-file-access-from-files','--']
 assert.deepEqual(sharePaths(['app','--share',...flags,'"'+file+'"',folder,...flags],path.win32),[file,folder])
 assert.deepEqual(sharePaths(['app',file],path.win32),[])
 assert.deepEqual(sharePaths(['app','--share',...flags],path.win32),[])
})
