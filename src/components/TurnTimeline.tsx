/**
 * The initiative order across the top of a character's sheet while their campaign's GM runs a fight they're in: everyone
 * in the fight from left to right in turn order, whose turn it is, and how hurt each enemy looks.
 * When this character is up next, an alert pops up on the sheet.
 */
import { useEffect, useRef, useState } from "react";
import { CharToken } from "./CharToken.tsx";
import { healthClass } from "../lib/encounter.ts";
import { Tip, TipsOn } from "../lib/tip.tsx";
import { turnsUntil, useTurnOrders, type TurnOrder } from "../lib/turns.ts";

const initials = (n: string) => n.replace(/\s+\d+$/, "").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

/**
 * `characterIds`: the characters this person plays (a sheet passes its own; the map passes all of theirs; the GM none).
 * `encounterId`: only that encounter's order (the map); otherwise every running fight one of the characters is in.
 */
export function TurnTimeline({ campaignId, characterIds, encounterId }: { campaignId: string | null; characterIds: string[]; encounterId?: string }) {
  const all = useTurnOrders(campaignId);
  const orders = encounterId ? all.filter((o) => o.encounterId === encounterId)
    : all.filter((o) => o.entries.some((x) => x.kind === "pc" && x.ref && characterIds.includes(x.ref)));
  if (!orders.length) return null;
  return <TipsOn.Provider value={true}>{orders.map((o) => <Timeline key={o.encounterId} o={o} characterIds={characterIds} />)}</TipsOn.Provider>;
}

function Timeline({ o, characterIds }: { o: TurnOrder; characterIds: string[] }) {
  // this person's character in the fight (none for the GM: then there's no alert)
  const me = o.entries.find((x) => x.kind === "pc" && x.ref && characterIds.includes(x.ref));
  const n = me ? turnsUntil(o, me.uid) : undefined;
  // as this character becomes next up (not when the sheet first opens): an alert on the sheet
  const prev = useRef<number | undefined | null>(null);
  const [alert, setAlert] = useState(false);
  useEffect(() => {
    if (prev.current !== null && prev.current !== n && n === 1) {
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
  // fade an edge when there are more combatants off that side (so a phone shows the bar keeps going)
  const [more, setMore] = useState({ left: false, right: false });
  useEffect(() => {
    const el = row.current;
    if (!el) return;
    const check = () => {
      const left = el.scrollLeft > 2, right = el.scrollLeft + el.clientWidth < el.scrollWidth - 2;
      setMore((m) => (m.left === left && m.right === right ? m : { left, right }));
    };
    check();
    el.addEventListener("scroll", check, { passive: true });
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => { el.removeEventListener("scroll", check); ro.disconnect(); };
  }, [o.entries.length]);
  return (
    <>
    {alert && (
      <div className="turnalert" role="alert">
        <span className="ta-icon" aria-hidden="true">⚔</span>
        <div><b>You’re up next!</b><div className="ta-sub">{o.title || "Combat"} · Round {o.round}. Get your move ready.</div></div>
        <button className="ta-x" aria-label="Dismiss" onClick={() => setAlert(false)}>✕</button>
      </div>
    )}
    <div className={`turnline ${n === 0 ? "mine" : n === 1 ? "next" : ""}`} role="region" aria-label={`Initiative order, round ${o.round}${n === 0 ? ": your turn" : n === 1 ? ": you’re up next" : ""}`}>
      <ol className={`tl-row ${more.left ? "more-l" : ""} ${more.right ? "more-r" : ""}`} ref={row}>
        {o.entries.map((x) => {
          const now = x.uid === o.turn, mine = x.uid === me?.uid;
          return (
            <li key={x.uid} className={`tl-item ${now ? "tl-now" : ""} ${mine ? "tl-me" : ""} tl-${x.kind} ${healthClass(x.health)}`} aria-current={now ? "true" : undefined}>
              {/* hover (or tap) an enemy: how hurt it looks */}
              <Tip className="tl-hover" tip={x.health ? <span className={`tl-look ${healthClass(x.health)}`}>{x.health}</span> : undefined}>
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
