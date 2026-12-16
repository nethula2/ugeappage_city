// Offline texture baker. Run from game root with sharp installed.
const sharp=require('sharp'),fs=require('fs'),path=require('path')
const file=x=>path.join(__dirname,x)
let seed=715
function rnd(){seed=seed*16807%2147483647;return seed/2147483647}
const vals=Float32Array.from({length:65536},()=>rnd()-.5)
function n(x,y){
 const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j,p=(i+256*j)&65535
 return (1-b)*(vals[p]*(1-a)+vals[(p+1)&65535]*a)+b*(vals[(p+256)&65535]*(1-a)+vals[(p+257)&65535]*a)
}
const size=2048,raw=Buffer.alloc(size*size*3)
for(let y=0;y<size;y++)for(let x=0;x<size;x++){
 const u=x/size-.5,v=y/size-.5
 const plank=Math.floor(y/256),X=x+plank*712
 const Y=y+11*n(X/420,y/148)+3*n(X/120,y/47)+1.2*n(X/56,y/14)
 const q=Y*.12+2*n(X/610,Y/95)
 const radial=Math.hypot(u,v)
 const grain=14*n(X/320,Y/17)+18*n(X/133,Y/3)+16*n(X/35,Y)+22*n(X/470,Y/69)+10*(rnd()-.5)-17*Math.pow(Math.abs(Math.sin(q)),10)
 const boardDist=Math.max(Math.abs(u-.006),Math.abs(v+.007))-.27875
 const contact=1-.52*Math.exp(-Math.max(0,boardDist)*113)
 const leaf=n(x/140,y/146)+.38*n(x/47,y/62)+.14*n(x/23,y/16)
 const exposure=(1.08-.27*u+.12*v-.25*Math.max(0,Math.min(1,(leaf-.12)*5))*Math.max(0,Math.min(1,(radial-.28)*7)))*contact
 let tone=(grain+18*vals[plank]+(y%256===0?-32:y%256===1?11:0))
 const i=(x+y*size)*3
 raw[i]=Math.min(255,(163+tone)*exposure);raw[i+1]=Math.max(0,(85+tone*.78)*exposure);raw[i+2]=Math.max(0,(43+tone*.45)*exposure)
}
sharp(raw,{raw:{width:size,height:size,channels:3}}).jpeg({quality:92}).toFile(file('walnut.jpg'))
let s='<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000"><defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="#fff5d6"/><stop offset=".28" stop-color="#aec48a"/><stop offset=".7" stop-color="#537545"/><stop offset="1" stop-color="#243d2b"/></linearGradient></defs><rect width="1600" height="1000" fill="url(#g)"/>'
for(let j=0;j<66;j++){
 const x=rnd()*1750-75,y=rnd()*1100-100
 const col=['#304926','#63822e','#a7b953','#3d6b42','#19462e','#c6d578'][j%6]
 for(let i=0;i<110;i++)s+='<circle cx="'+(x+(rnd()-.5)*310)+'" cy="'+(y+(rnd()-.5)*260)+'" r="'+(4+rnd()*39)+'" fill="'+col+'" opacity=".38"/>'
}
for(let i=0;i<700;i++)s+='<circle cx="'+rnd()*1600+'" cy="'+rnd()**2*930+'" r="'+(2+rnd()*21)+'" fill="#ffffd6" opacity="'+rnd()*.68+'"/>'
sharp(Buffer.from(s+'</svg>')).blur(9).jpeg({quality:91}).toFile(file('garden.jpg'))

