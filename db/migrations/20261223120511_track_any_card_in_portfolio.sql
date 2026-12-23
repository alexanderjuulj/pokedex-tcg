-- The portfolio tracks any card you pick, in a binder or not: being in one no
-- longer keeps a card out of it, or takes it out. The triggers that fill an
-- empty pocket still pass its cards over, so a tracked card in a top loader
-- never moves by itself.
drop trigger cards_check_portfolio;
drop trigger cards_leave_portfolio_for_binder;

-- But a tracked card brought back fills its Pokémon's empty pocket like any
-- other: it may well have been in it.
drop trigger cards_fill_pocket_after_return;

create trigger cards_fill_pocket_after_return
after update of gone_on on cards
for each row
when old.gone_on is not null and new.gone_on is null and new.binder_id is null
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
