const {app,BrowserWindow,dialog,session,Notification}=require('electron')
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
  const {url,events,folder,save,desktop}=await import('./server.js')
  const win=process.platform==='win32'
  const loginArgs=win?{path:process.execPath,args:['--background']}:{}
  const loginState=()=>app.getLoginItemSettings(loginArgs)
  const hidden=!testing&&!pending.length&&(win?process.argv.includes('--background'):loginState().wasOpenedAtLogin)
  if(!testing){
   if(win)app.setAppUserModelId('nl.alexevermeulen.droplink')
   desktop.login=()=>loginState().openAtLogin
   desktop.setLogin=on=>{
    app.setLoginItemSettings({...loginArgs,openAtLogin:on})
    save({initialized:true})
   }
   if(app.isPackaged&&!desktop.initialized){
    try{desktop.setLogin(true)}catch(e){dialog.showErrorBox('Automatisch starten niet ingesteld',e.message)}
   }
   desktop.choose=async()=>{
    const result=await dialog.showOpenDialog(window,{title:'Kies een ontvangstmap',properties:['openDirectory','createDirectory']})
    if(!result.canceled){
     const dir=result.filePaths[0]
     fs.accessSync(dir,fs.constants.W_OK)
     save({dir})
    }
   }
   function notify(title,body,request){
    if(!Notification.isSupported()){if(request)show();return}
    const n=new Notification({title,body,silent:!request})
    n.on('click',show)
    n.on('failed',()=>{if(request)show()})
    n.show()
    if(request&&window&&!window.isFocused())window.flashFrame(true)
   }
   events.on('offer',(name,file)=>notify('DropLink · Inkomend verzoek',name+' · '+file+' — klik om te beslissen',true))
   events.on('received',(name,file)=>notify('DropLink · Ontvangen',name+' · '+file,false))
  }
  add=(await import('./selection.js')).add
  pending.splice(0).forEach(offer)

  session.defaultSession.setPermissionRequestHandler((wc,p,cb)=>cb(false))
  window=new BrowserWindow({width:820,height:760,minWidth:420,minHeight:520,
   backgroundColor:'#f3f6fb',autoHideMenuBar:true,show:!testing&&!hidden,
   webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false}})
  window.webContents.setWindowOpenHandler(()=>({action:'deny'}))
  window.webContents.on('will-navigate',e=>e.preventDefault())
  if(!testing){
   tray=require('./tray.cjs')(show,folder)
   window.on('focus',()=>window.flashFrame(false))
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
