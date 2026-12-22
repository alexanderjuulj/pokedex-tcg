import type { Card, Origin } from "@/hooks/queries";
import { toIsoDate } from "@/lib/utils";
import { justAdded } from "./carry";

// The "Came from" select's value for a place not in the list yet.
export const NEW_ORIGIN = "new";

// Where a card can have come from: the origins by name, and a new one.
// "Not said" first where a card may say nothing.
export function originItems(origins: Origin[], { withNone }: { withNone: boolean }) {
  return [
    ...(withNone ? [{ value: "none", label: "Not said" }] : []),
    ...origins.map((origin) => ({ value: String(origin.id), label: origin.name })),
    { value: NEW_ORIGIN, label: "Somewhere new…" },
  ];
}

// A new card's origin: the one the card added just before it came from, if
// that was within the last few hours and it's still there.
export function carriedOrigin(newest: Card | undefined, origins: Origin[]): number | null {
  const originId = justAdded(newest)?.origin_id ?? null;
  return origins.some((origin) => origin.id === originId) ? originId : null;
}

// Says nothing about where it came from: no purchase line, no origin.
export const untold = (card: Card) => card.purchase_item_id === null && card.origin_id === null;

// The day it was added, in local time (created_at is UTC).
export const addedOn = (card: Card) => toIsoDate(new Date(card.created_at!));
