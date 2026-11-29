import type React from "react";
import { Flex, Text } from "@/components/ui";
import type { Purchase, PurchaseItem } from "@/hooks/queries";
import { useCurrency } from "@/hooks/useCurrency";
import { formatDay } from "@/lib/utils";
import { costPerPack, costPerPokemon } from "@/features/spending/spending";
import styles from "../../PurchaseSingle.module.scss";

type PurchaseFactsProps = {
  purchase: Purchase;
  items: PurchaseItem[];
  // The Pokédex the Pokémon you need are counted for, when there's more than
  // one: "Kanto & Johto".
  pokedexLabel?: string | null;
};

const PurchaseFacts: React.FC<PurchaseFactsProps> = ({ purchase, items, pokedexLabel }) => {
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
