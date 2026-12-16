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
function house(x,z){box([white,0xe7b978,0xfffbef][R()*3|0],x,3,z,9,6,8);for(let j=-3;j<=3;j+=3)box(dark,x+j,3,z,1.4,2.6,8.1);add(new T.CylinderGeometry(.12,7.3,3.5,4).scale(1,1,.9),R()<.5?red:0xd56a34,x,7.7,z,pi/4)}
for(let k=0;k<6;k++){let x=-125+k*50
for(let j=0;j<3;j++){let z=-27+j*42;if(k===3&&j<2)continue
if(j===0&&k>0&&k<5||j===1&&k===2){for(let dx of [-10,10])for(let dz of [-8,8]){let h=15+R()*42,X=x+dx,Z=z+dz;box([0x236584,0x497f8d,0x345568][R()*3|0],X,h/2,Z,13,h,12);for(let y=3;y<h;y+=3.5)box(white,X,y,Z,13.4,.48,12.4);box(white,X,h,Z,13.6,1,12.5);box(0x899599,X,h+1,Z,7,2,6);for(let a of [-6,6])box(white,X+a,h/2,Z,.65,h,12.3)}}
else for(let dx of [-13,0,13])for(let dz of [-8,7])house(x+dx,z+dz)
for(let i=0;i<7;i++)tree(x+R()*38-19,0,z+13,4+R()*5)}
group('City district '+(k+1))}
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
new GLTFExporter().parseAsync(scene,{binary:true}).then(async data=>{let model=(await new (require('three/addons/loaders/GLTFLoader.js').GLTFLoader)().parseAsync(data,'')).scene;console.log(new T.Box3().setFromObject(model),model.children.length);fs.writeFileSync('UGE_City.glb',Buffer.from(data))})
