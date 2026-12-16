"use client";
import { useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  Building,
  Landmark,
  CircleDollarSign,
  Dices,
  ArrowRight,
  ScrollText
} from "lucide-react";
import { Card } from "./ui";

type Category = "all" | "cash" | "deals" | "moves";

interface ParsedEntry {
  turn: string;
  body: string;
  kind: "warn" | "trade" | "build" | "mortgage" | "cash" | "roll" | "move";
  accent: string;
  category: Exclude<Category, "all">;
  delta?: { text: string; positive: boolean };
}

function parseLogEntry(raw: string): ParsedEntry {
  const sep = raw.indexOf(" · ");
  const turn = sep >= 0 ? raw.slice(0, sep) : "1";
  const body = sep >= 0 ? raw.slice(sep + 3) : raw;
  const lower = body.toLowerCase();

  const amountMatch = body.match(/([+−-])(\d+)/);
  const delta = amountMatch
    ? {
        text: `${amountMatch[1]}Rs. ${amountMatch[2]}`,
        positive: amountMatch[1] === "+"
      }
    : undefined;

  if (lower.includes("bankrupt") || lower.includes("removed") || lower.includes("timed out")) {
    return { turn, body, kind: "warn", accent: "#B3261E", category: "cash", delta };
  }
  if (lower.includes("trade") || lower.includes("accepted") || lower.includes("rejected") || lower.includes("sent ")) {
    return { turn, body, kind: "trade", accent: "#C9A24B", category: "deals", delta };
  }
  if (lower.includes("bought") || lower.includes("build") || lower.includes("sold a level")) {
    return { turn, body, kind: "build", accent: "#2E7D4F", category: "deals", delta };
  }
  if (lower.includes("mortgage") || lower.includes("redeem") || lower.includes("loan")) {
    return { turn, body, kind: "mortgage", accent: "#C9A24B", category: "cash", delta };
  }
  if (lower.includes("→") || lower.includes("+") || lower.includes("−")) {
    return {
      turn,
      body,
      kind: "cash",
      accent: delta?.positive ? "#2E7D4F" : "#C9A24B",
      category: "cash",
      delta
    };
  }
  if (lower.includes("rolled")) {
    return { turn, body, kind: "roll", accent: "#8A8A8A", category: "moves" };
  }
  return { turn, body, kind: "move", accent: "#8A8A8A", category: "moves", delta };
}

function EntryIcon({ kind, color }: { kind: ParsedEntry["kind"]; color: string }) {
  const props = { className: "h-3.5 w-3.5", strokeWidth: 1.75, style: { color } };
  switch (kind) {
    case "warn":
      return <AlertTriangle {...props} />;
    case "trade":
      return <ArrowLeftRight {...props} />;
    case "build":
      return <Building {...props} />;
    case "mortgage":
      return <Landmark {...props} />;
    case "cash":
      return <CircleDollarSign {...props} />;
    case "roll":
      return <Dices {...props} />;
    default:
      return <ArrowRight {...props} />;
  }
}

const FILTERS: Array<{ id: Category; label: string }> = [
  { id: "all", label: "All" },
  { id: "cash", label: "Cash" },
  { id: "deals", label: "Deals" },
  { id: "moves", label: "Moves" }
];

export default function TransactionLog({ log }: { log: string[] }) {
  const [filter, setFilter] = useState<Category>("all");

  const entries = log
    .slice()
    .reverse()
    .map((raw, idx) => ({ key: log.length - idx, ...parseLogEntry(raw) }))
    .filter(e => filter === "all" || e.category === filter);

  return (
    <Card
      title={
        <span className="inline-flex items-center gap-2">
          <ScrollText className="h-3.5 w-3.5 text-[#C9A24B]" strokeWidth={1.75} />
          Ledger
        </span>
      }
      action={
        <span className="font-mono tabular-nums text-[11px] text-[#8A8A8A]">
          {log.length}
        </span>
      }
    >
      <div className="flex gap-1.5 mb-3">
        {FILTERS.map(f => {
          const active = filter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`!m-0 !px-2.5 !py-1 !text-[11px] !rounded-[6px] border transition-colors duration-150 ${
                active
                  ? "!bg-[#C9A24B] !border-[#C9A24B] !text-black font-semibold"
                  : "!bg-[#121212] !border-[#1F1F1F] !text-[#8A8A8A] hover:!text-[#F5F5F5]"
              }`}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      <div className="max-h-56 overflow-y-auto divide-y divide-[#1F1F1F] pr-1">
        {entries.length === 0 ? (
          <div className="rounded-[6px] border border-dashed border-[#1F1F1F] py-6 text-center text-[11px] uppercase tracking-[0.14em] text-[#555555]">
            {log.length === 0 ? "Awaiting first transaction" : "No entries in filter"}
          </div>
        ) : (
          entries.map(item => (
            <div
              key={item.key}
              className="flex items-start gap-2.5 py-2 text-xs"
            >
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] border border-[#1F1F1F] bg-[#121212]">
                <EntryIcon kind={item.kind} color={item.accent} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#555555]">
                    T{item.turn}
                  </span>
                  {item.delta && (
                    <span
                      className="font-mono tabular-nums text-[11px] font-semibold"
                      style={{
                        color: item.delta.positive ? "#2E7D4F" : "#C9A24B"
                      }}
                    >
                      {item.delta.text}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-[12px] leading-snug text-[#F5F5F5] break-words">
                  {item.body}
                </p>
              </div>
            </div>
          ))
        )}
      </div>
    </Card>
  );
}
