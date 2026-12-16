const fs=require('fs'),path=require('path')
const base=path.resolve(__dirname,'../node_modules/three')
const three=fs.existsSync(base)?base:path.resolve(__dirname,'../../../UGE-City-P4/node_modules/three')
const read=f=>fs.readFileSync(f,'utf8')
require('esbuild').build({entryPoints:[path.join(__dirname,'main.js')],bundle:true,minify:true,write:false,plugins:[{name:'local',setup(b){
 b.onResolve({filter:/.*/},a=>({namespace:'src',path:a.path==='three'?path.join(three,'build/three.module.js'):a.path.startsWith('three/addons/')?path.join(three,'examples/jsm',a.path.slice(13)):path.resolve(path.dirname(a.importer),a.path)}))
 b.onLoad({filter:/.*/,namespace:'src'},a=>({contents:read(a.path)}))
}}]}).then(result=>{
const html=read(path.join(__dirname,'scene.html')).replace('/*BUNDLE*/',()=>result.outputFiles[0].text.replace('__WALNUT__',fs.readFileSync(path.join(__dirname,'walnut.jpg')).toString('base64')).replace('__GARDEN__',fs.readFileSync(path.join(__dirname,'garden.jpg')).toString('base64')).replace('__UGE_POSTER__',fs.readFileSync(path.join(__dirname,'billboard.png')).toString('base64')))
fs.mkdirSync('public',{recursive:true})
fs.writeFileSync('public/city.html',html)
fs.copyFileSync(path.join(three,'LICENSE'),path.join(__dirname,'Three-LICENSE.txt'))
})
