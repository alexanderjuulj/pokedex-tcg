import type React from "react";
import { Flex, Text, ValueChart } from "@/components/ui";
import { formatValue } from "@/lib/money";
import { todayIso } from "@/lib/utils";
import styles from "./CardsWorth.module.scss";

type CardsWorthProps = {
  // Whose cards they are: a binder's name, "The portfolio".
  name: string;
  // In cents, over the `valued` of its `held` cards that have a value.
  value: number;
  valued: number;
  held: number;
  // Day by day, oldest first; undefined until it's loaded.
  history: { day: string | null; value: number | null }[] | undefined;
};

// What a binder's or the portfolio's cards are worth, and how that has gone.
const CardsWorth: React.FC<CardsWorthProps> = ({ name, value, valued, held, history }) => {
  if (!held) return null;

  // Up to yesterday as it was noted, and today as it stands: a card added
  // since the morning counts.
  const today = todayIso();
  const points = [
    ...(history ?? [])
      .filter((row) => row.day! < today)
      .map((row) => ({ day: row.day!, value: row.value! })),
    ...(valued ? [{ day: today, value }] : []),
  ];

  return (
    <section className={styles.value}>
      <Flex direction="column" gap="1">
        <Text size="2" color="gray">
          Worth about
        </Text>
        <Text size="6" weight="bold">
          {valued ? formatValue(value) : "No prices yet"}
        </Text>
        <Text size="2" color="gray">
          {valued < held
            ? `${valued} of its ${held} ${held === 1 ? "card has" : "cards have"} a price. Open a card and edit it to add your own.`
            : held === 1 ? "Its card has a price." : `All ${held} cards have a price.`}
        </Text>
      </Flex>
      {points.length > 1 ? (
        <ValueChart points={points} label={`What ${name} has been worth`} />
      ) : (
        valued > 0 &&
        history && (
          <Text size="2">The graph starts tomorrow, with a new point every day.</Text>
        )
      )}
      <Text size="2" color="gray">
        A guide, from Cardmarket's 30-day averages. They don't know a card's condition or language,
        so worn cards count for too much. Cards you add raise it too.
      </Text>
    </section>
  );
};

export default CardsWorth;
