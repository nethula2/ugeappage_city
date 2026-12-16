"use client";
import { create } from "zustand";
import type { Room } from "../shared/types";

interface LobbyState {
  room: Room | null;
  playerId: string;
  online: boolean;
  busy: boolean;
  error: string;
  set: (data: Partial<Omit<LobbyState, "set">>) => void;
}

export const useLobby = create<LobbyState>(set => ({
  room: null,
  playerId: "",
  online: false,
  busy: false,
  error: "",
  set: data => set(data)
}));


