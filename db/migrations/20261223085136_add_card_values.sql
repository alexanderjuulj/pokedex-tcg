-- What the cards are worth: Cardmarket's 30-day average, copied from TCGdex
-- every night by the API (server/prices.ts). A guide, not a valuation: the
-- prices don't know a card's condition or language.

-- One row per catalogue card in the collection. All amounts here are euro
-- cents, whatever currency the Spending page is in: that's what Cardmarket
-- sells in. A price is null when Cardmarket has none.
create table card_prices (
  catalog_card_id integer primary key references catalog_cards (id) on delete cascade,
  price           integer check (price > 0),
  reverse_price   integer check (reverse_price > 0),
  -- The day the prices are from, and the day they were last asked for.
  priced_on       text check (priced_on glob '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  checked_on      text not null check (checked_on glob '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]')
);

-- What a card is worth when the market price is wrong or missing.
alter table cards add column own_value integer check (own_value >= 0);

-- A binder's value, once a day after the prices came in.
create table binder_daily_values (
  binder_id integer not null references binders (id) on delete cascade,
  day       text not null check (day glob '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  value     integer not null,
  primary key (binder_id, day)
);

create view binder_value_history as
select binder_id, day, value from binder_daily_values;

-- What each card in the collection or gone is worth: what you said, or the
-- market price of its version. A graded card has none of its own: its grade
-- decides, and the prices are for ungraded ones.
create view card_values as
select
  m.id,
  m.binder_id,
  m.market_value,
  cast(coalesce(m.own_value, m.market_value) as integer) as value
from (
  select
    c.id,
    c.binder_id,
    c.own_value,
    cast(
      case
        when c.grading_company is not null then null
        when c.finish = 'reverse_holo' then cp.reverse_price
        else cp.price
      end as integer
    ) as market_value
  from cards c
  left join card_prices cp on cp.catalog_card_id = c.catalog_card_id
) m;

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
  c.own_value,
  v.market_value,
  v.value,
  cp.priced_on,
  c.created_at,
  c.updated_at
from cards c
join pokemon p on p.id = c.pokemon_id
left join catalog_cards cc on cc.id = c.catalog_card_id
left join card_sets s on s.id = cc.card_set_id
left join purchase_items pi on pi.id = c.purchase_item_id
left join origins o on o.id = c.origin_id
left join binders b on b.id = c.binder_id
join card_values v on v.id = c.id
left join card_prices cp on cp.catalog_card_id = c.catalog_card_id;

create view owned_cards as
select * from card_details where gone_on is null;

create view gone_cards as
select * from card_details where gone_on is not null;

-- A binder's value counts every card that's its own, a Pokédex pocket's card
-- kept outside in a top loader too: held_count of them, valued_count with a
-- value.
drop view binder_overview;

create view binder_overview as
select
  b.id,
  b.name,
  b.kind,
  b.pockets_per_page,
  b.page_count,
  b.first_pokemon_id,
  b.last_pokemon_id,
  b.pokemon_type,
  b.pokemon_class,
  b.pokedex_name,
  bk.pokedex_key,
  b.region_pages,
  b.finished_on,
  b.created_at,
  b.updated_at,
  cast(
    case b.kind
      when 'pokedex' then (select count(*) from cards c where c.binder_id = b.id and c.kept_outside = 0)
      else (select count(*) from cards c where c.binder_id = b.id)
    end as integer
  ) as card_count,
  cast(
    case b.kind
      when 'pokedex' then (select count(*) from cards c where c.binder_id = b.id)
    end as integer
  ) as caught_count,
  cast(
    case b.kind
      when 'pokedex' then (select count(*) from binder_pokemon bp where bp.binder_id = b.id)
    end as integer
  ) as pokemon_count,
  cast((select coalesce(sum(v.value), 0) from card_values v where v.binder_id = b.id) as integer) as value,
  cast((select count(v.value) from card_values v where v.binder_id = b.id) as integer) as valued_count,
  cast((select count(*) from card_values v where v.binder_id = b.id) as integer) as held_count
from binders b
left join binder_pokedex bk on bk.binder_id = b.id;
