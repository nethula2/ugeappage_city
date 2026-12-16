import { randomInt } from "node:crypto";
import { z } from "zod";

export const COLORS = [
  "#A63A3A",
  "#4A6B8A",
  "#5A7247",
  "#B5893A",
  "#7A4E7A",
  "#3F7A74",
  "#A86544",
  "#7C7A6E"
];

const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function makeCode() {
  return Array.from(
    { length: 6 },
    () => alphabet[randomInt(alphabet.length)]
  ).join("");
}

export const nameSchema = z
  .string()
  .trim()
  .min(2)
  .max(20)
  .regex(/^[\p{L}\p{M}\p{N} ._-]+$/u);

export const codeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-HJ-NP-Z2-9]{6}$/);

export function availableColor(
  players: Array<{ color: string }>
) {
  const color = COLORS.find(
    candidate => !players.some(p => p.color === candidate)
  );
  if (!color) throw new Error("This room is full.");
  return color;
}

export const DEFAULT_SETTINGS = {
  startingBalance: 20000,
  maxPlayers: 8,
  turnDurationSec: 60,
  taxMultiplier: 1,
  allowLoans: true,
  allowTrading: true,
  maxBuildingLevel: 5,
  startingProperties: 0,
  allowAuctions: true,
  gracefulBankruptcy: false
};

export const settingsSchema = z.object({
  startingBalance: z.number().int().min(1000).max(100000).optional(),
  maxPlayers: z.number().int().min(2).max(8).optional(),
  turnDurationSec: z.number().int().min(15).max(180).optional(),
  taxMultiplier: z.number().min(0).max(3).optional(),
  allowLoans: z.boolean().optional(),
  allowTrading: z.boolean().optional(),
  maxBuildingLevel: z.number().int().min(1).max(5).optional(),
  startingProperties: z.number().int().min(0).max(3).optional(),
  allowAuctions: z.boolean().optional(),
  gracefulBankruptcy: z.boolean().optional()
});

export function validateJoin(
  names: string[],
  name: string,
  maxPlayers = 8
) {
  if (names.length >= maxPlayers) {
    throw new Error("This room is full.");
  }
  if (
    names.some(
      n => n.toLowerCase() === name.toLowerCase()
    )
  ) {
    throw new Error("That display name is already taken.");
  }
}

export function canStart(
  players: Array<{ ready: boolean; connected: boolean; team?: "A" | "B" }>,
  mode: "FFA" | "TEAMS" = "FFA"
) {
  if (
    players.length < 1 ||
    players.length > 8 ||
    !players.every(p => p.ready && p.connected)
  ) {
    return false;
  }
  if (mode === "TEAMS") {
    return (
      players.length >= 2 &&
      players.some(p => p.team === "A") &&
      players.some(p => p.team === "B")
    );
  }
  return true;
}


