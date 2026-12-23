import type { DatabaseSync } from "node:sqlite";

// What the cards are worth: Cardmarket's prices, from TCGdex (the card
// catalogue's source, free and without a key). The API keeps them fresh by
// itself, so there's no timer to set up on the server: every night it asks
// again for each card in the collection, then notes what each binder and
// the portfolio are worth that day. A card added since gets its price within minutes. The app
// only ever reads the database.

const API = "https://api.tcgdex.net/v2/en";
const CONCURRENCY = 4;
const CHECK_EVERY_MS = 10 * 60_000;
// The nightly round starts from this hour, after the backup.
const NIGHT_HOUR = 4;
// This many cards failing means TCGdex is down: the next check goes on.
const MAX_FAILURES = 10;

// Per card, in euros. The "-holo" ones are Cardmarket's for the reverse
// holo; a card that only comes as a holo has its price in the plain ones.
type Cardmarket = Partial<
  Record<"avg30" | "trend" | "avg" | "avg30-holo" | "trend-holo" | "avg-holo", number | null>
>;
type Due = { id: number; tcgdex_id: string };

const localDay = () => new Date().toLocaleDateString("sv-SE");

// The first that's a price, in cents: a card nobody bought has 0 or null.
const cents = (...prices: (number | null | undefined)[]) => {
  const price = prices.find((candidate) => candidate && Math.round(candidate * 100) > 0);
  return price ? Math.round(price * 100) : null;
};

// Null when TCGdex has no price (or no such card); throws when it can't say.
async function fetchPrice(tcgdexId: string): Promise<Cardmarket | null> {
  const response = await fetch(`${API}/cards/${encodeURIComponent(tcgdexId)}`, {
    signal: AbortSignal.timeout(15_000),
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const card = (await response.json()) as { pricing?: { cardmarket?: Cardmarket | null } };
  return card.pricing?.cardmarket ?? null;
}

// Fetches the prices that are due: the collection's cards never asked for,
// and at night (or with `all`) the ones not asked for today.
export async function pullPrices(db: DatabaseSync, { all = false } = {}) {
  const today = localDay();
  const isNight = all || new Date().getHours() >= NIGHT_HOUR;
  const due = db
    .prepare(
      `select distinct cc.id, cc.tcgdex_id
       from cards c
       join catalog_cards cc on cc.id = c.catalog_card_id
       left join card_prices cp on cp.catalog_card_id = cc.id
       where c.gone_on is null
         and (cp.catalog_card_id is null or ? or (? and cp.checked_on <> ?))`,
    )
    .all(all ? 1 : 0, isNight ? 1 : 0, today) as Due[];

  // A price TCGdex no longer has stays as it was, with the day it's from.
  const save = db.prepare(
    `insert into card_prices (catalog_card_id, price, reverse_price, priced_on, checked_on)
     values (?, ?, ?, ?, ?)
     on conflict (catalog_card_id) do update set
       price = coalesce(excluded.price, price),
       reverse_price = coalesce(excluded.reverse_price, reverse_price),
       priced_on = coalesce(excluded.priced_on, priced_on),
       checked_on = excluded.checked_on`,
  );
  let next = 0;
  let failures = 0;
  let lastError = "";
  await Promise.all(
    Array.from({ length: Math.min(CONCURRENCY, due.length) }, async () => {
      while (next < due.length && failures < MAX_FAILURES) {
        const card = due[next++];
        try {
          const market = await fetchPrice(card.tcgdex_id);
          const price = cents(market?.avg30, market?.trend, market?.avg);
          const reverse = cents(market?.["avg30-holo"], market?.["trend-holo"], market?.["avg-holo"]);
          save.run(card.id, price, reverse, price || reverse ? today : null, today);
        } catch (error) {
          failures++;
          lastError = `${card.tcgdex_id}: ${(error as Error).message}`;
        }
      }
    }),
  );
  if (failures >= MAX_FAILURES) throw new Error(`TCGdex isn't answering (${lastError})`);
  if (due.length) {
    console.log(`prices: ${due.length - failures} cards` + (failures ? `, ${failures} failed (${lastError})` : ""));
  }

  // Once a day, after the night's prices.
  if (isNight) {
    db.prepare(
      `insert or ignore into binder_daily_values (binder_id, day, value)
       select id, ?, value from binder_overview where valued_count > 0`,
    ).run(today);
    db.prepare(
      `insert or ignore into portfolio_daily_values (day, value)
       select ?, sum(value) from owned_cards where in_portfolio = 1 having count(value) > 0`,
    ).run(today);
  }
}

export function keepPricesFresh(db: DatabaseSync) {
  let running = false;
  const check = async () => {
    if (running) return;
    running = true;
    try {
      await pullPrices(db);
    } catch (error) {
      console.error(`prices: ${(error as Error).message}`);
    } finally {
      running = false;
    }
  };
  void check();
  setInterval(() => void check(), CHECK_EVERY_MS);
}
