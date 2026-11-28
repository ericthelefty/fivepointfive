import { describe, expect, it } from "vitest";
import { turnsUntil, type TurnOrder } from "./turns.ts";

const order = (turn: string): TurnOrder => ({
  encounterId: "e", campaignId: "c", title: "Fight", round: 2, turn,
  entries: ["a", "b", "me", "d"].map((uid) => ({ uid, name: uid, kind: uid === "me" ? "pc" : "monster" })),
});

describe("turns until a character's turn", () => {
  it("counts forward and wraps round to the next round", () => {
    expect(turnsUntil(order("me"), "me")).toBe(0);
    expect(turnsUntil(order("b"), "me")).toBe(1);
    expect(turnsUntil(order("a"), "me")).toBe(2);
    expect(turnsUntil(order("d"), "me")).toBe(3);
    expect(turnsUntil(order("a"), "nobody")).toBeUndefined();
  });
});
