import type React from "react";
import { useState } from "react";
import { Button, Field, Flex, Form, Input, Textarea } from "@/components/ui";
import { ORIGIN_INVALIDATES } from "@/constants/invalidates";
import { useTableMutations, type Origin } from "@/hooks/queries";
import { emptyToNull } from "@/lib/utils";

type OriginFormProps = {
  origin: Origin;
  onDone: () => void;
};

const OriginForm: React.FC<OriginFormProps> = ({ origin, onDone }) => {
  const { update } = useTableMutations("origins", ORIGIN_INVALIDATES);
  const [name, setName] = useState(origin.name);
  const [notes, setNotes] = useState(origin.notes ?? "");
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      await update.mutateAsync({
        id: origin.id,
        values: { name: name.trim(), notes: emptyToNull(notes) },
      });
      onDone();
    } catch (submitError) {
      setError((submitError as Error).message);
    }
  };

  return (
    <Form onSubmit={onSubmit} error={error}>
      <Field label="Name">
        <Input value={name} onChange={(e) => setName(e.target.value)} required />
      </Field>
      <Field label="Its story">
        <Textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Whose cards they were, where they've been…"
        />
      </Field>
      <Flex direction={{ initial: "column", xs: "row" }}>
        <Button type="submit" disabled={update.isPending}>
          Save
        </Button>
      </Flex>
    </Form>
  );
};

export default OriginForm;
