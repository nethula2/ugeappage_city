"use client";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import {
  Copy,
  Check,
  ArrowRight,
  LogOut,
  Upload,
  UserMinus,
  Users
} from "lucide-react";
import Match from "./Match";
import RoomChat from "./RoomChat";
import { Button, Card, Input, Badge } from "./ui";
import { getSocket } from "../lib/socket";
import { useLobby } from "../lib/store";
import type { Callback, Room } from "../shared/types";

const LobbyCityScene = dynamic(() => import("./LobbyCityScene"), {
  ssr: false,
  loading: () => (
    <div className="h-[340px] w-full rounded-[8px] border border-[#1F1F1F] bg-black flex items-center justify-center text-[10px] uppercase tracking-[0.2em] text-[#555555]">
      Loading 3D City…
    </div>
  )
});

function Wordmark() {
  return (
    <div className="font-display text-xl md:text-2xl font-bold tracking-tight text-[#F5F5F5]">
      UGE APPAGE <span className="text-[#abeb17]">CITY</span>
    </div>
  );
}

function ConnectionStatus({ online }: { online: boolean }) {
  return (
    <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-[#8A8A8A]">
      <span
        className="h-2 w-2 rounded-full"
        style={{ background: online ? "#2E7D4F" : "#B3261E" }}
      />
      {online ? "Connected" : "Connecting…"}
    </div>
  );
}

export default function Lobby() {
  const { room, playerId, online, busy, error, set } = useLobby();
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [copied, setCopied] = useState(false);
  const [invite, setInvite] = useState("");

  useEffect(() => {
    const url = new URL(window.location.href);
    const invitation = (url.searchParams.get("room") || "").toUpperCase();
    setName(localStorage.getItem("uge.name") || "");
    setCode(invitation);

    const socket = getSocket();

    function onConnect() {
      set({ online: true, busy: false, error: "" });
      const saved = localStorage.getItem("uge.room");
      const requested = new URL(window.location.href).searchParams
        .get("room")
        ?.toUpperCase();
      if (saved && (!requested || requested === saved)) {
        set({ busy: true });
        socket.emit("resume", saved, result => {
          if (result.ok) {
            set({ playerId: result.playerId, busy: false });
          } else {
            localStorage.removeItem("uge.room");
            set({ room: null, busy: false, error: result.error });
          }
        });
      }
    }

    function onRoom(snapshot: Room) {
      set({ room: snapshot });
      const link = new URL(window.location.href);
      link.search = "";
      link.searchParams.set("room", snapshot.code);
      setInvite(link.toString());
    }

    function onDisconnect() {
      set({ online: false, busy: false });
    }

    function onError() {
      set({
        online: false,
        busy: false,
        error: "Cannot reach the multiplayer server."
      });
    }

    function onRemoved(reason: string) {
      localStorage.removeItem("uge.room");
      set({ room: null, playerId: "", busy: false, error: reason });
    }

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("connect_error", onError);
    socket.on("room", onRoom);
    socket.on("removed", onRemoved);
    socket.connect();
    if (socket.connected) onConnect();

    return () => {
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("connect_error", onError);
      socket.off("room", onRoom);
      socket.off("removed", onRemoved);
      socket.disconnect();
    };
  }, [set]);

  function request(send: (callback: Callback) => void, leaving = false) {
    if (leaving) {
      localStorage.removeItem("uge.room");
    }
    if (!online || (busy && !leaving)) return;
    set({ busy: true, error: "" });
    const timeout = window.setTimeout(() => {
      set({
        busy: false,
        error: "Request timed out. Reconnecting."
      });
      getSocket().disconnect().connect();
    }, 10000);

    send(result => {
      window.clearTimeout(timeout);
      if (!result.ok) {
        set({ busy: false, error: result.error });
        return;
      }
      if (leaving) {
        localStorage.removeItem("uge.room");
        window.history.replaceState(null, "", window.location.pathname);
        setCode("");
        set({ busy: false, room: null, playerId: "" });
        return;
      }
      localStorage.setItem("uge.room", result.code);
      if (name.trim()) {
        localStorage.setItem("uge.name", name.trim());
      }
      set({ busy: false, playerId: result.playerId });
    });
  }

  async function copyInvite() {
    try {
      await navigator.clipboard.writeText(invite);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy this invitation link", invite);
    }
  }

  if (room && room.status !== "LOBBY" && playerId) {
    return (
      <main className="w-full min-h-screen px-4 lg:px-6 py-3 flex flex-col">
        <header className="flex items-center justify-between pb-3 mb-3 border-b border-[#1F1F1F]">
          <Wordmark />
          <ConnectionStatus online={online} />
        </header>
        <Match
          key={room.id}
          room={room}
          id={playerId}
          leave={() => request(cb => getSocket().emit("leave", cb), true)}
        />
        {error && (
          <div role="alert" className="error">
            {error}
          </div>
        )}
      </main>
    );
  }

  const blocked = busy || !online;
  const validName = name.trim().length >= 2;
  const me = room?.players.find(p => p.id === playerId);
  const host = room?.hostId === playerId;
  const isTeams = room?.mode === "TEAMS";
  const readyToStart =
    !!room &&
    room.players.length >= (isTeams ? 2 : 1) &&
    room.players.every(p => p.ready && p.connected) &&
    (!isTeams ||
      (room.players.some(p => p.team === "A") &&
        room.players.some(p => p.team === "B")));

  if (room && room.status === "LOBBY") {
    const hostPlayer = room.players.find(p => p.id === room.hostId);
    return (
      <main className="w-full min-h-screen px-4 lg:px-8 py-4 flex flex-col">
        <header className="flex items-center justify-between pb-4 mb-5 border-b border-[#1F1F1F]">
          <Wordmark />
          <ConnectionStatus online={online} />
        </header>

        <div className="grid flex-1 gap-4 lg:grid-cols-[300px_minmax(0,1fr)_340px] items-start">
          {/* Left column: Invite link + Chat */}
          <aside className="space-y-4">
            <Card
              title="Room Invitation"
              action={
                <span className="font-mono tabular-nums text-xs font-semibold text-[#abeb17]">
                  {room.code}
                </span>
              }
            >
              <div className="flex gap-2 items-center">
                <Input
                  readOnly
                  mono
                  value={invite}
                  className="text-xs text-[#8A8A8A] !py-1.5"
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={copyInvite}
                  className="shrink-0"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#2E7D4F]" strokeWidth={1.75} />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
                      Copy
                    </>
                  )}
                </Button>
              </div>
            </Card>
            <RoomChat players={room.players} myId={playerId} />
          </aside>

          {/* Center column: 3D rotating city model + Room controls */}
          <section className="space-y-4">
            <Card>
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-[#1F1F1F]">
                <div>
                  <div className="eyebrow">Private Exchange · Room {room.code}</div>
                  <h2 className="font-display text-2xl font-semibold text-[#F5F5F5] mt-1">
                    {readyToStart
                      ? host
                        ? "All Principals Ready"
                        : `Awaiting ${hostPlayer?.name || "Host"}`
                      : "Pre-Session Staging"}
                  </h2>
                </div>
                <Badge tone={readyToStart ? "gold" : "neutral"}>
                  {room.players.filter(p => p.ready).length}/{room.players.length} Ready
                </Badge>
              </div>

              <LobbyCityScene className="h-[320px] sm:h-[380px]" />

              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                <Button
                  variant={me?.ready ? "secondary" : "primary"}
                  disabled={blocked || !me}
                  onClick={() =>
                    request(cb => getSocket().emit("ready", !me?.ready, cb))
                  }
                  className="w-full"
                >
                  {me?.ready ? "Withdraw Ready" : "Confirm Ready"}
                </Button>
                {host ? (
                  <Button
                    variant="primary"
                    disabled={blocked || !readyToStart}
                    onClick={() => request(cb => getSocket().emit("start", cb))}
                    className="w-full"
                  >
                    Launch Session
                    <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                  </Button>
                ) : (
                  <div className="flex items-center justify-center rounded-[6px] border border-[#1F1F1F] bg-[#121212] px-3 py-2 text-xs text-[#8A8A8A]">
                    {readyToStart
                      ? "Waiting for host to launch"
                      : "At least one connected player must be ready"}
                  </div>
                )}
              </div>

              {error && (
                <div role="alert" className="error">
                  {error}
                </div>
              )}
              {busy && (
                <p
                  role="status"
                  className="mt-2 text-center text-[11px] uppercase tracking-[0.14em] text-[#8A8A8A]"
                >
                  Synchronizing…
                </p>
              )}
            </Card>
          </section>

          {/* Right column: Table-like Players list + Compact Settings */}
          <aside className="space-y-4">
            <Card
              title={
                <span className="inline-flex items-center gap-2">
                  <Users className="h-3.5 w-3.5 text-[#abeb17]" strokeWidth={1.75} />
                  Principals
                </span>
              }
              action={
                <span className="font-mono tabular-nums text-[11px] text-[#8A8A8A]">
                  {room.players.length} / {room.settings?.maxPlayers ?? 8}
                </span>
              }
            >
              <div className="divide-y divide-[#1F1F1F] max-h-72 overflow-y-auto pr-1">
                {Array.from({ length: room.settings?.maxPlayers ?? 8 }, (_, index) => {
                  const p = room.players[index];
                  return p ? (
                    <div
                      className="flex items-center gap-2.5 py-2.5 first:pt-0 last:pb-0"
                      key={p.id}
                    >
                      <div
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[4px] text-xs font-bold text-[#F5F5F5]"
                        style={{ background: p.color }}
                      >
                        {p.name[0].toUpperCase()}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 truncate text-xs font-semibold text-[#F5F5F5]">
                          <span
                            className="h-1.5 w-1.5 shrink-0 rounded-full"
                            style={{
                              background: p.connected ? "#2E7D4F" : "#555555"
                            }}
                          />
                          <span className="truncate">{p.name}</span>
                          {p.id === playerId && (
                            <span className="text-[10px] font-normal text-[#8A8A8A]">
                              (You)
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 text-[10px] uppercase tracking-[0.12em] text-[#555555]">
                          {p.id === room.hostId ? "HOST · " : ""}
                          {isTeams ? `TEAM ${p.team || "A"} · ` : ""}
                          {p.connected ? "ONLINE" : "OFFLINE"}
                        </div>
                      </div>
                      {isTeams && p.id === playerId && (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          className="!px-2 !py-1 !min-h-0 text-[10px]"
                          disabled={blocked}
                          onClick={() =>
                            request(cb =>
                              getSocket().emit(
                                "team",
                                p.team === "A" ? "B" : "A",
                                cb
                              )
                            )
                          }
                        >
                          Team {p.team === "A" ? "B" : "A"}
                        </Button>
                      )}
                      {host && !p.connected && p.id !== playerId ? (
                        <Button
                          type="button"
                          variant="danger"
                          size="sm"
                          className="!px-2 !py-1 !min-h-0 text-[10px]"
                          disabled={blocked}
                          onClick={() =>
                            request(cb => getSocket().emit("kick", p.id, cb))
                          }
                        >
                          <UserMinus className="h-3 w-3" strokeWidth={1.75} />
                          Remove
                        </Button>
                      ) : (
                        <span
                          className="text-[11px] font-semibold uppercase tracking-[0.1em]"
                          style={{ color: p.ready ? "#abeb17" : "#555555" }}
                        >
                          {p.ready ? "Ready" : "Standby"}
                        </span>
                      )}
                    </div>
                  ) : (
                    <div
                      className="flex items-center gap-2.5 py-2.5 first:pt-0 last:pb-0 text-xs text-[#555555]"
                      key={index}
                    >
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[4px] border border-dashed border-[#1F1F1F] text-[11px]">
                        —
                      </div>
                      <span>Open seat</span>
                    </div>
                  );
                })}
              </div>
            </Card>

            <Card title="Session Parameters">
              <div className="divide-y divide-[#1F1F1F]">
                <div className="settingRow">
                  <span>Game mode</span>
                  {host ? (
                    <button
                      type="button"
                      className="rounded-[4px] border border-[#2A2A2A] bg-[#121212] px-2 py-1 text-[11px] text-[#F5F5F5] hover:border-[#abeb17]"
                      disabled={blocked}
                      onClick={() =>
                        request(cb =>
                          getSocket().emit("mode", isTeams ? "FFA" : "TEAMS", cb)
                        )
                      }
                    >
                      {isTeams ? "Group vs Group" : "Free-for-All"}
                    </button>
                  ) : (
                    <span className="text-xs text-[#F5F5F5]">
                      {isTeams ? "Group vs Group" : "Free-for-All"}
                    </span>
                  )}
                </div>

                <div className="settingRow">
                  <span>Starting cash (Rs.)</span>
                  {host ? (
                    <Input
                      key={`bal-${room.settings?.startingBalance ?? 20000}`}
                      type="number"
                      mono
                      min={1000}
                      max={100000}
                      step={500}
                      defaultValue={room.settings?.startingBalance ?? 20000}
                      disabled={blocked}
                      className="!w-24 !py-1 !px-2 text-right !text-xs"
                      onBlur={e => {
                        const val = Math.min(
                          100000,
                          Math.max(
                            1000,
                            Math.round(Number(e.target.value) || 20000)
                          )
                        );
                        e.target.value = String(val);
                        if (val !== (room.settings?.startingBalance ?? 20000)) {
                          request(cb =>
                            getSocket().emit(
                              "settings",
                              { startingBalance: val },
                              cb
                            )
                          );
                        }
                      }}
                      onKeyDown={e => {
                        if (e.key === "Enter")
                          (e.target as HTMLInputElement).blur();
                      }}
                    />
                  ) : (
                    <span className="font-mono tabular-nums text-xs text-[#abeb17]">
                      Rs. {(room.settings?.startingBalance ?? 20000).toLocaleString()}
                    </span>
                  )}
                </div>

                <div className="settingRow">
                  <span>Maximum players</span>
                  {host ? (
                    <Input
                      key={`maxp-${room.settings?.maxPlayers ?? 8}`}
                      type="number"
                      mono
                      min={2}
                      max={8}
                      step={1}
                      defaultValue={room.settings?.maxPlayers ?? 8}
                      disabled={blocked}
                      className="!w-16 !py-1 !px-2 text-right !text-xs"
                      onBlur={e => {
                        const val = Math.min(
                          8,
                          Math.max(2, Math.round(Number(e.target.value) || 8))
                        );
                        e.target.value = String(val);
                        if (val !== (room.settings?.maxPlayers ?? 8)) {
                          request(cb =>
                            getSocket().emit("settings", { maxPlayers: val }, cb)
                          );
                        }
                      }}
                      onKeyDown={e => {
                        if (e.key === "Enter")
                          (e.target as HTMLInputElement).blur();
                      }}
                    />
                  ) : (
                    <span className="font-mono tabular-nums text-xs text-[#F5F5F5]">
                      {room.settings?.maxPlayers ?? 8}
                    </span>
                  )}
                </div>

                <div className="settingRow">
                  <span>Turn timer (0 = none)</span>
                  {host ? (
                    <Input
                      key={`turn-${room.settings?.turnDurationSec ?? 0}`}
                      type="number"
                      mono
                      min={0}
                      max={180}
                      step={5}
                      defaultValue={room.settings?.turnDurationSec ?? 0}
                      disabled={blocked}
                      className="!w-20 !py-1 !px-2 text-right !text-xs"
                      onBlur={e => {
                        const raw = Number(e.target.value);
                        const val = Math.min(
                          180,
                          Math.max(0, Math.round(Number.isFinite(raw) ? raw : 0))
                        );
                        e.target.value = String(val);
                        if (val !== (room.settings?.turnDurationSec ?? 0)) {
                          request(cb =>
                            getSocket().emit(
                              "settings",
                              { turnDurationSec: val },
                              cb
                            )
                          );
                        }
                      }}
                      onKeyDown={e => {
                        if (e.key === "Enter")
                          (e.target as HTMLInputElement).blur();
                      }}
                    />
                  ) : (
                    <span className="font-mono tabular-nums text-xs text-[#F5F5F5]">
                      {(room.settings?.turnDurationSec ?? 0) === 0
                        ? "No limit"
                        : `${room.settings?.turnDurationSec}s`}
                    </span>
                  )}
                </div>

                <div className="settingRow">
                  <span>Tax rate (0–3×)</span>
                  {host ? (
                    <Input
                      key={`tax-${room.settings?.taxMultiplier ?? 1}`}
                      type="number"
                      mono
                      min={0}
                      max={3}
                      step={0.1}
                      defaultValue={room.settings?.taxMultiplier ?? 1}
                      disabled={blocked}
                      className="!w-20 !py-1 !px-2 text-right !text-xs"
                      onBlur={e => {
                        const raw = Number(e.target.value);
                        const val = Math.min(
                          3,
                          Math.max(
                            0,
                            Math.round((Number.isFinite(raw) ? raw : 1) * 100) /
                              100
                          )
                        );
                        e.target.value = String(val);
                        if (val !== (room.settings?.taxMultiplier ?? 1)) {
                          request(cb =>
                            getSocket().emit(
                              "settings",
                              { taxMultiplier: val },
                              cb
                            )
                          );
                        }
                      }}
                      onKeyDown={e => {
                        if (e.key === "Enter")
                          (e.target as HTMLInputElement).blur();
                      }}
                    />
                  ) : (
                    <span className="font-mono tabular-nums text-xs text-[#F5F5F5]">
                      {room.settings?.taxMultiplier ?? 1}×
                    </span>
                  )}
                </div>

                <div className="settingRow">
                  <span>Bank loans</span>
                  {host ? (
                    <button
                      type="button"
                      className="rounded-[4px] border border-[#2A2A2A] bg-[#121212] px-2 py-1 text-[11px] text-[#F5F5F5] hover:border-[#abeb17]"
                      disabled={blocked}
                      onClick={() =>
                        request(cb =>
                          getSocket().emit(
                            "settings",
                            {
                              allowLoans: !(room.settings?.allowLoans ?? true)
                            },
                            cb
                          )
                        )
                      }
                    >
                      {(room.settings?.allowLoans ?? true) ? "Enabled" : "Off"}
                    </button>
                  ) : (
                    <span className="text-xs text-[#F5F5F5]">
                      {(room.settings?.allowLoans ?? true) ? "Enabled" : "Off"}
                    </span>
                  )}
                </div>

                <div className="settingRow">
                  <span>Trading & Auctions</span>
                  {host ? (
                    <button
                      type="button"
                      className="rounded-[4px] border border-[#2A2A2A] bg-[#121212] px-2 py-1 text-[11px] text-[#F5F5F5] hover:border-[#abeb17]"
                      disabled={blocked}
                      onClick={() =>
                        request(cb =>
                          getSocket().emit(
                            "settings",
                            {
                              allowTrading: !(
                                room.settings?.allowTrading ?? true
                              ),
                              allowAuctions: !(
                                room.settings?.allowAuctions ?? true
                              )
                            },
                            cb
                          )
                        )
                      }
                    >
                      {(room.settings?.allowTrading ?? true)
                        ? "Enabled"
                        : "Off"}
                    </button>
                  ) : (
                    <span className="text-xs text-[#F5F5F5]">
                      {(room.settings?.allowTrading ?? true)
                        ? "Enabled"
                        : "Off"}
                    </span>
                  )}
                </div>

                <div className="settingRow">
                  <span>Starting deeds (0–3)</span>
                  {host ? (
                    <Input
                      key={`deeds-${room.settings?.startingProperties ?? 0}`}
                      type="number"
                      mono
                      min={0}
                      max={3}
                      step={1}
                      defaultValue={room.settings?.startingProperties ?? 0}
                      disabled={blocked}
                      className="!w-16 !py-1 !px-2 text-right !text-xs"
                      onBlur={e => {
                        const raw = Number(e.target.value);
                        const val = Math.min(
                          3,
                          Math.max(
                            0,
                            Math.round(Number.isFinite(raw) ? raw : 0)
                          )
                        );
                        e.target.value = String(val);
                        if (
                          val !== (room.settings?.startingProperties ?? 0)
                        ) {
                          request(cb =>
                            getSocket().emit(
                              "settings",
                              { startingProperties: val },
                              cb
                            )
                          );
                        }
                      }}
                      onKeyDown={e => {
                        if (e.key === "Enter")
                          (e.target as HTMLInputElement).blur();
                      }}
                    />
                  ) : (
                    <span className="font-mono tabular-nums text-xs text-[#F5F5F5]">
                      {room.settings?.startingProperties ?? 0}
                    </span>
                  )}
                </div>
              </div>

              <div className="mt-3 space-y-2 pt-2 border-t border-[#1F1F1F]">
                {host && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="w-full"
                    disabled={blocked}
                    onClick={() => {
                      const raw = window.prompt(
                        "Paste exported saved match JSON:"
                      );
                      if (raw)
                        request(cb =>
                          getSocket().emit("import_save", raw, cb)
                        );
                    }}
                  >
                    <Upload className="h-3.5 w-3.5" strokeWidth={1.75} />
                    Load Saved Match
                  </Button>
                )}
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  className="w-full"
                  disabled={blocked}
                  onClick={() =>
                    request(cb => getSocket().emit("leave", cb), true)
                  }
                >
                  <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} />
                  Leave Room
                </Button>
              </div>
            </Card>
          </aside>
        </div>

        <footer className="mt-8 border-t border-[#1F1F1F] pt-4 text-center text-[10px] uppercase tracking-[0.2em] text-[#555555]">
          UGE APPAGE CITY · PRIVATE REAL ESTATE EXCHANGE
        </footer>
      </main>
    );
  }

  return (
    <main className="w-full min-h-screen px-5 lg:px-10 py-6 flex flex-col justify-between">
      <header className="flex items-center justify-between pb-4 border-b border-[#1F1F1F]">
        <Wordmark />
        <ConnectionStatus online={online} />
      </header>

      <section className="grid flex-1 items-center gap-8 py-8 lg:grid-cols-[1.35fr_1fr] lg:py-12">
        <div className="space-y-4">
          <div className="eyebrow">Private Urban Exchange · 1–8 Principals</div>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-tight text-[#F5F5F5] leading-[1.08]">
            Acquire districts.
            <br />
            <span className="text-[#abeb17]">Command the skyline.</span>
          </h1>
          <p className="max-w-md text-sm leading-relaxed text-[#8A8A8A]">
            Establish a private room, negotiate deeds, structure credit, and
            develop metropolitan holdings in real time.
          </p>
          <LobbyCityScene className="h-[300px] sm:h-[360px]" />
        </div>

        <Card title="Access Desk">
          {!room ? (
            <div className="space-y-4">
              <div>
                <label htmlFor="username" className="mt-0">
                  Principal Name
                </label>
                <Input
                  id="username"
                  placeholder="Enter display name"
                  maxLength={20}
                  value={name}
                  onChange={e => setName(e.target.value)}
                  autoComplete="nickname"
                />
                <Button
                  variant="primary"
                  className="w-full mt-3"
                  disabled={blocked || !validName}
                  onClick={() =>
                    request(cb =>
                      getSocket().emit("create", name.trim(), cb)
                    )
                  }
                >
                  Create Private Room
                  <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                </Button>
              </div>

              <div className="flex items-center gap-3 text-[10px] uppercase tracking-[0.18em] text-[#555555]">
                <span className="h-px flex-1 bg-[#1F1F1F]" />
                Or Join by Code
                <span className="h-px flex-1 bg-[#1F1F1F]" />
              </div>

              <div>
                <label htmlFor="roomcode" className="mt-0">
                  Room Code
                </label>
                <Input
                  id="roomcode"
                  mono
                  value={code}
                  placeholder="ABC123"
                  maxLength={6}
                  className="uppercase tracking-[0.3em] font-semibold"
                  onChange={e =>
                    setCode(
                      e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "")
                    )
                  }
                />
                <Button
                  variant="secondary"
                  className="w-full mt-3"
                  disabled={blocked || !validName || code.length !== 6}
                  onClick={() =>
                    request(cb =>
                      getSocket().emit("join", { name: name.trim(), code }, cb)
                    )
                  }
                >
                  Join Room
                </Button>
              </div>

              <p className="text-center text-[11px] text-[#555555] pt-1">
                Guest session · No account required
              </p>
            </div>
          ) : null}

          {error && (
            <div role="alert" className="error">
              {error}
            </div>
          )}
          {busy && (
            <p
              role="status"
              className="mt-3 text-center text-[11px] uppercase tracking-[0.14em] text-[#8A8A8A]"
            >
              Synchronizing…
            </p>
          )}
        </Card>
      </section>

      <footer className="border-t border-[#1F1F1F] pt-4 text-center text-[10px] uppercase tracking-[0.2em] text-[#555555]">
        UGE APPAGE CITY · PRIVATE REAL ESTATE EXCHANGE
      </footer>
    </main>
  );
}
