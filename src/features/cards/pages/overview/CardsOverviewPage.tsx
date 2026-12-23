import type React from "react";
import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import {
  AlertDialog,
  Box,
  Button,
  Drawer,
  DropdownMenu,
  EmptyState,
  FilterButton,
  FilterChip,
  Flex,
  Grid,
  SearchInput,
  Select,
  Spinner,
  Tabs,
  Text,
} from "@/components/ui";
import { PageHeader, PageLayout } from "@/components/layout";
import { ORIGIN_INVALIDATES } from "@/constants/invalidates";
import {
  useGoneCards,
  useOrigins,
  useOwnedCards,
  usePokedex,
  usePurchaseItems,
  useTableMutations,
  type Card,
  type Origin,
} from "@/hooks/queries";
import { useConfirmDelete } from "@/hooks/useConfirmDelete";
import { useFormDialog } from "@/hooks/useFormDialog";
import { useTabParam } from "@/hooks/useTabParam";
import { formatValue } from "@/lib/money";
import { cn, fold, formatDay } from "@/lib/utils";
import { CardGrid } from "@/features/cards/components";
import { ADDED_DAYS_LISTED } from "@/features/cards/constants";
import { BY_HAND, eraLabel, eraOf, erasOf, setsOf } from "@/features/cards/eras";
import { addedOn, untold } from "@/features/cards/origins";
import { GroupCard } from "@/features/pokedex/components";
import { pulledFromGroups, pulledFromLabel } from "@/features/spending/spending";
import { CameFromDialog, OriginDialog, type CameFromDefaults } from "./components";
import styles from "./CardsOverview.module.scss";

const TABS = ["collection", "gone"];
const SORT_ITEMS = [
  { value: "newest", label: "Newest" },
  { value: "highest", label: "Highest value" },
  { value: "lowest", label: "Lowest value" },
];
const SORTS = SORT_ITEMS.map((item) => item.value);
const DAY = /^\d{4}-\d{2}-\d{2}$/;

const cardCount = (n: number) => `${n} ${n === 1 ? "card" : "cards"}`;
// Three Pokémon of a group of cards, to recognise it by: its newest cards'.
const artworkOf = (cards: Card[]) => [...new Set(cards.map((card) => card.pokemon_id!))].slice(0, 3);

// By what they're worth; the ones without a price last either way. The sort is
// stable, so ties stay newest first.
const byValue = (cards: Card[], direction: "highest" | "lowest") =>
  [...cards].sort((a, b) => {
    if (a.value === null || b.value === null) {
      return Number(a.value === null) - Number(b.value === null);
    }
    return direction === "highest" ? b.value - a.value : a.value - b.value;
  });

const CardsOverviewPage: React.FC = () => {
  const { data, isLoading, error } = useOwnedCards();
  const gone = useGoneCards();
  const pokedex = usePokedex();
  const origins = useOrigins();
  const purchaseItems = usePurchaseItems();
  const [search, setSearch] = useState("");
  const [tab, setTab] = useTabParam(TABS);
  const [sort, setSort] = useTabParam(SORTS, "newest", "sort");
  const [params, setParams] = useSearchParams();
  const [filtering, setFiltering] = useState(false);
  const cameFromDialog = useFormDialog<Card[], CameFromDefaults>();
  const originDialog = useFormDialog<Origin>();
  const { remove } = useTableMutations("origins", ORIGIN_INVALIDATES);

  const cards = data ?? [];
  const goneCards = gone.data ?? [];

  // One filter at a time, picked in the Filter drawer: where the cards came
  // from (?from= an origin, or none), what they were pulled from (?pulled=
  // a set bought, or a mix by its name: pulledFromGroups), the era they were
  // printed in (?era=, narrowed to one of its sets by ?set=) or the day they
  // were added (?added=), to find the cards logged in one sitting.
  const filterBy = (param: "from" | "pulled" | "era" | "added" | null, value?: string) => {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        for (const key of ["from", "pulled", "era", "set", "added"]) next.delete(key);
        if (param && value) next.set(param, value);
        return next;
      },
      { replace: true },
    );
    setFiltering(false);
  };
  // Within an era, one of its sets, or the whole era again.
  const pickSet = (name: string | null) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (name) next.set("set", name);
        else next.delete("set");
        return next;
      },
      { replace: true },
    );
  const fromParam = params.get("from");
  const origin = origins.data?.find((candidate) => String(candidate.id) === fromParam) ?? null;
  const from = origin ? "origin" : fromParam === "none" ? fromParam : null;
  const pulledGroups = pulledFromGroups(purchaseItems.data ?? []);
  const pulled = from ? null : (pulledGroups.find((group) => group.key === params.get("pulled")) ?? null);
  const pulledLines = new Set(pulled?.items.map((item) => item.id));
  const era = !from && !pulled ? params.get("era") : null;
  const printedSet = era ? params.get("set") : null;
  const addedParam = params.get("added");
  const added = !from && !pulled && !era && addedParam && DAY.test(addedParam) ? addedParam : null;
  const filterLabel =
    origin?.name ??
    (from === "none"
      ? "Not said where from"
      : pulled
        ? `Pulled from ${pulled.label}`
        : era
          ? era === BY_HAND
            ? eraLabel(era)
            : `Printed in ${era}`
          : added
            ? `Added ${formatDay(added)}`
            : null);
  const inFilter = (card: Card) =>
    origin
      ? card.origin_id === origin.id
      : from === "none"
        ? untold(card)
        : pulled
          ? pulledLines.has(card.purchase_item_id)
          : era
            ? eraOf(card) === era && (!printedSet || card.set_name === printedSet)
            : added
              ? addedOn(card) === added
              : true;

  const deleteOrigin = useConfirmDelete<Origin>({
    remove: async (deleted) => {
      await remove.mutateAsync(deleted.id);
      filterBy(null);
    },
    description: (deleted) => {
      const count = cards.filter((card) => card.origin_id === deleted.id).length;
      const stays =
        count === 1
          ? "Its card stays, without saying where it came from."
          : `Its ${count} cards stay, without saying where they came from.`;
      return `"${deleted.name}" will be deleted.${count ? ` ${stays}` : ""}`;
    },
  });

  const pokemonCount = new Set(cards.map((card) => card.pokemon_id)).size;
  // Every card's, in a binder or not, whatever the filter.
  const worth = cards.reduce((total, card) => total + (card.value ?? 0), 0);
  const header = (
    <PageHeader
      headline="Cards"
      desc={
        data
          ? `${cards.length} ${cards.length === 1 ? "card" : "cards"} for ${pokemonCount} Pokémon` +
            (worth ? ` · worth about ${formatValue(worth)}` : "")
          : undefined
      }
      actions={
        data && cards.length + goneCards.length > 0 ? (
          <FilterButton active={filterLabel} onClick={() => setFiltering(true)} />
        ) : undefined
      }
    />
  );

  if (isLoading || gone.isLoading || origins.isLoading || purchaseItems.isLoading) {
    return (
      <PageLayout>
        {header}
        <Spinner />
      </PageLayout>
    );
  }

  const failed = error ?? gone.error ?? origins.error ?? purchaseItems.error;
  if (failed) {
    return (
      <PageLayout>
        {header}
        <EmptyState message={`Failed to load: ${failed.message}`} />
      </PageLayout>
    );
  }

  if (cards.length === 0 && goneCards.length === 0) {
    return (
      <PageLayout>
        {header}
        <EmptyState message="No cards yet. Open a Pokémon in the Pokédex and pick its first card." />
      </PageLayout>
    );
  }

  const query = fold(search.trim());
  const germanNames = new Map((pokedex.data ?? []).map((pokemon) => [pokemon.id, pokemon.name_de]));
  const matching = (list: Card[]) =>
    list.filter(
      (card) =>
        inFilter(card) &&
        (!query ||
          [
            card.name,
            card.pokemon_name,
            germanNames.get(card.pokemon_id),
            card.set_name,
            card.series,
            card.location,
            card.gone_to,
            card.origin_name,
          ].some(
            (text) => text && fold(text).includes(query),
          )),
    );
  const results = (list: Card[], empty: string) => {
    const shown = matching(list);
    if (shown.length) {
      // The gone ones keep their order, the latest gone first.
      return list === cards && (sort === "highest" || sort === "lowest") ? (
        <CardGrid cards={byValue(shown, sort)} showPokemon showValue />
      ) : (
        <CardGrid cards={shown} showPokemon />
      );
    }
    return (
      <EmptyState
        message={query ? `No card matches "${search.trim()}".` : filterLabel ? "No card here." : empty}
      />
    );
  };

  // The cards shown that don't say where they came from yet, to say it for
  // all of them at once: the ones added in one sitting from an old
  // collection. An origin's cards and the purchases' already say.
  const shown = [...matching(cards), ...matching(goneCards)];
  const toTell = filterLabel && !origin && !pulled ? shown.filter(untold) : [];
  const which = query
    ? `matching "${search.trim()}"`
    : printedSet
      ? `from ${printedSet}`
      : era && era !== BY_HAND
        ? `printed in ${era}`
        : added
          ? `added on ${formatDay(added)}`
          : null;
  const tell = () =>
    cameFromDialog.edit(toTell, {
      about: `${which ? `The ${cardCount(toTell.length)} ${which}` : `These ${cardCount(toTell.length)}`} don't say where they came from yet.`,
      leftOut: shown.length - toTell.length,
    });

  // The filters, in the drawer: where the cards came from, what they were
  // pulled from, and the days the latest were added. Counted in the
  // collection.
  const group = (
    key: string,
    label: string,
    members: Card[],
    active: boolean,
    onSelect: () => void,
  ) => (
    <GroupCard
      key={key}
      label={label}
      artwork={artworkOf(members)}
      total={members.length}
      detail={members.length ? cardCount(members.length) : "No cards"}
      active={active}
      onSelect={onSelect}
    />
  );
  const toggle = (param: "from" | "pulled" | "era" | "added", value: string, active: boolean) =>
    active ? filterBy(null) : filterBy(param, value);
  const notSaid = cards.filter(untold);
  const cameFrom = [
    ...(origins.data ?? []).map((candidate) => {
      const active = candidate.id === origin?.id;
      return group(
        String(candidate.id),
        candidate.name,
        cards.filter((card) => card.origin_id === candidate.id),
        active,
        () => toggle("from", String(candidate.id), active),
      );
    }),
    ...(notSaid.length
      ? [group("none", "Not said", notSaid, from === "none", () => toggle("from", "none", from === "none"))]
      : []),
  ];
  // Each set bought (its lines together) or mix, newest bought first; the
  // ones with no cards logged yet (packs not opened) are left out.
  const pulledFrom = pulledGroups.flatMap((candidate) => {
    const lines = new Set(candidate.items.map((item) => item.id));
    const members = cards.filter((card) => lines.has(card.purchase_item_id));
    const active = candidate === pulled;
    return members.length
      ? [group(candidate.key, candidate.label, members, active, () => toggle("pulled", candidate.key, active))]
      : [];
  });
  // The eras printed in, newest first, each with its years.
  const printedIn = erasOf(cards).map((candidate) => {
    const active = candidate.key === era;
    return (
      <GroupCard
        key={candidate.key}
        label={candidate.label}
        eyebrow={candidate.years}
        artwork={artworkOf(candidate.cards)}
        total={candidate.cards.length}
        detail={cardCount(candidate.cards.length)}
        active={active}
        onSelect={() => toggle("era", candidate.key, active)}
      />
    );
  });
  // An era's sets, to narrow it down to one, in the order they came out.
  const eraSets = era ? setsOf(cards.filter((card) => eraOf(card) === era)) : [];
  const days = [...new Set(cards.map(addedOn))].slice(0, ADDED_DAYS_LISTED);
  const section = (label: string, groups: React.ReactNode[]) =>
    groups.length > 0 && (
      <Flex direction="column" gap="2">
        <Text size="2" weight="bold" color="gray">
          {label}
        </Text>
        <Grid columns="2" gap="2">
          {groups}
        </Grid>
      </Flex>
    );

  return (
    <PageLayout>
      {header}
      <Flex direction="column" gap="4">
        <Flex direction={{ initial: "column", sm: "row" }} gap="2">
          <Box flexGrow="1" minWidth="0">
            <SearchInput
              value={search}
              onValueChange={setSearch}
              label="Search cards"
              placeholder="Card, Pokémon, set or binder…"
            />
          </Box>
          {tab === "collection" && (
            <Box width={{ initial: "100%", sm: "11rem" }}>
              <Select value={sort} onValueChange={setSort} items={SORT_ITEMS} required />
            </Box>
          )}
        </Flex>
        {filterLabel && (
          <Flex direction="column" gap="2" align="start">
            <Flex gap="2" align="center" maxWidth="100%">
              <FilterChip label={filterLabel} onClear={() => filterBy(null)} />
              {origin && (
                <DropdownMenu
                  items={[
                    { label: "Edit", onSelect: () => originDialog.edit(origin) },
                    { label: "Delete", onSelect: () => deleteOrigin.request(origin), danger: true },
                  ]}
                />
              )}
            </Flex>
            {origin?.notes && <p className={styles.story}>{origin.notes}</p>}
            {/* An era's sets: tap one to see only its cards, again for the
                whole era. */}
            {eraSets.length > 1 && (
              <Flex wrap="wrap" gap="2">
                {eraSets.map((set) => {
                  const active = set.name === printedSet;
                  return (
                    <button
                      key={set.name}
                      type="button"
                      className={cn(styles.set, active && styles.set__active)}
                      aria-pressed={active}
                      onClick={() => pickSet(active ? null : set.name)}
                    >
                      {set.name}
                      <span className={styles.set_count}>{set.count}</span>
                    </button>
                  );
                })}
              </Flex>
            )}
            {/* What was bought of it, each line to its purchase. */}
            {pulled && (
              <Flex direction="column" gap="1">
                {pulled.items
                  .filter((item) => item.card_count)
                  .map((item) => (
                    <Text key={item.id} size="2">
                      <Link to={`/spending/${item.purchase_id}`}>{pulledFromLabel(item)}</Link>
                      {` · ${cardCount(item.card_count!)}`}
                    </Text>
                  ))}
              </Flex>
            )}
            {toTell.length > 0 && (
              <Button variant="secondary" onClick={tell}>
                Say where they came from
              </Button>
            )}
          </Flex>
        )}
        <Tabs
          value={tab}
          onValueChange={setTab}
          items={[
            {
              value: "collection",
              label: "Collection",
              count: matching(cards).length,
              content: results(cards, "Every card has gone."),
            },
            {
              value: "gone",
              label: "Gone",
              count: matching(goneCards).length,
              content: results(
                goneCards,
                "No card sold, given away or traded. To let one go, open it and pick Sell or give away in its menu.",
              ),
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
                Show every card
              </Button>
            </Flex>
          )
        }
      >
        <Flex direction="column" gap="5">
          {section("Came from", cameFrom)}
          {section("Pulled from", pulledFrom)}
          {section("Printed in", printedIn)}
          {section(
            "Added",
            days.map((day) =>
              group(
                day,
                formatDay(day),
                cards.filter((card) => addedOn(card) === day),
                day === added,
                () => toggle("added", day, day === added),
              ),
            ),
          )}
        </Flex>
      </Drawer>
      <CameFromDialog {...cameFromDialog.props} />
      <OriginDialog {...originDialog.props} />
      <AlertDialog title="Delete origin" {...deleteOrigin.props} />
    </PageLayout>
  );
};

export default CardsOverviewPage;
