/** A condition's tag in the encounter runner: hover (or tap) the name for the SRD's rules for it, ✕ to remove it. */
import type { ReactNode } from "react";
import type { Entry } from "../lib/parse.ts";
import { Tip } from "../lib/tip.tsx";

const plain = (md: string) => md.replace(/\*\*?|_|`/g, "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/\s+/g, " ").trim();

/** The SRD glossary's text for a condition, as short paragraphs ("Inert. You have the Incapacitated…"). */
export function conditionRules(content: { byType: (type: string) => Entry[] }): (name: string) => ReactNode {
  return (name: string) => {
    const e = content.byType("Rule").find((x) => x.name.replace(/\s*\[[^\]]*\]\s*$/, "").toLowerCase() === name.toLowerCase());
    if (!e) return undefined;
    const paras = e.body.split(/\n\s*\n/).map((x) => x.trim())
      .filter((x) => x && !/^(#|\*\*\w[^*]*:\*\*|```|\|)/.test(x) && !/^While you have the .* condition/i.test(x));
    if (!paras.length) return undefined;
    return (
      <span className="condrules">
        <b className="condname">{name}</b>
        {paras.slice(0, 8).map((p, i) => {
          const m = p.match(/^\*\*\*(.+?)\*\*\*\s*(.*)$/s);
          return <span key={i} className="condpara">{m ? <><b>{plain(m[1])}</b> {plain(m[2])}</> : plain(p)}</span>;
        })}
      </span>
    );
  };
}

export function CondTag({ name, rules, onRemove }: { name: string; rules: (name: string) => ReactNode; onRemove?: () => void }) {
  return (
    <span className="tag warn condtag">
      <Tip tip={rules(name)}>{name}</Tip>
      {onRemove && <button className="condx" aria-label={`Remove ${name}`} title="Remove" onClick={onRemove}>✕</button>}
    </span>
  );
}
