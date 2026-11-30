import type React from "react";
import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { SlidersHorizontal, X } from "lucide-react";
import {
  Button,
  Drawer,
  EmptyState,
  Flex,
  Grid,
  SearchInput,
  Spinner,
  Tabs,
  Text,
} from "@/components/ui";
import { PageHeader, PageLayout } from "@/components/layout";
import { usePokedex, type Pokemon } from "@/hooks/queries";
import { useTabParam } from "@/hooks/useTabParam";
import { matchesPokemon } from "@/lib/pokemon";
import { fold } from "@/lib/utils";
import { GroupCard } from "@/features/pokedex/components";
import { CLASSES, REGIONS } from "@/features/pokedex/constants";
import { usePokedexes } from "@/features/pokedex/hooks";
import { PokedexGrid } from "./components";
import styles from "./PokedexOverview.module.scss";

const TABS = ["all", "caught", "missing"];

const inRange = (pokemon: Pokemon, range: { first: number; last: number }) =>
  pokemon.id! >= range.first && pokemon.id! <= range.last;

const PokedexOverviewPage: React.FC = () => {
  const { data, isLoading, error } = usePokedex();
  const pokedexes = usePokedexes();
  // The Pokédex shown: with a master binder beside Kanto & Johto, each has
  // its own count and colors, picked by its card (usePokedexes).
  const scope = pokedexes.shown;
  const [tab, setTab] = useTabParam(TABS);
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState("");
  const [filtering, setFiltering] = useState(false);

  // One filter at a time, picked in the Filter drawer: a region (?region=) or
  // a class (?class=). Without either, the Pokédex shown: its binders'
  // Pokémon.
  const region = REGIONS.find((candidate) => candidate.value === params.get("region"));
  const pokemonClass = region
    ? undefined
    : CLASSES.find((candidate) => candidate.value === params.get("class"));
  const filterLabel = region?.label ?? pokemonClass?.plural ?? null;
  // Picking one closes the drawer on the Pokémon it leaves; tapping the
  // active one again (or the chip's ✕) goes back to the whole Pokédex.
  const filterBy = (param: "region" | "class" | null, value?: string) => {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.delete("region");
        next.delete("class");
        if (param && value) next.set(param, value);
        return next;
      },
      { replace: true },
    );
    setFiltering(false);
  };

  // Caught: for a Pokémon of the Pokédex shown, no empty pocket for it in its
  // binders (a Water binder still needs its own Squirtle, a master binder its
  // own Pikachu); for the rest, a card of it.
  const isCaught = (pokemon: Pokemon) =>
    scope?.keeps(pokemon.id!) ? scope.filled(pokemon.id!) : (pokemon.card_count ?? 0) > 0;
  const all = data ?? [];
  const collecting = scope ? all.filter((pokemon) => scope.keeps(pokemon.id!)) : [];
  const caughtGoal = collecting.filter(isCaught).length;
  const caughtOther = all.filter(
    (pokemon) => !scope?.keeps(pokemon.id!) && (pokemon.card_count ?? 0) > 0,
  ).length;
  const header = (
    <PageHeader
      headline="Pokédex"
      actions={
        <Button
          variant="secondary"
          onClick={() => setFiltering(true)}
          aria-label={filterLabel ? `Filter, now ${filterLabel}` : "Filter"}
        >
          <SlidersHorizontal size={20} strokeWidth={2} aria-hidden />
          Filter
          {filterLabel && <span className={styles.filter_dot} aria-hidden />}
        </Button>
      }
      desc={
        !data || pokedexes.isLoading
          ? undefined
          : scope
            ? `${caughtGoal} of ${collecting.length} caught` +
              (caughtOther
                ? ` · ${caughtOther} ${scope.regions.length ? "from other regions" : "others"}`
                : "")
            : `Every binder finished · ${caughtOther} caught`
      }
    />
  );

  if (isLoading || pokedexes.isLoading) {
    return (
      <PageLayout>
        {header}
        <Spinner />
      </PageLayout>
    );
  }

  if (error ?? pokedexes.error) {
    return (
      <PageLayout>
        {header}
        <EmptyState message={`Failed to load: ${(error ?? pokedexes.error)!.message}`} />
      </PageLayout>
    );
  }

  const query = fold(search.trim());
  // Without a filter, the goal; a search then looks through every region.
  const base = region
    ? all.filter((pokemon) => inRange(pokemon, region))
    : pokemonClass
      ? all.filter((pokemon) => pokemon.class === pokemonClass.value)
      : query
        ? all
        : collecting;
  const shown = base.filter(
    (pokemon) => !query || matchesPokemon(pokemon.id!, pokemon.name ?? "", query),
  );
  const caught = shown.filter(isCaught);
  const missing = shown.filter((pokemon) => !isCaught(pokemon));
  const regionCard = (candidate: (typeof REGIONS)[number]) => (
    <GroupCard
      key={candidate.value}
      label={candidate.label}
      eyebrow={candidate.generation}
      artwork={candidate.starters}
      total={candidate.last - candidate.first + 1}
      caught={all.filter((pokemon) => isCaught(pokemon) && inRange(pokemon, candidate)).length}
      active={candidate === region}
      onSelect={() =>
        candidate === region ? filterBy(null) : filterBy("region", candidate.value)
      }
    />
  );
  const classCard = (candidate: (typeof CLASSES)[number]) => {
    const members = all.filter((pokemon) => pokemon.class === candidate.value);
    return (
      <GroupCard
        key={candidate.value}
        label={candidate.plural}
        artwork={candidate.artwork}
        total={members.length}
        caught={members.filter(isCaught).length}
        active={candidate === pokemonClass}
        onSelect={() =>
          candidate === pokemonClass ? filterBy(null) : filterBy("class", candidate.value)
        }
      />
    );
  };
  const grid = (pokemon: Pokemon[], emptyMessage: string) => {
    if (!pokemon.length) {
      return (
        <EmptyState
          message={query ? `No Pokémon here matches "${search.trim()}".` : emptyMessage}
        />
      );
    }
    // A class, or a type or class binder, spans the regions, so each region
    // gets its own heading.
    const byRegion = pokemonClass || (!region && !query && scope?.byRegion);
    if (!byRegion) return <PokedexGrid pokemon={pokemon} isCaught={isCaught} />;
    return (
      <Flex direction="column" gap="5">
        {REGIONS.map((candidate) => {
          const inRegion = pokemon.filter((entry) => inRange(entry, candidate));
          return (
            inRegion.length > 0 && (
              <Flex key={candidate.value} direction="column" gap="2">
                <Text size="2" weight="bold" color="gray">
                  {candidate.label}
                </Text>
                <PokedexGrid pokemon={inRegion} isCaught={isCaught} />
              </Flex>
            )
          );
        })}
      </Flex>
    );
  };

  // The filters, in the drawer: the regions of the Pokédex shown (its count),
  // the finished ones, the rest, and the classes.
  const regions = scope?.regions ?? [];
  const finished = pokedexes.finished;
  const others = REGIONS.filter(
    (candidate) => !regions.includes(candidate) && !finished.includes(candidate),
  );
  const section = (label: string, cards: React.ReactNode[]) =>
    cards.length > 0 && (
      <Flex direction="column" gap="2">
        <Text size="2" weight="bold" color="gray">
          {label}
        </Text>
        <Grid columns="2" gap="2">
          {cards}
        </Grid>
      </Flex>
    );

  return (
    <PageLayout>
      {header}
      {!scope ? (
        <Text size="2">
          Every Pokédex binder is finished, so there&apos;s nothing to collect for.{" "}
          <Link to="/binders">Start a new binder</Link> for another region.
        </Text>
      ) : (
        // Several Pokédexes (a master binder beside Kanto & Johto): a card
        // each, to pick the one shown.
        pokedexes.scopes.length > 1 && (
          <Grid columns="2" gap="3">
            {pokedexes.scopes.map((candidate) => (
              <GroupCard
                key={candidate.id}
                label={candidate.label}
                eyebrow={candidate.eyebrow}
                artwork={candidate.artwork}
                total={candidate.total}
                caught={candidate.caught}
                active={candidate === scope}
                onSelect={() => pokedexes.show(candidate)}
              />
            ))}
          </Grid>
        )
      )}
      <Flex direction="column" gap="3">
        <SearchInput
          value={search}
          onValueChange={setSearch}
          label="Search the Pokédex"
          placeholder="Name or number…"
        />
        {filterLabel && (
          <Flex direction="column" gap="2" align="start">
            <button
              type="button"
              className={styles.chip}
              onClick={() => filterBy(null)}
              aria-label={`Clear the filter: ${filterLabel}`}
            >
              {filterLabel}
              <X size={16} strokeWidth={2} aria-hidden />
            </button>
            {pokemonClass && (
              <Text size="2" color="gray">
                {pokemonClass.about}
              </Text>
            )}
          </Flex>
        )}
        <Tabs
          value={tab}
          onValueChange={setTab}
          items={[
            {
              value: "all",
              label: "All",
              count: shown.length,
              content: grid(shown, "No Pokémon here."),
            },
            {
              value: "caught",
              label: "Caught",
              count: caught.length,
              content: grid(caught, "None caught yet. Open a Pokémon to add its first card."),
            },
            {
              value: "missing",
              label: "Missing",
              count: missing.length,
              content: grid(missing, "Every one caught!"),
            },
          ]}
        />
      </Flex>
      <Drawer
        open={filtering}
        onOpenChange={setFiltering}
        title="Filter"
        footer={
          filterLabel && (
            <Flex direction="column">
              <Button variant="secondary" onClick={() => filterBy(null)}>
                {scope ? `Show all of ${scope.label}` : "Clear the filter"}
              </Button>
            </Flex>
          )
        }
      >
        <Flex direction="column" gap="5">
          {section(scope?.label ?? "Regions", regions.map(regionCard))}
          {section("Finished", finished.map(regionCard))}
          {section("Other regions", others.map(regionCard))}
          {section("Legends & starters", CLASSES.map(classCard))}
        </Flex>
      </Drawer>
    </PageLayout>
  );
};

export default PokedexOverviewPage;
