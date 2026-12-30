module.exports=async ctx=>{
 if(ctx.electronPlatformName==='darwin')
 require('node:child_process').execFileSync('python3',['build/mac.py',ctx.appOutDir+'/DropLink.app/Contents'],{stdio:'inherit'})
}
