export type RoomStatus = "LOBBY" | "STARTED" | "FINISHED";
export type GameMode = "FFA" | "TEAMS";
export type TeamId = "A" | "B";

export interface RoomSettings {
  startingBalance: number;
  maxPlayers: number;
  turnDurationSec: number;
  taxMultiplier: number;
  allowLoans: boolean;
  allowTrading: boolean;
  maxBuildingLevel: number;
  startingProperties: number;
  allowAuctions: boolean;
  gracefulBankruptcy: boolean;
}

export interface PlayerStats {
  rentEarned: number;
  rentPaid: number;
  taxPaid: number;
  tradesDone: number;
  buildsDone: number;
  propertiesBought: number;
  diceRolls: number;
}

export interface Player {
  id: string;
  name: string;
  color: string;
  ready: boolean;
  connected: boolean;
  team?: TeamId;
}

export interface Room {
  id: string;
  code: string;
  hostId: string;
  status: RoomStatus;
  mode?: GameMode;
  settings?: RoomSettings;
  createdAt: string;
  expiresAt: string;
  players: Player[];
}

export type Reply =
  | { ok: true; playerId: string; code: string; data?: unknown }
  | { ok: false; error: string };

export type Callback = (reply: Reply) => void;

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  color: string;
  text: string;
  toPlayerId?: string;
  toPlayerName?: string;
  at: string;
}

export interface ServerEvents {
  game: (state: GameState, now: number) => void;
  room: (room: Room) => void;
  removed: (reason: string) => void;
  chat: (message: ChatMessage) => void;
}

export interface ClientEvents {
  sync: (callback: Callback) => void;
  play: (command: Command, callback: Callback) => void;
  create: (name: string, callback: Callback) => void;
  join: (
    data: { name: string; code: string },
    callback: Callback
  ) => void;
  resume: (code: string, callback: Callback) => void;
  ready: (value: boolean, callback: Callback) => void;
  start: (callback: Callback) => void;
  leave: (callback: Callback) => void;
  kick: (id: string, callback: Callback) => void;
  vote_kick: (id: string, callback: Callback) => void;
  mode: (mode: GameMode, callback: Callback) => void;
  team: (team: TeamId, callback: Callback) => void;
  settings: (settings: Partial<RoomSettings>, callback: Callback) => void;
  export_save: (callback: Callback) => void;
  import_save: (stateJson: string, callback: Callback) => void;
  chat: (
    payload: string | { text: string; toPlayerId?: string },
    callback: Callback
  ) => void;
}

export type Phase =
  | "lobby"
  | "waiting"
  | "rolling"
  | "moving"
  | "resolving-tile"
  | "buying"
  | "building"
  | "trading"
  | "auction"
  | "ended";

export interface CityPlayer extends Player {
  balance: number;
  position: number;
  properties: number[];
  out: boolean;
  loan?: number;
  loanRoundsLeft?: number;
  emergencyLoan?: number;
  creditScore?: number;
  afkStrikes?: number;
  team?: TeamId;
  stats?: PlayerStats;
}

export interface Tile {
  id: number;
  name: string;
  type: string;
  district: string;
  price: number;
  rentLevels: number[];
  upgradeCost: number;
  position: number[];
  modelKey: string;
}

export interface PropertyState {
  tileId: number;
  ownerId: string | null;
  coOwnerId?: string | null;
  buildingLevel: number;
  mortgaged: boolean;
  insuredUntilTurn?: number;
  leasedToId?: string | null;
  leaseUntilTurn?: number;
  leaseFee?: number;
}

export interface TradeOffer {
  id: string;
  fromPlayerId: string;
  toPlayerId: string;
  offeredCash: number;
  requestedCash: number;
  offeredProperties: number[];
  requestedProperties: number[];
  expiresAtTurn?: number;
  status: string;
}

export interface FixedDeposit {
  id: string;
  playerId: string;
  principal: number;
  maturesAtTurn: number;
  payout: number;
}

export interface P2PLoan {
  id: string;
  lenderId: string;
  borrowerId: string;
  principal: number;
  repayAmount: number;
  status: "pending" | "active" | "repaid" | "rejected";
}

export interface BondInvestment {
  playerId: string;
  district: string;
  amount: number;
}

export interface ImmunityAgreement {
  aId: string;
  bId: string;
  untilTurn: number;
}

export interface AuctionState {
  tileId: number;
  highestBid: number;
  highestBidderId: string | null;
  passedIds: string[];
  endsAt: number;
}

export interface EventCard {
  id: number;
  title: string;
  description: string;
  effect: string;
}

export interface GameState {
  boardSize?: number;
  roomId: string;
  players: CityPlayer[];
  phase: Phase;
  properties: PropertyState[];
  turnNumber: number;
  currentPlayerId: string;
  revision: number;
  deadline: number;
  at?: number;
  origin: number;
  rollId?: number;
  diceResult: number[] | null;
  advanced: boolean;
  mode?: GameMode;
  winningTeam?: TeamId | null;
  settings?: RoomSettings;
  paused?: boolean;
  pauseVotes?: string[];
  deposits?: FixedDeposit[];
  p2pLoans?: P2PLoan[];
  investments?: BondInvestment[];
  immunities?: ImmunityAgreement[];
  auction?: AuctionState | null;
  fairness?: {
    commitHash: string;
    lastReveal?: { seed: string; hash: string; roll: number[] };
  };
  auditHash?: string;
  log: string[];
  card: EventCard | null;
  trade: TradeOffer | null;
  winners: string[];
}

export type Command = {
  kind: string;
  revision: number;
  target?: string;
  tile?: number;
  amount?: number;
  turns?: number;
  interest?: number;
  district?: string;
  partnerId?: string;
  [key: string]: unknown;
};
