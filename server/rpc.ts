import { Hono, type Context } from "hono";
import { transaction } from "./db";
import { ApiError } from "./errors";
import { db } from "./routes";

// Dedicated endpoints for writes the generic CRUD routes can't express
// (several rows in one transaction), in the spirit of Supabase RPCs:
// POST /api/rpc/<name> with a JSON body.

export const rpc = new Hono();

async function body(c: Context): Promise<Record<string, unknown>> {
  const value = await c.req.json().catch(() => null);
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new ApiError(400, "Expected a JSON object");
  }
  return value as Record<string, unknown>;
}

function integer(value: unknown, name: string): number {
  if (!Number.isInteger(value)) throw new ApiError(400, `${name}: expected an integer`);
  return value as number;
}

// A card sold, given away or traded is out of the collection.
const GONE = "This card is gone: bring it back first";

// Puts a card in its Pokémon's pocket in a Pokédex binder. The card there
// now goes outside the binders first (the pocket holds one), to be moved from
// its own page. Into the pocket, even from outside the binders; a graded card
// holds it from outside, as a slab doesn't fit.
rpc.post("/put_in_pocket", async (c) => {
  const values = await body(c);
  const cardId = integer(values.card_id, "card_id");
  const binderId = integer(values.binder_id, "binder_id");
  const card = db
    .prepare("select pokemon_id, gone_on, grading_company from cards where id = ?")
    .get(cardId) as
    | { pokemon_id: number; gone_on: string | null; grading_company: string | null }
    | undefined;
  if (!card) throw new ApiError(404, `cards/${cardId} not found`);
  if (card.gone_on) throw new ApiError(409, GONE);
  const pocket = db
    .prepare("select 1 from binder_pokemon where binder_id = ? and pokemon_id = ?")
    .get(binderId, card.pokemon_id);
  if (!pocket) throw new ApiError(409, "That binder keeps no pocket for this card's Pokémon");

  transaction(db, () => {
    db.prepare(
      `update cards set binder_id = null, binder_pocket = null, kept_outside = 1
       where binder_id = ? and pokemon_id = ? and id <> ?`,
    ).run(binderId, card.pokemon_id, cardId);
    db.prepare("update cards set binder_id = ?, binder_pocket = null, kept_outside = ? where id = ?").run(
      binderId,
      card.grading_company ? 1 : 0,
      cardId,
    );
  });
  return c.json({ card_id: cardId, binder_id: binderId });
});

// Makes the Pokédex binders the setup planned (one or several, from the
// regions picked), or one for a type or a class, all or none. The table's
// checks guard the type and class.
rpc.post("/add_pokedex_binders", async (c) => {
  const binders = (await body(c)).binders;
  if (!Array.isArray(binders) || !binders.length) {
    throw new ApiError(400, "binders: expected a non-empty array");
  }
  const rows = binders.map((value: Record<string, unknown>, index) => {
    const name = typeof value?.name === "string" ? value.name.trim() : "";
    if (!name) throw new ApiError(400, `binders[${index}].name: expected a name`);
    return {
      name,
      first: integer(value.first_pokemon_id, `binders[${index}].first_pokemon_id`),
      last: integer(value.last_pokemon_id, `binders[${index}].last_pokemon_id`),
      pockets: integer(value.pockets_per_page, `binders[${index}].pockets_per_page`),
      pages: value.page_count == null ? null : integer(value.page_count, `binders[${index}].page_count`),
      type: optionalText(value.pokemon_type, `binders[${index}].pokemon_type`),
      pokemonClass: optionalText(value.pokemon_class, `binders[${index}].pokemon_class`),
      // A Pokédex of its own (a master binder), apart from the main one.
      pokedexName: optionalText(value.pokedex_name, `binders[${index}].pokedex_name`),
      // Each region on a fresh page, unless said otherwise.
      regionPages: value.region_pages === false ? 0 : 1,
    };
  });

  const ids: number[] = [];
  transaction(db, () => {
    const insert = db.prepare(
      `insert into binders (name, kind, first_pokemon_id, last_pokemon_id, pockets_per_page, page_count,
         pokemon_type, pokemon_class, pokedex_name, region_pages)
       values (?, 'pokedex', ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const row of rows) {
      const { name, first, last, pockets, pages, type, pokemonClass, pokedexName, regionPages } = row;
      ids.push(
        Number(
          insert.run(name, first, last, pockets, pages, type, pokemonClass, pokedexName, regionPages)
            .lastInsertRowid,
        ),
      );
    }
  });
  return c.json({ ids });
});

// Puts a card in a free binder's first empty pocket. A card filling its
// Pokémon's pocket in a Pokédex binder can't go: it lives there.
rpc.post("/put_in_binder", async (c) => {
  const values = await body(c);
  const cardId = integer(values.card_id, "card_id");
  const binderId = integer(values.binder_id, "binder_id");
  const binder = db.prepare("select name, kind from binders where id = ?").get(binderId) as
    | { name: string; kind: string }
    | undefined;
  if (!binder) throw new ApiError(404, `binders/${binderId} not found`);
  if (binder.kind !== "free") throw new ApiError(400, `${binder.name} keeps its own order`);
  const card = db
    .prepare(
      `select c.grading_company, c.gone_on, b.name as pokedex_binder
       from cards c left join binders b on b.id = c.binder_id and b.kind = 'pokedex'
       where c.id = ?`,
    )
    .get(cardId) as
    | { grading_company: string | null; gone_on: string | null; pokedex_binder: string | null }
    | undefined;
  if (!card) throw new ApiError(404, `cards/${cardId} not found`);
  if (card.gone_on) throw new ApiError(409, GONE);
  if (card.grading_company) throw new ApiError(409, "A graded card's slab doesn't fit in a pocket");
  if (card.pokedex_binder) {
    throw new ApiError(409, `This card fills its Pokémon's pocket in ${card.pokedex_binder}`);
  }

  let pocket = 1;
  transaction(db, () => {
    const used = new Set(
      (
        db
          .prepare("select binder_pocket from cards where binder_id = ? and id <> ?")
          .all(binderId, cardId) as { binder_pocket: number }[]
      ).map((row) => row.binder_pocket),
    );
    while (used.has(pocket)) pocket++;
    db.prepare("update cards set binder_id = ?, binder_pocket = ?, kept_outside = 0 where id = ?").run(
      binderId,
      pocket,
      cardId,
    );
  });
  return c.json({ card_id: cardId, binder_id: binderId, binder_pocket: pocket });
});

function optionalText(value: unknown, name: string): string | null {
  if (value == null) return null;
  if (typeof value !== "string") throw new ApiError(400, `${name}: expected text`);
  return value.trim() || null;
}

// Saves a purchase and its lines together, so a purchase is never seen half
// written. Lines with an id are updated (the cards pulled from them keep
// their link), lines without one are added, and the purchase's other lines
// are deleted: their cards stay, without saying where they came from. The
// table's checks guard the values.
rpc.post("/save_purchase", async (c) => {
  const values = await body(c);
  const purchaseId = values.id == null ? null : integer(values.id, "id");
  const purchase = {
    boughtOn: optionalText(values.bought_on, "bought_on"),
    shop: optionalText(values.shop, "shop"),
    shipping: values.shipping == null ? 0 : integer(values.shipping, "shipping"),
    notes: optionalText(values.notes, "notes"),
  };
  if (!Array.isArray(values.items) || !values.items.length) {
    throw new ApiError(400, "items: expected a non-empty array");
  }
  const items = values.items.map((value: Record<string, unknown>, index) => {
    const at = `items[${index}]`;
    if (value === null || typeof value !== "object") throw new ApiError(400, `${at}: expected an object`);
    return {
      id: value.id == null ? null : integer(value.id, `${at}.id`),
      product: optionalText(value.product, `${at}.product`),
      cardSetId: value.card_set_id == null ? null : integer(value.card_set_id, `${at}.card_set_id`),
      name: optionalText(value.name, `${at}.name`),
      quantity: integer(value.quantity, `${at}.quantity`),
      unitPrice: integer(value.unit_price, `${at}.unit_price`),
      packs: integer(value.packs, `${at}.packs`),
    };
  });

  let id = purchaseId;
  transaction(db, () => {
    if (id === null) {
      id = Number(
        db
          .prepare("insert into purchases (bought_on, shop, shipping, notes) values (?, ?, ?, ?)")
          .run(purchase.boughtOn, purchase.shop, purchase.shipping, purchase.notes).lastInsertRowid,
      );
    } else {
      const { changes } = db
        .prepare("update purchases set bought_on = ?, shop = ?, shipping = ?, notes = ? where id = ?")
        .run(purchase.boughtOn, purchase.shop, purchase.shipping, purchase.notes, id);
      if (!changes) throw new ApiError(404, `purchases/${id} not found`);
    }

    const existing = new Set(
      (db.prepare("select id from purchase_items where purchase_id = ?").all(id) as { id: number }[]).map(
        (row) => row.id,
      ),
    );
    const kept = new Set(items.flatMap((item) => (item.id === null ? [] : [item.id])));
    for (const itemId of kept) {
      if (!existing.has(itemId)) throw new ApiError(400, `purchase_items/${itemId} isn't in this purchase`);
    }
    const remove = db.prepare("delete from purchase_items where id = ?");
    for (const itemId of existing) if (!kept.has(itemId)) remove.run(itemId);

    const update = db.prepare(
      `update purchase_items
       set product = ?, card_set_id = ?, name = ?, quantity = ?, unit_price = ?, packs = ?
       where id = ?`,
    );
    const insert = db.prepare(
      `insert into purchase_items (purchase_id, product, card_set_id, name, quantity, unit_price, packs)
       values (?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const item of items) {
      const row = [item.product, item.cardSetId, item.name, item.quantity, item.unitPrice, item.packs] as const;
      if (item.id === null) insert.run(id, ...row);
      else update.run(...row, item.id);
    }
  });
  return c.json({ id });
});

// Says where several cards came from at once (the cards added in one sitting
// from an old collection), all or none. origin_id null says nothing; a
// new_origin { name, notes } is made first, or found by its name.
rpc.post("/set_card_origin", async (c) => {
  const values = await body(c);
  if (!Array.isArray(values.card_ids) || !values.card_ids.length) {
    throw new ApiError(400, "card_ids: expected a non-empty array");
  }
  const cardIds = values.card_ids.map((value: unknown, index) => integer(value, `card_ids[${index}]`));
  let originId = values.origin_id == null ? null : integer(values.origin_id, "origin_id");
  const fresh = values.new_origin as Record<string, unknown> | null | undefined;
  if (fresh != null && typeof fresh !== "object") throw new ApiError(400, "new_origin: expected an object");
  const name = fresh ? optionalText(fresh.name, "new_origin.name") : null;
  if (fresh && !name) throw new ApiError(400, "new_origin.name: expected a name");

  transaction(db, () => {
    if (name) {
      const found = db.prepare("select id from origins where name = ?").get(name) as
        | { id: number }
        | undefined;
      originId =
        found?.id ??
        Number(
          db
            .prepare("insert into origins (name, notes) values (?, ?)")
            .run(name, optionalText(fresh!.notes, "new_origin.notes")).lastInsertRowid,
        );
    }
    const update = db.prepare("update cards set origin_id = ? where id = ?");
    for (const cardId of cardIds) {
      if (!update.run(originId, cardId).changes) throw new ApiError(404, `cards/${cardId} not found`);
    }
  });
  return c.json({ origin_id: originId, count: cardIds.length });
});
