/**
 * The initiative order across the top of a character's sheet while their campaign's GM runs a fight they're in: everyone
 * in the fight from left to right in turn order, whose turn it is, and how many turns until this character's.
 * When this character is up next, an alert pops up on the sheet with a soft chime (the chime can be muted).
 */
import { useEffect, useRef, useState } from "react";
import { CharToken } from "./CharToken.tsx";
import { HEALTH_LOOK, healthClass, type Health } from "../lib/encounter.ts";
import { Tip, TipsOn } from "../lib/tip.tsx";
import { chime, turnsUntil, useTurnOrders, type TurnOrder } from "../lib/turns.ts";

const MUTE_KEY = "fivepointfive:turn-chime-off";
const initials = (n: string) => n.replace(/\s+\d+$/, "").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

/**
 * `characterIds`: the characters this person plays (a sheet passes its own; the map passes all of theirs; the GM none).
 * `encounterId`: only that encounter's order (the map); otherwise every running fight one of the characters is in.
 */
export function TurnTimeline({ campaignId, characterIds, encounterId }: { campaignId: string | null; characterIds: string[]; encounterId?: string }) {
  const all = useTurnOrders(campaignId);
  const orders = encounterId ? all.filter((o) => o.encounterId === encounterId)
    : all.filter((o) => o.entries.some((x) => x.kind === "pc" && x.ref && characterIds.includes(x.ref)));
  const [muted, setMuted] = useState(() => { try { return localStorage.getItem(MUTE_KEY) === "1"; } catch { return false; } });
  if (!orders.length) return null;
  const toggle = () => setMuted((m) => { try { localStorage.setItem(MUTE_KEY, m ? "0" : "1"); } catch { /* not saved */ } return !m; });
  return <TipsOn.Provider value={true}>{orders.map((o) => <Timeline key={o.encounterId} o={o} characterIds={characterIds} muted={muted} onMute={toggle} />)}</TipsOn.Provider>;
}

/** Play the chime once per turn, however many of this person's tabs (sheet, map) notice it. */
function chimeOnce(key: string) {
  try {
    const k = `fivepointfive:chimed:${key}`;
    const at = Number(localStorage.getItem(k) || 0);
    if (Date.now() - at < 15000) return;
    localStorage.setItem(k, String(Date.now()));
  } catch { /* no storage: just play it */ }
  chime();
}

function Timeline({ o, characterIds, muted, onMute }: { o: TurnOrder; characterIds: string[]; muted: boolean; onMute: () => void }) {
  // this person's character in the fight (none for the GM: then there's no countdown, alert or chime)
  const me = o.entries.find((x) => x.kind === "pc" && x.ref && characterIds.includes(x.ref));
  const n = me ? turnsUntil(o, me.uid) : undefined;
  // as this character becomes next up (not when the sheet first opens): a chime and an alert on the sheet
  const prev = useRef<number | undefined | null>(null);
  const [alert, setAlert] = useState(false);
  useEffect(() => {
    if (prev.current !== null && prev.current !== n && n === 1) {
      if (!muted) chimeOnce(`${o.encounterId}:${o.round}:${o.turn}`);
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
  const status = n === 0 ? "It’s your turn!" : n === 1 ? "You’re up next" : n !== undefined ? `You’re up in ${n} turns` : "";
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
        <span className="tl-status">{status || (o.entries.find((x) => x.uid === o.turn)?.name ? `${o.entries.find((x) => x.uid === o.turn)!.name}’s turn` : "")}</span>
        {me && <button className="tl-mute" onClick={onMute} aria-pressed={!muted} title={muted ? "Turn the chime on (plays with the alert when you’re up next)" : "Mute the chime (the alert still shows)"}>{muted ? "🔕" : "🔔"}</button>}
      </div>
      <ol className="tl-row" ref={row}>
        {o.entries.map((x) => {
          const now = x.uid === o.turn, mine = x.uid === me?.uid;
          return (
            <li key={x.uid} className={`tl-item ${now ? "tl-now" : ""} ${mine ? "tl-me" : ""} tl-${x.kind} ${healthClass(x.health)}`} aria-current={now ? "true" : undefined}>
              {/* hover (or tap): who it is and, for an enemy, how hurt it looks */}
              <Tip className="tl-hover" tip={
                <span className="tl-card">
                  <b>{x.name}</b>
                  {x.health
                    ? <><span className={`tl-look ${healthClass(x.health)}`}>{x.health}</span><span>{HEALTH_LOOK[x.health as Health]}</span></>
                    : <span>{mine ? "You" : x.kind === "pc" ? "Character" : "In the fight"}{now ? " · their turn now" : ""}</span>}
                </span>
              }>
                <span className="tl-tok">{x.kind === "pc" ? <CharToken name={x.name} stored={x.token} className="xs" /> : <span className="ctoken xs tl-foe" aria-hidden="true">{initials(x.name)}</span>}</span>
                <span className="tl-name">{mine ? "You" : x.name}</span>
              </Tip>
            </li>
          );
        })}
      </ol>
    </div>
    </>
  );
}
