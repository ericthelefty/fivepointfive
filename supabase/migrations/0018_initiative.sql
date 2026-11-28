-- Initiative order on the players' sheets.
--
-- While an encounter is running (round 1 or later), its GM's tracker keeps a small copy of the turn order here: who is
-- in the fight, in initiative order, and whose turn it is. Players read it for their campaign, so each sheet can show
-- the order and how far away its turn is; they never read the encounter itself (its monsters' stat blocks, HP, notes
-- or loot). Monsters the GM has hidden, or that are under the fog of a map shown to the players, are left out.
-- Safe to run more than once.

create table if not exists fivepointfive.encounter_turns (
  encounter_id text primary key references fivepointfive.encounters (id) on delete cascade,
  campaign_id uuid not null references fivepointfive.campaigns (id) on delete cascade,
  title text not null default '',
  round int not null default 0,
  turn text,
  -- [{ uid, name, kind: "pc" | "monster" | "other", ref?: character id, token?: stored token picture }], in turn order
  entries jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);
create index if not exists encounter_turns_campaign on fivepointfive.encounter_turns (campaign_id);

alter table fivepointfive.encounter_turns enable row level security;
grant select, insert, update, delete on fivepointfive.encounter_turns to authenticated, service_role;

drop policy if exists "members see their campaign's turn order" on fivepointfive.encounter_turns;
create policy "members see their campaign's turn order" on fivepointfive.encounter_turns for select to authenticated
  using (fivepointfive.in_campaign(campaign_id));
drop policy if exists "the GM keeps the turn order" on fivepointfive.encounter_turns;
create policy "the GM keeps the turn order" on fivepointfive.encounter_turns for all to authenticated
  using (fivepointfive.gm_of(campaign_id)) with check (fivepointfive.gm_of(campaign_id));
