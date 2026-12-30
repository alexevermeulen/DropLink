const {app,BrowserWindow,dialog,session}=require('electron')
const fs=require('node:fs')
const testing=process.env.DROP_TEST==='1'
let window
app.setName('DropLink')
if(testing)app.setPath('userData',fs.mkdtempSync(require('node:path').join(app.getPath('temp'),'droplink-ui-')))
if(!testing&&!app.requestSingleInstanceLock())app.quit()
else {
 app.on('second-instance',()=>{window?.restore();window?.focus()})
 app.on('window-all-closed',()=>app.quit())
 app.whenReady().then(async()=>{
  const {url}=await import('./server.js')
  session.defaultSession.setPermissionRequestHandler((wc,p,cb)=>cb(false))
  window=new BrowserWindow({width:820,height:760,minWidth:420,minHeight:520,
   backgroundColor:'#f3f6fb',autoHideMenuBar:true,show:!testing,
   webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false}})
  window.webContents.setWindowOpenHandler(()=>({action:'deny'}))
  window.webContents.on('will-navigate',e=>e.preventDefault())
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
