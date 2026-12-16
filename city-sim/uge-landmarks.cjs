const T=require('three'),fs=require('fs'),{GLTFExporter}=require('three/addons/exporters/GLTFExporter.js'),{mergeGeometries}=require('three/addons/utils/BufferGeometryUtils.js')
global.FileReader=class{readAsArrayBuffer(b){b.arrayBuffer().then(x=>{this.result=x;this.onloadend()})}}
let scene=new T.Scene,mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.88}),list=[],seed=32,R=()=>((seed=seed*16807%2147483647)/2147483647),pi=Math.PI
function add(g,c,x,y,z,a=0,b=0){if(g.index)g=g.toNonIndexed();g.deleteAttribute('uv');g.rotateX(b);g.rotateY(a);g.translate(x,y,z);let pts=g.attributes.position;for(let i=0;i<pts.count;i++)if(pts.getY(i)<-1.95)pts.setY(i,-1.95);let rgb=new T.Color(c),v=new Float32Array(g.attributes.position.count*3);for(let i=0;i<v.length;i+=3)rgb.toArray(v,i);g.setAttribute('color',new T.BufferAttribute(v,3));list.push(g)}
function group(name){let m=new T.Mesh(mergeGeometries(list),mat);m.name=name;scene.add(m);list=[]}
let box=(c,x,y,z,w,h,d,a)=>add(new T.BoxGeometry(w,h,d),c,x,y,z,a),cy=(c,x,y,z,r,s,h,n=16)=>add(new T.CylinderGeometry(r,s,h,n),c,x,y,z),ball=(c,x,y,z,w,h,d)=>add(new T.IcosahedronGeometry(1,0).scale(w,h,d),c,x,y,z)
const white=0xffefd1,red=0xb94c29,dark=0x263d44,gold=0xffba42,green=0x527a29
function tree(x,y,z,h){cy(0x704623,x,y+h*.32,z,.24,.42,h*.65,5);ball([0x326537,0x649632,0x387e47,0x85a438][R()*4|0],x,y+h*.78,z,h*.4,h*.47,h*.42)}
function palm(x,z){cy(0x865836,x,4,z,.3,.55,8,7);for(let i=0;i<7;i++){let a=i*.898;add(new T.OctahedronGeometry(1).scale(.76,.45,2.65),i%2?0x50852c:0x77a52c,x+2*Math.sin(a),8,z+2*Math.cos(a),a,.25)}}
box(0x189cac,0,-1.45,0,329,1,329);box(0xecc37e,0,-.72,-35,329,1.4,259);box(0x83a74a,0,-.44,-40,329,1,249)
for(let i=0;i<190;i++)box(0x72d6cb,R()*320-160,-.93,96+R()*66,1+R()*6,.04,.19)
group('Indian Ocean and coast')
for(let i=0;i<58;i++){let x=R()*296-148,z=-151+R()*32,h=10+R()*24;ball(i%2?green:0x44814a,x,0,z,16,h,13);for(let j=0;j<5;j++)tree(x+R()*6-3,h*.58,z+R()*5,4+R()*5)}
for(let i=0;i<230;i++)tree(R()*316-158,0,-118+R()*43,4+R()*9)
group('Hill country')
let rock=new T.CylinderGeometry(1,1,1,36,12),pos=rock.attributes.position
for(let i=0;i<pos.count;i++){let x=pos.getX(i),z=pos.getZ(i),y=pos.getY(i),f=1-y*.32+.048*Math.sin(13*x+7*z)+.026*Math.sin(y*18);pos.setXYZ(i,x*f*35,y*54+2*x,z*f*23)}
rock.computeVertexNormals();let g=rock.toNonIndexed();add(g,white,-91,27,-107)
for(let i=0;i<g.attributes.position.count;i+=3){let y=g.attributes.position.getY(i),x=g.attributes.position.getX(i),col=new T.Color(y>51?green:y<12?0x765134:y<29?0xc17b43:y<43?0xa56b45:0xd59861).multiplyScalar(.84+.18*Math.sin(x*3)+R()*.14);for(let j=0;j<3;j++)g.attributes.color.setXYZ(i+j,col.r,col.g,col.b)}
for(let i=0;i<4;i++)box(0x994b29,-88+i,54+i,-107,29-i*5,1.4,14-i*2)
for(let i=0;i<8;i++)tree(-112+i*5,50+(i*.27),-116,4)
box(0xc99260,-91,.14,-72,6,.26,40)
for(let x of [-108,-74])for(let z of [-68,-55]){box(white,x,.15,z,20,.25,10);box(0x419899,x,.3,z,18,.15,8)}
group('Sigiriya and water gardens')
for(let x of [45,145])ball(green,x,0,-88,19,30,21)
for(let i=0;i<9;i++){let x=51+i*11,s=new T.Shape;s.moveTo(-5.5,0);s.lineTo(-4.45,0);s.lineTo(-4.45,13);for(let j=0;j<=12;j++)s.lineTo(-4.45*Math.cos(j*pi/12),13+4.45*Math.sin(j*pi/12));s.lineTo(4.45,0);s.lineTo(5.5,0);s.lineTo(5.5,20);s.lineTo(-5.5,20);s.closePath();add(new T.ExtrudeGeometry(s,{depth:6,bevelEnabled:false}),0xb68c69,x,0,-88)}
box(0xf6cea0,95,20,-85,108,1,7)
for(let i=0;i<5;i++){let x=68+i*12;box(0x155899,x,23,-85,11.6,4,4);box(white,x,25,-85,11.7,.5,4.2);for(let j=-4;j<=4;j+=2)box(0x92daec,x+j,23.5,-85,1.4,1.3,4.1)}
group('Nine Arch Bridge and blue train')
for(let x=-150;x<=150;x+=50){box(0x495359,x,.13,16,9,.16,131);for(let z=-44;z<81;z+=7)box(white,x,.23,z,.22,.04,3)}
for(let z=-48;z<=78;z+=42){box(0x495359,0,.15,z,321,.16,9);for(let x=-155;x<156;x+=7)box(white,x,.25,z,3,.04,.22)}
for(let i=0;i<42;i++){let x=R()*298-149,z=-46+42*(i%4);box([red,gold,white,0x2673ab][i%4],x,1,z,4,1.6,2);box(dark,x,2,z,2.7,.8,1.9)}
group('City streets')
const ivory=0xfff5db,stone=0xc89961,blue=0x175177,steel=0xbad9db
function roof(x,y,z,w,d,h,c,r=.5){
let pts=[[-w/2,0,-d/2],[w/2,0,-d/2],[w/2,0,d/2],[-w/2,0,d/2],[-w*r/2,h,0],[w*r/2,h,0]]
let g=new T.BufferGeometry;g.setAttribute('position',new T.Float32BufferAttribute(pts.flat(),3));g.setIndex([0,4,5,0,5,1,1,5,2,2,5,4,2,4,3,3,4,0,0,1,2,0,2,3]);g=g.toNonIndexed();g.computeVertexNormals();add(g,c,x,y,z)}
function house(x,z){
let w=7+R()*4,d=6+R()*3,h=3+3*(R()*3|0),c=[white,0xe7b978,0xfffbef,0x93bfaf,0xee9674][R()*5|0]
box(c,x,h/2,z,w,h,d)
for(let y=1.6;y<h;y+=3){for(let a of [-.32,0,.32])box(dark,x+w*a,y,z,1.35,1.85,d+.08);box(ivory,x,y+1.24,z,w+.36,.26,d+.42)}
if(R()<.7)roof(x,h,z,w+.9,d+.85,2+R()*2,R()<.5?red:0xd56a34,R()*.85)
else{box(white,x,h,z,w+.6,.5,d+.6);box(c,x-w*.21,h+1,z,w*.48,2,d*.68)}
box([0x156668,red,gold][R()*3|0],x,2.8,z+d/2+.6,w,.32,1.5)}
function civic(x,z,kind){
const hall=kind===1,dome=kind===2
box(0xdbcaa9,x,.16,z,39,.3,30)
box(stone,x,1.55,z,36,2.8,16)
for(let i=0;i<9;i++)box(white,x,.33+i*.15,z+13-i*.56,13,.32+i*.3,.65)
if(!hall){
box(dome?0xf3ce82:0xd7af76,x,8,z-2,35,10,11)
for(let y of [5,9,12])for(let a=-16;a<=16;a+=2)box(dark,x+a,y,z-2,1.06,y===12?1.55:2.6,11.2)
for(let y of [3,10.7,13])box(white,x,y,z-2,36,.44,12)}
for(let a=-16;a<=16;a+=2.5)for(let b of hall?[-6,0,6]:[6]){
let h=hall?6:dome?7.5:10
cy(stone,x+a,3+h/2,z+b,.38,.55,h,10)
for(let y of [3.25,h+2.68,h+2.99])box(white,x+a,y,z+b,1.45,.32,1.45)}
if(hall){
box(0x71412d,x,9.3,z,36,.72,15)
for(let i=0;i<3;i++)roof(x,9.6+i*1.07,z,39-i*2,20-i*4,4.6,0x9c4225,.66)
for(let a of [-12,0,12])cy(gold,x+a,16.9,z,.04,.42,2)
}else if(dome){
box(white,x,10.7,z+5,36,.62,4)
roof(x,13,z-1,37,16,3.2,red)
cy(stone,x,16,z,6,6,4,32)
for(let i=0;i<20;i++){let a=i*pi/10;box(dark,x+6*Math.sin(a),16.6,z+6*Math.cos(a),1.1,1.65,.24,a)}
add(new T.SphereGeometry(6.3,32,12,0,pi*2,0,pi/2).scale(1,.7,1),ivory,x,18,z);cy(gold,x,23,z,.05,.32,3)
}else{
box(white,x,13.4,z,36,.9,15);roof(x,14,z,36,15,3,stone)
roof(x,14,z+3,16,10,4.3,white,0.001)
let s=new T.Shape;s.moveTo(-8,0);s.lineTo(8,0);s.lineTo(0,4.4);s.closePath();add(new T.ExtrudeGeometry(s,{depth:1,bevelEnabled:false}),stone,x,14,z+7)
for(let a of [-1,1])add(new T.BoxGeometry(9.7,.6,1).rotateZ(-a*.5),white,x+a*4,16.4,z+8)
box(ivory,x,14,z+8,17,.6,1);ball(gold,x,15.9,z+8.1,1,1,.4)}
group(['Old Parliament - colonnade','Independence Memorial - open pavilion','Fort - domed exchange'][kind])}
function high(x,z,lean){
box(white,x,2,z,38,4,21);box(blue,x,3,z,38.2,1,21.2)
if(lean){
for(let i=0;i<2;i++){
let h=i?76:67,X=x+(i?9:-12)
function beam(c,u,y,b,w,H,d,ang=0){let g=new T.BoxGeometry(w,H,d).rotateZ(ang).translate(u,y,b);if(!i)g.applyMatrix4(new T.Matrix4().makeShear(0,0,.19,0,0,0));add(g,c,X,4,z)}
beam(blue,0,h/2,0,11,h,13)
for(let j=0;j<h;j+=2.5)beam(steel,0,j,0,11.4,.32,13.35)
for(let j=-5;j<=5;j+=2)beam(ivory,j,h/2,0,.28,h,13.5)
if(!i)for(let y=3;y<h;y+=6)for(let a of [-1,1])for(let u of [-3.6,0,3.6])beam(white,u,y,6.85,.37,7,.34,a*.54)
beam(white,0,h,0,11.4,.8,13.5)}
}else{
for(let i of [-1,1]){let X=x+i*11,h=i<0?41:62
function oval(c,y,r,H){add(new T.CylinderGeometry(r,r,H,32).scale(1,1,1.63),c,X,y,z,i*.21)}
oval(blue,4+h/2,6.3,h)
for(let y=4;y<h+4;y+=2.2)oval(steel,y,6.65,.42)
oval(ivory,h+4,6.6,.8)
for(let j=0;j<24;j++){let a=j*pi/12,u=6.3*Math.sin(a),v=10.3*Math.cos(a);cy(steel,X+u*Math.cos(.21)+v*i*Math.sin(.21),4+h/2,z+v*Math.cos(.21)-u*i*Math.sin(.21),.1,.1,h,5)}}
box(blue,x,28,z,17,4,5);for(let y of [26,30])box(white,x,y,z,17,.38,5.3)}
group(lean?'Colombo - inclined lattice towers':'Colombo - curved skybridge towers')}
high(-25,-27,true);high(75,-27,false);civic(-75,15,0);civic(25,57,1);civic(125,15,2)
for(let k=0;k<6;k++){let x=-125+k*50
for(let j=0;j<3;j++){let z=-27+j*42;if(k===3||j===0&&(k===2||k===4)||j===1&&(k===1||k===5))continue
if(j===0||j===1&&k===2){for(let dx of [-10,10])for(let dz of [-8,8]){let h=10+R()*(j?15:30),X=x+dx,Z=z+dz,w=8+R()*7,d=8+R()*5,c=[blue,0x287578,0x604955,0x617988][R()*4|0],n=R()
if(n<.25){cy(c,X,h/2,Z,5,6,h,10);for(let y=3;y<h;y+=3)cy(white,X,y,Z,6.15-y/h,6.15-y/h,.36,10)}
else{box(c,X,h/2,Z,w,h,d);for(let y=3;y<h;y+=3.5)box(white,X,y,Z,w+.45,.36,d+.45);box(white,X,h,Z,w+.45,.6,d+.5);for(let i=0;i<3;i++)box(c,X,h+1+i*2,Z,w*(.85-i*.2),2,d*(.85-i*.2));if(n>.6)for(let a=-w/2;a<w/2;a+=2)box(white,X+a,h/2,Z,.28,h,d+.7)}}}
else for(let dx of [-13,0,13])for(let dz of [-8,7])house(x+dx,z+dz)
for(let i=0;i<7;i++)tree(x+R()*38-19,0,z+13,4+R()*5)}
if(list.length)group('City district '+(k+1))}
box(0x2d9fa6,25,.32,15,39,.3,32)
for(let [y,r,s,h,c] of [[2,14,16,4,white],[5,12,13,3,dark],[7,14,14,1,white],[40,2.2,4,66,0x13894a],[73,5,2,6,0x165c43],[78,8,5,5,0x8a2461],[83,6,8,5,0xb92778],[87,2,6,4,white],[96,.14,.72,16,white]])cy(c,25,y,-24,r,s,h,32)
for(let i=0;i<12;i++)ball(i%2?0xe34491:0xaf246a,25+7*Math.sin(i*pi/6),81,-24+7*Math.cos(i*pi/6),1.7,5,1.7)
group('Colombo Lotus Tower')
for(let x=-153;x<158;x+=10)palm(x,87)
for(let x of [-139,-98,-63,-28,7]){let z=111+R()*36;ball(white,x,0,z,6,2,2);cy(dark,x,6,z,.1,.15,12,5);add(new T.ConeGeometry(2,9,3).scale(1,1,.1),white,x+2,7,z)}
group('Palm beach and sailboats')
box(0x956f52,99,1,118,106,6,55);box(0x91ad52,99,4,118,103,.45,52)
for(let x of [49,149])for(let z of [95,142])cy(0x997252,x,2,z,7,8,8,8)
for(let x=60;x<124;x+=14)for(let z of [102,117,132]){let start=list.length;house(x,z);for(let g of list.slice(start))g.translate(0,4,0)}
cy(white,137,17,130,3,5,26);cy(dark,137,30,130,4,4,1);cy(gold,137,32,130,2,2,3);cy(dark,137,35,130,0,3,3)
group('Galle Fort and lighthouse')
for(let x of [-134,-126])box(dark,x,9,92,1,18,1)
add(new T.TorusGeometry(14,.4,6,64),white,-130,18,92)
for(let i=0;i<16;i++){let a=i*pi/8;add(new T.BoxGeometry(.22,28,.2).rotateZ(a),white,-130,18,92);box(i%2?gold:red,-130+14*Math.sin(a),18+14*Math.cos(a),92,2,2,2)}
group('Observation wheel')
new GLTFExporter().parseAsync(scene,{binary:true}).then(async data=>{let model=(await new (require('three/addons/loaders/GLTFLoader.js').GLTFLoader)().parseAsync(data,'')).scene;console.log(new T.Box3().setFromObject(model),model.children.length);fs.writeFileSync('UGE_Landmarks.glb',Buffer.from(data))})
