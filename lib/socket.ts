"use client";
import { io, type Socket } from "socket.io-client";
import type { ServerEvents, ClientEvents } from "../shared/types";

let instance:
  | Socket<ClientEvents extends never ? never : ServerEvents, ClientEvents>
  | undefined;

function getToken() {
  let token = localStorage.getItem("uge.session");
  if (!token || !/^[a-f0-9]{64}$/.test(token)) {
    const bytes = crypto.getRandomValues(
      new Uint8Array(32)
    );
    token = Array.from(bytes)
      .map(b => b.toString(16).padStart(2, "0"))
      .join("");
    localStorage.setItem("uge.session", token);
  }
  return token;
}

export function getSocket(): Socket<
  ServerEvents,
  ClientEvents
> {
  if (!instance) {
    instance = io(
      process.env.NEXT_PUBLIC_SOCKET_URL || "http://localhost:4000",
      {
        autoConnect: false,
        reconnection: true,
        auth: { token: getToken() }
      }
    );
  }
  return instance;
}


