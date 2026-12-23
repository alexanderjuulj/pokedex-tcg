import type { TableName, ViewName } from "../src/lib/database.types";

// The generic routes only expose what is listed here: tables get full CRUD,
// views are read-only. schema_migrations is deliberately absent.
export const TABLES: readonly TableName[] = ["cards", "binders", "purchases", "origins", "settings"];
export const VIEWS: readonly ViewName[] = [
  "pokemon_overview",
  "owned_cards",
  "card_details",
  "gone_cards",
  "pokemon_catalog_cards",
  "set_overview",
  "set_pokedex_counts",
  "binder_overview",
  "binder_value_history",
  "portfolio_value_history",
  "pokedex_pockets",
  "purchase_overview",
  "purchase_item_overview",
  "purchase_item_pokedex_counts",
];
