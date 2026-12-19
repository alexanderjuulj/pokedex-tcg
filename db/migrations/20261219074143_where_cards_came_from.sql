-- Where a card came from, when it wasn't pulled from a pack you logged: an
-- old collection come back ("My childhood cards"), a gift, a trade. Each has
-- a name and a story of its own, and the cards point at it, so renaming one
-- renames it on every card.
create table origins (
  id         integer primary key,
  -- One of each, whatever the case: "my childhood cards" is the same one.
  name       text not null collate nocase unique check (trim(name) <> ''),
  -- Its story: whose cards they were, where they've been.
  notes      text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

create trigger origins_set_updated_at
after update on origins
for each row
begin
  update origins
  set updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  where id = new.id;
end;

-- Deleting an origin leaves its cards saying nothing about where they came
-- from, as a deleted purchase line does.
alter table cards add column origin_id integer references origins (id) on delete set null;

create index cards_origin_id on cards (origin_id);

drop view owned_cards;
drop view gone_cards;
drop view card_details;

-- Every card, here or gone. binder_kind 'pokedex': it fills its Pokémon's
-- pocket in a Pokédex binder (from outside, when kept_outside), what
-- is_featured said.
create view card_details as
select
  c.id,
  c.pokemon_id,
  p.name as pokemon_name,
  p.primary_type as pokemon_type,
  c.catalog_card_id,
  cast(coalesce(cc.name, c.name) as text) as name,
  cast(coalesce(s.name, c.set_name) as text) as set_name,
  cast(coalesce(cc.local_id, c.number) as text) as number,
  s.card_count as set_card_count,
  s.series,
  s.released_on,
  cc.rarity,
  cc.illustrator,
  cc.has_normal,
  cc.has_holo,
  cc.has_reverse,
  cc.has_first_edition,
  cc.has_image,
  cast((select count(*) from catalog_card_pokemon x where x.catalog_card_id = c.catalog_card_id) as integer)
    as pokemon_count,
  c.finish,
  c.first_edition,
  c.language,
  c.condition,
  c.grading_company,
  c.grade,
  c.acquired_on,
  c.location,
  c.notes,
  b.kind as binder_kind,
  c.binder_id,
  c.binder_pocket,
  c.kept_outside,
  c.purchase_item_id,
  pi.purchase_id,
  c.origin_id,
  o.name as origin_name,
  c.gone_on,
  c.gone_how,
  c.gone_to,
  c.sold_for,
  c.created_at,
  c.updated_at
from cards c
join pokemon p on p.id = c.pokemon_id
left join catalog_cards cc on cc.id = c.catalog_card_id
left join card_sets s on s.id = cc.card_set_id
left join purchase_items pi on pi.id = c.purchase_item_id
left join origins o on o.id = c.origin_id
left join binders b on b.id = c.binder_id;

create view owned_cards as
select * from card_details where gone_on is null;

create view gone_cards as
select * from card_details where gone_on is not null;
