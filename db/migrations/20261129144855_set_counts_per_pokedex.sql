-- The sets count the Pokémon you need per Pokédex: a child's Kanto & Johto
-- and the master binder beside it each see their own, as on the Pokédex
-- page and Which pack?.
--
-- binder_pokedex says which Pokédex a binder is part of, here only, for the
-- app (usePokedexes) and the counts: binders sharing a pokedex_name are one;
-- each type or class binder is one; the other region binders (the setup's
-- and those added after) are the main one.
create view binder_pokedex as
select
  id as binder_id,
  cast(
    case
      when pokedex_name is not null then 'name:' || pokedex_name
      when pokemon_type is not null or pokemon_class is not null then 'binder:' || id
      else 'main'
    end as text
  ) as pokedex_key
from binders
where kind = 'pokedex';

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
  ) as pokemon_count
from binders b
left join binder_pokedex bk on bk.binder_id = b.id;

-- Every Pokédex binder's pockets, each with the card filling it (none: an
-- empty pocket), and the Pokédex the binder is part of. set_overview reads
-- the same columns as before.
drop view pokedex_pockets;

create view pokedex_pockets as
select
  bp.binder_id,
  bp.pokemon_id,
  b.finished_on,
  bk.pokedex_key,
  c.id as card_id,
  c.kept_outside
from binder_pokemon bp
join binders b on b.id = bp.binder_id
join binder_pokedex bk on bk.binder_id = bp.binder_id
left join cards c on c.binder_id = bp.binder_id and c.pokemon_id = bp.pokemon_id;

-- Per set and Pokédex being collected: its Pokémon in the set, and the ones
-- with an empty pocket there, each Pokémon once (set_overview's counts, one
-- Pokédex at a time). A set with none of a Pokédex's Pokémon has no row.
create view set_pokedex_counts as
select
  cc.card_set_id,
  pp.pokedex_key,
  cast(count(distinct cp.pokemon_id) as integer) as pokemon_count,
  cast(count(distinct case when pp.card_id is null then cp.pokemon_id end) as integer)
    as missing_count
from catalog_cards cc
join catalog_card_pokemon cp on cp.catalog_card_id = cc.id
join pokedex_pockets pp on pp.pokemon_id = cp.pokemon_id and pp.finished_on is null
group by cc.card_set_id, pp.pokedex_key;
