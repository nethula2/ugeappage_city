// Optional single-process development store. Restarting drops all rooms.
import {randomUUID} from 'node:crypto'
const rooms=new Map(), guests=new Map(), saves=new Map()
const roomFor=w=>w.id?rooms.get(w.id):[...rooms.values()].find(r=>r.code===w.code)
const member=d=>({...d,ready:false,joinedAt:new Date()})
export const memory={
 $connect:async()=>{},
 $transaction:async fn=>typeof fn==='function'?fn(memory):Promise.all(fn),
 guest:{
  upsert:({create,update,where})=>{
   const g=guests.get(where.tokenHash)||{id:randomUUID(),...create}
   Object.assign(g,update);guests.set(where.tokenHash,g);return g
  },
  findUnique:({where})=>guests.get(where.tokenHash)
 },
 room:{
  findMany:({where})=>[...rooms.values()].filter(r=>r.status===where.status),
  findUnique:({where})=>roomFor(where),
  create:({data})=>{
   const r={...data,id:randomUUID(),createdAt:new Date(),status:'LOBBY'}
   r.members=[member({...data.members.create,roomId:r.id})];rooms.set(r.id,r);return r
  },
  update:({where,data})=>Object.assign(roomFor(where),data),
  delete:({where})=>rooms.delete(where.id)
 },
 membership:{
  create:({data})=>rooms.get(data.roomId).members.push(member(data)),
  update:({where,data})=>{
   const w=where.roomId_guestId
   return Object.assign(rooms.get(w.roomId).members.find(m=>m.guestId===w.guestId),data)
  },
  delete:({where})=>{
   const w=where.roomId_guestId,r=rooms.get(w.roomId)
   r.members=r.members.filter(m=>m.guestId!==w.guestId)
  },
  updateMany:({where,data})=>{
   const r=where.roomId?rooms.get(where.roomId):roomFor(where.room)
   if(!r||where.room&&where.room.status!==r.status)return
   for(const m of r.members)if(!where.guestId||m.guestId===where.guestId)Object.assign(m,data)
  }
 },
 savedGame:{
  upsert:({where,create,update})=>saves.set(where.roomId,{...(saves.get(where.roomId)||create),...update}),
  findUnique:({where})=>saves.get(where.roomId)
 }
}