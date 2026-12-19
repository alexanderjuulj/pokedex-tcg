import type React from "react";
import { useState } from "react";
import { Button, Field, Flex, Form, Input, Select, Text, Textarea } from "@/components/ui";
import { useOrigins, useSetCardOrigin, type Card } from "@/hooks/queries";
import { toast } from "@/lib/toast";
import { emptyToNull } from "@/lib/utils";
import { NEW_ORIGIN, originItems } from "@/features/cards/origins";

type CameFromFormProps = {
  cards: Card[];
  about: string;
  leftOut: number;
  onDone: () => void;
};

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

// One origin for every card given, in one transaction (set_card_origin). It
// starts at the origin made last, the one being logged most likely.
const CameFromForm: React.FC<CameFromFormProps> = ({ cards, about, leftOut, onDone }) => {
  const origins = useOrigins();
  const setCardOrigin = useSetCardOrigin();
  const latest = (origins.data ?? []).reduce<number | null>(
    (newest, origin) => (newest === null || origin.id > newest ? origin.id : newest),
    null,
  );
  const [picked, setPicked] = useState<string | null>(null);
  const value = picked ?? (latest === null ? NEW_ORIGIN : String(latest));
  const [name, setName] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const cardIds = cards.map((card) => card.id!);
    const isNew = value === NEW_ORIGIN;
    try {
      await setCardOrigin.mutateAsync(
        isNew
          ? { card_ids: cardIds, new_origin: { name: name.trim(), notes: emptyToNull(notes) } }
          : { card_ids: cardIds, origin_id: Number(value) },
      );
      const label = isNew
        ? name.trim()
        : origins.data?.find((origin) => String(origin.id) === value)?.name;
      toast.success(`${cards.length} ${plural(cards.length, "card", "cards")} from ${label}`);
      onDone();
    } catch (submitError) {
      setError((submitError as Error).message);
    }
  };

  return (
    <Form onSubmit={onSubmit} error={error}>
      <Text size="2">{about}</Text>
      <Field label="Came from">
        <Select
          value={value}
          onValueChange={setPicked}
          items={originItems(origins.data ?? [], { withNone: false })}
          searchable={(origins.data?.length ?? 0) > 8}
          required
        />
      </Field>
      {value === NEW_ORIGIN && (
        <>
          <Field label="Where">
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="My childhood cards, a gift from Grandma…"
              required
            />
          </Field>
          <Field label="Its story">
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Whose cards they were, where they've been…"
            />
          </Field>
        </>
      )}
      {leftOut > 0 && (
        <Text size="2" color="gray">
          {`The other ${leftOut} already ${plural(leftOut, "says where it", "say where they")} came from, and ${plural(leftOut, "stays as it is", "stay as they are")}.`}
        </Text>
      )}
      <Flex direction={{ initial: "column", xs: "row" }}>
        <Button type="submit" disabled={setCardOrigin.isPending || origins.isLoading}>
          {`Save ${cards.length} ${plural(cards.length, "card", "cards")}`}
        </Button>
      </Flex>
    </Form>
  );
};

export default CameFromForm;
