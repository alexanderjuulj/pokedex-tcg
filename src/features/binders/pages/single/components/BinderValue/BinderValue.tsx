import type React from "react";
import { Flex, Text } from "@/components/ui";
import { useBinderValueHistory, type Binder } from "@/hooks/queries";
import { formatValue } from "@/lib/money";
import { todayIso } from "@/lib/utils";
import ValueChart from "../ValueChart/ValueChart";
import styles from "./BinderValue.module.scss";

type BinderValueProps = {
  binder: Binder;
};

// What the binder's cards are worth, and how that has gone.
const BinderValue: React.FC<BinderValueProps> = ({ binder }) => {
  const history = useBinderValueHistory(binder.id!);
  const held = binder.held_count ?? 0;
  const valued = binder.valued_count ?? 0;
  if (!held) return null;

  // Up to yesterday as it was noted, and today as it stands: a card added
  // since the morning counts.
  const today = todayIso();
  const points = [
    ...(history.data ?? [])
      .filter((row) => row.day! < today)
      .map((row) => ({ day: row.day!, value: row.value! })),
    ...(valued ? [{ day: today, value: binder.value! }] : []),
  ];

  return (
    <section className={styles.value}>
      <Flex direction="column" gap="1">
        <Text size="2" color="gray">
          Worth about
        </Text>
        <Text size="6" weight="bold">
          {valued ? formatValue(binder.value!) : "No prices yet"}
        </Text>
        <Text size="2" color="gray">
          {valued < held
            ? `${valued} of its ${held} cards have a price. Open a card and edit it to add your own.`
            : `All ${held} cards have a price.`}
        </Text>
      </Flex>
      {points.length > 1 ? (
        <ValueChart points={points} label={`What ${binder.name} has been worth`} />
      ) : (
        valued > 0 &&
        history.isSuccess && (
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

export default BinderValue;
