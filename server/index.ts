import "dotenv/config";
import { createServer } from "node:http";
import { createHash } from "node:crypto";
import { Server } from "socket.io";
import { PrismaClient } from "@prisma/client";
import { z } from "zod";
import {
  availableColor,
  canStart,
  codeSchema,
  DEFAULT_SETTINGS,
  makeCode,
  nameSchema,
  settingsSchema,
  validateJoin,
  COLORS
} from "./lobby";
import type {
  ClientEvents,
  ServerEvents,
  Callback,
  Room,
  RoomSettings
} from "../shared/types";

import {memory} from './memory.js'
const db = process.env.UGE_MEMORY==='1'?memory as unknown as PrismaClient:new PrismaClient();
const origin = process.env.CLIENT_ORIGIN || "http://localhost:3000";
const port = Number(process.env.PORT || 4000);
const ttl = Number(process.env.ROOM_TTL_HOURS || 24);
if (!Number.isFinite(ttl) || ttl <= 0) {
  throw new Error("Invalid ROOM_TTL_HOURS");
}

const http = createServer((req, res) => {
  if (req.url === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true }));
    return;
  }
  res.writeHead(404);
  res.end();
});

type Session = {
  hash: string;
  guestId?: string;
  code?: string;
};

const io = new Server<
  ClientEvents,
  ServerEvents,
  {},
  Session
>(http, {
  cors: { origin, methods: ["GET", "POST"] },
  maxHttpBufferSize: 16384,
  allowRequest: (req, callback) => {
    callback(null, req.headers.origin === origin);
  }
});

const include = {
  members: { orderBy: { joinedAt: "asc" as const } }
};

function errorMessage(error: unknown) {
  if (error instanceof z.ZodError) {
    return "Check your display name and room code.";
  }
  if (
    error instanceof Error &&
    error.name === "Error"
  ) {
    return error.message;
  }
  console.error(error);
  return "The server could not complete your request.";
}

function connected(code: string, guestId: string) {
  for (const socket of io.sockets.sockets.values()) {
    if (
      socket.data.code === code &&
      socket.data.guestId === guestId
    )
      return true;
  }
  return false;
}

async function getRoom(code: string) {
  const room = await db.room.findUnique({ where: { code }, include });
  if (!room) {
    throw new Error("Room not found.");
  }
  if (
    room.status === "LOBBY" &&
    room.expiresAt.getTime() <= Date.now()
  ) {
    throw new Error("This invitation has expired.");
  }
  return room;
}

async function broadcast(code: string) {
  const room = await db.room.findUnique({ where: { code }, include });
  if (!room) return;
  const snapshot: Room = {
    id: room.id,
    code,
    hostId: room.hostId,
    status: room.status,
    mode: getMode(code),
    settings: getSettings(code),
    createdAt: room.createdAt.toISOString(),
    expiresAt: room.expiresAt.toISOString(),
    players: room.members.map((member,i) => ({
      id: member.guestId,
      name: member.displayName,
      color: member.color,
      ready: member.ready,
      connected: connected(code, member.guestId),
      team: getTeam(code, member.guestId, i)
    }))
  };
  io.to(code).emit("room", snapshot);
}

// Phase 1 uses one authoritative server process.
// Serialize mutations so simultaneous joins cannot overfill a room.
let queue = Promise.resolve();
function enqueue(work: () => Promise<void>) {
  queue = queue.then(work).catch(error => {
    console.error(error);
  });
}

io.use((socket, next) => {
  const token = socket.handshake.auth.token;
  if (
    typeof token !== "string" ||
    !/^[a-f0-9]{64}$/.test(token)
  ) {
    return next(new Error("Invalid guest session."));
  }
  socket.data.hash = createHash("sha256")
    .update(token)
    .digest("hex");
  next();
});

const ADVANCED=true
import { randomInt as randomFace } from 'node:crypto'
import { fresh, step } from './engine.js'
import {worth} from '../shared/city.js'
import type { GameState, Command } from '../shared/types'

const active=new Map<string,GameState>()
const offlineSince=new Map<string,number>()
const roomModes=new Map<string,"FFA"|"TEAMS">()
const playerTeams=new Map<string,"A"|"B">()
const roomSettings=new Map<string,RoomSettings>()
const kickVotes=new Map<string,Set<string>>()
function getMode(code:string){return roomModes.get(code)||"FFA"}
function getSettings(code:string):RoomSettings{return roomSettings.get(code)||{...DEFAULT_SETTINGS}}
function getTeam(code:string,guestId:string,index:number){
  return playerTeams.get(`${code}:${guestId}`)||(index%2===0?"A":"B")
}
function publicState(g:GameState):GameState{
  if(!g.fairness)return g
  return {...g,fairness:{commitHash:g.fairness.commitHash,lastReveal:g.fairness.lastReveal}}
}
async function commit(code:string,g:GameState){
  const done=g.phase==='ended'
  const state=JSON.parse(JSON.stringify(g))
  const data={state,...(done?{result:{winners:g.winners,scores:g.players.map(p=>({id:p.id,value:worth(g,p)}))}}:{})}
  await db.$transaction([
    db.savedGame.upsert({where:{roomId:g.roomId},create:{roomId:g.roomId,...data},update:data}),
    db.room.update({where:{id:g.roomId},data:{status:done?'FINISHED':'STARTED'}})
  ])
  if(done)active.delete(code);else active.set(code,g)
  io.to(code).emit('game',publicState(g),Date.now())
  if(done)await broadcast(code)
}
async function loadMatch(code:string){
  const cached=active.get(code)
  if(cached)return cached
  const r=await getRoom(code)
  if(r.status==='LOBBY')throw Error('Start the room first.')
  const row=await db.savedGame.findUnique({where:{roomId:r.id}})
  if(!row){
    if(r.status==='FINISHED')throw Error('Missing saved game')
    const first=fresh(r.id,r.members.map((m,i)=>({id:m.guestId,name:m.displayName,color:m.color,ready:true,connected:connected(code,m.guestId),team:getTeam(code,m.guestId,i)})),Date.now(),ADVANCED,getMode(code),getSettings(code)) as unknown as GameState
    await commit(code,first);return first
  }
  const g=row.state as unknown as GameState
  if((g as GameState & {boardSize?:number}).boardSize!==40)throw Error('Legacy board. Start a fresh 40-space room.')
  if(g.phase!=='ended')active.set(code,g)
  return g
}
let ticking=false
setInterval(()=>{
  if(ticking)return
  ticking=true
  enqueue(async()=>{
    try{
      for(const [code,g] of active){
        const now=Date.now()
        for(const p of g.players){
          const key=code+p.id
          if(connected(code,p.id))offlineSince.delete(key)
          else if(!offlineSince.has(key))offlineSince.set(key,now)
        }
        // Automatic Host Migration if host is offline >15s
        const r=await db.room.findUnique({where:{code},include})
        if(r&&!connected(code,r.hostId)){
          const since=offlineSince.get(code+r.hostId)
          if(since&&now-since>15000){
            const successor=r.members.find(m=>m.guestId!==r.hostId&&connected(code,m.guestId))
            if(successor){
              await db.room.update({where:{id:r.id},data:{hostId:successor.guestId}})
              await broadcast(code)
            }
          }
        }
        const auctionDue=g.phase==='auction'&&g.auction&&now>=g.auction.endsAt
        const stepDue=!g.paused&&now>=(g.at??g.deadline)
        if(auctionDue||stepDue){
          try{await commit(code,step(g,null,{},now,randomFace))}catch(e){console.error(e)}
        }
      }
    }finally{ticking=false}
  })
},200)

io.on("connection", socket => {
  let windowStart = Date.now();
  let requests = 0;

  function run(
    callback: Callback,
    work: () => Promise<{ code: string; playerId: string; data?: unknown }>
  ) {
    if (typeof callback !== "function") return;
    if (Date.now() - windowStart > 10000) {
      requests = 0;
      windowStart = Date.now();
    }
    if (++requests > 30) {
      callback({ ok: false, error: "Too many requests. Please wait." });
      return;
    }
    enqueue(async () => {
      if (!socket.connected) return;
      try {
        const result = await work();
        callback({ ok: true, ...result });
        await broadcast(result.code);
      } catch (error) {
        callback({ ok: false, error: errorMessage(error) });
      }
    });
  }

  async function identify(name: string) {
    return db.guest.upsert({
      where: { tokenHash: socket.data.hash },
      update: { name },
      create: { tokenHash: socket.data.hash, name }
    });
  }

  async function attach(code: string, id: string) {
    if (
      socket.data.code &&
      socket.data.code !== code
    ) {
      throw new Error("Leave your current room first.");
    }
    if (!socket.connected) {
      throw new Error("Connection lost.");
    }
    socket.data.code = code;
    socket.data.guestId = id;
    await socket.join(code);
    return { code, playerId: id };
  }

  async function membership() {
    const { code, guestId } = socket.data;
    if (!code || !guestId) {
      throw new Error("Join a room first.");
    }
    const room = await getRoom(code);
    const member = room.members.find(
      m => m.guestId === guestId
    );
    if (!member) {
      throw new Error("You are no longer in this room.");
    }
    return { room, member, code, guestId };
  }

  socket.on('chat', (value, callback) =>
    run(callback, async () => {
      const parsed =
        typeof value === 'string'
          ? { text: z.string().trim().min(1).max(240).parse(value), toPlayerId: undefined }
          : z
              .object({
                text: z.string().trim().min(1).max(240),
                toPlayerId: z.string().max(100).optional()
              })
              .parse(value);
      const { room, code, member, guestId } = await membership();
      const targetMember = parsed.toPlayerId
        ? room.members.find(m => m.guestId === parsed.toPlayerId)
        : undefined;
      const msg = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        senderId: guestId,
        senderName: member.displayName,
        color: member.color,
        text: parsed.text,
        toPlayerId: targetMember?.guestId,
        toPlayerName: targetMember?.displayName,
        at: new Date().toISOString()
      };
      if (targetMember) {
        for (const peer of io.sockets.sockets.values()) {
          if (
            peer.data.code === code &&
            (peer.data.guestId === guestId || peer.data.guestId === targetMember.guestId)
          ) {
            peer.emit('chat', msg);
          }
        }
      } else {
        io.to(code).emit('chat', msg);
      }
      return { code, playerId: guestId };
    })
  );

  socket.on('sync',callback=>run(callback,async()=>{
    const {code,guestId}=await membership()
    socket.emit('game',publicState(await loadMatch(code)),Date.now())
    return {code,playerId:guestId}
  }))
  socket.on('play',(m:Command,callback)=>run(callback,async()=>{
    const {room,code,guestId}=await membership()
    const g=await loadMatch(code)
    const remove=m?.kind==='remove'
    if(remove&&(!m.target||room.hostId!==guestId||m.target===guestId||connected(code,m.target)||Date.now()-(offlineSince.get(code+m.target)??Date.now())<60000||m.revision!==g.revision))throw Error('Only the host can remove a guest offline for 60 seconds.')
    const result=step(g,remove?null:guestId,m,Date.now(),randomFace)
    await commit(code,result)
    return {code,playerId:guestId}
  }))

  socket.on("create", (value, callback) => {
    run(callback, async () => {
      if (socket.data.code) {
        throw new Error("Leave your current room first.");
      }
      const name = nameSchema.parse(value);
      const guest = await identify(name);
      let code = makeCode();
      while (
        await db.room.findUnique({ where: { code } })
      ) {
        code = makeCode();
      }
      await db.room.create({
        data: {
          code,
          hostId: guest.id,
          expiresAt: new Date(
            Date.now() + ttl * 3600000
          ),
          members: {
            create: {
              guestId: guest.id,
              displayName: name,
              color: COLORS[0]
            }
          }
        }
      });
      return attach(code, guest.id);
    });
  });

  socket.on("join", (data, callback) => {
    run(callback, async () => {
      const input = z
        .object({ name: nameSchema, code: codeSchema })
        .parse(data);
      if (
        socket.data.code &&
        socket.data.code !== input.code
      ) {
        throw new Error("Leave your current room first.");
      }
      const room = await getRoom(input.code);
      const guest = await identify(input.name);
      const existing = room.members.find(
        m => m.guestId === guest.id
      );
      if (existing) {
        return attach(input.code, guest.id);
      }
      if (room.status !== "LOBBY") {
        throw new Error("The game has already started.");
      }
      validateJoin(
        room.members.map(m => m.displayName),
        input.name,
        getSettings(input.code).maxPlayers
      );
      await db.membership.create({
        data: {
          roomId: room.id,
          guestId: guest.id,
          displayName: input.name,
          color: availableColor(room.members)
        }
      });
      return attach(input.code, guest.id);
    });
  });

  socket.on("resume", (value, callback) => {
    run(callback, async () => {
      const code = codeSchema.parse(value);
      const room = await getRoom(code);
      const guest = await db.guest.findUnique({
        where: { tokenHash: socket.data.hash }
      });
      if (
        !guest ||
        !room.members.some(
          m => m.guestId === guest.id
        )
      ) {
        throw new Error("Saved membership not found.");
      }
      return attach(code, guest.id);
    });
  });

  socket.on("ready", (value, callback) => {
    run(callback, async () => {
      const ready = z.boolean().parse(value);
      const { room, code, guestId } = await membership();
      if (room.status !== "LOBBY") {
        throw new Error("The lobby is closed.");
      }
      await db.membership.update({
        where: {
          roomId_guestId: { roomId: room.id, guestId }
        },
        data: { ready }
      });
      return { code, playerId: guestId };
    });
  });

  socket.on("settings", (value, callback) => {
    run(callback, async () => {
      const patch = settingsSchema.parse(value);
      const { room, code, guestId } = await membership();
      if (room.hostId !== guestId || room.status !== "LOBBY") {
        throw new Error("Only the host can configure room settings in the lobby.");
      }
      const current = getSettings(code);
      roomSettings.set(code, { ...current, ...patch });
      return { code, playerId: guestId };
    });
  });

  socket.on("vote_kick", (value, callback) => {
    run(callback, async () => {
      const target = z.string().max(100).parse(value);
      const { room, code, guestId } = await membership();
      if (target === guestId) throw new Error("You cannot vote to kick yourself.");
      if (!room.members.some(m => m.guestId === target)) throw new Error("Player not found.");
      const key = `${code}:${target}`;
      const voters = kickVotes.get(key) || new Set<string>();
      if (voters.has(guestId)) voters.delete(guestId);
      else voters.add(guestId);
      kickVotes.set(key, voters);

      const eligible = room.members.filter(m => m.guestId !== target && connected(code, m.guestId));
      if (eligible.length > 0 && voters.size >= Math.ceil(eligible.length / 2) && voters.size >= 1) {
        kickVotes.delete(key);
        if (room.status === "STARTED") {
          const g = await loadMatch(code);
          if (!g.players.find(p => p.id === target)?.out) {
            const res = step(g, null, { kind: "remove", target, revision: g.revision }, Date.now(), randomFace);
            await commit(code, res);
          }
        }
        await db.membership.delete({ where: { roomId_guestId: { roomId: room.id, guestId: target } } });
        for (const peer of io.sockets.sockets.values()) {
          if (peer.data.code === code && peer.data.guestId === target) {
            await peer.leave(code);
            peer.data.code = undefined;
            peer.data.guestId = undefined;
            peer.emit("removed", "Removed by player vote.");
          }
        }
      }
      return { code, playerId: guestId };
    });
  });

  socket.on("export_save", callback => {
    run(callback, async () => {
      const { code, guestId } = await membership();
      const g = await loadMatch(code);
      return { code, playerId: guestId, data: JSON.stringify(publicState(g)) };
    });
  });

  socket.on("import_save", (rawJson, callback) => {
    run(callback, async () => {
      const { room, code, guestId } = await membership();
      if (room.hostId !== guestId || room.status !== "LOBBY") {
        throw new Error("Only the host can load a saved match in the lobby.");
      }
      const parsed = JSON.parse(z.string().max(200000).parse(rawJson)) as GameState;
      if (!parsed || parsed.boardSize !== 40 || !Array.isArray(parsed.players)) {
        throw new Error("Invalid saved match file.");
      }
      const restored: GameState = {
        ...parsed,
        roomId: room.id,
        deadline: Date.now() + ((parsed.settings?.turnDurationSec || 60) * 1000)
      };
      await db.room.update({ where: { id: room.id }, data: { status: "STARTED" } });
      await commit(code, restored);
      return { code, playerId: guestId };
    });
  });

  socket.on("mode", (value, callback) => {
    run(callback, async () => {
      const mode = z.enum(["FFA", "TEAMS"]).parse(value);
      const { room, code, guestId } = await membership();
      if (room.hostId !== guestId || room.status !== "LOBBY") {
        throw new Error("Only the host can change mode in the lobby.");
      }
      roomModes.set(code, mode);
      return { code, playerId: guestId };
    });
  });

  socket.on("team", (value, callback) => {
    run(callback, async () => {
      const team = z.enum(["A", "B"]).parse(value);
      const { room, code, guestId } = await membership();
      if (room.status !== "LOBBY") {
        throw new Error("Teams can only be changed in the lobby.");
      }
      playerTeams.set(`${code}:${guestId}`, team);
      return { code, playerId: guestId };
    });
  });

  socket.on("start", callback => {
    run(callback, async () => {
      const { room, code, guestId } = await membership();
      if (room.hostId !== guestId) {
        throw new Error("Only the host can start.");
      }
      if (room.status !== "LOBBY") {
        throw new Error("The game already started.");
      }
      const mode = getMode(code);
      if (
        !canStart(
          room.members.map((m, i) => ({
            ready: m.ready,
            connected: connected(code, m.guestId),
            team: getTeam(code, m.guestId, i)
          })),
          mode
        )
      ) {
        throw new Error(
          mode === "TEAMS"
            ? "Need at least 1 ready player on both Team A and Team B."
            : "All 1–4 players must be online and ready."
        );
      }
      await db.room.update({
        where: { id: room.id },
        data: { status: "STARTED" }
      });
      return { code, playerId: guestId };
    });
  });

  socket.on("kick", (value, callback) => {
    run(callback, async () => {
      const target = z.string().max(100).parse(value);
      const { room, code, guestId } = await membership();
      if (
        room.hostId !== guestId ||
        target === guestId ||
        room.status !== "LOBBY"
      ) {
        throw new Error("This action is unavailable.");
      }
      if (
        !room.members.some(m => m.guestId === target)
      ) {
        throw new Error("Player not found.");
      }
      if (connected(code, target)) {
        throw new Error(
          "Only disconnected players can be removed."
        );
      }
      await db.membership.delete({
        where: {
          roomId_guestId: { roomId: room.id, guestId: target }
        }
      });
      return { code, playerId: guestId };
    });
  });

  socket.on("leave", callback => {
    run(callback, async () => {
      const { room, code, guestId } = await membership();
      const remaining = room.members.filter(
        m => m.guestId !== guestId
      );
      if (room.status === "STARTED") {
        if (!remaining.length) {
          active.delete(code);
          await db.room.delete({ where: { id: room.id } });
        } else {
          const g = await loadMatch(code);
          if (!g.players.find(p => p.id === guestId)?.out) {
            const res = step(
              g,
              null,
              { kind: "remove", target: guestId, revision: g.revision },
              Date.now(),
              randomFace
            );
            await commit(code, res);
          }
          const successor =
            remaining.find(m => connected(code, m.guestId)) || remaining[0];
          await db.$transaction(async tx => {
            await tx.membership.delete({
              where: { roomId_guestId: { roomId: room.id, guestId } }
            });
            if (room.hostId === guestId) {
              await tx.room.update({
                where: { id: room.id },
                data: { hostId: successor.guestId }
              });
            }
          });
        }
        for (const other of io.sockets.sockets.values()) {
          if (other.data.code === code && other.data.guestId === guestId) {
            await other.leave(code);
            other.data.code = undefined;
            other.data.guestId = undefined;
            if (other.id !== socket.id) {
              other.emit("removed", "You left the match.");
            }
          }
        }
        return { code, playerId: guestId };
      }
      if(room.status==='FINISHED'){
        if (!remaining.length) {
          await db.room.delete({ where: { id: room.id } });
        } else {
          await db.membership.delete({
            where: { roomId_guestId: { roomId: room.id, guestId } }
          });
        }
        for(const peer of io.sockets.sockets.values()){
          if(peer.data.code===code&&peer.data.guestId===guestId){
            await peer.leave(code)
            peer.data.code=undefined;peer.data.guestId=undefined
            if(peer!==socket)peer.emit('removed','Session closed')
          }
        }
        return {code,playerId:guestId}
      }
      if (!remaining.length) {
        await db.room.delete({ where: { id: room.id } });
      } else {
        const successor =
          remaining.find(
            m => connected(code, m.guestId)
          ) || remaining[0];
        await db.$transaction(async tx => {
          await tx.membership.delete({
            where: {
              roomId_guestId: { roomId: room.id, guestId }
            }
          });
          await tx.room.update({
            where: { id: room.id },
            data: {
              hostId:
                room.hostId === guestId
                  ? successor.guestId
                  : room.hostId,
              status: "LOBBY"
            }
          });
          await tx.membership.updateMany({
            where: { roomId: room.id },
            data: { ready: false }
          });
        });
      }
      for (const other of io.sockets.sockets.values()) {
        if (
          other.data.code === code &&
          other.data.guestId === guestId
        ) {
          await other.leave(code);
          other.data.code = undefined;
          other.data.guestId = undefined;
          if (other.id !== socket.id) {
            other.emit("removed", "You left the room.");
          }
        }
      }
      return { code, playerId: guestId };
    });
  });

  socket.on("disconnect", () => {
    const { code, guestId } = socket.data;
    if (!code || !guestId) return;
    enqueue(async () => {
      if (!connected(code, guestId)) {
        await db.membership.updateMany({
          where: { guestId, room: { code, status: "LOBBY" } },
          data: { ready: false }
        });
      }
      await broadcast(code);
    });
  });
});

async function main() {
  await db.$connect();
  for(const r of await db.room.findMany({where:{status:'STARTED'}})){try{await loadMatch(r.code)}catch(e){if(!(e instanceof Error&&e.message.startsWith('Legacy board')))throw e}}
  http.listen(port, () => {
    console.log("UGE APPAGE CITY multiplayer server");
    console.log("Listening on port " + port);
  });
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});


