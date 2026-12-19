import type React from "react";
import { useState } from "react";
import { useSearchParams } from "react-router";
import {
  AlertDialog,
  Button,
  Drawer,
  DropdownMenu,
  EmptyState,
  FilterButton,
  FilterChip,
  Flex,
  Grid,
  SearchInput,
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
  useTableMutations,
  type Card,
  type Origin,
} from "@/hooks/queries";
import { useConfirmDelete } from "@/hooks/useConfirmDelete";
import { useFormDialog } from "@/hooks/useFormDialog";
import { useTabParam } from "@/hooks/useTabParam";
import { fold, formatDay } from "@/lib/utils";
import { CardGrid } from "@/features/cards/components";
import { ADDED_DAYS_LISTED } from "@/features/cards/constants";
import { addedOn, untold } from "@/features/cards/origins";
import { GroupCard } from "@/features/pokedex/components";
import { CameFromDialog, OriginDialog, type CameFromDefaults } from "./components";
import styles from "./CardsOverview.module.scss";

const TABS = ["collection", "gone"];
const DAY = /^\d{4}-\d{2}-\d{2}$/;

const cardCount = (n: number) => `${n} ${n === 1 ? "card" : "cards"}`;
// Three Pokémon of a group of cards, to recognise it by: its newest cards'.
const artworkOf = (cards: Card[]) => [...new Set(cards.map((card) => card.pokemon_id!))].slice(0, 3);

const CardsOverviewPage: React.FC = () => {
  const { data, isLoading, error } = useOwnedCards();
  const gone = useGoneCards();
  const origins = useOrigins();
  const [search, setSearch] = useState("");
  const [tab, setTab] = useTabParam(TABS);
  const [params, setParams] = useSearchParams();
  const [filtering, setFiltering] = useState(false);
  const cameFromDialog = useFormDialog<Card[], CameFromDefaults>();
  const originDialog = useFormDialog<Origin>();
  const { remove } = useTableMutations("origins", ORIGIN_INVALIDATES);

  const cards = data ?? [];
  const goneCards = gone.data ?? [];

  // One filter at a time, picked in the Filter drawer: where the cards came
  // from (?from= an origin, packs or none) or the day they were added
  // (?added=), to find the cards logged in one sitting.
  const filterBy = (param: "from" | "added" | null, value?: string) => {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.delete("from");
        next.delete("added");
        if (param && value) next.set(param, value);
        return next;
      },
      { replace: true },
    );
    setFiltering(false);
  };
  const fromParam = params.get("from");
  const origin = origins.data?.find((candidate) => String(candidate.id) === fromParam) ?? null;
  const from = origin ? "origin" : fromParam === "packs" || fromParam === "none" ? fromParam : null;
  const addedParam = params.get("added");
  const added = !from && addedParam && DAY.test(addedParam) ? addedParam : null;
  const filterLabel =
    origin?.name ??
    (from === "packs"
      ? "From packs you bought"
      : from === "none"
        ? "Not said where from"
        : added
          ? `Added ${formatDay(added)}`
          : null);
  const inFilter = (card: Card) =>
    origin
      ? card.origin_id === origin.id
      : from === "packs"
        ? card.purchase_item_id !== null
        : from === "none"
          ? untold(card)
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
  const header = (
    <PageHeader
      headline="Cards"
      desc={
        data
          ? `${cards.length} ${cards.length === 1 ? "card" : "cards"} for ${pokemonCount} Pokémon`
          : undefined
      }
      actions={
        data && cards.length + goneCards.length > 0 ? (
          <FilterButton active={filterLabel} onClick={() => setFiltering(true)} />
        ) : undefined
      }
    />
  );

  if (isLoading || gone.isLoading || origins.isLoading) {
    return (
      <PageLayout>
        {header}
        <Spinner />
      </PageLayout>
    );
  }

  const failed = error ?? gone.error ?? origins.error;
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
  const matching = (list: Card[]) =>
    list.filter(
      (card) =>
        inFilter(card) &&
        (!query ||
          [card.name, card.pokemon_name, card.set_name, card.location, card.gone_to, card.origin_name].some(
            (text) => text && fold(text).includes(query),
          )),
    );
  const results = (list: Card[], empty: string) => {
    const shown = matching(list);
    if (shown.length) return <CardGrid cards={shown} showPokemon />;
    return (
      <EmptyState
        message={query ? `No card matches "${search.trim()}".` : filterLabel ? "No card here." : empty}
      />
    );
  };

  // The cards shown that don't say where they came from yet, to say it for
  // all of them at once: the ones added in one sitting from an old
  // collection. An origin's cards and the packs' already say.
  const shown = [...matching(cards), ...matching(goneCards)];
  const toTell = filterLabel && !origin && from !== "packs" ? shown.filter(untold) : [];
  const which = query ? `matching "${search.trim()}"` : added ? `added on ${formatDay(added)}` : null;
  const tell = () =>
    cameFromDialog.edit(toTell, {
      about: `${which ? `The ${cardCount(toTell.length)} ${which}` : `These ${cardCount(toTell.length)}`} don't say where they came from yet.`,
      leftOut: shown.length - toTell.length,
    });

  // The filters, in the drawer: where the cards came from, and the days the
  // latest were added. Counted in the collection.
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
  const toggle = (param: "from" | "added", value: string, active: boolean) =>
    active ? filterBy(null) : filterBy(param, value);
  const fromPacks = cards.filter((card) => card.purchase_item_id !== null);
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
    ...(fromPacks.length
      ? [group("packs", "Packs you bought", fromPacks, from === "packs", () => toggle("from", "packs", from === "packs"))]
      : []),
    ...(notSaid.length
      ? [group("none", "Not said", notSaid, from === "none", () => toggle("from", "none", from === "none"))]
      : []),
  ];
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
        <SearchInput
          value={search}
          onValueChange={setSearch}
          label="Search cards"
          placeholder="Card, Pokémon, set or binder…"
        />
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
