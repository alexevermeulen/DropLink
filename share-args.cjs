const path=require('node:path')
// Explorer launches one process per selection. Electron may add Chromium flags
// and reorder argv when notifying an existing process.
module.exports=function sharePaths(argv,platform=path){
 const index=argv.indexOf('--share')
 if(index===-1)return []
 const paths=[]
 for(const value of argv.slice(index+1)){
  if(typeof value!=='string')continue
  const file=value.replace(/^"(.*)"$/s,'$1')
  if(platform.isAbsolute(file)&&platform.basename(file))paths.push(file)
 }
 return [...new Set(paths)]
}
