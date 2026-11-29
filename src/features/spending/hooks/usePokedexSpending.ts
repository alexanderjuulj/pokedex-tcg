import { usePurchasePokedexCounts, type Purchase, type PurchaseItem } from "@/hooks/queries";
import { usePokedexes } from "@/features/pokedex/hooks";

// Spending for one Pokédex: a child's Kanto & Johto apart from the master
// binder beside it. What was spent is the same for both (the packs fed
// both), but the Pokémon you need are the cards that went into the Pokédex
// picked: `item` and `purchase` give a line or a purchase that Pokédex's
// goal_count, so spending.ts's sums need no change. The Pokédex is the
// device's choice, as on the Pokédex page, finished ones too.
export function usePokedexSpending() {
  const pokedexes = usePokedexes();
  const counts = usePurchasePokedexCounts();
  const pokedex = pokedexes.shownWithFinished;
  const rows = (counts.data ?? []).filter((row) => row.pokedex_key === pokedex?.key);
  const byItem = new Map(rows.map((row) => [row.purchase_item_id!, row.goal_count ?? 0]));
  const byPurchase = new Map<number, number>();
  for (const row of rows) {
    byPurchase.set(row.purchase_id!, (byPurchase.get(row.purchase_id!) ?? 0) + (row.goal_count ?? 0));
  }

  return {
    isLoading: pokedexes.isLoading || counts.isLoading,
    error: pokedexes.error ?? counts.error,
    pokedexes,
    pokedex,
    // Its name, where there's more than one to tell apart.
    label: pokedexes.withFinished.length > 1 ? (pokedex?.label ?? null) : null,
    item: (item: PurchaseItem): PurchaseItem => ({
      ...item,
      goal_count: byItem.get(item.id!) ?? 0,
    }),
    purchase: (purchase: Purchase): Purchase => ({
      ...purchase,
      goal_count: byPurchase.get(purchase.id!) ?? 0,
    }),
  };
}
