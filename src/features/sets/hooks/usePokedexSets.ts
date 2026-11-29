import { useSetPokedexCounts, useSets, type CardSet } from "@/hooks/queries";
import { usePokedexes } from "@/features/pokedex/hooks";

// Every set, newest first, with the counts of the Pokédex shown
// (usePokedexes): its Pokémon in the set (pokemon_count) and the ones it
// still needs (missing_count), instead of every binder's together as in
// set_overview. A child's Kanto & Johto and the master binder beside it each
// see their own.
export function usePokedexSets() {
  const sets = useSets();
  const counts = useSetPokedexCounts();
  const pokedexes = usePokedexes();
  const key = pokedexes.shown?.key;
  const bySet = new Map(
    (counts.data ?? [])
      .filter((row) => row.pokedex_key === key)
      .map((row) => [row.card_set_id!, row]),
  );
  const data = sets.data?.map(
    (set): CardSet => ({
      ...set,
      pokemon_count: bySet.get(set.id!)?.pokemon_count ?? 0,
      missing_count: bySet.get(set.id!)?.missing_count ?? 0,
    }),
  );
  return {
    data,
    isLoading: sets.isLoading || counts.isLoading || pokedexes.isLoading,
    error: sets.error ?? counts.error ?? pokedexes.error,
    pokedexes,
  };
}
