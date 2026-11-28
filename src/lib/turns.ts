/**
 * The turn order on players' sheets. While an encounter runs, its GM's tracker keeps a small copy of it in
 * `encounter_turns` (migration 0018): who's in the fight, in order, and whose turn it is. Sheets read it for their
 * campaign and read it again when the GM announces a change.
 */
import { useEffect, useState } from "react";
import { supabase } from "./backend.ts";
import { announceMap, onMapChange } from "./maps.ts";

export interface TurnEntry {
  uid: string;
  name: string;
  kind: "pc" | "monster" | "other";
  /** A character's id. */
  ref?: string;
  /** A character's token picture ("storage:…"). */
  token?: string;
  /** How hurt an enemy looks ("Bloodied"); never its Hit Points. */
  health?: string;
}

export interface TurnOrder {
  encounterId: string;
  campaignId: string;
  title: string;
  round: number;
  turn: string | null;
  entries: TurnEntry[];
}

type Row = Record<string, unknown>;
const toOrder = (r: Row): TurnOrder => ({
  encounterId: r.encounter_id as string, campaignId: r.campaign_id as string, title: (r.title as string) || "",
  round: (r.round as number) || 0, turn: (r.turn as string) || null, entries: (r.entries as TurnEntry[]) || [],
});

/** The GM: save an encounter's turn order (or clear it once the fight is over) and tell the campaign's sheets. */
export async function publishTurns(o: TurnOrder | { encounterId: string; campaignId: string | null; clear: true }): Promise<void> {
  if (!supabase) return;
  if ("clear" in o) {
    const { error } = await supabase.from("encounter_turns").delete().eq("encounter_id", o.encounterId);
    if (error) throw new Error(error.message);
  } else {
    const { error } = await supabase.from("encounter_turns").upsert({
      encounter_id: o.encounterId, campaign_id: o.campaignId, title: o.title, round: o.round, turn: o.turn, entries: o.entries, updated_at: new Date().toISOString(),
    });
    if (error) throw new Error(error.message);
  }
  announceMap(o.campaignId, { encounterId: o.encounterId, turn: true });
}

/** The running encounters' turn orders in a campaign, kept up to date. */
export function useTurnOrders(campaignId: string | null | undefined): TurnOrder[] {
  const [list, setList] = useState<TurnOrder[]>([]);
  useEffect(() => {
    if (!supabase || !campaignId) { setList([]); return; }
    let alive = true;
    const load = () => supabase!.from("encounter_turns").select("*").eq("campaign_id", campaignId).gt("round", 0)
      .then(({ data }) => { if (alive) setList((data || []).map(toOrder)); });
    load();
    // the GM announces each change; a slow poll catches anything missed (a dropped connection, a moved encounter)
    const stop = onMapChange(campaignId, (p) => { if (p.turn) load(); });
    const timer = setInterval(load, 30000);
    const wake = () => { if (document.visibilityState === "visible") load(); };
    document.addEventListener("visibilitychange", wake);
    return () => { alive = false; stop(); clearInterval(timer); document.removeEventListener("visibilitychange", wake); };
  }, [campaignId]);
  return list;
}

/** How many turns until `uid`'s: 0 while it's theirs, 1 when they're next. Undefined if they aren't in the order. */
export function turnsUntil(o: TurnOrder, uid: string): number | undefined {
  const mine = o.entries.findIndex((x) => x.uid === uid);
  if (mine < 0) return undefined;
  const cur = Math.max(0, o.entries.findIndex((x) => x.uid === o.turn));
  return (mine - cur + o.entries.length) % o.entries.length;
}

// ------------------------------------------------------------------ the chime
let audio: AudioContext | undefined;
/** A soft two-note chime (made here, no sound file). Browsers only play it after the page has been clicked once. */
export function chime(): void {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    audio ||= new Ctx();
    if (audio.state === "suspended") audio.resume().catch(() => {});
    const t0 = audio.currentTime + 0.02;
    [[880, 0], [1318.5, 0.16]].forEach(([f, dt]) => {
      const o = audio!.createOscillator(), g = audio!.createGain();
      o.type = "sine";
      o.frequency.value = f;
      g.gain.setValueAtTime(0, t0 + dt);
      g.gain.linearRampToValueAtTime(0.18, t0 + dt + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dt + 0.9);
      o.connect(g).connect(audio!.destination);
      o.start(t0 + dt);
      o.stop(t0 + dt + 0.95);
    });
  } catch { /* no sound: the timeline still says it */ }
}
