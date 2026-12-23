import type React from "react";
import { Flex, Text } from "@/components/ui";
import type { Card, Purchase, PurchaseItem } from "@/hooks/queries";
import { useCurrency } from "@/hooks/useCurrency";
import { formatDay } from "@/lib/utils";
import { formatResult, formatValue, VALUE_CURRENCY } from "@/lib/money";
import { costPerPack, costPerPokemon, resultOf, returnsByItem } from "@/features/spending/spending";
import styles from "../../PurchaseSingle.module.scss";

type PurchaseFactsProps = {
  purchase: Purchase;
  items: PurchaseItem[];
  // The cards pulled from it, the ones since let go too;
  // undefined when they failed to load.
  cards: Card[] | undefined;
  // The Pokédex the Pokémon you need are counted for, when there's more than
  // one: "Kanto & Johto".
  pokedexLabel?: string | null;
};

const PurchaseFacts: React.FC<PurchaseFactsProps> = ({ purchase, items, cards, pokedexLabel }) => {
  const money = useCurrency();
  const perPack = costPerPack(items);
  const packs = purchase.pack_count ?? 0;
  // What a Pokémon its cards put in the Pokédex cost, once cards are logged.
  const perPokemon = (count: number, cost: number | null, forLabel?: string | null) =>
    cost === null
      ? forLabel
        ? `None for ${forLabel}`
        : "None"
      : `${count}${forLabel ? ` for ${forLabel}` : ""}, ${money.format(cost)} each`;
  const pokemon: [string, string][] = purchase.card_count
    ? [
        ["New Pokémon", perPokemon(purchase.slot_count ?? 0, costPerPokemon(items, "slot_count"))],
        [
          "Pokémon you need",
          perPokemon(purchase.goal_count ?? 0, costPerPokemon(items, "goal_count"), pokedexLabel),
        ],
      ]
    : [];
  // Against the lines with cards logged; values are in euros only.
  const result =
    cards && money.code === VALUE_CURRENCY ? resultOf(items, returnsByItem(cards)) : null;
  const facts: [string, string][] = [
    ["Bought", formatDay(purchase.bought_on!)],
    ["Where", purchase.shop ?? "—"],
    ["Products", money.format(purchase.price ?? 0)],
    ["Shipping", purchase.shipping ? money.format(purchase.shipping) : "None"],
    ["Total", money.format(purchase.total ?? 0)],
    [
      "Packs",
      perPack === null ? "None" : `${packs}, ${money.format(perPack)} each`,
    ],
    ...pokemon,
    ...(result
      ? [["Cards worth", `${formatValue(result.back)} (${formatResult(result.result)})`] as [string, string]]
      : []),
  ];

  return (
    <Flex direction="column" gap="3" minWidth="0">
      <div className={styles.single_facts}>
        {facts.map(([label, value]) => (
          <div key={label}>
            <span className={styles.single_label}>{label}</span>
            {value}
          </div>
        ))}
      </div>
      {purchase.notes && (
        <Flex direction="column" gap="2">
          <Text size="2" weight="bold">
            Notes
          </Text>
          <p className={styles.single_notes}>{purchase.notes}</p>
        </Flex>
      )}
    </Flex>
  );
};

export default PurchaseFacts;
