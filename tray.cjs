const {app,Tray,Menu,nativeImage,dialog,shell}=require('electron')
const path=require('node:path'),fs=require('node:fs')
const mac=process.platform==='darwin'
function install(){
 const name='Verstuur met DropLink.workflow'
 const dir=path.join(app.getPath('home'),'Library','Services')
 const dest=path.join(dir,name)
 fs.mkdirSync(dir,{recursive:true})
 if(!fs.existsSync(dest)){
  fs.cpSync(path.join(process.resourcesPath,name),dest,{recursive:true,errorOnExist:true,force:false})
  require('node:child_process').execFile('/System/Library/CoreServices/pbs',['-update'],()=>{})
 }
}
module.exports=show=>{
 const bitmap=Buffer.alloc(32*32*4)
 for(let y=0;y<32;y++)for(let x=0;x<32;x++){
  const r=Math.hypot(x-15.5,y-15.5)
  if(r<5||r>9&&r<15)bitmap.writeUInt32LE(mac?0xff000000:0xffffb633,4*(32*y+x))
 }
 const icon=nativeImage.createFromBitmap(bitmap,{width:32,height:32,scaleFactor:2})
 if(mac)icon.setTemplateImage(true)
 const tray=new Tray(icon)
 tray.setToolTip('DropLink')
 const items=[{label:'DropLink openen',click:show},{label:'Ontvangen bestanden',click:()=>{
  const dir=path.join(app.getPath('home'),'Downloads','DropLink')
  fs.mkdirSync(dir,{recursive:true});shell.openPath(dir)
 }}]
 if(mac){
  const setup=()=>{try{install()}catch(e){dialog.showErrorBox('Snelle taak niet geïnstalleerd',e.message)}}
  items.push({label:'Snelle taak installeren',click:setup})
  if(app.isPackaged)setup()
 }
 items.push({type:'separator'},{label:'DropLink afsluiten',click:()=>app.quit()})
 tray.setContextMenu(Menu.buildFromTemplate(items))
 if(!mac)tray.on('click',show)
 return tray
}
