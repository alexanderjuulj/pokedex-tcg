-- Spending counts the Pokémon you need per Pokédex: the cards a purchase
-- line gave that went into a child's Kanto & Johto, apart from the ones that
-- went into the master binder beside it. purchase_item_overview's
-- goal_count, one Pokédex (binder_pokedex) at a time; a finished binder's
-- cards still count, as they do there. A line with no card in a Pokédex has
-- no row.
create view purchase_item_pokedex_counts as
select
  c.purchase_item_id,
  i.purchase_id,
  bk.pokedex_key,
  cast(count(*) as integer) as goal_count
from cards c
join purchase_items i on i.id = c.purchase_item_id
join binder_pokedex bk on bk.binder_id = c.binder_id
group by c.purchase_item_id, i.purchase_id, bk.pokedex_key;
