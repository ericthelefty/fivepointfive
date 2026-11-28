/**
 * The initiative order across the top of a character's sheet while their campaign's GM runs a fight they're in: everyone
 * in the fight from left to right in turn order, whose turn it is, and how many turns until this character's.
 * When this character is up next, an alert pops up on the sheet with a soft chime (the chime can be muted).
 */
import { useEffect, useRef, useState } from "react";
import { CharToken } from "./CharToken.tsx";
import { chime, turnsUntil, useTurnOrders, type TurnOrder } from "../lib/turns.ts";

const MUTE_KEY = "fivepointfive:turn-chime-off";
const initials = (n: string) => n.replace(/\s+\d+$/, "").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

export function TurnTimeline({ campaignId, characterId }: { campaignId: string | null; characterId?: string }) {
  const orders = useTurnOrders(campaignId).filter((o) => o.entries.some((x) => x.kind === "pc" && x.ref === characterId));
  const [muted, setMuted] = useState(() => { try { return localStorage.getItem(MUTE_KEY) === "1"; } catch { return false; } });
  if (!characterId || !orders.length) return null;
  const toggle = () => setMuted((m) => { try { localStorage.setItem(MUTE_KEY, m ? "0" : "1"); } catch { /* not saved */ } return !m; });
  return <>{orders.map((o) => <Timeline key={o.encounterId} o={o} characterId={characterId} muted={muted} onMute={toggle} />)}</>;
}

function Timeline({ o, characterId, muted, onMute }: { o: TurnOrder; characterId: string; muted: boolean; onMute: () => void }) {
  const me = o.entries.find((x) => x.kind === "pc" && x.ref === characterId)!;
  const n = turnsUntil(o, me.uid);
  // as this character becomes next up (not when the sheet first opens): a chime and an alert on the sheet
  const prev = useRef<number | undefined | null>(null);
  const [alert, setAlert] = useState(false);
  useEffect(() => {
    if (prev.current !== null && prev.current !== n && n === 1) {
      if (!muted) chime();
      setAlert(true);
    }
    if (n !== 1) setAlert(false);
    prev.current = n;
  }, [n, o.round]); // eslint-disable-line react-hooks/exhaustive-deps
  // the alert goes after a while; a sheet in a background tab (the player is on the map) says it in the tab's title
  useEffect(() => {
    if (!alert) return;
    const t = setTimeout(() => setAlert(false), 10000);
    const title = document.title;
    const flag = () => { document.title = document.visibilityState === "hidden" ? "⚔ You’re up next!" : title; };
    flag();
    document.addEventListener("visibilitychange", flag);
    return () => { clearTimeout(t); document.removeEventListener("visibilitychange", flag); document.title = title; };
  }, [alert]);
  // keep whoever's turn it is in view
  const row = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const el = row.current?.querySelector<HTMLElement>(".tl-now");
    if (el && row.current) row.current.scrollTo({ left: el.offsetLeft - row.current.clientWidth / 2 + el.clientWidth / 2, behavior: "smooth" });
  }, [o.turn]);
  const status = n === 0 ? "It’s your turn!" : n === 1 ? "You’re up next" : n !== undefined ? `Your turn in ${n} turns` : "";
  return (
    <>
    {alert && (
      <div className="turnalert" role="alert">
        <span className="ta-icon" aria-hidden="true">⚔</span>
        <div><b>You’re up next!</b><div className="ta-sub">{o.title || "Combat"} · Round {o.round}. Get your move ready.</div></div>
        <button className="ta-x" aria-label="Dismiss" onClick={() => setAlert(false)}>✕</button>
      </div>
    )}
    <div className={`turnline ${n === 0 ? "mine" : n === 1 ? "next" : ""}`} role="status" aria-live="polite">
      <div className="tl-head">
        <span className="livedot" aria-hidden="true" />
        <b>{o.title || "Combat"}</b>
        <span className="mut">Round {o.round}</span>
        <span className="tl-status">{status}</span>
        <button className="tl-mute" onClick={onMute} aria-pressed={!muted} title={muted ? "Turn the chime on (plays with the alert when you’re up next)" : "Mute the chime (the alert still shows)"}>{muted ? "🔕" : "🔔"}</button>
      </div>
      <ol className="tl-row" ref={row}>
        {o.entries.map((x) => {
          const now = x.uid === o.turn, mine = x.uid === me.uid;
          return (
            <li key={x.uid} className={`tl-item ${now ? "tl-now" : ""} ${mine ? "tl-me" : ""} tl-${x.kind}`} aria-current={now ? "true" : undefined} title={x.name}>
              {x.kind === "pc" ? <CharToken name={x.name} stored={x.token} className="xs" /> : <span className="ctoken xs tl-foe" aria-hidden="true">{initials(x.name)}</span>}
              <span className="tl-name">{mine ? "You" : x.name}</span>
            </li>
          );
        })}
      </ol>
    </div>
    </>
  );
}
