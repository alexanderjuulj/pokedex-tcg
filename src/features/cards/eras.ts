import type { Card } from "@/hooks/queries";

// The eras the cards were printed in: the catalogue's series (Base, Neo,
// Scarlet & Violet), the sets of one generation of the game. A card entered
// by hand has none.
export const BY_HAND = "by-hand";

export const eraOf = (card: Card) => card.series ?? BY_HAND;

export const eraLabel = (era: string) => (era === BY_HAND ? "Entered by hand" : era);

// "1999–2000": the years of the cards' sets.
function yearSpan(cards: Card[]): string | undefined {
  const years = cards.flatMap((card) => (card.released_on ? [card.released_on.slice(0, 4)] : [])).sort();
  if (!years.length) return undefined;
  const [first, last] = [years[0], years[years.length - 1]];
  return first === last ? first : `${first}–${last}`;
}

export type Era = { key: string; label: string; years?: string; cards: Card[] };

// The eras of the cards, newest first, the ones entered by hand last.
export function erasOf(cards: Card[]): Era[] {
  const byEra = new Map<string, Card[]>();
  for (const card of cards) byEra.set(eraOf(card), [...(byEra.get(eraOf(card)) ?? []), card]);
  const latest = (era: Card[]) =>
    era.reduce((newest, card) => ((card.released_on ?? "") > newest ? (card.released_on ?? "") : newest), "");
  return [...byEra.entries()]
    .map(([key, members]) => ({ key, label: eraLabel(key), years: yearSpan(members), cards: members }))
    .sort((a, b) =>
      a.key === BY_HAND ? 1 : b.key === BY_HAND ? -1 : latest(b.cards).localeCompare(latest(a.cards)),
    );
}

export type PrintedSet = { name: string; count: number };

// The sets of the cards, in the order they came out: an era's, to narrow it
// down to one.
export function setsOf(cards: Card[]): PrintedSet[] {
  const bySet = new Map<string, { count: number; released: string }>();
  for (const card of cards) {
    if (!card.set_name) continue;
    const set = bySet.get(card.set_name) ?? { count: 0, released: card.released_on ?? "" };
    set.count++;
    bySet.set(card.set_name, set);
  }
  return [...bySet.entries()]
    .sort(([nameA, a], [nameB, b]) => a.released.localeCompare(b.released) || nameA.localeCompare(nameB))
    .map(([name, { count }]) => ({ name, count }));
}
