-- The portfolio: cards worth something that don't belong in a binder (a
-- Pikachu ex in a top loader), picked by hand. A card is in it or in a
-- binder, never both: put in a binder, it leaves the portfolio, and the
-- triggers that fill an empty pocket by themselves pass it over.
alter table cards add column in_portfolio boolean not null default 0 check (in_portfolio in (0, 1));

-- What the portfolio is worth, noted once a day like the binders.
create table portfolio_daily_values (
  day   text primary key check (day glob '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  value integer not null
);

create view portfolio_value_history as
select day, value from portfolio_daily_values;

create trigger cards_check_portfolio
before update of in_portfolio on cards
for each row
when new.in_portfolio = 1 and new.binder_id is not null
begin
  select raise(abort, 'A card in a binder can''t be in the portfolio too');
end;

create trigger cards_leave_portfolio_for_binder
after update of binder_id on cards
for each row
when new.binder_id is not null and new.in_portfolio = 1
begin
  update cards set in_portfolio = 0 where id = new.id;
end;

-- The triggers that find a pocket its card, as they were but for the
-- portfolio's cards.
drop trigger cards_refill_pocket_after_delete;

create trigger cards_refill_pocket_after_delete
after delete on cards
for each row
when old.binder_id is not null
  and exists (select 1 from binders b where b.id = old.binder_id and b.kind = 'pokedex')
begin
  update cards set binder_id = old.binder_id, binder_pocket = null
  where id = (
    select c.id from cards c
    where c.pokemon_id = old.pokemon_id
      and c.gone_on is null
      and c.in_portfolio = 0
      and (c.binder_id is null or exists (select 1 from binders f where f.id = c.binder_id and f.kind = 'free'))
    order by c.created_at, c.id
    limit 1
  );
end;

drop trigger cards_refill_pocket_after_going;

create trigger cards_refill_pocket_after_going
after update of gone_on on cards
for each row
when old.gone_on is null
  and new.gone_on is not null
  and old.binder_id is not null
  and exists (select 1 from binders b where b.id = old.binder_id and b.kind = 'pokedex')
begin
  update cards set binder_id = old.binder_id, binder_pocket = null
  where id = (
    select c.id from cards c
    where c.pokemon_id = old.pokemon_id
      and c.gone_on is null
      and c.in_portfolio = 0
      and (c.binder_id is null or exists (select 1 from binders f where f.id = c.binder_id and f.kind = 'free'))
    order by c.created_at, c.id
    limit 1
  );
end;

drop trigger cards_refill_pocket_after_move;

create trigger cards_refill_pocket_after_move
after update of pokemon_id on cards
for each row
when old.pokemon_id <> new.pokemon_id
  and old.binder_id is not null
  and exists (select 1 from binders b where b.id = old.binder_id and b.kind = 'pokedex')
begin
  update cards set binder_id = old.binder_id, binder_pocket = null
  where id = (
    select c.id from cards c
    where c.pokemon_id = old.pokemon_id
      and c.gone_on is null
      and c.in_portfolio = 0
      and (c.binder_id is null or exists (select 1 from binders f where f.id = c.binder_id and f.kind = 'free'))
    order by c.created_at, c.id
    limit 1
  )
    and not exists (select 1 from cards c where c.binder_id = old.binder_id and c.pokemon_id = old.pokemon_id);
end;

drop trigger binders_take_their_cards_in;

create trigger binders_take_their_cards_in
after insert on binders
for each row
when new.kind = 'pokedex'
begin
  update cards
  set binder_id = new.id, binder_pocket = null, kept_outside = (grading_company is not null)
  where id in (
    select (
      select c.id from cards c
      where c.pokemon_id = bp.pokemon_id
        and c.gone_on is null
        and c.in_portfolio = 0
        and (c.binder_id is null or exists (select 1 from binders f where f.id = c.binder_id and f.kind = 'free'))
      order by c.created_at, c.id
      limit 1
    )
    from binder_pokemon bp
    where bp.binder_id = new.id
  );
end;

drop trigger cards_fill_pocket_after_move;

create trigger cards_fill_pocket_after_move
after update of pokemon_id on cards
for each row
when old.pokemon_id <> new.pokemon_id and new.binder_id is null and new.in_portfolio = 0 and new.gone_on is null
begin
  update cards
  set binder_id = (
    select bp.binder_id from binder_pokemon bp join binders b on b.id = bp.binder_id
    where bp.pokemon_id = new.pokemon_id
      and not exists (select 1 from cards c where c.binder_id = bp.binder_id and c.pokemon_id = new.pokemon_id)
    order by b.finished_on is not null, b.id
    limit 1
  )
  where id = new.id
    and exists (
      select 1 from binder_pokemon bp
      where bp.pokemon_id = new.pokemon_id
        and not exists (select 1 from cards c where c.binder_id = bp.binder_id and c.pokemon_id = new.pokemon_id)
    );
end;

drop trigger cards_fill_pocket_after_return;

create trigger cards_fill_pocket_after_return
after update of gone_on on cards
for each row
when old.gone_on is not null and new.gone_on is null and new.binder_id is null and new.in_portfolio = 0
begin
  update cards
  set binder_id = (
        select bp.binder_id from binder_pokemon bp join binders b on b.id = bp.binder_id
        where bp.pokemon_id = new.pokemon_id
          and not exists (select 1 from cards c where c.binder_id = bp.binder_id and c.pokemon_id = new.pokemon_id)
        order by b.finished_on is not null, b.id
        limit 1
      ),
      kept_outside = (grading_company is not null)
  where id = new.id
    and exists (
      select 1 from binder_pokemon bp
      where bp.pokemon_id = new.pokemon_id
        and not exists (select 1 from cards c where c.binder_id = bp.binder_id and c.pokemon_id = new.pokemon_id)
    );
end;

drop view owned_cards;
drop view gone_cards;
drop view card_details;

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
  c.in_portfolio,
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
