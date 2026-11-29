-- Admins can edit (and give away, or move into a campaign) any character, as the policy's name always said.
-- The rule only let a character's owner, or the GM of the campaign it's in, change it: a character in no campaign
-- owned by someone else (a player's character not yet in a campaign) couldn't be changed by an admin at all.
-- What a change may lead to is unchanged: a campaign the editor can see, and an owner who is a member.
-- Safe to run more than once.

drop policy if exists "owner or admin edits characters" on fivepointfive.characters;
create policy "owner or admin edits characters" on fivepointfive.characters for update to authenticated
  using ((owner = (select auth.uid())) or (select fivepointfive.is_admin()) or fivepointfive.gm_of(campaign_id))
  with check (
    ((campaign_id is null) or fivepointfive.in_campaign(campaign_id))
    and (
      (owner = (select auth.uid()))
      or ((select fivepointfive.is_admin()) and exists (select 1 from fivepointfive.members m where m.user_id = characters.owner))
      or (fivepointfive.gm_of(campaign_id) and exists (select 1 from fivepointfive.campaign_members cm where cm.campaign_id = characters.campaign_id and cm.user_id = characters.owner))
    )
  );
