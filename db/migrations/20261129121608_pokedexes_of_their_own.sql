-- A Pokédex of its own: a master binder of every Pokémon, collected beside
-- Kanto & Johto, keeps its own count on the Pokédex page instead of joining
-- the main one, and may share every region with it. Binders with the same
-- pokedex_name are one Pokédex (a master binder split over several); null is
-- the main one, the setup's regions and those added after. A type or class
-- binder is a Pokédex of its own either way.
alter table binders add column pokedex_name text
  check (pokedex_name is null or kind = 'pokedex');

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
from binders b;
