const {app,BrowserWindow,dialog,session}=require('electron')
const fs=require('node:fs')
const testing=process.env.DROP_TEST==='1'
let window,tray,closing=false,add
const pending=[]
function show(){if(window){if(window.isMinimized())window.restore();window.show();window.focus()}}
function offer(file){
 if(!add){pending.push(file);return}
 try{add(file);if(!testing)show()}catch(e){dialog.showErrorBox('Selectie niet beschikbaar',e.message)}
}
const sharePaths=require('./share-args.cjs')
const files=sharePaths(process.argv)
app.on('open-file',(e,file)=>{e.preventDefault();offer(file)})
app.on('before-quit',()=>{closing=true})
app.on('activate',show)
files.forEach(offer)
app.setName('DropLink')
if(testing)app.setPath('userData',fs.mkdtempSync(require('node:path').join(app.getPath('temp'),'droplink-ui-')))
const testProfile=testing&&process.env.DROP_PROFILE
if(testProfile)app.setPath('userData',testProfile)
if((!testing||testProfile)&&!app.requestSingleInstanceLock({files}))app.quit()
else {
 app.on('second-instance',(_,argv,cwd,data)=>{
  const selected=Array.isArray(data?.files)?data.files:sharePaths(argv)
  selected.forEach(offer)
  if(!testing)show()
 })
 app.on('window-all-closed',()=>app.quit())
 app.whenReady().then(async()=>{
  const {url,events}=await import('./server.js')
  add=(await import('./selection.js')).add
  pending.splice(0).forEach(offer)
  if(!testing)events.on('offer',show)
  session.defaultSession.setPermissionRequestHandler((wc,p,cb)=>cb(false))
  window=new BrowserWindow({width:820,height:760,minWidth:420,minHeight:520,
   backgroundColor:'#f3f6fb',autoHideMenuBar:true,show:!testing,
   webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false}})
  window.webContents.setWindowOpenHandler(()=>({action:'deny'}))
  window.webContents.on('will-navigate',e=>e.preventDefault())
  if(!testing){
   tray=require('./tray.cjs')(show)
   window.on('close',e=>{if(!closing){e.preventDefault();window.hide()}})
  }
  await window.loadURL(url)
  if(testing&&process.env.DROP_READY){
   const ready=await window.webContents.executeJavaScript("document.title==='DropLink' && !!document.querySelector('#zone')")
   if(!ready)throw Error('DropLink UI ontbreekt')
   fs.writeFileSync(process.env.DROP_READY,url)
  }
 }).catch(e=>{
  if(testing)console.error(e)
  else dialog.showErrorBox('DropLink kon niet starten',e.message)
  app.exit(1)
 })
}
