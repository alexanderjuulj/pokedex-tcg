import type React from "react";
import { useState } from "react";
import { Button, Field, Flex, Form, Input, Select, Text } from "@/components/ui";
import { useAddPokedexBinders } from "@/hooks/queries";
import { REGIONS } from "@/features/pokedex/constants";
import { useGoal } from "@/features/pokedex/hooks";
import type { Region } from "@/features/pokedex/types";
import { useBinderPlan } from "../../hooks";
import BinderPlanList from "../BinderPlanList/BinderPlanList";
import BinderSizeFields from "../BinderSizeFields/BinderSizeFields";
import RegionPicker from "../RegionPicker/RegionPicker";
import RuleBinderForm from "../RuleBinderForm/RuleBinderForm";

type Collect = "regions" | "every" | "type" | "class";

const COLLECT_ITEMS: { value: Collect; label: string }[] = [
  { value: "regions", label: "Regions" },
  { value: "every", label: "Every Pokémon: a master binder" },
  { value: "type", label: "A type: every Water Pokémon…" },
  { value: "class", label: "A class: the starters, the legendaries…" },
];

type PokedexBinderFormProps = {
  onDone: () => void;
};

// Something new to collect, after the setup: Pokédex binders for more
// regions, a master binder, or one for a type or a class. They widen the
// goal.
const PokedexBinderForm: React.FC<PokedexBinderFormProps> = ({ onDone }) => {
  const [collect, setCollect] = useState<Collect>("regions");
  return (
    <Flex direction="column" gap="4">
      <Field label="What to collect">
        <Select
          value={collect}
          onValueChange={(value) => setCollect(value as Collect)}
          items={COLLECT_ITEMS}
          required
        />
      </Field>
      {collect === "regions" ? (
        <RegionBinderForm onDone={onDone} />
      ) : collect === "every" ? (
        <MasterBinderForm onDone={onDone} />
      ) : (
        <RuleBinderForm key={collect} rule={collect} onDone={onDone} />
      )}
    </Flex>
  );
};

// More regions: their Pokédex binders, as the setup plans them.
const RegionBinderForm: React.FC<PokedexBinderFormProps> = ({ onDone }) => {
  const goal = useGoal();
  const add = useAddPokedexBinders();
  const [regions, setRegions] = useState<Region[]>([]);
  const { plan, fields } = useBinderPlan(regions);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      await add.mutateAsync(plan);
      onDone();
    } catch (submitError) {
      setError((submitError as Error).message);
    }
  };

  return (
    <Form onSubmit={onSubmit} error={error}>
      <Text size="2" color="gray">
        Each Pokémon of the regions you pick gets a pocket, in Pokédex order, and counts toward
        the Pokédex.
      </Text>
      <RegionPicker
        value={regions}
        onChange={setRegions}
        taken={[...goal.regions, ...goal.finished].map((region) => region.value)}
      />
      <BinderSizeFields {...fields} />
      <BinderPlanList plan={plan} />
      <Flex direction={{ initial: "column", xs: "row" }}>
        <Button type="submit" disabled={!plan.length || add.isPending}>
          {plan.length > 1 ? `Make ${plan.length} binders` : "Make binder"}
        </Button>
      </Flex>
    </Form>
  );
};

// A master binder: a pocket for every Pokémon of the regions picked (all of
// them to start), beside the Pokédex being collected. It's a Pokédex of its
// own (pokedex_name), with its own count on the Pokédex page, and it shares
// any region: a Pokémon both keep a pocket for needs a card in each. A
// 16-pocket binder of 68 pages (1,088 cards) to start, straight through, so
// all 1,025 fit in one.
const MasterBinderForm: React.FC<PokedexBinderFormProps> = ({ onDone }) => {
  const goal = useGoal();
  const add = useAddPokedexBinders();
  const [regions, setRegions] = useState<Region[]>(REGIONS.map((region) => region.value));
  const [name, setName] = useState("");
  const { plan, fields } = useBinderPlan(regions, {
    pockets: "16",
    pages: "68",
    regionPages: false,
  });
  const [error, setError] = useState<string | null>(null);

  // "Master binder", or "Master binder 1", "Master binder 2" when it takes
  // more than one of this size.
  const pokedexName = name.trim() || "Master binder";
  const binders = plan.map((binder, index) => ({
    ...binder,
    name: plan.length > 1 ? `${pokedexName} ${index + 1}` : pokedexName,
    pokedex_name: pokedexName,
  }));

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      await add.mutateAsync(binders);
      onDone();
    } catch (submitError) {
      setError((submitError as Error).message);
    }
  };

  return (
    <Form onSubmit={onSubmit} error={error}>
      <Text size="2" color="gray">
        {`A pocket for every Pokémon of the regions you pick, in Pokédex order, with a card of its own` +
          (goal.isCollecting
            ? `, apart from ${goal.label}: the first Pikachu you log fills its pocket there, the next one here.`
            : ".") +
          ` On the Pokédex page it gets its own count. The cards you have outside the Pokédex binders go in.`}
      </Text>
      <RegionPicker value={regions} onChange={setRegions} />
      <Field label="Name">
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Master binder" />
      </Field>
      <BinderSizeFields {...fields} />
      <BinderPlanList plan={binders} />
      <Flex direction={{ initial: "column", xs: "row" }}>
        <Button type="submit" disabled={!binders.length || add.isPending}>
          {binders.length > 1 ? `Make ${binders.length} binders` : "Make binder"}
        </Button>
      </Flex>
    </Form>
  );
};

export default PokedexBinderForm;
