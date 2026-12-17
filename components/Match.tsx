"use client";
import dynamic from "next/dynamic";
import { useEffect, useState, useRef } from "react";
import {
  Copy,
  Check,
  Dices,
  Gavel,
  Landmark,
  ShieldCheck,
  LogOut,
  Pause,
  Play,
  Save,
  Volume2,
  VolumeX,
  UserMinus,
  X,
  ArrowLeftRight
} from "lucide-react";
import { getSocket } from "../lib/socket";
import { tiles, worth } from "../shared/city.js";
import RoomChat from "./RoomChat";
import TransactionLog from "./TransactionLog";
import PropertyCard from "./PropertyCard";
import { Button, Card, Input, Badge } from "./ui";
import type { GameState, Room, Command } from "../shared/types";

const Board = dynamic(() => import("./Board"), { ssr: false });

function TurnTimer({ deadline, offset }: { deadline: number; offset: number }) {
  const [seconds, setSeconds] = useState(() =>
    Math.max(0, Math.ceil((deadline - Date.now() - offset) / 1000))
  );
  useEffect(() => {
    const calc = () =>
      Math.max(0, Math.ceil((deadline - Date.now() - offset) / 1000));
    setSeconds(calc());
    const id = setInterval(() => {
      const next = calc();
      setSeconds(prev => (prev === next ? prev : next));
    }, 500);
    return () => clearInterval(id);
  }, [deadline, offset]);
  const unlimited = deadline - Date.now() - offset > 86400000;
  if (unlimited) {
    return (
      <span className="font-mono tabular-nums text-[#8A8A8A] text-[10px] uppercase tracking-[0.1em]">
        No limit
      </span>
    );
  }
  return (
    <span className="font-mono tabular-nums text-[#abeb17] font-semibold">
      {seconds}s
    </span>
  );
}

export default function Match({
  room,
  id,
  leave
}: {
  room: Room;
  id: string;
  leave: () => void;
}) {
  const [g, set] = useState<GameState>();
  const [selected, select] = useState(-1);
  const [low, quality] = useState(false);
  const [still, reduce] = useState(false);
  const [offset, adjust] = useState(0);
  const [error, warn] = useState("");
  const [copied, setCopied] = useState(false);
  const [loanInput, setLoanInput] = useState("200");
  const [depositInput, setDepositInput] = useState("200");
  const [deskTab, setDeskTab] = useState<"bank" | "ledger">("bank");
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [tradeOpen, setTradeOpen] = useState(false);
  const [tradeTarget, setTradeTarget] = useState("");
  const [offerCash, setOfferCash] = useState("0");
  const [reqCash, setReqCash] = useState("0");
  const [offerProps, setOfferProps] = useState<number[]>([]);
  const [reqProps, setReqProps] = useState<number[]>([]);
  const audio = useRef<AudioContext | null>(null);
  const [sound, toggle] = useState(false);

  useEffect(() => {
    const s = getSocket();
    reduce(matchMedia("(prefers-reduced-motion: reduce)").matches);
    function sync() {
      s.emit("sync", r => {
        if (!r.ok) warn(r.error);
      });
    }
    function update(x: GameState, date: number) {
      set(x);
      adjust(date - Date.now());
      warn("");
    }
    function lost() {
      warn("Offline · reconnecting");
    }
    s.on("game", update);
    s.on("connect", sync);
    s.on("disconnect", lost);
    if (s.connected) sync();
    return () => {
      s.off("game", update);
      s.off("connect", sync);
      s.off("disconnect", lost);
    };
  }, []);

  useEffect(() => {
    select(-1);
  }, [g?.turnNumber, g?.rollId]);

  function handleSelectTile(tileId: number) {
    select(tileId);
    if (tileId >= 0) setInspectorOpen(true);
  }

  useEffect(() => {
    if (!inspectorOpen && !tradeOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setInspectorOpen(false);
        setTradeOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [inspectorOpen, tradeOpen]);

  useEffect(() => {
    const ctx = audio.current;
    if (!ctx || !sound || !g) return;
    const line = g.log.at(-1) || "";
    const hz =
      g.phase === "rolling"
        ? 190
        : g.phase === "waiting"
          ? 550
          : line.includes("bought")
            ? 820
            : line.includes("→")
              ? 280
              : line.includes("build")
                ? 710
                : 420;
    const osc = ctx.createOscillator(),
      gain = ctx.createGain();
    osc.frequency.value = hz;
    gain.gain.value = 0.07;
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.21);
  }, [g, sound]);

  if (!g) {
    return (
      <p className="text-xs uppercase tracking-[0.18em] text-[#8A8A8A]">
        {error || "Initializing city board…"}
      </p>
    );
  }

  const state = g;
  const me = g.players.find(p => p.id === id)!;
  const p = g.players.find(p => p.id === g.currentPlayerId)!;
  const t = tiles[selected < 0 ? p.position : selected];
  const a = g.properties.find(x => x.tileId === t.id);
  const name = (key: string | null) =>
    g.players.find(x => x.id === key)?.name || "Available";
  const my = p.id === id;
  const manage = my && ["waiting", "buying", "building"].includes(g.phase);
  const trade = g.trade;
  const reply = g.phase === "trading" && trade?.toPlayerId === id;

  function send(kind: string, data: Partial<Command> = {}) {
    const s = getSocket();
    if (!s.connected) return warn("Offline");
    s.emit("play", { ...data, kind, revision: state.revision }, r => {
      if (!r.ok) warn(r.error);
    });
  }

  const inviteLink =
    typeof window !== "undefined"
      ? `${window.location.origin}${window.location.pathname}?room=${room.code}`
      : `?room=${room.code}`;

  async function copyInvite() {
    try {
      await navigator.clipboard.writeText(inviteLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy this invitation link", inviteLink);
    }
  }

  const cash = (n: number) => "Rs. " + n.toLocaleString();

  if (g.phase === "ended") {
    return (
      <Card className="my-8 max-w-2xl mx-auto p-6">
        <div className="eyebrow">
          {g.mode === "TEAMS"
            ? "Group vs Group · Match Complete"
            : "Match Complete"}
        </div>
        <h2 className="font-display text-3xl font-semibold text-[#F5F5F5] mt-2 mb-4">
          {g.mode === "TEAMS" && g.winningTeam
            ? `Team ${g.winningTeam} Wins (${g.winners.map(name).join(" & ")})`
            : g.winners.length
              ? g.winners.map(name).join(" & ") + " — Principal Victor"
              : "Session Concluded"}
        </h2>
        <div className="divide-y divide-[#1F1F1F] border-y border-[#1F1F1F]">
          {g.players.map(x => (
            <div className="py-3 space-y-2" key={x.id}>
              <div className="flex items-center gap-3">
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[4px] text-xs font-bold text-[#F5F5F5]"
                  style={{ background: x.color }}
                >
                  {x.name[0].toUpperCase()}
                </span>
                <span className="flex-1 text-xs text-[#F5F5F5]">
                  <b>{x.name}</b>{" "}
                  <span className="text-[#8A8A8A]">
                    · {x.out ? "Eliminated" : "Net Worth "}
                  </span>
                  {!x.out && (
                    <span className="font-mono tabular-nums text-[#abeb17]">
                      {cash(worth(g, x))}
                    </span>
                  )}
                  <span className="text-[#8A8A8A]"> · Cash </span>
                  <span className="font-mono tabular-nums">{cash(x.balance)}</span>
                  <span className="text-[#8A8A8A]">
                    {" "}
                    · {x.properties.length} deeds ·{" "}
                    {
                      g.properties.filter(
                        b => b.ownerId === x.id && b.buildingLevel > 0
                      ).length
                    }{" "}
                    structures
                  </span>
                </span>
              </div>
              {x.stats && (
                <div className="grid grid-cols-4 gap-2 text-[10px] uppercase tracking-[0.1em] text-[#8A8A8A]">
                  <span>
                    Rent +:{" "}
                    <b className="font-mono tabular-nums text-[#2E7D4F]">
                      {x.stats.rentEarned}
                    </b>
                  </span>
                  <span>
                    Rent −:{" "}
                    <b className="font-mono tabular-nums text-[#B3261E]">
                      {x.stats.rentPaid}
                    </b>
                  </span>
                  <span>
                    Buys/Builds:{" "}
                    <b className="font-mono tabular-nums text-[#F5F5F5]">
                      {x.stats.propertiesBought}/{x.stats.buildsDone}
                    </b>
                  </span>
                  <span>
                    Credit:{" "}
                    <b className="font-mono tabular-nums text-[#abeb17]">
                      {x.creditScore || 650}
                    </b>
                  </span>
                </div>
              )}
            </div>
          ))}
        </div>
        <Button variant="primary" className="w-full mt-5" onClick={leave}>
          Return to Access Desk
        </Button>
        {error && <div className="error">{error}</div>}
      </Card>
    );
  }

  return (
    <div className="match grid gap-4 lg:grid-cols-[280px_minmax(0,1fr)_330px] items-start">
      {/* Left Sidebar: Share + Chat + System Controls */}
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
              value={inviteLink}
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

        <RoomChat players={g.players} myId={id} />

        <Card title="Display, Audio & Fairness">
          <div className="flex flex-wrap gap-1.5">
            <button className="pillBtn" onClick={() => quality(!low)}>
              Quality · {low ? "Low" : "High"}
            </button>
            <button className="pillBtn" onClick={() => reduce(!still)}>
              Motion · {still ? "Reduced" : "Full"}
            </button>
            <button
              className="pillBtn inline-flex items-center gap-1.5"
              onClick={() => {
                audio.current ??= new AudioContext();
                void audio.current.resume();
                toggle(!sound);
              }}
            >
              {sound ? (
                <Volume2 className="h-3 w-3 text-[#abeb17]" strokeWidth={1.75} />
              ) : (
                <VolumeX className="h-3 w-3" strokeWidth={1.75} />
              )}
              {sound ? "On" : "Off"}
            </button>
            <button
              className="pillBtn inline-flex items-center gap-1.5"
              onClick={() => send("vote_pause")}
            >
              {g.paused ? (
                <Play className="h-3 w-3 text-[#abeb17]" strokeWidth={1.75} />
              ) : (
                <Pause className="h-3 w-3" strokeWidth={1.75} />
              )}
              {g.paused ? "Resume Vote" : "Pause Vote"}
            </button>
            <button
              className="pillBtn inline-flex items-center gap-1.5"
              onClick={() => {
                getSocket().emit("export_save", async res => {
                  if (res.ok && typeof res.data === "string") {
                    try {
                      await navigator.clipboard.writeText(res.data);
                      warn("Saved match JSON copied to clipboard.");
                    } catch {
                      window.prompt("Copy saved match JSON:", res.data);
                    }
                  } else if (!res.ok) {
                    warn(res.error);
                  }
                });
              }}
            >
              <Save className="h-3 w-3" strokeWidth={1.75} />
              Save
            </button>
          </div>
          {g.fairness?.commitHash && (
            <div className="mt-3 pt-2.5 border-t border-[#1F1F1F] text-[10px] font-mono text-[#8A8A8A] break-all">
              Commit SHA-256: {g.fairness.commitHash.slice(0, 18)}…
              {g.fairness.lastReveal && (
                <div className="text-[#2E7D4F] mt-0.5">
                  Reveal: {g.fairness.lastReveal.roll.join("+")} (
                  {g.fairness.lastReveal.seed.slice(0, 10)}…)
                </div>
              )}
            </div>
          )}
        </Card>
      </aside>

      {/* Center Stage: Full-Height 3D Board + Floating Turn Action Pop-up */}
      <section className="space-y-3">
        <div className="relative h-[62vh] lg:h-[calc(100vh-145px)] min-h-[460px] overflow-hidden rounded-[8px] border border-[#1F1F1F] bg-black">
          <Board {...{ g, selected, select: handleSelectTile, low, still, offset }} />
          <div className="pointer-events-none absolute top-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2">
            <div className="pointer-events-auto rounded-[6px] bg-[#0d0c0c] px-3 py-1.5 border border-[#1F1F1F] text-xs flex items-center gap-2">
              <span
                className="w-2 h-2 rounded-full"
                style={{ background: p.color }}
              />
              <b className="text-[#F5F5F5]">{p.name}</b>
              <span className="uppercase tracking-[0.12em] text-[10px] text-[#8A8A8A]">
                · {g.phase}
              </span>
              <span className="text-[#555555]">·</span>
              <TurnTimer deadline={g.deadline} offset={offset} />
            </div>
          </div>

          {/* Big Floating Turn Action Pop-up when it's our turn (or active auction) */}
          {((my && ["waiting", "buying", "building"].includes(g.phase)) ||
            (g.phase === "auction" && g.auction)) && (
            <div className="pointer-events-auto absolute bottom-14 left-1/2 -translate-x-1/2 z-30 flex flex-wrap sm:flex-nowrap items-center justify-center gap-2.5 max-w-[94%]">
              {my && g.phase === "waiting" && (
                <Button
                  variant="primary"
                  hint="Roll two dice to move your token around the city."
                  onClick={() => send("roll")}
                  className="!border-0 !px-8 !py-4 !text-base !min-h-[50px] shadow-2xl"
                >
                  <Dices className="h-5 w-5" strokeWidth={2} />
                  Roll Dice
                </Button>
              )}
              {my && g.phase === "buying" && (
                <>
                  <Button
                    variant="primary"
                    hint="Purchase this property deed at its listed price."
                    onClick={() => send("buy", { tile: p.position })}
                    className="!border-0 !px-6 !py-3.5 !text-sm sm:!text-base !min-h-[48px] shadow-2xl"
                  >
                    Acquire {tiles[p.position].name} ·{" "}
                    <span className="font-mono tabular-nums">
                      {cash(tiles[p.position].price)}
                    </span>
                  </Button>
                  {g.settings?.allowAuctions !== false &&
                    g.players.filter(x => !x.out).length > 1 && (
                      <Button
                        variant="secondary"
                        hint="Skip buying and open a live bidding auction."
                        onClick={() => send("start_auction")}
                        className="!border-0 !bg-[#121212]/90 backdrop-blur-md !px-5 !py-3.5 !text-sm !min-h-[48px] shadow-2xl"
                      >
                        <Gavel className="h-4 w-4" strokeWidth={1.75} />
                        Auction
                      </Button>
                    )}
                </>
              )}
              {g.phase === "auction" && g.auction && (
                <div className="flex flex-wrap items-center justify-center gap-2.5 rounded-[8px] bg-[#0d0c0c]/80 backdrop-blur-xl px-4 py-2.5 shadow-2xl">
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#abeb17]">
                    <Gavel className="h-4 w-4" strokeWidth={1.75} />
                    {tiles[g.auction.tileId].name}:{" "}
                    <span className="font-mono tabular-nums">
                      Rs. {g.auction.highestBid}
                    </span>{" "}
                    ({name(g.auction.highestBidderId)})
                  </span>
                  <Button
                    variant="primary"
                    hint="Increase the current auction bid by Rs. 10."
                    disabled={me.out || me.balance < g.auction.highestBid + 10}
                    onClick={() =>
                      send("bid", { amount: g.auction!.highestBid + 10 })
                    }
                    className="!border-0 !px-5 !py-3 !text-sm"
                  >
                    Bid +10
                  </Button>
                  <Button
                    variant="primary"
                    hint="Increase the current auction bid by Rs. 50."
                    disabled={me.out || me.balance < g.auction.highestBid + 50}
                    onClick={() =>
                      send("bid", { amount: g.auction!.highestBid + 50 })
                    }
                    className="!border-0 !px-5 !py-3 !text-sm"
                  >
                    Bid +50
                  </Button>
                  <Button
                    variant="secondary"
                    hint="Withdraw from bidding on this property."
                    disabled={me.out || g.auction.highestBidderId === id}
                    onClick={() => send("pass_bid")}
                    className="!border-0 !bg-[#1A1A1A]/90 !px-5 !py-3 !text-sm"
                  >
                    Pass
                  </Button>
                </div>
              )}
              {my && ["building", "buying"].includes(g.phase) && (
                <Button
                  variant={g.phase === "building" ? "primary" : "secondary"}
                  hint="Finish your turn and pass dice control to the next player."
                  onClick={() => send("end")}
                  className={`!border-0 !px-7 !py-3.5 !text-base !min-h-[48px] shadow-2xl ${
                    g.phase === "building" ? "" : "!bg-[#121212]/90 backdrop-blur-md"
                  }`}
                >
                  End Turn
                </Button>
              )}
            </div>
          )}
        </div>

        {/* Slim Status Bar */}
        <Card className="flex flex-wrap items-center justify-between gap-2 !px-3.5 !py-2.5">
          <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.12em] text-[#8A8A8A]">
            <span>
              Turn{" "}
              <span className="font-mono tabular-nums text-[#F5F5F5]">
                {g.turnNumber}
              </span>
            </span>
            <span>·</span>
            <span className={my ? "text-[#abeb17] font-semibold" : ""}>
              {my ? "Your Turn" : `Awaiting ${p.name}`}
            </span>
            {reply && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => setTradeOpen(true)}
                className="ml-2"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                Incoming Trade Offer
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2">
            {g.advanced && g.players.filter(x => !x.out && x.id !== id).length > 0 && (
              <Button
                variant="secondary"
                size="sm"
                hint="Open the simplified trade negotiator to swap cash & properties."
                disabled={!my || g.phase !== "building"}
                onClick={() => {
                  const firstOther = g.players.find(x => !x.out && x.id !== id);
                  if (firstOther && !tradeTarget) setTradeTarget(firstOther.id);
                  setOfferProps([]);
                  setReqProps([]);
                  setOfferCash("0");
                  setReqCash("0");
                  setTradeOpen(true);
                }}
              >
                <ArrowLeftRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                Trade
              </Button>
            )}
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setInspectorOpen(true)}
            >
              Inspect {t.name}
            </Button>
          </div>
        </Card>

        {error && (
          <div role="alert" className="error">
            {error}
          </div>
        )}

        {g.card && (
          <div
            key={g.turnNumber}
            className={
              "rounded-[8px] border border-[#abeb17]/50 bg-[#121212] p-3.5 " +
              (still ? "" : "deal")
            }
          >
            <div className="text-[10px] uppercase tracking-[0.18em] text-[#abeb17] font-semibold">
              City Dispatch
            </div>
            <div className="font-display text-base font-semibold text-[#F5F5F5] mt-0.5">
              {g.card.title}
            </div>
            <p className="text-xs text-[#8A8A8A] mt-1">{g.card.description}</p>
          </div>
        )}
      </section>

      {/* Right Sidebar: Leave + Players + Bank + Inspector + Ledger */}
      <aside className="space-y-4">
        <Button
          variant="danger"
          size="sm"
          className="w-full"
          onClick={leave}
        >
          <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} />
          Leave Match
        </Button>

        <Card
          title="Principals"
          action={
            <span className="font-mono tabular-nums text-[11px] text-[#8A8A8A]">
              {g.players.length} / {room.settings?.maxPlayers ?? 8}
            </span>
          }
        >
          <div className="divide-y divide-[#1F1F1F]">
            {g.players.map(x => {
              const isOnline = room.players.find(r => r.id === x.id)?.connected;
              const isTurn = x.id === p.id;
              return (
                <div
                  className="flex items-center gap-2.5 py-2.5 first:pt-0 last:pb-0"
                  key={x.id}
                >
                  <div
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[4px] text-xs font-bold text-[#F5F5F5]"
                    style={{ background: x.color }}
                  >
                    {x.name[0].toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 truncate text-xs font-semibold text-[#F5F5F5]">
                      {isTurn && (
                        <span className="h-1.5 w-1.5 rounded-full bg-[#abeb17]" />
                      )}
                      <span className={isTurn ? "text-[#abeb17]" : ""}>
                        {x.name}
                      </span>
                      {x.id === id && (
                        <span className="text-[10px] font-normal text-[#8A8A8A]">
                          (you)
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-[10px] uppercase tracking-[0.1em] text-[#8A8A8A]">
                      {x.id === room.hostId ? "HOST · " : ""}
                      {g.mode === "TEAMS" ? `TEAM ${x.team || "A"} · ` : ""}
                      {x.out ? (
                        <span className="text-[#B3261E]">OUT</span>
                      ) : (
                        <span className="font-mono tabular-nums text-[#abeb17]">
                          {cash(x.balance)}
                        </span>
                      )}
                      {(x.loan || 0) > 0 && (
                        <span className="font-mono tabular-nums text-[#8A8A8A]">
                          {" "}
                          · Debt {cash(x.loan!)}
                        </span>
                      )}
                      {!isOnline && !x.out ? " · OFFLINE" : ""}
                    </div>
                    {(() => {
                      const deeds = g.properties.filter(
                        pr => pr.ownerId === x.id || pr.coOwnerId === x.id
                      );
                      if (!deeds.length) return null;
                      return (
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {deeds.map(pr => (
                            <button
                              key={pr.tileId}
                              type="button"
                              onClick={() => handleSelectTile(pr.tileId)}
                              className={`!m-0 !px-1.5 !py-0.5 !text-[10px] rounded-[4px] border transition-colors ${
                                selected === pr.tileId
                                  ? "!border-[#abeb17] !text-[#abeb17] !bg-[#abeb17]/10"
                                  : "!border-[#1F1F1F] !bg-[#121212] !text-[#8A8A8A] hover:!text-[#F5F5F5]"
                              }`}
                              title={tiles[pr.tileId].name}
                            >
                              {tiles[pr.tileId].name}
                              {pr.mortgaged
                                ? " (M)"
                                : pr.buildingLevel >= 5
                                  ? ` (${pr.buildingLevel - 4}H)`
                                  : pr.buildingLevel > 0
                                    ? ` (${pr.buildingLevel})`
                                    : ""}
                            </button>
                          ))}
                        </div>
                      );
                    })()}
                  </div>
                  {!isOnline && !x.out && room.hostId === id ? (
                    <Button
                      type="button"
                      variant="danger"
                      size="sm"
                      className="!px-2 !py-1 !min-h-0 text-[10px]"
                      onClick={() => send("remove", { target: x.id })}
                    >
                      <UserMinus className="h-3 w-3" strokeWidth={1.75} />
                      Remove
                    </Button>
                  ) : (
                    x.id !== id &&
                    !x.out && (
                      <button
                        className="!m-0 !px-2 !py-1 !text-[10px]"
                        onClick={() =>
                          getSocket().emit("vote_kick", x.id, r => {
                            if (!r.ok) warn(r.error);
                          })
                        }
                      >
                        Vote Kick
                      </button>
                    )
                  )}
                </div>
              );
            })}
          </div>
        </Card>

        {/* Organized 2-Tab Desk: Bank | Ledger */}
        <div className="grid grid-cols-2 gap-1 rounded-[8px] border border-[#1F1F1F] bg-[#0d0c0c] p-1">
          {(
            [
              {
                id: "bank",
                label: (me.loan || 0) > 0 ? `Bank (${me.loanRoundsLeft ?? 2}r)` : "Bank"
              },
              { id: "ledger", label: `Ledger (${g.log.length})` }
            ] as const
          ).map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setDeskTab(tab.id)}
              className={`rounded-[6px] py-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] transition-colors ${
                deskTab === tab.id
                  ? "bg-[#abeb17] text-black"
                  : "text-[#8A8A8A] hover:text-[#F5F5F5]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {deskTab === "bank" && (
        <Card
          title={
            <span className="inline-flex items-center gap-2">
              <Landmark className="h-3.5 w-3.5 text-[#abeb17]" strokeWidth={1.75} />
              UGE Reserve & Credit
            </span>
          }
          action={
            <Badge tone="gold">
              <span className="font-mono tabular-nums">
                Score {me.creditScore || 650}
              </span>
            </Badge>
          }
        >
          <p className="text-[11px] text-[#8A8A8A] mb-2.5">
            Active Loan:{" "}
            <b className="font-mono tabular-nums text-[#abeb17]">
              Rs. {me.loan || 0}
            </b>{" "}
            <span className="text-[#555555]">
              (10% interest{(me.loan || 0) > 0 ? ` · due in ${me.loanRoundsLeft ?? 2} round${(me.loanRoundsLeft ?? 2) === 1 ? "" : "s"}` : ""})
            </span>
            {(me.emergencyLoan || 0) > 0 && (
              <span className="font-mono tabular-nums text-[#B3261E]">
                {" "}
                · Emergency: Rs. {me.emergencyLoan}
              </span>
            )}
          </p>
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Input
                type="number"
                mono
                min={50}
                max={1500}
                step={50}
                value={loanInput}
                onChange={e => setLoanInput(e.target.value)}
                aria-label="Custom loan amount"
                className="flex-1 !py-1.5 !px-2.5 !text-xs"
              />
              <Button
                variant="primary"
                size="sm"
                hint="Borrow the typed amount from UGE Bank (10% interest, due within 2 rounds)."
                disabled={
                  !manage ||
                  g.settings?.allowLoans === false ||
                  !Number.isFinite(Number(loanInput)) ||
                  Number(loanInput) < 50 ||
                  (me.loan || 0) + Number(loanInput) >
                    ((me.creditScore || 650) >= 700 ? 1500 : 1000)
                }
                onClick={() =>
                  send("take_loan", { amount: Math.floor(Number(loanInput)) })
                }
              >
                Borrow
              </Button>
              {(me.loan || 0) > 0 && (
                <Button
                  variant="secondary"
                  size="sm"
                  hint="Repay the typed principal + 10% interest and boost your credit score."
                  disabled={
                    !manage ||
                    !Number.isFinite(Number(loanInput)) ||
                    Number(loanInput) <= 0 ||
                    Number(loanInput) > (me.loan || 0) ||
                    me.balance <
                      Math.floor(Number(loanInput)) +
                        Math.ceil((Math.floor(Number(loanInput)) * 10) / 100)
                  }
                  onClick={() =>
                    send("repay_loan", { amount: Math.floor(Number(loanInput)) })
                  }
                >
                  Repay
                </Button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="secondary"
                size="sm"
                hint="Quick-borrow Rs. 200 (10% interest, 2-round deadline)."
                disabled={
                  !manage ||
                  g.settings?.allowLoans === false ||
                  (me.loan || 0) + 200 >
                    ((me.creditScore || 650) >= 700 ? 1500 : 1000)
                }
                onClick={() => send("take_loan", { amount: 200 })}
              >
                Borrow Rs. 200
              </Button>
              <Button
                variant="secondary"
                size="sm"
                hint="Quick-borrow Rs. 500 (10% interest, 2-round deadline)."
                disabled={
                  !manage ||
                  g.settings?.allowLoans === false ||
                  (me.loan || 0) + 500 >
                    ((me.creditScore || 650) >= 700 ? 1500 : 1000)
                }
                onClick={() => send("take_loan", { amount: 500 })}
              >
                Borrow Rs. 500
              </Button>
              {(me.loan || 0) > 0 && (
                <Button
                  variant="primary"
                  size="sm"
                  className="col-span-2"
                  disabled={
                    !manage ||
                    me.balance <
                      (me.loan || 0) + Math.ceil(((me.loan || 0) * 10) / 100)
                  }
                  onClick={() => send("repay_loan", { amount: me.loan })}
                >
                  Repay Full (Rs. {(me.loan || 0) + Math.ceil(((me.loan || 0) * 10) / 100)})
                </Button>
              )}
              {!(me.emergencyLoan || 0) && me.balance < 300 && (
                <Button
                  variant="danger"
                  size="sm"
                  className="col-span-2"
                  disabled={!manage}
                  onClick={() => send("emergency_loan")}
                >
                  Emergency Loan Rs. 300
                </Button>
              )}
              {(me.emergencyLoan || 0) > 0 && (
                <Button
                  variant="primary"
                  size="sm"
                  className="col-span-2"
                  disabled={!manage || me.balance < 360}
                  onClick={() => send("repay_emergency")}
                >
                  Repay Emergency (Rs. 360)
                </Button>
              )}
            </div>

            <div className="pt-2 border-t border-[#1F1F1F] space-y-2">
              {(() => {
                const myDeposits = (g.deposits || []).filter(
                  d => d.playerId === id
                );
                const totalDep = myDeposits.reduce(
                  (s, d) => s + d.principal,
                  0
                );
                return (
                  <div className="flex items-center justify-between text-[11px] text-[#8A8A8A]">
                    <span>
                      Deposits:{" "}
                      <b className="font-mono tabular-nums text-[#abeb17]">
                        Rs. {totalDep.toLocaleString()}
                      </b>
                    </span>
                    {myDeposits.length > 0 && (
                      <span className="font-mono tabular-nums text-[10px] text-[#8A8A8A]">
                        Next matures T{Math.min(...myDeposits.map(d => d.maturesAtTurn))}
                      </span>
                    )}
                  </div>
                );
              })()}
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  mono
                  min={50}
                  max={me.balance}
                  step={50}
                  value={depositInput}
                  onChange={e => setDepositInput(e.target.value)}
                  aria-label="Custom deposit amount"
                  className="flex-1 !py-1.5 !px-2.5 !text-xs"
                />
                <Button
                  variant="secondary"
                  size="sm"
                  hint="Lock the typed amount for 5 turns and earn +15% return at maturity."
                  disabled={
                    !manage ||
                    !Number.isFinite(Number(depositInput)) ||
                    Number(depositInput) < 50 ||
                    me.balance < Math.floor(Number(depositInput))
                  }
                  onClick={() =>
                    send("open_deposit", {
                      amount: Math.floor(Number(depositInput))
                    })
                  }
                >
                  Deposit (+15%)
                </Button>
              </div>
            </div>
          </div>
          {(g.p2pLoans || [])
            .filter(l => l.borrowerId === id && l.status === "pending")
            .map(l => (
              <div
                key={l.id}
                className="mt-2 p-2 rounded-[6px] border border-[#1F1F1F] bg-[#121212] text-xs flex items-center justify-between gap-2"
              >
                <span>
                  {name(l.lenderId)} offers{" "}
                  <span className="font-mono tabular-nums text-[#abeb17]">
                    Rs. {l.principal}
                  </span>{" "}
                  (repay Rs. {l.repayAmount})
                </span>
                <div className="flex gap-1">
                  <button
                    onClick={() =>
                      send("accept_p2p_loan", { target: l.id })
                    }
                  >
                    Accept
                  </button>
                  <button
                    onClick={() =>
                      send("reject_p2p_loan", { target: l.id })
                    }
                  >
                    Decline
                  </button>
                </div>
              </div>
            ))}
          {(g.p2pLoans || [])
            .filter(l => l.borrowerId === id && l.status === "active")
            .map(l => (
              <div
                key={l.id}
                className="mt-2 p-2 rounded-[6px] border border-[#1F1F1F] bg-[#121212] text-xs flex items-center justify-between gap-2"
              >
                <span>
                  Owe {name(l.lenderId)}{" "}
                  <span className="font-mono tabular-nums text-[#abeb17]">
                    Rs. {l.repayAmount}
                  </span>
                </span>
                <button
                  disabled={!manage || me.balance < l.repayAmount}
                  onClick={() => send("repay_p2p_loan", { target: l.id })}
                >
                  Repay
                </button>
              </div>
            ))}
        </Card>
        )}

        {deskTab === "ledger" && <TransactionLog log={g.log} />}
      </aside>

      {/* District Inspector Glassy Pop-up Modal */}
      {inspectorOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={() => setInspectorOpen(false)}
        >
          <div
            className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-[10px]"
            onClick={e => e.stopPropagation()}
          >
            <Card
              title="District Inspector"
              className="!bg-[#0d0c0c]/75 backdrop-blur-xl !border-white/15 shadow-[0_24px_80px_rgba(0,0,0,0.85)]"
              action={
                <button
                  type="button"
                  onClick={() => setInspectorOpen(false)}
                  aria-label="Close inspector"
                  className="!m-0 !p-1 text-[#8A8A8A] hover:text-[#F5F5F5]"
                >
                  <X className="h-4 w-4" strokeWidth={1.75} />
                </button>
              }
            >
          {(() => {
            const myDeeds = g.properties.filter(
              pr => pr.ownerId === id || pr.coOwnerId === id
            );
            if (!myDeeds.length) return null;
            return (
              <div className="mb-3 pb-2.5 border-b border-[#1F1F1F]">
                <div className="text-[10px] uppercase tracking-[0.14em] text-[#8A8A8A] mb-1.5">
                  Your Properties ({myDeeds.length})
                </div>
                <div className="flex flex-wrap gap-1">
                  {myDeeds.map(pr => (
                    <button
                      key={pr.tileId}
                      type="button"
                      onClick={() => select(pr.tileId)}
                      className={`!m-0 !px-2 !py-1 !text-[11px] rounded-[4px] border transition-colors ${
                        t.id === pr.tileId
                          ? "!border-[#abeb17] !text-[#abeb17] !bg-[#abeb17]/10"
                          : "!border-[#1F1F1F] !bg-[#121212] !text-[#F5F5F5] hover:!border-[#abeb17]"
                      }`}
                    >
                      {tiles[pr.tileId].name}
                    </button>
                  ))}
                </div>
              </div>
            );
          })()}
          <select
            aria-label="Inspect district"
            className="w-full"
            value={t.id}
            onChange={e => select(+e.target.value)}
          >
            {tiles.map(x => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
          <div className="mt-3">
            <PropertyCard
              tile={t}
              prop={a}
              ownerName={name(a?.ownerId || null)}
              ownerColor={g.players.find(pl => pl.id === a?.ownerId)?.color}
            />
          </div>
          {a && a.ownerId === id && (
            <div className="pt-3 grid grid-cols-2 gap-2">
              <Button
                variant="secondary"
                size="sm"
                hint={
                  a.mortgaged
                    ? "Pay 55% of deed price to restore rent collection."
                    : "Mortgage for 50% cash (no rent collected while mortgaged)."
                }
                disabled={!manage}
                onClick={() =>
                  send(a.mortgaged ? "redeem" : "mortgage", { tile: t.id })
                }
              >
                {a.mortgaged
                  ? "Redeem Rs. " + Math.ceil(t.price * 0.55)
                  : "Mortgage Rs. " + t.price / 2}
              </Button>
              {g.advanced && (
                <Button
                  variant="primary"
                  size="sm"
                  hint="Requires full district ownership. 4 houses = 1 hotel; unlimited hotels."
                  disabled={
                    !manage ||
                    me.balance < t.upgradeCost ||
                    g.properties.some(
                      b =>
                        tiles[b.tileId].district === t.district &&
                        (b.ownerId !== id || b.mortgaged)
                    )
                  }
                  onClick={() => send("build", { tile: t.id })}
                >
                  {a.buildingLevel >= 4
                    ? `Add Hotel (${a.buildingLevel - 3})`
                    : `Build House (${a.buildingLevel + 1})`}
                </Button>
              )}
              <Button
                variant="secondary"
                size="sm"
                hint="Protects against forced mortgage & halves repair costs for 8 turns."
                className="col-span-2"
                disabled={!manage || me.balance < 25}
                onClick={() => send("insure_property", { tile: t.id })}
              >
                <ShieldCheck className="h-3.5 w-3.5 text-[#abeb17]" strokeWidth={1.75} />
                {(a.insuredUntilTurn || 0) >= g.turnNumber
                  ? "Property Insured"
                  : "Insure Property · Rs. 25"}
              </Button>
            </div>
          )}

            </Card>
          </div>
        </div>
      )}

      {/* Simplified Glassy Trade Negotiator Pop-up Modal */}
      {(tradeOpen || reply) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={() => setTradeOpen(false)}
        >
          <div
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-[10px]"
            onClick={e => e.stopPropagation()}
          >
            <Card
              title={
                <span className="inline-flex items-center gap-2">
                  <ArrowLeftRight className="h-3.5 w-3.5 text-[#abeb17]" strokeWidth={1.75} />
                  {reply ? "Incoming Trade Offer" : "Negotiate Trade"}
                </span>
              }
              className="!bg-[#0d0c0c]/80 backdrop-blur-xl !border-white/15 shadow-[0_24px_80px_rgba(0,0,0,0.85)]"
              action={
                <button
                  type="button"
                  onClick={() => setTradeOpen(false)}
                  aria-label="Close trade"
                  className="!m-0 !p-1 text-[#8A8A8A] hover:text-[#F5F5F5]"
                >
                  <X className="h-4 w-4" strokeWidth={1.75} />
                </button>
              }
            >
              {reply && trade ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="rounded-[6px] border border-[#1F1F1F] bg-[#121212] p-3 space-y-1.5">
                      <div className="text-[10px] uppercase tracking-[0.12em] text-[#8A8A8A]">
                        {name(trade.fromPlayerId)} Offers
                      </div>
                      <div className="font-mono tabular-nums text-sm font-semibold text-[#abeb17]">
                        Rs. {trade.offeredCash.toLocaleString()}
                      </div>
                      {trade.offeredProperties.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-1">
                          {trade.offeredProperties.map(i => (
                            <Badge key={i} tone="neutral">
                              {tiles[i].name}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="rounded-[6px] border border-[#1F1F1F] bg-[#121212] p-3 space-y-1.5">
                      <div className="text-[10px] uppercase tracking-[0.12em] text-[#8A8A8A]">
                        Requests From You
                      </div>
                      <div className="font-mono tabular-nums text-sm font-semibold text-[#F5F5F5]">
                        Rs. {trade.requestedCash.toLocaleString()}
                      </div>
                      {trade.requestedProperties.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-1">
                          {trade.requestedProperties.map(i => (
                            <Badge key={i} tone="neutral">
                              {tiles[i].name}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      variant="primary"
                      onClick={() => {
                        send("accept");
                        setTradeOpen(false);
                      }}
                    >
                      Accept Trade
                    </Button>
                    <Button
                      variant="danger"
                      onClick={() => {
                        send("reject");
                        setTradeOpen(false);
                      }}
                    >
                      Decline
                    </Button>
                  </div>
                </div>
              ) : (
                (() => {
                  const partners = g.players.filter(q => !q.out && q.id !== id);
                  const partner =
                    partners.find(q => q.id === tradeTarget) || partners[0];
                  if (!partner) {
                    return (
                      <p className="text-xs text-[#8A8A8A]">
                        No other active players available to trade with.
                      </p>
                    );
                  }
                  const myDeeds = g.properties.filter(
                    pr => pr.ownerId === id && !pr.coOwnerId
                  );
                  const theirDeeds = g.properties.filter(
                    pr => pr.ownerId === partner.id && !pr.coOwnerId
                  );
                  const toggleProp = (
                    list: number[],
                    setter: (v: number[]) => void,
                    tileId: number
                  ) => {
                    setter(
                      list.includes(tileId)
                        ? list.filter(x => x !== tileId)
                        : [...list, tileId]
                    );
                  };
                  return (
                    <div className="space-y-4">
                      <div>
                        <label className="mt-0">Trade Partner</label>
                        <select
                          aria-label="Trade partner"
                          className="w-full"
                          value={partner.id}
                          onChange={e => {
                            setTradeTarget(e.target.value);
                            setReqProps([]);
                          }}
                        >
                          {partners.map(q => (
                            <option key={q.id} value={q.id}>
                              {q.name} (Rs. {q.balance.toLocaleString()})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div className="rounded-[6px] border border-[#1F1F1F] bg-[#121212]/80 p-3 space-y-2">
                          <div className="text-[10px] uppercase tracking-[0.14em] text-[#abeb17] font-semibold">
                            You Give
                          </div>
                          <Input
                            type="number"
                            mono
                            min={0}
                            max={me.balance}
                            step={50}
                            value={offerCash}
                            onChange={e => setOfferCash(e.target.value)}
                            placeholder="Cash (Rs.)"
                            className="!py-1.5 !text-xs"
                          />
                          <div className="flex flex-wrap gap-1 max-h-32 overflow-y-auto">
                            {myDeeds.length === 0 ? (
                              <span className="text-[11px] text-[#555555]">
                                No deeds
                              </span>
                            ) : (
                              myDeeds.map(pr => {
                                const on = offerProps.includes(pr.tileId);
                                return (
                                  <button
                                    key={pr.tileId}
                                    type="button"
                                    onClick={() =>
                                      toggleProp(
                                        offerProps,
                                        setOfferProps,
                                        pr.tileId
                                      )
                                    }
                                    className={`!m-0 !px-2 !py-1 !text-[11px] rounded-[4px] border transition-colors ${
                                      on
                                        ? "!bg-[#abeb17] !text-black !border-[#abeb17] font-semibold"
                                        : "!bg-[#0d0c0c] !text-[#8A8A8A] !border-[#2A2A2A]"
                                    }`}
                                  >
                                    {tiles[pr.tileId].name}
                                  </button>
                                );
                              })
                            )}
                          </div>
                        </div>

                        <div className="rounded-[6px] border border-[#1F1F1F] bg-[#121212]/80 p-3 space-y-2">
                          <div className="text-[10px] uppercase tracking-[0.14em] text-[#F5F5F5] font-semibold">
                            You Get
                          </div>
                          <Input
                            type="number"
                            mono
                            min={0}
                            max={partner.balance}
                            step={50}
                            value={reqCash}
                            onChange={e => setReqCash(e.target.value)}
                            placeholder="Cash (Rs.)"
                            className="!py-1.5 !text-xs"
                          />
                          <div className="flex flex-wrap gap-1 max-h-32 overflow-y-auto">
                            {theirDeeds.length === 0 ? (
                              <span className="text-[11px] text-[#555555]">
                                No deeds
                              </span>
                            ) : (
                              theirDeeds.map(pr => {
                                const on = reqProps.includes(pr.tileId);
                                return (
                                  <button
                                    key={pr.tileId}
                                    type="button"
                                    onClick={() =>
                                      toggleProp(
                                        reqProps,
                                        setReqProps,
                                        pr.tileId
                                      )
                                    }
                                    className={`!m-0 !px-2 !py-1 !text-[11px] rounded-[4px] border transition-colors ${
                                      on
                                        ? "!bg-[#abeb17] !text-black !border-[#abeb17] font-semibold"
                                        : "!bg-[#0d0c0c] !text-[#8A8A8A] !border-[#2A2A2A]"
                                    }`}
                                  >
                                    {tiles[pr.tileId].name}
                                  </button>
                                );
                              })
                            )}
                          </div>
                        </div>
                      </div>

                      <Button
                        variant="primary"
                        className="w-full"
                        onClick={() => {
                          send("offer", {
                            target: partner.id,
                            give: Math.max(0, Math.floor(Number(offerCash) || 0)),
                            take: Math.max(0, Math.floor(Number(reqCash) || 0)),
                            send: offerProps,
                            receive: reqProps
                          });
                          setTradeOpen(false);
                        }}
                      >
                        Send Trade Offer
                      </Button>
                    </div>
                  );
                })()
              )}
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
