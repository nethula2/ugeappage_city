"use client";
import { useEffect, useRef, useState } from "react";
import { Send, Lock } from "lucide-react";
import { getSocket } from "../lib/socket";
import { Card, Input, Button, Badge } from "./ui";
import type { ChatMessage, Player } from "../shared/types";

export default function RoomChat({
  players = [],
  myId = ""
}: {
  players?: Player[];
  myId?: string;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [toPlayerId, setToPlayerId] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const s = getSocket();
    function onChat(msg: ChatMessage) {
      setMessages(prev => [...prev.slice(-49), msg]);
    }
    s.on("chat", onChat);
    return () => {
      s.off("chat", onChat);
    };
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  function send(e: React.FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setDraft("");
    getSocket().emit("chat", toPlayerId ? { text, toPlayerId } : text, () => {});
  }

  const others = players.filter(p => p.id !== myId);

  return (
    <Card
      title="Private Wire"
      action={
        <span className="font-mono tabular-nums text-[11px] text-[#555555]">
          {messages.length}
        </span>
      }
      className="flex flex-col h-72 lg:h-[340px]"
    >
      <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 text-xs">
        {messages.length === 0 ? (
          <p className="text-[#555555] text-center mt-12 text-[11px] uppercase tracking-[0.14em]">
            No dispatches yet
          </p>
        ) : (
          messages.map(m => (
            <div key={m.id} className="leading-relaxed break-words border-b border-[#141414] pb-1.5 last:border-b-0">
              {m.toPlayerId && (
                <Badge tone="gold" className="mr-1.5">
                  <Lock className="h-2.5 w-2.5" strokeWidth={1.75} />
                  DM{m.toPlayerName ? ` → ${m.toPlayerName}` : ""}
                </Badge>
              )}
              <span className="font-semibold mr-1.5" style={{ color: m.color }}>
                {m.senderName}:
              </span>
              <span className="text-[#F5F5F5]">{m.text}</span>
            </div>
          ))
        )}
        <div ref={endRef} />
      </div>
      <form onSubmit={send} className="mt-2.5 space-y-2 border-t border-[#1F1F1F] pt-2.5 !p-0 !bg-transparent !border-x-0 !border-b-0">
        {others.length > 0 && (
          <select
            aria-label="Chat recipient"
            value={toPlayerId}
            onChange={e => setToPlayerId(e.target.value)}
            className="w-full rounded-[6px] bg-[#121212] border border-[#1F1F1F] px-2.5 py-1.5 text-[11px] text-[#8A8A8A] focus:border-[#abeb17]"
          >
            <option value="">To: Everyone (Public)</option>
            {others.map(p => (
              <option key={p.id} value={p.id}>
                Secret DM → {p.name}
              </option>
            ))}
          </select>
        )}
        <div className="flex gap-2">
          <Input
            value={draft}
            onChange={e => setDraft(e.target.value)}
            maxLength={240}
            placeholder={toPlayerId ? "Encrypted message…" : "Transmit message…"}
            className="flex-1 !py-1.5 !text-xs"
          />
          <Button
            type="submit"
            variant="primary"
            size="sm"
            aria-label="Send message"
            className="px-3 shrink-0"
          >
            <Send className="h-3.5 w-3.5" strokeWidth={1.75} />
          </Button>
        </div>
      </form>
    </Card>
  );
}
