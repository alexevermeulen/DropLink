import {selection,remove,transmit} from './selection.js'
import {EventEmitter} from 'node:events'
export const events=new EventEmitter()
import http from 'node:http'
import tls from 'node:tls'
import dgram from 'node:dgram'
import os from 'node:os'
import fs from 'node:fs'
import path from 'node:path'
import {randomBytes,X509Certificate} from 'node:crypto'
import {execFileSync,spawn} from 'node:child_process'
import {pipeline} from 'node:stream/promises'
import {Transform} from 'node:stream'
import {once} from 'node:events'

const memory=process.env.DROP_MEMORY==='1'
const win=process.platform==='win32', test=process.env.DROP_TEST==='1'
const random=()=>randomBytes(24).toString('hex')
const secret=random(), name=os.hostname().slice(0,60)
const home=test||memory?process.env.HOME:os.homedir()
const profile=test||memory?path.join(home,'profile-'+process.pid):path.join(home,'.droplink')
fs.mkdirSync(profile,{recursive:true,mode:0o700})
const config=path.join(profile,'preferences.json')
const prefs=fs.existsSync(config)?JSON.parse(fs.readFileSync(config,'utf8')):{trusted:{}}
export const folder=()=>prefs.dir||path.join(home,'Downloads','DropLink')
export function save(changes){
 const tmp=config+'.'+random()
 const next={...prefs,...changes}
 fs.writeFileSync(tmp,JSON.stringify(next),{mode:0o600,flag:'wx'})
 fs.renameSync(tmp,config)
 Object.assign(prefs,next)
}
export const desktop={initialized:prefs.initialized}
function updateTrusted(key,value){
 const trusted={...prefs.trusted}
 if(value)trusted[key]=value
 else delete trusted[key]
 save({trusted})
}
function identity(){
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'drop-'))
 try{
  if(win){
   const ps=`
   $ErrorActionPreference='Stop'
   $rsa=[Security.Cryptography.RSACng]::new(2048)
   $req=[Security.Cryptography.X509Certificates.CertificateRequest]::new('CN=DropLink',$rsa,[Security.Cryptography.HashAlgorithmName]::SHA256,[Security.Cryptography.RSASignaturePadding]::Pkcs1)
   $c=$req.CreateSelfSigned([DateTimeOffset]::Now.AddMinutes(-5),[DateTimeOffset]::Now.AddDays(3650))
   [IO.File]::WriteAllBytes((Join-Path $PWD 'id.pfx'),$c.Export([Security.Cryptography.X509Certificates.X509ContentType]::Pfx,'local'))
   [IO.File]::WriteAllBytes((Join-Path $PWD 'id.cer'),$c.RawData)`
   execFileSync('powershell.exe',['-NoProfile','-Command',ps],{cwd:temp,windowsHide:true})
   return [{pfx:fs.readFileSync(path.join(temp,'id.pfx')),passphrase:'local'},fs.readFileSync(path.join(temp,'id.cer'))]
  }
  execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','3650','-subj','/CN=DropLink','-keyout','key','-out','cert'],{cwd:temp,stdio:'ignore'})
  const cert=fs.readFileSync(path.join(temp,'cert'))
  return [{cert,key:fs.readFileSync(path.join(temp,'key'))},cert]
 }finally{fs.rmSync(temp,{recursive:true,force:true})}
}
function loadIdentity(){
 const file=path.join(profile,'identity.json')
 if(!fs.existsSync(file)){
  const [opts,cert]=identity()
  const data={cert:cert.toString('base64'),privateKey:(opts.pfx||opts.key).toString('base64')}
  fs.writeFileSync(file,JSON.stringify(data),{mode:0o600,flag:'wx'})
 }
 const stored=JSON.parse(fs.readFileSync(file,'utf8'))
 const cert=Buffer.from(stored.cert,'base64'),key=Buffer.from(stored.privateKey,'base64')
 return [win?{pfx:key,passphrase:'local'}:{key,cert},cert]
}
const [options,cert]=loadIdentity()
const id=new X509Certificate(cert).fingerprint256.replaceAll(':','')
const peers=new Map(), pending=new Map()
function listen(server,host){
 server.listen(0,host)
 return once(server,'listening').then(()=>server.address().port)
}
function line(s){
 return new Promise((resolve,reject)=>{
  let data=Buffer.alloc(0)
  function fail(){reject(Error('Verbinding verbroken'))}
  function read(chunk){
   data=Buffer.concat([data,chunk])
   if(data.length>4096){s.destroy();return fail()}
   if(data.includes(10)){
    s.pause();s.off('data',read);s.off('close',fail)
    resolve(data.toString().trim())
   }
  }
  s.once('close',fail);s.on('data',read);s.resume()
 })
}
function valid(file,size){
 return typeof file==='string' && file.length>0 && Buffer.byteLength(file)<220 &&
 !/[<>:"/\\|?*\x00-\x1f]|[. ]$|^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(file) &&
 Number.isSafeInteger(size)&&size>=0
}
function limit(size){
 let count=0
 return new Transform({transform(chunk,_,cb){
  count+=chunk.length
  cb(count>size?Error('Te groot'):null,chunk)
 },flush(cb){cb(count===size?null:Error('Onvolledig'))}})
}
let status=''
async function receive(s){
 s.on('error',()=>{});s.setTimeout(90000,()=>s.destroy())
 const {file,size,from}=JSON.parse(await line(s))
 if(!valid(file,size)||typeof from!=='string'||pending.size>=6)return s.end('NO\n')
 const key=random()
 const sender=s.getPeerCertificate()?.fingerprint256?.replaceAll(':','')
 const known=sender&&prefs.trusted[sender]
 const label=known?.name||from.slice(0,60)
 const auto=known?.auto===true&&!file.startsWith('.')
 const ok=auto||await new Promise(resolve=>{
  const finish=value=>{clearTimeout(timer);pending.delete(key);resolve(value)}
  const timer=setTimeout(()=>finish(false),60000)
  s.once('close',()=>finish(false))
  pending.set(key,{file,size,from:label,ip:s.remoteAddress,finish,sender,known:!!known})
  events.emit('offer',label,file)
 })
 if(!ok||s.destroyed)return s.end('NO\n')
 const dir=folder()
 fs.mkdirSync(dir,{recursive:true})
 const tmp=path.join(dir,key+'.part')
 try{
  s.write('YES\n')
  status='Ontvangen… '+file
  async function* contents(){
   let left=size
   const stream=s.iterator({destroyOnReturn:false})
   try{
    while(left>0){
     const {value,done}=await stream.next()
     if(done||value.length>left)throw Error('Onvolledig')
     left-=value.length
     yield value
    }
   }finally{await stream.return()}
  }
  await pipeline(contents(),limit(size),fs.createWriteStream(tmp,{flags:'wx',mode:0o600}))
  let dest=file
  try{fs.linkSync(tmp,path.join(dir,file))}catch(e){
   if(e.code!=='EEXIST')throw e
   dest=key.slice(0,8)+'-'+file
   fs.linkSync(tmp,path.join(dir,dest))
  }
  status='Opgeslagen in '+dir+' · '+dest
  events.emit('received',label,dest)
  s.end('OK\n')
 }finally{fs.rmSync(tmp,{force:true})}
}
const lan=tls.createServer({...options,requestCert:true,rejectUnauthorized:false,allowHalfOpen:true,handshakeTimeout:8000},s=>receive(s).catch(()=>{status='Ontvangst mislukt';s.destroy()}))
lan.maxConnections=16
const port=memory?0:await listen(lan,test?'127.0.0.1':'0.0.0.0')
function remember(p,ip){
 if(/^[A-F0-9]{64}$/.test(p.id)&&p.id!==id&&typeof p.name==='string'&&Number.isInteger(p.port)&&p.port>0&&p.port<65536&&peers.size<200)
 peers.set(p.id,{id:p.id,name:p.name.slice(0,60),port:p.port,ip,time:Date.now()})
}
if(!test&&!memory){
 const udp=dgram.createSocket({type:'udp4',reuseAddr:true})
 udp.on('error',e=>console.warn(e.message))
 udp.on('message',(buf,r)=>{try{if(buf.length<512)remember(JSON.parse(buf),r.address)}catch{}})
 udp.bind(45732,()=>{
  udp.setBroadcast(true)
  function announce(){udp.send(JSON.stringify({id,name,port}),45732,'255.255.255.255')}
  announce();setInterval(announce,2500)
 })
}
async function send(req,p,file,size,socket){
 if(!p||!valid(file,size))throw Error('Controleer apparaat en bestandsnaam')
 const s=tls.connect({...options,socket,host:p.ip,port:p.port,rejectUnauthorized:false,allowHalfOpen:true})
 s.on('error',()=>{});s.setTimeout(90000,()=>s.destroy(Error('Time-out')))
 try{
  await once(s,'secureConnect')
  if(s.getPeerCertificate().fingerprint256.replaceAll(':','')!==p.id)throw Error('Apparaatcode gewijzigd')
  s.write(JSON.stringify({file,size,from:name})+'\n')
  if(await line(s)!=='YES')throw Error('Geweigerd of verlopen')
  const result=line(s);result.catch(()=>{})
  await pipeline(req,limit(size),s,{end:false})
  if(await result!=='OK')throw Error('Geen ontvangstbevestiging')
 }finally{s.destroy()}
}
const ui=http.createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store')
 res.setHeader('X-Frame-Options','DENY')
 if(req.headers.host!=='127.0.0.1:'+web)return res.writeHead(403).end()
 if(req.url==='/'&&req.method==='GET'){
  res.setHeader('Content-Type','text/html; charset=utf-8')
  return res.end(fs.readFileSync(new URL('index.html',import.meta.url)))
 }
 if(req.headers['x-token']!==secret)return res.writeHead(403).end()
 try{
  const {pathname,searchParams:q}=new URL(req.url,'http://localhost')
  if(test&&pathname==='/peer')remember(JSON.parse(q.get('p')),'127.0.0.1')
  if(pathname==='/state'){
   for(const [k,v] of peers)if(Date.now()-v.time>12000)peers.delete(k)
   return res.end(JSON.stringify({name,id,port,status,folder:folder(),trusted:prefs.trusted,desktop:!!desktop.choose,login:desktop.login?.(),selected:selection(),peers:[...peers.values()],requests:[...pending]}))
  }
  if(req.method!=='POST')return res.writeHead(405).end()
  if(pathname==='/remove')remove(q.get('key'))
  if(pathname==='/native')await transmit(q.get('key'),(bytes,name,size)=>send(bytes,peers.get(q.get('id')),name,size))
  if(pathname==='/folder'&&desktop.choose)await desktop.choose()
  if(pathname==='/login'&&desktop.setLogin)desktop.setLogin(q.get('on')==='1')
  if(pathname==='/trusted'){
   const key=q.get('key')
   if(!/^[A-F0-9]{64}$/.test(key)||!prefs.trusted[key])throw Error('Onbekend apparaat')
   updateTrusted(key,q.has('forget')?null:{...prefs.trusted[key],auto:q.get('auto')==='1'})
  }
  if(pathname==='/answer'){
   const offer=pending.get(q.get('key'))
   const ok=q.get('ok')==='1'
   if(ok&&offer?.sender&&!offer.known&&q.get('trust')==='1')
    updateTrusted(offer.sender,{name:offer.from,auto:false})
   offer?.finish(ok)
  }
  if(pathname==='/send')await send(req,peers.get(q.get('id')),q.get('file'),Number(req.headers['content-length']))
  res.end('OK')
 }catch(e){req.resume();res.writeHead(400).end(e.message)}
})
ui.requestTimeout=0
export {receive,send,pending,id,options}
const web=memory?0:await listen(ui,'127.0.0.1')
export const url='http://127.0.0.1:'+web+'/#'+secret
if(!process.versions.electron&&!memory)console.log(url)
if(!process.versions.electron&&!test&&!memory)spawn(win?'explorer.exe':'open',[url]).on('error',()=>console.log('Open de link hierboven'))
