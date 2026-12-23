import type React from "react";
import { Flex, StatCard, StatCardGrid, Text } from "@/components/ui";
import type { Card, Purchase, PurchaseItem } from "@/hooks/queries";
import { useCurrency } from "@/hooks/useCurrency";
import { formatResult, formatValue, VALUE_CURRENCY } from "@/lib/money";
import { cardReturn, resultOf, returnsByItem } from "@/features/spending/spending";

type ProfitStatsProps = {
  purchases: Purchase[];
  items: PurchaseItem[];
  // Every card, the ones gone too: what they sold for counts.
  cards: Card[];
};

const tone = (result: number) =>
  result > 0 ? "positive" : result < 0 ? "negative" : undefined;

// What the cards are worth against what was spent: the packs on their own,
// and the whole collection, whose old cards and gifts cost nothing here and
// would hide what the packs gave.
const ProfitStats: React.FC<ProfitStatsProps> = ({ purchases, items, cards }) => {
  const money = useCurrency();
  if (money.code !== VALUE_CURRENCY) {
    return (
      <Text size="2" color="gray">
        Card values are in euros, so profit or loss only shows with the currency set to euros.
      </Text>
    );
  }
  const packs = resultOf(items, returnsByItem(cards));
  const back = cards.reduce((total, card) => total + cardReturn(card), 0);
  // Nothing is known to be worth anything until the prices are in.
  if (!back) return null;
  const what = cards.some((card) => card.gone_on && card.sold_for) ? "cards and sales" : "cards";
  const spent = purchases.reduce((total, purchase) => total + (purchase.total ?? 0), 0);

  return (
    <Flex direction="column" gap="2">
      <Text size="2" weight="bold" color="gray">
        Profit or loss
      </Text>
      <StatCardGrid columns="2">
        {packs && (
          <StatCard
            label="On your packs"
            value={formatResult(packs.result)}
            tone={tone(packs.result)}
            hint={`${formatValue(packs.back)} of ${what} from ${formatValue(packs.cost)} of packs`}
          />
        )}
        <StatCard
          label="Whole collection"
          value={formatResult(back - spent)}
          tone={tone(back - spent)}
          hint={`${formatValue(back)} of ${what}, also those not from packs, for ${formatValue(spent)} spent`}
        />
      </StatCardGrid>
    </Flex>
  );
};

export default ProfitStats;
