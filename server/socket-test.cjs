const {spawn}=require('node:child_process')
const assert=require('node:assert/strict')
const {io}=require('socket.io-client')
const server=spawn(process.execPath,['--import','tsx','server/index.ts'],{env:{...process.env,PORT:'44819',CLIENT_ORIGIN:'http://localhost:3000',UGE_MEMORY:'1'},stdio:['ignore','pipe','inherit']})
const clients=[]
const timeout=setTimeout(()=>{server.kill();process.exit(1)},30000)
function client(token){
 const socket=io('http://127.0.0.1:44819',{auth:{token:token.repeat(64)},extraHeaders:{Origin:'http://localhost:3000'},transports:['websocket'],forceNew:true})
 clients.push(socket);socket.frames=[];socket.on('game',g=>socket.frames.push(g));return socket
}
async function send(s,...args){const reply=await s.timeout(5000).emitWithAck(...args);assert.ok(reply.ok,reply.error);return reply}
async function check(){
 const a=client('a'),b=client('b')
 const {code}=await send(a,'create','Nova')
 await send(b,'join',{code,name:'Asha'})
 await send(a,'ready',true);await send(b,'ready',true);await send(a,'start')
 await send(a,'sync');await send(b,'sync')
 assert.equal((await b.emitWithAck('play',{kind:'roll',revision:0})).ok,false)
 await send(a,'play',{kind:'roll',revision:0})
 while(![a,b].every(c=>c.frames.some(g=>g.revision===4)))await new Promise(r=>setTimeout(r,70))
 for(let i=0;i<=4;i++){
 const x=a.frames.find(g=>g.revision===i),y=b.frames.find(g=>g.revision===i)
 assert.ok(x&&y);assert.deepEqual(x,y);assert.equal(x.boardSize,40)
 }
 const g=a.frames.at(-1)
 assert.ok(g.properties.length===28)
 if(g.phase==='buying')await send(a,'play',{kind:'buy',tile:g.players[0].position,revision:g.revision})
 await send(a,'play',{kind:'end',revision:a.frames.at(-1).revision})
 b.disconnect();const c=client('b');await send(c,'resume',code);await send(c,'sync')
 assert.deepEqual(a.frames.at(-1),c.frames.at(-1))
 console.log('PASS: synchronized room, rejected wrong turn, roll, movement, resolution, end, reconnect')
}
server.stdout.on('data',d=>{if(String(d).includes('Listening on port'))check().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{clients.forEach(c=>c.disconnect());server.kill();clearTimeout(timeout)})})