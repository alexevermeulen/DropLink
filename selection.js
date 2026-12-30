import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {randomUUID} from 'node:crypto'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
const items=new Map()
export function add(file){
 if(!path.isAbsolute(file)||!path.basename(file))throw Error('Kies een bestand of map')
 const stat=fs.lstatSync(file)
 if(!stat.isFile()&&!stat.isDirectory())throw Error('Koppelingen worden niet ondersteund')
 const key=randomUUID(),folder=stat.isDirectory()
 items.set(key,{file,meta:{key,folder,name:path.basename(file)+(folder?'.zip':''),size:stat.size}})
}
export const selection=()=>Array.from(items.values(),i=>i.meta)
export const remove=key=>items.delete(key)
export async function transmit(key,send){
 const item=items.get(key)
 if(!item||item.active)throw Error('Selectie niet beschikbaar')
 item.active=true
 let tmp
 try{
  let source=item.file
  if(item.meta.folder){
   const cwd=path.dirname(source)
   if(path.relative(source,os.tmpdir()).split(path.sep)[0]!=='..'&&path.parse(source).root===path.parse(os.tmpdir()).root)throw Error('Kies een submap zonder de tijdelijke systeemmap')
   tmp=fs.mkdtempSync(path.join(os.tmpdir(),'DropLink-'))
   const zip=path.join(tmp,'folder.zip')
   const win=process.platform==='win32'
   await promisify(execFile)(win?path.join(process.env.SystemRoot,'System32','tar.exe'):'/usr/bin/ditto',
    win?['-a','-cf',zip,'--',path.basename(source)]:['-c','-k','--norsrc','--keepParent',source,zip],{cwd,windowsHide:true})
   source=zip
  }
  const stat=fs.lstatSync(source)
  if(!stat.isFile())throw Error('Ongeldig bestand')
  async function* bytes(){yield* fs.createReadStream(source)}
  await send(bytes(),item.meta.name,stat.size)
  remove(key)
 }finally{
  item.active=false
  if(tmp)fs.rmSync(tmp,{recursive:true,force:true})
 }
}
