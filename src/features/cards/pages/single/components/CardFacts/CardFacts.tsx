import type React from "react";
import { Link } from "react-router";
import { Badge, Flex, Text } from "@/components/ui";
import type { Card, PurchaseItem } from "@/hooks/queries";
import { useCurrency } from "@/hooks/useCurrency";
import { formatValue } from "@/lib/money";
import { formatCardNumber } from "@/lib/pokemon";
import { formatDate } from "@/lib/utils";
import { BinderPlaceLink } from "@/features/binders/components";
import { inPokedexBinder, type BinderPlace } from "@/features/binders/layout";
import { CONDITION_LABELS, FINISH_LABELS, LANGUAGE_LABELS } from "@/features/cards/constants";
import { goneSummary } from "@/features/cards/gone";
import { gradeLabel } from "@/features/cards/grading";
import type { CardCondition, CardFinish, CardLanguage } from "@/features/cards/types";
import { pulledFromLabel } from "@/features/spending/spending";
import styles from "../../CardSingle.module.scss";

type CardFactsProps = {
  // In the collection or gone.
  card: Card;
  // Its pocket in a binder, if it's in one.
  place: BinderPlace | null;
  // The purchase line it was pulled from, if it says.
  pulledFrom: PurchaseItem | null;
};

// "€8.15 · Cardmarket's 30-day average, 22 Dec". Your own value goes first,
// with the market's beside it.
function valueText(card: Card) {
  const market =
    card.market_value !== null &&
    `Cardmarket's 30-day average${card.own_value === null ? "" : ` is ${formatValue(card.market_value)}`}, ${formatDate(card.priced_on)}`;
  if (card.own_value !== null) {
    return [formatValue(card.own_value), "your value", market].filter(Boolean).join(" · ");
  }
  if (card.market_value !== null) return `${formatValue(card.market_value)} · ${market}`;
  return card.grading_company ? "No price for graded cards: edit it to add yours" : "No price yet";
}

const CardFacts: React.FC<CardFactsProps> = ({ card, place, pulledFrom }) => {
  const money = useCurrency();
  const version = [
    FINISH_LABELS[card.finish as CardFinish],
    card.first_edition && "1st edition",
  ]
    .filter(Boolean)
    .join(", ");
  const facts: [string, React.ReactNode][] = [
    ["Pokémon", <Link to={`/pokedex/${card.pokemon_id}`}>{card.pokemon_name}</Link>],
    ["Set", card.set_name ?? "—"],
    ["Number", formatCardNumber(card.number, card.set_card_count)],
    ["Released", card.released_on ? card.released_on.slice(0, 4) : "—"],
    ["Rarity", card.rarity ?? "—"],
    ["Illustrator", card.illustrator ?? "—"],
    ["Version", version],
    // A graded card's grade stands in for its condition.
    ...(card.grading_company
      ? []
      : [["Condition", CONDITION_LABELS[card.condition as CardCondition]] as [string, string]]),
    ["Language", LANGUAGE_LABELS[card.language as CardLanguage]],
    ["Grade", gradeLabel(card) ?? "Not graded"],
    ["Got it", card.acquired_on ? formatDate(card.acquired_on) : "—"],
    ...(card.gone_on ? [] : [["Value", valueText(card)] as [string, string]]),
    // A gone card is kept nowhere: the badge above says where it went.
    ...(card.gone_on
      ? []
      : [
          [
            "Kept in",
            place ? (
              <BinderPlaceLink place={place} />
            ) : (
              (card.location ?? (card.kept_outside ? "Outside the binders" : "—"))
            ),
          ] as [string, React.ReactNode],
        ]),
    ...(pulledFrom
      ? [
          [
            "Pulled from",
            <Link to={`/spending/${pulledFrom.purchase_id}`}>{pulledFromLabel(pulledFrom)}</Link>,
          ] as [string, React.ReactNode],
        ]
      : []),
    // An old collection, a gift: its cards on the Cards page, with its story.
    ...(card.origin_id
      ? [
          [
            "Came from",
            <Link to={`/cards?from=${card.origin_id}`}>{card.origin_name}</Link>,
          ] as [string, React.ReactNode],
        ]
      : []),
    ["Added", formatDate(card.created_at!.slice(0, 10))],
  ];

  return (
    <Flex direction="column" gap="3" minWidth="0">
      {card.gone_on && (
        <Flex>
          <Badge variant="neutral">{goneSummary(card, money.format)}</Badge>
        </Flex>
      )}
      {inPokedexBinder(card) && (
        <Flex>
          {/* Kept outside, it isn't in the pocket, but it still counts. */}
          <Badge variant="primary">
            {card.kept_outside
              ? `${card.pokemon_name}'s card in the Pokédex`
              : `In ${card.pokemon_name}'s Pokédex slot`}
          </Badge>
        </Flex>
      )}
      <div className={styles.single_facts}>
        {facts.map(([label, value]) => (
          <div key={label}>
            <span className={styles.single_label}>{label}</span>
            {value}
          </div>
        ))}
      </div>
      {card.notes && (
        <Flex direction="column" gap="2">
          <Text size="2" weight="bold">
            Its story
          </Text>
          <p className={styles.single_story}>{card.notes}</p>
        </Flex>
      )}
    </Flex>
  );
};

export default CardFacts;
