import test from 'node:test'
import {fresh,step} from './engine.js'
import {rent} from '../shared/city.js'
test('economy, trading, movement, elimination and 30 simulated games',()=>{
const players=['a','b'].map(id=>({id,name:id}))
const make=()=>fresh('r',players,0)
const go=(g,kind,m={},id='a')=>step(g,id,{kind,revision:g.revision,...m},1,()=>0)
const tick=g=>step(g,null,{},g.at,()=>0)
function ok(x){if(!x)throw Error('assertion failed')}
function denied(fn){try{fn()}catch{return}throw Error('expected rejection')}
let g=make()
denied(()=>go(g,'roll',{},'b'))
g=tick(tick(tick(step(g,'a',{kind:'roll',revision:0},1,(()=>{let i=0;return ()=>i++})()))))
ok(g.phase==='buying'&&g.players[0].position===3)
g=go(g,'buy',{tile:3})
ok(g.players[0].balance===19500&&rent(g.properties[1])===100)
denied(()=>go(g,'build',{tile:3}))
g.properties[0].ownerId='a'
g=go(g,'build',{tile:3})
ok(rent(g.properties[1])===250)
denied(()=>go(g,'mortgage',{tile:1}))
g=go(g,'offer',{target:'b',give:20,take:0,send:[],receive:[]})
ok(g.players[1].balance===20000)
denied(()=>go(g,'accept'))
g=go(g,'accept',{},'b')
ok(g.players[1].balance===20020)
g=make();g.players[0].balance=1;g.properties[1].ownerId='b'
g=tick(tick(tick(step(g,'a',{kind:'roll',revision:0},1,(()=>{let i=0;return ()=>i++})()))))
ok(g.phase==='ended'&&g.winners[0]==='b'&&g.players[0].balance===0)
g=fresh('r',players,0,true,'FFA',{turnDurationSec:60});g.turnNumber=80;g.players[1].balance++
ok(step(g,null,{},60001,()=>0).phase==='waiting')
g=make();g.properties[0].ownerId='a'
g=go(g,'mortgage',{tile:1});ok(!rent(g.properties[0]))
g=go(g,'redeem',{tile:1});ok(g.players[0].balance===19975)
g=make();g.phase='building';g.properties[0].ownerId='a'
g=go(g,'offer',{target:'b',give:0,take:80,send:[1],receive:[]})
g=go(g,'offer',{target:'a',give:50,take:0,send:[],receive:[1]},'b')
g=go(g,'accept');ok(g.properties[0].ownerId==='b'&&g.players[0].balance===20050)

// Bank Loan System
g=make()
g=go(g,'take_loan',{amount:200})
ok(g.players[0].balance===20200&&g.players[0].loan===200&&g.players[0].loanRoundsLeft===2)
denied(()=>go(g,'take_loan',{amount:900}))
g=go(g,'repay_loan',{amount:200})
ok(g.players[0].balance===19980&&g.players[0].loan===0&&g.players[0].loanRoundsLeft===0)

// 2-round bank loan default -> all money seized by bank & bankrupt
g=make()
g=go(g,'take_loan',{amount:200})
g.phase='building';g=go(g,'end',{},'a') // -> b turn (round 1 for a)
g.phase='building';g=go(g,'end',{},'b') // -> a turn (loanRoundsLeft = 1)
ok(g.players[0].loanRoundsLeft===1&&!g.players[0].out)
g.phase='building';g=go(g,'end',{},'a') // -> b turn (round 2 for a)
g.phase='building';g=go(g,'end',{},'b') // -> a turn (loanRoundsLeft = 0 -> bankrupt & all cash seized)
ok(g.players[0].out===true&&g.players[0].balance===0&&g.players[0].loan===0&&g.phase==='ended'&&g.winners[0]==='b')

// Group vs Group (TEAMS) mode: teammate rent-free + team victory
const teamPlayers=[
  {id:'a1',name:'a1',team:'A'},
  {id:'b1',name:'b1',team:'B'},
  {id:'a2',name:'a2',team:'A'}
]
g=fresh('teams',teamPlayers,0,true,'TEAMS')
g.properties[1].ownerId='a2'
g=tick(tick(tick(step(g,'a1',{kind:'roll',revision:0},1,(()=>{let i=0;return ()=>i++})()))))
ok(g.players[0].balance===20000)
g.players[1].balance=1
g.properties[2].ownerId='a1'
g=go(g,'end',{},'a1')
g=tick(tick(tick(step(g,'b1',{kind:'roll',revision:g.revision},1,(()=>{let i=0;return ()=>i++})()))))
ok(g.phase==='ended'&&g.winningTeam==='A'&&g.winners.includes('a1')&&g.winners.includes('a2'))

// Custom Room Settings, Provably Fair Dice, Audit Chain, Deposits, Bonds, P2P, Joint Ownership, Immunity, Lease, Auction, Pause
g=fresh('adv',players,0,true,'FFA',{startingBalance:2500,taxMultiplier:0.5,startingProperties:1})
ok(g.players[0].balance===2500&&g.properties[0].ownerId==='a'&&g.properties[1].ownerId==='b')
const prevCommit=g.fairness.commitHash
g=tick(tick(tick(go(g,'roll'))))
ok(g.fairness.lastReveal&&g.fairness.lastReveal.hash===prevCommit&&g.fairness.commitHash!==prevCommit&&!!g.auditHash)
ok(g.players[0].stats.diceRolls===1)

// Fixed Deposit & District Bond
g=go(g,'open_deposit',{amount:200})
ok(g.players[0].balance===2440&&g.deposits.length===1)
g=go(g,'invest_city',{district:'Cloud'})
ok(g.players[0].balance===2240&&g.investments.length===1)

// Rent Immunity & Property Lease
g=go(g,'offer_immunity',{target:'b',turns:5,amount:50})
ok(g.immunities.length===1&&g.players[0].balance===2190&&g.players[1].balance===2550)
g=go(g,'lease_property',{target:'b',tile:1,turns:3,amount:30})
ok(g.properties[0].leasedToId==='b'&&g.properties[0].leaseFee===30)

// P2P Lending
g=go(g,'offer_p2p_loan',{target:'b',amount:100,interest:20})
const loanId=g.p2pLoans[0].id
g=go(g,'accept_p2p_loan',{target:loanId},'b')
ok(g.p2pLoans[0].status==='active'&&g.players[1].balance===2650)

// Auction flow
g=fresh('auc',players,0,true,'FFA',{allowAuctions:true})
g=tick(tick(tick(step(g,'a',{kind:'roll',revision:0},1,(()=>{let i=0;return ()=>i++})()))))
ok(g.phase==='buying')
g=go(g,'start_auction')
ok(g.phase==='auction')
g=go(g,'bid',{amount:100},'b')
g=go(g,'pass_bid',{},'a')
ok(g.phase==='building'&&g.properties[1].ownerId==='b'&&g.players[1].balance===19900)

// Joint Ownership (50/50)
g=fresh('co',players,0)
g=tick(tick(tick(step(g,'a',{kind:'roll',revision:0},1,(()=>{let i=0;return ()=>i++})()))))
g=go(g,'join_property',{tile:3,partnerId:'b'})
ok(g.properties[1].ownerId==='a'&&g.properties[1].coOwnerId==='b')

// Vote to Pause
g=go(g,'vote_pause',{},'a')
g=go(g,'vote_pause',{},'b')
ok(g.paused===true)

let seed=73
function draw(n){seed=(seed*16807)%2147483647;return seed%n}
for(let size=2;size<=4;size++)for(let run=0;run<10;run++){
  let s=fresh("test",Array.from({length:size},(_,i)=>({id:String(i),name:'guest'+i})),0)
  let count=0
  while(s.phase!=='ended'&&++count<=400){
    const who=s.players.find(x=>x.id===s.currentPlayerId)
    s=s.at?step(s,null,{},s.at,draw):s.phase==='auction'&&s.auction?step(s,null,{},s.auction.endsAt,draw):step(s,who.id,{kind:s.phase==='buying'?'buy':s.phase==='waiting'?'roll':'end',tile:who.position,revision:s.revision},s.deadline-50000,draw)
    ok(s.players.every(x=>x.balance>=0&&x.position>=0&&x.position<40))
  }
  ok(s.turnNumber>=1)
}
})
