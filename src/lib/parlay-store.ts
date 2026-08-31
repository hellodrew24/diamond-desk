import { create } from "zustand";
import { persist } from "zustand/middleware";

export type ParlayLeg = {
  id: string;
  gamePk: number;
  title: string;
  detail: string;
  probability: number;
  fairOdds: number;
  marketOdds: number;
};

type ParlayState = {
  legs: ParlayLeg[];
  add: (leg: ParlayLeg) => void;
  remove: (id: string) => void;
  clear: () => void;
  has: (id: string) => boolean;
};

export const useParlay = create<ParlayState>()(
  persist(
    (set, get) => ({
      legs: [],
      add: (leg) =>
        set((s) =>
          s.legs.some((l) => l.id === leg.id) ? s : { legs: [...s.legs, leg] },
        ),
      remove: (id) => set((s) => ({ legs: s.legs.filter((l) => l.id !== id) })),
      clear: () => set({ legs: [] }),
      has: (id) => get().legs.some((l) => l.id === id),
    }),
    { name: "diamond-desk-parlay-f5-v5" },
  ),
);

export function combineParlay(legs: ParlayLeg[]) {
  if (!legs.length) {
    return { probability: 0, fairOdds: 0, marketOdds: 0 };
  }
  const probability = legs.reduce((p, l) => p * l.probability, 1);
  const fairOdds = legs.reduce((p, l) => p * l.fairOdds, 1);
  const marketOdds = legs.reduce((p, l) => p * l.marketOdds, 1);
  return { probability, fairOdds, marketOdds };
}

export function parlaySentence(legs: ParlayLeg[]) {
  if (!legs.length) return "Select first-five legs from the slate to build a parlay.";
  const names = legs.map((l) => l.title);
  if (names.length === 1) return `Bet on ${names[0]}.`;
  if (names.length === 2) return `Bet on ${names[0]} and ${names[1]}.`;
  const head = names.slice(0, -1).join(", ");
  return `Bet on ${head}, and ${names[names.length - 1]}.`;
}
