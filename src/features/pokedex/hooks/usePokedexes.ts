import { useEffect } from "react";
import { useSearchParams } from "react-router";
import { useBinders, usePokedexPockets, type Binder } from "@/hooks/queries";
import { binderRule } from "@/features/binders/rule";
import { CLASSES, REGIONS } from "../constants";

type RegionEntry = (typeof REGIONS)[number];

// One Pokédex of the collection, with its own count and colors on the
// Pokédex page, Which pack? and the sets (binder_pokedex groups them):
// - the main one: the region binders (the setup's regions and those added
//   after), however many binders they take;
// - a Pokédex of its own (`pokedex_name`): a master binder beside Kanto &
//   Johto, or the several binders it takes;
// - each type or class binder ("Water Pokémon").
export type PokedexScope = {
  // A binder of it, for ?binder= and the device's choice.
  id: number;
  // binder_pokedex's pokedex_key: "main", "name:Master binder", "binder:12".
  key: string;
  binderIds: number[];
  label: string;
  // What it collects: "#001–#251", "Water type · every region", "2 binders".
  eyebrow: string;
  artwork: number[];
  // The regions its region binders cover, being collected or only finished.
  regions: RegionEntry[];
  finished: RegionEntry[];
  // A type or class binder's Pokémon run through every region, so the grid
  // shows them by region.
  byRegion: boolean;
  // One of its binders being collected keeps a pocket for the Pokémon, and
  // whether every such pocket holds a card.
  keeps: (pokemonId: number) => boolean;
  filled: (pokemonId: number) => boolean;
  total: number;
  caught: number;
  // Whether one of its binders is still being collected. Only Spending lists
  // the finished ones: what they cost still counts.
  collecting: boolean;
};

const STORAGE_KEY = "pokedex-tcg:pokedex";

// The Pokédex this device last picked: a child's tablet stays on theirs.
const storedId = () => {
  try {
    return Number(localStorage.getItem(STORAGE_KEY)) || null;
  } catch {
    return null;
  }
};

const store = (id: number) => {
  try {
    localStorage.setItem(STORAGE_KEY, String(id));
  } catch {
    // Private browsing without storage: the choice lasts as long as the link.
  }
};

const isRule = (binder: Binder) => Boolean(binder.pokemon_type || binder.pokemon_class);

const regionsOf = (binders: Binder[]) =>
  REGIONS.filter((region) =>
    binders.some(
      (binder) =>
        !isRule(binder) &&
        binder.first_pokemon_id! <= region.last &&
        binder.last_pokemon_id! >= region.first,
    ),
  );

// "Kanto & Johto", "Kanto, Johto & Hoenn".
const joinRegions = (regions: RegionEntry[]) => {
  const labels = regions.map((region) => region.label);
  return labels.length > 1 ? `${labels.slice(0, -1).join(", ")} & ${labels.at(-1)}` : labels[0];
};

// Three Pokémon to recognise it by: a region's starters, or one from the
// first, middle and last of the regions it spans; a class's own; a type
// binder's first three.
function artworkOf(binders: Binder[], regions: RegionEntry[], kept: number[]) {
  if (regions.length) {
    return [0, 1, 2].map(
      (slot) => regions[Math.round((slot * (regions.length - 1)) / 2)].starters[slot],
    );
  }
  const pokemonClass = CLASSES.find((entry) => entry.value === binders[0]?.pokemon_class);
  return pokemonClass?.artwork ?? kept.slice(0, 3);
}

// The Pokédexes being collected, and the one the Pokédex page, Which pack?
// and the sets show: the one in the link (?binder=), else the one this device
// last picked on any of them, else the first made.
export function usePokedexes() {
  const binders = useBinders();
  const pockets = usePokedexPockets();
  const [params, setParams] = useSearchParams();

  const pokedex = (binders.data ?? []).filter((binder) => binder.kind === "pokedex");
  const groups = new Map<string, Binder[]>();
  for (const binder of pokedex) {
    const key = binder.pokedex_key!;
    groups.set(key, [...(groups.get(key) ?? []), binder]);
  }

  const withFinished: PokedexScope[] = [...groups.values()].map((members) => {
    const active = members.filter((binder) => !binder.finished_on);
    // A finished one goes by its binders, finished.
    const named = active.length ? active : members;
    const activeIds = new Set(active.map((binder) => binder.id!));
    // Per Pokémon, whether each of its pockets here holds a card.
    const kept = new Map<number, boolean>();
    for (const pocket of pockets.data ?? []) {
      if (!activeIds.has(pocket.binder_id!)) continue;
      const id = pocket.pokemon_id!;
      kept.set(id, (kept.get(id) ?? true) && pocket.card_id !== null);
    }
    const regions = regionsOf(active);
    const finished = regionsOf(members.filter((binder) => binder.finished_on)).filter(
      (region) => !regions.includes(region),
    );
    const ids = [...kept.keys()].sort((a, b) => a - b);
    const first = members[0];
    return {
      id: first.id!,
      key: first.pokedex_key!,
      binderIds: members.map((binder) => binder.id!),
      label:
        first.pokedex_name ??
        (named.length === 1 ? named[0].name! : joinRegions(regionsOf(named))),
      eyebrow: named.length === 1 ? binderRule(named[0]) : `${named.length} binders`,
      artwork: artworkOf(named, regionsOf(named), ids),
      regions,
      finished,
      byRegion: !regions.length,
      keeps: (pokemonId: number) => kept.has(pokemonId),
      filled: (pokemonId: number) => kept.get(pokemonId) === true,
      total: kept.size,
      caught: [...kept.values()].filter(Boolean).length,
      collecting: active.length > 0,
    };
  });
  const scopes = withFinished.filter((scope) => scope.collecting);

  const linked = Number(params.get("binder")) || null;
  const wanted = linked ?? storedId();
  const shown = scopes.find((scope) => scope.binderIds.includes(wanted!)) ?? scopes[0] ?? null;

  // One the link names is the device's choice from then on too, so the next
  // page (and Back) shows the same one.
  const linkedId = linked !== null && shown?.binderIds.includes(linked) ? shown.id : null;
  useEffect(() => {
    if (linkedId !== null) store(linkedId);
  }, [linkedId]);

  // Picking one also leaves the region or class it was filtered by.
  const show = (scope: PokedexScope) => {
    store(scope.id);
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.set("binder", String(scope.id));
        next.delete("region");
        next.delete("class");
        return next;
      },
      { replace: true },
    );
  };

  return {
    isLoading: binders.isLoading || pockets.isLoading,
    error: binders.error ?? pockets.error,
    scopes,
    shown,
    show,
    // With nothing being collected, the regions of every finished binder.
    finished: shown ? shown.finished : regionsOf(pokedex),
    // Every Pokédex, finished ones too, and the one this device picked of
    // them, for Spending: a finished Kanto & Johto still shows what it cost.
    withFinished,
    shownWithFinished:
      withFinished.find((scope) => scope.binderIds.includes(wanted!)) ??
      shown ??
      withFinished[0] ??
      null,
  };
}
