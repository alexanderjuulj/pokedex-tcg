import type React from "react";
import { Field, Select } from "@/components/ui";
import type { PokedexScope } from "../../hooks";

type PokedexSelectProps = {
  scopes: PokedexScope[];
  value: PokedexScope;
  onChange: (scope: PokedexScope) => void;
};

// Which Pokédex a page counts the Pokémon you need for, when there's more
// than one (a master binder beside Kanto & Johto). It's the Pokédex page's
// choice: picking it here picks it there too. Nothing with one Pokédex.
// Spending lists the finished ones too.
const PokedexSelect: React.FC<PokedexSelectProps> = ({ scopes, value, onChange }) => {
  if (scopes.length < 2) return null;
  return (
    <Field label="For">
      <Select
        value={String(value.id)}
        onValueChange={(id) => {
          const picked = scopes.find((scope) => String(scope.id) === id);
          if (picked) onChange(picked);
        }}
        items={scopes.map((scope) => ({
          value: String(scope.id),
          label: `${scope.label} (${scope.collecting ? `${scope.total - scope.caught} needed` : "finished"})`,
        }))}
        required
      />
    </Field>
  );
};

export default PokedexSelect;
