import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
const $=s=>document.getElementById(s), V=T.Vector3, pi=Math.PI
const scene=new T.Scene(),cam=new T.PerspectiveCamera(48,1,.15,2400),r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
document.body.prepend(r.domElement)
const canvas=r.domElement,ctl=new OrbitControls(cam,canvas)
ctl.maxPolarAngle=1.49;ctl.minDistance=14;ctl.maxDistance=1100;ctl.enableDamping=true
r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap
const sun=new T.DirectionalLight(0xffefd3,2.35),sky=new T.HemisphereLight(0xdff4ff,0xffe0c4,1.78)
scene.add(sun,sky);sun.position.set(-200,360,180);sun.castShadow=true
Object.assign(sun.shadow.camera,{left:-260,right:260,bottom:-260,top:260,near:1,far:900})
sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.18;sun.shadow.bias=-.00015
let seed=128;function rand(){return (seed=seed*16807%2147483647)/2147483647}
const layers={},staticParts=new Map(),mats={},facades=[],sites=[],lights=[],traffic=[],solids=[]
function layer(name){let o=new T.Group;layers[name]=o;scene.add(o);return o}
const ground=layer('Terrain'),water=layer('Water'),roads=layer('Roads'),city=layer('Buildings'),green=layer('Vegetation'),cars=layer('Parked cars'),board=layer('Board'),labels=layer('Labels')
const material=c=>typeof c==='object'?c:mats[c]??=new T.MeshStandardMaterial({color:c})
// Merge static geometry by material and layer, preserving independent visibility switches.
function add(parent,geo,c,x,y,z,rot=0){
 const m=material(c)
 if(parent.parent===scene&&parent!==wheel){
 let key=parent.id+'-'+m.id
 if(!staticParts.has(key))staticParts.set(key,{parent,m,list:[]})
 staticParts.get(key).list.push(geo.rotateY(rot).translate(x,y,z))
 }else{let o=new T.Mesh(geo,m);o.position.set(x,y,z);o.rotation.y=rot;parent.add(o)}
}
function box(p,c,x,y,z,w,h,d,a=0){add(p,new T.BoxGeometry(w,h,d),c,x,y,z,a)}
function cyl(p,c,x,y,z,rt,rb,h,n=16){add(p,new T.CylinderGeometry(rt,rb,h,n),c,x,y,z)}
function texture(size,draw){
 const el=document.createElement('canvas');el.width=el.height=size;draw(el.getContext('2d'),size)
 const map=new T.CanvasTexture(el);map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4;return map
}
function grain(col,n){
 const map=texture(256,(c,s)=>{c.fillStyle=col;c.fillRect(0,0,s,s);for(let i=0;i<32000;i++){c.fillStyle=rand()>.5?'#ffffff1d':'#00000016';c.fillRect(rand()*s,rand()*s,2,1)}})
 map.repeat.set(n,n);return new T.MeshStandardMaterial({map})
}
const lawn=grain('#83a95b',15),asphalt=grain('#48515a',6),sea=grain('#199ca7',9)
sea.roughness=.26
const wheel=new T.Group;city.add(wheel)
// Twin-post waterfront display. The original 3:1 image is embedded by build.cjs.
const signage=layer('Billboard'),sign=new T.Group
signage.add(sign);sign.position.set(50,20,129)
for(const x of [25,75]){
 cyl(signage,'#243749',x,10,129,.8,1,20)
 box(signage,'#778693',x,1,129,4,2,4)
}
box(sign,'#162939',0,0,0,74,26,1.3)
box(sign,'#d8aa58',0,0,0,73,25,1.5)
const poster=new T.TextureLoader().load('data:image/png;base64,__UGE_POSTER__')
poster.colorSpace=T.SRGBColorSpace;poster.anisotropy=8
const print=new T.MeshBasicMaterial({map:poster,toneMapped:false,fog:false})
for(const side of [1,-1]){
 const panel=new T.Mesh(new T.PlaneGeometry(72,24),print)
 panel.rotation.y=side===1?0:pi;panel.position.z=side*.79
 sign.add(panel)
}
function tiltSign(){
 sign.rotation.x=-Math.min(1.52,Math.max(0,(cam.position.y-25)/260)*1.52)
}

box(board,'#08080a',0,-6,0,446,8,446)
box(ground,lawn,0,-1.4,-42,330,2.8,246)
box(ground,lawn,0,-1.4,145,330,2.8,40)
box(water,sea,0,-1.45,103,330,1,46)
for(let z of [80,126])box(ground,'#d2c9b2',0,.12,z,330,.5,3)
for(let i=0;i<450;i++)box(water,'#86ddd6',rand()*322-161,-.91,82+rand()*42,rand()*3+.4,.02,.1)
// Starting at the southeast gate, travel clockwise. Costs are in UGE Credits.
const plots=[],palette=['#7D5A50','#4A6B8A','#8C4A5E','#B57B45','#A63A3A','#C9A24B','#2E7D4F','#5B6275']
const sides=[
'Launch Gate|Thanamalwila|City Fund|Siyambalanduwa|Income Tax|Polgahawela Railway Station|Buttala|Signal|Wellawaya|Mahiyanganaya',
'Customs Hall|Monaragala|Ceylon Electricity Board|Polonnaruwa|Badulla|Kandy Railway Station|Ratnapura|City Fund|Dambulla|Anuradhapura',
'Rest Plaza|Matara|Signal|Jaffna|Trincomalee|Maradana Railway Station|Kurunegala|Negombo|National Water Supply & Drainage Board|Nuwara Eliya',
'Inspection|Galle|Kandy|City Fund|Sri Jayawardenepura Kotte|Colombo Fort Railway Station|Signal|Colombo|Luxury Tax|Colombo Port City']
const values=[2000,500,0,500,2000,2000,800,0,800,1000,0,1200,1500,1200,1500,2000,1800,0,1800,2000,0,2500,0,2500,3000,2000,3500,3500,1500,4000,500,5000,5000,0,6000,2000,0,8000,1000,10000]
const special={0:['←','COLLECT Rs. 2,000'],2:['◆','FUND CARD'],4:['%','PAY Rs. 2,000'],7:['?','EVENT CARD'],10:['▥','VISITORS'],12:['ϟ','Rs. 1,500'],17:['◆','FUND CARD'],20:['P','REST STOP'],22:['?','EVENT CARD'],28:['≈','Rs. 1,500'],30:['↙','FEE Rs. 500'],33:['◆','FUND CARD'],36:['?','EVENT CARD'],38:['%','PAY Rs. 1,000']}
for(const n of [5,15,25,35])special[n]=['⇆','Rs. 2,000']

function printTile(i,name,color){
 const el=document.createElement('canvas'),w=el.width=i%10?320:480,h=el.height=480,c=el.getContext('2d')
 const event=special[i],ink='#F5F5F5',gold='#C9A24B'
 c.fillStyle=event?'#0A0A0D':'#101014';c.fillRect(0,0,w,h)
 c.fillStyle='rgba(201,162,75,0.45)';c.fillRect(2,2,w-4,2);c.fillRect(2,h-4,w-4,2);c.fillRect(2,2,2,h-4);c.fillRect(w-4,2,2,h-4)
 c.textAlign='center';c.textBaseline='middle'
 function write(str,y,size,col=ink){c.fillStyle=col;c.font='bold '+size+'px Georgia,serif';c.fillText(str,w/2,y,w-24)}
 if(!event){
 c.fillStyle=color;c.fillRect(4,4,w-8,24)
 c.fillStyle=gold;c.fillRect(4,28,w-8,2)
 write('UGE · '+String(i).padStart(2,'0'),64,26,'#8A8A8A')
 }else write(event[0],i%10?100:122,i%10?138:170,[7,22,36].includes(i)?'#C9A24B':'#8A8A8A')
 const parts=name.toUpperCase().split(' ')
 parts.forEach((s,j)=>write(s,(event?248:210)+(j-(parts.length-1)/2)*52,i%10?42:52,ink))
 c.fillStyle='rgba(201,162,75,0.5)';c.fillRect(w*.22,356,w*.56,2)
 write(event?event[1]:'Rs. '+values[i],414,i%10?34:36,gold)
 const map=new T.CanvasTexture(el);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
 return new T.MeshBasicMaterial({map})
}
for(let k=0;k<4;k++){
 const a=k*pi/2,s=Math.sin(a),c=Math.cos(a)
 sides[k].split('|').forEach((name,j)=>{
 const i=k*10+j,u=j?(5-j)*330/9:193.5,x=u*c-193.5*s,z=u*s+193.5*c,w=j?330/9:57
 const color=palette[k*2+(j>=6?1:0)]
 box(board,'#203b48',x,-.86,z,w,2,57,-a)
 const mesh=new T.Mesh(new T.PlaneGeometry(w-1,55.9).rotateX(-pi/2),printTile(i,name,color))
 mesh.position.set(x,.19,z);mesh.rotation.y=-a;board.add(mesh)
 const plot={name,x,z,y:1,mesh,desc:'Space '+(i+1)+' / 40 · '+(special[i]?.[1]||'Property · Rs. '+values[i])}
 mesh.userData.plot=plot;plots.push(plot)
 })
}
function showPlot(f){
 cancelShot()
 if(!standalone){window.parent.postMessage({kind:'plot',tile:plots.indexOf(f)},location.origin);return}

 active=null;$('info').hidden=false;$('title').textContent=f.name;$('desc').textContent=f.desc
 $('visit').hidden=true
 if(!walk){
 ctl.target.set(f.x,0,f.z);cam.position.set(f.x+f.x*.085,Math.max(96,85/cam.aspect),f.z+f.z*.085);ctl.update()
 }
}

function landmark(name,x,z,y,desc,walkX=x,walkZ=z+16){
 const btn=document.createElement('button');btn.className='tag';btn.textContent=name;document.body.append(btn)
 const f={name,x,z,y,desc,walkX,walkZ,btn};sites.push(f);btn.onclick=()=>inspect(f)
}
const streets=[-150,-100,-50,0,50,100,150],avenues=[-150,-100,-50,0,50,144]
function road(x,z,len,vertical){
 const a=vertical?pi/2:0
 box(roads,asphalt,x,.12,z,len,.22,11,a)
 for(let k=-len/2+3;k<len/2;k+=7)box(roads,'#fff3d1',x+(vertical?0:k),.245,z+(vertical?k:0),3,.02,.17,a)
 for(let side of [-1,1])box(roads,'#c8c6b9',x+(vertical?6.4*side:0),.175,z+(vertical?0:6.4*side),len,.31,1.85,a)
}
for(let z of avenues)road(0,z,323,false)
for(let x of streets)road(x,-40,242,true)
for(let x of [-100,0,100]){
 road(x,112,68,true)
 box(roads,'#ddd6c3',x,-.45,103,15,1.1,49)
 for(let s of [-1,1]){
 box(roads,'#f6e8cb',x+s*7,1.1,103,.42,1.7,46)
 for(let z of [88,118])box(roads,'#d3d4ce',x+s*5,-2,z,2,5,3)
 }
}
landmark('Pearl Bridge',0,102,4,'Central crossing over the marina channel.',2,118)
const aoMap=texture(128,c=>{const g=c.createRadialGradient(64,64,8,64,64,64);g.addColorStop(0,'#0008');g.addColorStop(1,'#0000');c.fillStyle=g;c.fillRect(0,0,128,128)})
const shade=new T.MeshBasicMaterial({map:aoMap,transparent:true,depthWrite:false})
function ao(layer,x,z,w){add(layer,new T.PlaneGeometry(w,w).rotateX(-pi/2),shade,x,.06,z)}
function facade(style,floors){
 const map=texture(512,c=>{
 c.fillStyle=['#ceb895','#2d6176','#e6e3d4','#718a95'][style];c.fillRect(0,0,512,512)
 for(let y=0;y<8;y++)for(let x=0;x<8;x++){
 let k=style===1?2:9
 c.fillStyle=['#244553','#476678','#7196a9','#31536a'][Math.floor(rand()*4)]
 c.fillRect(x*64+k,y*64+5,64-2*k,style===1?57:42)
 c.fillStyle='#ffffff4a';c.fillRect(x*64+k,y*64+5,64-2*k,4)
 c.fillStyle='#111c3050';c.fillRect(x*64,y*64,64,4)
 }
 })
 map.repeat.y=floors/8
 const glow=texture(256,c=>{c.fillStyle='black';c.fillRect(0,0,256,256);c.fillStyle='#ffdc8c';for(let i=0;i<64;i++)if(rand()<.39)c.fillRect(i%8*32+5,Math.floor(i/8)*32+4,22,18)})
 glow.repeat.y=floors/8
 const m=new T.MeshStandardMaterial({map,emissiveMap:glow,emissive:0xffffff,emissiveIntensity:0,roughness:.38})
 facades.push(m);return m
}
const heights=[3,5,8,12,18,24],walls=heights.map((v,i)=>facade([0,2,3,1,3,1][i],v))
function block(x,z,w,d,ix){
 const h=heights[ix]*3.35
 solids.push({x,z,w,d,h});ao(city,x,z,w*2.2)
 box(city,'#cfc9bb',x,.36,z,w+2,.7,d+2)
 box(city,walls[ix],x,h/2+.7,z,w,h,d)
 box(city,'#e7e3d4',x,h+.95,z,w+1,.6,d+1)
 box(city,'#8897a0',x,h+1.35,z,w-2,.25,d-2)
 box(city,'#ccd1cc',x+1,h+2.2,z,5,2,4)
 for(let j=0;j<3;j++)box(city,'#656f74',x-3,h+2,z+j*1.7-2,1.4,1,1.3)
 if(ix>2)for(let y=10;y<h;y+=10)box(city,'#b2c6cb',x,y,z,w+.4,.48,d+.4)
}
function tree(x,z){
 const h=4+rand()*4
 cyl(green,'#705333',x,h*.34,z,.21,.39,h*.68,6)
 ao(green,x,z,h*1.6)
 for(let i=0;i<3;i++)add(green,new T.SphereGeometry(h*(.32+rand()*.13),9,7),['#467c3b','#74a24b','#306646'][i],x+rand()*3-1.5,h-i*.83,z+rand()*3-1.5)
}
for(let x=-125;x<=125;x+=50)for(let z=-125;z<=75;z+=50){
 if(z===75){for(let j=0;j<6;j++)tree(x+rand()*32-16,61+rand()*12);continue}
 if(x===25&&z===25)continue
 if((x>=75&&z>=-25)||(x===-125&&z===-75)){
 for(let j=0;j<22;j++)tree(x+rand()*31-15,z+rand()*31-15)
 if(z<0)for(let j=0;j<3;j++)add(ground,new T.SphereGeometry(1,20,12).scale(12,3+j,12),'#69984b',x+j*3-4,0,z)
 continue
 }
 if(x===-25&&z===-25||x===-75&&z===-75){block(x,z,26,23,5);continue}
 for(let dx of [-8.7,8.7])for(let dz of [-8.7,8.7]){
 if(rand()<.19){tree(x+dx,z+dz);continue}
 block(x+dx,z+dz,11+rand()*4,11+rand()*4,Math.floor(rand()*(x<40&&z<0?5:2)))
 }
}
landmark('Crown Exchange',-25,-25,88,'24-storey glass tower overlooking the financial district.',-25,-8)
landmark('Harbour Heights',-75,-75,88,'Western office quarter and roof terraces.',-75,-57)
landmark('Canopy Park',102,-25,12,'Sheltered woodland and rolling lawns.',100,-8)
block(25,25,27,20,0)
for(let i=-3;i<=3;i++)cyl(city,'#fff2d3',25+i*3.7,5,37,.8,1,10)
box(city,'#e8d5b3',25,10.5,37,29,1,5)
cyl(city,'#638d85',25,13,25,4,8,4,32)
landmark('UGE Bank',25,25,19,'Civic hall with a seven-column arcade.',25,44)
wheel.position.set(-73,17,69)
add(wheel,new T.TorusGeometry(15,.45,8,64),'#fdf4df',0,0,0)
const cabinInst=new T.InstancedMesh(new T.BoxGeometry(2,2,2),new T.MeshStandardMaterial({color:0xffffff}),16)
const spokeInst=new T.InstancedMesh(new T.BoxGeometry(.17,30,.17),material('#f5f0dd'),16)
const dummy=new T.Object3D(),tmpCol=new T.Color()
for(let j=0;j<16;j++){
 let a=j*pi/8
 dummy.position.set(15*Math.cos(a),15*Math.sin(a),0);dummy.rotation.set(0,0,0);dummy.updateMatrix()
 cabinInst.setMatrixAt(j,dummy.matrix)
 cabinInst.setColorAt(j,tmpCol.set(j%2?'#ed6848':'#ffcc62'))
 dummy.position.set(0,0,0);dummy.rotation.set(0,0,a);dummy.updateMatrix()
 spokeInst.setMatrixAt(j,dummy.matrix)
}
cabinInst.instanceMatrix.needsUpdate=true;if(cabinInst.instanceColor)cabinInst.instanceColor.needsUpdate=true
spokeInst.instanceMatrix.needsUpdate=true
wheel.add(cabinInst,spokeInst)
for(let k of [-1,1])box(city,'#e3d3bf',-73,8.5,69+k*2,1.6,17,1.4)
landmark('Tide Wheel',-73,69,36,'A 30-metre observation wheel on the promenade.',-73,79)
const carBodyGeo=new T.BoxGeometry(4.3,1.05,1.9),carCabGeo=new T.BoxGeometry(2.55,.7,1.78),carChasGeo=new T.BoxGeometry(3.35,.55,2)
const carBodies=new T.InstancedMesh(carBodyGeo,new T.MeshStandardMaterial({color:0xffffff}),54)
const carCabs=new T.InstancedMesh(carCabGeo,material('#324858'),54)
const carChas=new T.InstancedMesh(carChasGeo,material('#181e23'),54)
const carPalette=['#f0f0e7','#234456','#cf5433','#f1bd4d']
for(let i=0;i<54;i++){
 const j=Math.floor(i/6),dir=j%2?1:-1
 const cx=[-138,-116,-82,-66,-28,19,65,85,128][j],cz=avenues[i%6]+dir*4.25,rot=dir===1?0:pi
 dummy.rotation.set(0,rot,0)
 dummy.position.set(cx,.93,cz);dummy.updateMatrix();carBodies.setMatrixAt(i,dummy.matrix);carBodies.setColorAt(i,tmpCol.set(carPalette[i%4]))
 dummy.position.set(cx,1.68,cz);dummy.updateMatrix();carCabs.setMatrixAt(i,dummy.matrix)
 dummy.position.set(cx,.54,cz);dummy.updateMatrix();carChas.setMatrixAt(i,dummy.matrix)
 traffic.push({position:new V(cx,0,cz)})
}
carBodies.instanceMatrix.needsUpdate=true;if(carBodies.instanceColor)carBodies.instanceColor.needsUpdate=true
carCabs.instanceMatrix.needsUpdate=true;carChas.instanceMatrix.needsUpdate=true
carBodies.receiveShadow=carCabs.receiveShadow=carChas.receiveShadow=true
cars.add(carBodies,carCabs,carChas)
const lamp=new T.MeshBasicMaterial({color:'#fff2ce'})
for(let x=-140;x<150;x+=20)for(let z of [-57,43,137]){
 cyl(roads,'#3e535d',x,3,z,.09,.16,6,6);box(roads,lamp,x,6,z,.78,.55,.78)
}
for(let x=-145;x<150;x+=9)tree(x,157)
for(const {parent,m,list} of staticParts.values()){
 const mesh=new T.Mesh(mergeGeometries(list),m)
 mesh.castShadow=[city,green].includes(parent)&&m!==shade;mesh.receiveShadow=true;mesh.updateMatrix();mesh.matrixAutoUpdate=false;parent.add(mesh)
 list.forEach(g=>g.dispose())
}
staticParts.clear()
// Freestanding walnut tabletop. The board base ends at y=-10.
const table=layer('Walnut table'),paper=layer('Notes and cards')
const wood=new T.TextureLoader().load('data:image/jpeg;base64,__WALNUT__')
wood.colorSpace=T.SRGBColorSpace;wood.anisotropy=8
const garden=new T.TextureLoader().load('data:image/jpeg;base64,__GARDEN__')
garden.colorSpace=T.SRGBColorSpace
const polish=new T.MeshStandardMaterial({map:wood,roughness:.43,metalness:.035,fog:false})
const brass=new T.MeshStandardMaterial({color:0xe5b35e,roughness:.3,metalness:.45,fog:false})
function furniture(parent,geo,mat,x,y,z){
 const mesh=new T.Mesh(geo,mat);mesh.position.set(x,y,z);parent.add(mesh);return mesh
}
const timber=furniture(table,new T.CircleGeometry(400,192).rotateX(-pi/2),polish,0,-10.02,0)
timber.receiveShadow=true
furniture(table,new T.CylinderGeometry(400,396,24,192),material('#71351f'),0,-22.1,0)
for(const [radius,tube,height,mat] of [[380,1.1,-10,brass],[384,.48,-10,brass],[399,2,-11.8,material('#874421')],[398,1.1,-21,brass]]){
 furniture(table,new T.TorusGeometry(radius,tube,10,192).rotateX(-pi/2),mat,0,height,0)
}
function stationery(x,z,angle,label,ink,card=false,thick=.6){
 const pack=new T.Group;paper.add(pack);pack.position.set(x,-9.94,z);pack.rotation.y=angle
 const w=card?38:63,d=card?53:29
 const face=texture(512,(c,s)=>{
  c.fillStyle=card?ink:ink;c.fillRect(0,0,s,s)
  c.fillStyle='#C9A24B'
  for(const k of [12,22]){
   c.fillRect(k,k,512-k*2,3);c.fillRect(k,509-k,512-k*2,3)
   c.fillRect(k,k,3,512-k*2);c.fillRect(509-k,k,3,512-k*2)
  }
  c.textAlign='center';c.textBaseline='middle'
  c.font=card?'bold 37px Georgia':'bold 44px Georgia';c.fillText('UGE',256,79)
  c.font=card?'bold 54px Georgia':'bold 168px Georgia';c.fillText(card?label:'Rs. '+label,256,248,426)
  c.font=card?'bold 23px Arial':'bold 30px Arial';c.fillText(card?'APPAGE CITY':'RESERVE NOTE',256,427)
  if(!card){
   for(const x of [62,450])for(let i=0;i<11;i++)c.fillRect(x-10,122+24*i,20,10)
  }
 })
 const shadow=furniture(pack,new T.PlaneGeometry(w+2,d+2).rotateX(-pi/2),new T.MeshBasicMaterial({color:0x000000,opacity:.5,transparent:true,depthWrite:false}),thick*.48,.06,-thick*.35)
 const stock=furniture(pack,new T.BoxGeometry(w,thick,d),material('#141416'),0,thick/2+.12,0)
 stock.castShadow=true
 furniture(pack,new T.PlaneGeometry(w,d).rotateX(-pi/2),new T.MeshStandardMaterial({map:face,roughness:.75,fog:false}),0,thick+.15,0)
}
const chipStacks=[]
for(const [x,z,a] of [[-277,69,1.28],[279,-74,-1.35],[-88,-278,2.94],[79,278,.2]]){
 for(let j=0;j<3;j++){
 const b=a+.13*j
 stationery(x-14*j*Math.sin(a),z+14*j*Math.cos(a),b,['20','50','100'][j],['#132a1e','#17171a','#1a241b'][j],false,.75+j*.55)
 }
 const stack=new T.Group;scene.add(stack);stack.position.set(x+32*Math.cos(a),-9.9,z+32*Math.sin(a))
 for(let c=0;c<5;c++){
  const chip=new T.Mesh(new T.CylinderGeometry(5.5,5.5,1.2,24),material(c%2?'#C9A24B':'#151518'))
  chip.position.y=c*1.25+.6;chip.castShadow=true;stack.add(chip)
 }
 chipStacks.push(stack)
}
stationery(-111,276,-.22,'SIGNAL','#133f56',true,6)
stationery(111,-277,3.28,'FUND','#8d3834',true,6)
stationery(-279,-92,1.7,'TITLE','#285949',true,4)
stationery(277,100,-1.72,'TITLE','#285949',true,4)

// Indoor library. Wall groups cut away individually as the camera orbits.
const room=layer('Game room'),roomWalls=[],lamps=[]
const ivory=material('#f3e2bc'),oak=material('#59301e'),walnut=material('#321f1b'),plaster=material('#41615c')
const linen=new T.MeshBasicMaterial({color:0xffe1a0}),glass=new T.MeshBasicMaterial({map:garden,color:0xfff7db,fog:false})
const cube=new T.BoxGeometry()
function beam(g,m,x,y,z,w,h,d){
 const b=furniture(g,cube,m,x,y,z);b.scale.set(w,h,d);return b
}
function group(parent,x,y,z,angle=0){
 const g=new T.Group;parent.add(g);g.position.set(x,y,z);g.rotation.y=angle;return g
}
const parquet=wood.clone();parquet.repeat.set(1,.092);parquet.offset.y=.014;parquet.needsUpdate=true
const boards=['#be9c82','#d9b490','#aa8768','#cda480'].map(color=>new T.MeshStandardMaterial({map:parquet,color}))
const floor=group(room,0,0,0)
beam(floor,walnut,0,-263,0,3700,12,3700)
for(let j=-9;j<=9;j++)for(let i=-9;i<=9;i++){
 const vertical=(j+i)&1
 for(const offset of [-47.5,47.5]){
 const b=beam(floor,boards[Math.floor(rand()*4)],j*190+(vertical?offset:0),-254,i*190+(vertical?0:offset),189,6,94)
 if(vertical)b.rotation.y=pi/2
 }
}
// A woven rug and turned central pedestal
for(const [i,d] of [1010,987,973,948,925,901,892].entries()){
 beam(floor,material(['#66302a','#cb974f','#263e43','#8b4631','#cfaa76','#203a41','#26484d'][i]),0,-249+i*.48,0,d,1,d*.94)
}
for(let side of [-1,1])for(let i=-11;i<=11;i++){
 beam(floor,brass,side*478,-245,i*38,13,1,13).rotation.y=pi/4
 beam(floor,brass,i*39,-245,side*449,13,1,13).rotation.y=pi/4
}
for(const [y,rt,rb,h,m] of [[-135,83,69,202,oak],[-226,90,143,37,walnut],[-202,87,87,11,brass],[-48,155,90,30,walnut]]){
 furniture(floor,new T.CylinderGeometry(rt,rb,h,48),m,0,y,0)
}
const bookColors=['#854036','#324b5c','#a26c34','#40685b','#d0a879','#68333b'].map(material)
function shelf(g,x){
 beam(g,walnut,x,51,-597,206,530,62)
 for(let s of [-1,1])beam(g,oak,x+s*103,51,-565,11,538,66)
 for(let j=0;j<7;j++){
 const y=-156+j*79
 beam(g,oak,x,y,-565,209,9,75)
 if(j===6)break
 for(let k=0;k<16;k++){
 const h=39+rand()*27,u=x-89+k*11.8
 beam(g,bookColors[Math.floor(rand()*6)],u,y+5+h/2,-551,11,h,41)
 beam(g,brass,u,y+h-5,-530,9,2,1)
 }
 }
 beam(g,brass,x,327,-563,222,4,79)
}
function floorLamp(g,x){
 const z=-468
 furniture(g,new T.CylinderGeometry(44,52,10,32),walnut,x,-241,z)
 furniture(g,new T.CylinderGeometry(5,6,309,16),brass,x,-87,z)
 furniture(g,new T.CylinderGeometry(37,61,83,40),linen,x,97,z)
 for(const [y,radius] of [[56,61],[138,37]])furniture(g,new T.CylinderGeometry(radius,radius,4,40),brass,x,y,z)
 const glow=new T.PointLight(0xffb569,9000,495,1.65);glow.position.set(x,79,z+35);g.add(glow);lamps.push(glow)
}
function chair(g,x,z,angle){
 const seat=group(g,x,0,z,angle),leather=material('#813f25')
 for(let s of [-1,1])for(let t of [-1,1])beam(seat,oak,72*s,-186,68*t,11,119,11)
 furniture(seat,new RoundedBoxGeometry(184,41,165,3,14),leather,0,-122,0)
 furniture(seat,new RoundedBoxGeometry(191,186,34,3,16),leather,0,-50,-81)
 for(let j=-3;j<=3;j++)furniture(seat,new RoundedBoxGeometry(24,147,19,2,8),material('#a65731'),j*24,-44,-63)
 for(let s of [-1,1])beam(seat,oak,s*92,-46,0,12,18,158)
}
for(let k=0;k<4;k++){
 const g=group(room,0,0,0,k*pi/2);roomWalls.push(g)
 beam(g,plaster,0,198,-649,1310,908,20)
 for(let y of [-229,-35,490,514,599])beam(g,y===490?brass:ivory,0,y,-630,1290,y===490?5:20,23)
 for(let x=-600;x<=600;x+=100)beam(g,oak,x,-132,-631,5,175,15)
 if(k%2===0){
 beam(g,walnut,0,211,-621,504,484,29)
 beam(g,glass,0,211,-602,470,448,6)
 for(let x of [-235,-80,80,235])beam(g,ivory,x,211,-590,10,459,16)
 for(let y of [-11,137,285,432])beam(g,ivory,0,y,-590,481,10,17)
 beam(g,ivory,0,-20,-578,520,16,63)
 for(let s of [-1,1]){
 shelf(g,436*s)
 for(let j=0;j<8;j++)furniture(g,new T.CylinderGeometry(9,11,585,10),material(j%2?'#762e24':'#a34b35'),s*(223+j*11),159,-567+Math.sin(j*2)*7)
 }
 chair(g,-164,-443,.22);chair(g,164,-443,-.22)
 }else{
 shelf(g,-385);shelf(g,385)
 for(let j=-1;j<=1;j++){
 const x=j*158
 beam(g,brass,x,185,-618,139,204,18)
 beam(g,ivory,x,185,-606,130,194,9)
 beam(g,bookColors[j+2],x,185,-600,107,171,6)
 furniture(g,new T.CircleGeometry(36,36),brass,x,208,-596)
 for(let n=-3;n<=3;n++)beam(g,plaster,x+n*13,126,-593,11,40+30*Math.cos(n),4)
 }
 chair(g,0,-467,0)
 }
 floorLamp(g,k%2?215:-294)
}
// Merge per wall so the camera-side furniture can be hidden without extra draw calls.
for(const g of [floor,...roomWalls]){
 g.updateWorldMatrix(true,true)
 const inverse=g.matrixWorld.clone().invert(),batch=new Map(),old=[]
 g.traverse(o=>{
 if(!o.isMesh)return
 if(!batch.has(o.material))batch.set(o.material,[])
 batch.get(o.material).push(o.geometry.clone().applyMatrix4(inverse.clone().multiply(o.matrixWorld)))
 old.push(o)
 })
 for(const o of old)o.removeFromParent()
 for(const [m,geos] of batch){
 const mesh=furniture(g,mergeGeometries(geos),m,0,0,0)
 mesh.receiveShadow=true;geos.forEach(x=>x.dispose())
 }
}
// Keep the number of point lights constant when walls cut away.
room.updateMatrixWorld(true)
for(const l of lamps)room.attach(l)
for(const w of roomWalls){
 w.traverse(obj=>{
  if(!obj.isMesh)return
  obj.material=obj.material.clone()
  obj.material.transparent=true
  if(obj.material.map===garden)obj.userData.windowPane=true
 })
}
r.shadowMap.autoUpdate=false
r.shadowMap.needsUpdate=true
let priorLightX=1e9,priorLightY=1e9,priorLightZ=1e9,priorLightNight=null
function roomLighting(){
 const p=cam.position
 if(priorLightX===p.x&&priorLightY===p.y&&priorLightZ===p.z&&priorLightNight===night)return
 priorLightX=p.x;priorLightY=p.y;priorLightZ=p.z;priorLightNight=night
 const near=[-p.z,-p.x,p.z,p.x]
 roomWalls.forEach((g,i)=>{
  const opacity=1-T.MathUtils.smoothstep(near[i],340,485)
  g.visible=opacity>0
  if(g.userData.opacity!==opacity||g.userData.night!==night){
   g.userData.opacity=opacity;g.userData.night=night
   g.traverse(o=>{
    if(!o.isMesh)return
    o.material.opacity=opacity
    if(o.userData.windowPane)o.material.color.set(night?0x33446a:0xfff7db)
    if(o.geometry&&o.material.isMeshBasicMaterial&&!o.material.map)o.material.color.set(night?0xffb45e:0xffe6b5)
   })
  }
 })
 // Improve depth precision on distant, nearly coplanar board details.
 const clip=walk?.12:Math.max(.25,Math.min(34,p.y*.055))
 if(Math.abs(cam.near-clip)>.002){cam.near=clip;cam.updateProjectionMatrix()}
 glass.color.set(night?0x33446a:0xfff7db)
 linen.color.set(night?0xffb45e:0xffe6b5)
 for(const l of lamps)l.intensity=night?21000:9500
}
let walk=false,yaw=0,pitch=0,active,night=false,drag,keys={},last=0
const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches
if(innerWidth>980)$('layers').open=true
if(reduced)$('speed').value=0
function lighting(){
 $('night').classList.toggle('on',night);$('night').textContent=night?'Day':'Night'
 scene.background=garden;scene.backgroundIntensity=night?.03:1.04;sun.color.set(night?'#c8dcff':'#ffe2b6')
 scene.fog=new T.FogExp2(night?0x000000:0xffefd5,night?.00075:.00031)
 sky.intensity=night?.82:1.78;sun.intensity=night?.26:2.25
 sky.color.set(night?'#809eff':'#dff4ff')
 facades.forEach(m=>m.emissiveIntensity=night?1.35:0)
 lamp.color.set(night?'#ffd278':'#fff2ce')
}
$('night').onclick=()=>{night=!night;lighting()};lighting()
for(const [name,obj] of Object.entries(layers)){
 const row=document.createElement('label'),cb=document.createElement('input');cb.type='checkbox';cb.checked=name!=='Labels'
 row.append(name,cb);$('checks').append(row);cb.onchange=()=>{obj.visible=cb.checked;r.shadowMap.needsUpdate=true}
}
let resized=true
function resize(){
 resized=true
 cam.aspect=innerWidth/innerHeight;cam.far=Math.max(5200,3400/cam.aspect);cam.updateProjectionMatrix()
 r.setPixelRatio(Math.min(devicePixelRatio,match?.low?1:1.25));r.setSize(innerWidth,innerHeight)
}
onresize=resize;
function mode(w){
 cancelShot()
 walk=w;ctl.enabled=!w;$('pad').hidden=!w;keys={}
 $('walk').classList.toggle('on',w);$('orbit').classList.toggle('on',!w)
 $('tip').textContent=w?'Drag to look · WASD to walk':'Drag to orbit · Scroll to zoom · Right drag to pan'
}
function reset(top=false){
 mode(false);active=null;$('info').hidden=true
 const k=Math.max(1,1/cam.aspect)
 ctl.maxDistance=1250*k
 ctl.target.set(0,0,top?0:36);cam.position.set(...(top?[0,Math.max(542*k,535*innerHeight/Math.max(220,innerHeight-125)),.01]:[125*k,357*k,611*k]))
 ctl.update()
}
function inspect(f){
 cancelShot()
 $('visit').hidden=false
 active=f;$('title').textContent=f.name;$('desc').textContent=f.desc;$('info').hidden=false
 if(!walk){ctl.target.set(f.x,f.y*.4,f.z);cam.position.set(f.x+62,f.y+57,f.z+88);ctl.update()}
}
function enter(f){
 mode(true);cam.position.set(f?.walkX??-8,2.1,f?.walkZ??76)
 yaw=f?Math.atan2(f.walkX-f.x,f.walkZ-f.z):0;pitch=f?.y>40?.55:.08
 $('info').hidden=true
}
$('walk').onclick=()=>enter(active);$('visit').onclick=()=>enter(active)
$('orbit').onclick=()=>reset();$('reset').onclick=()=>reset();$('top').onclick=()=>reset(true)
$('close').onclick=()=>{$('info').hidden=true;active=null}
onkeydown=e=>{keys[e.key.toLowerCase()]=true;if(e.key.toLowerCase()==='r'||e.key==='Escape')reset()}
onkeyup=e=>keys[e.key.toLowerCase()]=false;onblur=()=>keys={}
for(let b of document.querySelectorAll('[data-k]')){
 b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);keys[b.dataset.k]=true}
 b.onlostpointercapture=()=>keys[b.dataset.k]=false
}
canvas.addEventListener('pointerdown',e=>{drag=[e.clientX,e.clientY,e.clientX,e.clientY];if(walk)canvas.setPointerCapture(e.pointerId)})
canvas.addEventListener('pointermove',e=>{
 if(!walk||!drag)return
 yaw-=(e.clientX-drag[0])*.005;pitch=T.MathUtils.clamp(pitch-(e.clientY-drag[1])*.005,-1.4,1.4)
 drag[0]=e.clientX;drag[1]=e.clientY
})
const ray=new T.Raycaster
canvas.addEventListener('pointercancel',()=>drag=null)
canvas.addEventListener('pointerup',e=>{
 if(drag&&Math.hypot(e.clientX-drag[2],e.clientY-drag[3])<5){
 ray.setFromCamera(new T.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),cam)
 const hit=ray.intersectObjects([board,city,green,roads,water,ground].filter(g=>g.visible))[0]
 if(hit?.object.userData.plot){showPlot(hit.object.userData.plot);drag=null;return}
 if(hit){
 const {x,z}=hit.point
 const f=sites.find(f=>Math.hypot(f.x-x,f.z-z)<17)
 const building=solids.find(b=>Math.abs(x-b.x)<=b.w/2+.1&&Math.abs(z-b.z)<=b.d/2+.1)
 if(f)inspect(f)
 else if(building&&city.visible)inspect({name:'City block '+(solids.indexOf(building)+1),desc:Math.round(building.h)+' m · '+Math.round(building.h/3.35)+' floors',...building,y:building.h,walkX:building.x,walkZ:building.z+(building.z%50<0?(building.z%50<-25?-1:1):(building.z%50>25?1:-1))*12})
 }
 }
 drag=null
})
function clear(x,z){
 return Math.abs(x)<163&&Math.abs(z)<163&&(z<80||z>126||Math.abs(x-Math.round(x/100)*100)<6)&&(!city.visible||!solids.some(b=>Math.abs(x-b.x)<b.w/2+.65&&Math.abs(z-b.z)<b.d/2+.65))
}
// Multiplayer rendering. Only the standalone preview generates sample rolls.
const standalone=window.parent===window
const pieces=new T.Group;scene.add(pieces)
const slot=(i,x,z,y)=>{const a=Math.floor(i/10)*pi/2
 return new V(plots[i].x+x*Math.cos(a)-z*Math.sin(a),y,plots[i].z+x*Math.sin(a)+z*Math.cos(a))}
const markers=[],estates=[],samples={1:1,6:2,13:3,18:1,23:2,27:3,32:1,37:3}
const halo=new T.Mesh(new T.RingGeometry(8.7,9.6,48),new T.MeshBasicMaterial({color:0xffda55,side:T.DoubleSide}))
halo.rotation.x=-pi/2;pieces.add(halo)
const selectMat=new T.MeshBasicMaterial({color:0xffca41,transparent:true,opacity:.32})
const focusTile=new T.Mesh(new T.PlaneGeometry(1,1),selectMat);pieces.add(focusTile)
let match,preview=true
function pawn(color){
 const root=new T.Group;pieces.add(root)
 root.scale.set(1.4,1.7,1.4)
 const enamel=new T.MeshStandardMaterial({color,metalness:.18,roughness:.2,emissive:color,emissiveIntensity:.25})
 cyl(root,'#102038',0,1,0,5.6,6,2,24)
 cyl(root,enamel,0,3,0,5,5.6,2,24)
 cyl(root,enamel,0,8,0,2.4,4.3,9,24)
 cyl(root,'#fae9ab',0,11,0,3.7,3.7,1,24)
 add(root,new T.SphereGeometry(4.3,24,16),enamel,0,15,0)
 return root
}
function estate(i,level,owner,demo){
 const root=new T.Group;pieces.add(root)
 root.position.copy(slot(i,0,-21,.26));root.rotation.y=-Math.floor(i/10)*pi/2
 box(root,owner||'#C9A24B',0,.52,0,32,1,10)
 if(demo)for(let n=-14;n<=14;n+=4)box(root,'#222226',n,1.09,4,.95,.15,1.6)
 if(level===3){
 box(root,'#1c1c20',0,9.5,0,19,18,8)
 box(root,'#C9A24B',0,18.8,0,21,1.3,10)
 box(root,'#2c2824',0,20.2,0,13,2,6)
 for(let x=-6;x<=6;x+=4)for(let y of [5,10,15])box(root,'#e8c574',x,y,0,2.1,2.8,8.2)
 }else for(let n=0;n<level;n++){
 const x=level===1?0:n?7:-7
 box(root,'#8c877e',x,5,0,10,8,8)
 add(root,new T.ConeGeometry(8.6,6,4),'#5e5a53',x,12,0,pi/4)
 box(root,'#1c1c20',x,3.6,0,2.6,5,8.15)
 }
 return root
}
function refresh(){
 if(!match)return
 for(let i=0;i<match.players.length;i++)if(!markers[i])markers.push(pawn(match.players[i].color))
 const lands=new Map(match.properties.map(p=>[p.tileId,p]))
 const owners=new Map(match.players.map(p=>[p.id,p]))
 for(let i=0;i<40;i++){
  const land=lands.get(i)
  const owner=land && owners.get(land.ownerId)
  const demo=!owner && preview && !!samples[i]
  const level=owner ? land.buildingLevel : demo ? samples[i] : null
  const color=owner ? (land.mortgaged?'#868b90':owner.color) : null
  const old=estates[i]
  if(old){
   if(old.level===level && old.color===color && old.demo===demo)continue
   pieces.remove(old.root)
   old.root.traverse(o=>o.geometry?.dispose())
   estates[i]=null
  }
  if(level!==null)estates[i]={root:estate(i,level,color,demo),level,color,demo}
 }
}
$('samples').onclick=()=>{preview=!preview;$('samples').classList.toggle('on',preview);$('samples').textContent=preview?'Samples on':'Samples off';refresh()}
// Dice are a second 3D pass, independent of board orbit. Each inverse face maps to +Z.
const tray=new T.Scene,eye=new T.OrthographicCamera(-3,3,1.6,-1.6,.1,50)
eye.position.z=12
tray.add(new T.AmbientLight(0xffffff,1.9))
const keyLight=new T.DirectionalLight(0xffedda,2.3);keyLight.position.set(-4,7,9);tray.add(keyLight)
const faces=[[0,0,0],[0,pi/2,0],[pi/2,0,0],[-pi/2,0,0],[0,-pi/2,0],[0,pi,0]]
const dots=[[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]]
const dice=[0,1].map(j=>{
 const obj=new T.Group;tray.add(obj)
 add(obj,new RoundedBoxGeometry(1.72,1.72,1.72,3,.16),j?'#141416':'#F2EDE2',0,0,0)
 faces.forEach((rot,i)=>{
 const face=new T.Group;face.rotation.set(...rot);obj.add(face)
 for(const n of dots[i])add(face,new T.CircleGeometry(.125,18),'#C9A24B',(n%3-1)*.46,(Math.floor(n/3)-1)*.46,.864)
 })
 return obj
})
// Blend in during the roll, track horizontally through each hop, then restore the user's framing.
let tracking=true,shot=null
function cancelShot(){
 if(shot){shot=null;ctl.enabled=!walk}
}
$('follow').onclick=()=>{
 tracking=!tracking
 $('follow').classList.toggle('on',tracking)
 $('follow').textContent=tracking?'Follow on':'Follow off'
 if(!tracking)cancelShot()
}
function track(dt){
 if(!match||!tracking||walk||match.still){cancelShot();return}
 const moving=match.phase==='moving', rolling=match.phase==='rolling'
 const i=match.players.findIndex(p=>p.id===match.currentPlayerId)
 if((moving||rolling)&&i>=0){
  if(!shot)shot={eye:cam.position.clone(),aim:ctl.target.clone(),dir:new V(),hold:0}
  shot.i=i;shot.hold=.85;ctl.enabled=false
 }else if(shot)shot.hold-=dt
 if(!shot)return
 if(shot.hold>0){
  const pos=markers[shot.i].position
  const aim=followAim.set(pos.x,14,pos.z)
  // Hold the initial orbit heading, including when crossing the far edge.
  if(!shot.dir.lengthSq()){
   shot.dir.copy(shot.eye).sub(shot.aim);shot.dir.y=0
   if(shot.dir.lengthSq()<.001)shot.dir.set(0,0,1)
   shot.dir.normalize()
  }
  const range=Math.max(1, .85/cam.aspect)
  const eye=followEye.copy(aim).addScaledVector(shot.dir,69*range)
  eye.y+=155*range
  const blend=1-Math.exp(-dt*(rolling?3.5:9))
  ctl.target.lerp(aim,blend);cam.position.lerp(eye,blend)
 }else{
  const blend=1-Math.exp(-dt*4.3)
  ctl.target.lerp(shot.aim,blend);cam.position.lerp(shot.eye,blend)
  if(shot.hold< -1.35){cam.position.copy(shot.eye);ctl.target.copy(shot.aim);cancelShot()}
 }
 ctl.update()
}

const pawnPaths=[],followAim=new V,followEye=new V
function drawPieces(now){
 if(!match)return
 const {players,phase,currentPlayerId,at,diceResult,origin,still,selected}=match
 const moving=phase==='moving'
 markers.forEach((o,k)=>{
 const p=players[k];o.visible=!!p&&!p.out;if(!o.visible)return
 const lead=p.id===currentPlayerId
 let f=p.position
 if(lead&&moving&&diceResult){
 const steps=diceResult[0]+diceResult[1]
 f=origin+T.MathUtils.clamp(steps-(at-now)/280,0,steps)
 if(still)f=Math.floor(f)
 }
 const i=Math.floor(f)%40,u=f%1
 const path=pawnPaths[k]??=Array.from({length:40},(_,n)=>slot(n,k%2?8.8:-8.8,k<2?-6:12,.5))
 o.position.copy(path[i]).lerp(path[(i+1)%40],u*u*(3-2*u))
 o.position.y+=Math.sin(u*pi)*10
 if(lead){halo.position.copy(o.position);halo.position.y=.61}
 })
 focusTile.visible=selected>=0&&selected<40
 if(focusTile.visible){
 focusTile.position.copy(slot(selected,0,0,.23))
 focusTile.rotation.set(-pi/2,-Math.floor(selected/10)*pi/2,0,'YXZ')
 focusTile.scale.set(selected%10?35:55,55,1)
 }
 if(!diceResult)return
 const f=phase==='rolling'&&!still?T.MathUtils.clamp(1-(at-now)/1600,0,1):1
 dice.forEach((o,j)=>{
 const rot=faces[diceResult[j]-1],spin=(1-f)**2
 o.rotation.set(-rot[0]+spin*pi*6,-rot[1]+spin*pi*(j?8:-8),spin*pi*4)
 o.position.set((j?1:-1)*(1.06+.43*spin),Math.abs(Math.sin(f*pi*4))*(1-f)*.49,0)
 })
}
function drawDice(){
 if(!match?.diceResult)return
 const w=match.phase==='rolling'?Math.min(innerWidth*.86,innerHeight*1.2,440):Math.min(innerWidth*.65,innerHeight*.62,260),h=w*3.2/6
 r.autoClear=false;r.clearDepth();r.setViewport((innerWidth-w)/2,match.phase==='rolling'?(innerHeight-h)/2:shot?innerHeight-h-3:55,w,h)
 r.render(tray,eye);r.setViewport(0,0,innerWidth,innerHeight);r.autoClear=true
}
function receive(x){
 if(match&&x.revision<match.revision)return
 match=x;refresh()
 if(x.phase==='rolling'&&walk&&tracking)reset()
 if(x.low!==undefined&&r.shadowMap.enabled===x.low){r.shadowMap.enabled=!x.low;r.shadowMap.needsUpdate=true;resize()}
}
window.addEventListener('message',e=>{
 if(!standalone&&e.source===window.parent&&e.origin===location.origin&&e.data?.kind==='match'){if(!match&&!night){night=true;lighting()}receive(e.data)}
})
$('demo').hidden=!standalone
if(standalone){
 const players=['#11c8a5','#f05e48','#6974f6','#ffbc28'].map((color,i)=>({id:i,color,position:0}))
 receive({players,currentPlayerId:0,properties:[],phase:'waiting',selected:-1,offset:0,still:reduced,revision:0})
 $('demo').onclick=()=>{
 if(match.phase!=='waiting')return
 const p=players[match.currentPlayerId]
 const rolls=[1+Math.floor(Math.random()*6),1+Math.floor(Math.random()*6)]
 Object.assign(match,{phase:'rolling',origin:p.position,diceResult:rolls,at:Date.now()+1600})
 $('demo').disabled=true
 setTimeout(()=>{
 const n=rolls[0]+rolls[1]
 match.phase='moving';match.at=Date.now()+n*280
 setTimeout(()=>{p.position=(p.position+n)%40;match.phase='waiting';match.currentPlayerId=(p.id+1)%4;$('demo').disabled=false},n*280)
 },1600)
 }
}
resize()
const siteProjection=new V
// Repaint only the spinning wheel when the rest of the view is unchanged.
// A conservative world-space box encloses every rotation, including cabins.
const wheelCorner=new V,priorMat=new Float32Array(32)
let priorFlags='',priorMatch
function renderBoard(){
 cam.updateMatrixWorld()
 const mw=cam.matrixWorld.elements,pm=cam.projectionMatrix.elements
 let camChanged=false
 for(let i=0;i<16;i++){
  if(priorMat[i]!==mw[i]||priorMat[i+16]!==pm[i]){camChanged=true;priorMat[i]=mw[i];priorMat[i+16]=pm[i]}
 }
 const flags=`${night}|${preview}|${poster.version}|${wood.version}|${garden.version}|${match?.phase}|${match?.selected}|${match?.currentPlayerId}|${!!shot}|${ground.visible}|${water.visible}|${roads.visible}|${city.visible}|${green.visible}|${cars.visible}|${board.visible}|${labels.visible}|${signage.visible}|${table.visible}|${paper.visible}|${room.visible}`
 const full=resized||camChanged||priorFlags!==flags||priorMatch!==match||r.shadowMap.needsUpdate||
  match?.phase==='moving'||match?.phase==='rolling'||!r.setScissorTest
 priorFlags=flags;priorMatch=match;resized=false
 if(!full){
  if(match?.still||!city.visible)return
  let left=1,right=-1,bottom=1,top=-1
  for(let i=0;i<8;i++){
   const p=wheelCorner.set(i&1?18:-18,i&2?18:-18,i&4?2:-2).add(wheel.position).applyMatrix4(cam.matrixWorldInverse)
   if(p.z>=-cam.near){left=bottom=-1;right=top=1;break}
   p.applyMatrix4(cam.projectionMatrix)
   left=Math.min(left,p.x);right=Math.max(right,p.x)
   bottom=Math.min(bottom,p.y);top=Math.max(top,p.y)
  }
  const x=Math.max(0,Math.floor((left+1)*innerWidth/2)-3)
  const y=Math.max(0,Math.floor((bottom+1)*innerHeight/2)-3)
  const w=Math.min(innerWidth,Math.ceil((right+1)*innerWidth/2)+3)-x
  const h=Math.min(innerHeight,Math.ceil((top+1)*innerHeight/2)+3)-y
  if(w<=0||h<=0)return
  r.setScissor(x,y,w,h);r.setScissorTest(true)
 }
 r.render(scene,cam)
 if(full)drawDice()
 else r.setScissorTest(false)
}
canvas.addEventListener('webglcontextrestored',()=>{resized=true})
function frame(ms){
 const dt=Math.min(.06,(ms-last)/1000),t=dt*Number($('speed').value);last=ms
 if(walk){
 cam.rotation.set(pitch,yaw,0,'YXZ')
 const d=new V((keys.d?1:0)-(keys.a?1:0),0,(keys.s?1:0)-(keys.w?1:0)).normalize().applyAxisAngle(new V(0,1,0),yaw).multiplyScalar(dt*(keys.shift?14:5.3))
 const p=cam.position
 if(clear(p.x+d.x,p.z))p.x+=d.x
 if(clear(p.x,p.z+d.z))p.z+=d.z
 }else if(!shot)ctl.update()

 if(!match?.still)wheel.rotation.z+=t*.12
 drawPieces(Date.now()+(match?.offset||0))
 track(dt)
 roomLighting();tiltSign();renderBoard()
 for(const f of sites){
 if(!labels.visible){if(!f.btn.hidden)f.btn.hidden=true;continue}
 const p=siteProjection.set(f.x,f.y+3,f.z).project(cam)
 f.btn.hidden=!labels.visible||Math.abs(p.z)>1||Math.abs(p.x)>.94||Math.abs(p.y)>.92||(innerWidth<680&&!walk&&f.y<30)
 f.btn.style.left=(p.x+1)*50+'%';f.btn.style.top=(1-p.y)*50+'%'
 }
 requestAnimationFrame(frame)
}
labels.visible=false;reset(false);requestAnimationFrame(frame)

